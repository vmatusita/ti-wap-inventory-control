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

-- (4t) O MESMO (4) com as booleanas em ::text ('true'/'false') — a grafia do TS (scripts/f69/regua-pagina-usuarios.mts e
--      regua-usuarios.mts). O (4) literal passa booleanas a concat_ws, que as escreve 't'/'f' (medido em 01/12, 11:29): o
--      (4) se compara com o (7) (os dois em SQL); a página e os scripts TS se comparam com o (4t). Diferença: só
--      m.ativo::text e coalesce(u.banned_until > now(), false)::text no lugar das booleanas cruas (e p.id::text).

-- (5) OS AUTORES LEGÍVEIS (decisão 13): toda linha de uma tabela com empresa_id cuja coluna de autor aponta para
--     profiles — o autor é colega na empresa DA LINHA? Gera o SQL a partir do catálogo (as FKs para profiles); depois
--     roda o SQL gerado. Sai só a contagem por tabela.coluna (linhas com autor; autores que NÃO são membros da empresa da
--     linha). Com a policy nova, o nome de um autor fora da empresa da linha deixaria de ser legível.
select string_agg(format(
  'select %L as onde, count(*) filter (where t.%I is not null) as com_autor, count(*) filter (where t.%I is not null and not exists (select 1 from public.membros m where m.profile_id = t.%I and m.empresa_id = t.empresa_id)) as fora_da_empresa from public.%I t',
  c.conrelid::regclass::text || '.' || a.attname, a.attname, a.attname, a.attname, cl.relname), E'\nunion all\n' order by 1)
  from pg_constraint c
  join pg_class cl on cl.oid = c.conrelid
  join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
 where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and array_length(c.conkey, 1) = 1
   and exists (select 1 from pg_attribute e where e.attrelid = c.conrelid and e.attname = 'empresa_id' and not e.attisdropped);

-- (6) A JANELA DA CONTRAÇÃO (decisão 4): nenhum convite em voo — só o número.
select count(*) as convites_ultimos_30_min from public.eventos_admin
 where acao in ('convite_gerado', 'convite_reenviado') and quando > now() - interval '30 minutes';

-- (7) A RÉGUA PELO CAMINHO NOVO, em SQL (a testemunha do script scripts/f69/regua-usuarios.mts): a MESMA tupla do (4),
--     com e-mail, último acesso e bloqueio vindos de contas_da_empresa(legada) chamada com as claims de uma conta DEV da
--     plataforma (escolhida DENTRO do banco; nenhum id sai), numa transação que termina em raise exception.
do $f69r$
declare
  v_uid uuid;
  v_n bigint;
  v_r text;
  v_rv text;
begin
  perform set_config('transaction_read_only', 'on', true);
  select pa.profile_id into v_uid from public.plataforma_admins pa
    join public.membros m on m.profile_id = pa.profile_id and m.empresa_id = public.empresa_legada() and m.ativo and m.papel = 'dev'
   order by pa.created_at, pa.profile_id limit 1;
  if v_uid is null then raise exception 'F69_REGUA sem conta de plataforma'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  with c as (select * from public.contas_da_empresa(public.empresa_legada())),
  l as (
    select p.id, m.papel::text as papel, m.ativo, coalesce(c.banido, false) as banido,
           case when c.ultimo_acesso is null then '' else floor(extract(epoch from c.ultimo_acesso) * 1000)::bigint::text end as ultimo,
           case when c.email is null then '' else md5(c.email) end as email_md5,
           coalesce((select string_agg(vf.filial_id::text, ',' order by vf.filial_id) from public.operador_filiais vf
                      where vf.usuario_id = p.id and vf.empresa_id = public.empresa_legada()), '') as vinculos
      from public.membros m
      join public.profiles p on p.id = m.profile_id and p.excluido_em is null
      left join c on c.id = p.id
     where m.empresa_id = public.empresa_legada()
  )
  select count(*), md5(string_agg(concat_ws('|', id, papel, ativo, banido, ultimo, email_md5), E'\n' order by id)),
         md5(string_agg(concat_ws('|', id, papel, ativo, banido, ultimo, email_md5, vinculos), E'\n' order by id))
    into v_n, v_r, v_rv from l;
  raise exception 'F69_REGUA %', jsonb_build_object('n', v_n, 'regua', v_r, 'regua_com_vinculos', v_rv, 'medido_em', now());
end $f69r$;

-- (7b) A MESMA RÉGUA NO ENSAIO: o ensaio não tem conta de plataforma — as claims de um ADMIN ATIVO da legada (escolhido
--      dentro do banco, como no (8)); o resto é o (7) byte a byte. Rodado em 01/12 depois da expansão (G-apply/1-ensaio-apply.txt).
--      (o bloco: troque o select da plataforma por
--        select m.profile_id into v_uid from public.membros m join public.profiles p on p.id = m.profile_id
--         where m.empresa_id = public.empresa_legada() and m.ativo and m.papel = 'admin' and p.excluido_em is null
--         order by m.profile_id limit 1;)

-- (8) A PROVA VIVA NO ENSAIO (decisão 17) — DEPOIS da expansão (0218–0222). Tudo numa transação que termina em raise
--     exception (nada fica): uma conta de domínio aceito e uma de domínio de fora em auth.users (os tokens em '' — uma
--     linha com tokens NULL quebraria o listUsers do projeto, memória de 14/09, ainda que só durasse a transação); as
--     funções novas com as claims de um administrador ATIVO do ensaio (escolhido dentro do banco). Sai só contagem e
--     booleano. Recusa rodar fora do ensaio (rotulo_de_ambiente).
do $f69v$
declare
  v_id   uuid := gen_random_uuid();
  v_adm  uuid;
  v_err  text;
  v_mem  int;
  v_ct   int;
  v_r    record;
  v_sa   int;
  v_sat  int;
  v_t    boolean;
  v_m    boolean;
  v_t2   boolean;
  v_m2   boolean;
  v_o    boolean;
  v_pap  text;
begin
  if public.rotulo_de_ambiente() is distinct from 'desenvolvimento' then
    raise exception 'F69_VIVA_RECUSADA: só no ensaio';
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', 'f69.prova.viva@wap.ind.br', '',
          now(), now(), now(), '', '', '', '');
  v_mem := (select count(*) from public.membros m where m.profile_id = v_id);
  begin
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
            'f69.prova.viva@dominio-de-fora.test', '', now(), now(), now(), '', '', '', '');
    v_err := 'ACEITO';
  exception when others then v_err := left(sqlerrm, 15);
  end;
  select m.profile_id into v_adm from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = public.empresa_legada() and m.ativo and m.papel = 'admin' and p.excluido_em is null
   order by m.profile_id limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adm, 'role', 'authenticated')::text, true);
  v_ct := (select count(*) from public.contas_da_empresa(public.empresa_legada()));
  select * into v_r from public.conta_por_email(public.empresa_legada(), 'F69.Prova.Viva@wap.ind.br');
  select count(*) filter (where s.formato = 'antigo'), count(*) filter (where s.formato = 'atual') into v_sa, v_sat
    from public.senhas_acesso_da_empresa(public.empresa_legada()) s;
  select * into v_t, v_m, v_o from public.vincular_conta(public.empresa_legada(), v_id, 'consulta', '{}'::smallint[]);
  v_pap := (select m.papel::text from public.membros m where m.profile_id = v_id and m.empresa_id = public.empresa_legada());
  select * into v_t2, v_m2 from public.definir_situacao_na_empresa(public.empresa_legada(), v_id, false);
  raise exception 'F69_VIVA %', jsonb_build_object(
    'membership_da_conta_nova', v_mem, 'dominio_de_fora', v_err,
    'contas_da_empresa', v_ct,
    'busca', jsonb_build_object('existe', v_r.existe, 'membro_aqui', v_r.membro_aqui, 'papel_aqui', v_r.papel_aqui,
                                'tem_outra_empresa', v_r.tem_outra_empresa, 'dominio_aceito_aqui', v_r.dominio_aceito_aqui,
                                'nunca_entrou', v_r.nunca_entrou),
    'senhas', jsonb_build_object('antigo', v_sa, 'atual', v_sat),
    'vinculo', jsonb_build_object('tinha', v_t, 'tem', v_m, 'outra_empresa', v_o, 'papel_gravado', v_pap),
    'desativar', jsonb_build_object('tinha', v_t2, 'tem', v_m2));
end $f69v$;

-- (9) AS LEITURAS DE CONTA EM PRODUÇÃO (decisão 17), SÓ LEITURA — as claims de uma conta DEV da plataforma (escolhida
--     dentro do banco; nenhum id sai), transaction_read_only, raise exception no fim. A busca por e-mail é feita com um
--     e-mail ESCOLHIDO DENTRO do banco (o de um membro qualquer da legada) e comparada com a membership dele: sai só
--     booleano e contagem.
do $f69p$
declare
  v_uid uuid;
  v_alvo uuid;
  v_email text;
  v_r record;
  v_ct int;
  v_ct2 int;
  v_sa int;
  v_sat int;
  v_pap text;
begin
  perform set_config('transaction_read_only', 'on', true);
  select pa.profile_id into v_uid from public.plataforma_admins pa
    join public.membros m on m.profile_id = pa.profile_id and m.empresa_id = public.empresa_legada() and m.ativo and m.papel = 'dev'
   order by pa.created_at, pa.profile_id limit 1;
  select m.profile_id, u.email, m.papel::text into v_alvo, v_email, v_pap from public.membros m join auth.users u on u.id = m.profile_id
   where m.empresa_id = public.empresa_legada() and m.ativo and m.papel = 'operador' order by m.profile_id limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  v_ct := (select count(*) from public.contas_da_empresa(public.empresa_legada()));
  v_ct2 := (select count(*) from public.contas_da_empresa(public.empresa_legada()) c where c.ativo_em_outra_empresa);
  select * into v_r from public.conta_por_email(public.empresa_legada(), upper(v_email));
  select count(*) filter (where s.formato = 'antigo'), count(*) filter (where s.formato = 'atual') into v_sa, v_sat
    from public.senhas_acesso_da_empresa(public.empresa_legada()) s;
  raise exception 'F69_PROD %', jsonb_build_object(
    'contas_da_empresa', v_ct, 'ativas_em_outra_empresa', v_ct2,
    'busca_acha_o_membro', v_r.existe and v_r.conta_id = v_alvo and v_r.membro_aqui and v_r.papel_aqui::text = v_pap,
    'busca_sem_outra_empresa', not v_r.tem_outra_empresa, 'busca_dominio_aceito', v_r.dominio_aceito_aqui,
    'sou_dev_aqui', v_r.sou_dev_aqui, 'sou_plataforma', v_r.sou_plataforma,
    'senhas', jsonb_build_object('antigo', v_sa, 'atual', v_sat));
end $f69p$;
