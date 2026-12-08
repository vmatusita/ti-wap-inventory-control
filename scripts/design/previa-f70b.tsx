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
// AS EMPRESAS (F70B, "depois"): a WAP fica EXATAMENTE como no "antes" (mesmo markup, nenhuma prop nova, nenhum `<style>` a mais:
// é o gabarito de zero pixel). Três empresas FICTÍCIAS de cor difícil entram além dela — ALFA (escura e saturada), BETA
// (clarinha, com matiz; régua de 6 dígitos, SEM modelo de termo) e GAMA (luminância média, perto do empate preto×branco) —
// e uma 4ª entrada, `wap-injetada`, que é a WAP com o `<MarcaDaEmpresa>` do layout (prova de que injetar a moldura não muda o pixel).
// Para as fictícias a cena injeta `<MarcaDaEmpresa corAcento>` (o que o `(app)/layout.tsx` faz) e passa sigla/formato/emiteTermo.
//
// COMO ACRESCENTAR EMPRESAS DEPOIS: acrescente em `EMPRESAS` e use os campos do `Ctx` dentro de `render(ctx)` de cada cena. A
// vitrine de uma empresa que não é a WAP vira `<chave>.<quadro>`; a cena `compra-regua` é nova (não está no gabarito "antes").
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f70b.json scripts/design/previa-f70b.tsx --saida docs/f70b-evidencias/antes/previa
//   depois (F70B): ... --saida docs/f70b-evidencias/depois/previa
//   opcional: --cenas topo,login   (só essas)   ·   --temas escuro   ·   --larguras 390x844   ·   --empresas wap,alfa

import { formatoPatrimonio, type FormatoPatrimonio } from '@/lib/patrimonio'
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
import { MarcaDaEmpresa } from '@/components/layout/marca-da-empresa'
import { UserMenu } from '@/components/layout/user-menu'
import { ViewerHeader } from '@/components/layout/viewer-header'
import { TermosDaFicha } from '@/components/ativos/termos-da-ficha'
import { PainelSucesso } from '@/components/movimentacoes/nova/painel-sucesso'
import { FilaPendenciasTabela, type LinhaFila } from '@/components/pendencias/fila-pendencias-tabela'
import { AcessoForm } from '@/components/relatorios/acesso-form'
import LoginPage from '@/app/login/page'
import type { NovaCompraForm as NovaCompraFormTipo } from '@/components/ativos/nova-compra-form'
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

type Empresa = {
  /** Identifica a empresa NA PRÉVIA (a vitrine é `<chave>.<quadro>`, exceto a WAP nas nove cenas do gabarito). */
  chave: string
  /** O slug do ENDEREÇO da porta (`/r/<slug>/relatorios`). */
  slug: string
  nome: string
  sigla: string
  /** A `cor_acento` crua. `null` = a cena NÃO injeta `<MarcaDaEmpresa>` (a WAP do gabarito, byte a byte como no "antes"). */
  corAcento: string | null
  /** A régua do patrimônio (`empresas.patrimonio_digitos`). */
  patrimonioDigitos: number
  /** Há modelo de termo? (`emite_termo` do contexto da sessão). */
  emiteTermo: boolean
  /** Quais quadros fotografar para esta empresa (padrão: todos os que valem para ela). */
  quadros?: string[]
}
const EMPRESAS: Empresa[] = [
  { chave: 'wap', slug: 'wap', nome: 'WAP', sigla: 'WAP', corAcento: null, patrimonioDigitos: 7, emiteTermo: true },
  // a WAP COM a moldura injetada, como o layout real a monta: a derivação de nulo/#eda100 devolve o padrão do globals.css
  { chave: 'wap-injetada', slug: 'wap', nome: 'WAP', sigla: 'WAP', corAcento: '#eda100', patrimonioDigitos: 7, emiteTermo: true, quadros: ['topo', 'menu-usuario', 'barra-progresso', 'porta-entrada', 'porta-cabecalho'] },
  // escura e saturada: não passa 3:1 contra o cromo, a derivação a clareia
  { chave: 'alfa', slug: 'alfa', nome: 'Empresa Alfa', sigla: 'ALFA', corAcento: '#2a0a6b', patrimonioDigitos: 7, emiteTermo: true },
  // clarinha (quase branca, matiz lilás), régua de 6 e SEM modelo de termo
  { chave: 'beta', slug: 'beta', nome: 'Empresa Beta', sigla: 'BETA', corAcento: '#f4f0ff', patrimonioDigitos: 6, emiteTermo: false },
  // luminância relativa ~0,178: o ponto em que preto e branco empatam no contraste
  { chave: 'gama', slug: 'gama', nome: 'Empresa Gama', sigla: 'GAMA', corAcento: '#b0602a', patrimonioDigitos: 7, emiteTermo: true },
]
type Ctx = { empresa: Empresa }
const formatoDe = (e: Empresa): FormatoPatrimonio => formatoPatrimonio(e.patrimonioDigitos, e.sigla)
/** Um patrimônio fictício canônico da empresa: sigla + n com zeros até a régua (WAP, 1234 → WAP0001234; BETA, 1234 → BETA001234). */
const pat = (e: Empresa, n: number) => `${e.sigla}${String(n).padStart(e.patrimonioDigitos, '0')}`

// ---------------------------------------------------------------------------
// Dados fictícios (regra 2): "Fulano de Tal", WAP0001234...
// ---------------------------------------------------------------------------

const ATIVO_ID = '00000000-0000-4000-8000-000000000001'
const MOV_RESP = '10000000-0000-4000-8000-000000000001'
const MOV_DEVOL = '10000000-0000-4000-8000-000000000002'
const MOV_ANTIGA = '10000000-0000-4000-8000-000000000009'

const termosDe = (e: Empresa): TermoGerado[] => [
  {
    id: '30000000-0000-4000-8000-000000000001',
    tipo: 'responsabilidade_notebook',
    colaborador: 'Beltrana Souza',
    arquivo_path: 'previa/termos-ficticios/responsabilidade-notebook.docx',
    dados: { colaborador: 'Beltrana Souza', marca: 'Lenovo', modelo: 'ThinkPad T14', patrimonio: pat(e, 1234), service_tag: 'PREV-SVC-0001', cidade: 'Cerrado Alto', data: '25/08/2026' },
    // de uma movimentação ANTIGA: não cobre a atual, então os botões "Responsabilidade"/"Devolução" continuam visíveis
    movimentacao_ids: [MOV_ANTIGA],
    ativo_ids: [ATIVO_ID],
    created_at: '2026-08-25T11:00:00.000Z',
    atualizado_em: '2026-08-25T11:00:00.000Z',
    gerado_por_nome: 'Fulano de Tal',
  },
]

const sucessoDe = (e: Empresa): SucessoLote => ({
  criadas: 2,
  grupos: [
    { tipo: 'saida', motivo: 'troca', ativos: [{ id: '00000000-0000-4000-8000-000000000011', patrimonio: pat(e, 1234), categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000001' }] },
    {
      tipo: 'devolucao',
      motivo: 'troca',
      ativos: [
        { id: '00000000-0000-4000-8000-000000000012', patrimonio: pat(e, 5678), categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000002' },
        { id: '00000000-0000-4000-8000-000000000013', patrimonio: pat(e, 5679), categoria: 'notebook', movimentacaoId: 'e3000000-0000-4000-8000-000000000003' },
      ],
    },
  ],
  avisoRegularizacao: 'A mochila que foi junto entrou no estoque por acerto automático.',
})

const linhasDe = (e: Empresa): LinhaFila[] => {
const LINHA_BASE: LinhaFila = {
  id: '00000000-0000-4000-8000-000000000021',
  ordem: '00000000-0000-4000-8000-000000000021',
  pendenciaItemId: null,
  item: null,
  patrimonio: pat(e, 1234),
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
return [
  LINHA_BASE,
  {
    ...LINHA_BASE,
    id: '00000000-0000-4000-8000-000000000022',
    ordem: '00000000-0000-4000-8000-000000000023',
    pendenciaItemId: '40000000-0000-4000-8000-000000000001',
    item: 'mouse',
    patrimonio: pat(e, 5678),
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
}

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
// O formulário de compra na aba "Faixa": cópia GERADA do componente real, com o estado inicial da faixa
// ---------------------------------------------------------------------------

// Sem efeito/interação, o render estático só mostra a aba `'lista'` vazia — e o que a F70B muda é a prévia da FAIXA (a régua
// da empresa decide quantos dígitos tem cada patrimônio). Mesmo método da barra: lê o código REAL a cada rodada, troca só os
// quatro estados iniciais, e importa a cópia (apagada no fim). A faixa vem de `globalThis.__F70B_FAIXA`, por empresa.
const GERADO_COMPRA = join(dirname(fileURLToPath(import.meta.url)), '.f70b-compra.gerado.tsx')
type FaixaFicticia = { ini: string; fim: string; sts: string }
let compraForcada: typeof NovaCompraFormTipo | null = null

async function carregarCompraForcada(): Promise<typeof NovaCompraFormTipo> {
  let fonte = readFileSync(join(RAIZ, 'src', 'components', 'ativos', 'nova-compra-form.tsx'), 'utf8')
  const troca: [string, string][] = [
    ["useState<'lista' | 'faixa'>('lista')", "useState<'lista' | 'faixa'>('faixa')"],
    ["const [faixaInicio, setFaixaInicio] = useState('')", "const [faixaInicio, setFaixaInicio] = useState((globalThis as { __F70B_FAIXA?: { ini: string } }).__F70B_FAIXA?.ini ?? '')"],
    ["const [faixaFim, setFaixaFim] = useState('')", "const [faixaFim, setFaixaFim] = useState((globalThis as { __F70B_FAIXA?: { fim: string } }).__F70B_FAIXA?.fim ?? '')"],
    ["const [faixaSts, setFaixaSts] = useState('')", "const [faixaSts, setFaixaSts] = useState((globalThis as { __F70B_FAIXA?: { sts: string } }).__F70B_FAIXA?.sts ?? '')"],
  ]
  for (const [de, para] of troca) {
    if (!fonte.includes(de)) throw new Error(`nova-compra-form.tsx mudou: não achei ${de} — ajuste a prévia`)
    fonte = fonte.replace(de, () => para)
  }
  writeFileSync(GERADO_COMPRA, fonte)
  return ((await import(pathToFileURL(GERADO_COMPRA).href)) as { NovaCompraForm: typeof NovaCompraFormTipo }).NovaCompraForm
}

/** A faixa fictícia de 5 patrimônios na régua da empresa, com as 5 service tags (uma por linha). */
const faixaDe = (e: Empresa): FaixaFicticia => ({
  ini: pat(e, 120),
  fim: pat(e, 124),
  sts: [1, 2, 3, 4, 5].map((n) => `PREV-ST-${String(n).padStart(4, '0')}`).join('\n'),
})
const FILIAIS_FICTICIAS = [{ id: 1, slug: 'matriz', nome: 'Filial Exemplo', cidade: 'Cerrado Alto' }]

// ---------------------------------------------------------------------------
// As cenas
// ---------------------------------------------------------------------------

type Cena = {
  quadro: string
  rotulo: string
  /** Classe do `<section data-quadro>`: o respiro de quem é um trecho de página; vazio nas telas inteiras. */
  secao?: string
  render: (ctx: Ctx) => React.ReactNode
  /** Está no gabarito "antes" da WAP (a vitrine dela é o quadro puro)? As novas viram `wap.<quadro>`. */
  noAntes?: boolean
  /** Para quais empresas a cena existe (padrão: todas). */
  vale?: (e: Empresa) => boolean
}

const CENAS: Cena[] = [
  {
    quadro: 'topo',
    noAntes: true,
    rotulo: 'AppHeader real (admin, 3 pendências, sem seletor de empresa)',
    render: ({ empresa }) => (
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
            sigla={empresa.sigla}
          />
        </SidebarColapsoProvider>
      </PaletaComandosProvider>
    ),
  },
  {
    quadro: 'menu-usuario',
    noAntes: true,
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
    noAntes: true,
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
    noAntes: true,
    rotulo: 'TermosDaFicha: botões Responsabilidade/Devolução, Editar e Baixar (sem modelo de termo: o aviso no lugar dos botões)',
    secao: 'p-4 md:p-6',
    render: ({ empresa }) => (
      <TermosDaFicha
        ativoId={ATIVO_ID}
        patrimonio={pat(empresa, 1234)}
        categoria="notebook"
        termoAssinado={null}
        termoData={null}
        termos={termosDe(empresa)}
        respMovId={MOV_RESP}
        devolMovId={MOV_DEVOL}
        devolTipo="devolucao_equipamento"
        podeEscrever
        emiteTermo={empresa.emiteTermo}
      />
    ),
  },
  {
    quadro: 'painel-sucesso',
    noAntes: true,
    rotulo: 'PainelSucesso de uma troca: "Gerar termo" e "Gerar termo de devolução (2)"',
    secao: 'p-4 md:p-6',
    render: ({ empresa }) => <PainelSucesso sucesso={sucessoDe(empresa)} onGerado={noop} onReiniciar={noop} emiteTermo={empresa.emiteTermo} />,
  },
  {
    quadro: 'fila-pendencias',
    noAntes: true,
    rotulo: 'FilaPendenciasTabela: uma linha de termo (confirmar assinatura) e uma de item',
    secao: 'p-4 md:p-6',
    render: ({ empresa }) => <FilaPendenciasTabela rows={linhasDe(empresa)} rotulosTipo={{ mouse: 'Mouse', carregador: 'Carregador' }} podeResolver emiteTermo={empresa.emiteTermo} formato={formatoDe(empresa)} />,
  },
  {
    quadro: 'login',
    noAntes: true,
    rotulo: 'Tela de login (page.tsx real)',
    render: () => <LoginPage />,
    vale: (e) => e.chave === 'wap', // sem sessão: não há empresa, vale o padrão do produto
  },
  {
    quadro: 'porta-entrada',
    noAntes: true,
    rotulo: 'AcessoForm da porta da WAP',
    render: ({ empresa }) => <AcessoForm slug={empresa.slug} empresaNome={empresa.nome} sigla={empresa.sigla} next="" />,
  },
  {
    quadro: 'porta-cabecalho',
    noAntes: true,
    rotulo: 'ViewerHeader + ViewerNav da sessão da porta',
    render: ({ empresa }) => <ViewerHeader rotulo="Sessão de teste" slug={empresa.slug} empresaNome={empresa.nome} sigla={empresa.sigla} />,
  },
  {
    // NOVA da F70B (fora do gabarito "antes"): a prévia da faixa na régua da empresa. Só a WAP (régua 7, vitrine `wap.compra-regua`) e a BETA (6).
    quadro: 'compra-regua',
    rotulo: 'NovaCompraForm na aba Faixa: 5 patrimônios na régua da empresa',
    secao: 'p-4 md:p-6',
    vale: (e) => e.chave === 'wap' || e.chave === 'beta',
    render: ({ empresa }) => {
      const Form = compraForcada as typeof NovaCompraFormTipo
      ;(globalThis as { __F70B_FAIXA?: FaixaFicticia }).__F70B_FAIXA = faixaDe(empresa)
      return <Form filiais={FILIAIS_FICTICIAS} formato={formatoDe(empresa)} />
    },
  },
]

/** O nome da vitrine: o quadro puro para a WAP; `<slug>.<quadro>` para as demais empresas. */
const vitrineDe = (e: Empresa, c: Cena) => (e.chave === 'wap' && c.noAntes ? c.quadro : `${e.chave}.${c.quadro}`)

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
      {/* o que o layout faz: o <style> da moldura antes do cromo. A WAP do gabarito não o leva (o padrão do globals.css) */}
      {empresa.corAcento !== null && <MarcaDaEmpresa corAcento={empresa.corAcento} />}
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
const EMPRESAS_PEDIDAS = lista(argumento('empresas', EMPRESAS.map((e) => e.chave).join(',')))

type Bbox = { x: number; y: number; width: number; height: number }
type MedidaFoto = { vitrine: string; tema: string; largura: number; altura: number; scrollWidth: number; clientWidth: number; rolaHorizontal: boolean; quadros: Record<string, Bbox> }

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  progresso = await carregarProgressoForcado()
  compraForcada = await carregarCompraForcada()
  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  const medidas: MedidaFoto[] = []
  const gabaritoWap = new Set<string>()
  try {
    for (const empresa of EMPRESAS.filter((e) => EMPRESAS_PEDIDAS.includes(e.chave))) {
      const dela = (c: Cena) => CENAS_PEDIDAS.includes(c.quadro) && (c.vale?.(empresa) ?? true) && (empresa.quadros?.includes(c.quadro) ?? true)
      for (const cena of CENAS.filter(dela)) {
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
            if (empresa.chave === 'wap' && cena.noAntes) gabaritoWap.add(vitrine)
            medidas.push({ vitrine, tema, largura: tamanho.width, altura: tamanho.height, scrollWidth: info.scrollWidth, clientWidth: info.clientWidth, rolaHorizontal: info.scrollWidth > info.clientWidth, quadros: info.quadros })
            console.log(`  ${png}  ${JSON.stringify(info.quadros[cena.quadro])}`)
            await contexto.close()
          }
        }
      }
    }
  } finally {
    await navegador.close()
    for (const g of [GERADO, GERADO_COMPRA]) if (existsSync(g)) unlinkSync(g)
  }
  writeFileSync(join(SAIDA, 'medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  const gabarito: Record<string, string> = {}
  // o gabarito é SÓ da WAP nas nove cenas do "antes": as fictícias e a `compra-regua` não têm foto de antes para comparar
  for (const m of medidas) if (gabaritoWap.has(m.vitrine)) for (const q of Object.keys(m.quadros)) gabarito[`${m.vitrine}/${q}`] = 'zero'
  writeFileSync(join(SAIDA, 'gabarito-wap.json'), `${JSON.stringify(gabarito, null, 2)}\n`)
  console.log(`  medidas.json (${medidas.length} fotos) · gabarito-wap.json (${Object.keys(gabarito).length} quadros)`)
}

main().catch((erro) => {
  console.error(erro)
  for (const g of [GERADO, GERADO_COMPRA]) if (existsSync(g)) unlinkSync(g)
  process.exit(1)
})
