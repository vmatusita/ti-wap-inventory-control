# RELATÓRIO v1.80.1 — As telas abrem mais rápido

Entrega avulsa de desempenho (PATCH, regra 8), 08/12/2026. Plano: [`PLAN-v1.80.1.md`](PLAN-v1.80.1.md) (a régua R1–R5
foi escrita antes de medir). Ata: [`DECISOES.md`](DECISOES.md) (2026-12-08 · v1.80.1). Evidências:
[`v1.80.1-evidencias/`](v1.80.1-evidencias/). Migrations `0235` e `0236`, aplicadas no ensaio e em produção.

## Resultado

| | antes | depois |
|---|---:|---:|
| TTFB p50 das 15 rotas logadas (produção, `medir.mjs`) | 4.255–5.415 ms | **355–676 ms** |
| mediana dos 15 p50 | 4.489 ms | **410 ms** |
| a contagem do selo sob RLS (EXPLAIN ANALYZE, operador/admin) | ~1.800 ms | **64–71 ms** |
| a mesma, na forma que o PostgREST executa (`head` + `count: exact`) | ~3.600 ms | **136–149 ms** |
| a chamada real do selo (`pg_stat_statements`, média) | 4.446 ms | **167 ms** |
| o selo no caminho crítico do layout (`decompor-layout.mjs`) | 4.200 de 4.380 ms (95,9%) | 143 de 302 ms (47,5%) |

As rotas logadas ficaram de 7,1× a 12,5× mais rápidas. As públicas não mudaram (dentro do teto). O número de conflitos e
de pendências do selo é o mesmo antes e depois (54 e 105). As linhas da view, comparadas em md5 com o corpo da 0191, também
são as mesmas.

## O achado

O layout de `(app)` conta os conflitos entre filiais em TODO request (o número ao lado de Pendências no menu), lendo
`v_conflitos_filiais_grupos` → `v_conflitos_filiais`. Dois custos por linha, sob RLS:

1. **A empresa calculada por ativo** (desde a 0191, F67). O CTE `ident` chamava `public.empresa_da_filial(a.filial_id)`
   para cada ativo. É uma função SQL com `set search_path = ''`, e o Postgres não embute função com `SET`. Assim, cada uma
   das 1.634 linhas executava uma consulta nova a `filiais`, que reavaliava a RLS (os initplans `papel_atual()` e
   `empresas_do_membro()` valem uma vez por CONSULTA). Como o dono, sem RLS, eram 39 ms; sob RLS, 1,8 s. O PostgREST
   avalia a view DUAS vezes na forma `count: exact` (`pgrst_source` e `pgrst_source_count`), o que dava ~4,4 s por
   request.
2. **Os grupos reagregados por linha** (achado no ensaio, depois da 0235). O CTE `grupos`, de uso único, é embutido.
   Sob RLS as estimativas de linha caem, e o planejador põe a agregação do lado de dentro de um nested loop contra `ident`:
   1.606 voltas de ~0,32 ms.

As policies estão na forma certa e nenhuma foi tocada. O custo era a forma da view.

## A correção

- **`0235_mesa_empresa_por_unidade.sql`** (ADITIVA): a empresa sai de um CTE `unidades as materialized`, uma linha por
  filial com a MESMA `empresa_da_filial(f.id)`, e `ident` junta `ativos` a ele pela filial. A função roda 6 vezes, não
  1.634.
- **`0236_mesa_grupos_materializados.sql`** (ADITIVA): o corpo da 0235 com `grupos as materialized`, e nada mais.

Nas duas ficam iguais as 27 colunas (nomes, ordem e tipos), `security_invoker`, o relacl, o comentário e
`v_conflitos_filiais_grupos`. Nenhuma policy, função ou grant. O resultado é o mesmo porque a FK composta da F65 prende a
empresa do ativo à da filial, e a leitura das duas tabelas é o mesmo predicado: um ativo é legível exatamente quando a
filial dele é legível.

O app não muda. Os instrumentos ganham `signOut({ scope: 'local' })` (`conferir.mts`, `medir.mjs`, `smoke-prod.mjs`) e
um novo, `scripts/perf/decompor-layout.mjs`.

## Checklist (autoverificado)

- [x] Plano com o "antes" e a régua escrita antes de medir (`PLAN-v1.80.1.md` §1, §3; `tempo/antes.json`, 09:05–09:20).
- [x] EXPLAIN ANALYZE por cargo, só leitura, com as claims resolvidas dentro do SQL antes do `set role`
  (`banco/achado-e-prova-previa.txt`, `banco/medir-selo.sql`).
- [x] O TTFB de `/ajuda` decomposto por etapa do layout. Antes, o selo pesava 95,9% e a `contexto_da_sessao` 36,9 ms, em
  paralelo (`tempo/decompor-antes.*`, `tempo/decompor-depois.*`).
- [x] Nenhum texto de policy mudou.
- [x] Migrations novas (`0235`, `0236`) com `db:lock`, roteiro SQL `supabase/tests/mesa_empresa_por_unidade.sql` (C1–C9:
  equivalência com o corpo da 0191 como o dono e como membro de duas empresas fictícias, contagem de chamadas da função,
  sabotagem, desfaz idempotente, reaplicação).
- [x] Rollback `supabase/rollback/v1.80.1-desfaz.sql`, ensaiado nos 13 `f6x_rollback.sql`; a trava é
  `rollback-v1-80-1.test.ts`.
- [x] Mesa PGlite: 77 roteiros. Os 5 vermelhos são de ambiente e idênticos no `HEAD` sem a entrega (ata, item 10).
- [x] Ensaio antes de produção: apply pelo conector, exatidão (md5 do `pg_get_viewdef` = o da mesa), equivalência e
  advisors iguais (`banco/ensaio.txt`, `banco/advisors.txt`).
- [x] Produção: o mesmo, mais a R3 e a R4 (`banco/producao.txt`, `banco/pg-stat-selo.txt`).
- [x] Depois medido em série: `medir.mjs` → `decompor-layout.mjs` → smoke → conferidor (`producao/serie-depois.txt`).
- [x] R1 e R2 (`tempo/regua.md`): as 19 rotas dentro da régua, a mediana das logadas em 410 ms, 0 falha.
- [x] R5: smoke com 115 OK, 1 aviso conhecido e 0 falha (`producao/smoke-depois.log`); conferidor com 274 pontos, 0
  recusadas e 0 reprovados (`producao/conferidor-depois.*`).
- [x] `scripts/formas/conferir.mts:392` → `signOut({ scope: 'local' })`, e o mesmo nos outros dois instrumentos.
- [x] Versão 1.80.1: `package.json`, a entrada no topo de `registry.ts` (sem `fase`), `CHANGELOG.md` e a tag `v1.80.1`.
- [x] `npm run lint`, `npm run test` e `npm run build` limpos; CI verde no PR (ver o PR e a ata).

## Evidências

| arquivo | o quê |
|---|---|
| `banco/achado-e-prova-previa.txt` | o achado refeito em produção e a prova prévia do corpo novo (só leitura) |
| `banco/pg-stat-selo.txt` | a chamada real do selo no `pg_stat_statements`: antes, e a janela do depois |
| `banco/ensaio.txt` | o ensaio: antes, a 0235, o plano do nested loop, a 0236 e a exatidão |
| `banco/producao.txt` | produção: antes, o apply, o catálogo, a R4, a R3 e o A/B do dono |
| `banco/advisors.txt` | os advisors antes × depois, nos dois bancos |
| `banco/medir-selo.sql`, `banco/equivalencia-depois.sql` | os scripts usados (só leitura, terminam em `raise exception`) |
| `tempo/antes.*`, `tempo/depois.*`, `tempo/regua.md` | o `medir.mjs` antes × depois e a régua aplicada |
| `tempo/decompor-*.json/.log` | a decomposição do layout antes × depois |
| `producao/*` | o smoke e o conferidor do depois, e os horários da série |

Nenhum arquivo traz id, nome, e-mail ou patrimônio: as contas foram resolvidas dentro do SQL, e as linhas comparadas
saem como md5.

## Pendências e backlog

- `/relatorios/geral` e `/relatorios/[filial]` são agora as rotas mais lentas (~670 ms de p50, p95 acima de 1 s). O peso
  vem das `rel_*`, fora desta entrega (ata, item 12).
- Como o dono, sem RLS, a contagem da forma nova custa ~10 ms a mais que a da 0191 (troca aceita, ata, item 9).
