-- =====================================================================================================================
-- contexto_com_marca.sql — F70B (0238): o contexto da sessão COM A MARCA, A RÉGUA E O TERMO de cada empresa alcançável
-- (PLAN-F70B decisão 2; a cópia fiel dos casos de contexto_da_sessao.sql, mais as quatro colunas novas).
-- =====================================================================================================================
-- A MESMA fixture de contexto_da_sessao.sql (duas empresas FICTÍCIAS, Alfa e Beta, e seis contas fictícias), com a
-- ordem montada para que os mutantes da F70 não sejam equivalentes (Beta inserida primeiro, com o MENOR uuid; Alfa com
-- created_at explícito e mais antigo). A F70B acrescenta à fixture a MARCA de cada uma, DIFERENTE entre as duas, para que
-- os mutantes da decisão 20 não sejam equivalentes:
--   · Alfa: sigla ALFA, cor #1e3a8a, régua 6; Beta: sigla BETA, sem cor (nula), régua 7 — "a régua/marca da escolhida em
--     todas as linhas" (M2) muda a linha da outra empresa, e a asserção C9 lê as duas;
--   · nenhuma das duas tem modelo de termo (empresas_com_modelo_de_termo() é só a WAP) — "emite_termo sempre verdadeiro"
--     (M4) muda Alfa e Beta para true; a WAP (que a plataforma alcança) tem de sair true.
-- Prova:
--   C0   a fixture existe (as duas empresas com a marca plantada, as seis contas, os cargos plantados);
--   C1   a ordem: a conta de Alfa e Beta, sem p_empresa, vê Alfa primeiro e Alfa escolhida; a saída vem em created_at, id;
--   C2   o cargo = papel_na_empresa da escolhida (a conta compartilhada com p_empresa Alfa e Beta);
--   C3   a membership DESATIVADA sai do conjunto e a escolhida cai na primeira ativa, sem erro;
--   C4   a plataforma alcança Alfa e Beta (e a WAP) com 'dev' e respeita p_empresa;
--   C5   o FORJADO: p_empresa de empresa não alcançável dá exatamente uma linha escolhida, a primeira, e nada da alheia;
--   C6   sem empresa nenhuma, zero linhas;
--   C7   a ACL: só authenticated (mais a dona); anon e service_role sem EXECUTE (42501 na chamada);
--   C8   o catálogo: stable, security definer, search_path vazio, as NOVE colunas, sem coluna empresa_id;
--   C9   a marca e a régua de CADA linha são as da empresa DAQUELA linha (nunca as da escolhida);
--   C10  o termo: `emite_termo` = a empresa está em empresas_com_modelo_de_termo() — a WAP sim, Alfa e Beta não;
--   C11  a EQUIVALÊNCIA com a contexto_da_sessao (enquanto ela existir — a contração 0241 a derruba): para cada conta e
--        cada p_empresa da fixture, as cinco colunas de antes são as mesmas, na mesma ordem.
-- Tudo numa transação desfeita (rollback). Rótulos literais (o injetor de mutações só reconhece `✗ <rótulo>`).
-- Nenhum grant de tabela é plantado: a função é security definer e o roteiro só a chama.
-- =====================================================================================================================

begin;

-- Chama contexto_com_marca(p_emp) como `authenticated` com a sessão p_sub (nulo = sem sub) e devolve as linhas NA ORDEM
-- DA FUNÇÃO (with ordinality; nenhum order by aqui) como jsonb, cada uma com o papel_na_empresa daquela empresa e a marca
-- daquela empresa lida como DONO (para a C9 comparar com a linha devolvida).
create function pg_temp.f70b_ctx(p_sub uuid, p_emp uuid) returns jsonb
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
                                               'esc', t.escolhida, 'pne', public.papel_na_empresa(t.id),
                                               'sigla', t.sigla, 'cor', t.cor_acento, 'dig', t.patrimonio_digitos,
                                               'termo', t.emite_termo) order by t.ord),
                  '[]'::jsonb)
    into v
    from public.contexto_com_marca(p_emp) with ordinality
         as t(id, slug, nome, papel, escolhida, sigla, cor_acento, patrimonio_digitos, emite_termo, ord);
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v;
end
$fn$;

-- As cinco colunas de antes, pela função da F70 (só enquanto ela existir), no mesmo formato da f70b_ctx sem as novas.
create function pg_temp.f70b_ctx_antigo(p_sub uuid, p_emp uuid) returns jsonb
language plpgsql
as $fn$
declare
  v jsonb;
begin
  perform set_config('request.jwt.claims',
    case when p_sub is null then json_build_object('role', 'authenticated')::text
         else json_build_object('sub', p_sub, 'role', 'authenticated')::text end, true);
  set local role authenticated;
  execute $q$
    select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'nome', t.nome, 'papel', t.papel,
                                                 'esc', t.escolhida) order by t.ord), '[]'::jsonb)
      from public.contexto_da_sessao($1) with ordinality as t(id, slug, nome, papel, escolhida, ord)
  $q$ into v using p_emp;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v;
end
$fn$;

-- só as cinco colunas de antes, na ordem (para comparar com a f70b_ctx_antigo)
create function pg_temp.f70b_cinco(j jsonb) returns jsonb
language sql
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object('id', e -> 'id', 'slug', e -> 'slug', 'nome', e -> 'nome', 'papel', e -> 'papel',
                                               'esc', e -> 'esc') order by o), '[]'::jsonb)
    from jsonb_array_elements(j) with ordinality as x(e, o)
$fn$;

-- 'alfa:admin*,beta:consulta' — slug sem o prefixo, cargo e '*' na escolhida; só as empresas desta fixture.
create function pg_temp.f70b_resumo(j jsonb) returns text
language sql
as $fn$
  select coalesce(string_agg(replace(e ->> 'slug', 'f70b-ctx-', '') || ':' || (e ->> 'papel')
                             || case when (e ->> 'esc')::boolean then '*' else '' end, ',' order by o), '')
    from jsonb_array_elements(j) with ordinality as x(e, o)
   where e ->> 'slug' like 'f70b-ctx-%'
$fn$;

create function pg_temp.f70b_nesc(j jsonb) returns int
language sql
as $fn$
  select count(*)::int from jsonb_array_elements(j) e where (e ->> 'esc')::boolean
$fn$;

create function pg_temp.f70b_escolhida(j jsonb) returns text
language sql
as $fn$
  select coalesce(max(replace(e ->> 'slug', 'f70b-ctx-', '')) filter (where (e ->> 'esc')::boolean), '')
    from jsonb_array_elements(j) e
$fn$;

create function pg_temp.f70b_pne_divergente(j jsonb) returns int
language sql
as $fn$
  select count(*)::int from jsonb_array_elements(j) e where (e ->> 'papel') is distinct from (e ->> 'pne')
$fn$;

-- quantas linhas têm a marca/régua DIVERGENTE da linha de `empresas` daquela empresa (lida como dono)
create function pg_temp.f70b_marca_divergente(j jsonb) returns int
language sql
as $fn$
  select count(*)::int
    from jsonb_array_elements(j) e
    join public.empresas m on m.id = (e ->> 'id')::uuid
   where (e ->> 'sigla') is distinct from m.sigla
      or (e ->> 'cor') is distinct from m.cor_acento
      or (e ->> 'dig')::int is distinct from m.patrimonio_digitos::int
$fn$;

-- quantas linhas têm o termo DIVERGENTE de empresas_com_modelo_de_termo()
create function pg_temp.f70b_termo_divergente(j jsonb) returns int
language sql
as $fn$
  select count(*)::int
    from jsonb_array_elements(j) e
   where (e ->> 'termo')::boolean is distinct from ((e ->> 'id')::uuid = any (public.empresas_com_modelo_de_termo()))
$fn$;

-- 'alfa:ALFA/6/f,beta:BETA/7/f' — a marca resumida de cada linha da fixture (sigla/régua/termo)
create function pg_temp.f70b_marcas(j jsonb) returns text
language sql
as $fn$
  select coalesce(string_agg(replace(e ->> 'slug', 'f70b-ctx-', '') || ':' || (e ->> 'sigla') || '/' || (e ->> 'dig') || '/'
                             || case when (e ->> 'termo')::boolean then 't' else 'f' end, ',' order by o), '')
    from jsonb_array_elements(j) with ordinality as x(e, o)
   where e ->> 'slug' like 'f70b-ctx-%'
$fn$;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_conj    constant uuid := '00000000-f70b-4000-8000-0000000000a1';  -- compartilhada: admin em Alfa, consulta em Beta
  k_so_a    constant uuid := '00000000-f70b-4000-8000-0000000000a2';  -- operador só em Alfa
  k_deslig  constant uuid := '00000000-f70b-4000-8000-0000000000a3';  -- membership DESATIVADA em Alfa, ativa (consulta) em Beta
  k_plat    constant uuid := '00000000-f70b-4000-8000-0000000000a4';  -- plataforma, sem membership
  k_sem     constant uuid := '00000000-f70b-4000-8000-0000000000a5';  -- sem membership nenhuma
  k_so_b    constant uuid := '00000000-f70b-4000-8000-0000000000a6';  -- consulta só em Beta
  -- Beta tem o MENOR uuid e é inserida primeiro; Alfa tem o created_at mais antigo (a ordem certa é Alfa, Beta)
  k_beta    constant uuid := 'f70b0000-0000-4000-8000-000000000001';
  k_alfa    constant uuid := 'f70b0000-0000-4000-8000-000000000002';
  v_j       jsonb;
  v_t       text;
  v_n       bigint;
  v_err     text;
  v_arr     text[];
  v_dono    text;
  v_contas  uuid[];
  v_pedidos uuid[];
  v_c       uuid;
  v_p       uuid;
  v_dif     int;
begin
  -- ---------------------------------------------------------------- a fixture (como dono)
  insert into public.empresas (id, slug, nome, created_at, sigla, cor_acento, patrimonio_digitos)
  values (k_beta, 'f70b-ctx-beta', 'Empresa Beta (F70B)', timestamptz '2002-01-01 00:00:00+00', 'BETA', null, 7);
  insert into public.empresas (id, slug, nome, created_at, sigla, cor_acento, patrimonio_digitos)
  values (k_alfa, 'f70b-ctx-alfa', 'Empresa Alfa (F70B)', timestamptz '2001-01-01 00:00:00+00', 'ALFA', '#1e3a8a', 6);

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_conj,   'f70b.conjunta@wap.ind.br'),
      (k_so_a,   'f70b.so.alfa@wap.ind.br'),
      (k_deslig, 'f70b.desligada@wap.ind.br'),
      (k_plat,   'f70b.plataforma@wap.ind.br'),
      (k_sem,    'f70b.sem@wap.ind.br'),
      (k_so_b,   'f70b.so.beta@wap.ind.br')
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
     and (select e.created_at from public.empresas e where e.id = k_alfa) < (select e.created_at from public.empresas e where e.id = k_beta)
     and (select e.patrimonio_digitos from public.empresas e where e.id = k_alfa) = 6
     and not (k_alfa = any (public.empresas_com_modelo_de_termo()))
     and not (k_beta = any (public.empresas_com_modelo_de_termo()))
     and public.empresa_legada() = any (public.empresas_com_modelo_de_termo()) then
    v_ok := v_ok + 1; raise notice '✓ C0 a fixture: duas empresas (Alfa mais antiga que Beta, que tem o menor uuid; Alfa com régua 6 e cor, Beta com régua 7 sem cor; nenhuma com modelo de termo, a WAP com), 6 memberships plantadas, a plataforma e a conta sem vínculo sem nenhuma';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C0 a fixture não nasceu como o roteiro pressupõe (% memberships)', v_n;
  end if;

  -- ================================================================= C1 a ordem (created_at, id)
  v_j := pg_temp.f70b_ctx(k_conj, null);
  v_t := pg_temp.f70b_resumo(v_j);
  if v_t = 'alfa:admin*,beta:consulta' then
    v_ok := v_ok + 1; raise notice '✓ C1a a conta de Alfa e Beta, sem p_empresa, vê Alfa (a mais antiga) escolhida e Alfa antes de Beta, ainda que Beta tenha o menor uuid';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C1a a ordem/escolhida sem p_empresa: veio % (esperava alfa:admin*,beta:consulta)', v_t;
  end if;
  v_j := pg_temp.f70b_ctx(k_conj, gen_random_uuid());
  if pg_temp.f70b_escolhida(v_j) = 'alfa' and pg_temp.f70b_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C1b com um p_empresa que não é de ninguém, a primeira por created_at (Alfa) é a escolhida, uma só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C1b p_empresa desconhecido: escolhida % (% escolhidas), esperava alfa e 1', pg_temp.f70b_escolhida(v_j), pg_temp.f70b_nesc(v_j);
  end if;

  -- ================================================================= C2 o cargo = papel_na_empresa da escolhida
  v_j := pg_temp.f70b_ctx(k_conj, k_alfa);
  v_t := pg_temp.f70b_resumo(v_j);
  if v_t = 'alfa:admin*,beta:consulta' and pg_temp.f70b_nesc(v_j) = 1 and pg_temp.f70b_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C2a p_empresa = Alfa: Alfa escolhida com o cargo admin; cada linha traz o papel_na_empresa daquela empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2a p_empresa = Alfa: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', v_t, pg_temp.f70b_nesc(v_j), pg_temp.f70b_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_conj, k_beta);
  v_t := pg_temp.f70b_resumo(v_j);
  if v_t = 'alfa:admin,beta:consulta*' and pg_temp.f70b_nesc(v_j) = 1 and pg_temp.f70b_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C2b p_empresa = Beta: Beta escolhida com o cargo consulta (a mesma conta é admin em Alfa); a ordem das linhas não muda';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2b p_empresa = Beta: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', v_t, pg_temp.f70b_nesc(v_j), pg_temp.f70b_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_so_b, k_beta);
  if pg_temp.f70b_resumo(v_j) = 'beta:consulta*' then
    v_ok := v_ok + 1; raise notice '✓ C2c a conta só de Beta alcança só Beta, escolhida, com o cargo consulta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C2c a conta só de Beta: veio % (esperava beta:consulta*)', pg_temp.f70b_resumo(v_j);
  end if;

  -- ================================================================= C3 a membership desativada sai do conjunto
  v_j := pg_temp.f70b_ctx(k_deslig, k_alfa);
  if pg_temp.f70b_resumo(v_j) = 'beta:consulta*' and pg_temp.f70b_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C3a a membership desativada em Alfa tira Alfa do conjunto, mesmo pedida: cai na primeira ativa (Beta), sem erro';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C3a membership desativada em Alfa e p_empresa = Alfa: veio % (esperava beta:consulta*)', pg_temp.f70b_resumo(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_deslig, null);
  if pg_temp.f70b_resumo(v_j) = 'beta:consulta*' then
    v_ok := v_ok + 1; raise notice '✓ C3b sem p_empresa a conta desligada de Alfa vê só Beta, escolhida';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C3b conta desligada de Alfa sem p_empresa: veio %', pg_temp.f70b_resumo(v_j);
  end if;

  -- ================================================================= C4 a plataforma
  v_j := pg_temp.f70b_ctx(k_plat, null);
  if pg_temp.f70b_resumo(v_j) = 'alfa:dev*,beta:dev' and pg_temp.f70b_nesc(v_j) = 1 and pg_temp.f70b_pne_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C4a a plataforma, sem membership, alcança Alfa e Beta com o cargo dev e cai na primeira (Alfa), uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C4a a plataforma sem p_empresa: veio % (% escolhidas, % linhas com cargo ≠ papel_na_empresa)', pg_temp.f70b_resumo(v_j), pg_temp.f70b_nesc(v_j), pg_temp.f70b_pne_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_plat, k_beta);
  if pg_temp.f70b_resumo(v_j) = 'alfa:dev,beta:dev*' and pg_temp.f70b_nesc(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C4b a plataforma com p_empresa = Beta escolhe Beta (dev), uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C4b a plataforma com p_empresa = Beta: veio % (% escolhidas)', pg_temp.f70b_resumo(v_j), pg_temp.f70b_nesc(v_j);
  end if;

  -- ================================================================= C5 o forjado
  v_j := pg_temp.f70b_ctx(k_so_a, k_beta);
  v_t := pg_temp.f70b_resumo(v_j);
  if v_t = 'alfa:operador*' and pg_temp.f70b_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1
     and not exists (select 1 from jsonb_array_elements(v_j) e where e ->> 'id' = k_beta::text) then
    v_ok := v_ok + 1; raise notice '✓ C5a p_empresa = Beta forjado por quem é só de Alfa: UMA linha, Alfa, escolhida; nenhuma linha (nem marca) de Beta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5a p_empresa = Beta forjado por quem é só de Alfa: veio % (% linhas, % escolhidas)', v_t, jsonb_array_length(v_j), pg_temp.f70b_nesc(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_so_a, public.empresa_legada());
  if pg_temp.f70b_resumo(v_j) = 'alfa:operador*' and pg_temp.f70b_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5b p_empresa = a WAP (existe, mas a conta não a alcança): cai em Alfa, uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5b p_empresa = a WAP por conta que não a alcança: veio % (% linhas, % escolhidas)', pg_temp.f70b_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70b_nesc(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_so_a, gen_random_uuid());
  if pg_temp.f70b_resumo(v_j) = 'alfa:operador*' and pg_temp.f70b_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5c p_empresa = um uuid que não é empresa: cai em Alfa, uma escolhida só';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5c p_empresa = uuid de ninguém: veio % (% linhas, % escolhidas)', pg_temp.f70b_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70b_nesc(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_so_b, k_alfa);
  if pg_temp.f70b_resumo(v_j) = 'beta:consulta*' and pg_temp.f70b_nesc(v_j) = 1 and jsonb_array_length(v_j) = 1 then
    v_ok := v_ok + 1; raise notice '✓ C5d o simétrico: p_empresa = Alfa forjado por quem é só de Beta cai em Beta, uma linha, escolhida';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C5d p_empresa = Alfa forjado por quem é só de Beta: veio % (% linhas, % escolhidas)', pg_temp.f70b_resumo(v_j), jsonb_array_length(v_j), pg_temp.f70b_nesc(v_j);
  end if;

  -- ================================================================= C6 sem empresa, zero linhas
  v_j := pg_temp.f70b_ctx(k_sem, null);
  v_n := jsonb_array_length(v_j);
  v_j := pg_temp.f70b_ctx(k_sem, k_alfa);
  if v_n = 0 and jsonb_array_length(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C6a a conta sem nenhuma membership recebe zero linhas, com e sem p_empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C6a conta sem membership: % linhas sem p_empresa e % com p_empresa = Alfa (esperava 0 e 0)', v_n, jsonb_array_length(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(null, k_alfa);
  if jsonb_array_length(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C6b a sessão sem sub (authenticated sem usuário) recebe zero linhas, ainda que p_empresa seja uma empresa real';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C6b sessão sem sub com p_empresa = Alfa: % linhas (esperava 0)', jsonb_array_length(v_j);
  end if;

  -- ================================================================= C7 a ACL: só authenticated (e a dona)
  select pg_get_userbyid(p.proowner) into v_dono from pg_proc p where p.oid = 'public.contexto_com_marca(uuid)'::regprocedure;
  select coalesce(array_agg(distinct case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end), '{}')
    into v_arr
    from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
   where p.oid = 'public.contexto_com_marca(uuid)'::regprocedure and a.privilege_type = 'EXECUTE';
  if v_arr = (select array_agg(x order by x) from unnest(array['authenticated', v_dono]) x) then
    v_ok := v_ok + 1; raise notice '✓ C7a o EXECUTE é só de authenticated e da dona (sem PUBLIC, anon nem service_role)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7a quem tem EXECUTE em contexto_com_marca: % (esperava authenticated e %)', v_arr, v_dono;
  end if;
  if has_function_privilege('authenticated', 'public.contexto_com_marca(uuid)', 'execute')
     and not has_function_privilege('anon', 'public.contexto_com_marca(uuid)', 'execute')
     and not has_function_privilege('service_role', 'public.contexto_com_marca(uuid)', 'execute') then
    v_ok := v_ok + 1; raise notice '✓ C7b has_function_privilege: authenticated sim; anon e service_role não';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7b has_function_privilege: authenticated %, anon %, service_role %',
      has_function_privilege('authenticated', 'public.contexto_com_marca(uuid)', 'execute'),
      has_function_privilege('anon', 'public.contexto_com_marca(uuid)', 'execute'),
      has_function_privilege('service_role', 'public.contexto_com_marca(uuid)', 'execute');
  end if;
  v_err := null;
  set local role anon;
  begin perform count(*) from public.contexto_com_marca(null); exception when others then v_err := sqlstate; end;
  reset role;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ C7c anon chamando a função: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7c anon chamando a função: % (esperava 42501)', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  set local role service_role;
  begin perform count(*) from public.contexto_com_marca(null); exception when others then v_err := sqlstate; end;
  reset role;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ C7d service_role chamando a função: 42501';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C7d service_role chamando a função: % (esperava 42501)', coalesce(v_err, 'nenhum erro');
  end if;

  -- ================================================================= C8 o catálogo
  select count(*) into v_n
    from pg_proc p
   where p.oid = 'public.contexto_com_marca(uuid)'::regprocedure
     and p.provolatile = 's' and p.prosecdef and p.prokind = 'f' and p.proretset
     and exists (select 1 from unnest(p.proconfig) c where replace(c, ' ', '') in ('search_path=""', 'search_path=') );
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ C8a a função é stable, security definer, set search_path vazio e devolve conjunto';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C8a o catálogo de contexto_com_marca não bate (stable + security definer + search_path vazio): % de 1', v_n;
  end if;
  select string_agg(n, ',' order by o) into v_t
    from (select n, o from pg_proc p,
            unnest(p.proargnames, p.proargmodes) with ordinality as a(n, m, o)
           where p.oid = 'public.contexto_com_marca(uuid)'::regprocedure and m = 't') s;
  if v_t = 'id,slug,nome,papel,escolhida,sigla,cor_acento,patrimonio_digitos,emite_termo' then
    v_ok := v_ok + 1; raise notice '✓ C8b a saída tem as nove colunas (as cinco de antes e sigla, cor_acento, patrimonio_digitos, emite_termo; nenhuma empresa_id)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C8b as colunas de saída: % (esperava id,slug,nome,papel,escolhida,sigla,cor_acento,patrimonio_digitos,emite_termo)', v_t;
  end if;

  -- ================================================================= C9 a marca e a régua são as da empresa DA LINHA
  v_j := pg_temp.f70b_ctx(k_conj, k_alfa);
  v_t := pg_temp.f70b_marcas(v_j);
  if v_t = 'alfa:ALFA/6/f,beta:BETA/7/f' and pg_temp.f70b_marca_divergente(v_j) = 0 then
    v_ok := v_ok + 1; raise notice '✓ C9a com Alfa escolhida, a linha de Beta traz a marca e a régua DE BETA (BETA, régua 7, sem cor), e a de Alfa as de Alfa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C9a a marca/régua por linha com Alfa escolhida: veio % (% linhas divergentes de empresas)', v_t, pg_temp.f70b_marca_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_conj, k_beta);
  v_t := pg_temp.f70b_marcas(v_j);
  if v_t = 'alfa:ALFA/6/f,beta:BETA/7/f' and pg_temp.f70b_marca_divergente(v_j) = 0
     and (select e ->> 'cor' from jsonb_array_elements(v_j) e where e ->> 'id' = k_alfa::text) = '#1e3a8a'
     and (select (e -> 'cor') = 'null'::jsonb from jsonb_array_elements(v_j) e where e ->> 'id' = k_beta::text) then
    v_ok := v_ok + 1; raise notice '✓ C9b com Beta escolhida, nada troca de linha: Alfa continua ALFA/régua 6/#1e3a8a e Beta BETA/régua 7/cor nula';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C9b a marca/régua por linha com Beta escolhida: veio % (% linhas divergentes de empresas)', v_t, pg_temp.f70b_marca_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_plat, null);
  if pg_temp.f70b_marca_divergente(v_j) = 0 and jsonb_array_length(v_j) >= 3 then
    v_ok := v_ok + 1; raise notice '✓ C9c a plataforma (todas as empresas, a WAP inclusive): cada linha com a marca e a régua da própria empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C9c a plataforma: % linhas, % com marca/régua divergente de empresas', jsonb_array_length(v_j), pg_temp.f70b_marca_divergente(v_j);
  end if;

  -- ================================================================= C10 o termo pela lista do banco
  v_j := pg_temp.f70b_ctx(k_plat, null);
  if pg_temp.f70b_termo_divergente(v_j) = 0
     and (select (e ->> 'termo')::boolean from jsonb_array_elements(v_j) e where e ->> 'id' = public.empresa_legada()::text)
     and not (select (e ->> 'termo')::boolean from jsonb_array_elements(v_j) e where e ->> 'id' = k_alfa::text)
     and not (select (e ->> 'termo')::boolean from jsonb_array_elements(v_j) e where e ->> 'id' = k_beta::text) then
    v_ok := v_ok + 1; raise notice '✓ C10a emite_termo vem de empresas_com_modelo_de_termo(): a WAP sim, Alfa e Beta não (nenhuma linha divergente)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C10a emite_termo diverge da lista do banco em % linha(s) (a WAP, Alfa, Beta)', pg_temp.f70b_termo_divergente(v_j);
  end if;
  v_j := pg_temp.f70b_ctx(k_conj, null);
  if pg_temp.f70b_termo_divergente(v_j) = 0 and pg_temp.f70b_marcas(v_j) like '%/f,%/f' then
    v_ok := v_ok + 1; raise notice '✓ C10b a conta de Alfa e Beta: nenhuma das duas emite termo';
  else
    v_falhas := v_falhas + 1; raise warning '✗ C10b o termo da conta de Alfa e Beta: % (% divergentes)', pg_temp.f70b_marcas(v_j), pg_temp.f70b_termo_divergente(v_j);
  end if;

  -- ================================================================= C11 a equivalência com a contexto_da_sessao
  if to_regprocedure('public.contexto_da_sessao(uuid)') is null then
    v_ok := v_ok + 1; raise notice '✓ C11 a contexto_da_sessao já saiu (contração 0241): a equivalência valeu até ela; nada a comparar';
  else
    v_contas := array[k_conj, k_so_a, k_deslig, k_plat, k_sem, k_so_b, null];
    v_pedidos := array[null, k_alfa, k_beta, public.empresa_legada(), 'f70b0000-0000-4000-8000-0000000000ff'::uuid];
    v_dif := 0;
    foreach v_c in array v_contas loop
      foreach v_p in array v_pedidos loop
        if pg_temp.f70b_cinco(pg_temp.f70b_ctx(v_c, v_p)) is distinct from pg_temp.f70b_ctx_antigo(v_c, v_p) then
          v_dif := v_dif + 1;
        end if;
      end loop;
    end loop;
    -- o null dentro do foreach: a sessão sem sub (as duas devolvem zero linhas)
    if v_dif = 0 then
      v_ok := v_ok + 1; raise notice '✓ C11 as cinco colunas de antes são as da contexto_da_sessao, na mesma ordem, para as 7 sessões × 5 pedidos da fixture (35 pares)';
    else
      v_falhas := v_falhas + 1; raise warning '✗ C11 a equivalência com a contexto_da_sessao: % de 35 pares divergem', v_dif;
    end if;
  end if;

  raise notice 'FIM contexto_com_marca: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
