#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F69 — Administração › Senhas de acesso ANTES e DEPOIS (a coluna "Formato").
// Mesmo molde de `previa-v1712.tsx`: o componente REAL, `renderToStaticMarkup`, o CSS do app compilado pelo motor do
// build e o Playwright em `file://`. Nenhum banco, nenhuma sessão, nenhum `.env`: a leitura das senhas é o DUBLÊ
// `duble-queries-admin-f69.ts` (linhas 100% fictícias), mapeado por `tsconfig.previa-f69.json`.
//
// O ANTES é a página de `main` em 1.77.0 (`c1a186af`), tirada do git para um arquivo temporário ao lado deste script e
// renderizada com os mesmos componentes de hoje (o diálogo de criar senha fica FECHADO — só o botão aparece; o que mudou
// na tela é a tabela). O DEPOIS é a página da F69. O diálogo do convite no caso "sem link" é estado de interação: a prova
// dele é `src/components/admin/convidar-usuario-dialog.dom.test.tsx`, não foto.
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f69.json scripts/design/previa-f69.tsx --saida docs/f69-evidencias/F-tela

import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execSync } from 'node:child_process'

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
import type { ReactElement } from 'react'

import { TooltipProvider } from '@/components/ui/tooltip'

// as páginas são compiladas pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const i = process.argv.indexOf('--saida')
const SAIDA = resolve(RAIZ, i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : 'docs/f69-evidencias/F-tela')
const BASE = 'c1a186af'

const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never

function tela(pagina: ReactElement): string {
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value="/admin/senhas">
        <SearchParamsContext.Provider value={new URLSearchParams('') as never}>
          <PathParamsContext.Provider value={{}}>
            <TooltipProvider delayDuration={300}>
              <main className="p-4 md:p-6">{pagina}</main>
            </TooltipProvider>
          </PathParamsContext.Provider>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  )
}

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
<title>${titulo}</title>
<style>${css}</style>
<style>:root{--font-geist-sans:system-ui;--font-geist-mono:ui-monospace}</style>
</head>
<body class="min-h-svh bg-background text-foreground">${corpo}</body>
</html>
`
}

const CSS_SEM_ANIMACAO = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
const FLAGS = ['--disable-lcd-text', '--force-color-profile=srgb', '--disable-gpu', '--font-render-hinting=none']

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  // o ANTES, do git, num arquivo temporário ao lado deste script (os imports `@/…` resolvem pelo mesmo tsconfig)
  const antesArquivo = join(RAIZ, 'scripts', 'design', '.f69-antes-senhas-page.tsx')
  writeFileSync(antesArquivo, execSync(`git show ${BASE}:"src/app/(app)/admin/senhas/page.tsx"`, { cwd: RAIZ }).toString())
  let paginas: [string, ReactElement][]
  try {
    const antes = (await import(pathToFileURL(antesArquivo).href)).default as () => Promise<ReactElement>
    const depois = (await import(pathToFileURL(join(RAIZ, 'src', 'app', '(app)', 'admin', 'senhas', 'page.tsx')).href))
      .default as () => Promise<ReactElement>
    paginas = [['antes', await antes()], ['depois', await depois()]]
  } finally {
    rmSync(antesArquivo, { force: true })
  }

  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  try {
    for (const [quando, pagina] of paginas) {
      const corpo = tela(pagina)
      for (const tema of ['claro', 'escuro'] as const) {
        const arquivo = `senhas__${quando}__${tema}.html`
        writeFileSync(join(SAIDA, arquivo), documento(css, corpo, tema, `F69 · Senhas de acesso · ${quando} · ${tema}`))
        for (const [nome, largura, altura] of [['1366', 1366, 768], ['390', 390, 844]] as const) {
          const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', deviceScaleFactor: 1 })
          const p = await contexto.newPage()
          await p.goto(pathToFileURL(join(SAIDA, arquivo)).href, { waitUntil: 'load' })
          await p.addStyleTag({ content: CSS_SEM_ANIMACAO })
          await p.evaluate(() => document.fonts.ready)
          const png = `senhas__${quando}__${tema}__${nome}.png`
          await p.screenshot({ path: join(SAIDA, png), fullPage: true })
          console.log(`  ${png}`)
          await contexto.close()
        }
      }
    }
  } finally {
    await navegador.close()
  }
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
