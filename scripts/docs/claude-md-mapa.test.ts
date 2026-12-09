import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { claudeAninhados } from './aninhados'

// A TRAVA DO MAPA DO `CLAUDE.md` DA RAIZ (F71 · PLAN-F71 decisão 10, 09/12/2026).
//
// O `CLAUDE.md` da raiz entra em TODA sessão: um mapa errado manda o agente para a pasta errada, e um aninhado fora da lista
// é uma convenção que ninguém carrega. Até a F70C o único alarme era a frase "PARE e reporte", que dependia de alguém
// contar à mão — e a F71 começou com ela disparada (fato 4: `src/lib/relatorios/montagem/CLAUDE.md` fora da lista; `r/` e
// `api/` fora do mapa). A frase continua no arquivo; esta trava a dispara no CI:
//   1. a lista de aninhados do `CLAUDE.md` = o conjunto de `CLAUDE.md` no disco (fora a raiz);
//   2. todo diretório de topo de `src/lib`, `src/components` e `src/app` aparece no mapa (a seção daquela base, no bloco
//      de código de "Estrutura de pastas");
//   3. o arquivo cabe no TETO de bytes. Subir o teto exige ata em `docs/DECISOES.md` com o porquê: cada byte é token de
//      toda conversa (decisão 09/12-7 do Johnny: enxuto, com ponteiros, sem crescer).

const RAIZ = process.cwd()

/** O teto de bytes do `CLAUDE.md` da raiz. 14.298 antes da F71 (09/12/2026). Subir exige ata. */
export const TETO_BYTES = 14_220

const ler = () => readFileSync(join(RAIZ, 'CLAUDE.md'), 'utf8')

/** Os aninhados que o `CLAUDE.md` declara: os caminhos entre crases depois de "aninhado ao ler/editar algo ali:". */
export function aninhadosDeclarados(texto: string): string[] {
  const i = texto.indexOf('aninhado ao ler/editar algo ali:')
  if (i < 0) return []
  const resto = texto.slice(i + 'aninhado ao ler/editar algo ali:'.length)
  const fim = resto.search(/\.(\s|$)/)
  const trecho = fim < 0 ? resto : resto.slice(0, fim)
  return [...trecho.matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(/\/$/, '')).sort()
}

/** O bloco de código da seção "Estrutura de pastas". */
export function blocoDoMapa(texto: string): string {
  const i = texto.indexOf('## Estrutura de pastas')
  if (i < 0) return ''
  const abre = texto.indexOf('```', i)
  const fecha = texto.indexOf('```', abre + 3)
  return abre < 0 || fecha < 0 ? '' : texto.slice(abre + 3, fecha)
}

/** A seção de uma base no mapa: as linhas que começam com `<base>/` e as de continuação (indentadas) logo abaixo delas. */
export function secaoDaBase(mapa: string, base: string): string {
  const saida: string[] = []
  let dentro = false
  for (const linha of mapa.split(/\r?\n/)) {
    if (linha.startsWith(`${base}/`)) {
      dentro = true
      saida.push(linha.slice(base.length))
    } else if (dentro && /^\s/.test(linha) && linha.trim() !== '') {
      saida.push(linha)
    } else {
      dentro = false
    }
  }
  return saida.join('\n')
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** O diretório `nome/` aparece como item na seção (depois de início, espaço, `/` ou `·`). */
export function citaDiretorio(secao: string, nome: string): boolean {
  return new RegExp(`(^|[\\s/·])${escapar(nome)}/`, 'm').test(secao)
}

const topos = (base: string) =>
  readdirSync(join(RAIZ, base))
    .filter((n) => statSync(join(RAIZ, base, n)).isDirectory())
    .sort()

describe('o mapa do CLAUDE.md da raiz bate com o disco (F71 · decisão 10)', () => {
  it('a lista de aninhados é IGUAL ao conjunto de CLAUDE.md no disco (fora a raiz)', () => {
    const declarados = aninhadosDeclarados(ler())
    const disco = claudeAninhados().map((c) => c.replace(/\/CLAUDE\.md$/, ''))
    expect(declarados.length, 'a lista de aninhados existe no CLAUDE.md').toBeGreaterThan(0)
    expect(declarados).toEqual(disco)
  })

  it.each(['src/lib', 'src/components', 'src/app'])('todo diretório de topo de %s aparece no mapa', (base) => {
    const secao = secaoDaBase(blocoDoMapa(ler()), base)
    const faltam = topos(base).filter((t) => !citaDiretorio(secao, t))
    expect(faltam, `diretórios de ${base} fora do mapa`).toEqual([])
  })

  it(`o CLAUDE.md cabe no teto de ${TETO_BYTES} bytes`, () => {
    expect(Buffer.byteLength(ler(), 'utf8')).toBeLessThanOrEqual(TETO_BYTES)
  })

  it('o "PARE e reporte" continua escrito', () => {
    expect(ler()).toContain('PARE e reporte')
  })

  describe('o parser, em memória', () => {
    it('lê os aninhados entre crases até o ponto final', () => {
      const t = 'Área carrega seu `CLAUDE.md` aninhado ao ler/editar algo ali: `src/a`, `supabase`, `scripts/b/`. Mapa `x`.'
      expect(aninhadosDeclarados(t)).toEqual(['scripts/b', 'src/a', 'supabase'])
    })

    it('a seção de uma base pega a linha dela e as de continuação', () => {
      const mapa = 'src/app/   (app)/ r/\nsrc/lib/\n  auth/ itens/\n  · ajuda/\nsrc/templates/x\n'
      const lib = secaoDaBase(mapa, 'src/lib')
      expect(citaDiretorio(lib, 'auth')).toBe(true)
      expect(citaDiretorio(lib, 'ajuda')).toBe(true)
      expect(citaDiretorio(lib, 'r')).toBe(false)
      expect(citaDiretorio(secaoDaBase(mapa, 'src/app'), '(app)')).toBe(true)
      expect(citaDiretorio(secaoDaBase(mapa, 'src/app'), 'api')).toBe(false)
    })
  })
})
