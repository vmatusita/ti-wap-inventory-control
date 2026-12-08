import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { EscopoDoNavegador } from '@/components/layout/escopo-do-navegador'
import * as comprasActions from '@/lib/actions/compras'
import { exemploPatrimonio, formatoPatrimonio } from '@/lib/patrimonio'
import type { Filial } from '@/lib/queries/filiais'

import { NovaCompraForm } from './nova-compra-form'

// O FORMULÁRIO DE COMPRA COM A RÉGUA DA EMPRESA (F70B · PLAN-F70B decisão 10 e §2.3) — grau 2 (interação).
//
// NASCE VERMELHA: o formulário ainda não recebe `formato` e os placeholders são `WAP0006026` escritos à mão.
//
// Uma empresa de patrimônio com 6 dígitos (a fictícia `ALFA`) vê, no formulário de compra: os exemplos de 6 dígitos nos
// placeholders da lista e da faixa (`ALFA006026`, derivados de `exemploPatrimonio` — nunca digitados), a prévia que aceita
// `ALFA123456` e a mensagem de linha inválida com o exemplo DELA. A WAP (régua 7) vê exatamente o que via.
// O `formato` desce por prop do Server Component (`/ativos/nova`, a empresa escolhida): o cliente nunca lê o contexto.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/lib/actions/compras', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/actions/compras')>()
  return {
    ...real,
    registrarCompra: vi.fn(),
    buscarSugestoesMarca: vi.fn(),
    buscarSugestoesModelo: vi.fn(),
    buscarSugestoesFornecedor: vi.fn(),
  }
})

const FILIAL: Filial = {
  id: 1,
  slug: 'filial-ficticia-1',
  nome: 'Filial Fictícia 1',
  cidade: 'Cidade Fictícia',
}

const lista = () => document.querySelector('textarea#lista') as HTMLTextAreaElement

function montar(formato: ReturnType<typeof formatoPatrimonio>) {
  // `formato` é a prop nova; o cast só existe porque o componente ainda não a declara (o teste nasce antes do código)
  const Form = NovaCompraForm as unknown as (p: { filiais: Filial[]; formato: typeof formato }) => React.ReactNode
  return render(
    <EscopoDoNavegador escopo="empresa-alfa">
      <Form filiais={[FILIAL]} formato={formato} />
    </EscopoDoNavegador>,
  )
}

beforeEach(() => {
  vi.mocked(comprasActions.buscarSugestoesMarca).mockResolvedValue([])
  vi.mocked(comprasActions.buscarSugestoesModelo).mockResolvedValue([])
  vi.mocked(comprasActions.buscarSugestoesFornecedor).mockResolvedValue([])
})
afterEach(() => cleanup())

describe('NovaCompraForm — régua de 6 dígitos (ALFA)', () => {
  const f6 = formatoPatrimonio(6, 'ALFA')

  it('o placeholder da lista colada traz os exemplos de 6 dígitos, derivados de exemploPatrimonio', () => {
    montar(f6)
    const campo = lista()
    expect(campo.placeholder).toContain(exemploPatrimonio(f6, 6026))
    expect(campo.placeholder).toContain(exemploPatrimonio(f6, 6027))
    expect(campo.placeholder).toContain(exemploPatrimonio(f6, 6028))
    expect(campo.placeholder).toContain('ALFA006026')
    expect(campo.placeholder).not.toMatch(/WAP/)
  })

  it('os placeholders da faixa (De / Até) são de 6 dígitos', async () => {
    const user = userEvent.setup()
    montar(f6)
    await user.click(screen.getByRole('tab', { name: 'Faixa' }))
    expect((screen.getByLabelText('De') as HTMLInputElement).placeholder).toBe(exemploPatrimonio(f6, 6026))
    expect((screen.getByLabelText('Até') as HTMLInputElement).placeholder).toBe(exemploPatrimonio(f6, 6035))
    expect((screen.getByLabelText('De') as HTMLInputElement).placeholder).toBe('ALFA006026')
  })

  it('a prévia aceita a linha de 6 dígitos', async () => {
    const user = userEvent.setup()
    montar(f6)
    await user.type(lista(), 'ALFA123456,ST00001')
    expect(await screen.findByText(/1 equipamento a/)).toBeTruthy()
    expect(screen.getAllByText(/ALFA123456/).length).toBeGreaterThanOrEqual(1)
  })

  it('a linha de 7 dígitos é recusada com o exemplo da Alfa (ALFA006026)', async () => {
    const user = userEvent.setup()
    montar(f6)
    await user.type(lista(), 'ALFA1234567,ST00001')
    const avisos = await screen.findAllByText(/ex\.: ALFA006026/)
    expect(avisos.length).toBeGreaterThanOrEqual(1)
  })
})

describe('NovaCompraForm — régua de 7 dígitos (WAP): o de hoje', () => {
  const f7 = formatoPatrimonio(7, 'WAP')

  it('os placeholders são os de hoje: WAP0006026 / WAP0006035', async () => {
    const user = userEvent.setup()
    montar(f7)
    const campo = lista()
    expect(campo.placeholder).toBe('WAP0006026, ST-AAA111\nWAP0006027\tST-ABC123\nWAP0006028; ST-DEF456')
    await user.click(screen.getByRole('tab', { name: 'Faixa' }))
    expect((screen.getByLabelText('De') as HTMLInputElement).placeholder).toBe('WAP0006026')
    expect((screen.getByLabelText('Até') as HTMLInputElement).placeholder).toBe('WAP0006035')
  })
})
