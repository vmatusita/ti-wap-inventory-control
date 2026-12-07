import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SeletorEmpresa } from './seletor-empresa'

// F70 (07/12/2026) — GRAU 2 do seletor de empresa (PLAN-F70 decisão 7 e trava 6). Dublês: a Server Action, o roteador
// (pathname + search da rota atual) e o toast. Empresas 100% fictícias.

const escolherEmpresa = vi.hoisted(() => vi.fn())
const toastErro = vi.hoisted(() => vi.fn())
vi.mock('@/lib/actions/empresa', () => ({ escolherEmpresa }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/movimentacoes',
  useSearchParams: () => new URLSearchParams('tipo=saida&pagina=2'),
}))
vi.mock('sonner', () => ({ toast: { error: toastErro, success: vi.fn() } }))

const ALFA = { id: '00000000-0000-4000-8000-0000000000a1', nome: 'Empresa Alfa' }
const BETA = { id: '00000000-0000-4000-8000-0000000000b2', nome: 'Empresa Beta' }

beforeEach(() => {
  window.sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  escolherEmpresa.mockReset()
  toastErro.mockReset()
})

describe('SeletorEmpresa', () => {
  it('com 1 empresa alcançável não desenha nada (nem o rótulo)', () => {
    const { container } = render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA]} />)
    expect(screen.queryByText('Empresa')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('button')).toBeNull()
    // o marcador que o smoke de produção procura (a conta do smoke alcança UMA empresa)
    expect(container.innerHTML).not.toContain('data-seletor-empresa')
  })

  it('com 2: o marcador do smoke (data-seletor-empresa) está no HTML', () => {
    const { container } = render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    expect(container.querySelector('[data-seletor-empresa]')).not.toBeNull()
  })

  it('com 2: rótulo "Empresa", botão com o nome da escolhida e aria-current só nela', async () => {
    const user = userEvent.setup()
    render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    expect(screen.getAllByText('Empresa').length).toBeGreaterThan(0)
    const botao = screen.getByRole('button', { name: /Empresa Alfa/ })
    expect(botao.textContent).toContain('Empresa Alfa')
    await user.click(botao)
    const itemAlfa = await screen.findByRole('menuitem', { name: /Empresa Alfa/ })
    const itemBeta = screen.getByRole('menuitem', { name: /Empresa Beta/ })
    expect(itemAlfa.getAttribute('aria-current')).toBe('true')
    expect(itemBeta.getAttribute('aria-current')).toBeNull()
  })

  it('escolher outra empresa chama a action com modo "trocar" e a rota atual (pathname + search)', async () => {
    escolherEmpresa.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    await user.click(screen.getByRole('button', { name: /Empresa Alfa/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Empresa Beta/ }))
    expect(escolherEmpresa).toHaveBeenCalledTimes(1)
    expect(escolherEmpresa).toHaveBeenCalledWith({
      empresaId: BETA.id,
      rota: '/movimentacoes?tipo=saida&pagina=2',
      modo: 'trocar',
    })
  })

  it('escolher a empresa que já é a escolhida não chama a action', async () => {
    const user = userEvent.setup()
    render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    await user.click(screen.getByRole('button', { name: /Empresa Alfa/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Empresa Alfa/ }))
    expect(escolherEmpresa).not.toHaveBeenCalled()
  })

  it('recusa da action vira aviso em pt-BR', async () => {
    escolherEmpresa.mockResolvedValue({ ok: false, erro: 'Você não tem acesso a essa empresa.' })
    const user = userEvent.setup()
    render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    await user.click(screen.getByRole('button', { name: /Empresa Alfa/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Empresa Beta/ }))
    expect(toastErro).toHaveBeenCalledWith('Você não tem acesso a essa empresa.')
  })

  it('anuncia "Empresa trocada para <nome>" quando a escolhida muda em relação à última vista, e foca o <main>', () => {
    const main = document.createElement('main')
    main.tabIndex = -1
    document.body.appendChild(main)
    const { rerender } = render(<SeletorEmpresa escolhida={ALFA} alcancaveis={[ALFA, BETA]} />)
    // primeira vista da sessão: só guarda, não anuncia
    expect(screen.getByRole('status').textContent).toBe('')
    rerender(<SeletorEmpresa escolhida={BETA} alcancaveis={[ALFA, BETA]} />)
    expect(screen.getByRole('status').textContent).toBe('Empresa trocada para Empresa Beta')
    expect(document.activeElement).toBe(main)
    main.remove()
  })
})
