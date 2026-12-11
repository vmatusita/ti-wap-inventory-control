import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { definicoesDeFuncao } from '../../../scripts/db/corpo-vigente.mjs'

// O ROLLBACK DA F70 É COMPLETO E SÓ CATÁLOGO (F70 · a empresa da sessão, a metade de mesa).
//
// `supabase/rollback/F70-desfaz.sql` desfaz as migrations 0231–0234 na ordem INVERSA: derruba a fila e `v_pendencias` (a fila
// ANTES), recria as três views nas formas da 0052/0060/0006 com `security_invoker` (o `create or replace` do apply não tira
// coluna), derruba os cinco índices da 0232 e a função `contexto_da_sessao` da 0231. Esta trava confere no DISCO que nada
// ficou de fora (uma função, um índice ou uma view nova sem o desfazer correspondente reprova), que o arquivo é idempotente e
// não toca dado, e que todo roteiro de rollback das fases anteriores roda ESTE arquivo ANTES do F69B-1. A metade de BANCO é
// `supabase/tests/f70_rollback.sql` (a impressão de antes = a de depois da reaplicação, o relacl e as opções das views do
// MESMO banco, idempotência), no CI.

const RAIZ = process.cwd()
const PASTA = join(RAIZ, 'supabase', 'migrations')
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const DESFAZ = lf(readFileSync(join(RAIZ, 'supabase', 'rollback', 'F70-desfaz.sql'), 'utf8'))
const CODIGO = DESFAZ.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')
const DA_F70 = readdirSync(PASTA)
  .filter((f) => f.endsWith('.sql') && f >= '0231' && f < '0235')
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))

describe('o rollback da F70 (supabase/rollback/F70-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as quatro migrations 0231–0234', () => {
    expect(DA_F70.map((m) => m.arquivo.slice(0, 4))).toEqual(['0231', '0232', '0233', '0234'])
  })

  it('toda função que a fase CRIA tem o drop dela, com a assinatura exata e if exists', () => {
    const definidas = DA_F70.flatMap((m) => definicoesDeFuncao(m.sql)) as { nome: string; tipos: string[] }[]
    expect(definidas.map((d) => d.nome)).toEqual(['contexto_da_sessao'])
    for (const d of definidas) expect(CODIGO, d.nome).toContain(`drop function if exists public.${d.nome}(${d.tipos.join(', ')});`)
  })

  it('todo índice que a fase CRIA tem o drop dele, com if exists (e nenhum índice antigo cai)', () => {
    const criados = [...DA_F70.map((m) => m.sql).join('\n').matchAll(/^create index (\w+) on /gm)].map((m) => m[1]!)
    expect(criados).toHaveLength(5)
    for (const nome of criados) expect(CODIGO, nome).toContain(`drop index if exists public.${nome};`)
    const dropados = [...CODIGO.matchAll(/drop index if exists public\.(\w+);/g)].map((m) => m[1])
    expect(dropados.sort()).toEqual([...criados].sort())
  })

  it('as três views são DERRUBADAS e recriadas (o replace não tira coluna), a fila ANTES de v_pendencias, todas com security_invoker', () => {
    const iFila = CODIGO.indexOf('drop view if exists public.v_fila_pendencias;')
    const iPend = CODIGO.indexOf('drop view if exists public.v_pendencias;')
    const iEst = CODIGO.indexOf('drop view if exists public.v_estoque_atual;')
    expect(iFila).toBeGreaterThan(-1)
    expect(iPend).toBeGreaterThan(iFila)
    expect(iEst).toBeGreaterThan(-1)
    for (const v of ['v_pendencias', 'v_fila_pendencias', 'v_estoque_atual'])
      expect(CODIGO, v).toMatch(new RegExp(String.raw`create view public\.${v}\s+with \(security_invoker = true\) as`))
    // v_pendencias é recriada ANTES da fila (a fila lê dela)
    expect(CODIGO.indexOf('create view public.v_pendencias')).toBeLessThan(CODIGO.indexOf('create view public.v_fila_pendencias'))
    // nenhuma coluna filial_id na lista de colunas do que o arquivo recria (o join `a.filial_id` não é coluna de saída)
    expect(CODIGO.slice(CODIGO.indexOf('create view public.v_pendencias'))).not.toMatch(/f.id as filial_id|^s*a.filial_ids*$|v(pi)?.filial_id/m)
  })

  it('a v_estoque_atual volta byte a byte (as colunas) à da 0006 e as duas pendências à 0060/0052 (os comentários de antes, sem a nota da 0234)', () => {
    const m0006 = ler('supabase', 'migrations', '0006_views.sql')
    expect(m0006).toContain('select f.slug as filial, a.categoria, a.status, count(*) as total\nfrom public.ativos a\njoin public.filiais f on f.id = a.filial_id\ngroup by f.slug, a.categoria, a.status;')
    expect(DESFAZ).toContain('select f.slug as filial, a.categoria, a.status, count(*) as total\nfrom public.ativos a\njoin public.filiais f on f.id = a.filial_id\ngroup by f.slug, a.categoria, a.status;')
    const m0060 = ler('supabase', 'migrations', '0060_pendencias_desde_fuso.sql')
    const m0052 = ler('supabase', 'migrations', '0052_pendencias_item_leitura.sql')
    const comentario = (sql: string, v: string) => {
      const i = sql.indexOf(`comment on view public.${v} is\n`)
      return sql.slice(i, sql.indexOf(';\n', i) + 1)
    }
    expect(comentario(DESFAZ, 'v_pendencias')).toBe(comentario(m0060, 'v_pendencias'))
    expect(comentario(DESFAZ, 'v_fila_pendencias')).toBe(comentario(m0052, 'v_fila_pendencias'))
    expect(comentario(DESFAZ, 'v_pendencias')).not.toMatch(/0234/)
  })

  it('os grants condicionais seguem o pg_default_acl e nunca dão a mais (só papéis da API, só o que o padrão dá)', () => {
    expect(CODIGO).toMatch(/pg_default_acl/)
    expect(CODIGO).toMatch(/not has_table_privilege\(a\.grantee, v\.oid, a\.privilege_type\)/)
    expect(CODIGO).toMatch(/a\.grantee in \('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole\)/)
    expect(CODIGO).not.toMatch(/^grant /m)
  })

  it('é idempotente e NÃO toca dado: só drop/create de objeto, nenhum insert/update/delete/truncate', () => {
    expect(CODIGO).not.toMatch(/\b(insert\s+into|update\s+public|delete\s+from|truncate)\b/i)
    for (const l of CODIGO.split('\n').filter((x) => /^drop (function|index|view)/.test(x))) expect(l, l).toMatch(/if exists/)
    expect(CODIGO).toMatch(/set lock_timeout = '2s';/)
    expect(CODIGO).toMatch(/reset lock_timeout;/)
  })

  it('o rodapé de cada migration da fase aponta para este arquivo', () => {
    for (const m of DA_F70) expect(m.sql, m.arquivo).toMatch(/ROLLBACK \(supabase\/rollback\/F70-desfaz\.sql/)
  })

  it('o cabeçalho escreve a ORDEM entre app e banco: o revert do PR de código e o deploy ANTES deste arquivo', () => {
    expect(DESFAZ).toMatch(/PRIMEIRO o revert do PR de código e o deploy/)
    expect(DESFAZ).toMatch(/DEPOIS este arquivo/)
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F70 primeiro (a cadeia inteira tem a F70 por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES).filter((f) => /^f6\d[a-z]?_rollback\.sql$/.test(f)).sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/rollback\/(F(?!(?:72B?|73)-desfaz\.sql)\d\d[^\s]*)\.sql$/gm)]
      .map((m) => m[1]!)
      // F70B (08/12/2026): a F70B abre toda cadeia (rollback-f70b.test.ts confere); aqui só a ordem das demais
      // F70C (09/12/2026): e a F70C por cima da F70B (rollback-f70c.test.ts confere a dela)
      // F71 (09/12/2026): e a F71 por cima da F70C (rollback-f71.test.ts confere a dela)
      .filter((x) => x !== 'F70B-desfaz' && x !== 'F70C-desfaz' && x !== 'F71-desfaz')

  it('os 13 roteiros são os que o disco tem', () => {
    expect(ROTEIROS).toHaveLength(13)
  })

  it.each(ROTEIROS)('%s: o F70-desfaz é o primeiro rollback, e todo F69B-1 que abre uma cadeia (seguido do F69B-2) é imediatamente precedido dele', (arquivo) => {
    const inclui = inclusoes(arquivo)
    if (arquivo === 'f69b_rollback.sql') {
      // o ensaio da F69B isola a parte 1 com a F70 aplicada: o F70-desfaz só abre a cadeia FINAL (o encadeamento até a 0217)
      const i = inclui.indexOf('F70-desfaz')
      expect(i, `${arquivo}: não roda o F70-desfaz`).toBeGreaterThan(-1)
      expect(inclui[i + 1]).toBe('F69B-1-desfaz-contracao')
      expect(inclui[i + 2]).toBe('F69B-2-desfaz-expansao')
      expect(inclui[i + 3]).toBe('F69-desfaz')
      expect(inclui.filter((x) => x === 'F70-desfaz')).toHaveLength(1)
      return
    }
    expect(inclui[0], `${arquivo}: o F70-desfaz não é o primeiro rollback do roteiro`).toBe('F70-desfaz')
    for (let i = 0; i < inclui.length; i++) {
      if (inclui[i] === 'F69B-1-desfaz-contracao') expect(inclui[i - 1], `${arquivo}: o F69B-1 na posição ${i} sem o F70-desfaz antes`).toBe('F70-desfaz')
    }
    // o par contíguo F69B-1 → F69B-2 → F69-desfaz segue contíguo (rollback-f69b.test.ts), agora com o F70 na frente
    for (let i = 0; i < inclui.length; i++)
      if (inclui[i] === 'F70-desfaz') expect(inclui[i + 1], `${arquivo}: o F70-desfaz na posição ${i} não é seguido do F69B-1`).toBe('F69B-1-desfaz-contracao')
  })

  it.each(['f68b_rollback.sql', 'f69_rollback.sql'])('%s: reaplica 0231–0234 DEPOIS da 0230 (a cadeia inteira, byte a byte contra o "antes")', (arquivo) => {
    const sql = ler('supabase', 'tests', arquivo)
    const linhas = sql.split('\n').filter((l) => l.startsWith('\\ir ../migrations/'))
    const i230 = linhas.findIndex((l) => l.includes('0230_'))
    expect(i230).toBeGreaterThan(-1)
    expect(linhas.slice(i230 + 1, i230 + 5).map((l) => l.slice('\\ir ../migrations/'.length, '\\ir ../migrations/'.length + 4))).toEqual(['0231', '0232', '0233', '0234'])
  })
})

describe('o ensaio f70_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f70_rollback.sql')

  it('roda o arquivo duas vezes (uma e de novo), reaplica as quatro migrations e emite UMA linha FIM com rb0–rb7', () => {
    expect(sql.match(/^\\ir \.\.\/rollback\/F70-desfaz\.sql$/gm)).toHaveLength(2)
    // a 0231 aparece DUAS vezes: no começo (a cadeia nasce contraída; o roteiro parte do estado de antes da 0241) e na reaplicação
    for (const m of DA_F70)
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m.arquivo}`).length, m.arquivo).toBe(m.arquivo.startsWith('0231') ? 2 : 1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f70_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 7; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
  })

  it('a impressão cobre as views (colunas, reloptions e relacl) e o ensaio confere o catálogo do MESMO banco, não uma constante', () => {
    expect(sql).toMatch(/c\.relkind in \('r', 'p', 'v'\)/)
    expect(sql).toMatch(/c\.reloptions/)
    expect(sql).toMatch(/c\.relacl::text/)
    expect(sql).not.toMatch(/constant text := '[0-9a-f]{32}'/)
  })
})
