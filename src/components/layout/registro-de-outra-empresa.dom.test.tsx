import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToStaticMarkup } from 'react-dom/server'
import { RegistroDeOutraEmpresa } from './registro-de-outra-empresa'

// F70 (07/12/2026) — o aviso "Este registro é de outra empresa" (PLAN-F70 decisão 8, trava 6): o HTML não carrega NENHUM
// campo do registro; um botão por empresa; o clique chama a action no modo "abrir-registro" com a própria rota.

const escolherEmpresa = vi.hoisted(() => vi.fn())
vi.mock('@/lib/actions/empresa', () => ({ escolherEmpresa }))

const ALFA = { id: '00000000-0000-4000-8000-0000000000a1', nome: 'Empresa Alfa' }
const BETA = { id: '00000000-0000-4000-8000-0000000000b2', nome: 'Empresa Beta' }
const ROTA = '/ativos/00000000-0000-4000-8000-000000000999?aba=historico'

afterEach(() => {
  cleanup()
  escolherEmpresa.mockReset()
})

describe('RegistroDeOutraEmpresa', () => {
  it('o HTML tem só o nome da empresa e a ação — nenhum campo do registro (patrimônio, série, colaborador)', () => {
    const html = renderToStaticMarkup(<RegistroDeOutraEmpresa empresas={[BETA]} rota={ROTA} />)
    expect(html).toContain('Este registro é da Empresa Beta.')
    expect(html).toContain('Abrir na Empresa Beta')
    for (const proibido of ['WAP0', 'patrimonio', 'Patrimônio', 'service', 'Fulano', 'serie', 'colaborador']) {
      expect(html).not.toContain(proibido)
    }
  })

  it('um botão por empresa, na ordem recebida (slug repetido em várias alcançáveis)', () => {
    render(<RegistroDeOutraEmpresa empresas={[ALFA, BETA]} rota={ROTA} />)
    const botoes = screen.getAllByRole('button').map((b) => b.textContent)
    expect(botoes).toEqual(['Abrir na Empresa Alfa', 'Abrir na Empresa Beta'])
    expect(screen.getByText('Este registro é de outra empresa.')).toBeTruthy()
  })

  it('o clique chama a action com modo "abrir-registro" e a própria rota', async () => {
    escolherEmpresa.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    render(<RegistroDeOutraEmpresa empresas={[ALFA, BETA]} rota={ROTA} />)
    await user.click(screen.getByRole('button', { name: 'Abrir na Empresa Beta' }))
    expect(escolherEmpresa).toHaveBeenCalledWith({ empresaId: BETA.id, rota: ROTA, modo: 'abrir-registro' })
  })

  it('a recusa da action aparece como aviso de erro', async () => {
    escolherEmpresa.mockResolvedValue({ ok: false, erro: 'Você não tem acesso a essa empresa.' })
    const user = userEvent.setup()
    render(<RegistroDeOutraEmpresa empresas={[BETA]} rota={ROTA} />)
    await user.click(screen.getByRole('button', { name: 'Abrir na Empresa Beta' }))
    expect(await screen.findByText('Você não tem acesso a essa empresa.')).toBeTruthy()
  })

  it('sem empresas, não desenha nada', () => {
    const { container } = render(<RegistroDeOutraEmpresa empresas={[]} rota={ROTA} />)
    expect(container.innerHTML).toBe('')
  })
})
