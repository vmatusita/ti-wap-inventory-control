import 'server-only'
import { z } from 'zod'
import { reciboDeRpc } from '@/lib/supabase/leitura'

// A forma do retorno de `dev_checagens_integridade` (F58 · Frente C · lote 2).
//
// RECIBO, não leitura de conferidor: a conta de PRODUÇÃO que o conferidor de formas usa é
// `admin`, e a RPC recusa quem não é `dev` (`if not public.e_dev() then raise …`, migration
// 0138) — o conferidor nunca vai poder chamá-la. A forma é provada contra o CORPO VIVO
// (`scripts/db/corpo-vigente.mjs`, migration 0138 §1 `checagens_integridade_nucleo`): as doze
// peças devolvem `chave` (literal `'…'::text`), `total` (`count(*)::bigint`) e `amostra`
// (`coalesce((array_agg(…))[1:5], array[]::text[])`) — as três SEMPRE não-nulas, mesmo grupo
// vazio. Bate exatamente com o tipo gerado (`Returns: { amostra: string[]; chave: string;
// total: number }[]`, sem entrada em `COLUNAS_DE_RETORNO_ANULAVEIS`).
export const LEITURA_CHECAGENS_INTEGRIDADE = reciboDeRpc({
  rotulo: 'dev.checagens-integridade',
  rpc: 'dev_checagens_integridade',
  forma: z.strictObject({
    chave: z.string(),
    total: z.number(),
    amostra: z.array(z.string()),
  }),
})

// F70C (0247) — as contas do SUPORTE DO SISTEMA (`contas_da_plataforma`), o card só-leitura do /dev. RECIBO, pelo mesmo
// motivo da forma acima: a função recusa quem não é a plataforma (42501) e a conta do conferidor é `admin`. Provada contra
// o corpo vivo: `nome` (profiles.nome, anulável), `email` e `ultimo_acesso` (left join em auth.users) saem NULL em casos
// normais (`COLUNAS_DE_RETORNO_ANULAVEIS`); `banido` é `coalesce(…, false)`; `desde` é `plataforma_admins.created_at`.
export const LEITURA_CONTAS_DA_PLATAFORMA = reciboDeRpc({
  rotulo: 'dev.contas-da-plataforma',
  rpc: 'contas_da_plataforma',
  forma: z.strictObject({
    id: z.string(),
    nome: z.string().nullable(),
    email: z.string().nullable(),
    ultimo_acesso: z.string().nullable(),
    banido: z.boolean(),
    desde: z.string(),
  }),
})

// F70C (0246) — a 14ª checagem, `login_divergente_do_vinculo` (`dev_checagem_login_divergente`): uma linha (chave, total),
// NUNCA amostra. RECIBO (só a plataforma a chama). FORA DO ALARME por decisão da ordem F70C: mora no diagnóstico do /dev.
export const LEITURA_CHECAGEM_LOGIN_DIVERGENTE = reciboDeRpc({
  rotulo: 'dev.checagem-login-divergente',
  rpc: 'dev_checagem_login_divergente',
  forma: z.strictObject({
    chave: z.string(),
    total: z.number(),
  }),
})
