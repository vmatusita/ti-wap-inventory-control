#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F70B ("a cara da empresa") — o GABARITO de pixels. Fotografa, para a empresa WAP como o app é HOJE
// (sem marca por empresa, sem nenhuma prop nova), as 9 telas/trechos que a F70B vai tocar: topo, menu do usuário, barra de
// progresso, termos da ficha, painel de sucesso, fila de pendências, login e a porta (entrada e cabeçalho). Depois da
// mudança, a MESMA prévia roda de novo e `comparar-pixels-f61.mjs` prova que, para a WAP, nada mudou.
//
// Mesmo molde de `previa-f70.tsx`: componentes REAIS, `renderToStaticMarkup`, o CSS do app compilado pelo motor do build e
// o Playwright em `file://`. Nenhum banco, nenhuma sessão, nenhum `.env`: dado 100% fictício.
//
// UMA PÁGINA POR CENA. Cada cena é uma "vitrine" para o comparador, com um único quadro de mesmo nome:
//   medidas.json  → [{ vitrine: '<quadro>', tema, largura, altura, quadros: { '<quadro>': bbox } }]
//   PNG           → <quadro>__<tema>__<largura>x<altura>.png   (a convenção do comparador; ex.: topo__claro__1366x768.png)
//   HTML          → <quadro>__<tema>.html
//   gabarito      → { "<quadro>/<quadro>": "zero" } (ver gabarito-wap.json)
//
// DUBLÊS (e por quê):
//   · `duble-dropdown-menu-f70b.tsx` (via `tsconfig.previa-f70b.json`) — o menu do usuário só existe num Portal do Radix, que o
//     render estático não monta; o dublê o põe em linha, aberto.
//   · `BarraProgressoNavegacao` — só aparece na fase 'carregando' (estado interno, só muda por efeito). A prévia LÊ o
//     código-fonte REAL do componente a cada rodada, troca só o estado inicial (`'oculto'` → `'carregando'`) e importa essa
//     cópia gerada (apagada no fim): o que se fotografa é o markup/classes de verdade, e a cópia acompanha o original.
//     Sob `CSS_SEM_ANIMACAO` a animação não corre: a barra sai inteira (largura 100%), não no 3% do primeiro quadro.
//
// COMO ACRESCENTAR EMPRESAS DEPOIS: acrescente em `EMPRESAS` (slug, nome, e o que mais a F70B passar) e use os campos do
// `Ctx` dentro de `render(ctx)` de cada cena. A vitrine de uma empresa que não é a WAP vira `<slug>.<quadro>`.
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f70b.json scripts/design/previa-f70b.tsx --saida docs/f70b-evidencias/antes/previa
//   opcional: --cenas topo,login   (só essas)   ·   --temas escuro   ·   --larguras 390x844

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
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
import { AppHeader } from '@/components/layout/app-header'
import { PaletaComandosProvider } from '@/components/layout/paleta-comandos'
import { SidebarColapsoProvider } from '@/components/layout/sidebar-colapso'
import { ProgressoNavegacaoProvider } from '@/components/layout/progresso-navegacao'
import { UserMenu } from '@/components/layout/user-menu'
import { ViewerHeader } from '@/components/layout/viewer-header'
import { TermosDaFicha } from '@/components/ativos/termos-da-ficha'
import { PainelSucesso } from '@/components/movimentacoes/nova/painel-sucesso'
import { FilaPendenciasTabela, type LinhaFila } from '@/components/pendencias/fila-pendencias-tabela'
import { AcessoForm } from '@/components/relatorios/acesso-form'
import LoginPage from '@/app/login/page'
import type { SucessoLote } from '@/components/movimentacoes/nova/config'
import type { TermoGerado } from '@/lib/queries/termos'

// os componentes são compilados pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const argumento = (nome: string, padrao: string) => {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}
const SAIDA = resolve(RAIZ, argumento('saida', 'docs/f70b-evidencias/antes/previa'))
const lista = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never
const noop = () => {}

// ---------------------------------------------------------------------------
// Empresas e contexto de cada cena
// ---------------------------------------------------------------------------

type Empresa = { slug: string; nome: string }
/** Hoje só a WAP, sem nenhuma prop nova. A F70B acrescenta aqui as empresas fictícias e o que mais precisar descer. */
const EMPRESAS: Empresa[] = [{ slug: 'wap', nome: 'WAP' }]
type Ctx = { empresa: Empresa }

// ---------------------------------------------------------------------------
// Dados fictícios (regra 2): "Fulano de Tal", WAP0001234...
// ---------------------------------------------------------------------------

const ATIVO_ID = '00000000-0000-4000-8000-000000000001'
const MOV_RESP = '10000000-0000-4000-8000-000000000001'
const MOV_DEVOL = '10000000-0000-4000-8000-000000000002'
const MOV_ANTIGA = '10000000-0000-4000-8000-000000000009'

const TERMOS: TermoGerado[] = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    tipo: 'responsabilidade_notebook',
    colaborador: 'Beltrana Souza',
    arquivo_path: 'previa/termos-ficticios/responsabilidade-notebook.docx',
    dados: { colaborador: 'Beltrana Souza', marca: 'Lenovo', modelo: 'ThinkPad T14', patrimonio: 'WAP0001234', service_tag: 'PREV-SVC-0001', cidade: 'Cerrado Alto', data: '25/08/2026' },
    // de uma movimentação ANTIGA: não cobre a atual, então os botões "Responsabilidade"/"Devolução" continuam visíveis
    movimentacao_ids: [MOV_ANTIGA],
    ativo_ids: [ATIVO_ID],
    created_at: '2026-08-25T11:00:00.000Z',
    atualizado_em: '2026-08-25T11:00:00.000Z',
    gerado_por_nome: 'Fulano de Tal',
  },
]

const SUCESSO: SucessoLote = {
  criadas: 2,
  grupos: [
    { tipo: 'saida', motivo: 'troca', ativos: [{ id: '00000000-0000-4000-8000-000000000011', patrimonio: 'WAP0001234', categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000001' }] },
    {
      tipo: 'devolucao',
      motivo: 'troca',
      ativos: [
        { id: '00000000-0000-4000-8000-000000000012', patrimonio: 'WAP0005678', categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000002' },
        { id: '00000000-0000-4000-8000-000000000013', patrimonio: 'WAP0005679', categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000003' },
      ],
    },
  ],
  avisoRegularizacao: 'A mochila que foi junto entrou no estoque por acerto automático.',
}

const LINHA_BASE: LinhaFila = {
  id: '00000000-0000-4000-8000-000000000021',
  ordem: '00000000-0000-4000-8000-000000000021',
  pendenciaItemId: null,
  item: null,
  patrimonio: 'WAP0001234',
  categoria: 'notebook',
  filialSlug: 'matriz',
  filialNome: 'Filial Exemplo',
  pendencia: 'Termo de responsabilidade pendente de assinatura',
  colaborador: 'Fulano de Tal',
  setor: 'Financeiro',
  marca: 'Lenovo',
  modelo: 'ThinkPad T14',
  tipo: 'termo',
  desde: '2026-10-20T12:00:00.000Z',
  serviceTag: null,
  desdeFmt: '20/10/2026',
  desdeRel: 'há 49 dias',
  desdeDias: 49,
}
const LINHAS: LinhaFila[] = [
  LINHA_BASE,
  {
    ...LINHA_BASE,
    id: '00000000-0000-4000-8000-000000000022',
    ordem: '00000000-0000-4000-8000-000000000023',
    pendenciaItemId: '40000000-0000-4000-8000-000000000001',
    item: 'mouse',
    patrimonio: 'WAP0005678',
    pendencia: 'Itens faltantes: mouse',
    colaborador: 'Beltrana Souza',
    setor: 'Comercial',
    tipo: 'itens',
    desde: '2026-12-01T12:00:00.000Z',
    desdeFmt: '01/12/2026',
    desdeRel: 'há 7 dias',
    desdeDias: 7,
  },
]

// ---------------------------------------------------------------------------
// A barra de progresso: cópia GERADA do componente real, com o estado inicial 'carregando'
// ---------------------------------------------------------------------------

const GERADO = join(dirname(fileURLToPath(import.meta.url)), '.f70b-progresso.gerado.tsx')
type ModuloProgresso = { ProgressoNavegacaoProvider: React.ComponentType<{ children: React.ReactNode }>; BarraProgressoNavegacao: React.ComponentType }
let progresso: ModuloProgresso | null = null

async function carregarProgressoForcado(): Promise<ModuloProgresso> {
  const original = readFileSync(join(RAIZ, 'src', 'components', 'layout', 'progresso-navegacao.tsx'), 'utf8')
  const alvo = "useState<Fase>('oculto')"
  if (!original.includes(alvo)) throw new Error(`progresso-navegacao.tsx mudou: não achei ${alvo} — ajuste a prévia`)
  writeFileSync(GERADO, original.replace(alvo, "useState<Fase>('carregando')"))
  return (await import(pathToFileURL(GERADO).href)) as ModuloProgresso
}

// ---------------------------------------------------------------------------
// As cenas
// ---------------------------------------------------------------------------

type Cena = {
  quadro: string
  rotulo: string
  /** Classe do `<section data-quadro>`: o respiro de quem é um trecho de página; vazio nas telas inteiras. */
  secao?: string
  render: (ctx: Ctx) => React.ReactNode
}

const CENAS: Cena[] = [
  {
    quadro: 'topo',
    rotulo: 'AppHeader real (admin, 3 pendências, sem seletor de empresa)',
    render: () => (
      <PaletaComandosProvider podeEscrever eAdmin hrefRelatorios="/relatorios/geral">
        <SidebarColapsoProvider>
          <AppHeader
            nome="Fulano de Tal"
            papel="admin"
            email="fulano@exemplo.test"
            pendencias={3}
            podeEscrever
            eAdmin
            eDev={false}
            hrefRelatorios="/relatorios/geral"
            versao="1.80.1"
            empresas={undefined}
          />
        </SidebarColapsoProvider>
      </PaletaComandosProvider>
    ),
  },
  {
    quadro: 'menu-usuario',
    rotulo: 'UserMenu aberto (dublê do dropdown) sobre a faixa do cabeçalho',
    render: () => (
      <div className="bg-brand-dark px-4 pt-3 pb-4 text-brand-dark-texto md:px-6">
        <div className="flex justify-end">
          <UserMenu nome="Fulano de Tal" papel="admin" email="fulano@exemplo.test" />
        </div>
      </div>
    ),
  },
  {
    quadro: 'barra-progresso',
    rotulo: 'BarraProgressoNavegacao visível (fase carregando) sobre a faixa de 56px do cabeçalho',
    render: () => {
      const { ProgressoNavegacaoProvider: Provider, BarraProgressoNavegacao: Barra } = progresso as ModuloProgresso
      return (
        // `transform` cria o bloco de contenção do `fixed`: a barra fica no topo DESTA faixa, não da página
        <div className="relative h-14 bg-brand-dark" style={{ transform: 'translateZ(0)' }}>
          <Provider>
            <Barra />
          </Provider>
        </div>
      )
    },
  },
  {
    quadro: 'ficha-termos',
    rotulo: 'TermosDaFicha: botões Responsabilidade/Devolução, Editar e Baixar',
    secao: 'p-4 md:p-6',
    render: () => (
      <TermosDaFicha
        ativoId={ATIVO_ID}
        patrimonio="WAP0001234"
        categoria="notebook"
        termoAssinado={null}
        termoData={null}
        termos={TERMOS}
        respMovId={MOV_RESP}
        devolMovId={MOV_DEVOL}
        devolTipo="devolucao_equipamento"
        podeEscrever
      />
    ),
  },
  {
    quadro: 'painel-sucesso',
    rotulo: 'PainelSucesso de uma troca: "Gerar termo" e "Gerar termo de devolução (2)"',
    secao: 'p-4 md:p-6',
    render: () => <PainelSucesso sucesso={SUCESSO} onGerado={noop} onReiniciar={noop} />,
  },
  {
    quadro: 'fila-pendencias',
    rotulo: 'FilaPendenciasTabela: uma linha de termo (confirmar assinatura) e uma de item',
    secao: 'p-4 md:p-6',
    render: () => <FilaPendenciasTabela rows={LINHAS} rotulosTipo={{ mouse: 'Mouse', carregador: 'Carregador' }} podeResolver />,
  },
  {
    quadro: 'login',
    rotulo: 'Tela de login (page.tsx real)',
    render: () => <LoginPage />,
  },
  {
    quadro: 'porta-entrada',
    rotulo: 'AcessoForm da porta da WAP',
    render: ({ empresa }) => <AcessoForm slug={empresa.slug} empresaNome={empresa.nome} next="" />,
  },
  {
    quadro: 'porta-cabecalho',
    rotulo: 'ViewerHeader + ViewerNav da sessão da porta',
    render: ({ empresa }) => <ViewerHeader rotulo="Sessão de teste" slug={empresa.slug} empresaNome={empresa.nome} />,
  },
]

/** O nome da vitrine: o quadro puro para a WAP; `<slug>.<quadro>` para as demais empresas. */
const vitrineDe = (e: Empresa, c: Cena) => (e.slug === 'wap' ? c.quadro : `${e.slug}.${c.quadro}`)

function Ambiente({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  return (
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value={pathname}>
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

function corpoDa(cena: Cena, empresa: Empresa): string {
  const pathname = cena.quadro.startsWith('porta') ? `/r/${empresa.slug}/relatorios/geral` : '/ativos'
  return renderToStaticMarkup(
    <Ambiente pathname={pathname}>
      <section data-quadro={cena.quadro} data-rotulo={cena.rotulo} className={cena.secao}>
        {cena.render({ empresa })}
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
<title>F70B · ${titulo} · ${tema}</title>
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
type MedidaFoto = { vitrine: string; tema: string; largura: number; altura: number; scrollWidth: number; clientWidth: number; rolaHorizontal: boolean; quadros: Record<string, Bbox> }

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  progresso = await carregarProgressoForcado()
  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  const medidas: MedidaFoto[] = []
  try {
    for (const empresa of EMPRESAS) {
      for (const cena of CENAS.filter((c) => CENAS_PEDIDAS.includes(c.quadro))) {
        const vitrine = vitrineDe(empresa, cena)
        const corpo = corpoDa(cena, empresa)
        for (const tema of TEMAS) {
          const arquivo = `${vitrine}__${tema}.html`
          writeFileSync(join(SAIDA, arquivo), documento(css, corpo, tema, cena.rotulo))
          for (const tamanho of TAMANHOS) {
            const contexto = await navegador.newContext({ viewport: tamanho, locale: 'pt-BR', deviceScaleFactor: 1 })
            const p = await contexto.newPage()
            await p.goto(pathToFileURL(join(SAIDA, arquivo)).href, { waitUntil: 'load' })
            await p.addStyleTag({ content: CSS_SEM_ANIMACAO })
            await p.evaluate(() => document.fonts.ready)
            const png = `${vitrine}__${tema}__${tamanho.width}x${tamanho.height}.png`
            await p.screenshot({ path: join(SAIDA, png), fullPage: true })
            const info = await p.evaluate(() => {
              const quadros: Record<string, { x: number; y: number; width: number; height: number }> = {}
              for (const el of Array.from(document.querySelectorAll('[data-quadro]'))) {
                const id = el.getAttribute('data-quadro')
                if (!id) continue
                const r = (el as HTMLElement).getBoundingClientRect()
                quadros[id] = { x: Math.round(r.x + window.scrollX), y: Math.round(r.y + window.scrollY), width: Math.round(r.width), height: Math.round(r.height) }
              }
              return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, quadros }
            })
            medidas.push({ vitrine, tema, largura: tamanho.width, altura: tamanho.height, scrollWidth: info.scrollWidth, clientWidth: info.clientWidth, rolaHorizontal: info.scrollWidth > info.clientWidth, quadros: info.quadros })
            console.log(`  ${png}  ${JSON.stringify(info.quadros[cena.quadro])}`)
            await contexto.close()
          }
        }
      }
    }
  } finally {
    await navegador.close()
    if (existsSync(GERADO)) unlinkSync(GERADO)
  }
  writeFileSync(join(SAIDA, 'medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  const gabarito: Record<string, string> = {}
  for (const m of medidas) for (const q of Object.keys(m.quadros)) gabarito[`${m.vitrine}/${q}`] = 'zero'
  writeFileSync(join(SAIDA, 'gabarito-wap.json'), `${JSON.stringify(gabarito, null, 2)}\n`)
  console.log(`  medidas.json (${medidas.length} fotos) · gabarito-wap.json (${Object.keys(gabarito).length} quadros)`)
}

main().catch((erro) => {
  console.error(erro)
  if (existsSync(GERADO)) unlinkSync(GERADO)
  process.exit(1)
})
