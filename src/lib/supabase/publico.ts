import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database, Json } from '@/lib/types/database'
import { chamarRpc } from '@/lib/supabase/rpc'
import { ENUM } from '@/lib/supabase/enums'
import {
  LEITURA_MOV_ITENS_DO_PERIODO,
  LEITURA_REL_ESTOQUE_ASOF,
  LEITURA_REL_FRESCOR_ITENS,
  LEITURA_REL_MOV_ITENS,
  LEITURA_REL_MOV_POR_MES,
  LEITURA_REL_POR_MOTIVO,
  LEITURA_REL_RESUMO,
  LEITURA_REL_SALDO_ITENS,
  LEITURA_TABELA_DO_PERIODO,
} from '@/lib/queries/formas/relatorios'
import type { PedidoDeLeitura } from '@/lib/relatorios/lista-branca-porta'

// O CLIENT DA PORTA PÚBLICA (F68 · decisão 12) — a ÚNICA via pela qual o visualizador por senha fala com o banco.
//
// É o `supabase-js` puro, com a URL e a chave `anon` (pública por desenho) e SEM sessão: não lê cookie, não guarda token,
// não renova nada. A razão é de correção, não de estilo: se a página pública falasse pelo client de SESSÃO
// (`supabase/server.ts`), bastaria um operador estar logado no mesmo navegador para o papel da chamada virar
// `authenticated` — e as duas funções da porta, executáveis SÓ por `anon`, recusariam. Um bug que só apareceria para quem
// tem conta.
//
// Este módulo só chama as DUAS funções da porta (`relatorio_publico_abrir`, `relatorio_publico_dados` — as únicas de
// `public` executáveis por `anon`, migration 0212), pela porta única `chamarRpc`, e devolve a resposta pelo Zod (a
// fronteira tipada da F58). A trava: `queries/relatorios/fronteira-viewer.test.ts`.

function clientePublico() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

// ---------------------------------------------------------------------------
// relatorio_publico_abrir
// ---------------------------------------------------------------------------

const RESPOSTA_ABRIR = z.union([
  z.strictObject({ ok: z.literal(true), sessao: z.string().regex(/^[0-9a-f]{64}$/) }),
  z.strictObject({ ok: z.literal(false) }),
  z.strictObject({ ok: z.literal(false), recusa: z.literal('tentativas') }),
])

/**
 * `aberta` (o token da sessão, devolvido UMA vez), `recusada` (as cinco recusas — a mesma resposta), `tentativas` (o
 * contador estourou) ou `falha` (o banco não respondeu, ou respondeu fora da forma — recusa: R-ACC-95).
 */
export type ResultadoAbrir =
  | { tipo: 'aberta'; sessao: string }
  | { tipo: 'recusada' }
  | { tipo: 'tentativas' }
  | { tipo: 'falha'; erro: unknown }

export async function abrirPorta(slug: string, senha: string, origem: string): Promise<ResultadoAbrir> {
  const { data, error } = await chamarRpc(clientePublico(), 'relatorio_publico_abrir', {
    p_slug: slug,
    p_senha: senha,
    p_origem: origem,
  })
  // só o código e a mensagem do PostgREST (o molde de `auditoria-registro.ts`): o `details`/`hint` podem trazer valores
  if (error) return { tipo: 'falha', erro: { code: error.code, message: error.message } }
  const lido = RESPOSTA_ABRIR.safeParse(data)
  if (!lido.success) return { tipo: 'falha', erro: new Error('relatorio_publico_abrir: resposta fora da forma') }
  if (lido.data.ok) return { tipo: 'aberta', sessao: lido.data.sessao }
  return 'recusa' in lido.data ? { tipo: 'tentativas' } : { tipo: 'recusada' }
}

// ---------------------------------------------------------------------------
// relatorio_publico_dados
// ---------------------------------------------------------------------------

const RECUSA = z.strictObject({ ok: z.literal(false), recusa: z.enum(['sessao', 'empresa', 'gerado']) })
const EMPRESA = z.strictObject({ slug: z.string(), nome: z.string() })

const RESPOSTA_PORTA = z.union([z.strictObject({ ok: z.literal(true), empresa: EMPRESA }), RECUSA])
// F70B (0239): a MARCA da empresa do endereço, sem sessão — a seção 'marca' da lista branca. A sigla e a cor têm o MESMO
// formato das CHECKs de `empresas` (0237, 0152): uma resposta fora dele é defeito, e a página cai no `error.tsx`.
const MARCA = z.strictObject({
  slug: z.string(),
  nome: z.string(),
  sigla: z.string().regex(/^[A-Z][A-Z0-9]{1,5}$/),
  cor_acento: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
})
const RESPOSTA_MARCA = z.union([z.strictObject({ ok: z.literal(true), marca: MARCA }), RECUSA])
const RESPOSTA_SESSAO = z.union([
  z.strictObject({ ok: z.literal(true), sessao: z.strictObject({ empresa: EMPRESA, rotulo: z.string() }) }),
  RECUSA,
])
const LINHA_GERADO = z.strictObject({
  id: z.string(),
  periodo_de: z.string(),
  periodo_ate: z.string(),
  versao: z.number(),
  gerado_em: z.string(),
  filialNome: z.string(),
  filialSlug: z.string().nullable(),
  temObservacao: z.boolean(),
  superada: z.boolean(),
})
const RESPOSTA_GERADOS = z.union([
  z.strictObject({
    ok: z.literal(true),
    total: z.number(),
    pagina: z.number(),
    porPagina: z.number(),
    linhas: z.array(LINHA_GERADO),
    filiais: z.array(z.strictObject({ slug: z.string(), nome: z.string() })),
  }),
  RECUSA,
])
const VIZINHO = z.strictObject({ id: z.string(), periodo_de: z.string(), periodo_ate: z.string() }).nullable()
const RESPOSTA_GERADO = z.union([
  z.strictObject({
    ok: z.literal(true),
    gerado: z.strictObject({
      id: z.string(),
      periodo_de: z.string(),
      periodo_ate: z.string(),
      versao: z.number(),
      gerado_em: z.string(),
      filialNome: z.string(),
      filialSlug: z.string().nullable(),
      versaoMaisNova: z.strictObject({ id: z.string(), versao: z.number() }).nullable(),
      anterior: VIZINHO,
      proximo: VIZINHO,
      dados: z.unknown(),
    }),
    tipos: z.array(z.strictObject({ slug: z.string(), rotulo: z.string() })),
  }),
  RECUSA,
])
const RESPOSTA_ENCERRAR = z.union([z.strictObject({ ok: z.literal(true) }), RECUSA])

const PEDIDOS = {
  porta: RESPOSTA_PORTA,
  marca: RESPOSTA_MARCA,
  sessao: RESPOSTA_SESSAO,
  gerados: RESPOSTA_GERADOS,
  gerado: RESPOSTA_GERADO,
  encerrar: RESPOSTA_ENCERRAR,
} as const

export type PedidoPorta = keyof typeof PEDIDOS
export type RespostaPorta<P extends PedidoPorta> = z.output<(typeof PEDIDOS)[P]>
export type LinhaGeradoPorta = z.output<typeof LINHA_GERADO>
export type MarcaDaPorta = z.output<typeof MARCA>

/**
 * Pede à porta. `sessao` é o token do cookie (null nos pedidos `porta` e `marca`, os únicos sem sessão). Erro de banco ou resposta
 * fora da forma LANÇA — a página cai no `error.tsx`, nunca renderiza meia resposta.
 */
export async function pedirPorta<P extends PedidoPorta>(
  pedido: P,
  slug: string,
  sessao: string | null,
  args: { [chave: string]: Json } | null = null,
): Promise<RespostaPorta<P>> {
  const { data, error } = await chamarRpc(clientePublico(), 'relatorio_publico_dados', {
    p_sessao: sessao ?? '',
    p_slug: slug,
    p_pedido: pedido,
    p_args: args ?? {},
  })
  if (error) throw new Error(`relatorio_publico_dados (${pedido}): ${error.message}`)
  const lido = PEDIDOS[pedido].safeParse(data)
  if (!lido.success) throw new Error(`relatorio_publico_dados (${pedido}): resposta fora da forma`)
  return lido.data as RespostaPorta<P>
}

// ---------------------------------------------------------------------------
// relatorio_publico_dados — as LEITURAS do relatório ao vivo (F68B · decisões 3 e 18)
// ---------------------------------------------------------------------------
//
// O relatório ao vivo pela porta é a MESMA montagem do operador (`relatorios/montagem/**`), alimentada pela fonte da porta
// (`relatorios/fonte-porta.ts`), que lê por AQUI — um pedido `ler_*` por leitura do censo. A forma de UMA linha de cada
// pedido é estrita, e é a MESMA da lista branca do pedido (`LISTA_DAS_LEITURAS`; `lista-branca-porta.test.ts` confere as
// chaves das duas, pedido a pedido): reaproveita as formas `LEITURA_*` da F58 (sem as colunas de pessoa) onde a leitura
// do operador já tinha forma, e uma nova onde não tinha. Nenhuma tem campo de pessoa — o SQL não os seleciona.

const s = z.string()
const sn = z.string().nullable()
const n = z.number()
const FILIAL_DA_LEITURA = z.strictObject({ id: n, slug: s, nome: s })
const DESFECHO_DA_LEITURA = z.strictObject({ ativo_id: s, data: s, observacao: sn })

/** A forma de UMA linha de cada pedido de leitura da porta. */
export const FORMAS_DAS_LEITURAS = {
  ler_filial: FILIAL_DA_LEITURA,
  ler_filiais: FILIAL_DA_LEITURA,
  ler_tipos_item: z.strictObject({ slug: s, rotulo: s }),
  ler_estado_atual: z.strictObject({
    id: s, categoria: ENUM.categoriaAtivo, marca: sn, modelo: sn, filial_id: n, status: ENUM.statusAtivo,
  }),
  ler_estado_asof: z.strictObject(LEITURA_REL_ESTOQUE_ASOF.forma.omit({ colaborador: true, setor: true }).shape),
  ler_ativos: z.strictObject({ id: s, patrimonio: sn, marca: sn, modelo: sn, filial_id: n }),
  ler_anotacoes: z.strictObject({ ativo_id: s, texto: s, created_at: s }),
  ler_chamados: z.strictObject({ ativo_id: s, chamado: sn, created_at: s }),
  ler_retornos_manutencao: DESFECHO_DA_LEITURA,
  ler_devolucoes_fornecedor: DESFECHO_DA_LEITURA,
  ler_envios_manutencao: z.strictObject({
    ativo_id: s, data: s, observacao: sn, chamado: sn, chamado_fornecedor: sn, created_at: s,
  }),
  ler_serie_mensal: LEITURA_REL_MOV_POR_MES.forma,
  ler_serie_curta: z.strictObject({ data: s, tipo: ENUM.tipoMovimentacao }),
  ler_por_motivo: LEITURA_REL_POR_MOTIVO.forma,
  ler_resumo: LEITURA_REL_RESUMO.forma,
  ler_tabela: z.strictObject(LEITURA_TABELA_DO_PERIODO.forma.omit({ colaborador: true, setor: true }).shape),
  ler_tabela_total: z.strictObject({ total: n }),
  ler_estornos: z.strictObject({ id: s, estorno_de: sn, data: s }),
  ler_minimos_itens: z.strictObject({ id: n, estoque_minimo: n }),
  ler_saldo_itens: LEITURA_REL_SALDO_ITENS.forma,
  ler_mov_itens: LEITURA_REL_MOV_ITENS.forma,
  ler_frescor_itens: LEITURA_REL_FRESCOR_ITENS.forma,
  ler_obs_itens: z.strictObject({ item_id: n, observacao: sn, data: s, created_at: s }),
  ler_lanc_estornados: z.strictObject({ id: s, estorna_id: sn, data: s }),
  ler_lancamentos: z.strictObject(LEITURA_MOV_ITENS_DO_PERIODO.forma.omit({ colaborador: true }).shape),
} as const satisfies Record<PedidoDeLeitura, z.ZodType>

export type LinhaDaLeitura<P extends PedidoDeLeitura> = z.output<(typeof FORMAS_DAS_LEITURAS)[P]>

/** As recusas de um pedido de leitura: as da F68 (sessao, empresa) e as da F68B (filial, argumentos). */
const RECUSA_DA_LEITURA = z.strictObject({
  ok: z.literal(false),
  recusa: z.enum(['sessao', 'empresa', 'filial', 'argumentos']),
})
export type MotivoDaRecusa = z.output<typeof RECUSA_DA_LEITURA>['recusa']

/**
 * Uma recusa da porta no meio da montagem do relatório (a sessão morreu entre um pedido e outro, a diagonal, a filial
 * de fora, um argumento fora da faixa). A página a traduz: "sessao" → a entrada da MESMA empresa; "empresa"/"filial" →
 * 404; "argumentos" → erro (é defeito do app, não do visitante).
 */
export class RecusaDaPorta extends Error {
  constructor(readonly recusa: MotivoDaRecusa) {
    super(`relatorio_publico_dados: recusa "${recusa}"`)
    this.name = 'RecusaDaPorta'
  }
}

/**
 * Um pedido de LEITURA à porta — uma página: as linhas (conferidas pela forma estrita do pedido) e o cursor da próxima
 * (`null` quando acabou). Erro de banco ou resposta fora da forma LANÇA; uma recusa lança `RecusaDaPorta`.
 */
export async function lerPorta<P extends PedidoDeLeitura>(
  pedido: P,
  slug: string,
  sessao: string,
  args: { [chave: string]: Json },
): Promise<{ linhas: LinhaDaLeitura<P>[]; proximo: string | number | null }> {
  const { data, error } = await chamarRpc(clientePublico(), 'relatorio_publico_dados', {
    p_sessao: sessao,
    p_slug: slug,
    p_pedido: pedido,
    p_args: args,
  })
  if (error) throw new Error(`relatorio_publico_dados (${pedido}): ${error.message}`)
  const recusa = RECUSA_DA_LEITURA.safeParse(data)
  if (recusa.success) throw new RecusaDaPorta(recusa.data.recusa)
  const lido = z
    .strictObject({
      ok: z.literal(true),
      linhas: z.array(FORMAS_DAS_LEITURAS[pedido]),
      proximo: z.union([z.string(), z.number(), z.null()]),
    })
    .safeParse(data)
  if (!lido.success) throw new Error(`relatorio_publico_dados (${pedido}): resposta fora da forma`)
  return { linhas: lido.data.linhas as LinhaDaLeitura<P>[], proximo: lido.data.proximo }
}
