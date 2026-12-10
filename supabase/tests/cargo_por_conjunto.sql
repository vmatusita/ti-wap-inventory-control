-- =============================================================
-- Roteiro de teste: AS 24 POLICIES POR COMPORTAMENTO — quem ESCREVE e quem LÊ de verdade (F72B, 10/12/2026)
-- =============================================================
-- O QUE PROVA
--
-- A F72B (0254–0257) tira o "piso de cargo" ((select public.e_admin()) / (select public.pode_escrever())) de 24 policies
-- de `public`, que ficam só com o CONJUNTO (`empresa_id = any (array (select public.empresas_de_admin()))` nas 20 "de admin",
-- `empresas_de_escrita()` nas 4 "de escrita"), e a 0258 derruba `e_admin()`, `pode_escrever()` e `papel_atual()`. Este
-- roteiro é a trava de COMPORTAMENTO dessa troca: para CADA UMA das 24, a AÇÃO do comando dela (INSERT de uma linha nova de A;
-- UPDATE e DELETE de uma linha plantada de A; SELECT das duas de auditoria; e o UPDATE `resolvida → aberta` de "pendencias_item
-- admin reabre") é tentada sob as claims de oito contas, numa subtransação desfeita, e o resultado — PERMITIU ou RECUSOU — é
-- comparado com o esperado:
--
--   M1  o ADMIN da empresa A                   permite nas 24 (20 de admin + 4 de escrita, que o admin também alcança);
--   M2  o OPERADOR de A (vinculado à filial)   permite nas 4 de ESCRITA e recusa nas 20 de admin;
--   M3  a CONSULTA de A                        recusa nas 24 (e as duas de SELECT: não vê as linhas plantadas);
--   M4  o DESATIVADO (era admin; ativo = false)                             recusa nas 24;
--   M5  o TIRADO (era admin; ativo = false E encerrado_em preenchido)        recusa nas 24;
--   M6  o ARQUIVADO (admin com a membership ativa e o PERFIL arquivado)      recusa nas 24;
--   M7  o admin de OUTRA empresa (B) agindo sobre linhas de A                recusa nas 24;
--   M8  a PLATAFORMA (plataforma_admins, sem membership)                     permite nas 24.
--
-- POR QUE ELE EXISTE
--
-- Tirar o piso é uma troca de TEXTO de policy cuja equivalência é provada no papel (docs/PLAN-F72B.md §3: B ⇒ A, C ⇒ D) e
-- na mesa por catálogo. Faltava a prova por COMPORTAMENTO: nenhum roteiro pegava um OPERADOR atualizando `filiais` se a
-- policy "filiais / admin atualiza" passasse a usar `empresas_de_escrita()` (medido na sab-b: papeis_rls só pega a
-- auditoria). Aqui a matriz é a mesma ANTES e DEPOIS de cada lote (0253, 0254, 0255, 0256, 0257, 0258): o mesmo número de
-- asserções e o mesmo resultado — a equivalência por comportamento. Um conjunto errado (de escrita onde devia ser de admin,
-- ou de leitura onde devia ser de admin) deixa o operador ou a consulta passar e reprova M2/M3 com a célula nomeada.
--
-- COMO NÃO É TAUTOLOGIA
--
-- Cada célula "recusou" tem o CONTROLE na mesma linha da matriz: o MESMO comando, sobre a MESMA linha plantada, que o admin
-- de A (M1) e a plataforma (M8) fazem PERMITIR. Se um gatilho, uma FK ou uma guarda barrasse o comando por outro motivo, a
-- tentativa devolveria `ERRO <sqlstate> …` (só vale como RECUSOU a recusa da RLS — "row-level security" — ou zero linhas) e a
-- célula do controle apareceria errada. O universo de cada asserção é o nº de células dela (24); o total medido é 192.
--
-- Uma asserção por linha da matriz (M0a–M0e a fixture montou; M1…M8 as contas). Os rótulos são LITERAIS (o injetor de mutações só
-- reconhece `assert_zero_de('<rótulo>'`). Tudo dentro de `begin; … rollback;`; dados 100% fictícios (regra 2 do CLAUDE.md).
-- =============================================================

begin;

-- O CI não tem grant de tabela nem de sequência para authenticated (os roteiros plantam os seus). Só o que a matriz usa:
-- as 12 tabelas das 24 policies (ler, inserir, atualizar, apagar) e o que as fixtures/policies precisam ler.
grant select, insert, update, delete on
  public.unidades_apelidos, public.tipos_item, public.motivos, public.kits_modelos, public.filiais,
  public.relatorios_gerados, public.import_logs, public.colaboradores, public.itens, public.anotacoes,
  public.pendencias_item
  to authenticated;
grant select on public.eventos_admin, public.ativos, public.profiles to authenticated;
grant usage on all sequences in schema public to authenticated;

-- A tentativa de UMA célula: as claims da conta, `set local role authenticated`, o comando, e a desfeita (a subtransação
-- inteira volta). RECUSOU = recusa da RLS ("row-level security", 42501) ou zero linhas; PERMITIU = ao menos uma linha
-- escrita/vista; qualquer outro erro (FK, gatilho, guarda, grant faltando) vira `ERRO …` e NÃO conta como recusa.
create or replace function pg_temp.f72b_tentar(p_conta uuid, p_sql text)
returns text
language plpgsql
as $fn$
declare
  v_n   bigint;
  v_res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_conta, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    execute p_sql;
    get diagnostics v_n = row_count;
    v_res := case when v_n >= 1 then 'PERMITIU' else 'RECUSOU' end;
    raise exception using errcode = 'F72B1', message = 'desfaz a tentativa';
  exception
    when sqlstate 'F72B1' then
      null;
    when others then
      if sqlstate = '42501' and sqlerrm like '%row-level security%' then
        v_res := 'RECUSOU';
      else
        v_res := 'ERRO ' || sqlstate || ' ' || left(sqlerrm, 90);
      end if;
  end;
  perform set_config('request.jwt.claims', '', true);
  return v_res;
end;
$fn$;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a constant uuid := '00000000-f72b-4000-8000-0000000000a1';  -- admin de A
  k_op_a    constant uuid := '00000000-f72b-4000-8000-0000000000a2';  -- operador de A (vinculado à filial A1)
  k_cons_a  constant uuid := '00000000-f72b-4000-8000-0000000000a3';  -- consulta de A
  k_desat   constant uuid := '00000000-f72b-4000-8000-0000000000a4';  -- era admin de A; ativo = false
  k_tirado  constant uuid := '00000000-f72b-4000-8000-0000000000a5';  -- era admin de A; ativo = false e encerrado_em
  k_arq     constant uuid := '00000000-f72b-4000-8000-0000000000a6';  -- admin de A com o PERFIL arquivado
  k_admin_b constant uuid := '00000000-f72b-4000-8000-0000000000b1';  -- admin de B
  k_plat    constant uuid := '00000000-f72b-4000-8000-0000000000c1';  -- a plataforma (sem membership)
  v_a       uuid;
  v_b       uuid;
  v_pa      jsonb;
  v_pb      jsonb;
  v_fa      smallint;
  v_fa_sobra smallint;
  v_n       bigint;
  v_ruins   bigint;
  v_det     text;
  v_cod_sobra  text := 'f72b-motivo-sobra';
  v_item_sobra smallint;
  v_tipo    smallint;
  v_ativo   uuid;
  v_conta   record;
  v_cel     record;
  v_res     text;
  v_esp     text;
  k_n_celulas constant int := 24;
begin
  -- ---------------------------------------------------------------- as fixtures (como dono)
  insert into public.empresas (slug, nome, sigla) values ('f72b-cj-a', 'Empresa A do conjunto (F72B)', 'EMPA') returning id into v_a;
  insert into public.empresas (slug, nome, sigla) values ('f72b-cj-b', 'Empresa B do conjunto (F72B)', 'EMPB') returning id into v_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_a, '@empresa-a.example'), (v_b, '@empresa-b.example');

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f72b.admin.a@empresa-a.example'), (k_op_a, 'f72b.operador.a@empresa-a.example'),
      (k_cons_a, 'f72b.consulta.a@empresa-a.example'), (k_desat, 'f72b.desativado.a@empresa-a.example'),
      (k_tirado, 'f72b.tirado.a@empresa-a.example'), (k_arq, 'f72b.arquivado.a@empresa-a.example'),
      (k_admin_b, 'f72b.admin.b@empresa-b.example'), (k_plat, 'f72b.plataforma@empresa-a.example')
    ) as x(id, email);

  -- as memberships (pg_temp.plantar_cargo; a F69B tirou a plataforma de `membros`: ela é só a linha de plataforma_admins)
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_a);
  perform pg_temp.plantar_cargo(k_op_a, 'operador', true, v_a);
  perform pg_temp.plantar_cargo(k_cons_a, 'consulta', true, v_a);
  perform pg_temp.plantar_cargo(k_desat, 'admin', false, v_a);                 -- desativado: papel admin, ativo = false
  perform pg_temp.plantar_cargo(k_tirado, 'admin', true, v_a);
  perform pg_temp.plantar_cargo(k_arq, 'admin', true, v_a);
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_b);
  perform pg_temp.plantar_plataforma(k_plat);

  -- as duas empresas com a linha em cada tabela de negócio (a fixture comum da F65; autor = o admin da empresa)
  v_pa := pg_temp.f65_plantar(v_a, 'f72b-a', k_admin_a, 'ZZA');
  v_pb := pg_temp.f65_plantar(v_b, 'f72b-b', k_admin_b, 'ZZB');
  v_fa    := (v_pa ->> 'filiais')::smallint;
  v_tipo  := (v_pa ->> 'tipos_item')::smallint;
  v_ativo := (v_pa ->> 'ativos')::uuid;

  -- o operador de A fica VINCULADO à filial de A (o vínculo que o papel de operador tem em produção)
  insert into public.operador_filiais (usuario_id, filial_id, empresa_id, membro_id)
  select k_op_a, v_fa, v_a, m.id from public.membros m where m.profile_id = k_op_a and m.empresa_id = v_a;

  -- o TIRADO (0245: ativo = false E encerrado_em preenchido), pelo estado — a janela de gestão deixa o update direto
  perform set_config('estoque.gestao_usuarios', 'on', true);
  update public.membros set ativo = false, encerrado_em = now() where profile_id = k_tirado and empresa_id = v_a;
  -- o ARQUIVADO: o perfil com excluido_em, a membership ainda ativa
  update public.profiles set excluido_em = now() where id = k_arq;
  perform set_config('estoque.gestao_usuarios', '', true);

  -- as linhas que o DELETE de cada policy apaga (sem dependentes: o DELETE não esbarra em FK) e a pendência a reabrir
  insert into public.filiais (nome, slug, empresa_id) values ('F72B Filial sobra', 'f72b-sobra', v_a) returning id into v_fa_sobra;
  insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
  values (v_cod_sobra, 'F72B motivo sobra', array['saida']::public.tipo_movimentacao[], v_a);
  insert into public.itens (nome, grupo, tipo_id, empresa_id) values ('F72B Item sobra', 'acessorio', v_tipo, v_a) returning id into v_item_sobra;
  update public.pendencias_item set status = 'resolvida', desfecho = 'baixa', resolvida_em = now()
   where id = (v_pa ->> 'pendencias_item')::uuid;

  -- ---------------------------------------------------------------- M0a–M0e — a fixture montou
  select count(*) into v_n from (values
    ('unidades_apelidos', 'admin insere apelido'), ('unidades_apelidos', 'admin apaga apelido'),
    ('tipos_item', 'admin insere tipo'), ('tipos_item', 'admin atualiza tipo'),
    ('motivos', 'admin insere'), ('motivos', 'admin atualiza'), ('motivos', 'admin apaga'),
    ('kits_modelos', 'admin insere'), ('kits_modelos', 'admin atualiza'), ('kits_modelos', 'admin apaga'),
    ('filiais', 'admin insere'), ('filiais', 'admin atualiza'), ('filiais', 'admin apaga'),
    ('relatorios_gerados', 'operador gera'), ('import_logs', 'leitura operador'), ('import_logs', 'operador insere'),
    ('eventos_admin', 'admin le auditoria'),
    ('colaboradores', 'escrita cria colaborador'), ('colaboradores', 'admin atualiza colaborador'),
    ('itens', 'escrita cria item'), ('itens', 'admin atualiza'), ('itens', 'admin apaga'),
    ('anotacoes', 'operador anota'), ('pendencias_item', 'pendencias_item admin reabre')
  ) as k(tabela, policy)
  where not exists (select 1 from pg_policies p
                     where p.schemaname = 'public' and p.tablename = k.tabela and p.policyname = k.policy);
  if pg_temp.assert_zero_de('M0a as 24 policies existem em public, cada uma por tabela e nome (a lista nominal da F72B)',
                            v_n, 24) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) into v_n from (values
    ('unidades_apelidos', v_a), ('tipos_item', v_a), ('motivos', v_a), ('kits_modelos', v_a), ('filiais', v_a),
    ('relatorios_gerados', v_a), ('import_logs', v_a), ('eventos_admin', v_a), ('colaboradores', v_a), ('itens', v_a),
    ('anotacoes', v_a), ('pendencias_item', v_a)
  ) as k(tabela, empresa)
  where (select count(*) from (
           select empresa_id from public.unidades_apelidos where k.tabela = 'unidades_apelidos' and empresa_id = k.empresa
           union all select empresa_id from public.tipos_item where k.tabela = 'tipos_item' and empresa_id = k.empresa
           union all select empresa_id from public.motivos where k.tabela = 'motivos' and empresa_id = k.empresa
           union all select empresa_id from public.kits_modelos where k.tabela = 'kits_modelos' and empresa_id = k.empresa
           union all select empresa_id from public.filiais where k.tabela = 'filiais' and empresa_id = k.empresa
           union all select empresa_id from public.relatorios_gerados where k.tabela = 'relatorios_gerados' and empresa_id = k.empresa
           union all select empresa_id from public.import_logs where k.tabela = 'import_logs' and empresa_id = k.empresa
           union all select empresa_id from public.eventos_admin where k.tabela = 'eventos_admin' and empresa_id = k.empresa
           union all select empresa_id from public.colaboradores where k.tabela = 'colaboradores' and empresa_id = k.empresa
           union all select empresa_id from public.itens where k.tabela = 'itens' and empresa_id = k.empresa
           union all select empresa_id from public.anotacoes where k.tabela = 'anotacoes' and empresa_id = k.empresa
           union all select empresa_id from public.pendencias_item where k.tabela = 'pendencias_item' and empresa_id = k.empresa
         ) z) = 0;
  if pg_temp.assert_zero_de('M0b cada uma das 12 tabelas tem a linha plantada de A (o que o UPDATE/DELETE/SELECT da matriz alcança)',
                            v_n, 12) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o estado de cada conta de recusa é o que o nome diz (senão a recusa mediria outra coisa)
  select count(*) into v_n from (values
    (case when exists (select 1 from public.membros m where m.profile_id = k_desat and m.empresa_id = v_a
                          and m.papel = 'admin' and not m.ativo and m.encerrado_em is null) then 0 else 1 end),
    (case when exists (select 1 from public.membros m where m.profile_id = k_tirado and m.empresa_id = v_a
                          and m.papel = 'admin' and not m.ativo and m.encerrado_em is not null) then 0 else 1 end),
    (case when exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                        where m.profile_id = k_arq and m.empresa_id = v_a and m.papel = 'admin' and m.ativo
                          and m.encerrado_em is null and p.excluido_em is not null) then 0 else 1 end),
    (case when exists (select 1 from public.membros m where m.profile_id = k_op_a and m.empresa_id = v_a
                          and m.papel = 'operador' and m.ativo)
               and exists (select 1 from public.operador_filiais o where o.usuario_id = k_op_a and o.filial_id = v_fa) then 0 else 1 end),
    (case when exists (select 1 from public.plataforma_admins pa where pa.profile_id = k_plat)
               and not exists (select 1 from public.membros m where m.profile_id = k_plat) then 0 else 1 end)
  ) as e(ruim) where e.ruim = 1;
  if pg_temp.assert_zero_de('M0c os estados das contas montaram (desativado, tirado, arquivado, operador vinculado, plataforma sem membership)',
                            v_n, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- as 24 células (uma por policy; a classe do conjunto)
  -- A coluna `classe` é o que a policy exige: 'admin' (empresas_de_admin) ou 'escrita' (empresas_de_escrita).
  create temp table f72b_celulas (n int primary key, tabela text, policy text, cmd text, classe text, sql text) on commit drop;
  insert into f72b_celulas values
    (1,  'unidades_apelidos', 'admin insere apelido', 'INSERT', 'admin',
         format('insert into public.unidades_apelidos (filial_id, apelido, empresa_id) values (%s, %L, %L)', v_fa, 'f72b apelido novo', v_a)),
    (2,  'unidades_apelidos', 'admin apaga apelido', 'DELETE', 'admin',
         format('delete from public.unidades_apelidos where id = %s', (v_pa ->> 'unidades_apelidos')::bigint)),
    (3,  'tipos_item', 'admin insere tipo', 'INSERT', 'admin',
         format('insert into public.tipos_item (slug, rotulo, empresa_id) values (%L, %L, %L)', 'f72b_tipo_novo', 'F72B Tipo novo', v_a)),
    (4,  'tipos_item', 'admin atualiza tipo', 'UPDATE', 'admin',
         format('update public.tipos_item set rotulo = rotulo || %L where id = %s', ' *', v_tipo)),
    (5,  'motivos', 'admin insere', 'INSERT', 'admin',
         format('insert into public.motivos (codigo, rotulo, aplica_a, empresa_id) values (%L, %L, array[%L]::public.tipo_movimentacao[], %L)',
                'f72b-motivo-novo', 'F72B motivo novo', 'saida', v_a)),
    (6,  'motivos', 'admin atualiza', 'UPDATE', 'admin',
         format('update public.motivos set rotulo = rotulo || %L where empresa_id = %L and codigo = %L', ' *', v_a, v_pa ->> 'motivos')),
    (7,  'motivos', 'admin apaga', 'DELETE', 'admin',
         format('delete from public.motivos where empresa_id = %L and codigo = %L', v_a, v_cod_sobra)),
    (8,  'kits_modelos', 'admin insere', 'INSERT', 'admin',
         format('insert into public.kits_modelos (nome, payload, criado_por, empresa_id) values (%L, %L::jsonb, %L, %L)',
                'F72B kit novo', '{"tipo":"saida"}', k_admin_a, v_a)),
    (9,  'kits_modelos', 'admin atualiza', 'UPDATE', 'admin',
         format('update public.kits_modelos set nome = nome || %L where id = %L', ' *', (v_pa ->> 'kits_modelos')::uuid)),
    (10, 'kits_modelos', 'admin apaga', 'DELETE', 'admin',
         format('delete from public.kits_modelos where id = %L', (v_pa ->> 'kits_modelos')::uuid)),
    (11, 'filiais', 'admin insere', 'INSERT', 'admin',
         format('insert into public.filiais (nome, slug, empresa_id) values (%L, %L, %L)', 'F72B Filial nova', 'f72b-filial-nova', v_a)),
    (12, 'filiais', 'admin atualiza', 'UPDATE', 'admin',
         format('update public.filiais set nome = nome || %L where id = %s', ' *', v_fa)),
    (13, 'filiais', 'admin apaga', 'DELETE', 'admin',
         format('delete from public.filiais where id = %s', v_fa_sobra)),
    (14, 'relatorios_gerados', 'operador gera', 'INSERT', 'escrita',
         format('insert into public.relatorios_gerados (periodo_de, periodo_ate, filial_id, dados, gerado_por, empresa_id) values (current_date - 400, current_date - 399, %s, %L::jsonb, %L, %L)',
                v_fa, '{}', k_admin_a, v_a)),
    (15, 'import_logs', 'leitura operador', 'SELECT', 'admin',
         format('select 1 from public.import_logs where empresa_id = %L', v_a)),
    (16, 'import_logs', 'operador insere', 'INSERT', 'admin',
         format('insert into public.import_logs (filial_id, modo, arquivo_hash, total_linhas, ativos_criados, movs_apagadas, anotacoes_apagadas, termos_apagados, backup_path, criado_por, empresa_id) values (%s, %L, %L, 0, 0, 0, 0, 0, %L, %L, %L)',
                v_fa, 'substituir', 'f72b-hash-novo', 'f72b/novo', k_admin_a, v_a)),
    (17, 'eventos_admin', 'admin le auditoria', 'SELECT', 'admin',
         format('select 1 from public.eventos_admin where empresa_id = %L', v_a)),
    (18, 'colaboradores', 'escrita cria colaborador', 'INSERT', 'escrita',
         format('insert into public.colaboradores (nome, filial_id, criado_por, empresa_id) values (%L, %s, %L, %L)',
                'Beltrano F72B novo', v_fa, k_admin_a, v_a)),
    (19, 'colaboradores', 'admin atualiza colaborador', 'UPDATE', 'admin',
         format('update public.colaboradores set nome = nome || %L where id = %L', ' *', (v_pa ->> 'colaboradores')::uuid)),
    (20, 'itens', 'escrita cria item', 'INSERT', 'escrita',
         format('insert into public.itens (nome, grupo, tipo_id, empresa_id) values (%L, %L, %s, %L)', 'F72B Item novo', 'acessorio', v_tipo, v_a)),
    (21, 'itens', 'admin atualiza', 'UPDATE', 'admin',
         format('update public.itens set nome = nome || %L where id = %s', ' *', (v_pa ->> 'itens')::smallint)),
    (22, 'itens', 'admin apaga', 'DELETE', 'admin',
         format('delete from public.itens where id = %s', v_item_sobra)),
    (23, 'anotacoes', 'operador anota', 'INSERT', 'escrita',
         format('insert into public.anotacoes (ativo_id, texto, criado_por, empresa_id) values (%L, %L, %L, %L)',
                v_ativo, 'anotação fictícia F72B nova', k_admin_a, v_a)),
    (24, 'pendencias_item', 'pendencias_item admin reabre', 'UPDATE', 'admin',
         format('update public.pendencias_item set status = %L, desfecho = null, resolvida_em = null where id = %L',
                'aberta', (v_pa ->> 'pendencias_item')::uuid));

  select count(*) into v_n from f72b_celulas;
  if pg_temp.assert_zero_de('M0d a matriz tem as 24 células (uma por policy; 20 de admin e 4 de escrita)',
                            (case when v_n = k_n_celulas
                                   and (select count(*) from f72b_celulas where classe = 'admin') = 20
                                   and (select count(*) from f72b_celulas where classe = 'escrita') = 4
                                  then 0 else 1 end)::bigint, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- a medição: 8 contas × 24 células, uma subtransação cada
  create temp table f72b_res (conta text, n int, tabela text, policy text, cmd text, classe text, esperado text, obtido text)
    on commit drop;
  for v_conta in
    select * from (values
      ('M1', 'admin de A', k_admin_a), ('M2', 'operador de A', k_op_a), ('M3', 'consulta de A', k_cons_a),
      ('M4', 'desativado', k_desat), ('M5', 'tirado', k_tirado), ('M6', 'arquivado', k_arq),
      ('M7', 'admin de B', k_admin_b), ('M8', 'plataforma', k_plat)
    ) as c(id, nome, uid)
  loop
    for v_cel in select * from f72b_celulas order by n loop
      v_res := pg_temp.f72b_tentar(v_conta.uid, v_cel.sql);
      v_esp := case
                 when v_conta.id in ('M1', 'M8') then 'PERMITIU'
                 when v_conta.id = 'M2' and v_cel.classe = 'escrita' then 'PERMITIU'
                 else 'RECUSOU' end;
      insert into f72b_res values (v_conta.id, v_cel.n, v_cel.tabela, v_cel.policy, v_cel.cmd, v_cel.classe, v_esp, v_res);
    end loop;
  end loop;

  select count(*) into v_n from f72b_res;
  if pg_temp.assert_zero_de('M0e a matriz mediu as 192 células (8 contas × 24 policies), nenhuma ficou sem resultado',
                            (192 - v_n)::bigint, 192) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- M1…M8 — uma asserção por conta
  -- a lista de células erradas: "#n tabela / policy: esperado X, obtido Y"
  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M1' and obtido <> esperado;
  if pg_temp.assert_zero_de('M1 admin da empresa A: PERMITE nas 24 policies (as 20 de admin e as 4 de escrita) — controle de toda recusa abaixo' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M2' and obtido <> esperado;
  if pg_temp.assert_zero_de('M2 operador de A (vinculado à filial): PERMITE nas 4 de escrita e RECUSA nas 20 de admin (filiais, auditoria, atualizar/apagar…)' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M3' and obtido <> esperado;
  if pg_temp.assert_zero_de('M3 consulta de A: RECUSA nas 24 policies (não escreve e não vê a auditoria)' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M4' and obtido <> esperado;
  if pg_temp.assert_zero_de('M4 desativado (era admin de A; ativo = false): RECUSA nas 24 policies' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M5' and obtido <> esperado;
  if pg_temp.assert_zero_de('M5 tirado (era admin de A; ativo = false e encerrado_em preenchido): RECUSA nas 24 policies' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M6' and obtido <> esperado;
  if pg_temp.assert_zero_de('M6 arquivado (admin de A com o perfil arquivado e a membership ainda ativa): RECUSA nas 24 policies' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M7' and obtido <> esperado;
  if pg_temp.assert_zero_de('M7 admin de OUTRA empresa (B) agindo sobre linhas de A: RECUSA nas 24 policies' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*), coalesce(string_agg(format('#%s %s / %s: esperado %s, obtido %s', n, tabela, policy, esperado, obtido), '; ' order by n), '')
    into v_ruins, v_det from f72b_res where conta = 'M8' and obtido <> esperado;
  if pg_temp.assert_zero_de('M8 a plataforma (plataforma_admins, sem membership): PERMITE nas 24 policies' ||
                            case when v_ruins > 0 then ' — células erradas: ' || v_det else '' end, v_ruins, k_n_celulas) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM cargo_por_conjunto: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
