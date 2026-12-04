import { beforeEach, describe, expect, it, vi } from 'vitest'
import { escopoDeEscrita } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'
import { EMPRESA_LEGADA_ID } from '@/lib/auth/empresa-legada'

// F62 (22/09/2026) — `getOperador` passou a ler o CARGO e o STATUS da membership na empresa
// legada (`membros`), e o que é da CONTA (nome, arquivamento) de `profiles`.
// F69B (04/12/2026) — o CARGO passou a vir de `papel_na_empresa(empresaDaOperacao())` (a mesma fonte de
// `lerPapel`/`exigirDev`): o harness ganhou o `rpc` e a PLATAFORMA (`plataforma_admins`), que é 'dev' em toda
// empresa COM ou SEM membership. A membership só é lida para os vínculos de quem é operador. A promessa da fase
// vale aqui também: para o mesmo estado de acesso, o operador logado recebe EXATAMENTE o que
// recebia quando tudo morava em `profiles`.
//
// Até a F62 não havia teste de runtime de `getOperador` (só tripwires de texto). Este monta um
// client Supabase FALSO — só o pedaço da API que `getOperador` usa — sobre um estado em memória,
// e compara, numa grade de cargo × ativo × arquivado × vínculos, a resposta nova com a regra
// antiga escrita por extenso (`antigo`, abaixo: a lógica de `acesso.ts` antes da F62). Dados
// 100% fictícios.

type Linha = Record<string, unknown>
type Tabela = 'profiles' | 'membros' | 'filiais' | 'operador_filiais'
type Estado = {
  user: { id: string; email: string } | null
  profiles: Linha[]
  membros: Linha[]
  plataforma: string[]
  filiais: Linha[]
  operador_filiais: Linha[]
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

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.estado.user } }) },
    from: (t: Tabela) => consulta(t),
    // `papel_na_empresa(p_empresa)`, como o banco o resolve (0185): a plataforma é 'dev' em toda empresa que
    // existe (sem olhar membership); senão a membership ATIVA daquela empresa, com o perfil não arquivado.
    rpc: (nome: string, args: { p_empresa: string }) => {
      const e = h.estado
      let papel: unknown = null
      if (nome === 'papel_na_empresa' && e.user) {
        const perfil = e.profiles.find((p) => p.id === e.user!.id)
        const m = e.membros.find((x) => x.profile_id === e.user!.id && x.empresa_id === args.p_empresa)
        if (!perfil || perfil.excluido_em) papel = null
        else if (e.plataforma.includes(e.user.id)) papel = 'dev'
        else if (m?.ativo) papel = m.papel
      }
      const r = Promise.resolve({ data: papel, error: null })
      return { returns: () => r }
    },
  }),
}))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn() }))

const { getOperador } = await import('@/lib/auth/acesso')

const FILIAIS_ATIVAS = [1, 2, 3]
const EU = '00000000-f62e-4000-8000-000000000001'
const OUTRA_EMPRESA = '00000000-f62e-4000-8000-0000000000bb'

/** A regra de ANTES da F62, por extenso: tudo em `profiles`, vínculo por pessoa. */
function antigo(p: { papel: PapelUsuario; ativo: boolean; arquivado: boolean; vinculos: number[] }) {
  if (!p.ativo || p.arquivado) return null
  return { papel: p.papel, escopoEscrita: escopoDeEscrita(p.papel, p.vinculos, FILIAIS_ATIVAS) }
}

/** O estado que a cópia da F62 produz para o MESMO acesso: a membership espelha o perfil. */
function estadoDe(p: { papel: PapelUsuario; ativo: boolean; arquivado: boolean; vinculos: number[] }): Estado {
  const membro = '00000000-f62e-4000-8000-0000000000aa'
  return {
    user: { id: EU, email: 'f62.eu@wap.ind.br' },
    profiles: [{ id: EU, nome: 'Fulano de Teste', excluido_em: p.arquivado ? '2026-09-22T00:00:00Z' : null }],
    membros: [{ id: membro, profile_id: EU, empresa_id: EMPRESA_LEGADA_ID, papel: p.papel, ativo: p.ativo }],
    plataforma: [],
    // as filiais de OUTRA empresa existem de propósito: a plataforma lê toda empresa e não pode herdá-las
    filiais: [
      ...FILIAIS_ATIVAS.map((id) => ({ id, ativo: true, empresa_id: EMPRESA_LEGADA_ID })),
      { id: 9, ativo: false, empresa_id: EMPRESA_LEGADA_ID },
      { id: 20, ativo: true, empresa_id: OUTRA_EMPRESA },
    ],
    operador_filiais: p.vinculos.map((f) => ({ membro_id: membro, usuario_id: EU, filial_id: f })),
  }
}

const PAPEIS: PapelUsuario[] = ['dev', 'admin', 'operador', 'consulta']
const GRADE = PAPEIS.flatMap((papel) =>
  [true, false].flatMap((ativo) =>
    [false, true].flatMap((arquivado) =>
      [[], [2], [1, 3]].map((vinculos) => ({ papel, ativo, arquivado, vinculos })),
    ),
  ),
)

describe('getOperador — o cargo por papel_na_empresa, o mesmo acesso de antes', () => {
  beforeEach(() => {
    h.estado = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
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
    }
  })

  it('sem sessão: null', async () => {
    h.estado = { ...estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] }), user: null }
    expect(await getOperador()).toBeNull()
  })

  it('sem membership na empresa legada (só em outra empresa) e sem ser a plataforma: null', async () => {
    const e = estadoDe({ papel: 'admin', ativo: true, arquivado: false, vinculos: [] })
    e.membros = e.membros.map((m) => ({ ...m, empresa_id: OUTRA_EMPRESA }))
    h.estado = e
    expect(await getOperador()).toBeNull()
  })

  it('duas memberships: vale a da empresa legada, nunca a mais forte', async () => {
    const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
    e.membros.push({ id: '00000000-f62e-4000-8000-0000000000cc', profile_id: EU, empresa_id: OUTRA_EMPRESA, papel: 'admin', ativo: true })
    h.estado = e
    const op = await getOperador()
    expect(op?.papel).toBe('consulta')
    expect(op?.escopoEscrita).toEqual([])
  })

  it('plataforma COM membership (o estado de expansão): dev, todas as filiais ATIVAS da empresa', async () => {
    const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
    e.plataforma = [EU]
    h.estado = e
    const op = await getOperador()
    expect(op?.papel).toBe('dev')
    expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_ATIVAS)
  })

  it('plataforma SEM membership (depois da contração): dev, todas as filiais ATIVAS da empresa — e não a filial de outra', async () => {
    const e = estadoDe({ papel: 'consulta', ativo: true, arquivado: false, vinculos: [] })
    e.membros = []
    e.plataforma = [EU]
    h.estado = e
    const op = await getOperador()
    expect(op?.papel).toBe('dev')
    expect([...op!.escopoEscrita].sort()).toEqual(FILIAIS_ATIVAS)
  })

  it('plataforma com a conta ARQUIVADA: null', async () => {
    const e = estadoDe({ papel: 'dev', ativo: true, arquivado: true, vinculos: [] })
    e.membros = []
    e.plataforma = [EU]
    h.estado = e
    expect(await getOperador()).toBeNull()
  })

  it('o vínculo é da MEMBERSHIP: vínculo de outra membership não entra no escopo', async () => {
    const e = estadoDe({ papel: 'operador', ativo: true, arquivado: false, vinculos: [2] })
    e.operador_filiais.push({ membro_id: '00000000-f62e-4000-8000-0000000000dd', usuario_id: EU, filial_id: 3 })
    h.estado = e
    expect((await getOperador())?.escopoEscrita).toEqual([2])
  })
})
