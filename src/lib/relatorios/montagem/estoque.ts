import 'server-only'
import { registrarFalha } from '@/lib/observabilidade'
import { parseISO, differenceInCalendarDays } from 'date-fns'
import type { CategoriaAtivo, StatusAtivo } from '@/lib/dominio'
import { CATEGORIA_ORDEM, STATUS_ORDEM } from '@/lib/dominio'
import { dataEmSP, hojeISO } from '@/lib/format'
import type { Periodo } from '@/lib/relatorios/periodo'
import type {
  ContagemCategoria,
  EstoqueCatStatus,
  ItemModelo,
  ItemReservado,
  KpisRelatorio,
  ManutencaoCaso,
  ModelosPorCategoria,
  SerieEstado,
} from '@/lib/relatorios/tipos'
import {
  MIN_PONTOS_SERIE_ESTADO,
  datasDaSerieEstado,
  montarPontosEstado,
} from '@/lib/relatorios/serie-estado'
import { modeloDe, ultimoPorAtivo } from '@/lib/queries/relatorios/comum'
import type { FonteRelatorio } from './fonte'

// F68B — A MONTAGEM: este módulo não lê o banco. As leituras vêm da FONTE (`./fonte.ts`): a do operador
// (`queries/relatorios/fonte-operador.ts`, as consultas de sempre) ou a da porta pública (`relatorios/fonte-porta.ts`).
// O que fica aqui é a regra do relatório — a escolha do caminho rápido, os agregados, os casos de manutenção.
//
// Estoque no fim do período: KPIs, categoria × status, disponíveis por modelo,
// reservados e manutenção — TUDO derivado do estado reconstruído AS-OF (OS-F3
// 3.5/3.6). Estado atual = fast path barato (período terminando hoje); passado =
// reconstrução exata via rel_estoque_asof_filiais. Fonte unificada do relatório v2 (ao vivo
// e snapshot). `descartado` nunca entra (baixa). F60: o dashboard deixou de ler o
// estado — conta por `rel_contagem_status_filiais` (`queries/dashboard.ts`), com a
// MESMA regra de KPI em `kpisDeContagens`, logo abaixo de `kpisDeEstado`.

// Estado de um ativo (atual ou as-of). Fonte unificada dos KPIs, categoria×
// status, disponíveis por modelo, reservados e manutenção.
export type EstadoAtivo = {
  ativo_id: string
  categoria: CategoriaAtivo
  marca: string | null
  modelo: string | null
  filial_id: number
  status: StatusAtivo
  colaborador: string | null
  setor: string | null
}

// Fast path (§7): período terminando hoje → estado derivado atual (barato).
// Período no passado → rel_estoque_asof_filiais (reconstrução exata, par mov+estorno se
// anula). `descartado` nunca entra (baixa).
export async function lerEstadoAtivos(
  fonte: FonteRelatorio,
  filialId: number | null,
  ate: string,
): Promise<EstadoAtivo[]> {
  if (ate >= hojeISO()) {
    const linhas = await fonte.estadoAtual(filialId)
    return linhas.map((r) => ({
      ativo_id: r.id,
      categoria: r.categoria,
      marca: r.marca,
      modelo: r.modelo,
      filial_id: r.filial_id,
      status: r.status,
      colaborador: r.colaborador_atual,
      setor: r.setor_atual,
    }))
  }

  // Período no passado → a reconstrução exata (`rel_estoque_asof_filiais`, uma linha por ativo, na ordem de
  // `ativo_id`). A leitura, a paginação e a forma são da fonte; a filial do as-of é a CALCULADA na data.
  const linhas = await fonte.estadoAsOf(filialId, ate)
  return linhas.map((r) => ({
    ativo_id: r.ativo_id,
    categoria: r.categoria,
    marca: r.marca,
    modelo: r.modelo,
    filial_id: r.filial_id,
    status: r.status,
    colaborador: r.colaborador,
    setor: r.setor,
  }))
}

// F32/RV-06 — "Evolução do estoque": um ponto de `em_estoque` por semana
// encerrada dentro do período, reconstruído AS-OF.
//
// SEM migration e SEM RPC nova (restrição da ordem): cada ponto é uma chamada de
// `lerEstadoAtivos`, que já sabe escolher entre o fast path (data ≥ hoje) e a
// reconstrução exata via `rel_estoque_asof_filiais`. As datas vêm da régua pura
// `datasDaSerieEstado`, que TAMBÉM é o teto de custo — ver ali o orçamento novo
// (6 leituras no pior caso, não mais 9).
//
// F32-pós (revisão de custo) — DOIS cortes, nenhum muda a forma do card:
// (a) REUSO DO ÚLTIMO PONTO. O último ponto da série é sempre `periodo.ate`, e
// `getSnapshotRelatorioV2` já lê `lerEstadoAtivos(..., periodo.ate)` como
// `estado` no MESMO Promise.all — reconstruir de novo aqui seria a MESMA leitura
// duas vezes dentro do mesmo request. `estadoNoFim` é essa promise já em voo,
// hoisted pelo chamador; quando a data do ponto bate com `periodo.ate` ela é
// reaproveitada em vez de disparar `lerEstadoAtivos` outra vez.
// (b) TETO MENOR. `MAX_SEMANAS_SERIE_ESTADO` caiu de 8 para 6 — ver serie-estado.ts.
//
// Devolve `undefined` — não uma série vazia — quando o período não junta pontos
// suficientes: é a diferença entre "o card não se aplica aqui" e "o card está
// vazio", e é `undefined` que faz o campo opcional simplesmente não existir no
// JSON congelado (o que mantém snapshots pré-F32 e pós-F32 com a MESMA forma).
//
// DEGRADAÇÃO: o card é opcional e decorativo (`serieEstado?` em tipos.ts) — ele
// não pode derrubar as contagens que não dependem dele. Por isso o corpo inteiro
// vive num try/catch: se qualquer uma das reconstruções as-of falhar (a RPC
// `rel_estoque_asof_filiais` lança em erro, ver `lerEstadoAtivos`), a rejeição é
// registrada com `registrarFalha` e a função devolve `undefined` — o mesmo valor
// que "período curto demais" já produz, e que o resto do sistema já sabe tratar
// como "sem card". Sem o try/catch, essa rejeição subiria pelo `Promise.all` de
// `getSnapshotRelatorioV2` e derrubaria a rota inteira (500) por causa de um
// card acessório — o mesmo cuidado que `itens.ts` já toma para dado decorativo.
//
// Esta função só ACRESCENTA leitura: nenhuma agregação existente passa por aqui,
// e o número de cada ponto é contado com a mesma régra de `kpisDeEstado` (as duas
// baixas terminais já saem de `lerEstadoAtivos`).
export async function getSerieEstado(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
  // Promise já em voo (hoisted por getSnapshotRelatorioV2) do estado no fim do
  // período — ver o corte (a) acima. Opcional: chamadores fora do snapshot v2
  // (se algum dia existirem) seguem funcionando sem reuso, só sem o desconto.
  estadoNoFim?: Promise<EstadoAtivo[]>,
): Promise<SerieEstado | undefined> {
  const datas = datasDaSerieEstado(periodo)
  if (datas.length < MIN_PONTOS_SERIE_ESTADO) return undefined

  try {
    const estados = await Promise.all(
      datas.map((data) =>
        data === periodo.ate && estadoNoFim
          ? estadoNoFim
          : lerEstadoAtivos(fonte, filialId, data),
      ),
    )
    const contagens = estados.map(
      (estado) => estado.filter((a) => a.status === 'em_estoque').length,
    )
    return { pontos: montarPontosEstado(datas, contagens) }
  } catch (err) {
    // Card opcional e decorativo: uma reconstrução as-of que falha aqui não pode
    // derrubar o relatório inteiro (KPIs, categoria×status etc. não dependem
    // desta série). Loga e degrada para "o card não se aplica" — ver o bloco
    // DEGRADAÇÃO acima.
    registrarFalha({ escopo: 'relatorios.serie-estado', erro: err })
    return undefined
  }
}

export function kpisDeEstado(estado: EstadoAtivo[]): KpisRelatorio {
  const k: Required<KpisRelatorio> = {
    total: 0,
    em_uso: 0,
    em_estoque: 0,
    reservado: 0,
    em_manutencao: 0,
    em_triagem: 0,
    defasado: 0,
    emprestado: 0,
  }
  for (const a of estado) {
    if (a.status === 'descartado' || a.status === 'devolvido_fornecedor') continue
    k.total++
    if (a.status === 'em_uso') k.em_uso++
    else if (a.status === 'em_estoque') k.em_estoque++
    else if (a.status === 'reservado') k.reservado++
    else if (a.status === 'em_manutencao') k.em_manutencao++
    else if (a.status === 'em_triagem') k.em_triagem++
    else if (a.status === 'defasado') k.defasado++
    else if (a.status === 'emprestado') k.emprestado++
  }
  return k
}

/** Uma linha de `rel_contagem_status_filiais` (0141): quantos ativos há em um status, no recorte. */
export type ContagemPorStatus = { readonly status: StatusAtivo; readonly total: number }

// F60 (fato 13 · PLAN-F60 §6.5) — os MESMOS oito números de `kpisDeEstado`, a partir da contagem
// por status que o banco já agregou, em vez do estado linha a linha.
//
// Nasceu para o dashboard, que até a F59 lia `ativos` INTEIRA (duas páginas, 1.622 linhas em
// 16/09/2026) só para contar — `getKpis`, que saiu quando o dashboard, o único chamador dela no
// app, trocou de leitura (o script `carac-relatorios.ts` passou a fazer a conta por extenso). `kpisDeEstado`
// fica INTOCADA ao lado: o snapshot e o relatório ao vivo precisam do estado inteiro de qualquer
// forma (categoria × status, modelos, reservados), e contar o que já foi lido não custa leitura.
//
// ⚠ A REGRA É A MESMA, E TEM DE CONTINUAR SENDO. As duas baixas terminais (`descartado`,
// `devolvido_fornecedor`) saem aqui, e não no SQL — a RPC devolve a contagem crua, e a regra do KPI
// mora em TypeScript, uma linha acima da outra. Um status novo no enum entra no `total` nas duas
// funções sem cair em nenhum tile, como hoje. `estoque.test.ts` prova, com fixture fictícia, que
// `kpisDeContagens(contagem(estado))` é deep-equal a `kpisDeEstado(estado)` em estados que incluem
// `emprestado`, as duas baixas e o vazio: mexeu numa, o teste manda mexer na outra.
export function kpisDeContagens(contagens: readonly ContagemPorStatus[]): KpisRelatorio {
  const k: Required<KpisRelatorio> = {
    total: 0,
    em_uso: 0,
    em_estoque: 0,
    reservado: 0,
    em_manutencao: 0,
    em_triagem: 0,
    defasado: 0,
    emprestado: 0,
  }
  for (const { status, total } of contagens) {
    if (status === 'descartado' || status === 'devolvido_fornecedor') continue
    k.total += total
    if (status === 'em_uso') k.em_uso += total
    else if (status === 'em_estoque') k.em_estoque += total
    else if (status === 'reservado') k.reservado += total
    else if (status === 'em_manutencao') k.em_manutencao += total
    else if (status === 'em_triagem') k.em_triagem += total
    else if (status === 'defasado') k.defasado += total
    else if (status === 'emprestado') k.emprestado += total
  }
  return k
}

export function categoriaDeEstado(estado: EstadoAtivo[]): ContagemCategoria[] {
  const map = new Map<CategoriaAtivo, number>()
  for (const a of estado) {
    if (a.status === 'descartado' || a.status === 'devolvido_fornecedor') continue
    map.set(a.categoria, (map.get(a.categoria) ?? 0) + 1)
  }
  return CATEGORIA_ORDEM.filter((c) => map.has(c)).map((categoria) => ({
    categoria,
    total: map.get(categoria) ?? 0,
  }))
}

export function estoqueCatStatusDeEstado(estado: EstadoAtivo[]): EstoqueCatStatus[] {
  const map = new Map<CategoriaAtivo, Map<StatusAtivo, number>>()
  for (const a of estado) {
    if (a.status === 'descartado' || a.status === 'devolvido_fornecedor') continue
    if (!map.has(a.categoria)) map.set(a.categoria, new Map())
    const m = map.get(a.categoria)!
    m.set(a.status, (m.get(a.status) ?? 0) + 1)
  }
  return CATEGORIA_ORDEM.filter((c) => map.has(c)).map((categoria) => {
    const m = map.get(categoria)!
    const segmentos = STATUS_ORDEM.filter(
      (s) => s !== 'descartado' && s !== 'devolvido_fornecedor' && m.has(s),
    ).map((status) => ({ status, total: m.get(status) ?? 0 }))
    return { categoria, segmentos, total: segmentos.reduce((s, x) => s + x.total, 0) }
  })
}

export function disponiveisPorModeloDeEstado(estado: EstadoAtivo[]): ModelosPorCategoria[] {
  const byCat = new Map<CategoriaAtivo, Map<string, number>>()
  for (const a of estado) {
    if (a.status !== 'em_estoque') continue
    const m = modeloDe(a.marca, a.modelo)
    if (!byCat.has(a.categoria)) byCat.set(a.categoria, new Map())
    const mm = byCat.get(a.categoria)!
    mm.set(m, (mm.get(m) ?? 0) + 1)
  }
  return CATEGORIA_ORDEM.filter((c) => byCat.has(c)).map((categoria) => {
    const mm = byCat.get(categoria)!
    const modelos: ItemModelo[] = [...mm.entries()]
      .map(([modelo, total]) => ({ modelo, total }))
      .sort((a, b) => b.total - a.total || a.modelo.localeCompare(b.modelo, 'pt-BR'))
    return { categoria, modelos, total: modelos.reduce((s, x) => s + x.total, 0) }
  })
}

// Dados estáticos (patrimônio/marca/modelo) de um conjunto pequeno de ativos.
// patrimonio pode ser null (F7E — ativo sem plaqueta); os consumidores já usam
// `?? '—'` na exibição do relatório.
type DadosAtivo = { patrimonio: string | null; marca: string | null; modelo: string | null; filial_id: number }

async function dadosAtivos(
  fonte: FonteRelatorio,
  ids: string[],
): Promise<Map<string, DadosAtivo>> {
  const out = new Map<string, DadosAtivo>()
  if (ids.length === 0) return out
  // Por lotes de id, cada lote paginado (a leitura é da fonte).
  const linhas = await fonte.dadosAtivos(ids)
  for (const r of linhas)
    out.set(r.id, { patrimonio: r.patrimonio, marca: r.marca, modelo: r.modelo, filial_id: r.filial_id })
  return out
}

// Último chamado (≤ ate) de cada ativo reservado. As-of correto: só considera
// movimentações até o fim do período.
async function chamadoAteData(
  fonte: FonteRelatorio,
  ids: string[],
  ate: string,
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  // A ordem da leitura (`created_at desc, id desc`, por lote de ativos) é a que `ultimoPorAtivo` lê como "o mais
  // recente primeiro"; um ativo nunca se divide entre dois lotes.
  const rows = await fonte.chamadosAteData(ids, ate)
  // Paridade com o motor anterior: chamado '' (string vazia) NÃO reivindica o
  // slot — deixa um chamado real mais antigo vencer. O filtro `.not(is null)` só
  // remove NULL; `movimentacoes.chamado` é `text` sem constraint, então '' é
  // gravável (o seed/app nunca gravam — Zod normaliza ''→null — mas a carga de
  // go-live F4, via CSV fora do Zod, pode).
  return ultimoPorAtivo(
    rows.filter((r): r is typeof r & { chamado: string } => Boolean(r.chamado)),
    (r) => r.ativo_id,
    (r) => r.chamado,
  )
}

export async function reservadosDeEstado(
  fonte: FonteRelatorio,
  estado: EstadoAtivo[],
  ate: string,
): Promise<ItemReservado[]> {
  const ids = estado.filter((a) => a.status === 'reservado').map((a) => a.ativo_id)
  const [dados, chamados] = await Promise.all([
    dadosAtivos(fonte, ids),
    chamadoAteData(fonte, ids, ate),
  ])
  return itensReservadosDeEstado(estado, dados, chamados)
}

// v1.71.1 — a MONTAGEM da lista, pura: separada das duas leituras acima para o teste provar, com
// fixture e sem client, que a lista sai do MESMO `estado` que `kpisDeEstado` conta (o total do card
// "Reservados" é o tile "Reservados"). A `categoria` vem do `EstadoAtivo`, que já está em memória —
// nenhuma leitura nova; o card a usa para separar a lista por categoria.
export function itensReservadosDeEstado(
  estado: readonly EstadoAtivo[],
  dados: ReadonlyMap<string, Pick<DadosAtivo, 'patrimonio' | 'marca' | 'modelo'>>,
  chamados: ReadonlyMap<string, string>,
): ItemReservado[] {
  return estado
    .filter((a) => a.status === 'reservado')
    .map((a) => {
      const d = dados.get(a.ativo_id)
      return {
        patrimonio: d?.patrimonio ?? '—',
        modelo: modeloDe(d?.marca ?? a.marca, d?.modelo ?? a.modelo),
        chamado: chamados.get(a.ativo_id) ?? null,
        categoria: a.categoria,
      }
    })
    .sort((a, b) => a.patrimonio.localeCompare(b.patrimonio, 'pt-BR'))
}

// Manutenção caso a caso, enriquecida (§3.6.3): quem está em manutenção as-of +
// quem VOLTOU no período; envio (data/obs/chamado), dias, anotações do período.
export async function manutencaoDeEstado(
  fonte: FonteRelatorio,
  estado: EstadoAtivo[],
  filialId: number | null,
  periodo: Periodo,
  filiaisNome: Map<number, string>,
): Promise<ManutencaoCaso[]> {
  const estadoById = new Map(estado.map((a) => [a.ativo_id, a]))
  const emManutencao = estado.filter((a) => a.status === 'em_manutencao').map((a) => a.ativo_id)

  // Quem voltou de manutenção dentro do período (fechamento do caso), e quem foi DEVOLVIDO AO FORNECEDOR (F14/§0 —
  // outro desfecho do caso, com badge própria; o ativo saiu do inventário, como no descarte). As leituras LANÇAM em erro
  // (a fonte): um card de manutenção incompleto sem sinal seria congelado por `gerarRelatorio` num snapshot imutável.
  // A ordem das linhas (`created_at desc, id desc`) é a que `ultimoPorAtivo` lê como "o mais recente primeiro".
  const retornos = await fonte.desfechosManutencao('retorno_manutencao', filialId, periodo)
  const retornoPorAtivo = ultimoPorAtivo(
    retornos,
    (r) => r.ativo_id,
    (r) => ({ data: r.data, obs: r.observacao }),
  )

  const devolucoes = await fonte.desfechosManutencao('devolucao_fornecedor', filialId, periodo)
  const devolucaoPorAtivo = ultimoPorAtivo(
    devolucoes,
    (r) => r.ativo_id,
    (r) => ({ data: r.data, obs: r.observacao }),
  )

  const ids = [
    ...new Set([
      ...emManutencao,
      ...retornoPorAtivo.keys(),
      ...devolucaoPorAtivo.keys(),
    ]),
  ]
  if (ids.length === 0) return []

  // Os dados, os envios e as anotações, por lotes de id (a fonte). O AUTOR da anotação é pessoa: a fonte da porta não o
  // lê (chega `null`, e a tela com `semPessoas` não o mostra).
  const [dados, envios, anotacoesRows] = await Promise.all([
    dadosAtivos(fonte, ids),
    fonte.enviosManutencao(ids, periodo.ate),
    fonte.anotacoesManutencao(ids, periodo.ate),
  ])

  const envioPorAtivo = ultimoPorAtivo(
    envios,
    (e) => e.ativo_id,
    (e) => ({
      data: e.data,
      obs: e.observacao,
      chamado: e.chamado,
      chamadoFornecedor: e.chamado_fornecedor,
    }),
  )
  const anotacoesPorAtivo = new Map<string, { texto: string; autor: string | null; em: string }[]>()
  for (const a of anotacoesRows) {
    const lista = anotacoesPorAtivo.get(a.ativo_id) ?? []
    lista.push({ texto: a.texto, autor: a.autor?.nome ?? null, em: a.created_at })
    anotacoesPorAtivo.set(a.ativo_id, lista)
  }

  const casos: ManutencaoCaso[] = ids.map((id) => {
    const est = estadoById.get(id)
    const d = dados.get(id)
    const envio = envioPorAtivo.get(id) ?? null
    const retorno = retornoPorAtivo.get(id) ?? null
    const devolucao = devolucaoPorAtivo.get(id) ?? null
    // Desfecho do caso: retorno (voltou) OU devolvido ao fornecedor. Se os dois
    // ocorreram no período (episódios distintos), vence o mais recente por data.
    let desfecho: 'retorno' | 'devolvido_fornecedor' | undefined
    let encerramento: { data: string; obs: string | null } | null = null
    if (retorno && devolucao) {
      if (devolucao.data >= retorno.data) {
        desfecho = 'devolvido_fornecedor'
        encerramento = devolucao
      } else {
        desfecho = 'retorno'
        encerramento = retorno
      }
    } else if (devolucao) {
      desfecho = 'devolvido_fornecedor'
      encerramento = devolucao
    } else if (retorno) {
      desfecho = 'retorno'
      encerramento = retorno
    }
    const fechado = !!encerramento
    const fim = encerramento ? encerramento.data : periodo.ate
    const dias =
      envio?.data != null
        ? Math.max(0, differenceInCalendarDays(parseISO(fim), parseISO(envio.data)))
        : null
    // anotações do episódio (a partir do envio, se houver) — compara a data em
    // SP do created_at (UTC) com envio.data (date de negócio), não o slice UTC.
    const todas = anotacoesPorAtivo.get(id) ?? []
    const anotacoes = envio?.data
      ? todas.filter((n) => dataEmSP(n.em) >= envio.data)
      : todas
    return {
      // F16/T3 — id do ativo para o patrimônio do card virar link p/ a ficha (operador).
      ativoId: id,
      patrimonio: d?.patrimonio ?? '—',
      modelo: modeloDe(d?.marca ?? est?.marca ?? null, d?.modelo ?? est?.modelo ?? null),
      // filial as-of; se o ativo saiu do estado da filial (transferido/descartado
      // após o retorno no período), cai no filial_id atual (dadosAtivos).
      filial: filiaisNome.get(est?.filial_id ?? d?.filial_id ?? -1) ?? '—',
      chamado: envio?.chamado ?? null,
      chamadoFornecedor: envio?.chamadoFornecedor ?? null,
      dataEnvio: envio?.data ?? null,
      diasEmManutencao: dias,
      obsEnvio: envio?.obs ?? null,
      anotacoes,
      retornoData: encerramento?.data ?? null,
      retornoObs: encerramento?.obs ?? null,
      fechado,
      desfecho,
    }
  })

  // Abertos primeiro (mais dias no topo), fechados depois.
  return casos.sort((a, b) => {
    if (a.fechado !== b.fechado) return a.fechado ? 1 : -1
    return (b.diasEmManutencao ?? 0) - (a.diasEmManutencao ?? 0)
  })
}
