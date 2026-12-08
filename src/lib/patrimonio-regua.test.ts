import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { semComentarios } from '@/lib/layout/texto-fonte'
import {
  DIGITOS_PATRIMONIO_PADRAO,
  canonicalizarPatrimonio,
  exemploPatrimonio,
  expandirFaixa,
  formatoPatrimonio,
  parsearLista,
  patrimonioCanonicoRe,
} from '@/lib/patrimonio'
import { schemaCompra } from '@/lib/validators/compra'
import { schemaDevolucaoFornecedor } from '@/lib/validators/devolucao-fornecedor'

// A MÁSCARA DO PATRIMÔNIO POR EMPRESA — a régua (F70B · PLAN-F70B decisão 10 e §2.3).
//
// NASCE VERMELHA: `formatoPatrimonio`, `exemploPatrimonio`, `patrimonioCanonicoRe(f)` e as fábricas `schemaCompra(f)` /
// `schemaDevolucaoFornecedor(f)` ainda não existem, e as funções de `patrimonio.ts` ainda têm o 7 dentro.
//
// A régua (quantos dígitos tem o patrimônio) é uma coluna da empresa (`empresas.patrimonio_digitos`, 1–12; a WAP: 7). Quem
// valida patrimônio precisa SABER de qual empresa — e esquecer de passar a régua não pode "funcionar com 7" em silêncio (era o
// que um padrão faria: a empresa de 6 dígitos teria o patrimônio dela recusado, ou o de 7 aceito). Por isso:
//   · `FormatoPatrimonio` entra como argumento OBRIGATÓRIO, sem padrão, em todas as funções;
//   · o formato só nasce em `formatoPatrimonio(digitos, sigla)`, que confere o inteiro 1–12;
//   · uma CATRACA estática (abaixo) reprova a chamada que não passa o formato, o `7` solto como régua e a régua lida de
//     entrada do usuário (`FormData`, `searchParams`, `params`): a régua é da LINHA DA EMPRESA, resolvida na guarda.
//
// Os três blocos: o comportamento (régua 6 × régua 7), o formato, e a catraca.

// funções, e não constantes: com o módulo ainda sem `formatoPatrimonio`, a catraca estática (abaixo) precisa rodar e acusar
const F6 = () => formatoPatrimonio(6, 'ALFA')
const F7 = () => formatoPatrimonio(7, 'WAP')

// ---------------------------------------------------------------------------------------------------------------------
// O formato
// ---------------------------------------------------------------------------------------------------------------------

describe('formatoPatrimonio e exemploPatrimonio', () => {
  it('o padrão é 7 (espelha o default da coluna)', () => {
    expect(DIGITOS_PATRIMONIO_PADRAO).toBe(7)
  })

  it.each([0, 13, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('a régua %s lança (só o inteiro de 1 a 12)', (digitos) => {
    expect(() => formatoPatrimonio(digitos, 'ALFA')).toThrow()
  })

  it.each([1, 6, 7, 12])('a régua %i é aceita', (digitos) => {
    expect(() => formatoPatrimonio(digitos, 'ALFA')).not.toThrow()
  })

  it('o exemplo da WAP é o de hoje: WAP0006026', () => {
    expect(exemploPatrimonio(F7(), 6026)).toBe('WAP0006026')
    expect(exemploPatrimonio(F7(), 1234)).toBe('WAP0001234')
  })

  it('o exemplo da Alfa, de 6 dígitos: ALFA006026', () => {
    expect(exemploPatrimonio(F6(), 6026)).toBe('ALFA006026')
  })

  it.each([
    ['BETA01', 'AB'], // dígito: não tem a forma de prefixo
    ['A', 'AB'], // curta demais
    ['ABCDE', 'AB'], // longa demais
    ['abc', 'AB'], // minúscula
    ['XY', 'XY'],
    ['ABCD', 'ABCD'],
  ])('a sigla %s dá o prefixo de exemplo %s', (sigla, prefixo) => {
    expect(exemploPatrimonio(formatoPatrimonio(5, sigla), 42)).toBe(`${prefixo}00042`)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// canonicalizar, regex, faixa, lista
// ---------------------------------------------------------------------------------------------------------------------

describe('régua 6 (ALFA): a de 6 dígitos vale, a de 7 não', () => {
  it('canonicalizarPatrimonio completa até 6 e aceita 6 significativos', () => {
    expect(canonicalizarPatrimonio('ALFA123456', F6())).toBe('ALFA123456')
    expect(canonicalizarPatrimonio('ALFA1234', F6())).toBe('ALFA001234')
    expect(canonicalizarPatrimonio('alfa-1234', F6())).toBe('ALFA001234')
  })

  it('canonicalizarPatrimonio recusa 7 dígitos significativos, e colapsa o zero à esquerda antes de contar', () => {
    expect(canonicalizarPatrimonio('ALFA1234567', F6())).toBeNull()
    expect(canonicalizarPatrimonio('ALFA0123456', F6())).toBe('ALFA123456')
  })

  it('patrimonioCanonicoRe(f6) casa só prefixo + exatamente 6 dígitos', () => {
    const re = patrimonioCanonicoRe(F6())
    expect(re.test('ALFA123456')).toBe(true)
    expect(re.test('ALFA1234567')).toBe(false)
    expect(re.test('ALFA12345')).toBe(false)
  })

  it('expandirFaixa expande com 6 dígitos e recusa um extremo de 7', () => {
    expect(expandirFaixa('ALFA1', 'ALFA3', F6()).itens).toEqual(['ALFA000001', 'ALFA000002', 'ALFA000003'])
    expect(expandirFaixa('ALFA1', 'ALFA1234567', F6()).erro).toMatch(/final/i)
    expect(expandirFaixa('ALFA1234567', 'ALFA1234568', F6()).erro).toMatch(/inicial/i)
  })

  it('parsearLista aceita a linha de 6, recusa a de 7 e diz o exemplo da Alfa', () => {
    const boa = parsearLista('ALFA123456,ST1', F6())
    expect(boa.erros).toEqual([])
    expect(boa.itens).toEqual([{ patrimonio: 'ALFA123456', service_tag: 'ST1', linha: 1 }])
    const ruim = parsearLista('ALFA1234567,ST1', F6())
    expect(ruim.itens).toEqual([])
    expect(ruim.erros).toHaveLength(1)
    expect(ruim.erros[0].msg).toContain('(ex.: ALFA006026)')
  })
})

describe('régua 7 (WAP): o inverso, e as mensagens de hoje', () => {
  it('7 vale e 6 completa com zero', () => {
    expect(canonicalizarPatrimonio('WAP1234567', F7())).toBe('WAP1234567')
    expect(canonicalizarPatrimonio('WAP123456', F7())).toBe('WAP0123456')
    expect(canonicalizarPatrimonio('WAP12345678', F7())).toBeNull()
  })

  it('a regex canônica da régua 7 recusa 6 dígitos crus', () => {
    expect(patrimonioCanonicoRe(F7()).test('WAP0123456')).toBe(true)
    expect(patrimonioCanonicoRe(F7()).test('WAP123456')).toBe(false)
  })

  it('expandirFaixa e parsearLista usam 7', () => {
    expect(expandirFaixa('WAP1', 'WAP2', F7()).itens).toEqual(['WAP0000001', 'WAP0000002'])
    expect(parsearLista('WAP1234567,ST1', F7()).itens).toHaveLength(1)
  })

  it('a mensagem de linha inválida é a de hoje, byte a byte (WAP0006026)', () => {
    const r = parsearLista('lixo', F7())
    expect(r.erros[0].msg).toBe('"lixo" não está no formato de patrimônio (ex.: WAP0006026)')
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// os validators viram fábricas
// ---------------------------------------------------------------------------------------------------------------------

const LOTE = (patrimonio: string) => ({
  itens: [{ patrimonio, service_tag: 'ST1' }],
  categoria: 'notebook',
  marca: 'Marca Fictícia',
  modelo: 'Modelo Fictício',
  filial_id: 1,
  data: '2020-01-01',
})

const DEVOLUCAO = (patrimonio: string) => ({
  ativo_id: '11111111-2222-4333-8444-555555555555',
  data: '2020-01-01',
  substituto: {
    patrimonio,
    service_tag: 'ST1',
    categoria: 'notebook',
    marca: 'Marca Fictícia',
    modelo: 'Modelo Fictício',
    filial_id: 1,
    data: '2020-01-01',
  },
})

describe('schemaCompra(f) — a fábrica do lote de compra', () => {
  it('régua 6: aceita ALFA123456 e recusa ALFA1234567, com o exemplo da Alfa na mensagem', () => {
    const schema = schemaCompra(F6())
    expect(schema.safeParse(LOTE('ALFA123456')).success).toBe(true)
    const r = schema.safeParse(LOTE('ALFA1234567'))
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.message).join('|')).toContain('ex.: ALFA006026')
  })

  it('régua 7: o inverso, e a mensagem de hoje', () => {
    const schema = schemaCompra(F7())
    expect(schema.safeParse(LOTE('WAP1234567')).success).toBe(true)
    const r = schema.safeParse(LOTE('WAP123456'))
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.message).join('|')).toContain('Patrimônio fora do formato canônico (ex.: WAP0006026)')
  })

  it('cada chamada devolve um schema independente (a régua de uma empresa não vaza para outra)', () => {
    const a = schemaCompra(F6())
    const b = schemaCompra(F7())
    expect(a.safeParse(LOTE('ALFA123456')).success).toBe(true)
    expect(b.safeParse(LOTE('ALFA123456')).success).toBe(false)
    expect(a.safeParse(LOTE('ALFA123456')).success).toBe(true)
  })
})

describe('schemaDevolucaoFornecedor(f) — a fábrica da devolução ao fornecedor', () => {
  it('régua 6: o substituto com 6 dígitos passa, com 7 não', () => {
    const schema = schemaDevolucaoFornecedor(F6())
    expect(schema.safeParse(DEVOLUCAO('ALFA123456')).success).toBe(true)
    const r = schema.safeParse(DEVOLUCAO('ALFA1234567'))
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.message).join('|')).toContain('ex.: ALFA006026')
  })

  it('régua 7: o inverso', () => {
    const schema = schemaDevolucaoFornecedor(F7())
    expect(schema.safeParse(DEVOLUCAO('WAP1234567')).success).toBe(true)
    expect(schema.safeParse(DEVOLUCAO('WAP123456')).success).toBe(false)
  })

  it('"sem substituto" (null) continua válido nas duas réguas', () => {
    for (const f of [F6(), F7()]) {
      expect(
        schemaDevolucaoFornecedor(f).safeParse({
          ...DEVOLUCAO('X'),
          substituto: null,
        }).success,
      ).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// A CATRACA ESTÁTICA (pelo compilador TypeScript, como `varredura/literais.ts`)
// ---------------------------------------------------------------------------------------------------------------------

const RAIZ = process.cwd()

function fontesDeSrc(): { arquivo: string; codigo: string }[] {
  const saida: { arquivo: string; codigo: string }[] = []
  const visitar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome)
      if (statSync(caminho).isDirectory()) visitar(caminho)
      else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) {
        saida.push({
          arquivo: relative(RAIZ, caminho).split(sep).join('/'),
          codigo: readFileSync(caminho, 'utf8'),
        })
      }
    }
  }
  visitar(join(RAIZ, 'src'))
  return saida
}
const FONTES = fontesDeSrc()

/** Quantos argumentos cada função EXIGE (o contrato da decisão 10). */
const EXIGEM_FORMATO: Readonly<Record<string, number>> = {
  canonicalizarPatrimonio: 2,
  parsearLista: 2,
  expandirFaixa: 3,
  patrimonioCanonicoRe: 1,
  exemploPatrimonio: 2,
  schemaCompra: 1,
  schemaDevolucaoFornecedor: 1,
}

type Chamada = { nome: string; argumentos: string[]; linha: number }

/** Toda chamada `nome(...)` / `x.nome(...)` de um código, com o texto de cada argumento. */
function chamadasDe(arquivo: string, codigo: string, nomes: readonly string[]): Chamada[] {
  const sf = ts.createSourceFile(arquivo, codigo, ts.ScriptTarget.Latest, true, arquivo.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const achadas: Chamada[] = []
  const visita = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const f = n.expression
      const nome = ts.isIdentifier(f) ? f.text : ts.isPropertyAccessExpression(f) ? f.name.text : null
      if (nome && nomes.includes(nome)) {
        achadas.push({
          nome,
          argumentos: n.arguments.map((a) => a.getText(sf)),
          linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        })
      }
    }
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return achadas
}

/** Os `7` numéricos de um código (literal numérico, pelo compilador). */
function setesNumericos(arquivo: string, codigo: string): number[] {
  const sf = ts.createSourceFile(arquivo, codigo, ts.ScriptTarget.Latest, true, arquivo.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const linhas: number[] = []
  const visita = (n: ts.Node) => {
    if (ts.isNumericLiteral(n) && n.text === '7') linhas.push(sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1)
    ts.forEachChild(n, visita)
  }
  visita(sf)
  return linhas
}

/** Os padrões de "7 dígitos" escritos à mão, no código SEM comentário. */
const SETE_ESCRITO = /padStart\(\s*7\b|\{\s*7\s*\}|\{\s*1\s*,\s*7\s*\}|slice\(\s*-7\b/

describe('a catraca: toda chamada passa a régua', () => {
  it('as funções de patrimônio e as fábricas são chamadas em src/** (a varredura não está cega)', () => {
    const todas = FONTES.flatMap((f) => chamadasDe(f.arquivo, f.codigo, Object.keys(EXIGEM_FORMATO)))
    expect(todas.filter((c) => c.nome === 'canonicalizarPatrimonio').length).toBeGreaterThanOrEqual(8)
    expect(todas.filter((c) => c.nome === 'schemaCompra').length, 'a action de compra chama schemaCompra(formato)').toBeGreaterThanOrEqual(1)
    expect(todas.filter((c) => c.nome === 'schemaDevolucaoFornecedor').length).toBeGreaterThanOrEqual(1)
  })

  it('nenhuma chamada em src/** (fora de teste) deixa de passar o número exigido de argumentos', () => {
    const faltando: string[] = []
    for (const f of FONTES) {
      for (const c of chamadasDe(f.arquivo, f.codigo, Object.keys(EXIGEM_FORMATO))) {
        if (c.argumentos.length < EXIGEM_FORMATO[c.nome]) {
          faltando.push(`${f.arquivo}:${c.linha} ${c.nome}(${c.argumentos.join(', ')}) — exige ${EXIGEM_FORMATO[c.nome]} argumento(s): a régua é da empresa`)
        }
      }
    }
    expect(faltando).toEqual([])
  })

  it('as constantes com a régua cozida (DIGITOS_PATRIMONIO, PATRIMONIO_CANONICAL_RE) deixaram de existir', () => {
    const resto: string[] = []
    for (const f of FONTES) {
      const codigo = semComentarios(f.codigo)
      if (/\bDIGITOS_PATRIMONIO\b/.test(codigo)) resto.push(`${f.arquivo}: DIGITOS_PATRIMONIO (agora é DIGITOS_PATRIMONIO_PADRAO e só o padrão da coluna)`)
      if (/\bPATRIMONIO_CANONICAL_RE\b/.test(codigo))
        resto.push(`${f.arquivo}: PATRIMONIO_CANONICAL_RE (a regex é montada por chamada: patrimonioCanonicoRe(formato))`)
    }
    expect(resto).toEqual([])
  })

  it('nenhum 7 de patrimônio fora de DIGITOS_PATRIMONIO_PADRAO: patrimonio.ts tem UM literal 7 (a constante) e nenhum padStart(7)/{7}/{1,7} existe em src/**', () => {
    const patrimonio = FONTES.find((f) => f.arquivo === 'src/lib/patrimonio.ts')!
    const sete = setesNumericos(patrimonio.arquivo, patrimonio.codigo)
    expect(sete, 'patrimonio.ts: o único `7` numérico é o de DIGITOS_PATRIMONIO_PADRAO').toHaveLength(1)
    expect(semComentarios(patrimonio.codigo)).toMatch(/DIGITOS_PATRIMONIO_PADRAO\s*=\s*7\b/)

    const soltos: string[] = []
    for (const f of FONTES) {
      semComentarios(f.codigo)
        .split('\n')
        .forEach((l, i) => {
          if (SETE_ESCRITO.test(l)) soltos.push(`${f.arquivo}:${i + 1} ${l.trim()}`)
        })
    }
    expect(soltos).toEqual([])
  })

  it('a régua nunca é lida de FormData, searchParams, params ou do corpo do pedido: o 1º argumento de formatoPatrimonio é da linha da empresa', () => {
    const suspeitos: string[] = []
    let total = 0
    for (const f of FONTES) {
      if (f.arquivo === 'src/lib/patrimonio.ts') continue
      for (const c of chamadasDe(f.arquivo, f.codigo, ['formatoPatrimonio'])) {
        total++
        const digitos = c.argumentos[0] ?? ''
        if (/formData|FormData|searchParams|params|\.get\(|body|input|request|req\b/.test(digitos)) {
          suspeitos.push(`${f.arquivo}:${c.linha} formatoPatrimonio(${digitos}) — a régua vem de entrada do usuário`)
        } else if (!/patrimonio_?[dD]igitos|DIGITOS_PATRIMONIO_PADRAO/.test(digitos)) {
          suspeitos.push(
            `${f.arquivo}:${c.linha} formatoPatrimonio(${digitos}) — a régua tem de vir de patrimonioDigitos/patrimonio_digitos (a linha da empresa) ou do padrão`,
          )
        }
      }
    }
    expect(total, 'nenhum chamador monta o formato: a régua da empresa não chega a lugar nenhum').toBeGreaterThanOrEqual(3)
    expect(suspeitos).toEqual([])
  })

  describe('o varredor acusa (sintético, em memória)', () => {
    const nomes = Object.keys(EXIGEM_FORMATO)

    it('chamada sem o formato é vista com o número de argumentos', () => {
      const c = chamadasDe(
        'x.ts',
        "const a = canonicalizarPatrimonio('WAP1')\nconst b = canonicalizarPatrimonio('WAP1', f)\nconst d = x.expandirFaixa('a', 'b')",
        nomes,
      )
      expect(c.map((x) => [x.nome, x.argumentos.length])).toEqual([
        ['canonicalizarPatrimonio', 1],
        ['canonicalizarPatrimonio', 2],
        ['expandirFaixa', 2],
      ])
    })

    it('a régua lida do formulário é vista', () => {
      const c = chamadasDe('x.ts', "const f = formatoPatrimonio(Number(formData.get('digitos')), sigla)", ['formatoPatrimonio'])
      expect(c).toHaveLength(1)
      expect(c[0].argumentos[0]).toMatch(/formData/)
    })

    it('o 7 solto é visto (padStart, quantificador de regex), e o comentário não conta', () => {
      expect(setesNumericos('x.ts', "const a = s.padStart(7, '0')\nconst n = 70\nconst b = 7")).toEqual([1, 3])
      expect(SETE_ESCRITO.test(semComentarios('const re = /^\\d{7}$/'))).toBe(true)
      expect(SETE_ESCRITO.test(semComentarios("// aqui vai padStart(7, '0')\nconst x = 1"))).toBe(false)
    })
  })
})
