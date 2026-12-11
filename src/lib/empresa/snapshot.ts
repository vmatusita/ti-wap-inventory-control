// O SNAPSHOT DE UMA EMPRESA (F73 · PLAN-F73 D3/D4/D14).
//
// O banco lê a empresa inteira numa consulta só (`snapshot_da_empresa`, `stable`: um snapshot MVCC — o manifesto e os
// dados são coerentes entre si sem trava) e este módulo grava o resultado no bucket PRIVADO `snapshots` (sem policy:
// só o service role o alcança):
//
//   empresa-<uuid>/<carimbo>-<motivo>/manifesto.json   — o cabeçalho (versão, censo, contagens, hashes, nao_incluido…)
//   empresa-<uuid>/<carimbo>-<motivo>/dados.json.gz    — as linhas de cada tabela do censo
//   empresa-<uuid>/docx/<sha256>.docx                  — os `.docx` por CONTEÚDO (um termo igual não sobe duas vezes)
//   empresa-<uuid>/docx/indice.json                    — caminho no `termos` → eTag, tamanho, sha256
//
// Um `.docx` só é baixado de novo quando o eTag ou o tamanho mudou, e só é gravado quando o sha256 é novo: o bucket
// cresce com os TERMOS NOVOS, nunca com as semanas. Depois de gravar, `registrar_snapshot` registra o snapshot e a
// trilha na mesma transação; se o banco recusar o registro, os dois arquivos que acabaram de subir saem.
//
// ⚠ A VERSÃO DO FORMATO. `VERSAO_DO_SNAPSHOT` e o conjunto de chaves de `manifesto` andam juntos: a trava
// `src/lib/actions/backup-formato.test.ts` §5 reprova chave nova sem bump. O restaurador
// (`scripts/db/restaurar-empresa.ts`) recusa versão que não conhece.
//
// O client vem de fora (administrativo). Sem `server-only`: o script de ensaio e o restaurador o usam por `tsx`.

import { createHash } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { chamarRpc } from '../supabase/rpc'
import { NAO_INCLUIDO_NO_SNAPSHOT } from './censo'
import { removerDoBucketDeSnapshots } from './storage-da-rede'

export const VERSAO_DO_SNAPSHOT = 1

/** Quantos semanais a rotina guarda por empresa (D14: dois meses). Os outros motivos só saem pelo expurgo. */
export const SEMANAIS_GUARDADOS = 8

export type MotivoDoSnapshot = 'sob_demanda' | 'semanal' | 'antes_de_remover' | 'antes_de_restaurar'

type Admin = SupabaseClient<Database>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function exigirEmpresa(empresaId: string): string {
  if (!UUID.test(empresaId)) throw new Error('snapshot: a empresa tem de ser um uuid minúsculo.')
  return empresaId
}

/** O carimbo da pasta: `AAAAMMDDTHHMMSSZ` (UTC) — a forma `[0-9TZ]+` que `registrar_snapshot` exige. */
export function carimboDoSnapshot(agora: Date): string {
  return agora.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '')
}

export function prefixoDaEmpresa(empresaId: string): string {
  return `empresa-${exigirEmpresa(empresaId)}/`
}

export function pastaDoSnapshot(empresaId: string, carimbo: string, motivo: MotivoDoSnapshot): string {
  if (!/^[0-9]{8}T[0-9]{6}Z$/.test(carimbo)) throw new Error('snapshot: carimbo fora da forma AAAAMMDDTHHMMSSZ.')
  return `${prefixoDaEmpresa(empresaId)}${carimbo}-${motivo}`
}

export function caminhoDoDocxGuardado(empresaId: string, sha256: string): string {
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error('snapshot: sha256 inválido.')
  return `${prefixoDaEmpresa(empresaId)}docx/${sha256}.docx`
}

export function caminhoDoIndiceDeDocx(empresaId: string): string {
  return `${prefixoDaEmpresa(empresaId)}docx/indice.json`
}

export const ARQUIVO_DO_MANIFESTO = 'manifesto.json'
export const ARQUIVO_DOS_DADOS = 'dados.json.gz'

/** Uma entrada do índice dos `.docx` guardados. */
type EntradaDoIndice = { etag: string; bytes: number; sha256: string }
type IndiceDeDocx = Record<string, EntradaDoIndice>

export type DocxDoManifesto = { caminho: string; sha256: string; bytes: number }

export type Manifesto = {
  versao: number
  empresa: string
  motivo: MotivoDoSnapshot
  gerado_em: string
  ultima_migracao: string | null
  impressao_esquema: string
  censo: { ordem: number; tabela: string; no_snapshot: boolean }[]
  contagens: Record<string, number>
  hashes: Record<string, string>
  hash_empresa: string
  nao_incluido: { tabela: string; motivo: string }[]
  dados: { arquivo: string; sha256: string; bytes: number }
  docx: DocxDoManifesto[]
}

/** O que `snapshot_da_empresa` devolve, conferido em tempo de execução (o tipo gerado diz só `Json`). */
type LidoDoBanco = {
  empresa: string
  impressao_esquema: string
  ultima_migracao: string | null
  censo: Manifesto['censo']
  contagens: Record<string, number>
  hashes: Record<string, string>
  hash_empresa: string
  nao_incluido: { tabela: string; motivo: string }[]
  docx: string[]
  tabelas: Record<string, unknown[]>
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function lerResultadoDoBanco(v: unknown): LidoDoBanco {
  if (!ehObjeto(v)) throw new Error('snapshot: o banco não devolveu um objeto.')
  const md5 = /^[0-9a-f]{32}$/
  if (typeof v.empresa !== 'string' || !UUID.test(v.empresa)) throw new Error('snapshot: empresa ausente.')
  if (typeof v.impressao_esquema !== 'string' || !md5.test(v.impressao_esquema)) {
    throw new Error('snapshot: impressão do esquema ausente.')
  }
  if (typeof v.hash_empresa !== 'string' || !md5.test(v.hash_empresa)) throw new Error('snapshot: hash ausente.')
  if (!Array.isArray(v.censo) || !ehObjeto(v.contagens) || !ehObjeto(v.hashes) || !ehObjeto(v.tabelas)) {
    throw new Error('snapshot: censo, contagens, hashes ou tabelas ausentes.')
  }
  if (!Array.isArray(v.docx) || !v.docx.every((d) => typeof d === 'string')) throw new Error('snapshot: docx ausente.')
  if (!Array.isArray(v.nao_incluido)) throw new Error('snapshot: nao_incluido ausente.')
  for (const t of Object.values(v.tabelas)) if (!Array.isArray(t)) throw new Error('snapshot: tabela que não é lista.')
  return {
    empresa: v.empresa,
    impressao_esquema: v.impressao_esquema,
    ultima_migracao: typeof v.ultima_migracao === 'string' ? v.ultima_migracao : null,
    censo: v.censo as Manifesto['censo'],
    contagens: v.contagens as Record<string, number>,
    hashes: v.hashes as Record<string, string>,
    hash_empresa: v.hash_empresa,
    nao_incluido: v.nao_incluido as LidoDoBanco['nao_incluido'],
    docx: v.docx as string[],
    tabelas: v.tabelas as Record<string, unknown[]>,
  }
}

function sha256(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex')
}

async function baixar(admin: Admin, bucket: 'snapshots' | 'termos', caminho: string): Promise<Buffer | null> {
  const { data, error } = await admin.storage.from(bucket).download(caminho)
  if (error || !data) return null
  return Buffer.from(await data.arrayBuffer())
}

async function subir(
  admin: Admin,
  caminho: string,
  corpo: Uint8Array,
  contentType: string,
  upsert: boolean,
): Promise<{ ok: true } | { ok: false; jaExiste: boolean; erro: string }> {
  const { error } = await admin.storage.from('snapshots').upload(caminho, corpo, { contentType, upsert })
  if (!error) return { ok: true }
  // o conflito de objeto que já existe (o mesmo sha256 guardado por um snapshot anterior): pelo status, nunca pela frase
  const jaExiste = error.status === 409 || error.statusCode === '409'
  return { ok: false, jaExiste, erro: error.message }
}

/** Os metadados (eTag, tamanho) dos `.docx` do bucket `termos` que o snapshot cita, numa varredura paginada da raiz. */
async function metadadosDosTermos(admin: Admin, caminhos: readonly string[]): Promise<Map<string, { etag: string; bytes: number }>> {
  const quero = new Set(caminhos)
  const achados = new Map<string, { etag: string; bytes: number }>()
  if (quero.size === 0) return achados
  const PAGINA = 1000
  for (let offset = 0; ; offset += PAGINA) {
    const { data, error } = await admin.storage.from('termos').list('', { limit: PAGINA, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error) throw new Error(`snapshot: não consegui listar o bucket termos (${error.message}).`)
    for (const o of data ?? []) {
      if (o.id && quero.has(o.name) && o.metadata) {
        achados.set(o.name, { etag: String(o.metadata.eTag ?? ''), bytes: Number(o.metadata.size ?? -1) })
      }
    }
    if (!data || data.length < PAGINA) break
  }
  return achados
}

/**
 * Guarda os `.docx` da empresa por conteúdo e devolve a lista do manifesto. Baixa só o que mudou (eTag/tamanho) desde o
 * índice; grava só o sha256 novo. O índice é REESCRITO só com os caminhos de AGORA — e ANTES do manifesto, o que
 * protege da faxina um `.docx` recém-subido cujo manifesto ainda não existe.
 */
async function guardarDocx(admin: Admin, empresaId: string, caminhos: readonly string[]): Promise<DocxDoManifesto[]> {
  const indiceBruto = await baixar(admin, 'snapshots', caminhoDoIndiceDeDocx(empresaId))
  let antes: IndiceDeDocx = {}
  if (indiceBruto) {
    try {
      const v: unknown = JSON.parse(indiceBruto.toString('utf8'))
      if (ehObjeto(v)) antes = v as IndiceDeDocx
    } catch {
      antes = {}
    }
  }
  const meta = await metadadosDosTermos(admin, caminhos)
  const depois: IndiceDeDocx = {}
  const lista: DocxDoManifesto[] = []
  for (const caminho of [...caminhos].sort()) {
    const m = meta.get(caminho)
    if (!m) throw new Error('snapshot: um .docx citado pelo banco não aparece na listagem do bucket termos.')
    const conhecido = antes[caminho]
    let entrada: EntradaDoIndice
    if (conhecido && conhecido.etag === m.etag && conhecido.bytes === m.bytes) {
      entrada = conhecido
    } else {
      const corpo = await baixar(admin, 'termos', caminho)
      if (!corpo) throw new Error('snapshot: não consegui baixar um .docx do bucket termos.')
      const sha = sha256(corpo)
      const r = await subir(admin, caminhoDoDocxGuardado(empresaId, sha), corpo, 'application/octet-stream', false)
      if (!r.ok && !r.jaExiste) throw new Error(`snapshot: não consegui guardar um .docx (${r.erro}).`)
      entrada = { etag: m.etag, bytes: corpo.byteLength, sha256: sha }
    }
    depois[caminho] = entrada
    lista.push({ caminho, sha256: entrada.sha256, bytes: entrada.bytes })
  }
  const r = await subir(
    admin,
    caminhoDoIndiceDeDocx(empresaId),
    Buffer.from(JSON.stringify(depois), 'utf8'),
    'application/json',
    true,
  )
  if (!r.ok) throw new Error(`snapshot: não consegui gravar o índice dos .docx (${r.erro}).`)
  return lista
}

export type SnapshotGerado = {
  snapshotId: string
  pasta: string
  hashEmpresa: string
  linhas: number
  docx: number
  bytes: number
}

/**
 * Gera, grava e registra o snapshot de UMA empresa. `pedido` é o id que `pedir_snapshot` devolveu à plataforma
 * (sob_demanda, antes_de_remover); semanal e antes_de_restaurar não têm pedido. Lança em qualquer falha — nada é
 * registrado sem os dois arquivos no bucket.
 */
export async function gerarSnapshot(
  admin: Admin,
  p: { empresaId: string; motivo: MotivoDoSnapshot; pedido: string | null; agora?: Date },
): Promise<SnapshotGerado> {
  const empresaId = exigirEmpresa(p.empresaId)
  const agora = p.agora ?? new Date()
  const { data, error } = await chamarRpc(admin, 'snapshot_da_empresa', { p_empresa: empresaId })
  if (error) throw new Error(`snapshot: o banco recusou a leitura (${error.message}).`)
  const lido = lerResultadoDoBanco(data)
  if (lido.empresa !== empresaId) throw new Error('snapshot: o banco devolveu outra empresa.')

  const docx = await guardarDocx(admin, empresaId, lido.docx)

  const dadosGz = gzipSync(Buffer.from(JSON.stringify(lido.tabelas), 'utf8'), { level: 9 })
  const manifesto = {
    versao: VERSAO_DO_SNAPSHOT,
    empresa: empresaId,
    motivo: p.motivo,
    gerado_em: agora.toISOString(),
    ultima_migracao: lido.ultima_migracao,
    impressao_esquema: lido.impressao_esquema,
    censo: lido.censo,
    contagens: lido.contagens,
    hashes: lido.hashes,
    hash_empresa: lido.hash_empresa,
    nao_incluido: lido.nao_incluido.length ? lido.nao_incluido : [...NAO_INCLUIDO_NO_SNAPSHOT],
    dados: { arquivo: ARQUIVO_DOS_DADOS, sha256: sha256(dadosGz), bytes: dadosGz.byteLength },
    docx,
  } satisfies Manifesto
  const manifestoBytes = Buffer.from(JSON.stringify(manifesto, null, 2), 'utf8')

  const pasta = pastaDoSnapshot(empresaId, carimboDoSnapshot(agora), p.motivo)
  const caminhoDados = `${pasta}/${ARQUIVO_DOS_DADOS}`
  const caminhoManifesto = `${pasta}/${ARQUIVO_DO_MANIFESTO}`
  const r1 = await subir(admin, caminhoDados, dadosGz, 'application/gzip', false)
  if (!r1.ok) throw new Error(`snapshot: não consegui gravar os dados (${r1.erro}).`)
  const r2 = await subir(admin, caminhoManifesto, manifestoBytes, 'application/json', false)
  if (!r2.ok) {
    await removerDoBucketDeSnapshots(admin, [caminhoDados])
    throw new Error(`snapshot: não consegui gravar o manifesto (${r2.erro}).`)
  }

  const bytes = dadosGz.byteLength + manifestoBytes.byteLength
  const reg = await chamarRpc(admin, 'registrar_snapshot', {
    p_empresa: empresaId,
    p_motivo: p.motivo,
    p_caminho: pasta,
    p_hash: lido.hash_empresa,
    p_impressao: lido.impressao_esquema,
    p_contagens: lido.contagens,
    p_bytes: bytes,
    p_docx: docx.length,
    p_pedido: p.pedido,
  })
  if (reg.error || typeof reg.data !== 'string') {
    await removerDoBucketDeSnapshots(admin, [caminhoDados, caminhoManifesto])
    throw new Error(`snapshot: o banco recusou o registro (${reg.error?.message ?? 'sem id'}).`)
  }
  const linhas = Object.values(lido.contagens).reduce((s, n) => s + Number(n), 0)
  return { snapshotId: reg.data, pasta, hashEmpresa: lido.hash_empresa, linhas, docx: docx.length, bytes }
}

/** Lê o manifesto de uma pasta de snapshot. */
export async function lerManifesto(admin: Admin, pasta: string): Promise<Manifesto> {
  const bruto = await baixar(admin, 'snapshots', `${pasta}/${ARQUIVO_DO_MANIFESTO}`)
  if (!bruto) throw new Error('snapshot: manifesto não encontrado.')
  const v: unknown = JSON.parse(bruto.toString('utf8'))
  if (!ehObjeto(v) || v.versao !== VERSAO_DO_SNAPSHOT) {
    throw new Error(`snapshot: versão de manifesto desconhecida (esperada ${VERSAO_DO_SNAPSHOT}).`)
  }
  return v as unknown as Manifesto
}

/** Lê e confere (sha256 do manifesto) os dados de uma pasta de snapshot. */
export async function lerDados(admin: Admin, pasta: string, manifesto: Manifesto): Promise<Record<string, unknown[]>> {
  const gz = await baixar(admin, 'snapshots', `${pasta}/${manifesto.dados.arquivo}`)
  if (!gz) throw new Error('snapshot: dados não encontrados.')
  if (sha256(gz) !== manifesto.dados.sha256) throw new Error('snapshot: o sha256 dos dados não bate com o manifesto.')
  const v: unknown = JSON.parse(gunzipSync(gz).toString('utf8'))
  if (!ehObjeto(v)) throw new Error('snapshot: dados fora da forma.')
  return v as Record<string, unknown[]>
}

/** Baixa um `.docx` guardado e confere o conteúdo pelo sha256. */
export async function lerDocxGuardado(admin: Admin, empresaId: string, sha: string): Promise<Buffer> {
  const corpo = await baixar(admin, 'snapshots', caminhoDoDocxGuardado(empresaId, sha))
  if (!corpo) throw new Error('snapshot: um .docx guardado não foi encontrado.')
  if (sha256(corpo) !== sha) throw new Error('snapshot: um .docx guardado não bate com o sha256.')
  return corpo
}

/** As pastas de snapshot de uma empresa que existem no bucket (as entradas-pasta da listagem, menos `docx`). */
async function pastasNoBucket(admin: Admin, empresaId: string): Promise<string[]> {
  const prefixo = prefixoDaEmpresa(empresaId).slice(0, -1)
  const pastas: string[] = []
  const PAGINA = 1000
  for (let offset = 0; ; offset += PAGINA) {
    const { data, error } = await admin.storage.from('snapshots').list(prefixo, { limit: PAGINA, offset })
    if (error) throw new Error(`snapshot: não consegui listar as pastas (${error.message}).`)
    for (const o of data ?? []) if (o.id === null && o.name !== 'docx') pastas.push(`${prefixo}/${o.name}`)
    if (!data || data.length < PAGINA) break
  }
  return pastas
}

/**
 * Remove pastas de snapshot (os dois arquivos de cada) e, depois, a faxina dos `.docx` que nenhum manifesto restante
 * cita nem o índice atual guarda. Devolve as contagens; nunca lança por objeto que já não existia.
 */
export async function removerPastasDeSnapshot(
  admin: Admin,
  empresaId: string,
  pastas: readonly string[],
): Promise<{ arquivos: number; docx: number; falhas: string[] }> {
  const prefixo = prefixoDaEmpresa(empresaId)
  for (const p of pastas) if (!p.startsWith(prefixo)) throw new Error('snapshot: pasta de outra empresa.')
  const caminhos = pastas.flatMap((p) => [`${p}/${ARQUIVO_DO_MANIFESTO}`, `${p}/${ARQUIVO_DOS_DADOS}`])
  const r = await removerDoBucketDeSnapshots(admin, caminhos)
  const f = await faxinaDosDocx(admin, empresaId)
  return { arquivos: r.removidos, docx: f.removidos, falhas: [...r.falhas, ...f.falhas] }
}

/** Os `.docx` guardados que nenhum manifesto restante cita e que o índice atual não guarda. */
export async function faxinaDosDocx(admin: Admin, empresaId: string): Promise<{ removidos: number; falhas: string[] }> {
  const citados = new Set<string>()
  const indice = await baixar(admin, 'snapshots', caminhoDoIndiceDeDocx(empresaId))
  if (indice) {
    try {
      const v: unknown = JSON.parse(indice.toString('utf8'))
      if (ehObjeto(v)) for (const e of Object.values(v)) if (ehObjeto(e) && typeof e.sha256 === 'string') citados.add(e.sha256)
    } catch {
      // índice ilegível: nada sai (a faxina é conservadora)
      return { removidos: 0, falhas: ['o índice dos .docx está ilegível; a faxina não removeu nada'] }
    }
  }
  for (const pasta of await pastasNoBucket(admin, empresaId)) {
    try {
      const m = await lerManifesto(admin, pasta)
      for (const d of m.docx) citados.add(d.sha256)
    } catch {
      // pasta sem manifesto legível: a faxina não sabe o que ela cita — não remove nada
      return { removidos: 0, falhas: ['uma pasta de snapshot sem manifesto legível; a faxina não removeu nada'] }
    }
  }
  const pastaDocx = `${prefixoDaEmpresa(empresaId)}docx`
  const sobras: string[] = []
  const PAGINA = 1000
  for (let offset = 0; ; offset += PAGINA) {
    const { data, error } = await admin.storage.from('snapshots').list(pastaDocx, { limit: PAGINA, offset })
    if (error) return { removidos: 0, falhas: [error.message] }
    for (const o of data ?? []) {
      const m = /^([0-9a-f]{64})\.docx$/.exec(o.name)
      if (o.id && m && !citados.has(m[1])) sobras.push(`${pastaDocx}/${o.name}`)
    }
    if (!data || data.length < PAGINA) break
  }
  return removerDoBucketDeSnapshots(admin, sobras)
}

/** A poda da rotina semanal: os semanais além dos `manter` mais recentes saem do bucket e do registro. */
export async function podarSemanais(
  admin: Admin,
  empresaId: string,
  manter: number = SEMANAIS_GUARDADOS,
): Promise<{ podados: number; docx: number; falhas: string[] }> {
  const { data, error } = await chamarRpc(admin, 'snapshots_para_podar', { p_empresa: empresaId, p_manter: manter })
  if (error) throw new Error(`poda: o banco recusou a lista (${error.message}).`)
  const linhas = data ?? []
  if (linhas.length === 0) {
    const f = await faxinaDosDocx(admin, empresaId)
    return { podados: 0, docx: f.removidos, falhas: f.falhas }
  }
  const r = await removerPastasDeSnapshot(
    admin,
    empresaId,
    linhas.map((l) => l.caminho),
  )
  if (r.falhas.length) return { podados: 0, docx: r.docx, falhas: r.falhas }
  const reg = await chamarRpc(admin, 'registrar_poda_de_snapshots', {
    p_empresa: empresaId,
    p_ids: linhas.map((l) => l.snapshot_id),
  })
  if (reg.error) return { podados: 0, docx: r.docx, falhas: [reg.error.message] }
  return { podados: Number(reg.data ?? 0), docx: r.docx, falhas: [] }
}
