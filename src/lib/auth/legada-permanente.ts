// =============================================================================
// A LISTA PERMANENTE DA EMPRESA LEGADA NO SQL (F69B — decisão 6 do PLAN-F69B)
// =============================================================================
// Fonte ÚNICA de duas listas de funções de `public` que o catálogo vivo conhece por nome:
//
//   CHAMAM_A_LEGADA     as funções cujo CÓDIGO chama `empresa_legada()`. É VAZIA desde a F69B: a 0229 tirou a última
//                       (a observabilidade), e a empresa vem sempre do alvo ou da sessão — nunca da legada.
//   CARREGAM_O_LITERAL  as funções que carregam o literal da WAP ('00000000-0000-4000-a000-000000000001'). São duas, e só
//                       duas: a própria `empresa_legada` (que o devolve) e `empresas_com_modelo_de_termo` (o modelo de termo
//                       da WAP, sem outra empresa para ler).
//
// Quem lê: `legada-no-sql.test.ts` (reprova nos dois sentidos, pelo corpo vigente das migrations) e o espelho em SQL,
// `supabase/tests/definer_sem_tenant.sql` (`k_chamam_empresa_legada`, `k_literal_da_wap`). Mudar uma lista exige mudar
// as duas pontas no mesmo commit — é essa a catraca.
// =============================================================================

export const CHAMAM_A_LEGADA: string[] = []

export const CARREGAM_O_LITERAL = ['empresa_legada', 'empresas_com_modelo_de_termo'] as const
