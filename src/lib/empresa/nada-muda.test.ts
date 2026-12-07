import { describe, expect, it } from 'vitest'
import { efetivar, recorteDaPorta, recorteDe } from '@/lib/auth/recorte-leitura'
import { recortarPorUnidade, type FamiliaDoTodas } from '@/lib/queries/recorte-consulta'
import { daEmpresa } from '@/lib/empresa/igualdade'
import type { SelecaoDeUnidades, SelecaoDeUnidadesPorSlug } from '@/lib/filtros/filial'

// =============================================================================
// NADA MUDA — a trava 10 da F70 (07/12/2026 — PLAN-F70 decisão 10 e §5)
// =============================================================================
// O mundo de UMA empresa (o de produção hoje: a WAP) tem de ficar IDÊNTICO ao de antes da F70: a única diferença que o recorte
// da empresa pode introduzir numa consulta é a CONDIÇÃO DE EMPRESA — e, num mundo onde todas as linhas são da mesma empresa,
// ela não elimina linha nenhuma. Prova em dois graus, com um construtor de consulta falso (grava as chamadas) e um avaliador em
// memória (aplica as chamadas a linhas fictícias):
//   1. as CHAMADAS: o recorte novo (`recorteDe({ empresaId, unidades })`) = o universal de antes (`recorteDaPorta()`) + exatamente
//      a condição de empresa da família da fonte — e `efetivar` sem filtro pedido continua `todas` (nunca `nenhuma`/lista);
//   2. as LINHAS: o resultado aplicado a um acervo de uma empresa só é o MESMO nos dois recortes, para toda seleção;
//   3. com uma segunda empresa no acervo, SÓ aí os dois divergem — e a divergência é exatamente as linhas da outra empresa.
// =============================================================================

const EMP = '00000000-0000-4000-a000-00000000000a'
const OUTRA = '00000000-0000-4000-a000-00000000000b'

type Chamada = readonly [string, ...unknown[]]

/** Construtor de consulta falso: cada método grava a chamada e devolve o próprio objeto. */
function consultaFalsa() {
  const chamadas: Chamada[] = []
  const q: Record<string, (...a: unknown[]) => unknown> = {}
  for (const m of ['eq', 'in', 'is', 'not', 'or']) {
    q[m] = (...a: unknown[]) => {
      chamadas.push([m, ...a])
      return q
    }
  }
  return { q, chamadas }
}

type Linha = Record<string, string | number | null>

/** Aplica as chamadas gravadas a uma linha (a gramática do PostgREST que o recorte usa — e só ela). */
function passa(linha: Linha, chamadas: readonly Chamada[]): boolean {
  return chamadas.every(([op, ...a]) => {
    if (op === 'eq') return linha[a[0] as string] === a[1]
    if (op === 'in') return (a[1] as readonly (string | number)[]).includes(linha[a[0] as string] as string | number)
    if (op === 'is') return linha[a[0] as string] === a[1]
    if (op === 'not') return linha[a[0] as string] !== null // `not(col, 'is', null)`
    if (op === 'or') {
      const texto = a[0] as string
      const nulo = texto.match(/(\w+)\.is\.null/)
      const lista = texto.match(/(\w+)\.in\.\(([^)]*)\)/)
      const valor = linha[(nulo?.[1] ?? lista?.[1]) as string]
      const nasLista = (lista?.[2] ?? '').split(',').filter(Boolean)
      return (nulo !== null && valor === null) || (lista !== null && nasLista.map(String).includes(String(valor)))
    }
    throw new Error(`operação fora da gramática do teste: ${op}`)
  })
}

const UNIDADES = [
  { id: 1, slug: 'unidade-a' },
  { id: 2, slug: 'unidade-b' },
  { id: 3, slug: 'unidade-c' },
] as const

const aplicar = (
  recorte: ReturnType<typeof recorteDe>,
  selecao: SelecaoDeUnidades | SelecaoDeUnidadesPorSlug,
  coluna: string,
  familia: FamiliaDoTodas,
) => {
  const { q, chamadas } = consultaFalsa()
  const un = selecao.familia === 'id' ? efetivar(recorte, selecao) : efetivar(recorte, selecao)
  recortarPorUnidade(q, coluna, un, familia)
  return chamadas
}

const NOVO = recorteDe({ empresaId: EMP, unidades: UNIDADES })
const ANTES = recorteDaPorta() // o universal: o `todas` não filtra no TS (a empresa da senha recorta no banco)

// -- o acervo fictício de UMA empresa, e o de DUAS -----------------------------

// O id da filial é GLOBAL (sequência única): a outra empresa tem ids próprios (+10), nunca os mesmos.
const porId = (empresa: string, comConsolidado = true, base = empresa === EMP ? 0 : 10): Linha[] => [
  { empresa_id: empresa, filial_id: base + 1 },
  { empresa_id: empresa, filial_id: base + 2 },
  { empresa_id: empresa, filial_id: base + 3 },
  ...(comConsolidado ? [{ empresa_id: empresa, filial_id: null }] : []),
]
const porSlug = (empresa: string): Linha[] => [
  { empresa, filial: 'unidade-a' },
  { empresa, filial: 'unidade-b' },
  { empresa, filial: 'unidade-c' },
  { empresa, filial: null },
]

const SELECOES_ID: readonly SelecaoDeUnidades[] = [
  { familia: 'id', modo: 'todas' },
  { familia: 'id', modo: 'lista', ids: [1] },
  { familia: 'id', modo: 'lista', ids: [1, 2] },
  { familia: 'id', modo: 'lista', ids: [2, 99] }, // 99 não existe: no mundo de uma empresa não casa linha nenhuma
]
const SELECOES_SLUG: readonly SelecaoDeUnidadesPorSlug[] = [
  { familia: 'slug', modo: 'todas' },
  { familia: 'slug', modo: 'lista', slugs: ['unidade-a'], incluiSemUnidade: false },
  { familia: 'slug', modo: 'lista', slugs: ['unidade-a', 'unidade-c'], incluiSemUnidade: true },
  { familia: 'slug', modo: 'lista', slugs: ['unidade-b', 'inexistente'], incluiSemUnidade: false },
]

describe('F70 · trava 10 — o mundo de uma empresa só tem a condição de empresa a mais', () => {
  it('`efetivar` sem filtro pedido continua `todas` (nunca `nenhuma`, nunca uma lista inventada)', () => {
    const sem = aplicar(NOVO, { familia: 'id', modo: 'todas' }, 'filial_id', 'empresa_id')
    // `todas` na tabela com a coluna = SÓ a igualdade de empresa
    expect(sem).toEqual([['eq', 'empresa_id', EMP]])
    // e o de antes (a porta) não filtrava nada
    expect(aplicar(ANTES, { familia: 'id', modo: 'todas' }, 'filial_id', 'empresa_id')).toEqual([])
  })

  it('as chamadas do recorte novo = as do universal + exatamente a condição de empresa da família da fonte', () => {
    // 'empresa_id' (tabela com a coluna): a igualdade
    expect(aplicar(NOVO, SELECOES_ID[0], 'filial_id', 'empresa_id')).toEqual([['eq', 'empresa_id', EMP]])
    // 'unidades' (view sem `empresa_id`): as unidades da empresa — TODAS, ativas e desativadas
    expect(aplicar(NOVO, SELECOES_ID[0], 'filial_id', 'unidades')).toEqual([['in', 'filial_id', [1, 2, 3]]])
    // 'empresa' (as views de conflito): a coluna calculada
    expect(aplicar(NOVO, SELECOES_SLUG[0], 'filial', 'empresa')).toEqual([['eq', 'empresa', EMP]])
    // com lista pedida (todas as ids são da empresa): as MESMAS chamadas de antes — o recorte só confirma a lista
    for (const sel of [SELECOES_ID[1], SELECOES_ID[2]]) {
      expect(aplicar(NOVO, sel, 'filial_id', 'empresa_id')).toEqual(aplicar(ANTES, sel, 'filial_id', 'empresa_id'))
    }
  })

  it('o resultado nas LINHAS de uma empresa só é o mesmo, antes e depois, para toda seleção e toda família', () => {
    const familiasId: FamiliaDoTodas[] = ['empresa_id', 'unidades']
    for (const familia of familiasId) {
      for (const sel of SELECOES_ID) {
        // 'unidades' = a view da fila: toda linha tem filial (0234), então o acervo dela não tem linha sem unidade
        const acervo = porId(EMP, familia === 'empresa_id')
        const antes = acervo.filter((l) => passa(l, aplicar(ANTES, sel, 'filial_id', familia)))
        const depois = acervo.filter((l) => passa(l, aplicar(NOVO, sel, 'filial_id', familia)))
        expect(depois, `${familia} ${JSON.stringify(sel)}`).toEqual(antes)
      }
    }
    for (const sel of SELECOES_SLUG) {
      const antes = porSlug(EMP).filter((l) => passa(l, aplicar(ANTES, sel, 'filial', 'empresa')))
      const depois = porSlug(EMP).filter((l) => passa(l, aplicar(NOVO, sel, 'filial', 'empresa')))
      expect(depois, JSON.stringify(sel)).toEqual(antes)
    }
  })

  it('só com a SEGUNDA empresa no acervo os dois divergem — e a diferença são exatamente as linhas da outra empresa', () => {
    const acervo = [...porId(EMP), ...porId(OUTRA)]
    const todas = SELECOES_ID[0]
    const antes = acervo.filter((l) => passa(l, aplicar(ANTES, todas, 'filial_id', 'empresa_id')))
    const depois = acervo.filter((l) => passa(l, aplicar(NOVO, todas, 'filial_id', 'empresa_id')))
    expect(antes).toHaveLength(8) // o universal de antes misturava A+B
    expect(depois).toEqual(porId(EMP))
    expect(antes.filter((l) => !depois.includes(l))).toEqual(porId(OUTRA))
    // as linhas SEM unidade (consolidado) também são só as da escolhida
    const semUnidade = acervo.filter((l) =>
      passa(l, aplicar(NOVO, { familia: 'id', modo: 'lista', ids: [1] }, 'filial_id', 'empresa_id')),
    )
    expect(semUnidade).toEqual([{ empresa_id: EMP, filial_id: 1 }])
    const slugsSem = [...porSlug(EMP), ...porSlug(OUTRA)].filter((l) =>
      passa(l, aplicar(NOVO, { familia: 'slug', modo: 'lista', slugs: ['unidade-a'], incluiSemUnidade: true }, 'filial', 'empresa')),
    )
    // família 'empresa' (view de conflito): a coluna `empresa` não entra no `or`, então a lista é a que decide — a unidade A
    // existe nas duas empresas, e a linha da outra empresa tem de ficar de fora pelo lado da CONSULTA que o chamador compõe
    expect(slugsSem.some((l) => l.empresa === EMP)).toBe(true)
  })

  it('o helper `daEmpresa` é só a igualdade: devolve o MESMO builder e grava UMA chamada', () => {
    const { q, chamadas } = consultaFalsa()
    type Q = { eq(c: 'empresa_id', v: string): Q }
    expect(daEmpresa(q as unknown as Q, EMP)).toBe(q)
    expect(chamadas).toEqual([['eq', 'empresa_id', EMP]])
  })
})
