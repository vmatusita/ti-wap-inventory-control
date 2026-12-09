-- =====================================================================================================================
-- dominios_por_tela.sql — F70C (09/12/2026): os domínios aceitos de cada empresa, LIDOS pelo administrador DA empresa e
-- ESCRITOS só pela plataforma, pela tela, com trilha (decisão 09/12-2 do Johnny; PLAN-F70C §2.2, decisões 5 a 7).
-- A = a legada do CI (os três domínios do seed); B = a "Empresa Alfa" FICTÍCIA (`@alfa.example`).
-- =====================================================================================================================
--   D1      o admin de A lê os três de A, na ordem que dá o texto de hoje (`@wap.ind.br, @stefanini.com, @latam.stefanini.com`)
--   D2      a leitura recusa (42501, nunca vazio) o operador, o admin de OUTRA empresa e quem não tem sessão
--   D3      a plataforma lê os de qualquer empresa (B, onde ela não é membro)
--   D4      a plataforma acrescenta: normaliza (minúsculas, o @), grava, e a trilha sai na mesma transação, na empresa ALVO
--   D5      o admin da empresa NÃO acrescenta (42501) — nem na própria empresa
--   D6      o duplicado: 23505
--   D7      a forma: 23514 (o CHECK da tabela é a régua)
--   D8      retirar o que não está na lista: P0002
--   D9      a plataforma retira: some da lista, trilha; NÃO mexe em membership, perfil nem conta de ninguém
--   D10     o último domínio da empresa não sai (22023)
--   D11     o admin da empresa NÃO retira (42501)
--   D12     empresa_dominios continua deny-all (nenhuma policy) e a ordem nova vem acrescentada por último
--   D13     a ordem da lista é a REGRA do D7 do PLAN (created_at, depois o mais curto, depois o alfabético) — não só o tamanho:
--           numa empresa fictícia com instantes distintos, o domínio mais LONGO acrescentado primeiro vem antes do mais curto
--           acrescentado depois; no mesmo instante, o mais curto, e no empate de tamanho, o alfabético (revisão adversarial)
-- Tudo numa transação que termina em ROLLBACK. Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a   constant uuid := '00000000-f70c-4000-8000-0000000001a1';
  k_oper_a    constant uuid := '00000000-f70c-4000-8000-0000000001a2';
  k_admin_b   constant uuid := '00000000-f70c-4000-8000-0000000001b1';
  k_membro_b  constant uuid := '00000000-f70c-4000-8000-0000000001b2';
  k_plat      constant uuid := '00000000-f70c-4000-8000-0000000001d1';
  v_emp_a  uuid := public.empresa_legada();
  v_emp_b  uuid;
  v_emp_c  uuid;
  v_err    text;
  v_msg    text;
  v_lista  text;
  v_n      bigint;
  v_m      bigint;
  v_trilha bigint;
  v_antes  text;
  r        record;
begin
  -- ---------------------------------------------------------------- as fixtures
  insert into public.empresas (slug, nome, sigla) values ('f70c-alfa-dominios', 'Empresa Alfa (F70C, domínios)', 'ALFA') returning id into v_emp_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@alfa.example');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f70c.dom.admin.a@wap.ind.br'), (k_oper_a, 'f70c.dom.oper.a@wap.ind.br'),
      (k_admin_b, 'f70c.dom.admin.b@alfa.example'), (k_membro_b, 'f70c.dom.membro.b@alfa.example'),
      (k_plat, 'f70c.dom.plataforma@wap.ind.br')
    ) as x(id, email);
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_oper_a, 'operador', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_membro_b, 'consulta', true, v_emp_b);
  perform pg_temp.plantar_plataforma(k_plat);

  -- ---------------------------------------------------------------- D1 a leitura, na ordem do texto de hoje
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    select string_agg(d.dominio, ', ' order by d.n) into v_lista
      from public.dominios_da_empresa(v_emp_a) with ordinality as d(dominio, n);
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_lista = '@wap.ind.br, @stefanini.com, @latam.stefanini.com' then
    v_ok := v_ok + 1; raise notice '✓ D1 o admin de A lê os três domínios de A, na ordem do texto de hoje';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D1 a leitura dos domínios de A veio errada (erro %; lista %)', coalesce(v_err, 'nenhum'), v_lista;
  end if;

  -- ---------------------------------------------------------------- D2 quem não lê
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform 1 from public.dominios_da_empresa(v_emp_a); exception when others then v_err := sqlstate; end;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_msg := null;
  begin perform 1 from public.dominios_da_empresa(v_emp_a); exception when others then v_msg := sqlstate; end;
  perform set_config('request.jwt.claims', '', true);
  v_antes := null;
  begin perform 1 from public.dominios_da_empresa(v_emp_a); exception when others then v_antes := sqlstate; end;
  if v_err = '42501' and v_msg = '42501' and v_antes = '42501' then
    v_ok := v_ok + 1; raise notice '✓ D2 a leitura recusa (42501) o operador, o admin de outra empresa e quem não tem sessão';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D2 a leitura dos domínios vazou (operador %, admin de B %, sem sessão %)',
      coalesce(v_err, 'leu'), coalesce(v_msg, 'leu'), coalesce(v_antes, 'leu');
  end if;

  -- ---------------------------------------------------------------- D3 a plataforma lê qualquer empresa
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select string_agg(d.dominio, ', ') into v_lista from public.dominios_da_empresa(v_emp_b) d;
  if v_lista = '@alfa.example' then
    v_ok := v_ok + 1; raise notice '✓ D3 a plataforma lê os domínios de B (onde ela não é membro)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D3 a plataforma leu % em B', v_lista;
  end if;

  -- ---------------------------------------------------------------- D4 a plataforma acrescenta
  select count(*) into v_trilha from public.eventos_admin e where e.empresa_id = v_emp_b and e.acao = 'dominio_acrescentado';
  v_err := null;
  begin
    select * into r from public.acrescentar_dominio_da_empresa(v_emp_b, '  Alfa2.Example ');
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and r.dominio = '@alfa2.example'
     and exists (select 1 from public.empresa_dominios d where d.empresa_id = v_emp_b and d.dominio = '@alfa2.example')
     and (select count(*) from public.eventos_admin e
           where e.empresa_id = v_emp_b and e.acao = 'dominio_acrescentado' and e.autor = k_plat and e.alvo = '@alfa2.example') = v_trilha + 1 then
    v_ok := v_ok + 1; raise notice '✓ D4 a plataforma acrescenta (normalizado: @alfa2.example) e a trilha sai na empresa alvo';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D4 o acréscimo da plataforma falhou (erro %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D5 o admin da empresa não acrescenta
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.acrescentar_dominio_da_empresa(v_emp_b, '@alfa3.example'); exception when others then v_err := sqlstate; end;
  if v_err = '42501' and not exists (select 1 from public.empresa_dominios d where d.dominio = '@alfa3.example') then
    v_ok := v_ok + 1; raise notice '✓ D5 o admin da própria empresa não acrescenta domínio (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D5 o admin da empresa acrescentou domínio (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D6 o duplicado
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.acrescentar_dominio_da_empresa(v_emp_b, '@ALFA.example'); exception when others then v_err := sqlstate; end;
  if v_err = '23505' then
    v_ok := v_ok + 1; raise notice '✓ D6 o domínio que a empresa já aceita: 23505';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D6 o duplicado não recusou 23505 (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D7 a forma
  v_err := null;
  begin perform public.acrescentar_dominio_da_empresa(v_emp_b, '@alfa example'); exception when others then v_err := sqlstate; end;
  v_msg := null;
  begin perform public.acrescentar_dominio_da_empresa(v_emp_b, '@'); exception when others then v_msg := sqlstate; end;
  if v_err = '23514' and v_msg = '23514' then
    v_ok := v_ok + 1; raise notice '✓ D7 a forma inválida recusa 23514 (o CHECK da tabela é a régua)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D7 a forma inválida não recusou 23514 (% e %)', coalesce(v_err, 'nenhum'), coalesce(v_msg, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D8 retirar o que não está
  v_err := null;
  begin perform public.retirar_dominio_da_empresa(v_emp_b, '@nao-esta.example'); exception when others then v_err := sqlstate; end;
  if v_err = 'P0002' then
    v_ok := v_ok + 1; raise notice '✓ D8 retirar um domínio que não está na lista: P0002';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D8 retirar o inexistente não recusou P0002 (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D9 a plataforma retira, sem mexer em ninguém
  select count(*), count(*) filter (where m.ativo) into v_n, v_m from public.membros m where m.empresa_id = v_emp_b;
  select md5(string_agg(p.id::text || coalesce(p.excluido_em::text, '-'), ',' order by p.id)) into v_antes
    from public.profiles p where p.id in (k_admin_b, k_membro_b);
  select count(*) into v_trilha from public.eventos_admin e where e.empresa_id = v_emp_b and e.acao = 'dominio_retirado';
  v_err := null;
  begin
    select * into r from public.retirar_dominio_da_empresa(v_emp_b, '@ALFA2.example');
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and r.dominio = '@alfa2.example'
     and not exists (select 1 from public.empresa_dominios d where d.empresa_id = v_emp_b and d.dominio = '@alfa2.example')
     and (select count(*) from public.eventos_admin e where e.empresa_id = v_emp_b and e.acao = 'dominio_retirado' and e.autor = k_plat) = v_trilha + 1
     and (select count(*) from public.membros m where m.empresa_id = v_emp_b) = v_n
     and (select count(*) from public.membros m where m.empresa_id = v_emp_b and m.ativo) = v_m
     and (select md5(string_agg(p.id::text || coalesce(p.excluido_em::text, '-'), ',' order by p.id))
            from public.profiles p where p.id in (k_admin_b, k_membro_b)) = v_antes then
    v_ok := v_ok + 1; raise notice '✓ D9 a plataforma retira: some da lista, trilha; nenhuma membership, perfil ou conta muda';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D9 a retirada falhou ou mexeu em gente (erro %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D10 o último domínio
  v_err := null;
  begin perform public.retirar_dominio_da_empresa(v_emp_b, '@alfa.example'); exception when others then v_err := sqlstate; end;
  if v_err = '22023' and exists (select 1 from public.empresa_dominios d where d.empresa_id = v_emp_b and d.dominio = '@alfa.example') then
    v_ok := v_ok + 1; raise notice '✓ D10 o último domínio da empresa não sai (22023)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D10 a empresa ficou sem domínio (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D11 o admin não retira
  perform public.acrescentar_dominio_da_empresa(v_emp_b, '@alfa4.example');
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.retirar_dominio_da_empresa(v_emp_b, '@alfa4.example'); exception when others then v_err := sqlstate; end;
  if v_err = '42501' and exists (select 1 from public.empresa_dominios d where d.empresa_id = v_emp_b and d.dominio = '@alfa4.example') then
    v_ok := v_ok + 1; raise notice '✓ D11 o admin da própria empresa não retira domínio (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D11 o admin da empresa retirou domínio (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- D12 deny-all, e a ordem do acrescentado depois
  select string_agg(d.dominio, ', ' order by d.n) into v_lista
    from public.dominios_da_empresa(v_emp_b) with ordinality as d(dominio, n);
  if not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'empresa_dominios')
     and v_lista = '@alfa.example, @alfa4.example' then
    v_ok := v_ok + 1; raise notice '✓ D12 empresa_dominios continua sem policy, e o domínio acrescentado depois vem depois na lista';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D12 policy em empresa_dominios ou ordem errada (lista %)', v_lista;
  end if;

  -- ---------------------------------------------------------------- D13 a ordem é created_at, tamanho, alfabético
  insert into public.empresas (slug, nome, sigla) values ('f70c-alfa-ordem', 'Empresa Alfa (F70C, ordem)', 'ALFAO') returning id into v_emp_c;
  insert into public.empresa_dominios (empresa_id, dominio, created_at) values
    (v_emp_c, '@longo-primeiro.alfa.example', now() - interval '2 days'),
    (v_emp_c, '@zz.example',                  now() - interval '1 day'),
    (v_emp_c, '@c.example',                   now()),
    (v_emp_c, '@bb.example',                  now()),
    (v_emp_c, '@b.example',                   now());
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select string_agg(d.dominio, ', ' order by d.n) into v_lista
    from public.dominios_da_empresa(v_emp_c) with ordinality as d(dominio, n);
  if v_lista = '@longo-primeiro.alfa.example, @zz.example, @b.example, @c.example, @bb.example' then
    v_ok := v_ok + 1; raise notice '✓ D13 a ordem da lista é a do D7: quem foi acrescentado antes, depois o mais curto, depois o alfabético';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D13 a ordem da lista não segue o D7 (lista %)', v_lista;
  end if;

  raise notice 'FIM dominios_por_tela: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
