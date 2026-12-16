import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// O ROLLBACK DA F71 É COMPLETO, SÓ CATÁLOGO E ENCADEADO PRIMEIRO (F71 · os documentos alcançam o sistema).
//
// `supabase/rollback/F71-desfaz.sql` desfaz a migration 0248: derruba `versoes_visiveis_desde(uuid)`. A 0248 não criou
// coluna, policy nem linha — não há guarda de dado. Esta trava confere no DISCO que o arquivo derruba exatamente o que a
// 0248 cria, sem `cascade`, sem DDL dinâmica e sem escrever dado; que o rodapé da 0248 aponta o arquivo; que todo roteiro de
// rollback das fases anteriores roda ESTE arquivo ANTES de qualquer outro (imediatamente antes de todo F70C-desfaz); e que os
// que reconstroem a cadeia inteira reaplicam a 0248 logo depois da 0247. A metade de BANCO é `supabase/tests/f71_rollback.sql`
// (o ciclo aplicar → desfazer → reaplicar, a impressão do catálogo), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DESFAZ = ler('supabase', 'rollback', 'F71-desfaz.sql')
const M0248 = ler('supabase', 'migrations', '0248_versoes_por_empresa.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)

describe('o rollback da F71 (supabase/rollback/F71-desfaz.sql) é COMPLETO contra a migration', () => {
  it('a fase é a migration 0248 (a primeira a partir dela; as seguintes são de outras fases, como na F70C)', () => {
    const migs = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0248')
    expect(migs[0]).toBe('0248_versoes_por_empresa.sql')
  })

  it('o que a 0248 cria é exatamente o que o desfaz derruba (uma função, pela assinatura)', () => {
    const criadas = [...semComentario(M0248).matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.(\w+)\s*\(([^)]*)\)/gi)].map(
      (m) => `${m[1]}(${m[2]!.replace(/\bp_\w+\s+/g, '').trim()})`,
    )
    expect(criadas).toEqual(['versoes_visiveis_desde(uuid)'])
    const derrubadas = [...CODIGO.matchAll(/drop\s+function\s+if\s+exists\s+public\.(\w+)\(([^)]*)\)/gi)].map((m) => `${m[1]}(${m[2]})`)
    expect(derrubadas).toEqual(criadas)
    // nada além da função: sem coluna, tabela, policy, view
    expect(semComentario(M0248).toLowerCase()).not.toMatch(/\b(alter\s+table|create\s+table|create\s+policy|alter\s+policy|create\s+view|create\s+or\s+replace\s+view)\b/)
  })

  it('só catálogo: sem cascade, sem DDL dinâmica, sem escrita de dado, sem begin/commit', () => {
    const baixo = CODIGO.toLowerCase()
    expect(baixo).not.toMatch(/\bcascade\b/)
    expect(baixo).not.toMatch(/\bexecute\b/)
    expect(baixo).not.toMatch(/\b(insert\s+into|update\s+\w|delete\s+from|truncate|drop\s+table|drop\s+policy|alter\s+policy)\b/)
    expect(baixo).not.toMatch(/^\s*(begin|commit)\s*;/m)
    expect(baixo).toContain("set lock_timeout = '2s';")
    expect(baixo).toContain('reset lock_timeout;')
  })

  it('o rodapé da 0248 aponta o desfaz, com o mesmo comando', () => {
    expect(M0248).toMatch(/ROLLBACK \(supabase\/rollback\/F71-desfaz\.sql/)
    expect(M0248).toContain('--   drop function if exists public.versoes_visiveis_desde(uuid);')
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F71 primeiro (a cadeia inteira tem a F71 por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f(6\d|70)[a-z]?_rollback\.sql$/.test(f))
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 16 roteiros são os que o disco tem (os 13 f6x, o f70, o f70b e o f70c)', () => {
    expect(ROTEIROS).toHaveLength(16)
    for (const a of ['f70_rollback.sql', 'f70b_rollback.sql', 'f70c_rollback.sql']) expect(ROTEIROS).toContain(a)
  })

  it.each(ROTEIROS)('%s: todo F70C-desfaz é IMEDIATAMENTE precedido do F71-desfaz, e o primeiro rollback é o F71-desfaz', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const rollbacks = inclui.filter((x) => x.startsWith('rollback/'))
    const f70c = inclui.flatMap((x, i) => (x === 'rollback/F70C-desfaz' ? [i] : []))
    expect(f70c.length, `${arquivo}: não roda o F70C-desfaz`).toBeGreaterThan(0)
    for (const i of f70c) expect(inclui[i - 1], `${arquivo}: antes do F70C-desfaz (posição ${i})`).toBe('rollback/F71-desfaz')
    expect(rollbacks[0], `${arquivo}: o F71-desfaz não é o primeiro rollback`).toBe('rollback/F71-desfaz')
  })

  it('o f69b, o f70b e o f70c medem o seu universo SEM a F71: o F71-desfaz roda logo depois do begin, antes de qualquer outra inclusão', () => {
    for (const arquivo of ['f69b_rollback.sql', 'f70b_rollback.sql', 'f70c_rollback.sql']) {
      const sql = ler('supabase', 'tests', arquivo)
      const iBegin = sql.search(/^begin;$/m)
      const iTopo = sql.indexOf('\\ir ../rollback/F71-desfaz.sql', iBegin)
      expect(iBegin, arquivo).toBeGreaterThan(-1)
      expect(iTopo, arquivo).toBeGreaterThan(iBegin)
      // nada executável entre o begin e o F71-desfaz (a não ser o F72-desfaz, que o antecede: rollback-f72.test.ts)
      expect(semComentario(sql.slice(iBegin + 'begin;'.length, iTopo)).replace(/^\\ir \.\.\/rollback\/(?:F72B?|F73)-desfaz\.sql$/gm, '').trim(), arquivo).toBe('')
      expect(inclusoes(arquivo)[0], arquivo).toBe('rollback/F71-desfaz')
    }
  })

  it('os roteiros que reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam a 0248 logo depois da 0247 — e só eles', () => {
    const quem = ROTEIROS.filter((a) => inclusoes(a).includes('migrations/0248_versoes_por_empresa'))
    expect(quem).toEqual(['f68b_rollback.sql', 'f69_rollback.sql', 'f70_rollback.sql'])
    for (const arquivo of quem) {
      const inclui = inclusoes(arquivo)
      const i247 = inclui.lastIndexOf('migrations/0247_suporte_do_sistema')
      expect(i247, arquivo).toBeGreaterThan(-1)
      expect(inclui[i247 + 1], arquivo).toBe('migrations/0248_versoes_por_empresa')
      // a reaplicação da F70C (0242–0247) é sempre seguida da F71 nesses três
      expect(inclui.filter((x) => x === 'migrations/0247_suporte_do_sistema').length, arquivo).toBe(
        inclui.filter((x) => x === 'migrations/0248_versoes_por_empresa').length,
      )
    }
  })
})

describe('o ensaio f71_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f71_rollback.sql')

  it('roda o desfaz duas vezes, reaplica a 0248 uma vez e emite UMA linha FIM com rb0–rb5', () => {
    expect(sql.match(/^\\ir \.\.\/rollback\/F71-desfaz\.sql$/gm)).toHaveLength(2)
    expect(sql.split('\n').filter((l) => l === '\\ir ../migrations/0248_versoes_por_empresa.sql').length).toBe(1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f71_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 5; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // sem fixture: a 0248 não tem guarda de dado; nenhuma escrita em tabela no roteiro
    expect(semComentario(sql).toLowerCase()).not.toMatch(/\b(insert\s+into|update\s+public|delete\s+from)\b/)
  })
})
