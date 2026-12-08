-- =====================================================================================================================
-- 0236_mesa_grupos_materializados.sql — v1.80.1 (08/12/2026): os grupos da mesa de conflitos calculados UMA vez
-- =====================================================================================================================
-- classe: ADITIVA (v_conflitos_filiais é recriada por `create or replace` com as MESMAS colunas, na mesma ordem e com os
--         mesmos tipos; muda só o CTE `grupos`, que passa a `materialized`; v_conflitos_filiais_grupos não é tocada;
--         nenhuma linha muda)
--
-- O ACHADO DO ENSAIO (docs/RELATORIO-v1.80.1.md, docs/v1.80.1-evidencias/banco/). Com a 0235 aplicada no ensaio, a
-- contagem do selo sob RLS caiu de 980 ms para ~520 ms — não para os ~60 ms que o corpo novo dava em produção. O plano
-- mostrou o porquê: o CTE `grupos` (referenciado uma vez) era EMBUTIDO e o planejador o punha do lado de dentro de um
-- nested loop contra `ident` — a agregação de `grupos` rodava de novo para CADA linha de `ident` (1.606 voltas de
-- ~0,32 ms). Sob RLS as estimativas de linha de `ativos` caem (o filtro pela empresa vem de initplan) e o planejador
-- escolhe o laço; como o dono, a estimativa é outra e o plano é o hash (7 ms). A mesma estrutura já existia na 0191 —
-- lá ficava escondida atrás do custo maior da função por ativo.
--
-- A CORREÇÃO: `grupos as materialized` — a agregação roda UMA vez e o resultado (poucos grupos) é lido de um tuplestore,
-- qualquer que seja o plano escolhido. Medido no ensaio, numa transação desfeita: 10 ms sob RLS (operador e admin) e
-- 21 ms na forma do PostgREST, contra 7 ms como o dono. O resto do corpo é o da 0235, byte a byte (a trava é
-- src/lib/validators/rollback-v1-80-1.test.ts).
--
-- POR QUE O RESULTADO É O MESMO: `materialized` só impede o planejador de embutir o CTE; não há função volátil no corpo,
-- então o conjunto de linhas é o mesmo (a asserção C1 do roteiro supabase/tests/mesa_empresa_por_unidade.sql compara a
-- view contra o corpo da 0191 linha a linha, como o dono e como membro de cada empresa).
--
-- O que NÃO muda: o mesmo que na 0235 — as 27 colunas, `security_invoker` (repetido: o replace troca as opções WITH
-- inteiras), o relacl, o comentário, v_conflitos_filiais_grupos, as policies e as funções.
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace view public.v_conflitos_filiais
with (security_invoker = true) as
with unidades as materialized (
  select
    f.id                                 as filial_id,
    public.empresa_da_filial(f.id)       as empresa
  from public.filiais f
),
ident as (
  select
    a.id,
    a.filial_id,
    u.empresa,
    public.chave_identidade_ativo(a.patrimonio, a.service_tag) as chave
  from public.ativos a
  join unidades u on u.filial_id = a.filial_id
),
grupos as materialized (
  select i.empresa, i.chave
    from ident i
   where i.chave is not null
   group by i.empresa, i.chave
  having count(distinct i.filial_id) > 1
)
select
  i.chave,
  a.id                                   as ativo_id,
  a.patrimonio,
  a.patrimonio_original,
  a.service_tag,
  a.filial_id,
  f.slug                                 as filial,
  f.nome                                 as filial_nome,
  a.status,
  a.categoria,
  a.marca,
  a.modelo,
  a.hostname,
  a.colaborador_atual,
  a.setor_atual,
  a.origem,
  a.pendencia,
  a.created_at,
  a.updated_at,
  coalesce(h.movimentacoes, 0)           as movimentacoes,
  coalesce(h.movimentacoes_reais, 0)     as movimentacoes_reais,
  h.ultima_mov_data,
  h.ultima_mov_tipo,
  coalesce(t.termos, 0)                  as termos,
  (coalesce(h.movimentacoes_reais, 0) > 0 or coalesce(t.termos, 0) > 0) as tem_historico_real,
  h.entrada_em,
  i.empresa
from ident i
join grupos g   on g.chave = i.chave and g.empresa = i.empresa
join public.ativos a on a.id = i.id
join public.filiais f on f.id = a.filial_id
left join lateral (
  select
    count(*)::int                                                        as movimentacoes,
    count(*) filter (where not public.mov_da_carga_import(m.observacao))::int
                                                                         as movimentacoes_reais,
    max(m.data)                                                          as ultima_mov_data,
    min(m.data)                                                          as entrada_em,
    (select m2.tipo::text
       from public.movimentacoes m2
      where m2.ativo_id = a.id
      order by m2.data desc, m2.created_at desc, m2.ordem desc
      limit 1)                                                           as ultima_mov_tipo
  from public.movimentacoes m
  where m.ativo_id = a.id
) h on true
left join lateral (
  select count(*)::int as termos
    from public.termos_gerados tg
   where a.id = any (tg.ativo_ids)
) t on true;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   o pg_get_viewdef com `unidades AS MATERIALIZED` e `grupos AS MATERIALIZED`, o md5 dele = o do CI; as 27 colunas,
--   reloptions = {security_invoker=true}, relacl e comentário iguais aos de antes; a contagem das duas views e o md5 das
--   linhas ordenadas iguais aos de antes (como o dono); v_conflitos_filiais_grupos com o pg_get_viewdef de antes.
--
-- ROLLBACK (supabase/rollback/v1.80.1-desfaz.sql — desfaz a 0236 e a 0235 juntas: o mesmo `create or replace` com o
-- corpo da 0191, byte a byte; as colunas não mudam, então o replace basta e o relacl e o comentário ficam; nenhum dado se
-- perde. Não há ordem com o app: o app não muda com esta migration).
