-- =====================================================================================================================
-- 0215_porta_leituras_itens.sql — F68B (30/11/2026): as LEITURAS do relatório ao vivo pela porta — família ITENS
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma linha muda)
--
-- A terceira das três auxiliares de leitura da porta (as regras comuns estão no cabeçalho da 0213: a empresa da SESSÃO,
-- já derivada, filtrando toda tabela; security invoker, search_path vazio, sem EXECUTE para ninguém; a página com
-- `tamanho`, o cursor e `proximo`). Esta, a família ITENS:
--   · o mínimo do catálogo (`ler_minimos_itens`, só o Consolidado o pede; keyset pelo id inteiro);
--   · o saldo em dois níveis (`ler_saldo_itens`, a rel_saldo_itens_filiais no RECORTE da empresa, na ordem total que o
--     operador impõe), a movimentação (`ler_mov_itens`) e o frescor (`ler_frescor_itens`) por grupo;
--   · a última observação de cada item (`ler_obs_itens`, sem a correção de saldo do dev), os estornos de itens
--     (`ler_lanc_estornados`) e os lançamentos do período (`ler_lancamentos`, sem o saldo inicial da carga nem a
--     correção do dev) — com o item e a filial que o operador lê pelos embeds, aqui por `left join` pelo par da FK
--     composta.
-- As consultas espelham as da fonte do operador (`fonte-operador.ts`), menos o COLABORADOR do lançamento, que não é
-- selecionado.
-- ⚠ O CATÁLOGO DE ITENS NAS DUAS `rel_*` (achado do roteiro de equivalência, `tests/f68b_equivalencia.sql`, antes de
-- qualquer apply). `rel_saldo_itens_filiais` e `rel_mov_itens_filiais` (0143) são INVOKER e percorrem `public.itens`
-- INTEIRO (o `cross join` dos níveis; o `from itens left join lancamentos`) — o recorte de filiais só limita os
-- lançamentos. Para o operador quem corta o catálogo das outras empresas é a RLS de `itens`; aqui a auxiliar roda com o
-- dono de `relatorio_publico_dados`, que passa por cima da RLS — sem o filtro abaixo, a sessão de A veria os itens de B
-- (nome e grupo) com saldo zero. Os dois ramos filtram cada linha pelo item DA EMPRESA DA SESSÃO, e a ordem da função
-- (o `with ordinality`) fica intacta.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.relatorio_publico_ler_itens(p_pedido text, p_empresa uuid, p_filial smallint, p_recorte smallint[], p_args jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_tam      int := coalesce((p_args ->> 'tamanho')::int, 1000);
  v_desde    int := coalesce((p_args ->> 'desde')::int, 0);
  v_depois   uuid := case when jsonb_typeof(p_args -> 'depois_de') = 'string' then (p_args ->> 'depois_de')::uuid end;
  v_depois_n int := case when jsonb_typeof(p_args -> 'depois_de') = 'number' then (p_args ->> 'depois_de')::int end;
  v_de       date := (p_args ->> 'de')::date;
  v_ate      date := (p_args ->> 'ate')::date;
  v_linhas   jsonb;
  v_n        int;
begin
  if p_empresa is null then
    return null;
  end if;

  -- o mínimo do catálogo (o medidor da coluna Estoque, só no Consolidado); keyset pelo id INTEIRO do item
  if p_pedido = 'ler_minimos_itens' then
    select coalesce(jsonb_agg(x.j order by x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select i.id, jsonb_build_object('id', i.id, 'estoque_minimo', i.estoque_minimo) as j
              from public.itens i
             where i.empresa_id = p_empresa
               and (v_depois_n is null or i.id > v_depois_n)
             order by i.id
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then v_linhas -> (v_tam - 1) -> 'id' else 'null'::jsonb end);
  end if;

  -- o saldo em DOIS NÍVEIS numa data, pela função do relatório, no recorte da empresa; a ordem TOTAL que o operador impõe
  if p_pedido = 'ler_saldo_itens' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.j order by x.filial_id nulls first, x.grupo, x.ordem, x.item, x.item_id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select r.filial_id, r.grupo, r.ordem, r.item, r.item_id,
                   jsonb_build_object('filial_id', r.filial_id, 'item_id', r.item_id, 'item', r.item, 'grupo', r.grupo,
                                      'ordem', r.ordem, 'total', r.total, 'estoque', r.estoque,
                                      'atrelados', r.atrelados, 'falta', r.falta) as j
              from public.rel_saldo_itens_filiais(p_recorte, v_ate) r
             -- o catálogo DA EMPRESA (a função percorre `itens` inteiro; ver o cabeçalho)
             where exists (select 1 from public.itens i where i.empresa_id = p_empresa and i.id = r.item_id)
             order by r.filial_id nulls first, r.grupo, r.ordem, r.item, r.item_id
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- a movimentação de itens no período, pela função do relatório (a ordem da função)
  if p_pedido = 'ler_mov_itens' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('item_id', r.item_id, 'item', r.item, 'grupo', r.grupo, 'ordem', r.ordem,
                                                 'entradas', r.entradas, 'saidas', r.saidas) order by r.k), '[]'::jsonb)
      into v_linhas
      from public.rel_mov_itens_filiais(p_recorte, v_de, v_ate) with ordinality as r(item_id, item, grupo, ordem, entradas, saidas, k)
     -- o catálogo DA EMPRESA (a função percorre `itens` inteiro; ver o cabeçalho)
     where exists (select 1 from public.itens i where i.empresa_id = p_empresa and i.id = r.item_id);
    return jsonb_build_object('linhas', v_linhas, 'proximo', 'null'::jsonb);
  end if;

  -- o frescor (o último lançamento) por grupo, pela função do relatório (a ordem da função)
  if p_pedido = 'ler_frescor_itens' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('grupo', r.grupo, 'ultima', r.ultima) order by r.k), '[]'::jsonb)
      into v_linhas
      from public.rel_frescor_itens_filiais(p_recorte, v_ate) with ordinality as r(grupo, ultima, k);
    return jsonb_build_object('linhas', v_linhas, 'proximo', 'null'::jsonb);
  end if;

  -- as observações dos lançamentos do período (a última por item é da montagem), sem a correção de saldo do dev;
  -- offset por (created_at desc, id desc)
  if p_pedido = 'ler_obs_itens' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.j order by x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select l.created_at, l.id,
                   jsonb_build_object('item_id', l.item_id, 'observacao', l.observacao, 'data', l.data,
                                      'created_at', l.created_at) as j
              from public.lancamentos_item l
             where l.empresa_id = p_empresa
               and l.observacao is not null
               and l.forcado = false
               and l.data >= v_de
               and l.data <= v_ate
               and (p_filial is null or l.filial_id = p_filial)
             order by l.created_at desc, l.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- os lançamentos que ESTORNAM outro (até a data) — da empresa; keyset pelo id
  if p_pedido = 'ler_lanc_estornados' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.j order by x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select l.id, jsonb_build_object('id', l.id, 'estorna_id', l.estorna_id, 'data', l.data) as j
              from public.lancamentos_item l
             where l.empresa_id = p_empresa
               and l.estorna_id is not null
               and l.data <= v_ate
               and (v_depois is null or l.id > v_depois)
             order by l.id
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then v_linhas -> (v_tam - 1) -> 'id' else 'null'::jsonb end);
  end if;

  -- os lançamentos do período (a tabela de itens), sem o saldo inicial da carga e sem a correção do dev, com o item e a
  -- filial; offset por (data desc, created_at desc, id desc) — a ordem VISÍVEL
  if p_pedido = 'ler_lancamentos' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.j order by x.data desc, x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select l.data, l.created_at, l.id,
                   jsonb_build_object(
                     'id', l.id, 'data', l.data, 'tipo', l.tipo, 'quantidade', l.quantidade, 'chamado', l.chamado,
                     'observacao', l.observacao, 'estorna_id', l.estorna_id,
                     'item', case when i.id is null then null else jsonb_build_object('nome', i.nome, 'grupo', i.grupo) end,
                     'filial', case when f.id is null then null else jsonb_build_object('nome', f.nome) end
                   ) as j
              from public.lancamentos_item l
              left join public.itens i on i.empresa_id = l.empresa_id and i.id = l.item_id
              left join public.filiais f on f.empresa_id = l.empresa_id and f.id = l.filial_id
             where l.empresa_id = p_empresa
               and l.data >= v_de
               and l.data <= v_ate
               and (l.observacao is null or l.observacao <> 'saldo inicial (go-live)')
               and l.forcado = false
               and (p_filial is null or l.filial_id = p_filial)
             order by l.data desc, l.created_at desc, l.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  return null;
end $$;

comment on function public.relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb) is
  'F68B (0215): as leituras da família ITENS do relatório ao vivo pela porta (mínimos, saldo em dois níveis, movimentação, frescor, observações, estornos e lançamentos do período) — as consultas da fonte do operador, sem o colaborador do lançamento, com toda tabela filtrada pela empresa da SESSÃO. security invoker, sem EXECUTE para ninguém: só o dono a chama, de dentro de relatorio_publico_dados.';

revoke all on function public.relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb) from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   a função existe, é INVOKER, search_path vazio, ninguém a executa (catalogo_secdef.sql 4c); o md5 do prosrc é o do CI.
--
-- ROLLBACK (supabase/rollback/F68B-desfaz.sql, depois do revert do PR de código e do deploy):
--   drop function public.relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb);
