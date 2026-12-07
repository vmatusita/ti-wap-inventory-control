// A IGUALDADE DE EMPRESA NAS LEITURAS (F70, 07/12/2026 — PLAN-F70 decisão 10).
//
// Desde a F70 o app sabe qual empresa a pessoa está vendo (a ESCOLHIDA da sessão, `src/lib/empresa/contexto.ts`), e toda
// leitura de tabela com `empresa_id` que não passa pelo recorte por unidade pede essa empresa como IGUALDADE: as cinco
// listas paginadas (que os índices da 0232 servem), as exportações, as consultas de detalhe das rotas (§3), os leitores
// diretos do acervo e do catálogo (§2.6), o backup "tudo" da Zona destrutiva e o `todas` do recorte nas tabelas.
//
// ⚠ ESTE É O ÚNICO TRECHO COM O LITERAL DA COLUNA NAS LEITURAS. A trava da F63 (`empresa-acervo-sem-leitura.test.ts`, a
// emenda F70) conta os usos de `daEmpresa(` por arquivo: uma leitura nova pelo helper aparece lá, com o arquivo e o motivo.
// Quem precisa da igualdade chama o helper; nunca escreve `.eq('empresa_id', …)` à mão.
//
// O que NÃO usa o helper: as `rel_*` (recebem a lista de filiais), as `security definer` (recebem `p_empresa`) e a porta
// pública (a empresa da senha, F68). A RLS continua sendo a segurança; a igualdade é o RECORTE da tela — com duas empresas
// alcançáveis (a plataforma, a conta compartilhada), a RLS mostra as duas, e a tela mostra só a escolhida.

/** O que o helper exige de uma consulta: o filtro de igualdade do PostgREST na coluna da empresa. */
type ComIgualdade<Q> = { eq(coluna: 'empresa_id', valor: string): Q }

/** A consulta com a igualdade da empresa — `empresaId` é a escolhida da sessão (ou a do próprio registro, onde a regra
 *  da rota pede). Devolve o MESMO builder, para encadear `.order()`/`.range()` como antes. */
export function daEmpresa<Q extends ComIgualdade<Q>>(consulta: Q, empresaId: string): Q {
  return consulta.eq('empresa_id', empresaId)
}
