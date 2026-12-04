import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'
import { validarStatusDeUsuario, validarTrocaDePapel } from '@/lib/validators/admin'

// F69B — A TRAVA DO ÚLTIMO ADMINISTRADOR, NAS TRÊS CAMADAS, CONTA O MESMO CONJUNTO: {'admin'} ATIVO DA EMPRESA.
//
//  1. o banco     — `existe_outro_admin_ativo(p_excluindo, p_escopo)` (0227): `m.papel = 'admin'`, sem dev, sem plataforma;
//  2. a leitura   — `idsDeAdminsAtivos(empresaId)` (queries/admin.ts): `.eq('papel', 'admin')`;
//  3. o predicado — `eAdminAtivo` (validators/admin.ts), provado pelo comportamento das funções puras.
//
// Se uma camada voltar a contar o dev (ou a plataforma), a trava deixa de recusar o que o banco recusa — ou recusa o que
// o banco aceita. Este arquivo as mantém iguais; o corpo é o VIVO da cadeia (`corpoVigente`), não um grep.

const SQL = corpoVigente('public.existe_outro_admin_ativo').sql

describe('camada do banco — existe_outro_admin_ativo (0227)', () => {
  it("conta só o cargo 'admin' da empresa", () => {
    expect(SQL).toContain("m.papel = 'admin'")
  })
  it('não menciona o cargo dev nem a tabela da plataforma', () => {
    expect(SQL).not.toMatch(/\bdev\b/)
    expect(SQL).not.toContain('plataforma_admins')
  })
})

describe('camada da leitura — idsDeAdminsAtivos (queries/admin.ts)', () => {
  const fonte = readFileSync(join(process.cwd(), 'src', 'lib', 'queries', 'admin.ts'), 'utf8')
  const ini = fonte.indexOf('export async function idsDeAdminsAtivos')
  const corpo = fonte.slice(ini, fonte.indexOf('\n}\n', ini))
  it("filtra por .eq('papel', 'admin') e não cita dev", () => {
    expect(ini).toBeGreaterThan(-1)
    expect(corpo).toContain(".eq('papel', 'admin')")
    expect(corpo).not.toMatch(/'dev'/)
  })
})

describe('camada do predicado — eAdminAtivo (validators/admin.ts)', () => {
  const base = { autorId: 'a', autorPapel: 'dev' as const, adminsAtivosIds: [] as string[] }
  const alvoAdmin = { id: 'x', papel: 'admin' as const, ativo: true }
  const alvoDev = { id: 'x', papel: 'dev' as const, ativo: true }
  const ULTIMO = /último administrador ativo/

  it("('admin', ativo) conta: o último admin é protegido", () => {
    expect(validarStatusDeUsuario({ ...base, alvo: alvoAdmin, novoAtivo: false })).toMatch(ULTIMO)
    expect(validarTrocaDePapel({ ...base, alvo: alvoAdmin, novoPapel: 'consulta' })).toMatch(ULTIMO)
  })
  it("('dev', ativo) NÃO conta: desativar/rebaixar um dev nunca é 'o último admin'", () => {
    expect(validarStatusDeUsuario({ ...base, alvo: alvoDev, novoAtivo: false })).toBeNull()
    expect(validarTrocaDePapel({ ...base, alvo: alvoDev, novoPapel: 'consulta' })).toBeNull()
  })
  it('o admin desativado não conta', () => {
    expect(validarStatusDeUsuario({ ...base, alvo: { ...alvoAdmin, ativo: false }, novoAtivo: false })).toBeNull()
  })
  it('promover o último admin a dev também o tira da contagem (recusa)', () => {
    expect(validarTrocaDePapel({ ...base, alvo: alvoAdmin, novoPapel: 'dev' })).toMatch(ULTIMO)
  })
})
