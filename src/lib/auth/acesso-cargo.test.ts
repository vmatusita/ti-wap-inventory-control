import { beforeEach, describe, expect, it, vi } from 'vitest'
import { escopoDeEscrita } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'

// F62 (22/09/2026) — `getOperador` lê o CARGO e o STATUS da membership (`membros`) e o que é da CONTA (nome, arquivamento)
// de `profiles`. A promessa vale desde então: para o mesmo estado de acesso, o operador logado recebe EXATAMENTE o que
// recebia quando tudo morava em `profiles`.
//
// F70 (07/12/2026 — PLAN-F70 §5) — as fixtures passam a ser pela EMPRESA DA SESSÃO SIMULADA. O cargo e a empresa saem de
// `contexto_da_sessao(p_empresa)` (0231), e o `p_empresa` é o cookie `empresa_escolhida` (que só SELECIONA). O harness ganhou
// o cookie e a função do contexto, escrita como o banco a resolve: uma linha por empresa alcançável (a membership ATIVA, ou a
// plataforma em todas, com o cargo `dev`), a escolhida = `p_empresa` se alcançável, senão a primeira (created_at, id); conta
// arquivada, nenhuma linha. A grade de cargo × ativo × arquivado × vínculos continua contra a regra antiga por extenso
// (`antigo`); em cima dela, os três desfechos do contexto, a conta compartilhada nas duas empresas (P3), a plataforma com e
// sem membership (continua `dev`) e a empresa que as guardas devolvem. Dados 100% fictícios.
//
// F70B (08/12/2026 — PLAN-F70B decisão 2) — a função do contexto passou a ser `contexto_com_marca(p_empresa)` (0238): as
// MESMAS linhas e a MESMA escolha, com a marca, a régua e o termo de cada empresa. O harness responde por ela (e recusa a
// antiga como RPC inesperada: o app novo não a chama).

type Linha = Record<string, unknown>
type Tabela = 'profiles' | 'membros' | 'filiais' | 'operador_filiais'
type Estado = {
  user: { id: string; email: string } | null
  /** O cookie `empresa_escolhida` do request (o valor que o app manda como `p_empresa`); null = sem cookie. */
  cookie: string | null
  /** Se a RPC do contexto responde com erro (rede, PostgREST): o desfecho `falha`. */
  contextoFalha: boolean
  empresas: { id: string; slug: string; nome: string }[]
  profiles: Linha[]
  membros: Linha[]
  plataforma: string[]
  filiais: Linha[]
  operador_filiais: Linha[]
  /** Quantas vezes o app perguntou o contexto (cada RPC = uma leitura). */
  chamadasDoContexto: (string | null)[]
}

const h = vi.hoisted(() => ({ estado: null as unknown as Estado }))

function consulta(tabela: Tabela) {
  const filtros: Record<string, unknown> = {}
  let colunas: string[] = []
  const linhas = () =>
    h.estado[tabela]
      .filter((l) => Object.entries(filtros).every(([c, v]) => l[c] === v))
      .map((l) => Object.fromEntries(colunas.map((c) => [c, l[c]])))
  const q = {
    select(s: string) {
      colunas = s.split(',').map((c) => c.trim())
      return q
    },
    eq(c: string, v: unknown) {
      filtros[c] = v
      return q
    },
    order() {
      return q
    },
    async maybeSingle() {
      const r = linhas()
      if (r.length > 1) return { data: null, error: { message: 'mais de uma linha' } }
      return { data: r[0] ?? null, error: null }
    },
    then(ok: (v: { data: Linha[]; error: null }) => unknown) {
      return Promise.resolve({ data: linhas(), error: null }).then(ok)
    },
  }
  return q
}

/** `contexto_com_marca(p_empresa)`, como o banco o resolve (0238 — as linhas e a escolha da 0231, com a marca). */
function contextoDoBanco(pEmpresa: string | null) {
  const e = h.estado
  if (!e.user) return []
  const perfil = e.profiles.find((p) => p.id === e.user!.id)
  if (!perfil || perfil.excluido_em) return []
  const plataforma = e.plataforma.includes(e.user.id)
  const alcancaveis = e.empresas
    .map((emp) => {
      const m = e.membros.find((x) => x.profile_id === e.user!.id && x.empresa_id === emp.id && x.ativo)
      const papel = plataforma ? 'dev' : (m?.papel as PapelUsuario | undefined)
      return papel
        ? { ...emp, papel, sigla: emp.slug.toUpperCase(), cor_acento: null, patrimonio_digitos: 7, emite_termo: true }
        : null
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
  if (alcancaveis.length === 0) return []
  const escolhida = alcancaveis.find((x) => x.id === pEmpresa) ?? alcancaveis[0]
  return alcancaveis.map((x) => ({ ...x, escolhida: x.id === escolhida.id }))
}

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nome: string) => (nome === 'empresa_escolhida' && h.estado.cookie ? { value: h.estado.cookie } : undefined),
  }),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.estado.user } }) },
    from: (t: Tabela) => consulta(t),
    rpc: (nome: string, args: Record<string, unknown>) => {
      const e = h.estado
      let resposta: { data: unknown; error: unknown }
      if (nome === 'contexto_com_marca') {
        e.chamadasDoContexto.push((args.p_empresa as string | null) ?? null)
        resposta = e.contextoFalha
          ? { data: null, error: { message: 'timeout' } }
          : { data: contextoDoBanco((args.p_empresa as string | null) ?? null), error: null }
      } else if (nome === 'empresa_da_filial') {
        const f = e.filiais.find((x) => x.id === args.p_filial)
        resposta = { data: f ? f.empresa_id : null, error: null }
      } else if (nome === 'pode_escrever_filial') {
        // o vínculo vivo: o cargo na empresa DA FILIAL (admin/dev escrevem em toda filial dela; operador, na vinculada)
        const f = e.filiais.find((x) => x.id === args.fid)
        const ctx = f ? contextoDoBanco(f.empresa_id as string).find((c) => c.escolhida) : undefined
        const membro = e.membros.find((x) => x.profile_id === e.user?.id && x.empresa_id === f?.empresa_id)
        const pode =
          !!ctx &&
          (ctx.papel === 'dev' ||
            ctx.papel === 'admin' ||
            (ctx.papel === 'operador' &&
              e.operador_filiais.some((v) => v.membro_id === membro?.id && v.filial_id === args.fid)))
        resposta = { data: pode, error: null }
      } else {
        resposta = { data: null, error: { message: `rpc inesperada: ${nome}` } }
      }
      return { returns: () => Promise.resolve(resposta) }
    },
  }),
}))
const registrarFalha = vi.hoisted(() => vi.fn())
vi.mock('@/lib/observabilidade', () => ({ registrarFalha }))

const { getOperador, exigirAdmin, exigirDev, exigirPapel, exigirEscrita } = await import('@/lib/auth/acesso')
const { createClient } = await import('@/lib/supabase/server')

const A = '00000000-f70a-4000-8000-0000000000a1' // a primeira (a legada, a mais antiga)
const B = '00000000-f70a-4000-8000-0000000000b2'
const EU = '00000000-f70a-4000-8000-000000000001'
const MEMBRO_A = '00000000-f70a-4000-8000-0000000000aa'
const MEMBRO_B = '00000000-f70a-4000-8000-0000000000bb'
const ALHEIA = '00000000-f70a-4000-8000-0000000000ee'
const FILIAIS_DE_A = [1, 2, 3]
const FILIAIS_DE_B = [20, 21]

type Perfil = { papel: PapelUsuario; ativo: boolean; arquivado: boolean; vinculos: number[] }

/** A regra de ANTES da F62, por extenso: tudo em `profiles`, vínculo por pessoa. */
function antigo(p: Perfil) {
  if (!p.ativo || p.arquivado) return null
  return { papel: p.papel, escopoEscrita: escopoDeEscrita(p.papel, p.vinculos, FILIAIS_DE_A) }
}

/** Um mundo de DUAS empresas fictícias, A (a primeira) e B; a conta tem membership em A, conforme `p`. */
function estadoDe(p: Perfil): Estado {
  return {
    user: { id: EU, email: 'f70.eu@exemplo.test' },
    cookie: null,
    contextoFalha: false,
    chamadasDoContexto: [],
    empresas: [
      { id: A, slug: 'alfa', nome: 'Empresa Alfa' },
      { id: B, slug: 'beta', nome: 'Empresa Beta' },
    ],
    profiles: [{ id: EU, nome: 'Fulano de Teste', excluido_em: p.arquivado ? '2026-12-07T00:00:00Z' : null }],
    membros: [{ id: MEMBRO_A, profile_id: EU, empresa_id: A, papel: p.papel, ativo: p.ativo }],
    plataforma: [],
    // as filiais de B existem de propósito: quem escolhe A não pode herdá-las (nem a plataforma, que alcança as duas)
    filiais: [
      ...FILIAIS_DE_A.map((id) => ({ id, ativo: true, empresa_id: A })),
      { id: 9, ativo: false, empresa_id: A },
      ...FILIAIS_DE_B.map((id) => ({ id, ativo: true, empresa_id: B })),
    ],
    operador_filiais: p.vinculos.map((f) => ({ membro_id: MEMBRO_A, usuario_id: EU, filial_id: f })),
  }
}

/** A conta compartilhada: o cargo `a` em A e o cargo `b` em B (vínculos de B, se `b` for operador). */
function compartilhada(a: PapelUsuario, b: PapelUsuario, vinculosDeB: number[] = []): Estado {
  const e = estadoDe({ papel: a, ativo: true, arquivado: false, vinculos: [] })
  e.membros.push({ id: MEMBRO_B, profile_id: EU, empresa_id: B, papel: b, ativo: true })
  e.operador_filiais.push(...vinculosDeB.map((f) => ({ membro_id: MEMBRO_B, usuario_id: EU, filial_id: f })))
  return e
}

const PAPEIS: PapelUsuario[] = ['dev', 'admin', 'operador', 'consulta']
const GRADE = PAPEIS.flatMap((papel) =>
  [true, false].flatMap((ativo) =>
    [false, true].flatMap((arquivado) =>
      [[], [2], [1, 3]].map((vinculos) => ({ papel, ativo, arquivado, vinculos })),
    ),
  ),
)

describe('getOperador — o cargo pelo contexto da sessão, o mesmo acesso de antes', () => {
  beforeEach(() => {
    h.estado = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
    registrarFalha.mockClear()
  })

  it.each(GRADE)('%o', async (p) => {
    h.estado = estadoDe(p)
    const op = await getOperador()
    const esperado = antigo(p)
    if (esperado === null) {
      expect(op).toBeNull()
    } else {
      expect(op).not.toBeNull()
      expect({ papel: op!.papel, escopoEscrita: [...op!.escopoEscrita] }).toEqual(esperado)
      expect(op!.empresaId).toBe(A)
    }
  })

  it('sem sessão: null', async () => {
    h.estado = { ...estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] }), user: null }
    expect(await getOperador()).toBeNull()
  })

  it('o contexto é pedido com o cookie como p_empresa (nulo quando não há cookie)', async () => {
    h.estado = compartilhada('admin', 'consulta')
    await getOperador()
    // fora do RSC o cache() do React não memoiza: pode haver mais de uma leitura; todas levam o MESMO p_empresa
    expect(h.estado.chamadasDoContexto.length).toBeGreaterThan(0)
    expect(new Set(h.estado.chamadasDoContexto)).toEqual(new Set([null]))
    h.estado.chamadasDoContexto = []
    h.estado.cookie = B
    await getOperador()
    expect(new Set(h.estado.chamadasDoContexto)).toEqual(new Set([B]))
  })

  describe('os três desfechos do contexto (decisão 5)', () => {
    it('ok: o cargo e a empresa da escolhida', async () => {
      h.estado = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
      const op = await getOperador()
      expect(op?.papel).toBe('admin')
      expect(op?.empresaId).toBe(A)
    })

    it('semEmpresa (zero linhas — só em outra empresa que a conta não alcança, ou desligada): null, sem registrar falha', async () => {
      const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
      e.membros = []
      h.estado = e
      expect(await getOperador()).toBeNull()
      expect(registrarFalha).not.toHaveBeenCalled()
    })

    it('falha (erro da RPC): null — e com rastro, porque cair o banco não pode parecer desligamento em massa', async () => {
      const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
      e.contextoFalha = true
      h.estado = e
      expect(await getOperador()).toBeNull()
      expect(registrarFalha).toHaveBeenCalledWith(expect.objectContaining({ escopo: 'empresa.contexto' }))
    })
  })

  describe('a conta compartilhada (P3: admin em A, consulta em B) — o cargo é o da empresa ESCOLHIDA', () => {
    it('sem cookie: a primeira (A), admin', async () => {
      h.estado = compartilhada('admin', 'consulta')
      const op = await getOperador()
      expect(op?.papel).toBe('admin')
      expect(op?.empresaId).toBe(A)
      expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_DE_A)
    })

    it('cookie de B: consulta, sem escrita em nenhuma filial, na empresa B', async () => {
      h.estado = compartilhada('admin', 'consulta')
      h.estado.cookie = B
      const op = await getOperador()
      expect(op?.papel).toBe('consulta')
      expect(op?.empresaId).toBe(B)
      expect([...op!.escopoEscrita]).toEqual([])
    })

    it('P4 (admin em A, operador em B): o escopo de escrita é o vínculo de B, e nada de A', async () => {
      h.estado = compartilhada('admin', 'operador', [20])
      h.estado.cookie = B
      const op = await getOperador()
      expect(op?.papel).toBe('operador')
      expect([...op!.escopoEscrita]).toEqual([20])
    })

    it('duas memberships SEM cookie: vale a da primeira, nunca a mais forte', async () => {
      h.estado = compartilhada('consulta', 'admin')
      const op = await getOperador()
      expect(op?.papel).toBe('consulta')
      expect(op?.empresaId).toBe(A)
      expect([...op!.escopoEscrita]).toEqual([])
    })

    it('cookie FORJADO (uuid de empresa que a conta não alcança): o banco ignora e cai na primeira', async () => {
      h.estado = compartilhada('admin', 'consulta')
      h.estado.cookie = ALHEIA
      const op = await getOperador()
      expect(op?.empresaId).toBe(A)
      expect(op?.papel).toBe('admin')
    })

    it('cookie de uma empresa em que a membership está DESATIVADA: cai na primeira alcançável', async () => {
      const e = compartilhada('consulta', 'admin')
      e.membros = e.membros.map((m) => (m.empresa_id === B ? { ...m, ativo: false } : m))
      h.estado = e
      h.estado.cookie = B
      const op = await getOperador()
      expect(op?.empresaId).toBe(A)
      expect(op?.papel).toBe('consulta')
    })

    it('só membro de B (sem membership em A): a escolhida é B, e as filiais de A não entram', async () => {
      const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
      e.membros = [{ id: MEMBRO_B, profile_id: EU, empresa_id: B, papel: 'admin', ativo: true }]
      h.estado = e
      const op = await getOperador()
      expect(op?.empresaId).toBe(B)
      expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_DE_B)
    })
  })

  describe('a plataforma continua dev, com e sem membership', () => {
    it('COM membership (o estado de expansão): dev, todas as filiais ATIVAS da escolhida', async () => {
      const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
      e.plataforma = [EU]
      h.estado = e
      const op = await getOperador()
      expect(op?.papel).toBe('dev')
      expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_DE_A)
    })

    it('SEM membership (depois da contração): dev, as filiais ATIVAS da escolhida — e não as de B', async () => {
      const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
      e.membros = []
      e.plataforma = [EU]
      h.estado = e
      const op = await getOperador()
      expect(op?.papel).toBe('dev')
      expect(op?.empresaId).toBe(A)
      expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_DE_A)
    })

    it('SEM membership e com a empresa B escolhida: dev em B, com as filiais de B', async () => {
      const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
      e.membros = []
      e.plataforma = [EU]
      e.cookie = B
      h.estado = e
      const op = await getOperador()
      expect(op?.papel).toBe('dev')
      expect(op?.empresaId).toBe(B)
      expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_DE_B)
    })

    it('com a conta ARQUIVADA: null', async () => {
      const e = estadoDe({ papel: 'dev', ativo: true, arquivado: true, vinculos: [] })
      e.membros = []
      e.plataforma = [EU]
      h.estado = e
      expect(await getOperador()).toBeNull()
    })
  })

  it('o vínculo é da MEMBERSHIP: vínculo de outra membership não entra no escopo', async () => {
    const e = estadoDe({ papel: 'operador', ativo: true, arquivado: false, vinculos: [2] })
    e.operador_filiais.push({ membro_id: '00000000-f70a-4000-8000-0000000000dd', usuario_id: EU, filial_id: 3 })
    h.estado = e
    expect((await getOperador())?.escopoEscrita).toEqual([2])
  })
})

describe('as guardas devolvem a empresa — a escolhida (cargo) e a das filiais (escrita)', () => {
  beforeEach(() => {
    registrarFalha.mockClear()
  })

  it('exigirAdmin: P3 com A escolhida passa e devolve A; com B escolhida (consulta) é recusada', async () => {
    h.estado = compartilhada('admin', 'consulta')
    const c = await createClient()
    expect(await exigirAdmin(c)).toMatchObject({ ok: true, papel: 'admin', empresaId: A })

    h.estado.cookie = B
    const c2 = await createClient()
    const r = await exigirAdmin(c2)
    expect(r.ok).toBe(false)
  })

  it('exigirPapel(consulta): todo membro alcança (o piso do seletor de empresa), na escolhida', async () => {
    h.estado = compartilhada('admin', 'consulta')
    h.estado.cookie = B
    expect(await exigirPapel(await createClient(), 'consulta')).toMatchObject({ ok: true, papel: 'consulta', empresaId: B })
  })

  it('exigirDev: a plataforma passa em qualquer empresa escolhida; admin comum é recusado', async () => {
    const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
    e.membros = []
    e.plataforma = [EU]
    e.cookie = B
    h.estado = e
    expect(await exigirDev(await createClient())).toMatchObject({ ok: true, papel: 'dev', empresaId: B })

    h.estado = compartilhada('admin', 'admin')
    expect((await exigirDev(await createClient())).ok).toBe(false)
  })

  it('sem empresa alcançável: a recusa é a do desligado, e a falha do contexto é a de "não deu para conferir"', async () => {
    const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
    e.membros = []
    h.estado = e
    const desligado = await exigirAdmin(await createClient())
    expect(desligado.ok).toBe(false)

    const f = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
    f.contextoFalha = true
    h.estado = f
    const falha = await exigirAdmin(await createClient())
    expect(falha.ok).toBe(false)
    expect(falha.ok === false && desligado.ok === false && falha.erro).not.toBe(desligado.ok === false ? desligado.erro : '')
  })

  it('exigirEscrita (destino F): a empresa devolvida é a DA FILIAL, e o cargo é o dela (admin em A, consulta em B)', async () => {
    h.estado = compartilhada('admin', 'consulta')
    // A escolhida é A: filial de A passa, com a empresa A
    expect(await exigirEscrita(await createClient(), 1)).toMatchObject({ ok: true, papel: 'admin', empresaId: A })
    // a filial é de B: vale o cargo de B (consulta) — recusa, mesmo com A escolhida e admin nela
    h.estado = compartilhada('admin', 'consulta')
    const r = await exigirEscrita(await createClient(), 20)
    expect(r.ok).toBe(false)
  })

  it('exigirEscrita com B escolhida e operador em B: a filial vinculada passa e devolve B', async () => {
    h.estado = compartilhada('admin', 'operador', [20])
    h.estado.cookie = B
    expect(await exigirEscrita(await createClient(), 20)).toMatchObject({ ok: true, papel: 'operador', empresaId: B })
    // a filial de B sem vínculo: recusada
    h.estado = compartilhada('admin', 'operador', [20])
    h.estado.cookie = B
    expect((await exigirEscrita(await createClient(), 21)).ok).toBe(false)
  })
})
