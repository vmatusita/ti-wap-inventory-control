# PLAN v1.80.1 — O selo de conflitos deixa de custar 4 s em toda tela

Entrega avulsa de desempenho (PATCH, regra 8), fora de fase. Origem: o achado da F70 (ata (hh) em
[`DECISOES.md`](DECISOES.md), `f70-evidencias/G-tempo/achado-ttfb.txt`): toda rota logada de produção está a ~4,3–5,0 s de
TTFB desde antes da F70 (na F66 eram ~0,35 s). Escrito em 08/12/2026, 09:05 (Brasília), **antes** do "antes" das rotas e
antes de qualquer apply. As decisões **D1…D7** viram ata em [`DECISOES.md`](DECISOES.md) (2026-12-08 · v1.80.1).

## 0. Estado de partida

- `main` em `0eb7e86f` (o merge do PR #113), tag `v1.80.0`, `package.json` em `1.80.0`, última migration `0234`, árvore limpa.
- **O mapa do `CLAUDE.md` bate com o disco** nos 25 diretórios de `src/lib` e nos 12 de `src/components`. Na lista de
  aninhados há UMA divergência conhecida, não nova: `src/lib/relatorios/montagem/CLAUDE.md` (F68B) não está na lista da raiz;
  a ata da F68B (item 1 de 30/11) já a destinou à F71. Não é área criada por fase sem atualizar o mapa — sigo, e registro.
- **O canal do banco existe**: o conector da Supabase responde nos dois projetos (produção confirmada por
  `rotulo_de_ambiente()` nulo). Produção: 1.634 ativos, 6 filiais, 1 empresa.

## 1. O achado, refeito hoje (produção, só leitura)

Medido em produção por `do` com `transaction_read_only = on` terminado em `raise exception` (a transação volta). As contas
foram resolvidas DENTRO do SQL (a primeira membership ativa de cada cargo na empresa, por id); nenhum id sai do banco.
Evidência: [`v1.80.1-evidencias/banco/`](v1.80.1-evidencias/banco/).

| consulta (a forma do selo) | como | exec |
|---|---|---|
| `count(chave)` em `v_conflitos_filiais_grupos` pela empresa | operador | 1.788–1.810 ms |
| idem | admin | 1.807–1.825 ms |
| a forma que o PostgREST executa (`head: true` + `count: exact`: a view avaliada DUAS vezes — `pgrst_source` e `pgrst_source_count`) | operador / admin | 3.594–3.693 ms |
| `count(chave)` pela empresa | o dono (sem RLS) | 39 ms |
| `pg_stat_statements`, a chamada real do selo (`authenticated`) | 271 chamadas | **média 4.450,9 ms** (mín. 3.752) |

A média real de 4,45 s explica quase todo o TTFB de ~4,3–4,6 s: o "resto de ~1,5 s" da ata (hh) era a SEGUNDA avaliação
da view que a forma do PostgREST faz, não outra leitura. As demais leituras do layout custam no banco < 30 ms cada
(`pg_stat_statements`: `profiles` 0,9–2,9 ms, `filiais` 0,5–1,6 ms, `membros`/`operador_filiais` 0,7–2,5 ms,
`v_fila_pendencias` 15,8 ms).

**A causa.** Desde a 0191 (F67) a view calcula a empresa POR ATIVO: `public.empresa_da_filial(a.filial_id)` no CTE
`ident`. A função é SQL com `set search_path = ''` — o Postgres não embute função com `SET` —, então cada uma das 1.634
linhas de `ativos` executa uma consulta nova a `filiais`, e cada execução reavalia a RLS de `filiais` (os initplans
`papel_atual()` e `empresas_do_membro()`, que só são baratos uma vez por CONSULTA). As policies estão na forma certa
(`(select …)`); o custo é a consulta por linha. Só `v_conflitos_filiais` chama a função entre as 9 views de `public`.

## 2. As opções, e a escolhida (D1)

| opção | efeito | custo |
|---|---|---|
| (a) uma `security definer` de contagem com a empresa explícita | só o selo fica rápido; a mesa (`/pendencias`), a busca e `import_contar_conflitos` seguem lentas | função nova executável por `authenticated`: `catalogo_secdef`/`k_secdef`/`definer_sem_tenant`, `k_leitura_tenant` e as cópias, o WARN do advisor +1, a contagem duplicada da regra de conflito (dois lugares para divergir) |
| (b) o selo fora do caminho crítico (Suspense/streaming) | o TTFB cai, mas o banco continua gastando ~4 s de CPU por navegação (no plano gratuito), e o selo chega 4 s depois | nenhuma trava de banco; esconde o custo em vez de tirar |
| **(c) reescrever a view para a RLS não rodar por linha** | **todo leitor fica rápido** (o selo, a mesa, a busca, o import) | uma migration de view, sem objeto novo, sem policy, sem função |

**D1 — (c).** A empresa sai de um CTE `unidades` **materializado** (uma linha por filial, com a MESMA
`empresa_da_filial(f.id)` — a view continua sem citar a coluna de empresa, que a 7c de `empresa_no_acervo.sql` recusa) e
`ident` junta `ativos` a ele pela filial: a função roda 6 vezes, não 1.634. Mesmas 27 colunas, mesma ordem e tipos,
`security_invoker` mantido, nenhum texto de policy tocado, `v_conflitos_filiais_grupos` intocada. O `materialized` é
obrigatório: sem ele o Postgres embute o CTE de uso único e devolve a chamada à linha de cada ativo.

**Prova prévia, em produção, só leitura (antes de escrever o roteiro):**
- o corpo novo, inline, sob RLS: **62–65 ms** como operador e como admin (contra 1.788–1.825 ms); 50 ms como o dono;
- **equivalência linha a linha**: a view viva e o corpo novo dão as MESMAS 110 linhas e os MESMOS 54 grupos, com o md5 de
  todas as colunas (ordenado por ativo / por empresa e chave) idêntico, como o dono, como operador e como admin.

Por que é o mesmo resultado: antes, `ident` tinha uma linha por ativo legível com a empresa da filial dele; agora, uma por
ativo legível cuja filial é legível. A FK composta da F65 prende a empresa do ativo à da filial, e a leitura das duas tabelas
é o mesmo predicado — ativo legível ⇔ filial legível; sem RLS, tudo é legível. E a saída já juntava `filiais` desde a 0092.

## 3. A régua (escrita antes de medir)

Medida pelo `scripts/perf/medir.mjs` (o método da F33: 2 passadas de aquecimento descartadas + 11 rodadas round-robin, as
mesmas 19 rotas), **em série** — nunca junto do smoke nem do conferidor (mesma conta; ata F70 (ff)). O "antes" é de HOJE,
antes de qualquer apply; o "depois", depois do apply em produção.

- **R1 (o alvo).** Cada uma das 15 rotas logadas com p50 depois ≤ **0,5 ×** o p50 antes; e a mediana dos 15 p50 depois
  ≤ **1.000 ms**. (Esperado pela soma: o selo cai de ~4,4 s para ~0,13 s na forma do PostgREST; o resto do layout são
  idas curtas na mesma região, `gru1` × `sa-east-1`. A F66 media ~0,35 s.)
- **R2 (sem regressão nas públicas).** As 4 rotas públicas com p50 depois ≤ max(1,15 × antes, antes + 40 ms) — a régua da F70.
- **R3 (o banco).** Depois do apply, em produção, só leitura: a contagem do selo sob RLS ≤ **150 ms** (operador e admin) e a
  forma do PostgREST ≤ **300 ms**; e, no `pg_stat_statements` (sem reset: por diferença de `calls`/`total_exec_time`
  entre uma leitura antes do "depois" e outra no fim dele), a média das chamadas NOVAS do selo ≤ 300 ms.
- **R4 (o mesmo resultado).** Depois do apply, no mesmo instante, a view viva × o corpo da 0191 inline: mesmas linhas e
  md5 nas duas views, como o dono, operador e admin. No CI, o roteiro novo (C1).
- **R5.** 0 falha no `medir.mjs`; smoke de produção com 0 falha; conferidor de formas com 0 recusada; `lint`, `test`,
  `build` e o CI verdes.

Se R1 falhar com R3 cumprida, o resto do TTFB é do app (idas sequenciais do layout): decomponho (§4) e a correção de app
vira a segunda parte desta entrega, medida de novo pela mesma régua.

## 4. A decomposição do TTFB de `/ajuda` (D2)

`/ajuda` só renderiza o layout. O caminho crítico dele, lido no código (em ordem; `∥` é paralelo):

1. proxy: `auth.getUser()` (Auth);
2. `getOperador`: `auth.getUser()` (Auth, de novo) → [`profiles` ∥ `contexto_da_sessao`] → [`filiais` da escolhida ∥
   (operador: `membros` → `operador_filiais`)];
3. `listarFiliais` (`filiais`, por nome);
4. `recorteDaSessao` (memoizado: 0 idas);
5. [`v_fila_pendencias` (count) ∥ **o selo de conflitos** (count)];
6. `rotaRelatorioPadrao` (operador: `listarFiliais`, memoizado).

Instrumento: `scripts/perf/decompor-layout.mjs` (novo, só leitura: login com a conta do smoke, as MESMAS leituras do layout
na MESMA ordem e paralelismo pelo `supabase-js`, aquecimento + 11 rodadas, mediana por etapa; nenhum id na saída; sai com
`signOut({ scope: 'local' })`). Roda desta máquina — o RTT até a Supabase não é o da Vercel (`gru1`); a decomposição vale
pelo PESO relativo das etapas e pelo tempo de banco do `pg_stat_statements`, e a soma é confrontada com o TTFB medido. O
peso da leitura do contexto (`contexto_da_sessao`, a F70) sai da etapa 2. Antes e depois.

## 5. O `signOut` dos instrumentos (D3)

`scripts/formas/conferir.mts:392` passa a `signOut({ scope: 'local' })` (a ordem). O mesmo defeito está em
`scripts/perf/medir.mjs` e `scripts/smoke/smoke-prod.mjs` (os três entram com a mesma conta, e o escopo padrão é GLOBAL —
derruba a sessão do outro): os dois ganham a mesma troca. É a mesma correção, nos três instrumentos que esta entrega usa;
continuam rodando em série.

## 6. Banco: migration, roteiro, rollback, ensaio (D4–D6)

- **`0235_mesa_empresa_por_unidade.sql`** (classe ADITIVA): só o `create or replace view public.v_conflitos_filiais`; o
  diff contra a 0191 é o CTE `unidades` e a junção em `ident` (3 trechos). `db:lock` no mesmo commit; a lista de
  `migrations-f38.test.ts`; a definição viva de `colunas-de-view-sql.test.ts` passa a ser a 0235.
- **Rollback**: `supabase/rollback/v1.80.1-desfaz.sql` — o `create or replace` com o corpo da 0191, byte a byte (as colunas
  não mudam; o replace basta). Os roteiros de rollback das fases (`f6x_rollback.sql`, `f70_rollback.sql`) não mudam: os
  desfazer da F67 em diante recriam a view inteira e a impressão da F70 não lê corpo de view. **D5.**
  *Revisto na execução (08/12, antes de qualquer apply):* a premissa estava errada para dois roteiros — o `F67C-desfaz` e o
  `F67B-desfaz` NÃO recriam a view, e `f67b_rollback.sql`/`f67c_rollback.sql` comparam o `pg_get_viewdef` de toda view de
  `public` contra a impressão da cadeia antiga: a view no corpo da 0235 os reprovaria. Por isso o `v1.80.1-desfaz.sql` entra
  IMEDIATAMENTE antes de cada `F70-desfaz` dos 13 `f6x_rollback.sql` (o mesmo padrão da F70), e `f68b`/`f69` reaplicam a 0235
  depois da 0234; o `f70_rollback.sql` fica como está (não desfaz nada antes da 0191 e não mede corpo de view). A trava é
  `rollback-v1-80-1.test.ts`.
- **Roteiro** `supabase/tests/mesa_empresa_por_unidade.sql`, com duas empresas fictícias e conflitos plantados: C1 a view =
  o corpo da 0191 linha a linha, como o dono e como membro de cada empresa; C2 nenhum grupo atravessa empresas; C3 a
  função `empresa_da_filial` roda no máximo uma vez por filial numa leitura da view (contagem por `track_functions`); C4
  o rollback devolve o corpo da 0191 e reaplicar a 0235 devolve o da 0235; C5 colunas, `security_invoker` e relacl iguais.
  *(Na escrita, os rótulos ficaram C1–C9: C1 o dono, C2 cada empresa, C3 a contagem de chamadas, C4 a forma, C5 o corpo
  vivo, C6 a 0235 = a 0191 nas três sessões, C7 a sabotagem — a 0191 chama por ativo —, C8 o desfaz idempotente, C9 a
  reaplicação.)*
- **Ensaio antes de produção** (`sgmvldiizsrjbxzzpmhh`): apply pelo MCP, a exatidão (md5 do `pg_get_viewdef` = o do CI e o
  do arquivo), a equivalência viva × corpo da 0191, advisors antes × depois. Depois produção, a mesma sequência. Nenhum
  deploy é pré-requisito: o app não muda com a migration (a ordem do RUNBOOK §8 não se aplica — a view devolve as mesmas
  linhas para a versão no ar). **D6.**
- Advisors: nenhum lint novo esperado (nenhuma função, nenhuma policy, a view continua `security_invoker`).
- *Revisto na execução (08/12, no ensaio, antes de produção) — a 0236.* Com a 0235 aplicada no ensaio, a contagem do selo
  sob RLS caiu só de 980 para ~520 ms (R3 pede ≤ 150). O plano mostrou um SEGUNDO custo por linha, que a 0191 já tinha e a
  função por ativo escondia: o CTE `grupos`, de uso único, é embutido, e sob RLS (estimativas baixas pelos filtros de
  initplan) o planejador o põe do lado de dentro de um nested loop — a agregação roda de novo para cada linha de `ident`
  (1.606 voltas de ~0,32 ms). A 0235 já estava aplicada no ensaio, então não se edita: nasce a
  **`0236_mesa_grupos_materializados.sql`** (ADITIVA), o corpo da 0235 com `grupos as materialized` e nada mais. Medido no
  ensaio: 10 ms sob RLS, 21 ms na forma do PostgREST. Produção recebe a 0235 e a 0236 em seguida (o mesmo par do ensaio);
  o `v1.80.1-desfaz.sql` desfaz as duas juntas (o corpo da 0191), `f68b`/`f69` reaplicam as duas depois da 0234, o roteiro
  `mesa_empresa_por_unidade.sql` (C5) e `colunas-de-view-sql.test.ts` passam a exigir o corpo da 0236.

## 7. Versão e documentos (D7)

`1.80.1` (PATCH): `package.json`, a entrada no topo de `registry.ts` (2 frases honestas: as telas abrem mais rápido; nada
mais muda), `CHANGELOG.md`, tag `v1.80.1`. Relatório em [`RELATORIO-v1.80.1.md`](RELATORIO-v1.80.1.md), evidências em
[`v1.80.1-evidencias/`](v1.80.1-evidencias/), ata em `DECISOES.md`, o Anexo A do `RUNBOOK-BANCO.md` com a 0235, e o
`supabase/CLAUDE.md` com a lição (função com `SET` por linha dentro de view `security_invoker`).
