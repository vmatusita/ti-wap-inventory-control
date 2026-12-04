-- F69B, Frente G passo 5 — A PROVA VIVA NO ENSAIO com uma plataforma de FIXTURE (decisão 8; o ensaio não tem plataforma,
-- fato 4). Um `do` que termina SEMPRE em raise exception: a conta fictícia, o perfil (o gatilho da 0223 o cria) e a linha em
-- plataforma_admins, SEM membership, nascem e morrem na mesma transação. O banco confirma o alvo (rotulo_de_ambiente() =
-- 'desenvolvimento' só no ensaio; em produção é NULL e o bloco recusa antes de escrever). Sai só booleano, cargo e contagem.
do $f69b_fixture$
declare
  v_rotulo text;
  v_wap    uuid;
  v_uid    uuid := gen_random_uuid();
  v_admin  uuid;
  v_dono   jsonb;
  v_plat   jsonb;
  v_admv   jsonb;
  v_outro  boolean;
  v_memb   bigint;
begin
  v_rotulo := public.rotulo_de_ambiente();
  if v_rotulo is distinct from 'desenvolvimento' then
    raise exception 'F69B_ALVO_RECUSADO rotulo=%', coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  -- a conta fictícia (os tokens vazios, não NULL); o gatilho handle_new_user (0223) cria só o perfil
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69b.fixture.plataforma@wap.ind.br',
          '', now(), now(), now(), '', '', '', '');
  insert into public.plataforma_admins (profile_id) values (v_uid);
  select count(*) into v_memb from public.membros m where m.profile_id = v_uid;

  -- o que o DONO vê (os totais), e a trava do último admin (a plataforma não conta)
  select m.profile_id into v_admin from public.membros m
   where m.empresa_id = v_wap and m.papel = 'admin' and m.ativo order by m.profile_id limit 1;
  v_outro := public.existe_outro_admin_ativo(v_admin, v_wap);
  v_dono := jsonb_build_object(
    'empresas', (select count(*) from public.empresas),
    'filiais', (select count(*) from public.filiais),
    'perfis', (select count(*) from public.profiles),
    'ativos', (select count(*) from public.ativos),
    'movimentacoes', (select count(*) from public.movimentacoes),
    'membros', (select count(*) from public.membros));

  -- como a plataforma de fixture
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  v_plat := jsonb_build_object(
    'e_plataforma', public.e_plataforma(),
    'papel_atual', public.papel_atual(),
    'papel_na_wap', public.papel_na_empresa(v_wap),
    'e_admin', public.e_admin(),
    'pode_escrever', public.pode_escrever(),
    'empresas_do_membro', (select count(*) from public.empresas_do_membro()),
    'empresas_de_escrita', (select count(*) from public.empresas_de_escrita()),
    'empresas_de_admin', (select count(*) from public.empresas_de_admin()),
    'unidades_de_escrita', (select count(*) from public.unidades_de_escrita()),
    'perfis_de_colegas', (select count(*) from public.perfis_de_colegas()),
    'le_perfis', (select count(*) from public.profiles),
    'le_ativos', (select count(*) from public.ativos),
    'le_movimentacoes', (select count(*) from public.movimentacoes),
    'le_membros', (select count(*) from public.membros));

  -- como o admin da WAP do ensaio: lê o nome da plataforma (o ramo 3 de perfis_de_colegas)
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  v_admv := jsonb_build_object(
    'le_o_perfil_da_plataforma', exists (select 1 from public.profiles p where p.id = v_uid),
    'e_plataforma', public.e_plataforma(),
    'papel_atual', public.papel_atual());

  raise exception 'F69B_FIXTURE %', jsonb_build_object(
    'membership_da_fixture', v_memb,
    'existe_outro_admin_ativo(admin, WAP)', v_outro,
    'dono', v_dono, 'plataforma', v_plat, 'admin_da_wap', v_admv, 'medido_em', now());
end $f69b_fixture$;
