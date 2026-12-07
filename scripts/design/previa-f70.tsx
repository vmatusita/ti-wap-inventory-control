#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F70 — o seletor de empresa (topo no desktop e linha do menu no celular) e o aviso "Este registro
// é de outra empresa", claro e escuro, em 1366 e 390. Mesmo molde de `previa-f69.tsx`: os componentes REAIS,
// `renderToStaticMarkup`, o CSS do app compilado pelo motor do build e o Playwright em `file://`. Nenhum banco, nenhuma
// sessão, nenhum `.env`: empresas 100% fictícias ("Empresa Alfa", "Empresa Beta", "Empresa Gama"), nenhum campo de registro.
//
// A foto é estática (sem hidratação): o seletor aparece FECHADO (a lista aberta e a troca são provadas por interação em
// `seletor-empresa.dom.test.tsx`), e o aviso mostra os botões "Abrir na …" sem clique.
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa.json scripts/design/previa-f70.tsx --saida docs/f70-evidencias/previa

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
import { SeletorEmpresa } from '@/components/layout/seletor-empresa'
import { RegistroDeOutraEmpresa } from '@/components/layout/registro-de-outra-empresa'
import { Marca } from '@/components/layout/marca'

// os componentes são compilados pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const i = process.argv.indexOf('--saida')
const SAIDA = resolve(RAIZ, i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : 'docs/f70-evidencias/previa')

const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never

const ALFA = { id: '00000000-0000-4000-8000-0000000000a1', nome: 'Empresa Alfa' }
const BETA = { id: '00000000-0000-4000-8000-0000000000b2', nome: 'Empresa Beta' }
const GAMA = { id: '00000000-0000-4000-8000-0000000000c3', nome: 'Empresa Gama' }

function Cena({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <p className="mb-2 text-xs text-muted-foreground">{rotulo}</p>
      {children}
    </section>
  )
}

/** O header com a marca e o seletor do topo (no celular o seletor do topo some e a linha vive no menu). */
function Topo({ alcancaveis }: { alcancaveis: { id: string; nome: string }[] }) {
  return (
    <header className="flex h-14 items-center gap-3 border-b bg-brand-dark px-4 text-brand-dark-texto md:px-6">
      <Marca />
      <div className="ml-auto flex items-center gap-3">
        <SeletorEmpresa variante="topo" escolhida={alcancaveis[0]} alcancaveis={alcancaveis} />
      </div>
    </header>
  )
}

function tela(): string {
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value="/ativos">
        <SearchParamsContext.Provider value={new URLSearchParams('') as never}>
          <PathParamsContext.Provider value={{}}>
            <TooltipProvider delayDuration={300}>
              <main className="p-4 md:p-6">
                <Cena rotulo="Topo (desktop) com 2 empresas alcançáveis — escolhida: Empresa Alfa">
                  <Topo alcancaveis={[ALFA, BETA]} />
                </Cena>
                <Cena rotulo="Topo com 1 empresa — nada é desenhado (nem o rótulo)">
                  <Topo alcancaveis={[ALFA]} />
                </Cena>
                <Cena rotulo="Menu do celular (variante 'menu') com 3 empresas">
                  <div className="max-w-xs rounded-md border p-3">
                    <SeletorEmpresa variante="menu" escolhida={BETA} alcancaveis={[ALFA, BETA, GAMA]} />
                  </div>
                </Cena>
                <Cena rotulo="Aviso — registro de uma empresa só">
                  <RegistroDeOutraEmpresa empresas={[BETA]} rota="/ativos/00000000-0000-4000-8000-000000000999" />
                </Cena>
                <Cena rotulo="Aviso — slug repetido em duas empresas: um botão por empresa">
                  <RegistroDeOutraEmpresa empresas={[ALFA, BETA]} rota="/relatorios/matriz" />
                </Cena>
              </main>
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

function documento(css: string, corpo: string, tema: 'claro' | 'escuro'): string {
  return `<!doctype html>
<html lang="pt-BR" class="${tema === 'escuro' ? 'dark ' : ''}h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>F70 · Seletor de empresa e aviso · ${tema}</title>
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
  const css = await compilarCss()
  const corpo = tela()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  try {
    for (const tema of ['claro', 'escuro'] as const) {
      const arquivo = `f70__${tema}.html`
      writeFileSync(join(SAIDA, arquivo), documento(css, corpo, tema))
      for (const [nome, largura, altura] of [['1366', 1366, 768], ['390', 390, 844]] as const) {
        const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', deviceScaleFactor: 1 })
        const p = await contexto.newPage()
        await p.goto(pathToFileURL(join(SAIDA, arquivo)).href, { waitUntil: 'load' })
        await p.addStyleTag({ content: CSS_SEM_ANIMACAO })
        await p.evaluate(() => document.fonts.ready)
        const png = `f70__${tema}__${nome}.png`
        await p.screenshot({ path: join(SAIDA, png), fullPage: true })
        console.log(`  ${png}`)
        await contexto.close()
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
