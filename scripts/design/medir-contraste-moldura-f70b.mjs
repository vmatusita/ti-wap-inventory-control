#!/usr/bin/env node
// O CONTRASTE DA MOLDURA, MEDIDO NA FOTO (F70B, "depois"). Abre no Playwright (file://) os HTML que `previa-f70b.tsx`
// gerou e, para cada empresa e tema, lê por `getComputedStyle` a cor de texto e de fundo de TUDO que consome os tokens da
// moldura (`--marca-acento` / `--marca-acento-texto`): o chip da sigla, as iniciais do avatar, o botão do topo (em repouso e
// no hover, a 90% sobre o cromo), a barra de progresso e o anel de foco. Calcula a razão WCAG e compara com o mínimo:
// 4,5:1 para texto, 3:1 para não-texto (1.4.11). Só números e nomes fictícios no JSON.
//
// USO
//   node scripts/design/medir-contraste-moldura-f70b.mjs --pasta docs/f70b-evidencias/depois/previa \
//        --saida docs/f70b-evidencias/depois/contraste-moldura.json

import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const argumento = (nome, padrao) => {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}
const PASTA = resolve(argumento('pasta', 'docs/f70b-evidencias/depois/previa'))
const SAIDA = resolve(argumento('saida', 'docs/f70b-evidencias/depois/contraste-moldura.json'))
const LARGURA = '1366x768'
const TEMAS = ['claro', 'escuro']
const CENAS = ['topo', 'menu-usuario', 'barra-progresso', 'porta-entrada', 'porta-cabecalho']
const EMPRESAS = [
  { chave: 'wap', nome: 'WAP', vitrine: (c) => c },
  { chave: 'alfa', nome: 'Empresa Alfa', vitrine: (c) => `alfa.${c}` },
  { chave: 'beta', nome: 'Empresa Beta', vitrine: (c) => `beta.${c}` },
  { chave: 'gama', nome: 'Empresa Gama', vitrine: (c) => `gama.${c}` },
]

const linear = (v) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminancia = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
const razao = (a, b) => {
  const la = luminancia(a)
  const lb = luminancia(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
const hex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
/** a frente com opacidade `alfa` sobre o fundo: composição no espaço gama, quantizada a 8 bits (o pixel do navegador) */
const compor = (f, alfa, g) => f.map((v, i) => Math.round(v * alfa + g[i] * (1 - alfa)))

// dentro da página: cada cor sai normalizada para rgba pelo canvas (o computed style pode vir em oklab/color-mix)
function coletar() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const rgba = (css) => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000'
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const fundoDe = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor)
      if (c[3] === 1) return c.slice(0, 3)
    }
    return rgba(getComputedStyle(document.body).backgroundColor).slice(0, 3)
  }
  const raiz = getComputedStyle(document.documentElement)
  const acento = rgba(raiz.getPropertyValue('--marca-acento').trim()).slice(0, 3)
  const acentoTexto = rgba(raiz.getPropertyValue('--marca-acento-texto').trim()).slice(0, 3)
  const itens = []
  for (const el of Array.from(document.querySelectorAll('[class*="marca-acento"]'))) {
    const fichas = (el.getAttribute('class') ?? '').split(/\s+/)
    const cs = getComputedStyle(el)
    const descricao = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}[${fichas.filter((f) => f.includes('marca-acento')).join(' ')}]`
    itens.push({
      descricao,
      texto: (el.textContent ?? '').trim().length > 0,
      temBgAcento: fichas.includes('bg-marca-acento'),
      temHover: fichas.includes('hover:bg-marca-acento/90'),
      temAnel: fichas.includes('focus-visible:ring-marca-acento'),
      cor: rgba(cs.color).slice(0, 3),
      fundoProprio: rgba(cs.backgroundColor).slice(0, 3),
      fundoDeAtras: fundoDe(el.parentElement ?? el),
      largura: Math.round(el.getBoundingClientRect().width),
    })
  }
  return { acento, acentoTexto, itens }
}

const { chromium } = await import('playwright')
const FLAGS = ['--disable-lcd-text', '--force-color-profile=srgb', '--disable-gpu']
const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
const linhas = []
try {
  for (const empresa of EMPRESAS) {
    for (const tema of TEMAS) {
      for (const cena of CENAS) {
        const arquivo = join(PASTA, `${empresa.vitrine(cena)}__${tema}.html`)
        const [w, h] = LARGURA.split('x').map(Number)
        const pagina = await navegador.newPage({ viewport: { width: w, height: h } })
        await pagina.goto(pathToFileURL(arquivo).href, { waitUntil: 'load' })
        const { acento, acentoTexto, itens } = await pagina.evaluate(coletar)
        const vistos = new Set()
        for (const it of itens) {
          const base = { empresa: empresa.nome, cena, tema, elemento: it.descricao }
          const nova = (par, tipo, minimo, fg, bg) => {
            const r = razao(fg, bg)
            const chave = `${it.descricao}|${par}|${hex(fg)}|${hex(bg)}`
            if (vistos.has(chave)) return
            vistos.add(chave)
            linhas.push({ ...base, par, tipo, minimo, frente: hex(fg), fundo: hex(bg), razao: Math.round(r * 100) / 100, passa: r >= minimo })
          }
          if (it.temBgAcento) {
            if (it.texto) nova('texto sobre o acento (repouso)', 'texto', 4.5, it.cor, it.fundoProprio)
            nova('acento sobre o fundo de trás', 'nao-texto', 3, it.fundoProprio, it.fundoDeAtras)
          }
          if (it.temHover) {
            const hover = compor(acento, 0.9, it.fundoDeAtras)
            nova('texto sobre o acento a 90% (hover)', 'texto', 4.5, it.cor, hover)
          }
          if (it.temAnel) nova('anel de foco sobre o fundo de trás', 'nao-texto', 3, acento, it.fundoDeAtras)
        }
        linhas.push({ empresa: empresa.nome, cena, tema, elemento: '(variáveis do :root)', par: 'tokens', tipo: 'info', acento: hex(acento), acentoTexto: hex(acentoTexto) })
        await pagina.close()
      }
    }
  }
} finally {
  await navegador.close()
}

const medidas = linhas.filter((l) => l.tipo !== 'info')
const resumo = {}
for (const l of medidas) {
  const k = `${l.empresa} · ${l.tema}`
  const r = (resumo[k] ??= { menorTexto: null, menorNaoTexto: null, reprovados: 0 })
  const campo = l.tipo === 'texto' ? 'menorTexto' : 'menorNaoTexto'
  if (r[campo] === null || l.razao < r[campo]) r[campo] = l.razao
  if (!l.passa) r.reprovados++
}
const saida = { gerado: 'depois da F70B · 1366x768 · getComputedStyle sobre os HTML da prévia', minimos: { texto: 4.5, naoTexto: 3 }, resumo, linhas }
writeFileSync(SAIDA, `${JSON.stringify(saida, null, 2)}\n`)
for (const [k, r] of Object.entries(resumo)) console.log(`${k.padEnd(24)} texto ${String(r.menorTexto).padEnd(6)} nao-texto ${String(r.menorNaoTexto).padEnd(6)} reprovados ${r.reprovados}`)
console.log(`${medidas.length} medidas, ${medidas.filter((l) => !l.passa).length} abaixo do mínimo -> ${SAIDA}`)
