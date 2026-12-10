# F72B — censo dos chamadores de `e_admin()`, `pode_escrever()` e `papel_atual()` (10/12/2026)

Medido nos dois bancos (conector, só leitura; `instrumentos.sql` blocos 5, 5b e 6) e no repositório em `v1.84.0` +
a ordem (`9b20efc2`). Nenhum id, nome, texto de linha ou texto de consulta sai daqui: só papel, contagem e hash.

## 1. No banco (produção e ensaio, os mesmos md5)

| onde | quem cita | como | destino |
|---|---|---|---|
| `public.e_admin()` | chama `papel_atual()` | corpo executado | sai na `0258` (é peça da contração) |
| `public.pode_escrever()` | chama `papel_atual()` | corpo executado | sai na `0258` |
| as 24 policies de escrita e `/admin` | `(select public.e_admin())` (20) / `(select public.pode_escrever())` (4) | texto de policy | saem nos lotes `0254`–`0257` |
| `public.guarda_acervo()` (139652d5…) | `e_admin()` e `e_dev()` | **só comentário** do corpo (0081) | fica — backlog da ordem |
| `public.membros_guarda_dev()` (467107f3…) | `e_admin()` | **só comentário** do corpo (0230) | fica — backlog da ordem |
| `public.profiles_guarda_dev()` (b20ddb3b…) | `e_admin()`/`e_dev()` | **só comentário** do corpo (0228) | fica — backlog da ordem |
| views, matviews, regras, defaults, CHECKs | — | 0 | — |
| gatilhos (67) | nenhum chama as três (os de `ativos`/`movimentacoes`/`lancamentos_item`/`membros`/`profiles` chamam as três guardas acima) | — | — |
| `cron.job`, `supabase_functions.hooks` | não existem | — | — |
| Edge Functions | nenhuma nos dois projetos | — | — |

Universo varrido: 255 funções em 8 esquemas (`auth`, `extensions`, `graphql_public`, `pgbouncer`, `public`, `realtime`,
`storage`, `vault`), 13 views, 67 gatilhos; extensões `pg_stat_statements`, `pgcrypto`, `plpgsql`, `supabase_vault`, `uuid-ossp`.

⚠ O Postgres NÃO registra dependência de corpo de função (`pg_depend` não liga função a função): a busca é por TEXTO, com
fronteira de palavra (`\m…\M` — sem ela, `empresas_de_admin` casaria com `e_admin`). A dependência de POLICY o Postgres
registra: o `drop function` recusa com 2BP01 se alguma policy ainda citar a função (provado na mesa: a `0258` aplica limpa
sobre a `0257` no PGlite; não aplicaria sobre a `0253`).

## 2. No `pg_stat_statements` (por papel)

| banco | hora | papel | função | forma | chamadas | formas |
|---|---|---|---|---|---:|---:|
| produção | 14:48:22 | authenticated | `papel_atual` | RPC do PostgREST (`"public"."papel_atual"(`) | 7.761 | 1 |
| produção | 15:00:50 | authenticated | `papel_atual` | idem | **7.761 (Δ 0)** | 1 |
| produção | 14:48:22 | service_role, anon | as três | qualquer | 0 | 0 |
| produção | 14:48:22 | postgres / supabase_admin | as três | qualquer | 84·41·87 / 1·1·1 | — (dono e painel; fora do critério da janela) |
| ensaio | 14:49:26 | authenticated, service_role, anon | as três | qualquer | 0 | 0 |

`dealloc` 9 e `stats_reset` 2026-07-09 12:30:38-03 iguais nas duas leituras de produção; `track = top`.

**O achado (diverge do fato 6 do cabeçalho).** As 7.761 são o `lerPapel()` de ANTES da F67: `supabase.rpc('papel_atual')`
nasceu em `fca9ba25` (F21, 29/07/2026; o `stats_since` da forma é 30/07 08:00) e saiu em `37b95248` (F67, 13/11/2026 —
"o app passa a empresa a toda RPC por empresa"; primeira tag com ele: `v1.73.0`). Desde então nenhuma versão no ar chama a
RPC (a Skew Protection não alcança um mês). É contador HISTÓRICO, não chamador: Δ 0 em 12 minutos de app no ar; a janela
da `0258` (T0 → ≥ 30 min → T1) é a prova formal — o número tem de ser o MESMO em T0 e T1.

## 3. No repositório (`v1.84.0`)

| área | o que cita | chama? |
|---|---|---|
| `src/**` (fora de teste) | comentários (31 arquivos com descrição de hoje — `comentarios.md`), a entrada `papel_atual` do mapa `src/lib/supabase/rpc.ts:211` (tipo, sem chamada), `src/lib/types/database.ts` (3 entradas geradas) | **não** — `git grep` de `rpc('papel_atual'`/`chamarRpc(…, 'papel_atual'` vazio |
| `scripts/**` (fora de teste) | `conta-a-conta.mjs` (os blocos F66/F67/F72 chamam as três DENTRO do SQL da prova — instrumento manual da fase dele, não roda em operação; depois da `0258` não roda mais), `mutacoes.mjs` (o injetor), `corpo-vigente.mjs`/`medir-guarda.mjs`/`medir-rls.mjs`/`smoke/checagens.ts` (só comentário, mensagem ou regex sobre plano) | **não** em operação |
| `.github/**` | nada | não |
| testes e roteiros | `travas-roteiros.md` (391 ocorrências em 37 arquivos SQL) e `travas-injetor-testes.md` (38 mutações; 115 ocorrências em 26 arquivos de teste/script) | só no CI e na mesa |

Conclusão: **nenhum chamador real** fora das próprias peças (as duas funções que chamam `papel_atual()` e as 24 policies).
A `0258` fica liberada para o CI e o ensaio; em produção, depois do deploy, da prova estática no SHA do merge e da janela.
