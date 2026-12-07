import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { CANAL_DA_EMPRESA, EscopoDoNavegador, useEscopoDoNavegador } from './escopo-do-navegador'
import { chaveRascunhoMovimentacao } from '@/components/movimentacoes/nova/rascunho'
import { chaveCompraDefaults } from '@/components/ativos/rascunho-compra'
import { chaveAtivosRecentes } from '@/lib/ativos/ativos-recentes'

// F70 (§2.4, decisão 18) — o provider entrega o slug da escolhida, e as chaves de storage montadas com
// ele separam as empresas; a da WAP (slug `wap`) é a de hoje.

function Chaves() {
  const escopo = useEscopoDoNavegador()
  return (
    <ul>
      <li data-testid="escopo">{escopo}</li>
      <li data-testid="mov">{chaveRascunhoMovimentacao(escopo)}</li>
      <li data-testid="compra">{chaveCompraDefaults(escopo)}</li>
      <li data-testid="recentes">{chaveAtivosRecentes(escopo)}</li>
    </ul>
  )
}

const avisos = vi.hoisted(() => ({ warning: vi.fn() }))
vi.mock('sonner', () => ({ toast: avisos }))

afterEach(() => {
  cleanup()
  avisos.warning.mockReset()
})

describe('EscopoDoNavegador', () => {
  it('dois slugs, duas chaves para o mesmo rascunho', () => {
    const { unmount } = render(
      <EscopoDoNavegador escopo="empresa-alfa">
        <Chaves />
      </EscopoDoNavegador>,
    )
    const alfa = screen.getByTestId('mov').textContent
    unmount()
    render(
      <EscopoDoNavegador escopo="empresa-beta">
        <Chaves />
      </EscopoDoNavegador>,
    )
    const beta = screen.getByTestId('mov').textContent
    expect(alfa).toBe('empresa-alfa:mov:rascunho')
    expect(beta).toBe('empresa-beta:mov:rascunho')
    expect(alfa).not.toBe(beta)
  })

  it('a WAP (slug "wap") continua com as chaves de hoje', () => {
    render(
      <EscopoDoNavegador escopo="wap">
        <Chaves />
      </EscopoDoNavegador>,
    )
    expect(screen.getByTestId('mov').textContent).toBe('wap:mov:rascunho')
    expect(screen.getByTestId('compra').textContent).toBe('wap:compra:defaults')
    expect(screen.getByTestId('recentes').textContent).toBe('wap:ativos:recentes')
  })

  it('sem o provider o hook LANÇA — nenhum default silencioso para "wap"', () => {
    const espiao = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Chaves />)).toThrow(/EscopoDoNavegador/)
    espiao.mockRestore()
  })

  // F70 (revisão adversarial, achado 7): o cookie é do navegador inteiro e o layout não se redesenha na navegação suave — a
  // aba que ouve OUTRA empresa anunciada por outra aba avisa e oferece recarregar; a mesma empresa não avisa nada.
  it('outra aba anuncia OUTRA empresa: esta avisa "A empresa mudou em outra aba" com Recarregar; a mesma empresa, silêncio', async () => {
    render(
      <EscopoDoNavegador escopo="empresa-alfa">
        <Chaves />
      </EscopoDoNavegador>,
    )
    const outraAba = new BroadcastChannel(CANAL_DA_EMPRESA)
    try {
      outraAba.postMessage('empresa-alfa')
      await new Promise((r) => setTimeout(r, 30))
      expect(avisos.warning).not.toHaveBeenCalled()
      outraAba.postMessage('empresa-beta')
      await waitFor(() => expect(avisos.warning).toHaveBeenCalledTimes(1))
      const [texto, opcoes] = avisos.warning.mock.calls[0]
      expect(texto).toBe('A empresa mudou em outra aba. Recarregue a página.')
      expect(opcoes.action.label).toBe('Recarregar')
    } finally {
      outraAba.close()
    }
  })

  it('ao montar, a aba ANUNCIA a própria empresa (as outras abas comparam)', async () => {
    const ouvinte = new BroadcastChannel(CANAL_DA_EMPRESA)
    const ouvidas: unknown[] = []
    ouvinte.onmessage = (e) => ouvidas.push(e.data)
    try {
      render(
        <EscopoDoNavegador escopo="empresa-beta">
          <Chaves />
        </EscopoDoNavegador>,
      )
      await waitFor(() => expect(ouvidas).toContain('empresa-beta'))
    } finally {
      ouvinte.close()
    }
  })
})
