-- =====================================================================================================================
-- plataforma_sem_membership.sql — F69B (0224–0230): a PLATAFORMA (public.plataforma_admins) FORA de public.membros.
-- =====================================================================================================================
-- A trava principal da fase (decisão 14 e §11b do PLAN-F69B). Duas empresas FICTÍCIAS (A e B), cada uma com a sua filial,
-- e uma conta de plataforma SEM membership nenhuma. Prova:
--   P1   e_plataforma(): a plataforma é; o admin de A não é; o perfil de plataforma ARQUIVADO não é; sem sessão não é;
--   P2   a plataforma é dev em A e em B (papel_na_empresa, e_dev_na, pode_escrever_unidade, e_admin_na, pode_escrever_na) sem membership;
--   P3   a plataforma LÊ e ESCREVE nas duas empresas, uma tabela por família da §3 do PLAN (os ramos dos conjuntos — a leitura das 19 é só o recorte `empresas_do_membro()`, com o ramo `e_plataforma()` dele — e, na escrita, do cargo);
--   P4   os perfis: a plataforma lê todos; o membro de A lê o perfil da plataforma (arquivada inclusive) e não o de quem é só
--        de B; o desativado e a conta sem membership leem zero;
--   P5   a trava do último administrador NÃO conta a plataforma (nem o escopo NULL), e a RPC recusa rebaixar o único admin;
--   P6   o cargo dev não se concede por RPC de empresa nenhuma (nem pela plataforma);
--   P7   a conta da plataforma não é alvo de RPC de empresa (nem de outra conta da plataforma);
--   P8   o banco recusa membership para a plataforma (com e sem a janela), o simétrico, e o cargo dev em membros (CHECK);
--   P9   a observabilidade: só a plataforma lê a /dev; o resumo e o ledger, também qualquer membro ativo; desativado, não;
--   P10  a sessão só de A contra B (a tabela da decisão 14): nenhum conjunto de B, nenhum cargo em B, nenhum vínculo em B;
--   P11  o estado de EXPANSÃO (o F69B-1-desfaz-contracao.sql rodado AQUI): com a membership dev da plataforma plantada,
--        o cargo por empresa (papel_na_empresa em A e em B), os quatro conjuntos, os perfis e e_plataforma respondem IGUAL com e sem ela.
-- Tudo numa transação desfeita (rollback). Fixtures 100% fictícias. Rótulos literais (o injetor de mutações só reconhece
-- `✗ <rótulo>`).
-- =====================================================================================================================

begin;

-- O CI não tem grant de tabela nem de sequência para authenticated (os roteiros plantam os seus).
grant select on public.profiles, public.filiais, public.ativos, public.movimentacoes, public.itens, public.motivos,
                public.eventos_admin to authenticated;
grant insert on public.itens, public.ativos, public.filiais, public.motivos to authenticated;
grant usage on all sequences in schema public to authenticated;
-- as famílias que o P3 estende (termos, pendências, Storage, o backup congelado)
grant select, update on public.termos_gerados, public.pendencias_item to authenticated;
grant select on public._bkp_relatorios_gerados_f6a to authenticated;
grant select, insert on storage.objects to authenticated;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_plat     constant uuid := '00000000-f69b-4000-8000-0000000000a1';  -- a PLATAFORMA (sem membership)
  k_plat2    constant uuid := '00000000-f69b-4000-8000-0000000000a2';  -- OUTRA conta da plataforma
  k_plat_arq constant uuid := '00000000-f69b-4000-8000-0000000000a3';  -- plataforma com o perfil ARQUIVADO
  k_admin_a  constant uuid := '00000000-f69b-4000-8000-0000000000b1';  -- o ÚNICO admin de A
  k_op_a     constant uuid := '00000000-f69b-4000-8000-0000000000b2';
  k_cons_a   constant uuid := '00000000-f69b-4000-8000-0000000000b3';
  k_inativo  constant uuid := '00000000-f69b-4000-8000-0000000000b4';  -- membro DESATIVADO de A
  k_admin_b  constant uuid := '00000000-f69b-4000-8000-0000000000c1';  -- o único admin de B
  k_so_b     constant uuid := '00000000-f69b-4000-8000-0000000000c2';  -- consulta só de B
  k_admin_b2 constant uuid := '00000000-f69b-4000-8000-0000000000c3';  -- o 2º admin de B (plantado no P5)
  k_novo     constant uuid := '00000000-f69b-4000-8000-0000000000d1';  -- conta nova, sem membership
  k_sem      constant uuid := '00000000-f69b-4000-8000-0000000000d2';  -- conta sem membership (lê zero)
  v_todos    uuid[];
  v_a        uuid;
  v_b        uuid;
  v_fa       smallint;
  v_fb       smallint;
  v_pa       jsonb;
  v_pb       jsonb;
  v_err      text;
  v_n        bigint;
  v_m        bigint;
  v_bool     boolean;
  v_ta       uuid;   -- o termo (e o .docx) de A, plantado pelo f65_plantar
  v_tb       uuid;
  v_t2a      uuid := gen_random_uuid();  -- um 2º termo por empresa: a linha que autoriza o INSERT do .docx novo
  v_t2b      uuid := gen_random_uuid();
  v_nome     text;
begin
  -- ---------------------------------------------------------------- as fixtures (como dono)
  insert into public.empresas (slug, nome, sigla) values ('f69b-pl-a', 'Empresa A da plataforma (F69B)', 'EMPA') returning id into v_a;
  insert into public.empresas (slug, nome, sigla) values ('f69b-pl-b', 'Empresa B da plataforma (F69B)', 'EMPB') returning id into v_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_a, '@empresa-a.test'), (v_b, '@empresa-b.test');

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_plat, 'f69b.plataforma@empresa-a.test'), (k_plat2, 'f69b.plataforma2@empresa-a.test'),
      (k_plat_arq, 'f69b.plataforma.arq@empresa-a.test'),
      (k_admin_a, 'f69b.admin.a@empresa-a.test'), (k_op_a, 'f69b.op.a@empresa-a.test'), (k_cons_a, 'f69b.cons.a@empresa-a.test'),
      (k_inativo, 'f69b.inativo.a@empresa-a.test'),
      (k_admin_b, 'f69b.admin.b@empresa-b.test'), (k_so_b, 'f69b.so.b@empresa-b.test'),
      (k_admin_b2, 'f69b.admin.b2@empresa-b.test'),
      (k_novo, 'f69b.novo@empresa-a.test'), (k_sem, 'f69b.sem@empresa-a.test')
    ) as x(id, email);
  v_todos := array[k_plat, k_plat2, k_plat_arq, k_admin_a, k_op_a, k_cons_a, k_inativo, k_admin_b, k_so_b, k_admin_b2,
                   k_novo, k_sem];

  -- a plataforma: linha em plataforma_admins e NENHUMA membership (o handle_new_user da 0223 cria só o perfil)
  perform pg_temp.plantar_plataforma(k_plat);
  perform pg_temp.plantar_plataforma(k_plat2);
  perform pg_temp.plantar_plataforma(k_plat_arq);
  -- (a guarda profiles_guarda_dev protege a conta da plataforma: arquivar abre a janela de gestão, e a fecha em seguida)
  perform set_config('estoque.gestao_usuarios', 'on', true);
  update public.profiles set excluido_em = now() where id = k_plat_arq;
  perform set_config('estoque.gestao_usuarios', '', true);
  -- as memberships dos demais
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_a);
  perform pg_temp.plantar_cargo(k_op_a, 'operador', true, v_a);
  perform pg_temp.plantar_cargo(k_cons_a, 'consulta', true, v_a);
  perform pg_temp.plantar_cargo(k_inativo, 'operador', false, v_a);
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_b);
  perform pg_temp.plantar_cargo(k_so_b, 'consulta', true, v_b);

  -- o ledger de migrações pode estar vazio no banco do CI: duas linhas fictícias (versão acima de qualquer real)
  insert into supabase_migrations.schema_migrations (version, name) values
    ('99999999999997', 'f69b_fixture_mais_nova'), ('99999999999996', 'f69b_fixture_mais_velha');

  -- uma linha em cada tabela de negócio, por empresa (a fixture comum da F65; autor = o admin da empresa)
  v_pa := pg_temp.f65_plantar(v_a, 'f69b-a', k_admin_a, 'ZZA');
  v_pb := pg_temp.f65_plantar(v_b, 'f69b-b', k_admin_b, 'ZZB');
  v_fa := (v_pa ->> 'filiais')::smallint;
  v_fb := (v_pb ->> 'filiais')::smallint;

  -- o que o P3 estendido lê e escreve: dois termos (o do f65 e um 2º por empresa), os objetos de Storage, uma pendência
  -- RESOLVIDA por empresa (para reabrir) e uma linha no backup congelado
  v_ta := (v_pa ->> 'termos_gerados')::uuid;
  v_tb := (v_pb ->> 'termos_gerados')::uuid;
  execute 'alter table public.termos_gerados disable trigger termo_exige_modelo_da_empresa';
  insert into public.termos_gerados (id, tipo, movimentacao_ids, ativo_ids, colaborador, dados, arquivo_path, gerado_por, empresa_id)
  values (v_t2a, 'responsabilidade_desktop', array[(v_pa ->> 'movimentacoes')::uuid], array[(v_pa ->> 'ativos')::uuid], 'Fulano F69B A',
          '{}'::jsonb, v_t2a::text || '.docx', k_admin_a, v_a);
  execute 'alter table public.termos_gerados disable trigger termo_exige_modelo_da_empresa';
  insert into public.termos_gerados (id, tipo, movimentacao_ids, ativo_ids, colaborador, dados, arquivo_path, gerado_por, empresa_id)
  values (v_t2b, 'responsabilidade_desktop', array[(v_pb ->> 'movimentacoes')::uuid], array[(v_pb ->> 'ativos')::uuid], 'Fulano F69B B',
          '{}'::jsonb, v_t2b::text || '.docx', k_admin_b, v_b);
  execute 'alter table public.termos_gerados enable trigger termo_exige_modelo_da_empresa';
  insert into storage.buckets (id, name, public) values ('termos', 'termos', false), ('backups-import', 'backups-import', false)
  on conflict (id) do nothing;
  insert into storage.objects (bucket_id, name, owner) values
    ('termos', v_ta::text || '.docx', k_admin_a), ('termos', v_tb::text || '.docx', k_admin_b),
    ('backups-import', 'import/empresa-' || v_a || '/filial-' || v_fa || '/f69b-lido.json', k_admin_a),
    ('backups-import', 'import/empresa-' || v_b || '/filial-' || v_fb || '/f69b-lido.json', k_admin_b);
  update public.pendencias_item set status = 'resolvida', desfecho = 'baixa', resolvida_em = now()
   where id in ((v_pa ->> 'pendencias_item')::uuid, (v_pb ->> 'pendencias_item')::uuid);
  insert into public._bkp_relatorios_gerados_f6a (id, periodo_de, filial_id, versao, dados, gerado_em)
  values (gen_random_uuid(), current_date - 30, v_fa, 1, '{}'::jsonb, now());

  -- o ponto de partida: a plataforma NÃO tem membership nenhuma (o que o resto do roteiro pressupõe)
  select count(*) into v_n from public.membros m where m.profile_id in (k_plat, k_plat2, k_plat_arq);
  if v_n = 0 and (select count(*) from public.plataforma_admins pa where pa.profile_id in (k_plat, k_plat2, k_plat_arq)) = 3 then
    v_ok := v_ok + 1; raise notice '✓ P0 as 3 contas de plataforma existem e nenhuma tem membership (o ponto de partida)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P0 a fixture da plataforma não nasceu sem membership (% membership)', v_n;
  end if;

  -- ================================================================= P1 e_plataforma()
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_bool := public.e_plataforma();
  if v_bool is true then
    v_ok := v_ok + 1; raise notice '✓ P1a e_plataforma() da plataforma sem membership é true';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P1a e_plataforma() da plataforma sem membership não é true (%)', v_bool;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_bool := public.e_plataforma();
  if v_bool is false then
    v_ok := v_ok + 1; raise notice '✓ P1b e_plataforma() do admin de A é false';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P1b e_plataforma() do admin de A não é false (%)', v_bool;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat_arq, 'role', 'authenticated')::text, true);
  v_bool := public.e_plataforma();
  if v_bool is false then
    v_ok := v_ok + 1; raise notice '✓ P1c e_plataforma() do perfil de plataforma ARQUIVADO é false';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P1c e_plataforma() do perfil de plataforma arquivado não é false (%)', v_bool;
  end if;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
  v_bool := public.e_plataforma();
  if v_bool is false then
    v_ok := v_ok + 1; raise notice '✓ P1d e_plataforma() sem sessão é false (nunca NULL)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P1d e_plataforma() sem sessão não é false (%)', v_bool;
  end if;

  -- ================================================================= P2 a plataforma é dev em A e em B
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  if public.papel_na_empresa(v_a) = 'dev' and public.papel_na_empresa(v_b) = 'dev' then
    v_ok := v_ok + 1; raise notice '✓ P2a papel_na_empresa da plataforma é dev em A e em B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P2a papel_na_empresa da plataforma: A % B %', public.papel_na_empresa(v_a), public.papel_na_empresa(v_b);
  end if;
  if public.e_dev_na(v_a) is true and public.e_dev_na(v_b) is true then
    v_ok := v_ok + 1; raise notice '✓ P2b e_dev_na da plataforma é true em A e em B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P2b e_dev_na da plataforma: A % B %', public.e_dev_na(v_a), public.e_dev_na(v_b);
  end if;
  if public.pode_escrever_unidade(v_a, v_fa) is true and public.pode_escrever_unidade(v_b, v_fb) is true then
    v_ok := v_ok + 1; raise notice '✓ P2c a plataforma escreve na filial de A e na de B (pode_escrever_unidade)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P2c pode_escrever_unidade da plataforma: A % B %',
      public.pode_escrever_unidade(v_a, v_fa), public.pode_escrever_unidade(v_b, v_fb);
  end if;
  if public.papel_na_empresa(v_a) = 'dev' and public.papel_na_empresa(v_b) = 'dev'
     and public.e_admin_na(v_a) is true and public.e_admin_na(v_b) is true
     and public.pode_escrever_na(v_a) is true and public.pode_escrever_na(v_b) is true then
    v_ok := v_ok + 1; raise notice '✓ P2d o cargo da plataforma é dev, admin e escrita em A e em B (papel_na_empresa, e_admin_na, pode_escrever_na; antes da membership)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P2d o cargo da plataforma: A % B % (esperava dev nas duas, com e_admin_na e pode_escrever_na)',
      public.papel_na_empresa(v_a), public.papel_na_empresa(v_b);
  end if;

  -- ================================================================= P3 lê e escreve nas duas empresas
  -- LEITURA do operador (desde a F72 só `empresas_do_membro()`, que devolve todas as empresas à plataforma pelo ramo `e_plataforma()` — sem piso na policy): filiais, movimentacoes, ativos
  select count(*) into v_n from public.filiais f where f.id = v_fa and f.empresa_id = v_a;
  select count(*) into v_m from public.filiais f where f.id = v_fb and f.empresa_id = v_b;
  if v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3a a plataforma lê a filial de A e a de B (leitura operador, sem membership)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3a a plataforma leu % filial(is) de A e % de B (esperava 1 e 1)', v_n, v_m;
  end if;
  select count(*) into v_n from public.movimentacoes x where x.empresa_id = v_a;
  select count(*) into v_m from public.movimentacoes x where x.empresa_id = v_b;
  if v_n >= 1 and v_m >= 1 then
    v_ok := v_ok + 1; raise notice '✓ P3b a plataforma lê as movimentações de A (%) e de B (%)', v_n, v_m;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3b a plataforma leu % movimentação(ões) de A e % de B (esperava ao menos 1 de cada)', v_n, v_m;
  end if;
  -- empresas_de_admin (o piso e_admin() saiu na F72B): a trilha administrativa (eventos_admin SELECT)
  select count(*) into v_n from public.eventos_admin e where e.empresa_id = v_a;
  select count(*) into v_m from public.eventos_admin e where e.empresa_id = v_b;
  if v_n >= 1 and v_m >= 1 then
    v_ok := v_ok + 1; raise notice '✓ P3c a plataforma lê a trilha administrativa de A (%) e de B (%) (empresas_de_admin; o piso e_admin saiu na F72B)', v_n, v_m;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3c a plataforma leu % evento(s) de A e % de B na trilha (esperava ao menos 1 de cada)', v_n, v_m;
  end if;
  -- empresas_de_escrita (o piso pode_escrever() saiu na F72B): INSERT em itens, em A e em B
  v_err := null;
  begin
    insert into public.itens (nome, grupo, tipo_id, empresa_id)
    values ('F69B item pela plataforma A', 'acessorio', (v_pa ->> 'tipos_item')::smallint, v_a);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3d a plataforma insere item em A (empresas_de_escrita; o piso pode_escrever saiu na F72B)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3d a plataforma não inseriu item em A: %', v_err;
  end if;
  v_err := null;
  begin
    insert into public.itens (nome, grupo, tipo_id, empresa_id)
    values ('F69B item pela plataforma B', 'acessorio', (v_pb ->> 'tipos_item')::smallint, v_b);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3e a plataforma insere item em B (empresas_de_escrita inclui B sem membership)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3e a plataforma não inseriu item em B: %', v_err;
  end if;
  -- empresas_de_escrita ∧ unidades_de_escrita: INSERT em ativos numa filial de B (e na de A)
  v_err := null;
  begin
    insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
    values (null, 'F69BSTPLB', 'notebook', v_fb, 'cadastro', v_b);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3f a plataforma insere ativo numa filial de B (empresas_de_escrita + unidades_de_escrita)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3f a plataforma não inseriu ativo na filial de B: %', v_err;
  end if;
  v_err := null;
  begin
    insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
    values (null, 'F69BSTPLA', 'notebook', v_fa, 'cadastro', v_a);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3g a plataforma insere ativo numa filial de A';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3g a plataforma não inseriu ativo na filial de A: %', v_err;
  end if;
  -- empresas_de_admin (o piso e_admin() saiu na F72B): o admin escreve filiais e motivos em B
  v_err := null;
  begin
    insert into public.filiais (nome, slug, empresa_id) values ('F69B Filial B2', 'f69b-filial-b2', v_b);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3h a plataforma cria filial em B (empresas_de_admin; o piso e_admin saiu na F72B)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3h a plataforma não criou filial em B: %', v_err;
  end if;
  v_err := null;
  begin
    insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
    values ('f69b-pl-motivo', 'F69B motivo pela plataforma', array['saida']::public.tipo_movimentacao[], v_b);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null then
    v_ok := v_ok + 1; raise notice '✓ P3i a plataforma cria motivo em B (empresas_de_admin; o piso e_admin saiu na F72B)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3i a plataforma não criou motivo em B: %', v_err;
  end if;
  -- UPDATE em termos_gerados (pode_escrever_termo(empresa_id, ativo_ids) pelo ramo da plataforma), em A e em B
  v_n := 0; v_m := 0; v_err := null;
  begin
    update public.termos_gerados set dados = '{"f69b": true}'::jsonb where id = v_ta; get diagnostics v_n = row_count;
    update public.termos_gerados set dados = '{"f69b": true}'::jsonb where id = v_tb; get diagnostics v_m = row_count;
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3k a plataforma atualiza o termo de A e o de B (termos_gerados UPDATE, pode_escrever_termo)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3k a plataforma atualizou % termo(s) de A e % de B (esperava 1 e 1): %', v_n, v_m, coalesce(v_err, 'sem erro');
  end if;
  -- Storage, bucket termos: lê o .docx de A e o de B (pela linha do termo) e insere o .docx novo de cada uma
  select count(*) into v_n from storage.objects o where o.bucket_id = 'termos' and o.name = v_ta::text || '.docx';
  select count(*) into v_m from storage.objects o where o.bucket_id = 'termos' and o.name = v_tb::text || '.docx';
  if v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3l a plataforma lê o .docx do termo de A e o de B (bucket termos, leitura)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3l a plataforma leu % .docx de A e % de B no bucket termos (esperava 1 e 1)', v_n, v_m;
  end if;
  v_n := 0; v_m := 0; v_err := null;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('termos', v_t2a::text || '.docx', k_plat);
    get diagnostics v_n = row_count;
    raise exception using errcode = 'P0F69', message = 'desfaz a tentativa';
  exception when sqlstate 'P0F69' then null; when others then v_err := sqlstate || '|' || sqlerrm; end;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('termos', v_t2b::text || '.docx', k_plat);
    get diagnostics v_m = row_count;
    raise exception using errcode = 'P0F69', message = 'desfaz a tentativa';
  exception when sqlstate 'P0F69' then null; when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3m a plataforma insere o .docx novo do termo de A e o de B (bucket termos, insert)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3m a plataforma inseriu % .docx em A e % em B no bucket termos (esperava 1 e 1): %', v_n, v_m, coalesce(v_err, 'sem erro');
  end if;
  -- Storage, bucket backups-import, caminho novo <família>/empresa-<uuid>/…: lê e insere em A e em B (empresas_de_admin)
  select count(*) into v_n from storage.objects o
   where o.bucket_id = 'backups-import' and o.name = 'import/empresa-' || v_a || '/filial-' || v_fa || '/f69b-lido.json';
  select count(*) into v_m from storage.objects o
   where o.bucket_id = 'backups-import' and o.name = 'import/empresa-' || v_b || '/filial-' || v_fb || '/f69b-lido.json';
  if v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3n a plataforma lê o backup de A e o de B (bucket backups-import, leitura, caminho novo)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3n a plataforma leu % backup(s) de A e % de B em backups-import (esperava 1 e 1)', v_n, v_m;
  end if;
  v_n := 0; v_m := 0; v_err := null;
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('backups-import', 'reset/empresa-' || v_a || '/acervo/tudo/f69b-novo.json', k_plat);
    get diagnostics v_n = row_count;
    raise exception using errcode = 'P0F69', message = 'desfaz a tentativa';
  exception when sqlstate 'P0F69' then null; when others then v_err := sqlstate || '|' || sqlerrm; end;
  begin
    insert into storage.objects (bucket_id, name, owner)
    values ('backups-import', 'reset/empresa-' || v_b || '/acervo/tudo/f69b-novo.json', k_plat);
    get diagnostics v_m = row_count;
    raise exception using errcode = 'P0F69', message = 'desfaz a tentativa';
  exception when sqlstate 'P0F69' then null; when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3o a plataforma insere backup novo sob a empresa A e sob a B (bucket backups-import, insert)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3o a plataforma inseriu % backup(s) em A e % em B (esperava 1 e 1): %', v_n, v_m, coalesce(v_err, 'sem erro');
  end if;
  -- reabrir pendência de item (a policy "admin reabre": empresas_de_admin + o par de unidades_de_escrita() desde a F66; o piso e_admin() saiu na F72B), em A e em B
  v_n := 0; v_m := 0; v_err := null;
  begin
    update public.pendencias_item set status = 'aberta', desfecho = null, resolvida_em = null
     where id = (v_pa ->> 'pendencias_item')::uuid; get diagnostics v_n = row_count;
    update public.pendencias_item set status = 'aberta', desfecho = null, resolvida_em = null
     where id = (v_pb ->> 'pendencias_item')::uuid; get diagnostics v_m = row_count;
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 1 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P3p a plataforma reabre a pendência de item de A e a de B (pendencias_item, admin reabre)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3p a plataforma reabriu % pendência(s) de A e % de B (esperava 1 e 1): %', v_n, v_m, coalesce(v_err, 'sem erro');
  end if;
  -- o backup congelado do F6A (e_dev())
  v_err := null; v_n := -1;
  begin select count(*) into v_n from public._bkp_relatorios_gerados_f6a; exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n >= 1 then
    v_ok := v_ok + 1; raise notice '✓ P3q a plataforma lê o backup congelado _bkp_relatorios_gerados_f6a (% linhas, e_dev)', v_n;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3q a plataforma leu % linha(s) de _bkp_relatorios_gerados_f6a (esperava ao menos 1): %', v_n, coalesce(v_err, 'sem erro');
  end if;
  -- o controle: quem é só de A NÃO escreve em B (o ramo é da plataforma, não do piso)
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    insert into public.itens (nome, grupo, tipo_id, empresa_id)
    values ('F69B item do admin de A em B', 'acessorio', (v_pb ->> 'tipos_item')::smallint, v_b);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%' then
    v_ok := v_ok + 1; raise notice '✓ P3j o admin só de A não insere item em B (42501) — o controle do P3e';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P3j o admin só de A inseriu (ou errou diferente) item em B: %', coalesce(v_err, 'nenhum erro');
  end if;

  -- ================================================================= P4 os perfis
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.profiles p where p.id = any (v_todos);
  if v_n = array_length(v_todos, 1) then
    v_ok := v_ok + 1; raise notice '✓ P4a a plataforma lê TODOS os % perfis da fixture', v_n;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4a a plataforma leu % de % perfis da fixture', v_n, array_length(v_todos, 1);
  end if;
  select count(*) into v_n from public.profiles p where p.id in (k_so_b, k_sem);
  if v_n = 2 then
    v_ok := v_ok + 1; raise notice '✓ P4b a plataforma lê o perfil de quem é só de B e o de quem não tem membership';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4b a plataforma leu % de 2 perfis (só de B / sem membership)', v_n;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_op_a, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.profiles p where p.id in (k_plat, k_plat2);
  if v_n = 2 then
    v_ok := v_ok + 1; raise notice '✓ P4c o membro de A lê o perfil da plataforma (a autoria legível, sem ser colega)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4c o membro de A leu % de 2 perfis de plataforma', v_n;
  end if;
  select count(*) into v_n from public.profiles p where p.id = k_plat_arq;
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ P4d o membro de A lê o perfil da plataforma ARQUIVADA (o autor de uma linha antiga)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4d o membro de A não leu o perfil da plataforma arquivada (% linhas)', v_n;
  end if;
  select count(*) into v_n from public.profiles p where p.id in (k_so_b, k_admin_b, k_admin_b2, k_sem);
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ P4e o membro de A NÃO lê o perfil de quem é só de B (nem o de conta sem membership)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4e o membro de A leu % perfil(is) de quem é só de B ou sem membership', v_n;
  end if;
  select count(*) into v_n from public.profiles p where p.id in (k_admin_a, k_cons_a);
  if v_n = 2 then
    v_ok := v_ok + 1; raise notice '✓ P4f o membro de A lê os colegas de A (o controle do P4e)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4f o membro de A leu % de 2 colegas de A', v_n;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_inativo, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.profiles p where p.id = any (v_todos);
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ P4g o membro DESATIVADO lê 0 perfis (nem o da plataforma)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4g o membro desativado leu % perfil(is)', v_n;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_sem, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.profiles p where p.id = any (v_todos);
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ P4h a conta sem membership lê 0 perfis';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P4h a conta sem membership leu % perfil(is)', v_n;
  end if;

  -- ================================================================= P5 a trava do último administrador
  reset role;
  v_bool := public.existe_outro_admin_ativo(k_admin_a, v_a);
  if v_bool is false then
    v_ok := v_ok + 1; raise notice '✓ P5a empresa com 1 admin + a plataforma: não existe OUTRO admin (a plataforma não conta)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P5a existe_outro_admin_ativo de A (1 admin + a plataforma) devolveu %', v_bool;
  end if;
  perform pg_temp.plantar_cargo(k_admin_b2, 'admin', true, v_b);
  v_bool := public.existe_outro_admin_ativo(k_admin_b, v_b);
  if v_bool is true then
    v_ok := v_ok + 1; raise notice '✓ P5b empresa com 2 admins: existe outro admin';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P5b existe_outro_admin_ativo de B (2 admins) devolveu %', v_bool;
  end if;
  v_bool := public.existe_outro_admin_ativo(k_admin_a, null);
  if v_bool is false then
    v_ok := v_ok + 1; raise notice '✓ P5c escopo NULL devolve false (não NULL): a trava recusa, falha fechada';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P5c existe_outro_admin_ativo com escopo NULL devolveu %', coalesce(v_bool::text, 'NULL');
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_admin_a, 'operador'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  reset role;
  if v_err like '42501|%último administrador%' and
     (select m.papel from public.membros m where m.profile_id = k_admin_a and m.empresa_id = v_a) = 'admin' then
    v_ok := v_ok + 1; raise notice '✓ P5d a plataforma não rebaixa o único admin de A (42501, o cargo ficou admin)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P5d rebaixar o único admin de A pela plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;

  -- ================================================================= P6 o cargo dev
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.vincular_conta(v_a, k_novo, 'dev', '{}'::smallint[]); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%não se concede a usuários%' then
    v_ok := v_ok + 1; raise notice '✓ P6a a plataforma não concede o cargo dev pelo vínculo (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P6a vincular_conta(dev) pela plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.vincular_conta(v_a, k_novo, 'dev', '{}'::smallint[]); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%não se concede a usuários%' then
    v_ok := v_ok + 1; raise notice '✓ P6b o admin de A não concede o cargo dev pelo vínculo (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P6b vincular_conta(dev) pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_op_a, 'dev'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err = '42501|O cargo Desenvolvedor não se concede a usuários de uma empresa.' then
    v_ok := v_ok + 1; raise notice '✓ P6c o admin de A não promove o operador de A a dev (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P6c definir_papel_usuario(dev) pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_op_a, 'dev'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%não se concede a usuários%' then
    v_ok := v_ok + 1; raise notice '✓ P6d a plataforma não promove o operador de A a dev (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P6d definir_papel_usuario(dev) pela plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;
  reset role;
  select count(*) into v_n from public.membros m where m.papel = 'dev' and m.profile_id in (k_novo, k_op_a);
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ P6e nenhuma membership dev nasceu das quatro tentativas';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P6e % membership(s) dev nasceram das tentativas', v_n;
  end if;

  -- ================================================================= P7 a conta da plataforma como alvo
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.vincular_conta(v_a, k_plat2, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7a o admin de A não vincula a conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7a vincular_conta(plataforma) pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_plat2, 'operador'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7b o admin de A não muda o cargo da conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7b definir_papel_usuario(plataforma) pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform public.apagar_usuario(v_a, k_plat2); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7c o admin de A não apaga a conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7c apagar_usuario(plataforma) pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.vincular_conta(v_a, k_plat2, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7d OUTRA conta da plataforma não vincula a conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7d vincular_conta(plataforma) por outra conta da plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_plat2, 'operador'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7e OUTRA conta da plataforma não muda o cargo da conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7e definir_papel_usuario(plataforma) por outra conta da plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform public.apagar_usuario(v_a, k_plat2); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%conta do suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ P7f OUTRA conta da plataforma não apaga a conta da plataforma (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7f apagar_usuario(plataforma) por outra conta da plataforma: %', coalesce(v_err, 'nenhum erro');
  end if;
  reset role;
  select count(*) into v_n from public.plataforma_admins pa where pa.profile_id = k_plat2;
  select count(*) into v_m from public.membros m where m.profile_id = k_plat2;
  if v_n = 1 and v_m = 0 then
    v_ok := v_ok + 1; raise notice '✓ P7g a conta da plataforma continua na plataforma e sem membership depois das seis tentativas';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P7g a conta da plataforma ficou com % linha(s) em plataforma_admins e % membership(s)', v_n, v_m;
  end if;

  -- ================================================================= P8 membership para a plataforma
  -- como dono, SEM a janela de gestão
  perform set_config('estoque.gestao_usuarios', '', true);
  v_err := null;
  begin
    insert into public.membros (empresa_id, profile_id, papel, ativo) values (v_a, k_plat, 'consulta', true);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%não pode ser membro%' then
    v_ok := v_ok + 1; raise notice '✓ P8a INSERT em membros com o perfil da plataforma, sem a janela, é recusado (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P8a membership para a plataforma sem a janela: %', coalesce(v_err, 'nenhum erro');
  end if;
  -- com a janela de gestão aberta
  perform set_config('estoque.gestao_usuarios', 'on', true);
  v_err := null;
  begin
    insert into public.membros (empresa_id, profile_id, papel, ativo) values (v_b, k_plat, 'operador', true);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  perform set_config('estoque.gestao_usuarios', '', true);
  if v_err like '42501|%não pode ser membro%' then
    v_ok := v_ok + 1; raise notice '✓ P8b INSERT em membros com o perfil da plataforma, MESMO com a janela, é recusado (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P8b membership para a plataforma com a janela: %', coalesce(v_err, 'nenhum erro');
  end if;
  -- o simétrico: tornar plataforma quem já é membro
  v_err := null;
  begin
    insert into public.plataforma_admins (profile_id) values (k_op_a);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%membro de uma empresa%' then
    v_ok := v_ok + 1; raise notice '✓ P8c tornar plataforma quem já é membro (o operador de A) é recusado (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P8c plataforma_admins para quem já é membro: %', coalesce(v_err, 'nenhum erro');
  end if;
  -- o CHECK: o cargo dev não existe em membros (conta SEM plataforma, janela aberta para passar a guarda de dev)
  perform set_config('estoque.gestao_usuarios', 'on', true);
  v_err := null;
  begin
    insert into public.membros (empresa_id, profile_id, papel, ativo) values (v_a, k_novo, 'dev', true);
  exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  perform set_config('estoque.gestao_usuarios', '', true);
  if v_err like '23514|%membros_sem_cargo_dev%' then
    v_ok := v_ok + 1; raise notice '✓ P8d papel dev em membros é recusado pelo CHECK membros_sem_cargo_dev (23514)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P8d membership dev em membros: %', coalesce(v_err, 'nenhum erro');
  end if;
  select count(*) into v_n from public.membros m where m.profile_id in (k_plat, k_novo);
  select count(*) into v_m from public.plataforma_admins pa where pa.profile_id = k_op_a;
  if v_n = 0 and v_m = 0 then
    v_ok := v_ok + 1; raise notice '✓ P8e nenhuma das quatro tentativas deixou linha (membros ou plataforma_admins)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P8e as tentativas deixaram % membership(s) e % linha(s) de plataforma', v_n, v_m;
  end if;

  -- ================================================================= P9 a observabilidade
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null; v_n := -1;
  begin select count(*) into v_n from public.dev_checagens_integridade(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 13 then
    v_ok := v_ok + 1; raise notice '✓ P9a a plataforma lê as 13 checagens de integridade (dev_checagens_integridade)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9a dev_checagens_integridade() devolveu % linha(s) à plataforma (esperava 13), %', v_n, coalesce(v_err, 'sem erro');
  end if;
  v_err := null;
  begin select count(*) into v_n from public.checagens_integridade_resumo(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 13 then
    v_ok := v_ok + 1; raise notice '✓ P9b a plataforma lê o resumo das checagens (13 linhas)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9b checagens_integridade_resumo() pela plataforma: % linha(s), %', v_n, coalesce(v_err, 'sem erro');
  end if;
  v_err := null;
  begin select count(*) into v_n from public.ledger_de_migracoes(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n > 0 then
    v_ok := v_ok + 1; raise notice '✓ P9c a plataforma lê o ledger de migrações (% linhas)', v_n;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9c ledger_de_migracoes() pela plataforma: % linha(s), %', v_n, coalesce(v_err, 'sem erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform * from public.dev_checagens_integridade(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err = '42501|Esta consulta é restrita ao cargo Desenvolvedor.' then
    v_ok := v_ok + 1; raise notice '✓ P9d o admin de A não lê dev_checagens_integridade() (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9d dev_checagens_integridade() pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_so_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin select count(*) into v_n from public.checagens_integridade_resumo(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n = 13 then
    v_ok := v_ok + 1; raise notice '✓ P9e o membro só de B lê o resumo das checagens (13 linhas)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9e checagens_integridade_resumo() pelo membro só de B: % linha(s), %', v_n, coalesce(v_err, 'sem erro');
  end if;
  v_err := null;
  begin select count(*) into v_n from public.ledger_de_migracoes(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err is null and v_n > 0 then
    v_ok := v_ok + 1; raise notice '✓ P9f o membro só de B lê o ledger de migrações (% linhas)', v_n;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9f ledger_de_migracoes() pelo membro só de B: % linha(s), %', v_n, coalesce(v_err, 'sem erro');
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', k_inativo, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform * from public.checagens_integridade_resumo(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%' then
    v_ok := v_ok + 1; raise notice '✓ P9g o membro desativado não lê o resumo das checagens (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9g checagens_integridade_resumo() pelo desativado: %', coalesce(v_err, 'nenhum erro');
  end if;
  v_err := null;
  begin perform * from public.ledger_de_migracoes(); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err like '42501|%' then
    v_ok := v_ok + 1; raise notice '✓ P9h o membro desativado não lê o ledger de migrações (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P9h ledger_de_migracoes() pelo desativado: %', coalesce(v_err, 'nenhum erro');
  end if;

  -- ================================================================= P10 a sessão só de A contra B (decisão 14)
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  select count(*) filter (where x = v_b), count(*) filter (where x = v_a) into v_n, v_m from public.empresas_do_membro() x;
  if v_n = 0 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P10a empresas_do_membro() do admin de A tem A e não tem B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10a empresas_do_membro() do admin de A: % de B, % de A', v_n, v_m;
  end if;
  select count(*) filter (where x = v_b), count(*) filter (where x = v_a) into v_n, v_m from public.empresas_de_escrita() x;
  if v_n = 0 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P10b empresas_de_escrita() do admin de A tem A e não tem B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10b empresas_de_escrita() do admin de A: % de B, % de A', v_n, v_m;
  end if;
  select count(*) filter (where x = v_b), count(*) filter (where x = v_a) into v_n, v_m from public.empresas_de_admin() x;
  if v_n = 0 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P10c empresas_de_admin() do admin de A tem A e não tem B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10c empresas_de_admin() do admin de A: % de B, % de A', v_n, v_m;
  end if;
  select count(*) filter (where u.empresa_id = v_b), count(*) filter (where u.empresa_id = v_a and u.filial_id = v_fa)
    into v_n, v_m from public.unidades_de_escrita() u;
  if v_n = 0 and v_m = 1 then
    v_ok := v_ok + 1; raise notice '✓ P10d unidades_de_escrita() do admin de A tem a filial de A e nenhuma de B';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10d unidades_de_escrita() do admin de A: % filial(is) de B, % de A', v_n, v_m;
  end if;
  if public.papel_na_empresa(v_b) is null and public.e_dev_na(v_b) is false and public.e_admin_na(v_b) is false then
    v_ok := v_ok + 1; raise notice '✓ P10e o admin de A em B: papel_na_empresa NULL, e_dev_na false, e_admin_na false';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10e o admin de A em B: papel % dev % admin %',
      public.papel_na_empresa(v_b), public.e_dev_na(v_b), public.e_admin_na(v_b);
  end if;
  v_err := null;
  begin perform public.vincular_conta(v_b, k_novo, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  if v_err = '42501|Esta ação é restrita a administradores da empresa.' then
    v_ok := v_ok + 1; raise notice '✓ P10f o admin de A não vincula ninguém em B (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10f vincular_conta em B pelo admin de A: %', coalesce(v_err, 'nenhum erro');
  end if;
  select count(*) into v_n from public.filiais f where f.empresa_id = v_b;
  select count(*) into v_m from public.filiais f where f.empresa_id = v_a;
  if v_n = 0 and v_m >= 1 then
    v_ok := v_ok + 1; raise notice '✓ P10g o admin de A lê as filiais de A (%) e nenhuma de B', v_m;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P10g o admin de A leu % filial(is) de B e % de A', v_n, v_m;
  end if;
  reset role;

  -- passa o placar ao bloco seguinte (o P11, depois do \ir do rollback)
  create temp table pl_placar (ok int, falhas int);
  insert into pl_placar values (v_ok, v_falhas);
end $$;

-- ===================================================================================================================
-- P11 — o estado de EXPANSÃO: o desfaz da contração devolve a guarda da 0153 e tira o CHECK e o gatilho; a plataforma
-- volta a poder ser membro dev. Com a membership plantada, tudo responde IGUAL (o ramo da plataforma vale com e sem ela).
-- ===================================================================================================================
\ir ../rollback/F69B-1-desfaz-contracao.sql

do $$
declare
  k_plat     constant uuid := '00000000-f69b-4000-8000-0000000000a1';
  k_admin_a  constant uuid := '00000000-f69b-4000-8000-0000000000b1';  -- o ÚNICO admin de A
  v_err      text;
  v_err2     text;
  v_bool     boolean;
  v_ok       int;
  v_falhas   int;
  v_a        uuid;
  v_b        uuid;
  v_antes    jsonb;
  v_depois   jsonb;
  v_n        bigint;
begin
  select ok, falhas into v_ok, v_falhas from pl_placar;
  select id into v_a from public.empresas where slug = 'f69b-pl-a';
  select id into v_b from public.empresas where slug = 'f69b-pl-b';

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_antes := jsonb_build_object(
    'papel', jsonb_build_array(public.papel_na_empresa(v_a), public.papel_na_empresa(v_b)),
    'ee', (select count(*) from public.empresas_do_membro()),
    'ew', (select count(*) from public.empresas_de_escrita()),
    'ea', (select count(*) from public.empresas_de_admin()),
    'ue', (select count(*) from public.unidades_de_escrita()),
    'pc', (select count(*) from public.perfis_de_colegas()),
    'pl', public.e_plataforma());
  reset role;
  if (v_antes -> 'papel') = '["dev", "dev"]'::jsonb and (v_antes ->> 'pl') = 'true' and (v_antes ->> 'ee')::int >= 2
     and (v_antes ->> 'ue')::int >= 2 and (v_antes ->> 'pc')::int >= 12 then
    v_ok := v_ok + 1; raise notice '✓ P11a (expansão) a plataforma SEM a membership: dev, e_plataforma, e os conjuntos cheios (%)', v_antes;
  else
    v_falhas := v_falhas + 1; raise warning '✗ P11a (expansão) a plataforma sem a membership mediu %', v_antes;
  end if;

  -- planta a membership dev (o estado de expansão: o ajudante abre a janela e a guarda da 0153 deixa passar)
  perform pg_temp.plantar_cargo(k_plat, 'dev', true, v_a);
  select count(*) into v_n from public.membros m where m.profile_id = k_plat and m.papel = 'dev' and m.empresa_id = v_a and m.ativo;
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ P11b (expansão) a membership dev da plataforma em A existe (o desfaz devolveu a guarda da 0153)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P11b (expansão) a membership dev da plataforma não foi plantada (% linhas)', v_n;
  end if;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_depois := jsonb_build_object(
    'papel', jsonb_build_array(public.papel_na_empresa(v_a), public.papel_na_empresa(v_b)),
    'ee', (select count(*) from public.empresas_do_membro()),
    'ew', (select count(*) from public.empresas_de_escrita()),
    'ea', (select count(*) from public.empresas_de_admin()),
    'ue', (select count(*) from public.unidades_de_escrita()),
    'pc', (select count(*) from public.perfis_de_colegas()),
    'pl', public.e_plataforma());
  reset role;
  if v_depois = v_antes then
    v_ok := v_ok + 1; raise notice '✓ P11c (expansão) papel_na_empresa (A e B), os 4 conjuntos, perfis_de_colegas e e_plataforma respondem IGUAL com e sem a membership';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P11c (expansão) divergência com a membership: antes % depois %', v_antes, v_depois;
  end if;

  -- P11d: a trava do último administrador NÃO conta o dev em membros (só existe no estado de expansão): A tem UM admin
  -- (k_admin_a) e a plataforma com membership 'dev' em A; o dev não é "outro admin", e a RPC recusa rebaixar e desativar
  v_bool := public.existe_outro_admin_ativo(k_admin_a, v_a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.definir_papel_usuario(v_a, k_admin_a, 'operador'); exception when others then v_err := sqlstate || '|' || sqlerrm; end;
  v_err2 := null;
  begin perform public.definir_situacao_na_empresa(v_a, k_admin_a, false); exception when others then v_err2 := sqlstate || '|' || sqlerrm; end;
  reset role;
  select count(*) into v_n from public.membros m where m.profile_id = k_admin_a and m.empresa_id = v_a and m.papel = 'admin' and m.ativo;
  if v_bool is false and v_err like '42501|%último administrador%' and v_err2 like '42501|%último administrador%' and v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ P11d (expansão) com a membership dev da plataforma em A, o dev não conta como outro admin: existe_outro_admin_ativo é false e rebaixar/desativar o único admin é recusado (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ P11d (expansão) o último admin de A com a plataforma dev em membros: existe_outro % ; rebaixar % ; desativar % ; admin ativo %',
      coalesce(v_bool::text, 'NULL'), coalesce(v_err, 'nenhum erro'), coalesce(v_err2, 'nenhum erro'), v_n;
  end if;

  raise notice 'FIM plataforma_sem_membership: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
