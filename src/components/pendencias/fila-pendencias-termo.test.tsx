import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '@/components/ui/tooltip'
import { formatoPatrimonio } from '@/lib/patrimonio'
import { MSG_TERMO_INDISPONIVEL } from '@/lib/termos/disponibilidade'

import { FilaPendenciasTabela, type LinhaFila } from './fila-pendencias-tabela'

// A LINHA `termo` DA FILA /pendencias, POR EMPRESA (F70B · PLAN-F70B decisão 11, §2.4) — render estático (grau 1).
//
// NASCE VERMELHA: `disponibilidade.ts` não existe e a fila ainda não tem a prop `emiteTermo`.
//
// A regra de NASCIMENTO da pendência não muda: o ativo que saiu para um colaborador sem termo assinado continua na fila, para
// qualquer empresa (quem decide a fila é o banco, e a F70B não toca nela). O que muda é a AÇÃO da linha: onde a empresa emite
// termo ela é "Confirmar assinatura"; onde não emite, a linha FICA e o texto `MSG_TERMO_INDISPONIVEL` toma o lugar da ação.
// Sem isso a empresa sem modelo teria uma fila com um botão que leva a um termo que o banco recusa gerar.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/lib/actions/termos', () => ({
  confirmarAssinaturaTermo: vi.fn(),
  desfazerConfirmacaoTermo: vi.fn(),
}))

const LINHA: LinhaFila = {
  id: 'ativo-1',
  ordem: 'ativo-1',
  pendenciaItemId: null,
  item: null,
  patrimonio: 'ALFA123456',
  categoria: 'notebook',
  filialSlug: 'matriz',
  filialNome: 'Matriz Fictícia',
  pendencia: 'termo',
  colaborador: 'Fulano de Tal',
  setor: null,
  marca: 'Marca Fictícia',
  modelo: 'Modelo Fictício',
  tipo: 'termo',
  desde: '2026-11-01T12:00:00Z',
  serviceTag: null,
  desdeFmt: '01/11/2026',
  desdeRel: 'há 37 dias',
  desdeDias: 37,
}

const html = (emiteTermo: boolean) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <FilaPendenciasTabela rows={[LINHA]} rotulosTipo={{}} podeResolver emiteTermo={emiteTermo} formato={formatoPatrimonio(6, 'ALFA')} />
    </TooltipProvider>,
  )

describe('FilaPendenciasTabela — a linha termo', () => {
  it('emiteTermo={true}: a ação de hoje, "Confirmar assinatura", sem a frase', () => {
    const saida = html(true)
    expect(saida).toContain('Confirmar assinatura')
    expect(saida).not.toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('emiteTermo={false}: a linha CONTINUA na fila, sem a ação, com a frase no lugar', () => {
    const saida = html(false)
    expect(saida).toContain('Fulano de Tal')
    expect(saida).toContain('ALFA123456')
    expect(saida).not.toContain('Confirmar assinatura')
    expect(saida).toContain(MSG_TERMO_INDISPONIVEL)
  })
})
