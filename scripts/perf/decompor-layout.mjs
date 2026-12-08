#!/usr/bin/env node
// =====================================================================================================================
// decompor-layout.mjs — o caminho crítico do layout de `(app)` lido etapa por etapa (v1.80.1, PLAN-v1.80.1 §4)
// =====================================================================================================================
// O QUE MEDE: as idas ao Supabase que toda rota logada faz ANTES de pintar (o proxy e o layout de `src/app/(app)/layout.tsx`),
// na MESMA ordem e com o MESMO paralelismo do código, com a sessão da conta do smoke e o client anônimo (RLS valendo):
//
//   E0 proxy.getUser       — `auth.getUser()` do `src/lib/supabase/proxy.ts` (uma ida ao Auth)
//   E1 layout.getUser      — `auth.getUser()` do `getOperador` (`src/lib/auth/acesso.ts`)
//   E2 perfil ‖ contexto   — `profiles` (nome, excluido_em) em paralelo com a RPC `contexto_com_marca` (F70B — a sucessora da função do contexto da F70, que sai na contração, 0241)
//   E3 unidades ‖ vínculos — as unidades da escolhida (`filiais` id, slug, ativo) ‖ os vínculos (só de quem é operador)
//   E4 filiais do shell    — `listarFiliais` (`filiais` ativas da escolhida, por nome)
//   E5 selo                — `v_fila_pendencias` (count) ‖ a contagem de conflitos (`contarGruposConflito`), o selo da barra
//
// As etapas são SEQUENCIAIS entre si (cada uma espera a anterior, como no código); dentro de E2, E3 e E5 as leituras correm
// em paralelo e a etapa vale o tempo da mais lenta. Cada leitura também é medida sozinha (o "parcial"), para dizer QUAL das
// paralelas manda na etapa. O tempo é medido DAQUI (a rede desta máquina até o Supabase, não a da Vercel), então o que vale
// é o PESO relativo de cada etapa, não o valor absoluto contra o TTFB do medir.mjs.
//
// Método: 2 passadas de aquecimento + 11 rodadas; mediana e p95 por etapa. Só leitura. Nenhum id, e-mail, nome ou slug vai
// para a saída — só o cargo da sessão, o modo do selo, contagens de linhas e tempos.
//
// Uso:   node scripts/perf/decompor-layout.mjs --rotulo antes-v1.80.1 --saida docs/v1.80.1-evidencias/tempo/decompor-antes.json
// Ambiente: a MESMA cascata do medir.mjs (PERF_* → SMOKE_* → NEXT_PUBLIC_*, `.env.local`). Nunca em paralelo com o smoke, o
// conferidor ou o medir.mjs (a mesma conta; ata F70 (ff)). Sai com `signOut({ scope: 'local' })`, que não derruba as outras
// sessões da conta.
// =====================================================================================================================

import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..')

function carregarEnvArquivo(caminho) {
  if (!existsSync(caminho)) return
  for (const linha of readFileSync(caminho, 'utf8').split(/\r?\n/)) {
    const texto = linha.trim()
    if (!texto || texto.startsWith('#')) continue
    const corte = texto.indexOf('=')
    if (corte <= 0) continue
    const chave = texto.slice(0, corte).trim()
    if (process.env[chave] !== undefined) continue
    let valor = texto.slice(corte + 1).trim()
    if (valor.length >= 2 && ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))))
      valor = valor.slice(1, -1)
    process.env[chave] = valor
  }
}
carregarEnvArquivo(join(RAIZ, '.env.local'))

const argv = process.argv.slice(2)
const opcao = (nome, padrao) => {
  const i = argv.indexOf(`--${nome}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : padrao
}
const inteiro = (v, padrao) => {
  const n = Number(String(v ?? '').trim())
  return v !== undefined && String(v).trim() !== '' && Number.isInteger(n) && n >= 0 ? n : padrao
}
const ROTULO = opcao('rotulo', 'decomposicao')
const SAIDA = opcao('saida', '')
const RODADAS = inteiro(opcao('rodadas'), 11)
const AQUECIMENTO = inteiro(opcao('aquecimento'), 2)

const urlSupabase = process.env.PERF_SUPABASE_URL || process.env.SMOKE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const chaveAnon =
  process.env.PERF_SUPABASE_ANON_KEY || process.env.SMOKE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
const email = process.env.PERF_EMAIL || process.env.SMOKE_EMAIL || ''
const senha = process.env.PERF_SENHA || process.env.SMOKE_SENHA || ''

const log = (m) => process.stdout.write(`${m}\n`)

function falhar(msg) {
  log(`ERRO: ${msg}`)
  process.exit(1)
}

/** Mede uma promessa: devolve { ms, valor } e LANÇA se o PostgREST/Auth devolveu erro (medição com erro não vale). */
async function cronometrar(rotulo, fn) {
  const t0 = performance.now()
  const r = await fn()
  const ms = performance.now() - t0
  if (r?.error) throw new Error(`${rotulo}: ${r.error.message ?? String(r.error)}`)
  return { ms, valor: r }
}

const mediana = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length === 0 ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const p95 = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length === 0 ? null : s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)]
}
const r1 = (x) => (x === null ? null : Math.round(x * 10) / 10)

async function main() {
  const faltando = []
  if (!urlSupabase) faltando.push('SUPABASE_URL')
  if (!chaveAnon) faltando.push('SUPABASE_ANON_KEY')
  if (!email) faltando.push('SMOKE_EMAIL')
  if (!senha) faltando.push('SMOKE_SENHA')
  if (faltando.length) falhar(`faltam ${faltando.join(', ')}`)

  const db = createClient(urlSupabase, chaveAnon, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: login, error: erroLogin } = await db.auth.signInWithPassword({ email, password: senha })
  if (erroLogin || !login?.session) falhar(`login recusado (${erroLogin?.message ?? 'sem sessão'})`)

  let cargo = null
  let modoSelo = null
  const contagens = {}

  /** Uma passada do caminho crítico; devolve os tempos por etapa e por leitura. */
  async function passada() {
    const t = {}
    const parcial = {}
    const ini = performance.now()

    // E0 — o proxy
    parcial.proxy_getUser = (await cronometrar('proxy.getUser', () => db.auth.getUser())).ms
    t.E0_proxy_getUser = parcial.proxy_getUser

    // E1 — o getUser do getOperador
    const e1 = await cronometrar('layout.getUser', () => db.auth.getUser())
    t.E1_layout_getUser = e1.ms
    const userId = e1.valor.data.user.id

    // E2 — perfil ‖ contexto_com_marca
    let t0 = performance.now()
    const [perfil, contexto] = await Promise.all([
      cronometrar('profiles', () => db.from('profiles').select('nome, excluido_em').eq('id', userId).maybeSingle()),
      cronometrar('contexto_com_marca', () => db.rpc('contexto_com_marca', {})),
    ])
    t.E2_perfil_contexto = performance.now() - t0
    parcial.profiles = perfil.ms
    parcial.contexto_com_marca = contexto.ms
    const escolhida = (contexto.valor.data ?? []).find((l) => l.escolhida)
    if (!escolhida) throw new Error('contexto sem escolhida')
    const empresaId = escolhida.id
    cargo = escolhida.papel

    // E3 — unidades da escolhida ‖ vínculos (só operador)
    t0 = performance.now()
    const lerVinculos = async () => {
      if (cargo !== 'operador') return { ms: 0, valor: { data: [] } }
      const m = await cronometrar('membros', () =>
        db.from('membros').select('id').eq('profile_id', userId).eq('empresa_id', empresaId).maybeSingle(),
      )
      if (!m.valor.data) return m
      const v = await cronometrar('operador_filiais', () =>
        db.from('operador_filiais').select('filial_id').eq('membro_id', m.valor.data.id),
      )
      return { ms: m.ms + v.ms, valor: v.valor }
    }
    const [unidades, vinculos] = await Promise.all([
      cronometrar('filiais.unidades', () => db.from('filiais').select('id, slug, ativo').eq('empresa_id', empresaId).order('id')),
      lerVinculos(),
    ])
    t.E3_unidades_vinculos = performance.now() - t0
    parcial.filiais_unidades = unidades.ms
    parcial.vinculos = vinculos.ms
    const idsDaEscolhida = (unidades.valor.data ?? []).map((u) => u.id)
    const ativasDaEscolhida = (unidades.valor.data ?? []).filter((u) => u.ativo).map((u) => u.id)
    const vinculadas = (vinculos.valor.data ?? []).map((v) => v.filial_id)

    // E4 — as filiais do shell (listarFiliais)
    const shell = await cronometrar('filiais.shell', () =>
      db.from('filiais').select('id, slug, nome, cidade').eq('ativo', true).eq('empresa_id', empresaId).order('nome'),
    )
    t.E4_filiais_shell = shell.ms
    parcial.filiais_shell = shell.ms

    // E5 — o selo: v_fila_pendencias (count) ‖ conflitos. O recorte do padrão do cargo (selecaoDeUnidadesPorSlug sem
    // parâmetro): admin/dev/consulta = `todas`; operador = as vinculadas ativas (a lista).
    const lista = cargo === 'operador' ? vinculadas.filter((id) => ativasDaEscolhida.includes(id)) : null
    modoSelo = lista === null ? 'todas' : lista.length === 1 ? 'lista-1' : lista.length === 0 ? 'nenhuma' : 'lista-n'
    t0 = performance.now()
    const contarPendencias = () => {
      const q = db.from('v_fila_pendencias').select('id', { count: 'exact', head: true })
      if (lista === null) return idsDaEscolhida.length ? q.in('filial_id', idsDaEscolhida) : q.is('filial_id', null).not('filial_id', 'is', null)
      return lista.length ? q.in('filial_id', lista) : q.is('filial_id', null).not('filial_id', 'is', null)
    }
    const contarConflitos = async () => {
      if (lista === null)
        return cronometrar('conflitos.grupos', () =>
          db.from('v_conflitos_filiais_grupos').select('chave', { count: 'exact', head: true }).eq('empresa', empresaId),
        )
      if (lista.length === 0) return { ms: 0, valor: { count: 0 } }
      if (lista.length === 1)
        return cronometrar('conflitos.lados', () =>
          db.from('v_conflitos_filiais').select('chave', { count: 'exact', head: true }).eq('filial_id', lista[0]),
        )
      // com duas ou mais: as chaves distintas (a varredura paginada de contarGruposConflito, uma página na prática)
      return cronometrar('conflitos.chaves', () => db.from('v_conflitos_filiais').select('chave').in('filial_id', lista))
    }
    const [pend, conf] = await Promise.all([cronometrar('v_fila_pendencias', contarPendencias), contarConflitos()])
    t.E5_selo = performance.now() - t0
    parcial.selo_pendencias = pend.ms
    parcial.selo_conflitos = conf.ms
    contagens.pendencias = pend.valor.count ?? null
    contagens.conflitos = conf.valor.count ?? (Array.isArray(conf.valor.data) ? new Set(conf.valor.data.map((l) => l.chave)).size : null)

    t.total = performance.now() - ini
    return { t, parcial }
  }

  log('---------------------------------------------------------------')
  log(`Decomposição do layout de (app) · rótulo "${ROTULO}"`)
  log(`Método: ${AQUECIMENTO} aquecimento(s) + ${RODADAS} rodada(s)`)
  log('---------------------------------------------------------------')
  for (let i = 0; i < AQUECIMENTO; i++) {
    await passada()
    log(`  aquecimento ${i + 1}/${AQUECIMENTO} concluído`)
  }
  const amostras = []
  for (let i = 0; i < RODADAS; i++) {
    amostras.push(await passada())
    log(`  rodada ${i + 1}/${RODADAS} concluída`)
  }

  const resumir = (chave, campo) => {
    const xs = amostras.map((a) => a[campo][chave])
    return { p50_ms: r1(mediana(xs)), p95_ms: r1(p95(xs)) }
  }
  const etapas = Object.fromEntries(Object.keys(amostras[0].t).map((k) => [k, resumir(k, 't')]))
  const leituras = Object.fromEntries(Object.keys(amostras[0].parcial).map((k) => [k, resumir(k, 'parcial')]))
  const totalP50 = etapas.total.p50_ms
  const peso = Object.fromEntries(
    Object.entries(etapas)
      .filter(([k]) => k !== 'total')
      .map(([k, v]) => [k, totalP50 ? Math.round((v.p50_ms / totalP50) * 1000) / 10 : null]),
  )

  const resultado = {
    rotulo: ROTULO,
    quando: new Date().toISOString(),
    metodo: { aquecimento: AQUECIMENTO, rodadas: RODADAS, origem: 'esta máquina → Supabase (peso relativo; não é o TTFB da Vercel)' },
    sessao: { cargo, modo_do_selo: modoSelo },
    contagens,
    etapas,
    peso_percentual_p50: peso,
    leituras,
  }

  log('')
  log('etapa                       p50 (ms)   p95 (ms)   peso p50')
  for (const [k, v] of Object.entries(etapas))
    log(`  ${k.padEnd(26)}${String(v.p50_ms).padStart(9)}${String(v.p95_ms).padStart(11)}${k === 'total' ? '' : `${String(peso[k]).padStart(9)} %`}`)
  log('')
  log('leitura (sozinha)           p50 (ms)   p95 (ms)')
  for (const [k, v] of Object.entries(leituras)) log(`  ${k.padEnd(26)}${String(v.p50_ms).padStart(9)}${String(v.p95_ms).padStart(11)}`)
  log('')
  log(`sessão: cargo ${cargo}, selo no modo ${modoSelo}; contagens do selo: pendências ${contagens.pendencias}, conflitos ${contagens.conflitos}`)

  if (SAIDA) {
    const destino = resolve(RAIZ, SAIDA)
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, `${JSON.stringify(resultado, null, 2)}\n`)
    log(`resultado em ${SAIDA}`)
  }

  // `local`: encerra só ESTA sessão — o `signOut()` padrão é global e derrubaria a de qualquer outro script da mesma conta.
  await db.auth.signOut({ scope: 'local' })
  log('  sessão encerrada (signOut local).')
}

main().catch((e) => {
  log(`ERRO: ${e?.message ?? String(e)}`)
  process.exit(1)
})
