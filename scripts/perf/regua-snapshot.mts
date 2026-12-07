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
//
//   …e a ponta da PORTA (decisões 6, 10 e 18): a mesma linha com `--porta [--slug=wap] [--repeticoes=10]` e a senha de
//   visualização em F68B_SENHA_PORTA (a de fixture no ensaio; a de prova em produção — gerada na hora, só na chamada).
//   O script ABRE a sessão pela porta (`relatorio_publico_abrir`, como anon, pelo HTTP), guarda o token SÓ na memória,
//   e no fim a ENCERRA (`encerrar`). Imprime, sem valor: (a) por combinação, o md5 da porta e o do operador, projetados
//   pela mesma lista, e se são iguais; (b) por pedido, n, p50, p95 e o máximo do tempo de cada chamada HTTP
//   (`--repeticoes` montagens do Consolidado e da maior filial, com "Tudo" e com a faixa inteira 1900→2999), contra o
//   teto de 2,5 s; (c) por pedido, as linhas lidas com "Tudo" e com a faixa inteira (período maior não lê linha a mais);
//   (d) por pedido, quantas respostas e linhas passaram pela forma estrita (`lerPorta` faz o safeParse de cada uma);
//   (d′) com `--html=https://<host do app>`, o HTML da página do ao vivo no ar, com a sessão no cookie: só a contagem de
//   UUIDs e de chaves de pessoa com valor (as duas têm de ser 0).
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
import { fonteDaPorta } from '../../src/lib/relatorios/fonte-porta'
import { abrirPorta, lerPorta, pedirPorta } from '../../src/lib/supabase/publico'
import { FORMA_SNAPSHOT } from '../../src/lib/queries/formas/relatorios-gerados'
import { LISTA_DAS_LEITURAS, LISTA_DO_SNAPSHOT, cabeNaLista, completarParaRender, projetarPelaLista } from '../../src/lib/relatorios/lista-branca-porta'
import { resolverPeriodo } from '../../src/lib/relatorios/periodo'
import { recorteDe, recorteDaPorta } from '../../src/lib/auth/recorte-leitura'
import { lerUnidadesDaEmpresa } from '../../src/lib/empresa/contexto'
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
// F70 — o recorte do operador é o da EMPRESA (`recorteDe` exige o contexto; o universal é só da porta).
const recorteDoOperador = recorteDe({ empresaId: EMPRESA_LEGADA_ID, unidades: await lerUnidadesDaEmpresa(db, EMPRESA_LEGADA_ID) })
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
    recorteDoOperador,
    slug,
    { de: p.de, ate: p.ate, rotulo: 'régua F68B' },
    incluirPendencias,
  )
}

const modoPorta = process.argv.includes('--porta')
if (modoPorta) {
  // a conta do operador sai SEMPRE, dê certo ou não a medição (a sessão da porta é encerrada dentro de medirPorta)
  let codigo = 0
  try {
    await medirPorta()
  } catch (erro) {
    console.error(`[regua] porta: falhou (${erro instanceof Error ? erro.message.slice(0, 160) : 'erro'})`)
    codigo = 1
  } finally {
    await db.auth.signOut()
  }
  process.exit(codigo)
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

// ---------------------------------------------------------------------------
// 5. A PONTA DA PORTA (--porta) — a equivalência de ponta a ponta, os tempos por pedido e as formas
// ---------------------------------------------------------------------------
async function medirPorta() {
  const senhaPorta = process.env.F68B_SENHA_PORTA ?? ''
  if (senhaPorta.length < 12) recusar('F68B_SENHA_PORTA ausente ou curta (a senha de visualização da prova).')
  const slugEmpresa = opcao('slug') || 'wap'
  if (!/^[a-z0-9-]{1,40}$/.test(slugEmpresa)) recusar('--slug fora do formato.')
  const repeticoes = Number(opcao('repeticoes') || '10')
  if (!Number.isInteger(repeticoes) || repeticoes < 10 || repeticoes > 30) recusar('--repeticoes entre 10 e 30 (n ≥ 10).')
  // a porta chama `relatorio_publico_*` pelo client público do app, que lê NEXT_PUBLIC_* na hora da chamada: aponta-o para
  // o MESMO projeto do alvo (só neste processo; o arquivo não muda). Em produção, NEXT_PUBLIC_* do .env.local é o ensaio.
  process.env.NEXT_PUBLIC_SUPABASE_URL = url
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = anon

  // O RELÓGIO e o CONTADOR de cada chamada à porta: o tempo HTTP inteiro (cabeçalho + corpo), as linhas e as respostas,
  // por pedido e por fase. O corpo é lido em memória só para CONTAR linhas — nada dele é impresso nem gravado.
  type Medida = { ms: number[]; respostas: number; linhas: number }
  const medidas = new Map<string, Medida>()
  let fase = 'equivalencia'
  const fetchOriginal = globalThis.fetch
  globalThis.fetch = (async (entrada: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const alvoUrl = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url
    if (!alvoUrl.includes('/rest/v1/rpc/relatorio_publico_dados')) return fetchOriginal(entrada, init)
    let pedido = '?'
    try {
      pedido = String(JSON.parse(String(init?.body ?? '{}')).p_pedido ?? '?')
    } catch {
      /* corpo que não é JSON: fica '?' */
    }
    const t0 = performance.now()
    const resposta = await fetchOriginal(entrada, init)
    const texto = await resposta.clone().text()
    const ms = performance.now() - t0
    let n = 0
    try {
      const corpo = JSON.parse(texto) as { linhas?: unknown[] }
      n = Array.isArray(corpo.linhas) ? corpo.linhas.length : 0
    } catch {
      /* fora da forma: o lerPorta reprova */
    }
    const chave = `${fase}\t${pedido}`
    const m = medidas.get(chave) ?? { ms: [], respostas: 0, linhas: 0 }
    m.ms.push(ms)
    m.respostas += 1
    m.linhas += n
    medidas.set(chave, m)
    return resposta
  }) as typeof fetch

  // A SESSÃO: aberta pela porta, como anon, pelo HTTP; o token vive só nesta variável
  const aberta = await abrirPorta(slugEmpresa, senhaPorta, 'regua-f68b')
  if (aberta.tipo !== 'aberta') recusar(`a porta não abriu (${aberta.tipo}).`)
  const token = aberta.sessao
  console.log('[regua] porta: sessão aberta (o token fica na memória)')

  const resultado: Record<string, unknown> = { alvo, ref: refDe(url), head: sha, src_sujo: sujo, medido_em: new Date().toISOString() }
  try {
    // (a) A EQUIVALÊNCIA — as 21 combinações da régua (períodos fechados no passado: o caminho as-of) MAIS o período
    // PADRÃO do ao vivo (o que a página abre sem parâmetro, terminando HOJE: o caminho rápido do estado atual — achado da
    // revisão adversarial: só períodos passados nunca exercitariam `ler_estado_atual`), as duas pontas no mesmo minuto
    const padrao = resolverPeriodo({})
    const periodosDaEquivalencia = [...PERIODOS, { rotulo: 'H', de: padrao.de, ate: padrao.ate }]
    const equivalencia: { combinacao: string; md5_porta: string; md5_operador: string; bytes: number; igual: boolean }[] = []
    for (const p of periodosDaEquivalencia) {
      for (const e of escopos) {
        const periodo = { de: p.de, ate: p.ate, rotulo: 'régua F68B' }
        const daPorta = await getSnapshotRelatorioV2(fonteDaPorta(slugEmpresa, token), recorteDaPorta(), e.slug, periodo, false)
        const doOperador = await montarOperador(e.slug, p, false)
        const pp = projetarPelaLista(daPorta, LISTA_DO_SNAPSHOT)
        const po = projetarPelaLista(doOperador, LISTA_DO_SNAPSHOT)
        // o que a página faz com o da porta: cabe na lista e passa pela forma do snapshot (lança se não)
        if (!cabeNaLista(pp, LISTA_DO_SNAPSHOT)) throw new Error(`${e.rotulo}·${p.rotulo}: o snapshot da porta não cabe na lista`)
        FORMA_SNAPSHOT.parse(completarParaRender(pp))
        const jp = canonico(pp)
        const jo = canonico(po)
        equivalencia.push({ combinacao: `${e.rotulo}·${p.rotulo}`, md5_porta: md5(jp), md5_operador: md5(jo), bytes: Buffer.byteLength(jp), igual: jp === jo })
        console.log(`[regua] porta ${e.rotulo}·${p.rotulo} ${md5(jp)} ${jp === jo ? '= operador' : '≠ operador ' + md5(jo)}`)
      }
    }
    resultado.equivalencia = equivalencia
    resultado.equivalencia_iguais = `${equivalencia.filter((x) => x.igual).length}/${equivalencia.length}`

    // (d′) O HTML DO APP NO AR (critério 9), com `--html=<origem do app>`: a página do ao vivo, com a sessão da prova no
    // cookie da porta, não pode levar ao navegador nenhum UUID (todo id interno do banco é uuid, salvo os inteiros de
    // filial e de item, que a projeção também tira) nem chave de pessoa com valor. Só contagens saem daqui.
    const origemApp = opcao('html')
    if (origemApp) {
      if (!/^https:\/\/[a-z0-9.-]+$/.test(origemApp)) throw new Error('--html: a origem tem de ser https://<host>')
      const paginas: { pagina: string; status: number; bytes: number; uuids: number; pessoa_com_valor: number; titulo: boolean }[] = []
      const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
      // a chave de pessoa com um valor que não é nulo (o JSON do RSC escapa as aspas: \"colaborador\":\"…\")
      const PESSOA = /\\?"(colaborador|setor|autor|colaboradorSetor|colaborador_setor|autorNome|gerado_por|colaborador_atual|setor_atual)\\?":\s*\\?"/g
      for (const pagina of ['geral', ...filiais.slice(0, 1).map((f) => f.slug)]) {
        const resp = await fetch(`${origemApp}/r/${slugEmpresa}/relatorios/${pagina}`, {
          headers: { cookie: `wap_porta=${token}`, 'user-agent': 'regua-f68b' },
          redirect: 'manual',
          signal: AbortSignal.timeout(60_000),
        })
        const html = await resp.text()
        paginas.push({
          pagina: pagina === 'geral' ? 'geral' : 'filial#1',
          status: resp.status,
          bytes: Buffer.byteLength(html),
          uuids: (html.match(UUID) ?? []).length,
          pessoa_com_valor: (html.match(PESSOA) ?? []).length,
          titulo: html.includes('Relatório —'),
        })
      }
      resultado.html_do_app = paginas
      for (const p of paginas)
        console.log(`[regua] html ${p.pagina}: HTTP ${p.status} · ${p.bytes} B · uuids ${p.uuids} · pessoa com valor ${p.pessoa_com_valor} · título ${p.titulo}`)
    }

    // (b)(c) OS TEMPOS — o Consolidado e a MAIOR filial (a de mais ativos), "Tudo" e a faixa inteira, n montagens cada,
    // mais as leituras da própria página (as filiais e os tipos de item)
    const contagens: { rotulo: string; slug: string; ativos: number }[] = []
    for (const [i, f] of (lidas.data ?? []).entries()) {
      const { count } = await db.from('ativos').select('id', { count: 'exact', head: true }).eq('filial_id', f.id)
      contagens.push({ rotulo: `filial#${i + 1}`, slug: f.slug, ativos: count ?? 0 })
    }
    const maior = [...contagens].sort((a, b) => b.ativos - a.ativos)[0]
    // dentro do try: LANÇA (o finally encerra a sessão da porta) — `recusar` sairia do processo sem encerrá-la
    if (!maior) throw new Error('nenhuma filial ativa para medir.')
    const tudo = resolverPeriodo({ preset: 'tudo' })
    const faixas = [
      { rotulo: 'Tudo', de: tudo.de, ate: tudo.ate },
      { rotulo: 'Faixa', de: '1900-01-01', ate: '2999-12-31' },
    ]
    for (const escopo of [{ rotulo: 'geral', slug: 'geral' }, { rotulo: maior.rotulo, slug: maior.slug }]) {
      for (const f of faixas) {
        for (let r = 0; r < repeticoes; r++) {
          fase = `tempos\t${escopo.rotulo}\t${f.rotulo}\t${r}`
          const fonte = fonteDaPorta(slugEmpresa, token)
          await Promise.all([fonte.listarFiliais(), lerPorta('ler_tipos_item', slugEmpresa, token, {})])
          await getSnapshotRelatorioV2(fonte, recorteDaPorta(), escopo.slug, { de: f.de, ate: f.ate, rotulo: f.rotulo }, false)
        }
      }
    }
    fase = 'fim'
    const pct = (xs: number[], q: number) => {
      const o = [...xs].sort((a, b) => a - b)
      return Math.round(o[Math.min(o.length - 1, Math.ceil(q * o.length) - 1)]!)
    }
    const porPedido = new Map<string, number[]>()
    const linhasPorFaixa = new Map<string, { Tudo: number; Faixa: number }>()
    const formas = new Map<string, { respostas: number; linhas: number }>()
    for (const [chave, m] of medidas) {
      const partes = chave.split('\t')
      const pedido = partes[partes.length - 1]!
      const fz = formas.get(pedido) ?? { respostas: 0, linhas: 0 }
      fz.respostas += m.respostas
      fz.linhas += m.linhas
      formas.set(pedido, fz)
      if (partes[0] !== 'tempos') continue
      porPedido.set(pedido, [...(porPedido.get(pedido) ?? []), ...m.ms])
      // as linhas da PRIMEIRA montagem do Consolidado em cada faixa
      if (partes[1] === 'geral' && partes[3] === '0') {
        const lf = linhasPorFaixa.get(pedido) ?? { Tudo: 0, Faixa: 0 }
        lf[partes[2] as 'Tudo' | 'Faixa'] += m.linhas
        linhasPorFaixa.set(pedido, lf)
      }
    }
    const TETO_MS = 2500
    const tempos = [...porPedido.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([pedido, ms]) => ({ pedido, n: ms.length, p50_ms: pct(ms, 0.5), p95_ms: pct(ms, 0.95), max_ms: Math.round(Math.max(...ms)) }))
    resultado.tempos = { escopos: ['geral', `${maior.rotulo} (a maior: ${maior.ativos} ativos)`], periodos: faixas, repeticoes, teto_ms: TETO_MS, por_pedido: tempos }
    resultado.acima_do_teto = tempos.filter((t) => t.max_ms >= TETO_MS).map((t) => t.pedido)
    // "período maior não lê linha a mais" (decisão 7), pedido a pedido — MENOS os dois de ESTADO, que por construção seguem
    // caminhos diferentes nas duas faixas (com `ate` no futuro, o fim e os sábados da série vão pelo estado ATUAL; com
    // `ate` = hoje, os sábados vão pelo as-of): para eles a comparação é a SOMA dos dois (revisão adversarial da F68B)
    const DE_ESTADO = ['ler_estado_atual', 'ler_estado_asof']
    const linhasDe = (p: string) => linhasPorFaixa.get(p) ?? { Tudo: 0, Faixa: 0 }
    resultado.linhas_tudo_x_faixa = [
      ...[...linhasPorFaixa.entries()]
        .filter(([pedido]) => !DE_ESTADO.includes(pedido))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([pedido, l]) => ({ pedido, ...l, igual: l.Tudo === l.Faixa })),
      {
        pedido: 'ler_estado_atual + ler_estado_asof (as linhas do estado, somadas)',
        Tudo: linhasDe(DE_ESTADO[0]!).Tudo + linhasDe(DE_ESTADO[1]!).Tudo,
        Faixa: linhasDe(DE_ESTADO[0]!).Faixa + linhasDe(DE_ESTADO[1]!).Faixa,
        nota: 'informativo: as duas faixas pedem o estado em datas diferentes (os sábados da série) — não entra no "igual"',
      },
    ]
    // os pedidos da lista fechada que nenhuma montagem medida chamou (não acusar é diferente de medir)
    resultado.pedidos_sem_medicao = (Object.keys(LISTA_DAS_LEITURAS) as string[]).filter((p) => !porPedido.has(p))
    resultado.formas = [...formas.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([pedido, f]) => ({ pedido, ...f }))
    for (const t of tempos) console.log(`[regua] tempo ${t.pedido.padEnd(26)} n=${t.n} p50=${t.p50_ms} p95=${t.p95_ms} max=${t.max_ms} ms`)
    console.log(`[regua] equivalência ${resultado.equivalencia_iguais} · acima de ${TETO_MS} ms: ${(resultado.acima_do_teto as string[]).join(', ') || 'nenhum'}`)
  } finally {
    // a sessão de prova sai encerrada, dê certo ou não
    try {
      const fim = await pedirPorta('encerrar', slugEmpresa, token)
      console.log(`[regua] porta: sessão encerrada (${'ok' in fim && fim.ok ? 'ok' : 'recusa'})`)
    } catch (erro) {
      console.log(`[regua] porta: o encerrar falhou (${erro instanceof Error ? erro.message.slice(0, 80) : 'erro'})`)
    }
    globalThis.fetch = fetchOriginal
  }
  if (saida) {
    mkdirSync(dirname(join(RAIZ, saida)), { recursive: true })
    writeFileSync(join(RAIZ, saida), JSON.stringify(resultado, null, 2) + '\n')
    console.log(`[regua] gravado ${saida}`)
  }
}
