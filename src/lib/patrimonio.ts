// Utilidades de patrimônio (spec §5). Formato canônico = PREFIXO (2–4 letras) +
// N dígitos com zeros à esquerda, N = a RÉGUA da empresa (a WAP: 7 — WAP4491 →
// WAP0004491). Puras — servem no cliente (preview do lote de compra) e no servidor
// (validação).
//
// F70B (PLAN-F70B decisão 10) — A RÉGUA É DA EMPRESA. Até a F70 o 7 estava cozido
// aqui (`DIGITOS_PATRIMONIO`, `PATRIMONIO_CANONICAL_RE`, os `padStart(7)`); agora é
// a coluna `empresas.patrimonio_digitos` (1–12, default 7), lida pelo contexto da
// sessão. Toda função recebe um `FormatoPatrimonio` OBRIGATÓRIO, sem padrão:
// esquecer a régua não pode "funcionar com 7" em silêncio (a empresa de 6 dígitos
// teria o patrimônio dela recusado, ou o de 7 aceito). O formato só nasce em
// `formatoPatrimonio(digitos, sigla)`, que confere o inteiro; as regex são montadas
// por chamada a partir dele. A catraca: `patrimonio-regua.test.ts` (toda chamada
// passa a régua; nenhum 7 solto; a régua nunca vem de entrada do usuário).

// F56 · Frente B (Decisão 5, fato 18) — as PARTES compartilhadas do formato,
// numa fonte só: até a F56 o literal `[A-Z]{2,4}` estava hardcoded QUATRO vezes
// (aqui embaixo, em `canonicalizarPatrimonio` e duas vezes em `expandirFaixa`) —
// mais uma quinta vez, com a divergência deliberada de 1-N dígitos, em
// `patrimonioEmbutidoRe` (`src/lib/import/deparas.ts`). As regex abaixo DERIVAM
// do prefixo e da régua do formato por `new RegExp(...)`; a de deparas.ts importa
// `PREFIXO_PATRIMONIO_FONTE` (e a régua do formato, para o teto do `{1,…}`) —
// nunca reescreve o literal. `patrimonio-sql.test.ts` prova a derivação e prova
// (Decisão 5) que nenhum corpo SQL vigente reimplementa o formato.
export const PREFIXO_PATRIMONIO_FONTE = '[A-Z]{2,4}'

/** O padrão da régua: espelha o default de `empresas.patrimonio_digitos` (0152). Só o PADRÃO — a régua é da empresa. */
export const DIGITOS_PATRIMONIO_PADRAO = 7

const PREFIXO_EXEMPLO_RE = new RegExp(`^${PREFIXO_PATRIMONIO_FONTE}$`)

declare const MARCA_FORMATO: unique symbol

/** A régua de UMA empresa (quantos dígitos) e o prefixo das mensagens. Nasce só em `formatoPatrimonio`. */
export type FormatoPatrimonio = {
  readonly digitos: number
  readonly prefixoExemplo: string
  readonly [MARCA_FORMATO]: true
}

/**
 * O formato de uma empresa: a régua (`patrimonio_digitos` da LINHA dela — inteiro de 1 a 12, conferido aqui; fora disso
 * LANÇA) e o prefixo de exemplo das mensagens — a sigla, quando ela tem a forma de prefixo (2–4 letras maiúsculas); senão
 * o neutro `AB` (F56). Divergência declarada (PLAN-F70B decisão 10): a ordem pedia "o primeiro prefixo da empresa", mas
 * `import_prefixos_patrimonio` não tem ordem — o primeiro da WAP seria `LEA` e toda mensagem dela mudaria.
 */
export function formatoPatrimonio(digitos: number, sigla: string): FormatoPatrimonio {
  if (!Number.isInteger(digitos) || digitos < 1 || digitos > 12) {
    throw new Error(`formatoPatrimonio: régua fora de 1–12 (${digitos})`)
  }
  const prefixoExemplo = PREFIXO_EXEMPLO_RE.test(sigla) ? sigla : 'AB'
  return { digitos, prefixoExemplo } as FormatoPatrimonio
}

/** Um patrimônio de EXEMPLO no formato da empresa: o prefixo de exemplo + `n` com zeros até a régua (WAP, 6026 → WAP0006026). */
export function exemploPatrimonio(f: FormatoPatrimonio, n: number): string {
  return `${f.prefixoExemplo}${String(n).padStart(f.digitos, '0')}`
}

/** A regex do patrimônio CANÔNICO da empresa: prefixo + exatamente a régua de dígitos. Montada por chamada. */
export function patrimonioCanonicoRe(f: FormatoPatrimonio): RegExp {
  return new RegExp(`^${PREFIXO_PATRIMONIO_FONTE}\\d{${f.digitos}}$`)
}

// Máximo de unidades por lote de compra (guarda anti-abuso na faixa).
export const MAX_LOTE_COMPRA = 200

const CANONICALIZAR_RE = new RegExp(`^(${PREFIXO_PATRIMONIO_FONTE})(\\d+)$`)

// Normaliza para o formato canônico; null se não reconhecer prefixo+dígitos.
// `\d+` fica LIVRE de propósito (não a régua fixa): o teto de dígitos
// SIGNIFICATIVOS (a régua) é conferido abaixo, em código, DEPOIS de colapsar os
// zeros à esquerda — unificar para a régua fixa quebraria entradas como
// "WAP0000001" (10 dígitos crus, 1 significativo, na régua 7).
export function canonicalizarPatrimonio(raw: string, f: FormatoPatrimonio): string | null {
  const t = raw.trim().toUpperCase().replace(/[\s-]/g, '')
  const m = t.match(CANONICALIZAR_RE)
  if (!m) return null
  const prefixo = m[1]
  const significativos = m[2].replace(/^0+/, '') || '0'
  if (significativos.length > f.digitos) return null
  return `${prefixo}${significativos.padStart(f.digitos, '0')}`
}

// `linha` = número da linha ORIGINAL do texto colado (1-based). Linhas em branco
// ou inválidas não deslocam a numeração — a linha 3 do textarea é sempre 3.
export type ItemPatrimonio = { patrimonio: string; service_tag?: string; linha?: number }
export type ErroLinha = { linha: number; texto: string; msg: string }

// Separadores aceitos entre patrimônio e service tag: vírgula, ponto e vírgula e
// TAB (A1 — colar duas colunas direto do Excel gera TAB).
const SEPARADOR_LISTA = /[,;\t]/

// Lista colada: um patrimônio por linha + a service tag após o separador. F15/C1: a
// service tag é OBRIGATÓRIA no cadastro manual — cada linha precisa de patrimônio E
// service tag; a linha sem tag vira ErroLinha (o form barra o envio e aponta a linha).
export function parsearLista(texto: string, f: FormatoPatrimonio): {
  itens: ItemPatrimonio[]
  erros: ErroLinha[]
} {
  const itens: ItemPatrimonio[] = []
  const erros: ErroLinha[] = []
  texto.split('\n').forEach((bruto, i) => {
    const linha = i + 1
    // Normaliza: tira espaços e separadores vazios sobrando nas pontas
    // (`WAP0001234⇥` colado do Excel não é "2 colunas", é 1).
    const t = bruto.replace(/^[\s,;]+/, '').replace(/[\s,;]+$/, '')
    if (!t) return

    const campos = t.split(SEPARADOR_LISTA).map((s) => s.trim()).filter(Boolean)
    if (campos.length > 2) {
      erros.push({
        linha,
        texto: t,
        msg: 'mais de 2 colunas — cole só patrimônio e service tag',
      })
      return
    }

    // Divide no PRIMEIRO separador; o resto (limpo) é a service tag.
    const corte = t.search(SEPARADOR_LISTA)
    const patrimonioBruto = corte === -1 ? t : t.slice(0, corte)
    const patrimonio = canonicalizarPatrimonio(patrimonioBruto, f)
    if (!patrimonio) {
      erros.push({
        linha,
        texto: t,
        msg: `"${t}" não está no formato de patrimônio (ex.: ${exemploPatrimonio(f, 6026)})`,
      })
      return
    }
    const resto =
      corte === -1 ? '' : t.slice(corte + 1).replace(/^[\s,;]+/, '').trim()
    const service_tag = resto ? resto : undefined
    // F15/C1 — service tag obrigatória: linha só com patrimônio é recusada.
    if (!service_tag) {
      erros.push({
        linha,
        texto: t,
        msg: `${patrimonio} sem service tag — informe a service tag após a vírgula (obrigatória).`,
      })
      return
    }
    itens.push({ patrimonio, service_tag, linha })
  })
  return { itens, erros }
}

// A3 — duplicidade DENTRO da lista colada (mesma chave §5 = patrimônio + service
// tag). Pura: o form usa para marcar os chips e barrar o envio; o servidor
// (`actions/compras.ts`) continua sendo o juiz final.
export type DuplicataLista = {
  chave: string
  patrimonio: string
  service_tag?: string
  linhas: number[]
}

export function duplicatasDaLista(itens: ItemPatrimonio[]): DuplicataLista[] {
  const porChave = new Map<string, DuplicataLista & { ocorrencias: number }>()
  for (const item of itens) {
    const chave = chavePatrimonio(item.patrimonio, item.service_tag)
    const atual = porChave.get(chave)
    if (atual) {
      atual.ocorrencias += 1
      if (item.linha !== undefined) atual.linhas.push(item.linha)
    } else {
      porChave.set(chave, {
        chave,
        patrimonio: item.patrimonio,
        service_tag: item.service_tag,
        linhas: item.linha !== undefined ? [item.linha] : [],
        ocorrencias: 1,
      })
    }
  }
  return [...porChave.values()]
    .filter((d) => d.ocorrencias > 1)
    .map(({ chave, patrimonio, service_tag, linhas }) => ({
      chave,
      patrimonio,
      service_tag,
      linhas: [...linhas].sort((a, b) => a - b),
    }))
}

// ATV-09b (F28) — a aba "Colar lista" não tinha teto: 250 linhas passavam tranquilas
// no preview e o erro só vinha do servidor. Espelha o vocabulário de `expandirFaixa`,
// mas atua sobre a CONTAGEM final de itens já parseados (o preview da lista filtra
// linha por linha antes de chegar aqui) — por isso é função separada, e não um novo
// ramo dentro de `parsearLista` (que tem 41 testes presos à assinatura atual).
export function erroTetoLista(qtd: number): string | null {
  if (qtd <= MAX_LOTE_COMPRA) return null
  return `A lista tem ${qtd} itens; o máximo por lote é ${MAX_LOTE_COMPRA}.`
}

// Reaproveita as MESMAS partes da canônica (prefixo + a régua de dígitos exatos) —
// em `expandirFaixa`, `ini`/`fim` JÁ passaram por `canonicalizarPatrimonio` com o
// MESMO formato, então sempre têm exatamente a régua de dígitos; o `!` do match
// assume isso.
function faixaRe(f: FormatoPatrimonio): RegExp {
  return new RegExp(`^(${PREFIXO_PATRIMONIO_FONTE})(\\d{${f.digitos}})$`)
}

// Faixa: mesmo prefixo, do inicial ao final (inclusive). N unidades do mesmo modelo.
export function expandirFaixa(
  inicioRaw: string,
  fimRaw: string,
  f: FormatoPatrimonio,
): { itens: string[]; erro?: undefined } | { itens?: undefined; erro: string } {
  const ini = canonicalizarPatrimonio(inicioRaw, f)
  const fim = canonicalizarPatrimonio(fimRaw, f)
  if (!ini) return { erro: `Patrimônio inicial inválido: "${inicioRaw}"` }
  if (!fim) return { erro: `Patrimônio final inválido: "${fimRaw}"` }
  const re = faixaRe(f)
  const pi = ini.match(re)!
  const pf = fim.match(re)!
  if (pi[1] !== pf[1]) {
    return { erro: 'A faixa precisa ter o mesmo prefixo nos dois patrimônios.' }
  }
  const a = Number(pi[2])
  const b = Number(pf[2])
  if (a > b) return { erro: 'O patrimônio inicial deve ser ≤ ao final.' }
  const qtd = b - a + 1
  if (qtd > MAX_LOTE_COMPRA) {
    return { erro: `A faixa tem ${qtd} itens; o máximo por lote é ${MAX_LOTE_COMPRA}.` }
  }
  const itens: string[] = []
  for (let n = a; n <= b; n++) itens.push(`${pi[1]}${String(n).padStart(f.digitos, '0')}`)
  return { itens }
}

// A2 (F10) — pareia a faixa JÁ expandida com a lista de service tags (uma por
// linha, na ordem da faixa). F15/C1: a service tag é OBRIGATÓRIA no cadastro manual,
// então o pareamento tem de ser COMPLETO — uma tag por patrimônio, sem campo vazio
// (antes da F15 vazio = faixa sem service tags). Pura: o form usa no preview; o
// servidor (`actions/compras.ts` + índice único do banco) continua sendo o juiz.
export function parearFaixaComServiceTags(
  patrimonios: string[],
  stsTexto: string,
): { itens: ItemPatrimonio[]; erro?: undefined } | { itens?: undefined; erro: string } {
  // Linhas em branco não contam (colar do Excel costuma trazer linha final vazia).
  const tags: { valor: string; linha: number }[] = []
  stsTexto.split('\n').forEach((bruto, i) => {
    const t = bruto.trim()
    if (t) tags.push({ valor: t, linha: i + 1 })
  })

  // F15/C1 — service tag obrigatória: a faixa exige uma tag por patrimônio.
  if (tags.length === 0) {
    return {
      erro: `Informe a service tag de cada patrimônio (uma por linha, na ordem da faixa) — a service tag é obrigatória.`,
    }
  }

  // Duas colunas do Excel coladas AQUI (patrimônio + service tag) gravariam o
  // texto inteiro, com o separador no meio, como service tag — e service tag é
  // IMUTÁVEL depois que o ativo nasce (só o patrimônio se corrige). A contagem
  // não pega esse caso (uma linha por patrimônio bate certinho), então a recusa
  // é por linha e vem ANTES do erro de contagem, que seria o diagnóstico errado.
  for (const t of tags) {
    if (SEPARADOR_LISTA.test(t.valor)) {
      return {
        erro: `Service tag com separador na linha ${t.linha}: "${t.valor}" — esta caixa aceita só a coluna das service tags (uma por linha, sem vírgula, ponto e vírgula ou TAB).`,
      }
    }
  }

  if (tags.length !== patrimonios.length) {
    const p = `${patrimonios.length} ${patrimonios.length === 1 ? 'patrimônio' : 'patrimônios'}`
    const s = `${tags.length} service ${tags.length === 1 ? 'tag' : 'tags'}`
    return {
      erro: `Contagem diferente: ${p} × ${s} — informe uma service tag por patrimônio, na ordem da faixa.`,
    }
  }

  // Service tag repetida na faixa é sempre erro de digitação: o índice único do
  // banco é (patrimônio + service tag), então dois patrimônios distintos com a
  // MESMA tag passariam batido e o acervo ficaria errado em silêncio.
  const vistas = new Map<string, number>()
  for (const t of tags) {
    const k = t.valor.toUpperCase()
    const anterior = vistas.get(k)
    if (anterior !== undefined) {
      return {
        erro: `Service tag repetida: ${t.valor} nas linhas ${anterior} e ${t.linha}.`,
      }
    }
    vistas.set(k, t.linha)
  }

  return {
    itens: patrimonios.map((p, i) => ({
      patrimonio: p,
      service_tag: tags[i].valor,
    })),
  }
}

// Chave de unicidade do ativo (§5): o PAR patrimônio + service tag é único — o
// patrimônio sozinho repete em casos raros. Espelha o índice do banco, que usa
// coalesce(service_tag, ''). Usada para dedupe/conflito no lote de compra.
export function chavePatrimonio(patrimonio: string, serviceTag?: string | null): string {
  return `${patrimonio}::${serviceTag ?? ''}`
}

// F7E — sentinela do espaço de chaves dos ativos SEM patrimônio: `∅` (U+2205).
// U+2205 nunca ocorre num patrimônio canônico ([A-Z]{2,4} + dígitos), então convive sem
// colisão com as chaves dos ativos com patrimônio. FONTE ÚNICA (era duplicado em
// plano.ts e import-logs.ts): o motor (plano.ts), a query F7C (import-logs.ts) e a
// RPC do banco montam a MESMA chave `∅::<...>` — mudar aqui muda os três de uma vez.
export const SEM_PATRIMONIO = '∅'

// Quais patrimônios da lista aparecem em MAIS DE UM item — a duplicidade legítima
// do §5 (mesmo patrimônio em ativos distintos), usada para sinalizar/desambiguar
// na UI. Conta pelo patrimônio SOZINHO (≠ chavePatrimonio, que é o par único).
export function patrimoniosRepetidos(patrimonios: string[]): Set<string> {
  const contagem = new Map<string, number>()
  for (const p of patrimonios) contagem.set(p, (contagem.get(p) ?? 0) + 1)
  return new Set(
    [...contagem.entries()].filter(([, n]) => n > 1).map(([p]) => p),
  )
}
