import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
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
// Desde a F70B (decisão 15) o caminho 1 e o 2 valem POR CONSULTA, não por declaração: a própria cadeia do `.from(…)` tem de chegar à
// aplicadora — dentro dos argumentos dela, por uma variável (ou um apelido) passada a ela na mesma função, ou como retorno de uma
// função passada a ela. Ver `aplicaNaConsulta`.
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
//   (F70B, decisão 16: a categoria VIEW_SEM_EMPRESA SAIU — as views de colaboradores são lidas pela empresa; não há mais lacuna aceita,
//    e `TETO_DAS_LACUNAS` é ZERO.) A antiga categoria MESA saiu na revisão adversarial da F70: a mesa lê as views
// pela igualdade `daEmpresaDaMesa` (e `chavesDasFiliais`, pelos ids das filiais da escolhida, é POR_FILIAL).
//
// F70B (decisão 15, o achado 9 da revisão adversarial da F70): a trava deve aprovar por CONSULTA, não por DECLARAÇÃO — um `daEmpresa`
// numa função NÃO isenta as outras leituras da mesma função. O bloco "caso sintético do achado 9" abaixo nasceu VERMELHO (o motor
// de texto aprovava por declaração) e ficou verde com o motor pelo AST; as leituras que ele passou a ver viraram exceções CONTADAS
// (89 entradas, 94 leituras) ou foram corrigidas (as duas de colaboradores, decisão 16).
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
const APLICADORAS = new Set(['daEmpresa', 'daEmpresaDaMesa', 'recortarPorUnidade'])

export type Leitura = {
  arquivo: string
  funcao: string
  tabela: string
  linha: number
  /** insert/update/delete/upsert na cadeia: ESCRITA, não conta como leitura (a empresa é do `with check` e da FK composta). */
  escrita: boolean
  /** a empresa entra na PRÓPRIA consulta (F70B, decisão 15): ver `aplicaNaConsulta`. */
  aplica: boolean
}

// ---- o motor por CONSULTA (F70B, decisão 15) — lê o AST do compilador TypeScript, como `src/lib/varredura/literais.ts` ----

const INVOLUCRO = (n: ts.Node): n is ts.ParenthesizedExpression | ts.AsExpression | ts.NonNullExpression | ts.SatisfiesExpression =>
  ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n)

/** A expressão sem os invólucros que não mudam a consulta: parênteses, `as`, `!`, `satisfies`. */
function desembrulhar(n: ts.Expression): ts.Expression {
  while (INVOLUCRO(n)) n = n.expression
  return n
}

/** O topo da cadeia de métodos que começa no `.from(…)` (`c.from('t').select().eq()…`) e os nomes dos métodos dela. */
function topoDaCadeia(from: ts.CallExpression): { topo: ts.Expression; metodos: string[] } {
  let topo: ts.Expression = from
  const metodos: string[] = []
  for (;;) {
    const p = topo.parent
    if (INVOLUCRO(p) && p.expression === topo) topo = p
    else if (ts.isPropertyAccessExpression(p) && p.expression === topo) {
      metodos.push(p.name.text)
      topo = p
    } else if (ts.isCallExpression(p) && p.expression === topo) topo = p
    else return { topo, metodos }
  }
}

/** A raiz de uma cadeia (`q.eq(…).order(…)` → `q`): o identificador onde ela começa, ou `undefined`. */
function raizDaCadeia(n: ts.Expression): string | undefined {
  let e = desembrulhar(n)
  for (;;) {
    if (ts.isIdentifier(e)) return e.text
    if (ts.isCallExpression(e) || ts.isPropertyAccessExpression(e)) e = desembrulhar(e.expression)
    else return undefined
  }
}

/** O nome da declaração de TOPO que contém o nó (a chave das exceções: arquivo × função × tabela). */
function nomeDeTopo(n: ts.Node, sf: ts.SourceFile): string {
  let s: ts.Node = n
  while (s.parent && s.parent !== sf) s = s.parent
  if (ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) return s.name?.text ?? '(topo)'
  if (ts.isVariableStatement(s)) {
    const d = s.declarationList.declarations[0]
    return ts.isIdentifier(d.name) ? d.name.text : '(topo)'
  }
  return '(topo)'
}

/** A função mais próxima que envolve o nó (o escopo da regra (b)), ou o arquivo. */
function funcaoQueEnvolve(n: ts.Node): ts.Node {
  for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return p
  return n.getSourceFile()
}

/** O nome com que uma função é chamada: `function f` ou `const f = (…) => …` (atravessando `cache(…)`). */
function nomeDaFuncao(f: ts.Node): string | undefined {
  if ((ts.isFunctionDeclaration(f) || ts.isFunctionExpression(f)) && f.name) return f.name.text
  let p: ts.Node = f.parent
  while (p && (INVOLUCRO(p) || ts.isCallExpression(p))) p = p.parent
  return p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) ? p.name.text : undefined
}

function chamadasDe(raiz: ts.Node, nomes: ReadonlySet<string>): ts.CallExpression[] {
  const out: ts.CallExpression[] = []
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && nomes.has(n.expression.text)) out.push(n)
    ts.forEachChild(n, visitar)
  }
  visitar(raiz)
  return out
}

/**
 * A empresa entra NESTA consulta (e não numa vizinha da mesma função — o achado 9 da revisão da F70) se:
 *  (a) a cadeia está DENTRO dos argumentos de uma chamada aplicadora — `daEmpresa(`, `daEmpresaDaMesa(`, `recortarPorUnidade(` ou uma
 *      função do mesmo arquivo que as chama —, sem atravessar a fronteira de uma função;
 *  (b) a cadeia foi atribuída a uma variável (ou a um apelido dela: `const b = a.eq(…)`), e essa variável é argumento de uma aplicadora
 *      (ou é reatribuída por uma: `q = daEmpresa(q, e)`) na mesma função;
 *  (c) a cadeia (ou a variável dela) é o RETORNO de uma função, e essa função é passada a uma aplicadora (a herança nomeada).
 */
function aplicaNaConsulta(topo: ts.Expression, aplicadoras: ReadonlySet<string>, sf: ts.SourceFile): boolean {
  // (a)
  let filho: ts.Node = topo
  for (let p = topo.parent; p && !ts.isFunctionLike(p) && p !== sf; filho = p, p = p.parent) {
    if (ts.isCallExpression(p) && ts.isIdentifier(p.expression) && aplicadoras.has(p.expression.text) && p.arguments.some((a) => a === filho)) {
      return true
    }
  }
  // (b) a variável que guarda a cadeia, e os apelidos dela no mesmo escopo
  const escopo = funcaoQueEnvolve(topo)
  const vars = new Set<string>()
  // o "pai" da consulta: atravessa os invólucros e o ternário que escolhe ENTRE DUAS CADEIAS (`let q = c ? a.from(…) : a.from(…)`,
  // o idioma de `queryLista` em queries/movimentacoes.ts) — a condição dele não é a consulta
  const pai = (() => {
    let f: ts.Node = topo
    let p: ts.Node = topo.parent
    while (INVOLUCRO(p) || (ts.isConditionalExpression(p) && p.condition !== f)) [f, p] = [p, p.parent]
    return p
  })()
  if (ts.isVariableDeclaration(pai) && ts.isIdentifier(pai.name)) vars.add(pai.name.text)
  if (ts.isBinaryExpression(pai) && pai.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(pai.left)) vars.add(pai.left.text)
  if (vars.size) {
    for (let mudou = true; mudou; ) {
      mudou = false
      const visitar = (n: ts.Node) => {
        let nome: string | undefined
        let valor: ts.Expression | undefined
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) [nome, valor] = [n.name.text, n.initializer]
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left)) [nome, valor] = [n.left.text, n.right]
        if (nome && valor && !vars.has(nome) && !ts.isAwaitExpression(desembrulhar(valor))) {
          const r = raizDaCadeia(valor)
          if (r && vars.has(r)) {
            vars.add(nome)
            mudou = true
          }
        }
        ts.forEachChild(n, visitar)
      }
      visitar(escopo)
    }
    const argDaVariavel = (a: ts.Expression) => {
      const r = raizDaCadeia(a)
      return r !== undefined && vars.has(r)
    }
    if (chamadasDe(escopo, aplicadoras).some((c) => funcaoQueEnvolve(c) === escopo && c.arguments.some(argDaVariavel))) return true
  }
  // (c) o retorno de uma função passada a uma aplicadora
  const retornada =
    (ts.isReturnStatement(pai) && pai.expression !== undefined) ||
    (ts.isArrowFunction(pai) && pai.body === desembrulhar(topo)) ||
    (() => {
      let achou = false
      const visitar = (n: ts.Node) => {
        if (ts.isReturnStatement(n) && n.expression && funcaoQueEnvolve(n) === escopo) {
          const r = raizDaCadeia(n.expression)
          if (r && vars.has(r) && ts.isIdentifier(desembrulhar(n.expression))) achou = true
        }
        if (!achou) ts.forEachChild(n, visitar)
      }
      if (vars.size) visitar(escopo)
      return achou
    })()
  const nome = retornada && escopo !== sf ? nomeDaFuncao(escopo) : undefined
  if (nome) {
    const passada = (a: ts.Expression) => {
      const e = desembrulhar(a)
      return (ts.isIdentifier(e) && e.text === nome) || (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === nome)
    }
    if (chamadasDe(sf, aplicadoras).some((c) => c.arguments.some(passada))) return true
  }
  return false
}

/** Toda `.from('<tabela do universo>')` de um texto, classificada. `storage.from('bucket')` NÃO é consulta de tabela. */
function leiturasDeUmTexto(fonte: string, arquivo: string, universo: ReadonlySet<string>): Leitura[] {
  const sf = ts.createSourceFile(arquivo, fonte, ts.ScriptTarget.Latest, true, arquivo.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  // as aplicadoras do arquivo: as três, e as declarações de TOPO que chamam uma delas (o idioma "a consulta numa função, o filtro noutra")
  const aplicadoras = new Set(APLICADORAS)
  for (const s of sf.statements) {
    const nomes = ts.isFunctionDeclaration(s) && s.name ? [s.name.text] : ts.isVariableStatement(s) ? s.declarationList.declarations.flatMap((d) => (ts.isIdentifier(d.name) ? [d.name.text] : [])) : []
    if (nomes.length && chamadasDe(s, APLICADORAS).length) for (const n of nomes) aplicadoras.add(n)
  }
  const saida: Leitura[] = []
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'from' && n.arguments.length === 1) {
      const arg = n.arguments[0]
      const alvo = n.expression.expression
      const doStorage = (ts.isIdentifier(alvo) && alvo.text === 'storage') || (ts.isPropertyAccessExpression(alvo) && alvo.name.text === 'storage')
      if (!doStorage && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && universo.has(arg.text)) {
        const { topo, metodos } = topoDaCadeia(n)
        saida.push({
          arquivo,
          funcao: nomeDeTopo(n, sf),
          tabela: arg.text,
          linha: sf.getLineAndCharacterOfPosition(n.expression.name.getStart(sf)).line + 1,
          escrita: metodos.some((m) => m === 'insert' || m === 'update' || m === 'delete' || m === 'upsert'),
          aplica: aplicaNaConsulta(topo, aplicadoras, sf),
        })
      }
    }
    ts.forEachChild(n, visitar)
  }
  visitar(sf)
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
  ['src/lib/queries/conflitos.ts', 'chavesDasFiliais', 'v_conflitos_filiais', 1, 'POR_FILIAL'],
  // F70B (decisão 15): as duas contagens por `filial_id` da mesma função — os ids são os das unidades da escolhida (`paraIds`)
  ['src/lib/queries/conflitos.ts', 'contarGruposConflito', 'v_conflitos_filiais', 2, 'POR_FILIAL'],
  // F70B (decisão 15): a ficha da zona destrutiva — o ativo é lido com `daEmpresa` logo antes; os filhos vão pelo id dele
  ['src/lib/queries/dev-destrutivo.ts', 'carregarFichaDestrutiva', 'movimentacoes', 2, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'carregarFichaDestrutiva', 'anotacoes', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'carregarFichaDestrutiva', 'pendencias_item', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'carregarFichaDestrutiva', 'termos_gerados', 1, 'POR_ID'],
  // F70B (decisão 15): a contagem de lançamentos por item do catálogo que `daEmpresa` acabou de ler
  ['src/lib/queries/dev-destrutivo.ts', 'listarItensDestrutivo', 'lancamentos_item', 1, 'POR_ID'],
  // F70B (decisão 15): o backup do reset — os lotes são ids de ativos lidos com `daEmpresa` no mesmo backup
  ['src/lib/queries/dev-destrutivo.ts', 'montarBackupDoReset', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'montarBackupDoReset', 'anotacoes', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'montarBackupDoReset', 'pendencias_item', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'montarBackupDoReset', 'termos_gerados', 1, 'POR_ID'],
  ['src/lib/queries/dev-destrutivo.ts', 'montarBackupDoReset', 'ativos', 1, 'POR_ID'],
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
  // F70B (decisão 15): "já estornada?" — pelos ids da página que a consulta principal (com a empresa) acabou de ler
  ['src/lib/queries/itens.ts', 'getHistoricoLancamentos', 'lancamentos_item', 1, 'POR_ID'],
  ['src/lib/queries/movimentacoes.ts', 'listarMovimentacoesDoAtivo', 'movimentacoes', 1, 'POR_ID'],
  ['src/lib/queries/movimentacoes.ts', 'ultimoEnvioManutencao', 'movimentacoes', 1, 'POR_ID'],
  // F70B (decisão 15): idem, os estornos dos ids da página da lista
  ['src/lib/queries/movimentacoes.ts', 'listarMovimentacoes', 'movimentacoes', 1, 'POR_ID'],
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
  // F70B (decisão 15): o lote lê as FILIAIS dos alvos para exigir escrita em todas (`exigirEscritaEm`) — era aprovado por herança
  // (`montarLancamentosDaResolucao`), o limite que o achado 9 apontou; por consulta, é a exceção da filial
  ['src/lib/actions/pendencias.ts', 'resolverPendenciaItem', 'pendencias_item', 1, 'POR_FILIAL'],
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

const CATEGORIAS = ['POR_ID', 'POR_FILIAL', 'GESTAO_PELA_EMPRESA'] as const
type Categoria = (typeof CATEGORIAS)[number]

const MOTIVO: Record<Categoria, string> = {
  POR_ID:
    'leitura por id (ou filho) de um registro que a rota/ação já resolveu na empresa da guarda (a consulta de detalhe com daEmpresa, ou empresaDoRegistro, §3); o id sai dessa leitura',
  POR_FILIAL:
    'a operação tem filial: a empresa é a DELA (empresaDaFilial) e o banco confere (RPC/RLS); ou é a saúde do sistema (service, não é tela)',
  GESTAO_PELA_EMPRESA:
    'gestão/vocabulário que pede a empresa à mão (empresaId, 1º parâmetro sem default): contada na catraca do literal e em fronteira-admin.test.ts',
}

/**
 * O teto das lacunas — F70B (decisão 16): ZERO. A categoria VIEW_SEM_EMPRESA saiu: as views de colaboradores passam a ser lidas
 * pela empresa (a função `security invoker` da 0240 + `recortarPorUnidade`), e leitura sem empresa e sem exceção nominal é falha.
 */
const TETO_DAS_LACUNAS = 0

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

  it('as categorias são as três (a VIEW_SEM_EMPRESA saiu na F70B) e toda exceção tem categoria e motivo', () => {
    expect([...CATEGORIAS]).toEqual(['POR_ID', 'POR_FILIAL', 'GESTAO_PELA_EMPRESA'])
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
    // F70B (decisão 15, o motor por CONSULTA): 75 → 89 entradas, 78 → 94 leituras — +13 POR_ID (filhos por id do registro que a
    // consulta com a empresa acabou de ler: a ficha e o backup da zona destrutiva, os "já estornada?" de itens e movimentações) e +3
    // POR_FILIAL (as duas contagens de `contarGruposConflito` pelos ids das unidades da escolhida, e `resolverPendenciaItem`, que
    // deixou de passar por herança). As duas leituras de colaboradores foram CORRIGIDAS (decisão 16), não isentas.
    expect(EXCECOES.length, 'entradas (arquivo × função × tabela)').toBe(89)
    expect(EXCECOES.reduce((n, e) => n + e[3], 0), 'leituras isentas').toBe(94)
    expect(porCategoria('POR_ID')).toBe(47)
    expect(porCategoria('POR_FILIAL')).toBe(29)
    expect(porCategoria('GESTAO_PELA_EMPRESA')).toBe(18)
    // F70B (decisão 16): lacuna = leitura SEM empresa e SEM exceção nominal. O teto é zero.
    const lacunas = LEITURAS.filter((l) => !l.aplica && !EXCECOES_POR_CHAVE.has(chave(l.arquivo, l.funcao, l.tabela))).length
    expect(lacunas, 'as lacunas conhecidas: o teto é ZERO').toBeLessThanOrEqual(TETO_DAS_LACUNAS)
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

// F70B (decisão 15) — o CASO SINTÉTICO DO ACHADO 9. Uma função com duas leituras: a primeira passa por `daEmpresa`, a segunda não.
// O motor de texto aprovava por DECLARAÇÃO (o filtro em qualquer ponto do corpo da função), então a segunda saía `aplica: true` — o
// `daEmpresa` da vizinha a isentava. Deve acusar a SEGUNDA, e só ela. Nasceu vermelho; o motor pelo AST (`aplicaNaConsulta`) o fecha.
describe('trava 8 — caso sintético do achado 9 (a empresa é por CONSULTA, não por declaração)', () => {
  const U9 = new Set(['ativos', 'movimentacoes', 'itens'])
  const DUAS = `export async function resumoMisturado(empresaId: string) {
    const client = await createClient()
    const { data: ativos } = await daEmpresa(client.from('ativos').select('id'), empresaId)
    const { data: movs } = await client.from('movimentacoes').select('id')
    return { ativos, movs }
  }`

  it('SINTÉTICO: a leitura sem empresa ao lado de uma COM empresa, na mesma função, é acusada', () => {
    const l = leiturasDeUmTexto(DUAS, 'src/lib/queries/sintetico-9.ts', U9)
    expect(l.map((x) => [x.tabela, x.aplica])).toEqual([
      ['ativos', true],
      ['movimentacoes', false],
    ])
  })

  it('SINTÉTICO: a segunda leitura sem exceção nominal reprova o critério da trava', () => {
    const l = leiturasDeUmTexto(DUAS, 'src/lib/queries/sintetico-9.ts', U9)
    const sem = l.filter((x) => !x.aplica && !EXCECOES_POR_CHAVE.has(chave(x.arquivo, x.funcao, x.tabela)))
    expect(sem.map((x) => x.tabela)).toEqual(['movimentacoes'])
  })

  it('SINTÉTICO: as duas leituras COM empresa (cada uma na sua consulta) passam', () => {
    const certa = `export async function resumoCerto(empresaId: string) {
      const client = await createClient()
      const { data: ativos } = await daEmpresa(client.from('ativos').select('id'), empresaId)
      const { data: movs } = await daEmpresa(client.from('movimentacoes').select('id'), empresaId)
      return { ativos, movs }
    }`
    expect(leiturasDeUmTexto(certa, 'x.ts', U9).map((x) => x.aplica)).toEqual([true, true])
  })

  it('SINTÉTICO: o ternário entre duas cadeias, guardado e passado à aplicadora, conta (o idioma de queries/movimentacoes.ts)', () => {
    const ternario = `function queryLista(porPat: boolean, r: R) {
      let q = porPat ? client.from('movimentacoes').select('a') : client.from('movimentacoes').select('b')
      if (r.de) q = q.gte('data', r.de)
      q = recortarPorUnidade(q, 'filial_id', r.unidades, 'empresa_id')
      return q
    }`
    expect(leiturasDeUmTexto(ternario, 'x.ts', U9).map((x) => x.aplica)).toEqual([true, true])
  })

  it('SINTÉTICO: o RESULTADO de uma leitura (awaited) usado noutra consulta com a empresa NÃO isenta a primeira', () => {
    const resultado = `export async function filhos(empresaId: string) {
      const { data: ids } = await client.from('ativos').select('id')
      return daEmpresa(client.from('movimentacoes').select('id').in('ativo_id', ids), empresaId)
    }`
    expect(leiturasDeUmTexto(resultado, 'x.ts', U9).map((x) => [x.tabela, x.aplica])).toEqual([
      ['ativos', false],
      ['movimentacoes', true],
    ])
  })

  it('SINTÉTICO: a função que RETORNA a consulta e é passada à aplicadora conta (a herança nomeada)', () => {
    const heranca = `function base() { return client.from('itens').select('id') }
    export async function lista(e: string) { return daEmpresa(base(), e) }`
    expect(leiturasDeUmTexto(heranca, 'x.ts', U9).map((x) => x.aplica)).toEqual([true])
    const semPassar = `function base() { return client.from('itens').select('id') }
    export async function lista(e: string) { const q = base(); return q }`
    expect(leiturasDeUmTexto(semPassar, 'x.ts', U9).map((x) => x.aplica)).toEqual([false])
  })

  it('SINTÉTICO: a consulta guardada numa variável e passada à aplicadora conta (o idioma de queries/ativos.ts)', () => {
    const viaVariavel = `export async function lista(empresaId: string) {
      const base = client.from('ativos').select('id')
      return daEmpresa(base, empresaId)
    }`
    expect(leiturasDeUmTexto(viaVariavel, 'x.ts', U9).map((x) => x.aplica)).toEqual([true])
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
