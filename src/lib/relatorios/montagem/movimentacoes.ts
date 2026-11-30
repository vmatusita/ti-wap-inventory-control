import 'server-only'
import { rotuloTermo } from '@/lib/dominio'
import type { Periodo } from '@/lib/relatorios/periodo'
import {
  granularidadeDoPeriodo,
  montarSerieCurta,
  montarSerieMensal,
} from '@/lib/relatorios/serie'
import type {
  CorteDeTabela,
  LinhaEntrada,
  LinhaSaida,
  LinhaTransferencia,
  PorMotivo,
  ResumoFilial,
  ResumoMotivo,
  ResumoPeriodo,
  ResumoTipo,
  SerieMovimentacoes,
  TabelasTruncadas,
} from '@/lib/relatorios/tipos'
import { marcaEstorno } from '@/lib/relatorios/estorno'
import {
  TETO_LINHAS_TABELA,
  corteComTotal,
  decidirCorte,
  montarTabelasTruncadas,
} from '@/lib/relatorios/teto-tabela'
import { modeloDe } from '@/lib/queries/relatorios/comum'
import type { FamiliaTabela, FonteRelatorio, LinhaEstorno, LinhaTabela } from './fonte'

// Agregações sobre a tabela `movimentacoes` no período (OS-F3 3.6): a série
// adaptativa, saídas/devoluções por motivo, o resumo no formato do e-mail e as
// tabelas detalhadas do fecho. Toda a matemática de calendário/série vive em
// lib/relatorios/serie.ts (pura, testada).
//
// F68B — A MONTAGEM: este módulo não lê o banco. As linhas vêm da FONTE (`./fonte.ts`): a do operador
// (`queries/relatorios/fonte-operador.ts`, as consultas de sempre — e onde moram as "últimas movimentações" do
// dashboard, que não são do snapshot) ou a da porta pública (`relatorios/fonte-porta.ts`).

// ---- Série de movimentações adaptativa ao período (OS-F3 melhoria) ----
// A granularidade acompanha a duração do período (dia/semana/mês).

export async function getSerieMovimentacoes(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<SerieMovimentacoes> {
  const gran = granularidadeDoPeriodo(periodo)
  // Mensal: agregação no banco (rel_mov_por_mes_filiais) — uma linha por (mês, tipo). Dia/semana: baldes calculados a
  // partir das linhas cruas (data, tipo) do período (a janela é curta, <= 120 dias).
  return gran === 'mes'
    ? montarSerieMensal(await fonte.serieMensal(filialId, periodo), periodo)
    : montarSerieCurta(await fonte.serieCurta(filialId, periodo), periodo, gran)
}

export async function getPorMotivo(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<PorMotivo> {
  const linhas = await fonte.porMotivo(filialId, periodo)

  const filtra = (tipo: 'saida' | 'devolucao') =>
    linhas
      .filter((d) => d.tipo === tipo)
      .map((d) => ({ motivo: d.motivo, total: Number(d.total) }))
      .sort((a, b) => b.total - a.total)

  return { saidas: filtra('saida'), devolucoes: filtra('devolucao') }
}

export async function getResumoPeriodo(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<ResumoPeriodo> {
  // A ordem das linhas é a da função (`order by f.nome, motivo, a.categoria`): é ela que dá a ordem das categorias dentro
  // de cada motivo e o desempate das ordenações abaixo.
  const rows = await fonte.resumo(filialId, periodo)

  function construir(tipo: 'saida' | 'devolucao'): ResumoTipo {
    const porFilial = new Map<string, ResumoFilial>()
    for (const r of rows) {
      if (r.tipo !== tipo) continue
      let f = porFilial.get(r.filial_slug)
      if (!f) {
        f = { filial: r.filial_nome, total: 0, motivos: [] }
        porFilial.set(r.filial_slug, f)
      }
      let m: ResumoMotivo | undefined = f.motivos.find((x) => x.motivo === r.motivo)
      if (!m) {
        m = { motivo: r.motivo, total: 0, categorias: [] }
        f.motivos.push(m)
      }
      const total = Number(r.total)
      m.categorias.push({ categoria: r.categoria, total })
      m.total += total
      f.total += total
    }
    const filiais = [...porFilial.values()].sort((a, b) => b.total - a.total)
    for (const f of filiais) f.motivos.sort((a, b) => b.total - a.total)
    return { total: filiais.reduce((s, f) => s + f.total, 0), filiais }
  }

  return {
    de: periodo.de,
    ate: periodo.ate,
    saidas: construir('saida'),
    devolucoes: construir('devolucao'),
  }
}

// ---- Tabelas detalhadas do período (§4.4). Paginadas com desempate por id (a fonte). ----

type RawTabelaRow = LinhaTabela

// ⚠ F60 (fato 16 · PLAN-F60 §10, decisão 6) — A TABELA TEM TETO, E O TETO AVISA.
//
// Até a F59 cada tabela lia o período INTEIRO. Agora lê no máximo `TETO_LINHAS_TABELA + 1` linhas
// (`paginaAteOLimite`: a janela OFFSET encurta na última página e o laço de `paginarTodos` para
// nela), e a linha a mais é a prova de que o período passa do teto — sem contar nada. Só nesse caso
// a tabela é cortada nas `TETO_LINHAS_TABELA` mais recentes (a ordem da consulta) e se paga a
// SEGUNDA ida ao banco, o `count exact` da MESMA consulta, que dá o total EXATO do aviso. No volume
// de 16/09/2026 (máx. 155 linhas numa tabela em 365 dias) a contagem nunca roda: o custo do teto,
// hoje, é zero.
//
// Por que contar em vez de dizer "mais de 2.000": a régua da casa (a fila de consolidação, o CSV,
// o `count` de `/ativos`) é número exato ou nenhum — "as 2.000 mais recentes de 2.412" responde "vale
// encurtar o período?", "mais de 2.000" não. E por que não `linhas.length`: é o número que o corte
// acabou de truncar.
//
// OFFSET, não keyset (F60 · PLAN §2.1, #47): ordem composta tripla `data desc, created_at desc,
// id desc` — a ordem VISÍVEL das três tabelas, sem cursor simples. O `cap` do domínio continua o de
// movimentações: a janela nunca deixa a leitura passar de `TETO_LINHAS_TABELA + 1`, então ele só
// dispararia se a janela quebrasse — e aí lançar é o certo.
async function buscarLinhasPeriodo(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
  familia: FamiliaTabela,
): Promise<{ linhas: RawTabelaRow[]; corte?: CorteDeTabela }> {
  const lidas = await fonte.tabelaDoPeriodo(familia, filialId, periodo, TETO_LINHAS_TABELA + 1)
  const { linhas, cortou } = decidirCorte(lidas, TETO_LINHAS_TABELA)
  if (!cortou) return { linhas }

  const count = await fonte.contarTabelaDoPeriodo(familia, filialId, periodo)
  return { linhas, corte: corteComTotal(TETO_LINHAS_TABELA, count) }
}

// F16/T1 — quais movimentações do período FORAM estornadas, e quando. Sem coluna
// "estornada": o estorno é OUTRA linha (`tipo='estorno'` + `estorno_de`→id da
// original), como a ficha (linha-do-tempo.tsx) já infere. Aqui a mesma doutrina no
// relatório: um Map `estorno_de → data do estorno`. Bounded por `ate` (as-of): um
// snapshot congelado não passa a exibir um estorno feito DEPOIS de gerado; e o par
// mov+estorno é coerente com a reconstrução as-of do estado.
//
// ⚠ F60 · lote 2 (fato 20 · PLAN-F60 §6.7) — A LEITURA MUDOU DE FORMA. Até aqui ela lia TODO
// estorno até a data, no mesmo `Promise.all` das três tabelas, e cruzava por id em memória — uma
// leitura que crescia com o HISTÓRICO inteiro. Agora ela recebe os ids que as três tabelas JÁ
// leram (deduplicados, e só eles) e busca por `estorno_de` em lotes de 100 (a fonte), em KEYSET pelo
// `id` dentro de cada lote: cresce com o PERÍODO. Por isso ela roda DEPOIS das três tabelas.
//
// ⚠ SEM FILTRO DE FILIAL (a fonte não filtra): o estorno grava a filial ATUAL do ativo, e um ativo transferido depois
// da saída tem o estorno dela gravado na filial NOVA — filtrar apagaria a marca no relatório da filial de origem.
//
// O mapa `estorno_de → data do estorno`: o PRIMEIRO estorno visto por id (a ordem da leitura é por `id`).
export function mapaDeEstornos(rows: readonly LinhaEstorno[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const r of rows) if (r.estorno_de && !map.has(r.estorno_de)) map.set(r.estorno_de, r.data)
  return map
}

export type TabelasFinais = {
  saidas: LinhaSaida[]
  entradas: LinhaEntrada[]
  transferencias: LinhaTransferencia[]
  /** F60 — só quando alguma das três foi cortada no teto (ver `buscarLinhasPeriodo`). */
  tabelasTruncadas?: TabelasTruncadas
}

export async function getTabelasFinais(
  fonte: FonteRelatorio,
  filialId: number | null,
  periodo: Periodo,
): Promise<TabelasFinais> {
  const [
    { linhas: saidasRaw, corte: corteSaidas },
    { linhas: entradasRaw, corte: corteEntradas },
    { linhas: transfRaw, corte: corteTransferencias },
  ] = await Promise.all([
    buscarLinhasPeriodo(fonte, filialId, periodo, 'saidas'),
    // F15: `troca` (nascimento do substituto) é ENTRADA real do período, como a compra
    // e a devolução — aparece nas Entradas rotulada "Troca" (nunca contada como compra).
    // Os filtros de observação não a derrubam: a RPC devolver_ao_fornecedor grava
    // observação própria (nunca os marcadores de go-live/import) e o import não gera troca.
    // Os tipos de cada família: `TIPOS_DA_TABELA` (`./fonte.ts`).
    buscarLinhasPeriodo(fonte, filialId, periodo, 'entradas'),
    // Transferência aparece nas DUAS filiais (regra 5): origem OU destino.
    buscarLinhasPeriodo(fonte, filialId, periodo, 'transferencias'),
  ])
  // F60 · lote 2 — DEPOIS das três tabelas, com os ids que elas leram, deduplicados (ver `mapaDeEstornos`).
  const estornos = mapaDeEstornos(
    await fonte.estornosAteData([...new Set([...saidasRaw, ...entradasRaw, ...transfRaw].map((r) => r.id))], periodo.ate),
  )

  const modeloRow = (r: RawTabelaRow) =>
    r.ativo ? modeloDe(r.ativo.marca, r.ativo.modelo) : '—'

  const saidas: LinhaSaida[] = saidasRaw.map((r) => ({
    id: r.id,
    data: r.data,
    filial: r.filial?.nome ?? '—',
    categoria: r.ativo?.categoria ?? 'outro',
    modelo: modeloRow(r),
    patrimonio: r.ativo?.patrimonio ?? '—',
    tipo: r.tipo,
    motivo: r.motivoRotulo?.rotulo ?? r.motivo,
    chamado: r.chamado,
    colaboradorSetor: r.colaborador || r.setor || null,
    termo: r.termo_assinado ? rotuloTermo(r.termo_assinado) : null,
    obs: r.observacao,
    ativoId: r.ativo?.id,
    ...marcaEstorno(estornos.get(r.id)),
  }))

  const entradas: LinhaEntrada[] = entradasRaw.map((r) => ({
    id: r.id,
    data: r.data,
    filial: r.filial?.nome ?? '—',
    categoria: r.ativo?.categoria ?? 'outro',
    modelo: modeloRow(r),
    patrimonio: r.ativo?.patrimonio ?? '—',
    tipo: r.tipo,
    motivo: r.motivoRotulo?.rotulo ?? r.motivo,
    colaborador: r.colaborador,
    setor: r.setor,
    itensFaltantes: r.itens_faltantes,
    obs: r.observacao,
    ativoId: r.ativo?.id,
    ...marcaEstorno(estornos.get(r.id)),
  }))

  const transferencias: LinhaTransferencia[] = transfRaw.map((r) => ({
    id: r.id,
    data: r.data,
    de: r.filial?.nome ?? '—',
    para: r.destino?.nome ?? '—',
    categoria: r.ativo?.categoria ?? 'outro',
    modelo: modeloRow(r),
    patrimonio: r.ativo?.patrimonio ?? '—',
    chamado: r.chamado,
    obs: r.observacao,
    ativoId: r.ativo?.id,
    ...marcaEstorno(estornos.get(r.id)),
  }))

  // A chave só entra quando houve corte — sem ela, o objeto (e o snapshot que o congela) sai com a
  // mesma forma de antes da F60.
  const tabelasTruncadas = montarTabelasTruncadas({
    saidas: corteSaidas,
    entradas: corteEntradas,
    transferencias: corteTransferencias,
  })
  return {
    saidas,
    entradas,
    transferencias,
    ...(tabelasTruncadas ? { tabelasTruncadas } : {}),
  }
}
