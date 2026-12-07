import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { TipoMovimentacao } from '@/lib/dominio'
import { linhasDe } from '@/lib/supabase/linhas'
import { LEITURA_MOTIVOS_ATIVOS } from '@/lib/queries/formas/motivos'
import { daEmpresa } from '@/lib/empresa/igualdade'

export type Motivo = {
  codigo: string
  rotulo: string
  aplica_a: TipoMovimentacao[]
}

// Motivos ativos. `aplica_a` restringe em quais tipos de movimentacao cada
// motivo aparece (a UI filtra por isso). Ordenado por rotulo.
//
// F70 (§2.6, decisão 10): só os motivos da empresa `empresaId` (a escolhida da sessão). Com a RLS mostrando A+B a quem
// alcança as duas, o select da movimentação oferecia o motivo de B na escolhida A.
export async function listarMotivos(empresaId: string): Promise<Motivo[]> {
  const supabase = await createClient()
  const { data, error } = await daEmpresa(
    supabase.from('motivos').select(LEITURA_MOTIVOS_ATIVOS.select).eq('ativo', true),
    empresaId,
  ).order('rotulo', { ascending: true })

  if (error) throw new Error(`Falha ao listar motivos: ${error.message}`)
  return linhasDe(data, LEITURA_MOTIVOS_ATIVOS.forma, LEITURA_MOTIVOS_ATIVOS.rotulo)
}
