'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { exigirPapel, MSG_FALHA_AO_CONFERIR } from '@/lib/auth/acesso'
import {
  COOKIE_EMPRESA_ESCOLHIDA,
  COOKIE_EMPRESA_MAX_AGE_SEG,
  MSG_SEM_ACESSO_A_EMPRESA,
  lerContexto,
} from '@/lib/empresa/contexto'
import { ehUuid } from '@/lib/url-params'
import { destinoDaTroca, destinoDoRegistro } from '@/lib/empresa/destino-da-troca'
import type { ActionResult } from '@/lib/actions/erros'

// A TROCA DE EMPRESA (F70, 07/12/2026 — PLAN-F70 decisões 3 e 7). A ÚNICA escrita do cookie `empresa_escolhida`.
//
//   1. a guarda `exigirPapel(…, 'consulta')` — toda empresa do contexto tem cargo (decisão 1), então qualquer logado ativo
//      passa; quem não tem empresa nenhuma recebe a frase do desligado;
//   2. a CONFIRMAÇÃO ANTES DO COOKIE: `contexto_com_marca(p_empresa = empresaId)` (F70B; até ela `contexto_da_sessao`)
//      tem de devolver a própria empresa como escolhida. Uuid alheio, empresa sem membership ativa, a da plataforma que
//      não existe → "Você não tem acesso a essa empresa." e NADA é gravado;
//   3. o cookie (httpOnly, secure em produção, lax, path /, 180 dias) e o `redirect` para o destino — `destinoDaTroca` no
//      seletor (a rota de registro volta para a lista da área), `destinoDoRegistro` no botão do aviso (a própria rota).
//      Os dois só devolvem caminho interno remontado (sem redirecionamento aberto).
//
// O cookie NUNCA autoriza: na próxima leitura o banco confere de novo (`contexto_com_marca`), e uma empresa que deixou de
// ser alcançável cai na primeira.

const escolherEmpresaSchema = z.strictObject({
  // a mesma forma que o leitor do cookie aceita (`ehUuid`): o id vem do banco, e o banco é quem confere
  empresaId: z.string().refine((v) => ehUuid(v)),
  rota: z.string().max(2048),
  modo: z.enum(['trocar', 'abrir-registro']),
})

export type EscolherEmpresaInput = z.input<typeof escolherEmpresaSchema>

export async function escolherEmpresa(input: EscolherEmpresaInput): Promise<ActionResult> {
  const parsed = escolherEmpresaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA }
  const { empresaId, rota, modo } = parsed.data
  const empresaPedida = empresaId.trim().toLowerCase()

  const supabase = await createClient()
  const aut = await exigirPapel(supabase, 'consulta')
  if (!aut.ok) return { ok: false, erro: aut.erro }

  // a confirmação: o banco devolve a pedida como escolhida só se ela estiver no conjunto da sessão
  const d = await lerContexto(supabase, empresaPedida)
  if (d.tipo === 'falha') return { ok: false, erro: MSG_FALHA_AO_CONFERIR }
  if (d.tipo === 'semEmpresa' || d.contexto.escolhida.id !== empresaPedida) {
    return { ok: false, erro: MSG_SEM_ACESSO_A_EMPRESA }
  }

  ;(await cookies()).set(COOKIE_EMPRESA_ESCOLHIDA, empresaPedida, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_EMPRESA_MAX_AGE_SEG,
  })
  redirect(modo === 'trocar' ? destinoDaTroca(rota) : destinoDoRegistro(rota))
}
