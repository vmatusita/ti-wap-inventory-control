import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROTULO_SUPORTE_DO_SISTEMA, rotularAutor } from '@/lib/autoria'

// F70C (09/12/2026) — O "(suporte do sistema)" em todo "Quem fez" (PLAN-F70C §2.4, D15; tabela §3.3). A marca sai do
// CONJUNTO das contas da plataforma (`ids_do_suporte_do_sistema()`, lido uma vez por request), nunca de uma heurística: até a
// F70B o filtro de autores da Auditoria rotulava "sem membership em empresa nenhuma" — o que pegava também o perfil de
// auto-cadastro que nunca entrou numa empresa.

const CONJUNTO = new Set(['00000000-0000-4000-8000-00000000d001'])
const PLATAFORMA = '00000000-0000-4000-8000-00000000d001'
const MEMBRO = '00000000-0000-4000-8000-00000000a001'

describe('rotularAutor — a marca pelo conjunto', () => {
  it('o rótulo é um texto só, da casa', () => {
    expect(ROTULO_SUPORTE_DO_SISTEMA).toBe('(suporte do sistema)')
  })
  it('a conta da plataforma ganha a marca; o membro, o ex-membro e o auto-cadastro, não', () => {
    expect(rotularAutor('Fulano de Tal', PLATAFORMA, CONJUNTO)).toBe('Fulano de Tal (suporte do sistema)')
    expect(rotularAutor('Beltrana Souza', MEMBRO, CONJUNTO)).toBe('Beltrana Souza')
  })
  it('sem autor (linha antiga, porta) → o nome como veio; sem nome → null (a tela mostra o traço)', () => {
    expect(rotularAutor('Fulano de Tal', null, CONJUNTO)).toBe('Fulano de Tal')
    expect(rotularAutor(null, PLATAFORMA, CONJUNTO)).toBeNull()
    expect(rotularAutor(null, null, CONJUNTO)).toBeNull()
  })
  it('a leitura do conjunto falhou (conjunto vazio) → nome sem marca: cosmético, nunca acesso', () => {
    expect(rotularAutor('Fulano de Tal', PLATAFORMA, new Set())).toBe('Fulano de Tal')
  })
})

// ----------------------------------------------------------------------------------------------- as travas de fonte
const RAIZ = join(__dirname, '..', '..')
function arquivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return arquivosDe(p)
    return /\.(ts|tsx)$/.test(n) && !/\.test\.(ts|tsx)$/.test(n) ? [p] : []
  })
}
const SRC = arquivosDe(join(RAIZ, 'src')).map((p) => ({ rel: relative(RAIZ, p).split(sep).join('/'), texto: readFileSync(p, 'utf8') }))
const semComentario = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:])\/\/.*$/gm, '$1')

describe('a fonte única do rótulo e o fim da heurística', () => {
  it('o literal "(suporte do sistema)" só mora em src/lib/autoria.ts (código, fora de comentário)', () => {
    const com = SRC.filter((a) => semComentario(a.texto).includes("'(suporte do sistema)'")).map((a) => a.rel)
    expect(com).toEqual(['src/lib/autoria.ts'])
  })
  it('a heurística "sem membership = suporte" saiu de listarAutoresDaAuditoria', () => {
    const fonte = semComentario(SRC.find((a) => a.rel === 'src/lib/queries/eventos-admin.ts')!.texto)
    expect(fonte).not.toMatch(/!\s*comEmpresa\.has\(/)
    expect(fonte).toMatch(/suporteDoSistema\(\)/)
  })
  it('o conjunto é lido por UMA função, com cache por request, e falha para o vazio', () => {
    const fonte = SRC.find((a) => a.rel === 'src/lib/queries/suporte-do-sistema.ts')?.texto ?? ''
    expect(fonte).toMatch(/import \{ cache \} from 'react'/)
    expect(fonte).toMatch(/chamarRpc\([^)]*'ids_do_suporte_do_sistema'/)
    expect(fonte).toMatch(/new Set\(\)/)
  })
})
