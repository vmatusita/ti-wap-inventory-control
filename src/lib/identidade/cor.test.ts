import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import seedrandom from 'seedrandom'
import { describe, expect, it } from 'vitest'

import { COR_ACENTO_PADRAO, CROMO, compor, derivarCoresDaMarca, razaoDeContraste } from '@/lib/identidade/cor'

// A DERIVAÇÃO DA COR DA EMPRESA (F70B · PLAN-F70B decisão 6 e §2.2).
//
// NASCE VERMELHA: `src/lib/identidade/cor.ts` ainda não existe.
//
// Cada empresa tem uma `cor_acento` (hex, ou nula). A moldura (o topo, o menu, a barra de progresso, a porta) a consome — e o
// operador digita o hex que quiser, inclusive um que reprova contraste sobre o cromo. A derivação garante, para QUALQUER cor:
//   P1  acento × cromo `#111110`                       ≥ 3:1   (anéis de foco, barra de progresso: indicador, WCAG 1.4.11)
//   P2  texto × acento                                 ≥ 4,5:1 (o chip da sigla, as iniciais do avatar, o CTA em repouso)
//   P3  texto × (acento a 90% sobre o cromo)           ≥ 4,5:1 (o hover do CTA, `hover:bg-marca-acento/90`)
// medidos no HEX FINAL de 6 dígitos (o pixel que o navegador pinta), pela mesma conta de `scripts/contraste.mjs` (luminância
// WCAG, composição alfa no espaço GAMA). O texto é preto ou branco. O matiz (OKLCH) é preservado em até 3° quando a cor tem
// croma ≥ 0,02 (abaixo disso é cinza e o matiz não está definido).
//
// O TESTE NÃO USA A CONTA DA IMPLEMENTAÇÃO: a luminância, a razão, a composição e a conversão sRGB → OKLCH (Björn Ottosson)
// estão escritas aqui, de forma independente — uma implementação com a conta errada não pode aprovar a si mesma. A composição
// do P3 é a do pixel: arredondada a 8 bits por canal (o navegador compõe e quantiza). As funções exportadas por `cor.ts`
// (`razaoDeContraste`, `compor`) são conferidas contra números conhecidos, à parte.
//
// A VARREDURA (decisão 6): o cubo sRGB com passo 17 por canal (`00,11,…,ff` → 16³ = 4.096 cores, os cantos inclusive) mais 2.000
// cores pseudoaleatórias de semente fixa (`f70b`). O tempo é medido e impresso (alvo < 5 s; o teste não reprova por tempo,
// mas tem 60 s de relógio).
//
// "NOS DOIS TEMAS": o cromo `#111110` (`--brand-dark`) é o MESMO pixel nos dois temas — o `.dark` do `globals.css` não o
// redefine (decisão 5) — então os três pares valem para o claro e para o escuro por construção, e são medidos UMA vez. O teste
// "o tema não muda o cromo" abaixo é o que sustenta essa frase: se um dia o `.dark` redefinir `--brand-dark`, ele reprova e a
// varredura passa a precisar de dois cromos.

// ---------------------------------------------------------------------------------------------------------------------
// A conta independente
// ---------------------------------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number] // 0..255, inteiros

const hexParaRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const rgbParaHex = ([r, g, b]: Rgb) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')

const decodificar = (c: number) => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}
const luminancia = (rgb: Rgb) => 0.2126 * decodificar(rgb[0]) + 0.7152 * decodificar(rgb[1]) + 0.0722 * decodificar(rgb[2])
const razao = (a: string, b: string) => {
  const la = luminancia(hexParaRgb(a))
  const lb = luminancia(hexParaRgb(b))
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
/** A composição do pixel: alfa no espaço gama, quantizada a 8 bits. */
const composicao = (frente: string, alfa: number, fundo: string): string => {
  const f = hexParaRgb(frente)
  const g = hexParaRgb(fundo)
  return rgbParaHex([0, 1, 2].map((i) => Math.round(f[i] * alfa + g[i] * (1 - alfa))) as unknown as Rgb)
}

const PRETO = '#000000'
const BRANCO = '#ffffff'
const CROMO_DE_HOJE = '#111110'

type Pares = { p1: number; p2: number; p3: number }
const pares = (acento: string, texto: string): Pares => ({
  p1: razao(acento, CROMO_DE_HOJE),
  p2: razao(texto, acento),
  p3: razao(texto, composicao(acento, 0.9, CROMO_DE_HOJE)),
})
const passa = (p: Pares) => p.p1 >= 3 && p.p2 >= 4.5 && p.p3 >= 4.5

/** O texto que a decisão 6 escolhe para um acento: o de MAIOR razão mínima (P2, P3); empate → preto. */
function melhorTexto(acento: string): string {
  const minimo = (t: string) => Math.min(razao(t, acento), razao(t, composicao(acento, 0.9, CROMO_DE_HOJE)))
  return minimo(BRANCO) > minimo(PRETO) ? BRANCO : PRETO
}

// sRGB → OKLab → OKLCH (Björn Ottosson). Matiz em graus [0, 360).
function oklch(hex: string): { L: number; C: number; H: number } {
  const [r, g, b] = hexParaRgb(hex).map(decodificar)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const H = (Math.atan2(bb, a) * 180) / Math.PI
  return { L, C: Math.hypot(a, bb), H: (H + 360) % 360 }
}
const difMatiz = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

const HEX_FINAL = /^#[0-9a-f]{6}$/

// ---------------------------------------------------------------------------------------------------------------------
// As constantes e as funções exportadas
// ---------------------------------------------------------------------------------------------------------------------

describe('as constantes e as contas exportadas', () => {
  it('o padrão do produto e o cromo são os de hoje', () => {
    expect(COR_ACENTO_PADRAO).toBe('#eda100')
    expect(CROMO).toBe('#111110')
  })

  it('razaoDeContraste é a razão WCAG de scripts/contraste.mjs (9,70 / 8,73 / 21)', () => {
    expect(razaoDeContraste('#000000', '#eda100')).toBeCloseTo(9.7, 1)
    expect(razaoDeContraste('#eda100', '#111110')).toBeCloseTo(8.73, 1)
    expect(razaoDeContraste('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(razaoDeContraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
  })

  it('razaoDeContraste é simétrica e bate com a conta independente do teste', () => {
    for (const [a, b] of [
      ['#eda100', '#111110'],
      ['#1e3a8a', '#ffffff'],
      ['#00ff00', '#ff00ff'],
    ] as const) {
      expect(razaoDeContraste(a, b)).toBeCloseTo(razaoDeContraste(b, a), 10)
      expect(razaoDeContraste(a, b)).toBeCloseTo(razao(a, b), 6)
    }
  })

  it('compor(frente, alfa, fundo) compõe no espaço gama e devolve o hex do pixel', () => {
    const c = compor('#eda100', 0.9, '#111110')
    expect(c).toMatch(HEX_FINAL)
    const esperado = hexParaRgb(composicao('#eda100', 0.9, '#111110'))
    const obtido = hexParaRgb(c)
    for (let i = 0; i < 3; i++) expect(Math.abs(obtido[i] - esperado[i])).toBeLessThanOrEqual(1)
    expect(compor('#ffffff', 1, '#000000')).toBe('#ffffff')
    expect(compor('#ffffff', 0, '#000000')).toBe('#000000')
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// A WAP, o nulo, o malformado, a idempotência
// ---------------------------------------------------------------------------------------------------------------------

describe('derivarCoresDaMarca — os casos nomeados', () => {
  it('a WAP (#eda100) sai #eda100 com texto #000000 (nenhum pixel muda)', () => {
    expect(derivarCoresDaMarca('#eda100')).toEqual({
      acento: '#eda100',
      texto: '#000000',
    })
  })

  it('a WAP em maiúsculas é normalizada para minúsculas', () => {
    expect(derivarCoresDaMarca('#EDA100')).toEqual({
      acento: '#eda100',
      texto: '#000000',
    })
  })

  it('nulo cai no padrão', () => {
    expect(derivarCoresDaMarca(null)).toEqual({
      acento: COR_ACENTO_PADRAO,
      texto: '#000000',
    })
  })

  it.each([
    ['injeção de CSS', 'red;}body{x:y'],
    ['hex curto', '#fff'],
    ['sem o #', 'eda100'],
    ['dígito fora do hex', '#GGGGGG'],
    ['oito dígitos', '#eda10000'],
    ['com espaço', ' #eda100'],
    ['vazio', ''],
    ['nome de cor', 'red'],
    ['função css', 'rgb(0,0,0)'],
  ])('malformado (%s) cai no padrão, sem lançar', (_nome, entrada) => {
    expect(derivarCoresDaMarca(entrada)).toEqual({
      acento: '#eda100',
      texto: '#000000',
    })
  })

  it('a saída nunca carrega o texto malformado', () => {
    const { acento, texto } = derivarCoresDaMarca('red;}body{x:y')
    expect(`${acento}${texto}`).not.toMatch(/[;{}]|red|body/)
  })

  it.each(['#1e3a8a', '#111110', '#000000', '#ffffff', '#ffff00', '#0000ff', '#7f7f7f', '#ff00ff'])('idempotente: derivar(%s) é ponto fixo', (entrada) => {
    const uma = derivarCoresDaMarca(entrada)
    expect(derivarCoresDaMarca(uma.acento)).toEqual(uma)
  })

  it('o azul escuro de uma empresa fictícia (#1e3a8a) sai com os três pares aprovados', () => {
    const { acento, texto } = derivarCoresDaMarca('#1e3a8a')
    expect(acento).toMatch(HEX_FINAL)
    expect(passa(pares(acento, texto))).toBe(true)
  })

  it('o cromo sobre ele mesmo (#111110) não passa crua: sobe até o contraste de 3:1', () => {
    const { acento, texto } = derivarCoresDaMarca('#111110')
    expect(acento).not.toBe('#111110')
    expect(razao(acento, CROMO_DE_HOJE)).toBeGreaterThanOrEqual(3)
    expect(passa(pares(acento, texto))).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// O cromo nos dois temas
// ---------------------------------------------------------------------------------------------------------------------

describe('o cromo é o mesmo pixel nos dois temas (decisão 5)', () => {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8')

  /** O corpo de um bloco `seletor { … }`, pelas chaves (ignora as chaves dentro de comentário). */
  function bloco(seletor: string): string {
    const limpo = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    const i = limpo.indexOf(`${seletor} {`)
    expect(i, `${seletor} não achado no globals.css`).toBeGreaterThan(-1)
    let prof = 0
    for (let j = limpo.indexOf('{', i); j < limpo.length; j++) {
      if (limpo[j] === '{') prof++
      else if (limpo[j] === '}' && --prof === 0) return limpo.slice(limpo.indexOf('{', i) + 1, j)
    }
    throw new Error(`${seletor} sem fecho`)
  }

  it('CROMO é o `--brand-dark` do :root, e o `.dark` não o redefine com outro valor', () => {
    const raiz = /--brand-dark:\s*(#[0-9a-fA-F]{6})\s*;/.exec(bloco(':root'))
    expect(raiz?.[1].toLowerCase()).toBe(CROMO)
    const escuro = /--brand-dark:\s*([^;]+);/.exec(bloco('.dark'))
    if (escuro) expect(escuro[1].trim().toLowerCase(), 'o .dark redefiniu o cromo: a varredura precisa dos dois').toBe(CROMO)
  })

  it('o `.dark` não redefine o acento da empresa (a cor da empresa vale igual nos dois temas)', () => {
    const escuro = bloco('.dark')
    expect(escuro).not.toMatch(/--marca-acento\s*:/)
    expect(escuro).not.toMatch(/--marca-acento-texto\s*:/)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// A varredura
// ---------------------------------------------------------------------------------------------------------------------

function coresDaVarredura(): string[] {
  const passos = Array.from({ length: 16 }, (_, i) => i * 17)
  const cubo: string[] = []
  for (const r of passos) for (const g of passos) for (const b of passos) cubo.push(rgbParaHex([r, g, b]))
  const rng = seedrandom('f70b')
  const aleatorias = Array.from({ length: 2000 }, () => rgbParaHex([0, 1, 2].map(() => Math.floor(rng() * 256)) as unknown as Rgb))
  return [...cubo, ...aleatorias]
}

describe('a varredura do cubo sRGB e de 2.000 cores de semente fixa', () => {
  it('para CADA cor: P1, P2 e P3 no hex final, texto preto ou branco, saída minúscula de 6 dígitos, matiz preservado, e a cor que já passa sai como veio', () => {
    const cores = coresDaVarredura()
    expect(cores).toHaveLength(4096 + 2000)
    expect(new Set(cores.slice(0, 4096)).size).toBe(4096)

    const falhas: string[] = []
    const nota = (cor: string, msg: string) => {
      if (falhas.length < 15) falhas.push(`${cor}: ${msg}`)
    }
    let reprovadas = 0
    let alteradas = 0
    let piorMatiz = 0

    const inicio = performance.now()
    for (const cor of cores) {
      const { acento, texto } = derivarCoresDaMarca(cor)
      const antes: string[] = []
      if (!HEX_FINAL.test(acento)) antes.push(`acento fora do formato: ${acento}`)
      if (!HEX_FINAL.test(texto)) antes.push(`texto fora do formato: ${texto}`)
      if (texto !== PRETO && texto !== BRANCO) antes.push(`texto não é preto nem branco: ${texto}`)
      if (antes.length) {
        reprovadas++
        nota(cor, antes.join('; '))
        continue
      }

      const p = pares(acento, texto)
      if (!passa(p)) {
        reprovadas++
        nota(cor, `acento ${acento} texto ${texto}: P1 ${p.p1.toFixed(2)} P2 ${p.p2.toFixed(2)} P3 ${p.p3.toFixed(2)}`)
        continue
      }

      // a cor crua que já passa tudo sai COMO VEIO, com o texto de maior razão mínima
      const textoCru = melhorTexto(cor)
      if (passa(pares(cor, textoCru))) {
        if (acento !== cor || texto !== textoCru) {
          reprovadas++
          nota(cor, `a cor já passava e saiu mudada: ${acento}/${texto} (esperado ${cor}/${textoCru})`)
        }
        continue
      }

      // a que NÃO passa crua é alterada, e o matiz é preservado
      alteradas++
      const ori = oklch(cor)
      if (ori.C >= 0.02) {
        const dh = difMatiz(ori.H, oklch(acento).H)
        piorMatiz = Math.max(piorMatiz, dh)
        if (dh > 3) {
          reprovadas++
          nota(cor, `matiz foi de ${ori.H.toFixed(1)}° para ${oklch(acento).H.toFixed(1)}° (Δ ${dh.toFixed(2)}° > 3°) em ${acento}`)
        }
      }
    }
    const ms = performance.now() - inicio

    console.info(
      `[cor] varredura de ${cores.length} cores: ${ms.toFixed(0)} ms (alvo < 5000 ms); ${alteradas} alteradas, pior Δ matiz ${piorMatiz.toFixed(2)}°, ${reprovadas} reprovadas`,
    )
    expect(falhas, `${reprovadas} cor(es) reprovada(s) (primeiras ${falhas.length})`).toEqual([])
    // a varredura não é trivial: uma boa parte do cubo reprova crua (escuras demais, claras demais, saturadas)
    expect(alteradas, 'quase nenhuma cor precisou de ajuste: a varredura não está testando a derivação').toBeGreaterThan(500)
  }, 60_000)
})
