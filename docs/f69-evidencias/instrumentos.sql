-- F69 — os instrumentos de catálogo e contagem do "antes" e do "depois" (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum valor de linha,
-- id, e-mail, nome, rótulo de senha, hash de senha ou a `amostra` das checagens sai daqui.

-- (1) catálogo numa linha: funções de public (n, secdef, md5 do TSV de assinatura + md5(prosrc) + ACL), as executáveis por
--     anon, policies (n, md5; e o md5 SEM a policy de leitura de profiles — a única que a F69 toca), o handle_new_user
--     (md5 do corpo e proconfig), a policy de leitura de profiles (md5 e texto), os gatilhos de auth.users, os índices de
--     e-mail de auth.users e o ledger. O molde é o instrumento (1)+(2) da F68B.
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
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l where nome <> 'handle_new_user') as fn_md5_sem_handle,
 (select string_agg(nome||'('||args||')', '; ' order by nome) from l where split_part(linha, E'\t', 6) = '1') as anon_exec,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage') and not (tablename = 'profiles' and policyname = 'leitura operador')) as pol_md5_fora_profiles,
 (select md5(p.prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='handle_new_user') as handle_new_user_md5,
 (select coalesce(array_to_string(p.proconfig, ','),'-') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='handle_new_user') as handle_new_user_config,
 (select md5(coalesce(qual,'')) from pg_policies where schemaname='public' and tablename='profiles' and policyname='leitura operador') as profiles_leitura_md5,
 (select qual from pg_policies where schemaname='public' and tablename='profiles' and policyname='leitura operador') as profiles_leitura_qual,
 (select string_agg(policyname||'/'||cmd, '; ' order by policyname) from pg_policies where schemaname='public' and tablename='profiles') as profiles_policies,
 (select string_agg(tgname||':'||tgenabled::text, ', ' order by tgname) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal) as gatilhos_auth_users,
 (select string_agg(indexname, ', ' order by indexname) from pg_indexes where schemaname='auth' and tablename='users' and indexdef ilike '%email%') as indices_email_auth,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select max(version) from supabase_migrations.schema_migrations) as ledger_max,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg;

-- (2) as identidades (fatos 3 e 4) — só contagem
select jsonb_build_object(
 'empresas', (select count(*) from public.empresas),
 'perfis', (select count(*) from public.profiles),
 'perfis_arquivados', (select count(*) from public.profiles where excluido_em is not null),
 'contas_auth', (select count(*) from auth.users),
 'contas_banidas_agora', (select count(*) from auth.users where banned_until > now()),
 'contas_com_banned_until', (select count(*) from auth.users where banned_until is not null),
 'contas_nunca_entraram', (select count(*) from auth.users where last_sign_in_at is null),
 'contas_sem_perfil', (select count(*) from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)),
 'perfis_sem_conta', (select count(*) from public.profiles p where not exists (select 1 from auth.users u where u.id = p.id)),
 'perfis_sem_conta_nao_arquivados', (select count(*) from public.profiles p where p.excluido_em is null and not exists (select 1 from auth.users u where u.id = p.id)),
 'memberships', (select count(*) from public.membros),
 'contas_com_2_ou_mais_empresas', (select count(*) from (select profile_id from public.membros group by 1 having count(distinct empresa_id) > 1) x),
 'perfis_sem_membership', (select count(*) from public.profiles p where not exists (select 1 from public.membros m where m.profile_id = p.id)),
 'por_cargo_situacao', (select jsonb_object_agg(k, n) from (select m.papel::text || case when m.ativo then '' else '_inativo' end as k, count(*) as n from public.membros m group by 1) x),
 'inativos_arquivados', (select count(*) from public.membros m join public.profiles p on p.id = m.profile_id where not m.ativo and p.excluido_em is not null),
 'plataforma_admins', (select count(*) from public.plataforma_admins),
 'plataforma_que_e_dev', (select count(*) from public.plataforma_admins pa where exists (select 1 from public.membros m where m.profile_id = pa.profile_id and m.papel = 'dev')),
 'vinculos_filial', (select count(*) from public.operador_filiais),
 'vinculos_filial_de_dev', (select count(*) from public.operador_filiais vf join public.membros m on m.id = vf.membro_id where m.papel = 'dev'),
 'emails_por_dominio', (select jsonb_object_agg(d, n) from (select case when lower(email) like '%@wap.ind.br' then '@wap.ind.br' when lower(email) like '%@wap.com.br' then '@wap.com.br' when lower(email) like '%@stefanini.com' then '@stefanini.com' when email is null then '(nulo)' else '(outro)' end as d, count(*) as n from auth.users group by 1) x)
) as identidades;

-- (3) as 13 checagens (SÓ chave e total — a coluna amostra traz VALORES REAIS: nunca select *), as senhas por formato e
--     situação (NUNCA rótulo ou hash) e os eventos de convite (a janela da contração, decisão 4)
select
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens,
 (select jsonb_build_object(
   'scrypt', (select count(*) from public.senhas_acesso where hash like 'scrypt$%'),
   'bcrypt', (select count(*) from public.senhas_acesso where hash like '$2%'),
   'outro_formato', (select count(*) from public.senhas_acesso where hash not like 'scrypt$%' and hash not like '$2%'),
   'ativas', (select count(*) from public.senhas_acesso where ativa),
   'revogadas', (select count(*) from public.senhas_acesso where not ativa),
   'scrypt_ativas', (select count(*) from public.senhas_acesso where ativa and hash like 'scrypt$%'),
   'bcrypt_ativas', (select count(*) from public.senhas_acesso where ativa and hash like '$2%'),
   'por_empresa', (select count(distinct empresa_id) from public.senhas_acesso))) as senhas,
 (select count(*) from public.eventos_admin where acao = 'convite_gerado') as eventos_convite_gerado,
 (select count(*) from public.eventos_admin) as eventos_admin_total;

-- (4) A RÉGUA DA LISTA DE USUÁRIOS — o instrumento SQL do caminho VELHO (o `listarUsuarios` de `main` em 1.77.0:
--     profiles vivos × a membership na legada × a conta do Auth). A tupla por pessoa é a da ordem — id, cargo, situação,
--     banido (banned_until > now()), último acesso (em MILISSEGUNDOS desde a época: é o que o Date.parse do JS dá do
--     texto do GoTrue, que tem microssegundos) e md5 do e-mail —, e mais uma régua "com vínculos" (as filiais de escrita
--     na legada, em ordem). Sai SÓ o md5 do conjunto ordenado por id e o tamanho. No ensaio, o script
--     `docs/f69-evidencias/antes/regua-usuarios-velho.mts.txt` (o caminho velho em TS, com listUsers, pelo client
--     administrativo do ensaio) tem de dar o MESMO md5: é a prova de que este SQL é o caminho velho.
with l as (
  select p.id,
         m.papel::text as papel,
         m.ativo,
         coalesce(u.banned_until > now(), false) as banido,
         case when u.last_sign_in_at is null then '' else floor(extract(epoch from u.last_sign_in_at) * 1000)::bigint::text end as ultimo,
         case when u.email is null then '' else md5(u.email) end as email_md5,
         coalesce((select string_agg(vf.filial_id::text, ',' order by vf.filial_id) from public.operador_filiais vf
                    where vf.usuario_id = p.id and vf.empresa_id = public.empresa_legada()), '') as vinculos
    from public.profiles p
    join public.membros m on m.profile_id = p.id and m.empresa_id = public.empresa_legada()
    left join auth.users u on u.id = p.id
   where p.excluido_em is null
)
select count(*) as n,
       md5(string_agg(concat_ws('|', id, papel, ativo, banido, ultimo, email_md5), E'\n' order by id)) as regua,
       md5(string_agg(concat_ws('|', id, papel, ativo, banido, ultimo, email_md5, vinculos), E'\n' order by id)) as regua_com_vinculos
  from l;
