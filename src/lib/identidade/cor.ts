// A COR DA EMPRESA NA MOLDURA (F70B, 08/12/2026 — PLAN-F70B decisões 5, 6 e 7).
//
// Cada empresa tem uma `cor_acento` (hex de 6 dígitos, ou nula — `empresas.cor_acento`, 0152). A MOLDURA (o topo, o menu do
// usuário, a barra de progresso, o cabeçalho e a navegação da porta, o chip da `Marca`) pinta com ela. O conteúdo, os
// gráficos e a língua funcional (selos, âmbar, destrutivo) NÃO — a tabela do PLAN-F70B §2.2.
//
// O operador pode cadastrar qualquer hex, inclusive um que some no cromo escuro. Por isso a cor que chega à tela nunca é a
// do banco: é a SAÍDA desta derivação, que garante para qualquer entrada
//
//   P1  acento × cromo (`#111110`)                    ≥ 3:1    anéis de foco e barra de progresso (indicador, WCAG 1.4.11)
//   P2  texto × acento                                ≥ 4,5:1  o chip da sigla, as iniciais do avatar, o CTA em repouso
//   P3  texto × (acento a 90% sobre o cromo)          ≥ 4,5:1  o hover do CTA (`hover:bg-marca-acento/90`)
//
// medidos no HEX FINAL de 6 dígitos — o pixel que o navegador pinta —, pela conta de `scripts/contraste.mjs` (luminância
// WCAG; a composição alfa no espaço gama, quantizada a 8 bits como o navegador faz). O texto é preto ou branco: o que tem a
// MAIOR razão mínima entre P2 e P3 (empate → preto).
//
// O CAMINHO (decisão 6):
//   1. nulo ou fora de `^#[0-9a-fA-F]{6}$` → o padrão do produto (`#eda100`) — nunca lança;
//   2. a cor que já passa os três pares sai COMO VEIO (minúscula). A WAP (`#eda100`, preto) passa por aqui, sem ramo especial;
//   3. senão, a cor vai para OKLCH e o L é resolvido por busca binária (40 iterações), mantendo o matiz H e o croma C (o C
//      cai só o necessário para caber no gamut sRGB). Dois candidatos:
//        (B) o menor L ACIMA do de partida que passa P1 com texto BRANCO passando P2 e P3 (as cores escuras);
//        (A) o menor L que passa tudo com texto PRETO — sempre existe (no topo, o preto chega a 21:1).
//      Vence o de menor |ΔL|. Depois de arredondar para hex, confere de novo; se o arredondamento derrubou um par, sobe o L
//      em passos de 0,001 até passar.
//
// A SAÍDA É UM PONTO FIXO: derivar a cor derivada devolve a mesma (ela já passa, com o mesmo texto). E é um `HexNormalizado`
// — o tipo que só este módulo produz, a partir de NÚMEROS — e é dele que `MarcaDaEmpresa` monta o `<style>`: o texto do
// banco nunca chega ao CSS (decisão 7). O NOME das variáveis CSS não mora aqui (só a moldura e quem escreve o `<style>` o
// citam — `identidade/moldura.test.ts`).
//
// Puro: sem banco, sem ambiente, sem `server-only`. A porta dos relatórios (a superfície do visualizador) importa este
// arquivo e `sistema.ts`, e nada mais da identidade (`confinamento-viewer.test.ts`).

/** Um hex `#rrggbb` minúsculo PRODUZIDO por este módulo. O texto do banco nunca vira um sem passar pela derivação. */
export type HexNormalizado = string & { readonly __hexNormalizado: unique symbol }

/** O acento da casa (o amarelo da WAP) — a cor de quem não tem uma, e das telas sem sessão (`globals.css`). */
export const COR_ACENTO_PADRAO = '#eda100' as HexNormalizado

/** O cromo escuro da moldura (`--brand-dark`): o MESMO pixel nos dois temas. */
export const CROMO = '#111110' as HexNormalizado

const PRETO = '#000000' as HexNormalizado
const BRANCO = '#ffffff' as HexNormalizado

/** As razões mínimas da decisão 6. */
export const RAZAO_MINIMA_INDICADOR = 3
export const RAZAO_MINIMA_TEXTO = 4.5

/** O hover do CTA: o acento a 90% sobre o cromo (`hover:bg-marca-acento/90`). */
export const ALFA_DO_HOVER = 0.9

const HEX_CRU = /^#[0-9a-fA-F]{6}$/

export type CoresDaMarca = { readonly acento: HexNormalizado; readonly texto: HexNormalizado }

// ---------------------------------------------------------------------------------------------------------------------
// sRGB e a razão WCAG (a conta de scripts/contraste.mjs)
// ---------------------------------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number]

function hexParaRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Canais 0–255 (já arredondados e presos) → `#rrggbb`. A única porta de saída do tipo `HexNormalizado`. */
function rgbParaHex(rgb: Rgb): HexNormalizado {
  return ('#' + rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('')) as HexNormalizado
}

const linearizar = (c: number): number => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

const codificar = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)

function luminancia(hex: string): number {
  const [r, g, b] = hexParaRgb(hex)
  return 0.2126 * linearizar(r) + 0.7152 * linearizar(g) + 0.0722 * linearizar(b)
}

/** A razão de contraste WCAG 2.x entre duas cores `#rrggbb` (simétrica; de 1 a 21). */
export function razaoDeContraste(a: string, b: string): number {
  const la = luminancia(a)
  const lb = luminancia(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** A `frente` com opacidade `alfa` sobre o `fundo`: composição no espaço GAMA, quantizada a 8 bits — o pixel do navegador. */
export function compor(frente: string, alfa: number, fundo: string): HexNormalizado {
  const f = hexParaRgb(frente)
  const g = hexParaRgb(fundo)
  return rgbParaHex([0, 1, 2].map((i) => f[i] * alfa + g[i] * (1 - alfa)) as unknown as Rgb)
}

// ---------------------------------------------------------------------------------------------------------------------
// Os três pares
// ---------------------------------------------------------------------------------------------------------------------

const passaP1 = (acento: string): boolean => razaoDeContraste(acento, CROMO) >= RAZAO_MINIMA_INDICADOR

/** A menor razão do texto entre o acento (P2) e o hover (P3). */
const minimoDoTexto = (texto: string, acento: string): number =>
  Math.min(razaoDeContraste(texto, acento), razaoDeContraste(texto, compor(acento, ALFA_DO_HOVER, CROMO)))

/** O texto de MAIOR razão mínima (P2, P3); empate → preto. */
function melhorTexto(acento: string): HexNormalizado {
  return minimoDoTexto(BRANCO, acento) > minimoDoTexto(PRETO, acento) ? BRANCO : PRETO
}

const passaCom = (acento: string, texto: string): boolean => passaP1(acento) && minimoDoTexto(texto, acento) >= RAZAO_MINIMA_TEXTO

// ---------------------------------------------------------------------------------------------------------------------
// OKLCH (Björn Ottosson) — só para mover o L mantendo o matiz
// ---------------------------------------------------------------------------------------------------------------------

type Oklch = { readonly L: number; readonly C: number; readonly H: number } // H em radianos

function paraOklch(hex: string): Oklch {
  const [r, g, b] = hexParaRgb(hex).map(linearizar)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(a, bb), H: Math.atan2(bb, a) }
}

/** OKLCH → sRGB LINEAR (pode sair do gamut: canal < 0 ou > 1). */
function oklchParaLinear(L: number, C: number, H: number): [number, number, number] {
  const a = C * Math.cos(H)
  const b = C * Math.sin(H)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const EPS_GAMUT = 1e-7
const noGamut = (rgb: readonly number[]): boolean => rgb.every((v) => v >= -EPS_GAMUT && v <= 1 + EPS_GAMUT)

/** Abaixo deste croma a cor é tratada como cinza: o matiz não é definido e só o L importa (decisão 6). */
const CROMA_DE_CINZA = 0.02
/** O desvio de matiz tolerado (graus) quando a origem tem croma. */
const MATIZ_MAXIMO_GRAUS = 3

const temMatiz = (o: Oklch): boolean => o.C >= CROMA_DE_CINZA

/** A diferença de matiz em graus (0–180) entre um hex e a origem. */
function desvioDeMatiz(hex: string, origem: Oklch): number {
  const d = (Math.abs(paraOklch(hex).H - origem.H) * 180) / Math.PI
  const r = d % 360
  return r > 180 ? 360 - r : r
}

/**
 * O hex do L pedido, com o matiz da origem e o MAIOR croma ≤ o da origem que cabe no sRGB. A quantização a 8 bits desloca o
 * matiz de uma cor de pouco croma (um degrau de canal pesa vários graus perto do cinza): quando a origem tem matiz e o
 * arredondamento mais próximo o desvia, escolhe-se entre os 8 vizinhos (piso/teto por canal) o de menor desvio.
 */
function hexNoL(L: number, origem: Oklch): HexNormalizado {
  const l = Math.min(1, Math.max(0, L))
  let rgb = oklchParaLinear(l, origem.C, origem.H)
  if (!noGamut(rgb)) {
    let lo = 0 // croma 0 (o cinza do L) sempre cabe
    let hi = origem.C
    for (let i = 0; i < 30; i++) {
      const meio = (lo + hi) / 2
      if (noGamut(oklchParaLinear(l, meio, origem.H))) lo = meio
      else hi = meio
    }
    rgb = oklchParaLinear(l, lo, origem.H)
  }
  const canais = rgb.map((v) => codificar(Math.min(1, Math.max(0, v))) * 255)
  const maisProximo = rgbParaHex(canais as unknown as Rgb)
  if (!temMatiz(origem) || desvioDeMatiz(maisProximo, origem) <= MATIZ_MAXIMO_GRAUS / 2) return maisProximo
  let melhor = maisProximo
  let menorDesvio = desvioDeMatiz(maisProximo, origem)
  for (let k = 0; k < 8; k++) {
    const vizinho = rgbParaHex(canais.map((v, i) => ((k >> i) & 1 ? Math.ceil(v) : Math.floor(v))) as unknown as Rgb)
    const d = desvioDeMatiz(vizinho, origem)
    if (d < menorDesvio) {
      melhor = vizinho
      menorDesvio = d
    }
  }
  return melhor
}

/** O menor L em [`de`, 1] em que `passa` vale — busca binária de 40 iterações (`passa(1)` é pressuposto). */
function menorL(de: number, passa: (L: number) => boolean): number {
  let lo = de
  let hi = 1
  if (passa(lo)) return lo
  for (let i = 0; i < 40; i++) {
    const meio = (lo + hi) / 2
    if (passa(meio)) hi = meio
    else lo = meio
  }
  return hi
}

type Candidato = { readonly L: number; readonly acento: HexNormalizado; readonly texto: HexNormalizado }

/**
 * Sobe o L em passos de 0,001 a partir de `L` até o hex arredondado passar os três pares com `texto` — e com `texto` sendo
 * o melhor texto do hex (o que torna a saída um ponto fixo) — e, se a origem tem matiz, com o matiz a até 3°. Sem achar
 * com o matiz, a segunda volta aceita o desvio (o contraste nunca cede ao matiz). `null` se o L passar de 1 sem achar.
 */
function ajustar(L: number, origem: Oklch, texto: HexNormalizado): Candidato | null {
  for (const exigirMatiz of [temMatiz(origem), false]) {
    for (let l = L; l <= 1 + 1e-9; l += 0.001) {
      const acento = hexNoL(l, origem)
      if (exigirMatiz && desvioDeMatiz(acento, origem) > MATIZ_MAXIMO_GRAUS) continue
      if (melhorTexto(acento) === texto && passaCom(acento, texto)) return { L: l, acento, texto }
    }
  }
  return null
}

// ---------------------------------------------------------------------------------------------------------------------
// A derivação
// ---------------------------------------------------------------------------------------------------------------------

/**
 * As cores da moldura de uma empresa a partir da `cor_acento` CRUA do banco (ou nula). Nunca lança; a saída passa P1, P2 e
 * P3 e é um ponto fixo (`derivarCoresDaMarca(saida.acento)` devolve a mesma saída).
 */
export function derivarCoresDaMarca(cru: string | null | undefined): CoresDaMarca {
  if (typeof cru !== 'string' || !HEX_CRU.test(cru)) return { acento: COR_ACENTO_PADRAO, texto: PRETO }
  const cor = rgbParaHex(hexParaRgb(cru)) // a minúscula, pelo caminho dos números

  const textoCru = melhorTexto(cor)
  if (passaCom(cor, textoCru)) return { acento: cor, texto: textoCru }

  // o cinza exato sai da conversão com um croma de resíduo numérico (~1e-5) e um matiz arbitrário: zerado, ele continua cinza
  const lida = paraOklch(cor)
  const origem: Oklch = lida.C < 1e-4 ? { ...lida, C: 0 } : lida

  // (B) texto BRANCO: o menor L acima do de partida que passa P1 — e o branco tem de passar P2/P3 nele.
  let b: Candidato | null = null
  if (!passaP1(cor)) {
    const L = menorL(origem.L, (l) => passaP1(hexNoL(l, origem)))
    b = ajustar(L, origem, BRANCO)
  }

  // (A) texto PRETO: o menor L que passa tudo (sempre existe — o topo é o branco, a 21:1).
  const La = menorL(0, (l) => passaCom(hexNoL(l, origem), PRETO))
  const a = ajustar(La, origem, PRETO) ?? { L: 1, acento: BRANCO, texto: PRETO }

  const vencedor = b && Math.abs(b.L - origem.L) < Math.abs(a.L - origem.L) ? b : a
  return { acento: vencedor.acento, texto: vencedor.texto }
}

