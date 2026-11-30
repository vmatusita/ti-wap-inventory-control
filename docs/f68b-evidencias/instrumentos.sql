-- F68B — os instrumentos de catálogo do "antes" e do "depois" (só leitura; só nome de objeto, texto de esquema, config e
-- hash). O (1) e o (2) são os da F68 (docs/f68-evidencias/instrumentos.sql), reunidos numa linha só.

-- (1)+(2)+(config) numa linha: funções de public (n, secdef, md5 do TSV), as executáveis por anon, policies (n, md5),
-- policies que citam anon/public, o proconfig das portas, o rolconfig e o ledger.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
         left(md5(pg_get_functiondef(p.oid)), 10) as d, p.proacl, p.proowner, p.oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
),
l as (
  select concat_ws(E'\t', f.nome, f.args, f.sd, f.m, f.d,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='authenticated')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='service_role')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = 0))::int) as linha, f.nome, f.args, f.sd
  from f
)
select
 (select count(*) from l) as fn_n,
 (select count(*) from l where sd) as fn_secdef,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l) as fn_md5,
 -- (3) "as outras": o mesmo TSV sem as funções que a F68B cria/recria/derruba
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l
   where nome not like 'relatorio\_publico\_ler\_%' and nome not in ('relatorio_publico_dados', 'registrar_tentativa_senha')) as fn_md5_outras,
 (select string_agg(nome||'('||args||')', '; ' order by nome) from l where split_part(linha, E'\t', 6) = '1') as anon_exec,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select count(*) from pg_policies where schemaname in ('public','storage') and (roles::text[] && array['anon','public'])) as pol_anon_public,
 (select string_agg(p.proname||'='||coalesce(array_to_string(p.proconfig, ','),'-'), ' | ' order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'relatorio_publico_%') as porta_proconfig,
 (select string_agg(rolname||'='||coalesce(array_to_string(rolconfig, ','),'-'), ' | ' order by rolname) from pg_roles where rolname in ('anon','authenticated','service_role','authenticator')) as rolconfig,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select max(version) from supabase_migrations.schema_migrations) as ledger_max;

-- (4) as contagens: senhas por formato e status, sessões, contadores, backups (NUNCA rótulo, hash ou token)
select
 (select count(*) from public.senhas_acesso where hash like 'scrypt$%') as senhas_scrypt,
 (select count(*) from public.senhas_acesso where hash like '$2%') as senhas_bcrypt,
 (select count(*) from public.senhas_acesso where ativa) as senhas_ativas,
 (select count(*) from public.senhas_acesso where not ativa) as senhas_revogadas,
 (select count(*) from public.senhas_acesso where ativa and hash like '$2%') as bcrypt_ativas,
 (select count(*) from public.sessoes_visualizador) as sessoes_total,
 (select count(*) from public.sessoes_visualizador where encerrada_em is null and vence_em > now()) as sessoes_abertas,
 (select count(*) from public.porta_tentativas) as porta_tentativas,
 (select count(*) from public.backups_migration) as backups_migration;

-- (5) a janela da contração: registrar_tentativa_senha por papel (track=top; o app era service_role)
select r.rolname, sum(s.calls) as chamadas
  from extensions.pg_stat_statements s join pg_roles r on r.oid = s.userid
 where s.query ilike '%registrar_tentativa_senha%'
 group by 1 order by 1;

-- (6) as 13 checagens — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *)
select c.chave, c.total from public.checagens_integridade_nucleo() c order by c.chave;
