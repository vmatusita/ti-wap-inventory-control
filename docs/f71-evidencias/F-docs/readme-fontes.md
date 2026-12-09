# `docs/README.md` — trecho → fonte (F71, Frente F, decisão 8)

Medido em 09/12/2026. Só leitura de arquivos; nenhum banco foi aberto.

| Trecho novo ou mudado | Fonte |
|---|---|
| As sete categorias e a ordem (Documentos vivos, Decisões de arquitetura, Planos, Registros datados, Catálogo, Exploração, Histórico) | `PLAN-F71.md` decisão 8, 1º marcador |
| Os títulos `## Documentos vivos` e `## Decisões de arquitetura` exatos | `scripts/docs/docs-vivos.test.ts:119-123` (`linksDaSecao(indice, 'Documentos vivos')` e `'Decisões de arquitetura'`); `:97-109` (todo link `.md` do corpo da seção vira vivo — por isso a seção só linka os vivos) |
| ADRs vivos só no cabeçalho, até o primeiro `## ` | `docs-vivos.test.ts:112-115` (`cabecalho`) e `:125`; `PLAN-F71.md` decisão 8 |
| `DIVIDA-TECNICA.md`, `BACKLOG-UX.md`, `DECISOES.md` em "Registros datados"; `PLANO-MULTIEMPRESA.md` em "Planos" | `PLAN-F71.md` decisão 8, "Mudam de categoria" (medido lá: cada seção tem data) |
| "o próprio `BACKLOG-UX.md` o diz" | `PLAN-F71.md` decisão 8 |
| Os dois documentos do catálogo "superados pelo plano" | `PLAN-F71.md` decisão 8; `PLANO-MULTIEMPRESA.md` §1 decisão 1 (já citada no texto de antes) |
| Exploração: "nenhum trata de multiempresa", `grep -c multiempresa` = 0 em cada um | `PLAN-F71.md` decisão 8 (fato 8) + medição desta frente: `grep -c -i multiempresa` nos dois arquivos deu 0 e 0 |
| Exploração: "não existe `src/lib/espelho/` nem migration `espelho_*`" | `ls src/lib` (sem `espelho/`) e `ls supabase/migrations \| grep -i espelho` (vazio), 09/12/2026 |
| Exploração: data 11/08/2026 do `PLANO-ESPELHO-SHAREPOINT.md` | `docs/PLANO-ESPELHO-SHAREPOINT.md:3` ("proposta v2 … 11/08/2026") |
| "153 documentos `.md`" | `ls docs/*.md \| wc -l` = 153 (09/12/2026) |
| `PLANEJAMENTO.md`: "a nº 2 vale pelo que está vivo nela"; stack e porquê, o que fica de fora, custos, definição de pronto (§2, §6); o que era de julho está marcado como histórico no documento | `PLAN-F71.md` decisão 6 (o texto do documento é de outro agente da Frente F) |
| `ESPECIFICACAO.md` "com a camada de empresa" | `PLAN-F71.md` decisão 5 e a ordem F71, Frente F, item 1 |
| `RUNBOOK-ALARME.md`: "as doze checagens (a 13ª e a 14ª ainda não estão nele)" | `docs/RUNBOOK-ALARME.md:10,19,87,233` (doze; sem `kit_motivo_orfao` nem a 14ª); `scripts/smoke/alarme.test.mts:374`; MATRIZ R-ACC-212. PENDÊNCIA: o runbook segue em "doze" e não é deste arquivo |
| `DECISOES-INDICE.md`: gerado por `scripts/docs/indice-decisoes.mjs`, nunca à mão; o teste reprova se não for idêntico | `PLAN-F71.md` decisão 9; cabeçalho de `scripts/docs/indice-decisoes.mjs` (linhas 1-16) |
| Linha nova em "Comece…": mudar quem vê as versões / escrever na ajuda sobre a empresa → `ARQUITETURA.md` §10 | `PLAN-F71.md` decisão 7 (as duas linhas do §10) |
| Seção F71: v1.83.0; `versoes_visiveis_desde` (`0248`); plataforma e empresa de origem veem tudo | fatos medidos da fase; `supabase/migrations/0248_versoes_por_empresa.sql`; `PLAN-F71.md` decisão de 09/12-5 |
| Seção F71: `REVOGADAS` busca normalizada; `CITACOES` com `n` exato e motivo; descrição de hoje disfarçada de citação é proibida | `docs-vivos.test.ts:30-69, 75-90`; a ordem desta frente |
| Seção F71: `claude-md-mapa.test.ts` (aninhados = disco, topos de `src/lib`, `src/components` e `src/app`, teto de bytes; subir o teto exige ata) | `PLAN-F71.md` decisão 10 |
| Seção F71: `indice-decisoes.test.ts` regera em memória | `PLAN-F71.md` decisão 9 |
| Seção F71: arquivos de `visiveis.ts`, `queries/versoes.ts`, `versoes/page.tsx`; `visiveis.test.ts`; `supabase/tests/versoes_por_empresa.sql` | fatos medidos da fase; `ls src/lib/versoes supabase/tests` |
| Seção F71: `registry.test.ts` (acima da 1.82.0, sem a sigla da empresa e sem filial ou fornecedor nomeado) | fatos medidos da fase |
| Seção F71: `sem-empresa.test.ts`, `sem-sigla.test.ts`, `espelho-dominios.test.ts`; domínios → "aba Domínios de Administração › Usuários" | fatos medidos da fase; `PLAN-F71.md` decisão 7 (linha "quero escrever na ajuda") |
| Seção F71: `supabase/rollback/F71-desfaz.sql` roda imediatamente antes do `F70C-desfaz.sql`; `f71_rollback.sql`, `rollback-f71.test.ts` | fatos medidos da fase; `ls supabase/rollback supabase/tests src/lib/validators` |
| Seção F71: decisões 09/12-5, 09/12-6, 09/12-7 | fatos medidos da fase |
| Regra 4 de "Regras para quem escreve": "item 8 do `CLAUDE.md`" (era "item 7") | `CLAUDE.md` da raiz: a regra de versão é a nº 8 |
| Regras 5 a 8 (novas; as 1 a 4 mantêm o número) | `PLAN-F71.md` decisões 8, 9 e a ordem desta frente |
| Histórico: uma linha por fase; relatório, plano, ordem e pasta conferidos em disco | `ls docs`, `ls docs/prompts` (o script gerador falha se um link não existe) |
| Histórico: `RELATORIO-F70C.md` existe (o texto de antes dizia "a escrever no fechamento") | `ls docs/RELATORIO-F70C.md` |
| Histórico: `RELATORIO-F71.md` "a escrever no fechamento" | `PLAN-F71.md` (a F71 ainda não tem relatório); a ordem da fase |
| Histórico: `aa-evidencias/` e `eky-evidencias/` em linha própria, sem descrição | `ls -d docs/*-evidencias` (existem; o texto de antes não as citava) |

Todo o texto que descrevia o conteúdo de cada pasta, plano e relatório (os dois parágrafos de 9.674 e 5.154 caracteres) foi movido **sem
reescrita** para a última coluna da linha da fase, ou para as "Notas gerais"; a única mudança de conteúdo foi tirar o prefixo
"Desde a F69B, " etc. quando a linha da fase já diz a fase.

Conferência: `node docs/f71-evidencias/F-docs/conferir-links.mjs` → [`readme-links.txt`](readme-links.txt): 44 links e 361 nomes de arquivo ou pasta antes;
274 links e 541 depois; **0 perdidos**.

| F71 "aplicar ou desfazer": Anexo F71 + app primeiro | `supabase/rollback/F71-desfaz.sql:4-6`; `docs/RUNBOOK-BANCO.md:3083-3087`; 0248 bloco ROLLBACK |
| Exploração: "medido antes de qualquer cabeçalho novo" | `grep -c multiempresa` = 0 nos dois (09/12/2026); PLAN-F71 decisão 8. PENDÊNCIA: o cabeçalho de status nos dois arquivos não é deste README; ao escrevê-lo, sem a palavra "multiempresa" |
