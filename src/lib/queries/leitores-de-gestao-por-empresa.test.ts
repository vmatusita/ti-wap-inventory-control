import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (decisões 10 e 13) — os leitores de GESTÃO pela empresa ESCOLHIDA: a trilha (`listarEventosAdmin`), o histórico de
// imports (`listarImportLogs`), o diagnóstico da /dev (`getDiagnostico`), o filtro "Quem fez" (`listarAutoresDaAuditoria`) e
// a lista de filiais (`listarFiliaisAdmin`, por id e não por slug). Um client FALSO registra cada cadeia (`from` + filtros) e
// devolve linhas fictícias de duas empresas; o que se prova é a CADEIA pedida ao PostgREST e o que sobra no resultado.

const h = vi.hoisted(() => ({
  EMPRESA_A: '11111111-1111-4111-8111-111111111111',
  EMPRESA_B: '22222222-2222-4222-8222-222222222222',
  cadeias: [] as { tabela: string; filtros: [string, ...unknown[]][] }[],
  dados: {} as Record<string, unknown[]>,
  contagem: 7,
}))

function consultaFalsa(tabela: string) {
  const cadeia = { tabela, filtros: [] as [string, ...unknown[]][] }
  h.cadeias.push(cadeia)
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'in', 'gte', 'lt', 'ilike', 'order', 'range', 'limit', 'is']) {
    q[m] = (...a: unknown[]) => {
      cadeia.filtros.push([m, ...a])
      return q
    }
  }
  q.then = (ok: (v: unknown) => unknown) =>
    ok({ data: h.dados[tabela] ?? [], count: h.contagem, error: null })
  return q
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ from: (t: string) => consultaFalsa(t) }),
}))
vi.mock('@/lib/auth/acesso', () => ({
  exigirDev: async () => ({ ok: true, uid: 'u-ficticio', papel: 'dev', empresaId: h.EMPRESA_A }),
}))
vi.mock('@/lib/empresa/contexto', () => ({
  contextoDoApp: async () => ({
    tipo: 'ok',
    contexto: { escolhida: { id: h.EMPRESA_A, slug: 'alfa', nome: 'Empresa Alfa', papel: 'dev' }, alcancaveis: [] },
  }),
}))
// F70C (ajuste declarado): `ids_do_suporte_do_sistema` devolve o CONJUNTO da plataforma; as demais RPCs, o texto de antes
vi.mock('@/lib/supabase/rpc', () => ({
  chamarRpc: async (_c: unknown, nome: string) =>
    nome === 'ids_do_suporte_do_sistema' ? { data: [{ id: 'p-suporte' }], error: null } : { data: '0231_x', error: null },
}))

import { listarEventosAdmin, listarAutoresDaAuditoria } from '@/lib/queries/eventos-admin'
import { listarImportLogs } from '@/lib/queries/import-logs'
import { getDiagnostico } from '@/lib/queries/dev'
import { listarFiliaisAdmin } from '@/lib/queries/admin'

const temIgualdade = (tabela: string, empresa: string) =>
  h.cadeias.some((c) => c.tabela === tabela && c.filtros.some((f) => f[0] === 'eq' && f[1] === 'empresa_id' && f[2] === empresa))

beforeEach(() => {
  h.cadeias.length = 0
  h.dados = {}
  h.contagem = 7
})

describe('a trilha e o histórico de imports são os da empresa escolhida', () => {
  it('listarEventosAdmin pede a igualdade de empresa (a escolhida) na lista paginada', async () => {
    await listarEventosAdmin({ empresaId: h.EMPRESA_A, page: 1 })
    expect(temIgualdade('eventos_admin', h.EMPRESA_A)).toBe(true)
    expect(temIgualdade('eventos_admin', h.EMPRESA_B)).toBe(false)
  })

  it('listarImportLogs pede a igualdade de empresa e a fechadura descarta a linha de outra empresa', async () => {
    const linha = (id: string, empresa: string) => ({
      id,
      empresa_id: empresa,
      arquivo_hash: null,
      total_linhas: 1,
      ativos_criados: 1,
      movs_apagadas: 0,
      anotacoes_apagadas: 0,
      termos_apagados: 0,
      backup_path: 'x',
      correcoes: [],
      conflitos_abertos: 0,
      created_at: '2026-12-07T10:00:00Z',
      filiais: { nome: 'Filial Ficticia', slug: 'ficticia' },
      profiles: { nome: 'Fulano' },
    })
    h.dados.import_logs = [linha('a1', h.EMPRESA_A), linha('b1', h.EMPRESA_B), linha('a2', h.EMPRESA_A)]
    const { createClient } = await import('@/lib/supabase/server')
    const logs = await listarImportLogs((await createClient()) as never, h.EMPRESA_A)
    expect(temIgualdade('import_logs', h.EMPRESA_A)).toBe(true)
    expect(logs.map((l) => l.id)).toEqual(['a1', 'a2'])
  })
})

describe('/dev — o diagnóstico e o filtro "Quem fez"', () => {
  it('getDiagnostico conta SETE tabelas pela escolhida, deixa profiles do sistema e traz o nome da empresa', async () => {
    const d = await getDiagnostico('0233_x')
    expect(d.empresaNome).toBe('Empresa Alfa')
    const daEmpresa = d.contagens.filter((c) => !c.doSistema).map((c) => c.tabela)
    expect(daEmpresa).toHaveLength(7)
    expect(d.contagens.filter((c) => c.doSistema).map((c) => c.tabela)).toEqual(['profiles'])
    for (const t of daEmpresa) expect(temIgualdade(t, h.EMPRESA_A), t).toBe(true)
    // profiles não tem empresa: nenhuma igualdade na cadeia dele
    expect(h.cadeias.find((c) => c.tabela === 'profiles')!.filtros.some((f) => f[0] === 'eq')).toBe(false)
  })

  it('listarAutoresDaAuditoria: os membros da escolhida e as contas do suporte do sistema (pelo CONJUNTO); o de outra empresa e o perfil sem empresa ficam fora', async () => {
    h.dados.membros = [
      { profile_id: 'p-alfa', empresa_id: h.EMPRESA_A },
      { profile_id: 'p-beta', empresa_id: h.EMPRESA_B },
    ]
    h.dados.profiles = [
      { id: 'p-alfa', nome: 'Fulano Alfa' },
      { id: 'p-beta', nome: 'Beltrano Beta' },
      { id: 'p-suporte', nome: 'Suporte Ficticio' },
      // F70C: perfil sem membership e fora do conjunto (o auto-cadastro) — a heurística da F70 o rotulava "suporte"
      { id: 'p-auto', nome: 'Auto Cadastro Ficticio' },
    ]
    const autores = await listarAutoresDaAuditoria(h.EMPRESA_A)
    expect(autores).toEqual([
      { id: 'p-alfa', nome: 'Fulano Alfa' },
      { id: 'p-suporte', nome: 'Suporte Ficticio (suporte do sistema)' },
    ])
  })
})

describe('listarFiliaisAdmin — o estoque por id de filial, não por slug', () => {
  it('lê v_estoque_atual por filial_id das filiais da empresa e soma por id (dois slugs iguais não se misturam)', async () => {
    h.dados.filiais = [{ id: 1, slug: 'matriz', nome: 'Matriz', ativo: true, cidade: '' }]
    h.dados.unidades_apelidos = []
    // o slug "matriz" também existe na empresa B (filial 9): a linha dela NÃO pode entrar no total da filial 1
    h.dados.v_estoque_atual = [
      { filial_id: 1, total: 4 },
      { filial_id: 1, total: 3 },
    ]
    const r = await listarFiliaisAdmin(h.EMPRESA_A)
    const cadeia = h.cadeias.find((c) => c.tabela === 'v_estoque_atual')!
    expect(cadeia.filtros.find((f) => f[0] === 'in')).toEqual(['in', 'filial_id', [1]])
    expect(cadeia.filtros.some((f) => f[0] === 'in' && f[1] === 'filial')).toBe(false)
    expect(r[0]!.totalAtivos).toBe(7)
  })
})
