import { describe, expect, it, vi } from 'vitest'
import type { DbClient } from './comum'
import { filiaisDaEmpresa } from './recorte-filiais'
import { fonteDoOperador, getUltimasMovimentacoes } from './fonte-operador'

vi.mock('server-only', () => ({}))

// F70 (PLAN-F70 §2.6 e §6 decisão 10) — o CONSOLIDADO da escolhida não soma a outra empresa. Antes, com `filialId = null`, a
// fonte do operador lia as filiais que a RLS mostrava (A+B para quem alcança as duas) e o relatório gerado em A congelava
// dado de B. Aqui, num client falso com DUAS empresas, a fonte inteira só enxerga a da empresa que recebeu.
// Dados 100% fictícios: Empresa Alfa (filiais 1, 2 e a desativada 3) e Empresa Beta (filiais 10 e 11).

const ALFA = '00000000-0000-4000-a000-0000000000a1'
const BETA = '00000000-0000-4000-a000-0000000000b2'

const FILIAIS = [
  { id: 1, slug: 'alfa-um', nome: 'Alfa Um', cidade: 'X', ativo: true, empresa_id: ALFA },
  { id: 2, slug: 'alfa-dois', nome: 'Alfa Dois', cidade: 'X', ativo: true, empresa_id: ALFA },
  { id: 3, slug: 'alfa-extinta', nome: 'Alfa Extinta', cidade: 'X', ativo: false, empresa_id: ALFA },
  { id: 10, slug: 'beta-um', nome: 'Beta Um', cidade: 'Y', ativo: true, empresa_id: BETA },
  { id: 11, slug: 'beta-dois', nome: 'Beta Dois', cidade: 'Y', ativo: true, empresa_id: BETA },
]

type Chamada = { metodo: string; args: unknown[] }

function clienteComDuasEmpresas() {
  const consultas: { tabela: string; chamadas: Chamada[] }[] = []
  const rpcs: { nome: string; args: Record<string, unknown> }[] = []

  function responder(tabela: string, chamadas: Chamada[]) {
    if (tabela !== 'filiais') return { data: [], error: null, count: 0 }
    let linhas = [...FILIAIS]
    for (const { metodo, args } of chamadas) {
      const [coluna, valor] = args as [keyof (typeof FILIAIS)[number], unknown]
      if (metodo === 'eq') linhas = linhas.filter((l) => l[coluna] === valor)
    }
    return { data: linhas, error: null, count: linhas.length }
  }

  function builder(resolver: () => unknown, chamadas: Chamada[]): unknown {
    return new Proxy(
      {},
      {
        get(_alvo, prop) {
          if (prop === 'then') return (res: (v: unknown) => void) => res(resolver())
          return (...args: unknown[]) => {
            chamadas.push({ metodo: String(prop), args })
            return builder(resolver, chamadas)
          }
        },
      },
    )
  }

  const client = {
    from(tabela: string) {
      const chamadas: Chamada[] = []
      consultas.push({ tabela, chamadas })
      return builder(() => responder(tabela, chamadas), chamadas)
    },
    rpc(nome: string, args: Record<string, unknown>) {
      rpcs.push({ nome, args })
      return builder(() => ({ data: [], error: null }), [])
    },
  } as unknown as DbClient
  return { client, consultas, rpcs }
}

describe('o consolidado da escolhida — duas empresas, uma só entra', () => {
  it('`filiaisDaEmpresa` devolve só os ids da empresa pedida, ativas e desativadas', async () => {
    const { client } = clienteComDuasEmpresas()
    expect(await filiaisDaEmpresa(client, ALFA)).toEqual([1, 2, 3])
    expect(await filiaisDaEmpresa(clienteComDuasEmpresas().client, BETA)).toEqual([10, 11])
  })

  it('`listarFiliais` da fonte lê só as ATIVAS da empresa', async () => {
    const { client } = clienteComDuasEmpresas()
    const lista = await fonteDoOperador(client, ALFA).listarFiliais()
    expect(lista.map((f) => f.id)).toEqual([1, 2])
  })

  it('uma leitura de relatório do Consolidado (filial nula) manda ao banco só as filiais da empresa', async () => {
    const { client, rpcs } = clienteComDuasEmpresas()
    await fonteDoOperador(client, ALFA).saldoItensEmNiveis(null, '2026-09-15')
    const chamada = rpcs.find((r) => r.nome === 'rel_saldo_itens_filiais')
    expect(chamada?.args.p_filiais).toEqual([1, 2, 3])

    const outra = clienteComDuasEmpresas()
    await fonteDoOperador(outra.client, BETA).saldoItensEmNiveis(null, '2026-09-15')
    expect(outra.rpcs.find((r) => r.nome === 'rel_saldo_itens_filiais')?.args.p_filiais).toEqual([10, 11])
  })

  it('uma filial pedida não vira o consolidado: a lista é só ela', async () => {
    const { client, rpcs } = clienteComDuasEmpresas()
    await fonteDoOperador(client, ALFA).saldoItensEmNiveis(2, '2026-09-15')
    expect(rpcs.find((r) => r.nome === 'rel_saldo_itens_filiais')?.args.p_filiais).toEqual([2])
  })

  it('as últimas movimentações do painel levam a igualdade da empresa na tabela', async () => {
    const { client, consultas } = clienteComDuasEmpresas()
    await getUltimasMovimentacoes(client, null, { de: '2026-01-01', ate: '2026-09-15' }, 5, BETA)
    const mov = consultas.find((c) => c.tabela === 'movimentacoes')
    expect(mov?.chamadas).toContainEqual({ metodo: 'eq', args: ['empresa_id', BETA] })
  })
})
