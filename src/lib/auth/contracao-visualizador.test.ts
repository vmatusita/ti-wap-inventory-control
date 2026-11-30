import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

// A CONTRAÇÃO DO VISUALIZADOR ANTIGO NO APP (F68B · decisão 13, 30/11/2026).
//
// Até a F68 o visualizador por senha tinha um cookie próprio assinado por HMAC (o cookie antigo de 24 h, com o segredo
// da sessão de visualização no ambiente) e um contador de tentativas no banco. A F68 trocou tudo pela PORTA PÚBLICA (a
// sessão no banco, o cookie `wap_porta`) e deixou de pé, para a janela de expandir e contrair, três peças no app: o
// módulo do nome do cookie antigo (usado só para APAGÁ-LO no proxy), a variável do segredo no `.env.example` e no CI. A
// F68B as tira. Esta trava reprova a volta de qualquer uma delas no código, nos scripts, no `.env.example` e no workflow.
//
// SEM exceção: o nome do segredo também saiu da lista de exemplos de `src/lib/observabilidade-linha.test.ts` (a ordem,
// decisão 13). A revisão adversarial mostrou que o motivo para mantê-lo lá era falso: `MS_CLIENT_SECRET`, no mesmo
// caso, exercita o mesmo ramo da regex (a alternativa `secret`). A lista de exceções fica VAZIA, e um teste o confere.
//
// O lado do BANCO (`registrar_tentativa_senha` e `senha_tentativas` não existem) é do catálogo:
// `supabase/tests/empresa_no_vocabulario.sql`, asserção 5c, e as listas de mão dupla de `catalogo_policies.sql` e
// `catalogo_secdef.sql`.

const RAIZ = process.cwd()
const posix = (p: string) => relative(RAIZ, p).split(sep).join('/')

/** Os nomes que saíram. Montados por partes para que ESTE arquivo não se acuse. */
const SAIRAM = [['view', 'cookie'].join('-'), ['wap', 'view'].join('_'), ['VIEW', 'SESSION', 'SECRET'].join('_'), ['VIEW', 'COOKIE', 'NAME'].join('_')]
const EXCECOES: Record<string, string> = {}

function codigoDe(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : codigoDe(p)
    return /\.(ts|tsx|mts|mjs|js|cjs|sh|sql)$/.test(e.name) ? [p] : []
  })
}

describe('a contração do visualizador antigo (F68B): as peças do app saíram', () => {
  const alvos = [
    ...codigoDe(join(RAIZ, 'src')),
    ...codigoDe(join(RAIZ, 'scripts')),
    join(RAIZ, '.env.example'),
    join(RAIZ, '.github', 'workflows', 'ci.yml'),
  ].filter((a) => posix(a) !== 'src/lib/auth/contracao-visualizador.test.ts')

  it('o varredor tem universo (sanidade)', () => {
    expect(alvos.length).toBeGreaterThan(500)
    expect(alvos.map(posix)).toContain('.env.example')
    expect(alvos.map(posix)).toContain('.github/workflows/ci.yml')
  })

  it('o módulo do cookie antigo não existe mais', () => {
    expect(existsSync(join(RAIZ, 'src', 'lib', 'auth', `${SAIRAM[0]}.ts`))).toBe(false)
  })

  it('nenhum arquivo de código, script, .env.example ou ci.yml cita o cookie antigo nem o segredo dele', () => {
    const achados: string[] = []
    for (const a of alvos) {
      const r = posix(a)
      if (Object.hasOwn(EXCECOES, r)) continue
      const f = readFileSync(a, 'utf8')
      for (const nome of SAIRAM) if (f.includes(nome)) achados.push(`${r}: ${nome}`)
    }
    expect(achados).toEqual([])
  })

  it('não há exceção nominal (o nome do segredo saiu também da lista de exemplos da redação — decisão 13)', () => {
    expect(EXCECOES).toEqual({})
  })
})
