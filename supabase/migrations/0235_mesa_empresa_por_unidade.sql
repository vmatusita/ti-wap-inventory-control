-- =====================================================================================================================
-- 0235_mesa_empresa_por_unidade.sql — v1.80.1 (08/12/2026): a mesa de conflitos resolve a empresa uma vez por UNIDADE
-- =====================================================================================================================
-- classe: ADITIVA (v_conflitos_filiais é recriada por `create or replace` com as MESMAS colunas, na mesma ordem e com os
--         mesmos tipos; muda só COMO a coluna `empresa` é calculada; v_conflitos_filiais_grupos não é tocada; nenhuma
--         linha muda)
--
-- O ACHADO (F70, ata (hh); docs/PLAN-v1.80.1.md e docs/RELATORIO-v1.80.1.md). O layout de `(app)` conta os conflitos em
-- TODA rota logada, e a contagem custava 1,8 s sob RLS (3,6 s na forma que o PostgREST executa, que avalia a view duas
-- vezes) contra 39 ms como o dono, com o MESMO plano. A causa: desde a 0191 a view calculava a empresa POR ATIVO, com
-- `public.empresa_da_filial(a.filial_id)` no CTE `ident`. A função é SQL com `set search_path` — o Postgres não a
-- embute —, então cada uma das ~1.600 linhas de `ativos` executava uma consulta nova a `filiais`, e cada execução
-- reavaliava a RLS de `filiais` (os initplans `papel_atual()` e `empresas_do_membro()`). As policies estão certas (o
-- initplan roda uma vez por CONSULTA); o custo era a consulta por linha.
--
-- A CORREÇÃO: a empresa sai de um CTE `unidades` MATERIALIZADO — uma linha por filial, com a MESMA função
-- `empresa_da_filial(f.id)` (o mesmo caminho da 0191: a view continua sem citar a coluna de empresa, que a 7c de
-- empresa_no_acervo.sql recusa em view junto do acervo) — e `ident` junta `ativos` a ele pela filial. A função passa a
-- rodar uma vez por FILIAL visível (6 em produção), não uma vez por ativo. O `materialized` é obrigatório: sem ele o
-- Postgres embute o CTE de uso único e leva a chamada para a linha de cada ativo outra vez (a trava é a asserção C3 de
-- supabase/tests/mesa_empresa_por_unidade.sql, que conta as chamadas).
--
-- POR QUE O RESULTADO É O MESMO. Antes, `ident` tinha uma linha por ativo LEGÍVEL, com a empresa da filial dele (nula se
-- a filial não fosse legível). Agora tem uma linha por ativo legível cuja filial é legível, com a mesma empresa. As duas
-- coincidem: a FK composta da F65 prende a empresa do ativo à da filial, e a leitura das duas tabelas é o MESMO predicado
-- (`empresa_id = any (array (select public.empresas_do_membro()))`, com o piso) — ativo legível ⇔ filial legível. Sem RLS
-- (o dono, as definer) tudo é legível dos dois lados. E a saída final já exigia a filial: o select junta `public.filiais`
-- desde a 0092. A equivalência linha a linha é a asserção C1 do roteiro (antes × depois, como o dono e como membro) e foi
-- medida em produção antes do apply (docs/v1.80.1-evidencias/).
--
-- O que NÃO muda: as colunas (a 7c, os tipos gerados, `colunas-de-view.ts`), `security_invoker` (repetido: o replace troca
-- as opções WITH inteiras), o relacl (o `create or replace` o preserva), o comentário da view (é do objeto, mesmo oid),
-- v_conflitos_filiais_grupos (lê esta pelo nome; nenhuma coluna mudou), as policies (nenhum texto tocado) e as funções.
-- Dependentes medidos nos dois bancos: v_conflitos_filiais_grupos (view), import_contar_conflitos e a mesa (funções).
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
grupos as (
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
--   v_conflitos_filiais com as 27 colunas de antes (mesmos nomes, ordem e tipos), reloptions = {security_invoker=true},
--   relacl e comentário iguais aos de antes; o md5 do pg_get_viewdef = o do CI; a contagem das duas views e o md5 das
--   linhas ordenadas iguais aos de antes (como o dono); v_conflitos_filiais_grupos com o pg_get_viewdef de antes.
--
-- ROLLBACK (supabase/rollback/v1.80.1-desfaz.sql — o mesmo `create or replace` com o corpo da 0191, byte a byte: as
-- colunas não mudam, então o replace basta e o relacl e o comentário ficam; nenhum dado se perde. Não há ordem com o app:
-- o app não muda com esta migration).
