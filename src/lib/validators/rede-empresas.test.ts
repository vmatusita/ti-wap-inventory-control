import { describe, expect, it } from 'vitest'
import {
  CATEGORIAS_DO_EXPURGO,
  categoriaAceitaTitular,
  categoriaDeSistema,
  confereDigitado,
  corteDaData,
  expurgarRetidosSchema,
  fraseDoExpurgo,
  nascerEmpresaSchema,
  normalizarDominio,
  pedirSnapshotSchema,
  previaDoExpurgoSchema,
  removerEmpresaSchema,
  slugDaEmpresaSchema,
} from '@/lib/validators/rede-empresas'

const UUID = '3f2b8a54-9c1d-4e7a-8b6f-0a1b2c3d4e5f'

const NASCER = {
  slug: 'alfa',
  nome: 'Empresa Alfa',
  sigla: 'ALFA',
  cor: '#1d4ed8',
  digitos: 7,
  dominio: 'alfa.example',
  prefixo: '',
  filialSlug: 'matriz',
  filialNome: 'Matriz',
  filialCidade: 'São Paulo',
  confirmacao: 'alfa',
}

describe('slug da empresa', () => {
  it.each(['alfa', 'alfa-2', 'a1', 'empresa-alfa-beta'])('aceita %s', (s) => {
    expect(slugDaEmpresaSchema.safeParse(s).success).toBe(true)
  })
  it.each(['a', '-alfa', 'alfa-', 'alfa--beta', 'al fa', 'alfa_beta', 'x'.repeat(41), ''])('recusa %j', (s) => {
    expect(slugDaEmpresaSchema.safeParse(s).success).toBe(false)
  })
  it('recusa os reservados do banco', () => {
    for (const r of ['admin', 'dev', 'login', 'r', 'www', 'plataforma']) {
      expect(slugDaEmpresaSchema.safeParse(r).success, r).toBe(false)
    }
  })
  it('normaliza caixa e espaço nas pontas', () => {
    expect(slugDaEmpresaSchema.parse('  Alfa ')).toBe('alfa')
  })
})

describe('nascerEmpresaSchema', () => {
  it('aceita o caso fictício completo e normaliza o domínio', () => {
    const r = nascerEmpresaSchema.safeParse(NASCER)
    expect(r.success).toBe(true)
    if (r.success) {
      expect(r.data.dominio).toBe('@alfa.example')
      expect(r.data.sigla).toBe('ALFA')
    }
  })
  it('aceita o domínio já com @ e em maiúsculas', () => {
    expect(nascerEmpresaSchema.parse({ ...NASCER, dominio: '@ALFA.Example' }).dominio).toBe('@alfa.example')
    expect(normalizarDominio(' alfa.example ')).toBe('@alfa.example')
  })
  it('recusa sigla fora do CHECK', () => {
    for (const sigla of ['A', 'ALFABET', '1ALFA', 'AL-FA']) {
      expect(nascerEmpresaSchema.safeParse({ ...NASCER, sigla }).success, sigla).toBe(false)
    }
  })
  it('a sigla é posta em maiúsculas', () => {
    expect(nascerEmpresaSchema.parse({ ...NASCER, sigla: 'alfa' }).sigla).toBe('ALFA')
  })
  it('cor: #rrggbb ou vazia', () => {
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, cor: '' }).success).toBe(true)
    for (const cor of ['1d4ed8', '#12345', '#gggggg', 'azul']) {
      expect(nascerEmpresaSchema.safeParse({ ...NASCER, cor }).success, cor).toBe(false)
    }
  })
  it('dígitos de 1 a 12, inteiro', () => {
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, digitos: 1 }).success).toBe(true)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, digitos: 12 }).success).toBe(true)
    for (const digitos of [0, 13, 7.5, Number.NaN]) {
      expect(nascerEmpresaSchema.safeParse({ ...NASCER, digitos }).success, String(digitos)).toBe(false)
    }
  })
  it('domínio inválido', () => {
    for (const dominio of ['', 'alfa', 'alfa..example', '@-alfa.example', 'alfa example']) {
      expect(nascerEmpresaSchema.safeParse({ ...NASCER, dominio }).success, dominio).toBe(false)
    }
  })
  it('prefixo em branco exige sigla que sirva de prefixo (2 a 4 letras)', () => {
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, sigla: 'ALFA', prefixo: '' }).success).toBe(true)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, sigla: 'ALFA1', prefixo: '' }).success).toBe(false)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, sigla: 'ALFA1', prefixo: 'alf' }).success).toBe(true)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, prefixo: 'ALFAB' }).success).toBe(false)
  })
  it('nome e filial obrigatórios; cidade pode ficar vazia', () => {
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, nome: '  ' }).success).toBe(false)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, filialNome: '' }).success).toBe(false)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, filialSlug: 'Mat riz' }).success).toBe(false)
    expect(nascerEmpresaSchema.safeParse({ ...NASCER, filialCidade: '' }).success).toBe(true)
  })
})

describe('snapshot e remoção', () => {
  it('exigem o código da empresa', () => {
    expect(pedirSnapshotSchema.safeParse({ empresaId: UUID }).success).toBe(true)
    expect(pedirSnapshotSchema.safeParse({ empresaId: 'alfa' }).success).toBe(false)
    expect(removerEmpresaSchema.safeParse({ empresaId: UUID, confirmacao: ' alfa ' }).data?.confirmacao).toBe('alfa')
    expect(removerEmpresaSchema.safeParse({ empresaId: '', confirmacao: 'alfa' }).success).toBe(false)
  })
})

describe('expurgo', () => {
  const base = { categoria: 'import_correcoes', empresaId: UUID, ate: '2026-10-31', titular: '' }

  it('a lista de categorias é fechada e o sistema é só backups_migration', () => {
    expect(CATEGORIAS_DO_EXPURGO).toHaveLength(6)
    expect(CATEGORIAS_DO_EXPURGO.filter(categoriaDeSistema)).toEqual(['backups_migration'])
    expect(CATEGORIAS_DO_EXPURGO.filter((c) => !categoriaAceitaTitular(c))).toEqual(['backups_import', 'snapshots'])
    expect(previaDoExpurgoSchema.safeParse({ ...base, categoria: 'tudo' }).success).toBe(false)
  })
  it('data XOR titular', () => {
    expect(previaDoExpurgoSchema.safeParse(base).success).toBe(true)
    expect(previaDoExpurgoSchema.safeParse({ ...base, ate: '', titular: 'Fulano' }).success).toBe(true)
    expect(previaDoExpurgoSchema.safeParse({ ...base, ate: '', titular: '' }).success).toBe(false)
    expect(previaDoExpurgoSchema.safeParse({ ...base, ate: '2026-10-31', titular: 'Fulano' }).success).toBe(false)
  })
  it('titular tem ao menos 3 caracteres', () => {
    expect(previaDoExpurgoSchema.safeParse({ ...base, ate: '', titular: 'Fu' }).success).toBe(false)
    expect(previaDoExpurgoSchema.safeParse({ ...base, ate: '', titular: ' Ful ' }).success).toBe(true)
  })
  it('titular só nas categorias com linha', () => {
    for (const categoria of ['backups_import', 'snapshots']) {
      expect(previaDoExpurgoSchema.safeParse({ ...base, categoria, ate: '', titular: 'Fulano' }).success, categoria).toBe(false)
      expect(previaDoExpurgoSchema.safeParse({ ...base, categoria }).success, categoria).toBe(true)
    }
  })
  it('data inexistente é recusada', () => {
    for (const ate of ['2026-02-30', '31/10/2026', '2026-13-01']) {
      expect(previaDoExpurgoSchema.safeParse({ ...base, ate }).success, ate).toBe(false)
    }
  })
  it('empresa obrigatória, exceto em backups_migration (que não aceita empresa)', () => {
    expect(previaDoExpurgoSchema.safeParse({ ...base, empresaId: null }).success).toBe(false)
    expect(previaDoExpurgoSchema.safeParse({ ...base, categoria: 'backups_migration', empresaId: null }).success).toBe(true)
    expect(previaDoExpurgoSchema.safeParse({ ...base, categoria: 'backups_migration' }).success).toBe(false)
  })
  it('expurgar leva a confirmação além do corte', () => {
    expect(expurgarRetidosSchema.safeParse({ ...base, confirmacao: ' 12 ' }).data?.confirmacao).toBe('12')
    expect(expurgarRetidosSchema.safeParse({ ...base, ate: '' }).success).toBe(false)
  })
  it('o corte por data inclui o dia inteiro (primeiro instante do dia seguinte em São Paulo)', () => {
    expect(corteDaData('2026-10-31')).toBe('2026-11-01T03:00:00.000Z')
    expect(corteDaData('2026-12-31')).toBe('2027-01-01T03:00:00.000Z')
  })
})

describe('a confirmação digitada', () => {
  it('é igualdade exata após trim, sem tolerar caixa (o banco compara o slug e o total exatos)', () => {
    expect(confereDigitado(' alfa ', 'alfa')).toBe(true)
    expect(confereDigitado('ALFA', 'alfa')).toBe(false)
    expect(confereDigitado('', '')).toBe(false)
    expect(confereDigitado(fraseDoExpurgo(12), '12')).toBe(true)
    expect(fraseDoExpurgo(12)).toBe('12')
  })
})
