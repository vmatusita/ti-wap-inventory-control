import { describe, expect, it } from 'vitest'
import { decidirLoginNoAuth, type DecisaoLogin, type EventoDeConta } from '@/lib/auth/conta-compartilhada'
import {
  ESCOPO_LOGIN_NAO_CONVERGIU,
  ESCOPO_LOGIN_SEM_RELEITURA,
  MAX_ESCRITAS_LOGIN,
  loginBloqueadoDesejado,
  reconciliarLogin,
  type DependenciasReconciliacao,
  type ResultadoReconciliacao,
} from '@/lib/auth/login-desejado'

// F70C (09/12/2026) — A RECONCILIAÇÃO DO LOGIN, contra os entrelaçamentos de corrida (decisão 09/12-3 do Johnny;
// PLAN-F70C §2.3, D12). O modelo: um Auth FALSO (um booleano por conta, escrito num instante) e um banco FALSO (os vínculos
// da conta por empresa); cada AÇÃO é commit → escrita no Auth → releitura (→ escrita → releitura, até MAX_ESCRITAS_LOGIN).
// Cada passo de cada ação PARA num rótulo (`cT1`, `aT1#1`, `rT1#1`, …) e só anda quando o roteiro o libera — a ordem é
// do teste, não do relógio. A propriedade: depois que todas as ações terminam, o Auth = o desejado do banco depois do
// último commit, OU alguma ação registrou a falha (e avisou).
//
// Três graus: (1) a tabela E1–E9 do PLAN, cada uma numa ordem fixa; (2) a BUSCA EXAUSTIVA — toda ordem possível dos passos
// de duas ações, em cinco configurações de partida; (3) o contraste: a mesma busca com o app de antes (uma escrita, sem
// releitura) ACHA a divergência — o teste não passa por vacuidade.

// --------------------------------------------------------------------------------------------------- o banco falso
type Mundo = {
  /** empresa → o vínculo da conta lá está ATIVO? (inativo e encerrado são `false`) */
  vinculos: Map<string, boolean>
  /** o Auth: a conta está bloqueada? */
  authBloqueada: boolean
  /** as falhas registradas, `ação:escopo` */
  falhas: string[]
}

function mundo(vinculos: Record<string, boolean>, authBloqueada: boolean): Mundo {
  return { vinculos: new Map(Object.entries(vinculos)), authBloqueada, falhas: [] }
}

function desejado(m: Mundo): boolean | null {
  return loginBloqueadoDesejado({
    perfilArquivado: false,
    plataforma: false,
    vinculos: [...m.vinculos.values()].map((ativo) => ({ ativo })),
  })
}

type Mudanca = { empresa: string; ativo: boolean; evento: EventoDeConta }

/** O commit, atômico (a trava por conta serializa no banco): lê "tinha", grava, lê "tem" — a decisão sai daí. */
function commitar(m: Mundo, mud: Mudanca): DecisaoLogin {
  const tinha = [...m.vinculos.values()].some(Boolean)
  m.vinculos.set(mud.empresa, mud.ativo)
  const tem = [...m.vinculos.values()].some(Boolean)
  return decidirLoginNoAuth(mud.evento, { tinhaVinculoAtivo: tinha, temVinculoAtivo: tem })
}

// --------------------------------------------------------------------------------------------------- a agenda
const assentar = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve()
}

class Agenda {
  private paradas = new Map<string, () => void>()
  /** O dublê chega num passo e fica parado até o roteiro liberar este rótulo. */
  parar(rotulo: string): Promise<void> {
    if (this.paradas.has(rotulo)) throw new Error(`passo repetido: ${rotulo}`)
    return new Promise((liberar) => this.paradas.set(rotulo, liberar))
  }
  pendentes(): string[] {
    return [...this.paradas.keys()]
  }
  async liberar(rotulo: string): Promise<void> {
    await assentar()
    const f = this.paradas.get(rotulo)
    if (!f) throw new Error(`o passo ${rotulo} não chegou (pendentes: ${this.pendentes().join(', ') || 'nenhum'})`)
    this.paradas.delete(rotulo)
    f()
    await assentar()
  }
}

type Falha = 'atrasada' | 'perdida' | null
type Opcoes = {
  /** a n-ésima escrita desta ação: 'perdida' = erro e nada aplicado; 'atrasada' = erro, mas o Auth aplica depois */
  falharEscrita?: (n: number) => Falha
  relerSemResposta?: boolean
  /** a releitura devolve um valor forçado (o banco "mudando" sem parar) */
  relerForcado?: (ultimoEscrito: boolean | null) => boolean | null
}

type Reconciliador = (deps: DependenciasReconciliacao, decisao: DecisaoLogin) => Promise<ResultadoReconciliacao>

/** O app de ANTES da F70C: uma escrita, sem releitura — só para o contraste. */
const ingenuo: Reconciliador = async (deps, decisao) => {
  if (decisao.falha) return 'sem-resposta'
  if (decisao.acao === 'nada') return 'mantido'
  return (await deps.escrever(decisao.acao === 'banir')) ? 'ok' : 'falhou'
}

function iniciarAcao(
  nome: string,
  m: Mundo,
  ag: Agenda,
  mud: Mudanca | DecisaoLogin,
  opcoes: Opcoes = {},
  reconciliar: Reconciliador = reconciliarLogin,
) {
  let escritas = 0
  let releituras = 0
  let ultimoEscrito: boolean | null = null
  let fim: ResultadoReconciliacao | null = null
  const registros: string[] = []
  const deps: DependenciasReconciliacao = {
    async escrever(bloquear) {
      escritas++
      const n = escritas
      await ag.parar(`a${nome}#${n}`)
      ultimoEscrito = bloquear
      const falha = opcoes.falharEscrita?.(n) ?? null
      if (falha === 'perdida') return false
      if (falha === 'atrasada') {
        void ag.parar(`atraso${nome}#${n}`).then(() => {
          m.authBloqueada = bloquear
        })
        return false
      }
      m.authBloqueada = bloquear
      return true
    },
    async reler() {
      releituras++
      await ag.parar(`r${nome}#${releituras}`)
      if (opcoes.relerSemResposta) return { ok: false }
      if (opcoes.relerForcado) return { ok: true, desejado: opcoes.relerForcado(ultimoEscrito) }
      return { ok: true, desejado: desejado(m) }
    },
    registrarFalha(escopo) {
      registros.push(escopo)
      m.falhas.push(`${nome}:${escopo}`)
    },
  }
  const promessa = (async () => {
    let decisao: DecisaoLogin
    if ('evento' in mud) {
      await ag.parar(`c${nome}`)
      decisao = commitar(m, mud)
    } else {
      decisao = mud
    }
    fim = await reconciliar(deps, decisao)
    return fim
  })()
  return {
    promessa,
    terminou: () => fim !== null,
    resultado: () => fim,
    escritas: () => escritas,
    releituras: () => releituras,
    registros,
  }
}

type Acao = ReturnType<typeof iniciarAcao>

/** Libera o que sobrou, na ordem em que chegou (FIFO); os rótulos `adiar` só no fim. */
async function drenar(ag: Agenda, acoes: Acao[], adiar: string[] = []) {
  for (let i = 0; i < 200; i++) {
    await assentar()
    const p = ag.pendentes().filter((r) => !adiar.includes(r))
    if (p.length === 0) break
    await ag.liberar(p[0])
  }
  for (const r of adiar) if (ag.pendentes().includes(r)) await ag.liberar(r)
  await assentar()
  for (const a of acoes) expect(a.terminou(), 'uma ação ficou parada sem passo pendente').toBe(true)
  return Promise.all(acoes.map((a) => a.promessa))
}

/** A propriedade: o Auth = o desejado depois do último commit, ou alguma ação registrou a falha. */
function convergiuOuAvisou(m: Mundo) {
  const d = desejado(m)
  if (m.falhas.length > 0) return true
  return d === null || m.authBloqueada === d
}

/**
 * A propriedade ESTRITA da busca exaustiva (que não injeta falha): o Auth = o desejado depois do último commit, sem a saída
 * "alguém avisou" — uma falha registrada por qualquer ação não pode esconder a divergência (revisão adversarial da F70C).
 */
function convergiu(m: Mundo) {
  const d = desejado(m)
  return m.falhas.length === 0 && (d === null || m.authBloqueada === d)
}

const DESATIVA_A: Mudanca = { empresa: 'A', ativo: false, evento: 'desativou' }
const REATIVA_B: Mudanca = { empresa: 'B', ativo: true, evento: 'reativou' }

// ===================================================================================================== o desejado
describe('loginBloqueadoDesejado — a regra (o mesmo que login_bloqueio_desejado no banco)', () => {
  const base = { perfilArquivado: false, plataforma: false }
  it('bloqueada ⇔ tem vínculo e NENHUM ativo', () => {
    expect(loginBloqueadoDesejado({ ...base, vinculos: [{ ativo: true }] })).toBe(false)
    expect(loginBloqueadoDesejado({ ...base, vinculos: [{ ativo: false }, { ativo: true }] })).toBe(false)
    expect(loginBloqueadoDesejado({ ...base, vinculos: [{ ativo: false }] })).toBe(true)
    expect(loginBloqueadoDesejado({ ...base, vinculos: [{ ativo: false }, { ativo: false }] })).toBe(true)
  })
  it('não se mexe (null): sem perfil, perfil arquivado, plataforma, sem vínculo nenhum', () => {
    expect(loginBloqueadoDesejado(null)).toBeNull()
    expect(loginBloqueadoDesejado({ ...base, perfilArquivado: true, vinculos: [{ ativo: false }] })).toBeNull()
    expect(loginBloqueadoDesejado({ ...base, plataforma: true, vinculos: [] })).toBeNull()
    expect(loginBloqueadoDesejado({ ...base, vinculos: [] })).toBeNull()
  })
})

// ===================================================================================================== E1–E9
describe('reconciliarLogin — a tabela E1–E9 do PLAN, cada uma numa ordem fixa', () => {
  it('E1: cT1 aT1(ban) cT2 rT1 … — T1 relê depois do commit de T2 e desfaz o próprio ban', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT1', 'aT1#1', 'cT2', 'rT1#1']) await ag.liberar(p)
    await drenar(ag, [t1, t2])
    expect(m.authBloqueada).toBe(false)
    expect(desejado(m)).toBe(false)
    expect(m.falhas).toEqual([])
  })

  it('E2: cT1 cT2 aT2(unban) aT1(ban) — o caso que trancava a pessoa fora de B; T1 relê, vê "liberada" e reescreve', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT1', 'cT2', 'aT2#1', 'aT1#1']) await ag.liberar(p)
    expect(m.authBloqueada).toBe(true) // o instante da divergência
    const r = await drenar(ag, [t1, t2])
    expect(m.authBloqueada).toBe(false)
    expect(r).toEqual(['ok', 'ok'])
    expect(t1.escritas()).toBe(2)
  })

  it('E3: cT2 cT1 — B reativa antes, A desativa depois: ninguém escreve no Auth', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT2', 'cT1']) await ag.liberar(p)
    const r = await drenar(ag, [t1, t2])
    expect(r).toEqual(['mantido', 'mantido'])
    expect(t1.escritas() + t2.escritas() + t1.releituras() + t2.releituras()).toBe(0)
    expect(m.authBloqueada).toBe(false)
  })

  it('E4: tudo em série (cT1 aT1 rT1 cT2 aT2 rT2) — cada uma escreve uma vez e confirma', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT1', 'aT1#1', 'rT1#1', 'cT2', 'aT2#1', 'rT2#1']) await ag.liberar(p)
    const r = await drenar(ag, [t1, t2])
    expect(r).toEqual(['ok', 'ok'])
    expect([t1.escritas(), t2.escritas()]).toEqual([1, 1])
    expect(m.authBloqueada).toBe(false)
  })

  it('E5: cT1 cT2 aT1 rT1 aT2 rT2 — certo por acaso antes; agora T1 desfaz o próprio ban (2ª escrita)', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT1', 'cT2', 'aT1#1', 'rT1#1', 'aT2#1', 'rT2#1']) await ag.liberar(p)
    const r = await drenar(ag, [t1, t2])
    expect(r).toEqual(['ok', 'ok'])
    expect(t1.escritas()).toBe(2)
    expect(m.authBloqueada).toBe(false)
  })

  it('E6: três ações (A desativa; B reativa e logo desativa) — a última escrita é relida contra o último commit', async () => {
    const ordens = [
      ['cT1', 'cT2', 'aT2#1', 'cT3', 'aT1#1', 'aT3#1', 'rT2#1', 'rT1#1', 'rT3#1'],
      ['cT1', 'cT2', 'cT3', 'aT3#1', 'aT1#1', 'rT1#1', 'rT3#1', 'aT2#1', 'rT2#1'],
      ['cT2', 'cT1', 'cT3', 'aT3#1', 'rT3#1'],
    ]
    for (const ordem of ordens) {
      const m = mundo({ A: true, B: false }, false)
      const ag = new Agenda()
      const t1 = iniciarAcao('T1', m, ag, DESATIVA_A)
      const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
      const t3 = iniciarAcao('T3', m, ag, { empresa: 'B', ativo: false, evento: 'desativou' })
      for (const p of ordem) await ag.liberar(p)
      await drenar(ag, [t1, t2, t3])
      expect(desejado(m), ordem.join(' ')).toBe(true)
      expect(m.authBloqueada, ordem.join(' ')).toBe(true)
      expect(m.falhas, ordem.join(' ')).toEqual([])
    }
  })

  it('E7: a escrita dá erro (timeout) e o Auth a aplica depois — T1 registra a falha e tenta de novo; o resíduo fica avisado', async () => {
    const m = mundo({ A: true, B: false }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { falharEscrita: (n) => (n === 1 ? 'atrasada' : null) })
    const t2 = iniciarAcao('T2', m, ag, REATIVA_B)
    for (const p of ['cT1', 'aT1#1', 'rT1#1', 'aT1#2', 'rT1#2', 'cT2', 'aT2#1', 'rT2#1']) await ag.liberar(p)
    await drenar(ag, [t1, t2], ['atrasoT1#1'])
    // o ban atrasado chegou por último: o Auth diverge do desejado — e a falha da 1ª escrita está registrada
    expect(m.authBloqueada).toBe(true)
    expect(desejado(m)).toBe(false)
    expect(t1.registros).toContain('admin.usuarios-ban')
    expect(convergiuOuAvisou(m)).toBe(true)
  })

  it('E7b: toda escrita falha — para em MAX_ESCRITAS_LOGIN, com a falha registrada', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { falharEscrita: () => 'perdida' })
    const [r] = await drenar(ag, [t1])
    expect(MAX_ESCRITAS_LOGIN).toBe(3)
    expect(r).toBe('falhou')
    expect(t1.escritas()).toBe(MAX_ESCRITAS_LOGIN)
    expect(t1.registros.filter((e) => e === 'admin.usuarios-ban')).toHaveLength(MAX_ESCRITAS_LOGIN)
  })

  it('E7c: o desejado não para de mudar — "nao-convergiu" depois de MAX_ESCRITAS_LOGIN, registrado', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { relerForcado: (ultimo) => !ultimo })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('nao-convergiu')
    expect(t1.escritas()).toBe(MAX_ESCRITAS_LOGIN)
    expect(t1.registros).toContain(ESCOPO_LOGIN_NAO_CONVERGIU)
  })

  it('E8: a releitura não responde — "sem-releitura": nada mais no Auth, a falha registrada', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { relerSemResposta: true })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('sem-releitura')
    expect(t1.escritas()).toBe(1)
    expect(t1.registros).toContain(ESCOPO_LOGIN_SEM_RELEITURA)
  })

  it('E8b: a escrita falha E a releitura não responde — "falhou" (nada foi escrito), as duas falhas registradas', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { relerSemResposta: true, falharEscrita: () => 'perdida' })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('falhou')
    expect(t1.escritas()).toBe(1)
    expect(t1.registros).toContain(ESCOPO_LOGIN_SEM_RELEITURA)
    expect(m.authBloqueada).toBe(false)
  })

  it('E9: o commit sem resposta do banco — nada no Auth, nem releitura (fail closed, intocado)', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, { acao: 'nada', falha: true })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('sem-resposta')
    expect(t1.escritas() + t1.releituras()).toBe(0)
    expect(t1.registros).toContain('admin.usuarios-vinculos-sem-resposta')
    expect(m.authBloqueada).toBe(false)
  })

  it('"nada" = o commit não mudou o desejado: nem escreve, nem relê, nem registra', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, { acao: 'nada', falha: false })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('mantido')
    expect(t1.escritas() + t1.releituras()).toBe(0)
    expect(t1.registros).toEqual([])
  })

  it('a releitura dá "não se mexe" (null) — para depois da escrita confirmada', async () => {
    const m = mundo({ A: true }, false)
    const ag = new Agenda()
    const t1 = iniciarAcao('T1', m, ag, DESATIVA_A, { relerForcado: () => null })
    const [r] = await drenar(ag, [t1])
    expect(r).toBe('ok')
    expect(t1.escritas()).toBe(1)
  })
})

// ===================================================================================================== a busca exaustiva
type Config = { nome: string; inicio: Record<string, boolean>; t1: Mudanca; t2: Mudanca }

const CONFIGS: Config[] = [
  { nome: 'A desativa × B reativa', inicio: { A: true, B: false }, t1: DESATIVA_A, t2: REATIVA_B },
  {
    nome: 'A desativa × A reativa (a mesma empresa, dois administradores)',
    inicio: { A: true, B: false },
    t1: DESATIVA_A,
    t2: { empresa: 'A', ativo: true, evento: 'reativou' },
  },
  {
    nome: 'A desativa × B desativa (as duas ativas)',
    inicio: { A: true, B: true },
    t1: DESATIVA_A,
    t2: { empresa: 'B', ativo: false, evento: 'desativou' },
  },
  {
    nome: 'A reativa × B reativa (bloqueada, as duas inativas)',
    inicio: { A: false, B: false },
    t1: { empresa: 'A', ativo: true, evento: 'reativou' },
    t2: REATIVA_B,
  },
  {
    nome: 'tirar de A × reconvidar em B (encerrada → ativa)',
    inicio: { A: true, B: false },
    t1: DESATIVA_A,
    t2: { empresa: 'B', ativo: true, evento: 'vinculou' },
  },
]

/** Roda UMA ordem: em cada passo, libera o pendente de índice `prefixo[i]` (0 depois do prefixo). */
async function rodarOrdem(cfg: Config, prefixo: number[], reconciliar: Reconciliador) {
  const inicial = desejado(mundo(cfg.inicio, false))
  const m = mundo(cfg.inicio, inicial === true)
  const ag = new Agenda()
  const acoes = [
    iniciarAcao('T1', m, ag, cfg.t1, {}, reconciliar),
    iniciarAcao('T2', m, ag, cfg.t2, {}, reconciliar),
  ]
  const escolhas: number[] = []
  const ramos: number[] = []
  for (let passo = 0; passo < 100; passo++) {
    await assentar()
    const p = ag.pendentes()
    if (p.length === 0) break
    const i = passo < prefixo.length ? prefixo[passo] : 0
    escolhas.push(i)
    ramos.push(p.length)
    await ag.liberar(p[i])
  }
  await assentar()
  const parada = acoes.some((a) => !a.terminou())
  const resultados = await Promise.all(acoes.map((a) => a.promessa))
  return { m, escolhas, ramos, resultados, parada, escritas: acoes.map((a) => a.escritas()) }
}

async function explorar(cfg: Config, reconciliar: Reconciliador) {
  const pilha: number[][] = [[]]
  let ordens = 0
  const divergentes: string[] = []
  const problemas: string[] = []
  while (pilha.length > 0) {
    const prefixo = pilha.pop()!
    const r = await rodarOrdem(cfg, prefixo, reconciliar)
    ordens++
    if (r.parada) problemas.push(`ação parada sem passo pendente: ${r.escolhas.join(',')}`)
    if (reconciliar === reconciliarLogin ? !convergiu(r.m) : !convergiuOuAvisou(r.m)) divergentes.push(r.escolhas.join(','))
    if (r.resultados.some((x) => x !== 'ok' && x !== 'mantido')) problemas.push(`resultado ${r.resultados.join('/')}`)
    if (r.escritas.some((n) => n > 2)) problemas.push(`mais de 2 escritas numa ação: ${r.escolhas.join(',')}`)
    for (let i = prefixo.length; i < r.ramos.length; i++) {
      for (let j = 1; j < r.ramos[i]; j++) pilha.push([...r.escolhas.slice(0, i), j])
    }
  }
  return { ordens, divergentes, problemas }
}

describe('reconciliarLogin — a busca exaustiva: TODA ordem dos passos de duas ações', () => {
  for (const cfg of CONFIGS) {
    it(`${cfg.nome}: o Auth termina = o desejado depois do último commit, em toda ordem`, async () => {
      const r = await explorar(cfg, reconciliarLogin)
      expect(r.problemas).toEqual([])
      expect(r.divergentes).toEqual([])
      // a busca não é vazia: há ordens de verdade a percorrer (o número entra no relatório). ≥ 2, não > 2 (ajuste declarado
      // na ata da F70C): em "as duas ativas" só UMA das ações escreve (a outra decide "nada"), e as ordens são exatamente 2
      if (process.env.F70C_ORDENS) console.log(`[ordens] ${cfg.nome}: ${r.ordens}`)
      expect(r.ordens).toBeGreaterThanOrEqual(2)
    })
  }

  it('o contraste: com o app de ANTES (uma escrita, sem releitura) a mesma busca ACHA a divergência', async () => {
    const r = await explorar(CONFIGS[0], ingenuo)
    if (process.env.F70C_ORDENS) console.log(`[ordens] contraste: ${r.ordens} ordens, ${r.divergentes.length} divergentes`)
    expect(r.divergentes.length).toBeGreaterThan(0)
  })
})
