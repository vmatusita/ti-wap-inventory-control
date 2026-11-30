import { beforeEach, describe, expect, it, vi } from 'vitest'

// O COMPORTAMENTO da fonte da porta (F68B · revisão adversarial): o laço de páginas (`todas`), os lotes de ids
// (`porLotes`), o corte pelo `limite`, a parada, a faixa de datas e a pessoa nula — com um `lerPorta` FALSO, que devolve
// páginas fabricadas e anota cada chamada. A igualdade das LINHAS com as do operador é do banco
// (`supabase/tests/f68b_equivalencia.sql`) e da régua de ponta a ponta; aqui é o laço TS que a monta. Dados fictícios.

type Pagina = { linhas: Record<string, unknown>[]; proximo: string | number | null }
const h = vi.hoisted(() => ({
  chamadas: [] as { pedido: string; args: Record<string, unknown> }[],
  responder: (() => ({ linhas: [], proximo: null })) as (pedido: string, args: Record<string, unknown>, n: number) => Pagina,
}))
vi.mock('@/lib/supabase/publico', () => ({
  lerPorta: vi.fn(async (pedido: string, _slug: string, _sessao: string, args: Record<string, unknown>) => {
    h.chamadas.push({ pedido, args })
    return h.responder(pedido, args, h.chamadas.filter((c) => c.pedido === pedido).length)
  }),
}))

const { fonteDaPorta } = await import('./fonte-porta')
const fonte = fonteDaPorta('ficticia', 'token-ficticio')
const linhas = (n: number, prefixo: string) => Array.from({ length: n }, (_, i) => ({ id: `${prefixo}${i + 1}` }))

beforeEach(() => {
  h.chamadas = []
})

describe('fonteDaPorta — o laço de páginas e os lotes', () => {
  it('KEYSET: segue o `proximo` como `depois_de`, pede 1.000 por página, junta na ordem e para no `proximo` nulo', async () => {
    h.responder = (_p, _a, n) => (n === 1 ? { linhas: linhas(1000, 'a'), proximo: 'a1000' } : { linhas: linhas(3, 'b'), proximo: null })
    const r = await fonte.estadoAtual(null)
    expect(r).toHaveLength(1003)
    expect(r[0]!.id).toBe('a1')
    expect(r[1002]!.id).toBe('b3')
    expect(h.chamadas.map((c) => c.args)).toEqual([{ tamanho: 1000 }, { tamanho: 1000, depois_de: 'a1000' }])
  })

  it('a filial vai como `filial` (o Consolidado não manda a chave)', async () => {
    h.responder = () => ({ linhas: [], proximo: null })
    await fonte.estadoAtual(7)
    await fonte.estadoAtual(null)
    expect(h.chamadas[0]!.args).toMatchObject({ filial: 7 })
    expect(h.chamadas[1]!.args).not.toHaveProperty('filial')
  })

  it('OFFSET: segue o `proximo` como `desde`', async () => {
    h.responder = (_p, _a, n) => (n === 1 ? { linhas: linhas(1000, 'x'), proximo: 1000 } : { linhas: linhas(10, 'y'), proximo: null })
    const r = await fonte.estadoAsOf(null, '2026-10-31')
    expect(r).toHaveLength(1010)
    expect(h.chamadas[1]!.args).toEqual({ data: '2026-10-31', tamanho: 1000, desde: 1000 })
  })

  it('o LIMITE corta no meio: a última página pede só o que falta, e o laço para no limite', async () => {
    h.responder = (_p, args, n) => ({ linhas: linhas(Number(args.tamanho), `p${n}-`), proximo: n * 1000 })
    const r = await fonte.tabelaDoPeriodo('saidas', null, { de: '2026-10-01', ate: '2026-10-31' }, 1500)
    expect(r).toHaveLength(1500)
    expect(h.chamadas.map((c) => c.args.tamanho)).toEqual([1000, 500])
    // a pessoa não existe na porta: chega à montagem como nula
    expect(r.every((l) => l.colaborador === null && l.setor === null)).toBe(true)
  })

  it('LOTES: 250 ids viram 3 pedidos (100, 100, 50), na ordem dos ids', async () => {
    h.responder = (_p, args) => ({ linhas: (args.ids as string[]).map((id) => ({ id })), proximo: null })
    const ids = Array.from({ length: 250 }, (_, i) => `id-${i}`)
    const r = await fonte.dadosAtivos(ids)
    expect(h.chamadas.map((c) => (c.args.ids as string[]).length)).toEqual([100, 100, 50])
    expect(r.map((l) => l.id)).toEqual(ids)
    expect(await fonte.dadosAtivos([])).toEqual([])
    expect(h.chamadas).toHaveLength(3) // a lista vazia não chama o banco
  })

  it('o cursor que NÃO anda lança (em vez de girar até o teto)', async () => {
    h.responder = () => ({ linhas: linhas(1000, 'z'), proximo: 'z1000' })
    await expect(fonte.estadoAtual(null)).rejects.toThrow(/cursor não avançou/)
  })

  it('uma página VAZIA encerra, mesmo com `proximo`', async () => {
    h.responder = (_p, _a, n) => (n === 1 ? { linhas: linhas(1000, 'a'), proximo: 'a1000' } : { linhas: [], proximo: 'a1001' })
    expect(await fonte.estadoAtual(null)).toHaveLength(1000)
    expect(h.chamadas).toHaveLength(2)
  })

  it('o pedido SEM página que devolve `proximo` lança (a porta mudou de contrato)', async () => {
    h.responder = () => ({ linhas: [], proximo: 5 })
    await expect(fonte.serieMensal(null, { de: '2026-01-01', ate: '2026-10-31' })).rejects.toThrow(/sem página/)
  })
})

describe('fonteDaPorta — a faixa de datas e o que a porta não tem', () => {
  it('a data FORA da faixa vai pela borda (1900-01-01 / 2999-12-31): o período anterior de 01/01/1900 não derruba a página', async () => {
    h.responder = () => ({ linhas: [], proximo: null })
    await fonte.estadoAsOf(null, '1899-12-31')
    await fonte.resumo(null, { de: '1899-01-01', ate: '1899-12-31' })
    await fonte.serieMensal(null, { de: '2026-01-01', ate: '3000-01-01' })
    await fonte.contarTabelaDoPeriodo('saidas', null, { de: '1899-06-01', ate: '1900-02-01' })
    expect(h.chamadas.map((c) => c.args)).toEqual([
      { data: '1900-01-01', tamanho: 1000 },
      { de: '1900-01-01', ate: '1900-01-01' },
      { de: '2026-01-01', ate: '2999-12-31' },
      { familia: 'saidas', de: '1900-01-01', ate: '1900-02-01' },
    ])
  })

  it('a data DENTRO da faixa passa intacta', async () => {
    h.responder = () => ({ linhas: [], proximo: null })
    await fonte.resumo(3, { de: '2026-11-23', ate: '2026-11-27' })
    expect(h.chamadas[0]!.args).toEqual({ filial: 3, de: '2026-11-23', ate: '2026-11-27' })
  })

  it('a pessoa chega NULA (estado, as-of, anotações, lançamentos) e a porta não serve pendências', async () => {
    h.responder = (pedido) => ({
      linhas: pedido === 'ler_anotacoes' ? [{ ativo_id: 'a', texto: 't', created_at: '2026-11-01T00:00:00Z' }] : [{ id: 'x' }],
      proximo: null,
    })
    expect((await fonte.estadoAtual(null))[0]).toMatchObject({ colaborador_atual: null, setor_atual: null })
    expect((await fonte.estadoAsOf(null, '2026-11-01'))[0]).toMatchObject({ colaborador: null, setor: null })
    expect((await fonte.anotacoesManutencao(['a'], '2026-11-01'))[0]).toMatchObject({ autor: null })
    expect((await fonte.lancamentosDoPeriodo(null, { de: '2026-11-01', ate: '2026-11-30' }))[0]).toMatchObject({ colaborador: null })
    expect(fonte.pendencias).toBeNull()
  })
})
