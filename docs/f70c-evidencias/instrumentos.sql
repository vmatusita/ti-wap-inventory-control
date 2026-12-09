-- F70C — os instrumentos de catálogo e contagem do "antes" e das provas (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, cargo, contagem, plano e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum
-- valor de linha, id, e-mail, nome, rótulo de senha, hash de senha ou a `amostra` das checagens sai daqui. Os três
-- domínios da WAP são configuração e podem sair. O molde é docs/f70b-evidencias/instrumentos.sql.

-- (1) O CATÁLOGO numa linha: funções (md5 do TSV nome/args/definer/md5(prosrc)/EXECUTE de anon/authenticated/
--     service_role), policies (md5 de qual/with_check), o conjunto executável por anon, as colunas e constraints de
--     `membros`, o contexto e a porta (md5 do corpo), `empresa_dominios` (os domínios da WAP, configuração) e o ledger.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
         p.proacl, p.proowner
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
),
l as (
  select concat_ws(E'\t', f.nome, f.args, f.sd, f.m,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='authenticated')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='service_role')))::int) as linha,
    f.nome, f.args, f.sd,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon'))) as anon
  from f
)
select
 (select count(*) from l) as fn_n,
 (select count(*) from l where sd) as fn_secdef,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l) as fn_md5,
 (select string_agg(nome || '(' || args || ')', ', ' order by nome, args) from l where anon) as anon_exec,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then '!' else '' end, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.membros'::regclass and a.attnum > 0 and not a.attisdropped) as membros_colunas,
 (select string_agg(c.conname, ',' order by c.conname) from pg_constraint c where c.conrelid = 'public.membros'::regclass) as membros_constraints,
 (select string_agg(t.tgname, ',' order by t.tgname) from pg_trigger t where t.tgrelid = 'public.membros'::regclass and not t.tgisinternal) as membros_gatilhos,
 (select md5(p.prosrc) from pg_proc p where p.oid = 'public.contexto_com_marca(uuid)'::regprocedure) as contexto_md5,
 (select md5(p.prosrc) from pg_proc p where p.oid = 'public.relatorio_publico_dados(text,text,text,jsonb)'::regprocedure) as porta_md5,
 (select count(*) from public.empresa_dominios) as dominios_n,
 (select string_agg(d.dominio, ',' order by d.dominio desc) from public.empresa_dominios d where d.empresa_id = public.empresa_legada()) as dominios_wap_desc,
 (select count(distinct d.created_at) from public.empresa_dominios d where d.empresa_id = public.empresa_legada()) as dominios_wap_created_at_distintos,
 (select count(*) from public.plataforma_admins) as plataforma_n,
 (select count(*) from public.empresas) as empresas_n,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *)
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens, now() as medido_em;

-- (3) A 14ª CHECAGEM ANTES DE A CHAVE EXISTIR (decisões 12/13 do PLAN-F70C) e a HEURÍSTICA do rótulo (fato 11).
--     A regra: conta com perfil NÃO arquivado, fora de plataforma_admins, com ALGUMA membership; o login DESEJADO é
--     "bloqueado" ⇔ nenhuma membership ATIVA; o REAL é banned_until no futuro. Divergente = desejado ≠ real.
--     Só contagens, partidas nos dois sentidos. E: perfis não arquivados, fora da plataforma, sem membership nenhuma
--     (o que a heurística "sem membership = suporte" rotula errado), e as memberships por situação.
with contas as (
  select u.id,
         coalesce(u.banned_until > now(), false) as banido,
         exists (select 1 from public.membros m where m.profile_id = u.id and m.ativo) as tem_ativo
    from auth.users u
    join public.profiles p on p.id = u.id
   where p.excluido_em is null
     and not exists (select 1 from public.plataforma_admins pa where pa.profile_id = u.id)
     and exists (select 1 from public.membros m where m.profile_id = u.id)
)
select
  (select count(*) from contas where banido = tem_ativo) as login_divergente_total,
  (select count(*) from contas where banido and tem_ativo) as bloqueada_com_vinculo_ativo,
  (select count(*) from contas where not banido and not tem_ativo) as liberada_sem_vinculo_ativo,
  (select count(*) from contas) as contas_no_universo,
  (select count(*) from public.profiles p
    where p.excluido_em is null
      and not exists (select 1 from public.plataforma_admins pa where pa.profile_id = p.id)
      and not exists (select 1 from public.membros m where m.profile_id = p.id)) as perfis_sem_membership_fora_da_plataforma,
  (select count(*) from public.membros) as membros_n,
  (select count(*) from public.membros where ativo) as membros_ativos,
  (select count(*) from public.membros where not ativo) as membros_inativos,
  (select count(*) from public.profiles where excluido_em is not null) as perfis_arquivados,
  now() as medido_em;

-- (4) A LISTA DE USUÁRIOS CONTA A CONTA (o molde do bloco (5) da F70B): um `do` que termina SEMPRE em raise exception,
--     com transaction_read_only; o BANCO confirma o alvo (rotulo_de_ambiente(): 'desenvolvimento' no ensaio, NULL em
--     produção). Como o DONO: os administradores ATIVOS da WAP (perfil não arquivado), as contas da plataforma e os
--     membros ativos não-admin da WAP; e o conjunto das memberships ATIVAS da WAP. Depois, como `authenticated`, com as
--     claims de CADA conta, o vetor de `contas_da_empresa(WAP)`:
--       n = linhas · at = linhas cuja membership na WAP está ativa · ban = banido · out = ativo_em_outra_empresa
--       h = md5 das linhas (id, email, banido, ativo_em_outra_empresa) ordenadas por id — SEM ultimo_acesso, que anda
--     ou 'R42501' para quem é recusado. Sai: quantas contas por grupo, o md5 da lista POSICIONAL de vetores (as contas na
--     ordem do id, que não sai) e o histograma. Nenhum id, e-mail ou nome. Troque v_alvo — o banco recusa o outro.
--     Depois do apply, o MESMO bloco (o vetor não muda de forma).
do $f70c$
declare
  v_alvo    constant text := 'producao';
  v_rotulo  text;
  v_wap     uuid;
  v_admins  uuid[];
  v_plat    uuid[];
  v_outros  uuid[];
  v_ativos  uuid[];
  v_uid     uuid;
  v_vet     text;
  v_va      text[] := '{}';
  v_vp      text[] := '{}';
  v_vo      text[] := '{}';
begin
  perform set_config('transaction_read_only', 'on', true);
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F70C_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  select array_agg(m.profile_id order by m.profile_id) into v_admins
    from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = v_wap and m.papel = 'admin' and m.ativo and p.excluido_em is null;
  select array_agg(pa.profile_id order by pa.profile_id) into v_plat
    from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id
   where p.excluido_em is null;
  select array_agg(m.profile_id order by m.profile_id) into v_outros
    from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = v_wap and m.papel <> 'admin' and m.ativo and p.excluido_em is null;
  select array_agg(m.profile_id) into v_ativos
    from public.membros m where m.empresa_id = v_wap and m.ativo;

  perform set_config('role', 'authenticated', true);
  foreach v_uid in array coalesce(v_admins, '{}'::uuid[]) || coalesce(v_plat, '{}'::uuid[]) || coalesce(v_outros, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      select concat_ws('|',
               'n=' || count(*),
               'at=' || count(*) filter (where c.id = any (coalesce(v_ativos, '{}'::uuid[]))),
               'ban=' || count(*) filter (where c.banido),
               'out=' || count(*) filter (where c.ativo_em_outra_empresa),
               'h=' || coalesce(md5(string_agg(concat_ws(E'\t', c.id, c.email, c.banido, c.ativo_em_outra_empresa), E'\n' order by c.id)), '-'))
        into v_vet
        from public.contas_da_empresa(v_wap) c;
    exception when insufficient_privilege then
      v_vet := 'R42501';
    end;
    if v_uid = any (coalesce(v_admins, '{}'::uuid[])) then v_va := v_va || v_vet;
    elsif v_uid = any (coalesce(v_plat, '{}'::uuid[])) then v_vp := v_vp || v_vet;
    else v_vo := v_vo || v_vet; end if;
  end loop;

  raise exception 'F70C_CONTA_A_CONTA %', jsonb_build_object(
    'alvo', v_alvo,
    'admins_wap', coalesce(array_length(v_admins, 1), 0),
    'admins_md5', md5(array_to_string(v_va, E'\n')),
    'admins_histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_va) as v group by v) as h),
    'plataforma', coalesce(array_length(v_plat, 1), 0),
    'plataforma_histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_vp) as v group by v) as h),
    'nao_admins_ativos', coalesce(array_length(v_outros, 1), 0),
    'nao_admins_histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_vo) as v group by v) as h),
    'medido_em', now());
end $f70c$;
