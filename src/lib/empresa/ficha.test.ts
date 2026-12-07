import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// =============================================================================
// AS TRAVAS DA FICHA — a trava 5 da F70 (07/12/2026 — PLAN-F70 §5, item 5)
// =============================================================================
// Três travas que NASCEM VERDES (o sistema já é assim) e existem para ficar assim, cada uma com caso sintético:
//   A. `?empresa=` fora de `/r/[empresa]`: a empresa da sessão vem do COOKIE (que só SELECIONA; o banco decide, 0231), nunca de
//      um parâmetro de URL da área logada. Um `?empresa=<uuid>` lido por uma página seria uma segunda porta de escolha, sem a
//      confirmação da action. A porta pública (`/r/[empresa]`, segmento de caminho com o slug) e o formulário da porta
//      (`actions/porta.ts`, campo `empresa`) são os únicos lugares com a palavra.
//   B. `CampoFiltro` não conhece `empresa` (a trava de F50 em `use-filtros-tabela.test.ts` olha a união; aqui, a varredura
//      geral dos filtros do navegador: nenhum campo de filtro de tabela/chave de filtro leva `empresa`).
//   C. AUTORIZAÇÃO NUNCA vem de lista recebida por prop: o seletor e o aviso recebem a lista de empresas só para DESENHAR (`.map`,
//      `.length`); nenhuma decisão ("pode?", "é dela?") sai de `.includes/.some/.find/.filter` sobre ela — quem decide é a
//      action (`escolherEmpresa`) e, por baixo, `contexto_da_sessao`.
// =============================================================================

const RAIZ = process.cwd()

function arquivos(dir: string): string[] {
  const saida: string[] = []
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) saida.push(...arquivos(caminho))
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) saida.push(caminho)
  }
  return saida
}

function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

type Fonte = { arq: string; texto: string }
const FONTES: Fonte[] = arquivos(join(RAIZ, 'src')).map((f) => ({
  arq: relative(RAIZ, f).replace(/\\/g, '/'),
  texto: semComentarios(readFileSync(f, 'utf8')),
}))

// -- A. `?empresa=` -----------------------------------------------------------

/** onde a palavra `empresa` como PARÂMETRO de consulta/URL é lícita: a porta pública e o formulário dela */
const PORTA = (arq: string) => arq.startsWith('src/app/r/') || arq === 'src/lib/actions/porta.ts'

const PADROES_PARAMETRO_EMPRESA: readonly RegExp[] = [
  /[?&]empresa=/, // "…?empresa=" montado à mão
  /searchParams\??\.\s*get\(\s*['"]empresa['"]/, // URLSearchParams.get('empresa')
  /\.get\(\s*['"]empresa['"]\s*\)/, // idem, via variável (`sp.get('empresa')`) — o formData da porta é a única exceção, abaixo
  /\.set\(\s*['"]empresa['"]/, // montar o parâmetro
  /searchParams[^;\n]*\bempresa\b\s*[?:]/, // tipo de `searchParams` com a chave `empresa`
  /\bsp\.empresa\b|\bsearchParams\.empresa\b|\(await searchParams\)\.empresa\b/,
]

function violacoesParametroEmpresa(fontes: Fonte[]): string[] {
  const achados: string[] = []
  for (const f of fontes) {
    if (PORTA(f.arq)) continue
    for (const p of PADROES_PARAMETRO_EMPRESA) {
      if (p.test(f.texto)) achados.push(`${f.arq}: ${p}`)
    }
  }
  return achados
}

// -- B. CampoFiltro / chaves de filtro ----------------------------------------

function camposDeFiltro(fonte: string): string[] {
  const m = fonte.match(/export\s+type\s+CampoFiltro\s*=\s*([^\n]+)/)
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
}

// -- C. autorização por lista recebida por prop -------------------------------

/** nomes de prop que carregam a lista de empresas para o navegador */
const NOMES_DA_LISTA = ['alcancaveis', 'empresas', 'empresasAlcancaveis', 'empresasPermitidas']
const GATE = /\.(includes|some|find|findIndex|every|filter|indexOf)\(/

/** o uso de `<lista>` num componente de cliente que decide algo (`lista.includes(…)` etc.) */
function usosDecisoriosDaLista(fonte: string): string[] {
  const achados: string[] = []
  for (const nome of NOMES_DA_LISTA) {
    for (const m of fonte.matchAll(new RegExp(`\\b${nome}\\s*\\??\\.\\s*(includes|some|find|findIndex|every|filter|indexOf)\\(`, 'g'))) {
      achados.push(m[0])
    }
    // desestruturada e usada por `[...nome].includes(` / `new Set(nome).has(`
    if (new RegExp(`new Set\\(\\s*${nome}\\b`).test(fonte)) achados.push(`new Set(${nome})`)
  }
  return achados
}

const COMPONENTES_COM_LISTA = FONTES.filter(
  (f) => f.arq.startsWith('src/components/') && f.texto.trimStart().startsWith("'use client'") &&
    NOMES_DA_LISTA.some((n) => new RegExp(`\\b${n}\\b\\s*[:,}]`).test(f.texto)),
)

describe('F70 · trava 5 — as travas da ficha (nascem verdes)', () => {
  describe('A. `?empresa=` fora de /r/[empresa]', () => {
    it('nenhum arquivo da área logada lê ou monta `?empresa=`', () => {
      expect(violacoesParametroEmpresa(FONTES)).toEqual([])
    })

    it('a porta pública lê o slug no CAMINHO (`/r/[empresa]`), e o formulário dela usa o campo `empresa`', () => {
      const porta = FONTES.find((f) => f.arq === 'src/lib/actions/porta.ts')!
      expect(porta.texto).toMatch(/formData\.get\(\s*'empresa'\s*\)/)
      expect(FONTES.some((f) => f.arq.startsWith('src/app/r/[empresa]/'))).toBe(true)
    })

    it('sintético: `?empresa=`, `searchParams.get("empresa")` e a chave `empresa` no tipo de searchParams são acusados', () => {
      const sint = (t: string): Fonte[] => [{ arq: 'src/app/(app)/ativos/page.tsx', texto: semComentarios(t) }]
      expect(violacoesParametroEmpresa(sint("redirect('/ativos?empresa=' + id)"))).not.toEqual([])
      expect(violacoesParametroEmpresa(sint("const e = sp.get('empresa')"))).not.toEqual([])
      expect(violacoesParametroEmpresa(sint('searchParams: Promise<{ empresa?: string; q?: string }>'))).not.toEqual([])
      expect(violacoesParametroEmpresa(sint('const e = sp.empresa'))).not.toEqual([])
      // a porta pública é isenta, e código sem a palavra passa
      expect(violacoesParametroEmpresa([{ arq: 'src/app/r/[empresa]/page.tsx', texto: "x = '?empresa='" }])).toEqual([])
      expect(violacoesParametroEmpresa(sint('const q = sp.q'))).toEqual([])
    })
  })

  describe('B. `CampoFiltro` não conhece `empresa`', () => {
    it('a união de `CampoFiltro` não tem `empresa`, e a varredura acha a união (guarda do próprio teste)', () => {
      const hook = FONTES.find((f) => f.arq === 'src/components/relatorios/use-filtros-tabela.ts')!
      const campos = camposDeFiltro(hook.texto)
      expect(campos.length).toBeGreaterThan(2)
      expect(campos).toContain('filial')
      expect(campos).not.toContain('empresa')
    })

    it('nenhum arquivo declara um `CampoFiltro` (ou um campo de filtro de tabela) chamado `empresa`', () => {
      const ruins = FONTES.filter((f) => /\bCampoFiltro\b/.test(f.texto))
        .filter((f) => camposDeFiltro(f.texto).includes('empresa') || /campo\s*[:=]\s*'empresa'/.test(f.texto))
        .map((f) => f.arq)
      expect(ruins).toEqual([])
    })

    it('sintético: uma união com `empresa` é acusada', () => {
      expect(camposDeFiltro("export type CampoFiltro = 'filial' | 'empresa' | 'tipo'")).toContain('empresa')
      expect(camposDeFiltro("export type CampoFiltro = 'filial' | 'tipo'")).not.toContain('empresa')
    })
  })

  describe('C. autorização nunca sai de lista recebida por prop', () => {
    it('os componentes de cliente que recebem a lista de empresas são os três conhecidos (o cabeçalho só repassa; seletor e aviso desenham) — lista que só cresce com revisão', () => {
      expect(COMPONENTES_COM_LISTA.map((f) => f.arq).sort()).toEqual([
        'src/components/layout/app-header.tsx',
        'src/components/layout/registro-de-outra-empresa.tsx',
        'src/components/layout/seletor-empresa.tsx',
      ])
    })

    it('eles só DESENHAM com a lista (`.map`/`.length`): nenhum `.includes/.some/.find/.filter` decide algo sobre ela', () => {
      for (const f of COMPONENTES_COM_LISTA) expect(usosDecisoriosDaLista(f.texto), f.arq).toEqual([])
    })

    it('e a mudança de empresa passa SEMPRE pela action `escolherEmpresa` (o banco decide), não por cookie escrito no cliente', () => {
      for (const f of COMPONENTES_COM_LISTA) {
        // o cabeçalho só repassa a lista ao seletor (não troca nada por conta própria)
        if (f.arq !== 'src/components/layout/app-header.tsx') expect(f.texto, f.arq).toMatch(/escolherEmpresa\(/)
        expect(f.texto, f.arq).not.toMatch(/document\.cookie|cookies\(\)|localStorage\.setItem\(\s*['"]empresa/)
      }
    })

    it('nenhum componente de cliente importa o leitor do contexto (`empresaDaSessao`, `unidadesDaEscolhida`): o servidor entrega por prop', () => {
      const ruins = FONTES.filter((f) => f.arq.startsWith('src/components/') && f.texto.trimStart().startsWith("'use client'"))
        .filter((f) => /from\s+'@\/lib\/empresa\/contexto'/.test(f.texto))
        .map((f) => f.arq)
      expect(ruins).toEqual([])
    })

    it('sintético: `alcancaveis.some(…)`, `empresas.includes(…)` e `new Set(alcancaveis)` são acusados; `.map` e `.length` passam', () => {
      expect(usosDecisoriosDaLista('if (alcancaveis.some((e) => e.id === alvo)) liberar()')).not.toEqual([])
      expect(usosDecisoriosDaLista('const pode = empresas.includes(x)')).not.toEqual([])
      expect(usosDecisoriosDaLista('const s = new Set(alcancaveis)')).not.toEqual([])
      expect(usosDecisoriosDaLista('alcancaveis.map((e) => <li key={e.id} />); if (alcancaveis.length < 2) return null')).toEqual([])
      expect(GATE.test('x.some(')).toBe(true)
    })
  })
})
