#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F69B — Administração › Usuários ANTES e DEPOIS (o cargo "Desenvolvedor" some do que uma empresa concede).
// Mesmo molde de `previa-f69.tsx`: o componente REAL, `renderToStaticMarkup`, o CSS do app compilado pelo motor do build e o
// Playwright em `file://`. Nenhum banco, nenhuma sessão, nenhum `.env`, nenhum servidor: os dados são fixtures 100% FICTÍCIAS
// declaradas aqui embaixo (Fulano, e-mails @exemplo.com.br, filiais "Fictícia …").
//
// O QUE É REAL E O QUE É DUBLÊ
//   REAL  · DEPOIS: `convidar-usuario-dialog`, `editar-usuario-dialog` (+ `cargo-e-filiais`) e `usuarios-tabela` do HEAD da fase.
//         · ANTES: os mesmos quatro arquivos tirados do git em `04f6cd8d` (o merge da F69, base da fase) para um diretório
//           FORA do repositório (`--antes`), com UMA reescrita mecânica: os três `import '@/components/admin/usuarios/…'`
//           entre eles apontam para o caminho absoluto da cópia (senão o ANTES arrastaria o `cargo-e-filiais` do HEAD).
//           O resto dos imports (`@/lib/…`, kit `ui/`) resolve para o HEAD — o que a fase mudou nesses módulos de apoio
//           (`papeis.ts`) não altera o que o ANTES mostra (a lista de cargos do ANTES sai de `PAPEIS`, que não mudou).
//   DUBLÊ · `@/components/ui/dialog` (`duble-dialog.tsx`, da F61): renderiza o diálogo em linha, sempre aberto.
//         · `@/components/ui/select` (`duble-select-f69b.tsx`, NOVO): renderiza o gatilho E a lista de opções já abertos, em
//           linha. LIMITAÇÃO: o popover real (posição flutuante, animação) não é fotografado; a foto prova QUAIS opções o
//           formulário oferece. Só na parte "dialogos" — a parte "tabela" usa o diálogo e o Select REAIS (fechados).
//   AUTOR: o ANTES é fotografado com quem convida/edita sendo Desenvolvedor (único caso em que o seletor tinha 4 cargos e a
//           linha dev vinha com ações); o DEPOIS, com o MESMO autor — para mostrar que nem ele concede ou age mais.
//
// USO (uma chamada gera as duas partes, cada uma num processo próprio porque o mapeamento de dublês é por tsconfig)
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f69b.json scripts/design/previa-f69b.tsx --saida docs/f69b-evidencias/F-tela --antes <diretorio-fora-do-repo>
// internamente: --parte tabela  (tsconfig.previa-f69b.json)  e  --parte dialogos (tsconfig.previa-f69b-dialogos.json)

import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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
import { ConvidarUsuarioDialog as ConvidarDepois } from '@/components/admin/convidar-usuario-dialog'
import { EditarUsuarioDialog as EditarDepois } from '@/components/admin/usuarios/editar-usuario-dialog'
import { UsuariosTabela as TabelaDepois } from '@/components/admin/usuarios/usuarios-tabela'
import type { UsuarioAdmin } from '@/lib/queries/admin'

// F70 — a empresa da sessão das prévias: 100% fictícia (nenhum id de banco).
const EMPRESA_PREVIA_ID = '00000000-0000-4000-8000-00000000a1fa'
const EMPRESA_PREVIA_NOME = 'Empresa Alfa'

// os componentes são compilados pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const arg = (nome: string) => {
  const i = process.argv.indexOf(nome)
  return i >= 0 ? process.argv[i + 1] : undefined
}
const SAIDA = resolve(RAIZ, arg('--saida') ?? 'docs/f69b-evidencias/F-tela')
const BASE = '04f6cd8d'
const PARTE = arg('--parte')

// ---------------------------------------------------------------------------------------------------------------------
// Fixtures 100% fictícias
// ---------------------------------------------------------------------------------------------------------------------
const FILIAIS = [
  { id: 1, nome: 'Filial Fictícia Norte' },
  { id: 2, nome: 'Filial Fictícia Sul' },
  { id: 3, nome: 'Filial Fictícia Leste' },
]
const FILIAIS_VINCULO = FILIAIS.map((f) => ({ ...f, ativo: true }))
const usuario = (n: number, nome: string, papel: UsuarioAdmin['papel'], vinculos: number[]): UsuarioAdmin => ({
  id: `f69b0000-0000-4000-8000-00000000000${n}`,
  nome,
  email: `${nome.split(' ')[0].toLowerCase()}@exemplo.com.br`,
  created_at: `2026-0${n}-10T12:00:00.000Z`,
  papel,
  ativo: true,
  vinculos,
  banido: false,
  ultimoAcesso: `2026-11-2${n}T14:00:00.000Z`,
  ativoEmOutraEmpresa: false,
})
const USUARIOS: UsuarioAdmin[] = [
  usuario(1, 'Beltrano Fictício', 'admin', []),
  usuario(2, 'Fulano de Tal', 'operador', [1, 2]),
  usuario(3, 'Sicrano Suporte Fictício', 'dev', []),
  usuario(4, 'Ciclano Fictício', 'consulta', []),
]
const EU = USUARIOS[2] // quem olha a tela: o próprio Desenvolvedor fictício (a linha dele é a do meio da tabela)
const EU_OUTRO_DEV_ID = 'f69b0000-0000-4000-8000-0000000000ff' // o autor não é a linha fotografada
void EU

// ---------------------------------------------------------------------------------------------------------------------
// O ANTES: os quatro arquivos de `04f6cd8d`, num diretório fora do repositório
// ---------------------------------------------------------------------------------------------------------------------
const ARQUIVOS_ANTES = [
  'src/components/admin/convidar-usuario-dialog.tsx',
  'src/components/admin/usuarios/cargo-e-filiais.tsx',
  'src/components/admin/usuarios/editar-usuario-dialog.tsx',
  'src/components/admin/usuarios/usuarios-tabela.tsx',
]

function extrairAntes(destino: string): string {
  mkdirSync(destino, { recursive: true })
  // o ANTES precisa achar `react`, `lucide-react`… : uma junção para o node_modules do repositório (sem copiar nada)
  const nm = join(destino, 'node_modules')
  if (!existsSync(nm)) symlinkSync(join(RAIZ, 'node_modules'), nm, 'junction')
  const dir = destino.replace(/\\/g, '/')
  const alvo = (nome: string) => `${dir}/src/components/admin/usuarios/${nome}`
  for (const f of ARQUITETURA_FALSA(ARQUIVOS_ANTES)) {
    const texto = execSync(`git show ${BASE}:"${f}"`, { cwd: RAIZ, maxBuffer: 1 << 24 })
      .toString()
      .replace(/'@\/components\/admin\/usuarios\/(cargo-e-filiais|editar-usuario-dialog|usuarios-tabela)'/g, (_m, nome: string) => `'${alvo(nome)}'`)
    const arquivo = join(destino, f)
    mkdirSync(dirname(arquivo), { recursive: true })
    writeFileSync(arquivo, texto)
  }
  return destino
}
const ARQUITETURA_FALSA = <T,>(x: T) => x

// ---------------------------------------------------------------------------------------------------------------------
// Render + fotos
// ---------------------------------------------------------------------------------------------------------------------
const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never

function tela(conteudo: ReactElement, rota: string): string {
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value={rota}>
        <SearchParamsContext.Provider value={new URLSearchParams('') as never}>
          <PathParamsContext.Provider value={{}}>
            <TooltipProvider delayDuration={300}>
              <main className="p-4 md:p-6">{conteudo}</main>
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

type Quadro = { tela: string; antes: ReactElement; depois: ReactElement; rota: string }

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  if (!PARTE) {
    const antes = arg('--antes')
    if (!antes) throw new Error('--antes <diretorio fora do repositorio> é obrigatório')
    const base = ['npx', 'tsx']
    for (const [parte, tsconfig] of [
      ['tabela', 'tsconfig.previa-f69b.json'],
      ['dialogos', 'tsconfig.previa-f69b-dialogos.json'],
    ]) {
      execSync([...base, '--tsconfig', `scripts/design/${tsconfig}`, 'scripts/design/previa-f69b.tsx', '--parte', parte, '--saida', `"${SAIDA}"`, '--antes', `"${antes}"`].join(' '), {
        cwd: RAIZ,
        stdio: 'inherit',
      })
    }
    return
  }

  const dir = extrairAntes(resolve(arg('--antes')!))
  const raizAntes = pathToFileURL(join(dir, 'src', 'components', 'admin')).href
  const ConvidarAntes = (await import(`${raizAntes}/convidar-usuario-dialog.tsx`)).ConvidarUsuarioDialog as typeof ConvidarDepois
  const EditarAntes = (await import(`${raizAntes}/usuarios/editar-usuario-dialog.tsx`)).EditarUsuarioDialog as never as (p: Record<string, unknown>) => ReactElement
  const TabelaAntes = (await import(`${raizAntes}/usuarios/usuarios-tabela.tsx`)).UsuariosTabela as typeof TabelaDepois

  const fulano = USUARIOS[1]
  const propsEditar = {
    usuarioId: fulano.id,
    nome: fulano.nome,
    papelAtual: 'operador' as const,
    vinculosAtuais: fulano.vinculos,
    filiais: FILIAIS,
    eVoceMesmo: false,
    bloqueio: null,
  }
  const propsTabela = { usuarios: USUARIOS, filiais: FILIAIS_VINCULO, euId: EU_OUTRO_DEV_ID, euPapel: 'dev' as const, empresaId: EMPRESA_PREVIA_ID, empresaNome: EMPRESA_PREVIA_NOME, dominios: ['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'] }
  const Antes = { Convidar: ConvidarAntes as never as (p: Record<string, unknown>) => ReactElement, Editar: EditarAntes, Tabela: TabelaAntes }
  const Depois = { Convidar: ConvidarDepois as never as (p: Record<string, unknown>) => ReactElement, Editar: EditarDepois as never as (p: Record<string, unknown>) => ReactElement, Tabela: TabelaDepois }
  const moldura = (el: ReactElement) => <div className="mx-auto w-full max-w-lg">{el}</div>

  const quadros: Quadro[] =
    PARTE === 'tabela'
      ? [
          {
            tela: 'usuarios',
            rota: '/admin/usuarios',
            antes: <Antes.Tabela {...propsTabela} />,
            depois: <Depois.Tabela {...propsTabela} />,
          },
        ]
      : [
          {
            tela: 'convidar',
            rota: '/admin/usuarios',
            antes: moldura(<Antes.Convidar filiais={FILIAIS} euPapel="dev" />),
            depois: moldura(<Depois.Convidar filiais={FILIAIS} />),
          },
          {
            tela: 'editar',
            rota: '/admin/usuarios',
            antes: moldura(<Antes.Editar {...propsEditar} autorEDev />),
            depois: moldura(<Depois.Editar {...propsEditar} />),
          },
        ]

  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  try {
    for (const q of quadros) {
      for (const [quando, conteudo] of [['antes', q.antes], ['depois', q.depois]] as const) {
        const corpo = tela(conteudo, q.rota)
        for (const tema of ['claro', 'escuro'] as const) {
          const arquivo = `${q.tela}__${quando}__${tema}.html`
          writeFileSync(join(SAIDA, arquivo), documento(css, corpo, tema, `F69B · ${q.tela} · ${quando} · ${tema}`))
          for (const [nome, largura, altura] of [['1366', 1366, 768], ['390', 390, 844]] as const) {
            const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', deviceScaleFactor: 1 })
            const p = await contexto.newPage()
            await p.goto(pathToFileURL(join(SAIDA, arquivo)).href, { waitUntil: 'load' })
            await p.addStyleTag({ content: CSS_SEM_ANIMACAO })
            await p.evaluate(() => document.fonts.ready)
            const png = `${q.tela}__${quando}__${tema}__${nome}.png`
            await p.screenshot({ path: join(SAIDA, png), fullPage: true })
            console.log(`  ${png}`)
            await contexto.close()
          }
        }
      }
    }
  } finally {
    await navegador.close()
  }
  if (process.argv.includes('--limpar')) rmSync(dir, { recursive: true, force: true })
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
