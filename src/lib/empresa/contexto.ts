import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { createClient } from '@/lib/supabase/server'
import { chamarRpc } from '@/lib/supabase/rpc'
import { linhasOuFalha } from '@/lib/supabase/linhas'
import { registrarFalha } from '@/lib/observabilidade'
import { LEITURA_CONTEXTO_COM_MARCA } from '@/lib/queries/formas/auth'
import type { PapelUsuario } from '@/lib/auth/papeis'
import { ehUuid } from '@/lib/url-params'
import { daEmpresa } from '@/lib/empresa/igualdade'

// =====================================================================================================================
// A EMPRESA DA SESSÃO (F70, 07/12/2026 — PLAN-F70 decisões 1 a 5)
// =====================================================================================================================
// Até a F70 o app só conhecia a empresa legada (`empresaDaOperacao()`, a WAP explícita). Desde a F70 a empresa da tela é a
// ESCOLHIDA da sessão, e quem decide qual ela é o BANCO:
//
//   · `contexto_da_sessao(p_empresa)` (migration 0231) devolve uma linha por empresa que a sessão alcança (membership
//     ativa, ou a plataforma em todas), com o cargo nela e UMA marcada como escolhida — `p_empresa` se for alcançável,
//     senão a primeira (created_at, id). Sem nenhuma alcançável, zero linhas;
//   · o cookie `empresa_escolhida` só SELECIONA: o valor dele chega ao banco como `p_empresa`, e um cookie forjado (uuid
//     alheio, empresa que a conta não alcança) cai na primeira. O cookie nunca autoriza nada.
//
// F70B (08/12/2026 — PLAN-F70B decisão 2): a leitura passou para `contexto_com_marca(p_empresa)` (0238) — as MESMAS linhas,
// a MESMA escolha, mais a marca (`sigla`, `cor_acento`), a régua (`patrimonio_digitos`) e o termo (`emite_termo`) de CADA
// empresa alcançável. A `contexto_da_sessao` fica no banco só para o app velho durante o deploy e sai na contração (0241).
// O que a tela mostra (sigla, cor, régua, termo) desce daqui por PROP; nenhum `'use client'` importa este módulo.
//
// QUEM LÊ O COOKIE: só este arquivo (`lerEmpresaPedida`). QUEM GRAVA: só a action `escolherEmpresa`
// (`src/lib/actions/empresa.ts`), depois de o banco confirmar a empresa. QUEM APAGA: só o logout (`signOut`). O `proxy.ts`
// nunca o lê (a doc do Next 16: o proxy faz só checagem otimista).
//
// OS TRÊS DESFECHOS (decisão 5): `ok` (o contexto), `semEmpresa` (zero linhas — o layout trata como hoje trata a sessão
// sem perfil ativo: `/login`) e `falha` (erro da RPC: rede, PostgREST, timeout — vira `MSG_FALHA_AO_CONFERIR`, e o layout
// NÃO desloga por ela: relogar não conserta rede, a lição da F21).
//
// ⚠ AS GUARDAS (`src/lib/auth/acesso.ts`) leem o contexto UMA vez por action (`contextoDaSessao(client)`, memoizado por
// client dentro de `cargoDoRequest`) e devolvem `{ papel, empresaId }`: a action usa `aut.empresaId` e não lê a sessão de
// novo. `empresaDaSessao()` (com `cache()`) é para os pontos SEM guarda — as páginas. O `cache()` do React não é garantido
// dentro de Server Action, e o desenho não depende dele.
// =====================================================================================================================

type Client = SupabaseClient<Database>

/** O nome do cookie que SELECIONA a empresa (só o uuid; formato inválido conta como ausente). */
export const COOKIE_EMPRESA_ESCOLHIDA = 'empresa_escolhida'

/** 180 dias, em segundos. */
export const COOKIE_EMPRESA_MAX_AGE_SEG = 60 * 60 * 24 * 180

/** A recusa da troca (`escolherEmpresa`) quando o banco não confirma a empresa pedida — nada é gravado. */
export const MSG_SEM_ACESSO_A_EMPRESA = 'Você não tem acesso a essa empresa.'

/** Uma empresa que a sessão alcança, com o cargo da sessão NELA e a marca, a régua e o termo DELA (F70B). */
export type EmpresaDoContexto = {
  readonly id: string
  readonly slug: string
  readonly nome: string
  readonly papel: PapelUsuario
  /** A sigla do chip, do título e da descrição (`empresas.sigla`, 0237). */
  readonly sigla: string
  /** A cor CRUA do banco (hex de 6 dígitos, qualquer caixa) ou nula — a tela só usa a saída de `derivarCoresDaMarca`. */
  readonly corAcento: string | null
  /** Os dígitos do patrimônio canônico (`empresas.patrimonio_digitos`, 1–12): a régua da máscara (`formatoPatrimonio`). */
  readonly patrimonioDigitos: number
  /** Se a empresa emite termo (`empresas_com_modelo_de_termo()`, 0192): falso → o aviso no lugar de "Gerar termo". */
  readonly emiteTermo: boolean
}

/** O contexto da sessão: a escolhida e todas as alcançáveis (na ordem do banco: created_at, id; a escolhida entre elas). */
export type ContextoDaSessao = {
  readonly escolhida: EmpresaDoContexto
  readonly alcancaveis: readonly EmpresaDoContexto[]
}

export type DesfechoDoContexto =
  | { readonly tipo: 'ok'; readonly contexto: ContextoDaSessao }
  | { readonly tipo: 'semEmpresa' }
  | { readonly tipo: 'falha' }

/** O valor do cookie de empresa, se for um uuid — e `null` se faltar ou não tiver a forma (conta como ausente). */
export async function lerEmpresaPedida(): Promise<string | null> {
  const valor = (await cookies()).get(COOKIE_EMPRESA_ESCOLHIDA)?.value
  return valor && ehUuid(valor) ? valor.trim().toLowerCase() : null
}

/**
 * Pergunta ao banco o contexto da sessão com `empresaPedida` como `p_empresa` (nulo = "a primeira"). Sem cache: quem chama
 * decide (as guardas memoizam por client; o render, por `contextoDoApp`).
 */
export async function lerContexto(client: Client, empresaPedida: string | null): Promise<DesfechoDoContexto> {
  // Sem empresa pedida, o argumento NÃO vai (o default da função é NULL = a primeira alcançável): o nulo não passa pela
  // porta das RPCs (`ARGUMENTOS_ANULAVEIS` não tem `contexto_com_marca` — o corpo da 0238, como o da 0231, trata o ausente
  // pela igualdade que nunca casa, não por `coalesce(p_empresa, …)`, e a trava `rpc-mapas-sql` exige a forma canônica).
  const { data, error } = await chamarRpc(client, 'contexto_com_marca', {
    ...(empresaPedida === null ? {} : { p_empresa: empresaPedida }),
  })
  if (error) {
    // Logado ALTO: é assim que se descobre que o banco caiu, em vez de ler o sintoma como "todo mundo perdeu a empresa".
    registrarFalha({ escopo: 'empresa.contexto', erro: error })
    return { tipo: 'falha' }
  }
  // A forma errada é "não deu para saber" — o MESMO caminho do erro de banco (o registro acontece dentro da porta).
  const lido = linhasOuFalha(data, LEITURA_CONTEXTO_COM_MARCA.forma, LEITURA_CONTEXTO_COM_MARCA.rotulo)
  if (!lido.ok) return { tipo: 'falha' }
  if (lido.linhas.length === 0) return { tipo: 'semEmpresa' }
  const escolhidas = lido.linhas.filter((l) => l.escolhida)
  if (escolhidas.length !== 1) {
    // a função marca exatamente UMA quando devolve linha; outra contagem é o contrato quebrado — fecha
    registrarFalha({ escopo: 'empresa.contexto-escolhida', erro: new Error('contexto sem exatamente uma escolhida'), ctx: { escolhidas: escolhidas.length } })
    return { tipo: 'falha' }
  }
  const empresa = (l: (typeof lido.linhas)[number]): EmpresaDoContexto => ({
    id: l.id,
    slug: l.slug,
    nome: l.nome,
    papel: l.papel,
    sigla: l.sigla,
    corAcento: l.cor_acento,
    patrimonioDigitos: l.patrimonio_digitos,
    emiteTermo: l.emite_termo,
  })
  return {
    tipo: 'ok',
    contexto: { escolhida: empresa(escolhidas[0]), alcancaveis: lido.linhas.map(empresa) },
  }
}

/** O contexto da sessão de um client JÁ criado: lê o cookie e pergunta ao banco (uma RPC). */
export async function contextoDaSessao(client: Client): Promise<DesfechoDoContexto> {
  return lerContexto(client, await lerEmpresaPedida())
}

/**
 * O contexto do render — MEMOIZADO POR REQUISIÇÃO (`cache()` do React, a mesma regra de `getOperador`: por request, nunca
 * global; nunca `"use cache"`/`unstable_cache`, que vazariam a empresa de uma sessão para outra).
 */
export const contextoDoApp = cache(async (): Promise<DesfechoDoContexto> => contextoDaSessao(await createClient()))

/** O erro de uma página que pediu a empresa da sessão sem ter uma (o layout já redireciona antes; isto é o cinto). */
export class SemEmpresaDaSessao extends Error {
  constructor(readonly desfecho: 'semEmpresa' | 'falha') {
    super(desfecho === 'falha' ? 'Não foi possível conferir a empresa da sessão agora.' : 'A sessão não tem empresa.')
    this.name = 'SemEmpresaDaSessao'
  }
}

/**
 * A empresa ESCOLHIDA da sessão — para os pontos SEM guarda (as páginas, as consultas do render). Memoizada por request.
 * Dentro de Server Action use `aut.empresaId` (a guarda já leu o contexto); esta função lá não é proibida, só redundante.
 */
export const empresaDaSessao = cache(async (): Promise<string> => {
  const d = await contextoDoApp()
  if (d.tipo !== 'ok') throw new SemEmpresaDaSessao(d.tipo)
  return d.contexto.escolhida.id
})

// ---------------------------------------------------------------------------------------------------------------------
// As unidades da empresa
// ---------------------------------------------------------------------------------------------------------------------

/** Uma unidade (filial) da empresa: o id, o slug (único só DENTRO da empresa, 0170) e se está ativa. */
export type UnidadeDaEmpresa = { readonly id: number; readonly slug: string; readonly ativo: boolean }

/** As unidades de UMA empresa, ativas e desativadas, por id — uma leitura de `filiais`, sem cache. */
export async function lerUnidadesDaEmpresa(client: Client, empresaId: string): Promise<readonly UnidadeDaEmpresa[]> {
  const { data, error } = await daEmpresa(client.from('filiais').select('id, slug, ativo'), empresaId).order('id')
  if (error) {
    registrarFalha({ escopo: 'empresa.unidades', erro: error })
    throw new Error('Falha ao ler as unidades da empresa.')
  }
  return (data ?? []).map((f) => ({ id: f.id, slug: f.slug, ativo: f.ativo }))
}

/**
 * As unidades da ESCOLHIDA (ativas e desativadas) — a fonte única das unidades do recorte e das filiais ativas de
 * `getOperador` (decisão 4). Memoizada por request no render; dentro de Server Action, uma leitura por chamada.
 */
export const unidadesDaEscolhida = cache(async (): Promise<readonly UnidadeDaEmpresa[]> => {
  const empresa = await empresaDaSessao()
  return lerUnidadesDaEmpresa(await createClient(), empresa)
})
