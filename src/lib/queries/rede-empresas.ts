import 'server-only'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { chamarRpc } from '@/lib/supabase/rpc'

// A LEITURA DA REDE DO PILOTO na Zona destrutiva (F73): as empresas do sistema, com o que a plataforma precisa para
// operar — quantos administradores ativos, quantos membros, o último snapshot.
//
// ⚠ COM A SESSÃO DE QUEM PEDE. `empresas_da_plataforma()` (0262) é `security definer` e recusa (42501) quem não é a
// plataforma ANTES de ler qualquer coisa; passar outro client aqui (o administrativo, por exemplo) tiraria a guarda do
// caminho. O Server Component que chama já passou por `eDev` — a guarda daqui é a do banco.
//
// O `id` da empresa é a chave das ferramentas (a Server Action o recebe por prop e o devolve à RPC), e NUNCA aparece na
// tela: a pessoa lê slug e nome.

/** Uma empresa do sistema, como a plataforma a vê. `ultimoSnapshot` é nulo para a que ainda não teve snapshot. */
export type EmpresaDaPlataforma = {
  id: string
  slug: string
  nome: string
  sigla: string
  /** A empresa de ORIGEM do sistema (a primeira criada): a única que não se remove. */
  origem: boolean
  adminsAtivos: number
  membrosAtivos: number
  ultimoSnapshot: string | null
  criadaEm: string
}

const formaDaLinha = z.strictObject({
  empresa_id: z.string(),
  slug: z.string(),
  nome: z.string(),
  sigla: z.string(),
  origem: z.boolean(),
  admins_ativos: z.number(),
  membros_ativos: z.number(),
  ultimo_snapshot: z.string().nullable(),
  criada_em: z.string(),
})

/** Lê as empresas. Falha FECHADA: sem a lista (ou com a forma errada), a página mostra o erro — nunca "nenhuma empresa". */
export async function listarEmpresasDaPlataforma(client: SupabaseClient<Database>): Promise<EmpresaDaPlataforma[]> {
  const { data, error } = await chamarRpc(client, 'empresas_da_plataforma')
  if (error) throw new Error(`Falha ao listar as empresas da plataforma: ${error.message}`)
  const lidas = z.array(formaDaLinha).safeParse(data ?? [])
  if (!lidas.success) throw new Error('Falha ao conferir a resposta das empresas da plataforma.')
  return lidas.data.map((l) => ({
    id: l.empresa_id,
    slug: l.slug,
    nome: l.nome,
    sigla: l.sigla,
    origem: l.origem,
    adminsAtivos: l.admins_ativos,
    membrosAtivos: l.membros_ativos,
    ultimoSnapshot: l.ultimo_snapshot,
    criadaEm: l.criada_em,
  }))
}
