import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

// Ver `src/lib/ajuda/conteudo/gestao.test.ts`: a fronteira `server-only` lança no Vitest; quem a prova é o build.
vi.mock('server-only', () => ({}))
import { PAGINAS } from '@/lib/ajuda/registry'
import { textoDaPagina } from '@/lib/ajuda/indice'

// A AJUDA FALA DA EMPRESA DE QUEM LÊ, SEM NOMEAR EMPRESA NENHUMA (F71 · PLAN-F71 decisão 12; decisão 09/12-6 do Johnny).
//
// A ajuda é a mesma para toda empresa. Até a F70C ela dizia "posse da WAP", "aqui na WAP", "o controle de estoque da TI da
// WAP" e repetia a lista de domínios de login da WAP — verdade para a primeira empresa, falso para a segunda. Esta trava lê o
// TEXTO das páginas (o mesmo da busca, `textoDaPagina`) e o fonte da pasta:
//   1. nenhuma página nomeia a WAP como empresa — o EXEMPLO de número de patrimônio (`WAP0001234`, `NB-WAP0001234`, a busca
//      "wap 1234") fica, por decisão da ordem, e sai da conta antes do padrão;
//   2. nenhuma página carrega um domínio de login real (a lista é a da empresa, na aba "Domínios");
//   3. nenhum arquivo da ajuda importa o espelho que saiu (`@/lib/auth/dominios-email`).
// A trava irmã, por LITERAL de código, é `src/lib/identidade/sem-sigla.test.ts` (a ajuda deixou de ser isenta lá).
// Nomes de filial em exemplo ("Matriz", "Linhares") FICAM — a ordem da F71 os mantém (eles são exemplo de filial, não a
// empresa); a nota F73 da ficha diz que saem se o cliente pedir.

const EXEMPLO_DE_PATRIMONIO = /(?:nb-)?wap ?\d{4,}/g
const EMPRESA = /\bwap\b/
const DOMINIO_REAL = /wap\.ind\.br|stefanini\.com/

/** O texto da página sem os exemplos de patrimônio (já normalizado: minúsculo, sem acento). */
export const semExemplos = (texto: string) => texto.replace(EXEMPLO_DE_PATRIMONIO, '')

const DIR_AJUDA = join(process.cwd(), 'src', 'lib', 'ajuda')
function fontes(dir = DIR_AJUDA): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return fontes(p)
    return /\.(ts|tsx)$/.test(n) && !/\.test\.(ts|tsx)$/.test(n) ? [p] : []
  })
}

describe('a ajuda fala da empresa de quem lê, sem nomear empresa nenhuma (F71 · decisão 12)', () => {
  it('a varredura tem páginas (guarda do próprio teste)', () => {
    expect(PAGINAS.length).toBeGreaterThan(30)
  })

  it('nenhuma página nomeia a WAP como empresa (o exemplo de patrimônio fica)', () => {
    const fora = PAGINAS.filter((p) => EMPRESA.test(semExemplos(textoDaPagina(p)))).map((p) => {
      const t = semExemplos(textoDaPagina(p))
      const i = t.search(EMPRESA)
      return `${p.slug}: …${t.slice(Math.max(0, i - 50), i + 30)}…`
    })
    expect(fora, `páginas que nomeiam a WAP:\n${fora.join('\n')}`).toEqual([])
  })

  it('nenhuma página carrega um domínio de login real', () => {
    const fora = PAGINAS.filter((p) => DOMINIO_REAL.test(textoDaPagina(p))).map((p) => p.slug)
    expect(fora).toEqual([])
  })

  it('nenhum arquivo da ajuda importa o espelho dos domínios que saiu', () => {
    const fora = fontes()
      .filter((f) => readFileSync(f, 'utf8').includes('auth/dominios-email'))
      .map((f) => relative(process.cwd(), f).split(sep).join('/'))
    expect(fora).toEqual([])
  })

  describe('a régua, em memória', () => {
    it.each([
      ['o exemplo de patrimônio', 'digite wap0001234 ou "wap 1234"', false],
      ['o hostname com o patrimônio', 'o hostname nb-wap0001234', false],
      ['a empresa nomeada', 'continua em posse da wap', true],
      ['o rótulo com a sigla', 'e operador da wap? entrar com sua conta', true],
      ['outra palavra que contém wap', 'swapper', false],
    ])('%s', (_nome, texto, esperado) => {
      expect(EMPRESA.test(semExemplos(texto))).toBe(esperado)
    })
  })
})
