'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { exigirDev } from '@/lib/auth/acesso'
import { BAN_INDEFINIDO } from '@/lib/auth/conta-compartilhada'
import { registrarFalha } from '@/lib/observabilidade'
import { traduzErroBanco } from '@/lib/actions/erros'
import { chamarRpc } from '@/lib/supabase/rpc'
import { gerarSnapshot, removerPastasDeSnapshot } from '@/lib/empresa/snapshot'
import { removerBackupsDaEmpresa, removerDocxDaEmpresaRemovida } from '@/lib/empresa/storage-da-rede'
import { listarEmpresasDaPlataforma } from '@/lib/queries/rede-empresas'
import {
  corteDaData,
  expurgarRetidosSchema,
  nascerEmpresaSchema,
  pedirSnapshotSchema,
  previaDoExpurgoSchema,
  removerEmpresaSchema,
} from '@/lib/validators/rede-empresas'

// Server Actions das FERRAMENTAS DA PLATAFORMA na Zona destrutiva (F73) — nascer empresa, snapshot sob demanda, expurgo de
// retidos e remoção de empresa (PLAN-F73 D4, D7, D8, D9, D10).
//
// ⚠ ARQUIVO 'use server': só pode EXPORTAR funções async (F13; `src/lib/use-server-exports.test.ts`). Os tipos de retorno
// ficam locais e inferidos.
//
// ⚠ A ORDEM É A SEGURANÇA, e é a mesma em todas: (1) `exigirDev` — a MENSAGEM em pt-BR; (2) Zod — a forma; (3) a RPC pela
// SESSÃO de quem clicou, que confere `e_plataforma()` por dentro (42501), confere a confirmação digitada de novo e GRAVA A
// TRILHA na mesma transação; (4) SÓ ENTÃO o client administrativo, para o que o banco não alcança — o Storage e o Auth —,
// e só sobre a lista que a RPC DEVOLVEU. O client administrativo nunca é criado antes de a plataforma ser provada pelo
// banco: o `createAdminClient()` deste arquivo está sempre DEPOIS de um `chamarRpc(supabase, …)` sem erro.
//
// ⚠ A TRILHA NÃO É ESCRITA AQUI (D10): `empresa_nascida`, `snapshot_gerado`, `empresa_removida` e `retencao_expurgada` são
// gravados dentro das RPCs, na mesma transação — duplicar aqui geraria linha dobrada, e `registrarEventoAdmin` engole erro
// de propósito, o que uma operação destes não pode ter.

type RedeResult<T = undefined> =
  | { ok: true; aviso?: string; dados: T }
  | { ok: false; erro: string }

const ROTAS = ['/dev', '/dev/destrutivo']

function revalidar(): void {
  for (const r of ROTAS) revalidatePath(r)
}

/** Junta os avisos que ficaram pendentes (objeto que não saiu, conta que não foi bloqueada) numa frase só. */
function juntarAvisos(avisos: string[]): string | undefined {
  return avisos.length > 0 ? avisos.join(' ') : undefined
}

const formaDoPedido = z.string().uuid()

// ---------------------------------------------------------------------------
// 1. Nascer uma empresa
// ---------------------------------------------------------------------------
export async function nascerEmpresa(input: {
  slug: string
  nome: string
  sigla: string
  cor: string
  digitos: number
  dominio: string
  prefixo: string
  filialSlug: string
  filialNome: string
  filialCidade: string
  confirmacao: string
}): Promise<RedeResult<{ empresaId: string }>> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = nascerEmpresaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  const v = parsed.data

  // A confirmação é o slug, EXATO (o banco compara com `is distinct from`): a mensagem certa aqui, a trava lá.
  if (v.confirmacao !== v.slug) {
    return { ok: false, erro: `A confirmação não confere. Para criar a empresa, digite exatamente o endereço (slug): ${v.slug}` }
  }

  const { data, error } = await chamarRpc(supabase, 'nascer_empresa', {
    p_slug: v.slug,
    p_nome: v.nome,
    p_sigla: v.sigla,
    p_cor: v.cor,
    p_digitos: v.digitos,
    p_dominio: v.dominio,
    p_prefixo: v.prefixo,
    p_filial_slug: v.filialSlug,
    p_filial_nome: v.filialNome,
    p_filial_cidade: v.filialCidade,
    p_confirmacao: v.confirmacao,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  const id = formaDoPedido.safeParse(data)
  if (!id.success) {
    // a transação confirmou (a RPC não devolveu erro) mas o retorno veio fora da forma: a empresa EXISTE
    registrarFalha({ escopo: 'rede-empresas.nascer-retorno', erro: new Error('nascer_empresa devolveu fora da forma'), operador: aut.uid })
    revalidar()
    return {
      ok: true,
      aviso: 'A empresa foi criada, mas não foi possível confirmar o código dela. Atualize a página para vê-la na lista.',
      dados: { empresaId: '' },
    }
  }

  revalidar()
  return {
    ok: true,
    aviso: 'Empresa criada, ainda sem administrador. Escolha-a no campo Empresa e convide o primeiro administrador em Administração › Usuários.',
    dados: { empresaId: id.data },
  }
}

// ---------------------------------------------------------------------------
// 2. Snapshot sob demanda
// ---------------------------------------------------------------------------
export async function pedirSnapshotSobDemanda(input: {
  empresaId: string
}): Promise<RedeResult<{ linhas: number; docx: number; bytes: number }>> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = pedirSnapshotSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  const { empresaId } = parsed.data

  // (3) o PEDIDO, pela sessão: o banco prova a plataforma, grava o pedido (vale poucos minutos, uso único) e devolve o id.
  const pedido = await chamarRpc(supabase, 'pedir_snapshot', { p_empresa: empresaId, p_motivo: 'sob_demanda' })
  if (pedido.error) return { ok: false, erro: traduzErroBanco(pedido.error.message, pedido.error.code) }
  const pedidoId = formaDoPedido.safeParse(pedido.data)
  if (!pedidoId.success) return { ok: false, erro: 'O banco não devolveu o pedido do snapshot. Nada foi gerado — tente de novo.' }

  // (4) só agora o client administrativo: o snapshot lê o banco como service role e grava no bucket `snapshots`.
  try {
    const r = await gerarSnapshot(createAdminClient(), { empresaId, motivo: 'sob_demanda', pedido: pedidoId.data })
    revalidar()
    return { ok: true, dados: { linhas: r.linhas, docx: r.docx, bytes: r.bytes } }
  } catch (err) {
    registrarFalha({ escopo: 'rede-empresas.snapshot', erro: err, operador: aut.uid })
    return { ok: false, erro: 'O snapshot não foi concluído e nada foi registrado. Tente de novo em instantes; se repetir, avise o suporte.' }
  }
}

// ---------------------------------------------------------------------------
// 3. Expurgo de retidos — a prévia e a execução
// ---------------------------------------------------------------------------
const formaDaPrevia = z.object({
  categoria: z.string(),
  linhas: z.number(),
  objetos: z.number(),
  snapshots: z.number(),
  total: z.number(),
})

const formaDoExpurgo = z.object({
  categoria: z.string(),
  linhas: z.number(),
  objetos: z.array(z.string()),
  pastas_de_snapshot: z.array(z.string()),
})

export async function previaDoExpurgo(input: {
  categoria: string
  empresaId: string | null
  ate: string
  titular: string
}): Promise<RedeResult<{ linhas: number; objetos: number; snapshots: number; total: number }>> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = previaDoExpurgoSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  const v = parsed.data

  const { data, error } = await chamarRpc(supabase, 'previa_do_expurgo', {
    p_empresa: v.empresaId,
    p_categoria: v.categoria,
    p_ate: v.ate !== '' ? corteDaData(v.ate) : null,
    p_titular: v.titular !== '' ? v.titular : null,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  const lida = formaDaPrevia.safeParse(data)
  if (!lida.success) return { ok: false, erro: 'Não foi possível conferir a resposta da prévia. Tente de novo.' }
  const { linhas, objetos, snapshots, total } = lida.data
  return { ok: true, dados: { linhas, objetos, snapshots, total } }
}

export async function expurgarRetidos(input: {
  categoria: string
  empresaId: string | null
  ate: string
  titular: string
  confirmacao: string
}): Promise<RedeResult<{ linhas: number; objetosRemovidos: number; snapshotsRemovidos: number }>> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = expurgarRetidosSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  const v = parsed.data

  // A confirmação é o TOTAL da prévia; quem o confere contra o total de AGORA, sob trava, é a RPC.
  const { data, error } = await chamarRpc(supabase, 'expurgar_retidos', {
    p_empresa: v.empresaId,
    p_categoria: v.categoria,
    p_ate: v.ate !== '' ? corteDaData(v.ate) : null,
    p_titular: v.titular !== '' ? v.titular : null,
    p_confirmacao: v.confirmacao,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  const lida = formaDoExpurgo.safeParse(data)
  if (!lida.success) {
    // as linhas JÁ foram expurgadas (a RPC confirmou): sem a lista não dá para remover objeto, e isso precisa aparecer
    registrarFalha({ escopo: 'rede-empresas.expurgo-retorno', erro: new Error('expurgar_retidos devolveu fora da forma'), operador: aut.uid })
    revalidar()
    return {
      ok: true,
      aviso: 'O expurgo foi feito no banco, mas não foi possível conferir a lista de arquivos a remover. Gere a prévia de novo: se ainda houver arquivos, refaça.',
      dados: { linhas: 0, objetosRemovidos: 0, snapshotsRemovidos: 0 },
    }
  }
  const r = lida.data

  // (4) o Storage, só agora e só com a lista que a RPC devolveu: os backups da importação e as pastas de snapshot.
  const avisos: string[] = []
  let objetosRemovidos = 0
  let snapshotsRemovidos = 0
  if (r.objetos.length > 0 || r.pastas_de_snapshot.length > 0) {
    const admin = createAdminClient()
    if (r.objetos.length > 0) {
      const rem = await removerBackupsDaEmpresa(admin, r.objetos)
      objetosRemovidos = rem.removidos
      if (rem.falhas.length > 0 || rem.removidos < r.objetos.length) {
        registrarFalha({ escopo: 'rede-empresas.expurgo-backups', erro: new Error(rem.falhas.join(' | ') || 'remoção parcial'), operador: aut.uid })
        avisos.push(`${r.objetos.length - rem.removidos} arquivo(s) de backup continuam no armazenamento — o registro foi expurgado, o arquivo não saiu.`)
      }
    }
    if (r.pastas_de_snapshot.length > 0) {
      try {
        // As pastas vêm do banco na forma `empresa-<uuid>/<carimbo>-<motivo>`; sem empresa escolhida (o expurgo de snapshots
        // de todas, inclusive de empresa já removida), cada grupo sai pela sua empresa — a faxina dos .docx é por empresa.
        const porEmpresa = new Map<string, string[]>()
        for (const p of r.pastas_de_snapshot) {
          const m = /^empresa-([0-9a-f-]{36})\//.exec(p)
          if (!m) throw new Error('pasta de snapshot fora da forma')
          porEmpresa.set(m[1], [...(porEmpresa.get(m[1]) ?? []), p])
        }
        const falhas: string[] = []
        for (const [empresa, pastas] of porEmpresa) {
          const rem = await removerPastasDeSnapshot(admin, empresa, pastas)
          snapshotsRemovidos += pastas.length
          falhas.push(...rem.falhas)
        }
        const rem = { falhas }
        if (rem.falhas.length > 0) {
          registrarFalha({ escopo: 'rede-empresas.expurgo-snapshots', erro: new Error(rem.falhas.join(' | ')), operador: aut.uid })
          avisos.push('Alguns arquivos de snapshot continuam no armazenamento — o registro foi expurgado, o arquivo não saiu.')
        }
      } catch (err) {
        registrarFalha({ escopo: 'rede-empresas.expurgo-snapshots', erro: err, operador: aut.uid })
        avisos.push('Os arquivos de snapshot não puderam ser removidos do armazenamento — o registro foi expurgado, o arquivo não saiu.')
      }
    }
  }

  revalidar()
  return { ok: true, aviso: juntarAvisos(avisos), dados: { linhas: r.linhas, objetosRemovidos, snapshotsRemovidos } }
}

// ---------------------------------------------------------------------------
// 4. Remover uma empresa
// ---------------------------------------------------------------------------
const formaDaRemocao = z.object({
  apagadas: z.record(z.string(), z.number()),
  objetos_termos: z.array(z.string()),
  objetos_backups: z.array(z.string()),
  contas_sem_vinculo: z.array(z.string()),
})

export async function removerEmpresa(input: {
  empresaId: string
  confirmacao: string
}): Promise<
  RedeResult<{ linhasApagadas: number; documentosRemovidos: number; backupsRemovidos: number; contasBloqueadas: number }>
> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = removerEmpresaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  const { empresaId, confirmacao } = parsed.data

  // A MENSAGEM antes do snapshot: a empresa existe? é a de origem? a confirmação é o slug dela? Só a pré-checagem — o banco
  // confere tudo de novo, sob trava, dentro de `remover_empresa`. Evita gerar um snapshot (que pode demorar) para uma
  // confirmação errada ou para a empresa que não se remove.
  let empresas: Awaited<ReturnType<typeof listarEmpresasDaPlataforma>>
  try {
    empresas = await listarEmpresasDaPlataforma(supabase)
  } catch (err) {
    registrarFalha({ escopo: 'rede-empresas.remover-lista', erro: err, operador: aut.uid })
    return { ok: false, erro: 'Não foi possível conferir a empresa agora. Nada foi removido — tente de novo em instantes.' }
  }
  const alvo = empresas.find((e) => e.id === empresaId)
  if (!alvo) return { ok: false, erro: 'Esta empresa não existe mais. Atualize a página.' }
  if (alvo.origem) return { ok: false, erro: 'A empresa de origem do sistema não se remove.' }
  if (confirmacao !== alvo.slug) {
    return { ok: false, erro: `A confirmação não confere. Para remover a empresa, digite exatamente o endereço (slug): ${alvo.slug}` }
  }

  // (3) o PEDIDO do snapshot de segurança, pela sessão.
  const pedido = await chamarRpc(supabase, 'pedir_snapshot', { p_empresa: empresaId, p_motivo: 'antes_de_remover' })
  if (pedido.error) return { ok: false, erro: traduzErroBanco(pedido.error.message, pedido.error.code) }
  const pedidoId = formaDoPedido.safeParse(pedido.data)
  if (!pedidoId.success) return { ok: false, erro: 'O banco não devolveu o pedido do snapshot. Nada foi removido — tente de novo.' }

  // (4a) o snapshot — com o client administrativo, DEPOIS do pedido aceito pelo banco. Sem ele a RPC recusa a remoção.
  const admin = createAdminClient()
  let snapshotId: string
  try {
    snapshotId = (await gerarSnapshot(admin, { empresaId, motivo: 'antes_de_remover', pedido: pedidoId.data })).snapshotId
  } catch (err) {
    registrarFalha({ escopo: 'rede-empresas.remover-snapshot', erro: err, operador: aut.uid })
    return { ok: false, erro: 'O snapshot de segurança antes da remoção não foi concluído. NADA foi removido — tente de novo em instantes.' }
  }

  // (3b) a remoção, pela sessão, com o id que o `gerarSnapshot` devolveu. O banco recusa se o snapshot tem mais de 30 min ou
  // se a empresa mudou depois dele; a transação apaga as linhas, a empresa e grava a trilha juntas, ou não apaga nada.
  const { data, error } = await chamarRpc(supabase, 'remover_empresa', {
    p_empresa: empresaId,
    p_snapshot: snapshotId,
    p_confirmacao: confirmacao,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  const lida = formaDaRemocao.safeParse(data)
  if (!lida.success) {
    registrarFalha({ escopo: 'rede-empresas.remover-retorno', erro: new Error('remover_empresa devolveu fora da forma'), operador: aut.uid })
    revalidar()
    return {
      ok: true,
      aviso: 'A empresa foi removida, mas não foi possível conferir a lista de arquivos e contas a limpar. Avise o suporte: os documentos e backups dela podem ter ficado no armazenamento, e as contas dela não foram bloqueadas.',
      dados: { linhasApagadas: 0, documentosRemovidos: 0, backupsRemovidos: 0, contasBloqueadas: 0 },
    }
  }
  const r = lida.data

  // (4b) o que o banco não alcança, sobre a lista que ele devolveu: os `.docx`, os backups da importação e o login das contas.
  const avisos: string[] = []
  const docx = await removerDocxDaEmpresaRemovida(admin, r.objetos_termos)
  if (docx.falhas.length > 0 || docx.removidos < r.objetos_termos.length) {
    registrarFalha({ escopo: 'rede-empresas.remover-docx', erro: new Error(docx.falhas.join(' | ') || 'remoção parcial'), operador: aut.uid })
    avisos.push(`${r.objetos_termos.length - docx.removidos} documento(s) de termo continuam no armazenamento (a cópia está no snapshot).`)
  }
  const backups = await removerBackupsDaEmpresa(admin, r.objetos_backups)
  if (backups.falhas.length > 0 || backups.removidos < r.objetos_backups.length) {
    registrarFalha({ escopo: 'rede-empresas.remover-backups', erro: new Error(backups.falhas.join(' | ') || 'remoção parcial'), operador: aut.uid })
    avisos.push(`${r.objetos_backups.length - backups.removidos} arquivo(s) de backup de importação continuam no armazenamento.`)
  }

  // O BAN, no molde de `actions/admin.ts` (`updateUserById` + BAN_INDEFINIDO) e a regra da F69: só conta SEM vínculo ativo em
  // empresa nenhuma — e essa é exatamente a lista `contas_sem_vinculo` (a RPC recusa a remoção quando algum membro tem vínculo
  // em outra empresa). Falha por conta é aviso: a empresa já não existe, e o login dessas contas já não leva a empresa nenhuma.
  let bloqueadas = 0
  let semBloqueio = 0
  for (const conta of r.contas_sem_vinculo) {
    const { error: erroBan } = await admin.auth.admin.updateUserById(conta, { ban_duration: BAN_INDEFINIDO })
    if (erroBan) {
      semBloqueio++
      registrarFalha({ escopo: 'rede-empresas.remover-ban', erro: erroBan, operador: aut.uid })
    } else {
      bloqueadas++
    }
  }
  if (semBloqueio > 0) {
    avisos.push(`${semBloqueio} conta(s) da empresa removida não tiveram o login bloqueado — bloqueie pela ferramenta de usuários do suporte.`)
  }

  revalidar()
  return {
    ok: true,
    aviso: juntarAvisos(avisos),
    dados: {
      linhasApagadas: Object.values(r.apagadas).reduce((s, n) => s + n, 0),
      documentosRemovidos: docx.removidos,
      backupsRemovidos: backups.removidos,
      contasBloqueadas: bloqueadas,
    },
  }
}
