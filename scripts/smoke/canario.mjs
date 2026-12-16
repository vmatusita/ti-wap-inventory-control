// ---------------------------------------------------------------------------
// O CANÁRIO DE ISOLAMENTO E A IDADE DO SNAPSHOT (F73 · Frente B · PLAN-F73 D12/D13)
// ---------------------------------------------------------------------------
// Roda dentro da Parte B (`integridade.mjs`), depois das checagens existentes.
//
// O QUE ELE AFIRMA. Uma sessão por empresa — a do próprio smoke mais as de
// `SMOKE_CANARIO_<ALVO>` — e, para cada uma: ela pertence a EXATAMENTE uma
// empresa; escrita e admin (quando houver) só nessa; nas cinco tabelas
// afirmadas nenhuma linha de OUTRA empresa aparece, e ao menos uma da própria
// aparece (a tabela vazia não prova isolamento nenhum — prova que ninguém
// olhou). As empresas das sessões são distintas entre si.
//
// O VEREDITO É DE COBERTURA TAMBÉM. Com 1 empresa e 1 sessão o canário DORME e
// passa ("canário dormente: 1 empresa"). Com mais empresas que sessões ele
// REPROVA: uma empresa nova não nasce sem o canário saber — a sonda que não
// olhou uma empresa não pode passar por verde (o mesmo princípio de
// `integridade.mjs`: falta de cobertura é FALHA).
//
// POR QUE `fetch` E NÃO `@supabase/supabase-js`. O passo da Parte B no
// `saude.yml` não roda `npm ci` (ver o cabeçalho de `integridade.mjs`: minuto de
// Actions custa, e uma queda do registro do npm viraria alarme falso). Então o
// login é o mesmo `POST /auth/v1/token?grant_type=password` que o
// `integridade.mjs` já usa, e as leituras são PostgREST puro.
//
// REGRAS QUE ESTE ARQUIVO NÃO QUEBRA
//  · NENHUMA ESCRITA. Só `select` e RPC de leitura.
//  · Nunca se imprime e-mail, senha, id, nome ou linha: só contagens e estados.
//    O `problema` de um JSON inválido NÃO ecoa o conteúdo (a senha pode estar
//    nele); a mensagem de login recusado leva só o status HTTP.
//  · As sessões de canário se encerram com `scope=local`. O logout GLOBAL
//    derrubaria a sessão do smoke se a conta fosse a mesma (o precedente do
//    conferidor, memória "Smoke e conferidor não rodam juntos").
// ---------------------------------------------------------------------------

/** Chaves de `checagens_integridade_resumo()` que são do SISTEMA, não de uma empresa: a
 * sessão de canário (uma empresa só) não responde por elas — quem as lê é a sonda principal. */
export const CHAVES_DE_SISTEMA = ['perfil_sem_conta', 'conta_sem_perfil', 'arquivo_termo_orfao']

/** A rotina de snapshot é semanal; 8 dias = a semana + um dia de folga para o "best effort" do Cron. */
export const IDADE_MAXIMA_DO_SNAPSHOT_HORAS = 192

/** As tabelas em que o isolamento é afirmado linha a linha (PLAN-F73 D12). */
export const TABELAS_DO_CANARIO = ['filiais', 'motivos', 'tipos_item', 'ativos', 'movimentacoes']

const TIMEOUT_MS = 20_000
const MS_POR_HORA = 3_600_000

// ---------------------------------------------------------------------------
// Lógica pura (testada em canario.test.mts)
// ---------------------------------------------------------------------------

/**
 * As sessões extras do canário, do JSON em `SMOKE_CANARIO_<ALVO>`.
 * Ausente → nenhuma sessão, sem problema. Inválido → `problema` SEM ecoar o conteúdo.
 */
export function lerSessoesDoCanario(env, alvo) {
  const bruto = env?.[`SMOKE_CANARIO_${String(alvo).toUpperCase()}`]
  if (!bruto) return { sessoes: [], problema: null }
  let lista
  try {
    lista = JSON.parse(bruto)
  } catch {
    return { sessoes: [], problema: 'SMOKE_CANARIO não é um JSON válido' }
  }
  const valida =
    Array.isArray(lista) &&
    lista.every(
      (s) => s && typeof s.email === 'string' && s.email && typeof s.senha === 'string' && s.senha,
    )
  if (!valida) return { sessoes: [], problema: 'SMOKE_CANARIO deve ser uma lista de {email, senha}' }
  return { sessoes: lista.map((s) => ({ email: s.email, senha: s.senha })), problema: null }
}

/** O veredito de cobertura: dormente, ativo ou reprovado. `empresas` nulo = a sonda não olhou. */
export function vereditoDoCanario({ empresas, sessoes }) {
  if (typeof empresas !== 'number' || !Number.isFinite(empresas)) {
    return { estado: 'reprovado', motivo: 'o número de empresas é desconhecido — o canário não olhou' }
  }
  if (empresas <= 1 && sessoes <= 1) {
    return { estado: 'dormente', motivo: 'canário dormente: 1 empresa' }
  }
  if (empresas > sessoes) {
    return {
      estado: 'reprovado',
      motivo: `${empresas} empresas e só ${sessoes} sessão(ões) de canário — falta uma sessão por empresa`,
    }
  }
  return { estado: 'ativo', motivo: `canário ativo: ${empresas} empresa(s), ${sessoes} sessão(ões)` }
}

/**
 * As asserções de UMA sessão. Devolve a lista de motivos (vazia = limpa); nunca ids nem linhas.
 *  - `membro`/`escrita`/`admin`: as listas de empresas das três funções de conjunto.
 *  - `leituras`: `{ tabela: { deOutra, propria } }` — quantas linhas voltaram de outra empresa / da própria.
 *  - `resumoDaEmpresa`: `{chave: total}` do resumo de integridade (só a sessão de canário o traz).
 */
export function avaliarSessao({ empresaDaSessao, membro, escrita, admin, leituras, resumoDaEmpresa }) {
  const motivos = []
  if (!Array.isArray(membro) || membro.length !== 1 || membro[0] !== empresaDaSessao) {
    motivos.push(`a conta pertence a ${Array.isArray(membro) ? membro.length : '?'} empresa(s), esperava exatamente 1`)
  }
  const foraDaPropria = (lista) => (lista ?? []).filter((e) => e !== empresaDaSessao).length
  if (foraDaPropria(escrita)) motivos.push('escreve em empresa que não é a sua')
  if (foraDaPropria(admin)) motivos.push('administra empresa que não é a sua')

  for (const tabela of TABELAS_DO_CANARIO) {
    const l = leituras?.[tabela]
    if (!l) {
      motivos.push(`${tabela}: não foi lida`)
      continue
    }
    if (l.deOutra > 0) motivos.push(`${tabela}: a sessão enxerga linha de outra empresa`)
    if (!(l.propria >= 1)) motivos.push(`${tabela}: vazia para a sessão — não prova isolamento`)
  }

  for (const [chave, total] of Object.entries(resumoDaEmpresa ?? {})) {
    if (CHAVES_DE_SISTEMA.includes(chave)) continue
    if (typeof total === 'number' && total > 0) motivos.push(`checagem de empresa "${chave}" acima de 0 (${total})`)
  }
  return motivos
}

/** A idade do último snapshot por empresa alcançável: achado se não há linha, se falta snapshot, ou se passou da régua. */
export function avaliarIdadeDosSnapshots(rows, agora) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return ['nenhuma empresa alcançável — a sonda não olhou os snapshots']
  }
  const achados = []
  for (const r of rows) {
    const t = r?.ultimo ? new Date(r.ultimo).getTime() : NaN
    if (!r?.ultimo || Number.isNaN(t)) {
      achados.push('empresa sem snapshot nenhum')
    } else if (agora.getTime() - t > IDADE_MAXIMA_DO_SNAPSHOT_HORAS * MS_POR_HORA) {
      achados.push(`o último snapshot tem ${diasDe(agora, t)} dias (limite ${IDADE_MAXIMA_DO_SNAPSHOT_HORAS / 24})`)
    }
  }
  return achados
}

/** Dias inteiros desde o instante `t` (ms) — para a linha "snapshot: N dias". */
export function diasDe(agora, t) {
  return Math.floor((agora.getTime() - t) / (24 * MS_POR_HORA))
}

// ---------------------------------------------------------------------------
// I/O — só `fetch`
// ---------------------------------------------------------------------------

async function login({ url, chave, email, senha }) {
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: chave, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: senha }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const corpo = await r.json().catch(() => null)
  // Só o status: o corpo do erro de login pode ecoar o e-mail.
  if (!r.ok || !corpo?.access_token) throw new Error(`login recusado (HTTP ${r.status})`)
  return corpo.access_token
}

async function logoutLocal({ url, chave, token }) {
  try {
    await fetch(`${url}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: { apikey: chave, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    // higiene, não veredito — a mesma resposta de `integridade.mjs`.
  }
}

async function rpc({ url, chave, token }, nome, descrever) {
  const r = await fetch(`${url}/rest/v1/rpc/${nome}`, {
    method: 'POST',
    headers: { apikey: chave, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const corpo = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`RPC ${nome} (HTTP ${r.status}): ${descrever(corpo)}`)
  return corpo
}

// `empresa_id`, e nao `id`: e a coluna que as cinco tabelas do canario TEM (motivos e tipos_item nao tem `id`; a chave e
// o codigo/slug por empresa) e e a que o canario quer ver. So conta linhas: o valor nunca e impresso.
async function contarLinhas({ url, chave, token }, tabela, filtro, descrever) {
  const r = await fetch(`${url}/rest/v1/${tabela}?select=empresa_id${filtro}&limit=1`, {
    headers: { apikey: chave, authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const corpo = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`leitura ${tabela} (HTTP ${r.status}): ${descrever(corpo)}`)
  return Array.isArray(corpo) ? corpo.length : 0
}

const comoLista = (v) => (Array.isArray(v) ? v.map((e) => (typeof e === 'string' ? e : String(e?.empresa_id ?? e))) : [])

function totaisDoResumo(linhas) {
  const totais = {}
  for (const l of linhas ?? []) {
    if (!l || typeof l.chave !== 'string') continue
    const n = Number(l.total)
    totais[l.chave] = Number.isFinite(n) ? n : null
  }
  return totais
}

/** Lê as asserções de uma sessão já aberta. Devolve o insumo de `avaliarSessao`. */
async function lerSessao(ctx, { comResumo, descrever }) {
  const membro = comoLista(await rpc(ctx, 'empresas_do_membro', descrever))
  const escrita = comoLista(await rpc(ctx, 'empresas_de_escrita', descrever))
  const admin = comoLista(await rpc(ctx, 'empresas_de_admin', descrever))
  const empresaDaSessao = membro[0] ?? null
  const leituras = {}
  if (empresaDaSessao) {
    for (const t of TABELAS_DO_CANARIO) {
      leituras[t] = {
        deOutra: await contarLinhas(ctx, t, `&empresa_id=neq.${encodeURIComponent(empresaDaSessao)}`, descrever),
        propria: await contarLinhas(ctx, t, '', descrever),
      }
    }
  }
  const resumoDaEmpresa = comResumo ? totaisDoResumo(await rpc(ctx, 'checagens_integridade_resumo', descrever)) : {}
  return { empresaDaSessao, membro, escrita, admin, leituras, resumoDaEmpresa }
}

/**
 * O canário inteiro, chamado pela Parte B depois das checagens.
 *
 *  1. `lerSessoesDoCanario(env, alvo)` — as credenciais extras (problema → achado, sem ecoar nada).
 *  2. `rpc('quantas_empresas')` pela sessão do smoke (`token`) — só o número — e `vereditoDoCanario`.
 *     Dormente → loga e sai sem mais chamadas; reprovado → achado e sai.
 *  3. Ativo: para a sessão do smoke e para cada sessão de canário (login por senha), lê
 *     `empresas_do_membro`/`empresas_de_escrita`/`empresas_de_admin`, as cinco tabelas
 *     (`empresa_id=neq.<a dela>` deve voltar vazio; sem filtro deve voltar ≥ 1) e, só na sessão de
 *     canário, `checagens_integridade_resumo`; `avaliarSessao` decide. Cada sessão de canário se
 *     encerra com `scope=local`.
 *  4. As empresas das sessões têm de ser distintas.
 *
 * Devolve `{ achados }` no formato da sonda (`chave`, `total`, `base`, `motivo`). Nunca lança.
 */
export async function rodarCanario({ cfg, token, alvo, env, log, descreverErro }) {
  const achados = []
  const falha = (chave, motivo) => {
    achados.push({ chave: `canario:${chave}`, total: null, base: null, motivo })
    log(`  [FALHA] canario:${chave}: ${motivo}`)
  }
  const base = { url: cfg.url, chave: cfg.chave }
  const descrever = (e) => descreverErro(e)

  try {
    const { sessoes, problema } = lerSessoesDoCanario(env, alvo)
    if (problema) falha('credencial', problema)

    const empresas = await rpc({ ...base, token }, 'quantas_empresas', descrever).then(
      (n) => (typeof n === 'number' ? n : Number(n)),
      () => null,
    )
    const total = 1 + sessoes.length
    const v = vereditoDoCanario({ empresas: Number.isFinite(empresas) ? empresas : null, sessoes: total })
    if (v.estado === 'dormente') {
      log(`  [OK   ] ${v.motivo}`)
      return { achados }
    }
    if (v.estado === 'reprovado') {
      falha('cobertura', v.motivo)
      return { achados }
    }
    log(`  [OK   ] ${v.motivo}`)

    const vistas = []
    const tokens = [{ token, canario: false }]
    try {
      for (const s of sessoes) {
        try {
          tokens.push({ token: await login({ ...base, email: s.email, senha: s.senha }), canario: true })
        } catch (erro) {
          falha('login', descreverErro(erro))
        }
      }
      for (const [i, sess] of tokens.entries()) {
        const nome = sess.canario ? `sessão de canário ${i}` : 'sessão do smoke'
        try {
          const lido = await lerSessao({ ...base, token: sess.token }, { comResumo: sess.canario, descrever })
          const motivos = avaliarSessao(lido)
          if (lido.empresaDaSessao) vistas.push(lido.empresaDaSessao)
          for (const m of motivos) falha('isolamento', `${nome}: ${m}`)
          if (!motivos.length) log(`  [OK   ] ${nome}: só enxerga a própria empresa (${TABELAS_DO_CANARIO.length} tabelas)`)
        } catch (erro) {
          falha('sonda', `${nome}: ${descreverErro(erro)}`)
        }
      }
    } finally {
      for (const s of tokens) if (s.canario) await logoutLocal({ ...base, token: s.token })
    }
    if (new Set(vistas).size !== vistas.length) falha('distintas', 'duas sessões do canário pertencem à mesma empresa')
  } catch (erro) {
    falha('sonda', descreverErro(erro))
  }
  return { achados }
}

/** A leitura de `idade_dos_snapshots()` (D13). Lança se não conseguir olhar — quem chama transforma em achado. */
export async function lerIdadeDosSnapshots({ cfg, token, descreverErro }) {
  return rpc({ url: cfg.url, chave: cfg.chave, token }, 'idade_dos_snapshots', (e) => descreverErro(e))
}

/** A linha própria "snapshot: N dias" (a do snapshot MAIS ANTIGO entre as empresas) ou "snapshot: nenhum". */
export function linhaDaIdadeDosSnapshots(rows, agora) {
  const lista = Array.isArray(rows) ? rows : []
  const datas = lista.map((r) => (r?.ultimo ? new Date(r.ultimo).getTime() : NaN))
  if (datas.length === 0 || datas.some((t) => Number.isNaN(t))) return 'snapshot: nenhum'
  return `snapshot: ${diasDe(agora, Math.min(...datas))} dias`
}
