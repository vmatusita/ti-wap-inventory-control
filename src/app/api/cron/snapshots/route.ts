import { createAdminClient } from '@/lib/supabase/admin'
import { registrarFalha } from '@/lib/observabilidade'
import { cabecalhoAutorizado } from '@/lib/empresa/cron-segredo'
import { rodarRotinaSemanal } from '@/lib/empresa/rotina-semanal'

// A ROTA DA ROTINA SEMANAL DOS SNAPSHOTS (F73 · PLAN-F73 D14).
//
// O Vercel Cron (plano Pro, `vercel.json`) chama esta rota toda segunda às 06:17 UTC com `Authorization: Bearer
// <CRON_SECRET>`. O laço — para cada empresa, o snapshot semanal e a poda dos semanais além dos 8 mais novos — mora em `src/lib/empresa/rotina-semanal.ts`, o mesmo que o roteiro do ensaio roda. Os snapshots de
// outro motivo só saem pelo expurgo: a rotina não expurga nada por prazo (decisão 11/12-4).
//
// A resposta leva só contagens — nunca id, slug, nome ou caminho (o corpo vai para o log do Vercel).

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(request: Request) {
  if (!cabecalhoAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return new Response('Unauthorized', { status: 401 })
  }
  const admin = createAdminClient()
  const r = await rodarRotinaSemanal(admin, (escopo, erro) => registrarFalha({ escopo, erro }))
  return Response.json(r, { status: r.ok ? 200 : 500 })
}
