import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { registrarFalha } from '@/lib/observabilidade'
import { ehUuid } from '@/lib/url-params'
import type { ContextoDaSessao, EmpresaDoContexto } from '@/lib/empresa/contexto'

// =====================================================================================================================
// O REGISTRO DE OUTRA EMPRESA (F70, 07/12/2026 — PLAN-F70 §3 e decisão 8)
// =====================================================================================================================
// A rota que abre um registro por id (`/ativos/[id]`, `/relatorios/gerados/[id]`, o `?ativo=`/`?duplicar=` dos formulários)
// faz a consulta de detalhe COM a igualdade da empresa escolhida (`daEmpresa`). Voltou vazia, a rota pergunta, por uma
// leitura nomeada e sob a RLS, só a empresa do registro (`empresaDoRegistro`) e decide (`decidirRegistro`):
//
//   · a empresa é outra ALCANÇÁVEL → o aviso "Este registro é da <nome>" + o botão "Abrir na <nome>" (o componente
//     `registro-de-outra-empresa.tsx`), e nenhum campo do registro é renderizado nem enviado. O nome vem do CONTEXTO,
//     nunca da linha;
//   · não é alcançável, não existe, ou o id não é uuid → `notFound()`.
//
// ⚠ EXCEÇÃO CONTADA À TRAVA DA F63 (`empresa-acervo-sem-leitura.test.ts`, a emenda F70): é a ÚNICA leitura do app que
// pede `empresa_id` de uma linha do acervo, e só destas três tabelas. A coluna nunca vai à tela.
// =====================================================================================================================

type Client = SupabaseClient<Database>

/** As tabelas cujo registro uma rota abre por id. */
export type TabelaDeRegistro = 'ativos' | 'movimentacoes' | 'relatorios_gerados'

/**
 * A empresa de UM registro, sob a RLS de quem pede — ou `null` se o id não é uuid, o registro não existe ou a RLS não o
 * mostra. Só a empresa: nenhuma outra coluna da linha.
 */
export async function empresaDoRegistro(client: Client, tabela: TabelaDeRegistro, id: string): Promise<string | null> {
  if (!ehUuid(id)) return null
  const { data, error } = await client.from(tabela).select('empresa_id').eq('id', id).maybeSingle()
  if (error) {
    registrarFalha({ escopo: 'empresa.registro', erro: error, ctx: { tabela } })
    throw new Error('Falha ao conferir a empresa do registro.')
  }
  return data?.empresa_id ?? null
}

/** O que a rota faz com um registro (ou uma lista de registros) que não veio na consulta da escolhida. */
export type DecisaoDoRegistro =
  | { readonly tipo: 'da-escolhida' }
  /** De outra(s) empresa(s) alcançável(is): o aviso, com um botão por empresa, na ordem do contexto. */
  | { readonly tipo: 'outra-empresa'; readonly empresas: readonly EmpresaDoContexto[] }
  | { readonly tipo: 'nao-encontrado' }

/**
 * A regra da §3 para UM ou VÁRIOS registros (a lista na URL: `?ativos=`, `?filial=` com vários valores):
 *   · todos da escolhida → segue;
 *   · algum de outra empresa, e TODOS alcançáveis → o aviso, um botão por empresa além da escolhida;
 *   · algum não alcançável, ou que não existe (`null`) → `notFound()`.
 */
export function decidirRegistro(
  contexto: ContextoDaSessao,
  empresasDosRegistros: readonly (string | null)[],
): DecisaoDoRegistro {
  if (empresasDosRegistros.length === 0) return { tipo: 'nao-encontrado' }
  const alcancaveis = new Map(contexto.alcancaveis.map((e) => [e.id, e]))
  for (const e of empresasDosRegistros) {
    if (e === null || !alcancaveis.has(e)) return { tipo: 'nao-encontrado' }
  }
  const outras = new Set(empresasDosRegistros.filter((e): e is string => e !== null && e !== contexto.escolhida.id))
  if (outras.size === 0) return { tipo: 'da-escolhida' }
  return { tipo: 'outra-empresa', empresas: contexto.alcancaveis.filter((e) => outras.has(e.id)) }
}
