import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { chamarRpc } from '../supabase/rpc'
import { SEMANAIS_GUARDADOS, gerarSnapshot, podarSemanais } from './snapshot'

// A ROTINA SEMANAL DOS SNAPSHOTS (F73 · PLAN-F73 D14) — o laço, separado da rota para que a rota agendada
// (`src/app/api/cron/snapshots/route.ts`) e o roteiro do ensaio (`scripts/smoke/ensaio-f73.ts semanal`) rodem O MESMO
// código: "o caminho semanal" da prova é este, não uma cópia. Sem `server-only` de propósito (o roteiro o importa); quem
// registra a falha é o chamador (`aoFalhar`), porque `observabilidade.ts` é só do servidor.
//
// Para cada empresa de `empresas_para_snapshot()`: o snapshot `semanal` e a poda dos semanais além dos 8 mais novos (mais a
// faxina dos `.docx` que nenhum manifesto cita). Os snapshots de outro motivo só saem pelo expurgo (decisão 11/12-4).
// Idempotente: o Cron pode repetir uma execução; dois semanais na mesma semana só antecipam a poda.

type Admin = SupabaseClient<Database>

export type ResultadoDaRotina = {
  ok: boolean
  empresas: number | null
  gerados: number
  linhas: number
  podados: number
  falhas: number
}

export async function rodarRotinaSemanal(
  admin: Admin,
  aoFalhar: (escopo: string, erro: unknown) => void,
): Promise<ResultadoDaRotina> {
  const { data: empresas, error } = await chamarRpc(admin, 'empresas_para_snapshot')
  if (error) {
    aoFalhar('cron.snapshots.empresas', error)
    return { ok: false, empresas: null, gerados: 0, linhas: 0, podados: 0, falhas: 1 }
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
      aoFalhar('cron.snapshots.gerar', erro)
      continue
    }
    try {
      const p = await podarSemanais(admin, empresaId, SEMANAIS_GUARDADOS)
      podados += p.podados
      if (p.falhas.length) {
        falhas += 1
        aoFalhar('cron.snapshots.podar', new Error(`${p.falhas.length} falha(s) na poda`))
      }
    } catch (erro) {
      falhas += 1
      aoFalhar('cron.snapshots.podar', erro)
    }
  }
  return { ok: falhas === 0, empresas: ids.length, gerados, linhas, podados, falhas }
}
