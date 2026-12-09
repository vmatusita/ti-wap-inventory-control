// F70C (09/12/2026) — o "(suporte do sistema)" em todo "Quem fez" (PLAN-F70C §2.4, D15; a tabela §3.3).
//
// Módulo PURO e isomórfico (sem `server-only`, sem Supabase): os leitores do "Quem fez" (queries de movimentação, anotação,
// lançamento de item, termo, relatório gerado, trilha, histórico de import, o filtro de autores) trazem o id do autor e
// rotulam AQUI, pelo CONJUNTO das contas da plataforma — `suporteDoSistema()` (`src/lib/queries/suporte-do-sistema.ts`, que
// lê `ids_do_suporte_do_sistema()` uma vez por request). Nunca por heurística: até a F70B o filtro de autores da Auditoria
// rotulava "sem membership em empresa nenhuma", o que pegaria também o perfil de auto-cadastro que nunca entrou numa empresa.
//
// O rótulo é cosmético, nunca acesso: conjunto vazio (a leitura falhou) → o nome sai sem a marca.

export const ROTULO_SUPORTE_DO_SISTEMA = '(suporte do sistema)'

/**
 * O nome que o "Quem fez" mostra. `nome` nulo → `null` (a tela mostra o traço); `autorId` nulo (linha antiga, a porta
 * pública) → o nome como veio; o autor no conjunto da plataforma → `"<nome> (suporte do sistema)"`.
 */
export function rotularAutor(
  nome: string | null | undefined,
  autorId: string | null | undefined,
  conjunto: ReadonlySet<string>,
): string | null {
  if (nome == null) return null
  if (autorId && conjunto.has(autorId)) return `${nome} ${ROTULO_SUPORTE_DO_SISTEMA}`
  return nome
}
