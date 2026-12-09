# F71 — a régua de tempo por rota (escrita ANTES de medir o "antes", 09/12/2026)

O molde é a régua da F70C (`docs/f70c-evidencias/antes/regua-de-tempo.md`, §5 do `PLAN-F70B.md`). O instrumento é
`scripts/perf/medir.mjs` (2 passadas de aquecimento + 11 rodadas round-robin, só GET, produção na Vercel). O "antes" é a
medição de hoje, com a v1.82.0 no ar (`tempo-antes.json`); o "depois" é a mesma medição com a v1.83.0 no ar, logo depois do
deploy e do smoke, em série (o smoke, o conferidor e o `medir.mjs` nunca juntos).

O conjunto de rotas ganha, ANTES deste "antes", as três que a fase toca: `/versoes` e duas páginas de ajuda que a fase
reescreve (`/ajuda/usuarios-e-senhas` e `/ajuda/acesso-e-sessoes`). O "antes" e o "depois" cobrem as mesmas rotas.

O que a fase pode custar por request logado: em `/versoes`, UMA RPC `stable` (`versoes_visiveis_desde`) por render, lida uma
vez por request por `cache()`, e só para quem não é a plataforma; nas páginas de ajuda, nenhuma leitura nova (o texto é
estático). Nenhuma policy muda; nenhuma consulta de lista ganha junção; o layout não ganha leitura.

A régua (sobre os números do `tempo-antes.json` desta pasta):
- a **mediana dos p50 das rotas logadas** depois ≤ **1,15 ×** a de antes;
- **nenhuma rota logada** com p50 depois > **max(1,30 × o p50 dela antes, o p50 dela antes + 150 ms)** — `/versoes`
  incluída, pela mesma regra;
- a porta pública (`/r/wap/relatorios/acesso`) e `/login`, pela mesma regra por rota;
- **uma remedição antes de bloquear** (o p95 com N=11 é ruído — memória da F66; a régua é sobre o p50 = `ttfb_mediana`);
- passou da régua depois da remedição: é bloqueio (ordem, "Bloqueios"): reverter o deploy, registrar a medição e corrigir
  por PR novo. A régua não sobe.
