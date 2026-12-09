#!/usr/bin/env -S npx tsx
// A PRÉVIA ESTÁTICA DA F70C ("a governança na tela") — o "ANTES" e, depois da fase, o "DEPOIS" da MESMA prévia.
// Fotografa as telas/trechos que a F70C toca: Administração › Usuários (lista e auditoria), a linha do tempo do ativo, a lista
// de movimentações, o diálogo de convite e o painel /dev. Mesmo molde de `previa-f70b.tsx`: componentes REAIS,
// `renderToStaticMarkup`, o CSS do app compilado pelo motor do build e o Playwright em `file://`. Nenhum banco, nenhuma sessão,
// nenhum `.env`, nenhum servidor: dado 100% FICTÍCIO ("Fulano de Tal", "Beltrana Souza", WAP0001234, @exemplo.test).
//
// UMA PÁGINA POR CENA (vitrine de um quadro só):
//   medidas.json → [{ vitrine, tema, largura, altura, quadros }]
//   PNG          → <quadro>__<tema>__<largura>x<altura>.png        HTML → <quadro>__<tema>.html
//
// COMO ACRESCENTAR CENAS NO "DEPOIS": acrescente um item em `CENAS` ({ quadro, rotulo, render(ctx) }) — aba Domínios, a
// confirmação de "Tirar", a Alfa, o card novo do /dev. `ctx.rodada` ('antes' | 'depois', de `--rodada`) deixa uma cena mudar de
// dado entre as duas rodadas sem editar as demais. `vale(ctx)` esconde uma cena de uma rodada. Cena que precise de um estado
// interno (hoje: o diálogo de convite aberto, o painel de integridade já rodado) usa `copiaForcada()`: lê o código REAL a cada
// rodada, troca só o estado inicial e importa a cópia gerada (apagada no fim) — a cópia acompanha o original, e se o trecho
// trocado mudar a prévia falha alto em vez de fotografar errado.
//
// DUBLÊ (via `tsconfig.previa-f70c.json`): `duble-dialog-f70c.tsx` — o diálogo só monta num Portal do Radix, que o render estático
// não executa; o dublê põe o conteúdo EM LINHA, mas só quando `open={true}` (os diálogos fechados de cada linha seguem fechados).
// Limitação do instrumento: a foto prova o CONTEÚDO do diálogo, não a cortina nem o posicionamento flutuante.
//
// CENAS IMPOSSÍVEIS/RECORTADAS: `/dev` é um Server Component com queries; a cena monta só os cards Diagnóstico e Integridade
// (componentes reais, props fictícias), não a página inteira.
//
// USO
//   npx tsx --tsconfig scripts/design/tsconfig.previa-f70c.json scripts/design/previa-f70c.tsx --saida docs/f70c-evidencias/antes/fotos
//   depois (F70C): ... --saida docs/f70c-evidencias/depois/fotos --rodada depois
//   opcional: --cenas usuarios-lista,convite-dialog   ·   --temas escuro   ·   --larguras 390x844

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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EscopoDoNavegador } from '@/components/layout/escopo-do-navegador'
import { ProgressoNavegacaoProvider } from '@/components/layout/progresso-navegacao'
import { AbasUsuarios } from '@/components/admin/usuarios/abas-usuarios'
import { UsuariosTabela } from '@/components/admin/usuarios/usuarios-tabela'
import { AuditoriaTabela } from '@/components/admin/usuarios/auditoria-tabela'
import { LinhaDoTempo } from '@/components/ativos/linha-do-tempo'
import { ListaMovimentacoes } from '@/components/movimentacoes/lista-movimentacoes'
import { DiagnosticoPainel } from '@/components/dev/diagnostico-painel'
import { CHECAGENS, type Checagem, type Diagnostico } from '@/lib/queries/dev'
import type { ContaDaPlataforma } from '@/lib/queries/dev'
import { CHECAGENS_DE_DIAGNOSTICO } from '@/lib/queries/dev'
import { DominiosDaEmpresa } from '@/components/admin/usuarios/dominios-da-empresa'
import { ContasDaPlataforma } from '@/components/dev/contas-da-plataforma'
import type { TirarDaEmpresa as TirarTipo } from '@/components/admin/usuarios/tirar-da-empresa'
import { ROTULO_SUPORTE_DO_SISTEMA } from '@/lib/autoria'
import type { ConvidarUsuarioDialog as ConvidarTipo } from '@/components/admin/convidar-usuario-dialog'
import type { IntegridadePainel as IntegridadeTipo } from '@/components/dev/integridade-painel'
import type { UsuarioAdmin } from '@/lib/queries/admin'
import type { EventoAdminLinha } from '@/lib/queries/eventos-admin'
import type { MovimentacaoTimeline } from '@/lib/queries/movimentacoes'
import type { MovimentacaoLista } from '@/lib/queries/movimentacoes'
import type { AnotacaoTimeline } from '@/lib/queries/ativos'

// os componentes são compilados pelo tsx com o JSX clássico: o React tem de estar no escopo global
;(globalThis as { React?: unknown }).React = React

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')
const argumento = (nome: string, padrao: string) => {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}
const SAIDA = resolve(RAIZ, argumento('saida', 'docs/f70c-evidencias/antes/fotos'))
const RODADA = argumento('rodada', 'antes') as 'antes' | 'depois'
const lista = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

const ROTEADOR = { push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, prefetch: () => {} } as never

type Ctx = { rodada: 'antes' | 'depois' }

// ---------------------------------------------------------------------------
// Cópias GERADAS do componente real, com o estado inicial trocado
// ---------------------------------------------------------------------------

const GERADOS: string[] = []

/** Lê o fonte REAL, troca só os trechos pedidos (falha alto se sumirem), grava ao lado e importa a cópia. */
async function copiaForcada<T>(fonteRel: string, nomeGerado: string, trocas: [string, string][]): Promise<T> {
  let fonte = readFileSync(join(RAIZ, fonteRel), 'utf8')
  for (const [de, para] of trocas) {
    if (!fonte.includes(de)) throw new Error(`${fonteRel} mudou: não achei ${de} — ajuste a prévia`)
    fonte = fonte.replace(de, () => para)
  }
  const destino = join(AQUI, nomeGerado)
  writeFileSync(destino, fonte)
  GERADOS.push(destino)
  return (await import(pathToFileURL(destino).href)) as T
}

let ConvidarAberto: typeof ConvidarTipo | null = null
let IntegridadeRodada: typeof IntegridadeTipo | null = null
let TirarAberto: typeof TirarTipo | null = null

// ---------------------------------------------------------------------------
// Dados fictícios (regra 2)
// ---------------------------------------------------------------------------

const EMPRESA_ID = '00000000-0000-4000-8000-00000000a1fa'
const EMPRESA_NOME = 'Empresa Alfa'
// F70C: a lista de domínios da Alfa FICTÍCIA (a WAP aparece byte a byte na DOM test do convite)
const DOMINIOS = ['@alfa.example']
const FILIAIS = [
  { id: 1, nome: 'Filial Exemplo', ativo: true },
  { id: 2, nome: 'Filial Teste', ativo: true },
]
const EU = '20000000-0000-4000-8000-000000000001'

const USUARIOS: UsuarioAdmin[] = [
  {
    id: EU,
    nome: 'Fulano de Tal',
    email: 'fulano@exemplo.test',
    created_at: '2026-03-10T12:00:00.000Z',
    papel: 'admin',
    ativo: true,
    vinculos: [],
    banido: false,
    ultimoAcesso: '2026-12-08T12:00:00.000Z',
    ativoEmOutraEmpresa: false,
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    nome: 'Beltrana Souza',
    email: 'beltrana@exemplo.test',
    created_at: '2026-04-02T12:00:00.000Z',
    papel: 'operador',
    ativo: false,
    vinculos: [1],
    banido: true,
    ultimoAcesso: '2026-09-15T12:00:00.000Z',
    ativoEmOutraEmpresa: false,
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    nome: 'Cicrano Lima',
    email: 'cicrano@exemplo.test',
    created_at: '2026-05-20T12:00:00.000Z',
    papel: 'consulta',
    ativo: false,
    vinculos: [],
    banido: false,
    ultimoAcesso: '2026-11-02T12:00:00.000Z',
    ativoEmOutraEmpresa: true,
  },
]

const EVENTOS: EventoAdminLinha[] = [
  { id: 'e0000000-0000-4000-8000-000000000001', quando: '2026-12-08T14:30:00.000Z', acao: 'convite_gerado', alvo: 'cicrano@exemplo.test', detalhe: { papel: 'consulta', filiais: [] }, autorNome: 'Beltrana Souza' },
  { id: 'e0000000-0000-4000-8000-000000000002', quando: '2026-12-07T10:15:00.000Z', acao: 'usuario_desativado', alvo: 'beltrana@exemplo.test', detalhe: null, autorNome: 'Fulano de Tal' },
  { id: 'e0000000-0000-4000-8000-000000000003', quando: '2026-12-05T16:45:00.000Z', acao: 'papel_alterado', alvo: 'cicrano@exemplo.test', detalhe: { de: 'operador', para: 'consulta' }, autorNome: 'Beltrana Souza' },
]

const ATIVO_ID = '00000000-0000-4000-8000-000000000001'
const movTimeline = (n: number, p: Partial<MovimentacaoTimeline>): MovimentacaoTimeline => ({
  id: `10000000-0000-4000-8000-00000000000${n}`,
  tipo: 'saida',
  motivo: 'novo_colaborador',
  data: '2026-12-01',
  colaborador: 'Beltrana Souza',
  setor: 'Comercial',
  chamado: null,
  chamado_fornecedor: null,
  status_anterior: 'em_estoque',
  status_resultante: 'em_uso',
  itens_faltantes: null,
  observacao: null,
  estorno_de: null,
  snapshot_anterior: null,
  created_at: '2026-12-01T13:00:00.000Z',
  forcado: false,
  autor_nome: 'Fulano de Tal',
  filial_origem_nome: null,
  filial_destino_nome: null,
  ...p,
})
const MOVS_TIMELINE: MovimentacaoTimeline[] = [
  movTimeline(2, { tipo: 'devolucao', motivo: 'desligamento', data: '2026-12-05', status_anterior: 'em_uso', status_resultante: 'em_estoque', created_at: '2026-12-05T15:00:00.000Z', autor_nome: 'Beltrana Souza' }),
  movTimeline(1, {}),
]
const ANOTACOES: AnotacaoTimeline[] = [
  { id: '50000000-0000-4000-8000-000000000001', texto: 'Tela com um risco no canto, sem impacto no uso.', autor_nome: 'Fulano de Tal', created_at: '2026-12-03T11:00:00.000Z' },
  { id: '50000000-0000-4000-8000-000000000002', texto: 'Carregador conferido na devolução.', autor_nome: 'Beltrana Souza', created_at: '2026-12-06T09:30:00.000Z' },
]

const movLista = (n: number, p: Partial<MovimentacaoLista>): MovimentacaoLista => ({
  id: `60000000-0000-4000-8000-00000000000${n}`,
  tipo: 'saida',
  data: '2026-12-01',
  created_at: '2026-12-01T13:00:00.000Z',
  colaborador: 'Beltrana Souza',
  setor: 'Comercial',
  observacao: null,
  ativo_id: ATIVO_ID,
  patrimonio: 'WAP0001234',
  service_tag: 'PREV-SVC-0001',
  patrimonio_duplicado: false,
  categoria: 'notebook',
  marca: 'Lenovo',
  modelo: 'ThinkPad T14',
  filial_nome: 'Filial Exemplo',
  autor_nome: 'Fulano de Tal',
  ehEstorno: false,
  estornada: false,
  ...p,
})
const MOVS_LISTA: MovimentacaoLista[] = [
  movLista(1, { tipo: 'devolucao', data: '2026-12-05', created_at: '2026-12-05T15:00:00.000Z', autor_nome: 'Beltrana Souza' }),
  movLista(2, { tipo: 'saida', data: '2026-12-04', created_at: '2026-12-04T10:20:00.000Z', patrimonio: 'WAP0005678', colaborador: 'Cicrano Lima', observacao: 'Entrega no balcão.' }),
  movLista(3, { tipo: 'transferencia', data: '2026-12-02', created_at: '2026-12-02T08:40:00.000Z', patrimonio: 'WAP0009012', colaborador: null, filial_nome: 'Filial Teste', autor_nome: 'Beltrana Souza' }),
]

const DIAGNOSTICO: Diagnostico = {
  commit: 'abc1234',
  branch: 'main',
  mensagemCommit: 'feat: exemplo',
  ambiente: 'production',
  refSupabase: 'abcd…wxyz',
  migracaoNoBanco: '0240_exemplo',
  migracaoNoRepo: '0240_exemplo',
  empresaNome: EMPRESA_NOME,
  contagens: [
    { tabela: 'ativos', linhas: 1234, doSistema: false },
    { tabela: 'movimentacoes', linhas: 5678, doSistema: false },
    { tabela: 'lancamentos_item', linhas: 910, doSistema: false },
    { tabela: 'termos_gerados', linhas: 120, doSistema: false },
    { tabela: 'pendencias_item', linhas: 34, doSistema: false },
    { tabela: 'relatorios_gerados', linhas: 12, doSistema: false },
    { tabela: 'profiles', linhas: 48, doSistema: true },
    { tabela: 'eventos_admin', linhas: 301, doSistema: false },
  ],
}

// F70C — o "depois": a conta do suporte do sistema (fictícia) e o que ela deixa no "Quem fez"
const SUPORTE_NOME = 'Suporte Ficticio'
const SUPORTE_ROTULADO = `${SUPORTE_NOME} ${ROTULO_SUPORTE_DO_SISTEMA}`
const EVENTOS_DEPOIS: EventoAdminLinha[] = [
  { id: 'e0000000-0000-4000-8000-000000000011', quando: '2026-12-09T09:00:00.000Z', acao: 'dominio_acrescentado', alvo: '@alfa.example', detalhe: { dominio: '@alfa.example' }, autorNome: SUPORTE_ROTULADO },
  { id: 'e0000000-0000-4000-8000-000000000012', quando: '2026-12-08T17:20:00.000Z', acao: 'usuario_tirado', alvo: 'cicrano@exemplo.test', detalhe: null, autorNome: 'Fulano de Tal' },
  ...EVENTOS,
]
const CONTAS_PLATAFORMA: ContaDaPlataforma[] = [
  { id: '30000000-0000-4000-8000-000000000001', nome: SUPORTE_NOME, email: 'suporte@exemplo.test', ultimoAcesso: '2026-12-09T08:45:00.000Z', banido: false, desde: '2026-11-28T12:00:00.000Z' },
]
/** A 14ª, do diagnóstico (fora do alarme): a contagem fictícia de 1, sem amostra. */
const DIAGNOSTICO_RODADO: Checagem[] = CHECAGENS_DE_DIAGNOSTICO.map((c) => ({ ...c, achados: 1, amostra: [], erro: null }))

/** As checagens do catálogo REAL, todas com 0 achado menos a de "arquivo de termo órfão" (3, a exceção conhecida). */
const CHECAGENS_RODADAS: Checagem[] = CHECAGENS.map((c) => {
  const achou = c.chave === 'arquivo_termo_orfao'
  return { ...c, achados: achou ? 3 : 0, amostra: achou ? ['termos/exemplo-0001.docx', 'termos/exemplo-0002.docx', 'termos/exemplo-0003.docx'] : [], erro: null }
})

// ---------------------------------------------------------------------------
// As cenas — ponto de extensão: acrescente aqui as do "depois"
// ---------------------------------------------------------------------------

type Cena = {
  quadro: string
  rotulo: string
  /** Classe do `<section data-quadro>`: o respiro de quem é um trecho de página. */
  secao?: string
  render: (ctx: Ctx) => React.ReactNode
  /** A cena existe nesta rodada? (padrão: sim) */
  vale?: (ctx: Ctx) => boolean
}

const PAD = 'p-4 md:p-6'

const CENAS: Cena[] = [
  {
    quadro: 'usuarios-lista',
    rotulo: 'Administração › Usuários, aba Usuários: abas + UsuariosTabela (admin ativa, desativada, desativada com login liberado por outra empresa)',
    secao: `${PAD} space-y-4`,
    render: () => (
      <>
        <AbasUsuarios aba="usuarios" />
        <UsuariosTabela usuarios={USUARIOS} filiais={FILIAIS} euId={EU} euPapel="admin" empresaId={EMPRESA_ID} empresaNome={EMPRESA_NOME} dominios={DOMINIOS} />
      </>
    ),
  },
  {
    quadro: 'usuarios-auditoria',
    rotulo: 'Administração › Usuários, aba Auditoria: abas + AuditoriaTabela (3 eventos)',
    secao: `${PAD} space-y-4`,
    render: () => (
      <>
        <AbasUsuarios aba="auditoria" />
        <AuditoriaTabela linhas={EVENTOS} filiais={FILIAIS} />
      </>
    ),
  },
  {
    quadro: 'linha-do-tempo',
    rotulo: 'LinhaDoTempo do ativo: duas movimentações e duas anotações (autores Fulano de Tal e Beltrana Souza)',
    secao: PAD,
    render: () => <LinhaDoTempo movimentacoes={MOVS_TIMELINE} anotacoes={ANOTACOES} motivos={{ novo_colaborador: 'Novo colaborador', desligamento: 'Desligamento' }} rotulosTipo={{}} />,
  },
  {
    quadro: 'movimentacoes-lista',
    rotulo: 'ListaMovimentacoes: 3 linhas, coluna Operador (visível a partir de 1280px)',
    secao: PAD,
    render: () => <ListaMovimentacoes rows={MOVS_LISTA} temFiltro={false} />,
  },
  {
    quadro: 'convite-dialog',
    rotulo: 'ConvidarUsuarioDialog ABERTO (dublê do diálogo): texto dos domínios e placeholder do e-mail',
    secao: `${PAD} flex justify-center`,
    render: () => {
      const Convidar = ConvidarAberto as typeof ConvidarTipo
      return <Convidar filiais={FILIAIS} empresaId={EMPRESA_ID} dominios={DOMINIOS} />
    },
  },
  {
    quadro: 'dev-painel',
    rotulo: '/dev (recorte): cards Diagnóstico e Integridade (do sistema) com as checagens já rodadas',
    secao: `${PAD} space-y-4`,
    render: () => {
      const Integridade = IntegridadeRodada as typeof IntegridadeTipo
      return (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Diagnóstico</CardTitle>
              <CardDescription>Qual versão está no ar, contra qual banco, e o tamanho de cada tabela.</CardDescription>
            </CardHeader>
            <CardContent>
              <DiagnosticoPainel diagnostico={DIAGNOSTICO} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Integridade (do sistema)</CardTitle>
              <CardDescription>Varreduras de leitura atrás de estados que não deveriam existir no banco.</CardDescription>
            </CardHeader>
            <CardContent>
              <Integridade catalogo={CHECAGENS} />
            </CardContent>
          </Card>
        </>
      )
    },
    vale: (ctx) => ctx.rodada === 'antes',
  },
  // ------------------------------------------------------------------- o "depois" da F70C
  {
    quadro: 'dev-painel',
    rotulo: '/dev (recorte): Diagnóstico, Integridade (do sistema) com a 14ª "fora do alarme", e o card novo "Contas do suporte do sistema"',
    secao: `${PAD} space-y-4`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => {
      const Integridade = IntegridadeRodada as typeof IntegridadeTipo
      return (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Diagnóstico</CardTitle>
              <CardDescription>Qual versão está no ar, contra qual banco, e o tamanho de cada tabela.</CardDescription>
            </CardHeader>
            <CardContent>
              <DiagnosticoPainel diagnostico={DIAGNOSTICO} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Integridade (do sistema)</CardTitle>
              <CardDescription>Varreduras de leitura atrás de estados que não deveriam existir no banco.</CardDescription>
            </CardHeader>
            <CardContent>
              <Integridade catalogo={CHECAGENS} diagnostico={CHECAGENS_DE_DIAGNOSTICO} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Contas do suporte do sistema</CardTitle>
              <CardDescription>
                Quem tem o acesso do suporte do sistema — o que entra em todas as empresas e aparece como
                &quot;(suporte do sistema)&quot; no &quot;Quem fez&quot;.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ContasDaPlataforma resultado={{ ok: true, contas: CONTAS_PLATAFORMA }} />
            </CardContent>
          </Card>
        </>
      )
    },
  },
  {
    quadro: 'usuarios-dominios-admin',
    rotulo: 'Administração › Usuários, aba Domínios, vista pelo ADMINISTRADOR da Alfa: a lista, sem campo nem "Retirar"',
    secao: `${PAD} space-y-4`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => (
      <>
        <AbasUsuarios aba="dominios" />
        <DominiosDaEmpresa dominios={DOMINIOS} empresaId={EMPRESA_ID} podeGerir={false} />
      </>
    ),
  },
  {
    quadro: 'usuarios-dominios-plataforma',
    rotulo: 'Administração › Usuários, aba Domínios, vista pelo SUPORTE DO SISTEMA: "Novo domínio" + "Acrescentar" e "Retirar" por linha',
    secao: `${PAD} space-y-4`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => (
      <>
        <AbasUsuarios aba="dominios" />
        <DominiosDaEmpresa dominios={['@alfa.example', '@filial.alfa.example']} empresaId={EMPRESA_ID} podeGerir />
      </>
    ),
  },
  {
    quadro: 'usuarios-dominios-vazio',
    rotulo: 'Aba Domínios de uma empresa sem domínio aceito (o estado vazio)',
    secao: `${PAD} space-y-4`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => (
      <>
        <AbasUsuarios aba="dominios" />
        <DominiosDaEmpresa dominios={[]} empresaId={EMPRESA_ID} podeGerir={false} />
      </>
    ),
  },
  {
    quadro: 'convite-dialog-sem-dominio',
    rotulo: 'ConvidarUsuarioDialog ABERTO numa empresa sem domínio aceito: a frase da empresa, o botão preso',
    secao: `${PAD} flex justify-center`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => {
      const Convidar = ConvidarAberto as typeof ConvidarTipo
      return <Convidar filiais={FILIAIS} empresaId={EMPRESA_ID} dominios={[]} />
    },
  },
  {
    quadro: 'tirar-dialog',
    rotulo: '"Tirar da empresa" — a confirmação aberta (Cancelar com o foco, a ação destrutiva à direita)',
    secao: `${PAD} flex justify-center`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => {
      const Tirar = TirarAberto as typeof TirarTipo
      return <Tirar usuarioId="20000000-0000-4000-8000-000000000003" empresaId={EMPRESA_ID} nome="Cicrano Lima" />
    },
  },
  {
    quadro: 'quem-fez-suporte',
    rotulo: '"Quem fez" com a conta do suporte do sistema: a trilha (autor rotulado, verbos novos) e a lista de movimentações',
    secao: `${PAD} space-y-4`,
    vale: (ctx) => ctx.rodada === 'depois',
    render: () => (
      <>
        <AbasUsuarios aba="auditoria" />
        <AuditoriaTabela linhas={EVENTOS_DEPOIS} filiais={FILIAIS} />
        <ListaMovimentacoes
          rows={[movLista(4, { tipo: 'saida', data: '2026-12-09', created_at: '2026-12-09T10:00:00.000Z', autor_nome: SUPORTE_ROTULADO }), ...MOVS_LISTA]}
          temFiltro={false}
        />
      </>
    ),
  },
]

function Ambiente({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterContext.Provider value={ROTEADOR}>
      <PathnameContext.Provider value="/admin/usuarios">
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

function corpoDa(cena: Cena, ctx: Ctx): string {
  return renderToStaticMarkup(
    <Ambiente>
      <section data-quadro={cena.quadro} data-rotulo={cena.rotulo} className={cena.secao}>
        {cena.render(ctx)}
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
<title>F70C · ${titulo} · ${tema}</title>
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

function limparGerados() {
  for (const g of GERADOS) if (existsSync(g)) unlinkSync(g)
}

async function main() {
  mkdirSync(SAIDA, { recursive: true })
  ConvidarAberto = (
    await copiaForcada<{ ConvidarUsuarioDialog: typeof ConvidarTipo }>('src/components/admin/convidar-usuario-dialog.tsx', '.f70c-convite.gerado.tsx', [
      ['const [aberto, setAberto] = useState(false)', 'const [aberto, setAberto] = useState(true)'],
    ])
  ).ConvidarUsuarioDialog
  IntegridadeRodada = (
    await copiaForcada<{ IntegridadePainel: typeof IntegridadeTipo }>('src/components/dev/integridade-painel.tsx', '.f70c-integridade.gerado.tsx', [
      ['const [checagens, setChecagens] = useState<Checagem[] | null>(null)', 'const [checagens, setChecagens] = useState<Checagem[] | null>((globalThis as { __F70C_CHECAGENS?: Checagem[] }).__F70C_CHECAGENS ?? null)'],
    ])
  ).IntegridadePainel
  ;(globalThis as { __F70C_CHECAGENS?: Checagem[] }).__F70C_CHECAGENS = CHECAGENS_RODADAS
  if (RODADA === 'depois') {
    // o painel de integridade já rodado TAMBÉM no diagnóstico (a 14ª, fora do alarme) — a troca só existe no código novo
    IntegridadeRodada = (
      await copiaForcada<{ IntegridadePainel: typeof IntegridadeTipo }>('src/components/dev/integridade-painel.tsx', '.f70c-integridade.gerado.tsx', [
        ['const [checagens, setChecagens] = useState<Checagem[] | null>(null)', 'const [checagens, setChecagens] = useState<Checagem[] | null>((globalThis as { __F70C_CHECAGENS?: Checagem[] }).__F70C_CHECAGENS ?? null)'],
        ['const [doDiagnostico, setDoDiagnostico] = useState<Checagem[] | null>(null)', 'const [doDiagnostico, setDoDiagnostico] = useState<Checagem[] | null>((globalThis as { __F70C_DIAGNOSTICO?: Checagem[] }).__F70C_DIAGNOSTICO ?? null)'],
      ])
    ).IntegridadePainel
    ;(globalThis as { __F70C_DIAGNOSTICO?: Checagem[] }).__F70C_DIAGNOSTICO = DIAGNOSTICO_RODADO
    TirarAberto = (
      await copiaForcada<{ TirarDaEmpresa: typeof TirarTipo }>('src/components/admin/usuarios/tirar-da-empresa.tsx', '.f70c-tirar.gerado.tsx', [
        ['const [aberto, setAberto] = useState(false)', 'const [aberto, setAberto] = useState(true)'],
      ])
    ).TirarDaEmpresa
  }

  const css = await compilarCss()
  const { chromium } = await import('playwright')
  const navegador = await chromium.launch({ args: FLAGS }).catch(() => chromium.launch({ channel: 'chrome', args: FLAGS }))
  const medidas: MedidaFoto[] = []
  const ctx: Ctx = { rodada: RODADA }
  try {
    for (const cena of CENAS.filter((c) => CENAS_PEDIDAS.includes(c.quadro) && (c.vale?.(ctx) ?? true))) {
      const corpo = corpoDa(cena, ctx)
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
          medidas.push({ vitrine: cena.quadro, tema, largura: tamanho.width, altura: tamanho.height, scrollWidth: info.scrollWidth, clientWidth: info.clientWidth, rolaHorizontal: info.scrollWidth > info.clientWidth, quadros: info.quadros })
          console.log(`  ${png}  ${JSON.stringify(info.quadros[cena.quadro])}`)
          await contexto.close()
        }
      }
    }
  } finally {
    await navegador.close()
    limparGerados()
  }
  writeFileSync(join(SAIDA, 'medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  console.log(`  medidas.json (${medidas.length} fotos)`)
}

main().catch((erro) => {
  console.error(erro)
  limparGerados()
  process.exit(1)
})
