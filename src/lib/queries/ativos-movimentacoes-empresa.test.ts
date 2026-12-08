import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026) — A FRENTE DOS ATIVOS E DAS MOVIMENTAÇÕES LÊ SÓ A EMPRESA ESCOLHIDA (PLAN-F70 §2.6, §3, §4.1 e decisão 10).
//
// Cliente falso com DUAS empresas e o MESMO patrimônio em ambas. Sem a igualdade (`daEmpresa`) a busca de A devolveria o
// ativo de B, e o patrimônio repetido entre A e B viraria "duplicado" dentro de A — as duas sabotagens estão nos casos.
// As listas paginadas são provadas pelo filtro que a consulta MONTA: sem filtro pedido, a igualdade de empresa; com
// filtro de filial, o `in(filial_id)`; e o `in` que cobre TODAS as unidades da escolhida sai. Dados 100% fictícios.

vi.mock('server-only', () => ({}))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn() }))

const h = vi.hoisted(() => ({ cliente: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.cliente }))

const EMP_A = '00000000-0000-4000-a000-00000000000a'
const EMP_B = '00000000-0000-4000-a000-00000000000b'
const ID_A = '00000000-0000-4000-b000-00000000000a'
const ID_B = '00000000-0000-4000-b000-00000000000b'

type Linha = Record<string, unknown> & { __empresa: string }
type Filtro = [string, string, unknown]

/** Cliente falso: aplica `.eq`/`.in` de verdade sobre linhas que carregam a empresa escondida e registra os filtros. */
function clienteFalso(tabelas: Record<string, Linha[]>) {
  const chamadas: { tabela: string; filtros: Filtro[] }[] = []
  function from(tabela: string) {
    const filtros: Filtro[] = []
    chamadas.push({ tabela, filtros })
    let terminal: 'maybeSingle' | null = null
    const valor = (l: Linha, c: string) => (c === 'empresa_id' ? l.__empresa : l[c])
    const builder: unknown = new Proxy(
      {},
      {
        get(_a, prop: string) {
          if (prop === 'then') {
            return (ok: (v: unknown) => unknown) => {
              const rows = (tabelas[tabela] ?? []).filter((l) =>
                filtros.every(([op, c, v]) => {
                  if (op === 'eq') return valor(l, c) === v
                  if (op === 'in') return (v as unknown[]).includes(valor(l, c))
                  return true
                }),
              )
              const limpas = rows.map(({ __empresa, ...resto }) => (void __empresa, resto))
              if (terminal === 'maybeSingle') return Promise.resolve({ data: limpas[0] ?? null, error: null }).then(ok)
              return Promise.resolve({ data: limpas, error: null, count: limpas.length }).then(ok)
            }
          }
          if (prop === 'maybeSingle') {
            terminal = 'maybeSingle'
            return () => builder
          }
          return (...args: unknown[]) => {
            if (prop === 'eq' || prop === 'in') filtros.push([prop, String(args[0]), args[1]])
            return builder
          }
        },
      },
    )
    return builder
  }
  return { client: { from } as never, chamadas }
}

function ativo(id: string, empresa: string, patrimonio: string, extra: Record<string, unknown> = {}): Linha {
  return {
    __empresa: empresa,
    id,
    patrimonio,
    service_tag: null,
    categoria: 'notebook',
    marca: 'Marca X',
    modelo: 'Modelo Y',
    status: 'em_estoque',
    colaborador_atual: null,
    filial_id: 1,
    termo_assinado: null,
    filiais: { slug: 'sede', nome: 'Sede' },
    ...extra,
  }
}

const ativos: Linha[] = [
  ativo(ID_A, EMP_A, 'WAP0001234'),
  ativo(ID_B, EMP_B, 'WAP0001234'),
  ativo('00000000-0000-4000-b000-0000000000a2', EMP_A, 'WAP0009999'),
]

beforeEach(() => {
  h.cliente = null
})

describe('a busca e o detalhe de ativo leem só a empresa pedida', () => {
  it('buscarAtivosParaCombobox: o MESMO patrimônio em A e B devolve só o de A, e não vira duplicado', async () => {
    const { buscarAtivosParaCombobox } = await import('@/lib/queries/ativos')
    h.cliente = clienteFalso({ ativos }).client
    const r = await buscarAtivosParaCombobox('WAP0001234', EMP_A)
    // (a fake não aplica o `.or` da busca: o que vale aqui é a empresa)
    expect(r.map((a) => a.id)).toContain(ID_A)
    expect(r.map((a) => a.id)).not.toContain(ID_B)
    // sem o filtro na contagem, o par A+B contaria como patrimônio duplicado dentro de A
    expect(r.find((a) => a.id === ID_A)?.patrimonio_duplicado).toBe(false)
  })

  it('buscarAtivosPorPatrimonios (o "Colar lista"): só a empresa pedida, e sem ambiguidade falsa', async () => {
    const { buscarAtivosPorPatrimonios } = await import('@/lib/queries/ativos')
    h.cliente = clienteFalso({ ativos }).client
    const deA = await buscarAtivosPorPatrimonios(['WAP0001234'], EMP_A)
    expect(deA.map((a) => a.id)).toEqual([ID_A])
    expect(deA[0].patrimonio_duplicado).toBe(false)
    const deB = await buscarAtivosPorPatrimonios(['WAP0001234'], EMP_B)
    expect(deB.map((a) => a.id)).toEqual([ID_B])
  })

  it('patrimoniosDuplicados: o par entre empresas não conta; dois na mesma empresa contam', async () => {
    const { patrimoniosDuplicados } = await import('@/lib/queries/ativos')
    const dois = [...ativos, ativo('00000000-0000-4000-b000-0000000000a3', EMP_A, 'WAP0009999')]
    const { client } = clienteFalso({ ativos: dois })
    const r = await patrimoniosDuplicados(client, ['WAP0001234', 'WAP0009999'], EMP_A)
    expect([...r]).toEqual(['WAP0009999'])
  })

  it('buscarAtivosResumoPorIds: o id de outra empresa não volta', async () => {
    const { buscarAtivosResumoPorIds } = await import('@/lib/queries/ativos')
    h.cliente = clienteFalso({ ativos }).client
    const r = await buscarAtivosResumoPorIds([ID_A, ID_B], EMP_A)
    expect(r.map((a) => a.id)).toEqual([ID_A])
  })

  it('buscarAtivoPorId / buscarAtivoResumo: com a igualdade da escolhida; id de B ou texto que não é uuid dá null', async () => {
    const { buscarAtivoResumo } = await import('@/lib/queries/ativos')
    const f = clienteFalso({ ativos })
    h.cliente = f.client
    expect((await buscarAtivoResumo(ID_A, EMP_A))?.id).toBe(ID_A)
    expect(await buscarAtivoResumo(ID_B, EMP_A)).toBeNull()
    const antes = f.chamadas.length
    expect(await buscarAtivoResumo('nao-e-uuid', EMP_A)).toBeNull()
    // o `ehUuid` responde ANTES do banco: nenhuma leitura nova
    expect(f.chamadas.length).toBe(antes)
  })
})

describe('movimentações: sugestões, duplicata do dia, "repetir última" e recentes leem só a empresa pedida', () => {
  const mov = (empresa: string, extra: Record<string, unknown>): Linha => ({ __empresa: empresa, ...extra })

  it('sugestoesSetores: o setor de B não é sugestão em A', async () => {
    const { sugestoesSetores } = await import('@/lib/queries/movimentacoes')
    h.cliente = clienteFalso({
      movimentacoes: [mov(EMP_A, { setor: 'Financeiro Alfa' }), mov(EMP_B, { setor: 'Financeiro Beta' })],
    }).client
    expect(await sugestoesSetores('Fin', EMP_A)).toEqual(['Financeiro Alfa'])
    expect(await sugestoesSetores('Fin', EMP_B)).toEqual(['Financeiro Beta'])
  })

  it('possiveisDuplicatasDoDia: a movimentação de B no mesmo dia não acusa duplicata em A', async () => {
    const { possiveisDuplicatasDoDia } = await import('@/lib/queries/movimentacoes')
    const linhaDeB = mov(EMP_B, { id: 'mov-b-1', ativo_id: ID_B, tipo: 'saida', data: '2026-12-01', ativos: { patrimonio: 'WAP0001234' } })
    h.cliente = clienteFalso({ movimentacoes: [linhaDeB] }).client
    const par = [{ ativoId: ID_B, tipo: 'saida' as const, data: '2026-12-01' }]
    expect(await possiveisDuplicatasDoDia(par, EMP_A)).toEqual([])
    expect(await possiveisDuplicatasDoDia(par, EMP_B)).toHaveLength(1)
  })

  it('as leituras de movimentação filtram pela empresa (ultima, duplicar, recentes)', async () => {
    const m = await import('@/lib/queries/movimentacoes')
    const f = clienteFalso({ movimentacoes: [] })
    h.cliente = f.client
    await m.ultimaMovimentacaoDoUsuario('user-1', EMP_A)
    await m.buscarMovimentacaoParaDuplicar(ID_A, EMP_A)
    await m.ultimosAtivosMovimentadosDoOperador('user-1', EMP_A)
    expect(f.chamadas).toHaveLength(3)
    for (const c of f.chamadas) expect(c.filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
    // `?duplicar=` que não é uuid: o `ehUuid` responde antes do banco
    expect(await m.buscarMovimentacaoParaDuplicar('xyz', EMP_A)).toBeNull()
    expect(f.chamadas).toHaveLength(3)
  })
})

describe('as listas paginadas montam o filtro da empresa (decisão 10)', () => {
  async function unidades(selecao: { modo: 'todas' } | { modo: 'lista'; ids: number[] }) {
    const { efetivar, recorteDe } = await import('@/lib/auth/recorte-leitura')
    const recorte = recorteDe({
      empresaId: EMP_A,
      unidades: [
        { id: 1, slug: 'sede' },
        { id: 2, slug: 'filial' },
        { id: 3, slug: 'galpao' },
      ],
    })
    return efetivar(recorte, selecao.modo === 'todas' ? { familia: 'id', modo: 'todas' } : { familia: 'id', modo: 'lista', ids: selecao.ids })
  }

  it('listarAtivos sem filtro de filial: a igualdade de empresa, e nenhum in(filial_id)', async () => {
    const { listarAtivos } = await import('@/lib/queries/ativos')
    const f = clienteFalso({ ativos: [] })
    h.cliente = f.client
    await listarAtivos({ unidades: await unidades({ modo: 'todas' }) })
    const filtros = f.chamadas[0].filtros
    expect(filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
    expect(filtros.some(([op, c]) => op === 'in' && c === 'filial_id')).toBe(false)
  })

  it('listarAtivos com filtro de filial: o in(filial_id) fica', async () => {
    const { listarAtivos } = await import('@/lib/queries/ativos')
    const f = clienteFalso({ ativos: [] })
    h.cliente = f.client
    await listarAtivos({ unidades: await unidades({ modo: 'lista', ids: [2] }) })
    expect(f.chamadas[0].filtros).toContainEqual(['in', 'filial_id', [2]])
  })

  it('listarAtivos: o pedido que cobre TODAS as unidades da escolhida vira a igualdade (o in redundante sai)', async () => {
    const { listarAtivos } = await import('@/lib/queries/ativos')
    const f = clienteFalso({ ativos: [] })
    h.cliente = f.client
    await listarAtivos({ unidades: await unidades({ modo: 'lista', ids: [3, 1, 2] }) })
    const filtros = f.chamadas[0].filtros
    expect(filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
    expect(filtros.some(([op, c]) => op === 'in' && c === 'filial_id')).toBe(false)
  })

  it('listarMovimentacoes: mesma regra, nas duas formas', async () => {
    const { listarMovimentacoes } = await import('@/lib/queries/movimentacoes')
    // F70B: a régua da lista (a escolhida) é parâmetro obrigatório — a da WAP, aqui; a regra testada não a lê.
    const { formatoPatrimonio } = await import('@/lib/patrimonio')
    const formato = formatoPatrimonio(7, 'WAP')
    const todas = clienteFalso({ movimentacoes: [] })
    h.cliente = todas.client
    await listarMovimentacoes({ unidades: await unidades({ modo: 'todas' }), formato })
    expect(todas.chamadas[0].filtros).toContainEqual(['eq', 'empresa_id', EMP_A])

    const filtrada = clienteFalso({ movimentacoes: [] })
    h.cliente = filtrada.client
    await listarMovimentacoes({ unidades: await unidades({ modo: 'lista', ids: [1, 3] }), formato })
    expect(filtrada.chamadas[0].filtros).toContainEqual(['in', 'filial_id', [1, 3]])
  })

  it('a exportação de ativos usa os mesmos filtros da lista', async () => {
    const { listarAtivosParaExport } = await import('@/lib/queries/ativos')
    const f = clienteFalso({ ativos: [] })
    h.cliente = f.client
    await listarAtivosParaExport({ unidades: await unidades({ modo: 'todas' }) })
    expect(f.chamadas[0].filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
  })
})
