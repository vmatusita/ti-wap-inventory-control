import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { chamarRpc } from '@/lib/supabase/rpc'
import { linhasOuFalha } from '@/lib/supabase/linhas'
import { registrarFalha } from '@/lib/observabilidade'
import { LEITURA_IDS_DO_SUPORTE_DO_SISTEMA } from '@/lib/queries/formas/admin'

// F70C (09/12/2026) — o CONJUNTO das contas do suporte do sistema (a plataforma), para o rótulo "(suporte do sistema)" em
// todo "Quem fez" (`rotularAutor`, `src/lib/autoria.ts`; PLAN-F70C D15).
//
// `ids_do_suporte_do_sistema()` (0247) é `security definer` e devolve os `profile_id` de `plataforma_admins` só para quem é
// membro ativo de alguma empresa ou é a plataforma; vazio para os demais (nunca erro). Com a SESSÃO de quem lê.
//
// `cache()` do React 19: memoiza por request no render de Server Component (uma leitura por página, por mais leitores do
// "Quem fez" que ela tenha); fora do render (Server Action) não memoiza. O `cache` guarda o erro também — por isso a função
// CAPTURA a falha, registra e devolve o conjunto VAZIO: sem a marca é cosmético, nunca acesso.
export const suporteDoSistema = cache(async (): Promise<ReadonlySet<string>> => {
  try {
    const supabase = await createClient()
    const { data, error } = await chamarRpc(supabase, 'ids_do_suporte_do_sistema')
    if (error) {
      registrarFalha({ escopo: 'autoria.suporte-do-sistema', erro: error })
      return new Set()
    }
    const r = linhasOuFalha(data, LEITURA_IDS_DO_SUPORTE_DO_SISTEMA.forma, LEITURA_IDS_DO_SUPORTE_DO_SISTEMA.rotulo)
    if (!r.ok) {
      registrarFalha({ escopo: 'autoria.suporte-do-sistema', erro: r.erro })
      return new Set()
    }
    return new Set(r.linhas.map((l) => l.id))
  } catch (err) {
    registrarFalha({ escopo: 'autoria.suporte-do-sistema', erro: err })
    return new Set()
  }
})
