# F72B — a régua de tempo por rota (escrita ANTES de medir o "antes", 10/12/2026)

O molde é a régua da F72 (`docs/f72-evidencias/antes/regua-de-tempo.md`). O instrumento é `scripts/perf/medir.mjs` (2 passadas
de aquecimento + 11 rodadas round-robin, só GET, produção na Vercel), o mesmo conjunto de 22 rotas, sem rota nova (a F72B não
toca tela). O "antes" é a medição de hoje, com a v1.84.0 no ar e as 24 policies COM o piso (`tempo-antes.json`, nesta pasta).

Há DOIS "depois", porque o que a fase muda está no banco e não no app:
- **depois dos lotes** — as `0254`–`0257` aplicadas em produção, a v1.84.0 ainda no ar. É a medida que decide o merge
  (`F-producao/tempo-depois-lotes.json`);
- **depois do deploy e da contração** — a v1.85.0 no ar (só o registro de versões muda) e a `0258` aplicada, logo depois do smoke,
  em série (o smoke, o conferidor e o `medir.mjs` nunca juntos) (`F-producao/tempo-depois.json`).

O que a fase pode custar por request logado: NADA a mais. Cada uma das 24 policies perde um `InitPlan` (`e_admin()` ou
`pode_escrever()`, uma vez por consulta), e só nas ESCRITAS e na leitura da auditoria e do log de import (as duas SELECT das 24);
nenhuma ganha termo, nenhuma consulta ganha junção, o layout não ganha leitura. As 22 rotas medidas são GET: a maioria nem
avalia as 24. A expectativa é igual; a régua só protege contra o inesperado.

A régua (sobre os números do `tempo-antes.json` desta pasta), a mesma da F71 e da F72:
- a **mediana dos p50 das rotas logadas** depois ≤ **1,15 ×** a de antes;
- **nenhuma rota logada** com p50 depois > **max(1,30 × o p50 dela antes, o p50 dela antes + 150 ms)**;
- a porta pública (`/r/wap/relatorios/acesso`) e `/login`, pela mesma regra por rota;
- **uma remedição antes de bloquear** (o p95 com N=11 é ruído — memória da F66; a régua é sobre o p50 = `ttfb_mediana`);
- passou da régua depois da remedição: é bloqueio (ordem, "Bloqueios"). Antes do merge: `F72B-desfaz.sql` em produção. Depois
  do deploy e antes da `0258`: revert do PR e deploy, depois o `F72B-desfaz.sql`. Depois da `0258`: `F72B-desfaz.sql`. A régua
  não sobe.
