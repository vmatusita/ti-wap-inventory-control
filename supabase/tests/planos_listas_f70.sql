-- =====================================================================================================================
-- planos_listas_f70.sql — F70 (0232): os cinco índices de lista liderados pela empresa SERVEM à ordem da lista
-- (PLAN-F70 §4.1, §5 trava nova 7, decisão 9; a mutação `indice-lista-ordem-trocada`, decisão 16).
-- =====================================================================================================================
-- O MÉTODO (escrito antes de medir, PLAN §4.1). Nas tabelas pequenas o planner escolhe Sort sobre Seq Scan mesmo com um
-- índice que casa com a ordem; por isso a fixture é de VOLUME, declarada: 3000 linhas por empresa (duas empresas fictícias,
-- Alfa e Beta) em CADA uma das cinco tabelas (movimentacoes, ativos, lancamentos_item, eventos_admin, import_logs), numa
-- transação desfeita (rollback). Os gatilhos de usuário das cinco tabelas (a máquina de estados, a guarda do acervo, a
-- guarda de empresa) saem do caminho SÓ para a carga em massa, dentro da transação; as FKs compostas seguem valendo.
--   · `analyze` das cinco, depois da fixture;
--   · EXPLAIN (como `authenticated`, com a conta da plataforma) das cinco consultas de lista com `where empresa_id = <Alfa>`
--     e a ordem da lista, na página da lista (limit);
--   · cada plano é assertado pelo NOME do índice novo e reprovado se tiver nó `Sort` ou `Incremental Sort`. Só "sem Sort"
--     não basta: o índice antigo movimentacoes_data_ordem_idx também dá plano sem Sort e mascararia um índice novo com a
--     ordem trocada;
--   · `enable_seqscan = off` só entra na prova ROTULADA L6 (o índice SERVE à ordem), nunca como a régua.
-- Prova:
--   L0  o volume: 3000 linhas por empresa nas cinco tabelas (e Beta não é vazia: a igualdade filtra de verdade);
--   L1  movimentacoes      data desc, ordem desc           → movimentacoes_empresa_data_ordem_idx
--   L2  ativos             updated_at desc, id asc         → ativos_empresa_atualizado_idx
--   L3  lancamentos_item   created_at desc, id desc        → lanc_item_empresa_created_idx
--   L4  eventos_admin      quando desc, id desc            → eventos_admin_empresa_quando_idx
--   L5  import_logs        created_at desc                 → import_logs_empresa_created_idx
--   L6  (prova rotulada, enable_seqscan = off) o mesmo nome do índice e nenhum Sort nas cinco
-- Rótulos literais (o injetor de mutações só reconhece `✗ <rótulo>`). Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

-- O CI não tem grant de tabela para authenticated (os roteiros plantam os seus).
grant select on public.movimentacoes, public.ativos, public.lancamentos_item, public.eventos_admin, public.import_logs,
                public.filiais, public.itens, public.profiles to authenticated;

-- EXPLAIN em texto, como authenticated com a sessão p_sub; devolve as linhas do plano numa string só.
create function pg_temp.f70_plano(p_sub uuid, p_consulta text, p_seqscan_off boolean default false) returns text
language plpgsql
as $fn$
declare
  v_linha text;
  v_plano text := '';
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if p_seqscan_off then
    set local enable_seqscan = off;
  end if;
  for v_linha in execute 'explain ' || p_consulta loop
    v_plano := v_plano || v_linha || E'\n';
  end loop;
  if p_seqscan_off then
    set local enable_seqscan = on;
  end if;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v_plano;
end
$fn$;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_vol     constant int := 3000;  -- o volume declarado, por empresa e por tabela
  k_plat    constant uuid := '00000000-f70d-4000-8000-0000000000a1';
  k_autor   constant uuid := '00000000-f70d-4000-8000-0000000000a2';
  v_a       uuid;
  v_b       uuid;
  v_fa      smallint;
  v_fb      smallint;
  v_ia      smallint;
  v_ib      smallint;
  v_base    bigint;
  v_n       bigint;
  v_m       bigint;
  v_cons    text[];
  v_idx     text[] := array['movimentacoes_empresa_data_ordem_idx', 'ativos_empresa_atualizado_idx',
                            'lanc_item_empresa_created_idx', 'eventos_admin_empresa_quando_idx', 'import_logs_empresa_created_idx'];
  v_tab     text[] := array['movimentacoes', 'ativos', 'lancamentos_item', 'eventos_admin', 'import_logs'];
  v_plano   text;
  v_i       int;
  v_ruins   int;
begin
  -- ---------------------------------------------------------------- a fixture (como dono)
  insert into public.empresas (slug, nome, sigla) values ('f70-plano-alfa', 'Empresa Alfa dos planos (F70)', 'ALFA') returning id into v_a;
  insert into public.empresas (slug, nome, sigla) values ('f70-plano-beta', 'Empresa Beta dos planos (F70)', 'BETA') returning id into v_b;
  insert into public.filiais (nome, slug, empresa_id) values ('Filial Alfa F70', 'f70-plano-fa', v_a) returning id into v_fa;
  insert into public.filiais (nome, slug, empresa_id) values ('Filial Beta F70', 'f70-plano-fb', v_b) returning id into v_fb;
  insert into public.itens (nome, grupo, empresa_id) values ('Item Alfa F70', 'acessorio', v_a) returning id into v_ia;
  insert into public.itens (nome, grupo, empresa_id) values ('Item Beta F70', 'acessorio', v_b) returning id into v_ib;

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_plat,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70.plano.plataforma@wap.ind.br', '', now(), now(), now()),
         (k_autor, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70.plano.autor@wap.ind.br', '', now(), now(), now());
  perform pg_temp.plantar_plataforma(k_plat);

  -- os gatilhos de usuário das cinco tabelas saem SÓ para a carga (a transação termina em rollback)
  execute 'alter table public.movimentacoes disable trigger user';
  execute 'alter table public.ativos disable trigger user';
  execute 'alter table public.lancamentos_item disable trigger user';
  execute 'alter table public.eventos_admin disable trigger user';
  execute 'alter table public.import_logs disable trigger user';

  -- ativos: instantes espalhados SEM correlação com a ordem física (o índice precisa vencer o Sort por mérito)
  insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id, created_at, updated_at)
  select null, 'F70' || x.e || 'ST' || g, 'notebook', x.f, 'cadastro', x.emp,
         now() - ((g * 7919) % 100000) * interval '1 minute', now() - ((g * 7919) % 100000) * interval '1 minute'
    from (values (v_a, v_fa, 'A'), (v_b, v_fb, 'B')) as x(emp, f, e), generate_series(1, k_vol) g;

  select coalesce(max(ordem), 0) into v_base from public.movimentacoes;
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, criado_por, created_at, ordem, empresa_id)
  overriding system value
  select (select a.id from public.ativos a where a.empresa_id = x.emp and a.service_tag = 'F70' || x.e || 'ST' || ((g % k_vol) + 1)),
         'compra', current_date - ((g * 7919) % 2000)::int, x.f, k_autor,
         now() - ((g * 7919) % 100000) * interval '1 minute',
         v_base + g + case when x.e = 'B' then k_vol else 0 end, x.emp
    from (values (v_a, v_fa, 'A'), (v_b, v_fb, 'B')) as x(emp, f, e), generate_series(1, k_vol) g;

  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, criado_por, created_at, empresa_id)
  select x.i, x.f, 'entrada', 1, current_date, k_autor, now() - ((g * 7919) % 100000) * interval '1 minute', x.emp
    from (values (v_a, v_fa, v_ia), (v_b, v_fb, v_ib)) as x(emp, f, i), generate_series(1, k_vol) g;

  insert into public.eventos_admin (quando, autor, acao, alvo, empresa_id)
  select now() - ((g * 7919) % 100000) * interval '1 minute', k_autor, 'f70_plano', 'alvo ' || g, x.emp
    from (values (v_a), (v_b)) as x(emp), generate_series(1, k_vol) g;

  insert into public.import_logs (filial_id, modo, arquivo_hash, total_linhas, ativos_criados, movs_apagadas,
                                  anotacoes_apagadas, termos_apagados, backup_path, criado_por, created_at, empresa_id)
  select x.f, 'substituir', 'f70' || x.e || g, 0, 0, 0, 0, 0, 'f70/' || x.e || '/' || g, k_autor,
         now() - ((g * 7919) % 100000) * interval '1 minute', x.emp
    from (values (v_a, v_fa, 'A'), (v_b, v_fb, 'B')) as x(emp, f, e), generate_series(1, k_vol) g;

  execute 'analyze public.movimentacoes';
  execute 'analyze public.ativos';
  execute 'analyze public.lancamentos_item';
  execute 'analyze public.eventos_admin';
  execute 'analyze public.import_logs';

  -- ================================================================= L0 o volume declarado
  v_ruins := 0;
  for v_i in 1..5 loop
    execute format('select count(*) filter (where empresa_id = %L), count(*) filter (where empresa_id = %L) from public.%I', v_a, v_b, v_tab[v_i])
      into v_n, v_m;
    if v_n <> k_vol or v_m <> k_vol then
      v_ruins := v_ruins + 1; raise warning 'L0 % : Alfa %, Beta %', v_tab[v_i], v_n, v_m;
    end if;
  end loop;
  if v_ruins = 0 then
    v_ok := v_ok + 1; raise notice '✓ L0 o volume: % linhas de Alfa e % de Beta em cada uma das 5 tabelas (movimentacoes, ativos, lancamentos_item, eventos_admin, import_logs)', k_vol, k_vol;
  else
    v_falhas := v_falhas + 1; raise warning '✗ L0 o volume da fixture: % de 5 tabelas fora de % por empresa', v_ruins, k_vol;
  end if;

  -- as consultas de lista (a ordem de cada lista e a página; PLAN §4.1)
  v_cons := array[
    format('select * from public.movimentacoes where empresa_id = %L order by data desc, ordem desc limit 30', v_a),
    format('select * from public.ativos where empresa_id = %L order by updated_at desc, id asc limit 25', v_a),
    format('select * from public.lancamentos_item where empresa_id = %L order by created_at desc, id desc limit 50', v_a),
    format('select * from public.eventos_admin where empresa_id = %L order by quando desc, id desc limit 25', v_a),
    format('select * from public.import_logs where empresa_id = %L order by created_at desc limit 50', v_a)];

  -- ================================================================= L1..L5 o plano pelo NOME do índice novo, sem Sort
  v_plano := pg_temp.f70_plano(k_plat, v_cons[1]);
  if position(v_idx[1] in v_plano) > 0 and v_plano !~ 'Sort +\(cost' then
    v_ok := v_ok + 1; raise notice '✓ L1 movimentacoes (data desc, ordem desc): Index Scan em %, sem Sort nem Incremental Sort', v_idx[1];
  else
    v_falhas := v_falhas + 1; raise warning E'✗ L1 movimentacoes: o plano não usa % ou tem Sort:\n%', v_idx[1], v_plano;
  end if;
  v_plano := pg_temp.f70_plano(k_plat, v_cons[2]);
  if position(v_idx[2] in v_plano) > 0 and v_plano !~ 'Sort +\(cost' then
    v_ok := v_ok + 1; raise notice '✓ L2 ativos (updated_at desc, id asc): Index Scan em %, sem Sort nem Incremental Sort', v_idx[2];
  else
    v_falhas := v_falhas + 1; raise warning E'✗ L2 ativos: o plano não usa % ou tem Sort:\n%', v_idx[2], v_plano;
  end if;
  v_plano := pg_temp.f70_plano(k_plat, v_cons[3]);
  if position(v_idx[3] in v_plano) > 0 and v_plano !~ 'Sort +\(cost' then
    v_ok := v_ok + 1; raise notice '✓ L3 lancamentos_item (created_at desc, id desc): Index Scan em %, sem Sort nem Incremental Sort', v_idx[3];
  else
    v_falhas := v_falhas + 1; raise warning E'✗ L3 lancamentos_item: o plano não usa % ou tem Sort:\n%', v_idx[3], v_plano;
  end if;
  v_plano := pg_temp.f70_plano(k_plat, v_cons[4]);
  if position(v_idx[4] in v_plano) > 0 and v_plano !~ 'Sort +\(cost' then
    v_ok := v_ok + 1; raise notice '✓ L4 eventos_admin (quando desc, id desc): Index Scan em %, sem Sort nem Incremental Sort', v_idx[4];
  else
    v_falhas := v_falhas + 1; raise warning E'✗ L4 eventos_admin: o plano não usa % ou tem Sort:\n%', v_idx[4], v_plano;
  end if;
  v_plano := pg_temp.f70_plano(k_plat, v_cons[5]);
  if position(v_idx[5] in v_plano) > 0 and v_plano !~ 'Sort +\(cost' then
    v_ok := v_ok + 1; raise notice '✓ L5 import_logs (created_at desc): Index Scan em %, sem Sort nem Incremental Sort', v_idx[5];
  else
    v_falhas := v_falhas + 1; raise warning E'✗ L5 import_logs: o plano não usa % ou tem Sort:\n%', v_idx[5], v_plano;
  end if;

  -- ================================================================= L6 PROVA ROTULADA (enable_seqscan = off): o índice SERVE à ordem
  -- Não é a régua (L1–L5 são): com o Seq Scan proibido, o plano ainda tem de usar o índice novo e dispensar o Sort.
  v_n := 0;
  for v_i in 1..5 loop
    v_plano := pg_temp.f70_plano(k_plat, v_cons[v_i], true);
    if position(v_idx[v_i] in v_plano) = 0 or v_plano ~ 'Sort +\(cost' then
      v_n := v_n + 1;
    end if;
  end loop;
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ L6 (prova rotulada, enable_seqscan = off) o índice novo serve à ordem nas 5 listas: o nome no plano e nenhum Sort';
  else
    v_falhas := v_falhas + 1; raise warning '✗ L6 (prova rotulada, enable_seqscan = off) % de 5 listas sem o índice novo ou com Sort', v_n;
  end if;

  raise notice 'FIM planos_listas_f70: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
