import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026) — OS ACHADOS DA REVISÃO ADVERSARIAL, em comportamento (docs/f70-evidencias/revisao/).
//
// A conta que alcança DUAS empresas (plataforma, dev, admin compartilhado) vê A+B pela RLS. Três actions recebiam um id do
// cliente e liam ou gravavam sem amarrar a empresa da guarda:
//   achado 1 — a mesa de conflitos lia os lados (e o backup em arquivo) sem a empresa da mesa;
//   achado 3 — o saldo de uma pessoa saía por id, sem conferir que a pessoa é da escolhida;
//   achado 4 — reabrir pendência conferia o administrador na ESCOLHIDA, e a escrita valia pelo cargo na empresa das FILIAIS.
// Dados 100% fictícios.

const A = '00000000-f70a-4000-8000-0000000000a1'
const B = '00000000-f70a-4000-8000-0000000000b2'
const PENDENCIA = '00000000-f70a-4000-8000-00000000c0d1'
const PESSOA = '00000000-f70a-4000-8000-00000000f0a1'
const ATIVO = '00000000-f70a-4000-8000-00000000a7a1'

const h = vi.hoisted(() => ({
  filtros: [] as [string, string, unknown][],
  linhas: {} as Record<string, unknown>,
  rpcs: [] as string[],
  papelNaEmpresaDasFiliais: 'admin',
  ladosDosAtivos: vi.fn(),
  acervoDosAtivos: vi.fn(),
  saldoDoColaborador: vi.fn(),
  lancamentosSemVinculo: vi.fn(),
}))

/** Um client que devolve as linhas da tabela e anota todo filtro de igualdade (a empresa tem de aparecer). */
function cliente() {
  return {
    from: (tabela: string) => {
      const b: Record<string, unknown> = {}
      for (const m of ['select', 'in', 'is', 'order', 'limit', 'range']) b[m] = () => b
      b.eq = (c: string, v: unknown) => {
        h.filtros.push([tabela, c, v])
        return b
      }
      b.maybeSingle = async () => ({ data: h.linhas[tabela] ?? null, error: null })
      b.then = (ok: (r: unknown) => unknown) => ok({ data: h.linhas[tabela] ?? [], error: null })
      return b
    },
    rpc: (nome: string) => {
      h.rpcs.push(nome)
      return Promise.resolve({ data: null, error: null })
    },
  }
}

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn(), registrarAviso: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => cliente() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => cliente() }))
vi.mock('@/lib/auth/acesso', async (original) => {
  const real = await original<typeof import('@/lib/auth/acesso')>()
  return {
    ...real,
    // a ESCOLHIDA é A: admin nela
    exigirAdmin: vi.fn(async () => ({ ok: true as const, uid: 'u-teste', papel: 'admin', empresaId: A })),
    exigirPapel: vi.fn(async () => ({ ok: true as const, uid: 'u-teste', papel: 'admin', empresaId: A })),
    // a empresa DAS FILIAIS do lote é B: o cargo que vale para a escrita é o de lá
    exigirEscritaEm: vi.fn(async () => ({ ok: true as const, uid: 'u-teste', papel: h.papelNaEmpresaDasFiliais, empresaId: B })),
  }
})
vi.mock('@/lib/queries/conflitos', () => ({ ladosDosAtivos: h.ladosDosAtivos, acervoDosAtivos: h.acervoDosAtivos }))
vi.mock('@/lib/queries/itens', async (original) => ({
  ...(await original<typeof import('@/lib/queries/itens')>()),
  saldoDoColaborador: h.saldoDoColaborador,
  lancamentosSemVinculo: h.lancamentosSemVinculo,
}))

beforeEach(() => {
  h.filtros = []
  h.linhas = {}
  h.rpcs = []
  h.papelNaEmpresaDasFiliais = 'admin'
  h.ladosDosAtivos.mockReset().mockResolvedValue([])
  h.acervoDosAtivos.mockReset()
  h.saldoDoColaborador.mockReset().mockResolvedValue([])
  h.lancamentosSemVinculo.mockReset().mockResolvedValue(0)
})

describe('achado 1 — a mesa de conflitos lê com a empresa da guarda', () => {
  it('resumoExclusaoConflito passa a empresa da mesa (a escolhida) às leituras dos lados', async () => {
    const { resumoExclusaoConflito } = await import('@/lib/actions/conflitos')
    await resumoExclusaoConflito({ ativoIds: [ATIVO] })
    expect(h.ladosDosAtivos).toHaveBeenCalledTimes(1)
    expect(h.ladosDosAtivos.mock.calls[0][1]).toEqual([ATIVO])
    expect(h.ladosDosAtivos.mock.calls[0][2], 'sem a empresa, a RLS entrega os lados de A+B').toBe(A)
  })
})

describe('achado 3 — o saldo de uma pessoa só sai se ela é da escolhida', () => {
  it('pessoa de OUTRA empresa (a leitura com a igualdade não a traz): recusa, e o saldo não é lido', async () => {
    const { buscarSaldoDoColaborador } = await import('@/lib/actions/colaboradores')
    h.linhas.colaboradores = null
    const r = await buscarSaldoDoColaborador(PESSOA)
    expect(r.ok).toBe(false)
    expect(r.erro).toBe('Colaborador não encontrado.')
    expect(h.saldoDoColaborador).not.toHaveBeenCalled()
    expect(h.filtros).toContainEqual(['colaboradores', 'empresa_id', A])
  })

  it('pessoa da escolhida: o saldo sai', async () => {
    const { buscarSaldoDoColaborador } = await import('@/lib/actions/colaboradores')
    h.linhas.colaboradores = { id: PESSOA }
    const r = await buscarSaldoDoColaborador(PESSOA)
    expect(r.ok).toBe(true)
    expect(h.saldoDoColaborador).toHaveBeenCalledWith(PESSOA)
  })
})

describe('achado 4 — reabrir pendência exige administrador NA EMPRESA DAS FILIAIS', () => {
  const JUSTIFICATIVA = 'Desfecho registrado por engano na pendência de teste.'

  it('admin em A (a escolhida) e OPERADOR em B (a das filiais do lote): recusa, sem RPC', async () => {
    const { reabrirPendenciaItem } = await import('@/lib/actions/pendencias')
    const { MSG_SO_ADMIN } = await import('@/lib/auth/acesso')
    h.linhas.pendencias_item = [{ id: PENDENCIA, ativo_id: ATIVO, item: 'mouse', filial_id: 7 }]
    h.papelNaEmpresaDasFiliais = 'operador'
    const r = await reabrirPendenciaItem({ ids: [PENDENCIA], justificativa: JUSTIFICATIVA })
    expect(r).toEqual({ ok: false, erro: MSG_SO_ADMIN })
    expect(h.rpcs, 'a recusa vem antes de qualquer RPC').toEqual([])
  })

  it('administrador nas duas: passa da guarda (segue adiante; o client falso não leva ao fim)', async () => {
    const { reabrirPendenciaItem } = await import('@/lib/actions/pendencias')
    const { MSG_SO_ADMIN } = await import('@/lib/auth/acesso')
    h.linhas.pendencias_item = [{ id: PENDENCIA, ativo_id: ATIVO, item: 'mouse', filial_id: 7 }]
    const r = await reabrirPendenciaItem({ ids: [PENDENCIA], justificativa: JUSTIFICATIVA }).catch(() => ({ ok: false, erro: 'seguiu adiante' }))
    expect((r as { erro?: string }).erro).not.toBe(MSG_SO_ADMIN)
  })
})
