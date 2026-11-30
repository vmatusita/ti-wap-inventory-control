import 'server-only'
import type { Json } from '@/lib/types/database'
import { fimDoDiaSP } from '@/lib/format'
import type { Periodo } from '@/lib/relatorios/periodo'
import { lerPorta, type LinhaDaLeitura } from '@/lib/supabase/publico'
import type { PedidoDeLeitura } from '@/lib/relatorios/lista-branca-porta'
import {
  CAP_ATIVOS,
  CAP_ITENS,
  CAP_LANCAMENTOS_ITEM,
  CAP_LOTE,
  CAP_LOTE_MOVIMENTACOES,
  CAP_MOVIMENTACOES,
  CAP_SALDO_ITENS_EM_NIVEIS,
  LIMITE_LOTES_PARALELOS,
  mapComLimite,
} from '@/lib/queries/relatorios/comum'
import type { FonteRelatorio } from '@/lib/relatorios/montagem/fonte'

// A FONTE DA PORTA PÚBLICA (F68B · decisões 1 e 3; decisão 30/11-1 do Johnny).
//
// O relatório AO VIVO de quem entra por senha é a MESMA montagem do operador (`relatorios/montagem/**`) — esta é a fonte
// que a alimenta, pelos pedidos de leitura FECHADOS de `relatorio_publico_dados` (um por leitura do censo, PLAN-F68B §2),
// como `anon`, por `publico.ts` (a ÚNICA via do visualizador ao banco). Nenhum client é criado aqui, e nenhuma
// tabela é lida direto.
//
// O que a fonte da porta NÃO tem, por desenho:
//   · a EMPRESA: ela sai da SESSÃO, por dentro do banco (o token do cookie → a sessão viva → a empresa); o slug da rota é
//     conferido contra ela (a diagonal);
//   · as colunas de PESSOA (colaborador, setor, o autor da anotação): o SQL não as seleciona — aqui elas chegam à
//     montagem como `null`, e a página as omite (`semPessoas`);
//   · as PENDÊNCIAS (A5/F6A): `pendencias: null`.
//
// A paginação é a da porta (`tamanho` 1.000, o cursor e `proximo`), com o MESMO teto por domínio da fonte do operador
// (os `CAP_*` de `comum.ts`, que LANÇAM acima do domínio) e os MESMOS lotes de 100 ids, até 6 em voo — o resultado é o
// mesmo conjunto, na mesma ordem: a equivalência leitura a leitura é provada no CI (`f68b_equivalencia.sql`) e a de ponta
// a ponta pelo md5 do snapshot (`scripts/perf/regua-snapshot.mts --porta`).

/** O tamanho de página que a fonte da porta pede (o máximo que `dados` aceita). */
const PAGINA_DA_PORTA = 1000
/** O lote de ids de um pedido (o máximo que `dados` aceita — e o mesmo `LOTE_IDS` da fonte do operador). */
const LOTE_DE_IDS = 100

type Cursor = 'desde' | 'depois_de'

// A FAIXA DE DATAS que `dados` aceita — a mesma de `dataISO` (1900-01-01 → 2999-12-31). A montagem calcula datas FORA dela
// por conta própria: o período ANTERIOR de um período que começa em 01/01/1900 termina em 31/12/1899. O operador lê essas
// datas sem recusa (e não acha nada); a porta recusaria o pedido inteiro ("argumentos") e derrubaria a página. Aqui a data
// fora da faixa é APROXIMADA PELA BORDA antes de ir ao banco: não há linha datada fora da faixa (as telas e o import só
// gravam `dataISO`; conferido nos dois bancos em 30/11/2026), então ler na borda devolve o mesmo nada. A validação do banco
// continua inteira — quem chama a porta direto com 1899 recebe a recusa.
const DATA_MINIMA = '1900-01-01'
const DATA_MAXIMA = '2999-12-31'
const naFaixa = (d: string): string => (d < DATA_MINIMA ? DATA_MINIMA : d > DATA_MAXIMA ? DATA_MAXIMA : d)
function datasNaFaixa(args: { [chave: string]: Json }): { [chave: string]: Json } {
  const r = { ...args }
  for (const chave of ['de', 'ate', 'data']) {
    const v = r[chave]
    if (typeof v === 'string') r[chave] = naFaixa(v)
  }
  return r
}

export function fonteDaPorta(slug: string, sessao: string): FonteRelatorio {
  /** Todas as páginas de um pedido (até o teto do domínio, que LANÇA) — ou a resposta única de um pedido sem página. */
  async function todas<P extends PedidoDeLeitura>(
    pedido: P,
    args: { [chave: string]: Json },
    cap: number,
    cursor: Cursor | null,
    limite = Number.POSITIVE_INFINITY,
  ): Promise<LinhaDaLeitura<P>[]> {
    const acc: LinhaDaLeitura<P>[] = []
    let proximo: string | number | null = null
    for (;;) {
      const pagina: { [chave: string]: Json } = datasNaFaixa(args)
      if (cursor) {
        pagina.tamanho = Math.min(PAGINA_DA_PORTA, limite - acc.length)
        if (proximo !== null) pagina[cursor] = proximo
      }
      const r = await lerPorta(pedido, slug, sessao, pagina)
      acc.push(...r.linhas)
      if (acc.length > cap)
        throw new Error(
          `porta (${pedido}): teto de paginação atingido (${cap} linhas). A leitura foi abortada de propósito — ` +
            'devolver o acumulado seria afirmar um número truncado com cara de certo.',
        )
      // um pedido sem página não tem `proximo` (a porta mudou de contrato) — antes de qualquer parada
      if (r.proximo !== null && !cursor) throw new Error(`porta (${pedido}): a porta devolveu "proximo" num pedido sem página`)
      // uma página vazia encerra (como `paginarTodos` do operador)
      if (r.proximo === null || r.linhas.length === 0 || acc.length >= limite) break
      // o cursor TEM de andar: o mesmo cursor duas vezes seria um laço sem fim até o teto
      if (r.proximo === proximo) throw new Error(`porta (${pedido}): o cursor não avançou`)
      proximo = r.proximo
    }
    return acc
  }

  /** Por lotes de ids (100), até `LIMITE_LOTES_PARALELOS` em voo; a ordem é a dos lotes (a de `ids`). */
  async function porLotes<T>(ids: readonly string[], ler: (lote: string[]) => Promise<T[]>): Promise<T[]> {
    if (ids.length === 0) return []
    const lotes: string[][] = []
    for (let i = 0; i < ids.length; i += LOTE_DE_IDS) lotes.push(ids.slice(i, i + LOTE_DE_IDS))
    return (await mapComLimite(lotes, LIMITE_LOTES_PARALELOS, ler)).flat()
  }

  const filial = (filialId: number | null): { [chave: string]: Json } => (filialId === null ? {} : { filial: filialId })
  const periodo = (p: Periodo): { [chave: string]: Json } => ({ de: p.de, ate: p.ate })

  return {
    resolverFilial: async (s) => (await lerPorta('ler_filial', slug, sessao, { slug: s })).linhas[0] ?? null,
    listarFiliais: async () => (await lerPorta('ler_filiais', slug, sessao, {})).linhas,
    estadoAtual: async (filialId) =>
      (await todas('ler_estado_atual', filial(filialId), CAP_ATIVOS, 'depois_de')).map((r) => ({
        ...r,
        colaborador_atual: null,
        setor_atual: null,
      })),
    estadoAsOf: async (filialId, data) =>
      (await todas('ler_estado_asof', { ...filial(filialId), data }, CAP_ATIVOS, 'desde')).map((r) => ({
        ...r,
        colaborador: null,
        setor: null,
      })),
    dadosAtivos: (ids) => porLotes(ids, (lote) => todas('ler_ativos', { ids: lote }, CAP_LOTE, 'depois_de')),
    chamadosAteData: (ids, ate) =>
      porLotes(ids, (lote) => todas('ler_chamados', { ids: lote, ate }, CAP_LOTE_MOVIMENTACOES, 'desde')),
    desfechosManutencao: (tipo, filialId, p) =>
      todas(
        tipo === 'retorno_manutencao' ? 'ler_retornos_manutencao' : 'ler_devolucoes_fornecedor',
        { ...filial(filialId), ...periodo(p) },
        CAP_MOVIMENTACOES,
        'desde',
      ),
    enviosManutencao: (ids, ate) =>
      porLotes(ids, (lote) => todas('ler_envios_manutencao', { ids: lote, ate }, CAP_LOTE_MOVIMENTACOES, 'desde')),
    anotacoesManutencao: (ids, ate) =>
      porLotes(ids, async (lote) =>
        // o MESMO instante da fonte do operador: o fim do dia `ate` em São Paulo
        (await todas('ler_anotacoes', { ids: lote, instante: fimDoDiaSP(naFaixa(ate)) }, CAP_LOTE, 'desde')).map((r) => ({
          ...r,
          autor: null,
        })),
      ),
    serieMensal: (filialId, p) => todas('ler_serie_mensal', { ...filial(filialId), ...periodo(p) }, CAP_MOVIMENTACOES, null),
    serieCurta: (filialId, p) =>
      todas('ler_serie_curta', { ...filial(filialId), ...periodo(p) }, CAP_MOVIMENTACOES, 'desde'),
    porMotivo: (filialId, p) => todas('ler_por_motivo', { ...filial(filialId), ...periodo(p) }, CAP_MOVIMENTACOES, null),
    resumo: (filialId, p) => todas('ler_resumo', { ...filial(filialId), ...periodo(p) }, CAP_MOVIMENTACOES, null),
    tabelaDoPeriodo: async (familia, filialId, p, limite) =>
      (
        await todas('ler_tabela', { familia, ...filial(filialId), ...periodo(p) }, CAP_MOVIMENTACOES, 'desde', limite)
      ).map((r) => ({ ...r, colaborador: null, setor: null })),
    contarTabelaDoPeriodo: async (familia, filialId, p) =>
      (await lerPorta('ler_tabela_total', slug, sessao, datasNaFaixa({ familia, ...filial(filialId), ...periodo(p) }))).linhas[0]
        ?.total ?? null,
    estornosAteData: (ids, ate) => porLotes(ids, (lote) => todas('ler_estornos', { ids: lote, ate }, CAP_LOTE, 'depois_de')),
    minimosDoCatalogo: () => todas('ler_minimos_itens', {}, CAP_ITENS, 'depois_de'),
    saldoItensEmNiveis: (filialId, ate) =>
      todas('ler_saldo_itens', { ...filial(filialId), ate }, CAP_SALDO_ITENS_EM_NIVEIS, 'desde'),
    movItens: (filialId, p) => todas('ler_mov_itens', { ...filial(filialId), ...periodo(p) }, CAP_ITENS, null),
    frescorItens: (filialId, ate) => todas('ler_frescor_itens', { ...filial(filialId), ate }, CAP_ITENS, null),
    observacoesItens: (filialId, p) =>
      todas('ler_obs_itens', { ...filial(filialId), ...periodo(p) }, CAP_LANCAMENTOS_ITEM, 'desde'),
    lancEstornadosAteData: (ate) => todas('ler_lanc_estornados', { ate }, CAP_LANCAMENTOS_ITEM, 'depois_de'),
    lancamentosDoPeriodo: async (filialId, p) =>
      (await todas('ler_lancamentos', { ...filial(filialId), ...periodo(p) }, CAP_LANCAMENTOS_ITEM, 'desde')).map((r) => ({
        ...r,
        colaborador: null,
      })),
    // A5/F6A: o visualizador por senha NÃO recebe pendências
    pendencias: null,
  }
}
