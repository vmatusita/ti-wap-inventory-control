-- =====================================================================================================================
-- 0213_porta_leituras_ativos.sql — F68B (30/11/2026): as LEITURAS do relatório ao vivo pela porta — família ATIVOS
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma linha muda)
--
-- O relatório ao vivo de quem entra por senha é a MESMA montagem do operador (`src/lib/relatorios/montagem/**`, decisão
-- 30/11-1 do Johnny), alimentada por PEDIDOS DE LEITURA fechados de `relatorio_publico_dados` (a 0216 os acrescenta à
-- lista fechada). Cada pedido confere a sessão, deriva a EMPRESA por dentro, confere a filial pedida contra as filiais
-- dessa empresa, valida os argumentos — e só então chama UMA das três auxiliares por família de tabela (esta e as da
-- 0214/0215), que devolve as linhas da página.
--
-- Esta, a família ATIVOS: o estado de hoje (`ler_estado_atual`), o estado AS-OF (`ler_estado_asof`), os dados de um lote
-- de ativos (`ler_ativos`) e as anotações dos casos de manutenção (`ler_anotacoes`). As consultas espelham, coluna a
-- coluna, filtro a filtro e na MESMA ordem, as da fonte do operador (`src/lib/queries/relatorios/fonte-operador.ts`) —
-- menos as colunas de PESSOA, que não são selecionadas (decisão 5): nem o colaborador e o setor do ativo, nem os da
-- linha as-of, nem o autor da anotação.
--
-- AS TRÊS REGRAS DE TODA AUXILIAR DA PORTA:
--   · a EMPRESA chega já derivada da sessão (`p_empresa`, nunca do chamador): toda tabela é filtrada por
--     `empresa_id = p_empresa` — inclusive as linhas pedidas POR ID (a diagonal por linha: um id de outra empresa não
--     volta, como um id inexistente); o as-of recebe o RECORTE (`p_recorte`) já montado com as filiais da empresa;
--   · `security INVOKER`, `search_path = ''`, nomes qualificados, e SEM EXECUTE PARA NINGUÉM (nem anon, nem
--     authenticated, nem service_role, nem PUBLIC): só o dono a chama, de dentro de `relatorio_publico_dados` (definer).
--     Invoker de propósito: um EXECUTE dado por engano a `anon` faria a chamada correr COMO `anon`, e a RLS devolveria
--     zero linha — uma definer, ao contrário, abriria a empresa que o chamador escolhesse (asserção 4c de
--     catalogo_secdef.sql);
--   · a página: `tamanho` (1–1.000, padrão 1.000) e o cursor (`depois_de` no keyset pelo id; `desde` no offset), e a
--     resposta `{"linhas": [...], "proximo": <cursor|null>}` — `proximo` só quando há mais. Argumento obrigatório
--     faltando devolve NULL (`dados` responde a recusa "argumentos"). Os argumentos chegam VALIDADOS por `dados`.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.relatorio_publico_ler_ativos(p_pedido text, p_empresa uuid, p_filial smallint, p_recorte smallint[], p_args jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_tam    int := coalesce((p_args ->> 'tamanho')::int, 1000);
  v_desde  int := coalesce((p_args ->> 'desde')::int, 0);
  v_depois uuid := case when jsonb_typeof(p_args -> 'depois_de') = 'string' then (p_args ->> 'depois_de')::uuid end;
  v_data   date := (p_args ->> 'data')::date;
  v_inst   timestamptz := (p_args ->> 'instante')::timestamptz;
  v_ids    uuid[] := array(select x::uuid from jsonb_array_elements_text(coalesce(p_args -> 'ids', '[]'::jsonb)) as x);
  v_linhas jsonb;
  v_n      int;
begin
  if p_empresa is null then
    return null;
  end if;

  -- o estado de HOJE (o caminho rápido): `ativos` fora das duas baixas, no recorte; keyset pelo id
  if p_pedido = 'ler_estado_atual' then
    select coalesce(jsonb_agg(x.l order by x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select a.id,
                   jsonb_build_object('id', a.id, 'categoria', a.categoria, 'marca', a.marca, 'modelo', a.modelo,
                                      'filial_id', a.filial_id, 'status', a.status) as l
              from public.ativos a
             where a.empresa_id = p_empresa
               and a.status not in ('descartado', 'devolvido_fornecedor')
               and (p_filial is null or a.filial_id = p_filial)
               and (v_depois is null or a.id > v_depois)
             order by a.id
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then v_linhas -> (v_tam - 1) -> 'id' else 'null'::jsonb end);
  end if;

  -- o estado AS-OF numa data: a reconstrução exata (uma linha por ativo), no recorte da empresa; offset por ativo_id
  if p_pedido = 'ler_estado_asof' then
    if v_data is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.ativo_id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select r.ativo_id,
                   jsonb_build_object('ativo_id', r.ativo_id, 'categoria', r.categoria, 'marca', r.marca,
                                      'modelo', r.modelo, 'filial_id', r.filial_id, 'status', r.status) as l
              from public.rel_estoque_asof_filiais(p_recorte, v_data) r
             order by r.ativo_id
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  -- os dados estáticos de um lote de ativos (os reservados e a manutenção): os ids, só DA EMPRESA; keyset pelo id
  if p_pedido = 'ler_ativos' then
    select coalesce(jsonb_agg(x.l order by x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select a.id,
                   jsonb_build_object('id', a.id, 'patrimonio', a.patrimonio, 'marca', a.marca, 'modelo', a.modelo,
                                      'filial_id', a.filial_id) as l
              from public.ativos a
             where a.empresa_id = p_empresa
               and a.id = any (v_ids)
               and (v_depois is null or a.id > v_depois)
             order by a.id
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then v_linhas -> (v_tam - 1) -> 'id' else 'null'::jsonb end);
  end if;

  -- as anotações de um lote de ativos até um instante (o fim do dia em SP, calculado pelo servidor): o texto e a data,
  -- nunca o autor; os ids, só DA EMPRESA; offset por (created_at, id)
  if p_pedido = 'ler_anotacoes' then
    if v_inst is null then
      return null;
    end if;
    select coalesce(jsonb_agg(x.l order by x.created_at, x.id), '[]'::jsonb), count(*)
      into v_linhas, v_n
      from (select n.created_at, n.id,
                   jsonb_build_object('ativo_id', n.ativo_id, 'texto', n.texto, 'created_at', n.created_at) as l
              from public.anotacoes n
             where n.empresa_id = p_empresa
               and n.ativo_id = any (v_ids)
               and n.created_at <= v_inst
             order by n.created_at, n.id
             offset v_desde
             limit v_tam + 1) x;
    return jsonb_build_object(
      'linhas', case when v_n > v_tam then v_linhas - v_tam else v_linhas end,
      'proximo', case when v_n > v_tam then to_jsonb(v_desde + v_tam) else 'null'::jsonb end);
  end if;

  return null;
end $$;

comment on function public.relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb) is
  'F68B (0213): as leituras da família ATIVOS do relatório ao vivo pela porta (ler_estado_atual, ler_estado_asof, ler_ativos, ler_anotacoes) — as consultas da fonte do operador, sem as colunas de pessoa, com toda tabela filtrada pela empresa da SESSÃO (que chega de relatorio_publico_dados, por dentro). security invoker, sem EXECUTE para ninguém: só o dono a chama, de dentro de dados.';

revoke all on function public.relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb) from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   a função existe, é INVOKER, search_path vazio, e nem anon, nem authenticated, nem service_role, nem PUBLIC a executam
--   (catalogo_secdef.sql 4c); o md5 do prosrc é o do CI. Nenhum advisor novo (não é definer, ninguém a executa).
--
-- ROLLBACK (supabase/rollback/F68B-desfaz.sql — o ÚLTIMO bloco na ordem inversa 0217 → 0213, e só DEPOIS do revert do PR
-- de código e do deploy): drop function public.relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb);
