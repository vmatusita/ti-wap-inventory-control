import 'server-only'
import { z } from 'zod'
import { ENUM } from '@/lib/supabase/enums'
import { leituraDeRelacao, leituraDeRpc } from '@/lib/supabase/leitura'

// As formas das leituras de `auth/acesso.ts` (F58 · Frente C · lote 3).

const sn = z.string().nullable()

// F70 (0231) — `contexto_da_sessao(p_empresa)`: a EMPRESA DA SESSÃO. Substitui a leitura do cargo por `papel_na_empresa`
// (F67): uma linha por empresa que a sessão alcança (membership ativa, ou a plataforma em todas), com o cargo nela e a marca
// da escolhida — `p_empresa` se for alcançável, senão a primeira (created_at, id). RPC de LEITURA (`stable`), não recibo: o
// conferidor de formas PODE chamá-la (nunca escreve), com o nulo e com a legada (a matriz `empresa-opcional`). As cinco
// colunas são NÃO nulas na função (o cargo sai de `validas`, onde `papel is not null`): a forma é `strictObject` sem
// nenhuma nulável, e uma coluna a mais no retorno é uma FUNÇÃO NOVA (a nota da F70B, PLAN-F70 §10), nunca uma recriação.
export const LEITURA_CONTEXTO_DA_SESSAO = leituraDeRpc({
  rotulo: 'auth.contexto-da-sessao',
  rpc: 'contexto_da_sessao',
  forma: z.strictObject({
    id: z.string(),
    slug: z.string(),
    nome: z.string(),
    papel: ENUM.papelUsuario,
    escolhida: z.boolean(),
  }),
  retorno: 'linhas',
  matriz: { tipo: 'empresa-opcional', empresa: 'p_empresa' },
  ordem: ['id'],
})

// `getOperador` — o que é da CONTA: o nome e o arquivamento. F62: o cargo e o status saíram
// daqui (`profiles.papel`/`profiles.ativo` congelaram — decisão iii) e moram em `membros`.
export const LEITURA_PERFIL_OPERADOR = leituraDeRelacao({
  rotulo: 'auth.perfil-operador',
  origem: 'profiles',
  select: 'nome, excluido_em',
  forma: z.strictObject({
    nome: sn,
    excluido_em: sn,
  }),
  ordem: ['id'],
})

// `getOperador` — o CARGO e o STATUS do operador logado, na membership da empresa legada (F62).
// `membros.papel` é not null (0153) e vem tipado como `PapelUsuario` pelo select, sem cast; o
// `id` é o da membership, que é a dona dos vínculos de escrita (`operador_filiais.membro_id`).
export const LEITURA_MEMBRO_OPERADOR = leituraDeRelacao({
  rotulo: 'auth.membro-operador',
  origem: 'membros',
  select: 'id, papel, ativo',
  forma: z.strictObject({
    id: z.string(),
    papel: ENUM.papelUsuario,
    ativo: z.boolean(),
  }),
  ordem: ['id'],
})
