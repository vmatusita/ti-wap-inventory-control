// A EMPRESA LEGADA — a WAP, o tenant nº 1 (F62, 22/09/2026).
//
// Desde a F62 o cargo e o status de cada pessoa moram em `public.membros`, POR EMPRESA. A legada é a dona de todo
// cadastro anterior à virada. Desde a F70 (07/12/2026) o app NÃO a usa mais como "a empresa da operação": a empresa de
// uma leitura ou escrita sem filial é a da SESSÃO (`src/lib/empresa/contexto.ts`, `contexto_com_marca` no banco desde a F70B), e a de
// uma escrita com filial é a DA FILIAL (`empresaDaFilial`). `empresaDaOperacao()` saiu deste arquivo na F70; a catraca
// (`empresa-legada-catraca.test.ts`) reprova se ela voltar.
//
// ⚠ FONTE ÚNICA: `public.empresa_legada()` (migration 0152). Este literal é o ESPELHO dela, e
// `empresa-legada.test.ts` reprova se os dois divergirem. Quem trocar a empresa legada troca
// a função (por migration nova) e este arquivo no mesmo commit.
export const EMPRESA_LEGADA_ID = '00000000-0000-4000-a000-000000000001'
