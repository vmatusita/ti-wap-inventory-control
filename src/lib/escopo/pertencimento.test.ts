import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { limpar } from '@/lib/use-server-exports'
import {
  escopoDeGestaoAtual,
  escopoDoImportLog,
  pertenceAoEscopo,
} from '@/lib/escopo/pertencimento'

// =============================================================================
// A FECHADURA DE PERTENCIMENTO (F54), QUE COMPARA DE VERDADE DESDE A F70 — provada por PRESENÇA e por EFEITO, que são
// coisas diferentes e nenhuma das duas basta sozinha:
//
//   · apague a CHAMADA de `urlBackup` ou de `listarImportLogs`  → describe 1 vermelho;
//   · reescreva `pertenceAoEscopo` como `return true`           → describe 2 vermelho.
//
// O TERCEIRO describe é o que a F54 chamava "nada mudou" e a F70 troca por "dois logs, duas empresas": o ator da escolhida
// pertence ao log da escolhida e NÃO ao de outra (a mesma conta alcança as duas, a plataforma).
// =============================================================================

const RAIZ = process.cwd()

/** O fonte de um arquivo do repositório, já sem comentários. */
function fonteViva(rel: string): string {
  return limpar(readFileSync(join(RAIZ, rel), 'utf8'), false)
}

/**
 * Os dois pontos que a F54 amarrou, e o RECORTE de cada um.
 *
 * O recorte existe porque procurar a chamada no ARQUIVO INTEIRO seria fraco demais:
 * `importar.ts` tem quatro Server Actions, e um `pertenceAoEscopo` em qualquer uma
 * delas satisfaria um `includes` no arquivo. A asserção tem de olhar DENTRO da função
 * que emite a URL.
 */
const PONTOS = [
  {
    rotulo: 'urlBackup (a URL assinada do dump)',
    arquivo: 'src/lib/actions/importar.ts',
    inicio: 'export async function urlBackup(',
    fim: 'export async function baixarCsvCorrigido(',
  },
  {
    rotulo: 'listarImportLogs (o histórico de imports)',
    arquivo: 'src/lib/queries/import-logs.ts',
    inicio: 'export async function listarImportLogs(',
    fim: null,
  },
] as const

function corpoDaFuncao(p: (typeof PONTOS)[number]): string {
  const fonte = fonteViva(p.arquivo)
  const i = fonte.indexOf(p.inicio)
  expect(i, `${p.rotulo}: não achei \`${p.inicio}\` em ${p.arquivo}`).toBeGreaterThan(-1)
  const j = p.fim ? fonte.indexOf(p.fim, i) : -1
  return fonte.slice(i, j > -1 ? j : undefined)
}

describe('1. PRESENÇA — os dois pontos chamam a guarda', () => {
  it('há pontos declarados (guarda do próprio teste)', () => {
    expect(PONTOS.length).toBe(2)
  })

  it.each(PONTOS.map((p) => [p.rotulo, p] as const))(
    '`%s` chama `pertenceAoEscopo` dentro da própria função',
    (_r, p) => {
      const corpo = corpoDaFuncao(p)
      expect(
        corpo,
        `${p.rotulo}: a fechadura de pertencimento sumiu deste caminho — é a cadeia de download do dump alheio, e ela é pela APLICAÇÃO (policy de bucket não a fecha)`,
      ).toContain('pertenceAoEscopo')
    },
  )

  it.each(PONTOS.map((p) => [p.rotulo, p] as const))(
    '`%s` alimenta a guarda com o escopo do ATOR e o do RECURSO',
    (_r, p) => {
      // Chamar `pertenceAoEscopo(x, x)` com o mesmo operando dos dois lados seria uma
      // presença que não vira nada na virada. Os dois resolvedores têm de aparecer.
      const corpo = corpoDaFuncao(p)
      expect(corpo).toContain('escopoDeGestaoAtual(')
      expect(corpo).toContain('escopoDoImportLog(')
    },
  )
})

describe('2. EFEITO — a guarda COMPARA, e não devolve `true`', () => {
  const A = '11111111-1111-4111-8111-111111111111'
  const B = '22222222-2222-4222-8222-222222222222'

  it('escopos diferentes → false', () => {
    // ESTA é a asserção que mata a sabotagem "faça a guarda devolver true por outro caminho".
    expect(pertenceAoEscopo({ empresa: A }, { empresa: B })).toBe(false)
  })

  it('escopos iguais → true', () => {
    expect(pertenceAoEscopo({ empresa: A }, { empresa: A })).toBe(true)
  })

  it('a comparação é pelo VALOR, não pela identidade do objeto', () => {
    expect(pertenceAoEscopo({ empresa: A }, { ...escopoDeGestaoAtual(A) })).toBe(true)
  })
})

describe('3. DUAS EMPRESAS — o log de outra empresa alcançável não pertence ao escopo (F70)', () => {
  const A = '11111111-1111-4111-8111-111111111111'
  const B = '22222222-2222-4222-8222-222222222222'

  it('o escopo do ator é a empresa escolhida; o do log é a empresa da linha', () => {
    expect(escopoDeGestaoAtual(A)).toEqual({ empresa: A })
    expect(escopoDoImportLog({ id: 'log-ficticio-1', empresa_id: B })).toEqual({ empresa: B })
  })

  it('o ator da empresa A pertence ao log de A e NÃO ao de B', () => {
    const logA = { id: 'log-ficticio-a', empresa_id: A }
    const logB = { id: 'log-ficticio-b', empresa_id: B }
    expect(pertenceAoEscopo(escopoDeGestaoAtual(A), escopoDoImportLog(logA))).toBe(true)
    expect(pertenceAoEscopo(escopoDeGestaoAtual(A), escopoDoImportLog(logB))).toBe(false)
  })

  it('o filtro de `listarImportLogs` com 50 linhas de A e 7 de B deixa só as 50 de A', () => {
    // As linhas são fictícias (regra 2 do CLAUDE.md); o que importa é a contagem antes e depois.
    const linhas = [
      ...Array.from({ length: 50 }, (_, i) => ({ id: `log-ficticio-a-${i}`, empresa_id: A })),
      ...Array.from({ length: 7 }, (_, i) => ({ id: `log-ficticio-b-${i}`, empresa_id: B })),
    ]
    const depois = linhas.filter((l) => pertenceAoEscopo(escopoDeGestaoAtual(A), escopoDoImportLog(l)))
    expect(depois.length).toBe(50)
  })
})
