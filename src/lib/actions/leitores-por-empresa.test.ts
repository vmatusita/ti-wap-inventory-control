import { beforeEach, describe, expect, it, vi } from 'vitest'

// F67C (16/11/2026), reescrito na F70 (07/12/2026) — OS LEITORES DAS ACTIONS RECORTAM PELA EMPRESA DE QUEM ESCREVE (PLAN-F67C §3,
// decisão 8). Na F70 a empresa de quem escreve é a da SESSÃO: a guarda devolve `aut.empresaId` (aqui `h.sessao`, simulada) e o
// formulário leva a empresa com que foi desenhado (`empresaDoRender`), que a action confere (decisão 5).
//
// Cada action que acha o "homônimo" por chave natural (slug do tipo, nome_chave do item e do colaborador, código do
// motivo) ou que versiona por chave (relatório) filtra `.eq('empresa_id', <a empresa de quem escreve>)` e só toca a
// linha dela. Com DUAS empresas e a MESMA chave, sem o filtro: `maybeSingle` erra (duas linhas), o homônimo "existe"
// quando só existe na outra empresa, e o `update` alcança as duas. Cliente falso (molde de pertinencia.test.ts);
// actions com os mocks de sessão (molde de senhas-rate-limit.test.ts). Dados 100% fictícios.

const EMP_A = '00000000-0000-4000-a000-00000000000a' // a empresa da SESSÃO simulada (`h.sessao`)
const EMP_B = '00000000-0000-4000-a000-00000000000b'

type Linha = Record<string, unknown> & { __empresa: string }
type Escrita = { tabela: string; op: string; payload: unknown; afetados: unknown[] }

const h = vi.hoisted(() => ({
  cliente: null as unknown,
  empresaDaFilial: new Map<number, string | null>(),
  /** a empresa que a GUARDA devolve agora (a escolhida da sessão) */
  sessao: '00000000-0000-4000-a000-00000000000a',
}))
const registrarFalha = vi.hoisted(() => vi.fn())

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({}) }))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.cliente }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/auditoria-registro', () => ({ registrarEventoAdmin: vi.fn() }))
// As guardas devolvem a empresa da SESSÃO (`empresaId`); `conferirEmpresaDoRender` é a REAL (a que a action usa).
vi.mock('@/lib/auth/acesso', async () => {
  const real = await vi.importActual<typeof import('@/lib/auth/acesso')>('@/lib/auth/acesso')
  return {
    ...real,
    exigirAdmin: async () => ({ ok: true, uid: 'u-ficticio', papel: 'admin', empresaId: h.sessao }),
    exigirPapel: async () => ({ ok: true, uid: 'u-ficticio', papel: 'operador', empresaId: h.sessao }),
    exigirEscrita: async () => ({ ok: true, uid: 'u-ficticio', papel: 'operador', empresaId: h.sessao }),
    exigirEscritaEm: async () => ({ ok: true, uid: 'u-ficticio', papel: 'operador', empresaId: h.sessao }),
  }
})
vi.mock('@/lib/escopo/empresa-da-filial', () => ({
  empresaDaFilial: async (_c: unknown, filialId: number) => h.empresaDaFilial.get(filialId) ?? null,
  unidadesDaMesmaEmpresa: async () => [],
}))

function clienteFalso(tabelas: Record<string, Linha[]>) {
  const escritas: Escrita[] = []
  const consultas: { tabela: string; filtros: [string, string, unknown][] }[] = []
  function from(tabela: string) {
    const filtros: [string, string, unknown][] = []
    consultas.push({ tabela, filtros })
    let op = 'select'
    let payload: unknown = null
    let terminal: 'maybeSingle' | 'single' | null = null
    let teto = Infinity
    let colunas: string[] | null = null
    const valor = (l: Linha, c: string) => (c === 'empresa_id' ? l.__empresa : (l[c] ?? l['_f_' + c]))
    const builder: unknown = new Proxy(
      {},
      {
        get(_a, prop: string) {
          if (prop === 'then') {
            return (ok: (v: unknown) => unknown) => {
              let rows = (tabelas[tabela] ?? []).filter((l) =>
                filtros.every(([f, c, v]) => (f === 'eq' ? valor(l, c) === v : true)),
              )
              rows = rows.slice(0, teto)
              const limpas = rows.map(({ __empresa, ...resto }) => (void __empresa, Object.fromEntries(Object.entries(resto).filter(([k]) => !k.startsWith('_f_') && (!colunas || colunas.includes(k))))))
              if (op === 'insert' || op === 'upsert') {
                escritas.push({ tabela, op, payload, afetados: [] })
                const criado = { id: 99, nome: (payload as { nome?: string })?.nome ?? 'novo' }
                return Promise.resolve({ data: terminal ? criado : [criado], error: null }).then(ok)
              }
              if (op === 'update' || op === 'delete') {
                escritas.push({ tabela, op, payload, afetados: limpas.map((l) => l.id) })
                return Promise.resolve({ data: limpas.map((l) => ({ id: l.id })), error: null }).then(ok)
              }
              if (terminal === 'maybeSingle') {
                if (limpas.length > 1) {
                  return Promise.resolve({ data: null, error: { code: 'PGRST116', message: 'mais de uma linha' } }).then(ok)
                }
                return Promise.resolve({ data: limpas[0] ?? null, error: null }).then(ok)
              }
              return Promise.resolve({ data: limpas, error: null }).then(ok)
            }
          }
          if (prop === 'maybeSingle' || prop === 'single') {
            terminal = prop
            return () => builder
          }
          return (...args: unknown[]) => {
            if (prop === 'insert' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
              op = prop
              payload = args[0]
            }
            if (prop === 'limit') teto = Number(args[0])
            if (prop === 'select' && typeof args[0] === 'string' && !args[0].includes('(')) {
              colunas = args[0].split(',').map((c) => c.trim())
            }
            if (prop === 'eq') filtros.push(['eq', String(args[0]), args[1]])
            return builder
          }
        },
      },
    )
    return builder
  }
  const client = { from }
  h.cliente = client
  return { escritas, consultas }
}

beforeEach(() => {
  registrarFalha.mockClear()
  h.empresaDaFilial = new Map()
  h.sessao = EMP_A
})

describe('criarTipoItem — o slug é único POR EMPRESA', () => {
  it('slug que só existe na OUTRA empresa: cria na minha, com a minha empresa no INSERT', async () => {
    const { criarTipoItem } = await import('@/lib/actions/tipos-item')
    const f = clienteFalso({ tipos_item: [{ __empresa: EMP_B, id: 7, slug: 'cabo_rede', ativo: true }] })
    const r = await criarTipoItem({ slug: 'cabo_rede', rotulo: 'Cabo de rede', ordem: 10, empresaDoRender: EMP_A })
    expect(r).toEqual({ ok: true, id: 99 })
    const ins = f.escritas.find((e) => e.tabela === 'tipos_item' && e.op === 'insert')
    expect(ins?.payload).toMatchObject({ empresa_id: EMP_A, slug: 'cabo_rede' })
  })

  it('slug repetido nas duas empresas: reativa SÓ o da minha (sem o filtro o maybeSingle erra)', async () => {
    const { criarTipoItem } = await import('@/lib/actions/tipos-item')
    const f = clienteFalso({
      tipos_item: [
        { __empresa: EMP_A, id: 1, slug: 'fone', ativo: false },
        { __empresa: EMP_B, id: 2, slug: 'fone', ativo: true },
      ],
    })
    const r = await criarTipoItem({ slug: 'fone', rotulo: 'Fone', ordem: 10, empresaDoRender: EMP_A })
    expect(r).toMatchObject({ ok: true, id: 1, reativado: true })
    expect(f.consultas.find((c) => c.tabela === 'tipos_item')?.filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
  })
})

describe('criarItemInline — o nome_chave é único POR EMPRESA', () => {
  it('homônimo só na OUTRA empresa: cria o item na minha, com a minha empresa', async () => {
    const { criarItemInline } = await import('@/lib/actions/itens')
    const f = clienteFalso({
      itens: [{ __empresa: EMP_B, id: 500, nome: 'Mochila', nome_chave: 'mochila', ativo: true, grupo: 'acessorio', ordem: 10 }],
    })
    const r = await criarItemInline({ nome: 'Mochila', grupo: 'acessorio', empresaDoRender: EMP_A })
    expect(r).toMatchObject({ ok: true, id: 99 })
    const ins = f.escritas.find((e) => e.tabela === 'itens' && e.op === 'insert')
    expect(ins?.payload).toMatchObject({ empresa_id: EMP_A })
  })

  it('homônimo nas duas: devolve o da minha empresa, sem erro de "mais de uma linha"', async () => {
    const { criarItemInline } = await import('@/lib/actions/itens')
    clienteFalso({
      itens: [
        { __empresa: EMP_A, id: 5, nome: 'Mochila', nome_chave: 'mochila', ativo: true },
        { __empresa: EMP_B, id: 500, nome: 'Mochila', nome_chave: 'mochila', ativo: true },
      ],
    })
    expect(await criarItemInline({ nome: 'Mochila', grupo: 'acessorio', empresaDoRender: EMP_A })).toEqual({ ok: true, id: 5 })
  })
})

describe('criarColaboradorInline — o nome_chave é único POR EMPRESA, e a empresa é a da FILIAL', () => {
  it('com filial da empresa B: o homônimo da A não vale, e a pessoa nasce na B', async () => {
    const { criarColaboradorInline } = await import('@/lib/actions/colaboradores')
    h.empresaDaFilial.set(11, EMP_B)
    const f = clienteFalso({
      colaboradores: [{ __empresa: EMP_A, id: 'a-maria', nome: 'Maria Silva', nome_chave: 'maria silva', ativo: true }],
    })
    const r = await criarColaboradorInline({ nome: 'Maria Silva', filial_id: 11, empresaDoRender: EMP_A })
    expect(r).toMatchObject({ ok: true, id: 99 })
    const ins = f.escritas.find((e) => e.tabela === 'colaboradores' && e.op === 'insert')
    expect(ins?.payload).toMatchObject({ empresa_id: EMP_B })
  })

  it('sem filial: a empresa é a da SESSÃO e o homônimo dela é devolvido', async () => {
    const { criarColaboradorInline } = await import('@/lib/actions/colaboradores')
    clienteFalso({
      colaboradores: [
        { __empresa: EMP_A, id: 'a-maria', nome: 'Maria Silva', nome_chave: 'maria silva', ativo: true },
        { __empresa: EMP_B, id: 'b-maria', nome: 'Maria Silva', nome_chave: 'maria silva', ativo: true },
      ],
    })
    expect(await criarColaboradorInline({ nome: 'Maria Silva', empresaDoRender: EMP_A })).toEqual({ ok: true, id: 'a-maria', nome: 'Maria Silva' })
  })

  it('filial que não resolve empresa: recusa com frase, nunca grava sem empresa', async () => {
    const { criarColaboradorInline } = await import('@/lib/actions/colaboradores')
    const f = clienteFalso({ colaboradores: [] })
    const r = await criarColaboradorInline({ nome: 'Ciclano Teste', filial_id: 404 })
    expect(r.ok).toBe(false)
    expect(f.escritas).toEqual([])
  })
})

const motivos: Linha[] = [
  { __empresa: EMP_A, id: 1, codigo: 'perda' },
  { __empresa: EMP_B, id: 2, codigo: 'perda' },
]

describe('atualizarMotivo — o código é único POR EMPRESA; o update só alcança a minha', () => {
  it('grava SÓ na linha da empresa de quem escreve', async () => {
    const { atualizarMotivo } = await import('@/lib/actions/admin')
    const f = clienteFalso({ motivos })
    const r = await atualizarMotivo({ codigo: 'perda', rotulo: 'Perda', aplica_a: ['saida'], ativo: true, empresaDoRender: EMP_A })
    expect(r).toEqual({ ok: true })
    const up = f.escritas.find((e) => e.tabela === 'motivos' && e.op === 'update')
    expect(up?.afetados).toEqual([1])
  })
  it('0 linhas alcançadas: "Motivo não encontrado."', async () => {
    const { atualizarMotivo } = await import('@/lib/actions/admin')
    clienteFalso({ motivos: [{ __empresa: EMP_B, id: 2, codigo: 'perda' }] })
    const r = await atualizarMotivo({ codigo: 'perda', rotulo: 'Perda', aplica_a: ['saida'], ativo: true, empresaDoRender: EMP_A })
    expect(r).toEqual({ ok: false, erro: 'Motivo não encontrado.' })
  })
})

describe('consultarVersaoDoPeriodo / lerUltimaVersao — a versão é a da empresa do relatório', () => {
  it('o consolidado lê a versão só da empresa da SESSÃO (ramo filial null)', async () => {
    const { consultarVersaoDoPeriodo } = await import('@/lib/actions/relatorios')
    const f = clienteFalso({
      relatorios_gerados: [
        { __empresa: EMP_B, versao: 7, gerado_em: '2026-11-01T00:00:00Z', autor: { id: '00000000-0000-4000-8000-0000000000b1', nome: 'B' }, _f_filial_id: null, _f_periodo_de: '2026-11-02', _f_periodo_ate: '2026-11-06' },
        { __empresa: EMP_A, versao: 2, gerado_em: '2026-11-01T00:00:00Z', autor: { id: '00000000-0000-4000-8000-0000000000a1', nome: 'A' }, _f_filial_id: null, _f_periodo_de: '2026-11-02', _f_periodo_ate: '2026-11-06' },
      ],
    })
    const r = await consultarVersaoDoPeriodo({ filialSlug: 'geral', de: '2026-11-02', ate: '2026-11-06' })
    expect(r?.versao).toBe(2)
    const q = f.consultas.find((c) => c.tabela === 'relatorios_gerados')
    expect(q?.filtros).toContainEqual(['eq', 'empresa_id', EMP_A])
  })
})

describe('F70 — a empresa é a da SESSÃO, não uma fixa (o homônimo entre empresas, do lado de B)', () => {
  it('sessão em B: o slug do tipo repetido reativa SÓ o da B, e o INSERT novo nasce na B', async () => {
    h.sessao = EMP_B
    const { criarTipoItem } = await import('@/lib/actions/tipos-item')
    const f = clienteFalso({
      tipos_item: [
        { __empresa: EMP_A, id: 1, slug: 'fone', ativo: true },
        { __empresa: EMP_B, id: 2, slug: 'fone', ativo: false },
      ],
    })
    expect(await criarTipoItem({ slug: 'fone', rotulo: 'Fone', ordem: 10, empresaDoRender: EMP_B })).toMatchObject({
      ok: true,
      id: 2,
      reativado: true,
    })
    expect(f.consultas.find((c) => c.tabela === 'tipos_item')?.filtros).toContainEqual(['eq', 'empresa_id', EMP_B])
    clienteFalso({ tipos_item: [{ __empresa: EMP_A, id: 1, slug: 'novo_tipo', ativo: true }] })
    const g = await criarTipoItem({ slug: 'novo_tipo', rotulo: 'Novo', ordem: 10, empresaDoRender: EMP_B })
    expect(g).toEqual({ ok: true, id: 99 })
  })

  it('sessão em B: o colaborador sem filial nasce na B e o homônimo devolvido é o da B', async () => {
    h.sessao = EMP_B
    const { criarColaboradorInline } = await import('@/lib/actions/colaboradores')
    clienteFalso({
      colaboradores: [
        { __empresa: EMP_A, id: 'a-maria', nome: 'Maria Silva', nome_chave: 'maria silva', ativo: true },
        { __empresa: EMP_B, id: 'b-maria', nome: 'Maria Silva', nome_chave: 'maria silva', ativo: true },
      ],
    })
    expect(await criarColaboradorInline({ nome: 'Maria Silva', empresaDoRender: EMP_B })).toEqual({
      ok: true,
      id: 'b-maria',
      nome: 'Maria Silva',
    })
  })

  it('sessão em B: o motivo só é gravado na linha da B', async () => {
    h.sessao = EMP_B
    const { atualizarMotivo } = await import('@/lib/actions/admin')
    const f = clienteFalso({ motivos })
    const r = await atualizarMotivo({ codigo: 'perda', rotulo: 'Perda', aplica_a: ['saida'], ativo: true, empresaDoRender: EMP_B })
    expect(r).toEqual({ ok: true })
    expect(f.escritas.find((e) => e.tabela === 'motivos' && e.op === 'update')?.afetados).toEqual([2])
  })

  it('duas abas: o formulário desenhado em A, a sessão já em B — recusa com a frase e NÃO lê nem grava nada', async () => {
    h.sessao = EMP_B
    const { criarTipoItem } = await import('@/lib/actions/tipos-item')
    const { MSG_EMPRESA_MUDOU } = await import('@/lib/auth/acesso')
    const f = clienteFalso({ tipos_item: [] })
    const r = await criarTipoItem({ slug: 'fone', rotulo: 'Fone', ordem: 10, empresaDoRender: EMP_A })
    expect(r).toEqual({ ok: false, erro: MSG_EMPRESA_MUDOU })
    expect(f.escritas).toEqual([])
    expect(f.consultas).toEqual([])
  })
})
