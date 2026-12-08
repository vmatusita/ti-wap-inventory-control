import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { MSG_TERMO_INDISPONIVEL } from '@/lib/termos/disponibilidade'

import { TermosDaFicha } from './termos-da-ficha'

// O TERMO NA FICHA DO ATIVO, POR EMPRESA (F70B · PLAN-F70B decisão 11, §2.4) — render estático (grau 1).
//
// NASCE VERMELHA: `disponibilidade.ts` não existe e a ficha ainda não tem a prop `emiteTermo`.
//
// Com `emiteTermo={true}` as seções de hoje: "Responsabilidade", "Devolução" (gerar) e "Editar" (regerar). Com `false`: nenhum
// desses botões, a frase `MSG_TERMO_INDISPONIVEL` no lugar, e os termos JÁ GERADOS continuam listados (e baixáveis: baixar é
// leitura, e uma empresa que perdeu o modelo não perde o histórico).

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/lib/actions/termos', () => ({
  urlTermo: vi.fn(),
  prepararTermo: vi.fn(),
  gerarTermo: vi.fn(),
}))

const BASE = {
  ativoId: 'a1',
  patrimonio: 'ALFA123456',
  categoria: 'notebook' as const,
  termoAssinado: null,
  termoData: null,
  termos: [],
  respMovId: 'm-resp',
  devolMovId: 'm-devol',
  devolTipo: 'devolucao_equipamento' as const,
  podeEscrever: true,
}

const TERMO_GERADO = {
  id: 't1',
  tipo: 'responsabilidade_notebook',
  colaborador: 'Fulano de Tal',
  gerado_por_nome: 'Beltrano',
  atualizado_em: '2026-12-01T12:00:00Z',
  movimentacao_ids: ['m-antiga'],
}

const html = (emiteTermo: boolean, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(<TermosDaFicha {...({ ...BASE, ...extra, emiteTermo } as unknown as Parameters<typeof TermosDaFicha>[0])} />)

describe('TermosDaFicha — emiteTermo={true} é a ficha de hoje', () => {
  it('os botões "Responsabilidade" e "Devolução" existem, sem a frase', () => {
    const saida = html(true)
    expect(saida).toContain('Responsabilidade')
    expect(saida).toContain('Devolução')
    expect(saida).not.toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('o termo já gerado tem o "Editar"', () => {
    expect(html(true, { termos: [TERMO_GERADO] })).toContain('Editar')
  })
})

describe('TermosDaFicha — emiteTermo={false}: sem botão de gerar, com a frase', () => {
  it('nenhum "Responsabilidade", "Devolução" ou "Editar", e a frase aparece', () => {
    const saida = html(false, { termos: [TERMO_GERADO] })
    expect(saida).not.toMatch(/>\s*Responsabilidade\s*</)
    expect(saida).not.toMatch(/>\s*Devolução\s*</)
    expect(saida).not.toContain('Editar')
    expect(saida).toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('o termo já gerado continua listado e baixável', () => {
    const saida = html(false, { termos: [TERMO_GERADO] })
    expect(saida).toContain('Fulano de Tal')
    expect(saida).toContain('Baixar')
  })

  it('sem nenhum termo gerado, a frase aparece e o vazio da lista continua', () => {
    const saida = html(false)
    expect(saida).toContain(MSG_TERMO_INDISPONIVEL)
    expect(saida).toContain('Nenhum termo gerado para este ativo ainda.')
  })

  it('a assinatura (confirmar/desfazer) não é "gerar": segue como está', () => {
    expect(html(false)).toContain('Assinatura do termo')
  })
})
