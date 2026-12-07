import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026 — PLAN-F70 decisões 1 a 5): o contexto da sessão. O BANCO decide a empresa escolhida
// (`contexto_da_sessao(p_empresa)`); o cookie só SELECIONA, e o app lê os três desfechos (ok, semEmpresa, falha). Client falso
// que responde como a função: uma linha por empresa alcançável, exatamente UMA marcada.

type Linha = { id: string; slug: string; nome: string; papel: string; escolhida: boolean }
const h = vi.hoisted(() => ({
  cookie: null as string | null,
  resposta: { data: [] as unknown, error: null as unknown },
  pedidos: [] as unknown[],
  filiais: [] as { id: number; slug: string; ativo: boolean; empresa_id: string }[],
  filtroFiliais: [] as unknown[],
}))
const registrarFalha = vi.hoisted(() => vi.fn())

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (n === 'empresa_escolhida' && h.cookie ? { value: h.cookie } : undefined) }),
}))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    rpc: (_nome: string, args: unknown) => {
      h.pedidos.push(args)
      return { returns: () => Promise.resolve(h.resposta) }
    },
    from: () => {
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => {
          h.filtroFiliais.push([c, v])
          return q
        },
        order: () => Promise.resolve({ data: h.filiais.filter((f) => f.empresa_id === (h.filtroFiliais.at(-1) as [string, string])[1]), error: null }),
      }
      return q
    },
  }),
}))

const contexto = await import('@/lib/empresa/contexto')

const A = '00000000-f70a-4000-8000-0000000000a1'
const B = '00000000-f70a-4000-8000-0000000000b2'
const linhas = (escolhida: string): Linha[] => [
  { id: A, slug: 'alfa', nome: 'Empresa Alfa', papel: 'admin', escolhida: escolhida === A },
  { id: B, slug: 'beta', nome: 'Empresa Beta', papel: 'consulta', escolhida: escolhida === B },
]

beforeEach(() => {
  h.cookie = null
  h.resposta = { data: linhas(A), error: null }
  h.pedidos = []
  h.filiais = []
  h.filtroFiliais = []
  registrarFalha.mockClear()
})

describe('lerContexto — os três desfechos (decisão 5)', () => {
  it('ok: a escolhida e as alcançáveis, na ordem do banco', async () => {
    const d = await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)
    expect(d.tipo).toBe('ok')
    if (d.tipo !== 'ok') return
    expect(d.contexto.escolhida).toEqual({ id: A, slug: 'alfa', nome: 'Empresa Alfa', papel: 'admin' })
    expect(d.contexto.alcancaveis.map((e) => e.id)).toEqual([A, B])
  })

  it('semEmpresa: zero linhas (sem membership ativa em nenhuma empresa)', async () => {
    h.resposta = { data: [], error: null }
    expect(await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)).toEqual({ tipo: 'semEmpresa' })
  })

  it('falha: erro da RPC — com rastro', async () => {
    h.resposta = { data: null, error: { message: 'timeout' } }
    expect(await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)).toEqual({ tipo: 'falha' })
    expect(registrarFalha).toHaveBeenCalledWith(expect.objectContaining({ escopo: 'empresa.contexto' }))
  })

  it('falha: a forma errada (coluna a mais, papel fora do enum) é "não deu para saber", e não "sem empresa"', async () => {
    h.resposta = { data: [{ ...linhas(A)[0], extra: 1 }], error: null }
    expect((await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)).tipo).toBe('falha')
    h.resposta = { data: [{ ...linhas(A)[0], papel: 'super' }], error: null }
    expect((await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)).tipo).toBe('falha')
  })

  it.each([[0], [2]])('falha: %i linhas marcadas como escolhida é o contrato quebrado (fecha)', async (n) => {
    h.resposta = { data: linhas(A).map((l, i) => ({ ...l, escolhida: i < n })), error: null }
    expect((await contexto.lerContexto({ rpc: () => ({ returns: () => Promise.resolve(h.resposta) }) } as never, null)).tipo).toBe('falha')
    expect(registrarFalha).toHaveBeenCalledWith(expect.objectContaining({ escopo: 'empresa.contexto-escolhida' }))
  })

  it('o p_empresa é o que o chamador passa (sem pedido, o argumento não vai: o default NULL = a primeira)', async () => {
    const pedidos: unknown[] = []
    const client = { rpc: (_n: string, a: unknown) => (pedidos.push(a), { returns: () => Promise.resolve(h.resposta) }) } as never
    await contexto.lerContexto(client, null)
    await contexto.lerContexto(client, B)
    expect(pedidos).toEqual([{}, { p_empresa: B }])
  })
})

describe('o cookie só SELECIONA (decisão 3)', () => {
  it('o valor do cookie chega ao banco como p_empresa — nunca como empresa', async () => {
    h.cookie = B
    await contexto.contextoDaSessao((await import('@/lib/supabase/server').then((m) => m.createClient())) as never)
    expect(h.pedidos).toEqual([{ p_empresa: B }])
  })

  it('cookie que não é uuid conta como ausente (p_empresa nulo)', async () => {
    h.cookie = "'; drop table empresas; --"
    expect(await contexto.lerEmpresaPedida()).toBeNull()
    h.cookie = null
    expect(await contexto.lerEmpresaPedida()).toBeNull()
  })

  it('uuid em maiúsculas é normalizado para minúsculas', async () => {
    h.cookie = B.toUpperCase()
    expect(await contexto.lerEmpresaPedida()).toBe(B)
  })

  it('o banco ignora o cookie forjado: a escolhida devolvida é a primeira, e é ELA que o app usa', async () => {
    // a função devolve a primeira como escolhida quando p_empresa não é alcançável; o app não confere o cookie contra nada
    h.cookie = '00000000-f70a-4000-8000-0000000000ee'
    h.resposta = { data: linhas(A), error: null }
    const d = await contexto.contextoDaSessao({ rpc: (_n: string, a: unknown) => (h.pedidos.push(a), { returns: () => Promise.resolve(h.resposta) }) } as never)
    expect(d.tipo === 'ok' && d.contexto.escolhida.id).toBe(A)
  })
})

describe('empresaDaSessao / unidadesDaEscolhida (as páginas, sem guarda)', () => {
  it('ok: devolve o id da escolhida', async () => {
    h.resposta = { data: linhas(B), error: null }
    expect(await contexto.empresaDaSessao()).toBe(B)
  })

  it.each([
    [[], 'semEmpresa'],
    [null, 'falha'],
  ] as const)('sem contexto (%j): lança SemEmpresaDaSessao(%s), nunca devolve uma empresa de reserva', async (data, desfecho) => {
    h.resposta = { data, error: data === null ? { message: 'x' } : null }
    const erro = await contexto.empresaDaSessao().catch((e) => e)
    expect(erro).toBeInstanceOf(contexto.SemEmpresaDaSessao)
    expect(erro.desfecho).toBe(desfecho)
  })

  it('lerUnidadesDaEmpresa lê SÓ as filiais da empresa pedida (a igualdade), ativas e desativadas', async () => {
    h.filiais = [
      { id: 1, slug: 'matriz', ativo: true, empresa_id: A },
      { id: 2, slug: 'filial-2', ativo: false, empresa_id: A },
      { id: 20, slug: 'matriz', ativo: true, empresa_id: B },
    ]
    const client = (await import('@/lib/supabase/server').then((m) => m.createClient())) as never
    expect(await contexto.lerUnidadesDaEmpresa(client, A)).toEqual([
      { id: 1, slug: 'matriz', ativo: true },
      { id: 2, slug: 'filial-2', ativo: false },
    ])
    expect(h.filtroFiliais).toEqual([['empresa_id', A]])
  })
})
