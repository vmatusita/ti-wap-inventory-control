import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { MSG_TERMO_INDISPONIVEL } from '@/lib/termos/disponibilidade'

import { PainelSucesso } from './painel-sucesso'

// O TERMO NO PAINEL DE SUCESSO, POR EMPRESA (F70B · PLAN-F70B decisão 11, §2.4) — render estático (grau 1).
//
// NASCE VERMELHA: `disponibilidade.ts` não existe e o painel ainda não tem a prop `emiteTermo`.
//
// Com `emiteTermo={true}` (a WAP) o painel é o de hoje: "Gerar termo", "Gerar próximo termo" e "Gerar termo de devolução (N)".
// Com `emiteTermo={false}` (empresa sem modelo de termo) NENHUM botão de gerar existe — o gatilho da 0192 recusaria o INSERT
// de qualquer jeito, e um botão que sempre falha é pior que nenhum botão — e a frase `MSG_TERMO_INDISPONIVEL` aparece no lugar.
// O texto "Dá para gerar depois pela ficha…" também some: seria falso para essa empresa.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('sonner', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('@/lib/actions/termos', () => ({
  prepararTermo: vi.fn(),
  gerarTermo: vi.fn(),
}))

const SAIDA = {
  criadas: 2,
  grupos: [
    {
      tipo: 'saida' as const,
      motivo: 'novo_colaborador',
      ativos: [
        {
          id: 'a1',
          patrimonio: 'ALFA123456',
          categoria: 'notebook' as const,
          movimentacaoId: 'm1',
        },
        {
          id: 'a2',
          patrimonio: 'ALFA123457',
          categoria: 'notebook' as const,
          movimentacaoId: 'm2',
        },
      ],
    },
  ],
}

const DEVOLUCAO = {
  criadas: 1,
  grupos: [
    {
      tipo: 'devolucao' as const,
      motivo: 'desligamento',
      ativos: [
        {
          id: 'a3',
          patrimonio: 'ALFA123458',
          categoria: 'notebook' as const,
          movimentacaoId: 'm3',
        },
      ],
    },
  ],
}

const html = (sucesso: typeof SAIDA | typeof DEVOLUCAO, emiteTermo: boolean) =>
  renderToStaticMarkup(<PainelSucesso sucesso={sucesso} onGerado={() => {}} onReiniciar={() => {}} emiteTermo={emiteTermo} />)

describe('PainelSucesso — emiteTermo={true} é o painel de hoje', () => {
  it('saída: um botão "Gerar termo" por ativo e o "Dá para gerar depois…"', () => {
    const saida = html(SAIDA, true)
    expect(saida.match(/Gerar termo/g)).toHaveLength(2)
    expect(saida).toContain('Dá para gerar depois pela ficha do ativo')
    expect(saida).not.toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('devolução: "Gerar termo de devolução (1)"', () => {
    const saida = html(DEVOLUCAO, true)
    expect(saida).toContain('Gerar termo de devolução (1)')
    expect(saida).not.toContain(MSG_TERMO_INDISPONIVEL)
  })
})

describe('PainelSucesso — emiteTermo={false}: sem botão, com a frase', () => {
  it('saída: nenhum botão de gerar, e a frase do banco no lugar', () => {
    const saida = html(SAIDA, false)
    expect(saida).not.toMatch(/Gerar (?:próximo )?termo/)
    expect(saida).not.toContain('Gerar termo de devolução')
    expect(saida).toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('devolução: nenhum botão de gerar termo de devolução, e a frase', () => {
    const saida = html(DEVOLUCAO, false)
    expect(saida).not.toContain('Gerar termo de devolução')
    expect(saida).toContain(MSG_TERMO_INDISPONIVEL)
  })

  it('o "Dá para gerar depois pela ficha" some (seria falso) e o "Nenhum termo pendente" também', () => {
    for (const s of [SAIDA, DEVOLUCAO]) {
      const saida = html(s, false)
      expect(saida).not.toContain('Dá para gerar depois')
      expect(saida).not.toContain('Nenhum termo pendente')
    }
  })

  it('o resto do painel continua: a contagem das movimentações registradas', () => {
    expect(html(SAIDA, false)).toContain('2 movimentações registradas')
  })
})
