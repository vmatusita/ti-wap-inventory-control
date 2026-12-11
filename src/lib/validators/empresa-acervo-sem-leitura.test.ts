import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { comandosDoTexto, semComentarios as semComentariosSql } from '../../../scripts/db/classificar-migration.mjs'
import { definicoesDeFuncao, derrubadaDepois, listarMigrations } from '../../../scripts/db/corpo-vigente.mjs'
import { semComentarios } from '@/lib/layout/texto-fonte'

// =============================================================================
// NINGUÉM LÊ `empresa_id` DO ACERVO ANTES DA F66 (F63, 23/09/2026 — decisão 7 do PLAN-F63)
// =============================================================================
// A F63 põe a coluna nas oito tabelas do acervo e NADA a lê: o recorte por empresa é da F66
// (policies) e da F67 (escrita). Uma leitura antecipada — um `.eq('empresa_id', …)`, um
// `.select('id, empresa_id')` — seria recorte feito pela metade, com a coluna preenchida pelo
// default da WAP, e daria a sensação de isolamento que não existe.
//
// É VARREDURA: nasce verde no mesmo commit (regra 4 da §4), e por isso cada leitura prova que
// acusa com um caso sintético (a sabotagem I). O universo é CONTADO — uma varredura que não
// achasse nenhuma consulta às oito passaria verde sem ter olhado nada.
//
// O QUE ELA OLHA
//   1. TS — em `src/**` (fora de `*.test.*` e de `src/lib/types/database.ts`, a exceção
//      nomeada: é o espelho GERADO do banco, e descreve a coluna sem lê-la), toda cadeia
//      `.from('<uma das oito>')…` lida até o fim dos métodos encadeados, e todo descritor
//      `leituraDeRelacao({ origem: '<uma das oito>', … })` (a porta das formas da F58, onde o
//      `select` mora numa constante). Nenhum cita `empresa_id`.
//   2. SQL, no DISCO — o corpo VIGENTE de toda função das migrations: nenhum cita `empresa_id`
//      junto de uma das oito.
//   3. SQL, no CATÁLOGO — as policies das oito, as funções e as views de `public`: é o bloco 7
//      de `supabase/tests/empresa_no_acervo.sql`, que roda no banco do CI (os roteiros de
//      catálogo ficam fora do universo daqui por construção — não moram em `src/**`).
//
// A LISTA DAS OITO sai de `k_lote1` em `supabase/tests/catalogo_policies.sql` — a fonte única
// (decisão 6); aqui ela é só lida.
// =============================================================================

// EMENDA F64 (23/09/2026 — decisão 7 do PLAN-F64). A F64 põe a coluna nas ONZE tabelas de negócio
// restantes (`k_lote2`), e a mesma régua passa a valer para as DEZENOVE (lote 1 + lote 2): ninguém lê
// `empresa_id` delas antes da F66. Com UMA exceção de propósito, nomeada: a ficha F64 manda conferir
// que o motivo do kit existe NA EMPRESA DO KIT, e isso é ler `kits_modelos.empresa_id` e
// `motivos.empresa_id` — leitura de INTEGRIDADE, não recorte. As duas funções que o fazem moram em
// `k_leitura_integridade` (catalogo_policies.sql, a fonte única), e a exceção vale SÓ nos comandos
// delas que tocam `kits_modelos`/`motivos` (a leitura do kit) — o mesmo corpo lendo a coluna de outra
// tabela do lote continua reprovado.
const RAIZ = process.cwd()
const CATALOGO = readFileSync(join(RAIZ, 'supabase', 'tests', 'catalogo_policies.sql'), 'utf8')

function listaDoCatalogo(nome: string, oQue: string): string[] {
  const m = new RegExp(String.raw`${nome} text\[\] := array\[([\s\S]*?)\];`).exec(CATALOGO)
  if (!m) throw new Error(`catalogo_policies.sql: não achei ${nome} — a fonte única ${oQue}`)
  return [...m[1].matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1])
}
const lote1 = () => listaDoCatalogo('k_lote1', 'das oito')
const lote2 = () => listaDoCatalogo('k_lote2', 'das onze')
/** As dezenove tabelas de negócio que têm `empresa_id` pelos lotes 1 (F63) e 2 (F64). */
const lotes = () => [...lote1(), ...lote2()]
/** As exceções nominais de leitura (F64): as duas leituras de integridade do kit. */
const leituraIntegridade = () => listaDoCatalogo('k_leitura_integridade', 'das exceções de leitura')
/** As tabelas cuja coluna as exceções podem ler — e só nelas (`k_tabelas_leitura_kit`, a fonte única). */
const TABELAS_DA_LEITURA_DO_KIT: readonly string[] = listaDoCatalogo('k_tabelas_leitura_kit', 'das tabelas da leitura do kit')

// EMENDA F65 (23/09/2026). A F65 cria três leituras legítimas de `empresa_id` no SQL — integridade e
// identidade, não recorte: `guarda_empresa` (só `new`/`old`, nas 20 de negócio), `termo_da_empresa`
// (`termos_gerados`, `movimentacoes`, `ativos`) e a diagonal por empresa de `vocabulario_unidades_guarda`
// (`filiais`, `unidades_apelidos`). Cada uma lê SÓ das tabelas dela: a fonte única é `k_leitura_tenant`
// em catalogo_policies.sql, entrada `função:tabela,tabela` — o mesmo despachante de
// `pg_temp.leitura_de_empresa` (_asserts.sql), aqui no disco.
const LEITURA_TENANT: ReadonlyMap<string, readonly string[]> = (() => {
  const m = /k_leitura_tenant text\[\] := array\[([\s\S]*?)\];/.exec(CATALOGO)
  if (!m) throw new Error('catalogo_policies.sql: não achei k_leitura_tenant — a fonte única das exceções da F65')
  return new Map([...m[1].matchAll(/'([a-z_0-9]+):([a-z_0-9,]+)'/g)].map((x) => [x[1], x[2].split(',')] as const))
})()

// EMENDA F66 (24/09/2026 — PLAN-F66). Quem lê `empresa_id` para RECORTAR, desde a F66, são as POLICIES — no catálogo,
// fora do universo daqui (a trava delas é o bloco 6 de catalogo_policies.sql). O TS continua sem recortar (o recorte
// explícito nas consultas é da F67/F70), e esta varredura segue valendo para ele. No disco, duas funções entram em
// `k_leitura_tenant`: `rel_por_motivo_filiais` e `rel_resumo_filiais`, que a 0179 recria com
// `mo.empresa_id = m.empresa_id` no join de `motivos` — integridade de JUNÇÃO (o motivo da movimentação é o da empresa
// dela), não recorte; a origem de cada `x.empresa_id` é provada no comando, como nas três da F65.

/** A exceção nomeada da varredura TS: o espelho gerado do banco. */
const EXCECOES_TS = ['src/lib/types/database.ts'] as const

// EMENDA F65 (23/09/2026 — decisões 5 e 6 do PLAN-F65). Duas cadeias TS passam a citar `empresa_id` de
// uma das dezenove ANTES da F66 — nenhuma é recorte (as duas continuam sem filtro de empresa): a
// IDENTIDADE da chave do snapshot (o índice da 0171 é por empresa, e a badge "superada" tem de agrupar
// pela mesma chave) e o ÁRBITRO do `ON CONFLICT` dos colaboradores (o unique da 0172/0174 é por empresa,
// e o Postgres só infere o índice com EXATAMENTE essas colunas). Exceção NOMINAL, por arquivo E tabela,
// cada uma usada exatamente uma vez — um `.eq('empresa_id', …)` novo no mesmo arquivo segue reprovado
// pela catraca abaixo, que compara trecho a trecho.
//
// F67C (16/11/2026 — PLAN-F67C, decisão 6): A RÉGUA MUDA DE NATUREZA — escrever não é ler. O argumento de `.insert(` e de
// `.upsert(` (o payload e o 2º argumento com `onConflict`) sai da cadeia ANTES do predicado; `select/eq/filter/match/
// order/in/or/is/contains/update` continuam acusando. Por isso a entrada F65 do ÁRBITRO do ON CONFLICT (colaboradores.ts)
// SAIU (o `onConflict` é argumento de upsert) — mantê-la seria fantasma. E o formato das exceções passou a aceitar MAIS
// DE UM uso por arquivo/tabela, com a contagem exata (`usos`): cada exceção é usada exatamente o número declarado.
type ExcecaoTs = { arquivo: string; tabela: string; usos: number; motivo: string }
const LEITORES_F67C: readonly (readonly [string, string, number, string, string])[] = [
  ['src/lib/actions/admin.ts', 'motivos', 1, 'b', 'atualizarMotivo: o UPDATE por código só alcança a empresa de quem escreve'],
  // F70 (07/12/2026): as cinco entradas de itens/colaboradores/tipos-item (actions), relatorios (lerUltimaVersao) e
  // queries/colaboradores SAÍRAM — essas leituras passaram a pedir a empresa pelo helper `daEmpresa(` (src/lib/empresa/igualdade.ts),
  // que não cita a coluna no código do arquivo. Quem as conta agora é a emenda F70 (`DA_EMPRESA_F70`, mais abaixo).
  ['src/lib/queries/vocabulario-import.ts', 'unidades_apelidos', 1, 'c', 'lerVocabularioImport: os apelidos da empresa'],
  ['src/lib/queries/vocabulario-import.ts', 'import_termos_categoria', 1, 'c', 'lerVocabularioImport: o De→Para de categoria da empresa'],
  ['src/lib/queries/vocabulario-import.ts', 'import_termos_estado', 1, 'c', 'lerVocabularioImport: o De→Para de estado da empresa'],
  ['src/lib/queries/vocabulario-import.ts', 'import_prefixos_patrimonio', 1, 'c', 'lerVocabularioImport: os prefixos de patrimônio da empresa'],
]
const EXCECOES_TS_F65: readonly ExcecaoTs[] = [
  // F70: a exceção F65 de queries/gerados.ts (a chave da versão do snapshot) SAIU — as versões passaram a ler a empresa DO
  // PRÓPRIO GERADO pelo helper `daEmpresa(` (§2.6), e a coluna deixou de ser lida na lista de versões superadas.
  // F67C (fato 25) — os LEITORES (a)–(d): o recorte é pela empresa de quem ESCREVE, porque a chave natural é única POR
  // EMPRESA desde a F65 (o PLAN-F67C §3 é a tabela-verdade). Exceção NOMINAL, com o número exato de usos.
  ...LEITORES_F67C.map(([arquivo, tabela, usos, letra, quem]) => ({
    arquivo,
    tabela,
    usos,
    motivo: `F67C (fato 25, leitor (${letra})): ${quem} — recorte pela empresa de quem escreve; a chave natural é única POR EMPRESA desde a F65`,
  })),
  // F70 (07/12/2026, PLAN-F70 §2.4): `urlBackup` recusa o log de OUTRA empresa — o `select` do log traz `empresa_id` para
  // `escopoDoImportLog` (src/lib/escopo/pertencimento.ts). Leitura de pertencimento, não recorte: 1 uso em cada arquivo.
  {
    arquivo: 'src/lib/actions/importar.ts',
    tabela: 'import_logs',
    usos: 1,
    motivo: 'F70 (§2.4): urlBackup lê a empresa do log para recusar o de outra empresa (escopoDoImportLog) — pertencimento, não recorte',
  },
  {
    arquivo: 'src/lib/queries/import-logs.ts',
    tabela: 'import_logs',
    usos: 1,
    motivo: 'F70 (§2.4): a leitura do log do import traz a empresa dele para o pertencimento (escopoDoImportLog) — a empresa NUNCA vai à tela',
  },
  // F69 (01/12/2026, PLAN-F69 §2) — `queries/admin.ts` passa a receber `empresaId` (1º parâmetro, sem default) e as telas de
  // Administração leem só a empresa de quem opera: o recorte explícito `.eq('empresa_id', empresaId)` onde a RLS já cortava.
  // As de `filiais` (fora das dezenove) só entram na catraca do literal, abaixo. Exceção NOMINAL, com o número exato de usos.
  {
    arquivo: 'src/lib/queries/admin.ts',
    tabela: 'unidades_apelidos',
    usos: 2,
    motivo: 'F69 (PLAN-F69 §2): listarFiliaisAdmin e listarVocabularioDeUnidades leem os apelidos SÓ da empresa de quem opera',
  },
  {
    arquivo: 'src/lib/queries/admin.ts',
    tabela: 'motivos',
    usos: 1,
    motivo: 'F69 (PLAN-F69 §2): listarMotivosAdmin lê os motivos SÓ da empresa de quem opera',
  },
]

// =============================================================================
// EMENDA F70 (07/12/2026 — PLAN-F70 §5, trava 3 da linha "empresa-acervo-sem-leitura")
// =============================================================================
// A F70 faz o app PEDIR a empresa em toda leitura do acervo, e o faz por UM helper: `daEmpresa(consulta, empresaId)`
// (src/lib/empresa/igualdade.ts), o ÚNICO trecho com o literal da coluna nas leituras. Quatro consequências, todas aqui:
//   1. as exceções F65/F67C que citavam `.eq('empresa_id', …)` à mão nos leitores das actions e de `queries/colaboradores.ts`
//      e `gerados.ts` SAÍRAM (o código delas não cita mais a coluna);
//   2. entram duas exceções NOMINAIS de `import_logs` (`urlBackup`: o log de outra empresa é recusado, e o `select` traz
//      `empresa_id` — 1 uso em actions/importar.ts e 1 em queries/import-logs.ts) e a leitura NOMEADA da empresa de um
//      registro (`empresaDoRegistro`, 3 tabelas, 1 trecho em src/lib/empresa/registro.ts);
//   3. o número exato de usos de `daEmpresa(` POR ARQUIVO é travado (`DA_EMPRESA_F70`): uma leitura nova do acervo que
//      esqueça a empresa aparece como arquivo/contagem que NÃO bate, ou — se for tabela nova — na trava do leitor direto
//      (src/lib/empresa/leitor-direto.test.ts);
//   4. `recortarPorUnidade(…, 'empresa_id')` e os tipos `{ eq(coluna: 'empresa_id', …) }` do helper citam o literal como NOME DE
//      FAMÍLIA / TIPO, não como leitura: ficam em `EMPRESA_ID_NO_APP` com a marca de que não são consulta.
const REGISTRO_DE_OUTRA_EMPRESA = 'src/lib/empresa/registro.ts'
const ehLeituraNomeadaDoRegistro = (l: Leitura) => l.onde.startsWith(`${REGISTRO_DE_OUTRA_EMPRESA}:`)

const ehExcecaoTsF65 = (l: Leitura) =>
  EXCECOES_TS_F65.some((e) => l.onde.startsWith(`${e.arquivo}:`) && l.tabela === e.tabela)

/**
 * F67C — o texto SEM o argumento de `.insert(` e de `.upsert(` (o payload e o 2º argumento, com o `onConflict`): escrever a
 * empresa não é lê-la. O resto da cadeia (`.select('…empresa_id')`, `.eq(`, `.filter(`…) fica, e segue acusando.
 */
function semArgumentosDeEscrita(texto: string): string {
  let saida = ''
  let i = 0
  const re = /\.(?:insert|upsert)\s*\(/g
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    const abre = m.index + m[0].length - 1
    const fecha = fimDoPar(texto, abre)
    if (fecha < 0) continue
    saida += texto.slice(i, abre) + '()'
    i = fecha
    re.lastIndex = fecha
  }
  return saida + texto.slice(i)
}

// Todo fonte JS/TS que o bundler aceita — `.mts`/`.cts` e os `.js` também (2ª rodada da revisão
// adversarial: a varredura só via `.ts`/`.tsx`, e um utilitário `.mts` novo escaparia das duas travas).
const FONTE = /\.(?:[cm]?[jt]s|[jt]sx)$/
const TESTE = /\.test\.(?:[cm]?[jt]s|[jt]sx)$/

function arquivosFonte(dir: string): string[] {
  const saida: string[] = []
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) saida.push(...arquivosFonte(caminho))
    else if (FONTE.test(nome) && !TESTE.test(nome)) saida.push(caminho)
  }
  return saida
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

type Leitura = { onde: string; tabela: string; texto: string }

/** As leituras das oito num texto TS: as cadeias `.from('<t>')…` e os descritores `leituraDeRelacao`. */
function leiturasDoAcervo(fonte: string, arquivo: string, oito: readonly string[]): { leituras: Leitura[]; dinamicas: Leitura[] } {
  const texto = semComentarios(fonte)
  const leituras: Leitura[] = []
  const dinamicas: Leitura[] = []
  const linha = (i: number) => `${arquivo}:${texto.slice(0, i).split('\n').length}`
  for (const m of texto.matchAll(/\.from\(\s*/g)) {
    const abre = m.index + '.from'.length
    const fecha = fimDoPar(texto, abre)
    if (fecha < 0) continue
    const arg = texto.slice(abre + 1, fecha - 1).trim()
    const literal = /^(['"`])([a-z_0-9]+)\1$/.exec(arg)
    const cadeia = texto.slice(m.index, fecha) + cadeiaDeMetodos(texto, fecha)
    if (literal) {
      if (oito.includes(literal[2])) leituras.push({ onde: linha(m.index), tabela: literal[2], texto: cadeia })
    } else if (!/^(Array|Buffer|Object|Uint8Array)$/.test(/([A-Za-z_$][\w$]*)\s*$/.exec(texto.slice(0, m.index))?.[1] ?? '')) {
      // `.from(tabela)` com a tabela numa variável: não dá para saber se é uma das oito, então a
      // cadeia é conferida do mesmo jeito (o conservador).
      dinamicas.push({ onde: linha(m.index), tabela: arg, texto: cadeia })
    }
  }
  for (const m of texto.matchAll(/\bleituraDeRelacao\s*\(/g)) {
    const abre = m.index + m[0].length - 1
    const fecha = fimDoPar(texto, abre)
    if (fecha < 0) continue
    const corpo = texto.slice(abre, fecha)
    const origem = /\borigem\s*:\s*(['"`])([a-z_0-9]+)\1/.exec(corpo)
    if (origem && oito.includes(origem[2])) leituras.push({ onde: linha(m.index), tabela: origem[2], texto: corpo })
  }
  return { leituras, dinamicas }
}

const citaEmpresaId = (l: Leitura) => /\bempresa_id\b/.test(semArgumentosDeEscrita(l.texto))

describe('ninguém lê empresa_id do acervo antes da F66 — TS (decisão 7)', () => {
  // Desde a F64: as dezenove (os dois lotes). O nome `oito` fica — é o universo da trava, que cresceu.
  const oito = lotes()
  const arquivos = arquivosFonte(join(RAIZ, 'src'))
    .map((a) => relative(RAIZ, a).replaceAll('\\', '/'))
    .filter((a) => !(EXCECOES_TS as readonly string[]).includes(a))
  const todas = arquivos.map((a) => leiturasDoAcervo(readFileSync(join(RAIZ, a), 'utf8'), a, oito))
  const leituras = todas.flatMap((t) => t.leituras)
  const dinamicas = todas.flatMap((t) => t.dinamicas)

  it('a lista das oito vem de k_lote1 (catalogo_policies.sql) e tem as oito', () => {
    expect([...lote1()].sort()).toEqual(
      ['anotacoes', 'ativos', 'colaboradores', 'itens', 'lancamentos_item', 'movimentacoes', 'pendencias_item', 'termos_gerados'],
    )
  })

  it('a lista das onze vem de k_lote2 (catalogo_policies.sql) e tem as onze (F64)', () => {
    expect([...lote2()].sort()).toEqual([
      'eventos_admin', 'import_logs', 'import_prefixos_patrimonio', 'import_termos_categoria', 'import_termos_estado',
      'kits_modelos', 'motivos', 'relatorios_gerados', 'senhas_acesso', 'tipos_item', 'unidades_apelidos',
    ])
  })

  it('o universo NÃO é vazio: há consultas às dezenove tabelas, e cada uma é consultada', () => {
    expect(leituras.length, 'a varredura não achou consulta nenhuma às dezenove — ela olhou alguma coisa?').toBeGreaterThan(140)
    // F69 (01/12/2026): `senhas_acesso` SAIU do TS — a lista de senhas passou à RPC `senhas_acesso_da_empresa` (0219, o banco decide a
    // empresa e devolve o formato), e as demais escritas passam pelas RPCs da F68. Nenhuma `.from('senhas_acesso')` sobra no app.
    const SEM_CONSULTA_NO_TS = ['senhas_acesso']
    for (const t of oito.filter((x) => !SEM_CONSULTA_NO_TS.includes(x))) expect(leituras.some((l) => l.tabela === t), `nenhuma consulta a ${t}`).toBe(true)
    for (const t of SEM_CONSULTA_NO_TS) expect(leituras.some((l) => l.tabela === t), `${t} voltou a ser consultada pelo TS (use a RPC)`).toBe(false)
  })

  it('nenhuma consulta às oito (`.from` ou descritor de forma) cita empresa_id — fora das duas exceções nominais da F65', () => {
    expect(leituras.filter((l) => citaEmpresaId(l) && !ehExcecaoTsF65(l)).map((l) => `${l.onde} (${l.tabela})`)).toEqual([])
  })

  it('cada exceção nominal é usada EXATAMENTE o número de vezes que declara (sem fantasma, sem cobrir uma a mais — F65/F67C)', () => {
    for (const e of EXCECOES_TS_F65) {
      const usos = leituras.filter((l) => citaEmpresaId(l) && l.onde.startsWith(`${e.arquivo}:`) && l.tabela === e.tabela)
      expect(usos.map((l) => l.onde), `${e.arquivo} (${e.tabela})`).toHaveLength(e.usos)
      expect(e.motivo.length, `${e.arquivo} sem motivo`).toBeGreaterThan(20)
    }
  })

  it('nenhuma consulta de tabela DINÂMICA (`.from(variavel)`) cita empresa_id', () => {
    // F70: a ÚNICA consulta dinâmica que cita a coluna é a leitura nomeada de `empresaDoRegistro` (3 tabelas, travadas abaixo)
    expect(dinamicas.filter((l) => citaEmpresaId(l) && !ehLeituraNomeadaDoRegistro(l)).map((l) => `${l.onde} (${l.tabela})`)).toEqual([])
  })

  it('a exceção nomeada ainda existe (a lista não guarda fantasma)', () => {
    for (const a of EXCECOES_TS) expect(() => statSync(join(RAIZ, a)), `${a} sumiu`).not.toThrow()
  })

  it('o universo de arquivos é todo fonte JS/TS de src/** — `.mts`, `.cts`, `.js` e `.jsx` também, teste fora', () => {
    for (const n of ['a.ts', 'a.tsx', 'a.mts', 'a.cts', 'a.js', 'a.jsx', 'a.mjs', 'a.cjs', 'a.d.ts']) expect(FONTE.test(n) && !TESTE.test(n), n).toBe(true)
    for (const n of ['a.test.ts', 'a.test.tsx', 'a.test.mts', 'a.dom.test.tsx', 'a.css', 'a.json', 'a.md']) expect(FONTE.test(n) && !TESTE.test(n), n).toBe(false)
  })

  // SABOTAGEM I (TS) — cada um destes, sintético, TEM de acusar; e o par legítimo, não.
  it.each([
    ['`.eq(empresa_id)` em ativos', "const { data } = await supabase.from('ativos').select('id').eq('empresa_id', empresa)", true],
    ['`.select(id, empresa_id)` em ativos, em várias linhas', "await supabase\n  .from('ativos')\n  .select(\n    'id, empresa_id',\n  )\n  .order('id')", true],
    ['`.match({ empresa_id })` em itens', 'await admin.from("itens").select("id").match({ empresa_id: e })', true],
    ['`?.` e argumento de tipo', "await c?.from('movimentacoes').select<string>('*')?.filter('empresa_id', 'eq', x)", true],
    ['descritor de forma com `select` citando a coluna', "export const L = leituraDeRelacao({ rotulo: 'x', origem: 'lancamentos_item', select: 'id, empresa_id', forma: F, ordem: ['id'] })", true],
    ['descritor de forma com `ordem` pela coluna', "leituraDeRelacao({ rotulo: 'x', origem: 'anotacoes', select: 'id', forma: F, ordem: ['empresa_id', 'id'] })", true],
    // F64 — o lote 2 (sabotagem F da ordem)
    ['`.eq(empresa_id)` em eventos_admin (F64)', "await admin.from('eventos_admin').select('id, acao').eq('empresa_id', e).order('quando')", true],
    ['`.select(id, empresa_id)` em senhas_acesso (F64)', "const { data } = await admin.from('senhas_acesso').select('id, empresa_id').eq('ativa', true)", true],
    ['descritor de forma de motivos citando a coluna (F64)', "leituraDeRelacao({ rotulo: 'x', origem: 'motivos', select: 'codigo, rotulo, empresa_id', forma: F, ordem: ['codigo'] })", true],
    // F67C (sabotagem I): escrever a empresa não é lê-la — o argumento de insert/upsert sai; o resto da cadeia acusa
    ['F67C: `.insert(x)` COM empresa_id no payload PASSA', "await supabase.from('ativos').insert({ patrimonio: p, empresa_id: e })", false],
    ['F67C: `.insert(x).select(id, empresa_id)` ACUSA (a leitura no retorno)', "await supabase.from('ativos').insert({ patrimonio: p }).select('id, empresa_id')", true],
    ['F67C: `.upsert(x, { onConflict })` com empresa_id PASSA', "await supabase.from('colaboradores').upsert(xs, { onConflict: 'empresa_id,nome_chave' })", false],
    ['F67C: `.upsert(x).eq(empresa_id)` ACUSA (recorte depois da escrita)', "await supabase.from('colaboradores').upsert(xs).eq('empresa_id', e)", true],
    ['F67C: `.update(x).eq(empresa_id)` ACUSA (só insert/upsert são escrita que informa)', "await supabase.from('motivos').update({ ativo: true }).eq('empresa_id', e)", true],
    ['par legítimo: o lote 2 SEM a coluna', "await admin.from('eventos_admin').select('id, acao, alvo').order('quando', { ascending: false })", false],
    ['par legítimo: tabela da F62 (membros)', "await supabase.from('membros').select('id').eq('empresa_id', EMPRESA_LEGADA_ID)", false],
    ['par legítimo: a cadeia das oito SEM a coluna', "await supabase.from('ativos').select('id, patrimonio').eq('filial_id', f)", false],
    ['par legítimo: empresa_id num COMENTÁRIO', "await supabase.from('ativos').select('id') // empresa_id só na F66", false],
    ['par legítimo: empresa_id DEPOIS da cadeia, noutra instrução', "await supabase.from('ativos').select('id');\nconst empresa_id = 1", false],
  ])('a varredura %s', (_nome, fonte, acusa) => {
    const { leituras: l, dinamicas: d } = leiturasDoAcervo(fonte, 'sintetico.ts', oito)
    expect([...l, ...d].some(citaEmpresaId)).toBe(acusa)
  })
})

/**
 * Cada ocorrência do literal `empresa_id` num texto TS — sem comentário e com os textos
 * concatenados colados (`'empresa' + '_id'` vira `'empresa_id'`) —, com o TRECHO que a situa: do
 * `.from(` mais próximo antes dela até ela, com o espaço normalizado (sem `.from(` antes, os 120
 * caracteres de antes). O trecho, e não a contagem, é o que a catraca compara (2ª rodada da revisão
 * adversarial): a linha é sempre a mesma `.eq('empresa_id', EMPRESA_LEGADA_ID)`, e uma troca 1-por-1
 * no mesmo arquivo manteria a contagem.
 */
function ocorrenciasDeEmpresaId(fonte: string): string[] {
  // F67C: o argumento de `.insert(`/`.upsert(` (o payload e o `onConflict`) não conta — escrever não é ler.
  const texto = semArgumentosDeEscrita(semComentarios(fonte).replace(/(['"`])\s*\+\s*\1/g, ''))
  return [...texto.matchAll(/\bempresa_id\b/g)].map((m) => {
    const de = texto.lastIndexOf('.from(', m.index)
    return texto
      .slice(de >= 0 ? de : Math.max(0, m.index - 120), m.index + 'empresa_id'.length)
      .replace(/\s+/g, ' ')
      .trim()
  })
}

/**
 * A CATRACA (revisão adversarial da F63). A varredura acima lê a CADEIA que começa em `.from(…)`, e
 * a revisão mostrou três caminhos que ela não segue: a coluna numa CONSTANTE (`const C = 'empresa_id';
 * .select(C)`), o texto PARTIDO (`'empresa' + '_id'`) e o construtor REATRIBUÍDO noutra instrução (`let q
 * = supabase.from('ativos')…; q = q.eq('empresa_id', x)` — o idioma de `queries/ativos.ts` e
 * `queries/itens.ts`). Os três têm uma coisa em comum: o literal `empresa_id` aparece no fonte. Então
 * a catraca lê o literal, arquivo a arquivo, em todo `src/**` (fora de teste e do `database.ts`), e cada
 * ocorrência tem de ser EXATAMENTE uma das daqui, pelo TRECHO desde o `.from(` — hoje, só as leituras
 * de `membros`/`operador_filiais` da F62. Uma ocorrência nova, em qualquer arquivo e por qualquer
 * caminho — ou uma trocada no lugar de outra —, reprova e obriga a olhar; a F66, que é quem pode ler,
 * acrescenta as dela com o motivo.
 */
const EMPRESA_ID_NO_APP: Record<string, { trechos: string[]; motivo: string }> = {
  'src/lib/auth/acesso.ts': {
    trechos: [
      ".from('membros') .select(LEITURA_MEMBRO_OPERADOR.select) .eq('profile_id', userId) .eq('empresa_id",
    ],
    // F70: o cargo e a empresa vêm do contexto da sessão, e as filiais ATIVAS de dev/admin, de `unidadesDaEscolhida()` (a
    // fonte única das unidades, que usa o helper). O trecho das filiais ativas SAIU daqui.
    motivo: 'F62: a membership na empresa ESCOLHIDA (só para o id dos vínculos do operador, desde a F69B; a empresa da sessão desde a F70)',
  },
  'src/lib/queries/admin.ts': {
    trechos: [
      // F70C: a lista de usuários pede encerrado_em e corta o vínculo encerrado no banco (`.is('encerrado_em', null)`)
      ".from('membros').select('profile_id, papel, ativo, encerrado_em').eq('empresa_id",
      ".from('operador_filiais').select('usuario_id, filial_id').eq('empresa_id",
      ".from('membros') .select('profile_id') .eq('empresa_id",
      ".from('membros').select('papel, ativo').eq('profile_id', id).eq('empresa_id",
      ".from('operador_filiais').select('filial_id').eq('usuario_id', id).eq('empresa_id",
      // F69 (PLAN-F69 §2): as demais leituras de Administração, todas pela empresa de quem opera (`empresaId`, 1º parâmetro)
      ".from('filiais') .select('id, nome, ativo') .eq('empresa_id",
      ".from('filiais').select('id, slug, nome, ativo, cidade').eq('empresa_id",
      ".from('unidades_apelidos').select('id, filial_id, apelido').eq('empresa_id",
      ".from('filiais').select('id, nome').eq('empresa_id",
      ".from('unidades_apelidos').select('filial_id, apelido').eq('empresa_id",
      ".from('motivos') .select(LEITURA_MOTIVOS_ADMIN.select) .eq('empresa_id",
    ],
    motivo: 'F62: a lista de usuários e os vínculos (membros, operador_filiais); F69: toda leitura de Administração pela empresa informada (empresaId)',
  },
  // F67B (16/11/2026) — o FILTRO de empresa das assinaturas de tempo real: não lê a coluna (não é consulta), compõe o
  // `filter` do postgres_changes com a empresa vinda do servidor; quem decide é a RLS de SELECT de cada tabela.
  'src/lib/relatorios/assinatura-realtime.ts': {
    trechos: [
      "precisa ser um uuid minúsculo (vinda do servidor).') } return { event: 'INSERT', schema: 'public', table, filter: `empresa_id",
    ],
    motivo: 'F67B (decisão 13): o filtro do Realtime por empresa — composição do filtro, não leitura da coluna',
  },
  // F65 — as duas exceções nominais (EXCECOES_TS_F65, lá em cima): partem de uma das dezenove, e só elas podem.
  // F67C (decisão 18): a FRASE do 23502 — o texto que o motor escreve quando a coluna da empresa vem nula; não é consulta.
  'src/lib/supabase/erros-do-banco.ts': {
    trechos: ["colunaEmpresaNula: ['null value in column \"empresa_id"],
    motivo: 'F67C (decisão 18): a grafia do erro do motor (23502 na coluna da empresa) — texto de mensagem, não leitura da coluna',
  },
  // (a entrada F65 do alvo do ON CONFLICT de colaboradores.ts SAIU na F67C: é argumento de upsert, e escrever não é ler)
  // F67C — os LEITORES (a)–(d): recorte pela empresa de quem escreve (a chave natural é única POR EMPRESA desde a F65).
  // As de `filiais` (fora das dezenove) só entram aqui, na catraca do literal; as demais também são exceção nominal acima.
  'src/lib/actions/admin.ts': {
    trechos: [".from('motivos') .update({ rotulo, aplica_a, ativo }) .eq('empresa_id"],
    motivo: 'F67C (fato 25, leitor (b)): atualizarMotivo — o UPDATE por código só alcança a empresa de quem escreve',
  },
  'src/lib/queries/rede-empresas.ts': {
    trechos: [
      "r membrosAtivos: number ultimoSnapshot: string | null criadaEm: string } const formaDaLinha = z.strictObject({ empresa_id",
      "throw new Error('Falha ao conferir a resposta das empresas da plataforma.') return lidas.data.map((l) => ({ id: l.empresa_id",
    ],
    motivo: 'F73: a coluna da função da plataforma (empresas_da_plataforma) — o código da empresa devolvido, não leitura do acervo',
  },
  'src/app/api/cron/snapshots/route.ts': {
    trechos: ["const ids = (empresas ?? []).map((e) => e.empresa_id"],
    motivo: 'F73: a coluna de empresas_para_snapshot (o código de cada empresa que a rotina semanal fotografa) — não é leitura do acervo',
  },
  'src/lib/queries/vocabulario-import.ts': {
    trechos: [
      ".from('filiais').select('id, nome, ativo').eq('empresa_id",
      ".from('unidades_apelidos') .select('filial_id, apelido') .eq('empresa_id",
      ".from('import_termos_categoria') .select(LEITURA_VOCAB_CATEGORIAS.select) .eq('empresa_id",
      ".from('import_termos_estado') .select(LEITURA_VOCAB_ESTADOS.select) .eq('empresa_id",
      ".from('import_prefixos_patrimonio') .select('prefixo') .eq('empresa_id",
    ],
    motivo: 'F67C (fato 25, leitor (c)): lerVocabularioImport — o vocabulário do import é o da empresa',
  },
  // =====================================================================================================================
  // F70 (07/12/2026 — PLAN-F70 §5). Quem LÊ a empresa agora: o helper, as duas leituras de pertencimento e os nomes de família.
  // =====================================================================================================================
  // O helper da igualdade — o ÚNICO trecho com o literal da coluna nas leituras (decisão 10): o tipo e o `.eq`.
  'src/lib/empresa/igualdade.ts': {
    trechos: [
      "type ComIgualdade<Q> = { eq(coluna: 'empresa_id",
      "export function daEmpresa<Q extends ComIgualdade<Q>>(consulta: Q, empresaId: string): Q { return consulta.eq('empresa_id",
    ],
    motivo: 'F70 (decisão 10): o helper daEmpresa — o único lugar que escreve o literal da coluna numa leitura',
  },
  // A leitura NOMEADA da empresa de um registro (§3, decisão 8): 3 tabelas, só a coluna da empresa, nunca vai à tela.
  'src/lib/empresa/registro.ts': {
    trechos: [
      ".from(tabela).select('empresa_id",
      ".from(tabela).select('empresa_id').eq('id', id).maybeSingle() if (error) { registrarFalha({ escopo: 'empresa.registro', erro: error, ctx: { tabela } }) throw new Error('Falha ao conferir a empresa do registro.') } return data?.empresa_id",
    ],
    motivo: 'F70 (§3, decisão 8): empresaDoRegistro — a empresa de UM registro (ativos, movimentacoes, relatorios_gerados) para decidir o aviso',
  },
  // O pertencimento do log do import (`urlBackup`): o log de outra empresa é recusado.
  'src/lib/escopo/pertencimento.ts': {
    trechos: [
      "export function escopoDoImportLog(linha: { id: string; empresa_id",
      "xport function escopoDoImportLog(linha: { id: string; empresa_id: string }): EscopoDeGestao { return { empresa: linha.empresa_id",
    ],
    motivo: 'F70 (§2.4): escopoDoImportLog — a empresa do log (da própria linha) é a que o pertencimento confere',
  },
  'src/lib/actions/importar.ts': {
    trechos: [".from('import_logs') .select('id, empresa_id"],
    motivo: 'F70 (§2.4): urlBackup — o select do log traz a empresa dele para recusar o log de outra empresa (exceção nominal, 1 uso)',
  },
  'src/lib/queries/import-logs.ts': {
    trechos: [".from('import_logs') .select( 'id, empresa_id"],
    motivo: 'F70 (§2.4): a leitura do log do import traz a empresa dele para o pertencimento (exceção nominal, 1 uso)',
  },
  // O NOME DA FAMÍLIA do `todas` (`recortarPorUnidade(…, 'empresa_id')`) e os tipos estruturais: citam o literal como nome, não como leitura.
  'src/lib/queries/recorte-consulta.ts': {
    trechos: [
      "export type FamiliaDoTodas = 'empresa_id",
      "const daEscolhida = (x: FiltravelPorColuna): Q => (escopo !== null && todas === 'empresa_id",
      "iltravelPorColuna): Q => (escopo !== null && todas === 'empresa_id' ? daEmpresa(x as unknown as { eq(coluna: 'empresa_id",
      "switch (vista.modo) { case 'todas': if (escopo === null) return consulta switch (todas) { case 'empresa_id",
    ],
    motivo: 'F70 (decisão 6): o nome da família "empresa_id" e o tipo do helper — o recorte traduz o todas; não lê a coluna',
  },
  'src/lib/queries/ativos.ts': {
    trechos: ["q = recortarPorUnidade(q, 'filial_id', unidadesDaConsulta(params.unidades), 'empresa_id"],
    motivo: 'F70 (decisão 6): o 4º argumento de recortarPorUnidade (a família da fonte) — nome de família, não leitura',
  },
  'src/lib/queries/itens.ts': {
    trechos: [
      ".from('lancamentos_item').select(LEITURA_HISTORICO_LANCAMENTOS.select, { count: 'exact', head }) q = recortarPorUnidade(q, 'filial_id', opts.unidades, 'empresa_id",
    ],
    motivo: 'F70 (decisão 6): o 4º argumento de recortarPorUnidade no histórico de lançamentos — nome de família, não leitura',
  },
  'src/lib/queries/movimentacoes.ts': {
    trechos: [
      ".from('movimentacoes').select(LEITURA_LISTA_MOVIMENTACOES.select, { count: 'exact', head }) if (params.de) q = q.gte('data', params.de) if (params.ate) q = q.lte('data', params.ate) if (params.tipo) q = q.eq('tipo', params.tipo) q = recortarPorUnidade(q, 'filial_id', unidadesDaConsulta(params.unidades), 'empresa_id",
    ],
    motivo: 'F70 (decisão 6): o 4º argumento de recortarPorUnidade na lista de movimentações — nome de família, não leitura',
  },
  'src/lib/queries/dev.ts': {
    trechos: [
      ".from(tabela).select('*', { count: 'exact', head: true }) const { count, error } = doSistema ? await base : await daEmpresa(base as typeof base & { eq(c: 'empresa_id",
    ],
    motivo: 'F70 (§2.4): o diagnóstico conta 7 tabelas pela escolhida (o tipo do cast do helper) — tipo, não leitura da coluna',
  },
  'src/lib/queries/eventos-admin.ts': {
    trechos: [
      ".from('membros').select('profile_id, empresa_id",
      // F70C: o conjunto do suporte do sistema entra no mesmo Promise.all e a heurística (`comEmpresa`) saiu (PLAN-F70C D15)
      ".from('profiles').select('id, nome').order('nome', { ascending: true }), suporteDoSistema(), ]) if (erroMembros) throw new Error(`Falha ao listar os autores da auditoria: ${erroMembros.message}`) if (erroPerfis) throw new Error(`Falha ao listar os autores da auditoria: ${erroPerfis.message}`) const daEscolhida = new Set<string>() for (const m of membros ?? []) { if (m.empresa_id",
    ],
    motivo: 'F70 (§2.4): os autores da auditoria são os membros da escolhida + a plataforma (membros e profiles ficam fora das dezenove)',
  },
  // F67 (13/11/2026) — a identidade do ativo é POR EMPRESA desde a F65 (a nota F66 da ficha): as recusas de cadastro
  // manual e o import procuram o par só nas unidades DA EMPRESA do cadastro. É a leitura de `filiais` (a tabela que
  // DEFINE a empresa da unidade), não recorte de acervo — quem recorta o que cada um lê continua sendo a RLS.
  'src/lib/escopo/empresa-da-filial.ts': {
    trechos: [".from('filiais').select('id').eq('empresa_id"],
    motivo: 'F67: as unidades da empresa do cadastro (unidadesDaMesmaEmpresa) — a identidade do ativo por empresa',
  },
}

describe('ninguém lê empresa_id do acervo antes da F66 — a catraca do literal em src/**', () => {
  const oito = lotes()
  const arquivos = arquivosFonte(join(RAIZ, 'src'))
    .map((a) => relative(RAIZ, a).replaceAll('\\', '/'))
    .filter((a) => !(EXCECOES_TS as readonly string[]).includes(a))

  it('o literal empresa_id aparece EXATAMENTE onde a F62 o pôs, trecho a trecho, e em nenhum outro lugar', () => {
    const achado: Record<string, string[]> = {}
    for (const a of arquivos) {
      const trechos = ocorrenciasDeEmpresaId(readFileSync(join(RAIZ, a), 'utf8'))
      if (trechos.length) achado[a] = trechos
    }
    const esperado = Object.fromEntries(Object.entries(EMPRESA_ID_NO_APP).map(([a, { trechos }]) => [a, trechos]))
    expect(achado, 'empresa_id apareceu, sumiu ou mudou de consulta num arquivo de src/** — é leitura nova da coluna? O recorte do acervo é da F66').toEqual(esperado)
  })

  it('nenhum trecho liberado parte de uma das oito — fora das exceções nominais da F65, cada uma da SUA tabela', () => {
    // F67B (16/11/2026): a ÚNICA entrada que não é consulta — o filtro do Realtime compõe uma string para o
    // postgres_changes, não lê a coluna. A prova de que continua não sendo consulta é o trecho NÃO ter `.from(`.
    // F70: entram os arquivos que citam a coluna como TIPO ou NOME DE FAMÍLIA (o helper, o recorte, o auxiliar de conflitos, o
    // pertencimento do log) — nenhum tem `.from(` no trecho.
    const SEM_CONSULTA = new Set([
      'src/lib/relatorios/assinatura-realtime.ts',
      'src/lib/supabase/erros-do-banco.ts',
      'src/lib/empresa/igualdade.ts',
      'src/lib/queries/recorte-consulta.ts',
      'src/lib/queries/ativos.ts',
      'src/lib/queries/conflitos.ts',
      'src/lib/escopo/pertencimento.ts',
      'src/lib/queries/rede-empresas.ts',
      'src/app/api/cron/snapshots/route.ts',
    ])
    // F70: trecho que termina no NOME DA FAMÍLIA do `todas` (4º argumento de recortarPorUnidade) ou no TIPO do cast do helper:
    // o `.from(` do começo é da consulta vizinha, e o literal é um nome, não uma leitura da coluna.
    const NOME_OU_TIPO = /(?:recortarPorUnidade\([\s\S]*,\s*'empresa_id|daEmpresa\(base as typeof base & \{ eq\(c: 'empresa_id)$/
    for (const [a, { trechos }] of Object.entries(EMPRESA_ID_NO_APP)) {
      for (const t of trechos) {
        if (SEM_CONSULTA.has(a)) {
          expect(t, `${a}: o trecho virou consulta — sai da exceção sem tabela`).not.toMatch(/\.from\(/)
          continue
        }
        if (NOME_OU_TIPO.test(t)) continue
        // F70: a leitura nomeada do registro lê a tabela por VARIÁVEL — só as três do tipo `TabelaDeRegistro`
        if (a === REGISTRO_DE_OUTRA_EMPRESA) {
          expect(t, `${a}: o trecho do registro não é a leitura nomeada`).toMatch(/^\.from\(tabela\)\.select\('empresa_id/)
          continue
        }
        const tabela = /^\.from\(\s*['"`]([a-z_0-9]+)['"`]/.exec(t)?.[1]
        expect(tabela, `${a}: trecho sem o .from( da tabela — «${t}»`).toBeDefined()
        const nominal = EXCECOES_TS_F65.some((e) => e.arquivo === a && e.tabela === tabela)
        expect(oito.includes(tabela!) && !nominal, `${a}: o trecho lê ${tabela}, uma das oito`).toBe(false)
      }
    }
  })

  it('toda entrada da catraca tem motivo escrito', () => {
    for (const [a, { motivo }] of Object.entries(EMPRESA_ID_NO_APP)) expect(motivo.length, `${a} sem motivo`).toBeGreaterThan(20)
  })

  // SABOTAGEM I (a indireção que a revisão achou) — cada forma ACRESCENTA uma ocorrência que a catraca vê.
  it.each([
    ['a coluna numa constante', "const CAMPO = 'empresa_id'\nawait supabase.from('ativos').select(CAMPO)"],
    ['o texto partido', "await supabase.from('itens').select('id,' + 'empresa' + '_id')"],
    ['o template', "const COL = `empresa_id`\nawait supabase.from('movimentacoes').select(`id, ${COL}`)"],
    ['o construtor reatribuído noutra instrução', "let q = supabase.from('ativos').select('id')\nif (x) q = q.eq('empresa_id', v)"],
  ])('a catraca conta %s', (_nome, fonte) => {
    expect(ocorrenciasDeEmpresaId(fonte).length).toBeGreaterThan(0)
  })

  it('a troca 1-por-1 no mesmo arquivo muda o trecho — a contagem ficaria igual (2ª rodada)', () => {
    const legitima = "const m = await supabase.from('membros').select('papel').eq('empresa_id', EMPRESA_LEGADA_ID)"
    const trocada = "let q = supabase.from('ativos').select('id')\nif (x) q = q.eq('empresa_id', EMPRESA_LEGADA_ID)"
    expect(ocorrenciasDeEmpresaId(trocada)).toHaveLength(ocorrenciasDeEmpresaId(legitima).length)
    expect(ocorrenciasDeEmpresaId(trocada)).not.toEqual(ocorrenciasDeEmpresaId(legitima))
    expect(ocorrenciasDeEmpresaId(trocada)[0]).toMatch(/^\.from\('ativos'\)/)
  })

  it('a catraca não conta o comentário (o par legítimo)', () => {
    expect(ocorrenciasDeEmpresaId("// o empresa_id só na F66\nawait supabase.from('ativos').select('id')")).toEqual([])
  })
})

describe('ninguém lê empresa_id do acervo antes da F66 — o corpo VIGENTE das funções (disco)', () => {
  const oito = lotes()
  const excecoes = leituraIntegridade()
  const DIR = join(RAIZ, 'supabase', 'migrations')
  // O corpo vigente: a ÚLTIMA definição de cada (nome, tipos) na ordem de aplicação — e nenhuma que um `drop function`
  // POSTERIOR derrubou (F67: a contração 0193 derruba as assinaturas antigas que a expansão recriou ao lado das novas).
  const vigentes = new Map<string, { arquivo: string; texto: string }>()
  const cadeia = listarMigrations(RAIZ)
  for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = semComentariosSql(readFileSync(join(DIR, arquivo), 'utf8').replace(/\r\n/g, '\n'))
    for (const d of definicoesDeFuncao(sql)) {
      const chave = `${d.esquema}.${d.nome}(${d.tipos.join(',')})`
      if (derrubadaDepois(d.nome, d.tipos, cadeia.indexOf(arquivo), RAIZ)) vigentes.delete(chave)
      else vigentes.set(chave, { arquivo, texto: d.texto })
    }
  }
  // O apelido é lido por LOOKAHEAD (2ª rodada da revisão adversarial): consumido, ele engolia a palavra
  // seguinte — em `select count(*) into v_n from public.ativos a`, o "apelido" de `v_n` era o `from`, e
  // `public.ativos a` sumia da leitura.
  const RE_TABELA = String.raw`\b(?:from|join|update|into)\s+(?:only\s+)?(?:public\.)?([a-z_][a-z0-9_]*)(?=(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?)`
  const NAO_ALIAS = new Set(['where', 'on', 'set', 'join', 'left', 'right', 'inner', 'full', 'cross', 'using', 'order', 'group', 'limit', 'returning', 'values', 'select', 'natural', 'lateral', 'for', 'and', 'or', 'union', 'having', 'window', 'offset', 'fetch', 'when', 'then', 'loop', 'into', 'from', 'as'])

  /** As tabelas das oito que um COMANDO lê ou escreve (`from`/`join`/`update`/`into`). */
  const tabelasDoAcervo = (cmd: string) => [...cmd.matchAll(new RegExp(RE_TABELA, 'gi'))].map((m) => m[1].toLowerCase()).filter((t) => oito.includes(t))

  // As tabelas em que cada função é GATILHO, lidas do disco (`create trigger … on T … execute function F(`).
  // Um `drop trigger X on T` não é seguido: nenhuma migration derruba gatilho de função que interesse aqui, e o
  // catálogo (15h, no CI) é a palavra final sobre o vivo.
  const GATILHOS = new Map<string, Set<string>>()
  for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = semComentariosSql(readFileSync(join(DIR, arquivo), 'utf8').replace(/\r\n/g, '\n'))
    const RE = /create\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+[a-z_0-9]+[^;]*?\bon\s+(?:public\.)?([a-z_0-9]+)[^;]*?execute\s+(?:function|procedure)\s+(?:public\.)?([a-z_0-9]+)\s*\(/gi
    for (const m of sql.matchAll(RE)) {
      const funcao = m[2].toLowerCase()
      if (!GATILHOS.has(funcao)) GATILHOS.set(funcao, new Set())
      GATILHOS.get(funcao)!.add(m[1].toLowerCase())
    }
  }
  /** As tabelas das dezenove em que a função é gatilho — a linha que o `new`/`old` dela lê (F65, o fato 21). */
  const gatilhosNoLote = (funcao: string) => [...(GATILHOS.get(funcao) ?? [])].filter((t) => oito.includes(t))

  /**
   * Os comandos de um corpo que LEEM `empresa_id` de uma das oito. Por COMANDO — partido pelo léxico
   * do leitor único (`comandosDoTexto`: o `;` dentro de texto não parte, o texto entre aspas sai) —, porque uma função
   * pode ler `m.empresa_id` de `membros` num comando e contar `ativos` noutro
   * (`checagens_integridade_nucleo`, desde a F62). Dentro do comando: `x.empresa_id` conta se `x`
   * é uma das oito ou o alias de uma delas; `empresa_id` sem qualificador conta se o comando lê ou
   * escreve uma das oito.
   *
   * F65 (o fato 21 da ordem — o furo que `pg_temp.leitura_de_empresa_do_lote` também tinha): `new.empresa_id`/
   * `old.empresa_id` numa função que é GATILHO de uma das dezenove é ler a coluna da linha do gatilho, sem citar
   * a tabela no corpo — a forma de `guarda_empresa`. Conta, com as tabelas do gatilho (`gatilhos`).
   */
  function leEmpresaIdDoAcervo(corpo: string, gatilhos: readonly string[] = []): string[] {
    return comandosQueLeem(corpo, gatilhos).map((c) => c.trecho)
  }

  /**
   * F67C (16/11/2026 — decisão 6 do PLAN-F67C): ESCREVER A COLUNA NÃO É LÊ-LA — o espelho exato de
   * `pg_temp.leitura_de_empresa_do_lote` (`_asserts.sql`). Desde o fim do default todo INSERT numa das 20 TEM de dizer a
   * empresa; saem do comando, ANTES da régua, só a LISTA DE COLUNAS de `insert into T (…)` (o nome da tabela fica) e o
   * ALVO de `on conflict (…)`. `returning empresa_id`, `select … empresa_id`, `where x.empresa_id` continuam LEITURA.
   */
  const neutralizarEscrita = (cmd: string) =>
    cmd
      .replace(/(\binsert\s+into\s+(?:only\s+)?(?:public\s*\.\s*)?[a-z_][a-z0-9_]*(?:\s+as\s+[a-z_][a-z0-9_]*)?\s*)\([^()]*\)/gi, '$1()')
      .replace(/\bon\s+conflict\s*\((?:[^()]|\([^()]*\))*\)/gi, 'on conflict ()')

  /** Os comandos que leem, com as tabelas dos lotes que cada um toca (a régua das exceções). */
  function comandosQueLeem(corpo: string, gatilhos: readonly string[] = []): { trecho: string; tabelas: string[] }[] {
    const achados: { trecho: string; tabelas: string[] }[] = []
    for (const cmd of comandosDoTexto(corpo).map(neutralizarEscrita)) {
      // sem caixa: o Postgres dobra o identificador sem aspas (`A.EMPRESA_ID` é `a.empresa_id`)
      if (!/\bempresa_id\b/i.test(cmd)) continue
      const alias = new Map<string, string>()
      for (const m of cmd.matchAll(new RegExp(RE_TABELA, 'gi'))) {
        const tabela = m[1].toLowerCase()
        alias.set(tabela, tabela)
        if (m[2] && !NAO_ALIAS.has(m[2].toLowerCase())) alias.set(m[2].toLowerCase(), tabela)
      }
      // O nome de um CTE aparece depois de `from` como se fosse tabela — mas não é uma.
      const ctes = new Set(
        [...cmd.matchAll(/(?:\bwith(?:\s+recursive)?|,)\s*([a-z_][a-z0-9_]*)\s+as\s*(?:(?:not\s+)?materialized\s*)?\(/gi)].map((c) => c[1].toLowerCase()),
      )
      for (const m of cmd.matchAll(/(?:\b([a-z_][a-z0-9_]*)\s*\.\s*)?\bempresa_id\b/gi)) {
        const q = m[1]?.toLowerCase()
        // F65: a linha do gatilho — conta se a função é gatilho de uma das dezenove.
        if ((q === 'new' || q === 'old') && gatilhos.length > 0) {
          achados.push({ trecho: cmd.replace(/\s+/g, ' ').trim().slice(0, 120), tabelas: [...new Set([...tabelasDoAcervo(cmd), ...gatilhos])] })
          break
        }
        // O qualificador resolvido é uma tabela real (a própria, ou o apelido direto dela): conta se é uma das oito.
        // O que NÃO se resolve — o apelido de um subselect ou de um CTE (3ª rodada da revisão adversarial: `select
        // x.empresa_id from (select * from public.ativos) x`), uma variável de registro — é DESCONHECIDO, e cai na
        // mesma régua do sem qualificador: conta se o comando lê ou escreve uma das oito.
        const real = q ? alias.get(q) : undefined
        const tabela = q ? (real && !ctes.has(real) ? real : oito.includes(q) ? q : null) : null
        if (tabela ? oito.includes(tabela) : tabelasDoAcervo(cmd).length > 0) {
          achados.push({ trecho: cmd.replace(/\s+/g, ' ').trim().slice(0, 120), tabelas: [...new Set(tabelasDoAcervo(cmd))] })
          break
        }
      }
    }
    return achados
  }

  it('o universo não é vazio: há funções vigentes que tocam as oito', () => {
    expect(vigentes.size).toBeGreaterThan(80)
    expect([...vigentes.values()].filter((v) => tabelasDoAcervo(v.texto).length > 0).length).toBeGreaterThan(40)
  })

  /** A exceção do kit: função nominal E o comando só toca `kits_modelos`/`motivos` dos lotes. */
  const ehLeituraDoKit = (funcao: string, tabelas: string[]) =>
    excecoes.includes(funcao) && tabelas.length > 0 && tabelas.every((t) => TABELAS_DA_LEITURA_DO_KIT.includes(t))
  /** As tabelas cuja coluna a função pode ler: as DELA em `k_leitura_tenant` (F65) ou, fora dela, as do kit (F64). */
  const permitidasPara = (funcao: string): readonly string[] => LEITURA_TENANT.get(funcao) ?? TABELAS_DA_LEITURA_DO_KIT
  /** O despachante (o espelho de `pg_temp.leitura_de_empresa`): a exceção da F65 é da função e das tabelas dela. */
  const ehExcecao = (funcao: string, tabelas: string[]) =>
    LEITURA_TENANT.has(funcao)
      ? tabelas.length > 0 && tabelas.every((t) => permitidasPara(funcao).includes(t))
      : ehLeituraDoKit(funcao, tabelas)
  const nomeDaChave = (k: string) => /^[a-z_]+\.([a-z_0-9]+)\(/.exec(k)?.[1] ?? k

  /** `new`/`old` são a linha do gatilho: valem só se TODO gatilho que executa a função está numa tabela permitida a ela. */
  const gatilhoPermitido = (funcao: string) => {
    const tabelas = GATILHOS.get(funcao)
    return !!tabelas && tabelas.size > 0 && [...tabelas].every((t) => permitidasPara(funcao).includes(t))
  }
  /** O nome da F64, mantido: para as duas exceções do kit, "permitida" é "do kit". */
  const gatilhoNoKit = (funcao: string) => !LEITURA_TENANT.has(funcao) && gatilhoPermitido(funcao)

  /**
   * NAS EXCEÇÕES, a origem de cada `x.empresa_id` tem de ser PROVADA no próprio comando (2ª rodada da revisão adversarial
   * da F64 — o espelho de `pg_temp.leitura_de_empresa_do_lote`, `_asserts.sql`): `x` é uma tabela declarada NO COMANDO
   * (`from|join|update|into T [as] x`, ou o próprio nome da tabela) do kit ou de fora dos lotes; `new`/`old` só com todo
   * gatilho da função numa tabela do kit. A variável de registro de `select * into v from public.eventos_admin …; if
   * v.empresa_id …` — a leitura partida em dois comandos, que nenhum dos dois casava — e o apelido de subselect ACUSAM:
   * a exceção se escreve com apelido no próprio comando. Sem qualificador passa: `comandosQueLeem` já recusa o comando
   * que cita tabela do lote fora do kit, e aí a coluna só pode ser de tabela permitida.
   */
  function origensNaoProvadas(funcao: string, corpo: string): string[] {
    const achados: string[] = []
    for (const bruto of comandosDoTexto(corpo)) {
      const cmd = neutralizarEscrita(bruto).toLowerCase()
      if (!/\bempresa_id\b/.test(cmd)) continue
      for (const m of cmd.matchAll(/(?:\b([a-z_][a-z0-9_]*)\s*\.\s*)?\bempresa_id\b/g)) {
        const q = m[1]
        if (!q) continue
        const trecho = `${q}.empresa_id em "${cmd.replace(/\s+/g, ' ').trim().slice(0, 100)}"`
        if (q === 'new' || q === 'old') {
          if (!gatilhoPermitido(funcao)) achados.push(`${trecho} (sem gatilho no kit)`)
          continue
        }
        // a declaração sem o `distinct from` (não declara nada), e o nome declarado sem `.` depois: em
        // `p is distinct from v.empresa_id`, `v` não vira tabela
        const decl = cmd.replace(/\bdistinct\s+from\b/g, 'distinct de')
        const DECLARA = String.raw`\b(?:from|join|update|into)\s+(?:only\s+)?(?:public\s*\.\s*)?`
        const origens = [...decl.matchAll(new RegExp(String.raw`${DECLARA}([a-z_][a-z0-9_]*)\s+(?:as\s+)?${q}\b(?!\s*\.)`, 'g'))].map((o) => o[1])
        if (new RegExp(String.raw`${DECLARA}${q}\b(?!\s*\.)`).test(decl)) origens.push(q)
        if (origens.length === 0) achados.push(`${trecho} (origem que o comando não prova)`)
        else if (origens.some((o) => oito.includes(o) && !permitidasPara(funcao).includes(o))) achados.push(`${trecho} (outra tabela do lote)`)
      }
    }
    return achados
  }

  it('nenhuma função vigente lê empresa_id de uma das dezenove (fora da leitura do kit nas duas exceções nominais e das tabelas de cada exceção da F65)', () => {
    expect(
      [...vigentes.entries()].flatMap(([k, v]) =>
        comandosQueLeem(v.texto, gatilhosNoLote(nomeDaChave(k)))
          .filter((c) => !ehExcecao(nomeDaChave(k), c.tabelas))
          .map((c) => `${k} (vigente em ${v.arquivo}): ${c.trecho}`),
      ),
    ).toEqual([])
  })

  it('as exceções de k_leitura_tenant (as três da F65, as duas rel_* da F66, o uso efetivo da v1.71.2) são função vigente, LEEM, e provam a origem no comando', () => {
    // F67 (13/11/2026): + as doze do recorte da `security definer` (PLAN-F67, decisão 5) — catalogo_policies.sql.
    expect([...LEITURA_TENANT.keys()].sort()).toEqual([
      // F70C (09/12/2026): + DUAS da classe da F69 (o recorte da security definer pela empresa INFORMADA) — a escrita de
      // domínio da plataforma (0244) lê empresa_dominios pela empresa informada (catalogo_policies.sql, k_leitura_tenant)
      'acrescentar_dominio_da_empresa',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'alvos_do_expurgo',
      'apagar_ativo',
      'apagar_ativos_conflito_filiais',
      'apagar_item',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'apagar_linhas_da_empresa',
      'apagar_movimentacao',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'checagens_integridade_por_empresa',
      'colaboradores_uso_efetivo',
      'exigir_ativos_da_empresa',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'expurgar_retidos',
      'forcar_estado_ativo',
      'forcar_saldo_item',
      'guarda_empresa',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'hash_da_empresa',
      // F67B (16/11/2026): o bucket `termos` pela LINHA — as duas leem `termos_gerados.empresa_id` da linha que
      // referencia o objeto (catalogo_policies.sql, k_leitura_tenant)
      'pode_escrever_arquivo_termo',
      'pode_ler_arquivo_termo',
      'previa_reset',
      'rel_por_motivo_filiais',
      'rel_resumo_filiais',
      // F68 (19/11/2026): as duas portas e a gestão das senhas por empresa (catalogo_policies.sql, k_leitura_tenant)
      'relatorio_publico_abrir',
      'relatorio_publico_dados',
      'relatorio_publico_ler_ativos',
      'relatorio_publico_ler_itens',
      'relatorio_publico_ler_movimentacoes',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'remover_empresa',
      'resetar_acervo',
      'resetar_itens',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'restaurar_empresa',
      'retirar_dominio_da_empresa',
      'rotulo_alcance_reset',
      'senha_acesso_conferir',
      'senha_acesso_criar',
      'senha_acesso_definir_status',
      // F69 (01/12/2026): as senhas de acesso DA EMPRESA informada (0219, catalogo_policies.sql, k_leitura_tenant)
      'senhas_acesso_da_empresa',
      // F73 (11/12/2026): a rede do piloto (catalogo_policies.sql, k_leitura_tenant)
      'snapshot_da_empresa',
      'termo_da_empresa',
      'termo_exige_modelo_da_empresa',
      // F70B (08/12/2026): a partição dos textos de colaborador por empresa (0240, junção; catalogo_policies.sql, k_leitura_tenant)
      'textos_de_colaboradores_por_empresa',
      'vocabulario_unidades_guarda',
    ])
    for (const [nome, tabelas] of LEITURA_TENANT) {
      const defs = [...vigentes.entries()].filter(([k]) => nomeDaChave(k) === nome)
      expect(defs.length, `${nome}: não há função vigente com esse nome nas migrations`).toBe(1)
      const leituras = comandosQueLeem(defs[0][1].texto, gatilhosNoLote(nome))
      // F70C (09/12/2026): a exceção de INFRAESTRUTURA — todas as tabelas da entrada fora dos lotes (a escrita de domínio da
      // plataforma, 0244: empresa_dominios). O 15h do CI é grosso: acusa quem cita `empresa_id` e cita uma tabela do lote em
      // qualquer lugar — aqui, a trilha que só ESCREVE em eventos_admin. A régua de cá é a fina: a função NÃO lê empresa_id de
      // tabela nenhuma dos lotes (o caso oposto ao de toda outra exceção) e LÊ a coluna da tabela que a entrada declara, com a
      // origem provada no comando (`from public.<tabela> <alias> … <alias>.empresa_id`). Sem isso, seria fantasma.
      const loteDaMesa = new Set(lotes())
      if (tabelas.every((t) => !loteDaMesa.has(t))) {
        expect(leituras.map((c) => c.trecho), `${nome}: exceção de infraestrutura lendo empresa_id do lote`).toEqual([])
        const codigo = defs[0][1].texto.toLowerCase()
        for (const t of tabelas) {
          const alias = [...codigo.matchAll(new RegExp(String.raw`\bfrom\s+public\.${t}\s+(?:as\s+)?([a-z_][a-z0-9_]*)`, 'g'))].map((m) => m[1]!)
          expect(alias.some((a) => new RegExp(String.raw`\b${a}\.empresa_id\b`).test(codigo)), `${nome}: não lê ${t}.empresa_id — exceção fantasma`).toBe(true)
        }
        continue
      }
      expect(leituras.length, `${nome}: a exceção não lê empresa_id de tabela nenhuma dos lotes — exceção sem uso é fantasma`).toBeGreaterThan(0)
      expect(leituras.filter((c) => !ehExcecao(nome, c.tabelas)).map((c) => c.trecho), nome).toEqual([])
      expect(origensNaoProvadas(nome, defs[0][1].texto), nome).toEqual([])
      expect(tabelas.length, nome).toBeGreaterThan(0)
    }
    // a guarda é gatilho em EXATAMENTE as tabelas da entrada dela — as 20 de negócio (o 15k, no disco)
    expect([...(GATILHOS.get('guarda_empresa') ?? [])].sort()).toEqual([...(LEITURA_TENANT.get('guarda_empresa') ?? [])].sort())
    expect(LEITURA_TENANT.get('guarda_empresa')).toHaveLength(20)
  })

  it.each([
    ['o gatilho de uma das dezenove lendo new.empresa_id (o fato 21: sem citar a tabela)', "if new.empresa_id is distinct from old.empresa_id then raise exception 'x'; end if", ['ativos'], true],
    ['par legítimo: o mesmo corpo numa função que NÃO é gatilho dos lotes', "if new.empresa_id is distinct from old.empresa_id then raise exception 'x'; end if", [], false],
  ])('SABOTAGEM F (disco, F65) — %s', (_nome, corpo, gatilhos, acusa) => {
    expect(leEmpresaIdDoAcervo(corpo, gatilhos).length > 0).toBe(acusa)
  })

  it.each([
    ['termo_da_empresa lendo a coluna de uma tabela que não é dela', 'termo_da_empresa', 'select count(*) into v from public.eventos_admin e where e.empresa_id = new.empresa_id', true],
    ['vocabulario_unidades_guarda lendo ativos', 'vocabulario_unidades_guarda', 'perform 1 from public.ativos a where a.empresa_id = new.empresa_id', true],
    ['uma função fora de k_leitura_tenant com o corpo do termo', 'rel_qualquer', 'select count(distinct m.id) into v from public.movimentacoes m where m.empresa_id = p_e', true],
    ['par legítimo: termo_da_empresa lendo movimentacoes e ativos, declarados no comando', 'termo_da_empresa', 'select count(distinct m.id) into v from public.movimentacoes m where m.id = any (new.movimentacao_ids) and m.empresa_id = new.empresa_id', false],
    ['par legítimo: a diagonal lendo unidades_apelidos', 'vocabulario_unidades_guarda', 'select ua.filial_id into v from public.unidades_apelidos ua where ua.apelido_chave = v_chave and ua.empresa_id = new.empresa_id', false],
  ])('SABOTAGEM F (disco, F65, o despachante) — %s', (_nome, funcao, corpo, acusa) => {
    const tabelasGatilho = gatilhosNoLote(funcao)
    const acusou =
      comandosQueLeem(corpo, tabelasGatilho).filter((c) => !ehExcecao(funcao, c.tabelas)).length > 0 ||
      (LEITURA_TENANT.has(funcao) && origensNaoProvadas(funcao, corpo).length > 0)
    expect(acusou).toBe(acusa)
  })

  it('as exceções nominais (k_leitura_integridade) são as duas do kit, cada uma é função vigente, e cada uma LÊ (a lista não guarda fantasma)', () => {
    expect([...excecoes].sort()).toEqual(['checagens_integridade_nucleo', 'kit_motivo_da_empresa'])
    for (const nome of excecoes) {
      const defs = [...vigentes.entries()].filter(([k]) => nomeDaChave(k) === nome)
      expect(defs.length, `${nome}: não há função vigente com esse nome nas migrations`).toBe(1)
      expect(
        comandosQueLeem(defs[0][1].texto).some((c) => ehLeituraDoKit(nome, c.tabelas)),
        `${nome}: a exceção não lê empresa_id de kits_modelos/motivos — exceção sem uso é fantasma`,
      ).toBe(true)
    }
  })

  it.each([
    ['a exceção lendo kits_modelos e motivos (a leitura do kit)', 'kit_motivo_da_empresa', "if not exists (select 1 from public.motivos m where m.codigo = v_motivo and m.empresa_id = new.empresa_id) then raise exception 'x'; end if", false],
    ['a exceção lendo a coluna de OUTRA tabela do lote', 'kit_motivo_da_empresa', 'select count(*) into v from public.eventos_admin e where e.empresa_id = new.empresa_id', true],
    ['uma função que NÃO é exceção lendo motivos.empresa_id', 'rel_por_motivo', 'select m.codigo from public.motivos m where m.empresa_id = p_empresa', true],
    ['uma função que não é exceção lendo tipos_item.empresa_id sem qualificador', 'qualquer', 'select count(*) from public.tipos_item where empresa_id = p_e', true],
  ])('SABOTAGEM F (disco, F64) — %s', (_nome, funcao, corpo, acusa) => {
    expect(comandosQueLeem(corpo).filter((c) => !ehLeituraDoKit(funcao, c.tabelas)).length > 0).toBe(acusa)
  })

  it('nas duas exceções, a origem de cada x.empresa_id do corpo vigente é PROVADA no próprio comando', () => {
    for (const nome of excecoes) {
      const defs = [...vigentes.entries()].filter(([k]) => nomeDaChave(k) === nome)
      expect(defs.length, nome).toBe(1)
      expect(origensNaoProvadas(nome, defs[0][1].texto), nome).toEqual([])
    }
  })

  it('o gatilho do kit está só em kits_modelos (o new/old dele vale); o núcleo não é gatilho (o dele não vale)', () => {
    expect([...(GATILHOS.get('kit_motivo_da_empresa') ?? [])]).toEqual(['kits_modelos'])
    expect(gatilhoNoKit('kit_motivo_da_empresa')).toBe(true)
    expect(gatilhoNoKit('checagens_integridade_nucleo')).toBe(false)
  })

  it.each([
    ['a variável de registro de eventos_admin (dois comandos)', 'kit_motivo_da_empresa', "select * into v_e from public.eventos_admin where id = p_id; if v_e.empresa_id <> public.empresa_legada() then raise exception 'x'; end if", true],
    ['a variável de registro de kits_modelos — nem do kit ela se prova', 'kit_motivo_da_empresa', 'select * into v_k from public.kits_modelos where id = p_id; if v_k.empresa_id is null then return new; end if', true],
    ['new.empresa_id numa função sem gatilho no kit', 'checagens_integridade_nucleo', 'perform 1 from public.motivos m where m.empresa_id = new.empresa_id', true],
    ['o apelido de subselect', 'checagens_integridade_nucleo', 'select x.empresa_id from (select * from public.motivos) x', true],
    ['o `is distinct from` não faz da variável de registro uma tabela', 'kit_motivo_da_empresa', "select * into v_e from public.eventos_admin where id = p_id; if new.empresa_id is distinct from v_e.empresa_id then raise exception 'x'; end if", true],
    ['em MAIÚSCULAS, de outra tabela do lote', 'kit_motivo_da_empresa', 'PERFORM 1 FROM PUBLIC.EVENTOS_ADMIN E WHERE E.EMPRESA_ID = NEW.EMPRESA_ID', true],
    ['par legítimo: o apelido de membros e o de motivos, declarados no comando', 'checagens_integridade_nucleo', 'select count(*) from public.membros m join public.motivos o on o.codigo = m.papel where m.empresa_id = o.empresa_id', false],
    ['par legítimo: a leitura do kit pelo gatilho do kit', 'kit_motivo_da_empresa', 'if not exists (select 1 from public.motivos m where m.codigo = v_motivo and m.empresa_id = new.empresa_id) then return new; end if', false],
  ])('SABOTAGEM F (disco, F64, 2ª rodada) — %s', (_nome, funcao, corpo, acusa) => {
    expect(origensNaoProvadas(funcao, corpo).length > 0).toBe(acusa)
  })

  it.each([
    ['um corpo lendo movimentacoes.empresa_id pelo alias', 'select m.empresa_id from public.movimentacoes m limit 1', true],
    ['um corpo filtrando ativos por empresa_id sem qualificador', 'select count(*) from public.ativos where empresa_id = p_empresa', true],
    // F67C (decisão 6): ESCREVER não é ler — a lista de colunas do INSERT (e o alvo do on conflict) sai antes da régua.
    // Até a F67C este caso esperava `true`; a mudança de natureza da régua está no PLAN-F67C §4 e na ata.
    ['F67C: um corpo GRAVANDO empresa_id em itens (escrita, não leitura)', 'insert into public.itens (nome, empresa_id) values (p_nome, p_empresa)', false],
    ['F67C: o alvo do on conflict com empresa_id (inferência do árbitro, não leitura)', 'insert into public.itens (empresa_id, nome) values (p_e, p_n) on conflict (empresa_id, nome_chave) do nothing', false],
    // A SABOTAGEM G da F67C: a parte de LEITURA não afrouxou — cada forma abaixo continua acusando.
    ['sabotagem G: o INSERT que DEVOLVE a coluna (returning empresa_id)', 'insert into public.itens (empresa_id, nome) values (p_e, p_n) returning empresa_id', true],
    ['sabotagem G: o INSERT … SELECT que lê a coluna de uma das oito', "insert into public.anotacoes (empresa_id, ativo_id, texto) select a.empresa_id, a.id, 'x' from public.ativos a", true],
    ['sabotagem G: o on conflict … do update que filtra pela coluna', 'insert into public.itens (empresa_id, nome) values (p_e, p_n) on conflict (empresa_id, nome_chave) do update set nome = excluded.nome where itens.empresa_id = p_x', true],
    ['par legítimo: membros.empresa_id', 'select m.empresa_id from public.membros m limit 1', false],
    ['par legítimo: membros num comando, ativos noutro (a forma de checagens_integridade_nucleo)', 'select count(*) into v from public.ativos; select 1 from public.membros m where m.empresa_id = public.empresa_legada()', false],
    // 2ª rodada da revisão adversarial: o `;` dentro de TEXTO não parte o comando; o `into v_n from` não esconde a tabela
    ['`select … into v_n from` a tabela das oito', 'select count(*) into v_n from public.ativos a where a.empresa_id = p_x', true],
    // 3ª rodada: o apelido que não é de tabela real — subselect, CTE — não livra a leitura
    ['pelo apelido de um SUBSELECT sobre uma das oito', 'select x.empresa_id from (select * from public.ativos) x where x.id = 5', true],
    ['pelo apelido de um CTE sobre uma das oito', 'with x as (select * from public.movimentacoes) select x.empresa_id from x', true],
    ['par legítimo: o apelido de um subselect sobre membros', 'select x.empresa_id from (select * from public.membros) x', false],
    ['um `;` num texto entre o alias e a leitura', "select count(*) into v_n from public.ativos a, public.movimentacoes m where m.motivo = 'estado; transicao invalida' and a.empresa_id = p_x", true],
    ['a leitura dentro do corpo dollar-quoted de uma função', "create function public.f() returns int language plpgsql as $f$ begin raise notice 'a; b'; return (select count(*) from public.itens i where i.empresa_id is null); end $f$", true],
    ['par legítimo: `empresa_id` só dentro de um texto', "select count(*) from public.ativos a where a.observacao = 'a.empresa_id; x'", false],
    // F64, 2ª rodada: a caixa não esconde (o Postgres dobra o identificador sem aspas)
    ['em MAIÚSCULAS', 'SELECT A.EMPRESA_ID FROM PUBLIC.ATIVOS A', true],
  ])('SABOTAGEM I (disco) — %s', (_nome, corpo, acusa) => {
    expect(leEmpresaIdDoAcervo(corpo).length > 0).toBe(acusa)
  })
})

// =============================================================================
// A EMENDA F70 — o helper da igualdade, contado por arquivo (PLAN-F70 §5)
// =============================================================================
// `daEmpresa(consulta, empresaId)` (src/lib/empresa/igualdade.ts) é a única forma de pedir a empresa numa leitura. Cada arquivo
// que o usa tem o NÚMERO exato aqui, com o motivo (a lista da §2.6: as cinco listas paginadas, as exportações, os detalhes
// da §3, os leitores diretos do acervo e do catálogo, o backup "tudo"). Subiu, desceu ou apareceu um arquivo: reprova e obriga a
// olhar — uma leitura nova que esqueça a empresa não aparece aqui; ela é pega pela trava do leitor direto
// (src/lib/empresa/leitor-direto.test.ts), que varre toda tabela com `empresa_id`.
const DA_EMPRESA_F70: Record<string, { usos: number; motivo: string }> = {
  'src/app/(app)/ativos/[id]/page.tsx': { usos: 1, motivo: 'a ficha: o título (generateMetadata) lê o patrimônio só na escolhida (§3)' },
  'src/app/(app)/dev/acoes-export.ts': { usos: 1, motivo: 'o export da auditoria recorta os eventos pela escolhida' },
  'src/lib/actions/colaboradores.ts': { usos: 2, motivo: 'criarColaboradorInline: o homônimo por nome_chave é o da empresa de quem cria; buscarSaldoDoColaborador: a pessoa é da escolhida antes do saldo (revisão, achado 3)' },
  'src/lib/actions/itens.ts': { usos: 2, motivo: 'criarItemInline (o homônimo do item) e a maior ordem do grupo, na empresa de quem cria' },
  'src/lib/actions/relatorios.ts': { usos: 1, motivo: 'lerUltimaVersao: a versão vigente é a da empresa do relatório' },
  'src/lib/actions/tipos-item.ts': { usos: 2, motivo: 'criarTipoItem: o homônimo do slug e a maior ordem, na empresa de quem cria' },
  'src/lib/empresa/contexto.ts': { usos: 1, motivo: 'lerUnidadesDaEmpresa: as unidades (ativas e desativadas) da escolhida — a fonte única do recorte' },
  'src/lib/queries/ativos.ts': { usos: 6, motivo: 'a lista paginada, as buscas, o combobox, o "colar lista", a duplicata e o detalhe — da escolhida (§2.6, §3)' },
  'src/lib/queries/colaboradores.ts': { usos: 6, motivo: 'os leitores por nome, o campo, o já-cadastrado, o histórico, a lista admin e o saldo — da empresa pedida' },
  'src/lib/queries/compras.ts': { usos: 6, motivo: 'a duplicação de compra e as sugestões de marca/modelo/fornecedor — da escolhida' },
  'src/lib/queries/conflitos.ts': { usos: 5, motivo: 'a mesa de conflitos: as cinco leituras do backup em arquivo (acervoDosAtivos), com a empresa da mesa OBRIGATÓRIA (revisão, achado 1)' },
  'src/lib/queries/dev-destrutivo.ts': { usos: 13, motivo: 'a Zona destrutiva: as buscas, a ficha, a movimentação, os itens e o backup do "tudo" — da escolhida' },
  'src/lib/queries/dev.ts': { usos: 1, motivo: 'o diagnóstico: 7 contagens pela escolhida (profiles continua do sistema)' },
  'src/lib/queries/eventos-admin.ts': { usos: 1, motivo: 'a auditoria: os eventos da escolhida' },
  'src/lib/queries/filiais.ts': { usos: 1, motivo: 'listarFiliais: as ativas da escolhida' },
  'src/lib/queries/gerados.ts': { usos: 5, motivo: 'a lista, o detalhe, a versão mais nova e os vizinhos — pela empresa do PRÓPRIO gerado onde a §2.6 manda' },
  'src/lib/queries/import-logs.ts': { usos: 1, motivo: 'a lista de logs do import da escolhida' },
  'src/lib/queries/itens.ts': { usos: 6, motivo: 'o catálogo, o histórico, o saldo por filial e a conferência — da escolhida (§2.6)' },
  'src/lib/queries/kits.ts': { usos: 2, motivo: 'listarKitsAtivos e listarKitsAdmin' },
  'src/lib/actions/pendencias.ts': { usos: 2, motivo: 'a resolução de pendência de item: o catálogo (tipos e itens) da empresa da filial das pendências — o slug só é único dentro dela (revisão, achado 2)' },
  'src/lib/queries/motivos.ts': { usos: 1, motivo: 'listarMotivos (a movimentação)' },
  'src/lib/queries/movimentacoes.ts': { usos: 7, motivo: 'a lista paginada, o detalhe, a duplicação, a última movimentação, as sugestões e as duplicatas do dia — da escolhida' },
  'src/lib/queries/pendencias-detalhe.ts': { usos: 1, motivo: 'o detalhe da pendência de item' },
  'src/lib/queries/recorte-consulta.ts': { usos: 1, motivo: 'o `todas` da família "empresa_id" vira a igualdade (decisão 6)' },
  'src/lib/queries/relatorios/fonte-operador.ts': { usos: 16, motivo: 'a fonte do relatório com filialId nulo (o Consolidado): as nove leituras da tabela da §2.6 (estado atual, retornos, devoluções, série curta, período, lançamentos, observações, mínimos, estornados) e o slug da filial — da escolhida' },
  'src/lib/queries/relatorios/recorte-filiais.ts': { usos: 1, motivo: 'filiaisDoConsolidado: as unidades da escolhida' },
  'src/lib/queries/tipos-item.ts': { usos: 3, motivo: 'listarTiposItemAtivos, listarTiposItem e listarTiposItemAdmin' },
}

const FONTES_F70 = arquivosFonte(join(RAIZ, 'src'))
  .map((a) => relative(RAIZ, a).replaceAll('\\', '/'))
  .filter((a) => !(EXCECOES_TS as readonly string[]).includes(a))
const usosDe = (texto: string, re: RegExp) => (semComentarios(texto).replace(/^import[^\n]*\n/gm, '').match(re) ?? []).length

describe('F70 — o helper daEmpresa( contado por arquivo (decisão 10)', () => {
  it('cada arquivo usa o helper EXATAMENTE o número de vezes que a emenda declara, e nenhum outro o usa', () => {
    const achado: Record<string, number> = {}
    for (const a of FONTES_F70) {
      const n = usosDe(readFileSync(join(RAIZ, a), 'utf8'), /\bdaEmpresa\(/g)
      if (n > 0) achado[a] = n
    }
    const esperado = Object.fromEntries(Object.entries(DA_EMPRESA_F70).map(([a, { usos }]) => [a, usos]))
    expect(achado, 'daEmpresa( apareceu, sumiu ou mudou de quantidade num arquivo — é leitura nova do acervo? Declare aqui, com o motivo').toEqual(esperado)
  })

  it('o universo não é vazio e toda entrada tem motivo', () => {
    expect(Object.keys(DA_EMPRESA_F70).length).toBeGreaterThan(20)
    for (const [a, { motivo, usos }] of Object.entries(DA_EMPRESA_F70)) {
      expect(motivo.length, `${a} sem motivo`).toBeGreaterThan(10)
      expect(usos).toBeGreaterThan(0)
    }
  })

  it('o helper é o ÚNICO trecho que escreve o `.eq(\'empresa_id\'` à mão numa leitura de empresa da sessão', () => {
    // as três ocorrências à mão que sobram (os leitores de gestão da F69 e da F67C) estão na catraca do literal; o helper tem a dele
    const comEq = FONTES_F70.filter((a) => /\.eq\(\s*['"]empresa_id['"]/.test(semComentarios(readFileSync(join(RAIZ, a), 'utf8'))))
    expect(comEq.filter((a) => a === 'src/lib/empresa/igualdade.ts')).toEqual(['src/lib/empresa/igualdade.ts'])
  })

  it('empresaDoRegistro lê só três tabelas (ativos, movimentacoes, relatorios_gerados) e a coluna da empresa', () => {
    const fonte = readFileSync(join(RAIZ, REGISTRO_DE_OUTRA_EMPRESA), 'utf8')
    expect(/export type TabelaDeRegistro = ([^\n]+)/.exec(semComentarios(fonte))?.[1].trim()).toBe(
      "'ativos' | 'movimentacoes' | 'relatorios_gerados'",
    )
    expect(usosDe(fonte, /\.from\(/g), 'uma leitura só').toBe(1)
    expect(semComentarios(fonte)).toMatch(/\.select\('empresa_id'\)/)
  })

  it('urlBackup: o select do log traz empresa_id UMA vez em actions/importar.ts e UMA em queries/import-logs.ts', () => {
    for (const a of ['src/lib/actions/importar.ts', 'src/lib/queries/import-logs.ts']) {
      const dentro = leiturasDoAcervo(readFileSync(join(RAIZ, a), 'utf8'), a, ['import_logs']).leituras.filter(citaEmpresaId)
      expect(dentro, a).toHaveLength(1)
    }
  })

  it('os trechos novos da §5 (listarFiliais, filiaisDoConsolidado, recusarFilialInexistente, gerados.ts) pedem a empresa pelo helper, não pela coluna', () => {
    for (const a of ['src/lib/queries/filiais.ts', 'src/lib/queries/relatorios/recorte-filiais.ts', 'src/lib/queries/gerados.ts']) {
      const c = semComentarios(readFileSync(join(RAIZ, a), 'utf8'))
      expect(c, a).toMatch(/\bdaEmpresa\(/)
      expect(c, `${a}: escreveu a coluna à mão`).not.toMatch(/\.eq\(\s*['"]empresa_id['"]/)
    }
  })

  // SABOTAGEM — um leitor novo que escreve a coluna à mão aparece na catraca do literal; um que esquece a empresa, na trava do
  // leitor direto. Aqui a prova de que o contador enxerga o uso e ignora o comentário:
  it('o contador acusa um uso novo e ignora o comentário', () => {
    expect(usosDe("const q = daEmpresa(c.from('ativos').select('id'), e)", /\bdaEmpresa\(/g)).toBe(1)
    expect(usosDe("// daEmpresa(x, y)\nconst q = 1", /\bdaEmpresa\(/g)).toBe(0)
  })
})
