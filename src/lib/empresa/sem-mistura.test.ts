import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// =============================================================================
// SEM MISTURA — a trava 4 da F70 (07/12/2026 — PLAN-F70 §2.4 e §5)
// =============================================================================
// Com duas empresas alcançáveis (a plataforma, a conta compartilhada) a RLS mostra as filiais das duas. O recorte e as listas de
// filiais não podem misturar A+B. Esta trava garante, em código-fonte, que:
//   1. `recorteDe(` só é chamado COM o contexto da empresa (`empresaId`) — em src/lib/empresa/recorte.ts e em
//      src/lib/ativos/unidades-da-consulta.ts; ninguém mais monta recorte à mão;
//   2. `recorteDaPorta(` (o universal da porta pública) tem UMA chamada, em src/app/r/** (a empresa da senha recorta no banco);
//   3. toda leitura de `filiais` em src/lib/queries, src/lib/empresa, src/lib/escopo e src/app carrega a empresa
//      (`daEmpresa(` / `.eq('empresa_id', …)`) — ou é uma exceção NOMEADA (por id da filial, ou o ping da saúde);
//   4. `listarFiliais`/`filiaisDaEmpresa` não aceitam a empresa pelo chamador sem passar pelo contexto/guarda.
// Os casos sintéticos provam que o varredor acusa a violação.
// =============================================================================

const RAIZ = process.cwd()

function arquivos(dir: string): string[] {
  const saida: string[] = []
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome)
    const st = statSync(caminho)
    if (st.isDirectory()) saida.push(...arquivos(caminho))
    else if (/\.(ts|tsx)$/.test(nome) && !/\.(test|dom\.test)\.(ts|tsx)$/.test(nome)) saida.push(caminho)
  }
  return saida
}

function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

const FONTES = arquivos(join(RAIZ, 'src')).map((f) => ({
  arq: relative(RAIZ, f).replace(/\\/g, '/'),
  texto: semComentarios(readFileSync(f, 'utf8')),
}))

/** as chamadas `nome(` (não a definição `function nome(`) */
function chamadas(fontes: typeof FONTES, nome: string) {
  const re = new RegExp(`(?<!function\\s)(?<![\\w.])${nome}\\(`, 'g')
  const achados: { arq: string; trecho: string }[] = []
  for (const f of fontes) {
    for (const m of f.texto.matchAll(re))
      achados.push({
        arq: f.arq,
        trecho: f.texto.slice(m.index, m.index + 140),
      })
  }
  return achados
}

// -- 1. recorteDe só com o contexto ------------------------------------------

const RECORTE_DE_PERMITIDO = ['src/lib/empresa/recorte.ts', 'src/lib/ativos/unidades-da-consulta.ts']

function violacoesRecorteDe(fontes: typeof FONTES): string[] {
  return chamadas(fontes, 'recorteDe')
    .filter((c) => !/^recorteDe\(\s*\{[^}]*\bempresaId\b/.test(c.trecho) || !RECORTE_DE_PERMITIDO.includes(c.arq))
    .map((c) => `${c.arq}: ${c.trecho.slice(0, 60)}`)
}

// -- 2. recorteDaPorta só na porta pública -----------------------------------

function violacoesRecorteDaPorta(fontes: typeof FONTES): string[] {
  const todas = chamadas(fontes, 'recorteDaPorta')
  const fora = todas.filter((c) => !c.arq.startsWith('src/app/r/')).map((c) => `${c.arq}: fora de src/app/r/**`)
  const total = todas.length === 1 ? [] : [`esperava 1 chamada, achei ${todas.length}`]
  return [...fora, ...total]
}

// -- 3. leitura de filiais leva a empresa ------------------------------------

/** exceções NOMEADAS: a leitura por id (a filial já foi resolvida na empresa da guarda) e o ping de saúde */
const FILIAIS_SEM_EMPRESA: Readonly<Record<string, { usos: number; motivo: string }>> = {
  'src/app/api/saude/route.ts': {
    usos: 1,
    motivo: 'ping de saúde (`select id limit 1`) — não é tela nem dado',
  },
  'src/lib/actions/importar.ts': {
    usos: 1,
    motivo: 'por id da filial do import (a ação confere a empresa da filial antes)',
  },
  'src/lib/actions/unidades-apelidos.ts': {
    usos: 1,
    motivo: 'por id da filial do apelido, só para o nome do evento',
  },
  'src/lib/actions/termos.ts': {
    usos: 1,
    motivo: 'cidades das filiais do termo, `in id` de filiais já resolvidas',
  },
  'src/lib/unidades/pertinencia.ts': {
    usos: 2,
    motivo: 'resolve as unidades FORA da escolhida, só para o rótulo da recusa',
  },
}

/** Onde termina o `(`/`<` que abre em `i`, atravessando texto e template (cópia da trava 8, leitor-direto.test.ts). */
function fimDoPar(texto: string, i: number): number {
  const abre = texto[i]
  const fecha = abre === '(' ? ')' : '>'
  let prof = 0
  for (let j = i; j < texto.length; j++) {
    const c = texto[j]
    if (c === "'" || c === '"' || c === '`') {
      for (j++; j < texto.length && texto[j] !== c; j++) if (texto[j] === '\\') j++
      continue
    }
    if (c === abre) prof++
    else if (c === fecha && --prof === 0) return j + 1
  }
  return -1
}

/** A cadeia de métodos a partir de `i` (logo depois do `)` do `.from(…)`): `.x(…)?.y<T>(…)…` — e SÓ ela. */
function cadeiaDeMetodos(texto: string, i: number): string {
  let fim = i
  for (;;) {
    let j = fim
    while (j < texto.length && /\s/.test(texto[j])) j++
    const ponto = texto.startsWith('?.', j) ? 2 : texto[j] === '.' ? 1 : 0
    if (!ponto) break
    j += ponto
    const nome = /^[A-Za-z_$][\w$]*/.exec(texto.slice(j))
    if (!nome) break
    j += nome[0].length
    while (j < texto.length && /\s/.test(texto[j])) j++
    if (texto[j] === '<') {
      const f = fimDoPar(texto, j)
      if (f < 0) break
      j = f
    }
    if (texto[j] === '(') {
      const f = fimDoPar(texto, j)
      if (f < 0) break
      j = f
    }
    fim = j
  }
  return texto.slice(i, fim)
}

// F70 (revisão adversarial, achado 8): a leitura é delimitada pela PRÓPRIA cadeia de métodos do `.from('filiais')`. Antes era uma
// janela de 260 caracteres cortada no `;` — e o projeto não usa `;` (Prettier): a janela engolia a instrução vizinha, e o
// `empresa_id` (ou o `.update(`) de outra consulta aprovava (ou pulava) esta. E `select('id, empresa_id')` sem filtro passava:
// agora só vale a IGUALDADE — `daEmpresa(` em volta do `.from` ou `.eq('empresa_id', …)` na cadeia.
function leiturasDeFiliaisSemEmpresa(fontes: readonly { arq: string; texto: string }[]): string[] {
  const achados: string[] = []
  const porArquivo = contagemSemEmpresa(fontes)
  for (const [arq, n] of porArquivo) {
    const ex = FILIAIS_SEM_EMPRESA[arq]
    if (!ex) for (let i = 0; i < n; i++) achados.push(`${arq}: .from('filiais') sem a empresa`)
    else if (n !== ex.usos) achados.push(`${arq}: ${n} leitura(s) de filiais sem a empresa, a exceção declara ${ex.usos}`)
  }
  return achados
}

/** F70B (decisão 17): QUANTAS leituras de `filiais` sem a empresa há por arquivo — a exceção vale por CONTAGEM, não por arquivo inteiro. */
function contagemSemEmpresa(fontes: readonly { arq: string; texto: string }[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const f of fontes) {
    if (!/^src\/(lib|app)\//.test(f.arq)) continue
    for (const m of f.texto.matchAll(/\.from\(\s*'filiais'\s*\)/g)) {
      const cadeia = cadeiaDeMetodos(f.texto, m.index + m[0].length)
      if (/\.(insert|update|delete|upsert)\(/.test(cadeia)) continue // escrita: a empresa é do `with check`
      const antes = f.texto.slice(Math.max(0, m.index - 40), m.index)
      if (/daEmpresa\(\s*\w+\s*$/.test(antes) || /\.eq\(\s*['"]empresa_id['"]/.test(cadeia)) continue
      out.set(f.arq, (out.get(f.arq) ?? 0) + 1)
    }
  }
  return out
}

describe('F70 · trava 4 — sem mistura de empresas no recorte e nas listas de filiais', () => {
  it('`recorteDe(` só existe com `{ empresaId, … }`, e só nos dois montadores', () => {
    expect(violacoesRecorteDe(FONTES)).toEqual([])
    const usos = chamadas(FONTES, 'recorteDe').map((c) => c.arq)
    expect([...new Set(usos)].sort()).toEqual([...RECORTE_DE_PERMITIDO].sort())
  })

  it('`recorteDaPorta()` tem UMA chamada, na porta pública (src/app/r/**)', () => {
    expect(violacoesRecorteDaPorta(FONTES)).toEqual([])
  })

  it('o recorte da sessão e o da ação nascem do contexto (empresa da guarda + unidades LIDAS dessa empresa)', () => {
    const rec = FONTES.find((f) => f.arq === 'src/lib/empresa/recorte.ts')!.texto
    expect(rec).toMatch(/recorteDaSessao\s*=\s*cache\(/)
    expect(rec).toMatch(/lerUnidadesDaEmpresa\(\s*client\s*,\s*empresaId\s*\)/)
    // a empresa do recorte da ação é o PARÂMETRO (a guarda a autorizou), nunca uma leitura própria da sessão
    expect(rec).not.toMatch(/\bgetOperador\(/)
  })

  it('`listarFiliais` lê a empresa do CONTEXTO e `listarFiliaisDaEmpresa`/`filiaisDaEmpresa` levam `daEmpresa`', () => {
    const q = FONTES.find((f) => f.arq === 'src/lib/queries/filiais.ts')!.texto
    expect(q).toMatch(/const empresa = await empresaDaSessao\(\)/)
    expect(q).toMatch(/daEmpresa\(\s*client\.from\('filiais'\)/)
    const r = FONTES.find((f) => f.arq === 'src/lib/queries/relatorios/recorte-filiais.ts')!.texto
    expect(r).toMatch(/daEmpresa\(\s*client\.from\('filiais'\)/)
    // `listarFiliais(client?)` não ganhou parâmetro de empresa: quem passa o client não escolhe a empresa
    expect(q).toMatch(/listarFiliais\s*=\s*cache\(async function listarFiliais\(\s*client\?: SupabaseClient<Database>,?\s*\)/)
  })

  it('o consolidado (`filiaisDoConsolidado`) usa a empresa da sessão, não a lista que a RLS mostra', () => {
    const r = FONTES.find((f) => f.arq === 'src/lib/queries/relatorios/recorte-filiais.ts')!.texto
    const i = r.indexOf('filiaisDoConsolidado = cache(')
    expect(i, 'filiaisDoConsolidado não achada').toBeGreaterThan(-1)
    const corpo = r.slice(i, i + 260)
    // a lista sai do CONTEXTO (as unidades da empresa escolhida), nunca do client nem da RLS
    expect(corpo).toMatch(/unidadesDaEscolhida\(\)/)
    expect(corpo).not.toMatch(/\.from\(/)
  })

  it('nenhuma leitura de `filiais` fica sem a empresa (fora as exceções nomeadas)', () => {
    expect(leiturasDeFiliaisSemEmpresa(FONTES)).toEqual([])
  })

  it('as exceções nomeadas existem e ainda leem `filiais` (lista que só encolhe)', () => {
    for (const arq of Object.keys(FILIAIS_SEM_EMPRESA)) {
      const f = FONTES.find((x) => x.arq === arq)
      expect(f, `${arq} sumiu`).toBeDefined()
      expect(f!.texto, `${arq} não lê mais filiais — tire a exceção`).toMatch(/from\(\s*'filiais'\s*\)/)
    }
  })

  // -- sintéticos: a trava ACUSA ---------------------------------------------
  const sint = (arq: string, texto: string) => [{ arq, texto: semComentarios(texto) }]

  it('sintético: uma leitura A MAIS num arquivo com exceção (a contagem não bate) é acusada (F70B, decisão 17)', () => {
    const arq = 'src/lib/unidades/pertinencia.ts'
    const duas = "const a = await client.from('filiais').select('id').in('id', ids)\nconst b = await client.from('filiais').select('id')"
    const tres = duas + "\nconst c = await client.from('filiais').select('nome')"
    expect(leiturasDeFiliaisSemEmpresa(sint(arq, duas))).toEqual([])
    expect(leiturasDeFiliaisSemEmpresa(sint(arq, tres))).toHaveLength(1)
  })

  it('sintético: `recorteDe(null)`, ou fora dos montadores, é acusado', () => {
    expect(violacoesRecorteDe(sint('src/lib/empresa/recorte.ts', 'x = recorteDe(null)'))).toHaveLength(1)
    expect(violacoesRecorteDe(sint('src/app/x/page.tsx', 'x = recorteDe({ empresaId: e, unidades: [] })'))).toHaveLength(1)
    expect(violacoesRecorteDe(sint('src/lib/empresa/recorte.ts', 'x = recorteDe({ empresaId: e, unidades: [] })'))).toEqual([])
  })

  it('sintético: `recorteDaPorta()` fora de src/app/r/**, ou duas vezes, é acusado', () => {
    expect(violacoesRecorteDaPorta(sint('src/lib/queries/x.ts', 'a = recorteDaPorta()'))).not.toEqual([])
    const duas = [...sint('src/app/r/a/page.tsx', 'a = recorteDaPorta()'), ...sint('src/app/r/b/page.tsx', 'b = recorteDaPorta()')]
    expect(violacoesRecorteDaPorta(duas)).toHaveLength(1)
    expect(violacoesRecorteDaPorta(sint('src/app/r/a/page.tsx', 'a = recorteDaPorta()'))).toEqual([])
  })

  it('sintético: leitura de filiais sem a empresa é acusada; com `daEmpresa` ou `.eq(empresa_id)`, passa', () => {
    const solta = "const { data } = await client.from('filiais').select('id, nome').eq('ativo', true)"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', solta))).toHaveLength(1)
    const ok1 = "const { data } = await daEmpresa(client.from('filiais').select('id'), e)"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', ok1))).toEqual([])
    const ok2 = "const { data } = await client.from('filiais').select('id').eq('empresa_id', e)"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', ok2))).toEqual([])
    const escrita = "await client.from('filiais').update({ nome: 'x' }).eq('id', 1)"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/actions/x.ts', escrita))).toEqual([])
    // F70 (revisão adversarial, achado 8): a instrução VIZINHA não aprova nem pula a leitura (o projeto não usa `;`), e
    // `empresa_id` só no select não é filtro
    const vizinhaComEmpresa = "const { data } = await client.from('filiais').select('id, nome')\nconst x = await q.eq('empresa_id', e)"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', vizinhaComEmpresa))).toHaveLength(1)
    const vizinhaEscrita = "const { data } = await client.from('filiais').select('id')\nawait client.from('kits').update({ a: 1 })"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', vizinhaEscrita))).toHaveLength(1)
    const soNoSelect = "const { data } = await client.from('filiais').select('id, empresa_id')"
    expect(leiturasDeFiliaisSemEmpresa(sint('src/lib/queries/x.ts', soNoSelect))).toHaveLength(1)
  })
})
