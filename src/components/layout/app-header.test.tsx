import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { AppHeader } from './app-header'

// O TOPO COM A MARCA DA EMPRESA (F70B · PLAN-F70B decisões 3 e 5, §2.1 e §2.2 linhas 1–5) — render estático (grau 1).
//
// NASCE VERMELHA: o `AppHeader` ainda não tem a prop `sigla` (o chip mostra sempre `WAP`) e ainda usa `brand-amarelo`.
//
// O que a trava prova no HTML do topo:
//   · a sigla da empresa chega por PROP do Server Component (`(app)/layout.tsx`) e vira o chip da `Marca`; o rótulo ao lado é o
//     do PRODUTO ("Estoque TI") e não muda com a empresa;
//   · a WAP não perde nada: com `sigla="WAP"` o chip é o de hoje;
//   · o CTA "Nova movimentação" e o anel de foco da marca consomem a cor da EMPRESA (`bg-marca-acento`/`ring-marca-acento`, par de
//     texto `text-marca-acento-texto`) e nunca mais o amarelo da casa (`brand-amarelo`);
//   · o menu do usuário: o avatar leva `bg-marca-acento text-marca-acento-texto` e o anel do botão `ring-marca-acento`.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
}))
vi.mock('@/lib/actions/auth', () => ({ signOut: vi.fn() }))

const html = (sigla: string, extra: Partial<Parameters<typeof AppHeader>[0]> = {}) =>
  renderToStaticMarkup(<AppHeader nome="Fulano de Tal" papel="admin" podeEscrever versao="1.81.0" sigla={sigla} {...extra} />)

describe('AppHeader — a sigla da empresa no chip', () => {
  it('ALFA: o chip é ALFA e o rótulo é "Estoque TI" (o do produto)', () => {
    const saida = html('ALFA')
    expect(saida).toContain('>ALFA</span>')
    expect(saida).toContain('>Estoque TI</span>')
    expect(saida).not.toContain('>WAP</span>')
  })

  it('WAP: o chip de hoje', () => {
    const saida = html('WAP')
    expect(saida).toContain('>WAP</span>')
    expect(saida).toContain('>Estoque TI</span>')
  })
})

describe('AppHeader — a moldura consome a cor da empresa', () => {
  it('o CTA "Nova movimentação": fundo, texto e hover do par da empresa', () => {
    const saida = html('ALFA')
    const cta = /<a[^>]*href="\/movimentacoes\/nova"[^>]*class="([^"]*)"|<a[^>]*class="([^"]*)"[^>]*href="\/movimentacoes\/nova"/.exec(saida)
    expect(cta, 'o CTA não foi renderizado').not.toBeNull()
    const classes = (cta![1] ?? cta![2]).split(/\s+/)
    expect(classes).toContain('bg-marca-acento')
    expect(classes).toContain('text-marca-acento-texto')
    expect(classes).toContain('hover:bg-marca-acento/90')
  })

  it('o anel de foco do link da marca usa ring-marca-acento', () => {
    expect(html('ALFA')).toMatch(/aria-label="Ir para o início"[^>]*class="[^"]*\bfocus-visible:ring-marca-acento\b/)
  })

  it('o chip da Marca usa o par bg-marca-acento + text-marca-acento-texto', () => {
    expect(html('ALFA')).toMatch(/<span class="[^"]*\bbg-marca-acento\b[^"]*\btext-marca-acento-texto\b[^"]*">ALFA<\/span>/)
  })

  it('o topo inteiro não usa mais brand-amarelo (a cor da empresa não é o amarelo da casa)', () => {
    expect(html('ALFA')).not.toContain('brand-amarelo')
  })

  it('o avatar do menu do usuário: bg-marca-acento text-marca-acento-texto, e o anel ring-marca-acento', () => {
    const saida = html('ALFA')
    expect(saida).toMatch(/aria-label="Abrir menu do usuário"[^>]*class="[^"]*\bfocus-visible:ring-marca-acento\b/)
    expect(saida).toMatch(/class="[^"]*\bbg-marca-acento\b[^"]*\btext-marca-acento-texto\b[^"]*"[^>]*>FT</)
  })
})
