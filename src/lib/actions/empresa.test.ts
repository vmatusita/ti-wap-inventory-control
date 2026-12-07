import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026 — PLAN-F70 decisões 3 e 7): `escolherEmpresa`, a ÚNICA escrita do cookie `empresa_escolhida`.
//   · o uuid alheio NÃO grava o cookie (a confirmação do banco vem ANTES);
//   · os dois modos: 'trocar' (o seletor) e 'abrir-registro' (o botão do aviso);
//   · a guarda piso `consulta`: qualquer logado ativo passa; quem não tem empresa nenhuma, não.

const h = vi.hoisted(() => ({
  gravados: [] as { nome: string; valor: string; opcoes: Record<string, unknown> }[],
  destino: null as string | null,
  guarda: { ok: true, uid: 'u1', papel: 'consulta', empresaId: 'x' } as unknown,
  contexto: { tipo: 'ok' } as unknown,
  confirmacoes: [] as unknown[],
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    set: (nome: string, valor: string, opcoes: Record<string, unknown>) => h.gravados.push({ nome, valor, opcoes }),
  }),
}))
vi.mock('next/navigation', () => ({
  redirect: (d: string) => {
    h.destino = d
    throw new Error('NEXT_REDIRECT')
  },
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/lib/auth/acesso', async (original) => ({
  ...(await original<typeof import('@/lib/auth/acesso')>()),
  exigirPapel: vi.fn(async () => h.guarda),
}))
vi.mock('@/lib/empresa/contexto', async (original) => ({
  ...(await original<typeof import('@/lib/empresa/contexto')>()),
  lerContexto: vi.fn(async (_c: unknown, empresa: unknown) => {
    h.confirmacoes.push(empresa)
    return h.contexto
  }),
}))

const { escolherEmpresa } = await import('@/lib/actions/empresa')
const { exigirPapel, MSG_FALHA_AO_CONFERIR } = await import('@/lib/auth/acesso')
const { MSG_SEM_ACESSO_A_EMPRESA, COOKIE_EMPRESA_ESCOLHIDA, COOKIE_EMPRESA_MAX_AGE_SEG } = await import('@/lib/empresa/contexto')

const A = '00000000-f70a-4000-8000-0000000000a1'
const B = '00000000-f70a-4000-8000-0000000000b2'
const ALHEIA = '00000000-f70a-4000-8000-0000000000ee'
const ctx = (escolhida: string) => ({
  tipo: 'ok',
  contexto: {
    escolhida: { id: escolhida, slug: 's', nome: 'N', papel: 'consulta' },
    alcancaveis: [A, B].map((id) => ({ id, slug: 's', nome: 'N', papel: 'consulta' })),
  },
})

async function chamar(input: Parameters<typeof escolherEmpresa>[0]) {
  try {
    return await escolherEmpresa(input)
  } catch (e) {
    if ((e as Error).message === 'NEXT_REDIRECT') return 'redirect' as const
    throw e
  }
}

beforeEach(() => {
  h.gravados = []
  h.destino = null
  h.guarda = { ok: true, uid: 'u1', papel: 'consulta', empresaId: A }
  h.contexto = ctx(B)
  h.confirmacoes = []
  vi.mocked(exigirPapel).mockClear()
})

describe('escolherEmpresa — a confirmação do banco vem ANTES do cookie', () => {
  it('empresa alcançável: grava o cookie (httpOnly, lax, path /, 180 dias) e redireciona', async () => {
    expect(await chamar({ empresaId: B, rota: '/itens', modo: 'trocar' })).toBe('redirect')
    expect(h.gravados).toEqual([
      expect.objectContaining({
        nome: COOKIE_EMPRESA_ESCOLHIDA,
        valor: B,
        opcoes: expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: COOKIE_EMPRESA_MAX_AGE_SEG }),
      }),
    ])
    expect(h.confirmacoes).toEqual([B])
  })

  it('uuid ALHEIO (o banco devolve outra empresa como escolhida): recusa e NÃO grava o cookie', async () => {
    h.contexto = ctx(A) // pediu ALHEIA, o banco caiu na primeira
    const r = await chamar({ empresaId: ALHEIA, rota: '/itens', modo: 'trocar' })
    expect(r).toEqual({ ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA })
    expect(h.gravados).toEqual([])
    expect(h.destino).toBeNull()
  })

  it('empresa de membership desativada / sem nenhuma empresa (zero linhas): recusa e NÃO grava', async () => {
    h.contexto = { tipo: 'semEmpresa' }
    expect(await chamar({ empresaId: B, rota: '/', modo: 'trocar' })).toEqual({ ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA })
    expect(h.gravados).toEqual([])
  })

  it('falha do banco na confirmação: a frase de "não deu para conferir", e NÃO grava', async () => {
    h.contexto = { tipo: 'falha' }
    expect(await chamar({ empresaId: B, rota: '/', modo: 'trocar' })).toEqual({ ok: false, erro: MSG_FALHA_AO_CONFERIR })
    expect(h.gravados).toEqual([])
  })

  it.each([[''], ['não-é-uuid'], ['1; drop table empresas'], [123 as unknown as string]])('empresaId %j inválido: recusa sem ir ao banco', async (empresaId) => {
    expect(await chamar({ empresaId, rota: '/', modo: 'trocar' })).toEqual({ ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA })
    expect(h.confirmacoes).toEqual([])
    expect(h.gravados).toEqual([])
  })

  it('campo a mais ou modo desconhecido: recusa (strictObject)', async () => {
    expect(await chamar({ empresaId: B, rota: '/', modo: 'outro' as never })).toEqual({ ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA })
    expect(await chamar({ empresaId: B, rota: '/', modo: 'trocar', extra: 1 } as never)).toEqual({ ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA })
    expect(h.gravados).toEqual([])
  })

  it('o uuid em maiúsculas é gravado em minúsculas', async () => {
    h.contexto = ctx(B)
    await chamar({ empresaId: B.toUpperCase(), rota: '/', modo: 'trocar' })
    expect(h.gravados[0].valor).toBe(B)
  })
})

describe('escolherEmpresa — a guarda (piso consulta)', () => {
  it('usa exigirPapel com o piso consulta', async () => {
    await chamar({ empresaId: B, rota: '/', modo: 'trocar' })
    expect(vi.mocked(exigirPapel)).toHaveBeenCalledWith(expect.anything(), 'consulta')
  })

  it('guarda recusou (sem sessão, desligado): devolve a frase da guarda; nada é confirmado nem gravado', async () => {
    h.guarda = { ok: false, erro: 'Sua sessão expirou.' }
    expect(await chamar({ empresaId: B, rota: '/', modo: 'trocar' })).toEqual({ ok: false, erro: 'Sua sessão expirou.' })
    expect(h.confirmacoes).toEqual([])
    expect(h.gravados).toEqual([])
  })
})

describe('escolherEmpresa — os dois modos e o destino', () => {
  it("'trocar': a rota de um registro volta para a lista da área", async () => {
    await chamar({ empresaId: B, rota: '/ativos/00000000-0000-4000-8000-000000000001', modo: 'trocar' })
    expect(h.destino).toBe('/ativos')
  })

  it("'trocar': um slug de relatório volta para o Consolidado, e os parâmetros de registro saem", async () => {
    await chamar({ empresaId: B, rota: '/relatorios/filial-alfa?filial=3', modo: 'trocar' })
    expect(h.destino).toBe('/relatorios/geral')
  })

  it("'abrir-registro': a PRÓPRIA rota (a troca e a volta à mesma URL)", async () => {
    await chamar({ empresaId: B, rota: '/ativos/00000000-0000-4000-8000-000000000001', modo: 'abrir-registro' })
    expect(h.destino).toBe('/ativos/00000000-0000-4000-8000-000000000001')
    expect(h.gravados).toHaveLength(1)
  })

  it.each([['trocar'], ['abrir-registro']] as const)("modo %s: rota externa NUNCA vira destino (sem redirecionamento aberto)", async (modo) => {
    await chamar({ empresaId: B, rota: '//outro.exemplo/x', modo })
    expect(h.destino).toBe('/')
    expect(h.gravados).toHaveLength(1) // a troca valeu; o destino é que cai na raiz
  })
})
