// O PERTENCIMENTO DO RECURSO AO ESCOPO DE QUEM PEDE — a fechadura da F54, que COMPARA de verdade desde a F70.
//
// `urlBackup` emite uma URL assinada para o dump de um import, e `listarImportLogs` devolve o histórico de imports. Desde a
// F70 o app conhece a empresa da sessão: o ESCOPO do ator é a empresa ESCOLHIDA e o do recurso é a empresa da linha de
// `import_logs` (`empresa_id`). Um log de outra empresa alcançável (a plataforma, a conta compartilhada) NÃO pertence ao
// escopo: `urlBackup` o recusa ("Este backup é de outra empresa.") e a lista nem o mostra.
//
// ⚠ POR QUE ESTA É A CADEIA QUE IMPORTA, e por que arrumar o bucket não a fecha.
// A URL assinada é emitida PELO SERVIDOR, com a credencial de quem já passou por `exigirAdmin`. Desde a F67B o bucket
// decide pela EMPRESA DO CAMINHO, e o backup antigo (sem empresa no caminho) só o admin da WAP lê; esta fechadura é a 2ª
// linha, no código, antes de a URL nascer.
//
// ⚠ E O QUE ELA NÃO É: `return true`. `pertenceAoEscopo` é uma COMPARAÇÃO de verdade, provada por PRESENÇA (os dois pontos a
// chamam) e por EFEITO (escopos diferentes → `false`) — as duas metades de `pertencimento.test.ts`.

/**
 * O escopo de gestão — "de quem é esta linha": o id da EMPRESA.
 *
 * Objeto, e não string, de propósito: ele pode ganhar campos (o papel dentro da empresa) sem mudar a assinatura de quem o
 * compara.
 */
export type EscopoDeGestao = {
  /** O id (uuid) da empresa. */
  readonly empresa: string
}

/**
 * O escopo de quem está pedindo: a empresa ESCOLHIDA da sessão (F70) — `aut.empresaId` nas actions, `empresaDaSessao()`
 * nas páginas. O id vem do chamador, que o leu UMA vez da guarda.
 */
export function escopoDeGestaoAtual(empresaId: string): EscopoDeGestao {
  return { empresa: empresaId }
}

/**
 * O escopo a que pertence uma linha de `import_logs`: a empresa dela (`empresa_id`). O `select` de quem chama traz a coluna.
 */
export function escopoDoImportLog(linha: { id: string; empresa_id: string }): EscopoDeGestao {
  return { empresa: linha.empresa_id }
}

/**
 * O recurso pertence ao escopo de quem pede? Uma COMPARAÇÃO pelo valor, não pela identidade do objeto.
 */
export function pertenceAoEscopo(ator: EscopoDeGestao, recurso: EscopoDeGestao): boolean {
  return ator.empresa === recurso.empresa
}
