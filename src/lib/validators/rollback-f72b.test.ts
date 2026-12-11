import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { comandosExecutados } from '../../../scripts/db/classificar-migration.mjs'

// O ROLLBACK DA F72B É COMPLETO, SÓ CATÁLOGO E ENCADEADO PRIMEIRO (F72B · os pisos de cargo saem, e o cargo sem empresa acaba).
//
// `supabase/rollback/F72B-desfaz.sql` recria `papel_atual()`, `e_admin()` e `pode_escrever()` (que a contração 0258 derruba) e
// devolve o piso de cargo às 24 policies de escrita e de /admin que os lotes 0254–0257 trocaram. Esta trava confere no DISCO:
//   · as três funções voltam com o corpo, a assinatura, o comentário e o EXECUTE da ÚLTIMA definição antes da 0254 (a 0225 e a
//     0072 — o texto, espaços colapsados), num par de lock_timeout próprio, seguidas do `notify pgrst`, ANTES de qualquer policy;
//   · exatamente as 24 `alter policy` dos quatro lotes, na ordem INVERSA dos lotes (0257 → 0254) e, dentro do lote, a inversa da
//     migration; cada lote entre `set lock_timeout = '2s';` e `reset lock_timeout;`; cada `alter policy` é a da migration com o
//     piso de volta em AND na frente de cada árvore — `(select public.e_admin())` nas de empresas_de_admin, `(select
//     public.pode_escrever())` nas de empresas_de_escrita — e mais nada;
//   · só catálogo: nada de begin/commit, drop, escrita de dado, execute, cascade, nem grant/revoke a service_role;
//   · todo roteiro de rollback das fases anteriores roda ESTE arquivo IMEDIATAMENTE antes de cada F72-desfaz (e ele é o primeiro
//     rollback de todos); o f72_rollback mede o seu universo sem a F72B (ele logo depois do begin); os roteiros que reconstroem a
//     cadeia inteira (f68b, f69 e f70) reaplicam 0254–0258 em ordem logo depois da 0253 — e só eles;
//   · o TEXTO das migrations 0254–0258 (a classe, o par de lock, a forma do conjunto, a contração sem `if exists`/`cascade`).
// A metade de BANCO é `supabase/tests/f72b_rollback.sql` (o ciclo desfazer → reaplicar, a impressão do catálogo), no CI; a prova
// byte a byte contra o banco de antes da 0254 é da mesa PGlite (docs/f72b-evidencias/C-mesa/desfaz-impressao.txt).

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DIR_MIGRATIONS = join(RAIZ, 'supabase', 'migrations')
const DESFAZ = ler('supabase', 'rollback', 'F72B-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)
const colapsa = (s: string) => s.replace(/\s+/g, ' ').trim()

const LOTES = [
  '0254_piso_de_cargo_revogado_vocabulario_i',
  '0255_piso_de_cargo_revogado_vocabulario_ii',
  '0256_piso_de_cargo_revogado_registros_e_vinculos',
  '0257_piso_de_cargo_revogado_cadastros_e_movimento',
]
const CONTRACAO = '0258_contracao_cargo_sem_empresa'
const FUNCOES = ['papel_atual', 'e_admin', 'pode_escrever'] as const

type Comando = { bruto: string; mascarado: string }
const comandos = (sql: string): Comando[] => comandosExecutados(sql) as Comando[]

// `alter policy "<nome>" on public.<tabela> <resto>` → { chave: '<tabela>|<nome>', resto }
const ALTER = /^alter policy "([^"]+)" on public\.(\w+)\s+([\s\S]*)$/
const alteracoes = (sql: string) =>
  comandos(sql)
    .map((c) => ALTER.exec(c.bruto.trim()))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ chave: `${m[2]}|${m[1]}`, resto: colapsa(m[3]!.replace(/;\s*$/, '')) }))
const DAS_MIGRATIONS = LOTES.map((m) => alteracoes(ler('supabase', 'migrations', `${m}.sql`)))

// a ÚLTIMA definição (create function / comment on function) de uma função sem argumento, nas migrations ANTES da 0254
function ultimaAntesDa0254(re: RegExp): { arquivo: string; texto: string } {
  let achado: { arquivo: string; texto: string } | null = null
  for (const f of readdirSync(DIR_MIGRATIONS).filter((x) => /^\d{4}_.*\.sql$/.test(x) && x < '0254').sort()) {
    for (const c of comandos(ler('supabase', 'migrations', f))) if (re.test(c.mascarado)) achado = { arquivo: f, texto: colapsa(c.bruto) }
  }
  if (!achado) throw new Error(`nenhuma migration antes da 0254 casa ${re}`)
  return achado
}
const criaRe = (fn: string) => new RegExp(String.raw`^\s*create\s+(or\s+replace\s+)?function\s+public\.${fn}\s*\(\s*\)`, 'i')
const comentaRe = (fn: string) => new RegExp(String.raw`^\s*comment\s+on\s+function\s+public\.${fn}\s*\(\s*\)`, 'i')
const doDesfaz = (re: RegExp) => comandos(DESFAZ).filter((c) => re.test(c.mascarado)).map((c) => colapsa(c.bruto))

describe('o rollback da F72B (supabase/rollback/F72B-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as migrations 0254–0258 (as cinco primeiras a partir da 0254)', () => {
    const migs = readdirSync(DIR_MIGRATIONS).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0254')
    expect(migs.slice(0, 5).map((f) => f.replace(/\.sql$/, ''))).toEqual([...LOTES, CONTRACAO])
  })

  it.each(FUNCOES)('recria %s() com o corpo e o comentário da última definição antes da 0254, e o EXECUTE de antes', (fn) => {
    const cria = doDesfaz(criaRe(fn))
    expect(cria, `${fn}: um create`).toHaveLength(1)
    expect(cria[0]).toMatch(/^create or replace function /)
    const antes = ultimaAntesDa0254(criaRe(fn))
    expect(cria[0]!.replace(/^create or replace function /, ''), `${fn} ≠ ${antes.arquivo}`).toBe(
      antes.texto.replace(/^create (or replace )?function /i, ''),
    )
    const comenta = doDesfaz(comentaRe(fn))
    expect(comenta, `${fn}: um comment`).toHaveLength(1)
    expect(comenta[0]).toBe(ultimaAntesDa0254(comentaRe(fn)).texto)
    // o EXECUTE: fora de PUBLIC e de anon, para authenticated — e nada sobre service_role (no CI ele não existe; nos bancos
    // vivos vem do privilégio padrão do esquema, como na criação original: memória service-role-execute-vem-do-default-acl)
    expect(CODIGO).toContain(`revoke all on function public.${fn}() from public, anon;`)
    expect(CODIGO).toContain(`grant execute on function public.${fn}() to authenticated;`)
  })

  it('as três vêm num par de lock próprio, na ordem papel_atual → e_admin → pode_escrever, seguidas do notify, ANTES de qualquer policy', () => {
    const iPapel = CODIGO.indexOf('create or replace function public.papel_atual()')
    const iAdmin = CODIGO.indexOf('create or replace function public.e_admin()')
    const iEscrever = CODIGO.indexOf('create or replace function public.pode_escrever()')
    const iNotify = CODIGO.indexOf("notify pgrst, 'reload schema';")
    const iPolicy = CODIGO.indexOf('alter policy')
    expect(CODIGO.indexOf("set lock_timeout = '2s';")).toBeLessThan(iPapel)
    expect(iPapel).toBeLessThan(iAdmin)
    expect(iAdmin).toBeLessThan(iEscrever)
    const iReset = CODIGO.indexOf('reset lock_timeout;')
    expect(iEscrever).toBeLessThan(iReset)
    expect(iReset).toBeLessThan(iNotify)
    expect(iNotify).toBeLessThan(iPolicy)
    expect(CODIGO.match(/notify pgrst, 'reload schema';/g)).toHaveLength(1)
  })

  it('o desfaz tem exatamente 24 `alter policy`, as 24 das migrations (sem repetir)', () => {
    const todas = DAS_MIGRATIONS.flat().map((a) => a.chave)
    expect(todas).toHaveLength(24)
    expect(new Set(todas).size).toBe(24)
    const doDesfaz = alteracoes(DESFAZ).map((a) => a.chave)
    expect(doDesfaz).toHaveLength(24)
    expect([...doDesfaz].sort()).toEqual([...todas].sort())
    expect([...CODIGO.matchAll(/\balter\s+policy\b/gi)]).toHaveLength(24)
  })

  it('ordem INVERSA dos lotes (0257 → 0254) e, dentro de cada lote, a inversa da migration', () => {
    const esperado = [...DAS_MIGRATIONS].reverse().flatMap((lote) => [...lote].reverse().map((a) => a.chave))
    expect(alteracoes(DESFAZ).map((a) => a.chave)).toEqual(esperado)
  })

  it("cada lote fica entre `set lock_timeout = '2s';` e `reset lock_timeout;` (as funções num par, os quatro lotes nos seus)", () => {
    const pares = [...CODIGO.matchAll(/set lock_timeout = '2s';([\s\S]*?)reset lock_timeout;/g)].map((m) => m[1]!)
    expect(pares).toHaveLength(5)
    expect(alteracoes(pares[0]!)).toEqual([])
    expect(pares.slice(1).map((p) => alteracoes(p).map((a) => a.chave))).toEqual(
      [...DAS_MIGRATIONS].reverse().map((lote) => [...lote].reverse().map((a) => a.chave)),
    )
    expect([...CODIGO.matchAll(/^set lock_timeout/gm)]).toHaveLength(5)
    expect([...CODIGO.matchAll(/reset lock_timeout;/g)]).toHaveLength(5)
    // fora dos pares não sobra nenhum `alter policy` nem `create function`
    const fora = CODIGO.replace(/set lock_timeout = '2s';[\s\S]*?reset lock_timeout;/g, '')
    expect(fora).not.toMatch(/alter\s+policy|create\s+or\s+replace\s+function/i)
  })

  it('cada `alter policy` é a da migration com o piso de volta em AND na frente de CADA árvore, e mais nada', () => {
    const daMigration = new Map(DAS_MIGRATIONS.flat().map((a) => [a.chave, a.resto]))
    for (const a of alteracoes(DESFAZ)) {
      const m = daMigration.get(a.chave)!
      const piso = /empresas_de_escrita/.test(m) ? '(select public.pode_escrever()) and ' : '(select public.e_admin()) and '
      expect(m, a.chave).not.toMatch(/\b(e_admin|pode_escrever|papel_atual)\s*\(/)
      // devolver o piso = inserir o texto logo depois de `using (` / `with check (`
      const comPiso = m.replace(/\b(using|with check) \(/g, `$1 (${piso}`)
      expect(a.resto, a.chave).toBe(comPiso)
      const arvores = (m.match(/\b(using|with check) \(/g) ?? []).length
      expect(a.resto.split(piso).length - 1, `${a.chave}: um piso por árvore`).toBe(arvores)
    }
  })

  it('só catálogo: nenhum begin/commit/drop/delete/update/insert/truncate/execute/cascade, e nada sobre service_role', () => {
    const baixo = CODIGO.toLowerCase()
    expect(baixo).not.toMatch(/^\s*(begin|commit|rollback|savepoint)\b/m)
    expect(baixo).not.toMatch(/\b(drop|delete\s+from|update\s+\w+\s+set|insert\s+into|truncate|cascade|service_role)\b/)
    expect(baixo).not.toMatch(/^\s*execute\b/m)
    // todo comando executado é um destes
    const lista = comandos(DESFAZ).map((c) => colapsa(c.bruto))
    expect(lista).toHaveLength(3 * 4 + 24 + 10 + 1)
    for (const c of lista)
      expect(c, c).toMatch(
        /^(create or replace function public\.(papel_atual|e_admin|pode_escrever)\(\) |comment on function public\.(papel_atual|e_admin|pode_escrever)\(\) is |revoke all on function public\.(papel_atual|e_admin|pode_escrever)\(\) from public, anon$|grant execute on function public\.(papel_atual|e_admin|pode_escrever)\(\) to authenticated$|alter policy |set lock_timeout = '2s'$|reset lock_timeout$|notify pgrst, 'reload schema'$)/,
      )
  })
})

describe('os roteiros de rollback rodam o da F72B primeiro (a cadeia inteira tem a F72B por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f(6\d|70|71|72)[a-z]?_rollback\.sql$/.test(f) && f !== 'f72b_rollback.sql')
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!F73-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 18 roteiros são os que o disco tem (os 13 f6x, o f70, o f70b, o f70c, o f71 e o f72)', () => {
    expect(ROTEIROS).toHaveLength(18)
    for (const a of ['f70_rollback.sql', 'f70b_rollback.sql', 'f70c_rollback.sql', 'f71_rollback.sql', 'f72_rollback.sql'])
      expect(ROTEIROS).toContain(a)
  })

  it.each(ROTEIROS)('%s: todo F72-desfaz é IMEDIATAMENTE precedido do F72B-desfaz, e o primeiro rollback é o F72B-desfaz', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const rollbacks = inclui.filter((x) => x.startsWith('rollback/'))
    const f72 = inclui.flatMap((x, i) => (x === 'rollback/F72-desfaz' ? [i] : []))
    expect(f72.length, `${arquivo}: não roda o F72-desfaz`).toBeGreaterThan(0)
    for (const i of f72) expect(inclui[i - 1], `${arquivo}: antes do F72-desfaz (posição ${i})`).toBe('rollback/F72B-desfaz')
    expect(rollbacks[0], `${arquivo}: o F72B-desfaz não é o primeiro rollback`).toBe('rollback/F72B-desfaz')
    // e a cada F72B-desfaz segue o F72-desfaz (salvo o topo do f72_rollback, que mede o seu universo sem a F72B)
    const f72b = inclui.flatMap((x, i) => (x === 'rollback/F72B-desfaz' ? [i] : []))
    for (const i of f72b)
      if (!(arquivo === 'f72_rollback.sql' && i === f72b[0]))
        expect(inclui[i + 1], `${arquivo}: depois do F72B-desfaz (posição ${i})`).toBe('rollback/F72-desfaz')
  })

  it('o f72_rollback mede o seu universo SEM a F72B: o F72B-desfaz roda logo depois do begin, antes de qualquer outra inclusão', () => {
    const sql = ler('supabase', 'tests', 'f72_rollback.sql')
    const iBegin = sql.search(/^begin;$/m)
    const iTopo = sql.indexOf('\\ir ../rollback/F72B-desfaz.sql', iBegin)
    expect(iBegin).toBeGreaterThan(-1)
    expect(iTopo).toBeGreaterThan(iBegin)
    // F73 (11/12/2026): a não ser o F73-desfaz, que o antecede (rollback-f73.test.ts)
    expect(semComentario(sql.slice(iBegin + 'begin;'.length, iTopo)).replace(/^\\ir \.\.\/rollback\/F73-desfaz\.sql$/m, '').trim()).toBe('')
    expect(inclusoes('f72_rollback.sql')[0]).toBe('rollback/F72B-desfaz')
    // e ele não reaplica a F72B
    expect(inclusoes('f72_rollback.sql').some((x) => /^migrations\/025[4-8]_/.test(x))).toBe(false)
  })

  it('os roteiros que reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam 0254–0258, em ordem, logo depois da 0253 — e só eles', () => {
    const quem = ROTEIROS.filter((a) => inclusoes(a).includes(`migrations/${LOTES[0]}`))
    expect(quem).toEqual(['f68b_rollback.sql', 'f69_rollback.sql', 'f70_rollback.sql'])
    const fase = [...LOTES, CONTRACAO].map((m) => `migrations/${m}`)
    for (const arquivo of quem) {
      const inclui = inclusoes(arquivo)
      const i253 = inclui.lastIndexOf('migrations/0253_piso_revogado_movimento_do_acervo')
      expect(i253, arquivo).toBeGreaterThan(-1)
      expect(inclui.slice(i253 + 1, i253 + 6), arquivo).toEqual(fase)
      for (const m of fase)
        expect(inclui.filter((x) => x === m).length, `${arquivo}: ${m}`).toBe(
          inclui.filter((x) => x === 'migrations/0253_piso_revogado_movimento_do_acervo').length,
        )
    }
  })
})

describe('o ensaio f72b_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f72b_rollback.sql')
  const linhas = sql.split('\n')

  it('roda o F72B-desfaz quatro vezes e o F72-desfaz uma (no fim), reaplica 0254/0255 duas vezes e 0256–0258 uma, e emite UMA linha FIM com rb0–rb6', () => {
    expect(linhas.filter((l) => l === '\\ir ../rollback/F72B-desfaz.sql')).toHaveLength(4)
    expect(linhas.filter((l) => l === '\\ir ../rollback/F72-desfaz.sql')).toHaveLength(1)
    expect(sql.lastIndexOf('\\ir ../rollback/F72-desfaz.sql')).toBeGreaterThan(sql.lastIndexOf('\\ir ../rollback/F72B-desfaz.sql'))
    for (const m of [...LOTES, CONTRACAO])
      expect(linhas.filter((l) => l === `\\ir ../migrations/${m}.sql`).length, m).toBe(m.startsWith('0254') || m.startsWith('0255') ? 2 : 1)
    expect(linhas.filter((l) => l.includes("'FIM f72b_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 6; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // sem fixture: nenhuma escrita em tabela no roteiro
    expect(semComentario(sql).toLowerCase()).not.toMatch(/\b(insert\s+into|update\s+public|delete\s+from)\b/)
  })

  it('as 24 do ensaio são as 24 das migrations, com o comando e o conjunto de cada uma', () => {
    const alvo = sql.slice(sql.indexOf('f72b_alvo()'), sql.indexOf('as v (tabela, politica, comando, conjunto, piso)'))
    const doEnsaio = [...alvo.matchAll(/\('(\w+)', '([^']+)', '(\w+)', '(\w+)', '(\w+)'\)/g)].map((m) => ({
      chave: `${m[1]}|${m[2]}`,
      conjunto: m[4]!,
      piso: m[5]!,
    }))
    expect(doEnsaio).toHaveLength(24)
    const daMigration = new Map(DAS_MIGRATIONS.flat().map((a) => [a.chave, a.resto]))
    expect([...doEnsaio.map((e) => e.chave)].sort()).toEqual([...daMigration.keys()].sort())
    for (const e of doEnsaio) {
      expect(daMigration.get(e.chave), e.chave).toContain(`select public.${e.conjunto}()`)
      expect(e.piso, e.chave).toBe(e.conjunto === 'empresas_de_escrita' ? 'pode_escrever' : 'e_admin')
    }
  })
})

// O TEXTO das migrations da fase no disco: os quatro lotes só trocam a expressão das policies, na forma do conjunto; a contração
// derruba as três, por nome, sem `if exists` e sem `cascade` (a ordem de serviço proíbe os dois).
describe('as migrations 0254–0258 (o texto no disco)', () => {
  const ADMIN = 'empresa_id = any (array (select public.empresas_de_admin()))'
  const ESCRITA = 'empresa_id = any (array (select public.empresas_de_escrita()))'
  const PAR = '(empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)'

  for (const m of LOTES) {
    const sql = ler('supabase', 'migrations', `${m}.sql`)
    const codigo = semComentario(sql)
    it(`${m}: ADITIVA, um par de lock_timeout, sem begin/commit, só alter policy na forma do conjunto`, () => {
      expect(sql.match(/^-- classe: ADITIVA\b/gm), 'a classe no cabeçalho').toHaveLength(1)
      expect(codigo.match(/^set lock_timeout = '2s';$/gm)).toHaveLength(1)
      expect(codigo.match(/^reset lock_timeout;$/gm)).toHaveLength(1)
      expect(codigo).not.toMatch(/\b(begin|commit|rollback)\s*;/i)
      expect(codigo).not.toMatch(/\b(create|drop|grant|revoke|insert|update|delete|truncate|comment)\b/i)
      // fronteira de palavra: `e_admin(` sem ela casaria dentro de `empresas_de_admin(`, a forma de hoje
      expect(codigo).not.toMatch(/\b(e_admin|pode_escrever)\s*\(|papel_atual/i)
      const altera = alteracoes(sql)
      expect(altera.length).toBeGreaterThanOrEqual(4)
      expect(comandos(sql)).toHaveLength(altera.length + 2)
      for (const a of altera) {
        const arvores = [...a.resto.matchAll(/\b(using|with check) \(([\s\S]*?)\)(?= with check \(|$)/g)].map((x) => x[2]!)
        expect(arvores.length, a.chave).toBeGreaterThan(0)
        for (const t of arvores) {
          if (a.chave === 'pendencias_item|pendencias_item admin reabre')
            expect([`${ADMIN} and ${PAR} and status = 'resolvida'`, `${ADMIN} and ${PAR} and status = 'aberta'`], a.chave).toContain(t)
          else expect([ADMIN, ESCRITA], a.chave).toContain(t)
        }
      }
      expect(sql).toMatch(/ROLLBACK/)
      expect(sql).toMatch(/F72B-desfaz\.sql/)
    })
  }

  it(`${CONTRACAO}: derruba as três por nome, na ordem e_admin → pode_escrever → papel_atual, sem if exists/cascade, com lock e notify`, () => {
    const sql = ler('supabase', 'migrations', `${CONTRACAO}.sql`)
    expect(sql.match(/^-- classe: ADITIVA\b/gm), 'a classe no cabeçalho').toHaveLength(1)
    const lista = comandos(sql).map((c) => colapsa(c.bruto))
    // (o lexer devolve cada comando sem o ponto e vírgula)
    expect(lista).toEqual([
      "set lock_timeout = '2s'",
      'drop function public.e_admin()',
      'drop function public.pode_escrever()',
      'drop function public.papel_atual()',
      "notify pgrst, 'reload schema'",
      'reset lock_timeout',
    ])
    expect(semComentario(sql)).not.toMatch(/\bif\s+exists\b|\bcascade\b/i)
    expect(sql).toMatch(/ROLLBACK/)
    expect(sql).toMatch(/F72B-desfaz\.sql/)
  })
})
