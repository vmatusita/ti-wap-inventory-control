-- =====================================================================================================================
-- Roteiro de teste: A REDE DO PILOTO (F73, 0259–0265) — nascer, guardar, restaurar, expurgar e apagar POR EMPRESA
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI, com a empresa de ORIGEM (a legada) e DUAS empresas fictícias que nascem aqui pela ferramenta
-- (Empresa Alfa e Empresa Beta, domínios .test, dados 100% fictícios — regra 2 do CLAUDE.md):
--   G   quem alcança cada ferramenta (o catálogo, por has_function_privilege): as da plataforma só authenticated; as do
--       servidor só service_role; as internas ninguém; os dois registros sem grant nenhum; o bucket sem policy;
--   C   o censo confere com o catálogo (conferir_censo passa) e a impressão do esquema é estável;
--   N   nascer: só a plataforma (42501 para o admin da origem), confirmação = slug (22023), slug repetido (23505); a empresa
--       nasce com UM domínio, UMA filial, o vocabulário PADRÃO do produto (13 motivos, 7 tipos, 5 + 15 termos sem os da WAP,
--       1 prefixo), nenhum apelido, nenhum kit, nenhum membro, a trilha empresa_nascida; o primeiro admin entra pelo
--       vincular_conta de sempre e a lista da plataforma mostra 1 admin ativo; dev nunca;
--   H   o hash por empresa: estável, muda quando uma linha DESTA empresa muda e não muda quando outra empresa muda;
--   S   o snapshot: pedido só da plataforma (motivo por lista fechada), o snapshot traz as 24 tabelas, só linhas da empresa,
--       contagens e hashes que batem, o que NÃO inclui; o registro exige o pedido de uso único da mesma empresa e motivo; a
--       poda dos semanais guarda os N mais novos;
--   R   restaurar: recusa sem o snapshot do estado atual, manifesto de outra empresa, linha de outra empresa e esquema
--       diferente; restaura a empresa com o hash do manifesto, sem mexer no hash das outras; um movimento novo funciona;
--   X   remover: só a plataforma, nunca a de origem, confirmação = slug, recusa membro de outra empresa e a falta do snapshot
--       antes_de_remover com o hash de agora; remove TODA linha da empresa (as 24 tabelas + empresas), devolve as contas sem
--       vínculo, a trilha empresa_removida; e a empresa removida volta inteira do snapshot (o hash do manifesto);
--   E   expurgar: só a plataforma, categoria por lista fechada, um e só um de corte e titular, confirmação = total da prévia;
--       por corte e por titular; a auditoria fica (o evento existe, sem alvo, com o detalhe reduzido ao que as checagens
--       usam) e a trilha só tem contagens; o objeto de backup volta para o servidor remover; nada de outra empresa muda;
--   I   o resumo por empresa: quantas_empresas e idade_dos_snapshots para membro ou plataforma, recusa sem sessão.
-- Tudo dentro de begin; … rollback;.
-- =====================================================================================================================

begin;

-- (o ledger pode estar vazio no CI: uma linha fictícia para a última migração do snapshot)
insert into supabase_migrations.schema_migrations (version, name) values ('99999999999973', 'f73_fixture') on conflict do nothing;

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  k_plat    uuid := gen_random_uuid();
  k_admin_w uuid := gen_random_uuid();
  k_admin_a uuid := gen_random_uuid();
  k_cons_a  uuid := gen_random_uuid();
  k_admin_b uuid := gen_random_uuid();
  v_w   uuid := public.empresa_legada();
  v_a   uuid;
  v_b   uuid;
  v_st  text;
  v_st2 text;
  v_slug_w text;
  v_n   bigint;
  v_m   bigint;
  v_j   jsonb;
  v_snap  jsonb;
  v_snap2 jsonb;
  v_hw0 text;
  v_ha0 text;
  v_ha1 text;
  v_hb0 text;
  v_ped uuid;
  v_sid uuid;
  v_ids uuid[];
  v_pa  jsonb;
  v_r   record;
  v_txt text;
  v_obj uuid;
begin
  -- ---------------------------------------------------------------- as fixtures (como dono)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values (k_plat, 'f73.plataforma@wap.ind.br'), (k_admin_w, 'f73.admin.origem@wap.ind.br')) as x(id, email);
  perform pg_temp.plantar_plataforma(k_plat);
  perform pg_temp.plantar_cargo(k_admin_w, 'admin', true, v_w);
  -- uma linha em cada tabela de negócio da ORIGEM (a régua do "não toca outra empresa")
  perform pg_temp.f65_plantar(v_w, 'f73-w', k_admin_w, 'ZZW');
  v_hw0 := public.hash_da_empresa(v_w) ->> 'hash_empresa';

  -- =================================================================================================================
  -- G — quem alcança cada ferramenta
  -- =================================================================================================================
  select count(*) into v_n
    from (values
      ('public.nascer_empresa(text,text,text,text,smallint,text,text,text,text,text,text)', 'plataforma'),
      ('public.empresas_da_plataforma()', 'plataforma'),
      ('public.pedir_snapshot(uuid,text)', 'plataforma'),
      ('public.remover_empresa(uuid,uuid,text)', 'plataforma'),
      ('public.previa_do_expurgo(uuid,text,timestamptz,text)', 'plataforma'),
      ('public.expurgar_retidos(uuid,text,timestamptz,text,text)', 'plataforma'),
      ('public.idade_dos_snapshots()', 'plataforma'),
      ('public.quantas_empresas()', 'plataforma'),
      ('public.checagens_integridade_resumo()', 'plataforma'),
      ('public.hash_da_empresa(uuid)', 'servidor'),
      ('public.snapshot_da_empresa(uuid)', 'servidor'),
      ('public.empresas_para_snapshot()', 'servidor'),
      ('public.registrar_snapshot(uuid,text,text,text,text,jsonb,bigint,integer,uuid)', 'servidor'),
      ('public.snapshots_para_podar(uuid,integer)', 'servidor'),
      ('public.registrar_poda_de_snapshots(uuid,uuid[])', 'servidor'),
      ('public.restaurar_empresa(uuid,jsonb,jsonb,uuid)', 'servidor'),
      ('public.censo_da_empresa()', 'ninguem'),
      ('public.conferir_censo()', 'ninguem'),
      ('public.impressao_do_esquema_da_empresa()', 'ninguem'),
      ('public.apagar_linhas_da_empresa(uuid)', 'ninguem'),
      ('public.alvos_do_expurgo(uuid,text,timestamptz,text)', 'ninguem'),
      ('public.checagens_integridade_por_empresa()', 'ninguem')
    ) as f (assinatura, quem)
   where has_function_privilege('anon', f.assinatura::regprocedure, 'execute')
      or has_function_privilege('authenticated', f.assinatura::regprocedure, 'execute') <> (f.quem = 'plataforma')
      or has_function_privilege('service_role', f.assinatura::regprocedure, 'execute') <> (f.quem = 'servidor')
      or exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = f.assinatura::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE');
  if pg_temp.assert_zero_de('G1 as seis da plataforma e as três de leitura só para authenticated, as sete do servidor só para service_role, as seis internas para ninguém; anon e PUBLIC em nenhuma', v_n, 22) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) into v_n
    from (values ('public.eventos_plataforma'), ('public.snapshots_empresa')) as t (tabela)
   where has_table_privilege('authenticated', t.tabela, 'select') or has_table_privilege('anon', t.tabela, 'select')
      or not (select c.relrowsecurity from pg_class c where c.oid = t.tabela::regclass)
      or exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = split_part(t.tabela, '.', 2));
  select count(*) into v_m from pg_policies p
   where p.schemaname = 'storage' and (coalesce(p.qual, '') || coalesce(p.with_check, '')) like '%snapshots%';
  if pg_temp.assert_zero_de('G2 os dois registros não têm grant nem policy (RLS ligada) e o bucket snapshots não tem policy: nenhuma sessão os alcança'
       || case when v_n + v_m > 0 then ' — ' || v_n || ' tabelas, ' || v_m || ' policies' else '' end,
       v_n + v_m + (select count(*) from storage.buckets where id = 'snapshots' and public)
       + (1 - (select count(*) from storage.buckets where id = 'snapshots')), 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- C — o censo
  -- =================================================================================================================
  begin
    perform public.conferir_censo();
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate || ' ' || sqlerrm;
  end;
  if pg_temp.assert_zero_de('C1 conferir_censo passa: toda tabela de public com empresa_id está no censo, e o censo não cita tabela que não existe'
       || case when v_st <> 'sem_erro' then ' — ' || v_st else '' end, (v_st <> 'sem_erro')::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('C2 o censo tem 25 tabelas, 24 no snapshot (sessoes_visualizador fora), em ordem 1..25, e a impressão do esquema é um md5 estável',
       (select abs(count(*) - 25) + abs(count(*) filter (where no_snapshot) - 24)
               + count(*) filter (where not no_snapshot and tabela <> 'sessoes_visualizador')
               + (case when array_agg(ordem order by ordem) = array(select generate_series(1, 25)) then 0 else 1 end)
          from public.censo_da_empresa())
       + (public.impressao_do_esquema_da_empresa() !~ '^[0-9a-f]{32}$')::int
       + (public.impressao_do_esquema_da_empresa() <> public.impressao_do_esquema_da_empresa())::int, 30) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- N — nascer
  -- =================================================================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.nascer_empresa('f73-alfa', 'Empresa Alfa', 'alf', '#1e6fd9', 6::smallint, '@f73-alfa.test', null,
                                  'matriz', 'Matriz Alfa', 'Cidade Fictícia', 'f73-alfa');
    v_st := 'sem_erro';
    raise exception 'f73_sentinela';  -- passou sem a recusa: desfaz o que a chamada escreveu e segue para a asserção
  exception when others then if sqlerrm <> 'f73_sentinela' then v_st := sqlstate; end if;
  end;
  reset role;
  if pg_temp.assert_zero_de('N1 o admin da empresa de origem (não a plataforma) não cria empresa (42501)' ||
       case when v_st <> '42501' then ' — ' || v_st else '' end, (v_st <> '42501')::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.nascer_empresa('f73-alfa', 'Empresa Alfa', 'alf', '#1e6fd9', 6::smallint, '@f73-alfa.test', null,
                                  'matriz', 'Matriz Alfa', 'Cidade Fictícia', 'f73-beta');
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  v_a := public.nascer_empresa('f73-alfa', 'Empresa Alfa', 'alf', '#1e6fd9', 6::smallint, '@F73-Alfa.test', null,
                               'matriz', 'Matriz Alfa', 'Cidade Fictícia', 'f73-alfa');
  begin
    perform public.nascer_empresa('f73-alfa', 'Outra Alfa', 'OUT', null, null, '@f73-outra.test', null,
                                  'matriz', 'Matriz', null, 'f73-alfa');
    v_txt := 'sem_erro';
  exception when others then v_txt := sqlstate;
  end;
  v_b := public.nascer_empresa('f73-beta', 'Empresa Beta', 'BET', null, null, '@f73-beta.test', 'ZZB',
                               'sede', 'Sede Beta', null, 'f73-beta');
  reset role;
  if pg_temp.assert_zero_de('N2 a plataforma: confirmação diferente do slug recusa (22023), slug repetido recusa (23505)' ||
       case when v_st <> '22023' or v_txt <> '23505' then ' — ' || v_st || ' / ' || v_txt else '' end,
       (v_st <> '22023')::int + (v_txt <> '23505')::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select (select count(*) from public.empresas e where e.id = v_a and e.slug = 'f73-alfa' and e.sigla = 'ALF'
            and e.cor_acento = '#1e6fd9' and e.patrimonio_digitos = 6)
       + (select count(*) from public.empresas e where e.id = v_b and e.sigla = 'BET' and e.cor_acento is null
            and e.patrimonio_digitos = 7)
       + (select count(*) from public.empresa_dominios d where d.empresa_id = v_a and d.dominio = '@f73-alfa.test')
       + (select count(*) from public.filiais f where f.empresa_id = v_a and f.slug = 'matriz')
       + (select count(*) from public.import_prefixos_patrimonio p where p.empresa_id = v_a and p.prefixo = 'ALF')
       + (select count(*) from public.import_prefixos_patrimonio p where p.empresa_id = v_b and p.prefixo = 'ZZB')
    into v_n;
  select (select abs(count(*) - 13) from public.motivos where empresa_id = v_a)
       + (select abs(count(*) - 7) from public.tipos_item where empresa_id = v_a)
       + (select abs(count(*) - 5) from public.import_termos_categoria where empresa_id = v_a)
       + (select abs(count(*) - 15) from public.import_termos_estado where empresa_id = v_a)
       + (select count(*) from public.import_termos_estado where empresa_id = v_a and termo ilike '%wap%')
       + (select count(*) from public.unidades_apelidos where empresa_id = v_a)
       + (select count(*) from public.kits_modelos where empresa_id = v_a)
       + (select count(*) from public.membros where empresa_id = v_a)
       + (select count(*) from public.itens where empresa_id = v_a)
       + (select abs(count(*) - 1) from public.empresa_dominios where empresa_id = v_a)
       + (select abs(count(*) - 1) from public.filiais where empresa_id = v_a)
       + (select abs(count(*) - 1) from public.eventos_admin
           where empresa_id = v_a and acao = 'empresa_nascida' and autor = k_plat and (detalhe ->> 'motivos')::int = 13)
    into v_m;
  if pg_temp.assert_zero_de('N3 a empresa nasce com a sigla em maiúsculas, a cor, a régua, UM domínio (minúsculo), UMA filial, o vocabulário padrão do produto (13 motivos, 7 tipos, 5 + 15 termos sem os da WAP, 1 prefixo — a sigla ou o informado), nenhum apelido, kit, item nem membro, e a trilha empresa_nascida da plataforma' ||
       case when v_n <> 6 or v_m <> 0 then ' — achados ' || v_n || '/6, divergências ' || v_m else '' end,
       (6 - v_n) + v_m, 6 + 12) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o primeiro admin: a conta do domínio da empresa nova, vinculada pelo convite de sempre
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values (k_admin_a, 'f73.admin@f73-alfa.test'), (k_cons_a, 'f73.consulta@f73-alfa.test'),
                 (k_admin_b, 'f73.admin@f73-beta.test')) as x(id, email);
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select (select count(*) from public.empresas_da_plataforma() e where e.empresa_id = v_a and e.admins_ativos = 0 and not e.origem)
    into v_n;
  perform public.vincular_conta(v_a, k_admin_a, 'admin', array[]::smallint[]);
  perform public.vincular_conta(v_b, k_admin_b, 'admin', array[]::smallint[]);
  begin
    perform public.vincular_conta(v_a, k_cons_a, 'dev', array[]::smallint[]);
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  select v_n + (select count(*) from public.empresas_da_plataforma() e where e.empresa_id = v_a and e.admins_ativos = 1)
       + (select count(*) from public.empresas_da_plataforma() e where e.empresa_id = v_w and e.origem)
    into v_n;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.empresas_da_plataforma();
    v_txt := 'sem_erro';
  exception when others then v_txt := sqlstate;
  end;
  reset role;
  if pg_temp.assert_zero_de('N4 o primeiro admin entra pelo vincular_conta (a lista da plataforma: 0 admin antes, 1 admin ativo depois, a de origem marcada); dev nunca se concede (42501); só a plataforma lista as empresas (42501 para o admin da origem)' ||
       case when v_n <> 3 or v_st <> '42501' or v_txt <> '42501' then ' — lista ' || v_n || '/3, dev ' || v_st || ', admin ' || v_txt else '' end,
       (3 - v_n) + (v_st <> '42501')::int + (v_txt <> '42501')::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  perform pg_temp.plantar_cargo(k_cons_a, 'consulta', true, v_a);

  -- uma linha em cada tabela de negócio da Alfa (autor = o admin dela)
  v_pa := pg_temp.f65_plantar(v_a, 'f73-a', k_admin_a, 'ZZA');

  -- =================================================================================================================
  -- H — o hash por empresa
  -- =================================================================================================================
  v_ha0 := public.hash_da_empresa(v_a) ->> 'hash_empresa';
  v_hb0 := public.hash_da_empresa(v_b) ->> 'hash_empresa';
  insert into public.colaboradores (nome, filial_id, criado_por, empresa_id)
  values ('Fulano Hash Beta', (select id from public.filiais where empresa_id = v_b limit 1), k_admin_b, v_b);
  v_ha1 := public.hash_da_empresa(v_a) ->> 'hash_empresa';
  if pg_temp.assert_zero_de('H1 o hash da empresa é estável (32 hex), não muda quando OUTRA empresa muda, e muda quando uma linha DELA muda; o da origem não mudou com nada disso' ||
       case when v_ha0 <> v_ha1 or v_hb0 = (public.hash_da_empresa(v_b) ->> 'hash_empresa') then ' — alfa ' || v_ha0 || '/' || v_ha1 else '' end,
       (v_ha0 !~ '^[0-9a-f]{32}$')::int + (v_ha0 <> v_ha1)::int
       + (v_hb0 = (public.hash_da_empresa(v_b) ->> 'hash_empresa'))::int
       + (v_hw0 <> (public.hash_da_empresa(v_w) ->> 'hash_empresa'))::int
       + (v_ha0 = v_hb0)::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- S — o snapshot
  -- =================================================================================================================
  v_snap := public.snapshot_da_empresa(v_a);
  select count(*) into v_n
    from public.censo_da_empresa() c
   where c.no_snapshot
     and (jsonb_typeof(v_snap -> 'tabelas' -> c.tabela) is distinct from 'array'
          or jsonb_array_length(v_snap -> 'tabelas' -> c.tabela) <> (v_snap -> 'contagens' ->> c.tabela)::int
          or (v_snap -> 'hashes' ->> c.tabela) is distinct from (public.hash_da_empresa(v_a) -> 'tabelas' -> c.tabela ->> 'hash'));
  select count(*) into v_m
    from jsonb_each(v_snap -> 'tabelas') t cross join lateral jsonb_array_elements(t.value) r
   where (t.key = 'empresas' and r.value ->> 'id' <> v_a::text) or (t.key <> 'empresas' and r.value ->> 'empresa_id' <> v_a::text);
  if pg_temp.assert_zero_de('S1 o snapshot traz as 24 tabelas do censo (sem sessoes_visualizador), só linhas DESTA empresa, a contagem e o hash de cada tabela batem com hash_da_empresa, o hash da empresa e a impressão do esquema, e declara o que não inclui' ||
       case when v_n + v_m > 0 then ' — tabelas ruins ' || v_n || ', linhas de fora ' || v_m else '' end,
       v_n + v_m
       + ((select count(*) from jsonb_object_keys(v_snap -> 'tabelas')) <> 24)::int
       + (v_snap -> 'tabelas' ? 'sessoes_visualizador')::int
       + ((v_snap ->> 'hash_empresa') is distinct from v_ha0)::int
       + ((v_snap ->> 'impressao_esquema') is distinct from public.impressao_do_esquema_da_empresa())::int
       + ((select count(*) from jsonb_array_elements(v_snap -> 'nao_incluido') x
           where x ->> 'tabela' in ('sessoes_visualizador', 'auth.users', 'profiles')) <> 3)::int
       + ((v_snap -> 'contagens' ->> 'ativos')::int <> 1)::int
       + ((v_snap ->> 'empresa') is distinct from v_a::text)::int
       + (jsonb_typeof(v_snap -> 'docx') is distinct from 'array')::int, 24 + 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o pedido: só a plataforma, motivo por lista fechada
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.pedir_snapshot(v_a, 'sob_demanda');
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.pedir_snapshot(v_a, 'semanal');
    v_txt := 'sem_erro';
  exception when others then v_txt := sqlstate;
  end;
  v_ped := public.pedir_snapshot(v_a, 'sob_demanda');
  reset role;
  if pg_temp.assert_zero_de('S2 o pedido de snapshot é só da plataforma (42501 para o admin da origem), o motivo é sob_demanda ou antes_de_remover (semanal recusa, 22023), e fica na trilha da plataforma' ||
       case when v_st <> '42501' or v_txt <> '22023' then ' — ' || v_st || ' / ' || v_txt else '' end,
       (v_st <> '42501')::int + (v_txt <> '22023')::int
       + (1 - (select count(*) from public.eventos_plataforma e
                where e.id = v_ped and e.acao = 'snapshot_pedido' and e.autor = k_plat and e.empresa_ref = v_a))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o registro (como o servidor): pedido de uso único, da mesma empresa e motivo
  v_sid := public.registrar_snapshot(v_a, 'sob_demanda', 'empresa-' || v_a || '/20261211T100000Z-sob_demanda', v_ha0,
                                     v_snap ->> 'impressao_esquema', v_snap -> 'contagens', 1000, 1, v_ped);
  begin
    perform public.registrar_snapshot(v_a, 'sob_demanda', 'empresa-' || v_a || '/20261211T100001Z-sob_demanda', v_ha0,
                                      v_snap ->> 'impressao_esquema', v_snap -> 'contagens', 1000, 1, v_ped);
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  begin
    perform public.registrar_snapshot(v_a, 'semanal', 'empresa-' || v_b || '/20261211T100002Z-semanal', v_ha0,
                                      v_snap ->> 'impressao_esquema', v_snap -> 'contagens', 1000, 1, null);
    v_txt := 'sem_erro';
  exception when others then v_txt := sqlstate;
  end;
  if pg_temp.assert_zero_de('S3 o registro do snapshot sob demanda usa o pedido UMA vez (o segundo uso recusa, 42501), o caminho é da própria empresa (o de outra recusa, 22023), o autor vem do pedido, e a trilha snapshot_gerado fica na plataforma' ||
       case when v_st <> '42501' or v_txt <> '22023' then ' — ' || v_st || ' / ' || v_txt else '' end,
       (v_st <> '42501')::int + (v_txt <> '22023')::int
       + (1 - (select count(*) from public.snapshots_empresa s where s.id = v_sid and s.criado_por = k_plat and s.pedido = v_ped))::int
       + (1 - least(1, (select count(*) from public.eventos_plataforma e where e.acao = 'snapshot_gerado' and e.empresa_ref = v_a)))::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- a poda: três semanais, guardar dois
  perform public.registrar_snapshot(v_a, 'semanal', 'empresa-' || v_a || '/2026120' || n || 'T030000Z-semanal', v_ha0,
                                    v_snap ->> 'impressao_esquema', v_snap -> 'contagens', 1000, 1, null)
     from generate_series(1, 3) n;
  update public.snapshots_empresa s set criado_em = now() - (interval '1 day' * (10 - substring(s.caminho from '/2026120(\d)')::int))
   where s.empresa_ref = v_a and s.motivo = 'semanal';
  select array_agg(p.snapshot_id) into v_ids from public.snapshots_para_podar(v_a, 2) p;
  perform public.registrar_poda_de_snapshots(v_a, v_ids);
  if pg_temp.assert_zero_de('S4 a poda dos semanais guarda os N mais novos: de três, com N = 2, sai o mais velho (o registro e a trilha snapshots_podados); o sob demanda fica' ||
       case when coalesce(cardinality(v_ids), 0) <> 1 then ' — para podar ' || coalesce(cardinality(v_ids), 0) else '' end,
       (coalesce(cardinality(v_ids), 0) <> 1)::int
       + ((select count(*) from public.snapshots_empresa s where s.empresa_ref = v_a and s.motivo = 'semanal') <> 2)::int
       + ((select count(*) from public.snapshots_empresa s where s.empresa_ref = v_a and s.caminho like '%/20261201T%') <> 0)::int
       + ((select count(*) from public.snapshots_empresa s where s.id = v_sid) <> 1)::int
       + ((select count(*) from public.eventos_plataforma e where e.acao = 'snapshots_podados' and e.empresa_ref = v_a) <> 1)::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- R — restaurar (como o servidor)
  -- =================================================================================================================
  -- o dano: uma anotação a mais e um colaborador a menos na Alfa
  insert into public.anotacoes (ativo_id, texto, criado_por, empresa_id)
  values ((v_pa ->> 'ativos')::uuid, 'anotação do dano fictício', k_admin_a, v_a);
  begin
    perform public.restaurar_empresa(v_a, v_snap -> 'tabelas', v_snap - 'tabelas', null);
    v_st := 'sem_erro';
    raise exception 'f73_sentinela';  -- restaurou sem a recusa: desfaz e segue para a asserção
  exception when others then if sqlerrm <> 'f73_sentinela' then v_st := sqlstate || ' ' || left(sqlerrm, 40); end if;
  end;
  begin
    perform public.restaurar_empresa(v_b, v_snap -> 'tabelas', v_snap - 'tabelas', null);
    v_txt := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_txt := sqlstate; end if;
  end;
  v_j := v_snap -> 'tabelas';
  v_j := jsonb_set(v_j, '{anotacoes}', (v_j -> 'anotacoes') || jsonb_build_array(
           (v_j -> 'anotacoes' -> 0) || jsonb_build_object('id', gen_random_uuid(), 'empresa_id', v_w)));
  -- a linha de outra empresa recusa ANTES da falta do snapshot do estado atual (os dois são 42501: a mensagem distingue)
  v_n := 0;
  begin
    perform public.restaurar_empresa(v_a, v_j, v_snap - 'tabelas', null);
    raise exception 'f73_sentinela';
  exception when others then
    v_n := case when sqlstate = '42501' and sqlerrm like 'F73_RESTAURA: o arquivo tem linha de outra empresa%' then 1 else 0 end;
  end;
  v_m := 0;
  begin
    perform public.restaurar_empresa(v_a, v_snap -> 'tabelas', jsonb_set(v_snap - 'tabelas', '{impressao_esquema}', '"0"'), null);
    raise exception 'f73_sentinela';
  exception when others then v_m := case when sqlstate = '55000' and sqlerrm like 'F73_ESQUEMA%' then 1 else 0 end;
  end;
  if pg_temp.assert_zero_de('R1 restaurar recusa: sem o snapshot do estado atual (42501), manifesto de outra empresa (22023), arquivo com linha de outra empresa (42501) e esquema diferente (F73_ESQUEMA, 55000)' ||
       case when v_st not like '42501 F73_RESTAURA: falta o snapshot%' or v_txt <> '22023' or v_n <> 1 or v_m <> 1
            then ' — ' || v_st || ' / ' || v_txt || ' / ' || v_n || ' / ' || v_m else '' end,
       (v_st not like '42501 F73_RESTAURA: falta o snapshot%')::int + (v_txt <> '22023')::int + (1 - v_n) + (1 - v_m), 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o snapshot do estado atual (antes_de_restaurar, do restaurador) e a restauração
  v_ha1 := public.hash_da_empresa(v_a) ->> 'hash_empresa';
  v_sid := public.registrar_snapshot(v_a, 'antes_de_restaurar', 'empresa-' || v_a || '/20261211T110000Z-antes_de_restaurar', v_ha1,
                                     v_snap ->> 'impressao_esquema', v_snap -> 'contagens', 1000, 1, null);
  v_hb0 := public.hash_da_empresa(v_b) ->> 'hash_empresa';
  v_j := public.restaurar_empresa(v_a, v_snap -> 'tabelas', v_snap - 'tabelas', v_sid);
  if pg_temp.assert_zero_de('R2 com o snapshot do estado atual, a empresa volta ao snapshot: o hash dela é o do manifesto (as 24 tabelas iguais, nada pulado), a anotação do dano saiu, e o hash da origem e o da Beta não mudaram' ||
       case when (public.hash_da_empresa(v_a) ->> 'hash_empresa') <> v_ha0 then ' — ' || v_j::text else '' end,
       ((public.hash_da_empresa(v_a) ->> 'hash_empresa') <> v_ha0)::int
       + ((v_j ->> 'hash_empresa') <> (v_j ->> 'hash_manifesto'))::int
       + ((v_j ->> 'tabelas_iguais')::int <> 24)::int
       + (jsonb_array_length(v_j -> 'tabelas_divergentes') <> 0)::int
       + ((select count(*) from public.anotacoes where empresa_id = v_a and texto = 'anotação do dano fictício') <> 0)::int
       + ((public.hash_da_empresa(v_w) ->> 'hash_empresa') <> v_hw0)::int
       + ((public.hash_da_empresa(v_b) ->> 'hash_empresa') <> v_hb0)::int
       + ((select count(*) from public.eventos_plataforma e where e.acao = 'empresa_restaurada' and e.empresa_ref = v_a) <> 1)::int, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- depois da restauração, a vida segue: um ativo novo com a compra dele (os gatilhos de volta) e uma filial nova
  begin
    insert into public.filiais (nome, slug, empresa_id) values ('Filial Pós-Restauração', 'pos-restauracao', v_a)
    returning id into v_n;
    insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
    values (null, 'F73POSREST', 'notebook', v_n::smallint, 'cadastro', v_a) returning id into v_obj;
    insert into public.movimentacoes (ativo_id, tipo, data, filial_id, criado_por, empresa_id)
    values (v_obj, 'compra', current_date, v_n::smallint, k_admin_a, v_a);
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate || ' ' || sqlerrm;
  end;
  if pg_temp.assert_zero_de('R3 depois da restauração uma filial nova (a sequência à frente) e um movimento novo (o gatilho da máquina de estados religado) funcionam' ||
       case when v_st <> 'sem_erro' then ' — ' || v_st else '' end,
       (v_st <> 'sem_erro')::int
       + ((select count(*) from public.ativos where id = v_obj and status is not null) <> 1)::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- X — remover
  -- =================================================================================================================
  v_ha1 := public.hash_da_empresa(v_a) ->> 'hash_empresa';
  v_snap2 := public.snapshot_da_empresa(v_a);
  -- o slug da origem lido como o dono: sob `authenticated` o CI não tem grant de tabela (a recusa viria do privilégio, não da função)
  select e.slug into v_slug_w from public.empresas e where e.id = v_w;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.remover_empresa(v_a, null, 'f73-alfa');
    v_st := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_st := sqlstate || ' ' || left(sqlerrm, 40); end if;
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.remover_empresa(v_w, null, v_slug_w);
    v_txt := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_txt := sqlstate || ' ' || left(sqlerrm, 40); end if;
  end;
  begin
    perform public.remover_empresa(v_a, null, 'f73-beta');
    v_n := 0;
  exception when others then v_n := case when sqlstate = '22023' then 1 else 0 end;
  end;
  begin
    perform public.remover_empresa(v_a, null, 'f73-alfa');
    v_m := 0;
  exception when others then v_m := case when sqlstate = '42501' and sqlerrm like 'Falta o snapshot%' then 1 else 0 end;
  end;
  reset role;
  if pg_temp.assert_zero_de('X1 remover recusa: quem não é a plataforma (42501), a empresa de origem (42501), confirmação diferente do slug (22023), e a falta do snapshot antes_de_remover (42501)' ||
       case when v_st not like '42501 Só a plataforma%' or v_txt not like '42501 A empresa de origem%' or v_n <> 1 or v_m <> 1
            then ' — ' || v_st || ' / ' || v_txt || ' / ' || v_n || ' / ' || v_m else '' end,
       (v_st not like '42501 Só a plataforma%')::int + (v_txt not like '42501 A empresa de origem%')::int + (1 - v_n) + (1 - v_m), 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- membro também de outra empresa: recusa (ele perderia só o vínculo, sem aviso)
  perform pg_temp.plantar_cargo(k_admin_w, 'consulta', true, v_a);
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ped := public.pedir_snapshot(v_a, 'antes_de_remover');
  reset role;
  v_sid := public.registrar_snapshot(v_a, 'antes_de_remover', 'empresa-' || v_a || '/20261211T120000Z-antes_de_remover',
                                     public.hash_da_empresa(v_a) ->> 'hash_empresa', v_snap2 ->> 'impressao_esquema',
                                     v_snap2 -> 'contagens', 1000, 1, v_ped);
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.remover_empresa(v_a, v_sid, 'f73-alfa');
    v_st := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_st := sqlstate || ' ' || left(sqlerrm, 40); end if;
  end;
  reset role;
  delete from public.membros where empresa_id = v_a and profile_id = k_admin_w;
  -- o snapshot agora é de um estado VELHO (a membership saiu): recusa de novo
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.remover_empresa(v_a, v_sid, 'f73-alfa');
    v_txt := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_txt := sqlstate || ' ' || left(sqlerrm, 40); end if;
  end;
  reset role;
  if pg_temp.assert_zero_de('X2 remover recusa membro que também é de outra empresa (42501) e o snapshot antes_de_remover cujo hash não é mais o de agora (42501)' ||
       case when v_st not like '42501 Esta empresa tem%' or v_txt not like '42501 Falta o snapshot%' then ' — ' || v_st || ' / ' || v_txt else '' end,
       (v_st not like '42501 Esta empresa tem%')::int + (v_txt not like '42501 Falta o snapshot%')::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o caminho certo: snapshot imediatamente antes (o hash de agora) e a remoção
  v_snap2 := public.snapshot_da_empresa(v_a);
  insert into storage.objects (bucket_id, name, created_at)
  values ('backups-import', public.prefixo_backup_import(v_a, (v_pa ->> 'filiais')::smallint) || 'f73-remocao.json', now());
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_ped := public.pedir_snapshot(v_a, 'antes_de_remover');
  reset role;
  v_sid := public.registrar_snapshot(v_a, 'antes_de_remover', 'empresa-' || v_a || '/20261211T120500Z-antes_de_remover',
                                     v_snap2 ->> 'hash_empresa', v_snap2 ->> 'impressao_esquema', v_snap2 -> 'contagens', 1000, 1, v_ped);
  v_hb0 := public.hash_da_empresa(v_b) ->> 'hash_empresa';
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_j := public.remover_empresa(v_a, v_sid, 'f73-alfa');
  reset role;
  v_n := 0;
  for v_r in select c.tabela from public.censo_da_empresa() c where c.tabela <> 'empresas' loop
    execute format('select count(*) from public.%I where empresa_id = $1', v_r.tabela) into v_m using v_a;
    v_n := v_n + v_m;
  end loop;
  if pg_temp.assert_zero_de('X3 com o snapshot imediatamente antes, a plataforma remove a empresa: nenhuma linha dela nas 24 tabelas nem em empresas, os objetos dela (o .docx do termo e o backup) voltam para o servidor remover, as duas contas dela ficam sem vínculo, a trilha empresa_removida; a origem e a Beta intactas' ||
       case when v_n <> 0 then ' — linhas que sobraram ' || v_n else '' end || case when v_j is not null then ' · ' || left(v_j::text, 300) else '' end,
       v_n
       + ((select count(*) from public.empresas where id = v_a) <> 0)::int
       + (jsonb_array_length(v_j -> 'objetos_backups') <> 1)::int
       + (not (v_j -> 'contas_sem_vinculo' @> to_jsonb(array[k_admin_a::text, k_cons_a::text])))::int
       + ((select count(*) from public.eventos_plataforma e where e.acao = 'empresa_removida' and e.empresa_ref = v_a) <> 1)::int
       + ((public.hash_da_empresa(v_w) ->> 'hash_empresa') <> v_hw0)::int
       + ((public.hash_da_empresa(v_b) ->> 'hash_empresa') <> v_hb0)::int, 7) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- a empresa removida volta inteira do snapshot de antes da remoção (ela não existe: sem snapshot do estado atual)
  v_j := public.restaurar_empresa(v_a, v_snap2 -> 'tabelas', v_snap2 - 'tabelas', null);
  if pg_temp.assert_zero_de('X4 a empresa removida volta inteira do snapshot antes_de_remover: o hash é o do manifesto e o da origem não mudou' ||
       case when (public.hash_da_empresa(v_a) ->> 'hash_empresa') is distinct from (v_snap2 ->> 'hash_empresa') then ' — ' || v_j::text else '' end,
       ((public.hash_da_empresa(v_a) ->> 'hash_empresa') is distinct from (v_snap2 ->> 'hash_empresa'))::int
       + ((v_j ->> 'existia')::boolean)::int
       + ((public.hash_da_empresa(v_w) ->> 'hash_empresa') <> v_hw0)::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- E — expurgar (na Beta; a Alfa e a origem são a régua do "nada de outra empresa muda")
  -- =================================================================================================================
  v_ha1 := public.hash_da_empresa(v_a) ->> 'hash_empresa';
  insert into public.import_logs (filial_id, modo, arquivo_hash, total_linhas, ativos_criados, movs_apagadas, anotacoes_apagadas,
                                  termos_apagados, backup_path, correcoes, criado_por, empresa_id, created_at)
  select f.id, 'substituir', 'f73-expurgo-' || n, 0, 0, 0, 0, 0, 'f73/expurgo-' || n, '[{"linha": 2, "nome": "Fulano Expurgavel"}]'::jsonb,
         k_admin_b, v_b, now() - (interval '400 days' * (2 - n))
    from public.filiais f, generate_series(1, 2) n where f.empresa_id = v_b;
  insert into public.eventos_admin (autor, acao, alvo, detalhe, empresa_id) values
    (k_admin_b, 'f73_evento_com_titular', 'Beltrano Expurgavel',
     jsonb_build_object('nome', 'Beltrano Expurgavel', 'backup_path', 'reset/f73', 'ativo_id', gen_random_uuid()), v_b),
    (k_admin_b, 'f73_evento_sem_titular', 'Outro', jsonb_build_object('nome', 'Outro'), v_b);
  insert into public.relatorios_gerados (periodo_de, periodo_ate, filial_id, dados, gerado_por, empresa_id, gerado_em)
  select current_date - 30, current_date - 1, f.id, '{"x": 1}', k_admin_b, v_b, now() - interval '800 days'
    from public.filiais f where f.empresa_id = v_b;
  insert into storage.objects (bucket_id, name, created_at)
  values ('backups-import', public.prefixo_backup_import(v_b, (select id from public.filiais where empresa_id = v_b limit 1)::smallint)
                            || 'f73-velho.json', now() - interval '500 days');

  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.previa_do_expurgo(v_b, 'import_correcoes', now() - interval '1 year', null);
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  begin
    perform public.expurgar_retidos(v_b, 'import_correcoes', now() - interval '1 year', null, '1');
    v_st2 := 'sem_erro';
    raise exception 'f73_sentinela';
  exception when others then if sqlerrm <> 'f73_sentinela' then v_st2 := sqlstate; end if;
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_txt := '';
  for v_r in
    select * from (values
      (1, v_b, 'import_logs', now(), null::text), (2, v_b, 'import_correcoes', now(), 'Fulano'),
      (3, v_b, 'import_correcoes', null::timestamptz, 'Fu'), (4, v_b, 'backups_import', null::timestamptz, 'Fulano'),
      (5, v_b, 'backups_migration', now(), null::text), (6, v_b, 'import_correcoes', null::timestamptz, null::text)
    ) as c (i, empresa, categoria, ate, titular) order by c.i
  loop
    begin
      perform public.previa_do_expurgo(v_r.empresa, v_r.categoria, v_r.ate, v_r.titular);
      v_txt := v_txt || ',sem_erro';
    exception when others then v_txt := v_txt || ',' || sqlstate;
    end;
  end loop;
  v_txt := substr(v_txt, 2);
  v_j := public.previa_do_expurgo(v_b, 'import_correcoes', now() - interval '1 year', null);
  begin
    perform public.expurgar_retidos(v_b, 'import_correcoes', now() - interval '1 year', null, '2');
    v_n := 0;
  exception when others then v_n := case when sqlstate = '22023' then 1 else 0 end;
  end;
  perform public.expurgar_retidos(v_b, 'import_correcoes', now() - interval '1 year', null, (v_j ->> 'total'));
  reset role;
  if pg_temp.assert_zero_de('E1 o expurgo é só da plataforma (42501), a categoria é lista fechada, corte E titular juntos recusam, titular curto recusa, titular em backup de arquivo recusa, backups_migration com empresa recusa, nem corte nem titular recusa (22023 cada); a confirmação é o total da prévia (22023 fora dele)' ||
       case when v_st <> '42501' or v_st2 <> '42501' or v_txt <> '22023,22023,22023,22023,22023,22023' or v_n <> 1
            then ' — ' || v_st || ' / ' || v_st2 || ' / ' || v_txt || ' / ' || v_n else '' end,
       (v_st <> '42501')::int + (v_st2 <> '42501')::int + (v_txt <> '22023,22023,22023,22023,22023,22023')::int + (1 - v_n), 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('E2 por corte (import_correcoes, mais de um ano): a prévia conta só o log velho, o expurgo zera as correções DELE (o novo fica com as dele) e a trilha retencao_expurgada da empresa tem só contagens e o modo, nunca um nome' ||
       case when (v_j ->> 'linhas')::int <> 1 then ' — prévia ' || v_j::text else '' end,
       ((v_j ->> 'linhas')::int <> 1)::int
       + ((select count(*) from public.import_logs where empresa_id = v_b and arquivo_hash like 'f73-expurgo-%' and correcoes = '[]'::jsonb) <> 1)::int
       + ((select count(*) from public.import_logs where empresa_id = v_b and arquivo_hash = 'f73-expurgo-2' and correcoes <> '[]'::jsonb) <> 1)::int
       + ((select count(*) from public.eventos_admin e where e.empresa_id = v_b and e.acao = 'retencao_expurgada'
             and e.detalhe ->> 'categoria' = 'import_correcoes' and e.detalhe ->> 'modo' = 'data' and e.detalhe::text not ilike '%fulano%') <> 1)::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- por titular: o evento fica (quem, quando, o quê), sem alvo, com o detalhe reduzido ao que as checagens usam
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_j := public.previa_do_expurgo(v_b, 'eventos_detalhe', null, 'beltrano expurgavel');
  perform public.expurgar_retidos(v_b, 'eventos_detalhe', null, 'beltrano expurgavel', (v_j ->> 'total'));
  reset role;
  if pg_temp.assert_zero_de('E3 por titular (eventos_detalhe): só o evento que cita o titular; ele FICA (autor, quando, ação), sem alvo, o detalhe só com backup_path, ativo_id e expurgado_em; o outro evento intacto; a trilha sem o nome' ||
       case when (v_j ->> 'linhas')::int <> 1 then ' — prévia ' || v_j::text else '' end,
       ((v_j ->> 'linhas')::int <> 1)::int
       + ((select count(*) from public.eventos_admin e where e.empresa_id = v_b and e.acao = 'f73_evento_com_titular'
             and e.autor = k_admin_b and e.alvo is null and e.detalhe ? 'expurgado_em' and e.detalhe ? 'backup_path'
             and e.detalhe ? 'ativo_id' and not e.detalhe ? 'nome') <> 1)::int
       + ((select count(*) from public.eventos_admin e where e.empresa_id = v_b and e.acao = 'f73_evento_sem_titular'
             and e.alvo = 'Outro' and e.detalhe ->> 'nome' = 'Outro') <> 1)::int
       + ((select count(*) from public.eventos_admin e where e.empresa_id = v_b and e.acao = 'retencao_expurgada'
             and e.detalhe ->> 'modo' = 'titular' and e.detalhe::text not ilike '%beltrano%') <> 1)::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- relatórios velhos e o backup de arquivo velho
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_j := public.previa_do_expurgo(v_b, 'relatorios_dados', now() - interval '2 years', null);
  perform public.expurgar_retidos(v_b, 'relatorios_dados', now() - interval '2 years', null, (v_j ->> 'total'));
  v_j := public.previa_do_expurgo(v_b, 'backups_import', now() - interval '1 year', null);
  v_snap := public.expurgar_retidos(v_b, 'backups_import', now() - interval '1 year', null, (v_j ->> 'total'));
  reset role;
  if pg_temp.assert_zero_de('E4 o relatório gerado velho sai; o backup de arquivo velho da empresa volta para o servidor remover (o banco não apaga objeto); nada da Alfa nem da origem mudou' ||
       case when (v_j ->> 'objetos')::int <> 1 then ' — ' || v_j::text || ' / ' || v_snap::text else '' end,
       ((select count(*) from public.relatorios_gerados where empresa_id = v_b and dados = '{"x": 1}'::jsonb) <> 0)::int
       + ((v_j ->> 'objetos')::int <> 1)::int
       + (jsonb_array_length(v_snap -> 'objetos') <> 1)::int
       + ((v_snap -> 'objetos' ->> 0) not like 'import/empresa-' || v_b || '/%f73-velho.json')::int
       + ((public.hash_da_empresa(v_a) ->> 'hash_empresa') <> v_ha1)::int
       + ((public.hash_da_empresa(v_w) ->> 'hash_empresa') <> v_hw0)::int, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =================================================================================================================
  -- I — o que o alarme e o canário leem
  -- =================================================================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', k_cons_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_n := public.quantas_empresas();
  select count(*) into v_m from public.idade_dos_snapshots();
  reset role;
  set local role anon;
  begin
    perform public.quantas_empresas();
    v_st := 'sem_erro';
  exception when others then v_st := sqlstate;
  end;
  reset role;
  if pg_temp.assert_zero_de('I1 o membro ativo lê quantas empresas o sistema tem e a idade do último snapshot de cada uma (uma linha por empresa, só a data); anon não alcança (42501)' ||
       case when v_n <> (select count(*) from public.empresas) or v_m <> v_n or v_st <> '42501' then ' — ' || v_n || ' / ' || v_m || ' / ' || v_st else '' end,
       (v_n <> (select count(*) from public.empresas))::int + (v_m <> v_n)::int + (v_st <> '42501')::int
       + ((select count(*) from information_schema.routines r join information_schema.parameters p
             on p.specific_name = r.specific_name and p.parameter_mode = 'OUT'
           where r.routine_schema = 'public' and r.routine_name = 'idade_dos_snapshots') <> 1)::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f73_rede: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
