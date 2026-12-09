-- =====================================================================================================================
-- suporte_do_sistema.sql — F70C (09/12/2026): as contas do SUPORTE DO SISTEMA (a plataforma) na tela, o conjunto que rotula
-- o "Quem fez", e o login DESEJADO de cada conta (a reconciliação e a 14ª checagem, fora do alarme). Decisões 09/12-3 e
-- 09/12-4 do Johnny; PLAN-F70C §2.3–2.4, decisões 12 a 15. A = a legada do CI; B = a "Empresa Alfa" FICTÍCIA.
-- =====================================================================================================================
--   S1      contas_da_plataforma: a plataforma lê as DUAS contas de plataforma (e só elas), com nome, e-mail e bloqueio
--   S2      contas_da_plataforma recusa (42501) o admin de empresa e quem não tem sessão
--   S3      ids_do_suporte_do_sistema: o membro ativo de A e o de B recebem os ids das contas de plataforma (só eles)
--   S4      ids_do_suporte_do_sistema: a plataforma recebe o conjunto; sem sessão, sem membership e só inativo: VAZIO, sem erro
--   L1      login_bloqueio_desejado (interna): ativa em alguma → false; nenhuma ativa (inativa ou encerrada) → true
--   L2      login_bloqueio_desejado: sem membership, plataforma, perfil arquivado e conta sem perfil → null (não se mexe)
--   L3      login_bloqueio_desejado não é executável por ninguém da API (authenticated, anon, service_role)
--   L4      login_bloqueado_desejado (a releitura): o admin da empresa lê o booleano de quem tem linha AQUI, encerrado incluído
--   L5      login_bloqueado_desejado recusa (42501) o admin de outra empresa, o alvo sem linha aqui e o operador
--   K1      a 14ª (dev_checagem_login_divergente): conta a conta bloqueada com vínculo ativo e a liberada sem vínculo ativo
--   K2      a 14ª recusa (42501) quem não é a plataforma
--   K3      a 14ª fica FORA do alarme: não está no núcleo nem no resumo das treze
-- Tudo numa transação que termina em ROLLBACK. Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a   constant uuid := '00000000-f70c-4000-8000-0000000002a1';
  k_ativa_ab  constant uuid := '00000000-f70c-4000-8000-0000000002a2';  -- ativa em A, inativa em B
  k_inativa   constant uuid := '00000000-f70c-4000-8000-0000000002a3';  -- só inativa em A
  k_encerrada constant uuid := '00000000-f70c-4000-8000-0000000002a4';  -- só encerrada em A
  k_oper_a    constant uuid := '00000000-f70c-4000-8000-0000000002a5';  -- operador ativo em A
  k_admin_b   constant uuid := '00000000-f70c-4000-8000-0000000002b1';
  k_sem       constant uuid := '00000000-f70c-4000-8000-0000000002c1';  -- conta com perfil, sem membership nenhuma
  k_arquivada constant uuid := '00000000-f70c-4000-8000-0000000002c2';  -- perfil arquivado, inativa em A
  k_sem_perfil constant uuid := '00000000-f70c-4000-8000-0000000002c3'; -- conta sem perfil
  k_plat      constant uuid := '00000000-f70c-4000-8000-0000000002d1';
  k_plat2     constant uuid := '00000000-f70c-4000-8000-0000000002d2';
  v_emp_a  uuid := public.empresa_legada();
  v_emp_b  uuid;
  v_err    text;
  v_msg    text;
  v_lista  text;
  v_n      bigint;
  v_base   bigint;
  v_b      boolean;
  v_b2     boolean;
  v_b3     boolean;
begin
  -- ---------------------------------------------------------------- as fixtures
  insert into public.empresas (slug, nome, sigla) values ('f70c-alfa-suporte', 'Empresa Alfa (F70C, suporte)', 'ALFA') returning id into v_emp_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@alfa.example');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f70c.sup.admin.a@wap.ind.br'), (k_ativa_ab, 'f70c.sup.ativa.ab@alfa.example'),
      (k_inativa, 'f70c.sup.inativa@wap.ind.br'), (k_encerrada, 'f70c.sup.encerrada@wap.ind.br'),
      (k_oper_a, 'f70c.sup.oper.a@wap.ind.br'), (k_admin_b, 'f70c.sup.admin.b@alfa.example'),
      (k_sem, 'f70c.sup.sem@wap.ind.br'), (k_arquivada, 'f70c.sup.arquivada@wap.ind.br'),
      (k_plat, 'f70c.sup.plataforma@wap.ind.br'), (k_plat2, 'f70c.sup.plataforma2@wap.ind.br')
    ) as x(id, email);
  -- a conta sem perfil: o gatilho cria o perfil; apaga-se SÓ o perfil (o caminho do cenário 5 de integridade_alarme.sql)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_sem_perfil, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70c.sup.sem.perfil@wap.ind.br', '', now(), now(), now());
  delete from public.profiles p where p.id = k_sem_perfil;
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_ativa_ab, 'consulta', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_ativa_ab, 'consulta', false, v_emp_b);
  perform pg_temp.plantar_cargo(k_inativa, 'consulta', false, v_emp_a);
  perform pg_temp.plantar_cargo(k_encerrada, 'consulta', false, v_emp_a);
  perform pg_temp.plantar_cargo(k_oper_a, 'operador', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_arquivada, 'consulta', false, v_emp_a);
  perform pg_temp.plantar_plataforma(k_plat);
  perform pg_temp.plantar_plataforma(k_plat2);
  perform set_config('estoque.gestao_usuarios', 'on', true);
  update public.membros m set encerrado_em = now() where m.profile_id = k_encerrada and m.empresa_id = v_emp_a;
  perform set_config('estoque.gestao_usuarios', 'off', true);
  update public.profiles p set excluido_em = now() where p.id = k_arquivada;

  -- ---------------------------------------------------------------- S1 a lista da plataforma
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    select string_agg(c.email || ':' || c.banido::text, ',' order by c.email) into v_lista
      from public.contas_da_plataforma() c where c.id in (k_plat, k_plat2) and c.nome is not null and c.desde is not null;
    select count(*) into v_n from public.contas_da_plataforma() c
     where c.id not in (select pa.profile_id from public.plataforma_admins pa);
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_lista = 'f70c.sup.plataforma2@wap.ind.br:false,f70c.sup.plataforma@wap.ind.br:false' and v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ S1 a plataforma lê as contas da plataforma (as duas, com nome, e-mail e bloqueio) e só elas';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S1 a lista da plataforma veio errada (erro %; fora da plataforma: %)', coalesce(v_err, 'nenhum'), v_n;
  end if;

  -- ---------------------------------------------------------------- S2 quem não lê a lista
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform 1 from public.contas_da_plataforma(); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  perform set_config('request.jwt.claims', '', true);
  v_lista := null;
  begin perform 1 from public.contas_da_plataforma(); exception when others then v_lista := sqlstate; end;
  if v_err = '42501' and v_msg like '%suporte do sistema%' and v_lista = '42501' then
    v_ok := v_ok + 1; raise notice '✓ S2 a lista da plataforma recusa (42501) o admin de empresa e quem não tem sessão';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S2 a lista da plataforma vazou (admin %, sem sessão %)', coalesce(v_err, 'leu'), coalesce(v_lista, 'leu');
  end if;

  -- ---------------------------------------------------------------- S3 o conjunto do rótulo, para o membro ativo
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_a, 'role', 'authenticated')::text, true);
  select count(*) filter (where s.id in (k_plat, k_plat2)), count(*) filter (where s.id not in (select pa.profile_id from public.plataforma_admins pa))
    into v_n, v_base from public.ids_do_suporte_do_sistema() s;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select count(*) filter (where s.id in (k_plat, k_plat2)) into v_lista from public.ids_do_suporte_do_sistema() s;
  if v_n = 2 and v_base = 0 and v_lista = '2' then
    v_ok := v_ok + 1; raise notice '✓ S3 o membro ativo de A e o admin de B recebem os ids das contas da plataforma (e só eles)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S3 o conjunto do rótulo veio errado (A: % da plataforma, % de fora; B: %)', v_n, v_base, v_lista;
  end if;

  -- ---------------------------------------------------------------- S4 a plataforma, e os vazios sem erro
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select count(*) filter (where s.id in (k_plat, k_plat2)) into v_n from public.ids_do_suporte_do_sistema() s;
  v_err := null;
  begin
    perform set_config('request.jwt.claims', '', true);
    select count(*) into v_base from public.ids_do_suporte_do_sistema();
    perform set_config('request.jwt.claims', json_build_object('sub', k_sem, 'role', 'authenticated')::text, true);
    select v_base + count(*) into v_base from public.ids_do_suporte_do_sistema();
    perform set_config('request.jwt.claims', json_build_object('sub', k_inativa, 'role', 'authenticated')::text, true);
    select v_base + count(*) into v_base from public.ids_do_suporte_do_sistema();
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_n = 2 and v_err is null and v_base = 0 then
    v_ok := v_ok + 1; raise notice '✓ S4 a plataforma recebe o conjunto; sem sessão, sem membership e só inativo recebem VAZIO, sem erro';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S4 o conjunto do rótulo vazou ou deu erro (plataforma %, vazios somam %, erro %)', v_n, v_base, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- L1 o desejado, ativa / nenhuma ativa
  perform set_config('request.jwt.claims', '', true);
  v_err := null;
  begin
    v_b := public.login_bloqueio_desejado(k_ativa_ab);
    v_b2 := public.login_bloqueio_desejado(k_inativa);
    v_b3 := public.login_bloqueio_desejado(k_encerrada);
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_b is false and v_b2 is true and v_b3 is true then
    v_ok := v_ok + 1; raise notice '✓ L1 desejado: ativa em alguma → liberada; só inativa ou só encerrada → bloqueada';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L1 o desejado veio errado (ativa %, inativa %, encerrada %; erro %)', v_b, v_b2, v_b3, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- L2 os casos em que não se mexe
  v_err := null;
  begin
    v_b := public.login_bloqueio_desejado(k_sem);
    v_b2 := public.login_bloqueio_desejado(k_plat);
    v_b3 := public.login_bloqueio_desejado(k_arquivada);
    if public.login_bloqueio_desejado(k_sem_perfil) is not null then v_b3 := false; end if;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_b is null and v_b2 is null and v_b3 is null then
    v_ok := v_ok + 1; raise notice '✓ L2 desejado nulo (não se mexe): sem membership, plataforma, perfil arquivado, conta sem perfil';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L2 o desejado decidiu o que não devia (sem %, plataforma %, arquivada %; erro %)', v_b, v_b2, v_b3, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- L3 a interna não é da API
  if not has_function_privilege('authenticated', 'public.login_bloqueio_desejado(uuid)', 'execute')
     and not has_function_privilege('anon', 'public.login_bloqueio_desejado(uuid)', 'execute')
     and not has_function_privilege('service_role', 'public.login_bloqueio_desejado(uuid)', 'execute') then
    v_ok := v_ok + 1; raise notice '✓ L3 login_bloqueio_desejado não é executável por authenticated, anon nem service_role';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L3 login_bloqueio_desejado ficou executável pela API';
  end if;

  -- ---------------------------------------------------------------- L4 a releitura, pelo admin da empresa
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    v_b := public.login_bloqueado_desejado(v_emp_a, k_ativa_ab);
    v_b2 := public.login_bloqueado_desejado(v_emp_a, k_inativa);
    v_b3 := public.login_bloqueado_desejado(v_emp_a, k_encerrada);
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_b is false and v_b2 is true and v_b3 is true then
    v_ok := v_ok + 1; raise notice '✓ L4 a releitura: o admin de A lê o desejado de quem tem linha em A, encerrado incluído';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L4 a releitura veio errada (ativa %, inativa %, encerrada %; erro %)', v_b, v_b2, v_b3, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- L5 quem não relê
  v_err := null;
  begin perform public.login_bloqueado_desejado(v_emp_a, k_admin_b); exception when others then v_err := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_msg := null;
  begin perform public.login_bloqueado_desejado(v_emp_a, k_ativa_ab); exception when others then v_msg := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_a, 'role', 'authenticated')::text, true);
  v_lista := null;
  begin perform public.login_bloqueado_desejado(v_emp_a, k_inativa); exception when others then v_lista := sqlstate; end;
  if v_err = '42501' and v_msg = '42501' and v_lista = '42501' then
    v_ok := v_ok + 1; raise notice '✓ L5 a releitura recusa (42501) o alvo sem linha aqui, o admin de outra empresa e o operador';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L5 a releitura vazou (alvo de fora %, admin de B %, operador %)',
      coalesce(v_err, 'leu'), coalesce(v_msg, 'leu'), coalesce(v_lista, 'leu');
  end if;

  -- ---------------------------------------------------------------- K1 a 14ª conta as divergências
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    select coalesce(sum(c.total), 0) into v_base from public.dev_checagem_login_divergente() c where c.chave = 'login_divergente_do_vinculo';
    -- as fixtures k_inativa e k_encerrada (nenhuma ativa, banned_until nulo) JÁ divergem: a base as conta. A troca bloqueia a
    -- k_ativa_ab (bloqueada COM vínculo ativo: entra) e a k_inativa (o bloqueio coerente: sai) — o total fica igual, por outra conta
    update auth.users u set banned_until = now() + interval '100 years' where u.id in (k_ativa_ab, k_inativa);
    select coalesce(sum(c.total), 0) into v_n from public.dev_checagem_login_divergente() c where c.chave = 'login_divergente_do_vinculo';
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  -- a 2ª medida: a k_ativa_ab liberada de novo (coerente) sai — o total cai 1 abaixo da base
  update auth.users u set banned_until = null where u.id = k_ativa_ab;
  select coalesce(sum(c.total), 0) into v_lista from public.dev_checagem_login_divergente() c where c.chave = 'login_divergente_do_vinculo';
  if v_err is null and v_n = v_base and v_lista::bigint = v_base - 1 then
    v_ok := v_ok + 1; raise notice '✓ K1 a 14ª conta conta a conta: bloqueada com vínculo ativo entra, bloqueio coerente sai';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K1 a 14ª contou errado (base %, com a troca %, depois de liberar %; erro %)', v_base, v_n, v_lista, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- K2 só a plataforma
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform 1 from public.dev_checagem_login_divergente(); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ K2 a 14ª recusa (42501) quem não é a plataforma';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K2 a 14ª abriu para o admin de empresa (sqlstate %)', coalesce(v_err, 'leu');
  end if;

  -- ---------------------------------------------------------------- K3 fora do alarme
  perform set_config('request.jwt.claims', '', true);
  if not exists (select 1 from public.checagens_integridade_nucleo() n where n.chave = 'login_divergente_do_vinculo')
     and (select count(*) from public.checagens_integridade_nucleo()) = 13 then
    v_ok := v_ok + 1; raise notice '✓ K3 a 14ª fica fora do alarme: o núcleo continua com as treze, sem a chave nova';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K3 a chave nova entrou no núcleo das checagens (o alarme a trataria como achado)';
  end if;

  raise notice 'FIM suporte_do_sistema: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
