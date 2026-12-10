'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { conferirEmpresaDoRender, exigirAdmin } from '@/lib/auth/acesso'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { traduzErroBanco, type ActionResult } from '@/lib/actions/erros'
import { casa, casaConstraint, FRASES_DO_MOTOR } from '@/lib/supabase/erros-do-banco'
import {
  tipoItemSchema,
  atualizarTipoItemSchema,
  tipoDoItemSchema,
  proximaOrdemDeTipo,
  MSG_TIPO_DUPLICADO,
} from '@/lib/validators/tipo-item'

// Server Actions do catálogo de TIPOS de item (F37 · D7).
//
// Regime ÚNICO de permissão: `exigirAdmin()`, como filiais/motivos/kits/itens. Tipo é
// vocabulário do sistema — o operador escolhe, não inventa. (Diferente de
// `colaboradores`, que o operador CRIA inline: pessoa nova aparece todo dia,
// vocabulário não.)
//
// A guarda dá a MENSAGEM em pt-BR; a segurança é a RLS de `tipos_item` (conjunto `empresas_de_admin()`, 0254).

function revalidarTipos() {
  revalidatePath('/admin/tipos-item')
  revalidatePath('/admin/itens')
  revalidatePath('/itens')
}

function erroDeTipo(mensagem: string, code?: string): string {
  const m = mensagem.toLowerCase()
  if (casaConstraint(m, 'tipos_item_slug_key') || casa(m, FRASES_DO_MOTOR.chaveDuplicada)) {
    return MSG_TIPO_DUPLICADO
  }
  if (casaConstraint(m, 'tipos_item_slug_formato')) {
    return 'Código inválido: use minúsculas sem acento, começando por letra (ex.: fone_bluetooth).'
  }
  if (casaConstraint(m, 'tipos_item_rotulo_nao_vazio')) {
    return 'Informe o nome que aparece na tela.'
  }
  return traduzErroBanco(mensagem, code)
}

export type CriarTipoResult = ActionResult & { id?: number; reativado?: boolean }

export async function criarTipoItem(input: {
  slug: string
  rotulo: string
  ordem?: number
  /** F70 (decisão 5): a empresa com que o Server Component desenhou o formulário (campo oculto). */
  empresaDoRender: string
}): Promise<CriarTipoResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (mudou) return { ok: false, erro: mudou }

  const parsed = tipoItemSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }

  // Homônimo DESATIVADO: reativa em vez de recusar. Mesmo beco sem saída que a F12
  // documentou em `criarItemInline` — o admin não vê o tipo na lista de ativos,
  // tenta criar, e levaria "já existe" para algo que a tela diz não existir.
  // F67C (leitor (a), PLAN-F67C §3): o `slug` é único POR EMPRESA desde a F65 — o homônimo é o da empresa de quem cria (a
  // da operação; F70: a da sessão, `aut.empresaId`), e o INSERT nasce nela.
  const empresa = aut.empresaId
  const { data: existente, error: erroBusca } = await daEmpresa(
    supabase.from('tipos_item').select('id, ativo'),
    empresa,
  )
    .eq('slug', parsed.data.slug)
    .maybeSingle()
  if (erroBusca) {
    return { ok: false, erro: traduzErroBanco(erroBusca.message, erroBusca.code) }
  }
  if (existente) {
    if (existente.ativo) return { ok: false, erro: MSG_TIPO_DUPLICADO }
    const { error } = await supabase
      .from('tipos_item')
      .update({ ativo: true, rotulo: parsed.data.rotulo })
      .eq('id', existente.id)
    if (error) return { ok: false, erro: erroDeTipo(error.message, error.code) }
    revalidarTipos()
    return { ok: true, id: existente.id, reativado: true }
  }

  // Ordem: a informada, ou 10 acima da maior — para o tipo novo cair no fim da lista
  // sem que ninguém precise renumerar nada.
  //
  // `== null`, e NÃO `!ordem` (revisão de 28/08/2026): `0` é ordem válida — é o topo
  // da lista — e o teste de veracidade a confundia com "não informou", mandando para
  // o FIM, em silêncio, o tipo que alguém pediu para ficar em primeiro. O schema
  // agora deixa o campo `optional()` em vez de `default(0)` justamente para os dois
  // casos chegarem distinguíveis até aqui.
  let ordem = parsed.data.ordem
  if (ordem == null) {
    // F70: a maior ordem é a da EMPRESA (o catálogo de tipos é por empresa).
    const { data: maior } = await daEmpresa(supabase.from('tipos_item').select('ordem'), empresa)
      .order('ordem', { ascending: false })
      .limit(1)
      .maybeSingle()
    ordem = proximaOrdemDeTipo(maior?.ordem ?? null)
  }

  const { data, error } = await supabase
    .from('tipos_item')
    .insert({ slug: parsed.data.slug, rotulo: parsed.data.rotulo, ordem, empresa_id: empresa })
    .select('id')
    .single()
  if (error) return { ok: false, erro: erroDeTipo(error.message, error.code) }

  revalidarTipos()
  return { ok: true, id: data?.id }
}

/**
 * Editar rótulo/ordem e ativar/desativar. O SLUG **não** é parâmetro: slug gravado
 * nunca muda, porque `movimentacoes.itens_faltantes` e `pendencias_item.item` guardam
 * o literal e nada no banco os acompanharia numa renomeação.
 */
export async function atualizarTipoItem(input: {
  id: number
  rotulo: string
  ordem: number
  ativo: boolean
  /** F70 (decisão 5): a empresa com que o Server Component desenhou o formulário. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (mudou) return { ok: false, erro: mudou }

  const parsed = atualizarTipoItemSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { id, ...campos } = parsed.data

  const { error } = await supabase.from('tipos_item').update(campos).eq('id', id)
  if (error) return { ok: false, erro: erroDeTipo(error.message, error.code) }

  revalidarTipos()
  return { ok: true }
}

/** Liga (ou desliga, com `null`) o tipo de UM item do catálogo. */
export async function definirTipoDoItem(input: {
  item_id: number
  tipo_id: number | null
  /** F70 (decisão 5): a empresa com que o Server Component desenhou a tabela. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (mudou) return { ok: false, erro: mudou }

  const parsed = tipoDoItemSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }

  const { error } = await supabase
    .from('itens')
    .update({ tipo_id: parsed.data.tipo_id })
    .eq('id', parsed.data.item_id)
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }

  revalidarTipos()
  return { ok: true }
}
