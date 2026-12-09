-- =====================================================================================================================
-- versoes_por_empresa.sql — F71 (09/12/2026): a data a partir da qual uma empresa vê as versões do sistema
-- (`public.versoes_visiveis_desde`, migration 0248; decisão 09/12-5 do Johnny; PLAN-F71 decisão 1).
-- A = a legada do CI (a ORIGEM: a primeira empresa criada); B = a "Empresa Alfa" e C = a "Empresa Beta", FICTÍCIAS
-- (`.example`), criadas DEPOIS de A — as datas são RELATIVAS à criação de A, para o roteiro valer em qualquer dia.
-- =====================================================================================================================
--   V0      o catálogo: security definer, stable, search_path vazio, devolve `date` (nada de nome, sigla ou id), EXECUTE só
--           para authenticated (nem anon, nem PUBLIC, nem service_role)
--   V1      o membro da ORIGEM (admin e consulta) recebe null: vê a lista inteira, julho de 2026 incluído
--   V2      o membro de B recebe a data de criação de B, no fuso de São Paulo
--   V3      o fuso: C criada às 23h30 de São Paulo (02h30 UTC do dia seguinte) devolve o dia de São Paulo, não o do UTC
--   V4      o membro de B pergunta por A e por C: 42501 (nunca a data de outra empresa)
--   V5      o membro da origem pergunta por B: 42501
--   V6      quem não é membro de empresa nenhuma, o membro DESATIVADO e quem não tem sessão: 42501
--   V7      p_empresa nulo e empresa que não existe: 42501 (a plataforma inclusive)
--   V8      a plataforma pergunta por qualquer empresa: null para a origem, a data das outras (sem ser membro de nenhuma)
--   V9      a origem é a PRIMEIRA criada, não um id fixo: uma empresa D criada antes de A vira a origem, e A passa a ter data
--   V10     o empate de created_at desempata pelo id: E com o mesmo instante de D e id menor vira a origem
-- Tudo numa transação que termina em ROLLBACK. Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a   constant uuid := '00000000-f710-4000-8000-0000000001a1';
  k_cons_a    constant uuid := '00000000-f710-4000-8000-0000000001a2';
  k_membro_b  constant uuid := '00000000-f710-4000-8000-0000000001b1';
  k_desat_b   constant uuid := '00000000-f710-4000-8000-0000000001b2';
  k_membro_c  constant uuid := '00000000-f710-4000-8000-0000000001c1';
  k_sem       constant uuid := '00000000-f710-4000-8000-0000000001e1';
  k_plat      constant uuid := '00000000-f710-4000-8000-0000000001d1';
  k_emp_d     constant uuid := '0f710000-0000-4000-8000-00000000000d';
  k_emp_e     constant uuid := '0f710000-0000-4000-8000-000000000001';
  k_inexistente constant uuid := '0f710000-0000-4000-8000-0000000000ff';
  v_emp_a   uuid := public.empresa_legada();
  v_emp_b   uuid;
  v_emp_c   uuid;
  v_criada_a timestamptz;
  v_criada_b timestamptz;
  v_dia_c   date;
  v_criada_c timestamptz;
  v_d1      date;
  v_d2      date;
  v_d3      date;
  v_e1      text;
  v_e2      text;
  v_e3      text;
  v_nulo1   boolean;
  v_nulo2   boolean;
begin
  select e.created_at into v_criada_a from public.empresas e where e.id = v_emp_a;
  if v_criada_a is null or exists (
       select 1 from public.empresas e where (e.created_at, e.id) < (v_criada_a, v_emp_a)) then
    raise exception 'versoes_por_empresa: a legada do CI não é a primeira empresa criada — o roteiro pressupõe que seja';
  end if;

  -- ---------------------------------------------------------------- as fixtures
  v_criada_b := v_criada_a + interval '10 days 3 hours';
  v_dia_c    := ((v_criada_a at time zone 'America/Sao_Paulo') + interval '20 days')::date;
  v_criada_c := (v_dia_c + time '23:30') at time zone 'America/Sao_Paulo';
  insert into public.empresas (slug, nome, sigla, created_at)
  values ('f71-alfa-versoes', 'Empresa Alfa (F71, versões)', 'ALFA', v_criada_b) returning id into v_emp_b;
  insert into public.empresas (slug, nome, sigla, created_at)
  values ('f71-beta-versoes', 'Empresa Beta (F71, versões)', 'BETA', v_criada_c) returning id into v_emp_c;
  -- O gatilho de conta nova só aceita e-mail de um domínio que ALGUMA empresa aceita; a membership é plantada à parte, então
  -- o domínio do e-mail não diz a empresa de ninguém aqui (o membro da origem usa um domínio de B sem ser membro de B).
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@alfa.example'), (v_emp_c, '@beta.example');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f71.versoes.admin.origem@alfa.example'), (k_cons_a, 'f71.versoes.consulta.origem@alfa.example'),
      (k_membro_b, 'f71.versoes.membro.b@alfa.example'), (k_desat_b, 'f71.versoes.desativado.b@alfa.example'),
      (k_membro_c, 'f71.versoes.membro.c@beta.example'), (k_sem, 'f71.versoes.sem.empresa@beta.example'),
      (k_plat, 'f71.versoes.plataforma@beta.example')
    ) as x(id, email);
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_cons_a, 'consulta', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_membro_b, 'operador', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_desat_b, 'operador', false, v_emp_b);
  perform pg_temp.plantar_cargo(k_membro_c, 'consulta', true, v_emp_c);
  perform pg_temp.plantar_plataforma(k_plat);

  -- ---------------------------------------------------------------- V0 o catálogo
  if exists (
       select 1 from pg_proc p
        where p.oid = 'public.versoes_visiveis_desde(uuid)'::regprocedure
          and p.prosecdef and p.provolatile = 's'
          and p.proconfig = array['search_path=""']
          and pg_get_function_result(p.oid) = 'date')
     and has_function_privilege('authenticated', 'public.versoes_visiveis_desde(uuid)', 'execute')
     and not has_function_privilege('anon', 'public.versoes_visiveis_desde(uuid)', 'execute')
     and not has_function_privilege('service_role', 'public.versoes_visiveis_desde(uuid)', 'execute')
     and not exists (
       select 1 from pg_proc p, aclexplode(p.proacl) a
        where p.oid = 'public.versoes_visiveis_desde(uuid)'::regprocedure and a.grantee = 0) then
    v_ok := v_ok + 1; raise notice '✓ V0 a função é definer, stable, search_path vazio, devolve date e só authenticated a executa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V0 o catálogo de versoes_visiveis_desde não é o do PLAN-F71 decisão 1';
  end if;

  -- ---------------------------------------------------------------- V1 a origem vê tudo
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_e1 := null;
  begin v_nulo1 := public.versoes_visiveis_desde(v_emp_a) is null; exception when others then v_e1 := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_cons_a, 'role', 'authenticated')::text, true);
  v_e2 := null;
  begin v_nulo2 := public.versoes_visiveis_desde(v_emp_a) is null; exception when others then v_e2 := sqlstate; end;
  if v_e1 is null and v_e2 is null and v_nulo1 and v_nulo2 then
    v_ok := v_ok + 1; raise notice '✓ V1 o admin e o consulta da origem recebem null: a lista inteira, julho de 2026 incluído';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V1 a origem não recebeu null (admin: erro % nulo %; consulta: erro % nulo %)',
      coalesce(v_e1, 'nenhum'), v_nulo1, coalesce(v_e2, 'nenhum'), v_nulo2;
  end if;

  -- ---------------------------------------------------------------- V2 a empresa criada depois vê da data dela
  perform set_config('request.jwt.claims', json_build_object('sub', k_membro_b, 'role', 'authenticated')::text, true);
  v_e1 := null; v_d1 := null;
  begin v_d1 := public.versoes_visiveis_desde(v_emp_b); exception when others then v_e1 := sqlstate; end;
  if v_e1 is null and v_d1 = (v_criada_b at time zone 'America/Sao_Paulo')::date then
    v_ok := v_ok + 1; raise notice '✓ V2 o membro de B recebe a data de criação de B (%)', v_d1;
  else
    v_falhas := v_falhas + 1; raise warning '✗ V2 o membro de B recebeu % (erro %), não a data de criação de B',
      v_d1, coalesce(v_e1, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- V3 o fuso de São Paulo
  perform set_config('request.jwt.claims', json_build_object('sub', k_membro_c, 'role', 'authenticated')::text, true);
  v_e1 := null; v_d1 := null;
  begin v_d1 := public.versoes_visiveis_desde(v_emp_c); exception when others then v_e1 := sqlstate; end;
  if v_e1 is null and v_d1 = v_dia_c and (v_criada_c at time zone 'UTC')::date = v_dia_c + 1 then
    v_ok := v_ok + 1; raise notice '✓ V3 C criada às 23h30 de São Paulo devolve o dia de São Paulo (%), não o do UTC', v_d1;
  else
    v_falhas := v_falhas + 1; raise warning '✗ V3 o dia de C veio % (esperado %, erro %)', v_d1, v_dia_c, coalesce(v_e1, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- V4 o membro de B não lê a data de outra empresa
  perform set_config('request.jwt.claims', json_build_object('sub', k_membro_b, 'role', 'authenticated')::text, true);
  v_e1 := null; v_e2 := null;
  begin perform public.versoes_visiveis_desde(v_emp_a); exception when others then v_e1 := sqlstate; end;
  begin perform public.versoes_visiveis_desde(v_emp_c); exception when others then v_e2 := sqlstate; end;
  if v_e1 = '42501' and v_e2 = '42501' then
    v_ok := v_ok + 1; raise notice '✓ V4 o membro de B pergunta por A e por C: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V4 o membro de B leu a data de outra empresa (A: %, C: %)',
      coalesce(v_e1, 'leu'), coalesce(v_e2, 'leu');
  end if;

  -- ---------------------------------------------------------------- V5 o membro da origem não lê a data de B
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_e1 := null;
  begin perform public.versoes_visiveis_desde(v_emp_b); exception when others then v_e1 := sqlstate; end;
  if v_e1 = '42501' then
    v_ok := v_ok + 1; raise notice '✓ V5 o admin da origem pergunta por B: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V5 o admin da origem leu a data de B (%)', coalesce(v_e1, 'leu');
  end if;

  -- ---------------------------------------------------------------- V6 sem empresa, desativado, sem sessão
  perform set_config('request.jwt.claims', json_build_object('sub', k_sem, 'role', 'authenticated')::text, true);
  v_e1 := null;
  begin perform public.versoes_visiveis_desde(v_emp_a); exception when others then v_e1 := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_desat_b, 'role', 'authenticated')::text, true);
  v_e2 := null;
  begin perform public.versoes_visiveis_desde(v_emp_b); exception when others then v_e2 := sqlstate; end;
  perform set_config('request.jwt.claims', '', true);
  v_e3 := null;
  begin perform public.versoes_visiveis_desde(v_emp_a); exception when others then v_e3 := sqlstate; end;
  if v_e1 = '42501' and v_e2 = '42501' and v_e3 = '42501' then
    v_ok := v_ok + 1; raise notice '✓ V6 quem não é membro, o membro desativado e quem não tem sessão: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V6 a data vazou (sem empresa %, desativado %, sem sessão %)',
      coalesce(v_e1, 'leu'), coalesce(v_e2, 'leu'), coalesce(v_e3, 'leu');
  end if;

  -- ---------------------------------------------------------------- V7 nulo e inexistente
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_e1 := null;
  begin perform public.versoes_visiveis_desde(null); exception when others then v_e1 := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_e2 := null; v_e3 := null;
  begin perform public.versoes_visiveis_desde(null); exception when others then v_e2 := sqlstate; end;
  begin perform public.versoes_visiveis_desde(k_inexistente); exception when others then v_e3 := sqlstate; end;
  if v_e1 = '42501' and v_e2 = '42501' and v_e3 = '42501' then
    v_ok := v_ok + 1; raise notice '✓ V7 empresa nula e empresa que não existe: 42501 (a plataforma inclusive)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V7 nulo ou inexistente não recusou (membro/nulo %, plataforma/nulo %, plataforma/inexistente %)',
      coalesce(v_e1, 'leu'), coalesce(v_e2, 'leu'), coalesce(v_e3, 'leu');
  end if;

  -- ---------------------------------------------------------------- V8 a plataforma lê qualquer empresa
  v_e1 := null; v_d1 := null; v_d2 := null; v_nulo1 := null;
  begin
    v_nulo1 := public.versoes_visiveis_desde(v_emp_a) is null;
    v_d1 := public.versoes_visiveis_desde(v_emp_b);
    v_d2 := public.versoes_visiveis_desde(v_emp_c);
  exception when others then v_e1 := sqlstate;
  end;
  if v_e1 is null and v_nulo1 and v_d1 = (v_criada_b at time zone 'America/Sao_Paulo')::date and v_d2 = v_dia_c
     and not exists (select 1 from public.membros m where m.profile_id = k_plat) then
    v_ok := v_ok + 1; raise notice '✓ V8 a plataforma, sem ser membro, recebe null para a origem e a data de B e de C';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V8 a plataforma recebeu (origem nula %, B %, C %, erro %)',
      v_nulo1, v_d1, v_d2, coalesce(v_e1, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- V9 a origem é a primeira criada
  insert into public.empresas (id, slug, nome, sigla, created_at)
  values (k_emp_d, 'f71-delta-versoes', 'Empresa Delta (F71, versões)', 'DELTA', v_criada_a - interval '1 day');
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, k_emp_d);
  v_e1 := null; v_nulo1 := null; v_d1 := null;
  begin
    v_nulo1 := public.versoes_visiveis_desde(k_emp_d) is null;
    v_d1 := public.versoes_visiveis_desde(v_emp_a);
  exception when others then v_e1 := sqlstate;
  end;
  if v_e1 is null and v_nulo1 and v_d1 = (v_criada_a at time zone 'America/Sao_Paulo')::date then
    v_ok := v_ok + 1; raise notice '✓ V9 a origem é a primeira criada (D, criada antes de A), e A passa a ter a sua data';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V9 a origem não segue a ordem de criação (D nula %, A %, erro %)',
      v_nulo1, v_d1, coalesce(v_e1, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- V10 o empate desempata pelo id
  insert into public.empresas (id, slug, nome, sigla, created_at)
  values (k_emp_e, 'f71-eco-versoes', 'Empresa Eco (F71, versões)', 'ECO', v_criada_a - interval '1 day');
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, k_emp_e);
  v_e1 := null; v_nulo1 := null; v_d1 := null;
  begin
    v_nulo1 := public.versoes_visiveis_desde(k_emp_e) is null;
    v_d1 := public.versoes_visiveis_desde(k_emp_d);
  exception when others then v_e1 := sqlstate;
  end;
  if v_e1 is null and v_nulo1 and v_d1 = ((v_criada_a - interval '1 day') at time zone 'America/Sao_Paulo')::date then
    v_ok := v_ok + 1; raise notice '✓ V10 no empate do instante de criação, a de id menor (E) é a origem e D passa a ter data';
  else
    v_falhas := v_falhas + 1; raise warning '✗ V10 o empate não desempatou pelo id (E nula %, D %, erro %)',
      v_nulo1, v_d1, coalesce(v_e1, 'nenhum');
  end if;

  raise notice 'FIM versoes_por_empresa: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
