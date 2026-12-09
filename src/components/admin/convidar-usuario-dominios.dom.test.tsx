import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConvidarUsuarioDialog } from './convidar-usuario-dialog'

// F70C (09/12/2026) — O CONVITE PELA LISTA DA EMPRESA (PLAN-F70C §2.2, D8; tabela §3.2). A lista chega por PROP do Server
// Component (`dominiosDaEmpresa(empresaId)`), nunca do espelho TS da WAP. Duas empresas: a WAP (texto e placeholder de hoje,
// byte a byte) e a "Empresa Alfa" FICTÍCIA (`@alfa.example`). Dublês: a Server Action, o roteador e o toast.

const convidarUsuario = vi.hoisted(() => vi.fn())
vi.mock('@/lib/actions/admin', () => ({ convidarUsuario }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))

afterEach(() => {
  cleanup()
  convidarUsuario.mockReset()
})

const EMPRESA = '11111111-1111-4111-8111-111111111111'
const WAP = ['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com']

describe('ConvidarUsuarioDialog — os domínios são os da empresa', () => {
  it('WAP: o texto de ajuda e o placeholder de hoje, byte a byte', async () => {
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId={EMPRESA} dominios={WAP} />)
    await user.click(screen.getByRole('button', { name: /Convidar usuário/ }))
    expect(screen.getByText('@wap.ind.br, @stefanini.com ou @latam.stefanini.com')).toBeTruthy()
    expect(screen.getByLabelText('E-mail').getAttribute('placeholder')).toBe('nome@wap.ind.br')
    await user.type(screen.getByLabelText('E-mail'), 'fulano@alfa.example')
    expect(screen.getByText('O e-mail precisa terminar com @wap.ind.br, @stefanini.com ou @latam.stefanini.com.')).toBeTruthy()
  })

  it('Alfa: o texto, o placeholder e a recusa citam @alfa.example; o domínio da WAP não passa', async () => {
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId={EMPRESA} dominios={['@alfa.example']} />)
    await user.click(screen.getByRole('button', { name: /Convidar usuário/ }))
    expect(screen.getByText('@alfa.example')).toBeTruthy()
    expect(screen.getByLabelText('E-mail').getAttribute('placeholder')).toBe('nome@alfa.example')
    await user.type(screen.getByLabelText('E-mail'), 'fulano@wap.ind.br')
    expect(screen.getByText('O e-mail precisa terminar com @alfa.example.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Gerar link' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByText(/@wap\.ind\.br, @stefanini/)).toBeNull()
  })

  it('Alfa: o e-mail da Alfa libera o botão (com o cargo Consulta)', async () => {
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId={EMPRESA} dominios={['@alfa.example']} />)
    await user.click(screen.getByRole('button', { name: /Convidar usuário/ }))
    await user.type(screen.getByLabelText('E-mail'), 'fulano@alfa.example')
    await user.click(screen.getByRole('combobox', { name: 'Cargo' }))
    await user.click(await screen.findByRole('option', { name: /Consulta/ }))
    expect(screen.queryByText(/O e-mail precisa terminar/)).toBeNull()
    expect((screen.getByRole('button', { name: 'Gerar link' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('empresa sem domínio: o diálogo diz isso e não libera o botão', async () => {
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId={EMPRESA} dominios={[]} />)
    await user.click(screen.getByRole('button', { name: /Convidar usuário/ }))
    expect(screen.getByText(/Esta empresa ainda não tem domínio de e-mail aceito/)).toBeTruthy()
    await user.type(screen.getByLabelText('E-mail'), 'fulano@alfa.example')
    expect((screen.getByRole('button', { name: 'Gerar link' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
