-- =====================================================================================================================
-- 0214_porta_leituras_movimentacoes.sql — F68B (30/11/2026): as LEITURAS do relatório ao vivo pela porta — família
-- MOVIMENTAÇÕES
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma linha muda)
--
-- A segunda das três auxiliares de leitura da porta (as regras comuns estão no cabeçalho da 0213: a empresa da SESSÃO,
-- já derivada, filtrando toda tabela; security invoker, search_path vazio, sem EXECUTE para ninguém; a página com
-- `tamanho`, o cursor e `proximo`). Esta, a família MOVIMENTAÇÕES:
--   · o último chamado de um lote de ativos (`ler_chamados`) e os casos de manutenção (`ler_retornos_manutencao`,
--     `ler_devolucoes_fornecedor`, `ler_envios_manutencao`);
--   · a série do período (`ler_serie_mensal` pela rel_mov_por_mes_filiais; `ler_serie_curta` linha a linha);
--   · saídas e devoluções por motivo (`ler_por_motivo`) e o resumo (`ler_resumo`), pelas `rel_*_filiais` no RECORTE da
--     empresa (`p_recorte`), na ordem da função;
--   · as três tabelas do período (`ler_tabela`, por FAMÍLIA — os tipos de cada uma são os de `TIPOS_DA_TABELA` em
--     `src/lib/relatorios/montagem/fonte.ts`, conferidos por `fronteira-viewer.test.ts`) e o total delas
--     (`ler_tabela_total`), com os dois marcadores de exclusão do operador (a carga go-live e o import de startup);
--   · os estornos de um lote de movimentações (`ler_estornos`, SEM filtro de filial — o estorno grava a filial ATUAL do
--     ativo; a marca de uma saída de uma filial pode vir de um estorno gravado em outra, da MESMA empresa).
-- As consultas espelham as da fonte do operador (`fonte-operador.ts`) coluna a coluna, filtro a filtro e na MESMA ordem —
-- os embeds do PostgREST (ativo, filial, destino, motivo) viram `left join` pelo par da FK composta —, menos as colunas de
-- PESSOA da movimentação, que não são selecionadas.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.relatorio_publico_ler_movimentacoes(p_pedido text, p_empresa uuid, p_filial smallint, p_recorte smallint[], p_args jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_tam     int := coalesce((p_args ->> 'tamanho')::int, 1000);
  v_desde   int := coalesce((p_args ->> 'desde')::int, 0);
  v_depois  uuid := case when jsonb_typeof(p_args -> 'depois_de') = 'string' then (p_args ->> 'depois_de')::uuid end;
  v_de      date := (p_args ->> 'de')::date;
  v_ate     date := (p_args ->> 'ate')::date;
  v_ids     uuid[] := array(select x::uuid from jsonb_array_elements_text(coalesce(p_args -> 'ids', '[]'::jsonb)) as x);
  v_tipos   public.tipo_movimentacao[];
  v_destino boolean;
  v_linhas  jsonb;
  v_n       int;
begin
  if p_empresa is null then
    return null;
  end if;

  -- o último chamado (até a data) de um lote de ativos — os ids, só DA EMPRESA; offset por (created_at desc, id desc)
  if p_pedido = 'ler_chamados' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.created_at, m.id,
                   jsonb_build_object('ativo_id', m.ativo_id, 'chamado', m.chamado, 'created_at', m.created_at) as l
              from public.movimentacoes m
             where m.empresa_id = p_empresa
               and m.ativo_id = any (v_ids)
               and m.chamado is not null
               and m.data <= v_ate
             order by m.created_at desc, m.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- o desfecho de um caso de manutenção no período (o retorno, ou a devolução ao fornecedor), no recorte
  if p_pedido in ('ler_retornos_manutencao', 'ler_devolucoes_fornecedor') then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.created_at, m.id,
                   jsonb_build_object('ativo_id', m.ativo_id, 'data', m.data, 'observacao', m.observacao) as l
              from public.movimentacoes m
             where m.empresa_id = p_empresa
               and m.tipo = (case p_pedido when 'ler_retornos_manutencao' then 'retorno_manutencao'
                                           else 'devolucao_fornecedor' end)::public.tipo_movimentacao
               and m.data >= v_de
               and m.data <= v_ate
               and (p_filial is null or m.filial_id = p_filial)
             order by m.created_at desc, m.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- os envios à manutenção (até a data) de um lote de ativos — os ids, só DA EMPRESA
  if p_pedido = 'ler_envios_manutencao' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.created_at, m.id,
                   jsonb_build_object('ativo_id', m.ativo_id, 'data', m.data, 'observacao', m.observacao,
                                      'chamado', m.chamado, 'chamado_fornecedor', m.chamado_fornecedor,
                                      'created_at', m.created_at) as l
              from public.movimentacoes m
             where m.empresa_id = p_empresa
               and m.ativo_id = any (v_ids)
               and m.tipo = 'envio_manutencao'
               and m.data <= v_ate
             order by m.created_at desc, m.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- a série MENSAL do período, pela função do relatório, no recorte da empresa (a ordem da função)
  if p_pedido = 'ler_serie_mensal' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('mes', r.mes, 'tipo', r.tipo, 'total', r.total) order by r.k), '[]'::jsonb)
      into v_linhas
      from public.rel_mov_por_mes_filiais(p_recorte, v_de, v_ate) with ordinality as r(mes, tipo, total, k);
    return jsonb_build_object('linhas', v_linhas, 'proximo', 'null'::jsonb);
  end if;

  -- a série CURTA (dia/semana): as saídas e devoluções do período, linha a linha; offset por (data, id)
  if p_pedido = 'ler_serie_curta' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.data, x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.data, m.id, jsonb_build_object('data', m.data, 'tipo', m.tipo) as l
              from public.movimentacoes m
             where m.empresa_id = p_empresa
               and m.data >= v_de
               and m.data <= v_ate
               and m.tipo in ('saida', 'devolucao')
               and (p_filial is null or m.filial_id = p_filial)
             order by m.data, m.id
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- saídas e devoluções por motivo, pela função do relatório (a ordem da função)
  if p_pedido = 'ler_por_motivo' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('tipo', r.tipo, 'motivo', r.motivo, 'total', r.total) order by r.k), '[]'::jsonb)
      into v_linhas
      from public.rel_por_motivo_filiais(p_recorte, v_de, v_ate) with ordinality as r(tipo, motivo, total, k);
    return jsonb_build_object('linhas', v_linhas, 'proximo', 'null'::jsonb);
  end if;

  -- o resumo do período, pela função do relatório (a ordem da função: é ela que ordena as categorias de cada motivo)
  if p_pedido = 'ler_resumo' then
    if v_de is null or v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('tipo', r.tipo, 'filial_slug', r.filial_slug, 'filial_nome', r.filial_nome,
                                                 'motivo', r.motivo, 'categoria', r.categoria, 'total', r.total)
                              order by r.k), '[]'::jsonb)
      into v_linhas
      from public.rel_resumo_filiais(p_recorte, v_de, v_ate) with ordinality as r(tipo, filial_slug, filial_nome, motivo, categoria, total, k);
    return jsonb_build_object('linhas', v_linhas, 'proximo', 'null'::jsonb);
  end if;

  -- as três tabelas do período (e o total delas): a FAMÍLIA dá os tipos e se a filial casa também pelo destino
  if p_pedido in ('ler_tabela', 'ler_tabela_total') then
    if v_de is null or v_ate is null then
      return null;
    end if;
    v_tipos := case p_args ->> 'familia'
                 when 'saidas' then array['saida', 'emprestimo']::public.tipo_movimentacao[]
                 when 'entradas' then array['devolucao', 'compra', 'troca']::public.tipo_movimentacao[]
                 when 'transferencias' then array['transferencia']::public.tipo_movimentacao[]
               end;
    if v_tipos is null then
      return null;
    end if;
    -- a transferência aparece nas DUAS filiais: origem OU destino
    v_destino := (p_args ->> 'familia') = 'transferencias';

    if p_pedido = 'ler_tabela_total' then
      select count(*) into v_n
        from public.movimentacoes m
       where m.empresa_id = p_empresa
         and m.tipo = any (v_tipos)
         and m.data >= v_de
         and m.data <= v_ate
         and (m.observacao is null or m.observacao <> 'carga go-live')
         and (m.observacao is null or m.observacao not like 'import startup%')
         and (p_filial is null
              or m.filial_id = p_filial
              or (v_destino and m.filial_destino_id = p_filial));
      return jsonb_build_object('linhas', jsonb_build_array(jsonb_build_object('total', v_n)), 'proximo', 'null'::jsonb);
    end if;

    select coalesce(jsonb_agg(x.l order by x.data desc, x.created_at desc, x.id desc), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.data, m.created_at, m.id,
                   jsonb_build_object(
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
              left join public.ativos a on a.empresa_id = m.empresa_id and a.id = m.ativo_id
              left join public.filiais f on f.empresa_id = m.empresa_id and f.id = m.filial_id
              left join public.filiais d on d.empresa_id = m.empresa_id and d.id = m.filial_destino_id
              left join public.motivos mo on mo.empresa_id = m.empresa_id and mo.codigo = m.motivo
             where m.empresa_id = p_empresa
               and m.tipo = any (v_tipos)
               and m.data >= v_de
               and m.data <= v_ate
               and (m.observacao is null or m.observacao <> 'carga go-live')
               and (m.observacao is null or m.observacao not like 'import startup%')
               and (p_filial is null
                    or m.filial_id = p_filial
                    or (v_destino and m.filial_destino_id = p_filial))
             order by m.data desc, m.created_at desc, m.id desc
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- os estornos (até a data) de um lote de movimentações — SEM filtro de filial, só DA EMPRESA; keyset pelo id
  if p_pedido = 'ler_estornos' then
    if v_ate is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select m.id, jsonb_build_object('id', m.id, 'estorno_de', m.estorno_de, 'data', m.data) as l
              from public.movimentacoes m
             where m.empresa_id = p_empresa
               and m.estorno_de = any (v_ids)
               and m.tipo = 'estorno'
               and m.data <= v_ate
               and (v_depois is null or m.id > v_depois)
             order by m.id
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then v_linhas -> (v_tam - 1) -> 'id' else 'null'::jsonb end);
  end if;

  return null;
end $$;

comment on function public.relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb) is
  'F68B (0214): as leituras da família MOVIMENTAÇÕES do relatório ao vivo pela porta (chamados, casos de manutenção, séries, por motivo, resumo, as três tabelas do período e o total delas, estornos) — as consultas da fonte do operador, sem as colunas de pessoa, com toda tabela filtrada pela empresa da SESSÃO. security invoker, sem EXECUTE para ninguém: só o dono a chama, de dentro de relatorio_publico_dados.';

revoke all on function public.relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb) from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   a função existe, é INVOKER, search_path vazio, ninguém a executa (catalogo_secdef.sql 4c); o md5 do prosrc é o do CI.
--
-- ROLLBACK (supabase/rollback/F68B-desfaz.sql, depois do revert do PR de código e do deploy):
--   drop function public.relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb);
