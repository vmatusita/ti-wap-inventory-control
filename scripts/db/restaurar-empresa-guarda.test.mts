import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  JANELA_DO_SNAPSHOT_ATUAL_MIN,
  conferirDesbloqueioNoBanco,
  exigirAmbienteDaRestauracao,
  exigirSaidaForaDoRepo,
  modoDaExecucao,
} from './restaurar-empresa'
import { REFS_DE_ENSAIO, REFS_DE_PRODUCAO_CONHECIDOS } from './restaurar.mjs'

// =============================================================================
// A GUARDA DO RESTAURADOR POR EMPRESA (F73 · Frente B · PLAN-F73 D6) — o molde de restaurar-guarda.test.mts.
// =============================================================================
// `scripts/db/restaurar-empresa.ts` restaura UMA empresa a partir do snapshot dela. A guarda de produção fica como a
// da F54/F55: lista de PERMISSÃO (`REFS_DE_ENSAIO`, a MESMA do `restaurar.mjs` — importada, nunca copiada). O caminho
// de produção existe só DESENHADO (RUNBOOK-BANCO, Anexo F73): três peças juntas — a flag `--producao-eu-assumo`, o slug
// da empresa digitado (`--slug=`) igual ao do banco, e um snapshot `antes_de_restaurar` da MESMA empresa com menos de
// 30 minutos (`--snapshot-do-estado-atual=`). Esta suíte prova as três na mesa; nenhuma execução desta fase o exerce.
// =============================================================================

const PROD = REFS_DE_PRODUCAO_CONHECIDOS[0]
const ENSAIO = REFS_DE_ENSAIO[0]
const TODAS = ['--producao-eu-assumo', '--slug=alfa-f73', '--snapshot-do-estado-atual=empresa-x/20261211-antes_de_restaurar']

describe('1. o ambiente: ensaio passa, produção recusa por padrão, ref inventado recusa sempre', () => {
  it('o ensaio passa sem flag nenhuma', () => {
    expect(exigirAmbienteDaRestauracao({ ref: ENSAIO, args: [] }).modo).toBe('ensaio')
  })

  it('produção sem as flags RECUSA, citando o RUNBOOK', () => {
    expect(() => exigirAmbienteDaRestauracao({ ref: PROD, args: [] })).toThrow(/RUNBOOK/)
  })

  it.each([
    [['--producao-eu-assumo']],
    [['--producao-eu-assumo', '--slug=alfa-f73']],
    [['--slug=alfa-f73', '--snapshot-do-estado-atual=x']],
    [['--producao-eu-assumo', '--snapshot-do-estado-atual=x']],
  ])('produção com só parte do desbloqueio (%j) RECUSA', (args) => {
    expect(() => exigirAmbienteDaRestauracao({ ref: PROD, args })).toThrow()
  })

  it('produção com as três peças passa para a conferência no banco', () => {
    const r = exigirAmbienteDaRestauracao({ ref: PROD, args: TODAS })
    expect(r.modo).toBe('producao')
    expect(r.slugDigitado).toBe('alfa-f73')
    expect(r.snapshotAtual).toBe('empresa-x/20261211-antes_de_restaurar')
  })

  it('ref inventado RECUSA mesmo com as três peças (lista de permissão)', () => {
    expect(() => exigirAmbienteDaRestauracao({ ref: 'abcdefghijklmnopqrst', args: TODAS })).toThrow()
  })

  it('sem ref RECUSA', () => {
    expect(() => exigirAmbienteDaRestauracao({ ref: null, args: [] })).toThrow()
  })
})

describe('2. o desbloqueio de produção é conferido contra o banco', () => {
  const agora = new Date('2026-12-11T15:00:00Z')
  const ok = {
    empresaId: 'e1',
    slugDigitado: 'alfa-f73',
    slugDoBanco: 'alfa-f73',
    snapshotAtual: { motivo: 'antes_de_restaurar', empresaRef: 'e1', criadoEm: '2026-12-11T14:50:00Z' },
    agora,
  }

  it('as três peças certas passam', () => {
    expect(() => conferirDesbloqueioNoBanco(ok)).not.toThrow()
  })

  it('o slug digitado diferente do banco RECUSA', () => {
    expect(() => conferirDesbloqueioNoBanco({ ...ok, slugDigitado: 'outra' })).toThrow()
  })

  it(`o snapshot do estado atual com mais de ${JANELA_DO_SNAPSHOT_ATUAL_MIN} min RECUSA`, () => {
    expect(() =>
      conferirDesbloqueioNoBanco({ ...ok, snapshotAtual: { ...ok.snapshotAtual, criadoEm: '2026-12-11T14:00:00Z' } }),
    ).toThrow()
  })

  it('o snapshot de OUTRA empresa RECUSA', () => {
    expect(() => conferirDesbloqueioNoBanco({ ...ok, snapshotAtual: { ...ok.snapshotAtual, empresaRef: 'e2' } })).toThrow()
  })

  it('o snapshot de outro motivo (o semanal) RECUSA', () => {
    expect(() => conferirDesbloqueioNoBanco({ ...ok, snapshotAtual: { ...ok.snapshotAtual, motivo: 'semanal' } })).toThrow()
  })

  it('sem snapshot RECUSA', () => {
    expect(() => conferirDesbloqueioNoBanco({ ...ok, snapshotAtual: null })).toThrow()
  })
})

describe('3. confere por padrão; escreve só com --aplicar', () => {
  it('sem flag é conferência', () => {
    expect(modoDaExecucao([])).toBe('conferir')
  })
  it('--aplicar escreve', () => {
    expect(modoDaExecucao(['--aplicar'])).toBe('aplicar')
  })
})

describe('4. a lista de refs é a do restaurar.mjs, importada — nunca uma terceira cópia', () => {
  const fonte = readFileSync(join(process.cwd(), 'scripts', 'db', 'restaurar-empresa.ts'), 'utf8')
  it('importa REFS_DE_ENSAIO do restaurar.mjs', () => {
    expect(fonte).toMatch(/import\s*\{[^}]*REFS_DE_ENSAIO[^}]*\}\s*from\s*'\.\/restaurar\.mjs'/)
  })
  it('não declara uma lista própria de refs', () => {
    expect(fonte).not.toMatch(/REFS_DE_ENSAIO\s*=/)
    expect(fonte).not.toMatch(/['"][a-z]{20}['"]/)
  })
  it('só chama main() quando executado como script (importar não restaura nada)', () => {
    expect(fonte).toMatch(/process\.argv\[1\][^\n]*restaurar-empresa/)
  })
})

describe('5. a terceira peça: --guardar-estado-atual (o snapshot antes_de_restaurar, sem restaurar)', () => {
  const PROD = REFS_DE_PRODUCAO_CONHECIDOS[0]
  it('é um modo próprio, nunca junto de --aplicar', () => {
    expect(modoDaExecucao(['--guardar-estado-atual'])).toBe('guardar')
    expect(() => modoDaExecucao(['--guardar-estado-atual', '--aplicar'])).toThrow(/separadas/)
  })
  it('em produção exige a flag e o slug digitado (não a terceira peça, que ele mesmo cria)', () => {
    expect(() => exigirAmbienteDaRestauracao({ ref: PROD, args: ['--guardar-estado-atual', '--slug=alfa'] })).toThrow(/PRODUÇÃO/)
    expect(() => exigirAmbienteDaRestauracao({ ref: PROD, args: ['--guardar-estado-atual', '--producao-eu-assumo'] })).toThrow(/PRODUÇÃO/)
    expect(exigirAmbienteDaRestauracao({ ref: PROD, args: ['--guardar-estado-atual', '--producao-eu-assumo', '--slug=alfa'] }).modo).toBe('producao')
  })
  it('ref inventado recusa também no modo guardar', () => {
    expect(() => exigirAmbienteDaRestauracao({ ref: 'refinventado00000000', args: ['--guardar-estado-atual', '--producao-eu-assumo', '--slug=alfa'] })).toThrow(/recusada/)
  })
  it('a saída é absoluta e FORA do repositório', () => {
    expect(() => exigirSaidaForaDoRepo(null, 'C:/repo')).toThrow(/--saida/)
    expect(() => exigirSaidaForaDoRepo('relativo.json', 'C:/repo')).toThrow(/absoluto/)
    expect(() => exigirSaidaForaDoRepo('C:/repo/docs/x.json', 'C:/repo')).toThrow(/dentro do repositório/)
    expect(() => exigirSaidaForaDoRepo('c:\\Repo\\x.json', 'C:/repo')).toThrow(/dentro do repositório/)
    expect(exigirSaidaForaDoRepo('C:/fora/x.json', 'C:/repo')).toBe('C:/fora/x.json')
  })
})
