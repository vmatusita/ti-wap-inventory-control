// =============================================================================
// regua-snapshot.mts — a RÉGUA do "nada muda para o operador" (F68B · decisão 11) e a equivalência de ponta a ponta
// (F68B · decisão 10)
// =============================================================================
// POR QUE ELE EXISTE
//
// A F68B troca o `client` de `getSnapshotRelatorioV2` por uma FONTE DE LEITURA. Para o operador isso é uma
// refatoração pura: o snapshot ao vivo dele tem de sair IDÊNTICO antes e depois. A régua é o md5 do snapshot montado
// com a sessão de uma conta real (a do smoke em produção; a persona fictícia `seed.consulta` no ensaio), para
// combinações FIXAS (o Consolidado e cada filial ativa × três períodos fechados no passado). Tirada pelo código da
// `main` antes do primeiro commit de código, de novo pelo código da branch, e de novo depois do deploy.
//
// E, com `--porta`, a ponta da PORTA: o mesmo snapshot montado pela fonte da porta (`relatorio_publico_dados`, como
// `anon`, com o token de uma sessão aberta FORA deste script e entregue por variável de ambiente), projetado por
// `LISTA_DO_SNAPSHOT`, comparado com o do operador montado SEM pendências e projetado pela MESMA lista.
//
// A SAÍDA não tem valor: por combinação, o rótulo por NÚMERO DE ORDEM (`filial#3`), o md5 do JSON canônico (chaves
// ordenadas) e o tamanho em bytes. O JSON nunca vai para o disco nem para a tela.
//
// USO
//   NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/perf/regua-snapshot.mts \
//     --alvo=ensaio|producao [--saida=docs/f68b-evidencias/...json]
// =============================================================================

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/lib/types/database'
import { getSnapshotRelatorioV2 } from '../../src/lib/relatorios/montagem/snapshot'
import { fonteDoOperador } from '../../src/lib/queries/relatorios/fonte-operador'
import { recorteDe } from '../../src/lib/auth/recorte-leitura'
import { EMPRESA_LEGADA_ID } from '../../src/lib/auth/empresa-legada'
import { idsDeFiliais } from '../formas/filiais-da-matriz'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const opcao = (nome: string) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
function recusar(motivo: string): never {
  console.error(`[regua] RECUSADO: ${motivo}`)
  process.exit(2)
}
const refDe = (url: string) => {
  try {
    return new URL(url).hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

// ---------------------------------------------------------------------------
// 1. Alvo e identidade (o molde de scripts/formas/conferir.mts) — ANTES da primeira leitura
// ---------------------------------------------------------------------------
const alvo = opcao('alvo')
if (alvo !== 'ensaio' && alvo !== 'producao') recusar('informe --alvo=ensaio ou --alvo=producao.')
const saida = opcao('saida')
const refEnsaio = process.env.SEED_PROJECT_REF ?? ''
if (!refEnsaio) recusar('SEED_PROJECT_REF ausente (rode com --env-file=.env.local).')
const envGuard = readFileSync(join(RAIZ, 'scripts', 'env-guard.ts'), 'utf8')
const refsProducao = [...(/REFS_DE_PRODUCAO_CONHECIDOS\s*=\s*\[([^\]]*)\]/.exec(envGuard)?.[1] ?? '').matchAll(/'([a-z0-9]+)'/g)].map((m) => m[1])
if (refsProducao.length === 0) recusar('não li REFS_DE_PRODUCAO_CONHECIDOS de scripts/env-guard.ts.')

let url = ''
let anon = ''
let email = ''
let senha = ''
if (alvo === 'ensaio') {
  url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  email = opcao('persona') || 'seed.consulta@wap.ind.br'
  if (!/^seed\.[a-z]+@wap\.ind\.br$/.test(email)) recusar('no ensaio a persona tem de ser FICTÍCIA (seed.<x>@wap.ind.br).')
  senha = /const\s+SENHA_PERFIS_SEED\s*=\s*['"]([^'"]+)['"]/.exec(readFileSync(join(RAIZ, 'scripts', 'seed.ts'), 'utf8'))?.[1] ?? ''
  if (refDe(url) !== refEnsaio) recusar('o ref de NEXT_PUBLIC_SUPABASE_URL não é o SEED_PROJECT_REF.')
  if (refsProducao.includes(refDe(url))) recusar('o ref do "ensaio" é um ref de produção conhecido.')
} else {
  url = process.env.SMOKE_SUPABASE_URL ?? ''
  anon = process.env.SMOKE_SUPABASE_ANON_KEY ?? ''
  email = process.env.SMOKE_EMAIL ?? ''
  senha = process.env.SMOKE_SENHA ?? ''
  if (!url || !anon || !email || !senha) recusar('faltam SMOKE_SUPABASE_URL/ANON_KEY/EMAIL/SENHA.')
  if (refDe(url) === refEnsaio) recusar('SMOKE_SUPABASE_URL aponta para o ENSAIO — não é produção.')
  if (!refsProducao.includes(refDe(url))) recusar('o ref de SMOKE_SUPABASE_URL não é um ref de produção conhecido.')
}
if (!url || !anon || !senha) recusar('credencial incompleta para o alvo.')

const sha = execSync('git rev-parse --short HEAD', { cwd: RAIZ }).toString().trim()
const sujo = execSync('git status --porcelain -- src', { cwd: RAIZ }).toString().trim() !== ''
console.log(`[regua] alvo ${alvo.toUpperCase()} · ref ${refDe(url)} · HEAD ${sha}${sujo ? ' (+ src com mudança não commitada)' : ''} · só leitura`)

// ---------------------------------------------------------------------------
// 2. Sessão e as combinações
// ---------------------------------------------------------------------------
const db = createClient<Database>(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
{
  const { data, error } = await db.auth.signInWithPassword({ email, password: senha })
  if (error || !data?.session) recusar(`login recusado (${error?.status ?? '?'} ${error?.code ?? ''}).`)
}
console.log('[regua] login ok')

// As filiais ATIVAS da empresa (as abas do ao vivo), por id — o rótulo é o número de ordem, nunca o slug.
const lidas = await db
  .from('filiais')
  .select('id, slug', { count: 'exact' })
  .eq('empresa_id', EMPRESA_LEGADA_ID)
  .eq('ativo', true)
  .order('id', { ascending: true })
idsDeFiliais({ data: lidas.data, error: lidas.error, count: lidas.count }, 'filiais da régua')
const filiais = (lidas.data ?? []).map((f, i) => ({ rotulo: `filial#${i + 1}`, slug: f.slug }))
const escopos = [{ rotulo: 'geral', slug: 'geral' }, ...filiais]

// Três períodos FECHADOS no passado (fixos: a mesma régua em todas as rodadas da fase): a semana útil anterior ao
// início da F68B (granularidade dia), um mês fechado (semana) e jan–out (mês, com a série do estado de 6 pontos).
const PERIODOS = [
  { rotulo: 'S', de: '2026-11-23', ate: '2026-11-27' },
  { rotulo: 'M', de: '2026-10-01', ate: '2026-10-31' },
  { rotulo: 'A', de: '2026-01-01', ate: '2026-10-31' },
] as const

// ---------------------------------------------------------------------------
// 3. O md5 canônico (chaves ordenadas; `undefined` some, como no JSON.stringify)
// ---------------------------------------------------------------------------
function canonico(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null'
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : canonico(x))).join(',')}]`
  const obj = v as Record<string, unknown>
  const chaves = Object.keys(obj).filter((k) => obj[k] !== undefined).sort()
  return `{${chaves.map((k) => `${JSON.stringify(k)}:${canonico(obj[k])}`).join(',')}}`
}
const md5 = (s: string) => createHash('md5').update(s).digest('hex')

// ---------------------------------------------------------------------------
// 4. A montagem do OPERADOR — o adaptador é o único ponto que muda com a assinatura de getSnapshotRelatorioV2
// ---------------------------------------------------------------------------
async function montarOperador(slug: string, p: { de: string; ate: string }, incluirPendencias: boolean) {
  return getSnapshotRelatorioV2(
    fonteDoOperador(db, EMPRESA_LEGADA_ID),
    recorteDe({ papel: 'consulta' }),
    slug,
    { de: p.de, ate: p.ate, rotulo: 'régua F68B' },
    incluirPendencias,
  )
}

type Linha = { combinacao: string; md5: string; bytes: number; md5_sem_pendencias: string; pendencias: number }
const linhas: Linha[] = []
const inicio = Date.now()
for (const p of PERIODOS) {
  for (const e of escopos) {
    const s = await montarOperador(e.slug, p, true)
    const json = canonico(s)
    const { pendencias, ...sem } = s as unknown as Record<string, unknown> & { pendencias: unknown[] }
    linhas.push({
      combinacao: `${e.rotulo}·${p.rotulo}`,
      md5: md5(json),
      bytes: Buffer.byteLength(json),
      md5_sem_pendencias: md5(canonico(sem)),
      pendencias: Array.isArray(pendencias) ? pendencias.length : -1,
    })
    console.log(`[regua] ${e.rotulo}·${p.rotulo} ${md5(json)} ${Buffer.byteLength(json)} B`)
  }
}
const resultado = {
  alvo,
  ref: refDe(url),
  head: sha,
  src_sujo: sujo,
  medido_em: new Date().toISOString(),
  duracao_s: Math.round((Date.now() - inicio) / 100) / 10,
  periodos: PERIODOS,
  combinacoes: linhas,
  md5_de_tudo: md5(linhas.map((l) => `${l.combinacao}\t${l.md5}`).join('\n')),
}
console.log(`[regua] ${linhas.length} combinações · md5 de tudo ${resultado.md5_de_tudo} · ${resultado.duracao_s}s`)
if (saida) {
  mkdirSync(dirname(join(RAIZ, saida)), { recursive: true })
  writeFileSync(join(RAIZ, saida), JSON.stringify(resultado, null, 2) + '\n')
  console.log(`[regua] gravado ${saida}`)
}
await db.auth.signOut()
