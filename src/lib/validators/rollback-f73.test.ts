import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { comandosExecutados } from '../../../scripts/db/classificar-migration.mjs'

// O ROLLBACK DA F73 É COMPLETO, SÓ CATÁLOGO (MAIS O BACKUP DOS DOIS REGISTROS) E ENCADEADO PRIMEIRO (F73 · a rede do piloto).
//
// `supabase/rollback/F73-desfaz.sql` desfaz as migrations 0259–0265. Esta trava confere no DISCO:
//   · toda função que a fase CRIA (create function, nas sete) sai por `drop function if exists` com a MESMA assinatura de
//     tipos, e as duas tabelas saem por `drop table if exists`, DEPOIS de as linhas delas irem para backups_migration;
//   · a única função que a fase RECRIA (checagens_integridade_resumo, 0265) volta com o texto da ÚLTIMA definição antes da
//     0259 (a 0229) — o create, o comment, o revoke e o grant —, espaços colapsados, ANTES de qualquer drop;
//   · só catálogo: nada de begin/commit, cascade, execute (DDL dinâmica), delete/update/truncate, storage; o único insert é
//     em public.backups_migration; um par de lock_timeout; um notify no fim; o bucket `snapshots` FICA (está escrito);
//   · todo roteiro de rollback das fases anteriores roda ESTE arquivo IMEDIATAMENTE antes de cada F72B-desfaz (e ele é o
//     primeiro rollback de todos); o f72b_rollback mede o seu universo sem a F73 (ele logo depois do begin); os roteiros que
//     reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam 0259–0265 em ordem logo depois da 0258 — e só eles.
// A metade de BANCO é `supabase/tests/f73_rollback.sql` (o ciclo desfazer → reaplicar, o intermediário, o backup), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DIR_MIGRATIONS = join(RAIZ, 'supabase', 'migrations')
const DESFAZ = ler('supabase', 'rollback', 'F73-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)
const colapsa = (s: string) => s.replace(/\s+/g, ' ').trim()

const FASE = [
  '0259_censo_da_empresa',
  '0260_bucket_snapshots',
  '0261_snapshot_e_hash_da_empresa',
  '0262_nascer_empresa',
  '0263_restaurar_e_remover_empresa',
  '0264_expurgo_de_retidos',
  '0265_resumo_de_integridade_por_empresa',
]
const RECRIADA = 'checagens_integridade_resumo'

type Comando = { bruto: string; mascarado: string }
const comandos = (sql: string): Comando[] => comandosExecutados(sql) as Comando[]

// os tipos de uma lista de parâmetros `p_x uuid, p_y text default …` → 'uuid, text'
function tipos(args: string): string {
  if (!args.trim()) return ''
  return args
    .split(',')
    .map((a) => colapsa(a).replace(/\s+default\s+.*$/i, ''))
    .map((a) => a.replace(/^(in\s+)?p_\w+\s+/i, ''))
    .join(', ')
}
const CRIA = /^\s*create\s+function\s+public\.(\w+)\s*\(([^)]*)\)/i
const criadas = FASE.flatMap((m) =>
  comandos(ler('supabase', 'migrations', `${m}.sql`))
    .map((c) => CRIA.exec(c.mascarado.replace(/\s+/g, ' ')))
    .filter((x): x is RegExpExecArray => x !== null)
    .map((x) => `${x[1]}(${tipos(x[2]!)})`),
)
const DROP = /^drop function if exists public\.(\w+)\(([^)]*)\)$/
const derrubadas = comandos(DESFAZ)
  .map((c) => DROP.exec(colapsa(c.bruto).replace(/;$/, '')))
  .filter((x): x is RegExpExecArray => x !== null)
  .map((x) => `${x[1]}(${x[2]})`)

function ultimaAntesDa0259(re: RegExp): string {
  let achado: string | null = null
  for (const f of readdirSync(DIR_MIGRATIONS).filter((x) => /^\d{4}_.*\.sql$/.test(x) && x < '0259').sort())
    for (const c of comandos(ler('supabase', 'migrations', f))) if (re.test(c.mascarado)) achado = colapsa(c.bruto)
  if (!achado) throw new Error(`nenhuma migration antes da 0259 casa ${re}`)
  return achado
}

describe('o rollback da F73 (supabase/rollback/F73-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as migrations 0259–0265 (as sete primeiras a partir da 0259)', () => {
    const migs = readdirSync(DIR_MIGRATIONS).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0259')
    expect(migs.slice(0, 7).map((f) => f.replace(/\.sql$/, ''))).toEqual(FASE)
  })

  it('toda função que a fase cria sai por drop function if exists com a mesma assinatura de tipos (vinte e uma), e nada mais sai', () => {
    expect(criadas).toHaveLength(21)
    expect(new Set(criadas).size).toBe(21)
    expect([...derrubadas].sort()).toEqual([...criadas].sort())
    expect(derrubadas.some((d) => d.startsWith(`${RECRIADA}(`))).toBe(false)
  })

  it('as duas tabelas saem por drop table if exists, depois do backup das linhas delas', () => {
    for (const t of ['snapshots_empresa', 'eventos_plataforma']) {
      const iDrop = CODIGO.indexOf(`drop table if exists public.${t};`)
      const iBackup = CODIGO.indexOf(`select '0259_censo_da_empresa.sql', 'public.${t}', `)
      expect(iDrop, t).toBeGreaterThan(-1)
      expect(iBackup, t).toBeGreaterThan(-1)
      expect(iBackup, t).toBeLessThan(iDrop)
      // o backup é idempotente: não duplica a linha já copiada
      expect(CODIGO).toContain(`where b.migration = '0259_censo_da_empresa.sql' and b.tabela = 'public.${t}'`)
      expect(CODIGO).toContain(`if to_regclass('public.${t}') is not null then`)
    }
    expect(CODIGO.match(/\bdrop\s+table\b/gi)).toHaveLength(2)
  })

  it(`${RECRIADA}() volta com o create, o comment, o revoke e o grant da 0229 (a última definição antes da 0259), antes de qualquer drop`, () => {
    const criaRe = new RegExp(String.raw`^\s*create\s+(or\s+replace\s+)?function\s+public\.${RECRIADA}\s*\(\s*\)`, 'i')
    const comentaRe = new RegExp(String.raw`^\s*comment\s+on\s+function\s+public\.${RECRIADA}\s*\(\s*\)`, 'i')
    const revogaRe = new RegExp(String.raw`^\s*revoke\s+all\s+on\s+function\s+public\.${RECRIADA}\s*\(\s*\)`, 'i')
    const concedeRe = new RegExp(String.raw`^\s*grant\s+execute\s+on\s+function\s+public\.${RECRIADA}\s*\(\s*\)`, 'i')
    for (const re of [criaRe, comentaRe, revogaRe, concedeRe]) {
      const doDesfaz = comandos(DESFAZ).filter((c) => re.test(c.mascarado)).map((c) => colapsa(c.bruto))
      expect(doDesfaz, String(re)).toHaveLength(1)
      expect(doDesfaz[0]!.replace(/^create or replace function /, 'create function '), String(re)).toBe(
        ultimaAntesDa0259(re).replace(/^create (or replace )?function /i, 'create function '),
      )
    }
    expect(CODIGO.indexOf(`create or replace function public.${RECRIADA}()`)).toBeLessThan(CODIGO.indexOf('drop function'))
  })

  it('só catálogo: nenhum begin/commit, cascade, execute, delete, update, truncate nem storage; o único insert é em backups_migration', () => {
    const baixo = CODIGO.toLowerCase()
    expect(baixo).not.toMatch(/^\s*(begin|commit|rollback|savepoint)\s*;/m)
    expect(baixo).not.toMatch(/\b(cascade|truncate|delete\s+from|update\s+\w+(\.\w+)?\s+set)\b/)
    expect(baixo).not.toMatch(/\bexecute\s+(format|'|\$|\w+\s*\()/)
    expect(baixo).not.toMatch(/\bstorage\./)
    expect([...baixo.matchAll(/\binsert\s+into\s+([\w.]+)/g)].map((m) => m[1])).toEqual([
      'public.backups_migration',
      'public.backups_migration',
    ])
    // um par de lock_timeout (abre antes de tudo, fecha antes do notify) e um notify no fim
    expect(CODIGO.match(/^set lock_timeout = '2s';$/gm)).toHaveLength(1)
    expect(CODIGO.match(/^reset lock_timeout;$/gm)).toHaveLength(1)
    expect(CODIGO.match(/notify pgrst, 'reload schema';/g)).toHaveLength(1)
    expect(CODIGO.indexOf("set lock_timeout = '2s';")).toBeLessThan(CODIGO.indexOf('create or replace function'))
    expect(CODIGO.indexOf('reset lock_timeout;')).toBeLessThan(CODIGO.indexOf("notify pgrst, 'reload schema';"))
    expect(CODIGO.trim().endsWith("notify pgrst, 'reload schema';")).toBe(true)
  })

  it('o bucket snapshots e os objetos dele FICAM — está escrito no cabeçalho, e nenhum comando os toca', () => {
    expect(DESFAZ).toMatch(/o bucket `snapshots` \(0260\) e os OBJETOS dele/)
    expect(CODIGO).not.toMatch(/snapshots'/)
  })
})

describe('os roteiros de rollback rodam o da F73 primeiro (a cadeia inteira tem a F73 por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f(6\d|7[0-2])[a-z]?_rollback\.sql$/.test(f))
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 19 roteiros são os que o disco tem (os 13 f6x, o f70, o f70b, o f70c, o f71, o f72 e o f72b)', () => {
    expect(ROTEIROS).toHaveLength(19)
    for (const a of ['f70_rollback.sql', 'f71_rollback.sql', 'f72_rollback.sql', 'f72b_rollback.sql']) expect(ROTEIROS).toContain(a)
  })

  it.each(ROTEIROS)('%s: o primeiro rollback é o F73-desfaz, e todo F72B-desfaz é IMEDIATAMENTE precedido dele (salvo no f72b)', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const rollbacks = inclui.filter((x) => x.startsWith('rollback/'))
    expect(rollbacks[0], `${arquivo}: o F73-desfaz não é o primeiro rollback`).toBe('rollback/F73-desfaz')
    if (arquivo === 'f72b_rollback.sql') return
    const f72b = inclui.flatMap((x, i) => (x === 'rollback/F72B-desfaz' ? [i] : []))
    expect(f72b.length, `${arquivo}: não roda o F72B-desfaz`).toBeGreaterThan(0)
    for (const i of f72b) expect(inclui[i - 1], `${arquivo}: antes do F72B-desfaz (posição ${i})`).toBe('rollback/F73-desfaz')
    // e a cada F73-desfaz segue o F72B-desfaz
    const f73 = inclui.flatMap((x, i) => (x === 'rollback/F73-desfaz' ? [i] : []))
    for (const i of f73) expect(inclui[i + 1], `${arquivo}: depois do F73-desfaz (posição ${i})`).toBe('rollback/F72B-desfaz')
  })

  it('o f72b_rollback mede o seu universo SEM a F73: o F73-desfaz roda logo depois do begin, antes de qualquer outra inclusão, uma vez', () => {
    const sql = ler('supabase', 'tests', 'f72b_rollback.sql')
    const iBegin = sql.search(/^begin;$/m)
    const iTopo = sql.indexOf('\\ir ../rollback/F73-desfaz.sql', iBegin)
    expect(iBegin).toBeGreaterThan(-1)
    expect(iTopo).toBeGreaterThan(iBegin)
    expect(semComentario(sql.slice(iBegin + 'begin;'.length, iTopo)).trim()).toBe('')
    expect(inclusoes('f72b_rollback.sql').filter((x) => x === 'rollback/F73-desfaz')).toHaveLength(1)
    expect(inclusoes('f72b_rollback.sql').some((x) => /^migrations\/02(59|6\d)_/.test(x))).toBe(false)
  })

  it('os roteiros que reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam 0259–0265, em ordem, logo depois da 0258 — e só eles', () => {
    const quem = ROTEIROS.filter((a) => inclusoes(a).includes(`migrations/${FASE[0]}`))
    expect(quem).toEqual(['f68b_rollback.sql', 'f69_rollback.sql', 'f70_rollback.sql'])
    for (const arquivo of quem) {
      const inclui = inclusoes(arquivo)
      const i258 = inclui.lastIndexOf('migrations/0258_contracao_cargo_sem_empresa')
      expect(i258, arquivo).toBeGreaterThan(-1)
      expect(inclui.slice(i258 + 1, i258 + 8), arquivo).toEqual(FASE.map((m) => `migrations/${m}`))
      for (const m of FASE) expect(inclui.filter((x) => x === `migrations/${m}`), `${arquivo}: ${m}`).toHaveLength(1)
    }
  })
})

describe('o ensaio f73_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f73_rollback.sql')
  const linhas = sql.split('\n')

  it('roda o F73-desfaz quatro vezes e o F72B-desfaz uma (no fim), reaplica 0259–0262 duas vezes e 0263–0265 uma, e emite UMA linha FIM com rb0–rb7', () => {
    expect(linhas.filter((l) => l === '\\ir ../rollback/F73-desfaz.sql')).toHaveLength(4)
    expect(linhas.filter((l) => l === '\\ir ../rollback/F72B-desfaz.sql')).toHaveLength(1)
    expect(sql.lastIndexOf('\\ir ../rollback/F72B-desfaz.sql')).toBeGreaterThan(sql.lastIndexOf('\\ir ../rollback/F73-desfaz.sql'))
    for (const m of FASE)
      expect(linhas.filter((l) => l === `\\ir ../migrations/${m}.sql`).length, m).toBe(m < '0263' ? 2 : 1)
    expect(linhas.filter((l) => l.includes("'FIM f73_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 7; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // a única fixture são as duas linhas dos registros da F73 (fictícias)
    const escritas = [...semComentario(sql).toLowerCase().matchAll(/\b(insert\s+into|update|delete\s+from)\s+([\w.]+)/g)].map((m) => m[2])
    expect(escritas).toEqual(['public.eventos_plataforma', 'public.snapshots_empresa'])
  })

  it('a lista das vinte e uma do ensaio é a das migrations', () => {
    const lista = sql.slice(sql.indexOf('f73_funcoes()'), sql.indexOf('$f$;', sql.indexOf('f73_funcoes()')))
    const doEnsaio = [...lista.matchAll(/'(\w+)'/g)].map((m) => m[1]!)
    expect([...doEnsaio].sort()).toEqual(criadas.map((c) => c.replace(/\(.*$/, '')).sort())
  })
})
