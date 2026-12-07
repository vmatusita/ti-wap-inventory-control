import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { recusarFilialInexistente, rotaComBusca, valoresInexistentes } from '@/lib/unidades/pertinencia'
import type { Database } from '@/lib/types/database'

// F57 · Frente F — a recusa de filial inexistente, sem banco. F70 (PLAN §3 c): a pertinência é à empresa ESCOLHIDA; o que
// está fora dela vira aviso (outra empresa alcançável) ou 404 (inexistente / empresa inalcançável). Dados 100% fictícios.
//
// Empresa Alfa (escolhida): filiais ativas alfa(1) bravo(2) charlie(3) delta(4); desativada extinta(5).
// Empresa Beta (alcançável): filial zeta(6). Empresa Gama (NÃO alcançável): filial omega(7).

const ALFA = '00000000-0000-4000-a000-0000000000a1'
const BETA = '00000000-0000-4000-a000-0000000000b2'
const GAMA = '00000000-0000-4000-a000-0000000000c3'

const DA_ALFA = [
  { id: 1, slug: 'alfa', ativo: true },
  { id: 2, slug: 'bravo', ativo: true },
  { id: 3, slug: 'charlie', ativo: true },
  { id: 4, slug: 'delta', ativo: true },
  { id: 5, slug: 'extinta', ativo: false },
]
// o que a RLS mostra ao usuário em `filiais` (as empresas alcançáveis) e a empresa de cada filial
const VISIVEIS = [...DA_ALFA, { id: 6, slug: 'zeta', ativo: true }]
const EMPRESA_DA_FILIAL: Record<number, string> = { 1: ALFA, 2: ALFA, 3: ALFA, 4: ALFA, 5: ALFA, 6: BETA, 7: GAMA }

vi.mock('@/lib/empresa/contexto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/empresa/contexto')>()),
  unidadesDaEscolhida: async () => DA_ALFA,
  contextoDoApp: async () => ({
    tipo: 'ok',
    contexto: {
      escolhida: { id: ALFA, slug: 'alfa', nome: 'Empresa Alfa', papel: 'admin' },
      alcancaveis: [
        { id: ALFA, slug: 'alfa', nome: 'Empresa Alfa', papel: 'admin' },
        { id: BETA, slug: 'beta', nome: 'Empresa Beta', papel: 'admin' },
      ],
    },
  }),
}))
vi.mock('@/lib/escopo/empresa-da-filial', () => ({
  empresaDaFilial: async (_c: unknown, id: number) => EMPRESA_DA_FILIAL[id] ?? null,
}))

function clienteDasFiliais(): { client: SupabaseClient<Database>; consultas: number } {
  const estado = { consultas: 0 }
  function from(tabela: string) {
    if (tabela !== 'filiais') throw new Error(`tabela inesperada: ${tabela}`)
    estado.consultas++
    const filtros: { coluna: string; valores: unknown[] }[] = []
    const builder: unknown = new Proxy(
      {},
      {
        get(_alvo, prop) {
          if (prop === 'then') {
            return (resolver: (v: unknown) => void) =>
              resolver({
                data: VISIVEIS.filter((f) =>
                  filtros.every(({ coluna, valores }) => valores.includes(f[coluna as 'id' | 'slug'])),
                ),
                error: null,
              })
          }
          return (coluna: string, valores: unknown[]) => {
            if (prop === 'in') filtros.push({ coluna, valores })
            return builder
          }
        },
      },
    )
    return builder
  }
  return {
    client: { from } as unknown as SupabaseClient<Database>,
    get consultas() {
      return estado.consultas
    },
  }
}

type Desfecho = { resposta: 'abre' | '404' | 'aviso'; consultas: number; empresas?: string[] }

// `notFound()` do Next lança um erro com `digest` de 404 — é o que a rota propaga.
async function desfecho(
  param: string | undefined,
  familia: 'id' | 'slug',
  opcoes?: { aceitaConsolidado?: boolean },
): Promise<Desfecho> {
  const c = clienteDasFiliais()
  try {
    const aviso = await recusarFilialInexistente(c.client, param, familia, opcoes)
    if (aviso) return { resposta: 'aviso', consultas: c.consultas, empresas: aviso.empresas.map((e) => e.nome) }
    return { resposta: 'abre', consultas: c.consultas }
  } catch (e) {
    const digest = (e as { digest?: string }).digest ?? ''
    if (digest.includes('404')) return { resposta: '404', consultas: c.consultas }
    throw e
  }
}

describe('valoresInexistentes — a conta pura', () => {
  it('devolve o que foi pedido e não existe, na ordem do pedido', () => {
    expect(valoresInexistentes([2, 9999, 4, 77], [1, 2, 3, 4])).toEqual([9999, 77])
    expect(valoresInexistentes(['bravo'], ['bravo'])).toEqual([])
  })
})

describe('recusarFilialInexistente — família por ID', () => {
  it('filial da escolhida abre sem consultar (a lista das unidades já vem do contexto)', async () => {
    expect(await desfecho('2', 'id')).toEqual({ resposta: 'abre', consultas: 0 })
    expect(await desfecho('1,4', 'id')).toEqual({ resposta: 'abre', consultas: 0 })
  })

  it('filial que NÃO existe responde 404 — sozinha ou no meio de uma lista', async () => {
    expect((await desfecho('9999', 'id')).resposta).toBe('404')
    expect((await desfecho('2,9999', 'id')).resposta).toBe('404')
  })

  it('filial de OUTRA empresa alcançável vira aviso com o nome dela; a de empresa inalcançável é 404', async () => {
    expect(await desfecho('6', 'id')).toMatchObject({ resposta: 'aviso', empresas: ['Empresa Beta'] })
    expect((await desfecho('7', 'id')).resposta).toBe('404')
    // uma lista com uma inalcançável é recusada inteira
    expect((await desfecho('6,7', 'id')).resposta).toBe('404')
  })

  it('filial DESATIVADA da escolhida existe: abre (o link antigo não muda de sentido)', async () => {
    expect((await desfecho('5', 'id')).resposta).toBe('abre')
  })

  it('sem parâmetro, `todas` e lixo não consultam nada — o parser já os ignora', async () => {
    for (const param of [undefined, '', 'todas', 'abc', '99999', '0,-1']) {
      expect(await desfecho(param, 'id'), String(param)).toEqual({ resposta: 'abre', consultas: 0 })
    }
  })
})

describe('recusarFilialInexistente — família por SLUG', () => {
  it('slug da escolhida abre; o de filial desativada também', async () => {
    expect((await desfecho('bravo', 'slug')).resposta).toBe('abre')
    expect((await desfecho('extinta', 'slug')).resposta).toBe('abre')
  })

  it('slug que não existe responde 404; o de outra empresa alcançável é aviso', async () => {
    expect((await desfecho('fantasma', 'slug')).resposta).toBe('404')
    expect((await desfecho('bravo,fantasma', 'slug')).resposta).toBe('404')
    expect(await desfecho('zeta', 'slug')).toMatchObject({ resposta: 'aviso', empresas: ['Empresa Beta'] })
  })

  it('o slug do Consolidado só passa onde a rota o aceita', async () => {
    expect(await desfecho('geral', 'slug', { aceitaConsolidado: true })).toEqual({ resposta: 'abre', consultas: 0 })
    expect((await desfecho('geral,bravo', 'slug', { aceitaConsolidado: true })).resposta).toBe('abre')
    // Em /pendencias `geral` não é filial nenhuma.
    expect((await desfecho('geral', 'slug')).resposta).toBe('404')
  })

  it('slug fora do formato é lixo: ignorado, sem consulta', async () => {
    expect(await desfecho('NÃO VALE', 'slug')).toEqual({ resposta: 'abre', consultas: 0 })
  })
})

describe('rotaComBusca — a rota atual com a querystring, para o botão "Abrir na <empresa>"', () => {
  it('mantém os parâmetros, inclusive o repetido, e some a interrogação quando não há busca', () => {
    expect(rotaComBusca('/pendencias', {})).toBe('/pendencias')
    expect(rotaComBusca('/pendencias', { filial: 'zeta', a: ['1', '2'], vazio: undefined })).toBe(
      '/pendencias?filial=zeta&a=1&a=2',
    )
  })
})
