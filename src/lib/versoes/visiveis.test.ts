import { describe, expect, it } from 'vitest'

import { VERSOES } from '@/lib/versoes/registry'
import type { EntradaVersao } from '@/lib/versoes/tipos'
import { versoesVisiveis } from '@/lib/versoes/visiveis'

// F71 (09/12/2026 · PLAN-F71 decisão 2; decisão 09/12-5 do Johnny) — QUEM VÊ CADA VERSÃO.
//
// A plataforma (o suporte do sistema) vê a lista inteira, sem consultar a data. A empresa de ORIGEM (a primeira criada:
// a função `versoes_visiveis_desde` devolve null para ela) vê a lista inteira — ela usou o sistema antes de ele ter a
// camada de empresa, e a data de criação dela (22/09/2026, a migration 0152) é posterior ao go-live de julho. Uma empresa
// criada depois vê a partir da data em que entrou, INCLUSIVE; antes disso, a lista vazia.

const entrada = (versao: string, data: string): EntradaVersao => ({
  versao,
  data,
  titulo: `Versão ${versao}`,
  mudancas: ['Uma mudança.', 'Outra mudança.'],
})

const FICTICIAS: readonly EntradaVersao[] = [
  entrada('1.3.0', '2026-12-20'),
  entrada('1.2.0', '2026-12-10'),
  entrada('1.1.0', '2026-11-01'),
  entrada('1.0.0', '2026-07-15'),
]

const julho = (lista: readonly EntradaVersao[]) => lista.filter((v) => v.data.startsWith('2026-07'))

describe('versoesVisiveis — quem vê cada versão (F71 · decisão 2)', () => {
  it('a plataforma vê tudo, qualquer que seja a data (ela nem consulta a data)', () => {
    const r = versoesVisiveis(FICTICIAS, '2099-01-01', true)
    expect(r.entradas).toEqual(FICTICIAS)
    expect(r.desde).toBeNull()
  })

  it('a empresa de origem (data nula) vê tudo, julho de 2026 incluído', () => {
    const r = versoesVisiveis(VERSOES, null, false)
    expect(r.entradas).toEqual(VERSOES)
    expect(julho(r.entradas).length).toBeGreaterThan(0)
    expect(r.desde).toBeNull()
  })

  it('a data CRUA de criação da origem (22/09/2026) esconderia julho — por isso a origem recebe null, não a data', () => {
    expect(julho(versoesVisiveis(VERSOES, '2026-09-22', false).entradas)).toEqual([])
  })

  it('a empresa criada depois vê a partir da data dela, inclusive, e não vê o que veio antes', () => {
    const r = versoesVisiveis(FICTICIAS, '2026-12-10', false)
    expect(r.entradas.map((v) => v.versao)).toEqual(['1.3.0', '1.2.0'])
    expect(r.desde).toBe('2026-12-10')
  })

  it('a empresa criada depois da última versão vê a lista vazia (o estado vazio da página)', () => {
    const r = versoesVisiveis(FICTICIAS, '2026-12-21', false)
    expect(r.entradas).toEqual([])
    expect(r.desde).toBe('2026-12-21')
  })

  it('a ordem do registry fica (a mais nova primeiro)', () => {
    const r = versoesVisiveis(FICTICIAS, '2026-11-01', false)
    expect(r.entradas.map((v) => v.versao)).toEqual(['1.3.0', '1.2.0', '1.1.0'])
  })

  it.each(['2026-9-22', '22/09/2026', '2026-09-22T00:00:00Z', ''])(
    'data fora do formato AAAA-MM-DD falha fechado: %s',
    (desde) => {
      expect(() => versoesVisiveis(FICTICIAS, desde, false)).toThrow()
    },
  )
})
