import 'server-only'
import { registrarFalha } from '@/lib/observabilidade'
import { SLUG_CONSOLIDADO } from '@/lib/unidades/slugs'
import { lerUnidades, paraIds, type UnidadesEfetivas } from '@/lib/auth/recorte-leitura'
import { recortarPorUnidade } from '@/lib/queries/recorte-consulta'
import {
  ILIKE_ITENS_FALTANTES,
  OR_PATRIMONIO,
  TEXTO_TERMO_PENDENTE,
  TEXTO_TRIAGEM_PARADA,
} from '@/lib/pendencias/filtro'
import type { TipoPendencia } from '@/lib/pendencias/rotulos'
import type { ChipPendencia } from '@/lib/relatorios/tipos'
import type { DbClient } from './comum'

// Pendências (contagens agregadas via v_fila_pendencias — OS-F3 3.6 → F18). Recebe
// o slug da filial (null = consolidado). Devolve só os chips com total > 0. Desde a
// F18 o bucket 'itens' conta uma linha por ITEM faltante ABERTO (modelo próprio
// pendencias_item), não mais o texto no campo livre do ativo; os demais buckets são
// idênticos. Usado no AO VIVO (relatório/dashboard) e congelado na GERAÇÃO de
// snapshot — snapshots antigos não retroagem (o jsonb é estático).

// Query base: a fila, opcionalmente recortada por filial. O tipo dela é o contrato
// dos predicados de balde logo abaixo.
// F25 — a filial virou LISTA de slugs. F57 — e a lista virou `UnidadesEfetivas`: o "sem
// recorte" do relatório consolidado e do /pendencias sem filtro é o modo `todas`, com nome,
// e não mais uma lista vazia — que é o valor que uma interseção vazia também produziria.
//
// F70 (PLAN-F70 §2.4, decisão 11) — a fila filtra pela família ID: `v_fila_pendencias` ganhou `filial_id` (0234) porque o slug é
// único só DENTRO da empresa, e `.in('filial', slugs)` somaria a filial homônima de outra empresa. `paraIds` converte o slug
// pelas unidades da escolhida; `todas` vira `.in('filial_id', ids de TODAS as unidades da escolhida)` (família 'unidades': a
// view não tem `empresa_id`, e a 7c de empresa_no_acervo.sql proíbe a coluna nelas).
function queryBase(client: DbClient, unidades: UnidadesEfetivas<'slug'>) {
  return recortarPorUnidade(
    client.from('v_fila_pendencias').select('*', { count: 'exact', head: true }),
    'filial_id',
    paraIds(unidades),
    'unidades',
  )
}

type QueryFila = ReturnType<typeof queryBase>

// Balde = todo TipoPendencia MENOS 'outras' (que é resto, não predicado) e MENOS
// 'conflito'.
//
// F24 — 'conflito' fica de fora por uma razão aritmética, não por preguiça: os baldes são
// predicados sobre `v_fila_pendencias`, e "outras" é `total(fila) − soma(baldes)`. As
// linhas de conflito NÃO estão na fila (elas vêm das views de conflito e têm casa própria
// na mesa de /pendencias — decisão registrada em docs/DECISOES.md). Um balde 'conflito'
// sobre a fila devolveria SEMPRE zero, e o chip mentiria; pior, se um dia passasse a somar
// algo, subtrairia de "outras" um número que a fila nunca teve. O chip de conflito existe,
// mas é contado à parte, por `contarGruposConflito` (queries/conflitos.ts) — e conta
// GRUPOS, não ativos, porque cada grupo é UMA decisão a tomar.
type BaldeChip = Exclude<TipoPendencia, 'outras' | 'conflito'>

// A TRAVA que faltava. `Record<BaldeChip, …>` é exaustivo: um `TipoPendencia` novo em
// `pendencias/rotulos.ts` NÃO compila até ganhar predicado e rótulo aqui, e entra na
// subtração de "outras" sozinho. Foi exatamente esse elo que faltou quando o balde
// 'patrimonio' passou a existir na aba de /pendencias e ninguém o acrescentou aos
// chips: o chip anunciava "56 outras" e a aba "Outra" devolvia ZERO (medido em
// produção em 25/07/2026 — total 58 = 2 termo + 0 itens + 0 triagem + 56 patrimônio).
//
// Os predicados vêm de `@/lib/pendencias/filtro`, os MESMOS que `queryPendencias`
// (queries/pendencias-detalhe.ts) aplica nas abas e no CSV, e os mesmos textos que
// `classificarPendencia` lê. Uma regra, um dono.
//
// A ORDEM DE DECLARAÇÃO é a ordem dos chips na tela (`Object.keys` preserva a ordem
// de inserção de chaves string).
const BALDES: Record<
  BaldeChip,
  { rotulo: string; filtrar: (q: QueryFila) => QueryFila }
> = {
  termo: {
    rotulo: 'termos de responsabilidade pendentes',
    filtrar: (q) => q.eq('pendencia', TEXTO_TERMO_PENDENTE),
  },
  itens: {
    rotulo: 'itens faltantes de devoluções',
    filtrar: (q) => q.ilike('pendencia', ILIKE_ITENS_FALTANTES),
  },
  triagem: {
    rotulo: 'ativos aguardando triagem',
    filtrar: (q) => q.eq('pendencia', TEXTO_TRIAGEM_PARADA),
  },
  patrimonio: {
    rotulo: 'patrimônios a acertar',
    filtrar: (q) => q.or(OR_PATRIMONIO),
  },
}

const CHAVES_BALDE = Object.keys(BALDES) as BaldeChip[]

async function contar(
  client: DbClient,
  unidades: UnidadesEfetivas<'slug'>,
  filtrar?: (q: QueryFila) => QueryFila,
): Promise<number> {
  const base = queryBase(client, unidades)
  const { count, error } = await (filtrar ? filtrar(base) : base)
  if (error) throw new Error(`Falha ao contar pendências: ${error.message}`)
  return count ?? 0
}

// O rótulo das filiais no rastro de falha — o mesmo texto de antes (`geral` sem recorte,
// os slugs juntados por `+` com recorte), agora lido da vista.
function rotuloDasUnidades(unidades: UnidadesEfetivas<'slug'>): string {
  const vista = lerUnidades(unidades)
  switch (vista.modo) {
    case 'todas':
      return SLUG_CONSOLIDADO
    case 'lista':
      return vista.valores.join('+')
    case 'somente-sem-unidade':
    case 'nenhuma':
      return vista.modo
  }
}

export async function getPendencias(
  client: DbClient,
  unidades: UnidadesEfetivas<'slug'>,
): Promise<ChipPendencia[]> {
  const [total, ...contagens] = await Promise.all([
    contar(client, unidades, undefined),
    ...CHAVES_BALDE.map((chave) => contar(client, unidades, BALDES[chave].filtrar)),
  ])

  // "outras" é o RESTO: o que a fila tem e nenhum balde reivindicou. Só assim o chip
  // promete o mesmo lote que a aba "Outra" entrega (`queryPendencias` a define como a
  // negação dos mesmos quatro predicados).
  const somaBaldes = contagens.reduce((acc, n) => acc + n, 0)
  const resto = total - somaBaldes

  // Resto NEGATIVO significa que dois baldes contaram a MESMA linha — a pendência é
  // `;`-joinable (dominio.ts), então um texto como 'itens faltantes: mochila; sem
  // patrimônio físico' casa dois predicados. Clampar em zero calado esconderia
  // justamente o sintoma do bug que estes baldes acabaram de consertar; o clamp fica
  // (o chip não pode mostrar número negativo), mas agora deixa rastro no servidor.
  if (resto < 0) {
    registrarFalha({
      escopo: 'pendencias.baldes-sobrepostos',
      erro:
        'Uma linha da fila casa mais de um predicado (pendência `;`-joinable?) — ver lib/pendencias/filtro.ts.',
      ctx: {
        filiais: rotuloDasUnidades(unidades),
        somaBaldes,
        total,
      },
    })
  }

  const chips: ChipPendencia[] = [
    ...CHAVES_BALDE.map((chave, i) => ({
      chave,
      rotulo: BALDES[chave].rotulo,
      total: contagens[i],
    })),
    { chave: 'outras', rotulo: 'outras pendências', total: Math.max(0, resto) },
  ]
  return chips.filter((c) => c.total > 0)
}
