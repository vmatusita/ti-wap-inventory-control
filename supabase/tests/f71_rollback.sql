-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F71 (09/12/2026) — supabase/rollback/F71-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F71 — a migration 0248):
--   rb0 antes: o que a F71 pôs existe (a função versoes_visiveis_desde: 1);
--   rb1 depois do F71-desfaz.sql nada da F71 sobrou (0);
--   rb2 a impressão do catálogo (funções com corpo/definer/EXECUTE/comentário; tabelas e views; colunas; restrições; índices;
--       gatilhos; policies) depois do desfaz difere da de antes SÓ nas funções; o resto é o MESMO;
--   rb3 rodar de novo é igual a rodar uma vez (idempotente);
--   rb4 reaplicar a 0248 devolve a impressão de antes, byte a byte (o ciclo), e a peça (corpo, ACL, comentário, definer,
--       volatilidade, search_path, retorno) igual;
--   rb5 o rollback não toca dado: empresas, membros, profiles, plataforma_admins e a trilha não mudam em nenhum passo, e o
--       ledger não é reescrito.
--
-- ⚠ A ordem real em produção está no cabeçalho do F71-desfaz.sql: o revert do app e o deploy ANTES, o arquivo inteiro depois.
-- Tudo dentro de begin; … rollback;. Nenhuma fixture: a 0248 não tem guarda de dado.
-- =====================================================================================================================

begin;

-- F72 (10/12/2026): este roteiro mede o seu universo SEM a F72 (as 19 policies de leitura sem o piso, 0249–0253): o F72-desfaz.sql
-- roda ANTES de qualquer medida (ele é idempotente; o ensaio dele é tests/f72_rollback.sql) — e é o primeiro rollback do roteiro.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql

create function pg_temp.f71_impressao() returns text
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
           '|' || md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')) || '|' || md5(coalesce(col_description(c.oid, a.attnum), '')) as x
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

-- o que a F71 pôs (1; 0 = o estado de antes da 0248)
create function pg_temp.f71_objetos() returns int
language sql as $f$
  select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'versoes_visiveis_desde'
$f$;

-- a peça: corpo, ACL, comentário, definer, volatilidade, search_path e retorno
create function pg_temp.f71_peca() returns text
language sql as $f$
  select coalesce(string_agg(p.proname || ':' || md5(p.prosrc) || '|' || coalesce(p.proacl::text, '') || '|'
                    || md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) || '|' || p.prosecdef::text || '|'
                    || p.provolatile::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|'
                    || pg_get_function_result(p.oid), ';' order by p.oid), '∅')
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'versoes_visiveis_desde'
$f$;

-- uma parte da impressão (funcoes, tabelas, colunas, visoes, restricoes, indices, gatilhos, policies)
create function pg_temp.f71_parte(p_imp text, p_nome text) returns text
language sql as $f$
  select split_part(split_part(p_imp, p_nome || ':', 2), ' | ', 1)
$f$;

-- as linhas: o rollback não toca dado
create function pg_temp.f71_linhas() returns text
language sql as $f$
  select md5(coalesce((select string_agg(md5(e::text), '' order by e.id) from public.empresas e), '') || '#' ||
             coalesce((select string_agg(md5(m::text), '' order by m.id) from public.membros m), '') || '#' ||
             coalesce((select string_agg(md5(p::text), '' order by p.id) from public.profiles p), '') || '#' ||
             (select count(*) from public.eventos_admin)::text || '#' ||
             (select count(*) from public.plataforma_admins)::text)
$f$;

-- o ANTES (a cadeia inteira, com a F71)
select set_config('f71rb.antes', pg_temp.f71_impressao(), true),
       set_config('f71rb.n_antes', pg_temp.f71_objetos()::text, true),
       set_config('f71rb.peca_antes', pg_temp.f71_peca(), true),
       set_config('f71rb.linhas_antes', pg_temp.f71_linhas(), true),
       set_config('f71rb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback
-- F72 (10/12/2026): o desfaz da F72 sai antes do F71-desfaz (já aplicado no topo; idempotente).
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
select set_config('f71rb.depois1', pg_temp.f71_impressao(), true),
       set_config('f71rb.n_depois1', pg_temp.f71_objetos()::text, true),
       set_config('f71rb.linhas_depois1', pg_temp.f71_linhas(), true);

-- de novo (idempotente)
-- F72 (10/12/2026): o desfaz da F72 sai antes do F71-desfaz (já aplicado no topo; idempotente).
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
select set_config('f71rb.depois2', pg_temp.f71_impressao(), true),
       set_config('f71rb.linhas_depois2', pg_temp.f71_linhas(), true);

-- a reaplicação da F71
\ir ../migrations/0248_versoes_por_empresa.sql
select set_config('f71rb.reaplicado', pg_temp.f71_impressao(), true),
       set_config('f71rb.n_reaplicado', pg_temp.f71_objetos()::text, true),
       set_config('f71rb.peca_reaplicada', pg_temp.f71_peca(), true),
       set_config('f71rb.linhas_reaplicado', pg_temp.f71_linhas(), true),
       set_config('f71rb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f71rb.antes');
  v_d1     text := current_setting('f71rb.depois1');
begin
  if pg_temp.assert_zero_de('rb0 antes do rollback, o que a F71 pôs existe (a função versoes_visiveis_desde)' ||
       case when current_setting('f71rb.n_antes')::int <> 1 then ' — contadas ' || current_setting('f71rb.n_antes') else '' end,
       (current_setting('f71rb.n_antes')::int <> 1)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1 depois do F71-desfaz nada da F71 sobrou (a função)' ||
       case when current_setting('f71rb.n_depois1')::int <> 0 then ' — sobraram ' || current_setting('f71rb.n_depois1') else '' end,
       current_setting('f71rb.n_depois1')::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 depois do desfaz o catálogo difere do de antes só nas funções: tabelas, colunas, views, restrições, índices, gatilhos e policies são os MESMOS',
       (pg_temp.f71_parte(v_d1, 'funcoes') = pg_temp.f71_parte(v_ant, 'funcoes'))::int
       + (pg_temp.f71_parte(v_d1, 'colunas') <> pg_temp.f71_parte(v_ant, 'colunas'))::int
       + (pg_temp.f71_parte(v_d1, 'restricoes') <> pg_temp.f71_parte(v_ant, 'restricoes'))::int
       + (pg_temp.f71_parte(v_d1, 'tabelas') <> pg_temp.f71_parte(v_ant, 'tabelas'))::int
       + (pg_temp.f71_parte(v_d1, 'visoes') <> pg_temp.f71_parte(v_ant, 'visoes'))::int
       + (pg_temp.f71_parte(v_d1, 'indices') <> pg_temp.f71_parte(v_ant, 'indices'))::int
       + (pg_temp.f71_parte(v_d1, 'gatilhos') <> pg_temp.f71_parte(v_ant, 'gatilhos'))::int
       + (pg_temp.f71_parte(v_d1, 'policies') <> pg_temp.f71_parte(v_ant, 'policies'))::int, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 rodar o F71-desfaz de novo é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f71rb.depois2') <> v_d1 then ' — depois: ' || current_setting('f71rb.depois2') || ' · uma vez: ' || v_d1 else '' end,
       (current_setting('f71rb.depois2') <> v_d1)::int
       + (current_setting('f71rb.linhas_depois2') <> current_setting('f71rb.linhas_depois1'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 reaplicar a 0248 devolve a impressão de antes, byte a byte (o ciclo), e a mesma peça (corpo, ACL, comentário, definer, volatilidade, search_path, retorno)' ||
       case when current_setting('f71rb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f71rb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f71rb.reaplicado') <> v_ant)::int
       + (current_setting('f71rb.n_reaplicado')::int <> 1)::int
       + (current_setting('f71rb.peca_reaplicada') <> current_setting('f71rb.peca_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5 o rollback não toca dado (empresas, membros, profiles, a trilha, plataforma_admins) e o ledger não é reescrito, em nenhum passo',
       (current_setting('f71rb.linhas_depois1') <> current_setting('f71rb.linhas_antes'))::int
       + (current_setting('f71rb.linhas_reaplicado') <> current_setting('f71rb.linhas_antes'))::int
       + (current_setting('f71rb.ledger_depois') <> current_setting('f71rb.ledger_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f71_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
