import 'server-only'
import { z } from 'zod'
import { leituraDeRpc } from '@/lib/supabase/leitura'

// F71 (0248 · PLAN-F71 decisão 2) — a partir de quando a empresa ESCOLHIDA vê as versões do sistema
// (`versoes_visiveis_desde(p_empresa)`). Um escalar: a `date` do Postgres chega como texto `AAAA-MM-DD` (o mesmo formato
// das datas do registry, comparadas como texto em `src/lib/versoes/visiveis.ts`), ou NULL para a empresa de origem (a lista
// inteira). Fora disso é "não deu para saber" — a página lança, nunca mostra tudo nem nada calado.
//
// RPC de LEITURA (`stable`): o conferidor de formas PODE chamá-la (com a legada, que é a origem — o NULL).
export const LEITURA_VERSOES_VISIVEIS_DESDE = leituraDeRpc({
  rotulo: 'versoes.visiveis-desde',
  rpc: 'versoes_visiveis_desde',
  forma: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  retorno: 'valor',
  matriz: { tipo: 'empresa-legada', empresa: 'p_empresa' },
})
