import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// =============================================================================
// O LEITOR DIRETO POR EMPRESA — a trava 8 da F70 (07/12/2026 — PLAN-F70 §2.6 e §5)
// =============================================================================
// O recorte e os leitores de filiais não cobrem tudo: muita leitura vai direto a uma tabela com `.from(…)` e confia na RLS, e a
// RLS mostra A+B para a plataforma e para a conta compartilhada. A revisão da F70 achou as da §2.6 uma a uma; esta trava é a
// AUTORIDADE (a lista do PLAN não é): ela varre TODA `.from('<tabela com empresa_id | view>')` em `src/lib/queries`,
// `src/lib/actions` e `src/app`, e cada leitura tem de passar por UM destes caminhos:
//   1. `daEmpresa(`       — a igualdade de empresa (src/lib/empresa/igualdade.ts); nas views de conflito, `daEmpresaDaMesa(` (coluna
//                         `empresa`, 0191 — a revisão adversarial da F70 tornou a empresa OBRIGATÓRIA nas leituras da mesa);
//   2. `recortarPorUnidade(` — o recorte da empresa, que traduz o `todas` em igualdade (família 'empresa_id'/'unidades'/'empresa');
//   3. uma EXCEÇÃO NOMINAL, com a categoria e o motivo — e a lista é CONTADA (arquivo × função × tabela × número de usos).
// O caminho 1 e o 2 valem quando o filtro está na MESMA declaração da consulta, ou numa declaração do mesmo arquivo que ela chama
// (o idioma de `queries/ativos.ts`: a consulta numa função, os filtros noutra).
//
// O QUE NÃO CONTA COMO LEITURA (classificado, não ignorado): ESCRITA (`insert`/`update`/`delete`/`upsert` na cadeia — a empresa é
// do `with check`, da FK composta e do `empresa_id` do payload, e a trava da F63 já conta o literal) e STORAGE
// (`storage.from('<bucket>')` é um bucket, não uma tabela). As RPCs (`chamarRpc`) recebem `p_empresa`: catraca da sessão.
//
// AS QUATRO CATEGORIAS DA EXCEÇÃO (a regra da §3 e o limite declarado):
//   POR_ID               leitura por id (ou FILHO) de um registro que a rota/ação já resolveu na empresa da guarda — a consulta de
//                        detalhe (`daEmpresa`) ou `empresaDoRegistro` vem antes; o id sai dela, nunca da URL crua;
//   POR_FILIAL           a operação tem FILIAL (o import por filial, o termo, o apelido, a própria filial): a empresa é a DELA
//                        (`empresaDaFilial`) e a RPC/RLS conferem; a saúde do sistema não é tela;
//   GESTAO_PELA_EMPRESA  a gestão (F69) e o vocabulário do import pedem a empresa à mão (`.eq('empresa_id', empresaId)`, 1º parâmetro
//                        sem default): estão na catraca do literal (empresa-acervo-sem-leitura.test.ts) e em fronteira-admin.test.ts;
//   VIEW_SEM_EMPRESA     LACUNA CONHECIDA: a view agrega por `nome_chave` SEM empresa; particionar exige migration (decisão da F70 §6).
// A lacuna tem TETO: só encolhe (`TETO_DAS_LACUNAS`). A antiga categoria MESA saiu na revisão adversarial da F70: a mesa lê as views
// pela igualdade `daEmpresaDaMesa` (e `chavesDasFiliais`, pelos ids das filiais da escolhida, é POR_FILIAL).
//
// LIMITE CONHECIDO (revisão adversarial da F70, achado 9 — backlog F70B): a trava aprova por DECLARAÇÃO, não por consulta — um
// `daEmpresa` numa função isenta as outras leituras da mesma função. A leitura sem empresa ao lado de uma com empresa é revisão.
// =============================================================================

const RAIZ = process.cwd()
const PASTAS = ['src/lib/queries', 'src/lib/actions', 'src/app']

/** O texto sem comentário (de linha e de bloco), preservando as quebras de linha (os números de linha continuam certos). */
function semComentarios(texto: string): string {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
}

function arquivos(dir: string): string[] {
  const out: string[] = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...arquivos(p))
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(p)
  }
  return out
}

/** Onde termina o `(`/`<` que abre em `i`, atravessando texto e template. */
function fimDoPar(texto: string, i: number): number {
  const abre = texto[i]
  const fecha = abre === '(' ? ')' : '>'
  let prof = 0
  for (let j = i; j < texto.length; j++) {
    const c = texto[j]
    if (c === "'" || c === '"' || c === '`') {
      for (j++; j < texto.length && texto[j] !== c; j++) if (texto[j] === '\\') j++
      continue
    }
    if (c === abre) prof++
    else if (c === fecha && --prof === 0) return j + 1
  }
  return -1
}

/** A cadeia de métodos a partir de `i` (logo depois do `)` do `.from(…)`): `.x(…)?.y<T>(…)…`. */
function cadeiaDeMetodos(texto: string, i: number): string {
  let fim = i
  for (;;) {
    let j = fim
    while (j < texto.length && /\s/.test(texto[j])) j++
    const ponto = texto.startsWith('?.', j) ? 2 : texto[j] === '.' ? 1 : 0
    if (!ponto) break
    j += ponto
    const nome = /^[A-Za-z_$][\w$]*/.exec(texto.slice(j))
    if (!nome) break
    j += nome[0].length
    while (j < texto.length && /\s/.test(texto[j])) j++
    if (texto[j] === '<') {
      const f = fimDoPar(texto, j)
      if (f < 0) break
      j = f
    }
    if (texto[j] === '(') {
      const f = fimDoPar(texto, j)
      if (f < 0) break
      j = f
    }
    fim = j
  }
  return texto.slice(i, fim)
}

/** As tabelas com `empresa_id` (as `Row` do `database.ts`) e TODAS as views: o universo da trava. */
function universoDoBanco(): { tabelas: string[]; views: string[] } {
  const db = readFileSync(join(RAIZ, 'src/lib/types/database.ts'), 'utf8')
  const bloco = (de: string, ate: string) => db.slice(db.indexOf(de), db.indexOf(ate))
  const tabelas = [...bloco('Tables: {', 'Views: {').matchAll(/^ {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/gm)]
    .filter((m) => /\bempresa_id\b/.test(m[2]))
    .map((m) => m[1])
  const views = [...bloco('Views: {', 'Functions: {').matchAll(/^ {6}(\w+): \{\n {8}Row: \{/gm)].map((m) => m[1])
  return { tabelas, views }
}

type Declaracao = { nome: string; i: number; fim: number }

/** As declarações de topo de um texto (função, const, tipo): é a unidade onde a consulta e o filtro de empresa vivem juntos. */
function declaracoesDeTopo(texto: string): Declaracao[] {
  const marcas = [
    ...texto.matchAll(
      /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=|^(?:export\s+)?(?:type|interface|class)\s+(\w+)/gm,
    ),
  ]
  return marcas.map((m, k) => ({ nome: m[1] ?? m[2] ?? m[3], i: m.index!, fim: marcas[k + 1]?.index ?? texto.length }))
}

/** Os caminhos que aplicam a empresa a uma consulta: o helper da igualdade, o recorte por unidade e a igualdade das views de conflito
 * (coluna `empresa`, 0191 — `daEmpresaDaMesa`, src/lib/queries/conflitos.ts). */
const APLICA_EMPRESA = /\b(?:daEmpresa|daEmpresaDaMesa|recortarPorUnidade)\(/

export type Leitura = {
  arquivo: string
  funcao: string
  tabela: string
  linha: number
  /** insert/update/delete/upsert na cadeia: ESCRITA, não conta como leitura (a empresa é do `with check` e da FK composta). */
  escrita: boolean
  /** a empresa entra por `daEmpresa`/`recortarPorUnidade`, na própria declaração ou numa do mesmo arquivo que ela chama. */
  aplica: boolean
}

/** Toda `.from('<tabela do universo>')` de um texto, classificada. `storage.from('bucket')` NÃO é consulta de tabela. */
function leiturasDeUmTexto(fonte: string, arquivo: string, universo: ReadonlySet<string>): Leitura[] {
  const texto = semComentarios(fonte)
  const decls = declaracoesDeTopo(texto)
  const aplicadoras = decls.filter((d) => APLICA_EMPRESA.test(texto.slice(d.i, d.fim))).map((d) => d.nome)
  const declDe = (i: number) => decls.filter((d) => d.i <= i && i < d.fim).at(-1)
  const saida: Leitura[] = []
  for (const m of texto.matchAll(/\.from\(\s*(['"`])([a-z_0-9]+)\1\s*\)/g)) {
    if (/storage\s*$/.test(texto.slice(Math.max(0, m.index - 12), m.index))) continue
    if (!universo.has(m[2])) continue
    const cadeia = cadeiaDeMetodos(texto, m.index + m[0].length)
    const d = declDe(m.index)
    const corpo = d ? texto.slice(d.i, d.fim) : ''
    const aplica =
      APLICA_EMPRESA.test(corpo) ||
      aplicadoras.some((n) => n !== d?.nome && new RegExp(String.raw`\b${n}\(`).test(corpo))
    saida.push({
      arquivo,
      funcao: d?.nome ?? '(topo)',
      tabela: m[2],
      linha: texto.slice(0, m.index).split('\n').length,
      escrita: /\.(?:insert|update|delete|upsert)\(/.test(cadeia),
      aplica,
    })
  }
  return saida
}

function todasAsLeituras(): Leitura[] {
  const { tabelas, views } = universoDoBanco()
  const universo = new Set([...tabelas, ...views])
  return PASTAS.flatMap((p) => arquivos(join(RAIZ, p))).flatMap((a) =>
    leiturasDeUmTexto(readFileSync(a, 'utf8'), relative(RAIZ, a).replaceAll('\\', '/'), universo),
  )
}

/** [arquivo, função, tabela, usos, categoria] — a LISTA CONTADA das exceções (a saída vermelha da trava foi o inventário da §2.6). */
const EXCECOES: readonly (readonly [string, string, string, number, Categoria])[] = [
  ['src/lib/queries/admin.ts', 'listarUsuarios', 'membros', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarUsuarios', 'operador_filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'idsDeAdminsAtivos', 'membros', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'getEstadoUsuario', 'membros', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'getEstadoUsuario', 'operador_filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarFiliaisParaVinculo', 'filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarFiliaisAdmin', 'filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarFiliaisAdmin', 'unidades_apelidos', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarFiliaisAdmin', 'v_estoque_atual', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarVocabularioDeUnidades', 'filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarVocabularioDeUnidades', 'unidades_apelidos', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/admin.ts', 'listarMotivosAdmin', 'motivos', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/ativos.ts', 'buscarVinculoAtivo', 'ativos', 1, 'POR_ID'],
  ['src/lib/queries/ativos.ts', 'buscarSubstitutoDe', 'ativos', 1, 'POR_ID'],
  ['src/lib/queries/ativos.ts', 'listarAnotacoesDoAtivo', 'anotacoes', 1, 'POR_ID'],
  ['src/lib/queries/colaboradores.ts', 'resumoDaConsolidacao', 'v_colaboradores_consolidacao', 1, 'VIEW_SEM_EMPRESA'],
  ['src/lib/queries/conflitos.ts', 'chavesDasFiliais', 'v_conflitos_filiais', 1, 'POR_FILIAL'],
  ['src/lib/queries/eventos-admin.ts', 'listarAutoresDaAuditoria', 'membros', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/import-logs.ts', 'idsDaFilial', 'ativos', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'contarMovs', 'movimentacoes', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'contarAnotacoes', 'anotacoes', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'contarPendenciasItem', 'pendencias_item', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'contarLancamentosPorColuna', 'lancamentos_item', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'contarPonteirosSubstituto', 'ativos', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'paresEmOutrasFiliais', 'ativos', 2, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'custoSubstituir', 'termos_gerados', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarAcervoFilial', 'ativos', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarAcervoFilial', 'movimentacoes', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarAcervoFilial', 'anotacoes', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarAcervoFilial', 'termos_gerados', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarDesvinculosFk', 'pendencias_item', 1, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarDesvinculosFk', 'lancamentos_item', 2, 'POR_FILIAL'],
  ['src/lib/queries/import-logs.ts', 'exportarDesvinculosFk', 'ativos', 1, 'POR_FILIAL'],
  ['src/lib/queries/itens.ts', 'lancamentosJaEstornados', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/queries/itens.ts', 'itensQueForamJunto', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/queries/itens.ts', 'acessoriosDasMovimentacoes', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/queries/movimentacoes.ts', 'listarMovimentacoesDoAtivo', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/queries/movimentacoes.ts', 'ultimoEnvioManutencao', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/queries/pendencias-item.ts', 'listarPendenciasItemDoAtivo', 'v_pendencias_item', 1, 'POR_ID'],
  ['src/lib/queries/termos.ts', 'listarTermosDoAtivo', 'termos_gerados', 1, 'POR_ID'],
  ['src/lib/queries/vocabulario-import.ts', 'lerVocabularioImport', 'filiais', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/vocabulario-import.ts', 'lerVocabularioImport', 'unidades_apelidos', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/vocabulario-import.ts', 'lerVocabularioImport', 'import_termos_categoria', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/vocabulario-import.ts', 'lerVocabularioImport', 'import_termos_estado', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/queries/vocabulario-import.ts', 'lerVocabularioImport', 'import_prefixos_patrimonio', 1, 'GESTAO_PELA_EMPRESA'],
  ['src/lib/actions/admin.ts', 'atualizarFilial', 'ativos', 1, 'POR_FILIAL'],
  ['src/lib/actions/ativos.ts', 'anotarAtivo', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/ativos.ts', 'atualizarDadosCadastrais', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/ativos.ts', 'corrigirPatrimonio', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/ativos.ts', 'definirServiceTag', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/colaboradores.ts', 'consolidarColaboradores', 'v_colaboradores_textos', 1, 'VIEW_SEM_EMPRESA'],
  ['src/lib/actions/importar.ts', 'filialPorId', 'filiais', 1, 'POR_FILIAL'],
  ['src/lib/actions/importar.ts', 'urlBackup', 'import_logs', 1, 'POR_FILIAL'],
  ['src/lib/actions/itens.ts', 'lancarItens', 'itens', 1, 'POR_ID'],
  ['src/lib/actions/itens.ts', 'estornarLancamento', 'lancamentos_item', 2, 'POR_ID'],
  ['src/lib/actions/itens.ts', 'excluirItem', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/actions/movimentacoes.ts', 'registrarMovimentacoes', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/movimentacoes.ts', 'montarItensJunto', 'itens', 1, 'POR_ID'],
  ['src/lib/actions/movimentacoes.ts', 'estornarMovimentacao', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/actions/movimentacoes.ts', 'estornarMovimentacao', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/movimentacoes.ts', 'estornarMovimentacao', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/actions/pendencias.ts', 'reabrirPendenciaItem', 'pendencias_item', 1, 'POR_ID'],
  ['src/lib/actions/pendencias.ts', 'reabrirPendenciaItem', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'cidadesDasFiliais', 'filiais', 1, 'POR_FILIAL'],
  ['src/lib/actions/termos.ts', 'prepararTermo', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'prepararTermo', 'termos_gerados', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'gerarTermo', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'gerarTermo', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'urlTermo', 'termos_gerados', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'confirmarAssinaturaTermo', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'desfazerConfirmacaoTermo', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'desfazerConfirmacaoTermo', 'termos_gerados', 1, 'POR_ID'],
  ['src/lib/actions/termos.ts', 'confirmarAssinaturaLote', 'ativos', 1, 'POR_ID'],
  ['src/lib/actions/unidades-apelidos.ts', 'listarApelidosDaFilial', 'unidades_apelidos', 1, 'POR_FILIAL'],
  ['src/lib/actions/unidades-apelidos.ts', 'removerApelidoUnidade', 'unidades_apelidos', 1, 'POR_FILIAL'],
  ['src/lib/actions/unidades-apelidos.ts', 'removerApelidoUnidade', 'filiais', 1, 'POR_FILIAL'],
  ['src/app/api/saude/route.ts', 'GET', 'filiais', 1, 'POR_FILIAL'],
]

const CATEGORIAS = ['POR_ID', 'POR_FILIAL', 'GESTAO_PELA_EMPRESA', 'VIEW_SEM_EMPRESA'] as const
type Categoria = (typeof CATEGORIAS)[number]

const MOTIVO: Record<Categoria, string> = {
  POR_ID:
    'leitura por id (ou filho) de um registro que a rota/ação já resolveu na empresa da guarda (a consulta de detalhe com daEmpresa, ou empresaDoRegistro, §3); o id sai dessa leitura',
  POR_FILIAL:
    'a operação tem filial: a empresa é a DELA (empresaDaFilial) e o banco confere (RPC/RLS); ou é a saúde do sistema (service, não é tela)',
  GESTAO_PELA_EMPRESA:
    'gestão/vocabulário que pede a empresa à mão (empresaId, 1º parâmetro sem default): contada na catraca do literal e em fronteira-admin.test.ts',
  VIEW_SEM_EMPRESA:
    'LACUNA: a view agrega por nome_chave sem empresa; particionar exige migration (F70 §6) — o resumo mistura empresas até lá',
}

/** O teto das lacunas: só ENCOLHE (entrada nova numa lacuna é decisão, e o teto sobe à mão). */
const TETO_DAS_LACUNAS = 2

const chave = (a: string, f: string, t: string) => `${a}::${f}::${t}`
const EXCECOES_POR_CHAVE = new Map(EXCECOES.map(([a, f, t, usos, categoria]) => [chave(a, f, t), { usos, categoria }]))

const TODAS = todasAsLeituras()
const LEITURAS = TODAS.filter((l) => !l.escrita)

describe('trava 8 — o leitor direto por empresa (§2.6)', () => {
  it('o universo NÃO é vazio: tabelas com empresa_id e as views, lidas do database.ts; e há leituras, escritas e de todo tipo', () => {
    const u = universoDoBanco()
    expect(u.tabelas.length, 'as tabelas com empresa_id').toBeGreaterThanOrEqual(20)
    expect(u.views.length, 'as views').toBeGreaterThanOrEqual(9)
    for (const t of ['ativos', 'movimentacoes', 'itens', 'colaboradores', 'tipos_item', 'motivos', 'kits_modelos', 'relatorios_gerados', 'filiais']) {
      expect(u.tabelas, t).toContain(t)
    }
    expect(TODAS.length, 'a varredura olhou alguma coisa?').toBeGreaterThan(150)
    expect(LEITURAS.length).toBeGreaterThan(120)
    expect(LEITURAS.filter((l) => l.aplica).length, 'leituras que pedem a empresa').toBeGreaterThan(60)
  })

  it('TODA leitura passa por daEmpresa, por recortarPorUnidade ou por uma exceção nominal com motivo', () => {
    const sem = LEITURAS.filter((l) => !l.aplica && !EXCECOES_POR_CHAVE.has(chave(l.arquivo, l.funcao, l.tabela)))
    expect(
      sem.map((l) => `${l.arquivo}:${l.linha} ${l.funcao} (${l.tabela})`),
      'leitura de tabela com empresa_id / view SEM a igualdade da empresa e SEM exceção nominal — peça a empresa (daEmpresa / recortarPorUnidade) ou declare a exceção com o motivo',
    ).toEqual([])
  })

  it('cada exceção é usada EXATAMENTE o número de vezes que declara (sem fantasma, sem cobrir uma a mais)', () => {
    for (const [a, f, t, usos] of EXCECOES) {
      const achadas = LEITURAS.filter((l) => !l.aplica && l.arquivo === a && l.funcao === f && l.tabela === t)
      expect(achadas.length, `${chave(a, f, t)}`).toBe(usos)
    }
  })

  it('as categorias são as cinco e toda exceção tem categoria e motivo', () => {
    expect([...CATEGORIAS]).toEqual(['POR_ID', 'POR_FILIAL', 'GESTAO_PELA_EMPRESA', 'VIEW_SEM_EMPRESA'])
    for (const [a, f, t, usos, c] of EXCECOES) {
      expect(CATEGORIAS, chave(a, f, t)).toContain(c)
      expect(usos).toBeGreaterThan(0)
      expect(MOTIVO[c].length).toBeGreaterThan(40)
    }
    expect(new Set(EXCECOES.map(([a, f, t]) => chave(a, f, t))).size, 'chave repetida').toBe(EXCECOES.length)
  })

  it('a lista de exceções é CONTADA (arquivos × funções × leituras) e as lacunas conhecidas têm teto', () => {
    const porCategoria = (c: Categoria) => EXCECOES.filter((e) => e[4] === c).reduce((n, e) => n + e[3], 0)
    // F70 (revisão adversarial): 83 → 77 — saíram as 4 da MESA (a igualdade `daEmpresaDaMesa` conta; `chavesDasFiliais` virou POR_FILIAL),
    // as 2 do catálogo da resolução de pendência (achado 2: `daEmpresa` na própria leitura) e `resolverPendenciaItem`/pendencias_item, que
    // passou a ser aprovada por HERANÇA (chama `montarLancamentosDaResolucao`, agora aplicadora — o limite do achado 9, declarado acima)
    expect(EXCECOES.length, 'entradas (arquivo × função × tabela)').toBe(77)
    expect(EXCECOES.reduce((n, e) => n + e[3], 0), 'leituras isentas').toBe(80)
    expect(porCategoria('POR_ID')).toBe(34)
    expect(porCategoria('POR_FILIAL')).toBe(26)
    expect(porCategoria('GESTAO_PELA_EMPRESA')).toBe(18)
    const lacunas = porCategoria('VIEW_SEM_EMPRESA')
    expect(lacunas, 'as lacunas conhecidas só encolhem').toBeLessThanOrEqual(TETO_DAS_LACUNAS)
  })

  it('o `.from(<variável>)` (tabela dinâmica) NÃO escapa: só o diagnóstico e o apagar-por-lote do import', () => {
    const dinamicas: string[] = []
    for (const p of PASTAS) {
      for (const a of arquivos(join(RAIZ, p))) {
        const texto = semComentarios(readFileSync(a, 'utf8'))
        for (const m of texto.matchAll(/\.from\(\s*([A-Za-z_$][\w$.]*)\s*\)/g)) {
          if (/storage\s*$/.test(texto.slice(Math.max(0, m.index - 12), m.index))) continue
          if (/^(?:Array|Buffer|Object|Uint8Array)$/.test(/([A-Za-z_$][\w$]*)\s*$/.exec(texto.slice(0, m.index))?.[1] ?? '')) continue
          dinamicas.push(`${relative(RAIZ, a).replaceAll('\\', '/')}:${texto.slice(0, m.index).split('\n').length}`)
        }
      }
    }
    // `getDiagnostico` (7 contagens pela escolhida, daEmpresa) e o lote de ids do import por filial (`ativo_id in …`, POR_FILIAL); a
    // leitura nomeada do registro (`empresaDoRegistro`) mora em src/lib/empresa/, fora destas pastas, e é contada na trava da F63
    expect(dinamicas.map((d) => d.replace(/:\d+$/, '')).sort()).toEqual(['src/lib/queries/dev.ts', 'src/lib/queries/import-logs.ts'])
  })

  // CASO SINTÉTICO — a prova de que a trava acusa: um `listarItensAtivos` SEM empresa, plantado, reprova; com a igualdade, passa.
  const U = new Set(['itens'])
  it('SINTÉTICO: um listarItensAtivos plantado SEM empresa é acusado (leitura sem daEmpresa)', () => {
    const plantado = `export async function listarItensAtivos() {
      const supabase = await createClient()
      const { data } = await supabase.from('itens').select('id, nome').eq('ativo', true).order('ordem')
      return data ?? []
    }`
    const l = leiturasDeUmTexto(plantado, 'src/lib/queries/plantado.ts', U)
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ funcao: 'listarItensAtivos', tabela: 'itens', escrita: false, aplica: false })
    // e, sem exceção nominal, o critério da trava o reprovaria
    expect(!l[0].aplica && !EXCECOES_POR_CHAVE.has(chave(l[0].arquivo, l[0].funcao, l[0].tabela))).toBe(true)
  })

  it('SINTÉTICO: com daEmpresa na mesma declaração, ou numa declaração que ela chama, a leitura passa', () => {
    const certa = `export async function listarItensAtivos(empresaId: string) {
      return daEmpresa(supabase.from('itens').select('id'), empresaId).order('ordem')
    }`
    expect(leiturasDeUmTexto(certa, 'x.ts', U)[0].aplica).toBe(true)
    const indireta = 'function aplicar(q: Q, e: string) { return daEmpresa(q, e) }\nexport async function lista(e: string) { return aplicar(supabase.from(\'itens\').select(\'id\'), e) }'
    expect(leiturasDeUmTexto(indireta, 'x.ts', U)[0].aplica).toBe(true)
    const recorte = `export async function lista(r: R) { return recortarPorUnidade(supabase.from('itens').select('id'), 'filial_id', r, 'empresa_id') }`
    expect(leiturasDeUmTexto(recorte, 'x.ts', U)[0].aplica).toBe(true)
  })

  it('SINTÉTICO: escrita e Storage não são leitura; comentário não conta', () => {
    expect(leiturasDeUmTexto("await c.from('itens').insert({ nome: 'x' })", 'x.ts', U)[0].escrita).toBe(true)
    expect(leiturasDeUmTexto("await c.from('itens').update({ a: 1 }).eq('id', 1)", 'x.ts', U)[0].escrita).toBe(true)
    expect(leiturasDeUmTexto("await c.from('itens').delete().eq('id', 1)", 'x.ts', U)[0].escrita).toBe(true)
    expect(leiturasDeUmTexto("await c.storage.from('itens').download('x')", 'x.ts', U)).toEqual([])
    expect(leiturasDeUmTexto("// await c.from('itens').select('id')\nconst x = 1", 'x.ts', U)).toEqual([])
    expect(leiturasDeUmTexto("await c.from('profiles').select('id')", 'x.ts', U)).toEqual([])
  })

  it('SINTÉTICO: o filtro em OUTRA função, que a consulta não chama, não vale', () => {
    const solta = 'function filtro(q: Q, e: string) { return daEmpresa(q, e) }\nexport async function lista() { return supabase.from(\'itens\').select(\'id\') }'
    expect(leiturasDeUmTexto(solta, 'x.ts', U)[0].aplica).toBe(false)
  })
})

// A METADATA SEGUE A REGRA DA ROTA (§3): toda `generateMetadata` que lê o acervo usa a igualdade e o `ehUuid`.
describe('trava 8 — generateMetadata que lê o acervo (§3)', () => {
  const { tabelas, views } = universoDoBanco()
  const acervo = new Set([...tabelas, ...views])
  const paginas = arquivos(join(RAIZ, 'src/app')).filter((a) => /generateMetadata/.test(semComentarios(readFileSync(a, 'utf8'))))

  const leDoAcervo = (corpo: string) => leiturasDeUmTexto(corpo, 'x.tsx', acervo).length > 0

  it('as generateMetadata de src/app que leem o acervo são contadas: só /ativos/[id]', () => {
    const lendo = paginas
      .filter((a) => {
        const t = semComentarios(readFileSync(a, 'utf8'))
        const i = t.indexOf('generateMetadata')
        const corpo = declaracoesDeTopo(t).find((d) => d.i <= i && i < d.fim)
        return corpo ? leDoAcervo(t.slice(corpo.i, corpo.fim)) : false
      })
      .map((a) => relative(RAIZ, a).replaceAll('\\', '/'))
    expect(lendo).toEqual(['src/app/(app)/ativos/[id]/page.tsx'])
  })

  it('a de /ativos/[id] lê com daEmpresa e checa o id (ehUuid) ANTES da consulta, e o título cai no genérico', () => {
    const t = semComentarios(readFileSync(join(RAIZ, 'src/app/(app)/ativos/[id]/page.tsx'), 'utf8'))
    const i = t.indexOf('export async function generateMetadata')
    const d = declaracoesDeTopo(t).find((x) => x.i === i)!
    const corpo = t.slice(d.i, d.fim)
    expect(corpo).toMatch(/\bdaEmpresa\(/)
    expect(corpo.indexOf('ehUuid(')).toBeGreaterThan(-1)
    expect(corpo.indexOf('ehUuid(')).toBeLessThan(corpo.indexOf('daEmpresa('))
    expect(corpo).toMatch(/title: 'Ativo'/)
  })

  it('SINTÉTICO: uma generateMetadata que lê ativos sem empresa seria vista como leitura sem a igualdade', () => {
    const ruim = `export async function generateMetadata({ params }) {
      const { id } = await params
      const { data } = await supabase.from('ativos').select('patrimonio').eq('id', id).maybeSingle()
      return { title: data?.patrimonio }
    }`
    const l = leiturasDeUmTexto(ruim, 'p.tsx', acervo)
    expect(l).toHaveLength(1)
    expect(l[0].aplica).toBe(false)
  })
})
