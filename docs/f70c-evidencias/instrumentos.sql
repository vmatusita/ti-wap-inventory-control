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

-- (5) A PROVA VIVA DEPOIS DO APPLY — SÓ LEITURA, um `do` que termina SEMPRE em raise exception, com transaction_read_only e o
--     alvo confirmado pelo BANCO (rotulo_de_ambiente()). Como o DONO resolve os grupos (antes do set role: "claims antes do
--     set role"); depois, como `authenticated`, com as claims de cada conta:
--       · dominios_da_empresa(WAP) com cada administrador ativo da WAP → a lista, na ordem da tela (configuração: pode sair);
--         com cada membro ativo não-admin → 'R42501';
--       · contas_da_plataforma() com cada conta da plataforma → a contagem; com cada administrador da WAP → 'R42501';
--       · ids_do_suporte_do_sistema() com cada membro ativo da WAP → a contagem, e quantos NÃO são de plataforma_admins (0);
--       · dev_checagem_login_divergente() com cada conta da plataforma → o total (a 14ª); com um administrador → 'R42501';
--       · login_bloqueado_desejado(WAP, x) com um administrador, para cada membro da WAP, contra a regra lida como o dono
--         (login_bloqueio_desejado) → quantas divergem (0).
--     Sai: contagens, histogramas e os três domínios da WAP. Nenhum id, e-mail ou nome. Troque v_alvo — o banco recusa o outro.
do $f70c$
declare
  v_alvo    constant text := 'producao';
  v_rotulo  text;
  v_wap     uuid;
  v_admins  uuid[];
  v_plat    uuid[];
  v_outros  uuid[];
  v_membros uuid[];
  v_desej   jsonb := '{}';
  v_uid     uuid;
  v_x       uuid;
  v_txt     text;
  v_n       bigint;
  v_b       boolean;
  v_dom_adm text[] := '{}';
  v_dom_out text[] := '{}';
  v_pl_plat text[] := '{}';
  v_pl_adm  text[] := '{}';
  v_sup     text[] := '{}';
  v_k14     text[] := '{}';
  v_k14_adm text;
  v_rel_div int := 0;
  v_rel_n   int := 0;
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
  select array_agg(m.profile_id order by m.profile_id) into v_membros
    from public.membros m where m.empresa_id = v_wap;
  -- a regra lida como o DONO (a interna não tem EXECUTE para authenticated), antes do set role
  select coalesce(jsonb_object_agg(x.id::text, to_jsonb(public.login_bloqueio_desejado(x.id))), '{}') into v_desej
    from unnest(coalesce(v_membros, '{}'::uuid[])) as x (id);

  perform set_config('role', 'authenticated', true);

  -- os administradores da WAP: domínios, a lista da plataforma (recusa), a 14ª (recusa), e a releitura de cada membro
  foreach v_uid in array coalesce(v_admins, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    select string_agg(d.dominio, ', ' order by o) into v_txt from public.dominios_da_empresa(v_wap) with ordinality as d (dominio, o);
    v_dom_adm := v_dom_adm || coalesce(v_txt, '(vazio)');
    begin
      select count(*) into v_n from public.contas_da_plataforma();
      v_pl_adm := v_pl_adm || ('n=' || v_n);
    exception when insufficient_privilege then
      v_pl_adm := v_pl_adm || 'R42501'::text;
    end;
    begin
      select string_agg(c.chave || '=' || c.total, ',') into v_k14_adm from public.dev_checagem_login_divergente() c;
    exception when insufficient_privilege then
      v_k14_adm := 'R42501';
    end;
    foreach v_x in array coalesce(v_membros, '{}'::uuid[]) loop
      if v_x = v_uid then continue; end if;
      begin
        v_b := public.login_bloqueado_desejado(v_wap, v_x);
        v_rel_n := v_rel_n + 1;
        if v_b is distinct from (v_desej ->> v_x::text)::boolean then v_rel_div := v_rel_div + 1; end if;
      exception when insufficient_privilege then
        v_rel_div := v_rel_div + 1;
      end;
    end loop;
  end loop;

  -- os membros ativos não-admin: domínios (recusa) e o conjunto do rótulo
  foreach v_uid in array coalesce(v_outros, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      select string_agg(d.dominio, ', ') into v_txt from public.dominios_da_empresa(v_wap) d;
      v_dom_out := v_dom_out || ('LEU:' || coalesce(v_txt, '(vazio)'));
    exception when insufficient_privilege then
      v_dom_out := v_dom_out || 'R42501'::text;
    end;
  end loop;
  foreach v_uid in array coalesce(v_admins, '{}'::uuid[]) || coalesce(v_outros, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    select 'n=' || count(*) || '|fora=' || count(*) filter (where not (s.id = any (coalesce(v_plat, '{}'::uuid[]))))
      into v_txt from public.ids_do_suporte_do_sistema() s;
    v_sup := v_sup || v_txt;
  end loop;

  -- as contas da plataforma: a lista e a 14ª
  foreach v_uid in array coalesce(v_plat, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    select count(*) into v_n from public.contas_da_plataforma();
    v_pl_plat := v_pl_plat || ('n=' || v_n);
    select string_agg(c.chave || '=' || c.total, ',') into v_txt from public.dev_checagem_login_divergente() c;
    v_k14 := v_k14 || v_txt;
  end loop;

  raise exception 'F70C_PROVA_VIVA %', jsonb_build_object(
    'alvo', v_alvo,
    'admins_wap', coalesce(array_length(v_admins, 1), 0),
    'plataforma', coalesce(array_length(v_plat, 1), 0),
    'nao_admins_ativos', coalesce(array_length(v_outros, 1), 0),
    'dominios_com_admin', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_dom_adm) v group by v) h),
    'dominios_com_nao_admin', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_dom_out) v group by v) h),
    'lista_plataforma_com_plataforma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_pl_plat) v group by v) h),
    'lista_plataforma_com_admin', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_pl_adm) v group by v) h),
    'rotulo_com_membros', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_sup) v group by v) h),
    'k14_com_plataforma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_k14) v group by v) h),
    'k14_com_admin', v_k14_adm,
    'releitura_n', v_rel_n, 'releitura_divergente', v_rel_div,
    'medido_em', now());
end $f70c$;

-- (6) A FIXTURE — SÓ NO ENSAIO, num `do` que termina SEMPRE em raise exception (nada persiste: é o ROLLBACK da ordem).
--     A empresa fictícia Alfa com o domínio @alfa.example e uma filial; uma conta fictícia do suporte do sistema (sem
--     membership); um administrador fictício da Alfa; e uma conta fictícia membro das DUAS empresas (WAP e Alfa). Com as
--     claims de cada papel: a plataforma lê a 14ª e a sua lista, acrescenta e retira um domínio fictício (o administrador da
--     Alfa é recusado); o administrador da Alfa tira a conta conjunta — que continua legível por ele (o colega) e some da
--     lista —; a conta, desativada também na WAP, passa a "bloqueada" na releitura e soma 1 na 14ª; o reconvite REABRE a
--     MESMA linha e a releitura e a 14ª voltam. Só contagens e booleanos saem. Antes e depois: o bloco (6b).
do $f70c$
declare
  v_rotulo text;
  v_dono   text := current_user;
  k_emp    constant uuid := '00000000-0000-4000-a000-0000000f70c1';
  k_plat   constant uuid := '00000000-0000-4000-a000-0000000f70c2';
  k_adm    constant uuid := '00000000-0000-4000-a000-0000000f70c3';
  k_conta  constant uuid := '00000000-0000-4000-a000-0000000f70c4';
  v_wap    uuid;
  v_fil    smallint;
  v_linha  uuid;
  v_linha2 uuid;
  v_r      jsonb := '{}';
  v_txt    text;
  v_n      bigint;
  v_t      boolean;
  v_u      boolean;
  v_o      boolean;
begin
  v_rotulo := public.rotulo_de_ambiente();
  if v_rotulo is distinct from 'desenvolvimento' then
    raise exception 'F70C_ALVO_RECUSADO a fixture só roda no ensaio (rotulo=%)', coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  -- a montagem, como o DONO
  insert into public.empresas (id, slug, nome, sigla, cor_acento, patrimonio_digitos)
  values (k_emp, 'f70c-fixture-alfa', 'Empresa Alfa (fixture F70C)', 'ALFA', '#0a6b2a', 6);
  insert into public.empresa_dominios (empresa_id, dominio) values (k_emp, '@alfa.example');
  insert into public.filiais (nome, slug, empresa_id) values ('Alfa Filial Fixture', 'f70c-fixture-alfa-f1', k_emp)
  returning id into v_fil;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_plat,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70c.fixture.suporte@wap.ind.br', '', now(), now(), now()),
         (k_adm,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70c.fixture.admin@alfa.example', '', now(), now(), now()),
         (k_conta, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70c.fixture.conjunta@alfa.example', '', now(), now(), now());
  -- os perfis nascem do gatilho de conta nova (handle_new_user: os domínios são aceitos)
  insert into public.plataforma_admins (profile_id) values (k_plat);
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (k_emp, k_adm, 'admin', true);
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (k_emp, k_conta, 'operador', true)
  returning id into v_linha;
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (v_wap, k_conta, 'operador', true);

  perform set_config('role', 'authenticated', true);

  -- 1) a PLATAFORMA: a 14ª (o número do "antes": a conta conjunta tem vínculo ativo e o Auth livre, não diverge), a lista
  --    dela, e acrescentar/retirar um domínio fictício
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select c.total into v_n from public.dev_checagem_login_divergente() c;
  v_r := v_r || jsonb_build_object('p1_k14', v_n);
  select count(*) into v_n from public.contas_da_plataforma();
  v_r := v_r || jsonb_build_object('p1_lista_plataforma', v_n);
  select string_agg(d.dominio, ', ' order by o) into v_txt from public.acrescentar_dominio_da_empresa(k_emp, '@beta.alfa.example') with ordinality d (dominio, o);
  v_r := v_r || jsonb_build_object('p1_acrescentou', v_txt);
  begin
    perform public.acrescentar_dominio_da_empresa(k_emp, '@beta.alfa.example');
    v_r := v_r || jsonb_build_object('p1_repetido', 'ACEITOU');
  exception when unique_violation then
    v_r := v_r || jsonb_build_object('p1_repetido', 'R23505');
  end;
  select string_agg(d.dominio, ', ' order by o) into v_txt from public.retirar_dominio_da_empresa(k_emp, '@beta.alfa.example') with ordinality d (dominio, o);
  v_r := v_r || jsonb_build_object('p1_retirou', v_txt);
  begin
    perform public.retirar_dominio_da_empresa(k_emp, '@alfa.example');
    v_r := v_r || jsonb_build_object('p1_ultimo', 'RETIROU');
  exception when invalid_parameter_value then
    v_r := v_r || jsonb_build_object('p1_ultimo', 'R22023');
  end;

  -- 2) o ADMINISTRADOR da Alfa: lê os domínios, não escreve; a releitura da conta conjunta; TIRA; ela segue legível por ele
  --    e some da lista
  perform set_config('request.jwt.claims', json_build_object('sub', k_adm, 'role', 'authenticated')::text, true);
  select string_agg(d.dominio, ', ' order by o) into v_txt from public.dominios_da_empresa(k_emp) with ordinality d (dominio, o);
  v_r := v_r || jsonb_build_object('a2_dominios', v_txt);
  begin
    perform public.acrescentar_dominio_da_empresa(k_emp, '@gama.alfa.example');
    v_r := v_r || jsonb_build_object('a2_acrescentar', 'ACEITOU');
  exception when insufficient_privilege then
    v_r := v_r || jsonb_build_object('a2_acrescentar', 'R42501');
  end;
  begin
    perform 1 from public.dominios_da_empresa(v_wap);
    v_r := v_r || jsonb_build_object('a2_dominios_da_wap', 'LEU');
  exception when insufficient_privilege then
    v_r := v_r || jsonb_build_object('a2_dominios_da_wap', 'R42501');
  end;
  v_r := v_r || jsonb_build_object('a2_releitura_antes', public.login_bloqueado_desejado(k_emp, k_conta));
  select t.tinha_vinculo_ativo, t.tem_vinculo_ativo into v_t, v_u from public.tirar_da_empresa(k_emp, k_conta) t;
  v_r := v_r || jsonb_build_object('a2_tirou_tinha', v_t, 'a2_tirou_tem', v_u);
  v_r := v_r || jsonb_build_object('a2_releitura_tirada', public.login_bloqueado_desejado(k_emp, k_conta));
  v_r := v_r || jsonb_build_object('a2_legivel_pelo_colega', exists (select 1 from public.profiles p where p.id = k_conta));
  v_r := v_r || jsonb_build_object('a2_na_lista', exists (select 1 from public.contas_da_empresa(k_emp) c where c.id = k_conta));
  begin
    perform public.tirar_da_empresa(k_emp, k_conta);
    v_r := v_r || jsonb_build_object('a2_tirar_de_novo', 'ACEITOU');
  exception when invalid_parameter_value then
    v_r := v_r || jsonb_build_object('a2_tirar_de_novo', 'R22023');
  end;
  begin
    perform public.tirar_da_empresa(k_emp, k_adm);
    v_r := v_r || jsonb_build_object('a2_tirar_a_si', 'ACEITOU');
  exception when insufficient_privilege then
    v_r := v_r || jsonb_build_object('a2_tirar_a_si', 'R42501');
  end;

  -- 3) a conta desativada TAMBÉM na WAP (como o dono, o atalho da fixture): sem vínculo ativo em empresa nenhuma
  perform set_config('role', v_dono, true);
  update public.membros m set ativo = false where m.empresa_id = v_wap and m.profile_id = k_conta;
  v_r := v_r || jsonb_build_object('d3_linha_encerrada',
    (select m.encerrado_em is not null and not m.ativo from public.membros m where m.id = v_linha));
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', k_adm, 'role', 'authenticated')::text, true);
  v_r := v_r || jsonb_build_object('a3_releitura_sem_ativo', public.login_bloqueado_desejado(k_emp, k_conta));
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select c.total into v_n from public.dev_checagem_login_divergente() c;
  v_r := v_r || jsonb_build_object('p3_k14', v_n);

  -- 4) o RECONVITE pela Alfa: reabre a MESMA linha, com o cargo e a filial do convite
  perform set_config('request.jwt.claims', json_build_object('sub', k_adm, 'role', 'authenticated')::text, true);
  select c.membro_aqui, c.ativo_aqui into v_t, v_u from public.conta_por_email(k_emp, 'f70c.fixture.conjunta@alfa.example') c;
  v_r := v_r || jsonb_build_object('a4_conta_por_email_membro', v_t, 'a4_conta_por_email_ativo', v_u);
  select t.tinha_vinculo_ativo, t.tem_vinculo_ativo, t.tem_outra_empresa into v_t, v_u, v_o
    from public.vincular_conta(k_emp, k_conta, 'consulta', array[v_fil]::smallint[]) t;
  v_r := v_r || jsonb_build_object('a4_reconvite_tinha', v_t, 'a4_reconvite_tem', v_u, 'a4_reconvite_outra', v_o);
  v_r := v_r || jsonb_build_object('a4_releitura_reaberta', public.login_bloqueado_desejado(k_emp, k_conta));
  v_r := v_r || jsonb_build_object('a4_na_lista', exists (select 1 from public.contas_da_empresa(k_emp) c where c.id = k_conta));
  perform set_config('role', v_dono, true);
  select m.id into v_linha2 from public.membros m where m.empresa_id = k_emp and m.profile_id = k_conta;
  v_r := v_r || jsonb_build_object('d4_mesma_linha', v_linha2 = v_linha,
    'd4_reaberta', (select m.ativo and m.encerrado_em is null and m.papel = 'consulta' from public.membros m where m.id = v_linha),
    'd4_filiais', (select count(*) from public.operador_filiais vf where vf.membro_id = v_linha),
    'd4_trilha_dominio', (select count(*) from public.eventos_admin e where e.acao in ('dominio_acrescentado', 'dominio_retirado')
                             and e.quando = now() and e.empresa_id = k_emp));
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select c.total into v_n from public.dev_checagem_login_divergente() c;
  v_r := v_r || jsonb_build_object('p4_k14', v_n);

  raise exception 'F70C_FIXTURE %', v_r || jsonb_build_object('medido_em', now());
end $f70c$;

-- (6b) ANTES E DEPOIS DA FIXTURE: as contagens não mudaram.
select (select count(*) from public.empresas) as empresas, (select count(*) from public.filiais) as filiais,
       (select count(*) from public.membros) as membros, (select count(*) from public.empresa_dominios) as dominios,
       (select count(*) from public.profiles) as perfis, (select count(*) from auth.users) as contas,
       (select count(*) from public.plataforma_admins) as plataforma, (select count(*) from public.eventos_admin) as eventos_admin,
       now() as medido_em;
