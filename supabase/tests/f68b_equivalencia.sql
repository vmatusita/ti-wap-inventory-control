-- =============================================================
-- Roteiro de teste: A EQUIVALÊNCIA PORTA × OPERADOR do relatório ao vivo (F68B, 30/11/2026 — decisão 10 do PLAN-F68B)
-- =============================================================
-- O relatório ao vivo de quem entra por senha passou a ler pela porta pública (`relatorio_publico_dados`, os 25 pedidos
-- `ler_*` da 0216, três auxiliares na 0213–0215). O operador lê as MESMAS linhas pelas consultas de
-- `src/lib/queries/relatorios/fonte-operador.ts`, sob a RLS de quem está logado. Este roteiro prova que as duas leituras
-- SÃO A MESMA — a equivalência que a montagem única do relatório pressupõe:
--
--   · a fixture tem DUAS empresas e linhas COM pessoa (colaborador 'Fulano de Tal', setor 'Setor X', autor da anotação);
--   · para CADA um dos 25 pedidos, a saída da PORTA (chamada como `anon`, com a sessão de uma senha de A) é IGUAL — jsonb,
--     MESMA ORDEM — às linhas da consulta do OPERADOR escrita em SQL (`pg_temp.f68b_espelho`), rodada como `authenticated`
--     com as claims de um MEMBRO de A (cargo consulta), SOB RLS: o espelho NÃO filtra por empresa, quem recorta é a RLS —
--     menos as colunas de pessoa, que o espelho não seleciona (a lista branca da porta);
--   · a PÁGINA: a segunda página da porta (keyset: `depois_de` do `proximo` da primeira; offset: `desde`) é igual ao
--     `where id > cursor` / `offset` do espelho;
--   · o Consolidado e as DUAS filiais de A;
--   · os conjuntos NÃO são vazios onde a fixture tem linha (senão "vazio = vazio" seria tautologia).
--
--   E1  estado de hoje, estado as-of, dados de um lote de ativos (com um id de B no lote), anotações
--   E2  chamados, retornos e devoluções ao fornecedor, envios à manutenção
--   E3  séries (mensal e curta), por motivo, resumo
--   E4  as três tabelas do período e o total delas
--   E5  estornos de movimentação e lançamentos que estornam
--   E6  itens: mínimos, saldo, movimentação, frescor, observações, lançamentos
--   E7  filial (por slug, a de B some), filiais, tipos de item
--   E8  a PÁGINA: keyset (estado atual, ativos, lançamentos estornados) e offset (tabela, as-of, lançamentos)
--   E9  as mesmas leituras com UMA filial de A em vez do Consolidado (as duas filiais de A)
--   E10 âncora: onde a fixture tem linha, a resposta tem linha
--
-- Tudo dentro de `begin; … rollback;`. Dados 100% FICTÍCIOS (regra 2 do CLAUDE.md).
-- =============================================================

begin;

-- O banco do CI NÃO tem os grants de tabela de default (supabase/ci/CLAUDE.md: nenhum grant em `public` no bootstrap) e o
-- espelho do operador roda como `authenticated`: o roteiro planta o SEU grant de leitura (molde: f38_itens_com_ativo.sql,
-- papeis_rls.sql). A RLS continua valendo — o grant só deixa a policy decidir.
grant select on public.ativos, public.movimentacoes, public.lancamentos_item, public.anotacoes, public.itens,
                public.filiais, public.motivos, public.tipos_item to authenticated;

-- conta de autor das fixtures (o mesmo e-mail do runner; idempotente)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'ci@wap.ind.br', '',
       now(), now(), now()
 where not exists (select 1 from auth.users where email = 'ci@wap.ind.br');

-- o valor (texto) que uma chamada devolve como uma pessoa (authenticated + claims)
create function pg_temp.f68b_valor_como(p_uid uuid, p_sql text) returns text
language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $f$;

-- a consulta do OPERADOR (um SQL que devolve UM jsonb) rodada como um MEMBRO, sob a RLS
create function pg_temp.f68b_como_membro(p_uid uuid, p_sql text) returns jsonb
language plpgsql as $f$
declare v jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $f$;

-- as duas portas COMO anon (a identidade da chave pública)
create function pg_temp.f68b_abrir(p_slug text, p_senha text, p_origem text) returns jsonb
language plpgsql as $f$
declare r jsonb;
begin
  execute 'set local role anon';
  r := public.relatorio_publico_abrir(p_slug, p_senha, p_origem);
  execute 'reset role';
  return r;
end $f$;

create function pg_temp.f68b_dados(p_sessao text, p_slug text, p_pedido text, p_args jsonb) returns jsonb
language plpgsql as $f$
declare r jsonb;
begin
  execute 'set local role anon';
  r := public.relatorio_publico_dados(p_sessao, p_slug, p_pedido, p_args);
  execute 'reset role';
  return r;
end $f$;

-- =============================================================
-- O ESPELHO: cada consulta de `fonte-operador.ts` escrita em SQL (tabela, colunas, filtros, ORDEM, página), SEM filtro de
-- empresa (a RLS recorta) e SEM as colunas de pessoa. Devolve o TEXTO de um `select` que produz UM jsonb (a lista de linhas).
--   p_filial  null = Consolidado (o recorte é a lista de filiais lida da tabela `filiais`, sob RLS, como recorteDeFiliais)
--   p_args    de, ate, data, ids, familia, instante, slug, tamanho, desde, depois_de — a MESMA forma que a porta recebe
-- =============================================================
create function pg_temp.f68b_espelho(p_pedido text, p_filial smallint, p_args jsonb) returns text
language plpgsql as $f$
declare
  v_off   text := coalesce(p_args ->> 'desde', '0');
  v_lim   text := coalesce(p_args ->> 'tamanho', 'null');
  v_pag   text;
  v_de    text := quote_literal(p_args ->> 'de');
  v_ate   text := quote_literal(p_args ->> 'ate');
  v_ids   text;
  v_fm    text := case when p_filial is null then '' else format(' and m.filial_id = %s', p_filial) end;
  v_fl    text := case when p_filial is null
                       then '(select coalesce(array_agg(id order by id), ''{}''::smallint[]) from public.filiais)'
                       else format('array[%s]::smallint[]', p_filial) end;
  v_dep   text := case when p_args ? 'depois_de' then quote_literal(p_args ->> 'depois_de') else null end;
  v_tipos text;
  v_dest  text;
  v_sql   text;
begin
  v_pag := format('offset %s limit %s', v_off, v_lim);
  v_ids := format('array(select e::uuid from jsonb_array_elements_text(%L::jsonb) e)',
                  coalesce(p_args -> 'ids', '[]'::jsonb));

  if p_pedido = 'ler_filial' then
    v_sql := format($q$select jsonb_build_object('id', f.id, 'slug', f.slug, 'nome', f.nome) as l from public.filiais f
                       where f.slug = %L$q$, p_args ->> 'slug');
  elsif p_pedido = 'ler_filiais' then
    v_sql := $q$select jsonb_build_object('id', f.id, 'slug', f.slug, 'nome', f.nome) as l from public.filiais f
                where f.ativo order by f.nome$q$;
  elsif p_pedido = 'ler_tipos_item' then
    v_sql := $q$select jsonb_build_object('slug', t.slug, 'rotulo', t.rotulo) as l from public.tipos_item t order by t.ordem, t.rotulo, t.slug$q$;   -- a ordem de listarTiposItem (ordem, rótulo)
  elsif p_pedido = 'ler_estado_atual' then
    v_sql := format($q$select jsonb_build_object('id', a.id, 'categoria', a.categoria, 'marca', a.marca, 'modelo', a.modelo,
                         'filial_id', a.filial_id, 'status', a.status) as l
                       from public.ativos a
                       where a.status not in ('descartado', 'devolvido_fornecedor')%s%s
                       order by a.id limit %s$q$,
                    case when p_filial is null then '' else format(' and a.filial_id = %s', p_filial) end,
                    case when v_dep is null then '' else ' and a.id > ' || v_dep || '::uuid' end, v_lim);
  elsif p_pedido = 'ler_estado_asof' then
    v_sql := format($q$select jsonb_build_object('ativo_id', r.ativo_id, 'categoria', r.categoria, 'marca', r.marca,
                         'modelo', r.modelo, 'filial_id', r.filial_id, 'status', r.status) as l
                       from public.rel_estoque_asof_filiais(%s, %L::date) r order by r.ativo_id %s$q$,
                    v_fl, p_args ->> 'data', v_pag);
  elsif p_pedido = 'ler_ativos' then
    v_sql := format($q$select jsonb_build_object('id', a.id, 'patrimonio', a.patrimonio, 'marca', a.marca, 'modelo', a.modelo,
                         'filial_id', a.filial_id) as l
                       from public.ativos a where a.id = any (%s)%s order by a.id limit %s$q$,
                    v_ids, case when v_dep is null then '' else ' and a.id > ' || v_dep || '::uuid' end, v_lim);
  elsif p_pedido = 'ler_anotacoes' then
    v_sql := format($q$select jsonb_build_object('ativo_id', n.ativo_id, 'texto', n.texto, 'created_at', n.created_at) as l
                       from public.anotacoes n
                       where n.ativo_id = any (%s) and n.created_at <= %L::timestamptz
                       order by n.created_at, n.id %s$q$, v_ids, p_args ->> 'instante', v_pag);
  elsif p_pedido = 'ler_chamados' then
    v_sql := format($q$select jsonb_build_object('ativo_id', m.ativo_id, 'chamado', m.chamado, 'created_at', m.created_at) as l
                       from public.movimentacoes m
                       where m.ativo_id = any (%s) and m.chamado is not null and m.data <= %s::date
                       order by m.created_at desc, m.id desc %s$q$, v_ids, v_ate, v_pag);
  elsif p_pedido in ('ler_retornos_manutencao', 'ler_devolucoes_fornecedor') then
    v_sql := format($q$select jsonb_build_object('ativo_id', m.ativo_id, 'data', m.data, 'observacao', m.observacao) as l
                       from public.movimentacoes m
                       where m.tipo = %L and m.data >= %s::date and m.data <= %s::date%s
                       order by m.created_at desc, m.id desc %s$q$,
                    case p_pedido when 'ler_retornos_manutencao' then 'retorno_manutencao' else 'devolucao_fornecedor' end,
                    v_de, v_ate, v_fm, v_pag);
  elsif p_pedido = 'ler_envios_manutencao' then
    v_sql := format($q$select jsonb_build_object('ativo_id', m.ativo_id, 'data', m.data, 'observacao', m.observacao,
                         'chamado', m.chamado, 'chamado_fornecedor', m.chamado_fornecedor, 'created_at', m.created_at) as l
                       from public.movimentacoes m
                       where m.ativo_id = any (%s) and m.tipo = 'envio_manutencao' and m.data <= %s::date
                       order by m.created_at desc, m.id desc %s$q$, v_ids, v_ate, v_pag);
  elsif p_pedido = 'ler_serie_mensal' then
    v_sql := format($q$select jsonb_build_object('mes', r.mes, 'tipo', r.tipo, 'total', r.total) as l
                       from public.rel_mov_por_mes_filiais(%s, %s::date, %s::date) with ordinality as r(mes, tipo, total, k)
                       order by r.k$q$, v_fl, v_de, v_ate);
  elsif p_pedido = 'ler_serie_curta' then
    v_sql := format($q$select jsonb_build_object('data', m.data, 'tipo', m.tipo) as l
                       from public.movimentacoes m
                       where m.data >= %s::date and m.data <= %s::date and m.tipo in ('saida', 'devolucao')%s
                       order by m.data, m.id %s$q$, v_de, v_ate, v_fm, v_pag);
  elsif p_pedido = 'ler_por_motivo' then
    v_sql := format($q$select jsonb_build_object('tipo', r.tipo, 'motivo', r.motivo, 'total', r.total) as l
                       from public.rel_por_motivo_filiais(%s, %s::date, %s::date) with ordinality as r(tipo, motivo, total, k)
                       order by r.k$q$, v_fl, v_de, v_ate);
  elsif p_pedido = 'ler_resumo' then
    v_sql := format($q$select jsonb_build_object('tipo', r.tipo, 'filial_slug', r.filial_slug, 'filial_nome', r.filial_nome,
                         'motivo', r.motivo, 'categoria', r.categoria, 'total', r.total) as l
                       from public.rel_resumo_filiais(%s, %s::date, %s::date)
                            with ordinality as r(tipo, filial_slug, filial_nome, motivo, categoria, total, k)
                       order by r.k$q$, v_fl, v_de, v_ate);
  elsif p_pedido in ('ler_tabela', 'ler_tabela_total') then
    v_tipos := case p_args ->> 'familia'
                 when 'saidas' then '(''saida'', ''emprestimo'')'
                 when 'entradas' then '(''devolucao'', ''compra'', ''troca'')'
                 when 'transferencias' then '(''transferencia'')' end;
    v_dest := case when p_filial is null then ''
                   when (p_args ->> 'familia') = 'transferencias'
                     then format(' and (m.filial_id = %s or m.filial_destino_id = %s)', p_filial, p_filial)
                   else format(' and m.filial_id = %s', p_filial) end;
    if p_pedido = 'ler_tabela_total' then
      v_sql := format($q$select jsonb_build_object('total', count(*)) as l from public.movimentacoes m
                         where m.tipo in %s and m.data >= %s::date and m.data <= %s::date
                           and (m.observacao is null or m.observacao <> 'carga go-live')
                           and (m.observacao is null or m.observacao not like 'import startup%%')%s$q$,
                      v_tipos, v_de, v_ate, v_dest);
    else
      v_sql := format($q$select jsonb_build_object(
                           'id', m.id, 'data', m.data, 'tipo', m.tipo, 'chamado', m.chamado, 'observacao', m.observacao,
                           'motivo', m.motivo, 'termo_assinado', m.termo_assinado, 'itens_faltantes', m.itens_faltantes,
                           'ativo', case when a.id is null then null
                                         else jsonb_build_object('id', a.id, 'patrimonio', a.patrimonio, 'marca', a.marca,
                                                                 'modelo', a.modelo, 'categoria', a.categoria) end,
                           'filial', case when f.id is null then null else jsonb_build_object('nome', f.nome) end,
                           'destino', case when d.id is null then null else jsonb_build_object('nome', d.nome) end,
                           'motivoRotulo', case when mo.codigo is null then null else jsonb_build_object('rotulo', mo.rotulo) end
                         ) as l
                       from public.movimentacoes m
                       left join public.ativos a on a.id = m.ativo_id
                       left join public.filiais f on f.id = m.filial_id
                       left join public.filiais d on d.id = m.filial_destino_id
                       left join public.motivos mo on mo.codigo = m.motivo
                       where m.tipo in %s and m.data >= %s::date and m.data <= %s::date
                         and (m.observacao is null or m.observacao <> 'carga go-live')
                         and (m.observacao is null or m.observacao not like 'import startup%%')%s
                       order by m.data desc, m.created_at desc, m.id desc %s$q$,
                      v_tipos, v_de, v_ate, v_dest, v_pag);
    end if;
  elsif p_pedido = 'ler_estornos' then
    v_sql := format($q$select jsonb_build_object('id', m.id, 'estorno_de', m.estorno_de, 'data', m.data) as l
                       from public.movimentacoes m
                       where m.estorno_de = any (%s) and m.tipo = 'estorno' and m.data <= %s::date%s
                       order by m.id limit %s$q$,
                    v_ids, v_ate, case when v_dep is null then '' else ' and m.id > ' || v_dep || '::uuid' end, v_lim);
  elsif p_pedido = 'ler_minimos_itens' then
    v_sql := format($q$select jsonb_build_object('id', i.id, 'estoque_minimo', i.estoque_minimo) as l
                       from public.itens i where true%s order by i.id limit %s$q$,
                    case when v_dep is null then '' else ' and i.id > ' || (p_args ->> 'depois_de') || '::int' end, v_lim);
  elsif p_pedido = 'ler_saldo_itens' then
    v_sql := format($q$select jsonb_build_object('filial_id', r.filial_id, 'item_id', r.item_id, 'item', r.item,
                         'grupo', r.grupo, 'ordem', r.ordem, 'total', r.total, 'estoque', r.estoque,
                         'atrelados', r.atrelados, 'falta', r.falta) as l
                       from public.rel_saldo_itens_filiais(%s, %s::date) r
                       order by r.filial_id nulls first, r.grupo, r.ordem, r.item, r.item_id %s$q$, v_fl, v_ate, v_pag);
  elsif p_pedido = 'ler_mov_itens' then
    v_sql := format($q$select jsonb_build_object('item_id', r.item_id, 'item', r.item, 'grupo', r.grupo, 'ordem', r.ordem,
                         'entradas', r.entradas, 'saidas', r.saidas) as l
                       from public.rel_mov_itens_filiais(%s, %s::date, %s::date)
                            with ordinality as r(item_id, item, grupo, ordem, entradas, saidas, k)
                       order by r.k$q$, v_fl, v_de, v_ate);
  elsif p_pedido = 'ler_frescor_itens' then
    v_sql := format($q$select jsonb_build_object('grupo', r.grupo, 'ultima', r.ultima) as l
                       from public.rel_frescor_itens_filiais(%s, %s::date) with ordinality as r(grupo, ultima, k)
                       order by r.k$q$, v_fl, v_ate);
  elsif p_pedido = 'ler_obs_itens' then
    v_sql := format($q$select jsonb_build_object('item_id', l.item_id, 'observacao', l.observacao, 'data', l.data,
                         'created_at', l.created_at) as l
                       from public.lancamentos_item l
                       where l.observacao is not null and l.forcado = false and l.data >= %s::date and l.data <= %s::date%s
                       order by l.created_at desc, l.id desc %s$q$,
                    v_de, v_ate, case when p_filial is null then '' else format(' and l.filial_id = %s', p_filial) end, v_pag);
  elsif p_pedido = 'ler_lanc_estornados' then
    v_sql := format($q$select jsonb_build_object('id', l.id, 'estorna_id', l.estorna_id, 'data', l.data) as l
                       from public.lancamentos_item l
                       where l.estorna_id is not null and l.data <= %s::date%s
                       order by l.id limit %s$q$,
                    v_ate, case when v_dep is null then '' else ' and l.id > ' || v_dep || '::uuid' end, v_lim);
  elsif p_pedido = 'ler_lancamentos' then
    v_sql := format($q$select jsonb_build_object(
                         'id', l.id, 'data', l.data, 'tipo', l.tipo, 'quantidade', l.quantidade, 'chamado', l.chamado,
                         'observacao', l.observacao, 'estorna_id', l.estorna_id,
                         'item', case when i.id is null then null else jsonb_build_object('nome', i.nome, 'grupo', i.grupo) end,
                         'filial', case when f.id is null then null else jsonb_build_object('nome', f.nome) end) as l
                       from public.lancamentos_item l
                       left join public.itens i on i.id = l.item_id
                       left join public.filiais f on f.id = l.filial_id
                       where l.data >= %s::date and l.data <= %s::date
                         and (l.observacao is null or l.observacao <> 'saldo inicial (go-live)') and l.forcado = false%s
                       order by l.data desc, l.created_at desc, l.id desc %s$q$,
                    v_de, v_ate, case when p_filial is null then '' else format(' and l.filial_id = %s', p_filial) end, v_pag);
  else
    raise exception 'f68b_espelho: pedido desconhecido %', p_pedido;
  end if;
  return 'select coalesce(jsonb_agg(x.l), ''[]''::jsonb) from (' || v_sql || ') x';
end $f$;

-- o resultado de cada comparação, por pedido
create temp table f68b_res (
  grupo   text,
  pedido  text,
  filial  smallint,
  args    jsonb,
  porta   jsonb,    -- a lista de linhas da porta (null = a porta recusou)
  op      jsonb,    -- a lista de linhas do espelho do operador
  proximo jsonb
);
grant all on f68b_res to public;

-- roda UM pedido nos dois lados e guarda; a porta recebe `filial` junto dos argumentos
create function pg_temp.f68b_rodar(p_token text, p_slug text, p_uid uuid, p_grupo text, p_pedido text,
                                   p_filial smallint, p_args jsonb) returns jsonb
language plpgsql as $f$
declare
  v_args  jsonb := coalesce(p_args, '{}'::jsonb) || case when p_filial is null then '{}'::jsonb
                                                         else jsonb_build_object('filial', p_filial) end;
  v_resp  jsonb;
  v_op    jsonb;
begin
  v_resp := pg_temp.f68b_dados(p_token, p_slug, p_pedido, v_args);
  v_op := pg_temp.f68b_como_membro(p_uid, pg_temp.f68b_espelho(p_pedido, p_filial, coalesce(p_args, '{}'::jsonb)));
  insert into f68b_res values (p_grupo, p_pedido, p_filial, p_args,
    case when (v_resp ->> 'ok') = 'true' then v_resp -> 'linhas' end, v_op, v_resp -> 'proximo');
  return v_resp;
end $f$;

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_cnt    bigint;
  v_univ   bigint;
  v_autor  uuid;
  v_adm_a  uuid := gen_random_uuid();
  v_mem_a  uuid := gen_random_uuid();
  v_a      uuid := public.empresa_legada();
  v_b      uuid;
  v_slug_a text;
  v_slug_b text := 'f68b-equiv-b';
  v_senha  uuid;
  v_t      text;
  v_r      jsonb;
  v_fa1    jsonb;
  v_fa2    jsonb;
  v_fb     jsonb;
  v_f1     smallint;
  v_f2     smallint;
  v_fbid   smallint;
  v_at1    uuid;   -- ativo da filial 1 (saída com pessoa)
  v_at2    uuid;   -- ativo da filial 2 (saída com pessoa)
  v_atb    uuid;
  v_man1   uuid;   -- manutenção com retorno
  v_man2   uuid;   -- manutenção em aberto (com anotação)
  v_man3   uuid;   -- manutenção + devolução ao fornecedor
  v_trf    uuid;   -- transferência f1 → f2
  v_finat  smallint;  -- uma filial DESATIVADA de A (com dado)
  v_atin   uuid;
  v_manb   uuid;
  v_mov_s  uuid;   -- a saída estornada
  v_item2  smallint;
  v_lan_s  uuid;
  v_ids    jsonb;
  v_per    jsonb;
  v_inst   text;
  v_casos  jsonb;
  v_caso   jsonb;
  v_filial smallint;
  v_fil    smallint[];
  v_p1     jsonb;
  v_p2     jsonb;
  v_p3     jsonb;
  v_args   jsonb;
  v_hoje   date := current_date;
begin
  select id into v_autor from auth.users where email = 'ci@wap.ind.br';
  select slug into v_slug_a from public.empresas where id = v_a;

  -- ----- as duas empresas, o admin que cria a senha e o MEMBRO (cargo consulta) cuja leitura é o espelho do operador -----
  insert into public.empresas (slug, nome, sigla) values (v_slug_b, 'Fictícia B (F68B equivalência)', 'EMPB') returning id into v_b;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (v_adm_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f68b.eq.adm@wap.ind.br', '', now(), now(), now()),
         (v_mem_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f68b.eq.mem@wap.ind.br', '', now(), now(), now());
  perform pg_temp.plantar_cargo(v_adm_a, 'admin');
  perform pg_temp.plantar_cargo(v_mem_a, 'consulta');

  -- ----- a fixture: duas filiais de A (marcas diferentes), uma de B; o acervo base pela f65_plantar -----
  v_fa1 := pg_temp.f65_plantar(v_a, 'f68b-a1', v_autor, 'ZZA');
  v_fa2 := pg_temp.f65_plantar(v_a, 'f68b-a2', v_autor, 'ZZC');
  v_fb  := pg_temp.f65_plantar(v_b, 'f68b-b',  v_autor, 'ZZB');
  v_f1 := (v_fa1 ->> 'filiais')::smallint;
  v_f2 := (v_fa2 ->> 'filiais')::smallint;
  v_fbid := (v_fb ->> 'filiais')::smallint;
  v_at1 := (v_fa1 ->> 'ativos')::uuid;
  v_at2 := (v_fa2 ->> 'ativos')::uuid;
  v_atb := (v_fb ->> 'ativos')::uuid;
  -- o ativo ganha patrimônio e modelo (a f65_plantar o deixa sem)
  update public.ativos set patrimonio = 'WAP0001234', marca = 'MarcaFict', modelo = 'ModeloFict 1' where id = v_at1;
  update public.ativos set patrimonio = 'WAP0001235', marca = 'MarcaFict', modelo = 'ModeloFict 2' where id = v_at2;
  update public.ativos set patrimonio = 'WAP0001299', marca = 'MarcaB', modelo = 'ModeloB' where id = v_atb;

  -- SAÍDAS com PESSOA (o ativo está em estoque depois da compra da f65_plantar), com motivo e chamado
  insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
  -- o MESMO código de motivo nas duas empresas (a PK é (empresa_id, codigo) desde a 0168): sem o par da empresa no join,
  -- a linha de A ganharia o rótulo (ou a duplicata) do motivo de B — revisão adversarial da F68B
  values ('f68b-eq-a', 'Motivo F68B A', array['saida', 'devolucao']::public.tipo_movimentacao[], v_a),
         ('f68b-eq-a', 'Motivo F68B B', array['saida', 'devolucao']::public.tipo_movimentacao[], v_b);
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, colaborador, setor, motivo, chamado, observacao, criado_por, created_at, empresa_id)
  values (v_at1, 'saida', v_hoje - 2, v_f1, 'Fulano de Tal', 'Setor X', 'f68b-eq-a', 'CH-EQ-1', 'saída fictícia 1', v_autor, now() - interval '2 days', v_a),
         (v_at2, 'saida', v_hoje - 2, v_f2, 'Fulano de Tal', 'Setor X', 'f68b-eq-a', 'CH-EQ-2', 'saída fictícia 2', v_autor, now() - interval '2 days', v_a),
         (v_atb, 'saida', v_hoje - 2, v_fbid, 'Fulano de Tal', 'Setor X', 'f68b-eq-a', 'CH-EQ-B', 'saída fictícia B', v_autor, now() - interval '2 days', v_b);
  select id into v_mov_s from public.movimentacoes where ativo_id = v_at1 and tipo = 'saida';
  -- o ESTORNO da saída 1 (o ativo volta ao estoque)
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, estorno_de, observacao, criado_por, created_at, empresa_id)
  values (v_at1, 'estorno', v_hoje - 1, v_f1, v_mov_s, 'estorno fictício', v_autor, now() - interval '1 days', v_a);
  -- uma nova saída do mesmo ativo (agora a devolução da f2 e a saída 2 em outra data), para a tabela de entradas
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, colaborador, setor, motivo, criado_por, created_at, empresa_id)
  values (v_at2, 'devolucao', v_hoje - 1, v_f2, 'Fulano de Tal', 'Setor X', 'f68b-eq-a', v_autor, now() - interval '1 days', v_a);

  -- MANUTENÇÃO: 1 com retorno; 2 em aberto (com anotação com autor); 3 devolvido ao fornecedor; e o mesmo em B
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001301', 'F68BEQM1', 'notebook', 'MarcaFict', 'ModeloMan 1', v_f1, 'cadastro', v_a) returning id into v_man1;
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001302', 'F68BEQM2', 'notebook', 'MarcaFict', 'ModeloMan 2', v_f2, 'cadastro', v_a) returning id into v_man2;
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001303', 'F68BEQM3', 'notebook', 'MarcaFict', 'ModeloMan 3', v_f1, 'cadastro', v_a) returning id into v_man3;
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001304', 'F68BEQT1', 'notebook', 'MarcaFict', 'ModeloTrf 1', v_f1, 'cadastro', v_a) returning id into v_trf;
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001398', 'F68BEQMB', 'notebook', 'MarcaB', 'ModeloManB', v_fbid, 'cadastro', v_b) returning id into v_manb;
  -- as compras (created_at explícito e distinto para o mesmo ativo)
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, criado_por, created_at, empresa_id)
  values (v_man1, 'compra', v_hoje - 9, v_f1, v_autor, now() - interval '9 days', v_a),
         (v_man2, 'compra', v_hoje - 9, v_f2, v_autor, now() - interval '9 days', v_a),
         (v_man3, 'compra', v_hoje - 9, v_f1, v_autor, now() - interval '9 days', v_a),
         (v_trf,  'compra', v_hoje - 9, v_f1, v_autor, now() - interval '9 days', v_a),
         (v_manb, 'compra', v_hoje - 9, v_fbid, v_autor, now() - interval '9 days', v_b);
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, chamado, chamado_fornecedor, observacao, criado_por, created_at, empresa_id)
  values (v_man1, 'envio_manutencao', v_hoje - 8, v_f1, 'CH-EQ-M1', 'FOR-EQ-1', 'envio fictício 1', v_autor, now() - interval '8 days', v_a),
         (v_man2, 'envio_manutencao', v_hoje - 8, v_f2, 'CH-EQ-M2', 'FOR-EQ-2', 'envio fictício 2', v_autor, now() - interval '8 days', v_a),
         (v_man3, 'envio_manutencao', v_hoje - 8, v_f1, 'CH-EQ-M3', 'FOR-EQ-3', 'envio fictício 3', v_autor, now() - interval '8 days', v_a),
         (v_manb, 'envio_manutencao', v_hoje - 8, v_fbid, 'CH-EQ-MB', 'FOR-EQ-B', 'envio fictício B', v_autor, now() - interval '8 days', v_b);
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, observacao, criado_por, created_at, empresa_id)
  values (v_man1, 'retorno_manutencao', v_hoje - 6, v_f1, 'voltou consertado', v_autor, now() - interval '6 days', v_a),
         (v_man3, 'devolucao_fornecedor', v_hoje - 5, v_f1, 'devolvido ao fornecedor', v_autor, now() - interval '5 days', v_a),
         (v_manb, 'retorno_manutencao', v_hoje - 6, v_fbid, 'voltou consertado B', v_autor, now() - interval '6 days', v_b);
  insert into public.anotacoes (ativo_id, texto, criado_por, empresa_id)
  values (v_man2, 'anotação fictícia da manutenção (A)', v_autor, v_a),
         (v_manb, 'anotação fictícia da manutenção (B)', v_autor, v_b);
  -- a TRANSFERÊNCIA f1 → f2 (aparece nas duas filiais)
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, filial_destino_id, colaborador, observacao, criado_por, created_at, empresa_id)
  values (v_trf, 'transferencia', v_hoje - 4, v_f1, v_f2, 'Fulano de Tal', 'transferência fictícia', v_autor, now() - interval '4 days', v_a);

  -- uma filial DESATIVADA de A, com um ativo e a compra dele (revisão adversarial da F68B): o Consolidado a INCLUI (o
  -- recorte das rel_* e o estado são de todas as filiais da empresa, como no operador), as abas (ler_filiais) a EXCLUEM
  insert into public.filiais (nome, slug, empresa_id) values ('F68B Filial Inativa', 'f68b-inativa', v_a) returning id into v_finat;
  insert into public.ativos (patrimonio, service_tag, categoria, marca, modelo, filial_id, origem, empresa_id)
  values ('WAP0001310', 'F68BEQIN', 'notebook', 'MarcaFict', 'ModeloInativa', v_finat, 'cadastro', v_a) returning id into v_atin;
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, criado_por, created_at, empresa_id)
  values (v_atin, 'compra', v_hoje - 7, v_finat, v_autor, now() - interval '7 days', v_a);
  update public.filiais set ativo = false where empresa_id = v_a and id = v_finat;

  -- ITENS: o lançamento da f65_plantar é uma entrada de 3; aqui, a saída COM colaborador (estornada depois) e o estorno
  v_item2 := (v_fa1 ->> 'itens')::smallint;
  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, colaborador, observacao, criado_por, created_at, empresa_id)
  values (v_item2, v_f1, 'saida', 1, v_hoje - 2, 'Fulano de Tal', 'obs de item fictícia 1', v_autor, now() - interval '2 days', v_a)
  returning id into v_lan_s;
  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, estorna_id, observacao, criado_por, created_at, empresa_id)
  values (v_item2, v_f1, 'entrada', 1, v_hoje - 1, v_lan_s, 'estorno de item fictício', v_autor, now() - interval '1 days', v_a);
  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, colaborador, observacao, criado_por, created_at, empresa_id)
  values ((v_fa2 ->> 'itens')::smallint, v_f2, 'saida', 1, v_hoje - 2, 'Fulano de Tal', 'obs de item fictícia 2', v_autor, now() - interval '2 days', v_a),
         ((v_fb ->> 'itens')::smallint, v_fbid, 'saida', 1, v_hoje - 2, 'Fulano de Tal', 'obs de item fictícia B', v_autor, now() - interval '2 days', v_b);

  -- ----- a sessão: o admin de A cria a senha (pela função de gestão), e a sessão abre como anon -----
  v_senha := pg_temp.f68b_valor_como(v_adm_a,
    format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Gestores A (F68B equivalência)', 'senha-equivalencia-1'))::uuid;
  v_r := pg_temp.f68b_abrir(v_slug_a, 'senha-equivalencia-1', '10.9.0.1');
  v_t := v_r ->> 'sessao';
  if v_t is null then
    raise exception 'f68b_equivalencia: a sessão não abriu (%)', v_r;
  end if;

  v_per := jsonb_build_object('de', (v_hoje - 30)::text, 'ate', v_hoje::text);
  v_ids := jsonb_build_array(v_at1, v_at2, v_man1, v_man2, v_man3, v_trf, v_atb, v_manb);   -- inclui ids de B
  v_inst := (now() + interval '1 hour')::text;

  -- ----- os casos: (grupo, pedido, argumentos) — rodados no Consolidado e nas DUAS filiais de A (as filiais viram o E9) -----
  v_casos := jsonb_build_array(
    jsonb_build_object('g', 'E1', 'p', 'ler_estado_atual', 'a', '{}'::jsonb),
    jsonb_build_object('g', 'E1', 'p', 'ler_estado_asof', 'a', jsonb_build_object('data', (v_hoje - 3)::text)),
    jsonb_build_object('g', 'E1', 'p', 'ler_estado_asof', 'a', jsonb_build_object('data', v_hoje::text)),
    jsonb_build_object('g', 'E1', 'p', 'ler_ativos', 'a', jsonb_build_object('ids', v_ids)),
    jsonb_build_object('g', 'E1', 'p', 'ler_anotacoes', 'a', jsonb_build_object('ids', v_ids, 'instante', v_inst)),
    jsonb_build_object('g', 'E2', 'p', 'ler_chamados', 'a', jsonb_build_object('ids', v_ids, 'ate', v_hoje::text)),
    jsonb_build_object('g', 'E2', 'p', 'ler_retornos_manutencao', 'a', v_per),
    jsonb_build_object('g', 'E2', 'p', 'ler_devolucoes_fornecedor', 'a', v_per),
    jsonb_build_object('g', 'E2', 'p', 'ler_envios_manutencao', 'a', jsonb_build_object('ids', v_ids, 'ate', v_hoje::text)),
    jsonb_build_object('g', 'E3', 'p', 'ler_serie_mensal', 'a', v_per),
    jsonb_build_object('g', 'E3', 'p', 'ler_serie_curta', 'a', v_per),
    jsonb_build_object('g', 'E3', 'p', 'ler_por_motivo', 'a', v_per),
    jsonb_build_object('g', 'E3', 'p', 'ler_resumo', 'a', v_per),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela', 'a', v_per || '{"familia": "saidas"}'::jsonb),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela', 'a', v_per || '{"familia": "entradas"}'::jsonb),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela', 'a', v_per || '{"familia": "transferencias"}'::jsonb),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela_total', 'a', v_per || '{"familia": "saidas"}'::jsonb),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela_total', 'a', v_per || '{"familia": "entradas"}'::jsonb),
    jsonb_build_object('g', 'E4', 'p', 'ler_tabela_total', 'a', v_per || '{"familia": "transferencias"}'::jsonb),
    jsonb_build_object('g', 'E5', 'p', 'ler_estornos', 'a', jsonb_build_object('ids', jsonb_build_array(v_mov_s), 'ate', v_hoje::text)),
    jsonb_build_object('g', 'E5', 'p', 'ler_lanc_estornados', 'a', jsonb_build_object('ate', v_hoje::text)),
    jsonb_build_object('g', 'E6', 'p', 'ler_minimos_itens', 'a', '{}'::jsonb),
    jsonb_build_object('g', 'E6', 'p', 'ler_saldo_itens', 'a', jsonb_build_object('ate', v_hoje::text)),
    jsonb_build_object('g', 'E6', 'p', 'ler_mov_itens', 'a', v_per),
    jsonb_build_object('g', 'E6', 'p', 'ler_frescor_itens', 'a', jsonb_build_object('ate', v_hoje::text)),
    jsonb_build_object('g', 'E6', 'p', 'ler_obs_itens', 'a', v_per),
    jsonb_build_object('g', 'E6', 'p', 'ler_lancamentos', 'a', v_per),
    jsonb_build_object('g', 'E7', 'p', 'ler_filial', 'a', jsonb_build_object('slug', 'f65-f68b-a1')),
    jsonb_build_object('g', 'E7', 'p', 'ler_filial', 'a', jsonb_build_object('slug', 'f65-f68b-b')),
    jsonb_build_object('g', 'E7', 'p', 'ler_filiais', 'a', '{}'::jsonb),
    jsonb_build_object('g', 'E7', 'p', 'ler_tipos_item', 'a', '{}'::jsonb)
  );

  foreach v_filial in array array[null, v_f1, v_f2]::smallint[] loop
    for v_caso in select * from jsonb_array_elements(v_casos) loop
      perform pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a,
        case when v_filial is null then v_caso ->> 'g' else 'E9' end, v_caso ->> 'p', v_filial, v_caso -> 'a');
    end loop;
  end loop;

  -- ----- E8 — a PÁGINA: a 2ª (e a 3ª) página da porta pelo cursor `proximo` da anterior = a página do espelho -----
  -- keyset: ler_estado_atual (tamanho 1)
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_estado_atual', null, '{"tamanho": 1}'::jsonb);
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_estado_atual', null,
            jsonb_build_object('tamanho', 1, 'depois_de', v_p1 -> 'proximo'));
  v_p3 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_estado_atual', null,
            jsonb_build_object('tamanho', 2, 'depois_de', v_p2 -> 'proximo'));
  create temp table f68b_cursor (nome text, ok boolean);
  insert into f68b_cursor values ('estado_atual p1 tem proximo', jsonb_typeof(v_p1 -> 'proximo') = 'string'),
                                 ('estado_atual p2 tem proximo', jsonb_typeof(v_p2 -> 'proximo') = 'string'),
                                 ('estado_atual p2 difere de p1', (v_p2 -> 'linhas') is distinct from (v_p1 -> 'linhas'));
  -- keyset: ler_ativos (ids), tamanho 2
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_ativos', null, jsonb_build_object('ids', v_ids, 'tamanho', 2));
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_ativos', null,
            jsonb_build_object('ids', v_ids, 'tamanho', 2, 'depois_de', v_p1 -> 'proximo'));
  insert into f68b_cursor values ('ativos p1 tem proximo', jsonb_typeof(v_p1 -> 'proximo') = 'string'),
                                 ('ativos p2 não repete p1', (v_p2 -> 'linhas') is distinct from (v_p1 -> 'linhas'));
  -- keyset: ler_lanc_estornados (1 linha em A; tamanho 1 → a página única sem proximo) e ler_minimos_itens (cursor inteiro)
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_minimos_itens', null, '{"tamanho": 1}'::jsonb);
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_minimos_itens', null,
            jsonb_build_object('tamanho', 1, 'depois_de', v_p1 -> 'proximo'));
  insert into f68b_cursor values ('minimos p1 tem proximo inteiro', jsonb_typeof(v_p1 -> 'proximo') = 'number');
  -- offset: ler_tabela saidas (tamanho 1)
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_tabela', null, v_per || '{"familia": "saidas", "tamanho": 1}'::jsonb);
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_tabela', null,
            v_per || jsonb_build_object('familia', 'saidas', 'tamanho', 1, 'desde', v_p1 -> 'proximo'));
  insert into f68b_cursor values ('tabela p1 tem proximo', jsonb_typeof(v_p1 -> 'proximo') = 'number'),
                                 ('tabela p2 difere de p1', (v_p2 -> 'linhas') is distinct from (v_p1 -> 'linhas'));
  -- offset: ler_estado_asof (tamanho 2) e ler_lancamentos (tamanho 1)
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_estado_asof', null,
            jsonb_build_object('data', v_hoje::text, 'tamanho', 2));
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_estado_asof', null,
            jsonb_build_object('data', v_hoje::text, 'tamanho', 2, 'desde', v_p1 -> 'proximo'));
  insert into f68b_cursor values ('asof p1 tem proximo', jsonb_typeof(v_p1 -> 'proximo') = 'number');
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_lancamentos', null, v_per || '{"tamanho": 1}'::jsonb);
  v_p2 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_lancamentos', null,
            v_per || jsonb_build_object('tamanho', 1, 'desde', v_p1 -> 'proximo'));
  insert into f68b_cursor values ('lancamentos p1 tem proximo', jsonb_typeof(v_p1 -> 'proximo') = 'number');
  -- a página de uma filial só (o consolidado é só uma das formas): ler_tabela saidas na filial 1, tamanho 1
  v_p1 := pg_temp.f68b_rodar(v_t, v_slug_a, v_mem_a, 'E8', 'ler_tabela', v_f1, v_per || '{"familia": "saidas", "tamanho": 1}'::jsonb);

  -- ----------------- as asserções -----------------
  -- Cada uma: quantos pedidos divergiram (a porta ≠ o espelho do operador, ou a porta recusou) sobre os comparados.
  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E1';
  if pg_temp.assert_zero_de('E1 estado atual, as-of, lote de ativos e anotações: a porta = o operador (jsonb, mesma ordem), com id de B no lote',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E2';
  if pg_temp.assert_zero_de('E2 chamados, retornos, devoluções ao fornecedor e envios à manutenção: a porta = o operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E3';
  if pg_temp.assert_zero_de('E3 séries mensal e curta, por motivo e resumo: a porta = o operador (a ordem da função)',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E4';
  if pg_temp.assert_zero_de('E4 as três tabelas do período e o total delas: a porta = o operador (data, created_at, id desc)',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E5';
  if pg_temp.assert_zero_de('E5 estornos de movimentação e lançamentos que estornam: a porta = o operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E6';
  if pg_temp.assert_zero_de('E6 itens (mínimos, saldo, movimentação, frescor, observações, lançamentos): a porta = o operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E7';
  if pg_temp.assert_zero_de('E7 filial (a de B não aparece), filiais e tipos de item: a porta = o operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E8';
  if pg_temp.assert_zero_de('E8 a página: a 2ª página da porta (keyset e offset, tamanho pequeno, pelo cursor proximo) = a do operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  select count(*) filter (where not ok), count(*) into v_cnt, v_univ from f68b_cursor;
  if pg_temp.assert_zero_de('E8b o cursor proximo existe onde há mais linhas (uuid no keyset, inteiro no offset) e a página seguinte difere',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  select count(*) filter (where porta is distinct from op), count(*) into v_cnt, v_univ from f68b_res where grupo = 'E9';
  if pg_temp.assert_zero_de('E9 as mesmas leituras com UMA filial de A (as duas) em vez do Consolidado: a porta = o operador',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- E10 — âncora: onde a fixture tem linha, a resposta tem linha (senão a igualdade seria "vazio = vazio")
  select count(*) filter (where coalesce(jsonb_array_length(porta), 0) = 0), count(*) into v_cnt, v_univ
    from f68b_res
   where grupo in ('E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7') and filial is null
     and not (pedido = 'ler_filial' and args ->> 'slug' = 'f65-f68b-b')                   -- a de B tem de ser vazia
     and pedido <> 'ler_minimos_itens';
  if pg_temp.assert_zero_de('E10 âncora: no Consolidado cada pedido tem linha na fixture (a de B, não) — a igualdade não é vazio = vazio',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- e a filial de B sai VAZIA pela porta (o espelho sob RLS também): a diagonal por linha
  select count(*) filter (where coalesce(jsonb_array_length(porta), 0) <> 0), count(*) into v_cnt, v_univ
    from f68b_res where pedido = 'ler_filial' and args ->> 'slug' = 'f65-f68b-b' and filial is null;
  if pg_temp.assert_zero_de('E10b a filial de B pelo slug devolve lista vazia à sessão de A (a porta e o operador)',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o lote de ativos tem ids de B e de A: a porta devolve só os de A (6 de 8)
  select count(*) filter (where jsonb_array_length(porta) <> 6), count(*) into v_cnt, v_univ
    from f68b_res where pedido = 'ler_ativos' and grupo = 'E1';
  if pg_temp.assert_zero_de('E10c o lote de 8 ids (2 de B) devolve só os 6 de A, e nenhum linha tem pessoa',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o espelho não tem pessoa em coluna nenhuma que a porta devolveu, e a porta não devolve o que o espelho não tem
  select count(*) filter (where porta::text like '%Fulano de Tal%' or porta::text like '%Setor X%'), count(*) into v_cnt, v_univ
    from f68b_res where porta is not null;
  if pg_temp.assert_zero_de('E10d nenhuma resposta da porta carrega o nome de uma pessoa da fixture (colaborador, setor)',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- a filial desativada: o Consolidado da porta traz o ativo dela (estado atual e resumo do período), as abas não a listam
  select count(*) into v_cnt from (values
      ((select count(*) from jsonb_array_elements(pg_temp.f68b_dados(v_t, v_slug_a, 'ler_estado_atual', '{}'::jsonb) -> 'linhas') l
         where l ->> 'id' = v_atin::text) <> 1),
      ((select count(*) from jsonb_array_elements(pg_temp.f68b_dados(v_t, v_slug_a, 'ler_filiais', '{}'::jsonb) -> 'linhas') l
         where l ->> 'slug' = 'f68b-inativa') <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68b_dados(v_t, v_slug_a, 'ler_filial', '{"slug": "f68b-inativa"}'::jsonb) -> 'linhas')) <> 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('E10e a filial DESATIVADA de A: o Consolidado traz o ativo dela, as abas não a listam, e ela resolve pelo slug (como no operador)',
       v_cnt, 3) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f68b_equivalencia: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
