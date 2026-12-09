#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F71 ("os documentos alcançam o sistema") — o "ANTES" e, depois da fase, o "DEPOIS" da MESMA prévia.
// Fotografa as páginas que a F71 toca: Versões (/versoes) e quatro páginas de Ajuda (/ajuda/[slug]). Mesmo molde de
// `previa-f70c.tsx`: as PÁGINAS REAIS (Server Components assíncronos, aguardados aqui), `renderToStaticMarkup`, o CSS do app
// compilado pelo motor do build e o Playwright em `file://`. Nenhum banco, nenhuma sessão, nenhum `.env`, nenhum servidor:
// o que as páginas pedem ao servidor (`getOperador`, `escolhidaDoRequest`) vem de DUBLÊS FICTÍCIOS ligados pelo
// `tsconfig.previa-f71.json` (`duble-acesso-f71.ts`, `duble-identidade-f71.ts`). Os textos de Versões e de Ajuda são os dos
// registros REAIS do repositório.
//
// UMA PÁGINA POR CENA:
//   medidas.json → [{ vitrine, tema, largura, altura, alturaDocumento, cartoesDeVersao?, scrollWidth, clientWidth, rolaHorizontal, quadros }]
//   PNG          → <quadro>__<tema>__<largura>x<altura>.png        HTML → <quadro>__<tema>.html
//   `versoes` fotografa só a JANELA (viewport): são 100+ entradas, uma foto inteira seria enorme. A evidência dela é a
//   `alturaDocumento` e a contagem `cartoesDeVersao` (os <li> de primeiro nível da lista de versões) em medidas.json.
//   As páginas de ajuda fotografam a página INTEIRA (`fullPage`), para o texto ser conferível.
//
// COMO ACRESCENTAR CENAS NO "DEPOIS": acrescente um item em `CENAS` ({ quadro, rotulo, vale?(ctx), render(ctx) }).
// `ctx.rodada` ('antes' | 'depois', de `--rodada`) deixa uma cena mudar entre as rodadas; `vale(ctx)` esconde uma cena de uma
// rodada.
//
// >>> F71 "DEPOIS" — PLANO (implementado no "depois": as quatro cenas `versoes-*` abaixo; a data vem do dublê
// `duble-versoes-f71.ts`, por `globalThis.__F71_DESDE`, e o cargo do `duble-acesso-f71.ts`, por `globalThis.__F71_PAPEL`) -------
// O "depois" acrescenta TRÊS variantes da cena Versões, trocando o global que o dublê de identidade lê
// (`globalThis.__F71_ESCOLHIDA`, hoje indefinido → a empresa padrão "Empresa Alfa"/ALF) antes de montar cada cena:
//   1. `versoes-plataforma`      — o suporte do sistema (plataforma) vê TODAS as versões;
//   2. `versoes-empresa-origem`  — a empresa de origem vê TODAS as versões;
//   3. `versoes-empresa-nova`    — a empresa nova vê só as versões desde a data dela (incluindo o ESTADO VAZIO, uma empresa
//                                   criada depois da última versão).
// Como: cada variante é uma `Cena` com `vale: (c) => c.rodada === 'depois'` cujo `render` primeiro grava o global
// (`globalThis.__F71_ESCOLHIDA = { ...escolhida, id/slug/sigla/…, desde: '…' }`, e o que mais o código novo da F71 ler) e depois
// `await VersoesPage()`. Como o global é lido a cada chamada, a mesma página real serve as três. Se a F71 passar a ler a data
// da empresa por outro caminho (outro módulo de servidor), acrescente outro dublê no `tsconfig.previa-f71.json`.
// <<< -------------------------------------------------------------------------------------------------------------------
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f71.json scripts/design/previa-f71.tsx --saida docs/f71-evidencias/antes/fotos
//   depois (F71): ... --saida docs/f71-evidencias/depois/fotos --rodada depois
//   opcional: --cenas versoes,ajuda-comece-aqui   ·   --temas escuro   ·   --larguras 390x844

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { renderToStaticMarkup } from 'react-dom/server'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import {
  PathParamsContext,
  PathnameContext,
  SearchParamsContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import * as React from 'react'

import { TooltipProvider } from '@/components/ui/tooltip'
import { EscopoDoNavegador } from '@/components/layout/escopo-do-navegador'
import { ProgressoNavegacaoProvider } from '@/components/layout/progresso-navegacao'
import VersoesPage from '../../src/app/(app)/versoes/page'
import PaginaAjudaRoute from '../../src/app/(app)/ajuda/[slug]/page'

// os componentes são compilados pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')
const argumento = (nome: string, padrao: string) => {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}
const SAIDA = resolve(RAIZ, argumento('saida', 'docs/f71-evidencias/antes/fotos'))
const RODADA = argumento('rodada', 'antes') as 'antes' | 'depois'
const lista = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never

type Ctx = { rodada: 'antes' | 'depois' }

// ---------------------------------------------------------------------------
// As cenas — ponto de extensão: acrescente aqui as do "depois"
// ---------------------------------------------------------------------------

type Cena = {
  quadro: string
  rotulo: string
  /** Classe do `<section data-quadro>`. */
  secao?: string
  /** Foto da página inteira (true) ou só da janela (false, padrão). */
  paginaInteira?: boolean
  /** A página real é assíncrona: o render devolve uma Promise do elemento. */
  render: (ctx: Ctx) => React.ReactNode | Promise<React.ReactNode>
  /** A cena existe nesta rodada? (padrão: sim) */
  vale?: (ctx: Ctx) => boolean
}

const PAD = 'p-4 md:p-6'

const ajuda = (slug: string): Cena => ({
  quadro: `ajuda-${slug}`,
  rotulo: `Ajuda › ${slug} (a página real /ajuda/${slug})`,
  secao: PAD,
  paginaInteira: true,
  render: () => PaginaAjudaRoute({ params: Promise.resolve({ slug }) }),
})

/** Uma cena de Versões do "depois": grava o cargo e a data (os globais que os dublês leem) e monta a página real. */
const versoesDepois = (quadro: string, rotulo: string, papel: 'dev' | 'admin', desde: string | null): Cena => ({
  quadro,
  rotulo,
  secao: PAD,
  vale: (c) => c.rodada === 'depois',
  render: () => {
    const g = globalThis as { __F71_PAPEL?: string; __F71_DESDE?: string | null }
    g.__F71_PAPEL = papel
    g.__F71_DESDE = desde
    return VersoesPage()
  },
})

const CENAS: Cena[] = [
  {
    quadro: 'versoes',
    rotulo: 'Versões (/versoes): a página real inteira; foto só da janela, a altura e a contagem de cartões em medidas.json',
    secao: PAD,
    render: () => {
      const g = globalThis as { __F71_PAPEL?: string; __F71_DESDE?: string | null }
      g.__F71_PAPEL = undefined
      g.__F71_DESDE = undefined
      return VersoesPage()
    },
  },
  versoesDepois('versoes-plataforma', 'Versões — o suporte do sistema (a plataforma): a lista inteira, sem perguntar ao banco', 'dev', null),
  versoesDepois('versoes-empresa-origem', 'Versões — a empresa de origem: a função devolve NULL, a lista inteira', 'admin', null),
  versoesDepois('versoes-empresa-nova', 'Versões — uma empresa fictícia criada em 01/12/2026: só as versões desde esse dia, com a frase do topo', 'admin', '2026-12-01'),
  versoesDepois('versoes-empresa-vazia', 'Versões — uma empresa fictícia criada em 31/12/2099: o estado vazio', 'admin', '2099-12-31'),
  ajuda('usuarios-e-senhas'),
  ajuda('acesso-e-sessoes'),
  ajuda('comece-aqui'),
  ajuda('transferir-defasar-descartar'),
]

function Ambiente({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value="/versoes">
        <SearchParamsContext.Provider value={new URLSearchParams('') as never}>
          <PathParamsContext.Provider value={{}}>
            <EscopoDoNavegador escopo="wap">
              <ProgressoNavegacaoProvider>
                <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
              </ProgressoNavegacaoProvider>
            </EscopoDoNavegador>
          </PathParamsContext.Provider>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  )
}

async function corpoDa(cena: Cena, ctx: Ctx): Promise<string> {
  const conteudo = await cena.render(ctx)
  return renderToStaticMarkup(
    <Ambiente>
      <section data-quadro={cena.quadro} data-rotulo={cena.rotulo} className={cena.secao}>
        {conteudo}
      </section>
    </Ambiente>,
  )
}

// ---------------------------------------------------------------------------
// CSS, documento e fotos
// ---------------------------------------------------------------------------

async function compilarCss(): Promise<string> {
  const entrada = join(RAIZ, 'src', 'app', 'globals.css')
  const fonte = `${readFileSync(entrada, 'utf8')}\n@source "../../scripts/design";\n`
  return (await postcss([tailwind()]).process(fonte, { from: entrada })).css
}

function documento(css: string, corpo: string, tema: 'claro' | 'escuro', titulo: string): string {
  return `<!doctype html>
<html lang="pt-BR" class="${tema === 'escuro' ? 'dark ' : ''}h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>F71 · ${titulo} · ${tema}</title>
<style>${css}</style>
<style>:root{--font-geist-sans:system-ui;--font-geist-mono:ui-monospace}</style>
</head>
<body class="min-h-svh bg-background text-foreground">${corpo}</body>
</html>
`
}

const CSS_SEM_ANIMACAO = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
const FLAGS = ['--disable-lcd-text', '--force-color-profile=srgb', '--disable-gpu', '--font-render-hinting=none']
const TEMAS = lista(argumento('temas', 'claro,escuro')) as ('claro' | 'escuro')[]
const TAMANHOS = lista(argumento('larguras', '1366x768,390x844')).map((t) => {
  const [w, h] = t.split('x').map(Number)
  return { width: w, height: h }
})
const CENAS_PEDIDAS = lista(argumento('cenas', CENAS.map((c) => c.quadro).join(',')))

type Bbox = { x: number; y: number; width: number; height: number }
type MedidaFoto = {
  vitrine: string
  tema: string
  largura: number
  altura: number
  paginaInteira: boolean
  alturaDocumento: number
  cartoesDeVersao?: number
  scrollWidth: number
  clientWidth: number
  rolaHorizontal: boolean
  quadros: Record<string, Bbox>
}

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  const medidas: MedidaFoto[] = []
  const ctx: Ctx = { rodada: RODADA }
  try {
    for (const cena of CENAS.filter((c) => CENAS_PEDIDAS.includes(c.quadro) && (c.vale?.(ctx) ?? true))) {
      const corpo = await corpoDa(cena, ctx)
      for (const tema of TEMAS) {
        const arquivo = `${cena.quadro}__${tema}.html`
        writeFileSync(join(SAIDA, arquivo), documento(css, corpo, tema, cena.rotulo))
        for (const tamanho of TAMANHOS) {
          const contexto = await navegador.newContext({ viewport: tamanho, locale: 'pt-BR', deviceScaleFactor: 1 })
          const p = await contexto.newPage()
          await p.goto(pathToFileURL(join(SAIDA, arquivo)).href, { waitUntil: 'load' })
          await p.addStyleTag({ content: CSS_SEM_ANIMACAO })
          await p.evaluate(() => document.fonts.ready)
          const png = `${cena.quadro}__${tema}__${tamanho.width}x${tamanho.height}.png`
          await p.screenshot({ path: join(SAIDA, png), fullPage: cena.paginaInteira ?? false })
          const info = await p.evaluate(() => {
            const quadros: Record<string, { x: number; y: number; width: number; height: number }> = {}
            for (const el of Array.from(document.querySelectorAll('[data-quadro]'))) {
              const id = el.getAttribute('data-quadro')
              if (!id) continue
              const r = (el as HTMLElement).getBoundingClientRect()
              quadros[id] = { x: Math.round(r.x + window.scrollX), y: Math.round(r.y + window.scrollY), width: Math.round(r.width), height: Math.round(r.height) }
            }
            // os cartões de versão: os <li> FILHOS DIRETOS da lista ordenada de primeiro nível da página (a das versões)
            const lista = document.querySelector('[data-quadro] ol.space-y-4')
            return {
              scrollWidth: document.documentElement.scrollWidth,
              clientWidth: document.documentElement.clientWidth,
              alturaDocumento: document.documentElement.scrollHeight,
              cartoes: lista ? lista.querySelectorAll(':scope > li').length : null,
              quadros,
            }
          })
          const m: MedidaFoto = {
            vitrine: cena.quadro,
            tema,
            largura: tamanho.width,
            altura: tamanho.height,
            paginaInteira: cena.paginaInteira ?? false,
            alturaDocumento: info.alturaDocumento,
            scrollWidth: info.scrollWidth,
            clientWidth: info.clientWidth,
            rolaHorizontal: info.scrollWidth > info.clientWidth,
            quadros: info.quadros,
          }
          if (cena.quadro.startsWith('versoes')) m.cartoesDeVersao = info.cartoes ?? 0
          medidas.push(m)
          console.log(`  ${png}  alturaDocumento=${info.alturaDocumento}${cena.quadro.startsWith('versoes') ? ` cartoes=${info.cartoes}` : ''}`)
          await contexto.close()
        }
      }
    }
  } finally {
    await navegador.close()
  }
  writeFileSync(join(SAIDA, 'medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  console.log(`  medidas.json (${medidas.length} fotos)`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
