import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement, ReactNode } from 'react'

// F70 (07/12/2026) — AS ROTAS DE REGISTRO DA FRENTE DOS ATIVOS E DAS MOVIMENTAÇÕES (PLAN-F70 §3, decisão 8).
//
// A ficha do ativo, a devolução ao fornecedor, o "Comprar outro igual" e a movimentação nova leem o registro COM a
// igualdade da empresa escolhida; o que ela não traz vira o aviso "Este registro é da <empresa>" (só o nome do contexto,
// nenhum campo do registro) ou o 404. A `generateMetadata` da ficha segue a MESMA regra. Dados 100% fictícios.

vi.mock('server-only', () => ({}))
const naoEncontrado = new Error('NEXT_NOT_FOUND')
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw naoEncontrado
  },
  redirect: vi.fn(),
  useRouter: () => ({}),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

const EMP_A = '00000000-0000-4000-a000-00000000000a'
const ID_B = '00000000-0000-4000-b000-00000000000b'
const ID_A = '00000000-0000-4000-b000-00000000000a'

const h = vi.hoisted(() => ({
  filtros: [] as [string, unknown][],
  consultas: 0,
  conferir: vi.fn(),
  buscarAtivoPorId: vi.fn(),
  buscarAtivoResumo: vi.fn(),
  buscarAtivosResumoPorIds: vi.fn(),
  buscarMovimentacaoParaDuplicar: vi.fn(),
  dadosParaDuplicarCompra: vi.fn(),
  patrimonioLido: null as string | null,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: () => {
      h.consultas++
      const b: Record<string, unknown> = {}
      b.select = () => b
      b.eq = (c: string, v: unknown) => {
        h.filtros.push([c, v])
        return b
      }
      b.maybeSingle = async () => ({ data: h.patrimonioLido === null ? null : { patrimonio: h.patrimonioLido }, error: null })
      return b
    },
  }),
}))
vi.mock('@/lib/empresa/contexto', () => ({
  empresaDaSessao: async () => EMP_A,
  contextoDoApp: async () => ({ tipo: 'ok', contexto: { escolhida: { id: EMP_A, sigla: 'ALFA', corAcento: null, patrimonioDigitos: 7, emiteTermo: true }, alcancaveis: [{ id: EMP_A }] } }),
}))
vi.mock('@/lib/ativos/registro-fora-da-escolhida', async (importar) => {
  const real = await importar<typeof import('@/lib/ativos/registro-fora-da-escolhida')>()
  return { ...real, conferirRegistrosForaDaEscolhida: h.conferir }
})
vi.mock('@/lib/queries/ativos', () => ({
  buscarAtivoPorId: h.buscarAtivoPorId,
  buscarAtivoResumo: h.buscarAtivoResumo,
  buscarAtivosResumoPorIds: h.buscarAtivosResumoPorIds,
  buscarSubstitutoDe: vi.fn(),
  buscarVinculoAtivo: vi.fn(),
  listarAnotacoesDoAtivo: vi.fn(),
}))
vi.mock('@/lib/queries/movimentacoes', () => ({
  buscarMovimentacaoParaDuplicar: h.buscarMovimentacaoParaDuplicar,
  ultimaMovimentacaoDoUsuario: async () => null,
  ultimoEnvioManutencao: vi.fn(),
  listarMovimentacoesDoAtivo: vi.fn(),
}))
vi.mock('@/lib/queries/compras', () => ({
  dadosParaDuplicarCompra: h.dadosParaDuplicarCompra,
  ultimaCompraDoOperador: async () => null,
}))
vi.mock('@/lib/queries/filiais', () => ({ listarFiliais: async () => [] }))
vi.mock('@/lib/queries/kits', () => ({ listarKitsAtivos: async () => [] }))
vi.mock('@/lib/queries/tipos-item', () => ({ listarTiposItem: async () => [] }))
vi.mock('@/lib/queries/itens', () => ({ listarItensAdmin: async () => [], itensQueForamJunto: vi.fn() }))
vi.mock('@/lib/queries/motivos', () => ({ listarMotivos: async () => [] }))
vi.mock('@/lib/auth/acesso', () => ({
  getOperador: async () => ({ id: 'u1', papel: 'operador', escopoEscrita: [1] }),
  MSG_SOMENTE_LEITURA: 'somente leitura',
  msgSemEscritaNaFilial: () => 'sem escrita',
}))

const AVISO = { tipo: 'aviso' as const, empresas: [{ id: 'emp-b', nome: 'Empresa Beta' }] }

/** Acha, na árvore de elementos devolvida pelo Server Component, o primeiro cujo `type` tem este nome. */
type Elemento = ReactElement<Record<string, unknown>>
function achar(no: ReactNode, nome: string): Elemento | null {
  if (!no || typeof no !== 'object') return null
  if (Array.isArray(no)) {
    for (const f of no) {
      const r = achar(f, nome)
      if (r) return r
    }
    return null
  }
  const el = no as ReactElement<{ children?: ReactNode } & Record<string, unknown>>
  const tipo = el.type as { name?: string } | string
  if (typeof tipo !== 'string' && tipo?.name === nome) return el
  return achar(el.props?.children, nome)
}

beforeEach(() => {
  h.filtros = []
  h.consultas = 0
  h.patrimonioLido = null
  for (const f of [h.conferir, h.buscarAtivoPorId, h.buscarAtivoResumo, h.buscarAtivosResumoPorIds, h.buscarMovimentacaoParaDuplicar, h.dadosParaDuplicarCompra]) {
    f.mockReset()
  }
})

describe('/ativos/[id] — generateMetadata', () => {
  it('lê com a igualdade da escolhida, e o patrimônio do ativo dela vai para o título', async () => {
    const { generateMetadata } = await import('./[id]/page')
    h.patrimonioLido = 'WAP0001234'
    const r = await generateMetadata({ params: Promise.resolve({ id: ID_A }) })
    expect(r).toEqual({ title: 'WAP0001234' })
    expect(h.filtros).toContainEqual(['empresa_id', EMP_A])
  })

  it('ativo de outra empresa (a consulta volta vazia): o título é o genérico, sem patrimônio algum', async () => {
    const { generateMetadata } = await import('./[id]/page')
    h.patrimonioLido = null
    expect(await generateMetadata({ params: Promise.resolve({ id: ID_B }) })).toEqual({ title: 'Ativo' })
  })

  it('id que não é uuid: título genérico, e nenhuma consulta ao banco', async () => {
    const { generateMetadata } = await import('./[id]/page')
    expect(await generateMetadata({ params: Promise.resolve({ id: 'xyz' }) })).toEqual({ title: 'Ativo' })
    expect(h.consultas).toBe(0)
  })
})

describe('/ativos/[id] — a ficha', () => {
  it('ativo de outra empresa alcançável: SÓ o aviso, com o nome do contexto e a própria rota', async () => {
    const { default: Ficha } = await import('./[id]/page')
    h.buscarAtivoPorId.mockResolvedValue(null)
    h.conferir.mockResolvedValue(AVISO)
    const el = (await Ficha({ params: Promise.resolve({ id: ID_B }) })) as ReactElement
    expect(h.buscarAtivoPorId).toHaveBeenCalledWith(ID_B, EMP_A)
    expect(h.conferir).toHaveBeenCalledWith({ tabela: 'ativos', ausentes: [ID_B], inexistente: 'nao-encontrado' })
    const aviso = achar(el, 'RegistroDeOutraEmpresa')
    expect(aviso?.props).toEqual({ empresas: AVISO.empresas, rota: `/ativos/${ID_B}` })
  })

  it('ativo que não existe ou inalcançável: 404', async () => {
    const { default: Ficha } = await import('./[id]/page')
    h.buscarAtivoPorId.mockResolvedValue(null)
    h.conferir.mockRejectedValue(naoEncontrado)
    await expect(Ficha({ params: Promise.resolve({ id: ID_B }) })).rejects.toBe(naoEncontrado)
  })
})

describe('/movimentacoes/devolucao-fornecedor e /ativos/novo', () => {
  it('devolução: `?ativo=` de outra empresa vira o aviso (a rota inclui a query)', async () => {
    const { default: Pagina } = await import('../movimentacoes/devolucao-fornecedor/page')
    h.buscarAtivoPorId.mockResolvedValue(null)
    h.conferir.mockResolvedValue(AVISO)
    const el = (await Pagina({ searchParams: Promise.resolve({ ativo: ID_B }) })) as ReactElement
    expect(h.buscarAtivoPorId).toHaveBeenCalledWith(ID_B, EMP_A)
    expect(achar(el, 'RegistroDeOutraEmpresa')?.props).toEqual({
      empresas: AVISO.empresas,
      rota: `/movimentacoes/devolucao-fornecedor?ativo=${ID_B}`,
    })
  })

  it('devolução: id que não existe segue a mensagem de hoje (não vira o aviso)', async () => {
    const { default: Pagina } = await import('../movimentacoes/devolucao-fornecedor/page')
    h.buscarAtivoPorId.mockResolvedValue(null)
    h.conferir.mockResolvedValue({ tipo: 'segue' })
    const el = (await Pagina({ searchParams: Promise.resolve({ ativo: ID_B }) })) as ReactElement
    expect(achar(el, 'RegistroDeOutraEmpresa')).toBeNull()
  })

  it('novo equipamento: `?duplicar=` de outra empresa vira o aviso, sem formulário', async () => {
    const { default: Pagina } = await import('./novo/page')
    h.dadosParaDuplicarCompra.mockResolvedValue(null)
    h.conferir.mockResolvedValue(AVISO)
    const el = (await Pagina({ searchParams: Promise.resolve({ duplicar: ID_B }) })) as ReactElement
    expect(h.dadosParaDuplicarCompra).toHaveBeenCalledWith(ID_B, EMP_A)
    expect(achar(el, 'RegistroDeOutraEmpresa')?.props.rota).toBe(`/ativos/novo?duplicar=${ID_B}`)
    expect(achar(el, 'NovaCompraForm')).toBeNull()
  })
})

describe('/movimentacoes/nova', () => {
  it('lista mista (`?ativos=` com um de A e um de outra empresa): o aviso, nenhum item renderizado', async () => {
    const { default: Pagina } = await import('../movimentacoes/nova/page')
    h.buscarAtivosResumoPorIds.mockResolvedValue([{ id: ID_A }])
    h.conferir.mockResolvedValue(AVISO)
    const el = (await Pagina({ searchParams: Promise.resolve({ ativos: `${ID_A},${ID_B}` }) })) as ReactElement
    expect(h.buscarAtivosResumoPorIds).toHaveBeenCalledWith([ID_A, ID_B], EMP_A)
    // os ausentes e quantos vieram da escolhida chegam à regra da §3
    expect(h.conferir).toHaveBeenCalledWith({ tabela: 'ativos', ausentes: [ID_B], daEscolhida: 1, inexistente: 'segue' })
    expect(achar(el, 'RegistroDeOutraEmpresa')).not.toBeNull()
    expect(achar(el, 'NovaMovimentacaoForm')).toBeNull()
  })

  it('lista só da escolhida: nenhuma pergunta de empresa, o formulário abre com o lote', async () => {
    const { default: Pagina } = await import('../movimentacoes/nova/page')
    h.buscarAtivosResumoPorIds.mockResolvedValue([{ id: ID_A }])
    const el = (await Pagina({ searchParams: Promise.resolve({ ativos: ID_A }) })) as ReactElement
    expect(h.conferir).not.toHaveBeenCalled()
    expect(achar(el, 'NovaMovimentacaoForm')?.props.ativosIniciais).toEqual([{ id: ID_A }])
    // a empresa do render desce ao formulário (cadastro inline de item e de colaborador sem filial, decisão 5)
    expect(achar(el, 'NovaMovimentacaoForm')?.props.empresaId).toBe(EMP_A)
  })

  it('`?ativo=` de outra empresa: o aviso; `?ativo=` apagado: o formulário com o aviso de origem (MOV-14)', async () => {
    const { default: Pagina } = await import('../movimentacoes/nova/page')
    h.buscarAtivoResumo.mockResolvedValue(null)
    h.conferir.mockResolvedValueOnce(AVISO)
    const outra = (await Pagina({ searchParams: Promise.resolve({ ativo: ID_B }) })) as ReactElement
    expect(h.buscarAtivoResumo).toHaveBeenCalledWith(ID_B, EMP_A)
    expect(achar(outra, 'RegistroDeOutraEmpresa')?.props.rota).toBe(`/movimentacoes/nova?ativo=${ID_B}`)

    h.conferir.mockResolvedValueOnce({ tipo: 'segue' })
    const apagado = (await Pagina({ searchParams: Promise.resolve({ ativo: ID_B }) })) as ReactElement
    expect(achar(apagado, 'NovaMovimentacaoForm')?.props.origemInvalida).toBe('ativo')
  })

  it('`?duplicar=` de movimentação de outra empresa: o aviso; a da escolhida segue', async () => {
    const { default: Pagina } = await import('../movimentacoes/nova/page')
    h.buscarMovimentacaoParaDuplicar.mockResolvedValue(null)
    h.conferir.mockResolvedValueOnce(AVISO)
    const el = (await Pagina({ searchParams: Promise.resolve({ duplicar: ID_B }) })) as ReactElement
    expect(h.buscarMovimentacaoParaDuplicar).toHaveBeenCalledWith(ID_B, EMP_A)
    expect(h.conferir).toHaveBeenCalledWith({ tabela: 'movimentacoes', ausentes: [ID_B], inexistente: 'segue' })
    expect(achar(el, 'RegistroDeOutraEmpresa')).not.toBeNull()
  })
})
