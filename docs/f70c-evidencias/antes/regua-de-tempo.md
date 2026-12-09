# F70C — a régua de tempo por rota (escrita ANTES de medir o "antes", 09/12/2026 ~09:33)

O molde é o §5 do `PLAN-F70B.md`. O instrumento é `scripts/perf/medir.mjs` (2 passadas de aquecimento + 11 rodadas
round-robin, só GET, produção na Vercel). O "antes" é a medição de hoje, com a v1.81.0 no ar (`tempo-antes.json`); o
"depois" é a mesma medição com a v1.82.0 no ar, logo depois do deploy.

O que a fase pode custar por request logado: o conjunto do rótulo "(suporte do sistema)" (uma RPC `stable`, lida UMA vez
por request por `cache()`, só nas rotas que mostram quem fez) e, em Administração › Usuários, a leitura dos domínios (uma RPC
por request da página). Nenhuma policy muda; nenhuma consulta de lista ganha junção.

A régua (sobre os números do `tempo-antes.json` desta pasta):
- a **mediana dos p50 das rotas logadas** depois ≤ **1,15 ×** a de antes;
- **nenhuma rota logada** com p50 depois > **max(1,30 × o p50 dela antes, o p50 dela antes + 150 ms)**;
- a porta pública (`/r/wap/relatorios/acesso`) e `/login`, pela mesma regra por rota;
- **uma remedição antes de bloquear** (o p95 com N=11 é ruído — memória da F66; a régua é sobre o p50);
- passou da régua depois da remedição: é bloqueio (ordem, "Bloqueios"): reverter o deploy se a diferença for de
  experiência, registrar a medição e corrigir por PR novo. A régua não sobe.
