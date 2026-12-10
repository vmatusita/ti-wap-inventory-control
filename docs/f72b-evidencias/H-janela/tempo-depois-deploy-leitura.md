F72B — o tempo por rota DEPOIS DO DEPLOY (v1.85.0, 2f5442b no ar desde 17:52:46; 0254–0257 aplicadas; a 0258 ainda não) × o ANTES

Instrumento: node scripts/perf/medir.mjs --rotulo f72b-depois-deploy (2 aquecimentos + 11 rodadas round-robin, só GET).
Rodou em série, depois do smoke (17:52:54–17:53:48): 20:53:56Z–20:56:10Z = 17:53:56–17:56:10. Sem conferidor antes (o conferidor roda depois da 0258).
Antes: antes/tempo-antes.json. Régua: antes/regua-de-tempo.md (mediana dos p50 logados ≤ 1,15 × o antes; nenhuma rota > max(1,30 ×, +150 ms)).

| rota | sessão | p50 antes (ms) | p50 depois do deploy (ms) | Δ | teto da rota | |
|---|---|---:|---:|---:|---:|---|
| `/vercel.svg (controle estático)` | publico | 15,9 | 15,1 | -0,8 | 165,9 | ok |
| `/login` | publico | 39,7 | 37,9 | -1,8 | 189,7 | ok |
| `/r/wap/relatorios/acesso` | publico | 137,0 | 136,5 | -0,5 | 287,0 | ok |
| `/login (com sessão — sonda do getUser do proxy)` | operador | 66,4 | 64,6 | -1,8 | 216,4 | ok |
| `/ (dashboard)` | operador | 421,1 | 441,1 | +20,0 | 571,1 | ok |
| `/ativos` | operador | 379,5 | 388,4 | +8,9 | 529,5 | ok |
| `/ativos/[id]` | operador | 407,0 | 436,7 | +29,7 | 557,0 | ok |
| `/movimentacoes` | operador | 362,9 | 406,9 | +44,0 | 512,9 | ok |
| `/movimentacoes/nova` | operador | 403,0 | 369,1 | -33,9 | 553,0 | ok |
| `/itens` | operador | 423,5 | 464,3 | +40,8 | 573,5 | ok |
| `/itens/historico` | operador | 400,6 | 441,5 | +40,9 | 550,6 | ok |
| `/itens/conferencia` | operador | 374,8 | 402,2 | +27,4 | 524,8 | ok |
| `/pendencias` | operador | 469,0 | 540,9 | +71,9 | 619,0 | ok |
| `/ajuda` | operador | 405,0 | 421,2 | +16,2 | 555,0 | ok |
| `/versoes` | operador | 417,8 | 443,8 | +26,0 | 567,8 | ok |
| `/ajuda/usuarios-e-senhas` | operador | 389,7 | 441,1 | +51,4 | 539,7 | ok |
| `/ajuda/acesso-e-sessoes` | operador | 396,8 | 420,0 | +23,2 | 546,8 | ok |
| `/admin/colaboradores` | operador | 477,1 | 535,4 | +58,3 | 627,1 | ok |
| `/relatorios/geral` | operador | 678,9 | 655,5 | -23,4 | 882,6 | ok |
| `/relatorios/[filial]` | operador | 616,9 | 644,2 | +27,3 | 802,0 | ok |
| `/relatorios/gerados` | operador | 408,6 | 399,4 | -9,2 | 558,6 | ok |
| `/relatorios/gerados/[id]` | operador | 406,5 | 438,4 | +31,9 | 556,5 | ok |

A régua: mediana dos p50 das 18 rotas logadas 406,8 → 439,8 ms (razão 1,081; teto 1,15 × = 467,8 ms) — DENTRO.
Rotas acima do teto por rota: 0. Falhas: 0. Remedição: não precisou.

**Leitura honesta:** a mediana subiu 32,5 ms em relação à medida depois dos lotes (407,3, mesma tarde). A medida começou 1 min 10 s
depois do /api/saude mostrar a versão nova (instâncias recém-criadas); o deploy não mudou código executável (decisão 10/12-5,
depois/so-comentario.txt: 0 arquivos com mudança fora de comentário) e o banco era o mesmo dos lotes. As públicas (sem banco por sessão)
ficaram iguais (15,1 · 37,9 · 136,5). A medida depois da 0258 (tempo-depois-0258.json) é a próxima comparação.
