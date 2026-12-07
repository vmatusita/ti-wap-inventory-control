import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026) — A REGRA DE ROTA DO REGISTRO QUE A CONSULTA DA ESCOLHIDA NÃO TROUXE (PLAN-F70 §3, decisão 8).
// O contexto tem A (escolhida), B e C alcançáveis. `empresaDoRegistro` é falso (um mapa id → empresa, ou null). Dados fictícios.

vi.mock('server-only', () => ({}))
const naoEncontrado = new Error('NEXT_NOT_FOUND')
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw naoEncontrado
  },
}))

const A = { id: 'emp-a', slug: 'alfa', nome: 'Empresa Alfa', papel: 'operador' as const }
const B = { id: 'emp-b', slug: 'beta', nome: 'Empresa Beta', papel: 'operador' as const }
const C = { id: 'emp-c', slug: 'gama', nome: 'Empresa Gama', papel: 'consulta' as const }

const h = vi.hoisted(() => ({
  empresas: new Map<string, string | null>(),
  leituras: [] as string[],
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/lib/empresa/contexto', () => ({
  contextoDoApp: async () => ({ tipo: 'ok', contexto: { escolhida: A, alcancaveis: [A, B, C] } }),
  SemEmpresaDaSessao: class extends Error {},
}))
vi.mock('@/lib/empresa/registro', async (importar) => {
  const real = await importar<typeof import('@/lib/empresa/registro')>()
  return {
    ...real,
    empresaDoRegistro: async (_c: unknown, _t: string, id: string) => {
      h.leituras.push(id)
      return h.empresas.get(id) ?? null
    },
  }
})

beforeEach(() => {
  h.empresas = new Map()
  h.leituras = []
})

describe('conferirRegistrosForaDaEscolhida', () => {
  it('sem ausente nenhum: segue, sem ler nada', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    const r = await conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: [], inexistente: 'nao-encontrado' })
    expect(r).toEqual({ tipo: 'segue' })
    expect(h.leituras).toEqual([])
  })

  it('registro de OUTRA empresa alcançável: o aviso, com o nome do CONTEXTO', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    h.empresas.set('x1', B.id)
    const r = await conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['x1'], inexistente: 'nao-encontrado' })
    expect(r).toEqual({ tipo: 'aviso', empresas: [{ id: B.id, nome: B.nome }] })
  })

  it('id que não existe (ou que a RLS esconde): 404 na ficha, e o caminho de hoje na movimentação nova', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    await expect(
      conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['x9'], inexistente: 'nao-encontrado' }),
    ).rejects.toBe(naoEncontrado)
    expect(await conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['x9'], inexistente: 'segue' })).toEqual({
      tipo: 'segue',
    })
  })

  it('lista mista A + B (todos alcançáveis): o aviso, um botão por empresa, na ordem do contexto', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    h.empresas.set('c1', C.id)
    h.empresas.set('b1', B.id)
    const r = await conferirRegistrosForaDaEscolhida({
      tabela: 'ativos',
      ausentes: ['c1', 'b1'],
      daEscolhida: 2,
      inexistente: 'segue',
    })
    expect(r).toEqual({
      tipo: 'aviso',
      empresas: [
        { id: B.id, nome: B.nome },
        { id: C.id, nome: C.nome },
      ],
    })
  })

  it('lista com um de outra empresa E um id que não existe: 404 (a regra da lista mista)', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    h.empresas.set('b1', B.id)
    await expect(
      conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['b1', 'fantasma'], daEscolhida: 1, inexistente: 'segue' }),
    ).rejects.toBe(naoEncontrado)
  })

  it('lista só com ids que não existem: segue como hoje (o banner "ficaram de fora")', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    const r = await conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['f1', 'f2'], daEscolhida: 3, inexistente: 'segue' })
    expect(r).toEqual({ tipo: 'segue' })
  })

  it('um ausente que, na verdade, é da escolhida (corrida): nunca vira aviso', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    h.empresas.set('a1', A.id)
    await expect(
      conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: ['a1'], inexistente: 'nao-encontrado' }),
    ).rejects.toBe(naoEncontrado)
  })

  it('uma URL forjada com centenas de ids vira 404, sem uma leitura por id', async () => {
    const { conferirRegistrosForaDaEscolhida } = await import('./registro-fora-da-escolhida')
    const muitos = Array.from({ length: 201 }, (_, i) => `id-${i}`)
    await expect(
      conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: muitos, inexistente: 'segue' }),
    ).rejects.toBe(naoEncontrado)
    expect(h.leituras).toEqual([])
  })
})

describe('rotaComBusca', () => {
  it('remonta o caminho com a query, inclusive parâmetro repetido', async () => {
    const { rotaComBusca } = await import('./registro-fora-da-escolhida')
    expect(rotaComBusca('/movimentacoes/nova', {})).toBe('/movimentacoes/nova')
    expect(rotaComBusca('/movimentacoes/nova', { ativos: 'a,b', tipo: ['x', 'y'], vazio: undefined })).toBe(
      '/movimentacoes/nova?ativos=a%2Cb&tipo=x&tipo=y',
    )
  })
})
