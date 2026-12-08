-- =====================================================================================================================
-- v1.80.1-desfaz.sql — desfaz a 0236 e a 0235 (v1.80.1, 08/12/2026): v_conflitos_filiais de volta ao corpo da 0191
-- =====================================================================================================================
-- O que faz: o MESMO `create or replace view` com o corpo da 0191 (F67), byte a byte — a empresa calculada por ativo,
-- `public.empresa_da_filial(a.filial_id)` em `ident`, `grupos` embutido. As colunas da 0235/0236 e da 0191 são as mesmas (nome, ordem, tipo),
-- então o replace basta: o oid, o relacl, o comentário e o dependente (v_conflitos_filiais_grupos) ficam. Não toca dado.
-- Idempotente: rodar duas vezes deixa o mesmo corpo. A trava é `src/lib/validators/rollback-v1-80-1.test.ts` (o corpo
-- daqui = o da 0191, byte a byte) e o ensaio é `supabase/tests/mesa_empresa_por_unidade.sql` (C6–C8).
--
-- A ORDEM: não há ordem com o app — o app não mudou com a 0235/0236 (as mesmas linhas, as mesmas colunas). Rodar este
-- arquivo devolve o custo de antes (o selo de conflitos de ~4 s em toda rota logada); por isso só faz sentido se a 0235
-- tiver um defeito de RESULTADO, nunca de desempenho. Um arquivo só para as duas: a 0236 sozinha não se desfaz (ela só
-- acrescenta o `materialized` de `grupos` ao corpo da 0235, e voltar a ele devolveria a reagregação por ativo).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace view public.v_conflitos_filiais
with (security_invoker = true) as
with ident as (
  select
    a.id,
    a.filial_id,
    public.empresa_da_filial(a.filial_id) as empresa,
    public.chave_identidade_ativo(a.patrimonio, a.service_tag) as chave
  from public.ativos a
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
