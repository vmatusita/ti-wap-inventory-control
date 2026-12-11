// A GUARDA DA ROTA AGENDADA (F73 · PLAN-F73 D14/D15).
//
// A rota `/api/cron/snapshots` é PÚBLICA (o Vercel a chama de fora, sem sessão). O que a separa de quem a descobrir é
// o cabeçalho `Authorization: Bearer <CRON_SECRET>` que o Vercel envia em toda execução agendada (doc oficial, "Cron
// Jobs › Manage", lida em 11/12/2026). Sem `CRON_SECRET` no ambiente, ou com cabeçalho diferente, a rota recusa (401)
// e nada é gravado — inclusive no dia do deploy, até o Johnny gravar o segredo (D15).
//
// A comparação é em TEMPO CONSTANTE (`timingSafeEqual` sobre o sha256 dos dois lados, o que também iguala os
// comprimentos): a comparação ingênua de string para no primeiro caractere diferente e vaza, pelo tempo, quanto do
// segredo o atacante acertou. Módulo puro (route.ts do App Router só pode exportar os nomes de rota).

import { createHash, timingSafeEqual } from 'node:crypto'

/** O mínimo de caracteres que a doc do Vercel pede para o CRON_SECRET. */
export const TAMANHO_MINIMO_DO_SEGREDO = 16

export function cabecalhoAutorizado(cabecalho: string | null, segredo: string | undefined): boolean {
  if (!segredo || segredo.length < TAMANHO_MINIMO_DO_SEGREDO || !cabecalho) return false
  const esperado = createHash('sha256').update(`Bearer ${segredo}`, 'utf8').digest()
  const recebido = createHash('sha256').update(cabecalho, 'utf8').digest()
  return timingSafeEqual(esperado, recebido)
}
