-- F71 — os instrumentos de catálogo e contagem do "antes" e das provas (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum valor de linha, id,
-- e-mail, nome, patrimônio ou a `amostra` das checagens sai daqui. As DATAS de criação das empresas são configuração e
-- podem sair (ordem da F71). O molde é docs/f70c-evidencias/instrumentos.sql.

-- (1) O "ANTES" NUMA LINHA: o catálogo de funções (contagem, definer, md5 do TSV nome/args/definer/md5(prosrc)), as
--     policies (contagem e md5), as empresas (contagem e a DATA de criação de cada uma, na ordem da origem), as filiais
--     (total e ativas), a função da F71 (ausente antes do apply) e o ledger.
with f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
)
select
 (select count(*) from f) as fn_n,
 (select count(*) from f where sd) as fn_secdef,
 (select md5(string_agg(concat_ws(E'\t', nome, args, sd, m), E'\n' order by nome, args)) from f) as fn_md5,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select count(*) from public.empresas) as empresas_n,
 (select string_agg(to_char(e.created_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), ',' order by e.created_at, e.id) from public.empresas e) as empresas_datas_sp,
 (select count(*) from public.filiais) as filiais_n,
 (select count(*) from public.filiais where ativo) as filiais_ativas,
 (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'versoes_visiveis_desde') as funcao_f71_n,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *) — e a 14ª, medida como o
--     DONO pela mesma regra do corpo de `dev_checagem_login_divergente()` (0246), que só a plataforma chama pela API.
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens,
 (select count(*) from auth.users u where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false)) as login_divergente_14a,
 now() as medido_em;

-- (3) O CATÁLOGO DA FUNÇÃO NOVA (depois do apply): definer, volatilidade, search_path, retorno, linguagem, o md5 do corpo e
--     do comentário (contra os calculados do ARQUIVO: corpo 4fdf9fc4e9a95656571d3cf39ba908dd, 554 caracteres; comentário
--     08df08ad90c61d15ba743d9f6342bbfc, 447 caracteres / 460 bytes) e o ACL (só authenticated, além do dono). E o ledger.
--     (Corrigido às 15:54: a 1ª anotação do comentário, 6f0397bd…/448, era uma conta local errada — um caractere a mais; o
--     recálculo do arquivo, `'…'` sem as aspas e com '' → ', dá 08df08ad…/447, igual ao do banco.)
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as definer, p.provolatile as volatil,
       p.proconfig, format_type(p.prorettype, null) as retorno, l.lanname as linguagem,
       md5(p.prosrc) as corpo_md5, length(p.prosrc) as corpo_len,
       md5(obj_description(p.oid, 'pg_proc')) as comentario_md5,
       (select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end || ':' || a.privilege_type, ','
                          order by 1)
          from aclexplode(p.proacl) a) as acl,
       (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
       (select count(*) from supabase_migrations.schema_migrations) as ledger_n
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
 where n.nspname = 'public' and p.proname = 'versoes_visiveis_desde';

-- (4) A PROVA VIVA — SÓ LEITURA, nos DOIS bancos: um `do` que termina SEMPRE em raise exception, com transaction_read_only e
--     o alvo confirmado pelo BANCO (rotulo_de_ambiente(): 'desenvolvimento' no ensaio, NULL em produção). Como o DONO resolve
--     os grupos ANTES do set role ("claims antes do set role"): a empresa de ORIGEM (a primeira criada; hoje a WAP), os
--     administradores ativos dela, as contas da plataforma, os outros membros ativos dela, e os perfis sem vínculo ativo
--     nela e fora da plataforma (desativados, tirados). Depois, como `authenticated`, com as claims de CADA conta:
--     versoes_visiveis_desde(origem) → 'NULL' | a data | 'R42501'. Mais: sem claims → R42501; um administrador com empresa
--     nula e com uma que não existe → R42501. Sai: quantas contas por grupo e o histograma do resultado. Nenhum id, e-mail ou
--     nome. Troque v_alvo — o banco recusa o outro.
do $f71$
declare
  v_alvo    constant text := 'producao';
  v_rotulo  text;
  v_origem  uuid;
  v_admins  uuid[];
  v_plat    uuid[];
  v_outros  uuid[];
  v_sem     uuid[];
  v_uid     uuid;
  v_d       date;
  v_ra      text[] := '{}';
  v_rp      text[] := '{}';
  v_ro      text[] := '{}';
  v_rs      text[] := '{}';
  v_sem_sessao text;
  v_nulo    text;
  v_inexist text;
begin
  perform set_config('transaction_read_only', 'on', true);
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F71_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  select e.id into v_origem from public.empresas e order by e.created_at, e.id limit 1;

  select array_agg(m.profile_id order by m.profile_id) into v_admins
    from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = v_origem and m.papel = 'admin' and m.ativo and p.excluido_em is null;
  select array_agg(pa.profile_id order by pa.profile_id) into v_plat
    from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id
   where p.excluido_em is null;
  select array_agg(m.profile_id order by m.profile_id) into v_outros
    from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = v_origem and m.papel <> 'admin' and m.ativo and p.excluido_em is null;
  select array_agg(p.id order by p.id) into v_sem
    from public.profiles p
   where p.excluido_em is null
     and not exists (select 1 from public.plataforma_admins pa where pa.profile_id = p.id)
     and not exists (select 1 from public.membros m where m.profile_id = p.id and m.empresa_id = v_origem and m.ativo);

  perform set_config('role', 'authenticated', true);

  foreach v_uid in array coalesce(v_admins, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      v_d := public.versoes_visiveis_desde(v_origem);
      v_ra := v_ra || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_ra := v_ra || 'R42501'::text;
    end;
  end loop;
  foreach v_uid in array coalesce(v_plat, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      v_d := public.versoes_visiveis_desde(v_origem);
      v_rp := v_rp || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_rp := v_rp || 'R42501'::text;
    end;
  end loop;
  foreach v_uid in array coalesce(v_outros, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      v_d := public.versoes_visiveis_desde(v_origem);
      v_ro := v_ro || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_ro := v_ro || 'R42501'::text;
    end;
  end loop;
  foreach v_uid in array coalesce(v_sem, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    begin
      v_d := public.versoes_visiveis_desde(v_origem);
      v_rs := v_rs || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_rs := v_rs || 'R42501'::text;
    end;
  end loop;

  perform set_config('request.jwt.claims', '{}', true);
  begin
    v_d := public.versoes_visiveis_desde(v_origem);
    v_sem_sessao := 'LEU:' || coalesce(v_d::text, 'NULL');
  exception when insufficient_privilege then
    v_sem_sessao := 'R42501';
  end;
  if v_admins is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_admins[1], 'role', 'authenticated')::text, true);
    begin
      v_d := public.versoes_visiveis_desde(null);
      v_nulo := 'LEU:' || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_nulo := 'R42501';
    end;
    begin
      v_d := public.versoes_visiveis_desde('00000000-0000-4000-a000-0000000f71ff'::uuid);
      v_inexist := 'LEU:' || coalesce(v_d::text, 'NULL');
    exception when insufficient_privilege then
      v_inexist := 'R42501';
    end;
  end if;

  raise exception 'F71_PROVA_VIVA %', jsonb_build_object(
    'alvo', v_alvo,
    'admins_origem', coalesce(array_length(v_admins, 1), 0),
    'admins_resultado', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_ra) v group by v) h),
    'plataforma', coalesce(array_length(v_plat, 1), 0),
    'plataforma_resultado', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_rp) v group by v) h),
    'outros_membros', coalesce(array_length(v_outros, 1), 0),
    'outros_resultado', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_ro) v group by v) h),
    'sem_vinculo', coalesce(array_length(v_sem, 1), 0),
    'sem_vinculo_resultado', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_rs) v group by v) h),
    'sem_sessao', v_sem_sessao, 'admin_empresa_nula', v_nulo, 'admin_empresa_inexistente', v_inexist,
    'medido_em', now());
end $f71$;

-- (5) A FIXTURE — SÓ NO ENSAIO, num `do` que termina SEMPRE em raise exception (nada persiste: é o ROLLBACK da ordem).
--     A empresa fictícia Alfa (criada AGORA) com o domínio @alfa.example e um administrador fictício. Com as claims de cada
--     um: o admin da Alfa recebe o dia de HOJE no fuso de São Paulo e 42501 quando pede a origem; um admin da origem recebe
--     NULL para ela e 42501 quando pede a Alfa. Depois, como o dono, a Alfa passa a ter sido criada às 23h30 de São Paulo de
--     ontem (02h30 UTC de hoje): o dia devolvido é o de São Paulo, não o do UTC. Só booleanos e datas saem (a data é
--     configuração de uma fixture). Antes e depois: o bloco (1), as contagens de empresas, filiais, membros e profiles.
do $f71$
declare
  v_rotulo text;
  v_dono   text := current_user;
  k_emp    constant uuid := '00000000-0000-4000-a000-00000000f711';
  k_adm    constant uuid := '00000000-0000-4000-a000-00000000f712';
  v_origem uuid;
  v_wadm   uuid;
  v_hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_d      date;
  v_r      jsonb := '{}';
begin
  v_rotulo := public.rotulo_de_ambiente();
  if v_rotulo is distinct from 'desenvolvimento' then
    raise exception 'F71_ALVO_RECUSADO a fixture só roda no ensaio (rotulo=%)', coalesce(v_rotulo, '(null)');
  end if;
  select e.id into v_origem from public.empresas e order by e.created_at, e.id limit 1;
  select m.profile_id into v_wadm
    from public.membros m join public.profiles p on p.id = m.profile_id
   where m.empresa_id = v_origem and m.papel = 'admin' and m.ativo and p.excluido_em is null
   order by m.profile_id limit 1;

  -- a montagem, como o DONO
  insert into public.empresas (id, slug, nome, sigla, cor_acento, patrimonio_digitos)
  values (k_emp, 'f71-fixture-alfa', 'Empresa Alfa (fixture F71)', 'ALFA', '#0a6b2a', 6);
  insert into public.empresa_dominios (empresa_id, dominio) values (k_emp, '@alfa.example');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_adm, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f71.fixture.admin@alfa.example', '', now(), now(), now());
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (k_emp, k_adm, 'admin', true);
  v_r := v_r || jsonb_build_object('origem_continua', (select e.id from public.empresas e order by e.created_at, e.id limit 1) = v_origem,
                                   'hoje_sp', v_hoje);

  perform set_config('role', 'authenticated', true);
  -- 1) o administrador da Alfa
  perform set_config('request.jwt.claims', json_build_object('sub', k_adm, 'role', 'authenticated')::text, true);
  v_d := public.versoes_visiveis_desde(k_emp);
  v_r := v_r || jsonb_build_object('alfa_recebe', v_d, 'alfa_recebe_hoje_sp', v_d = v_hoje);
  begin
    v_d := public.versoes_visiveis_desde(v_origem);
    v_r := v_r || jsonb_build_object('alfa_pede_origem', 'LEU');
  exception when insufficient_privilege then
    v_r := v_r || jsonb_build_object('alfa_pede_origem', 'R42501');
  end;
  -- 2) um administrador da origem
  perform set_config('request.jwt.claims', json_build_object('sub', v_wadm, 'role', 'authenticated')::text, true);
  v_r := v_r || jsonb_build_object('origem_recebe_null', public.versoes_visiveis_desde(v_origem) is null);
  begin
    v_d := public.versoes_visiveis_desde(k_emp);
    v_r := v_r || jsonb_build_object('origem_pede_alfa', 'LEU');
  exception when insufficient_privilege then
    v_r := v_r || jsonb_build_object('origem_pede_alfa', 'R42501');
  end;
  -- 3) o fuso: a Alfa criada às 23h30 de São Paulo de ontem (o dia UTC já é hoje)
  perform set_config('role', v_dono, true);
  update public.empresas set created_at = ((v_hoje - 1)::timestamp + time '23:30') at time zone 'America/Sao_Paulo'
   where id = k_emp;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', k_adm, 'role', 'authenticated')::text, true);
  v_d := public.versoes_visiveis_desde(k_emp);
  v_r := v_r || jsonb_build_object('fuso_recebe', v_d, 'fuso_e_ontem_sp', v_d = v_hoje - 1,
                                   'fuso_dia_utc_seria_hoje', ((((v_hoje - 1)::timestamp + time '23:30') at time zone 'America/Sao_Paulo') at time zone 'UTC')::date = v_hoje);

  raise exception 'F71_FIXTURE %', v_r;
end $f71$;

-- (6) AS CONTAGENS DA FIXTURE (antes e depois do bloco 5, no ensaio): nada persiste.
select (select count(*) from public.empresas) as empresas, (select count(*) from public.filiais) as filiais,
       (select count(*) from public.membros) as membros, (select count(*) from public.profiles) as profiles,
       (select count(*) from auth.users) as usuarios, (select count(*) from public.empresa_dominios) as dominios, now() as medido_em;
