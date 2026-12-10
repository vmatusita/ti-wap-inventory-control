// O RECORTE DE LEITURA — o que uma sessão pode ler, e o tipo que torna "sem recorte"
// irrepresentável (F57).
//
// Hoje a palavra "filial" carrega quatro significados fundidos: o escopo de ESCRITA (onde a
// pessoa grava), o filtro de EXIBIÇÃO (o que ela marcou no seletor), a chave de IDENTIDADE do
// ativo (o índice por filial da 0091) e — o que não tinha nome nenhum — o recorte de LEITURA:
// o que essa sessão pode ver. Este módulo é a casa do quarto.
//
// ⚠ F70 (07/12/2026, PLAN-F70 decisão 6) — A VIRADA CHEGOU. O recorte da área logada é o da EMPRESA ESCOLHIDA da sessão
// (`{ alcance: 'empresa', empresaId, unidades }`), e `recorteDe` EXIGE esse contexto (o tipo não aceita `null`). O universal
// ficou só para a porta pública, com nome próprio: `recorteDaPorta()` (`src/app/r/**`, a empresa da senha já recorta lá).
// A VISTA DA TELA e o FILTRO DA CONSULTA se separam: sem filtro pedido, `efetivar` continua dando `modo: 'todas'` (os
// chips e os textos de hoje), e `recortarPorUnidade` (queries/recorte-consulta.ts) traduz esse `todas` para a igualdade de
// empresa, pela família da fonte. Com filtro, o modo é `lista`, por id, dentro das unidades da escolhida.
//
// (O que segue é o cabeçalho da F57, mantido como registro do porquê do tipo nominal.)
//
// ⚠ O QUE ELE ERA ATÉ A F70: um NO-OP. `recorteDe()` devolve o recorte UNIVERSAL para toda sessão, e
// isso é a RESPOSTA CORRETA, não um atalho: a ADR-001 e a ADR-002 dão o sistema inteiro em
// modo leitura a todo logado ativo (o piso era `papel_atual() is not null` no banco, migrations
// 0070/0073, até a F72; hoje a leitura é o recorte da empresa), e o visualizador por senha lê os relatórios inteiros. Nada muda para quem opera.
// É a regra 5 do §4 do plano ("no-op primeiro"): a fechadura entra inerte, com uma empresa só.
//
// ⚠ O QUE ELE SERÁ NA VIRADA (F70/F72): `recorteDe()` passa a devolver as unidades da EMPRESA da
// sessão, e `efetivar()` — que já hoje é uma interseção de verdade — começa a cortar. Um lugar,
// e nenhum call-site para caçar: toda query e toda action que filtra por filial já recebe
// `UnidadesEfetivas`, e `UnidadesEfetivas` só nasce aqui dentro.
//
// ⚠ POR QUE UM TIPO NOMINAL, e não mais `number[]`. A convenção antiga era `[] = todas`, escrita
// em caixa alta no cabeçalho de `filtros/filial.ts`. Ela funciona enquanto "todas" é a
// resposta certa para quem pede nada — e vira FAIL-OPEN no dia em que uma interseção esvaziar:
// o recorte da empresa ∩ o filtro da URL dá vazio, o vazio significa "sem recorte", e a query
// devolve o acervo de todas as empresas. Sem erro nenhum. Aqui a lista vazia não existe: o
// "tudo" tem nome (`todas`), o "nada" tem nome (`nenhuma`), e a lista só existe com pelo menos
// um valor.
//
// ⚠ E O QUE ELE NÃO É: `return selecao`. A distinção decide se a fechadura é verificável — é o
// argumento de `pertenceAoEscopo` (src/lib/escopo/pertencimento.ts). Um `efetivar` que devolvesse
// a seleção sem olhar o recorte seria indetectável por EFEITO enquanto o recorte for universal:
// nenhum teste distinguiria "intersectou e concordou" de "não intersectou". Por isso ela é uma
// interseção de verdade, que hoje só recebe o recorte universal — alimentada com um recorte
// RESTRITO ela corta, e `recorte.test.ts` prova exatamente isso.

import type { SelecaoDeUnidades, SelecaoDeUnidadesPorSlug } from '@/lib/filtros/filial'

// ---------------------------------------------------------------------------
// O recorte
// ---------------------------------------------------------------------------

/** Uma unidade que o recorte alcança — com as DUAS chaves, porque as duas famílias de filtro
 *  existem de propósito (as views de pendência e de conflito expõem o slug) e porque, depois da
 *  virada, slug repete entre empresas: só o recorte sabe qual `matriz` é a da sessão. */
export type UnidadeDoRecorte = { readonly id: number; readonly slug: string }

export type RecorteDeLeitura =
  /** A PORTA pública (`recorteDaPorta`): todas as unidades que a sessão da porta lê, e as linhas sem unidade. */
  | { readonly alcance: 'universal' }
  /**
   * A área logada (F70): as unidades da EMPRESA ESCOLHIDA (ativas e desativadas), e as linhas SEM unidade dessa empresa
   * (o Consolidado de `relatorios_gerados`) — "sem unidade" é SEMPRE "sem unidade DA ESCOLHIDA", pela igualdade de
   * empresa na consulta.
   */
  | {
      readonly alcance: 'empresa'
      readonly empresaId: string
      readonly unidades: readonly UnidadeDoRecorte[]
    }

/** O recorte da porta pública — o ÚNICO universal. Congelado: é compartilhado por toda sessão da porta. */
const RECORTE_UNIVERSAL: RecorteDeLeitura = Object.freeze({ alcance: 'universal' })

/** O contexto de que o recorte da área logada precisa: a empresa escolhida e as unidades dela (ativas e desativadas). */
export type ContextoDoRecorte = {
  readonly empresaId: string
  readonly unidades: readonly UnidadeDoRecorte[]
}

/**
 * O que esta sessão da área logada pode ler: a empresa ESCOLHIDA e as unidades dela. Desde a F70 o contexto é
 * OBRIGATÓRIO — `recorteDe(null)` não compila. No render, `recorteDaSessao()` (`src/lib/empresa/recorte.ts`) monta o
 * contexto; na Server Action, a empresa vem da guarda (`aut.empresaId`) e as unidades de `lerUnidadesDaEmpresa`.
 */
export function recorteDe(contexto: ContextoDoRecorte): RecorteDeLeitura {
  return Object.freeze({
    alcance: 'empresa',
    empresaId: contexto.empresaId,
    unidades: Object.freeze(contexto.unidades.map((u) => Object.freeze({ id: u.id, slug: u.slug }))),
  })
}

/**
 * O recorte da PORTA pública (`src/app/r/**`, a sessão por senha da F68): universal no TS, porque quem recorta lá é o banco
 * (a empresa da senha, por `relatorio_publico_dados`). Só a porta chama (a trava "sem mistura" conta: 1 chamada).
 */
export function recorteDaPorta(): RecorteDeLeitura {
  return RECORTE_UNIVERSAL
}

// ---------------------------------------------------------------------------
// As unidades efetivas
// ---------------------------------------------------------------------------

/** As duas famílias de filtro de filial: por id (`filial_id`) e por slug (as views). */
export type FamiliaDeUnidade = 'id' | 'slug'

export type ValorDaFamilia<F extends FamiliaDeUnidade> = F extends 'id' ? number : string

/**
 * O que a query aplica — a ÚNICA forma de ler `UnidadesEfetivas`.
 *
 * - `todas` — nenhum filtro: todas as unidades e as linhas sem unidade.
 * - `lista` — estas unidades (NUNCA vazia: `valores` é tupla com pelo menos um); com
 *   `incluiSemUnidade`, também as linhas que não pertencem a unidade nenhuma.
 * - `somente-sem-unidade` — só as linhas sem unidade (`/relatorios/gerados?filial=geral`).
 * - `nenhuma` — nada passa. É o que uma interseção vazia produz, e tem nome para nunca poder
 *   ser confundida com `todas`.
 */
export type VistaDasUnidades<T> =
  | { readonly modo: 'todas' }
  | {
      readonly modo: 'lista'
      readonly valores: readonly [T, ...T[]]
      readonly incluiSemUnidade: boolean
    }
  | { readonly modo: 'somente-sem-unidade' }
  | { readonly modo: 'nenhuma' }

// A marca. Um `Symbol` de verdade, NÃO exportado: fora deste arquivo não há como escrever a
// chave, então não há objeto literal que satisfaça o tipo, e nenhum `as` direto converte para
// ele (os tipos não se sobrepõem). A única fuga que o TypeScript não fecha — a dupla asserção
// por `unknown` — é fechada pela trava de fonte de `recorte.test.ts`.
const MARCA: unique symbol = Symbol('UnidadesEfetivas')

/**
 * O ESCOPO que viaja com as unidades efetivas (F70): de que empresa elas são e quais são TODAS as unidades dela — é o que
 * `recortarPorUnidade` precisa para traduzir o modo `todas` em filtro (a igualdade de empresa, ou o `in` de todas as
 * unidades). `null` na porta (o universal: o `todas` não filtra no TS).
 */
export type EscopoDasUnidades = {
  readonly empresaId: string
  readonly ids: readonly number[]
  readonly slugs: readonly UnidadeDoRecorte[]
} | null

/**
 * As unidades que uma query ou uma action pode ler: o recorte da sessão ∩ o que foi pedido.
 *
 * NOMINAL — só `efetivar` produz. Toda função que filtra por filial recebe isto, nunca
 * `number[]`/`string[]` cru. Leia com `lerUnidades`.
 *
 * ⚠ Não atravessa a fronteira do Server Component: chave de símbolo não serializa. Ele vive
 * entre a página/action e a query; para uma prop de componente, derive valores simples da vista.
 */
export type UnidadesEfetivas<F extends FamiliaDeUnidade = 'id'> = {
  readonly [MARCA]: {
    readonly familia: F
    readonly vista: VistaDasUnidades<ValorDaFamilia<F>>
    readonly escopo: EscopoDasUnidades
  }
}

function naoVazia<T>(xs: readonly T[]): xs is readonly [T, ...T[]] {
  return xs.length > 0
}

/** Sem repetição, na ordem em que apareceram (a da URL). */
function unicos<T>(xs: readonly T[]): T[] {
  const saida: T[] = []
  for (const x of xs) if (!saida.includes(x)) saida.push(x)
  return saida
}

/**
 * A INTERSEÇÃO, genérica nas duas famílias.
 *
 * `doRecorte === null` é o recorte universal; `pedido === null` é a seleção `todas`. Os dois
 * operandos entram SEMPRE — é o que faz desta função uma operação, e não uma cópia da seleção.
 */
function intersectar<T>(
  doRecorte: { readonly valores: readonly T[]; readonly alcancaSemUnidade: boolean } | null,
  pedido: { readonly valores: readonly T[]; readonly incluiSemUnidade: boolean } | null,
): VistaDasUnidades<T> {
  if (doRecorte === null && pedido === null) return Object.freeze({ modo: 'todas' })

  const valores = unicos(
    pedido === null
      ? (doRecorte?.valores ?? [])
      : doRecorte === null
        ? pedido.valores
        : pedido.valores.filter((v) => doRecorte.valores.includes(v)),
  )
  const semUnidade =
    (pedido === null ? true : pedido.incluiSemUnidade) &&
    (doRecorte === null ? true : doRecorte.alcancaSemUnidade)

  if (naoVazia(valores)) {
    return Object.freeze({
      modo: 'lista',
      valores: Object.freeze(valores) as readonly T[] as readonly [T, ...T[]],
      incluiSemUnidade: semUnidade,
    })
  }
  return Object.freeze(semUnidade ? { modo: 'somente-sem-unidade' } : { modo: 'nenhuma' })
}

function escopoDe(recorte: RecorteDeLeitura): EscopoDasUnidades {
  if (recorte.alcance === 'universal') return null
  return Object.freeze({
    empresaId: recorte.empresaId,
    ids: Object.freeze(recorte.unidades.map((u) => u.id)),
    slugs: recorte.unidades,
  })
}

function embrulhar<F extends FamiliaDeUnidade>(
  familia: F,
  vista: VistaDasUnidades<ValorDaFamilia<F>>,
  escopo: EscopoDasUnidades,
): UnidadesEfetivas<F> {
  return Object.freeze({ [MARCA]: Object.freeze({ familia, vista, escopo }) })
}

/**
 * O recorte da sessão ∩ a seleção — a ÚNICA porta para `UnidadesEfetivas`.
 *
 * Hoje o recorte é sempre universal, então o resultado é a seleção, normalizada: `todas` fica
 * `todas`, a lista vira tupla não-vazia, e a lista que chegar vazia vira `nenhuma` (nunca
 * `todas` — é justamente o valor que esta fase proíbe de querer dizer "tudo").
 */
export function efetivar(recorte: RecorteDeLeitura, selecao: SelecaoDeUnidades): UnidadesEfetivas<'id'>
export function efetivar(
  recorte: RecorteDeLeitura,
  selecao: SelecaoDeUnidadesPorSlug,
): UnidadesEfetivas<'slug'>
export function efetivar(
  recorte: RecorteDeLeitura,
  selecao: SelecaoDeUnidades | SelecaoDeUnidadesPorSlug,
): UnidadesEfetivas<'id'> | UnidadesEfetivas<'slug'> {
  const escopo = escopoDe(recorte)
  // F70: com o recorte da empresa, o `todas` pedido continua `todas` (a vista da tela); a tradução para a igualdade de
  // empresa é da consulta (`recortarPorUnidade`, pelo escopo). A lista pedida é intersectada com as unidades da escolhida.
  // As linhas sem unidade que o recorte alcança são SEMPRE as da escolhida (a igualdade entra na consulta).
  if (selecao.familia === 'id') {
    return embrulhar(
      'id',
      intersectar<number>(
        recorte.alcance === 'universal' || selecao.modo === 'todas'
          ? null
          : {
              valores: recorte.unidades.map((u) => u.id),
              alcancaSemUnidade: true,
            },
        // A família por id não tem linha "sem unidade" a pedir: `filial_id` é obrigatório nas
        // tabelas que ela filtra.
        selecao.modo === 'todas' ? null : { valores: selecao.ids, incluiSemUnidade: false },
      ),
      escopo,
    )
  }
  return embrulhar(
    'slug',
    intersectar<string>(
      recorte.alcance === 'universal' || selecao.modo === 'todas'
        ? null
        : {
            valores: recorte.unidades.map((u) => u.slug),
            alcancaSemUnidade: true,
          },
      selecao.modo === 'todas'
        ? null
        : { valores: selecao.slugs, incluiSemUnidade: selecao.incluiSemUnidade },
    ),
    escopo,
  )
}

/**
 * F70 — a família SLUG deixa de filtrar: o slug é único só DENTRO da empresa (0170), e `.in('filial', slugs)` numa view
 * que atravessa empresas traria a filial homônima de outra. A consulta converte para a família ID pelas unidades da
 * escolhida (o slug pedido que não é dela já saiu na interseção). Na porta (universal) não há como converter: lança.
 */
export function paraIds(unidades: UnidadesEfetivas<'slug'>): UnidadesEfetivas<'id'> {
  const { vista, escopo } = unidades[MARCA]
  if (escopo === null) throw new Error('paraIds: a família slug só converte com o recorte da empresa (não na porta).')
  switch (vista.modo) {
    case 'todas':
    case 'somente-sem-unidade':
    case 'nenhuma':
      return embrulhar('id', vista, escopo)
    case 'lista': {
      const ids = vista.valores
        .map((slug) => escopo.slugs.find((u) => u.slug === slug)?.id)
        .filter((id): id is number => id !== undefined)
      return embrulhar(
        'id',
        naoVazia(ids)
          ? Object.freeze({ modo: 'lista', valores: Object.freeze(ids) as readonly number[] as readonly [number, ...number[]], incluiSemUnidade: vista.incluiSemUnidade })
          : Object.freeze(vista.incluiSemUnidade ? { modo: 'somente-sem-unidade' } : { modo: 'nenhuma' }),
        escopo,
      )
    }
  }
}

/** A leitura das unidades efetivas — o que a query aplica. */
export function lerUnidades<F extends FamiliaDeUnidade>(
  unidades: UnidadesEfetivas<F>,
): VistaDasUnidades<ValorDaFamilia<F>> {
  return unidades[MARCA].vista
}

/** O escopo (a empresa e todas as unidades dela) que viaja com as unidades efetivas — `null` na porta. */
export function lerEscopo<F extends FamiliaDeUnidade>(unidades: UnidadesEfetivas<F>): EscopoDasUnidades {
  return unidades[MARCA].escopo
}

/** Ordem total e estável entre valores da MESMA família: número por valor, slug por unidade de código. */
function compararValores(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  const sa = String(a)
  const sb = String(b)
  return sa < sb ? -1 : sa > sb ? 1 : 0
}

/**
 * A CHAVE PRIMITIVA das unidades efetivas — uma string determinística que é IGUAL para duas
 * `UnidadesEfetivas` que pedem a mesma leitura, e diferente para as que pedem leituras diferentes
 * (F60 · fato 12 · PLAN §10, decisão 6).
 *
 * ⚠ POR QUE ELA EXISTE. `efetivar` embrulha um objeto NOVO a cada chamada (`embrulhar`, acima), e
 * o `cache()` do React compara argumento por `Object.is` — objeto é comparado por REFERÊNCIA
 * (doc oficial, `reference/react/cache.md`: "React will use shallow equality of the arguments";
 * no build `react-server` 19.2.8 o argumento-objeto vira chave de `WeakMap`). O layout do grupo
 * `(app)` e a página do dashboard montam, no MESMO request, duas `UnidadesEfetivas` com a MESMA
 * vista por caminhos diferentes — então memoizar a contagem de conflitos pelo objeto NUNCA
 * acertaria, e memoizar reconstruindo o objeto fora de `efetivar` furaria a marca. A chave é a
 * saída: primitiva, comparável por `Object.is`, e lida AQUI, o único módulo que enxerga a MARCA.
 *
 * O QUE ENTRA, e por quê cada peça: a FAMÍLIA (a mesma lista `[1]` por id e `['1']` por slug são
 * leituras diferentes), o MODO (`todas` ≠ `nenhuma` ≠ `somente-sem-unidade` — é a distinção que a
 * F57 criou e que uma chave não pode apagar), os VALORES ORDENADOS e `incluiSemUnidade` (muda o
 * resultado de `/relatorios/gerados`). É tudo o que a vista tem; nada fica de fora.
 *
 * ⚠ A ORDEM DOS VALORES É DESCARTADA DE PROPÓSITO: a mesma seleção pode chegar em ordens diferentes
 * (a da URL, a de `listarFiliais` por nome), e toda leitura que filtra por unidade trata a lista
 * como CONJUNTO (`in`, `= any`). Leitura que dependa da ORDEM da lista não pode ser memoizada por
 * esta chave. `JSON.stringify` e não `join(',')`: um slug com vírgula não pode colidir com dois slugs.
 */
export function chaveDasUnidades<F extends FamiliaDeUnidade>(unidades: UnidadesEfetivas<F>): string {
  const { familia, vista, escopo } = unidades[MARCA]
  // F70: a EMPRESA entra na chave — o `todas` de A e o de B são leituras diferentes
  const empresa = escopo?.empresaId ?? null
  if (vista.modo !== 'lista') return JSON.stringify([familia, vista.modo, empresa])
  const valores: (string | number)[] = [...vista.valores].sort(compararValores)
  return JSON.stringify([familia, vista.modo, valores, vista.incluiSemUnidade, empresa])
}
