// =============================================================================
// restaurar-empresa.ts — devolve ao banco UMA empresa a partir do snapshot dela (F73 · PLAN-F73 D6).
// =============================================================================
// FERRAMENTA, não feature do app — irmã de `scripts/db/restaurar.mjs` (a F54/F55, que restaura um backup de reset por
// `psql`). Não é importada por nada em `src/` e roda a mão.
//
// POR QUE ELA EXISTE. O `restore` do Supabase é do PROJETO INTEIRO: no multiempresa levaria os outros clientes de volta
// ao ponto do backup. Este script devolve só a empresa pedida, e prova que não encostou nas outras. Quem escreve é o
// banco — `public.restaurar_empresa` (0263), UMA transação, SQL fixo, que recusa esquema diferente, linha de outra
// empresa e a falta de um snapshot `antes_de_restaurar` do estado atual. As quatro armadilhas da F54
// (`overriding system value`, `setval`, o gatilho que recalcula o estado, `set constraints`) moram lá, não aqui. O que
// o banco não alcança, e este script paga: ler o snapshot do bucket `snapshots` (o sha256 dos dados é conferido por
// `lerDados`), guardar o estado atual ANTES, devolver os `.docx` ao bucket `termos` e conferir TUDO DE NOVO depois.
//
// -----------------------------------------------------------------------------
// COMO SE USA (quem chama decide de onde vem o ambiente; o script só lê `process.env`)
// -----------------------------------------------------------------------------
//   npx tsx --env-file=.env.local scripts/db/restaurar-empresa.ts --slug=<slug> --de=<carimbo>-<motivo>
//   npx tsx --env-file=.env.local scripts/db/restaurar-empresa.ts --slug=<slug> --de=ultimo --aplicar
//
//   --slug=<slug>   a empresa (nos dois modos; em produção é também o slug DIGITADO do desbloqueio)
//   --de=…          a pasta do snapshot dentro do prefixo da empresa, ou `ultimo` (o mais recente que NÃO seja
//                   `antes_de_restaurar` — ver `pastaMaisRecente`)
//   --aplicar       sem ela o script só CONFERE e não escreve nada
//
//   npx tsx --env-file=.env.local scripts/db/restaurar-empresa.ts --slug=<slug> --guardar-estado-atual --saida=<arquivo>
//                   SÓ grava o snapshot `antes_de_restaurar` do estado atual e escreve a pasta e o id do registro em
//                   <arquivo> (FORA do repositório) — a terceira peça do desbloqueio de produção. Em produção exige
//                   `--producao-eu-assumo` e o slug digitado igual ao do banco; não restaura nada.
//
// -----------------------------------------------------------------------------
// A GUARDA — a MESMA lista de permissão do `restaurar.mjs` (importada, nunca copiada)
// -----------------------------------------------------------------------------
// Ensaio passa. Produção é RECUSADA por padrão; o desbloqueio DESENHADO (RUNBOOK-BANCO, Anexo F73) exige as TRÊS peças
// juntas — `--producao-eu-assumo`, `--slug=` igual ao do banco, e `--snapshot-do-estado-atual=<pasta>` de um
// `antes_de_restaurar` da MESMA empresa com menos de 30 min. Ref que não está em nenhuma lista é recusado sempre. A
// guarda roda ANTES de qualquer chamada de rede. Nenhuma fase executa o caminho de produção.
//
// ⚠ O REGISTRO DOS SNAPSHOTS (`snapshots_empresa`) NÃO TEM GRANT para o service role (0260, deny-all): este script não
// consegue lê-lo. Em produção, `motivo`, empresa e hora do snapshot do estado atual saem do MANIFESTO dele no bucket, e
// o id do registro vem de `--snapshot-id=` (o `registrar_snapshot` o devolveu a quem gerou). A conferência que vale é a
// do banco: `restaurar_empresa` exige que esse id esteja registrado, seja da empresa, `antes_de_restaurar`, de menos de
// 30 min e com o hash igual ao de agora. Aqui só se recusa cedo, com mensagem clara.
//
// Regra 2 do CLAUDE.md: a saída é SÓ contagens, hashes md5 e estados — nunca id, nome, e-mail, patrimônio, conteúdo de
// linha ou caminho com uuid.
// =============================================================================

import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '../../src/lib/types/database'
import { chamarRpc } from '../../src/lib/supabase/rpc'
import {
  gerarSnapshot,
  lerDados,
  lerDocxGuardado,
  lerManifesto,
  pastaDoSnapshot,
  prefixoDaEmpresa,
  type Manifesto,
} from '../../src/lib/empresa/snapshot'
import { REFS_DE_ENSAIO, REFS_DE_PRODUCAO_CONHECIDOS, refDaUrl } from './restaurar.mjs'

type Admin = SupabaseClient<Database>

/** O snapshot `antes_de_restaurar` do estado atual vale por esta janela (espelha a 0263, que é quem manda). */
export const JANELA_DO_SNAPSHOT_ATUAL_MIN = 30

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const PASTA_VALIDA = /^[0-9]{8}T[0-9]{6}Z-(sob_demanda|semanal|antes_de_remover|antes_de_restaurar)$/

const ONDE_NO_RUNBOOK = 'docs/RUNBOOK-BANCO.md, Anexo F73'

// -----------------------------------------------------------------------------
// Argumentos e guarda (funções puras — a suíte as exercita na mesa)
// -----------------------------------------------------------------------------

function valorDe(args: readonly string[], chave: string): string | null {
  const a = args.find((x) => x.startsWith(`${chave}=`))
  if (!a) return null
  const v = a.slice(chave.length + 1)
  return v === '' ? null : v
}

/** Sem `--aplicar` só confere. */
export function modoDaExecucao(args: readonly string[]): 'conferir' | 'aplicar' | 'guardar' {
  if (args.includes('--guardar-estado-atual')) {
    if (args.includes('--aplicar')) throw new Error('--guardar-estado-atual e --aplicar são execuções separadas: uma de cada vez.')
    return 'guardar'
  }
  return args.includes('--aplicar') ? 'aplicar' : 'conferir'
}

/** O arquivo de `--saida` do modo guardar: absoluto e FORA do repositório (a pasta e o id nunca vão para o git). */
export function exigirSaidaForaDoRepo(saida: string | null, raizDoRepo: string): string {
  if (!saida) throw new Error('--guardar-estado-atual exige --saida=<arquivo fora do repositório>.')
  const norm = (x: string) => x.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  if (!/^([a-zA-Z]:[\\/]|\/)/.test(saida)) throw new Error('--saida precisa ser um caminho absoluto.')
  if (norm(saida).startsWith(norm(raizDoRepo) + '/')) throw new Error('--saida dentro do repositório: recusado (a pasta e o id não vão para o git).')
  return saida
}

/**
 * A guarda de ambiente. Lança (nunca sai do processo: a suíte precisa exercê-la) e é a PRIMEIRA coisa de `main`.
 * `ref` é o do `NEXT_PUBLIC_SUPABASE_URL`. Só passam: um ref de `REFS_DE_ENSAIO`, ou — em produção CONHECIDA — as três
 * peças do desbloqueio. Sem ref, ou com ref de nenhuma lista, recusa sempre (aqui não há o Postgres local sem ref do
 * `restaurar.mjs`: este script fala com a API).
 */
export function exigirAmbienteDaRestauracao(p: {
  ref: string | null
  args: readonly string[]
}): { modo: 'ensaio' | 'producao'; slugDigitado: string | null; snapshotAtual: string | null } {
  const { ref, args } = p
  const slugDigitado = valorDe(args, '--slug')
  const snapshotAtual = valorDe(args, '--snapshot-do-estado-atual')
  if (!ref) {
    throw new Error(
      'Execução recusada: não achei o ref do projeto em NEXT_PUBLIC_SUPABASE_URL. Aponte para o projeto de ensaio.',
    )
  }
  if (REFS_DE_ENSAIO.includes(ref)) return { modo: 'ensaio', slugDigitado, snapshotAtual }
  if (!REFS_DE_PRODUCAO_CONHECIDOS.includes(ref)) {
    throw new Error(
      `Execução recusada: o ref "${ref}" não está na lista de ensaio permitida (REFS_DE_ENSAIO em scripts/db/restaurar.mjs). ` +
        'Aponte NEXT_PUBLIC_SUPABASE_URL para o projeto de ensaio.',
    )
  }
  // O modo guardar CRIA a terceira peça: em produção exige as outras duas (a flag e o slug digitado).
  if (args.includes('--guardar-estado-atual')) {
    if (!args.includes('--producao-eu-assumo') || !slugDigitado) {
      throw new Error(
        `Execução recusada: o ref "${ref}" é PRODUÇÃO (${ONDE_NO_RUNBOOK}). Guardar o estado atual em produção exige ` +
          '--producao-eu-assumo e --slug=<slug da empresa, igual ao do banco>.',
      )
    }
    return { modo: 'producao', slugDigitado, snapshotAtual: null }
  }
  if (!args.includes('--producao-eu-assumo') || !slugDigitado || !snapshotAtual) {
    throw new Error(
      `Execução recusada: o ref "${ref}" é PRODUÇÃO (${ONDE_NO_RUNBOOK}). Restaurar uma empresa em produção só com as TRÊS ` +
        'peças juntas: --producao-eu-assumo, --slug=<slug da empresa, igual ao do banco> e ' +
        '--snapshot-do-estado-atual=<pasta de um antes_de_restaurar da MESMA empresa, de menos de 30 min>. ' +
        'Faltou pelo menos uma. Nenhuma fase executa este caminho.',
    )
  }
  return { modo: 'producao', slugDigitado, snapshotAtual }
}

/**
 * O desbloqueio de produção contra o que o banco/bucket diz: o slug digitado = o do banco, e o snapshot do estado atual
 * é um `antes_de_restaurar` da MESMA empresa, de menos de `JANELA_DO_SNAPSHOT_ATUAL_MIN` min. Lança em qualquer falha.
 */
export function conferirDesbloqueioNoBanco(p: {
  empresaId: string
  slugDigitado: string
  slugDoBanco: string
  snapshotAtual: { motivo: string; empresaRef: string; criadoEm: string } | null
  agora: Date
}): void {
  if (p.slugDigitado !== p.slugDoBanco) {
    throw new Error(`Desbloqueio recusado: o slug digitado não é o da empresa no banco (${ONDE_NO_RUNBOOK}).`)
  }
  const s = p.snapshotAtual
  if (!s) throw new Error('Desbloqueio recusado: não há snapshot do estado atual desta empresa.')
  if (s.motivo !== 'antes_de_restaurar') {
    throw new Error('Desbloqueio recusado: o snapshot do estado atual não é um antes_de_restaurar.')
  }
  if (s.empresaRef !== p.empresaId) {
    throw new Error('Desbloqueio recusado: o snapshot do estado atual é de OUTRA empresa.')
  }
  const idadeMs = p.agora.getTime() - new Date(s.criadoEm).getTime()
  if (!Number.isFinite(idadeMs) || idadeMs < 0 || idadeMs > JANELA_DO_SNAPSHOT_ATUAL_MIN * 60_000) {
    throw new Error(
      `Desbloqueio recusado: o snapshot do estado atual tem de ter menos de ${JANELA_DO_SNAPSHOT_ATUAL_MIN} minutos. Gere outro.`,
    )
  }
}

// -----------------------------------------------------------------------------
// Leitura do que o banco devolve (o tipo gerado diz só `Json`)
// -----------------------------------------------------------------------------

type HashDaEmpresa = { hashEmpresa: string; tabelas: Record<string, { linhas: number; hash: string }> }

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function lerHash(v: unknown): HashDaEmpresa {
  if (!ehObjeto(v) || typeof v.hash_empresa !== 'string' || !ehObjeto(v.tabelas)) {
    throw new Error('o banco devolveu o hash da empresa fora da forma.')
  }
  const tabelas: HashDaEmpresa['tabelas'] = {}
  for (const [t, x] of Object.entries(v.tabelas)) {
    if (!ehObjeto(x) || typeof x.hash !== 'string') throw new Error('o banco devolveu o hash de uma tabela fora da forma.')
    tabelas[t] = { linhas: Number(x.linhas), hash: x.hash }
  }
  return { hashEmpresa: v.hash_empresa, tabelas }
}

async function hashDeAgora(admin: Admin, empresaId: string): Promise<HashDaEmpresa> {
  const r = await chamarRpc(admin, 'hash_da_empresa', { p_empresa: empresaId })
  if (r.error) throw new Error(`o banco recusou o hash da empresa (${r.error.message}).`)
  return lerHash(r.data)
}

type ResultadoDaRestauracao = {
  hashEmpresa: string
  tabelasIguais: number
  divergentes: string[]
  pulados: Record<string, number>
  existia: boolean
}

function lerResultado(v: unknown): ResultadoDaRestauracao {
  if (!ehObjeto(v) || typeof v.hash_empresa !== 'string' || !Array.isArray(v.tabelas_divergentes) || !ehObjeto(v.pulados)) {
    throw new Error('o banco devolveu o resultado da restauração fora da forma.')
  }
  const pulados: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.pulados)) pulados[k] = Number(n)
  return {
    hashEmpresa: v.hash_empresa,
    tabelasIguais: Number(v.tabelas_iguais),
    divergentes: v.tabelas_divergentes.map(String),
    pulados,
    existia: v.existia === true,
  }
}

// -----------------------------------------------------------------------------
// O snapshot a restaurar
// -----------------------------------------------------------------------------

/**
 * O `--de=ultimo`: o snapshot mais recente da empresa que NÃO seja `antes_de_restaurar` (esse é o estado que a própria
 * restauração guarda — restaurar "do último" não pode apontar para ele). Sai da LISTAGEM do bucket `snapshots` pelo
 * prefixo da empresa, e não do registro: `snapshots_empresa` não tem grant para o service role (0260). O nome da pasta
 * começa pelo carimbo `AAAAMMDDTHHMMSSZ` (UTC), que ordena como texto — o maior nome é o mais recente. As entradas-pasta
 * da listagem são as de `id === null` (a pasta `docx` e qualquer nome fora da forma ficam de fora).
 */
export async function pastaMaisRecente(admin: Admin, empresaId: string): Promise<string | null> {
  const prefixo = prefixoDaEmpresa(empresaId).slice(0, -1)
  const nomes: string[] = []
  const PAGINA = 1000
  for (let offset = 0; ; offset += PAGINA) {
    const { data, error } = await admin.storage.from('snapshots').list(prefixo, { limit: PAGINA, offset })
    if (error) throw new Error(`não consegui listar os snapshots da empresa (${error.message}).`)
    for (const o of data ?? []) {
      if (o.id === null && PASTA_VALIDA.test(o.name) && !o.name.endsWith('-antes_de_restaurar')) nomes.push(o.name)
    }
    if (!data || data.length < PAGINA) break
  }
  if (nomes.length === 0) return null
  nomes.sort()
  return `${prefixo}/${nomes[nomes.length - 1]}`
}

/** Resolve `--de` numa pasta DENTRO do prefixo da empresa (a forma é validada: nada de `..` nem de outra empresa). */
async function resolverPasta(admin: Admin, empresaId: string, de: string): Promise<string> {
  if (de === 'ultimo') {
    const p = await pastaMaisRecente(admin, empresaId)
    if (!p) throw new Error('a empresa não tem nenhum snapshot (fora os antes_de_restaurar) para restaurar.')
    return p
  }
  if (!PASTA_VALIDA.test(de)) {
    throw new Error('--de tem de ser "ultimo" ou <carimbo>-<motivo> (AAAAMMDDTHHMMSSZ-semanal, por exemplo).')
  }
  const m = /^([0-9]{8}T[0-9]{6}Z)-(.+)$/.exec(de)
  if (!m) throw new Error('--de fora da forma.')
  return pastaDoSnapshot(empresaId, m[1], m[2] as Manifesto['motivo'])
}

// -----------------------------------------------------------------------------
// O que se imprime
// -----------------------------------------------------------------------------

function sha256(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex')
}

/** A tabela de conferência: contagens e "hash igual/diferente" por tabela, do snapshot × de agora. Devolve quantas diferem. */
function imprimirComparacao(m: Manifesto, agora: HashDaEmpresa, dados: Record<string, unknown[]>): number {
  console.log(`\n  ${'tabela'.padEnd(26)} ${'snapshot'.padStart(9)} ${'agora'.padStart(9)}  hash`)
  let diferentes = 0
  for (const c of [...m.censo].sort((a, b) => a.ordem - b.ordem)) {
    if (!c.no_snapshot) continue
    const noSnapshot = m.contagens[c.tabela] ?? dados[c.tabela]?.length ?? 0
    const a = agora.tabelas[c.tabela]
    const igual = a !== undefined && a.hash === m.hashes[c.tabela]
    if (!igual) diferentes += 1
    console.log(
      `  ${c.tabela.padEnd(26)} ${String(noSnapshot).padStart(9)} ${String(a?.linhas ?? '—').padStart(9)}  ${igual ? 'igual' : 'diferente'}`,
    )
  }
  return diferentes
}

// -----------------------------------------------------------------------------
// main
// -----------------------------------------------------------------------------

async function main(): Promise<number> {
  const args = process.argv.slice(2)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  // 1. A guarda ANTES de qualquer chamada de rede.
  const amb = exigirAmbienteDaRestauracao({ ref: url ? refDaUrl(url) : null, args })
  const modo = modoDaExecucao(args)
  const slug = valorDe(args, '--slug')
  const de = valorDe(args, '--de')
  if (modo === 'guardar') {
    if (!slug) {
      console.error('uso: … restaurar-empresa.ts --slug=<slug> --guardar-estado-atual --saida=<arquivo fora do repositório>')
      return 1
    }
    const saida = exigirSaidaForaDoRepo(valorDe(args, '--saida'), process.cwd())
    if (!url || !key) {
      console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.')
      return 1
    }
    const adm: Admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const e = await adm.from('empresas').select('id, slug').eq('slug', slug).maybeSingle()
    if (e.error) throw new Error(`não consegui ler a empresa (${e.error.message}).`)
    if (!e.data) throw new Error('não há empresa com esse slug neste banco.')
    if (amb.modo === 'producao' && amb.slugDigitado !== e.data.slug) {
      throw new Error(`Desbloqueio recusado: o slug digitado não é o da empresa no banco (${ONDE_NO_RUNBOOK}).`)
    }
    const g = await gerarSnapshot(adm, { empresaId: e.data.id, motivo: 'antes_de_restaurar', pedido: null })
    writeFileSync(saida, JSON.stringify({ pasta: g.pasta, snapshot_id: g.snapshotId }, null, 2), { encoding: 'utf8', mode: 0o600 })
    console.log(`\nEstado atual guardado (antes_de_restaurar): ${g.linhas} linha(s), ${g.docx} .docx · hash da empresa (md5) ${g.hashEmpresa}.`)
    console.log('A pasta e o id do registro estão no arquivo de --saida (válidos por 30 min). Nada foi restaurado.')
    return 0
  }
  if (!slug || !de) {
    console.error(
      'uso: npx tsx --env-file=.env.local scripts/db/restaurar-empresa.ts --slug=<slug> --de=<carimbo>-<motivo>|ultimo [--aplicar]',
    )
    return 1
  }
  if (!url || !key) {
    console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.')
    return 1
  }
  const admin: Admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  // 2. A empresa pelo slug. O id nunca é impresso.
  const emp = await admin.from('empresas').select('id, slug').eq('slug', slug).maybeSingle()
  if (emp.error) throw new Error(`não consegui ler a empresa (${emp.error.message}).`)
  if (!emp.data) {
    throw new Error(
      'não há empresa com esse slug neste banco. (Empresa já removida: o restaurador a partir do snapshot não a acha pelo slug — ver o RUNBOOK.)',
    )
  }
  const empresaId = emp.data.id
  console.log(`\nAmbiente: ${amb.modo} · modo: ${modo === 'aplicar' ? 'APLICAR' : 'conferir (nada é escrito)'}`)

  // 3. O snapshot: manifesto + dados (o sha256 dos dados é conferido por `lerDados`).
  const pasta = await resolverPasta(admin, empresaId, de)
  const manifesto = await lerManifesto(admin, pasta)
  if (manifesto.empresa !== empresaId) throw new Error('o manifesto é de OUTRA empresa — recusado.')
  const dados = await lerDados(admin, pasta, manifesto)
  for (const [t, n] of Object.entries(manifesto.contagens)) {
    if ((dados[t]?.length ?? -1) !== Number(n)) {
      throw new Error(`os dados do snapshot não batem com a contagem do manifesto (tabela ${t}).`)
    }
  }
  const agora = await hashDeAgora(admin, empresaId)
  const linhasNoSnapshot = Object.values(manifesto.contagens).reduce((s, n) => s + Number(n), 0)
  console.log(`\nSnapshot: motivo ${manifesto.motivo} · gerado em ${manifesto.gerado_em} · formato v${manifesto.versao}`)
  console.log(`Linhas no snapshot: ${linhasNoSnapshot} · .docx guardados: ${manifesto.docx.length}`)
  console.log(`Hash da empresa (md5): snapshot ${manifesto.hash_empresa} · agora ${agora.hashEmpresa}`)
  const diferentes = imprimirComparacao(manifesto, agora, dados)
  if (manifesto.nao_incluido.length > 0) {
    console.log(`\nO que o snapshot declara NÃO levar: ${manifesto.nao_incluido.map((x) => x.tabela).join(', ')}`)
  }
  console.log(`\nTabelas com hash diferente do estado de agora: ${diferentes}.`)

  if (modo === 'conferir') {
    console.log('\n--- CONFERÊNCIA (nada foi escrito). Rode de novo com --aplicar para valer. ---')
    return 0
  }

  // 4a. O estado atual guardado ANTES de qualquer escrita.
  let snapshotAtualId: string
  if (amb.modo === 'ensaio') {
    const g = await gerarSnapshot(admin, { empresaId, motivo: 'antes_de_restaurar', pedido: null })
    snapshotAtualId = g.snapshotId
    console.log(`\nEstado atual guardado antes de escrever: ${g.linhas} linha(s), ${g.docx} .docx (antes_de_restaurar).`)
  } else {
    const idInformado = valorDe(args, '--snapshot-id')
    if (!idInformado || !UUID.test(idInformado)) {
      throw new Error(
        `Desbloqueio recusado: falta --snapshot-id=<id do registro do antes_de_restaurar> (o registro não é legível pelo service role; ${ONDE_NO_RUNBOOK}).`,
      )
    }
    const pastaAtual = amb.snapshotAtual ?? ''
    if (!pastaAtual.startsWith(prefixoDaEmpresa(empresaId)) || !pastaAtual.endsWith('-antes_de_restaurar')) {
      throw new Error('Desbloqueio recusado: --snapshot-do-estado-atual não é uma pasta antes_de_restaurar desta empresa.')
    }
    const m = await lerManifesto(admin, pastaAtual)
    conferirDesbloqueioNoBanco({
      empresaId,
      slugDigitado: amb.slugDigitado ?? '',
      slugDoBanco: emp.data.slug,
      snapshotAtual: { motivo: m.motivo, empresaRef: m.empresa, criadoEm: m.gerado_em },
      agora: new Date(),
    })
    snapshotAtualId = idInformado
  }

  // 4b. O hash de TODAS as outras empresas, antes.
  const lista = await chamarRpc(admin, 'empresas_para_snapshot')
  if (lista.error) throw new Error(`o banco recusou a lista de empresas (${lista.error.message}).`)
  const outrasAntes = new Map<string, string>()
  for (const o of lista.data ?? []) {
    if (o.empresa_id !== empresaId) outrasAntes.set(o.empresa_id, (await hashDeAgora(admin, o.empresa_id)).hashEmpresa)
  }
  console.log(`\nOutras empresas medidas antes: ${outrasAntes.size}.`)

  // 4c. A restauração, no banco, numa transação.
  const rpc = await chamarRpc(admin, 'restaurar_empresa', {
    p_empresa: empresaId,
    p_tabelas: dados as unknown as Json,
    p_manifesto: manifesto as unknown as Json,
    p_snapshot_atual: snapshotAtualId,
  })
  if (rpc.error) {
    console.error(`\n[restaurar-empresa] o banco recusou e desfez tudo: ${rpc.error.message}`)
    return 1
  }
  const res = lerResultado(rpc.data)
  console.log(`\nRestaurado no banco. Tabelas com o hash do snapshot: ${res.tabelasIguais}.`)
  const totalPulados = Object.values(res.pulados).reduce((s, n) => s + n, 0)
  console.log(`Pulados (declarados): ${totalPulados}.`)

  // 4d. Os `.docx`, byte a byte.
  let docxDevolvidos = 0
  let docxConferidos = 0
  const falhas: string[] = []
  for (const d of manifesto.docx) {
    try {
      const corpo = await lerDocxGuardado(admin, empresaId, d.sha256)
      const up = await admin.storage.from('termos').upload(d.caminho, corpo, { contentType: DOCX_MIME, upsert: true })
      if (up.error) throw new Error('o upload recusou')
      docxDevolvidos += 1
      const volta = await admin.storage.from('termos').download(d.caminho)
      if (volta.error || !volta.data) throw new Error('não baixou de volta')
      if (sha256(Buffer.from(await volta.data.arrayBuffer())) !== d.sha256) throw new Error('o conteúdo não bate')
      docxConferidos += 1
    } catch (e) {
      falhas.push(`um .docx: ${(e as Error).message}`)
    }
  }
  console.log(`.docx devolvidos: ${docxDevolvidos}/${manifesto.docx.length} · conferidos byte a byte: ${docxConferidos}/${manifesto.docx.length}.`)

  // 4e. A conferência de novo.
  const depois = await hashDeAgora(admin, empresaId)
  const permitidos = new Set(['membros', 'operador_filiais', 'eventos_admin'])
  if (res.divergentes.length === 0) {
    if (depois.hashEmpresa !== manifesto.hash_empresa) falhas.push('o hash da empresa não é o do snapshot')
  } else {
    // A única diferença aceita é a DECLARADA: tabela de conta/vínculo/autor com pulo contado. As outras têm de bater.
    for (const [t, h] of Object.entries(manifesto.hashes)) {
      const d = depois.tabelas[t]
      if (!d) {
        falhas.push(`tabela ${t} ausente depois`)
      } else if (d.hash !== h && !(res.divergentes.includes(t) && permitidos.has(t))) {
        falhas.push(`a tabela ${t} difere do snapshot sem pulo declarado`)
      }
    }
    for (const t of res.divergentes) {
      const antes = manifesto.contagens[t] ?? 0
      const pulo = t === 'eventos_admin' ? 0 : (res.pulados[t] ?? 0)
      if ((depois.tabelas[t]?.linhas ?? -1) !== antes - pulo) falhas.push(`a contagem de ${t} não fecha com os pulados`)
    }
  }
  for (const [id, hashAntes] of outrasAntes) {
    if ((await hashDeAgora(admin, id)).hashEmpresa !== hashAntes) falhas.push('o hash de OUTRA empresa mudou')
  }

  console.log(`\nHash da empresa (md5): snapshot ${manifesto.hash_empresa} · depois ${depois.hashEmpresa}`)
  imprimirComparacao(manifesto, depois, dados)
  console.log(`Outras empresas inalteradas: ${outrasAntes.size - falhas.filter((f) => f.includes('OUTRA')).length}/${outrasAntes.size}.`)
  if (falhas.length > 0) {
    console.error(`\nVEREDITO: DIVERGÊNCIA (${falhas.length}):`)
    for (const f of falhas) console.error(`  · ${f}`)
    return 1
  }
  console.log(
    `\nVEREDITO: restaurada${res.divergentes.length > 0 ? ` (diferença só nos pulos declarados: ${res.divergentes.join(', ')})` : ', hash igual ao do snapshot'}.`,
  )
  return 0
}

// Só roda quando invocado direto: a suíte importa as funções puras deste arquivo e não restaura nada.
if (process.argv[1] && /restaurar-empresa\.(ts|mts|js|mjs)$/.test(process.argv[1])) {
  main()
    .then((codigo) => process.exit(codigo))
    .catch((e: Error) => {
      console.error(`\n[restaurar-empresa] ${e.message}`)
      process.exit(1)
    })
}
