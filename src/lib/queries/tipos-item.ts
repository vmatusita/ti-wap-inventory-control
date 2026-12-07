import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/types/database'
import { linhasDe } from '@/lib/supabase/linhas'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { LEITURA_TIPOS_ITEM, LEITURA_TIPOS_ITEM_ADMIN } from '@/lib/queries/formas/tipos-item'

// Leituras do catálogo de TIPOS de item (F37 · D7). Rota só do operador — client do
// servidor com a sessão dele (RLS `authenticated`), como o resto de src/lib/queries.

export type TipoItem = {
  id: number
  slug: string
  rotulo: string
  ativo: boolean
  ordem: number
}

export type TipoItemAdmin = TipoItem & {
  /** Quantos itens do catálogo apontam para este tipo. Decide "desativar × usar". */
  itens: number
}

/**
 * Tipos ATIVOS, na ordem de exibição — para quem só oferece escolha nova.
 *
 * F70 (§2.6, decisão 10): os três leitores deste arquivo pedem `empresaId` (a escolhida da sessão) e leem só os tipos dela —
 * o catálogo é POR EMPRESA, e com a RLS mostrando A+B a quem alcança as duas, o select do formulário oferecia o tipo de B.
 */
export async function listarTiposItemAtivos(empresaId: string): Promise<TipoItem[]> {
  const supabase = await createClient()
  const { data, error } = await daEmpresa(
    supabase.from('tipos_item').select(LEITURA_TIPOS_ITEM.select).eq('ativo', true),
    empresaId,
  )
    .order('ordem', { ascending: true })
    .order('rotulo', { ascending: true })
  if (error) throw new Error(`Falha ao listar tipos de item: ${error.message}`)
  return linhasDe(data, LEITURA_TIPOS_ITEM.forma, LEITURA_TIPOS_ITEM.rotulo)
}

/**
 * O catálogo INTEIRO (ativos e inativos), na ordem de exibição.
 *
 * É esta — e não `listarTiposItemAtivos` — que alimenta a coluna "Tipo" de
 * `/admin/itens` (revisão de 28/08/2026). Com só os ativos, um item que aponta para
 * um tipo DESATIVADO não achava opção correspondente no `Select` do Radix e o gatilho
 * renderizava em BRANCO: nem "Sem tipo", nem o rótulo — e a busca por texto o
 * classificava como "sem tipo", enquanto o selo "N itens ainda não têm tipo" não o
 * contava. Quem monta a lista de ESCOLHA é o componente, que mostra o tipo inativo
 * só enquanto ele for o valor atual daquele item.
 *
 * ⚠ ACEITA UM CLIENT RESOLVIDO (F39), no precedente exato de `listarFiliais`. O
 * relatório também é servido ao VISUALIZADOR POR SENHA, e essa sessão roda com o
 * client ADMINISTRATIVO devolvido por `resolverAcessoRelatorio` — uma leitura feita
 * aqui com `createClient()` devolveria vazio para ele, e o relatório impresso sairia
 * com o slug cru no lugar do rótulo. Defeito que passa por todo teste de operador.
 */
export async function listarTiposItem(
  empresaId: string,
  client?: SupabaseClient<Database>,
): Promise<TipoItem[]> {
  const supabase = client ?? (await createClient())
  const { data, error } = await daEmpresa(supabase.from('tipos_item').select(LEITURA_TIPOS_ITEM.select), empresaId)
    .order('ordem', { ascending: true })
    .order('rotulo', { ascending: true })
  if (error) throw new Error(`Falha ao listar tipos de item: ${error.message}`)
  return linhasDe(data, LEITURA_TIPOS_ITEM.forma, LEITURA_TIPOS_ITEM.rotulo)
}

/** Catálogo inteiro (ativos e inativos) + quantos itens usam cada tipo. */
export async function listarTiposItemAdmin(empresaId: string): Promise<TipoItemAdmin[]> {
  const supabase = await createClient()
  const { data, error } = await daEmpresa(
    supabase.from('tipos_item').select(LEITURA_TIPOS_ITEM_ADMIN.select),
    empresaId,
  )
    .order('ordem', { ascending: true })
    .order('rotulo', { ascending: true })
  if (error) throw new Error(`Falha ao listar tipos de item: ${error.message}`)
  return linhasDe(data, LEITURA_TIPOS_ITEM_ADMIN.forma, LEITURA_TIPOS_ITEM_ADMIN.rotulo).map((r) => ({
    id: r.id,
    slug: r.slug,
    rotulo: r.rotulo,
    ativo: r.ativo,
    ordem: r.ordem,
    itens: r.itens?.[0]?.count ?? 0,
  }))
}
