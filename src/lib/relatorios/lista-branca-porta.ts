// A LISTA BRANCA DA PORTA PÚBLICA (F68 · decisão 7; decisão 19/11-2 do Johnny: "sem nomes, como a ficha").
//
// O que o visualizador por senha pode receber pela porta (`relatorio_publico_dados`, migration 0212) — campo a campo. É
// a FONTE ÚNICA: o MESMO JSON vai literal no corpo da função SQL (`k_lista`), e `lista-branca-porta.test.ts` confere os
// dois por igualdade profunda contra o corpo VIGENTE no disco. Dentro do banco, TUDO o que `dados` devolve de tabela
// passa por `relatorio_publico_projetar(valor, lista)`: um objeto só leva as chaves daqui, um array projeta cada
// elemento, uma folha (`true`) só deixa passar escalar. O que não está aqui NÃO SAI — nem se alguém o puser no
// `jsonb_build_object` da função.
//
// A forma: objeto = as chaves permitidas; `[x]` = array cujos elementos seguem `x`; `true` = folha escalar.
//
// O que NÃO sai, com o motivo, está em `CAMPOS_QUE_NAO_SAEM` — e o teste exige que TODO campo da forma Zod do snapshot
// (`FORMA_SNAPSHOT`, schemas 1 e 2, que espelha `tipos.ts` campo a campo) esteja numa das duas listas, e só numa.
//
// ⚠ O TEXTO LIVRE SAI (obs, observacao, obsEnvio, retornoObs, o texto da anotação, chamado): é o conteúdo operacional do
// relatório. Um operador pode ter digitado um nome ali — está declarado em "o que este relatório NÃO prova"
// (docs/RELATORIO-F68.md). Nenhum CAMPO de pessoa sai.
//
// ⚠ Nada de aspa simples nos nomes: o JSON vai dentro de um literal SQL entre aspas simples.

export type Lista = true | readonly [Lista] | { readonly [chave: string]: Lista }

const KPIS = {
  total: true, em_uso: true, em_estoque: true, reservado: true, em_manutencao: true,
  em_triagem: true, defasado: true, emprestado: true,
} as const

const RESUMO_TIPO = {
  total: true,
  filiais: [{ filial: true, total: true, motivos: [{ motivo: true, total: true, categorias: [{ categoria: true, total: true }] }] }],
} as const

/** O snapshot congelado (`relatorios_gerados.dados`), schemas 1 e 2 na MESMA lista (as chaves que só um dos dois tem
 *  simplesmente não aparecem no outro). */
export const LISTA_DO_SNAPSHOT = {
  meta: {
    filialSlug: true, filialNome: true, ehGeral: true, de: true, ate: true,
    periodoRotulo: true, schema: true, observacao: true,
  },
  kpis: KPIS,
  kpisAnterior: KPIS,
  estoquePorCategoria: [{ categoria: true, total: true }],
  estoqueCatStatus: [{ categoria: true, segmentos: [{ status: true, total: true }], total: true }],
  disponiveisPorModelo: [{ categoria: true, modelo: true, modelos: [{ modelo: true, total: true }], total: true }],
  reservados: [{ patrimonio: true, modelo: true, chamado: true, categoria: true }],
  emManutencao: [{ patrimonio: true, modelo: true, observacao: true }],
  manutencao: [{
    patrimonio: true, modelo: true, filial: true, chamado: true, chamadoFornecedor: true,
    dataEnvio: true, diasEmManutencao: true, obsEnvio: true,
    anotacoes: [{ texto: true, em: true }],
    retornoData: true, retornoObs: true, fechado: true, desfecho: true,
  }],
  serieMovimentacoes: { granularidade: true, pontos: [{ chave: true, rotulo: true, saidas: true, devolucoes: true }] },
  serieEstado: { pontos: [{ chave: true, rotulo: true, em_estoque: true }] },
  movimentacoesPorMes: [{ mes: true, saidas: true, devolucoes: true }],
  porMotivo: { saidas: [{ motivo: true, total: true }], devolucoes: [{ motivo: true, total: true }] },
  grupos: [{
    grupo: true,
    itens: [{
      item: true, total: true, estoque: true, saldo: true, minimo: true,
      atrelados: true, falta: true, entradas: true, saidas: true, delta: true, obs: true,
    }],
    ultimoLancamento: true, temAtrelados: true,
  }],
  pendencias: [{ chave: true, rotulo: true, total: true }],
  saidas: [{
    data: true, filial: true, categoria: true, modelo: true, patrimonio: true, tipo: true,
    motivo: true, chamado: true, termo: true, obs: true, estornada: true, estornoData: true,
  }],
  entradas: [{
    data: true, filial: true, categoria: true, modelo: true, patrimonio: true, tipo: true,
    motivo: true, itensFaltantes: [true], obs: true, estornada: true, estornoData: true,
  }],
  transferencias: [{
    data: true, de: true, para: true, categoria: true, modelo: true,
    patrimonio: true, chamado: true, obs: true, estornada: true, estornoData: true,
  }],
  tabelasTruncadas: {
    saidas: { mostradas: true, total: true },
    entradas: { mostradas: true, total: true },
    transferencias: { mostradas: true, total: true },
  },
  movimentacoesItens: [{
    data: true, filial: true, item: true, grupo: true, tipo: true,
    quantidade: true, chamado: true, obs: true, ehEstorno: true, estornada: true, estornoData: true,
  }],
  ultimasMovimentacoes: [{
    data: true, tipo: true, patrimonio: true, ativo: true, categoria: true,
    filial: true, chamado: true, observacao: true,
  }],
  resumo: { de: true, ate: true, saidas: RESUMO_TIPO, devolucoes: RESUMO_TIPO },
} as const

/**
 * F68B (decisão 4; decisão 30/11-1 do Johnny) — as LEITURAS do relatório ao vivo pela porta: a forma de UMA linha de cada
 * pedido `ler_*` de `relatorio_publico_dados` (`[{…}]`). É o que a fonte da porta recebe para a MESMA montagem do
 * operador juntar as linhas — por isso leva ids internos (até o servidor Next; cada um com o motivo em
 * `IDS_DAS_LEITURAS`) e NUNCA coluna de pessoa (colaborador, setor, o autor da anotação: não selecionadas no SQL). O
 * navegador não recebe nada disto: a página projeta o snapshot montado por `LISTA_DO_SNAPSHOT` antes do render.
 */
const FILIAL_DA_LEITURA = [{ id: true, slug: true, nome: true }] as const
const DESFECHO_DA_LEITURA = [{ ativo_id: true, data: true, observacao: true }] as const
export const LISTA_DAS_LEITURAS = {
  ler_filial: FILIAL_DA_LEITURA,
  ler_filiais: FILIAL_DA_LEITURA,
  ler_tipos_item: [{ slug: true, rotulo: true }],
  ler_estado_atual: [{ id: true, categoria: true, marca: true, modelo: true, filial_id: true, status: true }],
  ler_estado_asof: [{ ativo_id: true, categoria: true, marca: true, modelo: true, filial_id: true, status: true }],
  ler_ativos: [{ id: true, patrimonio: true, marca: true, modelo: true, filial_id: true }],
  ler_anotacoes: [{ ativo_id: true, texto: true, created_at: true }],
  ler_chamados: [{ ativo_id: true, chamado: true, created_at: true }],
  ler_retornos_manutencao: DESFECHO_DA_LEITURA,
  ler_devolucoes_fornecedor: DESFECHO_DA_LEITURA,
  ler_envios_manutencao: [{
    ativo_id: true, data: true, observacao: true, chamado: true, chamado_fornecedor: true, created_at: true,
  }],
  ler_serie_mensal: [{ mes: true, tipo: true, total: true }],
  ler_serie_curta: [{ data: true, tipo: true }],
  ler_por_motivo: [{ tipo: true, motivo: true, total: true }],
  ler_resumo: [{ tipo: true, filial_slug: true, filial_nome: true, motivo: true, categoria: true, total: true }],
  ler_tabela: [{
    id: true, data: true, tipo: true, chamado: true, observacao: true, motivo: true, termo_assinado: true,
    itens_faltantes: [true],
    ativo: { id: true, patrimonio: true, marca: true, modelo: true, categoria: true },
    filial: { nome: true }, destino: { nome: true }, motivoRotulo: { rotulo: true },
  }],
  ler_tabela_total: [{ total: true }],
  ler_estornos: [{ id: true, estorno_de: true, data: true }],
  ler_minimos_itens: [{ id: true, estoque_minimo: true }],
  ler_saldo_itens: [{
    filial_id: true, item_id: true, item: true, grupo: true, ordem: true, total: true, estoque: true, atrelados: true,
    falta: true,
  }],
  ler_mov_itens: [{ item_id: true, item: true, grupo: true, ordem: true, entradas: true, saidas: true }],
  ler_frescor_itens: [{ grupo: true, ultima: true }],
  ler_obs_itens: [{ item_id: true, observacao: true, data: true, created_at: true }],
  ler_lanc_estornados: [{ id: true, estorna_id: true, data: true }],
  ler_lancamentos: [{
    id: true, data: true, tipo: true, quantidade: true, chamado: true, observacao: true, estorna_id: true,
    item: { nome: true, grupo: true }, filial: { nome: true },
  }],
} as const

/** Os pedidos de leitura da porta (a lista fechada `k_leituras` de `relatorio_publico_dados`). */
export type PedidoDeLeitura = keyof typeof LISTA_DAS_LEITURAS

/**
 * Os ids internos que as leituras levam até o servidor Next, com o motivo (a junção que a montagem faz com cada um). O
 * navegador não os recebe: `LISTA_DO_SNAPSHOT` não os tem. `lista-branca-porta.test.ts` exige que todo nome com cara de
 * id da seção `leituras` esteja aqui, e que nada aqui envelheça.
 */
export const IDS_DAS_LEITURAS: readonly { pedido: PedidoDeLeitura; campo: string; motivo: string }[] = [
  { pedido: 'ler_filial', campo: 'id', motivo: 'o recorte (a filial) dos pedidos seguintes do mesmo relatório' },
  { pedido: 'ler_filiais', campo: 'id', motivo: 'o nome da filial de cada caso de manutenção (a filial as-of do ativo)' },
  { pedido: 'ler_estado_atual', campo: 'id', motivo: 'a junção do estado com os reservados e os casos de manutenção' },
  { pedido: 'ler_estado_atual', campo: 'filial_id', motivo: 'o nome da filial de cada caso de manutenção' },
  { pedido: 'ler_estado_asof', campo: 'ativo_id', motivo: 'a junção do estado as-of com os reservados e a manutenção' },
  { pedido: 'ler_estado_asof', campo: 'filial_id', motivo: 'a filial CALCULADA na data, para o nome na manutenção' },
  { pedido: 'ler_ativos', campo: 'id', motivo: 'a chave do mapa de dados estáticos (patrimônio, modelo) por ativo' },
  { pedido: 'ler_ativos', campo: 'filial_id', motivo: 'a filial atual de um ativo que saiu do estado da filial' },
  { pedido: 'ler_anotacoes', campo: 'ativo_id', motivo: 'as anotações de cada caso de manutenção, por ativo' },
  { pedido: 'ler_chamados', campo: 'ativo_id', motivo: 'o último chamado de cada ativo reservado' },
  { pedido: 'ler_retornos_manutencao', campo: 'ativo_id', motivo: 'o caso de manutenção encerrado por retorno' },
  { pedido: 'ler_devolucoes_fornecedor', campo: 'ativo_id', motivo: 'o caso de manutenção encerrado por devolução' },
  { pedido: 'ler_envios_manutencao', campo: 'ativo_id', motivo: 'o envio (data, chamados) de cada caso de manutenção' },
  { pedido: 'ler_tabela', campo: 'id', motivo: 'a marca de estorno de cada linha das tabelas do período' },
  { pedido: 'ler_tabela', campo: 'ativo.id', motivo: 'o ativo da linha (o campo ativoId cai na projeção antes do render)' },
  { pedido: 'ler_estornos', campo: 'id', motivo: 'o cursor da leitura dos estornos, em ordem de id' },
  { pedido: 'ler_estornos', campo: 'estorno_de', motivo: 'a junção do estorno com a linha estornada da tabela' },
  { pedido: 'ler_minimos_itens', campo: 'id', motivo: 'a junção do mínimo do catálogo com o saldo de cada item' },
  { pedido: 'ler_saldo_itens', campo: 'filial_id', motivo: 'o nível do saldo (NULL = o total do recorte, o que o relatório usa)' },
  { pedido: 'ler_saldo_itens', campo: 'item_id', motivo: 'a junção do saldo com a movimentação, o mínimo e a observação' },
  { pedido: 'ler_mov_itens', campo: 'item_id', motivo: 'a junção da movimentação de itens com o saldo de cada item' },
  { pedido: 'ler_obs_itens', campo: 'item_id', motivo: 'a última observação de cada item, por item' },
  { pedido: 'ler_lanc_estornados', campo: 'id', motivo: 'o cursor da leitura dos estornos de itens, em ordem de id' },
  { pedido: 'ler_lanc_estornados', campo: 'estorna_id', motivo: 'a junção do estorno com o lançamento estornado' },
  { pedido: 'ler_lancamentos', campo: 'id', motivo: 'a marca de estorno de cada lançamento da tabela de itens' },
  { pedido: 'ler_lancamentos', campo: 'estorna_id', motivo: 'a marca de que o lançamento É um estorno (ehEstorno)' },
]

/** A lista inteira, seção por seção — a MESMA do `k_lista` de `relatorio_publico_dados`. */
export const LISTA_BRANCA_PORTA = {
  empresa: { slug: true, nome: true },
  // F70B (0239): a MARCA da empresa do endereço, sem sessão (o pedido 'marca'): o app deriva a cor da moldura de
  // `cor_acento` (src/lib/identidade/cor.ts) e nunca a usa crua.
  marca: { slug: true, nome: true, sigla: true, cor_acento: true },
  sessao: { empresa: { slug: true, nome: true }, rotulo: true },
  filial: { slug: true, nome: true },
  tipo: { slug: true, rotulo: true },
  linha: {
    id: true, periodo_de: true, periodo_ate: true, versao: true, gerado_em: true,
    filialNome: true, filialSlug: true, temObservacao: true, superada: true,
  },
  gerado: {
    id: true, periodo_de: true, periodo_ate: true, versao: true, gerado_em: true,
    filialNome: true, filialSlug: true,
    versaoMaisNova: { id: true, versao: true },
    anterior: { id: true, periodo_de: true, periodo_ate: true },
    proximo: { id: true, periodo_de: true, periodo_ate: true },
    dados: LISTA_DO_SNAPSHOT,
  },
  leituras: LISTA_DAS_LEITURAS,
} as const

/**
 * O ESPELHO TS de `relatorio_publico_projetar` (0212), com a mesma regra: um objeto só leva as chaves da lista (as que
 * estão no valor); um array projeta cada elemento; uma folha (`true`) só deixa passar escalar — um objeto ou array onde a
 * lista espera valor vira `null`; `null`/`undefined` passam como `null`/ausente. A página do ao vivo pela porta (F68B) o
 * aplica ao snapshot MONTADO no servidor, com `LISTA_DO_SNAPSHOT`, antes de passar qualquer prop a componente: o payload
 * RSC não leva id interno nem chave de pessoa.
 */
export function projetarPelaLista(valor: unknown, lista: Lista): unknown {
  if (valor === null || valor === undefined) return valor
  if (lista === true) return typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean' ? valor : null
  if (Array.isArray(lista)) return Array.isArray(valor) ? valor.map((v) => projetarPelaLista(v, lista[0] as Lista)) : null
  if (typeof valor !== 'object' || Array.isArray(valor)) return null
  const permitidas = lista as Record<string, Lista>
  const out: Record<string, unknown> = {}
  for (const [chave, v] of Object.entries(valor as Record<string, unknown>)) {
    if (!Object.hasOwn(permitidas, chave) || v === undefined) continue
    out[chave] = projetarPelaLista(v, permitidas[chave]!)
  }
  return out
}

/**
 * O que NÃO sai do snapshot, com o motivo — e como o objeto de RENDER o recompõe (as tabelas de `tipos.ts` exigem os
 * campos): `null` (a coluna some da tela com `semPessoas`), `indice` (uma chave React sintética, sem relação com o
 * banco) ou `ausente` (o campo é opcional nos tipos).
 */
export const CAMPOS_QUE_NAO_SAEM = [
  { caminho: 'saidas[].colaboradorSetor', motivo: 'pessoa (colaborador ou setor)', render: 'nulo' },
  { caminho: 'saidas[].id', motivo: 'id interno (a movimentação)', render: 'indice' },
  { caminho: 'saidas[].ativoId', motivo: 'id interno (o ativo — só servia de link para a ficha)', render: 'ausente' },
  { caminho: 'entradas[].colaborador', motivo: 'pessoa (colaborador)', render: 'nulo' },
  { caminho: 'entradas[].setor', motivo: 'pessoa (setor do colaborador)', render: 'nulo' },
  { caminho: 'entradas[].id', motivo: 'id interno (a movimentação)', render: 'indice' },
  { caminho: 'entradas[].ativoId', motivo: 'id interno (o ativo)', render: 'ausente' },
  { caminho: 'transferencias[].id', motivo: 'id interno (a movimentação)', render: 'indice' },
  { caminho: 'transferencias[].ativoId', motivo: 'id interno (o ativo)', render: 'ausente' },
  { caminho: 'movimentacoesItens[].colaborador', motivo: 'pessoa (colaborador)', render: 'nulo' },
  { caminho: 'movimentacoesItens[].id', motivo: 'id interno (o lançamento)', render: 'indice' },
  { caminho: 'manutencao[].anotacoes[].autor', motivo: 'pessoa (autor da anotação, profiles.nome)', render: 'nulo' },
  { caminho: 'manutencao[].ativoId', motivo: 'id interno (o ativo)', render: 'ausente' },
  { caminho: 'ultimasMovimentacoes[].colaborador_setor', motivo: 'pessoa (colaborador ou setor, schema 1)', render: 'nulo' },
  { caminho: 'ultimasMovimentacoes[].id', motivo: 'id interno (a movimentação, schema 1)', render: 'indice' },
] as const

/** Os caminhos que a lista deixa sair (`a.b[].c`), na ordem da lista. */
export function caminhosDaLista(lista: Lista, prefixo = ''): string[] {
  if (lista === true) return [prefixo]
  if (Array.isArray(lista)) return caminhosDaLista(lista[0] as Lista, `${prefixo}[]`)
  return Object.entries(lista as Record<string, Lista>).flatMap(([chave, sub]) =>
    caminhosDaLista(sub, prefixo ? `${prefixo}.${chave}` : chave),
  )
}

/**
 * A segunda linha, no TS: o valor que veio da porta só tem chaves da lista? `false` no primeiro desvio (uma chave fora,
 * ou um objeto/array onde a lista espera escalar). Quem recebe `false` FALHA FECHADO — não renderiza.
 */
export function cabeNaLista(valor: unknown, lista: Lista): boolean {
  if (valor === null || valor === undefined) return true
  if (lista === true) return typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean'
  if (Array.isArray(lista)) return Array.isArray(valor) && valor.every((v) => cabeNaLista(v, lista[0] as Lista))
  if (typeof valor !== 'object' || Array.isArray(valor)) return false
  const permitidas = lista as Record<string, Lista>
  return Object.entries(valor as Record<string, unknown>).every(
    ([chave, v]) => Object.hasOwn(permitidas, chave) && cabeNaLista(v, permitidas[chave]!),
  )
}

/**
 * Recompõe o objeto de RENDER a partir do snapshot que a porta devolveu: os campos de pessoa voltam como `null` (nunca
 * com valor — a porta não os tem) e os ids como um índice sintético, só para caber nos tipos de `tipos.ts`. A tela,
 * com `semPessoas`, não mostra as colunas de pessoa.
 */
export function completarParaRender(dados: unknown): unknown {
  if (dados === null || typeof dados !== 'object' || Array.isArray(dados)) return dados
  const copia = structuredClone(dados) as Record<string, unknown>
  for (const campo of CAMPOS_QUE_NAO_SAEM) {
    if (campo.render === 'ausente') continue
    preencher(copia, campo.caminho.split('.'), campo.render)
  }
  return copia
}

function preencher(alvo: unknown, partes: string[], render: 'nulo' | 'indice', indice = 0): void {
  if (alvo === null || typeof alvo !== 'object') return
  const [parte, ...resto] = partes
  if (parte === undefined) return
  const ehArray = parte.endsWith('[]')
  const chave = ehArray ? parte.slice(0, -2) : parte
  const obj = alvo as Record<string, unknown>
  if (resto.length === 0) {
    obj[chave] = render === 'nulo' ? null : `porta-${indice}`
    return
  }
  const filho = obj[chave]
  if (ehArray) {
    if (Array.isArray(filho)) filho.forEach((el, i) => preencher(el, resto, render, i))
    return
  }
  preencher(filho, resto, render, indice)
}
