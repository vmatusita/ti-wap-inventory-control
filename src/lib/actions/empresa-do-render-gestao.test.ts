import { beforeEach, describe, expect, it, vi } from 'vitest'

// F70 (decisão 5) — A EMPRESA DO RENDER NAS ACTIONS DE GESTÃO. O formulário desenhado com a empresa A e enviado depois da
// troca para B (outra aba) chega à action com `empresaDoRender` = A, e a guarda (que leu a escolhida = B) o recusa com
// "A empresa mudou em outra aba. Recarregue a página." — SEM tocar o banco, o Auth nem a trilha. Dublês: o client de sessão
// (um objeto que falha se for tocado), a guarda (devolve a empresa B como a escolhida) e a porta de RPC; a comparação é a
// `conferirEmpresaDoRender` REAL.

const h = vi.hoisted(() => ({
  tocou: [] as string[],
  EMPRESA_A: '11111111-1111-4111-8111-111111111111',
  EMPRESA_B: '22222222-2222-4222-8222-222222222222',
}))
const { EMPRESA_A } = h

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () =>
    new Proxy({}, {
      get: (_t, p) => {
        if (p === 'then') return undefined // o `await` do client não é uso dele
        h.tocou.push(`client.${String(p)}`)
        throw new Error('o client foi tocado')
      },
    }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => { h.tocou.push('admin'); throw new Error('o client administrativo foi tocado') },
}))
vi.mock('@/lib/supabase/rpc', () => ({
  chamarRpc: async (_c: unknown, nome: string) => { h.tocou.push(`rpc.${nome}`); return { data: null, error: null } },
}))
vi.mock('@/lib/auditoria-registro', () => ({
  registrarEventoAdmin: async () => { h.tocou.push('trilha') },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => { h.tocou.push('revalidate') } }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/auth/acesso', async (importarOriginal) => {
  const real = await importarOriginal<typeof import('@/lib/auth/acesso')>()
  const aut = { ok: true as const, uid: 'u-ficticio', papel: 'dev' as const, empresaId: h.EMPRESA_B }
  return { ...real, exigirAdmin: async () => aut, exigirDev: async () => aut }
})

import { convidarUsuario, criarFilial, criarMotivo, atualizarMotivo, editarUsuario, definirStatusUsuario, gerarLinkDeAcesso } from '@/lib/actions/admin'
import { alterarEmailUsuario, apagarUsuario, encerrarSessoes } from '@/lib/actions/dev'
import { aplicarImport } from '@/lib/actions/importar'
import { criarSenhaAcesso, testarSenhaAcesso, definirStatusSenha } from '@/lib/actions/senhas'
import { MSG_EMPRESA_MUDOU } from '@/lib/auth/acesso'

const USUARIO = '33333333-3333-4333-8333-333333333333'

beforeEach(() => {
  h.tocou.length = 0
})

describe('toda action de gestão de destino S recusa o formulário desenhado para OUTRA empresa, sem tocar nada', () => {
  const casos: [string, () => Promise<{ ok: boolean; erro?: string }>][] = [
    ['convidarUsuario', () => convidarUsuario({ email: 'fulano.ficticio@wap.ind.br', papel: 'consulta', filiais: [], empresaDoRender: EMPRESA_A })],
    ['gerarLinkDeAcesso', () => gerarLinkDeAcesso({ email: 'fulano.ficticio@wap.ind.br', empresaDoRender: EMPRESA_A })],
    ['editarUsuario', () => editarUsuario({ usuarioId: USUARIO, papel: 'consulta', filiais: [], empresaDoRender: EMPRESA_A })],
    ['definirStatusUsuario', () => definirStatusUsuario({ usuarioId: USUARIO, ativo: false, empresaDoRender: EMPRESA_A })],
    ['criarFilial', () => criarFilial({ nome: 'Filial Ficticia', slug: 'ficticia', empresaDoRender: EMPRESA_A })],
    ['criarMotivo', () => criarMotivo({ codigo: 'ficticio', rotulo: 'Fictício', aplica_a: ['compra'], empresaDoRender: EMPRESA_A })],
    ['atualizarMotivo', () => atualizarMotivo({ codigo: 'ficticio', rotulo: 'Fictício', aplica_a: ['compra'], ativo: true, empresaDoRender: EMPRESA_A })],
    ['alterarEmailUsuario', () => alterarEmailUsuario({ usuarioId: USUARIO, email: 'fulano.ficticio@wap.ind.br', empresaDoRender: EMPRESA_A })],
    ['apagarUsuario', () => apagarUsuario({ usuarioId: USUARIO, confirmacao: 'x@wap.ind.br', empresaDoRender: EMPRESA_A })],
    ['encerrarSessoes', () => encerrarSessoes({ usuarioId: USUARIO, empresaDoRender: EMPRESA_A })],
    [
      'aplicarImport',
      () =>
        aplicarImport({
          plano: {} as never,
          confirmacaoTexto: 'Filial Ficticia',
          custoPreview: {} as never,
          correcoes: [],
          empresaDoRender: EMPRESA_A,
        }),
    ],
    ['criarSenhaAcesso', () => criarSenhaAcesso({ rotulo: 'Rótulo fictício', senha: 'senha-ficticia-1', empresaDoRender: EMPRESA_A })],
    ['testarSenhaAcesso', () => testarSenhaAcesso({ id: USUARIO, senha: 'senha-ficticia-1', empresaDoRender: EMPRESA_A })],
    ['definirStatusSenha', () => definirStatusSenha(USUARIO, false, EMPRESA_A)],
  ]

  it.each(casos)('%s', async (_nome, chamar) => {
    const r = await chamar()
    expect(r).toEqual({ ok: false, erro: MSG_EMPRESA_MUDOU })
    // nenhum client, nenhuma RPC, nenhuma trilha, nenhum Auth: a recusa vem antes de qualquer efeito
    expect(h.tocou).toEqual([])
  })

  it('o formulário sem o campo (payload forjado) também é recusado', async () => {
    const r = await criarMotivo({ codigo: 'ficticio', rotulo: 'Fictício', aplica_a: ['compra'] } as never)
    expect(r).toEqual({ ok: false, erro: MSG_EMPRESA_MUDOU })
  })
})
