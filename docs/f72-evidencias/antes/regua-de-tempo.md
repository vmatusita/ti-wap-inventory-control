# F72 — a régua de tempo por rota (escrita ANTES de medir o "antes", 10/12/2026)

O molde é a régua da F71 (`docs/f71-evidencias/antes/regua-de-tempo.md`). O instrumento é `scripts/perf/medir.mjs` (2 passadas
de aquecimento + 11 rodadas round-robin, só GET, produção na Vercel), o mesmo conjunto de 22 rotas da F71, sem rota nova (a
F72 não toca tela). O "antes" é a medição de hoje, com a v1.83.0 no ar e as 19 policies COM o piso (`tempo-antes.json`).

Há DOIS "depois", porque o que a fase muda está no banco e não no app:
- **depois dos applies** — os cinco lotes aplicados em produção, a v1.83.0 ainda no ar (o app não mudou; o que mudou foi a
  policy). É a medida que decide o merge (`G-producao/tempo-depois-applies.json`);
- **depois do deploy** — a v1.84.0 no ar (só o registro de versões muda), logo depois do smoke, em série (o smoke, o
  conferidor e o `medir.mjs` nunca juntos).

O que a fase pode custar por request logado: NADA a mais. Cada policy das 19 perde um `InitPlan` (`papel_atual()`, uma vez
por consulta); nenhuma ganha termo, nenhuma consulta ganha junção, o layout não ganha leitura. A expectativa é igual ou
menor; a régua só protege contra o inesperado (um plano que mude de forma sem o initplan).

A régua (sobre os números do `tempo-antes.json` desta pasta), a mesma da F71:
- a **mediana dos p50 das rotas logadas** depois ≤ **1,15 ×** a de antes;
- **nenhuma rota logada** com p50 depois > **max(1,30 × o p50 dela antes, o p50 dela antes + 150 ms)**;
- a porta pública (`/r/wap/relatorios/acesso`) e `/login`, pela mesma regra por rota;
- **uma remedição antes de bloquear** (o p95 com N=11 é ruído — memória da F66; a régua é sobre o p50 = `ttfb_mediana`);
- passou da régua depois da remedição: é bloqueio (ordem, "Bloqueios"). Antes do merge: `F72-desfaz.sql` em produção. Depois
  do deploy: revert do PR e deploy primeiro, depois o `F72-desfaz.sql`. A régua não sobe.
