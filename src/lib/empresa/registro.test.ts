import { describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026 — PLAN-F70 §3 e decisão 8): a regra do registro de outra empresa. `decidirRegistro` é pura (o contexto e as
// empresas dos registros); `empresaDoRegistro` é a ÚNICA leitura que pede `empresa_id` de uma linha do acervo, e só destas três
// tabelas — o teste a prova com um client falso que registra a cadeia.

const registrarFalha = vi.hoisted(() => vi.fn())
vi.mock('@/lib/observabilidade', () => ({ registrarFalha }))

const { decidirRegistro, empresaDoRegistro } = await import('@/lib/empresa/registro')

// F70B: a empresa do contexto carrega a marca (sigla, cor, régua, termo) — o padrão, aqui: a regra não a lê.
const MARCA = (sigla: string) => ({ sigla, corAcento: null, patrimonioDigitos: 7, emiteTermo: true })
const A = { id: '00000000-f70a-4000-8000-0000000000a1', slug: 'alfa', nome: 'Empresa Alfa', papel: 'admin' as const, ...MARCA('ALFA') }
const B = { id: '00000000-f70a-4000-8000-0000000000b2', slug: 'beta', nome: 'Empresa Beta', papel: 'consulta' as const, ...MARCA('BETA') }
const C = { id: '00000000-f70a-4000-8000-0000000000c3', slug: 'gama', nome: 'Empresa Gama', papel: 'operador' as const, ...MARCA('GAMA') }
const ALHEIA = '00000000-f70a-4000-8000-0000000000ee'
const contexto = (escolhida: typeof A | typeof B | typeof C = A, alcancaveis: (typeof A | typeof B | typeof C)[] = [A, B, C]) => ({ escolhida, alcancaveis })

describe('decidirRegistro (a regra da §3)', () => {
  it('registro da escolhida: segue', () => {
    expect(decidirRegistro(contexto(), [A.id])).toEqual({ tipo: 'da-escolhida' })
  })

  it('registro de outra alcançável: o aviso, com o nome vindo do CONTEXTO', () => {
    expect(decidirRegistro(contexto(), [B.id])).toEqual({ tipo: 'outra-empresa', empresas: [B] })
  })

  it('registro de empresa NÃO alcançável: não encontrado (nunca revela que existe)', () => {
    expect(decidirRegistro(contexto(), [ALHEIA])).toEqual({ tipo: 'nao-encontrado' })
  })

  it('registro que não existe (null) ou lista vazia: não encontrado', () => {
    expect(decidirRegistro(contexto(), [null])).toEqual({ tipo: 'nao-encontrado' })
    expect(decidirRegistro(contexto(), [])).toEqual({ tipo: 'nao-encontrado' })
  })

  it('lista toda da escolhida: segue; mista com UMA outra alcançável: o aviso, sem item nenhum', () => {
    expect(decidirRegistro(contexto(), [A.id, A.id])).toEqual({ tipo: 'da-escolhida' })
    expect(decidirRegistro(contexto(), [A.id, B.id])).toEqual({ tipo: 'outra-empresa', empresas: [B] })
  })

  it('lista com DUAS outras alcançáveis: um botão por empresa, na ordem do contexto', () => {
    expect(decidirRegistro(contexto(), [C.id, B.id, A.id])).toEqual({ tipo: 'outra-empresa', empresas: [B, C] })
  })

  it('lista com UM item não alcançável (ou inexistente) no meio: not found, mesmo havendo itens de outra alcançável', () => {
    expect(decidirRegistro(contexto(), [B.id, ALHEIA])).toEqual({ tipo: 'nao-encontrado' })
    expect(decidirRegistro(contexto(), [A.id, null])).toEqual({ tipo: 'nao-encontrado' })
  })

  it('a escolhida é B: o registro de A vira o aviso para A', () => {
    expect(decidirRegistro(contexto(B), [A.id])).toEqual({ tipo: 'outra-empresa', empresas: [A] })
  })
})

type Chamada = { tabela: string; select: string; eq: [string, unknown][] }

function clienteFalso(linha: { empresa_id: string } | null, erro: unknown = null) {
  const chamadas: Chamada[] = []
  const client = {
    from(tabela: string) {
      const c: Chamada = { tabela, select: '', eq: [] }
      chamadas.push(c)
      const q = {
        select(s: string) {
          c.select = s
          return q
        },
        eq(col: string, v: unknown) {
          c.eq.push([col, v])
          return q
        },
        async maybeSingle() {
          return { data: linha, error: erro }
        },
      }
      return q
    },
  }
  return { client: client as never, chamadas }
}

describe('empresaDoRegistro (a leitura nomeada)', () => {
  const ID = '00000000-f70a-4000-8000-000000000111'

  it.each(['ativos', 'movimentacoes', 'relatorios_gerados'] as const)('%s: pergunta SÓ empresa_id, por id', async (tabela) => {
    const { client, chamadas } = clienteFalso({ empresa_id: B.id })
    expect(await empresaDoRegistro(client, tabela, ID)).toBe(B.id)
    expect(chamadas).toEqual([{ tabela, select: 'empresa_id', eq: [['id', ID]] }])
  })

  it('id que não é uuid: null, sem ir ao banco', async () => {
    const { client, chamadas } = clienteFalso({ empresa_id: B.id })
    expect(await empresaDoRegistro(client, 'ativos', '1; drop table ativos')).toBeNull()
    expect(await empresaDoRegistro(client, 'ativos', 'novo')).toBeNull()
    expect(chamadas).toEqual([])
  })

  it('a RLS não mostra o registro (linha ausente): null', async () => {
    const { client } = clienteFalso(null)
    expect(await empresaDoRegistro(client, 'ativos', ID)).toBeNull()
  })

  it('erro do banco: falha ALTO, não vira "não encontrado"', async () => {
    const { client } = clienteFalso(null, { message: 'timeout' })
    await expect(empresaDoRegistro(client, 'movimentacoes', ID)).rejects.toThrow(/Falha ao conferir a empresa do registro/)
    expect(registrarFalha).toHaveBeenCalledWith(expect.objectContaining({ escopo: 'empresa.registro' }))
  })
})
