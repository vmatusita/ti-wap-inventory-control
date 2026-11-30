import 'server-only'
import { registrarFalha } from '@/lib/observabilidade'
import type { GrupoItem } from '@/lib/dominio'
import { OBS_SALDO_INICIAL } from '@/lib/dominio'
import type { Periodo } from '@/lib/relatorios/periodo'
import type {
  GrupoRelatorio,
  LinhaLancamentoItem,
  SaldoItemPeriodo,
} from '@/lib/relatorios/tipos'
import { marcaEstorno } from '@/lib/relatorios/estorno'
import { minimoDoItem, minimosDoCatalogo } from '@/lib/itens/repor'
import type { FonteRelatorio, LinhaLancamento } from './fonte'

// Itens por quantidade nos grupos 2–3 do relatório v2 (acessórios/componentes —
// OS-F3 3.6): saldo as-of + movimentação no período + carimbo de frescor + a
// última observação de cada item. Esconde itens sem nenhum sinal no filtro.
//
// F68B — A MONTAGEM: este módulo não lê o banco. As linhas vêm da FONTE (`./fonte.ts`): a do operador
// (`queries/relatorios/fonte-operador.ts`, onde mora também `lerSaldoItensEmNiveis`, a ÚNICA leitura de
// `rel_saldo_itens_filiais` do app) ou a da porta pública (`relatorios/fonte-porta.ts`).

// F32/RV-09 — o estoque MÍNIMO de cada item, para o micro-medidor da coluna
// Estoque. `itens.estoque_minimo` é régua do estoque CONSOLIDADO (migration
// 0042, comentário da coluna). Por isso quem chama só invoca esta função quando
// `filialId` é null (a aba consolidada): nas outras cinco abas, cruzar o mínimo
// consolidado com o saldo DA FILIAL geraria alarme falso — mandaria comprar o
// que está sobrando na filial ao lado. Nem vale a pena LER o catálogo fora do
// consolidado: economiza uma leitura por request em 5 das 6 abas.
//
// ⚠ E ISTO **NÃO** MUDOU NA F44, ainda que pareça. Em 01/09/2026 o aviso "repor"
// da tela `/itens` passou a seguir o filtro de filial, e a ajuda do operador foi
// reescrita para dizer isso. O RELATÓRIO é outra superfície: aqui o mínimo é um
// medidor de leitura ao lado do saldo as-of, e não há legenda nomeando o escopo
// como `/itens` passou a ter — sem essa legenda, propagar o recorte para as cinco
// abas devolveria o alarme falso sem nada na tela avisando. Se um dia for para
// mudar, o que falta é a legenda, não a conta.
//
// Sem `.eq('ativo', true)`: um item desativado no catálogo pode ainda ter saldo
// e aparecer na tabela do relatório (o filtro de exibição é o saldo, não o
// flag), e escondê-lo aqui tiraria o medidor justamente da linha que continua
// sendo exibida.
//
// A leitura (paginada, keyset pelo `id`) é da fonte, e LANÇA em erro (é assim que ela
// detecta o corte silencioso no caminho feliz), mas o mínimo é enfeite de leitura, não
// número do relatório: falhar aqui não pode derrubar a página inteira, então a exceção
// vira `registrarFalha` e lista vazia — sem catálogo, os itens ficam sem `minimo` e a
// célula volta a ser exatamente a de antes desta fase, que é a degradação certa.
async function lerMinimosDoCatalogo(
  fonte: FonteRelatorio,
): Promise<{ id: number; estoque_minimo: number }[]> {
  try {
    return await fonte.minimosDoCatalogo()
  } catch (e) {
    registrarFalha({ escopo: 'relatorios.minimos-catalogo', erro: e })
    return []
  }
}

// Grupos 2–3: saldo as-of + movimentação no período + frescor + última obs.
export async function getGruposItens(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<GrupoRelatorio[]> {
  // F60 · lote 2 — o recorte das três `rel_*_filiais` é a LISTA (`null` → todas as filiais da empresa, inclusive
  // desativadas; um id → `[id]`), resolvida DENTRO da fonte, a MESMA para as três. As observações e o catálogo, que
  // não dependem do recorte, saem no mesmo `Promise.all`.
  const [linhasSaldoTodas, linhasMov, linhasFrescor, obsRows, catalogo] = await Promise.all([
    // o saldo em dois níveis, paginado: a leitura LANÇA com o rótulo, e já devolve a linha conferida
    fonte.saldoItensEmNiveis(filialId, periodo.ate),
    fonte.movItens(filialId, periodo),
    fonte.frescorItens(filialId, periodo.ate),
    // "a última observação" de cada item: a primeira linha de cada item na ordem `created_at desc, id desc` (a fonte),
    // sem a correção de saldo do dev (F23) — o texto que o desenvolvedor escreveu para si mesmo não sai no relatório.
    fonte.observacoesItens(filialId, periodo),
    // Só a aba CONSOLIDADA (filialId null) tem medidor de mínimo — ver o comentário
    // de `lerMinimosDoCatalogo` acima para o motivo. Nas abas de filial nem vale ler
    // o catálogo: `Promise.resolve([])` deixa `minimos` vazio e `minimoDoItem`
    // devolve 0 para toda linha, que é o mesmo JSON de quando o campo não existia.
    filialId === null
      ? lerMinimosDoCatalogo(fonte)
      // Tipado explicitamente: sem isso o TS infere `never[]` para o array vazio
      // (não há contexto do outro ramo do ternário) e a união dos dois ramos do
      // Promise.all fica mais frágil do que precisa.
      : Promise.resolve<{ id: number; estoque_minimo: number }[]>([]),
  ])
  // As leituras LANÇAM (a fonte): um `data` nulo silencioso faria o relatório afirmar "nenhum lançamento no grupo"
  // (frescor) e apagar a última observação de cada item — e a geração de snapshot congelaria a afirmação.
  // `catalogo` já chega como array pronto (ou vazio): `lerMinimosDoCatalogo` absorve o próprio erro.

  // O saldo lê o NÍVEL DO TOTAL (`filial_id` NULL): `rel_saldo_itens_filiais` devolve, numa chamada, uma
  // linha por (filial do recorte, item) E uma por item com o total do recorte — que é o número que a
  // velha `rel_saldo_itens` devolvia, para qualquer recorte (`0143`). Sem o filtro, o relatório
  // contaria cada item duas vezes (na aba de uma filial: a linha dela e o total, iguais) — ou, no
  // consolidado, uma vez por filial e mais uma. Nunca a soma das linhas por filial: os clamps do total
  // não são aditivos quando um chamado atravessa filiais.
  const linhasSaldo = linhasSaldoTodas.filter((s) => s.filial_id === null)

  const movPorItem = new Map<number, { entradas: number; saidas: number }>()
  for (const m of linhasMov) {
    movPorItem.set(m.item_id, { entradas: Number(m.entradas), saidas: Number(m.saidas) })
  }
  const obsPorItem = new Map<number, string>()
  for (const o of obsRows) {
    if (o.observacao && !obsPorItem.has(o.item_id)) obsPorItem.set(o.item_id, o.observacao)
  }
  const frescorPorGrupo = new Map<GrupoItem, string | null>()
  for (const f of linhasFrescor) frescorPorGrupo.set(f.grupo, f.ultima)
  // `minimosDoCatalogo` (lib/itens/repor.ts) é a função pura que o dashboard e a
  // tela /itens já usam para a mesma travessia — reusá-la mantém UMA definição de
  // "mínimo do item" no sistema.
  const minimos = minimosDoCatalogo(catalogo)

  const porGrupo = new Map<GrupoItem, SaldoItemPeriodo[]>()
  for (const s of linhasSaldo) {
    const mov = movPorItem.get(s.item_id) ?? { entradas: 0, saidas: 0 }
    const total = Number(s.total)
    const estoque = Number(s.estoque)
    const atrelados = Number(s.atrelados)
    const falta = Number(s.falta)
    // Esconde itens sem nenhum sinal no filtro (total/estoque/atrelados/mov/falta zerados).
    if (
      total === 0 && estoque === 0 && atrelados === 0 && falta === 0 &&
      mov.entradas === 0 && mov.saidas === 0
    ) {
      continue
    }
    // F32/RV-09 — `item_id` já estava em escopo e era descartado ao montar a
    // linha; agora ele paga o cruzamento com o catálogo antes de sair. Mínimo 0
    // (item sem mínimo cadastrado, ou desativado e fora do catálogo) NÃO grava o
    // campo: o JSON de um item sem régua fica idêntico ao de antes desta fase, e
    // é `undefined` que faz o medidor não existir em vez de existir zerado.
    const minimo = minimoDoItem(minimos, s.item_id)
    const linha: SaldoItemPeriodo = {
      item: s.item,
      total,
      estoque,
      ...(minimo > 0 ? { minimo } : {}),
      atrelados,
      falta,
      entradas: mov.entradas,
      saidas: mov.saidas,
      delta: mov.entradas - mov.saidas,
      obs: obsPorItem.get(s.item_id) ?? null,
    }
    const lista = porGrupo.get(s.grupo) ?? []
    lista.push(linha)
    porGrupo.set(s.grupo, lista)
  }

  const grupos: GrupoRelatorio[] = []
  for (const grupo of ['acessorio', 'componente'] as GrupoItem[]) {
    const itens = porGrupo.get(grupo) ?? []
    grupos.push({
      grupo,
      itens,
      ultimoLancamento: frescorPorGrupo.get(grupo) ?? null,
      temAtrelados: itens.some((i) => i.atrelados > 0),
    })
  }
  return grupos
}

// ===========================================================================
// B5 (F6B) — tabela de movimentações de ITENS por quantidade no período (seção
// própria). Ao contrário de rel_mov_itens_filiais (agregado Σ por item), esta é lançamento
// a lançamento, com o item e a filial. Traz o período COMPLETO, paginado como as tabelas
// irmãs (Saídas/Entradas/Transferências) — sem teto próprio, para não truncar em silêncio
// nem exibir contador enganoso; congela junto no snapshot.
// ===========================================================================

type RawMovItemRow = LinhaLancamento

// A carga de saldos iniciais (F6C) marca os lançamentos de abertura com esta obs
// EXATA — não são movimentação do período. Predicado puro (testado): usado como
// backstop em JS do filtro do banco (defesa em profundidade). NULL não é marcador
// → aparece; o gotcha do `.neq` + NULL é resolvido no `.or` null-safe da query.
export function ehSaldoInicialGoLive(obs: string | null): boolean {
  return obs === OBS_SALDO_INICIAL
}

// Mapeia a linha crua (embeds do PostgREST) para o tipo do relatório. Puro.
export function mapLancamentoItemRow(r: RawMovItemRow): LinhaLancamentoItem {
  return {
    id: r.id,
    data: r.data,
    filial: r.filial?.nome ?? '—',
    item: r.item?.nome ?? '—',
    grupo: r.item?.grupo ?? 'acessorio',
    tipo: r.tipo,
    quantidade: Number(r.quantidade),
    chamado: r.chamado,
    colaborador: r.colaborador,
    obs: r.observacao,
    ehEstorno: r.estorna_id != null,
  }
}

// F16/T1 — quais lançamentos do período FORAM estornados, e quando. Simetria com
// `ehEstorno` (que marca o lançamento inverso): aqui um lançamento normal é
// "estornado" quando existe OUTRO com `estorna_id` apontando para ele (índice único
// `lanc_item_estorna_uidx` garante no máximo um). Map `estorna_id → data`, as-of
// `ate` (um estorno posterior ao fim do período não retroage ao snapshot congelado).
// O "primeiro estorno visto" é o da ordem da leitura (`id`).
async function buscarLancEstornadosAteData(
  fonte: FonteRelatorio,
  ate: string,
): Promise<Map<string, string>> {
  const rows = await fonte.lancEstornadosAteData(ate)
  const map = new Map<string, string>()
  for (const r of rows) if (r.estorna_id && !map.has(r.estorna_id)) map.set(r.estorna_id, r.data)
  return map
}

export async function getLancamentosItensPeriodo(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<LinhaLancamentoItem[]> {
  // Período COMPLETO, na ordem VISÍVEL (`data desc, created_at desc, id desc`), sem os lançamentos de saldo inicial da
  // carga (F6C) e sem a correção de saldo do dev (F23) — a leitura é da fonte.
  const [rows, estornados] = await Promise.all([
    fonte.lancamentosDoPeriodo(filialId, periodo),
    buscarLancEstornadosAteData(fonte, periodo.ate),
  ])
  // Backstop em JS do filtro da carga (defesa em profundidade — testado).
  return rows
    .filter((r) => !ehSaldoInicialGoLive(r.observacao))
    .map((r) => ({ ...mapLancamentoItemRow(r), ...marcaEstorno(estornados.get(r.id)) }))
}
