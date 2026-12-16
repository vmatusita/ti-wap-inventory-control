import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { claudeAninhados } from './aninhados'

// O HORIZONTE "ATÉ A F73" SAIU DOS DOCUMENTOS VIVOS (F73 · Frente B, 11/12/2026).
//
// Até a F72B, os documentos vivos e os comentários do código diziam "a WAP é a única em produção até a F73" e "as telas
// sem sessão ficam com a WAP até a F73". A decisão 11/12-1 do Johnny dividiu a fase: a F73 é a REDE (a R$ 0, sem
// cliente) e a F73B é o cliente no ar. Depois desta fase a WAP continua a única em produção, e as telas sem sessão
// continuam com ela — até a F73B. Uma frase viva que ainda diga "até a F73" mente sobre o estado do sistema no dia em
// que a F73 fechou. Esta trava varre os VIVOS (o CLAUDE.md da raiz e os aninhados, a spec, a arquitetura, o índice, o
// runbook e o código) — não os históricos (atas, ADRs, relatórios, planos, ordens, evidências), que descrevem a data
// em que foram escritos e não se reescrevem.

const RAIZ = process.cwd()

const VIVOS_FIXOS = [
  'CLAUDE.md',
  'docs/ESPECIFICACAO.md',
  'docs/ARQUITETURA.md',
  'docs/README.md',
  'docs/RUNBOOK-BANCO.md',
]

function codigo(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) codigo(p, acc)
    else if (/\.(ts|tsx|mjs|mts)$/.test(nome) && !/horizonte-f73\.test\.ts$/.test(nome)) acc.push(p)
  }
  return acc
}

/** "até a F73" sem o "B" — o horizonte velho. */
export const HORIZONTE_VELHO = /\bat[ée] a F73(?![A-Z0-9])/

export function ocorrencias(texto: string): number[] {
  const linhas: number[] = []
  texto.split('\n').forEach((l, i) => {
    if (HORIZONTE_VELHO.test(l)) linhas.push(i + 1)
  })
  return linhas
}

describe('o horizonte "até a F73" não está em nenhum documento vivo nem no código', () => {
  it('a régua reconhece a frase velha e poupa a nova (guarda do próprio teste)', () => {
    expect(ocorrencias('a única em produção até a F73.')).toEqual([1])
    expect(ocorrencias('a única em produção até a F73B (o piloto).')).toEqual([])
    expect(ocorrencias('ate a F73 (sem acento)')).toEqual([1])
  })

  it('documentos vivos', () => {
    const arquivos = [...VIVOS_FIXOS, ...claudeAninhados(RAIZ)]
    const achados = arquivos.flatMap((a) =>
      ocorrencias(readFileSync(join(RAIZ, a), 'utf8')).map((l) => `${a.replaceAll('\\', '/')}:${l}`),
    )
    expect(achados, 'troque o horizonte para a F73B (o cliente no ar), decisão 11/12-1').toEqual([])
  })

  it('código (src/ e scripts/)', () => {
    const arquivos = [...codigo(join(RAIZ, 'src')), ...codigo(join(RAIZ, 'scripts'))]
    const achados = arquivos.flatMap((a) =>
      ocorrencias(readFileSync(a, 'utf8')).map((l) => `${relative(RAIZ, a).replaceAll('\\', '/')}:${l}`),
    )
    expect(achados, 'troque o horizonte para a F73B (o cliente no ar), decisão 11/12-1').toEqual([])
  })
})
