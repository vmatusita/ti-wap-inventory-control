F72B — o tempo por rota DEPOIS DA 0258 (as três fora do banco; v1.85.0, 2f5442b no ar) × o ANTES

Instrumento: node scripts/perf/medir.mjs --rotulo f72b-depois-0258 (2 aquecimentos + 11 rodadas round-robin, só GET).
Rodou em série, depois do smoke (18:27:34–18:28:14) e do conferidor (18:28:18–18:29:00): 21:29:13Z–21:31:20Z = 18:29:13–18:31:20.
Antes: antes/tempo-antes.json. Régua: antes/regua-de-tempo.md.

| rota | sessão | p50 antes (ms) | p50 depois da 0258 (ms) | Δ | teto da rota | |
|---|---|---:|---:|---:|---:|---|
| `/vercel.svg (controle estático)` | publico | 15,9 | 14,2 | -1,7 | 165,9 | ok |
| `/login` | publico | 39,7 | 34,5 | -5,2 | 189,7 | ok |
| `/r/wap/relatorios/acesso` | publico | 137,0 | 126,2 | -10,8 | 287,0 | ok |
| `/login (com sessão — sonda do getUser do proxy)` | operador | 66,4 | 65,4 | -1,0 | 216,4 | ok |
| `/ (dashboard)` | operador | 421,1 | 406,1 | -15,0 | 571,1 | ok |
| `/ativos` | operador | 379,5 | 402,4 | +22,9 | 529,5 | ok |
| `/ativos/[id]` | operador | 407,0 | 401,3 | -5,7 | 557,0 | ok |
| `/movimentacoes` | operador | 362,9 | 399,7 | +36,8 | 512,9 | ok |
| `/movimentacoes/nova` | operador | 403,0 | 356,1 | -46,9 | 553,0 | ok |
| `/itens` | operador | 423,5 | 417,0 | -6,5 | 573,5 | ok |
| `/itens/historico` | operador | 400,6 | 410,7 | +10,1 | 550,6 | ok |
| `/itens/conferencia` | operador | 374,8 | 364,0 | -10,8 | 524,8 | ok |
| `/pendencias` | operador | 469,0 | 484,4 | +15,4 | 619,0 | ok |
| `/ajuda` | operador | 405,0 | 422,6 | +17,6 | 555,0 | ok |
| `/versoes` | operador | 417,8 | 452,3 | +34,5 | 567,8 | ok |
| `/ajuda/usuarios-e-senhas` | operador | 389,7 | 413,4 | +23,7 | 539,7 | ok |
| `/ajuda/acesso-e-sessoes` | operador | 396,8 | 415,8 | +19,0 | 546,8 | ok |
| `/admin/colaboradores` | operador | 477,1 | 495,4 | +18,3 | 627,1 | ok |
| `/relatorios/geral` | operador | 678,9 | 651,1 | -27,8 | 882,6 | ok |
| `/relatorios/[filial]` | operador | 616,9 | 611,8 | -5,1 | 802,0 | ok |
| `/relatorios/gerados` | operador | 408,6 | 389,2 | -19,4 | 558,6 | ok |
| `/relatorios/gerados/[id]` | operador | 406,5 | 431,1 | +24,6 | 556,5 | ok |

A régua: mediana dos p50 das 18 rotas logadas 406,8 → 414,6 ms (razão 1,019; teto 1,15 × = 467,8 ms) — DENTRO.
Rotas acima do teto por rota: 0. Falhas: 0. Remedição: não precisou.

As três medidas da tarde, mesma régua: depois dos lotes 407,3 (17:16) · depois do deploy 439,8 (17:53, 1 min após o deploy) ·
depois da 0258 414,6 (18:29). A volta para perto do antes, com o mesmo código e o mesmo catálogo de policies, apoia a leitura de
que a alta do pós-deploy era de instância recém-criada (tempo-depois-deploy-leitura.md).
