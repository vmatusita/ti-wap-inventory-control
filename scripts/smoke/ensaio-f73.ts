#!/usr/bin/env -S npx tsx
// O ROTEIRO DA REDE DO PILOTO NO ENSAIO (F73 · Frente E · PLAN-F73 §7, D8/D16/D17) — escrito, nunca executado por quem o
// escreveu. Opera uma EMPRESA DE PROVA fictícia pelos MESMOS RPCs e módulos puros que o app usa — sem `next dev`, sem
// navegador. A empresa nasce (e é removida) pela plataforma, por SQL, fora daqui (D17).
//
//   npx tsx scripts/smoke/ensaio-f73.ts <sub> --empresa=<slug> [...]
//
//   contas --dominio=<dom> [--gravar-secret-canario]   as três contas fictícias (admin, operador, canário)
//   vincular                                           operador e canário, com a SESSÃO do admin (`vincular_conta`)
//   operar                                             import de startup, compra, movimentação, relatório; contagens
//   termo-fixture                                      sobe o `.docx` do repositório para a linha fictícia de `termos_gerados`
//   snapshot --motivo=semanal|sob_demanda [--pedido-arquivo=<arquivo com o id do pedido>]
//   movimentar                                         uma movimentação nova com a sessão do operador
//   inventario --inventario=<arquivo>                  grava (FORA do repositório) o que `pos-remocao` vai conferir
//   pos-remocao --inventario=<arquivo>                 zero linha, zero objeto; bane e apaga as três contas; apaga o secret
//
// REGRAS DE SAÍDA: só contagens, ✓/✗ e md5 — nunca id, e-mail completo (no máximo o local-part), senha, nome, patrimônio ou
// caminho com uuid. Código de saída ≠ 0 em qualquer falha. A guarda de ensaio (ref de ensaio + `rotulo_de_ambiente()`)
// roda ANTES de qualquer outra chamada de rede. A empresa de ORIGEM (a de `created_at` mais antigo) é recusada em TODO
// subcomando — a prova nunca opera a empresa real.
//
// ONDE DIVERGE DO APP (a lista com o porquê está no relatório de entrega e nos comentários `DIVERGÊNCIA:` abaixo): o app
// roda em Server Actions (`'use server'`, `cookies()`, `server-only`), que um processo `tsx` não alcança; aqui os módulos
// PUROS são reusados por import (o motor do import, o caminho do backup, o snapshot, as remoções de Storage) e o resto
// é a mesma RPC com a sessão da persona, no molde de `fixtures-passe2.ts`.

import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { inspect } from 'node:util'
import { join, relative, resolve, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { loadEnvLocal } from '../env-guard'
import { guardaEnsaio } from './guarda-ensaio'
import { CENSO_DA_EMPRESA } from '../../src/lib/empresa/censo'

/**
 * As tabelas do censo que o SERVICE ROLE lê. `sessoes_visualizador` é deny-all SEM grant nem para o service role (F68) — a
 * única fora do snapshot (`noSnapshot: false`); o zero dela depois da remoção é conferido pelo SQL do dono (o relatório o diz).
 */
const CENSO_LEGIVEL = CENSO_DA_EMPRESA.filter((t) => t.noSnapshot)
import { BAN_INDEFINIDO } from '../../src/lib/auth/conta-compartilhada'
import { rodarRotinaSemanal } from '../../src/lib/empresa/rotina-semanal'

// Mesmo motivo de `persona.ts`/`fixtures-passe2.ts`: a sessão e o client administrativo são DELIBERADAMENTE `any`.
type Sessao = any // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------------------------------------------------------------------------
// 1. A parte PURA (testada em `ensaio-f73.test.mts`, sem rede)
// ---------------------------------------------------------------------------

export const SUBCOMANDOS = [
  'contas',
  'vincular',
  'operar',
  'termo-fixture',
  'snapshot',
  'movimentar',
  'pos-remocao',
  'inventario',
  'plataforma',
  'semanal',
] as const
export type Subcomando = (typeof SUBCOMANDOS)[number]

export type Argumentos = {
  sub: Subcomando
  empresa: string
  dominio?: string
  gravarSecretCanario: boolean
  motivo?: 'semanal' | 'sob_demanda'
  pedidoArquivo?: string
  inventario?: string
  acao?: 'criar' | 'apagar'
}

export const NOME_DO_SECRET = 'SMOKE_CANARIO_ENSAIO'

/** Os rótulos fixos das três contas (o local-part do e-mail). */
export const CONTAS = {
  admin: 'admin.f73',
  operador: 'operador.f73',
  canario: 'canario.f73',
} as const

/**
 * A conta da FIXTURE da plataforma (decisão exec-1 da ata da F73): o ensaio não tem plataforma (decisão 10 da F69B), e
 * conceder plataforma é só por migration. As RPCs da plataforma rodam pelo SQL do MCP numa transação que concede esta conta
 * em `plataforma_admins`, chama a RPC com as claims dela e a retira ANTES do fim (o molde da fixture desfeita da F70C). A
 * conta nasce SEM senha e BANIDA (nunca faz login; nenhum e-mail sai), sem membership (o gatilho da 0230 recusaria), e é
 * apagada no fim da prova. Nasce no domínio que o ensaio já aceita: o da Alfa só existe depois do nascimento.
 */
export const CONTA_DA_PLATAFORMA = 'plataforma.f73'
export type RotuloDeConta = keyof typeof CONTAS

function valorDe(argv: readonly string[], nome: string): string | undefined {
  const prefixo = `--${nome}=`
  const achado = argv.find((a) => a.startsWith(prefixo))
  return achado === undefined ? undefined : achado.slice(prefixo.length)
}

/** A guarda de argumentos: subcomando conhecido, `--empresa` obrigatório, e o que cada subcomando exige. LANÇA. */
export function lerArgumentos(argv: readonly string[]): Argumentos {
  const [sub, ...resto] = argv
  if (!sub || !(SUBCOMANDOS as readonly string[]).includes(sub)) {
    throw new Error(`Subcomando desconhecido. Use um de: ${SUBCOMANDOS.join(', ')}.`)
  }
  const conhecidas = ['empresa', 'dominio', 'motivo', 'pedido-arquivo', 'inventario', 'acao']
  for (const a of resto) {
    if (a === '--gravar-secret-canario') continue
    const m = /^--([a-z-]+)=/.exec(a)
    if (!m || !conhecidas.includes(m[1])) throw new Error(`Argumento desconhecido: ${m ? `--${m[1]}` : 'fora da forma --nome=valor'}.`)
  }
  if (sub === 'semanal') {
    // O caminho semanal roda para TODAS as empresas (é a rotina agendada): não escolhe empresa.
    if (resto.length) throw new Error('semanal não recebe argumento: roda a rotina para todas as empresas do ensaio.')
    return { sub: 'semanal', empresa: '', gravarSecretCanario: false }
  }
  if (sub === 'plataforma') {
    const acao = valorDe(resto, 'acao')
    if (acao !== 'criar' && acao !== 'apagar') throw new Error('plataforma exige --acao=criar|apagar.')
    if (valorDe(resto, 'empresa') !== undefined) throw new Error('plataforma não opera empresa: sem --empresa.')
    const dom = valorDe(resto, 'dominio')
    if (acao === 'criar' && (!dom || !/^@?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(dom))) throw new Error('plataforma --acao=criar exige --dominio=<dominio>.')
    if (acao === 'apagar' && dom !== undefined) throw new Error('--dominio só vale para --acao=criar.')
    for (const n of ['motivo', 'pedido-arquivo', 'inventario']) if (valorDe(resto, n) !== undefined) throw new Error(`--${n} não vale para plataforma.`)
    if (resto.includes('--gravar-secret-canario')) throw new Error('--gravar-secret-canario só vale para `contas`.')
    return { sub: 'plataforma', empresa: '', acao, dominio: dom?.replace(/^@/, ''), gravarSecretCanario: false }
  }
  if (valorDe(resto, 'acao') !== undefined) throw new Error('--acao só vale para `plataforma`.')
  const empresa = valorDe(resto, 'empresa')
  if (!empresa || !/^[a-z0-9][a-z0-9-]*$/.test(empresa)) {
    throw new Error('--empresa=<slug> é obrigatório (minúsculas, dígitos e hífen).')
  }
  const a: Argumentos = {
    sub: sub as Subcomando,
    empresa,
    gravarSecretCanario: resto.includes('--gravar-secret-canario'),
  }
  const dominio = valorDe(resto, 'dominio')
  const motivo = valorDe(resto, 'motivo')
  const pedido = valorDe(resto, 'pedido-arquivo')
  const inventario = valorDe(resto, 'inventario')
  if (a.sub === 'contas') {
    if (!dominio || !/^@?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(dominio)) throw new Error('contas exige --dominio=<dominio>.')
    a.dominio = dominio.replace(/^@/, '')
  } else if (dominio !== undefined) throw new Error('--dominio só vale para `contas`.')
  if (a.gravarSecretCanario && a.sub !== 'contas') throw new Error('--gravar-secret-canario só vale para `contas`.')
  if (a.sub === 'snapshot') {
    if (motivo !== 'semanal' && motivo !== 'sob_demanda') throw new Error('snapshot exige --motivo=semanal|sob_demanda.')
    a.motivo = motivo
    if (motivo === 'sob_demanda' && !pedido) throw new Error('snapshot sob_demanda exige --pedido-arquivo=<arquivo com o id do pedido>.')
    if (motivo === 'semanal' && pedido) throw new Error('o snapshot semanal não tem pedido.')
    if (pedido) a.pedidoArquivo = pedido
  } else if (motivo !== undefined || pedido !== undefined) throw new Error('--motivo e --pedido-arquivo só valem para `snapshot`.')
  if (a.sub === 'inventario' || a.sub === 'pos-remocao') {
    if (!inventario) throw new Error(`${a.sub} exige --inventario=<arquivo>.`)
    a.inventario = inventario
  } else if (inventario !== undefined) throw new Error('--inventario só vale para `inventario` e `pos-remocao`.')
  return a
}

export type LinhaDeEmpresa = { id: string; slug: string; created_at: string }

/** A empresa de ORIGEM: a de `created_at` mais antigo (o id desempata, para a escolha ser total). */
export function empresaDeOrigem(empresas: readonly LinhaDeEmpresa[]): LinhaDeEmpresa | null {
  let origem: LinhaDeEmpresa | null = null
  for (const e of empresas) {
    if (
      origem === null ||
      Date.parse(e.created_at) < Date.parse(origem.created_at) ||
      (Date.parse(e.created_at) === Date.parse(origem.created_at) && e.id < origem.id)
    ) {
      origem = e
    }
  }
  return origem
}

/** LANÇA se o alvo (pelo slug ou pelo id) é a empresa de ORIGEM — nenhum subcomando opera a empresa real. */
export function exigirNaoOrigem(empresas: readonly LinhaDeEmpresa[], alvo: { slug?: string; id?: string }): void {
  const origem = empresaDeOrigem(empresas)
  if (origem && ((alvo.slug !== undefined && origem.slug === alvo.slug) || (alvo.id !== undefined && origem.id === alvo.id))) {
    throw new Error('Recusado: esta é a empresa de ORIGEM (a mais antiga). A prova só opera a empresa de prova.')
  }
}

/** O valor do secret do canário: `[{"email":…,"senha":…}]` — só a conta canário. */
export function montarJsonDoSecret(email: string, senha: string): string {
  return JSON.stringify([{ email, senha }])
}

export const CABECALHO_PADRAO20 = [
  'site', 'marca', 'tipo', 'modelo', 'fornecedor', 'service tag', 'patrimonio',
  'memoria', 'armazenamento', 'processador', 'hostname', 'data de entrega',
  'status', 'situacao', 'data de inclusao', 'colaborador', 'termo de ativos',
  'observacao', 'grade', 'glpi',
] as const

const COLABORADORES_FICTICIOS = ['Fulano Alfa', 'Beltrana Alfa', 'Ciclano Alfa', 'Deltrana Alfa'] as const

function celula(v: string): string {
  return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}
const linhaCsv = (v: readonly string[]) => v.map(celula).join(';')

/** O patrimônio da régua da empresa: a sigla + os dígitos (zeros à esquerda até a régua). */
export function patrimonioDaRegua(sigla: string, digitos: number, numero: number): string {
  const s = String(numero)
  if (s.length > digitos) throw new Error('patrimônio fictício maior que a régua da empresa.')
  return `${sigla}${s.padStart(digitos, '0')}`
}

/**
 * O CSV FICTÍCIO do import de startup (layout de 20 colunas) — metade em `Estoque`, metade em `Saída` com colaborador
 * fictício. `site` é o NOME da filial (a unidade que o vocabulário da empresa conhece). Nenhum dado real.
 */
export function gerarCsvAlfa(p: {
  siteNome: string
  sigla: string
  digitos: number
  quantidade: number
  nonce: string
  hoje: string
}): { csv: string; patrimonios: string[]; serviceTags: string[]; colaboradores: string[] } {
  if (p.quantidade < 2 || p.quantidade > 10) throw new Error('a planilha de prova tem de 2 a 10 ativos.')
  const patrimonios: string[] = []
  const serviceTags: string[] = []
  const colaboradores: string[] = []
  const corpo = Array.from({ length: p.quantidade }, (_, i) => {
    const patrimonio = patrimonioDaRegua(p.sigla, p.digitos, 1234 + i)
    const serviceTag = `ALFA-SN-${String(i + 1).padStart(4, '0')}`
    const saida = i % 2 === 1
    const colaborador = saida ? COLABORADORES_FICTICIOS[(i >> 1) % COLABORADORES_FICTICIOS.length] : ''
    patrimonios.push(patrimonio)
    serviceTags.push(serviceTag)
    if (colaborador) colaboradores.push(colaborador)
    const v: Record<(typeof CABECALHO_PADRAO20)[number], string> = {
      site: p.siteNome,
      marca: 'Marca Fictícia',
      tipo: 'Notebook',
      modelo: 'Modelo Alfa',
      fornecedor: '',
      'service tag': serviceTag,
      patrimonio,
      memoria: '8GB',
      armazenamento: '256GB SSD',
      processador: 'i5',
      hostname: `NB-ALFA-${String(i + 1).padStart(4, '0')}`,
      'data de entrega': '',
      status: '',
      situacao: saida ? 'Saída' : 'Estoque',
      'data de inclusao': p.hoje,
      colaborador,
      'termo de ativos': '',
      observacao: `Prova F73 (fictício) · nonce=${p.nonce} · linha=${i}`,
      grade: '',
      glpi: '',
    }
    return linhaCsv(CABECALHO_PADRAO20.map((c) => v[c]))
  })
  return { csv: [linhaCsv(CABECALHO_PADRAO20), ...corpo].join('\n') + '\n', patrimonios, serviceTags, colaboradores }
}

// ---------------------------------------------------------------------------
// 2. Infraestrutura (a partir daqui: rede)
// ---------------------------------------------------------------------------

const SEGREDOS: string[] = []
function registrarSegredo(v: string | undefined): void {
  if (typeof v === 'string' && v.length >= 4 && !SEGREDOS.includes(v)) SEGREDOS.push(v)
}
function mascarar(t: string): string {
  let r = t
  for (const s of SEGREDOS) r = r.split(s).join('***')
  return r
}
function armarMascara(): void {
  for (const metodo of ['log', 'error', 'warn', 'info', 'debug'] as const) {
    const original = console[metodo].bind(console)
    console[metodo] = (...args: unknown[]) => original(...args.map((a) => mascarar(typeof a === 'string' ? a : inspect(a, { depth: 4 }))))
  }
}

let houveFalha = false
function marcar(ok: boolean, passo: string, detalhe = ''): void {
  if (!ok) houveFalha = true
  console.log(`  [${ok ? '✓' : '✗'}] ${passo}${detalhe ? ` — ${detalhe}` : ''}`)
}
function abortar(motivo: string): never {
  throw new Error(`✋ ${motivo}`)
}

type Contexto = {
  url: string
  anonKey: string
  chaveServico: string
  admin: Sessao
  empresas: LinhaDeEmpresa[]
}

type EmpresaDaProva = { id: string; slug: string; nome: string; sigla: string; digitos: number }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

async function abrirContexto(): Promise<Contexto> {
  loadEnvLocal()
  registrarSegredo(process.env.SUPABASE_SERVICE_ROLE_KEY)
  const { url, ref, db } = await guardaEnsaio(process.env as Record<string, string | undefined>)
  console.log(`Ensaio confirmado: ref ${ref}`)
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const chaveServico = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!anonKey || !chaveServico) abortar('chaves do ensaio ausentes no ambiente.')
  registrarSegredo(anonKey)
  const { data, error } = await db.from('empresas').select('id, slug, created_at')
  if (error) abortar(`não consegui ler as empresas: ${error.message}`)
  return { url, anonKey, chaveServico, admin: db, empresas: (data ?? []) as LinhaDeEmpresa[] }
}

async function resolverEmpresa(c: Contexto, slug: string): Promise<EmpresaDaProva> {
  exigirNaoOrigem(c.empresas, { slug })
  const { data, error } = await c.admin.from('empresas').select('id, slug, nome, sigla, patrimonio_digitos').eq('slug', slug).maybeSingle()
  if (error) abortar(`não consegui ler a empresa: ${error.message}`)
  if (!data) abortar('empresa não encontrada pelo slug.')
  if (!UUID.test(data.id)) abortar('id de empresa fora da forma esperada.')
  return { id: data.id, slug: data.slug, nome: data.nome, sigla: data.sigla, digitos: Number(data.patrimonio_digitos) }
}

function emailDe(rotulo: RotuloDeConta, dominio: string): string {
  return `${CONTAS[rotulo]}@${dominio}`
}

/** O domínio da empresa (o aceito pelo gatilho `handle_new_user`), lido de `empresa_dominios`. */
async function dominioDaEmpresa(c: Contexto, emp: EmpresaDaProva): Promise<string> {
  const { data, error } = await c.admin.from('empresa_dominios').select('dominio').eq('empresa_id', emp.id)
  if (error) abortar(`não consegui ler o domínio da empresa: ${error.message}`)
  const doms = ((data ?? []) as { dominio: string }[]).map((d) => d.dominio.replace(/^@/, ''))
  if (doms.length !== 1) abortar(`a empresa de prova devia ter 1 domínio (tem ${doms.length}).`)
  return doms[0]
}

/**
 * Acha a conta no Auth pelo e-mail SEM `listUsers()` (quebrado no ensaio por uma conta com token NULL — ver
 * `persona.ts`): o endpoint admin com `filter`, e o e-mail exato conferido.
 */
async function acharContaPorEmail(c: Contexto, email: string): Promise<string | undefined> {
  const endpoint = new URL('/auth/v1/admin/users', c.url)
  endpoint.searchParams.set('filter', email)
  endpoint.searchParams.set('per_page', '50')
  const r = await fetch(endpoint, { headers: { apikey: c.chaveServico, Authorization: `Bearer ${c.chaveServico}` } })
  if (!r.ok) abortar(`busca no Auth recusada (HTTP ${r.status}).`)
  const j = (await r.json()) as { users?: { id: string; email?: string }[] }
  return (j.users ?? []).find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id
}

const novaSenha = () => randomBytes(24).toString('base64url')

/** Senha NOVA por execução (só em memória) + login pela chave anon — a sessão de quem clica. */
async function sessaoDe(c: Contexto, emp: EmpresaDaProva, rotulo: RotuloDeConta): Promise<{ s: Sessao; uid: string }> {
  const email = emailDe(rotulo, await dominioDaEmpresa(c, emp))
  const id = await acharContaPorEmail(c, email)
  if (!id) abortar(`a conta ${CONTAS[rotulo]} não existe — rode \`contas\`.`)
  const senha = novaSenha()
  registrarSegredo(senha)
  const up = await c.admin.auth.admin.updateUserById(id, { password: senha })
  if (up.error) abortar(`não consegui trocar a senha de ${CONTAS[rotulo]}: ${up.error.message}`)
  const s = createClient(c.url, c.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await s.auth.signInWithPassword({ email, password: senha })
  if (error) abortar(`login de ${CONTAS[rotulo]} falhou: ${error.message}`)
  return { s, uid: id }
}

async function contarDaEmpresa(admin: Sessao, tabela: string, empresaId: string): Promise<number> {
  const coluna = tabela === 'empresas' ? 'id' : 'empresa_id'
  const { count, error } = await admin.from(tabela).select('*', { count: 'exact', head: true }).eq(coluna, empresaId)
  if (error) abortar(`contagem de ${tabela} falhou: ${error.message}`)
  return count ?? 0
}

async function censoContagens(admin: Sessao, empresaId: string): Promise<Record<string, number>> {
  const r: Record<string, number> = {}
  for (const t of CENSO_LEGIVEL) r[t.tabela] = await contarDaEmpresa(admin, t.tabela, empresaId)
  return r
}

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

function hojeIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function hojeBr(): string {
  const [a, m, d] = hojeIso().split('-')
  return `${d}/${m}/${a}`
}
function addDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function filiaisDaEmpresa(admin: Sessao, empresaId: string): Promise<{ id: number; nome: string; slug: string; ativo: boolean }[]> {
  const { data, error } = await admin.from('filiais').select('id, nome, slug, ativo').eq('empresa_id', empresaId).order('id')
  if (error) abortar(`não consegui ler as filiais: ${error.message}`)
  return data ?? []
}

async function existeNoBucket(admin: Sessao, bucket: 'termos' | 'backups-import', caminho: string): Promise<boolean> {
  const { data, error } = await admin.storage.from(bucket).download(caminho)
  return !error && !!data
}

/** Todos os objetos sob um prefixo (as entradas-pasta têm `id` nulo). */
async function listarObjetos(admin: Sessao, bucket: 'backups-import', prefixo: string): Promise<string[]> {
  const achados: string[] = []
  const pilha = [prefixo.replace(/\/$/, '')]
  while (pilha.length) {
    const pasta = pilha.pop() as string
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.storage.from(bucket).list(pasta, { limit: 1000, offset })
      if (error) abortar(`listagem do Storage falhou: ${error.message}`)
      for (const o of data ?? []) {
        if (o.id === null) pilha.push(`${pasta}/${o.name}`)
        else achados.push(`${pasta}/${o.name}`)
      }
      if (!data || data.length < 1000) break
    }
  }
  return achados
}

// ---------------------------------------------------------------------------
// 3. Os subcomandos
// ---------------------------------------------------------------------------

async function subContas(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const dominios = await c.admin.from('empresa_dominios').select('dominio').eq('empresa_id', emp.id)
  const aceita = ((dominios.data ?? []) as { dominio: string }[]).some((d) => d.dominio.replace(/^@/, '') === a.dominio)
  marcar(aceita, 'o domínio informado é o da empresa de prova')
  if (!aceita) return
  let senhaDoCanario: string | undefined
  for (const rotulo of Object.keys(CONTAS) as RotuloDeConta[]) {
    const email = emailDe(rotulo, a.dominio as string)
    const senha = novaSenha()
    registrarSegredo(senha)
    let id = await acharContaPorEmail(c, email)
    const nova = !id
    if (!id) {
      const r = await c.admin.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { nome: 'Conta', sobrenome: 'Fictícia F73' },
      })
      if (r.error || !r.data?.user) abortar(`não consegui criar ${CONTAS[rotulo]}: ${r.error?.message ?? 'sem resposta'}`)
      id = r.data.user.id
    } else if (rotulo !== 'canario' || a.gravarSecretCanario) {
      // A senha do canário só troca com a flag: sem ela o secret guardado ficaria velho.
      const r = await c.admin.auth.admin.updateUserById(id, { password: senha })
      if (r.error) abortar(`não consegui trocar a senha de ${CONTAS[rotulo]}: ${r.error.message}`)
    }
    if (rotulo === 'canario' && (nova || a.gravarSecretCanario)) senhaDoCanario = senha
    const { count } = await c.admin.from('profiles').select('id', { count: 'exact', head: true }).eq('id', id)
    marcar(count === 1, `${CONTAS[rotulo]}: ${nova ? 'criada' : 'já existia'}`, count === 1 ? 'perfil nasceu' : 'SEM perfil (o domínio não é aceito pelo gatilho?)')
  }
  if (a.gravarSecretCanario) {
    if (!senhaDoCanario) abortar('sem senha do canário para gravar.')
    const valor = montarJsonDoSecret(emailDe('canario', a.dominio as string), senhaDoCanario)
    registrarSegredo(valor)
    // O valor vai pela ENTRADA PADRÃO — nunca por argumento, arquivo ou log.
    const r = spawnSync('gh', ['secret', 'set', NOME_DO_SECRET], { input: valor, encoding: 'utf8' })
    marcar(r.status === 0, `secret ${NOME_DO_SECRET} gravado`, r.status === 0 ? '1 conta' : `gh saiu com ${r.status ?? 'erro'}`)
  } else {
    console.log('  (sem --gravar-secret-canario: o secret e a senha do canário ficam como estavam)')
  }
}

async function subPlataforma(c: Contexto, a: Argumentos): Promise<void> {
  if (a.acao === 'criar') {
    const dominio = a.dominio as string
    const { data, error } = await c.admin.from('empresa_dominios').select('dominio')
    if (error) abortar(`não consegui ler os domínios: ${error.message}`)
    const aceito = ((data ?? []) as { dominio: string }[]).some((d) => d.dominio.replace(/^@/, '') === dominio)
    marcar(aceito, 'o domínio informado é aceito por uma empresa do ensaio')
    if (!aceito) return
    const email = `${CONTA_DA_PLATAFORMA}@${dominio}`
    let id = await acharContaPorEmail(c, email)
    const nova = !id
    if (!id) {
      // SEM senha: a conta nunca faz login. email_confirm: nenhum e-mail sai.
      const r = await c.admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nome: 'Plataforma', sobrenome: 'Fictícia F73' } })
      if (r.error || !r.data?.user) abortar(`não consegui criar ${CONTA_DA_PLATAFORMA}: ${r.error?.message ?? 'sem resposta'}`)
      id = r.data.user.id
    }
    const ban = await c.admin.auth.admin.updateUserById(id, { ban_duration: BAN_INDEFINIDO })
    marcar(!ban.error, `${CONTA_DA_PLATAFORMA}: ${nova ? 'criada' : 'já existia'}, sem senha e banida`, ban.error ? ban.error.message : '')
    const perfil = await c.admin.from('profiles').select('id', { count: 'exact', head: true }).eq('id', id)
    marcar(perfil.count === 1, `${CONTA_DA_PLATAFORMA}: perfil nasceu`)
    const vinc = await c.admin.from('membros').select('profile_id', { count: 'exact', head: true }).eq('profile_id', id)
    marcar(!vinc.error && (vinc.count ?? 0) === 0, `${CONTA_DA_PLATAFORMA}: sem membership`, vinc.error ? vinc.error.message : '')
    return
  }
  // apagar: acha pelo local-part em qualquer domínio aceito (a conta pode ter nascido em qualquer um).
  const { data, error } = await c.admin.from('empresa_dominios').select('dominio')
  if (error) abortar(`não consegui ler os domínios: ${error.message}`)
  let apagadas = 0
  for (const d of (data ?? []) as { dominio: string }[]) {
    const id = await acharContaPorEmail(c, `${CONTA_DA_PLATAFORMA}@${d.dominio.replace(/^@/, '')}`)
    if (!id) continue
    const del = await c.admin.auth.admin.deleteUser(id)
    marcar(!del.error, `${CONTA_DA_PLATAFORMA}: apagada`, del.error ? del.error.message : '')
    if (!del.error) apagadas++
  }
  marcar(true, `contas da fixture da plataforma apagadas: ${apagadas}`)
}

/** O CAMINHO SEMANAL (passo 6): o MESMO laço da rota agendada (`rotina-semanal.ts`), com o service role do ensaio. */
async function subSemanal(c: Contexto): Promise<void> {
  const falhas: string[] = []
  const r = await rodarRotinaSemanal(c.admin, (escopo, erro) => falhas.push(`${escopo}: ${erro instanceof Error ? erro.message : 'erro'}`))
  for (const x of falhas) console.log(`  · ${x}`)
  marcar(r.ok, 'rotina semanal (o laço da rota agendada)', `empresas ${r.empresas ?? '?'}, gerados ${r.gerados}, linhas ${r.linhas}, podados ${r.podados}, falhas ${r.falhas}`)
}

async function subVincular(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const filiais = await filiaisDaEmpresa(c.admin, emp.id)
  marcar(filiais.length >= 1, 'a empresa tem filial', `${filiais.length}`)
  const { s } = await sessaoDe(c, emp, 'admin')
  const dominio = await dominioDaEmpresa(c, emp)
  const plano: { rotulo: RotuloDeConta; papel: 'operador' | 'consulta'; filiais: number[] }[] = [
    { rotulo: 'operador', papel: 'operador', filiais: filiais.map((f) => f.id) },
    { rotulo: 'canario', papel: 'consulta', filiais: [] },
  ]
  for (const p of plano) {
    const alvo = await acharContaPorEmail(c, emailDe(p.rotulo, dominio))
    if (!alvo) abortar(`a conta ${CONTAS[p.rotulo]} não existe — rode \`contas\`.`)
    const { error } = await s.rpc('vincular_conta', { p_alvo: alvo, p_empresa: emp.id, p_filiais: p.filiais, p_papel: p.papel })
    marcar(!error, `${CONTAS[p.rotulo]} vinculado como ${p.papel}`, error ? error.message : '')
  }
  const { data, error } = await c.admin.from('membros').select('papel, ativo').eq('empresa_id', emp.id)
  if (error) abortar(`não consegui conferir os membros: ${error.message}`)
  const ativos = (data ?? []).filter((m: { ativo: boolean }) => m.ativo)
  const n = (p: string) => ativos.filter((m: { papel: string }) => m.papel === p).length
  marcar(n('admin') === 1 && n('operador') === 1 && n('consulta') === 1 && ativos.length === 3 && !ativos.some((m: { papel: string }) => m.papel === 'dev'),
    'membros ativos da empresa: 1 admin, 1 operador, 1 consulta (nenhum dev)', `admin ${n('admin')}, operador ${n('operador')}, consulta ${n('consulta')}, total ${ativos.length}`)
}

async function lerVocabulario(c: Contexto, emp: EmpresaDaProva) {
  // DIVERGÊNCIA: o app lê pela sessão em `lerVocabularioImport` (`src/lib/queries/vocabulario-import.ts`, `server-only`,
  // importar.ts:412-421); aqui são as MESMAS cinco leituras pelo client administrativo, e o mesmo `conferirVocabulario`.
  const { conferirVocabulario } = await import('../../src/lib/import/vocabulario')
  const { formatoPatrimonio } = await import('../../src/lib/patrimonio')
  const q = (t: string, cols: string) => c.admin.from(t).select(cols).eq('empresa_id', emp.id)
  const [fi, ap, ca, es, pr] = await Promise.all([
    q('filiais', 'id, nome, ativo'),
    q('unidades_apelidos', 'filial_id, apelido'),
    q('import_termos_categoria', 'termo, categoria, rotulo'),
    q('import_termos_estado', 'termo, estado, rotulo'),
    q('import_prefixos_patrimonio', 'prefixo'),
  ])
  for (const r of [fi, ap, ca, es, pr]) if (r.error) abortar(`leitura do vocabulário falhou: ${r.error.message}`)
  const voc = {
    filiais: (fi.data ?? []).map((f: { id: number; nome: string; ativo: boolean }) => ({ id: f.id, nome: f.nome, ativa: f.ativo })),
    apelidos: (ap.data ?? []).map((x: { filial_id: number; apelido: string }) => ({ filialId: x.filial_id, apelido: x.apelido })),
    categorias: ca.data ?? [],
    estados: es.data ?? [],
    prefixosPatrimonio: (pr.data ?? []).map((p: { prefixo: string }) => p.prefixo),
    formatoPatrimonio: formatoPatrimonio(emp.digitos, emp.sigla),
  }
  conferirVocabulario(voc)
  return voc
}

const CUSTO_ZERADO = {
  ativos: 0, movimentacoes: 0, anotacoes: 0, termos: 0,
  pendencias_item: 0, lancamentos_movimentacao: 0, lancamentos_pendencia: 0, ponteiros_substituto: 0,
}

async function importarStartup(c: Contexto, emp: EmpresaDaProva, adm: { s: Sessao; uid: string }, filial: { id: number; nome: string; slug: string }): Promise<void> {
  const { count: jaTem } = await c.admin.from('ativos').select('id', { count: 'exact', head: true }).eq('filial_id', filial.id)
  if ((jaTem ?? 0) > 0) {
    // DIVERGÊNCIA: o app calcula o custo do "Substituir tudo" (`custoSubstituir`, `server-only`); aqui a prova só importa
    // numa filial VAZIA (custo todo zero, que a RPC reconfere sob a trava). Filial com acervo: o passo é pulado.
    marcar(true, 'import de startup pulado', `a filial já tem ${jaTem} ativos (a prova importa uma vez)`)
    return
  }
  const { validarArquivoImport } = await import('../../src/lib/import')
  const { caminhoBackupImport, carimboDeArquivo } = await import('../../src/lib/storage/caminho')
  const voc = await lerVocabulario(c, emp)
  const nonce = randomBytes(6).toString('hex')
  const g = gerarCsvAlfa({ siteNome: filial.nome, sigla: emp.sigla, digitos: emp.digitos, quantidade: 8, nonce, hoje: hojeBr() })
  const buffer = new Uint8Array(Buffer.from(g.csv, 'utf8'))
  const validacao = await validarArquivoImport(buffer, { id: filial.id, slug: filial.slug, nome: filial.nome }, voc)
  marcar(validacao.bloqueantes.length === 0 && validacao.plano !== null, 'plano do import montado', `${validacao.bloqueantes.length} bloqueantes, ${validacao.avisos.length} avisos`)
  if (!validacao.plano) return

  // Backup ANTES da RPC (filial vazia: as listas vão vazias). Pela SESSÃO do admin, no caminho da função única.
  const backupPath = caminhoBackupImport(emp.id, filial.id, carimboDeArquivo())
  const backup = {
    versao: 2,
    exportadoEm: new Date().toISOString(),
    filial: { id: filial.id, slug: filial.slug, nome: filial.nome },
    contagens: CUSTO_ZERADO,
    nao_incluido: [],
    pendencias_item: [], lancamentos_desvinculados: [], ponteiros_perdidos: [],
    ativos: [], movimentacoes: [], anotacoes: [], termos_gerados: [],
  }
  const up = await adm.s.storage.from('backups-import').upload(backupPath, new Blob([JSON.stringify(backup)], { type: 'application/json' }), { contentType: 'application/json', upsert: false })
  marcar(!up.error, 'backup JSON gravado no bucket', up.error ? up.error.message : '')
  if (up.error) return

  const { data, error } = await adm.s.rpc('importar_ativos_substituir', {
    p_empresa: emp.id,
    p_plano: { ...validacao.plano, confirmacao: filial.nome },
    p_backup_path: backupPath,
    p_contagens: CUSTO_ZERADO,
    p_correcoes: [],
  })
  if (error) {
    // Só descarta o backup nos SQLSTATE em que se SABE que a RPC não commitou (importar.ts:133-144).
    if (['P0001', '22023', '42501', '57014', '23502', '23503', '23505', '23514', '40001', '40P01'].includes(error.code ?? '')) {
      await adm.s.storage.from('backups-import').remove([backupPath])
    }
    marcar(false, 'RPC do import', `${error.code ?? ''} ${error.message}`)
    return
  }
  const criados = Number((data as { ativos_criados?: number } | null)?.ativos_criados ?? -1)
  marcar(criados === validacao.plano.ativos.length, 'import de startup aplicado (Substituir tudo)', `${criados} ativos criados (esperado ${validacao.plano.ativos.length})`)
  // A trilha `import_executado` que a Server Action grava (`registrarEventoAdmin`, importar.ts:866) — sem o `server-only`.
  const ev = await c.admin.from('eventos_admin').insert({
    empresa_id: emp.id,
    acao: 'import_executado',
    autor: adm.uid,
    alvo: filial.slug,
    detalhe: { origem: 'ensaio-f73', filial_id: filial.id, arquivo_hash: validacao.plano.arquivoHash, ativos_criados: criados, backup_path: backupPath },
  })
  marcar(!ev.error, 'trilha import_executado gravada', ev.error ? ev.error.message : '')
}

async function subOperar(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const filiais = (await filiaisDaEmpresa(c.admin, emp.id)).filter((f) => f.ativo)
  if (filiais.length < 1) abortar('a empresa de prova não tem filial ativa.')
  const filial = filiais[0]
  const adm = await sessaoDe(c, emp, 'admin')
  const ope = await sessaoDe(c, emp, 'operador')
  const antes = await censoContagens(c.admin, emp.id)

  // (a) o import de startup
  await importarStartup(c, emp, adm, filial)

  // (b) a COMPRA de item — o item do catálogo da empresa (criado antes, se não houver) e a entrada pelo lote
  const NOME_ITEM = 'Mouse Alfa (fictício)'
  let { data: item } = await c.admin.from('itens').select('id').eq('empresa_id', emp.id).eq('nome', NOME_ITEM).maybeSingle()
  if (!item) {
    const tipo = await c.admin.from('tipos_item').select('id').eq('empresa_id', emp.id).eq('slug', 'mouse').maybeSingle()
    const ins = await adm.s.from('itens').insert({
      empresa_id: emp.id, nome: NOME_ITEM, grupo: 'acessorio', ativo: true, ordem: 9999, estoque_minimo: 0,
      criado_por: adm.uid, ...(tipo.data ? { tipo_id: tipo.data.id } : {}),
    }).select('id').single()
    marcar(!ins.error, 'item do catálogo criado (sessão do admin)', ins.error ? ins.error.message : '')
    item = ins.data
  }
  if (!item) abortar('sem item de catálogo para a compra.')
  const hoje = hojeIso()
  const compra = await ope.s.rpc('lancar_itens_lote', {
    p_linhas: [{
      item_id: item.id, filial_id: filial.id, tipo: 'entrada', quantidade: 5, chamado: null, colaborador: null,
      colaborador_id: null, data: hoje, observacao: 'Compra fictícia da prova da rede do piloto (F73).', observacao_regularizacao: null,
    }],
    p_criado_por: ope.uid,
  })
  marcar(!compra.error, 'compra de item lançada (lancar_itens_lote, sessão do operador)', compra.error ? compra.error.message : '5 unidades')

  // (c) a MOVIMENTAÇÃO de um ativo (uma saída) — `criar_movimentacao_com_itens`
  await movimentarUm(ope, filial.id, hoje, 'Fulano Alfa')

  // (d) um RELATÓRIO gerado — a linha de `relatorios_gerados`
  const de = addDias(hoje, -6)
  const ult = await ope.s.from('relatorios_gerados').select('versao').eq('empresa_id', emp.id).eq('filial_id', filial.id).eq('periodo_de', de).eq('periodo_ate', hoje).order('versao', { ascending: false }).limit(1)
  const versao = ((ult.data?.[0]?.versao as number | undefined) ?? 0) + 1
  // DIVERGÊNCIA: o app congela o snapshot completo de `getSnapshotRelatorioV2` (`montagem/snapshot.ts`, `server-only`,
  // relatorios.ts:117); aqui o `dados` é um marcador mínimo — a prova é a LINHA (RLS, empresa, versão), não o conteúdo.
  const rel = await ope.s.from('relatorios_gerados').insert({
    periodo_de: de, periodo_ate: hoje, filial_id: filial.id, versao,
    dados: { schema: 2, meta: { rotulo: 'prova F73 (fictício)', ficticio: true } },
    gerado_por: ope.uid, observacao: null, empresa_id: emp.id,
  }).select('id').single()
  marcar(!rel.error, 'relatório gerado (linha de relatorios_gerados, sessão do operador)', rel.error ? rel.error.message : `versão ${versao}`)

  const depois = await censoContagens(c.admin, emp.id)
  console.log('  contagens por tabela (antes → depois), só as que mudaram:')
  let mudou = 0
  for (const t of CENSO_LEGIVEL) {
    if (antes[t.tabela] !== depois[t.tabela]) { mudou += 1; console.log(`    ${t.tabela}: ${antes[t.tabela]} → ${depois[t.tabela]}`) }
  }
  marcar(mudou > 0, 'a operação mexeu no censo da empresa', `${mudou} tabelas`)
  console.log(`  total de linhas da empresa: ${Object.values(antes).reduce((x, y) => x + y, 0)} → ${Object.values(depois).reduce((x, y) => x + y, 0)}`)
}

/** A saída de UM ativo em estoque — o shape espelha `montarRow` (movimentacoes.ts:160), como `fixtures-passe2.ts`. */
async function movimentarUm(ope: { s: Sessao; uid: string }, filialId: number, hoje: string, colaborador: string): Promise<void> {
  const { data: ativo, error } = await ope.s.from('ativos').select('id').eq('filial_id', filialId).eq('status', 'em_estoque').limit(1).maybeSingle()
  if (error || !ativo) {
    marcar(false, 'um ativo em estoque para movimentar', error ? error.message : 'nenhum em_estoque')
    return
  }
  const mov = {
    ativo_id: ativo.id, tipo: 'saida', motivo: null, data: hoje, filial_destino_id: null, colaborador, colaborador_id: null,
    setor: 'TI (prova F73)', chamado: null, chamado_fornecedor: null, termo_assinado: null, termo_data: null,
    itens_faltantes: null, observacao: 'Saída fictícia da prova da rede do piloto (F73).', status_resultante: null, criado_por: ope.uid,
  }
  const r = await ope.s.rpc('criar_movimentacao_com_itens', { p_movimentacoes: [mov], p_itens: [], p_criado_por: ope.uid })
  const id = (r.data as { movimentacoes?: string[] } | null)?.movimentacoes?.[0]
  marcar(!r.error && !!id, 'movimentação criada (criar_movimentacao_com_itens, sessão do operador)', r.error ? r.error.message : '1 saída')
}

async function subMovimentar(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const filiais = (await filiaisDaEmpresa(c.admin, emp.id)).filter((f) => f.ativo)
  if (filiais.length < 1) abortar('a empresa de prova não tem filial ativa.')
  const ope = await sessaoDe(c, emp, 'operador')
  const antes = await contarDaEmpresa(c.admin, 'movimentacoes', emp.id)
  await movimentarUm(ope, filiais[0].id, hojeIso(), 'Beltrana Alfa')
  const depois = await contarDaEmpresa(c.admin, 'movimentacoes', emp.id)
  marcar(depois === antes + 1, 'a empresa continua operável: +1 movimentação', `${antes} → ${depois}`)
}

async function subTermoFixture(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const modelo = join(process.cwd(), 'src', 'templates', 'termos', 'responsabilidade-notebook.docx')
  if (!existsSync(modelo)) abortar('o modelo .docx do repositório não existe.')
  const corpo = readFileSync(modelo)
  const { data, error } = await c.admin.from('termos_gerados').select('arquivo_path').eq('empresa_id', emp.id)
  if (error) abortar(`não consegui ler termos_gerados: ${error.message}`)
  const linhas = (data ?? []) as { arquivo_path: string }[]
  let faltavam = 0, subiram = 0, conferidos = 0
  for (const l of linhas) {
    if (await existeNoBucket(c.admin, 'termos', l.arquivo_path)) continue
    faltavam += 1
    const up = await c.admin.storage.from('termos').upload(l.arquivo_path, corpo, {
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', upsert: false,
    })
    if (up.error) { marcar(false, 'upload do .docx da prova', up.error.message); continue }
    subiram += 1
    const volta = await c.admin.storage.from('termos').download(l.arquivo_path)
    if (volta.data && sha256(Buffer.from(await volta.data.arrayBuffer())) === sha256(corpo)) conferidos += 1
  }
  marcar(linhas.length >= 1, 'a empresa tem linha de termos_gerados (a fixture do agente principal)', `${linhas.length} linhas`)
  marcar(subiram === faltavam && conferidos === subiram, '.docx do modelo subido e conferido por sha256', `${faltavam} sem objeto, ${subiram} subidos, ${conferidos} conferidos`)
}

async function subSnapshot(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const motivo = a.motivo as 'semanal' | 'sob_demanda'
  let pedido: string | null = null
  if (a.pedidoArquivo) {
    pedido = readFileSync(a.pedidoArquivo, 'utf8').trim()
    if (!UUID.test(pedido)) abortar('o arquivo do pedido não tem um id válido.')
  }
  const { gerarSnapshot, podarSemanais } = await import('../../src/lib/empresa/snapshot')
  const s = await gerarSnapshot(c.admin, { empresaId: emp.id, motivo, pedido })
  marcar(true, `snapshot ${motivo} gerado`, `${s.linhas} linhas, ${s.docx} docx, ${s.bytes} bytes, hash ${s.hashEmpresa}`)
  if (motivo === 'semanal') {
    const p = await podarSemanais(c.admin, emp.id)
    marcar(p.falhas.length === 0, 'poda dos semanais', `${p.podados} podados, ${p.docx} docx removidos, ${p.falhas.length} falhas`)
  }
}

type Inventario = { empresa_id: string; slug: string; dominio: string; docx: string[]; prefixos: string[] }

async function subInventario(c: Contexto, a: Argumentos): Promise<void> {
  const emp = await resolverEmpresa(c, a.empresa)
  const alvo = resolve(a.inventario as string)
  const rel = relative(process.cwd(), alvo)
  // O arquivo guarda ids e caminhos com uuid: nunca dentro do repositório.
  if (!isAbsolute(alvo) || !(rel.startsWith('..') || isAbsolute(rel))) abortar('o arquivo do inventário tem de ficar FORA do repositório (o scratchpad).')
  const { data, error } = await c.admin.from('termos_gerados').select('arquivo_path').eq('empresa_id', emp.id)
  if (error) abortar(`não consegui ler termos_gerados: ${error.message}`)
  const docx = ((data ?? []) as { arquivo_path: string }[]).map((l) => l.arquivo_path)
  const prefixos = ['import', 'reset', 'conflito', 'ativo'].map((f) => `${f}/empresa-${emp.id}/`)
  const inv: Inventario = { empresa_id: emp.id, slug: emp.slug, dominio: await dominioDaEmpresa(c, emp), docx, prefixos }
  writeFileSync(alvo, JSON.stringify(inv), 'utf8')
  let objetos = 0
  for (const p of prefixos) objetos += (await listarObjetos(c.admin, 'backups-import', p)).length
  const noTermos = (await Promise.all(docx.map((d) => existeNoBucket(c.admin, 'termos', d)))).filter(Boolean).length
  marcar(true, 'inventário gravado', `${docx.length} .docx nas linhas (${noTermos} com objeto), ${objetos} objetos no backups-import`)
}

async function subPosRemocao(c: Contexto, a: Argumentos): Promise<void> {
  const inv = JSON.parse(readFileSync(a.inventario as string, 'utf8')) as Inventario
  if (inv.slug !== a.empresa || !UUID.test(inv.empresa_id) || typeof inv.dominio !== 'string') abortar('o inventário não é desta empresa.')
  exigirNaoOrigem(c.empresas, { slug: a.empresa, id: inv.empresa_id })
  const aindaExiste = c.empresas.some((e) => e.id === inv.empresa_id || e.slug === a.empresa)
  marcar(!aindaExiste, 'a empresa não existe mais em `empresas`')
  if (aindaExiste) return

  const nao = []
  for (const t of CENSO_LEGIVEL) if ((await contarDaEmpresa(c.admin, t.tabela, inv.empresa_id)) !== 0) nao.push(t.tabela)
  marcar(nao.length === 0, `zero linha da empresa em cada uma das ${CENSO_LEGIVEL.length} tabelas do censo que o service role lê (sessoes_visualizador: pelo SQL)`, nao.length ? `NÃO zeraram: ${nao.join(', ')}` : '')

  // Storage: a remoção por SQL só DEVOLVE a lista; quem tira o objeto é a Server Action — aqui, as mesmas funções.
  const { removerDocxDaEmpresaRemovida, removerBackupsDaEmpresa } = await import('../../src/lib/empresa/storage-da-rede')
  const docxSobrando = (await Promise.all(inv.docx.map(async (d) => ((await existeNoBucket(c.admin, 'termos', d)) ? d : null)))).filter((d): d is string => d !== null)
  const rd = await removerDocxDaEmpresaRemovida(c.admin, docxSobrando)
  const backupsSobrando: string[] = []
  for (const p of inv.prefixos) backupsSobrando.push(...(await listarObjetos(c.admin, 'backups-import', p)))
  const rb = await removerBackupsDaEmpresa(c.admin, backupsSobrando)
  console.log(`  sobravam ${docxSobrando.length} .docx e ${backupsSobrando.length} objetos de backup; removidos ${rd.removidos} e ${rb.removidos}`)
  const restamDocx = (await Promise.all(inv.docx.map((d) => existeNoBucket(c.admin, 'termos', d)))).filter(Boolean).length
  let restamBackups = 0
  for (const p of inv.prefixos) restamBackups += (await listarObjetos(c.admin, 'backups-import', p)).length
  marcar(restamDocx === 0 && restamBackups === 0 && rd.falhas.length === 0 && rb.falhas.length === 0, 'zero objeto da empresa em `termos` e no prefixo do `backups-import`', `restam ${restamDocx} e ${restamBackups}`)

  // As três contas: sem vínculo ativo em empresa nenhuma → bane (a forma de admin.ts:361) → apaga.
  const dominio = inv.dominio // gravado pelo `inventario`: a empresa já não existe para ser lida
  for (const rotulo of Object.keys(CONTAS) as RotuloDeConta[]) {
    const id = await acharContaPorEmail(c, emailDe(rotulo, dominio))
    if (!id) { marcar(true, `${CONTAS[rotulo]}: já não existe`); continue }
    const { count, error } = await c.admin.from('membros').select('profile_id', { count: 'exact', head: true }).eq('profile_id', id).eq('ativo', true)
    const semVinculo = !error && (count ?? 0) === 0
    marcar(semVinculo, `${CONTAS[rotulo]}: sem vínculo ativo em empresa nenhuma`, error ? error.message : `${count ?? 0} vínculos`)
    if (!semVinculo) continue
    const ban = await c.admin.auth.admin.updateUserById(id, { ban_duration: BAN_INDEFINIDO })
    marcar(!ban.error, `${CONTAS[rotulo]}: banida`, ban.error ? ban.error.message : '')
    if (ban.error) continue
    const del = await c.admin.auth.admin.deleteUser(id)
    marcar(!del.error, `${CONTAS[rotulo]}: apagada`, del.error ? del.error.message : '')
  }

  const r = spawnSync('gh', ['secret', 'delete', NOME_DO_SECRET], { encoding: 'utf8' })
  marcar(r.status === 0, `secret ${NOME_DO_SECRET} removido`, r.status === 0 ? '' : `gh saiu com ${r.status ?? 'erro'}`)
}

// ---------------------------------------------------------------------------
// 4. A entrada
// ---------------------------------------------------------------------------

async function principal(): Promise<void> {
  armarMascara()
  const a = lerArgumentos(process.argv.slice(2))
  const c = await abrirContexto() // a guarda de ensaio, ANTES de qualquer outra chamada
  console.log(`Subcomando: ${a.sub}`)
  switch (a.sub) {
    case 'contas': return subContas(c, a)
    case 'vincular': return subVincular(c, a)
    case 'operar': return subOperar(c, a)
    case 'termo-fixture': return subTermoFixture(c, a)
    case 'snapshot': return subSnapshot(c, a)
    case 'movimentar': return subMovimentar(c, a)
    case 'inventario': return subInventario(c, a)
    case 'pos-remocao': return subPosRemocao(c, a)
    case 'plataforma': return subPlataforma(c, a)
    case 'semanal': return subSemanal(c)
  }
}

const executadoDiretamente = !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (executadoDiretamente) {
  principal()
    .then(() => process.exit(houveFalha ? 1 : 0))
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : 'falha inesperada')
      process.exit(1)
    })
}
