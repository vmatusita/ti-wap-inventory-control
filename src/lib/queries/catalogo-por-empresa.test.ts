import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026) — OS CATÁLOGOS E O HISTÓRICO DE ITENS LEEM SÓ A EMPRESA ESCOLHIDA (PLAN-F70 §2.6, decisão 10).
//
// Com a RLS mostrando A+B a quem alcança as duas (a plataforma, a conta compartilhada), um `select` sem a igualdade de empresa
// devolvia o catálogo de B na tela de A: o motivo e o tipo de B nos formulários, o item de B no painel, o cadastro de B na
// administração. Cada leitor abaixo recebe a empresa e a põe como IGUALDADE (`daEmpresa`) na consulta que monta; o cliente falso
// só REGISTRA os filtros (a prova é o filtro que foi ao PostgREST, não o dado devolvido). Dados 100% fictícios.

vi.mock('server-only', () => ({}))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn() }))

const h = vi.hoisted(() => ({ cliente: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.cliente }))

const EMP_A = '00000000-0000-4000-a000-00000000000a'

type Chamada = { tabela: string; filtros: [string, string, unknown][] }

/** Cliente falso: registra os filtros (`eq`/`in`) de cada `.from` e responde vazio (e `count` 0). */
function clienteFalso() {
  const chamadas: Chamada[] = []
  function builder(chamada: Chamada | null): unknown {
    return new Proxy(
      {},
      {
        get(_a, prop: string) {
          if (prop === 'then') {
            return (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok)
          }
          return (...args: unknown[]) => {
            if (chamada && (prop === 'eq' || prop === 'in')) chamada.filtros.push([prop, String(args[0]), args[1]])
            return builder(chamada)
          }
        },
      },
    )
  }
  const client = {
    from(tabela: string) {
      const c: Chamada = { tabela, filtros: [] }
      chamadas.push(c)
      return builder(c)
    },
    rpc: () => builder(null),
  }
  h.cliente = client
  return chamadas
}

const igualdadeDeEmpresa = (c: Chamada) => c.filtros.some(([op, col, v]) => op === 'eq' && col === 'empresa_id' && v === EMP_A)

beforeEach(() => {
  h.cliente = null
})

describe('os leitores do catálogo pedem a empresa como IGUALDADE', () => {
  it('listarItensAtivos e listarItensAdmin', async () => {
    const { listarItensAtivos, listarItensAdmin } = await import('@/lib/queries/itens')
    const chamadas = clienteFalso()
    await listarItensAtivos(EMP_A)
    await listarItensAdmin(EMP_A)
    expect(chamadas.map((c) => c.tabela)).toEqual(['itens', 'itens'])
    expect(chamadas.every(igualdadeDeEmpresa)).toBe(true)
  })

  it('listarTiposItemAtivos, listarTiposItem e listarTiposItemAdmin', async () => {
    const { listarTiposItemAtivos, listarTiposItem, listarTiposItemAdmin } = await import('@/lib/queries/tipos-item')
    const chamadas = clienteFalso()
    await listarTiposItemAtivos(EMP_A)
    await listarTiposItem(EMP_A)
    // o client explícito (o do visualizador) também recebe a empresa — ela é o 1º argumento, o client é o 2º
    await listarTiposItem(EMP_A, h.cliente as never)
    await listarTiposItemAdmin(EMP_A)
    expect(chamadas.map((c) => c.tabela)).toEqual(['tipos_item', 'tipos_item', 'tipos_item', 'tipos_item'])
    expect(chamadas.every(igualdadeDeEmpresa)).toBe(true)
  })

  it('listarMotivos', async () => {
    const { listarMotivos } = await import('@/lib/queries/motivos')
    const chamadas = clienteFalso()
    await listarMotivos(EMP_A)
    expect(chamadas).toHaveLength(1)
    expect(igualdadeDeEmpresa(chamadas[0])).toBe(true)
  })

  it('listarKitsAtivos e listarKitsAdmin', async () => {
    const { listarKitsAtivos, listarKitsAdmin } = await import('@/lib/queries/kits')
    const chamadas = clienteFalso()
    await listarKitsAtivos(EMP_A)
    await listarKitsAdmin(EMP_A)
    expect(chamadas.map((c) => c.tabela)).toEqual(['kits_modelos', 'kits_modelos'])
    expect(chamadas.every(igualdadeDeEmpresa)).toBe(true)
  })

  it('listarColaboradoresAdmin lê os cadastros da empresa', async () => {
    const { listarColaboradoresAdmin } = await import('@/lib/queries/colaboradores')
    const chamadas = clienteFalso()
    await listarColaboradoresAdmin(EMP_A)
    const cadastros = chamadas.filter((c) => c.tabela === 'colaboradores')
    expect(cadastros.length).toBeGreaterThan(0)
    expect(cadastros.every(igualdadeDeEmpresa)).toBe(true)
  })

  it('os leitores do campo de colaborador: cadastro, histórico das duas tabelas e o "já cadastrado"', async () => {
    const { sugestoesDoCampoColaborador } = await import('@/lib/queries/colaboradores')
    const chamadas = clienteFalso()
    await sugestoesDoCampoColaborador('fulano', EMP_A)
    expect(chamadas.map((c) => c.tabela).sort()).toEqual(['colaboradores', 'colaboradores', 'lancamentos_item', 'movimentacoes'])
    expect(chamadas.every(igualdadeDeEmpresa)).toBe(true)
  })

  it('getUltimoLancamento e lancamentosSemVinculo leem só a empresa', async () => {
    const { getUltimoLancamento, lancamentosSemVinculo } = await import('@/lib/queries/itens')
    const chamadas = clienteFalso()
    await getUltimoLancamento('u-ficticio', EMP_A)
    await lancamentosSemVinculo(EMP_A)
    expect(chamadas.map((c) => c.tabela)).toEqual(['lancamentos_item', 'lancamentos_item'])
    expect(chamadas.every(igualdadeDeEmpresa)).toBe(true)
  })
})

describe('getHistoricoLancamentos — o `todas` vira a igualdade de empresa (o índice da 0232)', () => {
  it('sem filtro de filial: igualdade de empresa, e nenhum `in(filial_id)`', async () => {
    const { getHistoricoLancamentos } = await import('@/lib/queries/itens')
    const { efetivar, recorteDe } = await import('@/lib/auth/recorte-leitura')
    const unidades = efetivar(
      recorteDe({ empresaId: EMP_A, unidades: [{ id: 1, slug: 'unidade-a' }] }),
      { familia: 'id', modo: 'todas' },
    )
    const chamadas = clienteFalso()
    await getHistoricoLancamentos({ unidades, page: 1, pageSize: 20 })
    const lancamentos = chamadas.filter((c) => c.tabela === 'lancamentos_item')
    expect(lancamentos.length).toBeGreaterThan(0)
    expect(igualdadeDeEmpresa(lancamentos[0])).toBe(true)
    expect(lancamentos[0].filtros.some(([op, col]) => op === 'in' && col === 'filial_id')).toBe(false)
  })

  it('com filial pedida: o `in(filial_id)` das unidades da escolhida (a de outra empresa já saiu na interseção)', async () => {
    const { getHistoricoLancamentos } = await import('@/lib/queries/itens')
    const { efetivar, recorteDe } = await import('@/lib/auth/recorte-leitura')
    const unidades = efetivar(
      recorteDe({ empresaId: EMP_A, unidades: [{ id: 1, slug: 'unidade-a' }, { id: 2, slug: 'unidade-b' }] }),
      { familia: 'id', modo: 'lista', ids: [2, 99] },
    )
    const chamadas = clienteFalso()
    await getHistoricoLancamentos({ unidades, page: 1, pageSize: 20 })
    const filtros = chamadas.find((c) => c.tabela === 'lancamentos_item')!.filtros
    expect(filtros).toContainEqual(['in', 'filial_id', [2]])
  })
})

describe('filaDeConsolidacao — a view não tem `empresa_id`: recorta pelas unidades da escolhida', () => {
  it('`todas` vira `.in(filial_id, ids de todas as unidades da escolhida)`', async () => {
    const { filaDeConsolidacao } = await import('@/lib/queries/colaboradores')
    const { efetivar, recorteDe } = await import('@/lib/auth/recorte-leitura')
    const unidades = efetivar(
      recorteDe({ empresaId: EMP_A, unidades: [{ id: 1, slug: 'unidade-a' }, { id: 2, slug: 'unidade-b' }] }),
      { familia: 'id', modo: 'todas' },
    )
    const chamadas = clienteFalso()
    await filaDeConsolidacao(unidades)
    expect(chamadas[0].tabela).toBe('v_colaboradores_textos')
    expect(chamadas[0].filtros).toContainEqual(['in', 'filial_id', [1, 2]])
    // a view não tem a coluna: a igualdade de empresa NÃO pode ir a ela
    expect(chamadas[0].filtros.some(([, col]) => col === 'empresa_id')).toBe(false)
  })
})
