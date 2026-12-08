-- =====================================================================================================================
-- contexto_da_sessao.sql — F70 (0231): a empresa da sessão. A função que diz quais empresas a sessão alcança, qual delas
-- vale e o cargo nela (PLAN-F70 §5 trava nova 2, decisões 1 e 2, §6.16).
-- =====================================================================================================================
-- Duas empresas FICTÍCIAS (Alfa e Beta) e contas fictícias. A fixture é montada para que as quatro mutações do injetor
-- da decisão 16 NÃO sejam equivalentes:
--   · a ORDEM: a empresa que NÃO deve ser escolhida (Beta) é inserida PRIMEIRO, tem o MENOR uuid e vem antes na varredura
--     física; a que deve (Alfa) tem created_at EXPLÍCITO e MAIS ANTIGO. Com o mesmo created_at (o now() da transação) o
--     mutante "primeira sem order by" seria equivalente: a ordem física acertaria por acaso;
--   · o FORJADO: p_empresa de empresa que a sessão não alcança tem de dar EXATAMENTE uma linha escolhida = true, e ela é a
--     primeira. "Beta não aparece" não basta: as linhas vêm de `validas`, e o mutante de p_empresa cru muda só a coluna
--     `escolhida` (zero linhas escolhidas);
--   · a PLATAFORMA (plataforma_admins, sem membership) alcança Alfa e Beta com o cargo 'dev'.
-- Prova:
--   C0   a fixture existe (as duas empresas, as seis contas, os cargos plantados);
--   C1   a ordem: a conta de Alfa e Beta, sem p_empresa, vê Alfa primeiro e Alfa escolhida; a saída vem em created_at, id;
--   C2   o cargo = papel_na_empresa da escolhida: a conta compartilhada (admin em Alfa, consulta em Beta) com p_empresa
--        Alfa e com Beta, e o cargo de cada linha = papel_na_empresa daquela empresa;
--   C3   a membership DESATIVADA sai do conjunto e a escolhida cai na primeira ativa, sem erro;
--   C4   a plataforma alcança Alfa e Beta com 'dev' e respeita p_empresa; sem p_empresa cai na primeira;
--   C5   o FORJADO: p_empresa de empresa não alcançável (Beta para quem é só de Alfa, a WAP, um uuid que não é empresa):
--        exatamente uma linha escolhida, a primeira, e nenhuma linha da empresa alheia;
--   C6   sem empresa nenhuma, zero linhas (conta sem membership, sessão sem sub);
--   C7   a ACL: só authenticated (mais a dona); anon e service_role sem EXECUTE (42501 na chamada);
--   C8   o catálogo: stable, security definer, search_path vazio, as cinco colunas, sem coluna empresa_id.
-- Tudo numa transação desfeita (rollback). Rótulos literais (o injetor de mutações só reconhece `✗ <rótulo>`).
-- Nenhum grant de tabela é plantado: a função é security definer e o roteiro só a chama.
-- =====================================================================================================================

begin;

-- Chama contexto_da_sessao(p_emp) como `authenticated` com a sessão p_sub (nulo = sem sub) e devolve as linhas NA ORDEM
-- DA FUNÇÃO (with ordinality; nenhum order by aqui) como jsonb, cada uma com o papel_na_empresa daquela empresa.
create function pg_temp.f70_ctx(p_sub uuid, p_emp uuid) returns jsonb
language plpgsql
as $fn$
declare
  v jsonb;
begin
  perform set_config('request.jwt.claims',
    case when p_sub is null then json_build_object('role', 'authenticated')::text
         else json_build_object('sub', p_sub, 'role', 'authenticated')::text end, true);
  set local role authenticated;
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'nome', t.nome, 'papel', t.papel,
                                               'esc', t.escolhida, 'pne', public.papel_na_empresa(t.id)) order by t.ord),
                  '[]'::jsonb)
    into v
    from public.contexto_da_sessao(p_emp) with ordinality as t(id, slug, nome, papel, escolhida, ord);
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v;
end
$fn$;

-- 'alfa:admin*,beta:consulta' — slug sem o prefixo, cargo e '*' na escolhida; só as empresas desta fixture (a WAP, que a
-- plataforma também alcança, fica fora do resumo e dentro das contagens de escolhida).
create function pg_temp.f70_resumo(j jsonb) returns text
language sql
as $fn$
  select coalesce(string_agg(replace(e ->> 'slug', 'f70-ctx-', '') || ':' || (e ->> 'papel')
                             || case when (e ->> 'esc')::boolean then '*' else '' end, ',' order by o), '')
    from jsonb_array_elements(j) with ordinality as x(e, o)
   where e ->> 'slug' like 'f70-ctx-%'
$fn$;

create function pg_temp.f70_nesc(j jsonb) returns int
language sql
as $fn$
  select count(*)::int from jsonb_array_elements(j) e where (e ->> 'esc')::boolean
$fn$;

-- a escolhida (slug sem o prefixo), ou '' se não há exatamente uma
create function pg_temp.f70_escolhida(j jsonb) returns text
language sql
as $fn$
  select coalesce(max(replace(e ->> 'slug', 'f70-ctx-', '')) filter (where (e ->> 'esc')::boolean), '')
    from jsonb_array_elements(j) e
$fn$;

-- o cargo de cada linha = papel_na_empresa daquela empresa (quantas linhas divergem)
create function pg_temp.f70_pne_divergente(j jsonb) returns int
language sql
as $fn$
  select count(*)::int from jsonb_array_elements(j) e where (e ->> 'papel') is distinct from (e ->> 'pne')
$fn$;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_conj    constant uuid := '00000000-f70c-4000-8000-0000000000a1';  -- compartilhada: admin em Alfa, consulta em Beta
  k_so_a    constant uuid := '00000000-f70c-4000-8000-0000000000a2';  -- operador só em Alfa
  k_deslig  constant uuid := '00000000-f70c-4000-8000-0000000000a3';  -- membership DESATIVADA em Alfa, ativa (consulta) em Beta
  k_plat    constant uuid := '00000000-f70c-4000-8000-0000000000a4';  -- plataforma, sem membership
  k_sem     constant uuid := '00000000-f70c-4000-8000-0000000000a5';  -- sem membership nenhuma
  k_so_b    constant uuid := '00000000-f70c-4000-8000-0000000000a6';  -- consulta só em Beta
  -- Beta tem o MENOR uuid e é inserida primeiro; Alfa tem o created_at mais antigo (a ordem certa é Alfa, Beta)
  k_beta    constant uuid := 'f70c0000-0000-4000-8000-000000000001';
  k_alfa    constant uuid := 'f70c0000-0000-4000-8000-000000000002';
  v_j       jsonb;
  v_t       text;
  v_n       bigint;
  v_err     text;
  v_arr     text[];
  v_dono    text;
begin
  -- ---------------------------------------------------------------- a fixture (como dono)
  insert into public.empresas (id, slug, nome, created_at, sigla)
  values (k_beta, 'f70-ctx-beta', 'Empresa Beta (F70)', timestamptz '2002-01-01 00:00:00+00', 'BETA');
  insert into public.empresas (id, slug, nome, created_at, sigla)
  values (k_alfa, 'f70-ctx-alfa', 'Empresa Alfa (F70)', timestamptz '2001-01-01 00:00:00+00', 'ALFA');

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_conj,   'f70.conjunta@wap.ind.br'),
      (k_so_a,   'f70.so.alfa@wap.ind.br'),
      (k_deslig, 'f70.desligada@wap.ind.br'),
      (k_plat,   'f70.plataforma@wap.ind.br'),
      (k_sem,    'f70.sem@wap.ind.br'),
      (k_so_b,   'f70.so.beta@wap.ind.br')
    ) as x(id, email);

  perform pg_temp.plantar_cargo(k_conj, 'admin', true, k_alfa);
  perform pg_temp.plantar_cargo(k_conj, 'consulta', true, k_beta);
  perform pg_temp.plantar_cargo(k_so_a, 'operador', true, k_alfa);
  perform pg_temp.plantar_cargo(k_deslig, 'operador', false, k_alfa);
  perform pg_temp.plantar_cargo(k_deslig, 'consulta', true, k_beta);
  perform pg_temp.plantar_cargo(k_so_b, 'consulta', true, k_beta);
  perform pg_temp.plantar_plataforma(k_plat);

  select count(*) into v_n from public.membros m where m.profile_id in (k_conj, k_so_a, k_deslig, k_so_b);
  if v_n = 6 and (select count(*) from public.membros m where m.profile_id in (k_plat, k_sem)) = 0
     and (select count(*) from public.empresas e where e.id in (k_alfa, k_beta)) = 2
     and (select e.created_at from public.empresas e where e.id = k_alfa) < (select e.created_at from public.empresas e where e.id = k_beta) then
    v_ok := v_ok + 1; raise notice '✓ C0 a fixture: duas empresas (Alfa mais antiga que Beta, que tem o menor uuid), 6 memberships plantadas, a plataforma e a conta sem vínculo sem nenhuma';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C0 a fixture não nasceu como o roteiro pressupõe (% memberships)', v_n;
  end if;

  -- ================================================================= C1 a ordem (created_at, id)
  v_j := pg_temp.f70_ctx(k_conj, null);
  v_t := pg_temp.f70_resumo(v_j);
  if v_t = 'alfa:admin*,beta:consulta' then
    v_ok := v_ok + 1; raise notice '✓ C1a a conta de Alfa e Beta, sem p_empresa, vê Alfa (a mais antiga) escolhida e Alfa antes de Beta, ainda que Beta tenha o menor uuid';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C1a a ordem/escolhida sem p_empresa: veio % (esperava alfa:admin*,beta:consulta)', v_t;
  end if;
  v_j := pg_temp.f70_ctx(k_conj, gen_random_uuid());
  if pg_temp.f70_escolhida(v_j) = 'alfa' and pg_temp.f70_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C1b com um p_empresa que não é de ninguém, a primeira por created_at (Alfa) é a escolhida, uma só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C1b p_empresa desconhecido: escolhida % (% escolhidas), esperava alfa e 1', pg_temp.f70_escolhida(v_j), pg_temp.f70_nesc(v_j);
  end if;

  -- ================================================================= C2 o cargo = papel_na_empresa da escolhida
  v_j := pg_temp.f70_ctx(k_conj, k_alfa);
  v_t := pg_temp.f70_resumo(v_j);
  if v_t = 'alfa:admin*,beta:consulta' and pg_temp.f70_nesc(v_j) = 1 and pg_temp.f70_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C2a p_empresa = Alfa: Alfa escolhida com o cargo admin; cada linha traz o papel_na_empresa daquela empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2a p_empresa = Alfa: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', v_t, pg_temp.f70_nesc(v_j), pg_temp.f70_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_conj, k_beta);
  v_t := pg_temp.f70_resumo(v_j);
  if v_t = 'alfa:admin,beta:consulta*' and pg_temp.f70_nesc(v_j) = 1 and pg_temp.f70_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C2b p_empresa = Beta: Beta escolhida com o cargo consulta (a mesma conta é admin em Alfa); a ordem das linhas não muda';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2b p_empresa = Beta: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', v_t, pg_temp.f70_nesc(v_j), pg_temp.f70_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_so_b, k_beta);
  if pg_temp.f70_resumo(v_j) = 'beta:consulta*' then
    v_ok := v_ok + 1; raise notice '✓ C2c a conta só de Beta alcança só Beta, escolhida, com o cargo consulta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2c a conta só de Beta: veio % (esperava beta:consulta*)', pg_temp.f70_resumo(v_j);
  end if;

  -- ================================================================= C3 a membership desativada sai do conjunto
  v_j := pg_temp.f70_ctx(k_deslig, k_alfa);
  if pg_temp.f70_resumo(v_j) = 'beta:consulta*' and pg_temp.f70_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C3a a membership desativada em Alfa tira Alfa do conjunto, mesmo pedida: cai na primeira ativa (Beta), sem erro';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C3a membership desativada em Alfa e p_empresa = Alfa: veio % (esperava beta:consulta*)', pg_temp.f70_resumo(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_deslig, null);
  if pg_temp.f70_resumo(v_j) = 'beta:consulta*' then
    v_ok := v_ok + 1; raise notice '✓ C3b sem p_empresa a conta desligada de Alfa vê só Beta, escolhida';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C3b conta desligada de Alfa sem p_empresa: veio %', pg_temp.f70_resumo(v_j);
  end if;

  -- ================================================================= C4 a plataforma
  v_j := pg_temp.f70_ctx(k_plat, null);
  if pg_temp.f70_resumo(v_j) = 'alfa:dev*,beta:dev' and pg_temp.f70_nesc(v_j) = 1 and pg_temp.f70_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C4a a plataforma, sem membership, alcança Alfa e Beta com o cargo dev e cai na primeira (Alfa), uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C4a a plataforma sem p_empresa: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', pg_temp.f70_resumo(v_j), pg_temp.f70_nesc(v_j), pg_temp.f70_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_plat, k_beta);
  if pg_temp.f70_resumo(v_j) = 'alfa:dev,beta:dev*' and pg_temp.f70_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C4b a plataforma com p_empresa = Beta escolhe Beta (dev), uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C4b a plataforma com p_empresa = Beta: veio % (% escolhidas)', pg_temp.f70_resumo(v_j), pg_temp.f70_nesc(v_j);
  end if;

  -- ================================================================= C5 o forjado
  -- Beta para quem é só de Alfa; a WAP (empresa real, não alcançável por esta conta); um uuid que não é empresa
  v_j := pg_temp.f70_ctx(k_so_a, k_beta);
  v_t := pg_temp.f70_resumo(v_j);
  if v_t = 'alfa:operador*' and pg_temp.f70_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1
     and not exists (select 1 from jsonb_array_elements(v_j) e where e ->> 'id' = k_beta::text) then
    v_ok := v_ok + 1; raise notice '✓ C5a p_empresa = Beta forjado por quem é só de Alfa: UMA linha, Alfa, escolhida; nenhuma linha de Beta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5a p_empresa = Beta forjado por quem é só de Alfa: veio % (% linhas, % escolhidas)', v_t, jsonb_array_length(v_j), pg_temp.f70_nesc(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_so_a, public.empresa_legada());
  if pg_temp.f70_resumo(v_j) = 'alfa:operador*' and pg_temp.f70_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5b p_empresa = a WAP (existe, mas a conta não a alcança): cai em Alfa, uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5b p_empresa = a WAP por conta que não a alcança: veio % (% linhas, % escolhidas)', pg_temp.f70_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70_nesc(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_so_a, gen_random_uuid());
  if pg_temp.f70_resumo(v_j) = 'alfa:operador*' and pg_temp.f70_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5c p_empresa = um uuid que não é empresa: cai em Alfa, uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5c p_empresa = uuid de ninguém: veio % (% linhas, % escolhidas)', pg_temp.f70_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70_nesc(v_j);
  end if;
  v_j := pg_temp.f70_ctx(k_so_b, k_alfa);
  if pg_temp.f70_resumo(v_j) = 'beta:consulta*' and pg_temp.f70_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5d o simétrico: p_empresa = Alfa forjado por quem é só de Beta cai em Beta, uma linha, escolhida';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5d p_empresa = Alfa forjado por quem é só de Beta: veio % (% linhas, % escolhidas)', pg_temp.f70_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70_nesc(v_j);
  end if;

  -- ================================================================= C6 sem empresa, zero linhas
  v_j := pg_temp.f70_ctx(k_sem, null);
  v_n := jsonb_array_length(v_j);
  v_j := pg_temp.f70_ctx(k_sem, k_alfa);
  if v_n = 0 and jsonb_array_length(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C6a a conta sem nenhuma membership recebe zero linhas, com e sem p_empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C6a conta sem membership: % linhas sem p_empresa e % com p_empresa = Alfa (esperava 0 e 0)', v_n, jsonb_array_length(v_j);
  end if;
  v_j := pg_temp.f70_ctx(null, k_alfa);
  if jsonb_array_length(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C6b a sessão sem sub (authenticated sem usuário) recebe zero linhas, ainda que p_empresa seja uma empresa real';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C6b sessão sem sub com p_empresa = Alfa: % linhas (esperava 0)', jsonb_array_length(v_j);
  end if;

  -- ================================================================= C7 a ACL: só authenticated (e a dona)
  select pg_get_userbyid(p.proowner) into v_dono from pg_proc p where p.oid = 'public.contexto_da_sessao(uuid)'::regprocedure;
  select coalesce(array_agg(distinct case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end), '{}')
    into v_arr
    from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
   where p.oid = 'public.contexto_da_sessao(uuid)'::regprocedure and a.privilege_type = 'EXECUTE';
  if v_arr = (select array_agg(x order by x) from unnest(array['authenticated', v_dono]) x) then
    v_ok := v_ok + 1; raise notice '✓ C7a o EXECUTE é só de authenticated e da dona (sem PUBLIC, anon nem service_role)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7a quem tem EXECUTE em contexto_da_sessao: % (esperava authenticated e %)', v_arr, v_dono;
  end if;
  if has_function_privilege('authenticated', 'public.contexto_da_sessao(uuid)', 'execute')
     and not has_function_privilege('anon', 'public.contexto_da_sessao(uuid)', 'execute')
     and not has_function_privilege('service_role', 'public.contexto_da_sessao(uuid)', 'execute') then
    v_ok := v_ok + 1; raise notice '✓ C7b has_function_privilege: authenticated sim; anon e service_role não';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7b has_function_privilege: authenticated %, anon %, service_role %',
      has_function_privilege('authenticated', 'public.contexto_da_sessao(uuid)', 'execute'),
      has_function_privilege('anon', 'public.contexto_da_sessao(uuid)', 'execute'),
      has_function_privilege('service_role', 'public.contexto_da_sessao(uuid)', 'execute');
  end if;
  v_err := null;
  set local role anon;
  begin perform count(*) from public.contexto_da_sessao(null); exception when others then v_err := sqlstate; end;
  reset role;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ C7c anon chamando a função: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7c anon chamando a função: % (esperava 42501)', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  set local role service_role;
  begin perform count(*) from public.contexto_da_sessao(null); exception when others then v_err := sqlstate; end;
  reset role;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ C7d service_role chamando a função: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7d service_role chamando a função: % (esperava 42501)', coalesce(v_err, 'nenhum erro');
  end if;

  -- ================================================================= C8 o catálogo
  select count(*) into v_n
    from pg_proc p
   where p.oid = 'public.contexto_da_sessao(uuid)'::regprocedure
     and p.provolatile = 's' and p.prosecdef and p.prokind = 'f' and p.proretset
     and exists (select 1 from unnest(p.proconfig) c where replace(c, ' ', '') in ('search_path=""', 'search_path=') );
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ C8a a função é stable, security definer, set search_path vazio e devolve conjunto';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C8a o catálogo de contexto_da_sessao não bate (stable + security definer + search_path vazio): % de 1', v_n;
  end if;
  select string_agg(n, ',' order by o) into v_t
    from (select n, o from pg_proc p,
            unnest(p.proargnames, p.proargmodes) with ordinality as a(n, m, o)
           where p.oid = 'public.contexto_da_sessao(uuid)'::regprocedure and m = 't') s;
  if v_t = 'id,slug,nome,papel,escolhida' then
    v_ok := v_ok + 1; raise notice '✓ C8b a saída tem as cinco colunas id, slug, nome, papel, escolhida (nenhuma empresa_id)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C8b as colunas de saída: % (esperava id,slug,nome,papel,escolhida)', v_t;
  end if;

  raise notice 'FIM contexto_da_sessao: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
