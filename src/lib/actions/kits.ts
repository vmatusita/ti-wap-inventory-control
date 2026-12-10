'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { conferirEmpresaDoRender, exigirAdmin } from '@/lib/auth/acesso'
import { traduzErroBanco, type ActionResult } from '@/lib/actions/erros'
import { casa, casaConstraint, FRASES_DO_MOTOR } from '@/lib/supabase/erros-do-banco'
import { atualizarKitSchema, kitCatalogoSchema } from '@/lib/validators/kit'
import { paraJson } from '@/lib/supabase/json'

// Escritas dos KITS DE MOVIMENTAÇÃO (F12 · M12 / F5 §5.9) — padrão do CRUD de
// catálogo de itens (actions/itens.ts): re-valida com Zod no servidor (o schema do
// cliente é a primeira linha, não a única), traduz o erro do banco para pt-BR e
// revalida as rotas que leem a tabela.
//
// F21 — o kit é CATÁLOGO global (não tem filial) e mora em /admin/kits: as duas
// escritas exigem ADMIN, igual a filiais/motivos/itens. Bate com a policy da migration
// 0063 (`kits_modelos` escreve pelo conjunto `empresas_de_admin()`, 0255). O Operador continua APLICANDO kits no
// fluxo de movimentação — aplicar é leitura do payload, não escrita na tabela.

// Entrada CRUA do formulário: strings, como em `criarItem` (`grupo: string`).
// Quem decide o que é válido é o Zod — o tipo aqui só guia quem chama.
export type KitPayloadEntrada = {
  tipo: string
  motivo?: string
  termo?: string
  observacao?: string
  categorias: string[]
}

// O `id` volta em sucesso (padrão do `CriarItemResult`), para a tela poder já
// destacar/selecionar o kit recém-criado sem uma leitura extra.
export type CriarKitResult = ActionResult & { id?: string }

const MSG_KIT_DUPLICADO = 'Já existe um kit com esse nome.'

// Nome duplicado é a única violação de unicidade possível nesta tabela: a outra
// chave é o uuid da PK, que não colide. Detectado pelo NOME do índice (0043) —
// e por 'duplicate' como rede, igual ao `criarItem`.
//
// F64 (23/09/2026) — o BANCO recusa o kit cujo motivo não existe na empresa do kit (o gatilho
// `kits_modelos_motivo_da_empresa`, migration 0164: 23503 com frase própria), no insert e no
// update que muda o motivo. As duas escritas abaixo não mudam: a recusa cai no
// `traduzErroBanco` (ramo `kitMotivoForaDaEmpresa` de `erros.ts`) e vira frase pt-BR. Desativar
// um kit que já estava órfão continua passando (o gatilho só confere quando o motivo muda).
function ehNomeDuplicado(mensagem: string): boolean {
  return casa(mensagem, FRASES_DO_MOTOR.duplicata) || casaConstraint(mensagem, 'kits_modelos_nome_uidx')
}

function revalidarKits() {
  revalidatePath('/admin/kits')
  revalidatePath('/movimentacoes/nova')
}

export async function criarKit(input: {
  nome: string
  payload: KitPayloadEntrada
  /** F70 (decisão 5): a empresa com que o Server Component desenhou o formulário (campo oculto). */
  empresaDoRender: string
}): Promise<CriarKitResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (mudou) return { ok: false, erro: mudou }

  const parsed = kitCatalogoSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }

  const { data, error } = await supabase
    .from('kits_modelos')
    .insert({
      nome: parsed.data.nome,
      // Grava o payload JÁ NORMALIZADO pelo Zod (campos vazios viram ausentes,
      // texto trimado) — nunca o objeto cru do formulário.
      payload: paraJson(parsed.data.payload),
      criado_por: aut.uid,
      // F67C/F70: o kit nasce na empresa da SESSÃO, a que a guarda leu (`aut.empresaId`, destino S).
      empresa_id: aut.empresaId,
    })
    .select('id')
    .single()
  if (error) {
    if (ehNomeDuplicado(error.message)) return { ok: false, erro: MSG_KIT_DUPLICADO }
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }
  revalidarKits()
  return { ok: true, id: data?.id }
}

export async function atualizarKit(input: {
  id: string
  nome: string
  payload: KitPayloadEntrada
  ativo: boolean
  /** F70 (decisão 5): a empresa com que o Server Component desenhou o formulário. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (mudou) return { ok: false, erro: mudou }

  const parsed = atualizarKitSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { id, nome, payload, ativo } = parsed.data

  // Lista de colunas EXPLÍCITA: campo novo do schema entra também aqui, senão é
  // descartado em silêncio (a mesma armadilha do `atualizarItem`). `criado_por`
  // NÃO se atualiza — é o autor original.
  const { error } = await supabase
    .from('kits_modelos')
    .update({ nome, payload: paraJson(payload), ativo })
    .eq('id', id)
  if (error) {
    if (ehNomeDuplicado(error.message)) return { ok: false, erro: MSG_KIT_DUPLICADO }
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }
  revalidarKits()
  return { ok: true }
}

// Kit NUNCA é excluído — só desativado (padrão do catálogo de itens). Some do
// fluxo e continua no admin. Nada referencia o kit depois de aplicado (o payload
// é COPIADO para o formulário e a movimentação gravada não guarda kit_id),
// então desativar não altera nenhuma movimentação já registrada.
//
// A desativação é o checkbox "Kit ativo" do `kit-dialog` → `atualizarKit`, e não
// uma action própria. O contrato §1.5 da OS-F12 previa um `desativarKit`; ele
// nasceu SEM CHAMADOR e foi removido na revisão adversarial da F12 (W6A):
// em um arquivo `'use server'` cada export é um endpoint de escrita alcançável
// pela rede, e um segundo caminho para o mesmo `update` só cria divergência.
// Mesmo motivo para o proxy `buscarKitsAtivos`, também sem chamador: quem lê os
// kits do fluxo é o Server Component `/movimentacoes/nova/page.tsx`, que já
// chama `listarKitsAtivos()` com `.catch` e passa a lista por prop.
