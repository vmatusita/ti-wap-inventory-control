// A FONTE DE LEITURA DO RELATÓRIO (F68B · decisão 1; decisão 30/11-1 do Johnny: "a montagem é UMA").
//
// O relatório (KPIs, categorias, manutenção, tabelas, grupos de itens, séries) é MONTADO num lugar só —
// `relatorios/montagem/**` — para o operador e para quem entra por senha. O que muda entre os dois é DE ONDE vêm as
// linhas: a montagem recebe uma FONTE, com um método por leitura (o censo do PLAN-F68B §2), cada um devolvendo as linhas
// já no formato que a montagem consome.
//
//   · a fonte do OPERADOR (`queries/relatorios/fonte-operador.ts`, `fonteDoOperador(client, empresa)`): as consultas de
//     sempre, pelo client de SESSÃO, sob a RLS de quem está logado — movidas para lá sem mudar nenhuma;
//   · a fonte da PORTA (`relatorios/fonte-porta.ts`, `fonteDaPorta(slug, token)`): os pedidos de leitura fechados de
//     `relatorio_publico_dados`, como `anon`. A empresa vem da SESSÃO, por dentro do banco; nenhuma coluna de pessoa é
//     selecionada — os campos de pessoa chegam aqui como `null`.
//
// Este módulo é SÓ TIPOS e uma constante pura: não importa client, não chama o banco (a fronteira da porta,
// `queries/relatorios/fronteira-viewer.test.ts`, o confere).

import type { CategoriaAtivo, GrupoItem, StatusAtivo, TermoStatus, TipoLancamento, TipoMovimentacao } from '@/lib/dominio'
import type { Periodo } from '@/lib/relatorios/periodo'
import type { SnapshotRelatorioV2 } from '@/lib/relatorios/tipos'
import type { UnidadesEfetivas } from '@/lib/auth/recorte-leitura'

/** Uma filial: o id (o recorte das leituras seguintes), o nome e o slug. */
export type FilialDaFonte = { readonly id: number; readonly nome: string; readonly slug: string }

/** `ativos` no caminho rápido (o estado de HOJE). A pessoa é anulável: a porta não a lê. */
export type LinhaEstadoAtual = {
  id: string
  categoria: CategoriaAtivo
  marca: string | null
  modelo: string | null
  filial_id: number
  status: StatusAtivo
  colaborador_atual: string | null
  setor_atual: string | null
}

/** Uma linha de `rel_estoque_asof_filiais` (o estado numa data passada). */
export type LinhaEstadoAsOf = {
  ativo_id: string
  categoria: CategoriaAtivo
  marca: string | null
  modelo: string | null
  filial_id: number
  status: StatusAtivo
  colaborador: string | null
  setor: string | null
}

/** Os dados estáticos de um ativo (os reservados e a manutenção). */
export type LinhaDadosAtivo = {
  id: string
  patrimonio: string | null
  marca: string | null
  modelo: string | null
  filial_id: number
}

export type LinhaChamado = { ativo_id: string; chamado: string | null; created_at: string }
/** Retorno de manutenção ou devolução ao fornecedor no período (o desfecho de um caso). */
export type LinhaDesfecho = { ativo_id: string; data: string; observacao: string | null }
export type LinhaEnvio = {
  ativo_id: string
  data: string
  observacao: string | null
  chamado: string | null
  chamado_fornecedor: string | null
  created_at: string
}
/** Uma anotação de manutenção. O AUTOR é pessoa: a porta não o lê (`null`). */
export type LinhaAnotacao = { ativo_id: string; texto: string; created_at: string; autor: { nome: string | null } | null }

export type LinhaMovPorMes = { mes: string; tipo: TipoMovimentacao; total: number }
export type LinhaSerieCurta = { data: string; tipo: TipoMovimentacao }
export type LinhaPorMotivo = { tipo: TipoMovimentacao; motivo: string; total: number }
export type LinhaResumo = {
  tipo: TipoMovimentacao
  filial_slug: string
  filial_nome: string
  motivo: string
  categoria: CategoriaAtivo
  total: number
}

/** Uma linha das três tabelas do período. `colaborador`/`setor` são pessoa: a porta não os lê. */
export type LinhaTabela = {
  id: string
  data: string
  tipo: TipoMovimentacao
  chamado: string | null
  observacao: string | null
  colaborador: string | null
  setor: string | null
  ativo: { id: string; patrimonio: string | null; marca: string | null; modelo: string | null; categoria: CategoriaAtivo } | null
  filial: { nome: string } | null
  motivo: string | null
  termo_assinado: TermoStatus | null
  itens_faltantes: string[] | null
  destino: { nome: string } | null
  motivoRotulo: { rotulo: string } | null
}

export type LinhaEstorno = { id: string; estorno_de: string | null; data: string }
export type LinhaMinimo = { id: number; estoque_minimo: number }
export type LinhaSaldoItens = {
  filial_id: number | null
  item_id: number
  item: string
  grupo: GrupoItem
  ordem: number
  total: number
  estoque: number
  atrelados: number
  falta: number
}
export type LinhaMovItens = { item_id: number; item: string; grupo: GrupoItem; ordem: number; entradas: number; saidas: number }
export type LinhaFrescor = { grupo: GrupoItem; ultima: string }
export type LinhaObsItem = { item_id: number; observacao: string | null }
export type LinhaLancEstornado = { id: string; estorna_id: string | null; data: string }
/** Um lançamento de item do período. `colaborador` é pessoa: a porta não o lê. */
export type LinhaLancamento = {
  id: string
  data: string
  tipo: TipoLancamento
  quantidade: number
  chamado: string | null
  colaborador: string | null
  observacao: string | null
  estorna_id: string | null
  item: { nome: string; grupo: GrupoItem } | null
  filial: { nome: string } | null
}

/** As três tabelas do período, cada uma com os SEUS tipos de movimentação. */
export type FamiliaTabela = 'saidas' | 'entradas' | 'transferencias'

/**
 * Os tipos de cada tabela do período (a fonte única: a fonte do operador filtra por eles, e o SQL da porta —
 * `relatorio_publico_ler_movimentacoes` — tem os MESMOS arrays; `fronteira-viewer.test.ts` confere as duas pontas).
 * F15: `troca` (o nascimento do substituto) é ENTRADA real do período, como a compra e a devolução.
 */
export const TIPOS_DA_TABELA = {
  saidas: ['saida', 'emprestimo'],
  entradas: ['devolucao', 'compra', 'troca'],
  transferencias: ['transferencia'],
} as const satisfies Record<FamiliaTabela, readonly TipoMovimentacao[]>

/**
 * A fonte de leitura do relatório: um método por leitura do censo (PLAN-F68B §2). `filialId` `null` é o CONSOLIDADO — o
 * recorte que ele significa (todas as filiais da empresa, inclusive as desativadas) é resolvido DENTRO de cada fonte.
 */
export type FonteRelatorio = {
  /** A filial pelo slug, na empresa da fonte; `null` = não existe nela. */
  resolverFilial(slug: string): Promise<FilialDaFonte | null>
  /** As filiais ATIVAS, por nome (as abas e o nome da filial de cada caso de manutenção). */
  listarFiliais(): Promise<readonly FilialDaFonte[]>
  estadoAtual(filialId: number | null): Promise<LinhaEstadoAtual[]>
  estadoAsOf(filialId: number | null, data: string): Promise<LinhaEstadoAsOf[]>
  dadosAtivos(ids: readonly string[]): Promise<LinhaDadosAtivo[]>
  chamadosAteData(ids: readonly string[], ate: string): Promise<LinhaChamado[]>
  desfechosManutencao(
    tipo: 'retorno_manutencao' | 'devolucao_fornecedor',
    filialId: number | null,
    periodo: Periodo,
  ): Promise<LinhaDesfecho[]>
  enviosManutencao(ids: readonly string[], ate: string): Promise<LinhaEnvio[]>
  anotacoesManutencao(ids: readonly string[], ate: string): Promise<LinhaAnotacao[]>
  serieMensal(filialId: number | null, periodo: Periodo): Promise<LinhaMovPorMes[]>
  serieCurta(filialId: number | null, periodo: Periodo): Promise<LinhaSerieCurta[]>
  porMotivo(filialId: number | null, periodo: Periodo): Promise<LinhaPorMotivo[]>
  resumo(filialId: number | null, periodo: Periodo): Promise<LinhaResumo[]>
  /** As linhas de uma tabela do período, na ordem visível, até `limite`. */
  tabelaDoPeriodo(familia: FamiliaTabela, filialId: number | null, periodo: Periodo, limite: number): Promise<LinhaTabela[]>
  /** O total EXATO de uma tabela do período (só quando ela passa do teto). */
  contarTabelaDoPeriodo(familia: FamiliaTabela, filialId: number | null, periodo: Periodo): Promise<number | null>
  estornosAteData(ids: readonly string[], ate: string): Promise<LinhaEstorno[]>
  minimosDoCatalogo(): Promise<LinhaMinimo[]>
  saldoItensEmNiveis(filialId: number | null, ate: string): Promise<LinhaSaldoItens[]>
  movItens(filialId: number | null, periodo: Periodo): Promise<LinhaMovItens[]>
  frescorItens(filialId: number | null, ate: string): Promise<LinhaFrescor[]>
  observacoesItens(filialId: number | null, periodo: Periodo): Promise<LinhaObsItem[]>
  lancEstornadosAteData(ate: string): Promise<LinhaLancEstornado[]>
  lancamentosDoPeriodo(filialId: number | null, periodo: Periodo): Promise<LinhaLancamento[]>
  /** As pendências (A5/F6A: SÓ do operador). A da porta é `null` — o visualizador não as recebe. */
  pendencias: ((unidades: UnidadesEfetivas<'slug'>) => Promise<SnapshotRelatorioV2['pendencias']>) | null
}
