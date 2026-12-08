-- =====================================================================================================================
-- identidade_por_empresa.sql — F69 (01/12/2026): a identidade e a governança de contas POR EMPRESA, com duas empresas
-- FICTÍCIAS (decisão 15 do PLAN-F69; a decisão 16/11-4 deixa o seed de duas empresas no backlog: aqui é fixture).
-- =====================================================================================================================
-- Prova, no banco de verdade do CI, as decisões 01/12-1 e 01/12-2 do Johnny e o desenho da F69:
--   I1      o MESMO e-mail com cargos diferentes em A e em B (papel_na_empresa, pode_escrever_unidade);
--   I2–I7   a busca por e-mail (conta_por_email) e a lista de contas (contas_da_empresa): só o desta empresa, de outra só
--           o booleano; quem não é admin da empresa leva 42501 (nunca "vazio": vazio seria indistinguível de "não há");
--   I8–I15  o vínculo (vincular_conta): o domínio DA EMPRESA do convite, o cargo dev (I12, a frase "não se concede a usuários", numa conta SEM vínculo — o
--           caminho do INSERT), o perfil arquivado (I13), a conta da plataforma (I13b: nem a plataforma a vincula, 42501), as filiais (I15, num
--           e-mail que B ACEITA — o domínio não pode recusar antes), a autoproteção, a membership que já existe; o "tinha
--           vínculo ativo" que decide tirar o ban (I11b: só vínculo INATIVO noutra empresa → "não tinha") e o "é também de
--           outra empresa" lido sob a trava (o app não gera link);
--   I16–I20 a situação (definir_situacao_na_empresa): desativar em A não fecha B; o "tem vínculo ativo" que decide o ban;
--           a trava do último administrador POR EMPRESA (F69B: a plataforma NÃO conta; o admin único trava);
--   I21     as senhas por empresa, com o formato, sem o hash; a plataforma lista qualquer empresa (B, onde ela NÃO é membro);
--   I22     a troca de e-mail: só a plataforma (F69B: não há dev de empresa); domínio da empresa; e-mail livre;
--           I22b quem é só de A não confere troca em B (42501);
--   I23     a leitura de perfis por COLEGA: quem é só de A não lê B; o colega desativado continua legível; quem não é
--           membro ativo de nada não lê nada;
--   I24     o gatilho CONTRAÍDO: a conta nova nasce só com o perfil — nenhuma membership (nem na legada);
--   I25     o AUTOR legível (critério 9): toda linha com autor tem o autor COLEGA na empresa da linha (o catálogo inteiro
--           das FKs para profiles), e, pela RLS, o admin de A lê o nome de todo autor de toda linha da trilha que vê —
--           o colega desativado e o colega de perfil arquivado inclusive;
--   E1–E6   o estado da EXPANSÃO (o corpo da 0222 recriado DENTRO desta transação): a conta nova ganha a membership legada
--           (o app velho grava o cargo por cima, como hoje) e o vínculo do app novo aceita SÓ essa membership "do gatilho"
--           — E4–E6 os limites: nascida fora da transação do perfil, conta que já entrou, conta de mais de 10 minutos.
-- Tudo numa transação que termina em ROLLBACK. Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

-- O CI não tem grant de tabela para authenticated (os roteiros plantam o seu): a leitura de perfis em I23 precisa dele.
grant select on public.profiles to authenticated;
grant select on public.eventos_admin to authenticated;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a    constant uuid := '00000000-f690-4000-8000-0000000000a1';
  k_dev_a      constant uuid := '00000000-f690-4000-8000-0000000000a2';
  k_so_a       constant uuid := '00000000-f690-4000-8000-0000000000a3';  -- operador só em A, e-mail @stefanini.com (B aceita)
  k_so_a2      constant uuid := '00000000-f690-4000-8000-0000000000a4';  -- consulta só em A, e-mail @wap.ind.br (B NÃO aceita)
  k_misto      constant uuid := '00000000-f690-4000-8000-0000000000a5';  -- admin em A e consulta em B
  k_plataforma constant uuid := '00000000-f690-4000-8000-0000000000a6';  -- a plataforma: SÓ em plataforma_admins, sem membership (F69B)
  k_admin_b    constant uuid := '00000000-f690-4000-8000-0000000000b1';
  k_b_inativo  constant uuid := '00000000-f690-4000-8000-0000000000b2';  -- membro DESATIVADO de B (o colega que já saiu)
  k_dev_b      constant uuid := '00000000-f690-4000-8000-0000000000b3';
  k_so_b       constant uuid := '00000000-f690-4000-8000-0000000000b4';
  k_orfa       constant uuid := '00000000-f690-4000-8000-0000000000c1';  -- conta sem vínculo nenhum (convite que falhou)
  k_nova       constant uuid := '00000000-f690-4000-8000-0000000000c2';
  k_livre_b    constant uuid := '00000000-f690-4000-8000-0000000000c3';  -- conta SEM vínculo, e-mail de B (I12)
  k_arquivada  constant uuid := '00000000-f690-4000-8000-0000000000c4';  -- perfil arquivado, e-mail de B (I13)
  k_plat_b     constant uuid := '00000000-f690-4000-8000-0000000000c5';  -- 2ª conta da plataforma (sem membership), e-mail que B aceita (I13b, I23)
  k_orfa2      constant uuid := '00000000-f690-4000-8000-0000000000c6';  -- conta sem vínculo, e-mail de B (I15)
  k_inativa    constant uuid := '00000000-f690-4000-8000-0000000000c7';  -- só vínculo INATIVO, em A; e-mail de B (I11b)
  k_a_arq      constant uuid := '00000000-f690-4000-8000-0000000000a7';  -- colega de A com o perfil ARQUIVADO (I25)
  v_outra  boolean;
  v_emp_a  uuid := public.empresa_legada();
  v_emp_b  uuid;
  v_fa     smallint;
  v_fb     smallint;
  v_err    text;
  v_n      bigint;
  v_p      bigint;
  v_msg    text;
  v_m      bigint;
  r        record;
  v_tinha  boolean;
  v_tem    boolean;
  v_tinha_n bigint;
begin
  -- ---------------------------------------------------------------- as fixtures
  insert into public.empresas (slug, nome, sigla) values ('f69-identidade-b', 'Empresa B da identidade (F69)', 'EMPB') returning id into v_emp_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@empresa-b.test'), (v_emp_b, '@stefanini.com');
  select id into v_fa from public.filiais where empresa_id = v_emp_a and ativo order by id limit 1;
  insert into public.filiais (nome, slug, empresa_id) values ('F69 Filial B', 'f69-filial-b', v_emp_b) returning id into v_fb;

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f69.admin.a@wap.ind.br'), (k_dev_a, 'f69.dev.a@wap.ind.br'), (k_so_a, 'f69.so.a@stefanini.com'),
      (k_so_a2, 'f69.so.a2@wap.ind.br'), (k_misto, 'f69.misto@stefanini.com'), (k_plataforma, 'f69.plataforma@wap.ind.br'),
      (k_admin_b, 'f69.admin.b@empresa-b.test'), (k_b_inativo, 'f69.inativo.b@empresa-b.test'),
      (k_dev_b, 'f69.dev.b@empresa-b.test'), (k_so_b, 'f69.so.b@empresa-b.test'), (k_orfa, 'f69.orfa@empresa-b.test'),
      (k_livre_b, 'f69.livre.b@empresa-b.test'), (k_arquivada, 'f69.arquivada@empresa-b.test'),
      (k_plat_b, 'f69.plat.b@stefanini.com'), (k_orfa2, 'f69.orfa2@empresa-b.test'),
      (k_inativa, 'f69.inativa@empresa-b.test'), (k_a_arq, 'f69.arquivado.a@wap.ind.br')
    ) as x(id, email);
  -- as memberships, explícitas (o gatilho contraído não cria nenhuma)
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_dev_a, 'admin', true, v_emp_a);  -- F69B: não há mais dev de empresa; o ex-dev vira admin
  perform pg_temp.plantar_cargo(k_so_a, 'operador', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_so_a2, 'consulta', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_misto, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_misto, 'consulta', true, v_emp_b);
  perform pg_temp.plantar_plataforma(k_plataforma);  -- F69B: a plataforma NÃO é membro de empresa nenhuma
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_b_inativo, 'operador', false, v_emp_b);
  perform pg_temp.plantar_cargo(k_dev_b, 'admin', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_so_b, 'consulta', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_inativa, 'operador', false, v_emp_a);
  perform pg_temp.plantar_cargo(k_a_arq, 'consulta', false, v_emp_a);
  perform pg_temp.plantar_plataforma(k_plat_b);
  update public.profiles set excluido_em = now() where id in (k_arquivada, k_a_arq);
  -- a trilha de A com autores colegas (o critério 9): o admin, o colega que será desativado em I16 e o de perfil arquivado
  insert into public.eventos_admin (empresa_id, acao, autor, alvo, detalhe)
  values (v_emp_a, 'papel_alterado', k_admin_a, 'f69.ficticio@wap.ind.br', '{"f69":"I25"}'::jsonb),
         (v_emp_a, 'papel_alterado', k_misto, 'f69.ficticio@wap.ind.br', '{"f69":"I25"}'::jsonb),
         (v_emp_a, 'papel_alterado', k_a_arq, 'f69.ficticio@wap.ind.br', '{"f69":"I25"}'::jsonb),
         (v_emp_b, 'papel_alterado', k_admin_b, 'f69.ficticio@empresa-b.test', '{"f69":"I25"}'::jsonb);
  -- as senhas (hash FICTÍCIO: um do formato antigo, um do atual, em cada empresa)
  insert into public.senhas_acesso (empresa_id, rotulo, hash, ativa, criado_por)
  values (v_emp_a, 'F69 A antiga', 'scrypt$f69$ficticio', true, k_admin_a),
         (v_emp_a, 'F69 A atual', '$2a$10$F69FicticioAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', true, k_admin_a),
         (v_emp_b, 'F69 B atual', '$2a$10$F69FicticioBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB', true, k_admin_b);

  -- ---------------------------------------------------------------- I1 o mesmo e-mail, cargos diferentes
  perform set_config('request.jwt.claims', json_build_object('sub', k_misto, 'role', 'authenticated')::text, true);
  if public.papel_na_empresa(v_emp_a) = 'admin' and public.papel_na_empresa(v_emp_b) = 'consulta'
     and public.pode_escrever_unidade(v_emp_a, v_fa) and not public.pode_escrever_unidade(v_emp_b, v_fb) then
    v_ok := v_ok + 1; raise notice '✓ I1 a mesma conta é admin em A e consulta em B (escreve em A, não em B)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I1 o cargo da conta mista não é POR EMPRESA';
  end if;

  -- ---------------------------------------------------------------- I2–I7 a busca e a lista
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select count(*), count(*) filter (where c.id in (k_admin_a, k_dev_a, k_so_a, k_so_a2, k_plataforma))
    into v_n, v_m from public.contas_da_empresa(v_emp_b) c;
  if v_n = 5 and v_m = 0 then
    v_ok := v_ok + 1; raise notice '✓ I2 a lista de contas de B tem só os 5 membros de B (nenhuma conta só de A)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I2 a lista de contas de B devolveu % linhas, % de fora de B', v_n, v_m;
  end if;
  select count(*) into v_n from public.contas_da_empresa(v_emp_b) c where c.id = k_b_inativo and c.email = 'f69.inativo.b@empresa-b.test';
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ I2b o membro desativado de B está na lista, com o e-mail';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I2b o membro desativado de B não veio (ou veio sem o e-mail)';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform 1 from public.contas_da_empresa(v_emp_b); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ I3 o admin só de A não lista as contas de B (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I3 o admin de A listou as contas de B (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select * into r from public.conta_por_email(v_emp_b, '  F69.SO.A@stefanini.com ');
  if r.existe and r.conta_id = k_so_a and not r.membro_aqui and r.papel_aqui is null and r.ativo_aqui is null
     and r.tem_outra_empresa and r.dominio_aceito_aqui and not r.alvo_plataforma and not r.sou_dev_aqui and not r.sou_plataforma then
    v_ok := v_ok + 1; raise notice '✓ I4 a busca em B de uma conta só de A: existe, não é membro aqui, só o booleano de outra (nenhum cargo de A)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I4 a busca em B devolveu algo de A: membro_aqui % papel_aqui % ativo_aqui %',
      r.membro_aqui, r.papel_aqui, r.ativo_aqui;
  end if;
  select * into r from public.conta_por_email(v_emp_b, 'f69.misto@stefanini.com');
  if r.membro_aqui and r.papel_aqui = 'consulta' and r.ativo_aqui and r.tem_outra_empresa then
    v_ok := v_ok + 1; raise notice '✓ I5 a busca em B da conta mista: o cargo DE B (consulta), e o booleano de outra';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I5 a busca em B da conta mista devolveu o cargo %', r.papel_aqui;
  end if;
  v_err := null;
  begin perform 1 from public.conta_por_email(v_emp_a, 'f69.so.a@stefanini.com'); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ I6 o admin só de B não busca e-mail em A (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I6 o admin de B buscou e-mail em A (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;
  select * into r from public.conta_por_email(v_emp_b, 'ninguem@empresa-b.test');
  if not r.existe and r.conta_id is null and r.dominio_aceito_aqui then
    select * into r from public.conta_por_email(v_emp_b, 'ninguem@wap.ind.br');
    if not r.existe and not r.dominio_aceito_aqui then
      v_ok := v_ok + 1; raise notice '✓ I7 conta inexistente: o domínio é conferido contra a lista DE B';
    else
      v_falhas := v_falhas + 1; raise warning '✗ I7 o domínio de A foi aceito na busca de B';
    end if;
  else
    v_falhas := v_falhas + 1; raise warning '✗ I7 conta inexistente não veio como inexistente com o domínio de B aceito';
  end if;

  -- ---------------------------------------------------------------- I8–I15 o vínculo
  select * into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_b, k_so_a, 'operador', array[v_fb]::smallint[]);
  select count(*) into v_n from public.membros m where m.profile_id = k_so_a and m.empresa_id = v_emp_b and m.papel = 'operador' and m.ativo;
  select count(*) into v_m from public.operador_filiais vf where vf.usuario_id = k_so_a and vf.empresa_id = v_emp_b and vf.filial_id = v_fb;
  if v_tinha and v_tem and v_outra and v_n = 1 and v_m = 1
     and exists (select 1 from public.membros m where m.profile_id = k_so_a and m.empresa_id = v_emp_a and m.papel = 'operador' and m.ativo) then
    v_ok := v_ok + 1; raise notice '✓ I8 o convite em B de uma conta de A vincula (operador, a filial de B); a membership de A intacta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I8 o vínculo em B falhou: tinha % tem % outra % membro % vinculo %', v_tinha, v_tem, v_outra, v_n, v_m;
  end if;

  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_so_a2, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '22023' and not exists (select 1 from public.membros m where m.profile_id = k_so_a2 and m.empresa_id = v_emp_b) then
    v_ok := v_ok + 1; raise notice '✓ I9 o vínculo em B recusa o e-mail de um domínio que só A aceita (22023)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I9 o vínculo em B aceitou um e-mail que só A aceita (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_so_a, 'admin', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '23505' and exists (select 1 from public.membros m where m.profile_id = k_so_a and m.empresa_id = v_emp_b and m.papel = 'operador') then
    v_ok := v_ok + 1; raise notice '✓ I10 reconvidar quem já é membro de B com outro cargo é recusado (23505) — o cargo se muda em Editar';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I10 o vínculo reescreveu a membership que já existia (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  select * into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_b, k_orfa, 'consulta', '{}'::smallint[]);
  if not v_tinha and v_tem and not v_outra then
    v_ok := v_ok + 1; raise notice '✓ I11 a conta sem vínculo nenhum é vinculada e o banco responde "não tinha vínculo ativo" (o app tira o ban)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I11 a conta órfã: tinha % tem % outra %', v_tinha, v_tem, v_outra;
  end if;
  -- só um vínculo INATIVO noutra empresa não conta como "tinha": o app tira o ban (01/12-2), e a conta é de outra empresa
  select * into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_b, k_inativa, 'consulta', '{}'::smallint[]);
  if not v_tinha and v_tem and v_outra then
    v_ok := v_ok + 1; raise notice '✓ I11b a conta só com vínculo INATIVO em A: "não tinha vínculo ativo" (o app tira o ban) e "é também de outra empresa" (o app não gera link)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I11b a conta só com vínculo inativo: tinha % tem % outra %', v_tinha, v_tem, v_outra;
  end if;

  -- a conta SEM vínculo nenhum (o caminho do INSERT, onde a janela de gestão desliga a membros_guarda_dev): recusa a guarda
  -- de dev do vínculo e, atrás dela, a de definir_vinculos_usuario (exigir_gestao_de: alvo dev só por dev) — medido: sem a
  -- primeira, a segunda segura o I12
  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_livre_b, 'dev', '{}'::smallint[]); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  if v_err = '42501' and v_msg like '%não se concede a usuários%' and not exists (select 1 from public.membros m where m.profile_id = k_livre_b) then
    v_err := null;
    begin perform public.vincular_conta(v_emp_b, k_admin_b, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
    if v_err = '42501' then
      v_ok := v_ok + 1; raise notice '✓ I12 o cargo dev não se concede a usuários de uma empresa (42501, a frase da 0228); ninguém se vincula a si mesmo (42501)';
    else
      v_falhas := v_falhas + 1; raise warning '✗ I12 o vínculo de si mesmo passou (sqlstate %)', coalesce(v_err, 'nenhum');
    end if;
  else
    v_falhas := v_falhas + 1; raise warning '✗ I12 o vínculo com cargo dev: sqlstate % msg %', coalesce(v_err, 'nenhum'), v_msg;
  end if;

  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_arquivada, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = 'P0002' and not exists (select 1 from public.membros m where m.profile_id = k_arquivada) then
    v_ok := v_ok + 1; raise notice '✓ I13 o vínculo recusa a conta de perfil ARQUIVADO (P0002)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I13 o vínculo aceitou um perfil arquivado (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- a conta da PLATAFORMA (com um e-mail que B aceita — o domínio não recusa antes): F69B INVERTEU o controle
  -- positivo: nem o admin de B nem a própria plataforma a vinculam (42501, 0228); nenhuma membership nasce
  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_plat_b, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '42501' and not exists (select 1 from public.membros m where m.profile_id = k_plat_b) then
    perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
    v_err := null;
    begin perform public.vincular_conta(v_emp_b, k_plat_b, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
    if v_err = '42501' and not exists (select 1 from public.membros m where m.profile_id = k_plat_b) then
      v_ok := v_ok + 1; raise notice '✓ I13b a conta da plataforma não se vincula a empresa: 42501 para o admin de B e também para a plataforma (F69B inverteu)';
    else
      v_falhas := v_falhas + 1; raise warning '✗ I13b a plataforma vinculou a própria conta da plataforma (sqlstate %)', coalesce(v_err, 'nenhum');
    end if;
  else
    v_falhas := v_falhas + 1; raise warning '✗ I13b o admin de B vinculou a conta da plataforma (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  v_err := null;
  begin perform public.vincular_conta(v_emp_a, k_so_b, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ I14 o admin de B não vincula ninguém em A (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I14 o admin de B vinculou em A (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_dev_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_orfa2, 'operador', array[v_fa]::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '42501' and not exists (select 1 from public.membros m where m.profile_id = k_orfa2) then
    v_ok := v_ok + 1; raise notice '✓ I15 o vínculo em B não aceita filial de A (42501, com um e-mail que B aceita)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I15 o vínculo em B aceitou a filial de A (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- I16–I20 a situação e o ban
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  select * into v_tinha, v_tem from public.definir_situacao_na_empresa(v_emp_a, k_misto, false);
  perform set_config('request.jwt.claims', json_build_object('sub', k_misto, 'role', 'authenticated')::text, true);
  if v_tinha and v_tem and public.papel_na_empresa(v_emp_a) is null and public.papel_na_empresa(v_emp_b) = 'consulta' then
    v_ok := v_ok + 1; raise notice '✓ I16 desativar em A não fecha B: a conta ainda tem vínculo ativo (o app NÃO bane)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I16 desativar em A: tinha % tem % (A %, B %)', v_tinha, v_tem,
      public.papel_na_empresa(v_emp_a), public.papel_na_empresa(v_emp_b);
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select * into v_tinha, v_tem from public.definir_situacao_na_empresa(v_emp_b, k_misto, false);
  if v_tinha and not v_tem then
    v_ok := v_ok + 1; raise notice '✓ I17 desativar o ÚLTIMO vínculo ativo: o banco responde "sem vínculo ativo" (o app bane)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I17 o último vínculo: tinha % tem %', v_tinha, v_tem;
  end if;
  select * into v_tinha, v_tem from public.definir_situacao_na_empresa(v_emp_b, k_misto, true);
  if not v_tinha and v_tem then
    v_ok := v_ok + 1; raise notice '✓ I18 reativar quando não havia vínculo ativo: "não tinha" (o app tira o ban)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I18 reativar: tinha % tem %', v_tinha, v_tem;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.definir_situacao_na_empresa(v_emp_b, k_so_b, false); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ I19 o admin de A não desativa ninguém em B (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I19 o admin de A desativou em B (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- a trava do último administrador, POR EMPRESA (F69B): a plataforma NÃO conta (não é membro) e o admin único trava.
  -- Com o outro admin de B (k_dev_b) desativado, k_admin_b é o único admin ATIVO de B: nem a plataforma o desativa
  perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
  perform pg_temp.plantar_cargo(k_dev_b, 'admin', false, v_emp_b);
  v_err := null;
  begin perform public.definir_situacao_na_empresa(v_emp_b, k_admin_b, false); exception when others then v_err := sqlstate; end;
  v_tem := public.existe_outro_admin_ativo(k_admin_b, v_emp_b);    -- sem o 2º admin ativo: a plataforma não conta, não há outro
  perform pg_temp.plantar_cargo(k_dev_b, 'admin', true, v_emp_b);
  v_tinha := public.existe_outro_admin_ativo(k_admin_b, v_emp_b);  -- com o 2º admin ativo, há
  if v_err = '42501' and not v_tem and v_tinha and public.existe_outro_admin_ativo(k_admin_a, v_emp_a) then
    v_ok := v_ok + 1; raise notice '✓ I20 a trava do último administrador vale POR EMPRESA: a plataforma não conta e o admin único trava (B fica com o seu)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I20 trava do último administrador: sqlstate %, outro admin sem o 2º (esperado false) %, com o 2º (esperado true) %',
      coalesce(v_err, 'nenhum'), v_tem, v_tinha;
  end if;

  -- ---------------------------------------------------------------- I21 as senhas por empresa
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select count(*), count(*) filter (where s.formato = 'atual') into v_n, v_m from public.senhas_acesso_da_empresa(v_emp_b) s;
  if v_n = (select count(*) from public.senhas_acesso where empresa_id = v_emp_b) and v_m = v_n then
    perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
    select count(*) filter (where s.formato = 'antigo'), count(*) filter (where s.formato = 'atual')
      into v_n, v_m from public.senhas_acesso_da_empresa(v_emp_a) s where s.rotulo like 'F69 A %';
    select count(*) filter (where s.formato = 'atual') into v_tinha_n from public.senhas_acesso_da_empresa(v_emp_b) s;
    if v_n = 1 and v_m = 1 and v_tinha_n = 1 then
      perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
      v_err := null;
      begin perform 1 from public.senhas_acesso_da_empresa(v_emp_b); exception when others then v_err := sqlstate; end;
      if v_err = '42501' then
        v_ok := v_ok + 1; raise notice '✓ I21 as senhas: só as da empresa, com o formato; a plataforma lista qualquer empresa; o admin de A não lê B';
      else
        v_falhas := v_falhas + 1; raise warning '✗ I21 o admin de A leu as senhas de B (sqlstate %)', coalesce(v_err, 'nenhum');
      end if;
    else
      v_falhas := v_falhas + 1; raise warning '✗ I21 a plataforma: em A antigo % atual %; em B (onde não é membro) atual %', v_n, v_m, v_tinha_n;
    end if;
  else
    v_falhas := v_falhas + 1; raise warning '✗ I21 as senhas de B: % linhas, % atuais', v_n, v_m;
  end if;

  -- ---------------------------------------------------------------- I22 a troca de e-mail
  -- F69B: não há dev de empresa — o cargo dev é ser a plataforma. O admin de B (mesmo o de uma conta só de B) recebe 42501;
  -- a plataforma confere, inclusive a conta que também é de A; o domínio é o de B; o e-mail é livre
  perform set_config('request.jwt.claims', json_build_object('sub', k_dev_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.conferir_troca_de_email(v_emp_b, k_so_b, 'f69.so.b.novo2@empresa-b.test'); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
    v_err := null;
    begin perform public.conferir_troca_de_email(v_emp_b, k_misto, 'f69.misto.novo@empresa-b.test'); exception when others then v_err := 'plataforma-' || sqlstate; end;
    if v_err is null then
      begin perform public.conferir_troca_de_email(v_emp_b, k_so_b, 'f69.so.b.novo@wap.ind.br'); v_err := 'dominio-passou';
      exception when others then if sqlstate <> '22023' then v_err := 'dominio-' || sqlstate; end if; end;
    end if;
    if v_err is null then
      begin perform public.conferir_troca_de_email(v_emp_b, k_so_b, 'f69.admin.b@empresa-b.test'); v_err := 'usado-passou';
      exception when others then if sqlstate <> '23505' then v_err := 'usado-' || sqlstate; end if; end;
    end if;
    if v_err is null then
      begin perform public.conferir_troca_de_email(v_emp_b, k_so_b, 'f69.so.b.novo@empresa-b.test'); exception when others then v_err := 'livre-' || sqlstate; end;
    end if;
    if v_err is null then
      v_ok := v_ok + 1; raise notice '✓ I22 a troca de e-mail: só a plataforma (o admin de B leva 42501); a conta de outra empresa também; o domínio de B; o e-mail livre';
    else
      v_falhas := v_falhas + 1; raise warning '✗ I22 a troca de e-mail pela plataforma: %', v_err;
    end if;
  else
    v_falhas := v_falhas + 1; raise warning '✗ I22 o admin de B conferiu a troca de e-mail (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_dev_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.conferir_troca_de_email(v_emp_b, k_so_b, 'f69.so.b.outro@empresa-b.test'); exception when others then v_err := sqlstate; end;
  if v_err = '42501' then
    v_ok := v_ok + 1; raise notice '✓ I22b o admin só de A não confere a troca de e-mail de um membro de B (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I22b o admin de A conferiu a troca de e-mail em B (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- I23 a leitura de perfis por colega
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) filter (where p.id in (k_admin_a, k_dev_a, k_so_a2)),
         count(*) filter (where p.id in (k_admin_b, k_b_inativo, k_dev_b, k_so_b, k_misto, k_orfa, k_so_a, k_inativa)),
         count(*) filter (where p.id in (k_plataforma, k_plat_b))
    into v_n, v_m, v_p from public.profiles p;
  perform set_config('role', 'none', true);
  if v_n = 0 and v_m = 8 and v_p = 2 then
    v_ok := v_ok + 1; raise notice '✓ I23 quem é só de B não lê perfis de quem é só de A; lê os 8 colegas de B (o desativado e o próprio inclusive) e os 2 perfis da plataforma (o ramo 3: o suporte é legível a todo membro ativo)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I23 a leitura de perfis de quem é só de B: % de A, % de B, % da plataforma (esperado 0, 8 e 2)', v_n, v_m, v_p;
  end if;
  -- quem não é membro ativo de nada não lê nada (nem o próprio perfil)
  perform set_config('request.jwt.claims', json_build_object('sub', k_b_inativo, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v_n from public.profiles p where p.id in (k_admin_a, k_admin_b, k_b_inativo, k_misto, k_plataforma);
  perform set_config('role', 'none', true);
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ I23b quem não é membro ativo de empresa nenhuma não lê perfil nenhum';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I23b o membro desativado leu % perfil(is)', v_n;
  end if;

  -- ---------------------------------------------------------------- I24 o gatilho CONTRAÍDO
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_nova, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.nova@empresa-b.test', '', now(), now(), now());
  if exists (select 1 from public.profiles p where p.id = k_nova)
     and not exists (select 1 from public.membros m where m.profile_id = k_nova) then
    v_ok := v_ok + 1; raise notice '✓ I24 a conta nova nasce só com o perfil: nenhuma membership (o convite de B não a põe na legada)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I24 a conta nova nasceu com membership: % (o gatilho ainda cria o vínculo legado)',
      (select string_agg(m.papel::text, ',') from public.membros m where m.profile_id = k_nova);
  end if;

  -- ---------------------------------------------------------------- I25 o autor legível (critério 9)
  -- (a) o catálogo: toda FK de public para profiles(id) numa tabela com empresa_id (as duas de infraestrutura fora) — o
  --     autor de toda linha é membro (qualquer situação) da empresa DA LINHA. É o instrumento (5) do antes, no CI.
  v_n := 0;
  for r in
    select c.conrelid::regclass::text as tabela, a.attname::text as coluna
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and array_length(c.conkey, 1) = 1
       and exists (select 1 from pg_attribute e where e.attrelid = c.conrelid and e.attname = 'empresa_id' and not e.attisdropped)
       and (cl.relname::text, a.attname::text) not in (('membros', 'profile_id'), ('operador_filiais', 'usuario_id'))
  loop
    execute format('select count(*) from %s t where t.%I is not null and not exists (select 1 from public.membros m where m.profile_id = t.%I and m.empresa_id = t.empresa_id)',
                   r.tabela, r.coluna, r.coluna) into v_m;
    v_n := v_n + v_m;
  end loop;
  -- (b) a RLS: o admin de A (ativo) lê a trilha de A e o NOME de todo autor dela — o colega desativado em I16 e o de
  --     perfil arquivado inclusive
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) filter (where e.autor is not null),
         count(*) filter (where e.autor is not null and not exists (select 1 from public.profiles p where p.id = e.autor))
    into v_m, v_tinha_n from public.eventos_admin e where e.detalhe ->> 'f69' = 'I25';
  perform set_config('role', 'none', true);
  if v_n = 0 and v_m = 3 and v_tinha_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ I25 todo autor é colega na empresa da linha; o admin de A lê os 3 autores da trilha de A (o desativado e o arquivado inclusive)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ I25 autores fora da empresa da linha: %; linhas de A vistas com autor: % (esperado 3); autores ilegíveis: %',
      v_n, v_m, v_tinha_n;
  end if;

  perform set_config('f69.ok', v_ok::text, true);
  perform set_config('f69.falhas', v_falhas::text, true);
  perform set_config('f69.emp_b', v_emp_b::text, true);
end $$;

-- O ESTADO DA EXPANSÃO, dentro desta transação: o corpo da 0222 recriado (o gatilho pela tabela, AINDA com a membership
-- legada — o que esteve no ar entre o apply da expansão e o da contração). Reexecutar a migration é o jeito de usar o
-- corpo EXATO dela, sem cópia que envelheça.
\ir ../migrations/0222_handle_new_user_le_dominios.sql

do $$
declare
  v_ok      int := current_setting('f69.ok')::int;
  v_falhas  int := current_setting('f69.falhas')::int;
  k_admin_a    constant uuid := '00000000-f690-4000-8000-0000000000a1';
  k_janela     constant uuid := '00000000-f690-4000-8000-0000000000d1';
  k_janela2    constant uuid := '00000000-f690-4000-8000-0000000000d2';
  v_emp_a  uuid := public.empresa_legada();
  k_janela3    constant uuid := '00000000-f690-4000-8000-0000000000d3';
  k_janela4    constant uuid := '00000000-f690-4000-8000-0000000000d4';
  k_janela5    constant uuid := '00000000-f690-4000-8000-0000000000d5';
  v_err    text;
  v_tinha  boolean;
  v_tem    boolean;
  v_outra  boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, last_sign_in_at)
  values (k_janela3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.janela3@wap.ind.br', '', now(), now(), now(), null),
         (k_janela4, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.janela4@wap.ind.br', '', now(), now(), now(), now()),
         (k_janela5, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.janela5@wap.ind.br', '', now(), now() - interval '11 minutes', now(), null);
  -- E4: a membership que NÃO nasceu na transação do perfil (o que o vínculo do app novo cria) não é "a do gatilho"
  update public.membros set created_at = created_at - interval '1 second' where profile_id = k_janela3;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_janela, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.janela@wap.ind.br', '', now(), now(), now()),
         (k_janela2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69.janela2@wap.ind.br', '', now(), now(), now());
  if exists (select 1 from public.membros m where m.profile_id = k_janela and m.empresa_id = v_emp_a and m.papel = 'operador' and m.ativo) then
    v_ok := v_ok + 1; raise notice '✓ E1 na expansão a conta nova ainda ganha a membership legada (o app velho grava o cargo por cima)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E1 na expansão a conta nova não ganhou a membership legada';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  -- o app VELHO na janela: as RPCs de hoje gravam o cargo sobre a membership do gatilho
  perform public.definir_papel_usuario(v_emp_a, k_janela2, 'consulta');
  -- o app NOVO na janela: o vínculo aceita a membership "do gatilho" e lhe dá o cargo pedido
  select * into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_a, k_janela, 'admin', '{}'::smallint[]);
  if exists (select 1 from public.membros m where m.profile_id = k_janela and m.empresa_id = v_emp_a and m.papel = 'admin' and m.ativo)
     and exists (select 1 from public.membros m where m.profile_id = k_janela2 and m.empresa_id = v_emp_a and m.papel = 'consulta') then
    v_ok := v_ok + 1; raise notice '✓ E2 na janela, o app velho (definir_papel_usuario) e o novo (vincular_conta) gravam o cargo do convite';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E2 na janela o cargo do convite não pegou';
  end if;

  -- a membership que JÁ não é a do gatilho (o cargo foi gravado) não aceita um segundo vínculo
  v_err := null;
  begin perform public.vincular_conta(v_emp_a, k_janela2, 'admin', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '23505' and exists (select 1 from public.membros m where m.profile_id = k_janela2 and m.empresa_id = v_emp_a and m.papel = 'consulta') then
    v_ok := v_ok + 1; raise notice '✓ E3 o vínculo não reescreve uma membership que já recebeu cargo (23505)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E3 o vínculo reescreveu uma membership com cargo (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- E4–E6 os limites da "membership do gatilho": cada um, sozinho, faz o vínculo recusar (23505) e o cargo não muda
  v_err := null;
  begin perform public.vincular_conta(v_emp_a, k_janela3, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '23505' and exists (select 1 from public.membros m where m.profile_id = k_janela3 and m.papel = 'operador') then
    v_ok := v_ok + 1; raise notice '✓ E4 a membership que não nasceu com o perfil não é a "do gatilho" (23505) — depois da contração o caso não volta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E4 o vínculo reescreveu uma membership que não nasceu com o perfil (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;
  v_err := null;
  begin perform public.vincular_conta(v_emp_a, k_janela4, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '23505' and exists (select 1 from public.membros m where m.profile_id = k_janela4 and m.papel = 'operador') then
    v_ok := v_ok + 1; raise notice '✓ E5 a conta que JÁ ENTROU não tem a membership "do gatilho" (23505)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E5 o vínculo reescreveu a membership de uma conta que já entrou (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;
  v_err := null;
  begin perform public.vincular_conta(v_emp_a, k_janela5, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '23505' and exists (select 1 from public.membros m where m.profile_id = k_janela5 and m.papel = 'operador') then
    v_ok := v_ok + 1; raise notice '✓ E6 a conta criada há mais de 10 minutos não tem a membership "do gatilho" (23505)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ E6 o vínculo reescreveu a membership de uma conta antiga (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  raise notice 'FIM identidade_por_empresa: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
