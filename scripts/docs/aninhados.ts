import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

// F71 (PLAN-F71 decisões 10 e 11) — o conjunto de `CLAUDE.md` aninhados, lido do DISCO (não do git: um aninhado novo ainda
// sem commit também conta). Fonte única para as duas travas de documento: `docs-vivos.test.ts` (que os varre) e
// `claude-md-mapa.test.ts` (que confere a lista do `CLAUDE.md` da raiz contra ele).

const FORA_DA_VARREDURA = new Set(['node_modules', '.next', '.git', '.claude', 'scratchpad', 'Claude outputs', '.vercel'])

const paraPosix = (c: string) => c.split('\\').join('/')

/** Todo `CLAUDE.md` do repositório fora a raiz, como caminho posix a partir da raiz, em ordem. */
export function claudeAninhados(raiz = process.cwd(), dir = raiz): string[] {
  const achados: string[] = []
  for (const nome of readdirSync(dir)) {
    if (FORA_DA_VARREDURA.has(nome)) continue
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) achados.push(...claudeAninhados(raiz, caminho))
    else if (nome === 'CLAUDE.md' && dir !== raiz) achados.push(paraPosix(relative(raiz, caminho)))
  }
  return achados.sort()
}
