import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

import { PARES_PROIBIDOS, conferirTinta } from '@/lib/layout/regra-de-tinta'
import { semComentarios } from '@/lib/layout/texto-fonte'

// A MOLDURA × A LÍNGUA FUNCIONAL (F70B · PLAN-F70B decisão 5 e §2.2).
//
// NASCE VERMELHA: os tokens `--marca-acento`/`--marca-acento-texto` ainda não existem no `globals.css`, e os seis arquivos da
// moldura ainda usam `brand-amarelo`.
//
// A regra (escrita antes da tabela, §2.2): a cor da EMPRESA só chega à MOLDURA — o cromo escuro e o chip/avatar/CTA que moram
// nele: o topo (`app-header`), o menu do usuário (`user-menu`), a barra de progresso (`progresso-navegacao`), o cabeçalho e a
// navegação da porta (`viewer-header`, `viewer-nav`) e o chip da `Marca` (`marca`). Seis arquivos, NOVE usos, os da tabela:
//
//   marca.tsx                 1   o chip: fundo + texto (uma linha)
//   app-header.tsx            2   o anel de foco da marca; o CTA "Nova movimentação" (fundo + texto + hover /90, uma linha)
//   user-menu.tsx             2   o anel de foco do avatar; o avatar (fundo + iniciais)
//   progresso-navegacao.tsx   2   a barra de 3 px; o brilho dela
//   viewer-header.tsx         1   o anel de foco da marca na porta
//   viewer-nav.tsx            1   o anel de foco das abas da porta
//
// Um "uso" é uma LINHA de código (sem comentário) que contém `marca-acento` — a mesma contagem do PLAN (37 linhas de
// `brand-amarelo`, 9 delas na moldura). O resto do app fica no `--brand-amarelo` (a casa e o dado: a série "Saídas" do
// gráfico é dado, e o sentido dela não pode mudar entre empresas). E a LÍNGUA FUNCIONAL — o selo (as nove famílias da F40), o
// âmbar de pendência (`--warning`), o vermelho destrutivo (`--destructive`) e as séries de gráfico (`--chart-*`) — NUNCA deriva
// da marca: a empresa que escolhe um acento vermelho não pode fazer "destrutivo" e "ativo" parecerem a mesma coisa.
//
// A regra de tinta (F61, `lib/layout/regra-de-tinta.ts`) ganha o par novo: sobre `bg-marca-acento` o texto é
// `text-marca-acento-texto` — nunca o `text-brand-amarelo-texto` (preto fixo) nem `text-black`/`text-white` crus, porque a cor
// da empresa pode pedir texto branco.

const RAIZ = process.cwd()

/** Os seis arquivos da moldura e quantas LINHAS de `marca-acento` cada um tem (o PLAN-F70B §2.2, linhas 1–9). */
const MOLDURA: Readonly<Record<string, number>> = {
  'src/components/layout/marca.tsx': 1,
  'src/components/layout/app-header.tsx': 2,
  'src/components/layout/user-menu.tsx': 2,
  'src/components/layout/progresso-navegacao.tsx': 2,
  'src/components/layout/viewer-header.tsx': 1,
  'src/components/layout/viewer-nav.tsx': 1,
}

/** Arquivos que MENCIONAM o token sem consumi-lo como cor: quem DEFINE a variável e a regra que o nomeia. */
const MENCIONAM_SEM_CONSUMIR: readonly string[] = [
  'src/components/layout/marca-da-empresa.tsx', // escreve `--marca-acento:` no <style>
  'src/lib/layout/regra-de-tinta.ts', // a regra de tinta diz qual token substitui qual
]

function fontes(): { arquivo: string; texto: string }[] {
  const saida: { arquivo: string; texto: string }[] = []
  const visitar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const caminho = join(dir, nome)
      if (statSync(caminho).isDirectory()) visitar(caminho)
      else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) {
        saida.push({
          arquivo: relative(RAIZ, caminho).split(sep).join('/'),
          texto: semComentarios(readFileSync(caminho, 'utf8')),
        })
      }
    }
  }
  visitar(join(RAIZ, 'src'))
  return saida
}

const FONTES = fontes()
const doArquivo = (a: string) => FONTES.find((f) => f.arquivo === a)?.texto ?? ''
const linhasCom = (texto: string, re: RegExp) => texto.split('\n').filter((l) => re.test(l))

const css = readFileSync(join(RAIZ, 'src/app/globals.css'), 'utf8')
const cssSemComentario = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))

/** O corpo de um bloco `seletor { … }` do CSS, pelas chaves. */
function bloco(seletor: string): string {
  const i = cssSemComentario.indexOf(`${seletor} {`)
  expect(i, `${seletor} não achado no globals.css`).toBeGreaterThan(-1)
  const abre = cssSemComentario.indexOf('{', i)
  let prof = 0
  for (let j = abre; j < cssSemComentario.length; j++) {
    if (cssSemComentario[j] === '{') prof++
    else if (cssSemComentario[j] === '}' && --prof === 0) return cssSemComentario.slice(abre + 1, j)
  }
  throw new Error(`${seletor} sem fecho`)
}

describe('os tokens da marca no globals.css', () => {
  it('`:root` define --marca-acento e --marca-acento-texto com os valores de hoje (#eda100 / #000000)', () => {
    const raiz = bloco(':root')
    expect(raiz).toMatch(/--marca-acento:\s*#eda100\s*;/i)
    expect(raiz).toMatch(/--marca-acento-texto:\s*#000000\s*;/i)
  })

  it('o @theme mapeia --color-marca-acento e --color-marca-acento-texto (é o que gera bg-marca-acento / text-marca-acento-texto)', () => {
    const tema = bloco('@theme inline')
    expect(tema).toMatch(/--color-marca-acento:\s*var\(--marca-acento\)\s*;/)
    expect(tema).toMatch(/--color-marca-acento-texto:\s*var\(--marca-acento-texto\)\s*;/)
  })

  it('o `.dark` não os redefine: o cromo não acompanha o tema e a cor da empresa vale igual nos dois', () => {
    const escuro = bloco('.dark')
    expect(escuro).not.toMatch(/--marca-acento/)
  })

  it('--brand-amarelo e --brand-amarelo-texto continuam (a casa e o dado ficam nele)', () => {
    const raiz = bloco(':root')
    expect(raiz).toMatch(/--brand-amarelo:\s*#eda100\s*;/i)
    expect(raiz).toMatch(/--brand-amarelo-texto:\s*#000000\s*;/i)
  })

  it('--chart-2 continua var(--brand-amarelo) nos dois temas: a série "Saídas" é dado e não muda entre empresas', () => {
    expect(bloco(':root')).toMatch(/--chart-2:\s*var\(--brand-amarelo\)\s*;/)
    expect(bloco('.dark')).toMatch(/--chart-2:\s*var\(--brand-amarelo\)\s*;/)
  })
})

describe('a língua funcional nunca deriva da marca', () => {
  it('nenhuma linha do globals.css cita --marca-acento fora das quatro definições (:root e @theme)', () => {
    const linhas = cssSemComentario.split('\n').filter((l) => /marca-acento/.test(l))
    expect(linhas.map((l) => l.trim().replace(/:\s*.*/, '')).sort()).toEqual(
      ['--color-marca-acento', '--color-marca-acento-texto', '--marca-acento', '--marca-acento-texto'].sort(),
    )
  })

  it.each([
    '--warning',
    '--warning-foreground',
    '--destructive',
    '--destructive-foreground',
    '--chart-1',
    '--chart-2',
    '--chart-3',
    '--chart-4',
    '--chart-5',
    '--sucesso',
    '--sucesso-texto',
  ])('%s não é definido a partir de --marca-acento', (token) => {
    for (const corpo of [bloco(':root'), bloco('.dark')]) {
      for (const m of corpo.matchAll(new RegExp(`${token}:\\s*([^;]+);`, 'g'))) expect(m[1]).not.toMatch(/marca-acento/)
    }
  })

  it('nenhum token de selo (as nove famílias da F40: --selo-* e --callout-*) é definido a partir da marca', () => {
    for (const corpo of [bloco(':root'), bloco('.dark')]) {
      for (const m of corpo.matchAll(/(--(?:selo|callout|badge)[\w-]*):\s*([^;]+);/g)) {
        expect(m[2], `${m[1]} deriva da marca`).not.toMatch(/marca-acento/)
      }
    }
  })
})

describe('a moldura: seis arquivos, nove usos (§2.2, linhas 1–9)', () => {
  it('a lista soma nove usos', () => {
    expect(Object.values(MOLDURA).reduce((a, b) => a + b, 0)).toBe(9)
  })

  it.each(Object.entries(MOLDURA))('%s usa marca-acento em exatamente %i linha(s)', (arquivo, usos) => {
    const texto = doArquivo(arquivo)
    expect(texto.length, `${arquivo} não existe`).toBeGreaterThan(0)
    expect(linhasCom(texto, /marca-acento/)).toHaveLength(usos)
  })

  it.each(Object.keys(MOLDURA))('%s não usa mais brand-amarelo', (arquivo) => {
    expect(linhasCom(doArquivo(arquivo), /brand-amarelo/)).toEqual([])
  })

  it('NENHUM outro arquivo de src/** consome marca-acento (o resto fica no --brand-amarelo)', () => {
    const permitidos = new Set([...Object.keys(MOLDURA), ...MENCIONAM_SEM_CONSUMIR])
    const fora = FONTES.filter((f) => /marca-acento/.test(f.texto) && !permitidos.has(f.arquivo)).map((f) => f.arquivo)
    expect(fora).toEqual([])
  })

  it('quem só MENCIONA o token não o usa como classe de cor (a variável definida no <style> e a regra de tinta)', () => {
    const classes = /\b(?:bg|text|ring|border|fill|stroke|shadow|outline)-marca-acento/
    expect(linhasCom(doArquivo('src/components/layout/marca-da-empresa.tsx'), classes)).toEqual([])
  })

  it('o casco das telas sem sessão e a ajuda continuam no amarelo da casa (a moldura é só dos seis)', () => {
    // o login usa a `Marca`, que lê --marca-acento: sem o <style> da empresa, o :root do globals.css (#eda100) é o que vale
    expect(linhasCom(doArquivo('src/components/layout/casco-de-autenticacao.tsx'), /marca-acento/)).toEqual([])
  })
})

describe('a regra de tinta ganha o par da moldura (F61 + F70B)', () => {
  const sintetico = (texto: string) => [{ arquivo: 'src/components/layout/chip-sintetico.tsx', texto }]

  it('a regra tem uma entrada que nomeia text-marca-acento-texto como o token do texto sobre bg-marca-acento', () => {
    expect(PARES_PROIBIDOS.some((p) => p.token.includes('text-marca-acento-texto'))).toBe(true)
  })

  it('o texto fixo da casa sobre o acento da empresa reprova (a empresa pode pedir texto branco)', () => {
    const recusas = conferirTinta(sintetico('<span className="rounded bg-marca-acento px-2 text-brand-amarelo-texto">ALFA</span>'), [])
    expect(recusas).toHaveLength(1)
    expect(recusas[0]).toContain('text-marca-acento-texto')
  })

  it('o par da moldura passa', () => {
    expect(conferirTinta(sintetico('<span className="rounded bg-marca-acento px-2 text-marca-acento-texto">ALFA</span>'), [])).toEqual([])
  })

  it('preto e branco crus sobre o acento da empresa continuam reprovando (a regra de F61)', () => {
    expect(conferirTinta(sintetico('<b className="bg-marca-acento text-black">x</b>'), []).length).toBeGreaterThanOrEqual(1)
    expect(conferirTinta(sintetico('<b className="bg-marca-acento text-white">x</b>'), []).length).toBeGreaterThanOrEqual(1)
  })

  it('o fundo do acento nunca vem sem o texto do par nos três componentes que têm texto sobre ele (chip, CTA, avatar)', () => {
    for (const arquivo of ['src/components/layout/marca.tsx', 'src/components/layout/app-header.tsx', 'src/components/layout/user-menu.tsx']) {
      const trechos = doArquivo(arquivo)
        .split('\n')
        .flatMap((l) => l.split(/['"`{}]/))
        .filter((t) => /(?:^|\s)(?:hover:)?bg-marca-acento(?![\w-])/.test(t))
      expect(trechos.length, `${arquivo}: nenhum fundo bg-marca-acento`).toBeGreaterThanOrEqual(1)
      for (const t of trechos) expect(t, `${arquivo}: bg-marca-acento sem text-marca-acento-texto`).toMatch(/text-marca-acento-texto/)
    }
  })
})
