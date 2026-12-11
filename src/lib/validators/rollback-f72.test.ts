import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// O ROLLBACK DA F72 É COMPLETO, SÓ CATÁLOGO E ENCADEADO PRIMEIRO (F72 · a revogação do piso de leitura).
//
// `supabase/rollback/F72-desfaz.sql` devolve o piso `papel_atual() is not null` às 19 policies de SELECT que as migrations
// 0249–0253 trocaram. Esta trava confere no DISCO que o arquivo tem exatamente as 19 `alter policy` das cinco migrations, na
// ordem INVERSA dos lotes (0253 → 0249) e, dentro do lote, a inversa da migration; que cada lote fica entre
// `set lock_timeout = '2s';` e `reset lock_timeout;`; que nada além de `alter policy` é executado (sem begin/commit, drop,
// create, escrita de dado); que todo roteiro de rollback das fases anteriores roda ESTE arquivo ANTES do F71-desfaz (e ele é o
// primeiro rollback de todos); e que os roteiros que reconstroem a cadeia reaplicam 0249–0253 em ordem logo depois da 0248.
// A metade de BANCO é `supabase/tests/f72_rollback.sql` (o ciclo desfazer → reaplicar, a impressão do catálogo), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DESFAZ = ler('supabase', 'rollback', 'F72-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)

const MIGRATIONS = [
  '0249_piso_revogado_vocabulario_do_import',
  '0250_piso_revogado_vocabulario_do_cadastro',
  '0251_piso_revogado_registros_e_vinculos',
  '0252_piso_revogado_cadastros_do_acervo',
  '0253_piso_revogado_movimento_do_acervo',
]
const ALTER = /^alter policy "([^"]+)" on public\.(\w+)/gm
const alteradas = (sql: string) => [...semComentario(sql).matchAll(ALTER)].map((m) => `${m[2]}|${m[1]}`)
const DAS_MIGRATIONS = MIGRATIONS.map((m) => alteradas(ler('supabase', 'migrations', `${m}.sql`)))

describe('o rollback da F72 (supabase/rollback/F72-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as migrations 0249–0253 (as cinco primeiras a partir da 0249)', () => {
    const migs = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0249')
    expect(migs.slice(0, 5).map((f) => f.replace(/\.sql$/, ''))).toEqual(MIGRATIONS)
  })

  it('o desfaz tem exatamente 19 `alter policy`, as 19 tabelas das migrations (sem repetir)', () => {
    const todas = DAS_MIGRATIONS.flat()
    expect(todas).toHaveLength(19)
    expect(new Set(todas).size).toBe(19)
    const doDesfaz = alteradas(DESFAZ)
    expect(doDesfaz).toHaveLength(19)
    expect([...doDesfaz].sort()).toEqual([...todas].sort())
    expect([...CODIGO.matchAll(/\balter\s+policy\b/gi)]).toHaveLength(19)
  })

  it('ordem INVERSA dos lotes (0253 → 0249) e, dentro de cada lote, a inversa da migration', () => {
    const esperado = [...DAS_MIGRATIONS].reverse().flatMap((lote) => [...lote].reverse())
    expect(alteradas(DESFAZ)).toEqual(esperado)
  })

  it("cada lote fica entre `set lock_timeout = '2s';` e `reset lock_timeout;` (cinco lotes, os mesmos tamanhos, sem lock solto)", () => {
    const lotes = [...CODIGO.matchAll(/set lock_timeout = '2s';([\s\S]*?)reset lock_timeout;/g)].map((m) => alteradas(m[1]!))
    expect(lotes).toHaveLength(5)
    expect(lotes).toEqual([...DAS_MIGRATIONS].reverse().map((lote) => [...lote].reverse()))
    expect([...CODIGO.matchAll(/^set lock_timeout/gm)]).toHaveLength(5)
    expect([...CODIGO.matchAll(/reset lock_timeout;/g)]).toHaveLength(5)
    // fora dos lotes não sobra nenhum `alter policy`
    expect(CODIGO.replace(/set lock_timeout = '2s';[\s\S]*?reset lock_timeout;/g, '')).not.toMatch(/alter\s+policy/i)
  })

  it('cada `alter policy` devolve o piso em AND com o recorte, e só o `using` (nome, comando e papéis não mudam)', () => {
    const blocos = [...CODIGO.matchAll(/alter policy "[^"]+" on public\.\w+\n([\s\S]*?);/g)].map((m) => m[1]!.replace(/\s+/g, ' ').trim())
    expect(blocos).toHaveLength(19)
    for (const b of blocos)
      expect(b).toBe('using ((select public.papel_atual()) is not null and empresa_id = any (array (select public.empresas_do_membro())))')
    expect(CODIGO.toLowerCase()).not.toMatch(/\bto\s+authenticated\b|\bwith\s+check\b|\bfor\s+select\b/)
  })

  it('só catálogo: nenhum begin/commit/drop/create/delete/update/insert/truncate/execute/cascade executado', () => {
    const baixo = CODIGO.toLowerCase()
    expect(baixo).not.toMatch(/^\s*(begin|commit|rollback|savepoint)\b/m)
    expect(baixo).not.toMatch(/\b(drop|create|delete\s+from|update\s+\w|insert\s+into|truncate|execute|cascade|grant|revoke)\b/)
    // todo comando é `alter policy`, `set lock_timeout` ou `reset lock_timeout`
    const comandos = CODIGO.split(';').map((c) => c.trim()).filter(Boolean)
    expect(comandos).toHaveLength(19 + 10)
    for (const c of comandos) expect(c, c).toMatch(/^(alter policy |set lock_timeout = '2s'$|reset lock_timeout$)/)
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F72 primeiro (a cadeia inteira tem a F72 por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f(6\d|70|71)[a-z]?_rollback\.sql$/.test(f))
    .sort()
  const inclusoes = (arquivo: string) =>
    // F72B (10/12/2026): o F72B-desfaz roda IMEDIATAMENTE antes de todo F72-desfaz (rollback-f72b.test.ts); esta trava mede a cadeia
    // SEM ele, como cada fase faz com as posteriores (o mesmo lookahead dos testes da F66 à F71)
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B|F73)-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 17 roteiros são os que o disco tem (os 13 f6x, o f70, o f70b, o f70c e o f71)', () => {
    expect(ROTEIROS).toHaveLength(17)
    for (const a of ['f70_rollback.sql', 'f70b_rollback.sql', 'f70c_rollback.sql', 'f71_rollback.sql']) expect(ROTEIROS).toContain(a)
  })

  it.each(ROTEIROS)('%s: todo F71-desfaz é IMEDIATAMENTE precedido do F72-desfaz, e o primeiro rollback é o F72-desfaz', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const rollbacks = inclui.filter((x) => x.startsWith('rollback/'))
    const f71 = inclui.flatMap((x, i) => (x === 'rollback/F71-desfaz' ? [i] : []))
    expect(f71.length, `${arquivo}: não roda o F71-desfaz`).toBeGreaterThan(0)
    for (const i of f71) expect(inclui[i - 1], `${arquivo}: antes do F71-desfaz (posição ${i})`).toBe('rollback/F72-desfaz')
    expect(rollbacks[0], `${arquivo}: o F72-desfaz não é o primeiro rollback`).toBe('rollback/F72-desfaz')
    // e a cada F72-desfaz segue o F71-desfaz (salvo o topo do f71_rollback, que mede o seu universo sem a F72)
    const f72 = inclui.flatMap((x, i) => (x === 'rollback/F72-desfaz' ? [i] : []))
    for (const i of f72) if (!(arquivo === 'f71_rollback.sql' && i === f72[0])) expect(inclui[i + 1], `${arquivo}: depois do F72-desfaz (posição ${i})`).toBe('rollback/F71-desfaz')
  })

  it('o f69b, o f70b, o f70c e o f71 medem o seu universo SEM a F72: o F72-desfaz roda logo depois do begin, antes de qualquer outra inclusão', () => {
    for (const arquivo of ['f69b_rollback.sql', 'f70b_rollback.sql', 'f70c_rollback.sql', 'f71_rollback.sql']) {
      const sql = ler('supabase', 'tests', arquivo)
      const iBegin = sql.search(/^begin;$/m)
      const iTopo = sql.indexOf('\\ir ../rollback/F72-desfaz.sql', iBegin)
      expect(iBegin, arquivo).toBeGreaterThan(-1)
      expect(iTopo, arquivo).toBeGreaterThan(iBegin)
      // nada executável entre o begin e o F72-desfaz, a não ser o F72B-desfaz, que o antecede (rollback-f72b.test.ts)
      expect(semComentario(sql.slice(iBegin + 'begin;'.length, iTopo)).replace(/^\\ir \.\.\/rollback\/(?:F72B|F73)-desfaz\.sql$/gm, '').trim(), arquivo).toBe('')
      expect(inclusoes(arquivo)[0], arquivo).toBe('rollback/F72-desfaz')
    }
  })

  it('os roteiros que reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam 0249–0253, em ordem, logo depois da 0248 — e só eles', () => {
    const quem = ROTEIROS.filter((a) => inclusoes(a).includes(`migrations/${MIGRATIONS[0]}`))
    expect(quem).toEqual(['f68b_rollback.sql', 'f69_rollback.sql', 'f70_rollback.sql'])
    for (const arquivo of quem) {
      const inclui = inclusoes(arquivo)
      const i248 = inclui.lastIndexOf('migrations/0248_versoes_por_empresa')
      expect(i248, arquivo).toBeGreaterThan(-1)
      expect(inclui.slice(i248 + 1, i248 + 6), arquivo).toEqual(MIGRATIONS.map((m) => `migrations/${m}`))
      for (const m of MIGRATIONS)
        expect(inclui.filter((x) => x === `migrations/${m}`).length, `${arquivo}: ${m}`).toBe(
          inclui.filter((x) => x === 'migrations/0248_versoes_por_empresa').length,
        )
    }
  })
})

describe('o ensaio f72_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f72_rollback.sql')

  it('existe, roda o F72-desfaz quatro vezes (o ciclo, de novo, e duas no estado intermediário), reaplica as cinco e emite UMA linha FIM com rb0–rb5', () => {
    expect(sql.match(/^\\ir \.\.\/rollback\/F72-desfaz\.sql$/gm)).toHaveLength(4)
    for (const m of MIGRATIONS) expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m}.sql`).length, m).toBe(m.startsWith('0249') || m.startsWith('0250') ? 2 : 1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f72_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 5; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // as formas exatas do catálogo
    expect(sql).toContain('(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))')
    expect(sql).toContain('((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro))))')
    // sem fixture: nenhuma escrita em tabela no roteiro
    expect(semComentario(sql).toLowerCase()).not.toMatch(/\b(insert\s+into|update\s+public|delete\s+from)\b/)
  })

  it('as 19 do ensaio são as 19 das migrations', () => {
    const alvo = sql.slice(sql.indexOf('f72_alvo()'), sql.indexOf('as v (tabela, politica)'))
    const tabelas = [...alvo.matchAll(/\('(\w+)', '([^']+)'\)/g)].map((m) => `${m[1]}|${m[2]}`)
    expect([...tabelas].sort()).toEqual([...DAS_MIGRATIONS.flat()].sort())
  })
})

// Revisão adversarial da F72 (10/12/2026, lente "migrations e rollback", achado baixo): o rollback era conferido contra as
// migrations, mas nenhuma trava de disco conferia o TEXTO delas. Cada uma das cinco: a classe ADITIVA no cabeçalho, UM par
// `set lock_timeout = '2s';` … `reset lock_timeout;` em volta de tudo, nada de `begin`/`commit`, só `alter policy … using`
// executado, e todo `using` exatamente o recorte — o piso não volta escrito de outro jeito numa migration da própria fase.
describe('as migrations 0249–0253 (o texto no disco)', () => {
  const RECORTE = 'using (empresa_id = any (array (select public.empresas_do_membro())));'
  for (const m of MIGRATIONS) {
    const sql = ler('supabase', 'migrations', `${m}.sql`)
    const codigo = semComentario(sql)
    it(`${m}: ADITIVA, um par de lock_timeout, sem begin/commit, só alter policy com o recorte`, () => {
      expect(sql.match(/^-- classe: ADITIVA\b/gm), 'a classe no cabeçalho').toHaveLength(1)
      expect(codigo.match(/^set lock_timeout = '2s';$/gm)).toHaveLength(1)
      expect(codigo.match(/^reset lock_timeout;$/gm)).toHaveLength(1)
      expect(codigo.indexOf("set lock_timeout = '2s';")).toBeLessThan(codigo.indexOf('alter policy'))
      expect(codigo.lastIndexOf('alter policy')).toBeLessThan(codigo.indexOf('reset lock_timeout;'))
      expect(codigo).not.toMatch(/\b(begin|commit|rollback)\s*;/i)
      expect(codigo).not.toMatch(/\b(create|drop|grant|revoke|insert|update|delete|truncate|comment)\b/i)
      expect(codigo).not.toMatch(/papel_atual/i)
      // cada comando é `alter policy "<nome>" on public.<tabela>` seguido do recorte, e nada mais
      const comandos = codigo
        .split(';')
        .map((c) => c.replace(/\s+/g, ' ').trim())
        .filter((c) => c.length > 0 && !/^(set lock_timeout = '2s'|reset lock_timeout)$/.test(c))
      expect(comandos.length).toBeGreaterThanOrEqual(3)
      for (const c of comandos) expect(`${c};`).toMatch(new RegExp(String.raw`^alter policy "[^"]+" on public\.\w+ ${RECORTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))
      // o rodapé com o ROLLBACK escrito
      expect(sql).toMatch(/ROLLBACK/)
    })
  }
})
