import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { claudeAninhados } from './aninhados'

// A TRAVA DOS DOCUMENTOS VIVOS (F71 · PLAN-F71 decisão 11, 09/12/2026).
//
// NENHUM documento vivo descreve o sistema com uma frase REVOGADA. "Vivo" não é opinião: a lista sai do índice
// (`docs/README.md`, a fonte única) — a tabela "Documentos vivos" (o arquivo inteiro é varrido) e a tabela "Decisões de
// arquitetura" (os ADRs: só o CABEÇALHO de status, até o primeiro `## `, porque o corpo de um ADR é o contexto da data,
// por natureza) —, mais o `CLAUDE.md` da raiz e os `CLAUDE.md` aninhados (do disco).
//
// A CITAÇÃO HISTÓRICA (a frase dentro de uma emenda datada, a negação "saiu na F…") passa por UM mecanismo só: a exceção
// CONTADA por arquivo e frase, com motivo (`CITACOES`, o molde de `PERMANENTES` de `sem-sigla.test.ts`). O número é EXATO:
// uma ocorrência a mais reprova como descrição nova; uma a menos, como entrada morta — a lista só encolhe. Não há marcador
// de linha: um marcador é de graça e marcaria como "histórica" a descrição de hoje sem ninguém revisar (PLAN-F71 decisão 11).
//
// A busca é NORMALIZADA (sem acento, sem caixa, sem crase/asterisco, espaços e quebras de linha colapsados): a formatação
// não reprova nem deixa passar, e a frase partida em duas linhas casa.
//
// Para a F72 (feito em 10/12/2026): as frases que ela revogou entraram em `REVOGADAS`, com o porquê e as migrations `0249`–`0253`.

const RAIZ = process.cwd()

/** Uma frase que descrevia o sistema de antes e hoje é FALSA como descrição. */
type Revogada = { readonly frase: string; readonly porque: string; readonly revogadaPor: string }

export const REVOGADAS: readonly Revogada[] = [
  { frase: 'nivel unico', porque: 'há cargos desde a F21', revogadaPor: '0061–0070 (F21)' },
  { frase: 'sem papeis', porque: 'há cargos desde a F21', revogadaPor: '0061–0070 (F21)' },
  {
    frase: 'using (true)',
    porque: 'as policies de escrita filtram o cargo (F21) e as de leitura, a empresa (F66)',
    revogadaPor: '0063 (F21), 0175–0179 (F66)',
  },
  { frase: 'todo logado ativo le tudo', porque: 'o membro lê a SUA empresa', revogadaPor: '0175–0179 (F66), 0185 (F67)' },
  { frase: 'todo logado le tudo', porque: 'o membro lê a SUA empresa', revogadaPor: '0175–0179 (F66), 0185 (F67)' },
  {
    frase: 'dev ⊃ admin',
    porque: 'dev não é cargo de empresa: é a navegação da plataforma, fora de membros',
    revogadaPor: '0224–0230 (F69B), 0228',
  },
  { frase: 'e_dev()', porque: 'a função saiu na contração da F67', revogadaPor: '0193 (F67)' },
  { frase: 'scrypt nativo', porque: 'a senha da porta pública é bcrypt dentro do banco', revogadaPor: '0208–0212 (F68)' },
  { frase: 'crypto.scrypt', porque: 'a senha da porta pública é bcrypt dentro do banco', revogadaPor: '0208–0212 (F68)' },
  { frase: 'nenhum codigo gerado', porque: 'o sistema está em produção desde 15/07/2026', revogadaPor: '0001 em diante' },
  {
    frase: 'dominios-email.ts',
    porque: 'a lista de login é a da empresa (empresa_dominios) e o espelho saiu do repositório',
    revogadaPor: '0218 (F69), 0244 (F70C), F71',
  },
  {
    frase: '5 filiais',
    porque: 'a filial é da empresa (o universo não é a WAP) e a WAP tem 6',
    revogadaPor: '0152 (F62); medição de 09/12/2026',
  },
  {
    frase: 'cinco filiais',
    porque: 'a filial é da empresa (o universo não é a WAP) e a WAP tem 6',
    revogadaPor: '0152 (F62); medição de 09/12/2026',
  },
  // F72 (PLAN-F72 decisão 10, 10/12/2026): o que a revogação do piso de leitura tornou falso. NÃO entram `piso de leitura` (é o
  // nome da fase e continua em frases verdadeiras) nem `papel_atual() is not null` (continua viva como guarda de função).
  {
    frase: 'em and com o piso',
    porque: 'a leitura das 19 policies é só o recorte da empresa: o piso saiu do AND (o recorte já implica o mesmo filtro)',
    revogadaPor: '0249–0253 (F72)',
  },
  {
    frase: 'em conjuncao com o piso',
    porque: 'a leitura das 19 policies é só o recorte da empresa: não há mais conjunção com o piso',
    revogadaPor: '0249–0253 (F72)',
  },
  {
    frase: '13 + 1',
    porque: 'a contagem das policies com o piso (13 de public + 1 do bucket termos) é história: o bucket lê pela linha desde a F67B e as 19 de public leem só pelo recorte',
    revogadaPor: '0198 (F67B), 0249–0253 (F72)',
  },
  {
    frase: '19 policies de select',
    porque: 'o número da leitura PELO PISO: as 19 policies de leitura agora são o recorte sozinho (diga "as 19 de leitura")',
    revogadaPor: '0249–0253 (F72)',
  },
  // F72B (PLAN-F72B, 10/12/2026): o que a saída dos pisos de CARGO e do cargo sem empresa tornou falso. NÃO entram `e_admin()`,
  // `pode_escrever()` nem `papel_atual()` sozinhas: têm dezenas de citações datadas legítimas (o censo de frases vivas).
  {
    frase: 'pisos de cargo',
    porque: 'as 24 policies de escrita e de /admin decidem só pelo conjunto do cargo: os pisos (e_admin, pode_escrever) saíram do AND e as três funções do cargo sem empresa saíram do banco',
    revogadaPor: '0254–0258 (F72B)',
  },
  {
    frase: '24 pisos',
    porque: 'a contagem dos pisos de cargo nas policies é história: as 24 policies decidem só pelo conjunto e não há mais piso a contar',
    revogadaPor: '0254–0258 (F72B)',
  },
]

/** Uma citação histórica, CONTADA: o arquivo, a frase revogada, quantas vezes ela aparece ali, e por quê. */
type Citacao = { readonly arquivo: string; readonly frase: string; readonly n: number; readonly motivo: string }

export const CITACOES: readonly Citacao[] = [
  { arquivo: 'docs/ESPECIFICACAO.md', frase: 'nivel unico', n: 1, motivo: '§13, pergunta 2: a resposta datada de 09/07/2026, marcada "Resposta SUPERADA (F68)" na mesma linha' },
  { arquivo: 'docs/ESPECIFICACAO.md', frase: '5 filiais', n: 1, motivo: '§10.1, bloco Histórico (09/07/2026): o seed fictício de antes do go-live' },
  { arquivo: 'docs/PLANEJAMENTO.md', frase: '5 filiais', n: 1, motivo: 'bloco Histórico da estratégia de dados de julho/2026: o seed fictício de F1–F3' },
  { arquivo: 'docs/ARQUITETURA.md', frase: 'nivel unico', n: 1, motivo: 'nota "Reescrito em 22/09/2026" no topo do §4: o modelo de antes da F21, dito como anterior' },
  { arquivo: 'docs/ARQUITETURA.md', frase: 'using (true)', n: 1, motivo: 'a mesma nota de 22/09/2026 do §4: as policies do modelo de antes da F21' },
  { arquivo: 'docs/RUNBOOK-BANCO.md', frase: 'using (true)', n: 3, motivo: 'Anexo A (30/07/2026): a 0063 e a 0070 contadas no passado, e o rollback daquela data' },
  { arquivo: 'docs/RUNBOOK-BANCO.md', frase: 'todo logado le tudo', n: 1, motivo: 'Anexo A, a emenda da 0070 que cita entre aspas a invariante antiga ao revogá-la' },
  { arquivo: 'docs/RUNBOOK-BANCO.md', frase: 'e_dev()', n: 1, motivo: 'Anexo F67 (13/11/2026): o passo da contração 0193 que derruba a função' },
  { arquivo: 'docs/RUNBOOK-BANCO.md', frase: 'dominios-email.ts', n: 1, motivo: 'Anexo F69 (01/12/2026), receita (a): o registro do que valia na F69, marcado superado' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'nivel unico', n: 4, motivo: 'a linha de baseline dos advisors de julho (2×, com "deixou de valer"), o enunciado anterior da R-ACC-02 citado na emenda F21 e a nota A6 da auditoria de 24/07' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'using (true)', n: 1, motivo: 'R-ACC-32 (emenda F48): a substituição dos using (true) pelas migrations 0059→0107, no passado' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'todo logado le tudo', n: 1, motivo: 'emenda F21 (30/07/2026), que cita a invariante que ela revogou' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'e_dev()', n: 3, motivo: 'R-ACC-32 (emenda F48, datada), a nota da F66B (12/11/2026) sobre o que a F67 faria e a R-ACC-125, que diz que a função não existe mais' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'dominios-email.ts', n: 4, motivo: 'emendas F69 (R-ACC-163 e a nota da legada) e F70C (R-ACC-210, 2×): o espelho no estado de cada data; a emenda F71 (R-ACC-219) registra que ele saiu' },
  { arquivo: 'docs/prompts/README.md', frase: 'nivel unico', n: 1, motivo: 'linha da F21 (29/07/2026): "o fim do nível único", o que a fase encerrou' },
  { arquivo: 'docs/prompts/README.md', frase: 'dev ⊃ admin', n: 1, motivo: 'linha da F22 (30/07/2026): a hierarquia do quarto cargo como foi entregue' },
  { arquivo: 'docs/prompts/README.md', frase: 'e_dev()', n: 1, motivo: 'linha da F67 (13/11/2026): "e_dev() sai"' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'em and com o piso', n: 1, motivo: 'a abertura da emenda F66 (24/09/2026): "em AND com o piso de hoje, que fica por extenso", o que valia na data; a emenda F72 registra que o piso saiu' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'em conjuncao com o piso', n: 1, motivo: 'o título da emenda F66 (24/09/2026), o nome da fase como foi entregue; a emenda F72 (R-ACC-223) registra que a conjunção acabou' },
  { arquivo: 'docs/prompts/README.md', frase: 'em conjuncao com o piso', n: 1, motivo: 'linha da F66 (24/09/2026): "em conjunção com o piso (intacto)", a fase concluída como foi entregue' },
  // F72B (10/12/2026): onde a frase aparece depois dela, só como história datada ou como o NOME da fase (nunca descrevendo o banco de hoje).
  { arquivo: 'docs/ARQUITETURA.md', frase: 'pisos de cargo', n: 2, motivo: 'a emenda F72B do §4 (10/12/2026): o título "os pisos de cargo saem" e a frase "os 24 pisos de CARGO" da F72, citada como história que a emenda corrige' },
  { arquivo: 'docs/ARQUITETURA.md', frase: '24 pisos', n: 1, motivo: 'a mesma emenda F72B do §4: a frase "os 24 pisos de CARGO", escrita na F72, dita como história' },
  { arquivo: 'docs/RUNBOOK-BANCO.md', frase: 'pisos de cargo', n: 2, motivo: 'Anexo F72 (10/12/2026), nota de escopo: "os pisos de CARGO" como estavam na data; e o título do Anexo F72B, o nome da fase' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: 'pisos de cargo', n: 4, motivo: 'a nota de escopo da emenda F72 (2×, 10/12/2026: o que a F72 deixou para a F72B) e a emenda F72B (o título e a abertura, o nome da fase e o que ela revoga)' },
  { arquivo: 'docs/MATRIZ-REGRAS.md', frase: '24 pisos', n: 2, motivo: 'a nota de escopo da emenda F72 (10/12/2026) e a ponte da emenda F72B: "os 24 pisos saíram", no passado' },
  { arquivo: 'docs/prompts/README.md', frase: 'pisos de cargo', n: 2, motivo: 'linhas da F72 ("Os 24 pisos de cargo ficam na ficha F72B") e da F72B (o nome da fase), concluídas como foram entregues' },
  { arquivo: 'docs/prompts/README.md', frase: '24 pisos', n: 1, motivo: 'linha da F72 (10/12/2026): "Os 24 pisos de cargo ficam na ficha F72B", o que a F72 deixou para depois' },
]

// ---------------------------------------------------------------------------------------------------------------------
// A normalização e a contagem
// ---------------------------------------------------------------------------------------------------------------------

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Quantas vezes a frase (já normalizada) aparece no texto normalizado, como trecho inteiro (sem colar em letra/dígito). */
export function contar(textoNormalizado: string, frase: string): number {
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapar(normalizar(frase))}(?![\\p{L}\\p{N}_])`, 'gu')
  return (textoNormalizado.match(re) ?? []).length
}

// ---------------------------------------------------------------------------------------------------------------------
// A lista de vivos: do índice e do disco
// ---------------------------------------------------------------------------------------------------------------------

/** Os links `.md` da seção `## <titulo>` do índice (até o próximo `## `), como caminhos a partir da raiz. */
export function linksDaSecao(indice: string, titulo: string): string[] {
  const linhas = indice.split(/\r?\n/)
  const i = linhas.findIndex((l) => l.trim() === `## ${titulo}`)
  if (i < 0) return []
  const fim = linhas.findIndex((l, j) => j > i && l.startsWith('## '))
  const corpo = linhas.slice(i + 1, fim < 0 ? undefined : fim).join('\n')
  const achados = new Set<string>()
  for (const m of corpo.matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
    const alvo = m[1]
    achados.add(alvo.startsWith('../') ? alvo.slice(3) : `docs/${alvo}`)
  }
  return [...achados]
}

/** O cabeçalho de um ADR: do início até o primeiro `## ` (o status e o contexto curto). */
export function cabecalho(texto: string): string {
  const i = texto.search(/^## /m)
  return i < 0 ? texto : texto.slice(0, i)
}

type Vivo = { readonly arquivo: string; readonly trecho: 'inteiro' | 'cabecalho' }

/** Os vivos que o índice da F71 declara (`docs/README.md`, "Documentos vivos"): o mínimo que a varredura cobre. */
const VIVOS_MINIMOS = [
  'docs/ESPECIFICACAO.md',
  'docs/PLANEJAMENTO.md',
  'docs/ARQUITETURA.md',
  'docs/ONBOARDING.md',
  'docs/RUNBOOK-BANCO.md',
  'docs/RUNBOOK-ALARME.md',
  'docs/INVENTARIO-CREDENCIAIS.md',
  'docs/MATRIZ-REGRAS.md',
  'docs/prompts/README.md',
] as const
/** Os ADRs, vivos só no cabeçalho de status ("Decisões de arquitetura"). */
const ADRS_MINIMOS = ['docs/ADR-001-rls-por-filial.md', 'docs/ADR-002-papeis-e-permissoes.md', 'docs/ADR-003-metodo-de-migration.md'] as const

function vivos(): Vivo[] {
  const indice = readFileSync(join(RAIZ, 'docs/README.md'), 'utf8')
  const inteiros = linksDaSecao(indice, 'Documentos vivos')
  const adrs = linksDaSecao(indice, 'Decisões de arquitetura')
  const lista: Vivo[] = [
    ...inteiros.map((arquivo) => ({ arquivo, trecho: 'inteiro' as const })),
    ...adrs.filter((a) => !inteiros.includes(a)).map((arquivo) => ({ arquivo, trecho: 'cabecalho' as const })),
    { arquivo: 'CLAUDE.md', trecho: 'inteiro' },
    ...claudeAninhados().map((arquivo) => ({ arquivo, trecho: 'inteiro' as const })),
  ]
  return lista
}

type Achado = { readonly arquivo: string; readonly frase: string; readonly n: number }

function censo(lista: readonly Vivo[]): Achado[] {
  const achados: Achado[] = []
  for (const { arquivo, trecho } of lista) {
    const bruto = readFileSync(join(RAIZ, arquivo), 'utf8')
    const texto = normalizar(trecho === 'cabecalho' ? cabecalho(bruto) : bruto)
    for (const { frase } of REVOGADAS) {
      const n = contar(texto, frase)
      if (n > 0) achados.push({ arquivo, frase, n })
    }
  }
  return achados
}

describe('docs-vivos: nenhum documento vivo descreve o sistema com uma frase revogada (F71 · decisão 11)', () => {
  it('a lista de vivos sai do índice e do disco, e não está vazia (guarda do próprio teste)', () => {
    const lista = vivos()
    const nomes = lista.map((v) => v.arquivo)
    // O conjunto mínimo é FIXO (achado da revisão adversarial): tirar uma linha da tabela do índice não pode tirar o
    // documento da varredura sem que este teste mude junto. A ata (`DECISOES.md`) é append-only e fica FORA de propósito.
    for (const arquivo of VIVOS_MINIMOS) expect(nomes, `${arquivo} saiu da lista de vivos`).toContain(arquivo)
    for (const adr of ADRS_MINIMOS) {
      expect(lista.find((v) => v.arquivo === adr)?.trecho, `${adr} varrido só no cabeçalho`).toBe('cabecalho')
    }
    expect(nomes).not.toContain('docs/DECISOES.md')
    expect(nomes).toContain('CLAUDE.md')
    expect(claudeAninhados().length).toBeGreaterThanOrEqual(15)
    for (const v of lista) expect(existsSync(join(RAIZ, v.arquivo)), `${v.arquivo} (citado como vivo) existe`).toBe(true)
  })

  it('cada frase revogada tem o porquê e a migration que a revogou', () => {
    for (const r of REVOGADAS) {
      expect(r.porque.length, r.frase).toBeGreaterThan(10)
      expect(r.revogadaPor.length, r.frase).toBeGreaterThan(3)
      expect(normalizar(r.frase), 'a frase já vem normalizada').toBe(r.frase)
    }
  })

  it('só as citações CONTADAS casam: qualquer outra ocorrência é descrição com frase revogada', () => {
    const fora = censo(vivos()).filter(
      (a) => !CITACOES.some((c) => c.arquivo === a.arquivo && c.frase === a.frase && c.n === a.n),
    )
    const relatorio = fora
      .map((a) => {
        const c = CITACOES.find((x) => x.arquivo === a.arquivo && x.frase === a.frase)
        return `  ${a.arquivo} — "${a.frase}" ×${a.n}${c ? ` (a exceção declara ${c.n})` : ''}`
      })
      .join('\n')
    expect(fora, `${fora.length} ocorrência(s) de frase revogada fora das citações contadas:\n${relatorio}`).toEqual([])
  })

  it('a lista de citações é EXATA: nenhuma entrada morta, nenhuma sem motivo, nenhuma fora dos vivos', () => {
    const lista = vivos()
    const achados = censo(lista)
    for (const c of CITACOES) {
      expect(c.motivo.length, `${c.arquivo} — "${c.frase}": motivo`).toBeGreaterThan(10)
      expect(lista.some((v) => v.arquivo === c.arquivo), `${c.arquivo} é vivo`).toBe(true)
      expect(REVOGADAS.some((r) => r.frase === c.frase), `"${c.frase}" é revogada`).toBe(true)
      const real = achados.find((a) => a.arquivo === c.arquivo && a.frase === c.frase)?.n ?? 0
      expect(real, `${c.arquivo} — "${c.frase}": ocorrências reais × declaradas`).toBe(c.n)
    }
  })

  describe('a normalização e a contagem, em memória', () => {
    it.each([
      ['acento e caixa', 'O sistema tem NÍVEL ÚNICO.', 'nivel unico', 1],
      ['crase e negrito', '**Todo logado ATIVO lê tudo**', 'todo logado ativo le tudo', 1],
      ['a frase partida em duas linhas', 'todo logado\n   ativo lê tudo', 'todo logado ativo le tudo', 1],
      ['a função entre crases', '`e_dev()` = só dev', 'e_dev()', 1],
      ['15 filiais não é 5 filiais', 'as 15 filiais', '5 filiais', 0],
      ['e_dev_na() não é e_dev()', 'e_dev_na(p)', 'e_dev()', 0],
      ['o caminho inteiro', 'src/lib/auth/dominios-email.ts', 'dominios-email.ts', 1],
    ])('%s', (_nome, texto, frase, esperado) => {
      expect(contar(normalizar(texto), frase)).toBe(esperado)
    })

    it('a seção do índice dá os links .md dela, e só dela', () => {
      const indice = '## Documentos vivos\n| [`A.md`](A.md) | x |\n| [`../CLAUDE.md`](../CLAUDE.md) |\n## Outra\n[`B.md`](B.md)\n'
      expect(linksDaSecao(indice, 'Documentos vivos').sort()).toEqual(['CLAUDE.md', 'docs/A.md'])
    })

    it('o cabeçalho de um ADR para no primeiro ##', () => {
      expect(cabecalho('# ADR\n**Status:** x\n## 1. Corpo\nnível único')).not.toContain('nível único')
    })
  })
})
