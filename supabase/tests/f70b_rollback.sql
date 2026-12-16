-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F70B (08/12/2026) — supabase/rollback/F70B-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F70B e a contração — as migrations 0237–0241; a contexto_da_sessao
-- NÃO existe no estado inicial: a 0241 a derrubou):
--   rb0 antes: o que a F70B pôs existe (a coluna empresas.sigla, o CHECK empresas_sigla_formato, contexto_com_marca, a função
--       invoker textos_de_colaboradores_por_empresa, a view por filial e o pedido 'marca' no corpo de relatorio_publico_dados: 6);
--   rb1 depois do F70B-desfaz.sql nada da F70B sobrou (os 6: 0) e a contexto_da_sessao, que a contração tinha derrubado (antes: não
--       existia), VOLTOU com o corpo, a ACL e o comentário da própria 0231 (o oráculo: a 0231 reaplicada);
--   rb2 relatorio_publico_dados e v_colaboradores_textos voltaram aos corpos da 0216 e da 0144, BYTE A BYTE, medido pelo próprio
--       banco: depois do desfaz o roteiro REAPLICA a 0216 e a 0144 (create or replace sobre o mesmo nome) e o corpo, a ACL, o
--       comentário, o reloptions e a definição da view não mudam — sem constante medida (o md5 do prosrc difere entre a mesa e o CI);
--   rb3 a impressão do catálogo (funções com corpo/definer/EXECUTE/comentário; tabelas e views; colunas de tabela E de view;
--       restrições; índices; gatilhos; policies; reloptions e relacl das views) depois do desfaz difere da de antes SÓ no que a
--       F70B pôs: funções, tabelas/views, colunas e restrições mudam; índices, gatilhos e policies são os MESMOS;
--   rb4 rodar de novo é igual a rodar uma vez (idempotente);
--   rb5 o outro caminho, o estado NÃO contraído (a contexto_da_sessao recriada pela própria 0231 antes do desfaz, com a F70B
--       reaplicada por cima — o que se tem se o BLOCO 1 já rodou): o desfaz não a altera (o mesmo corpo, ACL e comentário) e o
--       resto da impressão é igual ao do caminho contraído;
--   rb6 reaplicar 0237–0241 devolve a impressão de antes, byte a byte (a F70B e a contração são re-aplicáveis: o ciclo), com a
--       sigla da única empresa;
--   rb7 o rollback não toca dado: as linhas de ativos, filiais, colaboradores e do cadastro de empresas (menos a coluna sigla)
--       não mudam em nenhum passo, e o ledger não é reescrito.
--
-- ⚠ A ordem real em produção é outra e está no cabeçalho do F70B-desfaz.sql: o BLOCO 1 primeiro (se a 0241 rodou), o revert do app
-- e o deploy, e só então o arquivo inteiro. Tudo dentro de begin; … rollback;. Dado: nenhum plantado (só catálogo e contagem).
-- =====================================================================================================================

begin;

-- F70C (09/12/2026): este roteiro mede o seu universo SEM a F70C (a governança na tela, 0242–0247): o F70C-desfaz.sql roda
-- ANTES de qualquer medida (ele é idempotente; o ensaio dele é tests/f70c_rollback.sql).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql

create function pg_temp.f70b_impressao() returns text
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
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'),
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

-- o que a F70B pôs (6; 0 = o estado de antes da 0237)
create function pg_temp.f70b_objetos() returns int
language sql as $f$
  select (select count(*) from pg_attribute a join pg_class c on c.oid = a.attrelid
           where c.relnamespace = 'public'::regnamespace and c.relname = 'empresas' and a.attname = 'sigla' and not a.attisdropped)::int
       + (select count(*) from pg_constraint k where k.conname = 'empresas_sigla_formato' and k.conrelid = 'public.empresas'::regclass)::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'contexto_com_marca')::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'textos_de_colaboradores_por_empresa')::int
       + (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname = 'v_colaboradores_consolidacao_por_filial')::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'relatorio_publico_dados'
             and position('p_pedido = ''marca''' in p.prosrc) > 0)::int
$f$;

-- relatorio_publico_dados: corpo, ACL e comentário; v_colaboradores_textos: definição, reloptions, relacl, colunas e comentário
create function pg_temp.f70b_pecas() returns text
language sql as $f$
  select (select md5(p.prosrc) || '|' || coalesce(p.proacl::text, '') || '|' || md5(coalesce(obj_description(p.oid, 'pg_proc'), ''))
            from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'relatorio_publico_dados')
         || E'\n' ||
         (select md5(pg_get_viewdef(c.oid)) || '|' || coalesce(array_to_string(c.reloptions, ','), '') || '|' || coalesce(c.relacl::text, '')
                 || '|' || md5(coalesce(obj_description(c.oid, 'pg_class'), ''))
                 || '|' || (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum)
                              from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
            from pg_class c where c.oid = 'public.v_colaboradores_textos'::regclass)
$f$;

-- a contexto_da_sessao: corpo, ACL, comentário, definer, volatilidade, search_path ('∅' se não existe — o estado contraído)
create function pg_temp.f70b_ctx() returns text
language sql as $f$
  select coalesce((select md5(p.prosrc) || '|' || coalesce(p.proacl::text, '') || '|' || md5(coalesce(obj_description(p.oid, 'pg_proc'), ''))
                          || '|' || p.prosecdef::text || '|' || p.provolatile::text || '|' || coalesce(array_to_string(p.proconfig, ','), '')
                          || '|' || pg_get_function_result(p.oid)
                     from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'contexto_da_sessao'), '∅')
$f$;

-- uma parte da impressão (funcoes, tabelas, colunas, visoes, restricoes, indices, gatilhos, policies)
create function pg_temp.f70b_parte(p_imp text, p_nome text) returns text
language sql as $f$
  select split_part(split_part(p_imp, p_nome || ':', 2), ' | ', 1)
$f$;

-- as linhas: o rollback não toca dado
create function pg_temp.f70b_linhas() returns text
language sql as $f$
  select md5(coalesce((select string_agg(md5(t::text), '' order by t.id) from public.ativos t), '') || '#' ||
             coalesce((select string_agg(md5(t::text), '' order by t.id) from public.filiais t), '') || '#' ||
             coalesce((select string_agg(md5(t::text), '' order by t.id) from public.colaboradores t), '') || '#' ||
             coalesce((select string_agg(md5(t::text), '' order by t.id) from public.empresas t), '') || '#' ||
             (select count(*) from public.empresas)::text)
$f$;

-- as linhas de empresas SEM a sigla (ela é o que o desfaz tira): o resto da linha não muda
create function pg_temp.f70b_empresas_sem_sigla() returns text
language sql as $f$
  select coalesce(string_agg(md5((to_jsonb(e) - 'sigla'::text)::text), '' order by e.id), '') from public.empresas e
$f$;

-- o ANTES (a cadeia inteira, com a F70B)
select set_config('f70brb.antes', pg_temp.f70b_impressao(), true),
       set_config('f70brb.n_antes', pg_temp.f70b_objetos()::text, true),
       set_config('f70brb.ctx_antes', pg_temp.f70b_ctx(), true),
       set_config('f70brb.pecas_antes', pg_temp.f70b_pecas(), true),
       set_config('f70brb.sigla_antes', coalesce((select string_agg(e.sigla, ',' order by e.id) from public.empresas e), ''), true),
       set_config('f70brb.linhas_antes', pg_temp.f70b_linhas(), true),
       set_config('f70brb.emp_antes', pg_temp.f70b_empresas_sem_sigla(), true),
       set_config('f70brb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback, a partir do estado CONTRAÍDO (o real: a 0241 aplicada; o BLOCO 1 recria a contexto_da_sessao)
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
select set_config('f70brb.depois1', pg_temp.f70b_impressao(), true),
       set_config('f70brb.n_depois1', pg_temp.f70b_objetos()::text, true),
       set_config('f70brb.ctx_depois1', pg_temp.f70b_ctx(), true),
       set_config('f70brb.pecas_depois1', pg_temp.f70b_pecas(), true),
       set_config('f70brb.linhas_depois1', pg_temp.f70b_linhas(), true),
       set_config('f70brb.vdef_depois1', (position('textos_de_colaboradores_por_empresa' in pg_get_viewdef('public.v_colaboradores_textos'::regclass)) > 0)::text, true),
       set_config('f70brb.emp_depois1', pg_temp.f70b_empresas_sem_sigla(), true);

-- de novo (idempotente)
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
select set_config('f70brb.depois2', pg_temp.f70b_impressao(), true),
       set_config('f70brb.linhas_depois2', pg_temp.f70b_linhas(), true);

-- o oráculo do byte a byte: a 0216 e a 0144 reaplicadas sobre o desfeito (o mesmo nome, create or replace) não mudam nada
\ir ../migrations/0216_porta_publica_leituras.sql
\ir ../migrations/0144_colaboradores_textos_por_nome.sql
select set_config('f70brb.pecas_oraculo', pg_temp.f70b_pecas(), true);

-- o oráculo da 0231: a função derrubada de novo e recriada pela PRÓPRIA 0231 — o mesmo corpo, a mesma ACL, o mesmo comentário
drop function public.contexto_da_sessao(uuid);
\ir ../migrations/0231_contexto_da_sessao.sql
select set_config('f70brb.ctx_da_0231', pg_temp.f70b_ctx(), true);

-- o outro caminho, o NÃO contraído: a F70B reaplicada sobre a contexto_da_sessao recriada (0231) e o desfaz de novo
\ir ../migrations/0237_empresa_sigla.sql
\ir ../migrations/0238_contexto_com_marca.sql
\ir ../migrations/0239_porta_marca.sql
\ir ../migrations/0240_colaboradores_por_empresa.sql
select set_config('f70brb.n_nc_antes', pg_temp.f70b_objetos()::text, true),
       set_config('f70brb.ctx_nc_antes', pg_temp.f70b_ctx(), true);
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
select set_config('f70brb.ctx_nc_depois', pg_temp.f70b_ctx(), true),
       set_config('f70brb.depois_nc', pg_temp.f70b_impressao(), true),
       set_config('f70brb.n_depois_nc', pg_temp.f70b_objetos()::text, true);

-- a reaplicação da F70B e da contração
\ir ../migrations/0237_empresa_sigla.sql
\ir ../migrations/0238_contexto_com_marca.sql
\ir ../migrations/0239_porta_marca.sql
\ir ../migrations/0240_colaboradores_por_empresa.sql
\ir ../migrations/0241_contracao_contexto_da_sessao.sql
select set_config('f70brb.reaplicado', pg_temp.f70b_impressao(), true),
       set_config('f70brb.n_reaplicado', pg_temp.f70b_objetos()::text, true),
       set_config('f70brb.ctx_reaplicado', pg_temp.f70b_ctx(), true),
       set_config('f70brb.pecas_reaplicado', pg_temp.f70b_pecas(), true),
       set_config('f70brb.sigla_reaplicado', coalesce((select string_agg(e.sigla, ',' order by e.id) from public.empresas e), ''), true),
       set_config('f70brb.linhas_reaplicado', pg_temp.f70b_linhas(), true),
       set_config('f70brb.emp_reaplicado', pg_temp.f70b_empresas_sem_sigla(), true),
       set_config('f70brb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f70brb.antes');
  v_d1     text := current_setting('f70brb.depois1');
begin
  raise notice '(medição) a sigla de antes: %; o contexto depois do desfaz: %', current_setting('f70brb.sigla_antes'), current_setting('f70brb.ctx_depois1');
  if pg_temp.assert_zero_de('rb0 antes do rollback, o que a F70B pôs existe (a coluna sigla, o CHECK, contexto_com_marca, a função invoker, a view por filial e o pedido marca na porta)',
       (current_setting('f70brb.n_antes')::int <> 6)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1 depois do F70B-desfaz nada da F70B sobrou (os 6 objetos) e a contexto_da_sessao, que a contração derrubara, voltou com o corpo, a ACL e o comentário da 0231' ||
       case when current_setting('f70brb.n_depois1')::int <> 0 then ' — sobraram ' || current_setting('f70brb.n_depois1') else '' end,
       current_setting('f70brb.n_depois1')::int
       + (current_setting('f70brb.ctx_antes') <> '∅')::int
       + (current_setting('f70brb.ctx_depois1') = '∅')::int
       + (current_setting('f70brb.ctx_depois1') <> current_setting('f70brb.ctx_da_0231'))::int, 9) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 relatorio_publico_dados e v_colaboradores_textos voltaram aos corpos da 0216 e da 0144, byte a byte (a reaplicação das duas migrations não muda corpo, ACL, comentário, reloptions, colunas)' ||
       case when current_setting('f70brb.pecas_depois1') <> current_setting('f70brb.pecas_oraculo')
            then ' — desfaz: ' || replace(current_setting('f70brb.pecas_depois1'), E'\n', ' // ') || ' · migrations: ' || replace(current_setting('f70brb.pecas_oraculo'), E'\n', ' // ') else '' end,
       (current_setting('f70brb.pecas_depois1') <> current_setting('f70brb.pecas_oraculo'))::int
       + (current_setting('f70brb.pecas_depois1') = current_setting('f70brb.pecas_antes'))::int
       + current_setting('f70brb.vdef_depois1')::boolean::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 depois do desfaz o catálogo difere do de antes só no que a F70B pôs: funções, tabelas e views, colunas, views (relacl/reloptions) e restrições mudam; índices, gatilhos e policies são os MESMOS',
       (pg_temp.f70b_parte(v_d1, 'funcoes') = pg_temp.f70b_parte(v_ant, 'funcoes'))::int
       + (pg_temp.f70b_parte(v_d1, 'tabelas') = pg_temp.f70b_parte(v_ant, 'tabelas'))::int
       + (pg_temp.f70b_parte(v_d1, 'colunas') = pg_temp.f70b_parte(v_ant, 'colunas'))::int
       + (pg_temp.f70b_parte(v_d1, 'restricoes') = pg_temp.f70b_parte(v_ant, 'restricoes'))::int
       + (pg_temp.f70b_parte(v_d1, 'indices') <> pg_temp.f70b_parte(v_ant, 'indices'))::int
       + (pg_temp.f70b_parte(v_d1, 'gatilhos') <> pg_temp.f70b_parte(v_ant, 'gatilhos'))::int
       + (pg_temp.f70b_parte(v_d1, 'policies') <> pg_temp.f70b_parte(v_ant, 'policies'))::int, 7) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 rodar o F70B-desfaz de novo é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f70brb.depois2') <> v_d1 then ' — depois: ' || current_setting('f70brb.depois2') || ' · uma vez: ' || v_d1 else '' end,
       (current_setting('f70brb.depois2') <> v_d1)::int
       + (current_setting('f70brb.linhas_depois2') <> current_setting('f70brb.linhas_depois1'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5 com a contexto_da_sessao já recriada (o estado não contraído) o desfaz não a altera (mesmo corpo, ACL e comentário, igual à da 0231) e o resto da impressão é o do caminho contraído' ||
       case when current_setting('f70brb.ctx_nc_depois') <> current_setting('f70brb.ctx_nc_antes')
            then ' — depois: ' || current_setting('f70brb.ctx_nc_depois') || ' · antes: ' || current_setting('f70brb.ctx_nc_antes') else '' end,
       (current_setting('f70brb.n_nc_antes')::int <> 6)::int
       + (current_setting('f70brb.ctx_nc_antes') = '∅')::int
       + (current_setting('f70brb.ctx_nc_antes') <> current_setting('f70brb.ctx_da_0231'))::int
       + (current_setting('f70brb.ctx_nc_depois') <> current_setting('f70brb.ctx_nc_antes'))::int
       + (current_setting('f70brb.depois_nc') <> v_d1)::int
       + (current_setting('f70brb.n_depois_nc')::int <> 0)::int, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb6 reaplicar 0237–0241 devolve a impressão de antes, byte a byte (a coluna, a função, a view por filial, a porta, a leitura de colaboradores e a contração), com a sigla da única empresa' ||
       case when current_setting('f70brb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f70brb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f70brb.reaplicado') <> v_ant)::int
       + (current_setting('f70brb.n_reaplicado')::int <> 6)::int
       + (current_setting('f70brb.ctx_reaplicado') <> current_setting('f70brb.ctx_antes'))::int
       + (current_setting('f70brb.ctx_reaplicado') <> '∅')::int
       + (current_setting('f70brb.pecas_reaplicado') <> current_setting('f70brb.pecas_antes'))::int
       + (current_setting('f70brb.sigla_reaplicado') <> current_setting('f70brb.sigla_antes'))::int, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb7 o rollback não toca dado (ativos, filiais, colaboradores; empresas menos a sigla) e o ledger não é reescrito, em nenhum passo',
       (current_setting('f70brb.emp_depois1') <> current_setting('f70brb.emp_antes'))::int
       + (current_setting('f70brb.emp_reaplicado') <> current_setting('f70brb.emp_antes'))::int
       + (current_setting('f70brb.linhas_reaplicado') <> current_setting('f70brb.linhas_antes'))::int
       + (current_setting('f70brb.ledger_depois') <> current_setting('f70brb.ledger_antes'))::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f70b_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
