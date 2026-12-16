import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'
import { CENSO_DA_EMPRESA, NAO_INCLUIDO_NO_SNAPSHOT, tabelasDoSnapshot } from './censo'

// =============================================================================
// A FONTE ÚNICA DO CENSO DA EMPRESA (F73 · Frente B · PLAN-F73 D1)
// =============================================================================
// O snapshot, a restauração, a remoção e o hash por empresa percorrem a MESMA lista de tabelas. Ela existe em dois
// lugares — o literal SQL de `public.censo_da_empresa()` (as funções do banco) e `CENSO_DA_EMPRESA` (o gerador do
// snapshot no servidor e o restaurador) — e esta suíte exige que as duas sejam IGUAIS e iguais ao que o esquema tem:
//
//   1. o TS = o literal da função vigente (a ordem, o nome e o `no_snapshot` de cada linha);
//   2. o TS = toda tabela de `src/lib/types/database.ts` que tem `empresa_id`, mais a raiz `empresas` — o espelho do
//      catálogo que a mesa tem (o arquivo é GERADO do banco; o catálogo do CI é conferido por
//      `supabase/tests/f73_censo.sql`, nos dois sentidos). Uma tabela nova com `empresa_id` fora do censo REPROVA
//      aqui e lá — e, no banco vivo, as funções de snapshot, restauração e remoção RECUSAM (F73_CENSO);
//   3. a ordem respeita as dependências que o restaurador precisa (o pai antes do filho).
// =============================================================================

const RAIZ = process.cwd()

/** As linhas `(ordem, 'tabela', bool)` do literal de `censo_da_empresa()`, lidas do corpo VIGENTE da migration. */
function censoDoSql(): { ordem: number; tabela: string; noSnapshot: boolean }[] {
  const { sql } = corpoVigente('censo_da_empresa') as { sql: string }
  return [...sql.matchAll(/\(\s*(\d+)\s*,\s*'([a-z_]+)'\s*,\s*(true|false)\s*\)/g)].map((m) => ({
    ordem: Number(m[1]),
    tabela: m[2],
    noSnapshot: m[3] === 'true',
  }))
}

/** As tabelas de `public` que têm a coluna `empresa_id` no `Row`, lidas do `database.ts` gerado. */
function tabelasComEmpresaNoTipo(): string[] {
  const fonte = readFileSync(join(RAIZ, 'src', 'lib', 'types', 'database.ts'), 'utf8')
  const inicio = fonte.indexOf('    Tables: {')
  const fim = fonte.indexOf('    Views: {', inicio)
  if (inicio < 0 || fim < 0) throw new Error('não achei o bloco Tables do schema public em database.ts')
  const bloco = fonte.slice(inicio, fim)
  const nomes: string[] = []
  for (const m of bloco.matchAll(/\n {6}([a-z_][a-z0-9_]*): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/g)) {
    if (/\n {10}empresa_id: string/.test(m[2])) nomes.push(m[1])
  }
  return nomes.sort()
}

describe('1. o censo TS é o literal de censo_da_empresa()', () => {
  it('o SQL declara ao menos uma tabela (guarda do próprio teste)', () => {
    expect(censoDoSql().length).toBeGreaterThan(20)
  })

  it('as duas listas são idênticas: ordem, nome e no_snapshot', () => {
    expect(CENSO_DA_EMPRESA.map((t) => ({ ordem: t.ordem, tabela: t.tabela, noSnapshot: t.noSnapshot }))).toEqual(
      censoDoSql(),
    )
  })

  it('a ordem é 1..N sem buraco e sem repetição', () => {
    expect(CENSO_DA_EMPRESA.map((t) => t.ordem)).toEqual(CENSO_DA_EMPRESA.map((_, i) => i + 1))
    expect(new Set(CENSO_DA_EMPRESA.map((t) => t.tabela)).size).toBe(CENSO_DA_EMPRESA.length)
  })
})

describe('2. o censo cobre TODA tabela com empresa_id (o espelho do catálogo na mesa)', () => {
  it('o database.ts tem tabelas com empresa_id (guarda do próprio teste)', () => {
    expect(tabelasComEmpresaNoTipo().length).toBeGreaterThan(20)
  })

  it('censo = {empresas} ∪ {toda tabela com empresa_id}', () => {
    const doCenso = CENSO_DA_EMPRESA.map((t) => t.tabela).sort()
    const esperado = ['empresas', ...tabelasComEmpresaNoTipo()].sort()
    const faltam = esperado.filter((t) => !doCenso.includes(t))
    const sobram = doCenso.filter((t) => !esperado.includes(t))
    expect(
      { faltam, sobram },
      'Tabela nova com empresa_id? Ela entra no censo (censo_da_empresa() numa migration nova + CENSO_DA_EMPRESA), no ' +
        'snapshot, na restauração e na remoção — senão o snapshot, a restauração e a remoção recusam no banco (F73_CENSO).',
    ).toEqual({ faltam: [], sobram: [] })
  })

  it('a raiz é a primeira e o que fica fora do snapshot está declarado em nao_incluido', () => {
    expect(CENSO_DA_EMPRESA[0]).toMatchObject({ tabela: 'empresas', noSnapshot: true })
    const fora = CENSO_DA_EMPRESA.filter((t) => !t.noSnapshot).map((t) => t.tabela)
    expect(fora).toEqual(['sessoes_visualizador'])
    for (const t of fora) expect(NAO_INCLUIDO_NO_SNAPSHOT.map((n) => n.tabela)).toContain(t)
    expect(tabelasDoSnapshot()).toEqual(CENSO_DA_EMPRESA.filter((t) => t.noSnapshot).map((t) => t.tabela))
  })
})

describe('3. a ordem é a das dependências (o pai antes do filho)', () => {
  const pos = (t: string) => CENSO_DA_EMPRESA.findIndex((x) => x.tabela === t)
  // As FKs que decidem a ordem — do catálogo dos dois bancos (docs/f73-evidencias/A-censo/censo-catalogo.md).
  const PAIS: [string, string][] = [
    ['empresas', 'filiais'],
    ['filiais', 'colaboradores'],
    ['filiais', 'ativos'],
    ['filiais', 'unidades_apelidos'],
    ['filiais', 'operador_filiais'],
    ['membros', 'operador_filiais'],
    ['motivos', 'kits_modelos'],
    ['tipos_item', 'itens'],
    ['senhas_acesso', 'sessoes_visualizador'],
    ['ativos', 'movimentacoes'],
    ['ativos', 'anotacoes'],
    ['colaboradores', 'movimentacoes'],
    ['movimentacoes', 'pendencias_item'],
    ['pendencias_item', 'lancamentos_item'],
    ['itens', 'lancamentos_item'],
    ['movimentacoes', 'lancamentos_item'],
    ['movimentacoes', 'termos_gerados'],
  ]
  it.each(PAIS)('%s vem antes de %s', (pai, filho) => {
    expect(pos(pai)).toBeGreaterThanOrEqual(0)
    expect(pos(filho)).toBeGreaterThan(pos(pai))
  })
})
