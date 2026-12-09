import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConvidarUsuarioDialog } from './convidar-usuario-dialog'

// F69 (01/12/2026) — GRAU 2 (interação real) do diálogo "Convidar usuário" nos dois desfechos de sucesso da action:
//   · o de sempre: o link gerado aparece para copiar;
//   · o NOVO (decisão 01/12-1 do Johnny): a pessoa já tem conta no sistema por outra empresa — o acesso a esta empresa é
//     liberado SEM link, e o diálogo diz isso (sem caixa de link, sem botão "Copiar").
// Dublês: a Server Action (o resultado é o que a action devolve em cada caminho), o roteador e o toast.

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

async function convidarComoConsulta(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Convidar usuário/ }))
  await user.type(screen.getByLabelText('E-mail'), 'fulano.ficticio@wap.ind.br')
  await user.click(screen.getByRole('combobox', { name: 'Cargo' }))
  await user.click(await screen.findByRole('option', { name: /Consulta/ }))
  await user.click(screen.getByRole('button', { name: 'Gerar link' }))
}

// F70C (ajuste declarado): a lista chega por PROP do Server Component (antes vinha do espelho TS da WAP)
const WAP = ['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com']

describe('ConvidarUsuarioDialog — os dois desfechos do convite', () => {
  it('conta nova: mostra o link de convite para copiar', async () => {
    convidarUsuario.mockResolvedValue({ ok: true, reenvio: false, link: 'https://exemplo.test/auth/confirm?token_hash=ficticio&type=invite' })
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId="11111111-1111-4111-8111-111111111111" dominios={WAP} />)
    await convidarComoConsulta(user)
    expect(await screen.findByText('Convite gerado — copie o link')).toBeTruthy()
    expect(screen.getByText(/token_hash=ficticio/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Copiar/ })).toBeTruthy()
  })

  it('conta de outra empresa: o acesso é liberado SEM link, e o diálogo diz isso', async () => {
    convidarUsuario.mockResolvedValue({
      ok: true,
      semLink: true,
      mensagem:
        'Esta pessoa já tem conta no sistema: o acesso a esta empresa foi liberado com o cargo escolhido. Ela entra com a senha que já usa — nenhum link foi gerado.',
    })
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId="11111111-1111-4111-8111-111111111111" dominios={WAP} />)
    await convidarComoConsulta(user)
    expect(await screen.findByText('Acesso liberado — nenhum link')).toBeTruthy()
    expect(screen.getByText(/Ela entra com a senha que já usa/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Copiar/ })).toBeNull()
    expect(screen.queryByText(/token_hash/)).toBeNull()
  })

  it('conta sem vínculo, vinculada agora: o diálogo diz que cargo e filiais FORAM gravados (não "não alterados")', async () => {
    convidarUsuario.mockResolvedValue({
      ok: true,
      reenvio: true,
      vinculado: true,
      link: 'https://exemplo.test/auth/confirm?token_hash=ficticio&type=recovery',
    })
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId="11111111-1111-4111-8111-111111111111" dominios={WAP} />)
    await convidarComoConsulta(user)
    expect(await screen.findByText(/vinculada a esta empresa agora/)).toBeTruthy()
    expect(screen.queryByText(/não foram alterados/)).toBeNull()
    expect(screen.getByRole('button', { name: /Copiar/ })).toBeTruthy()
  })

  it('reenvio de conta desta empresa: o cargo e as filiais NÃO foram alterados', async () => {
    convidarUsuario.mockResolvedValue({ ok: true, reenvio: true, link: 'https://exemplo.test/auth/confirm?token_hash=ficticio&type=recovery' })
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId="11111111-1111-4111-8111-111111111111" dominios={WAP} />)
    await convidarComoConsulta(user)
    expect(await screen.findByText(/não foram alterados/)).toBeTruthy()
  })

  it('acesso gravado mas o link não saiu: diz que o cargo foi gravado e manda gerar o link na lista', async () => {
    convidarUsuario.mockResolvedValue({
      ok: true,
      semLink: true,
      linkPendente: true,
      mensagem: 'O acesso a esta empresa foi liberado com o cargo e as filiais escolhidos, mas não foi possível gerar o link agora.',
    })
    const user = userEvent.setup()
    render(<ConvidarUsuarioDialog filiais={[]} empresaId="11111111-1111-4111-8111-111111111111" dominios={WAP} />)
    await convidarComoConsulta(user)
    expect(await screen.findByText(/já foram gravados/)).toBeTruthy()
    expect(screen.queryByText(/plataforma/)).toBeNull()
  })
})
