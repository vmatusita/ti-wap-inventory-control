import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (07/12/2026) — A EMPRESA DO RENDER NAS ACTIONS DE CATÁLOGO E DE PESSOAS (PLAN-F70 decisão 5, trava 9).
//
// Item, kit, tipo e colaborador (sem filial) são de destino S: a empresa vem da GUARDA (`aut.empresaId`, a escolhida). O
// formulário leva a empresa com que o Server Component o desenhou (`empresaDoRender`); a action a compara com a da guarda
// e, se divergir — a troca foi feita em outra aba —, recusa com a frase de `MSG_EMPRESA_MUDOU` e NÃO GRAVA. Duas "abas": o
// formulário de A é enviado depois de a sessão passar para B. Cliente falso que conta as escritas; dados fictícios.

const EMP_A = '00000000-0000-4000-a000-00000000000a'
const EMP_B = '00000000-0000-4000-a000-00000000000b'

type Escrita = { tabela: string; op: string; payload: unknown }
const h = vi.hoisted(() => ({
  cliente: null as unknown,
  /** a empresa que a GUARDA lê agora (a escolhida da sessão) */
  sessao: '' as string,
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({}) }))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.cliente }))
vi.mock('@/lib/auth/acesso', async () => {
  const real = await vi.importActual<typeof import('@/lib/auth/acesso')>('@/lib/auth/acesso')
  const guarda = async () => ({ ok: true as const, uid: 'u-ficticio', papel: 'admin' as const, empresaId: h.sessao })
  return { ...real, exigirAdmin: guarda, exigirPapel: guarda, exigirEscrita: guarda }
})
vi.mock('@/lib/escopo/empresa-da-filial', () => ({
  empresaDaFilial: async () => null,
  empresasDasFiliais: async () => new Map(),
  unidadesDaMesmaEmpresa: async () => [],
}))

function clienteFalso() {
  const escritas: Escrita[] = []
  function from(tabela: string) {
    let op = 'select'
    let payload: unknown = null
    const builder: unknown = new Proxy(
      {},
      {
        get(_a, prop: string) {
          if (prop === 'then') {
            return (ok: (v: unknown) => unknown) => {
              if (op !== 'select') escritas.push({ tabela, op, payload })
              const criado = { id: 99, nome: 'novo' }
              return Promise.resolve({ data: op === 'select' ? null : criado, error: null }).then(ok)
            }
          }
          return (...args: unknown[]) => {
            if (prop === 'insert' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
              op = prop
              payload = args[0]
            }
            return builder
          }
        },
      },
    )
    return builder
  }
  h.cliente = { from }
  return escritas
}

const MSG = 'A empresa mudou em outra aba. Recarregue a página.'

beforeEach(() => {
  h.sessao = EMP_A
})

describe('o formulário de A enviado depois da troca para B: recusa e não grava', () => {
  it('criarItem, atualizarItem e excluirItem', async () => {
    const { criarItem, atualizarItem, excluirItem } = await import('@/lib/actions/itens')
    const escritas = clienteFalso()
    h.sessao = EMP_B // a aba trocou a empresa
    expect(await criarItem({ nome: 'Mochila', grupo: 'acessorio', ordem: 10, estoque_minimo: 0, empresaDoRender: EMP_A })).toEqual({
      ok: false,
      erro: MSG,
    })
    expect(
      await atualizarItem({ id: 1, nome: 'Mochila', grupo: 'acessorio', ordem: 10, ativo: true, estoque_minimo: 0, empresaDoRender: EMP_A }),
    ).toEqual({ ok: false, erro: MSG })
    expect(await excluirItem({ id: 1, empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })

  it('criarItemInline (o item que nasce no meio do lançamento)', async () => {
    const { criarItemInline } = await import('@/lib/actions/itens')
    const escritas = clienteFalso()
    h.sessao = EMP_B
    expect(await criarItemInline({ nome: 'Mochila', grupo: 'acessorio', empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })

  it('criarKit e atualizarKit', async () => {
    const { criarKit, atualizarKit } = await import('@/lib/actions/kits')
    const escritas = clienteFalso()
    h.sessao = EMP_B
    const payload = { tipo: 'saida', categorias: ['notebook'] } as never
    expect(await criarKit({ nome: 'Kit novo', payload, empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(
      await atualizarKit({ id: '00000000-0000-4000-8000-000000000001', nome: 'Kit novo', payload, ativo: true, empresaDoRender: EMP_A }),
    ).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })

  it('criarTipoItem, atualizarTipoItem e definirTipoDoItem', async () => {
    const { criarTipoItem, atualizarTipoItem, definirTipoDoItem } = await import('@/lib/actions/tipos-item')
    const escritas = clienteFalso()
    h.sessao = EMP_B
    expect(await criarTipoItem({ slug: 'cabo_rede', rotulo: 'Cabo de rede', empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(await atualizarTipoItem({ id: 1, rotulo: 'Cabo', ordem: 10, ativo: true, empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(await definirTipoDoItem({ item_id: 1, tipo_id: 2, empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })

  it('colaborador SEM filial: criarColaborador, criarColaboradorInline, atualizarColaborador e consolidarColaboradores', async () => {
    const { criarColaborador, criarColaboradorInline, atualizarColaborador, consolidarColaboradores } = await import(
      '@/lib/actions/colaboradores'
    )
    const escritas = clienteFalso()
    h.sessao = EMP_B
    expect(await criarColaborador({ nome: 'Fulano de Tal', empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(await criarColaboradorInline({ nome: 'Fulano de Tal', empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(
      await atualizarColaborador({ id: '00000000-0000-4000-8000-000000000001', nome: 'Fulano', ativo: true, empresaDoRender: EMP_A }),
    ).toEqual({ ok: false, erro: MSG })
    expect(await consolidarColaboradores({ chaves: ['fulano de tal'], empresaDoRender: EMP_A })).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })

  it('o campo ausente também recusa (a trava não depende de o formulário ter mandado o campo)', async () => {
    const { criarColaboradorInline } = await import('@/lib/actions/colaboradores')
    const escritas = clienteFalso()
    expect(await criarColaboradorInline({ nome: 'Fulano de Tal' })).toEqual({ ok: false, erro: MSG })
    expect(escritas).toEqual([])
  })
})

describe('a empresa conferida é a que o INSERT grava (a da guarda, nunca a do formulário)', () => {
  it('criarItem, criarKit, criarTipoItem e criarColaborador nascem em `aut.empresaId`', async () => {
    const { criarItem } = await import('@/lib/actions/itens')
    const { criarKit } = await import('@/lib/actions/kits')
    const { criarTipoItem } = await import('@/lib/actions/tipos-item')
    const { criarColaborador } = await import('@/lib/actions/colaboradores')
    const escritas = clienteFalso()
    h.sessao = EMP_A
    expect(await criarItem({ nome: 'Mochila', grupo: 'acessorio', ordem: 10, estoque_minimo: 0, empresaDoRender: EMP_A })).toMatchObject({ ok: true })
    expect(
      await criarKit({ nome: 'Kit novo', payload: { tipo: 'saida', categorias: ['notebook'] } as never, empresaDoRender: EMP_A }),
    ).toMatchObject({ ok: true })
    expect(await criarTipoItem({ slug: 'cabo_rede', rotulo: 'Cabo de rede', empresaDoRender: EMP_A })).toMatchObject({ ok: true })
    expect(await criarColaborador({ nome: 'Fulano de Tal', empresaDoRender: EMP_A })).toMatchObject({ ok: true })
    const inserts = escritas.filter((e) => e.op === 'insert')
    expect(inserts.map((e) => e.tabela)).toEqual(['itens', 'kits_modelos', 'tipos_item', 'colaboradores'])
    for (const i of inserts) expect((i.payload as { empresa_id: string }).empresa_id).toBe(EMP_A)
  })
})
