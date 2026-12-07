import 'server-only'
import { cache } from 'react'
import { recorteDe, type RecorteDeLeitura } from '@/lib/auth/recorte-leitura'
import { empresaDaSessao, lerUnidadesDaEmpresa, unidadesDaEscolhida } from '@/lib/empresa/contexto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'

// O RECORTE DA SESSÃO (F70, 07/12/2026 — PLAN-F70 decisão 6 e §2.4).
//
// A área logada lê o que a EMPRESA ESCOLHIDA alcança: as unidades dela (ativas e desativadas, `unidadesDaEscolhida`) e as
// linhas sem unidade dela (pela igualdade de empresa que `recortarPorUnidade` põe na consulta). Este é o ÚNICO lugar que
// monta o recorte da área logada a partir da sessão:
//
//   · no render (páginas, layout): `recorteDaSessao()` — memoizado por request (`cache()`), como o contexto;
//   · na Server Action: `recorteDaEmpresa(client, aut.empresaId)` — a empresa vem da GUARDA (a action não relê a sessão),
//     e as unidades são lidas uma vez, na hora.
//
// A porta pública (`src/app/r/**`) não passa por aqui: `recorteDaPorta()` (a empresa da senha recorta no banco).

/** O recorte da sessão no render — a empresa escolhida e as unidades dela. Memoizado por request. */
export const recorteDaSessao = cache(async (): Promise<RecorteDeLeitura> => {
  const [empresaId, unidades] = await Promise.all([empresaDaSessao(), unidadesDaEscolhida()])
  return recorteDe({ empresaId, unidades })
})

/** O recorte de uma Server Action: a empresa que a guarda autorizou (`aut.empresaId`) e as unidades dela, lidas agora. */
export async function recorteDaEmpresa(
  client: SupabaseClient<Database>,
  empresaId: string,
): Promise<RecorteDeLeitura> {
  return recorteDe({ empresaId, unidades: await lerUnidadesDaEmpresa(client, empresaId) })
}
