import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import ts from 'typescript'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { derivarCoresDaMarca } from '@/lib/identidade/cor'
import { semComentarios } from '@/lib/layout/texto-fonte'

import { MarcaDaEmpresa } from './marca-da-empresa'

// A INJEÇÃO DA COR DA EMPRESA (F70B · PLAN-F70B decisão 7) — rig de componente grau 1 (render estático).
//
// NASCE VERMELHA: `marca-da-empresa.tsx` e `identidade/cor.ts` ainda não existem.
//
// `<MarcaDaEmpresa corAcento={…} />` é um Server Component que escreve um `<style>` com as duas variáveis da moldura no
// `:root`. O valor de `cor_acento` vem do BANCO (texto que um admin digitou): se ele chegasse cru ao `<style>`, `red;}body{x:y`
// viraria CSS arbitrário na página de todos os usuários da empresa. A defesa é o TIPO: o texto CSS é montado SÓ com a saída de
// `derivarCoresDaMarca` (hex normalizado, produzido por conta de números), nunca com o valor do banco.
//
// O que a trava prova:
//   · uma cor válida produz exatamente as duas variáveis, com os valores de `derivarCoresDaMarca` (a fonte única da derivação);
//   · nulo e malformado produzem o padrão da WAP (`#eda100`/`#000000`), e a fixture hostil NÃO aparece em nenhum ponto do HTML;
//   · o HTML é exatamente UM `<style>` com `:root{--marca-acento:#rrggbb;--marca-acento-texto:#rrggbb}` — nenhuma outra regra;
//   · a moldura (seis arquivos) nunca MONTA o nome de uma classe em runtime: o Tailwind v4 varre o código atrás de nomes
//     literais, e `` `bg-${cor}-500` `` não gera CSS (regra do CLAUDE.md). A cor da empresa chega por VARIÁVEL CSS, não por classe.

const FORMA = /^<style>:root\{--marca-acento:#[0-9a-f]{6};--marca-acento-texto:#[0-9a-f]{6}\}<\/style>$/

const html = (cor: string | null) => renderToStaticMarkup(<MarcaDaEmpresa corAcento={cor} />)
const esperado = (cor: string | null) => {
  const { acento, texto } = derivarCoresDaMarca(cor)
  return `<style>:root{--marca-acento:${acento};--marca-acento-texto:${texto}}</style>`
}

describe('MarcaDaEmpresa — só valores derivados chegam ao <style>', () => {
  it('uma empresa de azul escuro (#1e3a8a): exatamente os valores de derivarCoresDaMarca', () => {
    const saida = html('#1e3a8a')
    expect(saida).toBe(esperado('#1e3a8a'))
    expect(saida).toMatch(FORMA)
  })

  it('a WAP (#eda100): as variáveis de hoje', () => {
    expect(html('#eda100')).toBe('<style>:root{--marca-acento:#eda100;--marca-acento-texto:#000000}</style>')
  })

  it('maiúsculas no banco saem normalizadas', () => {
    expect(html('#EDA100')).toBe('<style>:root{--marca-acento:#eda100;--marca-acento-texto:#000000}</style>')
  })

  it('nulo: o padrão da instância', () => {
    expect(html(null)).toBe('<style>:root{--marca-acento:#eda100;--marca-acento-texto:#000000}</style>')
  })

  it.each([
    ['a fixture de injeção', 'red;}body{x:y'],
    ['fechar o style', '#fff;}</style><script>alert(1)</script>'],
    ['hex curto', '#fff'],
    // (sem `#` com um valor que NÃO é o do padrão: `eda100` está dentro de `#eda100` e o `not.toContain` não provaria nada)
    ['sem #', '1e3a8a'],
    ['dígito inválido', '#GGGGGG'],
  ])('malformado (%s): o padrão, e o texto hostil não aparece em ponto nenhum do HTML', (_nome, entrada) => {
    const saida = html(entrada)
    expect(saida).toBe('<style>:root{--marca-acento:#eda100;--marca-acento-texto:#000000}</style>')
    expect(saida).not.toContain('red')
    expect(saida).not.toContain('body')
    expect(saida).not.toContain('script')
    expect(saida).not.toContain(entrada)
  })

  it.each(['#1e3a8a', '#111110', '#ffffff', '#000000', '#ffff00', null, 'red;}body{x:y'])(
    'o HTML de %s tem a forma exata de um <style> com duas variáveis',
    (cor) => {
      expect(html(cor)).toMatch(FORMA)
      expect(html(cor).match(/<style/g)).toHaveLength(1)
    },
  )

  it('o Server Component não é Client (sem diretiva) e só importa a derivação pura', () => {
    const fonte = semComentarios(readFileSync(join(process.cwd(), 'src/components/layout/marca-da-empresa.tsx'), 'utf8'))
    expect(fonte).not.toMatch(/^\s*['"]use client['"]/m)
    const imports = [...fonte.matchAll(/from\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
    for (const i of imports) expect(i, 'só a derivação pura e o React entram aqui').toMatch(/^(?:@\/lib\/identidade\/cor|react)$/)
    expect(fonte).not.toMatch(/dangerouslySetInnerHTML\s*=\s*\{\{\s*__html:\s*(?:cor|props|corAcento)\b/)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// Nenhuma classe montada em runtime nos seis da moldura
// ---------------------------------------------------------------------------------------------------------------------

const MOLDURA = [
  'src/components/layout/marca.tsx',
  'src/components/layout/app-header.tsx',
  'src/components/layout/user-menu.tsx',
  'src/components/layout/progresso-navegacao.tsx',
  'src/components/layout/viewer-header.tsx',
  'src/components/layout/viewer-nav.tsx',
] as const

/**
 * Os pontos onde um arquivo MONTA o nome de uma classe em runtime: um template com `${…}` ou uma concatenação com `+` dentro
 * de um atributo `className` ou de uma chamada `cn(`/`clsx(`/`twMerge(`. Pelo compilador TypeScript, não por regex.
 */
function classesMontadas(arquivo: string, codigo: string): string[] {
  const sf = ts.createSourceFile(arquivo, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const achados: string[] = []
  const linha = (n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1

  function montaClasse(no: ts.Node): ts.Node | null {
    let achado: ts.Node | null = null
    const visita = (n: ts.Node) => {
      if (achado) return
      if (ts.isTemplateExpression(n)) achado = n
      else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) achado = n
      else ts.forEachChild(n, visita)
    }
    visita(no)
    return achado
  }

  function visita(n: ts.Node) {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'className' && n.initializer) {
      const m = montaClasse(n.initializer)
      // um achado por className: o `cn(` dentro dele não conta de novo
      if (m) return void achados.push(`${arquivo}:${linha(m)} monta className em runtime`)
    } else if (ts.isCallExpression(n) && /^(?:cn|clsx|twMerge|cva)$/.test(n.expression.getText(sf))) {
      for (const arg of n.arguments) {
        const m = montaClasse(arg)
        if (m) achados.push(`${arquivo}:${linha(m)} monta classe em runtime dentro de ${n.expression.getText(sf)}(…)`)
      }
    }
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return achados
}

describe('a moldura nunca monta o nome de uma classe em runtime (Tailwind v4 varre literais)', () => {
  it.each(MOLDURA)('%s: nenhum className com template `${…}` nem concatenação', (arquivo) => {
    const codigo = readFileSync(join(process.cwd(), arquivo), 'utf8')
    expect(classesMontadas(arquivo, codigo)).toEqual([])
  })

  describe('o varredor acusa (sintético, em memória)', () => {
    it.each([
      ['template em className', 'export const A = ({ c }: { c: string }) => <span className={`bg-${c}-500 px-2`}>x</span>'],
      ['template dentro de cn()', 'export const A = ({ c }: { c: string }) => <span className={cn("px-2", `text-${c}`)}>x</span>'],
      ['concatenação em className', "export const A = ({ c }: { c: string }) => <span className={'bg-' + c}>x</span>"],
    ])('%s reprova', (_nome, codigo) => {
      expect(classesMontadas('x.tsx', codigo)).toHaveLength(1)
    })

    it.each([
      ['classe literal', 'export const A = () => <span className="bg-marca-acento px-2 text-marca-acento-texto">x</span>'],
      ['cn() com literais e condicional', "export const A = ({ g }: { g: boolean }) => <span className={cn('px-2', g ? 'text-sm' : 'text-xs')}>x</span>"],
      ['template fora de className (texto)', 'export const A = ({ s }: { s: string }) => <span title={`Sigla ${s}`}>x</span>'],
    ])('%s passa', (_nome, codigo) => {
      expect(classesMontadas('x.tsx', codigo)).toEqual([])
    })
  })
})
