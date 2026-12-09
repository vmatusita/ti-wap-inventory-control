import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { chamarRpc } from '@/lib/supabase/rpc'
import { valorOuFalha } from '@/lib/supabase/linhas'
import { registrarFalha } from '@/lib/observabilidade'
import { LEITURA_VERSOES_VISIVEIS_DESDE } from '@/lib/queries/formas/versoes'

// F71 (09/12/2026 · PLAN-F71 decisão 2; decisão 09/12-5 do Johnny) — a partir de quando a empresa vê as versões do
// sistema. `versoes_visiveis_desde(p_empresa)` (0248) devolve NULL para a empresa de ORIGEM (a lista inteira) e o dia em
// que as outras foram criadas (fuso de São Paulo). Com a SESSÃO de quem lê: a guarda do banco (`papel_na_empresa`) recusa
// quem não é membro ativo da empresa pedida (42501).
//
// A PLATAFORMA (o suporte do sistema) não chama: a página decide antes (`eDev(papel)`) e mostra a lista inteira.
//
// FALHA FECHA: erro do banco ou forma recusada LANÇA — o `error.tsx` de `(app)` mostra o painel de erro. Nunca "tudo" (uma
// empresa nova leria o histórico de outra) nem "nada" calado. `cache()` do React 19: uma chamada por request no render.
export const versoesVisiveisDesde = cache(async (empresaId: string): Promise<string | null> => {
  const supabase = await createClient()
  const { data, error } = await chamarRpc(supabase, 'versoes_visiveis_desde', { p_empresa: empresaId })
  if (error) {
    registrarFalha({ escopo: 'versoes.visiveis-desde', erro: error })
    throw new Error('Não foi possível saber a partir de quando esta empresa vê as versões.')
  }
  const lido = valorOuFalha(data, LEITURA_VERSOES_VISIVEIS_DESDE.forma, LEITURA_VERSOES_VISIVEIS_DESDE.rotulo)
  if (!lido.ok) throw lido.erro
  return lido.valor
})
