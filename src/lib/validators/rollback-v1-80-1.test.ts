import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// O ROLLBACK DA 0235 E DA 0236 (v1.80.1 · a mesa de conflitos resolve a empresa uma vez por unidade e os grupos uma vez).
//
// `supabase/rollback/v1.80.1-desfaz.sql` devolve `v_conflitos_filiais` ao corpo da 0191 com o MESMO `create or replace view`:
// as colunas das três são as mesmas (nome, ordem, tipo), então o replace basta e o oid, o relacl, o comentário e a view
// dependente (`v_conflitos_filiais_grupos`) ficam. Esta trava confere no DISCO que o comando do desfaz é o da 0191 byte a byte
// (normalizado CRLF→LF), que a 0235 só difere dele no CTE da empresa, que a 0236 só difere da 0235 no `materialized` de
// `grupos`, que nenhum toca dado e que os rodapés apontam este arquivo. A metade de BANCO é
// `supabase/tests/mesa_empresa_por_unidade.sql` (C6–C9: o desfaz devolve as mesmas linhas da entrega, a 0191 volta a chamar a
// função por ativo, o desfaz é idempotente e a reaplicação devolve a forma), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const M0191 = ler('supabase', 'migrations', '0191_mesa_por_empresa.sql')
const M0235 = ler('supabase', 'migrations', '0235_mesa_empresa_por_unidade.sql')
const M0236 = ler('supabase', 'migrations', '0236_mesa_grupos_materializados.sql')
const DESFAZ = ler('supabase', 'rollback', 'v1.80.1-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')

/** O comando `create or replace view public.v_conflitos_filiais … ;` inteiro (até o primeiro `;` de fim de linha). */
function comandoDaView(sql: string): string {
  const ini = sql.indexOf('create or replace view public.v_conflitos_filiais\n')
  expect(ini, 'o comando da view não foi achado').toBeGreaterThan(-1)
  const fim = sql.indexOf(';\n', ini)
  expect(fim).toBeGreaterThan(ini)
  return sql.slice(ini, fim + 1)
}

describe('o rollback da 0235 e da 0236 (supabase/rollback/v1.80.1-desfaz.sql)', () => {
  it('a 0235 e a 0236 são as últimas migrations e as únicas da entrega', () => {
    const migs = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f))
    // F70B (08/12/2026): a 0237–0240 vêm depois (rollback-f70b.test.ts); a v1.80.1 é a 0235 e a 0236
    expect(migs.filter((f) => f >= '0235' && f < '0237')).toEqual(['0235_mesa_empresa_por_unidade.sql', '0236_mesa_grupos_materializados.sql'])
  })

  it('o desfaz executa UM comando: o create or replace da 0191, byte a byte, entre o lock_timeout e o reset', () => {
    const codigo = semComentario(DESFAZ).trim()
    expect(codigo.startsWith("set lock_timeout = '2s';")).toBe(true)
    expect(codigo.endsWith('reset lock_timeout;')).toBe(true)
    const meio = codigo.slice("set lock_timeout = '2s';".length, -'reset lock_timeout;'.length).trim()
    expect(meio).toBe(comandoDaView(M0191).trim())
  })

  it('a 0235 só difere da 0191 no CTE que resolve a empresa (a unidade materializada, a junção por filial)', () => {
    const antes = comandoDaView(M0191)
    const depois = comandoDaView(M0235)
    // o resto do comando — de `grupos as (` ao fim — é o mesmo
    const resto = (s: string) => s.slice(s.indexOf('grupos as ('))
    expect(resto(depois)).toBe(resto(antes))
    expect(antes).toContain('public.empresa_da_filial(a.filial_id)')
    expect(depois).not.toContain('public.empresa_da_filial(a.filial_id)')
    expect(depois).toMatch(/with unidades as materialized \(\n\s+select\n\s+f\.id\s+as filial_id,\n\s+public\.empresa_da_filial\(f\.id\)\s+as empresa\n\s+from public\.filiais f\n\)/)
    expect(depois).toMatch(/join unidades u on u\.filial_id = a\.filial_id/)
  })

  it('a 0236 só difere da 0235 no materialized de grupos (o resto do comando, byte a byte)', () => {
    const a0235 = comandoDaView(M0235)
    const a0236 = comandoDaView(M0236)
    expect(a0235).toContain('\ngrupos as (\n')
    expect(a0236).toContain('\ngrupos as materialized (\n')
    expect(a0236.replace('\ngrupos as materialized (\n', '\ngrupos as (\n')).toBe(a0235)
  })

  it('nenhum dos dois toca dado, grant, policy ou outra view', () => {
    for (const [nome, sql] of [['0235', M0235], ['0236', M0236], ['desfaz', DESFAZ]] as const) {
      const codigo = semComentario(sql).toLowerCase()
      expect(codigo, nome).not.toMatch(/\b(insert\s+into|update\s+\w|delete\s+from|truncate|grant|revoke|alter\s+policy|create\s+policy|drop\s)/)
      expect(codigo.match(/create or replace view/g), nome).toHaveLength(1)
      expect(codigo, nome).not.toContain('v_conflitos_filiais_grupos')
    }
  })

  it('os rodapés da 0235 e da 0236 apontam o desfaz e declaram a classe ADITIVA', () => {
    for (const sql of [M0235, M0236]) {
      expect(sql).toMatch(/^-- classe: ADITIVA/m)
      expect(sql).toContain('ROLLBACK (supabase/rollback/v1.80.1-desfaz.sql')
    }
  })

  it('o roteiro de banco roda o desfaz e reaplica a 0235 e a 0236, nessa ordem', () => {
    const roteiro = ler('supabase', 'tests', 'mesa_empresa_por_unidade.sql')
    const iDesfaz = roteiro.indexOf('\\ir ../rollback/v1.80.1-desfaz.sql')
    const iReaplica = roteiro.indexOf('\\ir ../migrations/0235_mesa_empresa_por_unidade.sql')
    const iReaplica36 = roteiro.indexOf('\\ir ../migrations/0236_mesa_grupos_materializados.sql')
    expect(iDesfaz).toBeGreaterThan(-1)
    expect(iReaplica).toBeGreaterThan(iDesfaz)
    expect(iReaplica36).toBeGreaterThan(iReaplica)
  })
})

describe('os roteiros de rollback das fases rodam o desfaz da 0235 primeiro (a cadeia inteira tem a 0235 por cima)', () => {
  // Sem ele, quem desfaz até ANTES da F67C compararia a view da mesa no corpo da 0235 contra a impressão da cadeia antiga
  // (f67b/f67c medem o pg_get_viewdef de toda view de public). O F70-desfaz abre toda cadeia de rollback desses roteiros
  // (rollback-f70.test.ts); o desfaz da 0235 vem IMEDIATAMENTE antes de cada um. O f70_rollback.sql não desfaz nada antes
  // da 0191 nem mede corpo de view: fica de fora.
  const ROTEIROS = readdirSync(join(RAIZ, 'supabase', 'tests'))
    .filter((f) => /^f6\d[a-z]?_rollback\.sql$/.test(f))
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 13 roteiros são os que o disco tem', () => {
    expect(ROTEIROS).toHaveLength(13)
  })

  it.each(ROTEIROS)('%s: todo F70-desfaz é imediatamente precedido do v1.80.1-desfaz, e o v1.80.1-desfaz só aparece ali', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const f70 = inclui.flatMap((x, i) => (x === 'rollback/F70-desfaz' ? [i] : []))
    const v1801 = inclui.flatMap((x, i) => (x === 'rollback/v1.80.1-desfaz' ? [i] : []))
    expect(f70.length, `${arquivo}: não roda o F70-desfaz`).toBeGreaterThan(0)
    expect(v1801).toEqual(f70.map((i) => i - 1))
  })

  it.each(['f68b_rollback.sql', 'f69_rollback.sql'])('%s: reaplica a 0235 e a 0236 logo depois da 0234 (a cadeia inteira, contra o "antes")', (arquivo) => {
    const inclui = inclusoes(arquivo)
    const i234 = inclui.indexOf('migrations/0234_fila_pendencias_com_filial')
    expect(i234).toBeGreaterThan(-1)
    expect(inclui[i234 + 1]).toBe('migrations/0235_mesa_empresa_por_unidade')
    expect(inclui[i234 + 2]).toBe('migrations/0236_mesa_grupos_materializados')
  })
})
