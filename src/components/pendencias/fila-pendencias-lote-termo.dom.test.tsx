import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TooltipProvider } from '@/components/ui/tooltip'
import { formatoPatrimonio } from '@/lib/patrimonio'

import { FilaPendenciasTabela, type LinhaFila } from './fila-pendencias-tabela'

// F70B (PLAN §2.4; revisão adversarial, lente marca/cor/termo, achado 1) — GRAU 2 (interação real) do LOTE da fila
// /pendencias. A linha `termo` de uma empresa SEM modelo fica na fila sem a ação; o render estático
// (`fila-pendencias-termo.test.tsx`) provava a linha, mas não o "Selecionar todos": ele marcava os termos e a barra
// oferecia "Confirmar assinatura (N)" — a ação que o §2.4 tira. Aqui: com `emiteTermo={false}` o "Selecionar todos" só
// marca os itens; com `emiteTermo={true}` marca os dois (o de hoje). Dados 100% fictícios (regra 2 do CLAUDE.md).

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/lib/actions/termos', () => ({
  confirmarAssinaturaTermo: vi.fn(),
  confirmarAssinaturaLote: vi.fn(),
  desfazerConfirmacaoTermo: vi.fn(),
}))
vi.mock('@/lib/actions/pendencias', () => ({
  resolverPendenciaItem: vi.fn(),
  reabrirPendenciaItem: vi.fn(),
}))
vi.mock('@/lib/actions/ativos', () => ({
  corrigirPatrimonio: vi.fn(),
}))

afterEach(() => cleanup())

const BASE = {
  item: null,
  categoria: 'notebook',
  filialSlug: 'matriz',
  filialNome: 'Matriz Fictícia',
  colaborador: 'Fulano de Tal',
  setor: null,
  marca: 'Marca Fictícia',
  modelo: 'Modelo Fictício',
  desde: '2026-11-01T12:00:00Z',
  serviceTag: null,
  desdeFmt: '01/11/2026',
  desdeRel: 'há 37 dias',
  desdeDias: 37,
}

const TERMO = {
  ...BASE,
  id: 'ativo-termo-1',
  ordem: 'ativo-termo-1',
  pendenciaItemId: null,
  patrimonio: 'ALFA123456',
  pendencia: 'termo',
  tipo: 'termo',
} as LinhaFila

const ITEM = {
  ...BASE,
  id: 'ativo-item-1',
  ordem: 'ativo-item-1',
  pendenciaItemId: 'pend-item-1',
  item: 'carregador',
  patrimonio: 'ALFA123457',
  pendencia: 'itens',
  tipo: 'itens',
} as LinhaFila

function desenhar(emiteTermo: boolean) {
  render(
    <TooltipProvider>
      <FilaPendenciasTabela
        rows={[TERMO, ITEM]}
        rotulosTipo={{}}
        podeResolver
        emiteTermo={emiteTermo}
        formato={formatoPatrimonio(6, 'ALFA')}
      />
    </TooltipProvider>,
  )
}

const TODOS = 'Selecionar todos os itens faltantes e termos desta página'

describe('FilaPendenciasTabela — o lote e o termo por empresa', () => {
  it('emiteTermo={false}: "Selecionar todos" marca só os itens; a barra nunca oferece "Confirmar assinatura"', async () => {
    const user = userEvent.setup()
    desenhar(false)
    await user.click(screen.getByRole('checkbox', { name: TODOS }))
    expect(screen.getByRole('button', { name: /Resolver itens \(1\)/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Confirmar assinatura/ })).toBeNull()
  })

  it('emiteTermo={false} só com a linha termo: não há o que selecionar (sem a caixa do cabeçalho)', () => {
    render(
      <TooltipProvider>
        <FilaPendenciasTabela rows={[TERMO]} rotulosTipo={{}} podeResolver emiteTermo={false} formato={formatoPatrimonio(6, 'ALFA')} />
      </TooltipProvider>,
    )
    expect(screen.queryByRole('checkbox', { name: TODOS })).toBeNull()
  })

  it('emiteTermo={true} (a WAP de hoje): "Selecionar todos" marca os dois, e a barra oferece "Confirmar assinatura (1)"', async () => {
    const user = userEvent.setup()
    desenhar(true)
    await user.click(screen.getByRole('checkbox', { name: TODOS }))
    expect(screen.getByRole('button', { name: /Resolver itens \(1\)/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Confirmar assinatura \(1\)/ })).toBeTruthy()
  })
})
