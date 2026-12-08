-- =====================================================================================================================
-- 0240_colaboradores_por_empresa.sql — F70B (08/12/2026): o que a F70 deixou — as views de colaboradores POR EMPRESA
-- (4 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova security invoker, só leitura; uma view recriada com as MESMAS colunas; uma view nova;
-- nenhuma tabela, policy ou linha muda)
--
-- O achado da F70 (ata (u); PLAN-F70B, decisão 16): `v_colaboradores_textos` (0144) agrupa os textos de colaborador das
-- movimentações e dos lançamentos por `nome_chave` SEM empresa — o mesmo nome em duas empresas vira UM grupo, e o
-- `left join` de `colaboradores` por `nome_chave` casaria o cadastro de uma empresa com o grupo da outra (a chave única é
-- (empresa_id, nome_chave) desde a 0172). `v_colaboradores_consolidacao` (0112) soma esses grupos.
--
-- A regra 7c (`empresa_no_acervo.sql`) proíbe `empresa_id` no texto de qualquer view com uma das oito tabelas do acervo.
-- Então a partição mora numa FUNÇÃO (o molde da `colaboradores_uso_efetivo`, 0180), registrada em `k_leitura_tenant`:
--   · `textos_de_colaboradores_por_empresa()` — o corpo da 0144 com a empresa da FILIAL de cada texto (a filial é NOT
--     NULL e tem FK nas duas tabelas: um join com `filiais`, uma vez por consulta — nada por linha) na chave de TODOS os
--     agrupamentos (por nome, por filial, o grupo) e o cadastro casado por (empresa, nome_chave). Para uma empresa só, o
--     resultado é o da 0144 linha a linha (a prova: contagem e md5 do resultado ordenado, antes e depois, nos dois bancos);
--     `security invoker` (quem recorta o que cada um vê é a RLS, como na 0144); `stable`; `search_path` vazio;
--   · `v_colaboradores_textos` passa a ser a leitura dela, com as MESMAS sete colunas, na mesma ordem e tipo (o app não muda
--     de forma, e a view continua `security_invoker`);
--   · `v_colaboradores_consolidacao_por_filial` (nova): (ja_cadastrado, filial_id, grupos, registros) — o app soma as
--     linhas das unidades da empresa ESCOLHIDA (recortarPorUnidade). Cada grupo tem UMA filial (a mais frequente), e todo
--     grupo é de uma empresa só: filtrar pela filial é filtrar pela empresa.
-- `v_colaboradores_consolidacao` (0112) fica como está para o app velho (a janela entre o apply e o deploy); o app novo não
-- a lê. Sai no backlog.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.textos_de_colaboradores_por_empresa()
returns table (
  nome_chave text,
  grafia_exemplo text,
  ocorrencias bigint,
  grafias bigint,
  filial_id smallint,
  ja_cadastrado boolean,
  colaborador_id uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  with t as (
    select m.colaborador as nome, m.filial_id
      from public.movimentacoes m
     where btrim(coalesce(m.colaborador, '')) <> ''
    union all
    select l.colaborador, l.filial_id
      from public.lancamentos_item l
     where btrim(coalesce(l.colaborador, '')) <> ''
  ),
  nf as (
    select t.nome, t.filial_id, f.empresa_id as emp, count(*) as n
      from t
      join public.filiais f on f.id = t.filial_id
     group by t.nome, t.filial_id, f.empresa_id
  ),
  nk as (
    select d.nome, public.colaborador_chave(d.nome) as nome_chave
      from (select distinct nf.nome from nf) d
  ),
  por_nome as (
    select f.emp, k.nome_chave, f.nome, sum(f.n) as n
      from nf f
      join nk k on k.nome = f.nome
     group by f.emp, k.nome_chave, f.nome
  ),
  por_filial as (
    select f.emp, k.nome_chave, f.filial_id, sum(f.n) as n,
           row_number() over (partition by f.emp, k.nome_chave order by sum(f.n) desc, f.filial_id) as pos
      from nf f
      join nk k on k.nome = f.nome
     group by f.emp, k.nome_chave, f.filial_id
  ),
  g as (
    select pn.emp, pn.nome_chave,
           (array_agg(pn.nome order by pn.n desc, pn.nome))[1] as grafia_exemplo,
           sum(pn.n)::bigint as ocorrencias,
           count(*)::bigint as grafias
      from por_nome pn
     group by pn.emp, pn.nome_chave
  )
  select g.nome_chave, g.grafia_exemplo, g.ocorrencias, g.grafias, pf.filial_id,
         (c.id is not null) as ja_cadastrado,
         c.id               as colaborador_id
    from g
    join por_filial pf on pf.emp = g.emp and pf.nome_chave = g.nome_chave and pf.pos = 1
    left join public.colaboradores c on c.empresa_id = g.emp and c.nome_chave = g.nome_chave
   where btrim(
           coalesce(g.nome_chave, ''),
           ' ' || chr(9) || chr(10) || chr(11) || chr(12) || chr(13) || chr(160)
         ) <> ''
$$;

comment on function public.textos_de_colaboradores_por_empresa() is
  'F70B (0240): os textos de colaborador (movimentações e lançamentos de item) agrupados por EMPRESA (a da filial do texto) e nome_chave — o corpo da 0144 com a empresa na chave de todo agrupamento e o cadastro casado por (empresa_id, nome_chave). A fonte de v_colaboradores_textos (as mesmas sete colunas). Só leitura, security invoker: quem recorta é a RLS; o empresa_id dos joins é integridade de junção (exceção nominal em k_leitura_tenant).';

revoke all on function public.textos_de_colaboradores_por_empresa() from public, anon;
grant execute on function public.textos_de_colaboradores_por_empresa() to authenticated;

create or replace view public.v_colaboradores_textos
with (security_invoker = true) as
  select t.nome_chave, t.grafia_exemplo, t.ocorrencias, t.grafias, t.filial_id, t.ja_cadastrado, t.colaborador_id
    from public.textos_de_colaboradores_por_empresa() t;

create view public.v_colaboradores_consolidacao_por_filial
with (security_invoker = true) as
  select t.ja_cadastrado, t.filial_id,
         count(*)::bigint                       as grupos,
         coalesce(sum(t.ocorrencias), 0)::bigint as registros
    from public.v_colaboradores_textos t
   group by t.ja_cadastrado, t.filial_id;

-- a leitura é de quem está logado (como a v_colaboradores_consolidacao da 0112); anon não lê
revoke all on public.v_colaboradores_consolidacao_por_filial from public, anon;
grant select on public.v_colaboradores_consolidacao_por_filial to authenticated;

comment on view public.v_colaboradores_consolidacao_por_filial is
  'F70B (0240): o resumo da consolidação de colaboradores por (ja_cadastrado, filial_id). Cada grupo de v_colaboradores_textos é de UMA empresa e tem UMA filial: o app soma as linhas das unidades da empresa escolhida (recortarPorUnidade). Sucede v_colaboradores_consolidacao (0112), que soma empresas juntas e fica só para o app de antes da v1.81.0.';

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo, contagem e hash) ----------
--   select count(*), md5(string_agg(v::text, '|' order by v::text)) from public.v_colaboradores_textos v;   -- = o "antes"
--   select count(*), md5(string_agg(v::text, '|' order by v::text)) from public.v_colaboradores_consolidacao v; -- = o "antes"
--   v_colaboradores_textos: reloptions {security_invoker=true}, as sete colunas iguais; a view nova security_invoker; a
--   soma de grupos/registros da por filial = a de v_colaboradores_consolidacao (uma empresa só).
--
-- ROLLBACK (supabase/rollback/F70B-desfaz.sql, depois do revert do app e do deploy — o app novo lê a view nova):
--   create or replace view public.v_colaboradores_textos … com o corpo EXATO da 0144;
--   drop view if exists public.v_colaboradores_consolidacao_por_filial;
--   drop function if exists public.textos_de_colaboradores_por_empresa();
