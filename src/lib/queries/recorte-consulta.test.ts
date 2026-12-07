import { describe, expect, it } from 'vitest'
import { efetivar, recorteDaPorta, recorteDe } from '@/lib/auth/recorte-leitura'
import { recortarPorUnidade } from '@/lib/queries/recorte-consulta'

// F57 · Frente H — a tradução de `UnidadesEfetivas` em filtro, gravada por um builder falso.
// F70 (PLAN-F70 decisão 6) — o `todas` ganhou a FAMÍLIA DA FONTE (4º argumento) e o recorte é o da EMPRESA da sessão; a porta
// (universal) continua sem filtro. Empresa e filiais 100% fictícias.

type Chamada = [string, ...unknown[]]

function builderQueGrava() {
  const chamadas: Chamada[] = []
  const builder: Record<string, (...args: unknown[]) => unknown> = {}
  for (const metodo of ['in', 'is', 'not', 'or', 'eq']) {
    builder[metodo] = (...args: unknown[]) => {
      chamadas.push([metodo, ...args])
      return builder
    }
  }
  return { builder, chamadas }
}

const EMPRESA = '00000000-0000-4000-a000-0000000000a1'
const UNIDADES = [
  { id: 1, slug: 'alfa' },
  { id: 2, slug: 'bravo' },
  { id: 3, slug: 'charlie' },
]
const SESSAO = recorteDe({ empresaId: EMPRESA, unidades: UNIDADES })
const PORTA = recorteDaPorta()

const TODAS_ID = { familia: 'id', modo: 'todas' } as const

describe('recortarPorUnidade — `todas` por FAMÍLIA DA FONTE (F70)', () => {
  it("'empresa_id' (tabela com a coluna): a igualdade da empresa, e nenhum filtro de unidade", () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(builder, 'filial_id', efetivar(SESSAO, TODAS_ID), 'empresa_id')
    expect(chamadas).toEqual([['eq', 'empresa_id', EMPRESA]])
  })

  it("'unidades' (view sem empresa_id): `.in(coluna, ids de TODAS as unidades da escolhida)`", () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(builder, 'filial_id', efetivar(SESSAO, TODAS_ID), 'unidades')
    expect(chamadas).toEqual([['in', 'filial_id', [1, 2, 3]]])
  })

  it("'unidades' com a escolhida SEM unidade nenhuma: filtro garantidamente falso, nunca a ausência de filtro", () => {
    const { builder, chamadas } = builderQueGrava()
    const vazia = recorteDe({ empresaId: EMPRESA, unidades: [] })
    recortarPorUnidade(builder, 'filial_id', efetivar(vazia, TODAS_ID), 'unidades')
    expect(chamadas).toEqual([
      ['is', 'filial_id', null],
      ['not', 'filial_id', 'is', null],
    ])
  })

  it("'empresa' (conflitos): `.eq('empresa', escolhida)`", () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(builder, 'filial_id', efetivar(SESSAO, TODAS_ID), 'empresa')
    expect(chamadas).toEqual([['eq', 'empresa', EMPRESA]])
  })

  it('na PORTA (universal) o `todas` não aplica filtro nenhum, em qualquer família — quem recorta lá é o banco', () => {
    for (const familia of ['empresa_id', 'unidades', 'empresa'] as const) {
      const { builder, chamadas } = builderQueGrava()
      recortarPorUnidade(builder, 'filial_id', efetivar(PORTA, TODAS_ID), familia)
      expect(chamadas, familia).toEqual([])
    }
  })
})

describe('recortarPorUnidade — um filtro para cada modo, e nenhum modo sem filtro', () => {
  it('`lista` vira `.in` na coluna da unidade (só as unidades da escolhida passam)', () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(
      builder,
      'filial_id',
      efetivar(SESSAO, { familia: 'id', modo: 'lista', ids: [2, 3] }),
      'unidades',
    )
    expect(chamadas).toEqual([['in', 'filial_id', [2, 3]]])
  })

  it('`lista` com o terceiro valor vira um OR — e na tabela com a coluna a igualdade da empresa entra junto', () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(
      builder,
      'filial',
      efetivar(SESSAO, { familia: 'slug', modo: 'lista', slugs: ['bravo'], incluiSemUnidade: true }),
      'empresa_id',
    )
    expect(chamadas).toEqual([
      ['or', 'filial.is.null,filial.in.(bravo)'],
      ['eq', 'empresa_id', EMPRESA],
    ])
  })

  it('`somente-sem-unidade` é o `.is(null)` — e as linhas sem unidade são SEMPRE as da escolhida', () => {
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(
      builder,
      'filial',
      efetivar(SESSAO, { familia: 'slug', modo: 'lista', slugs: [], incluiSemUnidade: true }),
      'empresa_id',
    )
    expect(chamadas).toEqual([
      ['is', 'filial', null],
      ['eq', 'empresa_id', EMPRESA],
    ])
  })

  it('`nenhuma` — a interseção vazia (unidade de OUTRA empresa) — é um filtro GARANTIDAMENTE falso, não a ausência de filtro', () => {
    // O fail-open da convenção antiga: a lista esvaziou e a query devolvia tudo. Agora, id fora da escolhida some do recorte.
    const { builder, chamadas } = builderQueGrava()
    recortarPorUnidade(
      builder,
      'filial_id',
      efetivar(SESSAO, { familia: 'id', modo: 'lista', ids: [99] }),
      'unidades',
    )
    expect(chamadas).toEqual([
      ['is', 'filial_id', null],
      ['not', 'filial_id', 'is', null],
    ])
  })

  it('o OR recusa um valor que mudaria a gramática do filtro', () => {
    const { builder } = builderQueGrava()
    const u = efetivar(PORTA, {
      familia: 'slug',
      modo: 'lista',
      slugs: ['bravo),filial.not.is.null'],
      incluiSemUnidade: true,
    })
    expect(() => recortarPorUnidade(builder, 'filial', u, 'empresa_id')).toThrow(/fora do formato/)
  })
})
