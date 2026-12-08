import { describe, it, expect } from 'vitest'
import { casaBusca } from './use-filtros-tabela'

// F70B (revisão adversarial, achado alto) — a busca das tabelas do relatório canoniza o termo pela RÉGUA da própria linha
// (o patrimônio canônico dela tem exatamente os dígitos da empresa). A regex que lê a régua da linha estava num template
// literal com `\d` (que vira `d`): nunca casava, e "WAP1234"/"wap 1234" deixaram de achar o ativo — também na WAP. Este
// teste exercita o COMPORTAMENTO, não o texto: régua 7 (a WAP) e régua 6 (uma empresa fictícia), curto, minúsculo, com
// espaço e com hífen. Dados 100% fictícios (regra 2 do CLAUDE.md).

const LINHA_WAP = ['WAP0001234', 'Notebook', 'Fulano']
const LINHA_BETA = ['BETA001234', 'Notebook', 'Fulano']

describe('casaBusca: o termo canoniza pela régua da linha', () => {
  it.each(['WAP1234', 'wap 1234', 'wap-1234', 'WAP0001234', 'wap0001234'])('régua 7 (WAP): "%s" acha WAP0001234', (termo) => {
    expect(casaBusca(LINHA_WAP, 'WAP0001234', termo)).toBe(true)
  })

  it.each(['BETA1234', 'beta 1234', 'beta-1234', 'BETA001234'])('régua 6: "%s" acha BETA001234', (termo) => {
    expect(casaBusca(LINHA_BETA, 'BETA001234', termo)).toBe(true)
  })

  it('o número sem sigla só casa pela substring (não canoniza sozinho)', () => {
    expect(casaBusca(LINHA_WAP, 'WAP0001234', '1234')).toBe(true)
    expect(casaBusca(LINHA_WAP, 'WAP0001234', '9999')).toBe(false)
  })

  it('outro patrimônio não casa, e a régua de uma linha não vaza para a outra', () => {
    expect(casaBusca(LINHA_WAP, 'WAP0001234', 'WAP1235')).toBe(false)
    // "WAP1234" com a régua 6 seria WAP001234 — não é o patrimônio desta linha da Beta
    expect(casaBusca(LINHA_BETA, 'BETA001234', 'WAP1234')).toBe(false)
  })

  it('linha sem patrimônio canônico (a plaqueta crua) só casa pela substring', () => {
    expect(casaBusca(['plaqueta 77'], 'plaqueta 77', 'plaqueta')).toBe(true)
    expect(casaBusca(['plaqueta 77'], 'plaqueta 77', 'WAP77')).toBe(false)
  })

  it('termo vazio casa tudo', () => {
    expect(casaBusca(LINHA_WAP, 'WAP0001234', '  ')).toBe(true)
  })
})
