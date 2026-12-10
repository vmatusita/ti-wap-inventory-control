F72B — o tempo por rota DEPOIS DOS LOTES (0254–0257 em produção, a v1.84.0 ainda no ar) × o ANTES

Instrumento: node scripts/perf/medir.mjs --rotulo f72b-depois-lotes (2 aquecimentos + 11 rodadas round-robin, só GET).
Rodou em série, depois do smoke (17:11:50–17:12:29) e do conferidor (17:12:43–17:13:28): date 17:16:46–17:18:47.
Antes: antes/tempo-antes.json (v1.84.0 no ar, as 24 com o piso). Régua: antes/regua-de-tempo.md (escrita antes de medir).

| rota | sessão | p50 antes (ms) | p50 depois (ms) | Δ | teto da rota | |
|---|---|---:|---:|---:|---:|---|
| `/vercel.svg (controle estático)` | publico | 15,9 | 16,1 | +0,2 | 165,9 | ok |
| `/login` | publico | 39,7 | 35,5 | -4,2 | 189,7 | ok |
| `/r/wap/relatorios/acesso` | publico | 137,0 | 137,1 | +0,1 | 287,0 | ok |
| `/login (com sessão — sonda do getUser do proxy)` | operador | 66,4 | 69,2 | +2,8 | 216,4 | ok |
| `/ (dashboard)` | operador | 421,1 | 430,9 | +9,8 | 571,1 | ok |
| `/ativos` | operador | 379,5 | 363,2 | -16,3 | 529,5 | ok |
| `/ativos/[id]` | operador | 407,0 | 408,8 | +1,8 | 557,0 | ok |
| `/movimentacoes` | operador | 362,9 | 371,2 | +8,3 | 512,9 | ok |
| `/movimentacoes/nova` | operador | 403,0 | 340,1 | -62,9 | 553,0 | ok |
| `/itens` | operador | 423,5 | 416,2 | -7,3 | 573,5 | ok |
| `/itens/historico` | operador | 400,6 | 409,0 | +8,4 | 550,6 | ok |
| `/itens/conferencia` | operador | 374,8 | 368,0 | -6,8 | 524,8 | ok |
| `/pendencias` | operador | 469,0 | 447,2 | -21,8 | 619,0 | ok |
| `/ajuda` | operador | 405,0 | 383,8 | -21,2 | 555,0 | ok |
| `/versoes` | operador | 417,8 | 395,8 | -22,0 | 567,8 | ok |
| `/ajuda/usuarios-e-senhas` | operador | 389,7 | 405,7 | +16,0 | 539,7 | ok |
| `/ajuda/acesso-e-sessoes` | operador | 396,8 | 424,7 | +27,9 | 546,8 | ok |
| `/admin/colaboradores` | operador | 477,1 | 474,8 | -2,3 | 627,1 | ok |
| `/relatorios/geral` | operador | 678,9 | 623,2 | -55,7 | 882,6 | ok |
| `/relatorios/[filial]` | operador | 616,9 | 587,3 | -29,6 | 802,0 | ok |
| `/relatorios/gerados` | operador | 408,6 | 376,6 | -32,0 | 558,6 | ok |
| `/relatorios/gerados/[id]` | operador | 406,5 | 401,3 | -5,2 | 556,5 | ok |

A régua: mediana dos p50 das 18 rotas logadas 406,8 → 407,3 ms (razão 1,001; teto 1,15 × = 467,8 ms) — DENTRO.
Rotas acima do teto por rota: 0. Remedição: não precisou (a primeira medida passou).
A maior alta: /ajuda/acesso-e-sessoes +27,9 ms; a maior queda: /movimentacoes/nova −62,9 ms. As 22 rotas são GET; a maioria não avalia nenhuma das 24.
