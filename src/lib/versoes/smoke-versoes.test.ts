// F71 — os marcadores do smoke de `/versoes` contra o que a página de fato escreve (trava de mesa).
//
// Achado da revisão adversarial da F71: o `marcadorAusente` da entrada `/versoes` do smoke era "começou a usar o sistema",
// e esse trecho está na PRÓPRIA entrada 1.83.0 do registry — que a WAP (a empresa de origem, a conta do smoke) vê na lista
// inteira. O smoke passaria antes do deploy e reprovaria logo depois, como o marcador de premissa errada que custou um
// rollback em produção na F70C. Esta trava amarra os dois marcadores ao que a tela escreve:
//   · o `marcador` é o título de uma entrada de JULHO de 2026 (a origem vê tudo; uma empresa nova, criada depois, não vê);
//   · o `marcadorAusente` está nas DUAS frases da lista filtrada (`FRASE_LISTA_DESDE`, `TITULO_SEM_VERSAO_NOVA`) e em NENHUM
//     título ou mudança do registry, nem como literal na página.
// `scripts/smoke/smoke-prod.mjs` é .mjs e não importa TypeScript: a entrada é lida como texto, como em `smoke-ajuda.test.ts`.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { VERSOES } from '@/lib/versoes/registry'
import { FRASE_LISTA_DESDE, TITULO_SEM_VERSAO_NOVA } from '@/lib/versoes/visiveis'

const RAIZ = process.cwd()
const SMOKE = readFileSync(join(RAIZ, 'scripts', 'smoke', 'smoke-prod.mjs'), 'utf8')
const PAGINA = readFileSync(join(RAIZ, 'src', 'app', '(app)', 'versoes', 'page.tsx'), 'utf8')

function entradaVersoes(): { marcador: string; ausente: string } {
  const m = SMOKE.match(/rota: '\/versoes',[\s\S]*?marcador: '([^']+)',\s*marcadorAusente: '([^']+)',/)
  if (!m) throw new Error("a entrada { rota: '/versoes', marcador, marcadorAusente } não foi achada no smoke")
  return { marcador: m[1]!, ausente: m[2]! }
}

describe('os marcadores do smoke de /versoes (F71)', () => {
  const { marcador, ausente } = entradaVersoes()

  it('o marcador é o título de uma entrada de julho de 2026 (a lista inteira renderizou)', () => {
    const dona = VERSOES.find((v) => v.titulo === marcador)
    expect(dona, `nenhuma entrada tem o título "${marcador}"`).toBeDefined()
    expect(dona!.data.startsWith('2026-07-')).toBe(true)
  })

  it('o marcador ausente está nas duas frases da lista filtrada', () => {
    expect(FRASE_LISTA_DESDE).toContain(ausente)
    expect(TITULO_SEM_VERSAO_NOVA).toContain(ausente)
  })

  it('o marcador ausente não está em nenhum título nem mudança do registry (a origem vê todas)', () => {
    const dentro = VERSOES.flatMap((v) =>
      [v.titulo, ...v.mudancas].filter((t) => t.includes(ausente)).map(() => v.versao),
    )
    expect(dentro, `o trecho "${ausente}" está nas entradas: ${dentro.join(', ')}`).toEqual([])
  })

  it('nem como literal na página (só pelas frases importadas de visiveis.ts)', () => {
    expect(PAGINA.includes(ausente)).toBe(false)
  })
})
