-- =====================================================================================================================
-- F70-desfaz.sql — o ROLLBACK da F70 (a empresa da sessão), migrations 0231–0234, na ordem INVERSA.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK: PRIMEIRO o revert do PR de código e o deploy (o app novo chama `contexto_da_sessao` e filtra as três
-- views por `filial_id`; o app velho não conhece nenhum dos dois); DEPOIS este arquivo, inteiro, pelo `execute_sql` do MCP
-- (o conteúdo EXATO que o CI ensaia em `supabase/tests/f70_rollback.sql`). Roda ANTES do `F69B-1-desfaz-contracao.sql` em
-- todos os roteiros de rollback das fases anteriores (a F70 é a mais nova da cadeia).
--
-- Idempotente e SEM DADO: nenhuma linha de tabela é tocada — só uma função, cinco índices e três views (que são consulta, não
-- dado). Rodar de novo sobre um banco já desfeito é igual a rodar uma vez.
--
-- O que ele faz, do mais novo para o mais velho:
--   0234  `v_fila_pendencias` e `v_pendencias` voltam às formas da 0052 e da 0060, com `security_invoker` e o comentário de
--         antes. O `create or replace view` do apply NÃO tira coluna: as duas são DERRUBADAS e recriadas, a fila ANTES de
--         `v_pendencias` (a fila depende dela; dependentes da fila: nenhum);
--   0233  `v_estoque_atual` volta à forma da 0006 (sem `filial_id`, agrupando pelo slug), com `security_invoker`;
--   0232  os cinco índices `*_empresa_*_idx` caem (os de ordem de hoje nunca saíram);
--   0231  a função `contexto_da_sessao(uuid)` cai.
-- A ACL das três views: o `drop view` + `create view` devolve o relacl pelo privilégio padrão do esquema (produção e ensaio
-- o têm: anon, authenticated e service_role; o CI não tem privilégio padrão, e ali o relacl era nulo antes e continua nulo).
-- O bloco "grants condicionais" fecha o que o padrão do esquema não deu (um criador diferente do dono do padrão) — só dá o
-- que o `pg_default_acl` dá, nunca um grant a mais (o mesmo molde do F69-desfaz.sql, que só devolve o EXECUTE de service_role
-- SE o padrão do esquema o dá).
-- =====================================================================================================================

set lock_timeout = '2s';

-- 0234 — a fila ANTES de v_pendencias (depende dela); a forma da 0052 e a da 0060, com security_invoker e os comentários de antes
drop view if exists public.v_fila_pendencias;
drop view if exists public.v_pendencias;

create view public.v_pendencias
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
    end as desde
   from public.ativos a
     join public.filiais f on f.id = a.filial_id
  where a.status = 'em_triagem'::public.status_ativo and a.updated_at < (now() - '7 days'::interval)
     or ((a.termo_assinado = any (array['nao'::public.termo_status, 'enviado'::public.termo_status, 'gerado'::public.termo_status]))
          or a.termo_assinado is null)
        and (a.status = any (array['em_uso'::public.status_ativo, 'emprestado'::public.status_ativo]))
        and a.origem is distinct from 'importacao'::text
     or a.pendencia is not null;

comment on view public.v_pendencias is
  'Ativos com pendência aberta (triagem parada · termo pendente · pendência livre). Uma linha por ativo, security_invoker. 0049: termo pendente NAO se aplica a origem=importacao. 0060: termo_data lido no fuso America/Sao_Paulo (era meia-noite UTC, exibia um dia a menos).';

create view public.v_fila_pendencias
with (security_invoker = true) as
-- Não-item (termo/triagem/patrimonio/outras). v_pendencias não tem itens pós-backfill.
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
  vp.desde
from public.v_pendencias vp
union all
-- Item (só ABERTAS). pendencia sintetizada p/ reusar a classificação/filtros da tela.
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
  vpi.desde
from public.v_pendencias_item vpi
where vpi.status = 'aberta';

comment on view public.v_fila_pendencias is
  'F18: fonte única de /pendencias, chips e badge. v_pendencias (não-item) UNION ALL v_pendencias_item aberto. Item vira linha com pendencia "itens faltantes: <item>" e colaborador da época no slot colaborador_atual. ordem = desempate único por linha; id = ativo (link); pendencia_item_id = alvo do Resolver. security_invoker.';

-- 0233 — v_estoque_atual na forma da 0006 (sem filial_id; sem comentário, como era)
drop view if exists public.v_estoque_atual;

create view public.v_estoque_atual
with (security_invoker = true) as
select f.slug as filial, a.categoria, a.status, count(*) as total
from public.ativos a
join public.filiais f on f.id = a.filial_id
group by f.slug, a.categoria, a.status;

-- as três views recriadas: os grants condicionais ao privilégio padrão do esquema. O `create view` já aplica o padrão do
-- criador; isto só fecha o que faltar (nunca dá a mais: só o que o `pg_default_acl` de tabelas dá, no esquema public ou global)
do $$
declare
  r record;
begin
  for r in
    select v.relname, a.grantee::regrole::text as papel, a.privilege_type
      from pg_class v
      cross join pg_default_acl d
      cross join lateral aclexplode(d.defaclacl) a
     where v.relnamespace = 'public'::regnamespace
       and v.relname in ('v_estoque_atual', 'v_pendencias', 'v_fila_pendencias')
       and d.defaclobjtype = 'r'
       and d.defaclnamespace in ('public'::regnamespace, 0)
       and a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)
       and not has_table_privilege(a.grantee, v.oid, a.privilege_type)
  loop
    execute format('grant %s on public.%I to %s', r.privilege_type, r.relname, r.papel);
  end loop;
end $$;

-- 0232 — os cinco índices de lista liderados pela empresa
drop index if exists public.movimentacoes_empresa_data_ordem_idx;
drop index if exists public.ativos_empresa_atualizado_idx;
drop index if exists public.lanc_item_empresa_created_idx;
drop index if exists public.eventos_admin_empresa_quando_idx;
drop index if exists public.import_logs_empresa_created_idx;

-- 0231 — a função do contexto da sessão
drop function if exists public.contexto_da_sessao(uuid);

notify pgrst, 'reload schema';

reset lock_timeout;
