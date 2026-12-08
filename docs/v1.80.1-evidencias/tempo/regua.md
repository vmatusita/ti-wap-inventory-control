# A régua do PLAN-v1.80.1 §3 (R1, R2) — antes.json × depois.json

Gerado por um script de leitura (os dois JSON desta pasta). Teto: R1 = 0,5 × o p50 antes; R2 = max(1,15 × antes, antes + 40 ms).

| Rota | régua | p50 antes (ms) | p50 depois (ms) | p95 depois (ms) | teto (ms) | antes ÷ depois | passa |
|---|---|---:|---:|---:|---:|---:|:---:|
| `/vercel.svg (controle estático)` | R2 | 20.5 | 15.2 | 45.4 | 60.5 | 1.3× | ✓ |
| `/login` | R2 | 47 | 37.4 | 56.9 | 87.0 | 1.3× | ✓ |
| `/r/wap/relatorios/acesso` | R2 | 169.3 | 134.5 | 171.5 | 209.3 | 1.3× | ✓ |
| `/login (com sessão — sonda do getUser do proxy)` | R2 | 85.4 | 68.5 | 190.7 | 125.4 | 1.2× | ✓ |
| `/ (dashboard)` | R1 | 4488.8 | 434.9 | 553.4 | 2244.4 | 10.3× | ✓ |
| `/ativos` | R1 | 4380.6 | 369.1 | 609 | 2190.3 | 11.9× | ✓ |
| `/ativos/[id]` | R1 | 4496.8 | 398.3 | 671.9 | 2248.4 | 11.3× | ✓ |
| `/movimentacoes` | R1 | 4254.8 | 405.9 | 540.9 | 2127.4 | 10.5× | ✓ |
| `/movimentacoes/nova` | R1 | 4422.7 | 354.6 | 437.1 | 2211.3 | 12.5× | ✓ |
| `/itens` | R1 | 4276 | 416.6 | 517.6 | 2138.0 | 10.3× | ✓ |
| `/itens/historico` | R1 | 4315.2 | 386.1 | 443.3 | 2157.6 | 11.2× | ✓ |
| `/itens/conferencia` | R1 | 4314.4 | 391 | 430.7 | 2157.2 | 11.0× | ✓ |
| `/pendencias` | R1 | 4527.3 | 509.2 | 594.4 | 2263.7 | 8.9× | ✓ |
| `/ajuda` | R1 | 4693.5 | 386.3 | 443.2 | 2346.8 | 12.1× | ✓ |
| `/admin/colaboradores` | R1 | 4653.7 | 474.8 | 544.5 | 2326.8 | 9.8× | ✓ |
| `/relatorios/geral` | R1 | 5414.8 | 665.6 | 1122.6 | 2707.4 | 8.1× | ✓ |
| `/relatorios/[filial]` | R1 | 4779.9 | 676.1 | 1029.7 | 2389.9 | 7.1× | ✓ |
| `/relatorios/gerados` | R1 | 4443.6 | 410.1 | 453.1 | 2221.8 | 10.8× | ✓ |
| `/relatorios/gerados/[id]` | R1 | 4505.9 | 426 | 586.7 | 2252.9 | 10.6× | ✓ |

R1: cada logada ≤ 0,5× antes: PASSA · mediana dos 15 p50 logados = 410.1 ms (≤ 1.000: PASSA)
R2: públicas ≤ max(1,15×, +40 ms): PASSA
falhas do medir (soma): 0
janela antes: 2026-12-08T12:05:16.220Z → 2026-12-08T12:20:30.193Z · depois: 2026-12-08T12:31:56.503Z → 2026-12-08T12:34:04.538Z
