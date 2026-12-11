import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

import { semComentarios } from '@/lib/layout/texto-fonte'

// AS TELAS SEM SESSÃO NÃO LEEM O CONTEXTO (F70B · PLAN-F70B decisão 13 e §2.1, 08/12-4).
//
// ESTA TRAVA NASCE VERDE (e pode): hoje nenhuma tela sem sessão renderiza com o contexto da empresa (a F70 só o pôs no
// layout de `(app)`). Ela existe para o dia em que a F70B passar a identidade por empresa nas telas — a tentação óbvia é
// "já que o contexto sabe a sigla, o login também lê". Não pode: sem sessão não há empresa escolhida, e `contextoDoApp()`
// sem sessão devolve `semEmpresa`/`falha` (a tela quebraria ou redirecionaria em laço). Essas telas mostram o PADRÃO da
// instância (`identidadeDoSistema()`, a WAP) até a F73B (nota da decisão 13; 11/12-1).
//
// As telas: /login, /auth/confirm, /auth/definir-senha, o `not-found` da raiz, `error` e `global-error`, o `not-found` da
// porta (`/r/[empresa]`, slug que não existe) e o casco de autenticação que as três primeiras compartilham.
//
// A varredura é pelo FECHO TRANSITIVO de imports estáticos (como `confinamento-viewer.test.ts`): importar o contexto por um
// intermediário também reprova. Código sem comentário (um comentário que explica por que NÃO lê o contexto é bem-vindo).
// O fecho PARA nos módulos `'use server'` (as Server Actions: o formulário as chama DEPOIS do login, e a guarda delas lê o
// contexto da sessão que acabou de nascer — é outro momento, não o render da tela; medido: `lib/actions/auth.ts` o importa).

const RAIZ = process.cwd()
const SRC = join(RAIZ, 'src')

function arvore(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? arvore(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}

const RAIZES: string[] = [
  ...arvore(join(SRC, 'app', 'login')),
  ...arvore(join(SRC, 'app', 'auth', 'confirm')),
  ...arvore(join(SRC, 'app', 'auth', 'definir-senha')),
  join(SRC, 'app', 'not-found.tsx'),
  join(SRC, 'app', 'error.tsx'),
  join(SRC, 'app', 'global-error.tsx'),
  join(SRC, 'app', 'r', '[empresa]', 'not-found.tsx'),
  join(SRC, 'components', 'layout', 'casco-de-autenticacao.tsx'),
]

const EXTENSOES = ['.ts', '.tsx', '/index.ts', '/index.tsx']

/** O "disco" que a varredura enxerga: ler um arquivo e resolver um import. Em memória, a sabotagem troca os dois. */
type Fonte = {
  ler(arquivo: string): string | null
  resolver(de: string, spec: string): string | null
}

const DISCO: Fonte = {
  ler: (a) => (existsSync(a) ? readFileSync(a, 'utf8') : null),
  resolver(deArquivo, spec) {
    let base: string
    if (spec.startsWith('@/')) base = join(SRC, spec.slice(2))
    else if (spec.startsWith('.')) base = join(dirname(deArquivo), spec)
    else return null
    for (const ext of ['', ...EXTENSOES]) {
      const tentativa = base + ext
      if (existsSync(tentativa) && statSync(tentativa).isFile()) return tentativa
    }
    return null
  },
}

const importsDe = (texto: string) => [...texto.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
const rel = (a: string) => relative(RAIZ, a).split(sep).join('/')
const ehAction = (texto: string) => /^\s*['"]use server['"]/.test(texto)

/** O fecho transitivo de imports estáticos a partir das raízes, com a cadeia que levou a cada arquivo (as actions não entram). */
function fecho(raizes: readonly string[], fonte: Fonte = DISCO): Map<string, string[]> {
  const cadeias = new Map<string, string[]>()
  const fila: [string, string[]][] = raizes.map((r) => [r, [rel(r)]])
  while (fila.length) {
    const [atual, cadeia] = fila.shift()!
    if (cadeias.has(atual)) continue
    const texto = fonte.ler(atual)
    if (texto !== null && cadeia.length > 1 && ehAction(texto)) continue
    cadeias.set(atual, cadeia)
    if (texto === null) continue
    for (const spec of importsDe(semComentarios(texto))) {
      const alvo = fonte.resolver(atual, spec)
      if (alvo && !cadeias.has(alvo)) fila.push([alvo, [...cadeia, rel(alvo)]])
    }
  }
  return cadeias
}

const CONTEXTO = join(SRC, 'lib', 'empresa', 'contexto.ts')

/** Os arquivos do fecho que importam o contexto da empresa ou citam `contextoDoApp`, com a cadeia até eles. */
function violacoes(raizes: readonly string[], fonte: Fonte = DISCO): string[] {
  const achados: string[] = []
  for (const [arquivo, cadeia] of fecho(raizes, fonte)) {
    if (arquivo === CONTEXTO) {
      achados.push(`importa o contexto: ${cadeia.join(' -> ')}`)
      continue
    }
    const texto = semComentarios(fonte.ler(arquivo) ?? '')
    if (/\bcontextoDoApp\b/.test(texto)) achados.push(`cita contextoDoApp: ${cadeia.join(' -> ')}`)
    if (/@\/lib\/empresa\/contexto['"]/.test(texto)) achados.push(`importa @/lib/empresa/contexto: ${cadeia.join(' -> ')}`)
  }
  return achados
}

describe('as telas sem sessão não leem o contexto da empresa (decisão 13)', () => {
  it('as raízes existem e o fecho é grande o bastante para valer (a varredura não ficou cega)', () => {
    for (const r of RAIZES) expect(existsSync(r), `${rel(r)} sumiu`).toBe(true)
    expect(RAIZES.length).toBeGreaterThanOrEqual(9)
    expect(fecho(RAIZES).size, 'o fecho de imports desabou: a resolução de imports quebrou').toBeGreaterThan(RAIZES.length + 10)
  })

  it.each(RAIZES.map((r) => [rel(r), r] as const))('%s: nem direto, nem por intermediário, importa o contexto ou cita contextoDoApp', (_nome, raiz) => {
    expect(violacoes([raiz])).toEqual([])
  })

  describe('a varredura acusa (sintético, em memória)', () => {
    const LOGIN = join(SRC, 'app', 'login', 'page.tsx')
    const CASCO = join(SRC, 'components', 'layout', 'casco-x.tsx')
    const PONTE = join(SRC, 'lib', 'ponte.ts')
    const ACAO = join(SRC, 'lib', 'actions', 'acao-x.ts')
    const montar = (arquivos: Record<string, string>): Fonte => ({
      ler: (a) => arquivos[a] ?? null,
      resolver: (_de, spec) => {
        const fim = spec.replace(/^@\//, '').replace(/^\.\//, '')
        return Object.keys(arquivos).find((k) => k.split(sep).join('/').endsWith(`${fim}.ts`) || k.split(sep).join('/').endsWith(`${fim}.tsx`)) ?? null
      },
    })

    it('importar o contexto POR UM INTERMEDIÁRIO reprova, com a cadeia', () => {
      const fonte = montar({
        [LOGIN]: "import { Casco } from '@/components/layout/casco-x'",
        [CASCO]: "import { sigla } from '@/lib/ponte'",
        [PONTE]: "import { contextoDoApp } from '@/lib/empresa/contexto'",
        [CONTEXTO]: 'export const contextoDoApp = 1',
      })
      const achados = violacoes([LOGIN], fonte)
      expect(achados.length).toBeGreaterThanOrEqual(2)
      expect(achados.some((a) => a.includes('src/app/login/page.tsx -> src/components/layout/casco-x.tsx -> src/lib/ponte.ts'))).toBe(true)
    })

    it('citar contextoDoApp na própria tela reprova', () => {
      expect(violacoes([LOGIN], montar({ [LOGIN]: 'const c = await contextoDoApp()' }))).toHaveLength(1)
    })

    it('um comentário que cita contextoDoApp não reprova', () => {
      expect(
        violacoes(
          [LOGIN],
          montar({
            [LOGIN]: '// não lê contextoDoApp: sem sessão\nexport const x = 1',
          }),
        ),
      ).toEqual([])
    })

    it('o fecho para na Server Action (o formulário a chama depois do login)', () => {
      const fonte = montar({
        [LOGIN]: "import { entrar } from '@/lib/actions/acao-x'",
        [ACAO]: "'use server'\nimport { contextoDoApp } from '@/lib/empresa/contexto'",
        [CONTEXTO]: 'export const contextoDoApp = 1',
      })
      expect(violacoes([LOGIN], fonte)).toEqual([])
    })
  })
})
