-- F68B — a conferência DEPOIS de cada apply (só catálogo; nenhum valor de linha). Rodada pelo MCP `execute_sql` no ensaio e
-- em produção, depois de cada migration: o md5 do prosrc e do comentário de cada função da fase (= o calculado do arquivo,
-- G-apply/0-pre-apply.txt), o desenho de cada uma (definer, search_path, quem executa), o TSV das 121 funções fora da fase
-- (= o de antes, byte a byte), as policies (= o de antes), quem anon executa (as duas portas, e só elas) e o ledger.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
f as (select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
             left(md5(pg_get_functiondef(p.oid)), 10) as d, p.proacl, p.proowner, p.oid, p.proconfig
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'),
l as (select concat_ws(E'\t', f.nome, f.args, f.sd, f.m, f.d,
   (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type='EXECUTE' and x.grantee=(select oid from r where rolname='anon')))::int,
   (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type='EXECUTE' and x.grantee=(select oid from r where rolname='authenticated')))::int,
   (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type='EXECUTE' and x.grantee=(select oid from r where rolname='service_role')))::int,
   (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type='EXECUTE' and x.grantee=0))::int) as linha, f.* from f)
select
  (select count(*) from l) as fn_n,
  (select count(*) from l where sd) as fn_secdef,
  (select md5(string_agg(linha, E'\n' order by nome, args)) from l
    where nome not like 'relatorio\_publico\_ler\_%' and nome not in ('relatorio_publico_dados', 'registrar_tentativa_senha')) as fn_md5_outras,
  (select string_agg(nome || ' prosrc=' || m || ' comentario=' || md5(coalesce(obj_description(oid, 'pg_proc'), '')) ||
          ' sd=' || sd::text || ' cfg=' || coalesce(array_to_string(proconfig, ','), '-') ||
          ' exec(anon,auth,svc,public)=' || split_part(linha, E'\t', 6) || split_part(linha, E'\t', 7) || split_part(linha, E'\t', 8) || split_part(linha, E'\t', 9),
          ' | ' order by nome)
     from l where nome like 'relatorio\_publico\_%') as porta,
  (select string_agg(nome, ', ' order by nome) from l where split_part(linha, E'\t', 6) = '1') as anon_exec,
  (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
  (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
  (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
  (select max(version) || ' ' || (select name from supabase_migrations.schema_migrations order by version desc limit 1) from supabase_migrations.schema_migrations) as ledger_ultima;
