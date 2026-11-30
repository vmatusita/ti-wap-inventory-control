import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ViewerAutoRefresh } from './viewer-auto-refresh'

// F68B (30/11/2026) — GRAU 2 (interação real) do refresh de 60 s do relatório AO VIVO pela porta pública. O componente
// voltou a ter uso: a página `/r/<slug>/relatorios/<filial>` o renderiza (até a F68 ele vivia num ramo do operador que
// ninguém percorria). A regra (pausa na aba oculta, um refresh na volta, coalesce) é a função pura
// `auto-refresh-decisao.ts`, testada à parte; aqui, a FIAÇÃO com o React e o DOM: o intervalo de 60 s dispara um
// `router.refresh()`, a aba oculta não dispara nada, a volta à aba refresca UMA vez se o intervalo venceu, e o botão
// "Atualizar" refresca na hora.

const refresh = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }),
}))

let visibilidade: DocumentVisibilityState = 'visible'

beforeEach(() => {
  vi.useFakeTimers()
  refresh.mockClear()
  visibilidade = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibilidade })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function montar() {
  render(<ViewerAutoRefresh />)
  // o carimbo inicial (o `setTimeout(…, 0)` do efeito) marca o começo da contagem
  act(() => {
    vi.advanceTimersByTime(1)
  })
}

describe('ViewerAutoRefresh — o refresh de 60 s do ao vivo pela porta', () => {
  it('com a aba visível, refresca a cada 60 s (e não antes)', () => {
    montar()
    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(refresh).toHaveBeenCalledTimes(2)
    // o carimbo de "atualizado" aparece ao lado do botão
    expect(screen.getByRole('button', { name: /Atualizar/ })).toBeTruthy()
  })

  it('com a aba OCULTA, o ciclo não refresca; na volta, refresca UMA vez (o intervalo já venceu)', () => {
    montar()
    visibilidade = 'hidden'
    act(() => {
      vi.advanceTimersByTime(180_000)
    })
    expect(refresh).not.toHaveBeenCalled()
    visibilidade = 'visible'
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    // e o intervalo recomeça a contar da volta: nada de rajada
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('a volta à aba ANTES de o intervalo vencer não refresca', () => {
    montar()
    visibilidade = 'hidden'
    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    visibilidade = 'visible'
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(refresh).not.toHaveBeenCalled()
  })

  it('o botão "Atualizar" refresca na hora', () => {
    montar()
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Atualizar/ }))
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('ao desmontar, o intervalo e o ouvinte de visibilidade saem (nada dispara depois)', () => {
    render(<ViewerAutoRefresh />)
    cleanup()
    act(() => {
      vi.advanceTimersByTime(120_000)
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(refresh).not.toHaveBeenCalled()
  })
})
