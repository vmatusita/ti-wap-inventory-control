-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F70 (07/12/2026) — supabase/rollback/F70-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F70 — as migrations 0231–0234):
--   rb0 antes: o que a F70 pôs existe (a função contexto_da_sessao, os cinco índices *_empresa_*_idx e a coluna filial_id
--       nas três views: 9 objetos);
--   rb1 depois do F70-desfaz.sql nada da F70 sobrou (os 9 objetos: 0);
--   rb2 as três views voltam às formas de antes, medidas à parte da impressão: v_estoque_atual (filial, categoria, status,
--       total), v_pendencias (a 0060, 15 colunas, desde por último) e v_fila_pendencias (a 0052, 15 colunas, desde por
--       último), as três com reloptions = {security_invoker=true}, os comentários da 0060 e da 0052 (sem a nota da 0234) e
--       v_estoque_atual sem comentário, como era;
--   rb3 a impressão do catálogo (funções com corpo/definer/EXECUTE/comentário; tabelas e views com relkind/RLS/grants/
--       comentário; colunas de tabela E de view; índices; gatilhos; policies; e das views o reloptions e o relacl) depois do
--       desfaz difere da de antes SÓ no que a F70 pôs: o relacl e o reloptions das views são os MESMOS do banco de antes
--       (o `create or replace` do apply preserva o relacl, o `drop`+`create` do rollback o devolve pelo padrão do esquema);
--   rb4 rodar de novo é igual a rodar uma vez (idempotente);
--   rb5 reaplicar 0231–0234 devolve a impressão de antes, byte a byte (a F70 é re-aplicável: o ciclo);
--   rb6 as linhas das três views e das tabelas das quais elas leem não mudam em nenhum passo (o rollback não toca dado:
--       a contagem de linhas das views e o md5 das linhas de ativos e filiais), e o ledger não é reescrito;
--   rb7 os grants das três views (anon, authenticated, service_role: SELECT) depois do desfaz são os de antes (no CI,
--       sem privilégio padrão: nenhum — o relacl era nulo e continua nulo).
--
-- ⚠ A ordem real em produção é outra e está no cabeçalho do F70-desfaz.sql: o revert do app e o deploy ANTES.
-- Tudo dentro de begin; … rollback;. Dado: nenhum plantado (só catálogo e contagem).
-- =====================================================================================================================

begin;

-- F70B (contração 0241, 08/12/2026): a cadeia inteira nasce SEM a contexto_da_sessao (a 0241 a derrubou). Este roteiro prova o desfaz da
-- F70 — que a inclui —, então parte do estado ANTES da contração: a 0231 a recria (como o BLOCO 1 do F70B-desfaz faria em produção).
\ir ../migrations/0231_contexto_da_sessao.sql

create function pg_temp.f70_impressao() returns text
language sql as $f$
  with
  funcoes as (
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || md5(p.prosrc) || '|' ||
           p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
           has_function_privilege('anon', p.oid, 'EXECUTE')::text || has_function_privilege('authenticated', p.oid, 'EXECUTE')::text ||
           has_function_privilege('service_role', p.oid, 'EXECUTE')::text || '|' ||
           md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) as x
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace),
  tabelas as (
    select c.relname || '|' || c.relkind::text || '|' || c.relrowsecurity::text || '|' ||
           has_table_privilege('anon', c.oid, 'SELECT')::text || has_table_privilege('authenticated', c.oid, 'SELECT')::text ||
           has_table_privilege('service_role', c.oid, 'SELECT')::text || '|' ||
           md5(coalesce(obj_description(c.oid, 'pg_class'), '')) as x
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')),
  colunas as (
    select c.relname || '.' || a.attname || '|' || format_type(a.atttypid, a.atttypmod) || '|' || a.attnotnull::text ||
           '|' || md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')) as x
      from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v')),
  visoes as (
    select c.relname || '|' || coalesce(array_to_string(c.reloptions, ','), '') || '|' || coalesce(c.relacl::text, '') as x
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
       -- F70B (08/12/2026): a view por filial é da F70B (sai no F70B-desfaz, antes do F70-desfaz); a régua daqui é o relacl/reloptions das views da F70
       and c.relname <> 'v_colaboradores_consolidacao_por_filial'),
  restricoes as (
    select c.relname || '|' || k.conname || '|' || md5(pg_get_constraintdef(k.oid)) as x
      from pg_constraint k join pg_class c on c.oid = k.conrelid
     where c.relnamespace = 'public'::regnamespace),
  indices as (
    select c.relname || '|' || i.relname as x
      from pg_index x0 join pg_class i on i.oid = x0.indexrelid join pg_class c on c.oid = x0.indrelid
     where c.relnamespace = 'public'::regnamespace),
  gatilhos as (
    select c.relname || '|' || t.tgname || '|' || md5(pg_get_triggerdef(t.oid)) as x
      from pg_trigger t join pg_class c on c.oid = t.tgrelid
     where c.relnamespace = 'public'::regnamespace and not t.tgisinternal),
  policies as (
    select pol.schemaname || '.' || pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname in ('public', 'storage'))
  select string_agg(parte, ' | ' order by parte collate "C")
    from (
      select 'funcoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) as parte from funcoes
      union all select 'tabelas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from tabelas
      union all select 'colunas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from colunas
      union all select 'visoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from visoes
      union all select 'restricoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from restricoes
      union all select 'indices:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from indices
      union all select 'gatilhos:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from gatilhos
      union all select 'policies:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from policies
    ) partes
$f$;

-- o que a F70 pôs: a função, os cinco índices e filial_id nas três views (9; 0 = o estado de antes da 0231)
create function pg_temp.f70_objetos() returns int
language sql as $f$
  select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'contexto_da_sessao')::int
       + (select count(*) from pg_class i where i.relnamespace = 'public'::regnamespace and i.relkind = 'i'
             and i.relname in ('movimentacoes_empresa_data_ordem_idx', 'ativos_empresa_atualizado_idx', 'lanc_item_empresa_created_idx',
                               'eventos_admin_empresa_quando_idx', 'import_logs_empresa_created_idx'))::int
       + (select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid
             where c.relnamespace = 'public'::regnamespace and c.relname in ('v_estoque_atual', 'v_pendencias', 'v_fila_pendencias')
               and a.attname = 'filial_id' and not a.attisdropped)::int
$f$;

-- a forma das três views: colunas na ordem, reloptions e comentário (a régua à parte da impressão)
create function pg_temp.f70_forma(p_view text) returns text
language sql as $f$
  select (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a
           where a.attrelid = ('public.' || p_view)::regclass and a.attnum > 0 and not a.attisdropped)
         || '|' || coalesce((select array_to_string(c.reloptions, ',') from pg_class c where c.oid = ('public.' || p_view)::regclass), '')
         || '|' || coalesce(obj_description(('public.' || p_view)::regclass, 'pg_class'), '∅')
$f$;

create function pg_temp.f70_formas() returns text
language sql as $f$
  select pg_temp.f70_forma('v_estoque_atual') || E'\n' || pg_temp.f70_forma('v_pendencias') || E'\n' || pg_temp.f70_forma('v_fila_pendencias')
$f$;

-- as linhas: o que as três views leem não muda
create function pg_temp.f70_linhas() returns text
language sql as $f$
  select (select count(*) from public.v_estoque_atual)::text || '/' || (select count(*) from public.v_pendencias)::text || '/' ||
         (select count(*) from public.v_fila_pendencias)::text || '#' ||
         md5(coalesce((select string_agg(md5(t::text), '' order by t.id) from public.ativos t), '') || '#' ||
             coalesce((select string_agg(md5(t::text), '' order by t.id) from public.filiais t), ''))
$f$;

-- os grants SELECT das três views para os três papéis da API
create function pg_temp.f70_grants() returns text
language sql as $f$
  select string_agg(c.relname || ':' || has_table_privilege('anon', c.oid, 'SELECT')::text ||
                    has_table_privilege('authenticated', c.oid, 'SELECT')::text || has_table_privilege('service_role', c.oid, 'SELECT')::text,
                    ',' order by c.relname)
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relname in ('v_estoque_atual', 'v_pendencias', 'v_fila_pendencias')
$f$;

-- o ANTES (a cadeia inteira, com a F70)
select set_config('f70rb.antes', pg_temp.f70_impressao(), true),
       set_config('f70rb.n_antes', pg_temp.f70_objetos()::text, true),
       set_config('f70rb.formas_antes', pg_temp.f70_formas(), true),
       set_config('f70rb.linhas_antes', pg_temp.f70_linhas(), true),
       set_config('f70rb.grants_antes', pg_temp.f70_grants(), true),
       set_config('f70rb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback
-- F70B (08/12/2026): a F70B por cima de tudo — o desfaz dela sai PRIMEIRO (a sigla, a marca da porta e as views de colaboradores por empresa).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
\ir ../rollback/F70-desfaz.sql
select set_config('f70rb.depois1', pg_temp.f70_impressao(), true),
       set_config('f70rb.n_depois1', pg_temp.f70_objetos()::text, true),
       set_config('f70rb.formas_depois', pg_temp.f70_formas(), true),
       set_config('f70rb.linhas_depois1', pg_temp.f70_linhas(), true),
       set_config('f70rb.grants_depois1', pg_temp.f70_grants(), true);

-- de novo (idempotente)
-- F70B (08/12/2026): a F70B por cima de tudo — o desfaz dela sai PRIMEIRO (a sigla, a marca da porta e as views de colaboradores por empresa).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
\ir ../rollback/F70-desfaz.sql
select set_config('f70rb.depois2', pg_temp.f70_impressao(), true),
       set_config('f70rb.linhas_depois2', pg_temp.f70_linhas(), true);

-- a reaplicação da F70
\ir ../migrations/0231_contexto_da_sessao.sql
\ir ../migrations/0232_indices_de_lista_por_empresa.sql
\ir ../migrations/0233_estoque_atual_com_filial.sql
\ir ../migrations/0234_fila_pendencias_com_filial.sql
-- F70B (08/12/2026): e a F70B por cima (sai ANTES, no \ir do F70B-desfaz acima).
\ir ../migrations/0237_empresa_sigla.sql
\ir ../migrations/0238_contexto_com_marca.sql
\ir ../migrations/0239_porta_marca.sql
\ir ../migrations/0240_colaboradores_por_empresa.sql
-- F70C (09/12/2026): a governança na tela (0242–0247) por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0242_membros_vinculo_encerrado.sql
\ir ../migrations/0243_gestao_recusa_encerrado.sql
\ir ../migrations/0244_dominios_por_tela.sql
\ir ../migrations/0245_tirar_e_reconvite.sql
\ir ../migrations/0246_login_desejado.sql
\ir ../migrations/0247_suporte_do_sistema.sql
-- F71 (09/12/2026): e a 0248 por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0248_versoes_por_empresa.sql
-- F72 (10/12/2026): e as 19 policies de leitura sem o piso por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0249_piso_revogado_vocabulario_do_import.sql
\ir ../migrations/0250_piso_revogado_vocabulario_do_cadastro.sql
\ir ../migrations/0251_piso_revogado_registros_e_vinculos.sql
\ir ../migrations/0252_piso_revogado_cadastros_do_acervo.sql
\ir ../migrations/0253_piso_revogado_movimento_do_acervo.sql
\ir ../migrations/0254_piso_de_cargo_revogado_vocabulario_i.sql
\ir ../migrations/0255_piso_de_cargo_revogado_vocabulario_ii.sql
\ir ../migrations/0256_piso_de_cargo_revogado_registros_e_vinculos.sql
\ir ../migrations/0257_piso_de_cargo_revogado_cadastros_e_movimento.sql
\ir ../migrations/0258_contracao_cargo_sem_empresa.sql
\ir ../migrations/0259_censo_da_empresa.sql
\ir ../migrations/0260_bucket_snapshots.sql
\ir ../migrations/0261_snapshot_e_hash_da_empresa.sql
\ir ../migrations/0262_nascer_empresa.sql
\ir ../migrations/0263_restaurar_e_remover_empresa.sql
\ir ../migrations/0264_expurgo_de_retidos.sql
\ir ../migrations/0265_resumo_de_integridade_por_empresa.sql
select set_config('f70rb.reaplicado', pg_temp.f70_impressao(), true),
       set_config('f70rb.n_reaplicado', pg_temp.f70_objetos()::text, true),
       set_config('f70rb.formas_reaplicado', pg_temp.f70_formas(), true),
       set_config('f70rb.linhas_reaplicado', pg_temp.f70_linhas(), true),
       set_config('f70rb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  -- a forma das três views ANTES da F70 (0006, 0060, 0052): colunas, reloptions e comentário
  k_formas_antes constant text :=
    'filial,categoria,status,total|security_invoker=true|∅' || E'\n' ||
    'id,patrimonio,categoria,filial,status,pendencia,colaborador_atual,setor_atual,marca,modelo,termo_data,updated_at,filial_nome,desde|security_invoker=true|' ||
      'Ativos com pendência aberta (triagem parada · termo pendente · pendência livre). Uma linha por ativo, security_invoker. 0049: termo pendente NAO se aplica a origem=importacao. 0060: termo_data lido no fuso America/Sao_Paulo (era meia-noite UTC, exibia um dia a menos).' || E'\n' ||
    'id,ativo_id,ordem,pendencia_item_id,item,patrimonio,categoria,filial,filial_nome,pendencia,colaborador_atual,setor_atual,marca,modelo,desde|security_invoker=true|' ||
      'F18: fonte única de /pendencias, chips e badge. v_pendencias (não-item) UNION ALL v_pendencias_item aberto. Item vira linha com pendencia "itens faltantes: <item>" e colaborador da época no slot colaborador_atual. ordem = desempate único por linha; id = ativo (link); pendencia_item_id = alvo do Resolver. security_invoker.';
begin
  raise notice '(medição) as formas das três views depois do desfaz: %', replace(current_setting('f70rb.formas_depois'), E'\n', ' // ');
  if pg_temp.assert_zero_de('rb0 antes do rollback, o que a F70 pôs existe (a função, os cinco índices e filial_id nas três views)',
       (current_setting('f70rb.n_antes')::int <> 9)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1 depois do F70-desfaz nada da F70 sobrou (a função, os cinco índices, filial_id nas três views)' ||
       case when current_setting('f70rb.n_depois1')::int <> 0 then ' — sobraram ' || current_setting('f70rb.n_depois1') else '' end,
       current_setting('f70rb.n_depois1')::int, 9) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 as três views voltaram às formas da 0006, da 0060 e da 0052 (colunas, security_invoker, comentários sem a nota da 0234)' ||
       case when current_setting('f70rb.formas_depois') <> k_formas_antes then ' — veio: ' || replace(current_setting('f70rb.formas_depois'), E'\n', ' // ') else '' end,
       (current_setting('f70rb.formas_depois') <> k_formas_antes)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 depois do desfaz o catálogo difere do de antes só no que a F70 pôs: a impressão muda (função, índices, colunas das views), o relacl e os grants das views são os MESMOS do banco de antes',
       (current_setting('f70rb.depois1') = current_setting('f70rb.antes'))::int
       + (current_setting('f70rb.grants_depois1') <> current_setting('f70rb.grants_antes'))::int
       + (split_part(split_part(current_setting('f70rb.depois1'), 'visoes:', 2), ' | ', 1) <> split_part(split_part(current_setting('f70rb.antes'), 'visoes:', 2), ' | ', 1))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 rodar o F70-desfaz de novo é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f70rb.depois2') <> current_setting('f70rb.depois1')
            then ' — depois: ' || current_setting('f70rb.depois2') || ' · uma vez: ' || current_setting('f70rb.depois1') else '' end,
       (current_setting('f70rb.depois2') <> current_setting('f70rb.depois1'))::int
       + (current_setting('f70rb.linhas_depois2') <> current_setting('f70rb.linhas_antes'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5 reaplicar 0231–0234 devolve a impressão de antes, byte a byte (a função, os índices, as views com reloptions e relacl)' ||
       case when current_setting('f70rb.reaplicado') <> current_setting('f70rb.antes')
            then ' — reaplicado: ' || current_setting('f70rb.reaplicado') || ' · antes: ' || current_setting('f70rb.antes') else '' end,
       (current_setting('f70rb.reaplicado') <> current_setting('f70rb.antes'))::int
       + (current_setting('f70rb.n_reaplicado')::int <> 9)::int
       + (current_setting('f70rb.formas_reaplicado') <> current_setting('f70rb.formas_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb6 as linhas não mudam (a contagem das três views, ativos e filiais) e o ledger não é reescrito, em nenhum passo',
       (current_setting('f70rb.linhas_depois1') <> current_setting('f70rb.linhas_antes'))::int
       + (current_setting('f70rb.linhas_depois2') <> current_setting('f70rb.linhas_antes'))::int
       + (current_setting('f70rb.linhas_reaplicado') <> current_setting('f70rb.linhas_antes'))::int
       + (current_setting('f70rb.ledger_depois') <> current_setting('f70rb.ledger_antes'))::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb7 os grants SELECT das três views (anon, authenticated, service_role) são os de antes depois do desfaz e depois da reaplicação' ||
       case when current_setting('f70rb.grants_depois1') <> current_setting('f70rb.grants_antes')
            then ' — depois: ' || current_setting('f70rb.grants_depois1') || ' · antes: ' || current_setting('f70rb.grants_antes') else '' end,
       (current_setting('f70rb.grants_depois1') <> current_setting('f70rb.grants_antes'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f70_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
