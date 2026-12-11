import { createAdminClient } from '@/lib/supabase/admin'
import { chamarRpc } from '@/lib/supabase/rpc'
import { registrarFalha } from '@/lib/observabilidade'
import { cabecalhoAutorizado } from '@/lib/empresa/cron-segredo'
import { SEMANAIS_GUARDADOS, gerarSnapshot, podarSemanais } from '@/lib/empresa/snapshot'

// A ROTINA SEMANAL DOS SNAPSHOTS (F73 · PLAN-F73 D14).
//
// O Vercel Cron (plano Pro, `vercel.json`) chama esta rota toda segunda às 06:17 UTC com `Authorization: Bearer
// <CRON_SECRET>`. Para cada empresa: o snapshot `semanal` no bucket `snapshots` e a poda dos semanais além dos 8 mais
// recentes (mais a faxina dos `.docx` que nenhum manifesto cita). Os snapshots de outro motivo (sob demanda, antes de
// remover, antes de restaurar) só saem pelo expurgo — a rotina não expurga nada por prazo (decisão 11/12-4).
//
// Idempotente: o Cron pode repetir uma execução; dois semanais na mesma semana só antecipam a poda.
// A resposta leva só contagens — nunca id, slug, nome ou caminho (o corpo vai para o log do Vercel).

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(request: Request) {
  if (!cabecalhoAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return new Response('Unauthorized', { status: 401 })
  }

  const admin = createAdminClient()
  const { data: empresas, error } = await chamarRpc(admin, 'empresas_para_snapshot')
  if (error) {
    registrarFalha({ escopo: 'cron.snapshots.empresas', erro: error })
    return Response.json({ ok: false, empresas: null }, { status: 500 })
  }

  let gerados = 0
  let linhas = 0
  let podados = 0
  let falhas = 0
  // o código de cada empresa, como empresas_para_snapshot o devolve (não é leitura do acervo)
  const ids = (empresas ?? []).map((e) => e.empresa_id)
  for (const empresaId of ids) {
    try {
      const s = await gerarSnapshot(admin, { empresaId, motivo: 'semanal', pedido: null })
      gerados += 1
      linhas += s.linhas
    } catch (erro) {
      falhas += 1
      registrarFalha({ escopo: 'cron.snapshots.gerar', erro })
      continue
    }
    try {
      const p = await podarSemanais(admin, empresaId, SEMANAIS_GUARDADOS)
      podados += p.podados
      if (p.falhas.length) {
        falhas += 1
        registrarFalha({ escopo: 'cron.snapshots.podar', erro: new Error(`${p.falhas.length} falha(s) na poda`) })
      }
    } catch (erro) {
      falhas += 1
      registrarFalha({ escopo: 'cron.snapshots.podar', erro })
    }
  }

  const corpo = { ok: falhas === 0, empresas: (empresas ?? []).length, gerados, linhas, podados, falhas }
  return Response.json(corpo, { status: falhas === 0 ? 200 : 500 })
}
