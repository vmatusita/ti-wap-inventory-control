-- =====================================================================================================================
-- 0234_fila_pendencias_com_filial.sql — F70 (07/12/2026): v_pendencias e v_fila_pendencias ganham o id da filial (4 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (as duas views são recriadas por `create or replace` com uma coluna NOVA no fim; nenhuma linha muda)
--
-- PLAN-F70.md §2.4 e decisão 11 (achado da revisão adversarial). A fila de pendências (o painel, /pendencias, o selo do
-- layout em toda rota) filtrava por SLUG de filial, sem filial_id nem empresa: com o mesmo slug em A e B, a fila de A
-- traria as linhas de B. As duas views ganham `filial_id` no fim e o app passa a filtrar pela família id (`todas` → o
-- `in` dos ids de todas as unidades da empresa escolhida; `lista` → os ids pedidos).
--   · v_pendencias expõe o `a.filial_id` que já junta com filiais (o corpo é o da 0060, byte a byte nas colunas de hoje);
--   · v_fila_pendencias o repassa nos dois ramos do union all (o corpo é o da 0052): do ramo não-item, `vp.filial_id`; do
--     ramo item, `vpi.filial_id` (v_pendencias_item já o tem desde a 0052/0060). Toda linha tem filial: os dois ramos
--     juntam filiais por join.
-- A coluna é `filial_id`, não `empresa_id` (a 7c de empresa_no_acervo.sql). v_pendencias é recriada ANTES da fila, que
-- depende dela pelos números das colunas: a coluna nova no fim não muda nenhum número. As cláusulas security_invoker são
-- REPETIDAS (o replace troca as opções WITH inteiras); o relacl é preservado; os comentários são regravados com a nota.
-- Dependentes medidos nos dois bancos: de v_pendencias, só v_fila_pendencias; da fila, nenhum.
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace view public.v_pendencias
with (security_invoker = true) as
  select a.id,
    a.patrimonio,
    a.categoria,
    f.slug as filial,
    a.status,
    case
      when a.status = 'em_triagem'::public.status_ativo and a.updated_at < (now() - '7 days'::interval)
        then 'triagem parada'::text
      when ((a.termo_assinado = any (array['nao'::public.termo_status, 'enviado'::public.termo_status, 'gerado'::public.termo_status]))
             or a.termo_assinado is null)
           and (a.status = any (array['em_uso'::public.status_ativo, 'emprestado'::public.status_ativo]))
           and a.origem is distinct from 'importacao'::text
        then 'termo pendente'::text
      when a.pendencia is not null then a.pendencia
      else null::text
    end as pendencia,
    a.colaborador_atual,
    a.setor_atual,
    a.marca,
    a.modelo,
    a.termo_data,
    a.updated_at,
    f.nome as filial_nome,
    case
      when a.status = 'em_triagem'::public.status_ativo and a.updated_at < (now() - '7 days'::interval)
        then a.updated_at
      when ((a.termo_assinado = any (array['nao'::public.termo_status, 'enviado'::public.termo_status, 'gerado'::public.termo_status]))
             or a.termo_assinado is null)
           and (a.status = any (array['em_uso'::public.status_ativo, 'emprestado'::public.status_ativo]))
           and a.origem is distinct from 'importacao'::text
        then coalesce((a.termo_data::timestamp at time zone 'America/Sao_Paulo'), a.updated_at)
      else a.updated_at
    end as desde,
    a.filial_id
   from public.ativos a
     join public.filiais f on f.id = a.filial_id
  where a.status = 'em_triagem'::public.status_ativo and a.updated_at < (now() - '7 days'::interval)
     or ((a.termo_assinado = any (array['nao'::public.termo_status, 'enviado'::public.termo_status, 'gerado'::public.termo_status]))
          or a.termo_assinado is null)
        and (a.status = any (array['em_uso'::public.status_ativo, 'emprestado'::public.status_ativo]))
        and a.origem is distinct from 'importacao'::text
     or a.pendencia is not null;

comment on view public.v_pendencias is
  'Ativos com pendência aberta (triagem parada · termo pendente · pendência livre). Uma linha por ativo, security_invoker. 0049: termo pendente NAO se aplica a origem=importacao. 0060: termo_data lido no fuso America/Sao_Paulo (era meia-noite UTC, exibia um dia a menos). 0234 (F70): filial_id no fim — o app filtra pela família id, não pelo slug (o slug é único só dentro da empresa).';

create or replace view public.v_fila_pendencias
with (security_invoker = true) as
select
  vp.id,
  vp.id             as ativo_id,
  vp.id             as ordem,
  null::uuid        as pendencia_item_id,
  null::text        as item,
  vp.patrimonio,
  vp.categoria,
  vp.filial,
  vp.filial_nome,
  vp.pendencia,
  vp.colaborador_atual,
  vp.setor_atual,
  vp.marca,
  vp.modelo,
  vp.desde,
  vp.filial_id
from public.v_pendencias vp
union all
select
  vpi.ativo_id      as id,
  vpi.ativo_id,
  vpi.id            as ordem,
  vpi.id            as pendencia_item_id,
  vpi.item,
  vpi.patrimonio,
  vpi.categoria,
  vpi.filial,
  vpi.filial_nome,
  ('itens faltantes: ' || vpi.item) as pendencia,
  vpi.colaborador   as colaborador_atual,
  null::text        as setor_atual,
  vpi.marca,
  vpi.modelo,
  vpi.desde,
  vpi.filial_id
from public.v_pendencias_item vpi
where vpi.status = 'aberta';

comment on view public.v_fila_pendencias is
  'F18: fonte única de /pendencias, chips e badge. v_pendencias (não-item) UNION ALL v_pendencias_item aberto. Item vira linha com pendencia "itens faltantes: <item>" e colaborador da época no slot colaborador_atual. ordem = desempate único por linha; id = ativo (link); pendencia_item_id = alvo do Resolver. security_invoker. 0234 (F70): filial_id no fim, nos dois ramos — o app filtra pela família id.';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as duas com filial_id (smallint) como última coluna; pg_class.reloptions = {security_invoker=true} nas duas; relacl
--   igual ao de antes; a contagem de linhas de cada uma igual à de antes; nenhuma linha com filial_id nulo.
--
-- ROLLBACK (supabase/rollback/F70-desfaz.sql — o replace não tira coluna: a fila é derrubada ANTES de v_pendencias, e as
-- duas são recriadas nas formas da 0060 e da 0052, com security_invoker e os comentários de antes; o relacl dos bancos
-- vivos volta pelo privilégio padrão do esquema, e no CI ele já era nulo):
--   drop view if exists public.v_fila_pendencias;
--   drop view if exists public.v_pendencias;
--   (o corpo de v_pendencias da 0060 e o de v_fila_pendencias da 0052, nesta ordem)
