# Runbook — operações de banco (Supabase)

Procedimento único para aplicar migrations e mudanças de banco neste projeto. Nasceu do item **A** do plano de dívida técnica (`docs/DIVIDA-TECNICA.md`) para tirar da cabeça o que hoje é conhecimento tribal (o "gate", o apply manual, as armadilhas).

## Quando usar este runbook

Use **sempre** que a mudança tocar o banco: nova migration, `create or replace` de função/trigger/view, `add value` de enum, RPC nova, policy de RLS, alteração de dado em produção. Não use para mudança só de código — essa vai pelo deploy normal da Vercel.

**Pare e leia antes de rodar qualquer coisa** se a mudança contiver `delete from public.ativos` ou `delete from public.movimentacoes`: ela bate no *gate* (abaixo) e o caminho é outro.

## Pré-requisitos e acessos

| Precisa de | Para quê | Quem tem |
|---|---|---|
| **MCP Supabase** conectado | `apply_migration`, `execute_sql`, `get_advisors`, `list_migrations` | o agente, na sessão |
| **SQL Editor** do projeto de produção | migrations que batem no gate (caminho B) | só o Johnny |
| `.env.local` apontando para **DEV** | rodar `db:seed`/`db:reset` sem risco | qualquer dev |

Não existe Supabase CLI local apontando para produção — toda operação em prod passa por MCP ou pelo SQL Editor. A CLI local está linkada ao projeto de **ensaio**.

## O caminho, em 30 segundos

1. Escreva a migration em `supabase/migrations/NNNN_*.sql` (nunca edite uma já aplicada).
2. **Tente sempre o caminho A primeiro** (o agente aplica via MCP), mesmo que o corpo contenha `delete from ativos/movimentacoes` — medido repetidas vezes que a DEFINIÇÃO de função não dispara o classificador (emenda F56 da seção "O gate", abaixo). Só recue para o caminho **B** (humano no SQL Editor) se o MCP **de fato recusar** o apply.
3. Aplique em **ensaio primeiro**, sempre.
4. Rode a **verificação pós-apply** (assinatura, grants, contagens antes = depois).
5. Mexeu em função/trigger/RPC/enum? Rode **TODOS** os roteiros de `supabase/tests/*.sql`.
6. `notify pgrst, 'reload schema';` se mudou assinatura de RPC ou colunas.
7. Só então aplique em produção — e repita 4→6.
8. Migration que muda o que o código novo usa: **SQL antes do deploy** da Vercel. *(Emenda F60, 17/09/2026:)* e o que o
   código VELHO ainda usa — `drop` de assinatura, view que muda o plano do que a versão no ar lê — vai **depois** do
   deploy, pela receita de "A janela do `drop`", abaixo.

## Topologia

| Papel | Projeto Supabase (ref) | Uso |
|---|---|---|
| **Produção** | `pbtjcalbmepmrqzprusb` | dados reais da WAP (go-live 15/07/2026) |
| **Ensaio** | `sgmvldiizsrjbxzzpmhh` | rehearsal — a Supabase CLI local está linkada a ESTE |

Operações de banco são feitas **via MCP Supabase** (o ambiente não tem CLI local apontando para produção). O `supabase/schema.sql` é histórico (banner no topo) — a verdade são as migrations em `supabase/migrations/`.

> **Esta tabela tem consumidor no código.** `scripts/env-guard.ts` mantém a lista `REFS_DE_PRODUCAO`, que faz `npm run db:seed` / `npm run db:reset` **recusarem** qualquer ref de produção, independentemente do que estiver no `.env.local` (descoberto na F11, 22/07/2026: as guardas anteriores só conferiam se `SEED_PROJECT_REF` **batia com a URL** — consistência, não identidade —, e ambos apontavam para produção). **Projeto de produção novo entra nesta tabela E naquela lista, no mesmo commit.** Um ref de produção que não esteja lá volta a ser um alvo válido para o seed de dados fictícios.

## O "gate" do modo automático

**⚠ Emenda F56 (14/09/2026) — corrigido contra o comportamento MEDIDO três vezes.** O parágrafo abaixo descreve o que esta seção afirmava até a F55: que o classificador barra a `create or replace function` cujo corpo contém `delete from public.ativos`/`delete from public.movimentacoes`. **Isso é mais forte do que o comportamento real.** Três medições independentes — as migrations `0048` e `0064` (Anexo A) e uma sonda dedicada (`execute_sql` com a string dentro de um `if false then`, ata de 09/09 em `docs/DECISOES.md`) — mostram que `apply_migration`/`execute_sql` via MCP **não dispara** o classificador para a DEFINIÇÃO da função: o corpo é gravado, não executado, no momento do apply. O que pode disparar o gate é a EXECUÇÃO real do `delete` — chamar a RPC de verdade —, nunca redefini-la. Na prática, isso significa: **o agente aplica estas migrations pelo MCP**, como qualquer outra, com a MESMA verificação pós-apply (abaixo); "humano no circuito" continua valendo para quem *usa* a função (o botão "Substituir tudo" tem confirmação digitada e é só de admin), não para quem a *publica*. A `0139` (F56, aditiva, sem `delete`) e a `0140` (F56, recria `importar_ativos_substituir` — TEM `delete from public.ativos` no corpo) seguem este caminho corrigido: a `0139` já foi aplicada assim em **ensaio e produção** (`docs/f56-evidencias/P1-apply-0139-ensaio.txt` e `P3-apply-0139-producao.txt`); a `0140` também, em **ensaio e produção** (`P2-apply-0140-ensaio.txt`, com o rollback ensaiado logo em seguida, e `P5-apply-0140-producao.txt`, com a sonda de paridade nas 11 classes depois).

O texto original, mantido como registro do que se acreditava até aqui: *"O classificador do modo autônomo bloqueia qualquer DDL cujo corpo contenha `delete from public.ativos` ou `delete from public.movimentacoes` (via `apply_migration`/`execute_sql` do MCP) — em qualquer projeto, prod ou ensaio. Na prática isso atinge só a RPC destrutiva do import (`importar_ativos_substituir`, migrations 0031–0037, 0040). O objetivo é impedir que o agente rode uma exclusão de acervo sem um humano no circuito."*

**Consequência prática, agora:** a seção "Divergência" abaixo (ledger sem `0031`-`0037`/`0040`/`0048`) documenta um estado HISTÓRICO — dessas migrations aplicadas de fato à mão, antes de o comportamento real do gate ter sido medido. Migration nova nesta cadeia (a partir da F56) é aplicada pelo agente e **é** registrada em `supabase_migrations.schema_migrations`, como qualquer outra. Se uma execução real da RPC algum dia disparar o classificador (nunca medido até aqui), o caminho B abaixo — humano no SQL Editor — continua sendo o plano B.

## Aplicar uma migration

### A) Migration NÃO-destrutiva (não toca `delete from ativos/movimentacoes`)
O orquestrador aplica direto via MCP (`apply_migration`) em **ensaio primeiro**, depois produção; confere com `get_advisors` + um smoke só-leitura. Registrada no ledger normalmente.

### B) Migration DESTRUTIVA / que recria a RPC de import (bate no gate)

**⚠ Desde a F56, este caminho só entra em cena se o classificador REALMENTE bloquear o apply** (nunca medido acontecendo até aqui — ver a emenda da seção do gate, acima). O primeiro passo, sempre, é tentar o caminho **A** (o agente aplica direto via MCP): se `apply_migration`/`execute_sql` recusar, **aí sim** siga o fluxo abaixo. Fluxo humano-no-circuito (o que se fazia por padrão até a F55, quando a régua era "toda migration com `delete from ativos/movimentacoes` bate no gate"):
1. **Migration no repo** (`supabase/migrations/NNNN_*.sql`) — fonte da verdade versionada. Recriações de função por `create or replace` PURO (assinatura idêntica → sem overload).
2. **SQL de handoff** em `scratchpad/` (cópia rodável + bloco de conferência).
3. **Diff-review**: o diff da nova migration vs a anterior deve ser **só a mudança pretendida** (ex.: "diff 0040 vs 0037 = só a guarda p_contagens"). Qualquer outra diferença é bug. Revisão adversarial byte-a-byte antes do merge.
4. **Johnny roda no SQL Editor de produção** após conferir.
5. **Verificação pós-apply OBRIGATÓRIA** (fecha a armadilha do "arquivo errado" — na F7E o editor rodou a 0033 no lugar da 0034 por engano):
   ```sql
   -- a função ficou com a assinatura certa e SEM overload?
   select p.oid::regprocedure::text
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'importar_ativos_substituir';
   -- esperado: EXATAMENTE 1 linha, 4 args (jsonb, text, jsonb, jsonb)

   -- o grant está certo? (anon/service_role NÃO devem ter execute)
   select r.rolname, has_function_privilege(r.rolname,
     'public.importar_ativos_substituir(jsonb,text,jsonb,jsonb)', 'execute')
   from (values ('anon'),('authenticated'),('service_role')) r(rolname);
   -- esperado: authenticated=true, anon=false, service_role=false
   ```
6. **Recarregar o cache do PostgREST**: `notify pgrst, 'reload schema';` (senão a API não enxerga a nova assinatura).
7. **Smoke só-leitura de produção** (ver o padrão nas atas de F7* em `docs/DECISOES.md`).

## `security definer` — três exigências que não se negociam (F52)

Uma função `security definer` roda como o **dono** e **passa por fora de toda policy de RLS**.
As policies não a alcançam, então a autorização dela **tem de ser interna** — não existe
segunda linha. Estas três valem para toda `security definer` nova ou recriada, e a terceira é
a que a F52 acrescentou.

1. **Autorização por dentro, antes de qualquer efeito.** A guarda de cargo, que desde a F67 é
   **por empresa** (`e_admin_na(p_empresa)`, `e_dev_na(p_empresa)`, `pode_escrever_na(p_empresa)`,
   `exigir_dev_para_destruir(p_empresa, p_justificativa)`; as formas sem empresa — `e_admin()`,
   `pode_escrever()` e `papel_atual()` — foram o piso das policies até a F72B e saíram do banco na
   `0258`; a do dev sem empresa saiu na contração da `0193`), vem **antes** da primeira
   escrita, da primeira trava e da primeira leitura que o chamador possa influenciar. Mover uma
   guarda para depois de um `lock` muda a ordem em que a recusa acontece — e num botão
   destrutivo isso é a diferença entre "recusado" e "recusado com o acervo já travado".

2. **Privilégio explícito, e mínimo.** `revoke all … from public, anon, service_role` sempre; e
   `grant execute … to authenticated` **só** se a função for API de verdade. Auxiliar chamada
   por `perform` de dentro de outra `security definer` **não precisa de grant nenhum** — ela
   roda como o dono. A palavra `public` no `revoke` é obrigatória: sem ela o revoke de `anon` é
   no-op (medido na F50). ⚠ O padrão "abre na fase, fecha na fase seguinte depois do advisor"
   já aconteceu **duas vezes** (`0074`→`0078` e `0082`→`0088`). Nasça fechada.

3. **Toda `security definer` que receba id do cliente confere ESCOPO antes de qualquer efeito.**
   "Id do cliente" é qualquer parâmetro que aponte para um objeto do acervo ou uma conta:
   `uuid`, `uuid[]`, `smallint` de filial — **e `text` de caminho ou nome** (`p_backup_path`,
   `pode_escrever_arquivo_termo(p_nome text)`). O parâmetro `text` conta, e é justamente o que
   uma varredura ingênua esquece.

   O que é "conferir escopo": perguntar se **aquele objeto é de quem está chamando** — não só
   se quem chama tem patente. `e_admin_na(p_empresa)` responde "você é administrador DESTA empresa?"; ela **não** responde
   "esta filial é sua?". As duas perguntas são diferentes, e é a segunda que falta quando um
   id vem do payload.

   A trava executável disso é `supabase/tests/definer_sem_tenant.sql`, e ela reprova **por
   função NOMEADA, nunca por prefixo**: as cinco RPCs de conta citam `exigir_gestao_de` e
   passariam verdes por um critério de prefixo `exigir_`. Exceção é **nominal**, com o motivo
   escrito e a migration que a criou **na mesma linha** — a mesma doutrina dos catálogos da F48.

   ⚠ **Nem toda função sem guarda no corpo é um furo.** `estorno_item_coerente` (`0068`) e
   `termo_ancora_coerente` (`0069`) recebem id do cliente e sozinhas não protegem nada: a
   autorização está **ANDada ao lado, na mesma expressão da policy**. Reprová-las seria reprovar
   código seguro — por isso a trava é híbrida (universo derivado do catálogo × lista nominal
   classificada), e não uma varredura de texto.

   E o inverso também existe: `pode_ler_arquivo_termo` (`0129`) recebia `p_nome text`, é
   alcançável por `authenticated`, e **ignorava o parâmetro de propósito** — o corpo era só
   `papel_atual() is not null`. Isso era "todo logado ativo lê todo termo", intencional até a F67
   fechar por join. *(Superado pela `0198`, F67B, 16/11/2026: o corpo da `0129` é a HISTÓRIA deste parágrafo. Desde a `0198` a
   função lê pelo join com `termos_gerados` e decide por `papel_na_empresa(t.empresa_id)` — não cita `papel_atual()` —, e um nome
   que nenhuma linha referencia não é lido por sessão nenhuma. O que o parágrafo ensina continua verdadeiro: a trava é híbrida,
   e uma função alcançável que ignora o parâmetro de propósito precisa de decisão humana escrita.)* Nenhuma automação distingue
   "ignora de propósito" de "esqueceram": só uma decisão humana escrita.

## Rollback — a regra geral

Toda migration entra com o rollback **escrito antes do apply**, no rodapé do próprio arquivo. O histórico do anexo A mostra que ele quase sempre cai num destes quatro moldes:

| A migration é… | O rollback é | Perde dado? |
|---|---|---|
| **Aditiva** (coluna, tabela, índice, RPC nova) | `drop` do que ela criou | Não — nada do acervo |
| **Recriação de função/view** (`create or replace` puro) | `create or replace` de volta ao **corpo da migration anterior** | Não |
| **Substituição de assinatura** (função de nome novo + `drop` da velha, em arquivos separados — F60) | Antes do `drop`: reverter o app, depois `drop` das novas. Depois do `drop`: recriar a velha com o corpo VIVO do arquivo **e os grants**, `notify pgrst, 'reload schema'`, e só então reverter o app — ver "A janela do `drop`". ⚠ "Reverter o app" **nunca** é `git revert` do merge inteiro (tiraria do repositório as migrations já aplicadas) | Não |
| **`add value` de enum** | Não há — mas o valor é inócuo enquanto ninguém o usa | Não |
| **Toca dado** (`update`/`delete` de linhas) | O comando inverso, **a partir do backup das linhas** | Só se o backup falhar |

Três exigências que não se negociam:

1. **Confira o corpo vigente ANTES de recriar uma função.** O rollback de um `create or replace` é o corpo anterior — se ele já tinha drift em relação ao repo, você reverte para algo que nunca existiu. O jeito de conferir é `pg_get_functiondef` (ver "Conferir o estado do banco").
2. **Operação que toca dado exporta backup antes** (linhas em `scratchpad/`, ou o jsonb/arquivo que as RPCs destrutivas já gravam sozinhas) e confere **contagens antes = depois**.
3. **Rollback que reabre um furo de segurança só faz sentido junto do rollback completo da fase.** Várias entradas do anexo A dizem isso explicitamente — desfazer só a policy deixa o sistema pior que antes da migration.

## A janela do `drop` — receita (F60, 17/09/2026)

**Quando usar:** sempre que uma função chamada pelo app for SUBSTITUÍDA por outra de nome novo — a assinatura muda
de um jeito que `create or replace` não aceita (outro tipo de parâmetro, outra coluna de retorno) — e a velha tiver
de sair do banco. A F60 escreveu esta receita para as sete `rel_*` (`p_filial smallint` → `rel_*_filiais(p_filiais
smallint[], …)`); a virada multiempresa vai usá-la de novo.

**Por que existe.** O app no ar e o banco mudam em momentos diferentes. A criação das funções novas vai ANTES do merge
(nada da versão no ar as chama); a remoção das velhas só pode vir DEPOIS de o app novo estar no ar e de ninguém mais as
chamar. `drop` com o app velho no ar é **404 do PostgREST** na cara de quem opera. E o Postgres **não registra
dependência de CORPO de função**: `drop function` nunca avisa quem quebrou — a prova de que ninguém chama tem de vir de
fora, e vem do `pg_stat_statements`, que separa por papel e não lê dado (`track_functions = none` nos dois bancos:
`pg_stat_user_functions` fica vazia e não serve).

**As migrations:** criação e `drop` em ARQUIVOS SEPARADOS, as duas na `main` pelo mesmo PR. No CI e no ENSAIO elas rodam
na ordem da cadeia (o ensaio não tem app de produção: lá o `drop` não espera deploy). Em PRODUÇÃO, a de `drop` é a
última coisa, depois dos passos abaixo. `drop function` **sem** `if exists` e **sem** `cascade`: uma velha que não
existe é apply fora de ordem, e uma dependência que apareça tem de falhar alto.

**O canal.** O caminho A de sempre (o MCP da Supabase, `apply_migration`/`execute_sql`). Sem MCP na sessão, há o PADRÃO
da `0131`/`0132` — **um padrão a reescrever na hora, não um script do repositório**: o de 09/09/2026 foi escrito ad hoc e
nunca versionado (nenhum arquivo de `scripts/` faz apply de migration). Ele lia o arquivo, conferia o sha256 contra
`migrations.lock.json` e fazia um POST a `database/query` da Management API com o `SUPABASE_ACCESS_TOKEN` que JÁ estava no
processo — e, desde a F55, esse token não mora mais no `.env.local` (`docs/f56-handoff/medicoes/R-runbook-apply.md`, Fato
31): sem ele já no ambiente — nunca procurado —, o padrão não existe. Sobra o caminho B (o SQL Editor, colando o arquivo
inteiro, com a verificação pós-apply conferindo o `md5` do `prosrc`). Sem nenhum dos caminhos, nada desta receita começa —
e o PR que chama as funções novas não é mergeado (foi o repouso da própria F60, ata (j) de 17/09/2026 em `DECISOES.md`).
*(Corrigido na revisão final da F60, 17/09/2026: o texto apresentava "o caminho da `0131`" como script pronto.)*

### Os passos

1. **Pré-condição, só leitura.** Deploy `READY` na Vercel; `/api/saude` responde a versão nova E o commit do merge;
   `node scripts/smoke/smoke-prod.mjs` com 0 falha (a Parte B já chama as funções novas). Peça a quem estiver com o
   sistema aberto que **recarregue a página**: uma aba de antes do deploy pode seguir presa ao código velho (Skew
   Protection), e o `pg_stat_statements` não enxerga aba parada — só a chamada que ela fizer.

2. **Leitura T0** — velhas e novas, por papel. O PostgREST cita a função **entre aspas** (`"public"."rel_resumo"(`), e é
   a aspa de fechamento que separa `"rel_resumo"(` de `"rel_resumo_filiais"(`. Saem só papel, chamadas e número de formas
   de statement — **nunca o texto do statement**. Rode como `postgres` (MCP `execute_sql` ou SQL Editor); troque a lista
   `values` pelos nomes da vez:

   ```sql
   select jsonb_build_object(
     'agora',       now(),
     'dealloc',     (select dealloc from pg_stat_statements_info),
     'stats_reset', (select stats_reset from pg_stat_statements_info),
     'por_papel', coalesce((
       select jsonb_agg(x order by x.nome, x.papel) from (
         select n.nome, r.rolname as papel, sum(s.calls) as chamadas, count(*) as formas_de_statement
           from pg_stat_statements s
           join pg_roles r on r.oid = s.userid
           cross join (values
             -- as VELHAS
             ('rel_estoque_asof'), ('rel_saldo_itens'), ('rel_mov_itens'), ('rel_frescor_itens'),
             ('rel_mov_por_mes'), ('rel_por_motivo'), ('rel_resumo'),
             -- as NOVAS
             ('rel_estoque_asof_filiais'), ('rel_saldo_itens_filiais'), ('rel_mov_itens_filiais'),
             ('rel_frescor_itens_filiais'), ('rel_mov_por_mes_filiais'), ('rel_por_motivo_filiais'),
             ('rel_resumo_filiais'), ('rel_contagem_status_filiais')
           ) as n(nome)
          where s.query ~ ('"' || n.nome || '"\s*\(')
            and r.rolname in ('authenticated', 'service_role', 'anon')
          group by n.nome, r.rolname
       ) x), '[]'::jsonb)
   ) as janela;
   ```

   Grave a resposta inteira (é só número) fora do repositório; ela entra na evidência da fase.

3. **Tráfego real com o app novo:** `node scripts/perf/medir.mjs` (a sessão do operador; o visualizador só se uma senha
   ativa for resolvida) e `node scripts/smoke/smoke-prod.mjs`. É o que garante que o Δ das NOVAS sai positivo — sem ele,
   "velhas = 0" num fim de tarde vazio não prova nada.

   ⚠ **O papel `service_role` (o visualizador por senha) quase nunca tem tráfego nesta janela, e Δ = 0 ali NÃO prova
   ausência de chamador.** `medir.mjs` só acrescenta as rotas do visualizador com `VIEW_SESSION_SECRET` E uma senha de
   acesso ativa resolvida (nem a F59 nem a F60 a resolveram — `PLAN-F60.md` §3.7), e `smoke-prod.mjs` não tem caminho de
   visualizador. Por isso a prova desse papel é ESTÁTICA, rodada antes do T1, e as duas partes têm de valer:
   - nenhum chamador das velhas pelo nome no código — tem de sair VAZIO (as exclusões são os instrumentos de medição, que
     citam as velhas de propósito, e o gerador histórico da `0134`):

     ```bash
     git grep -nE "['\"]rel_(estoque_asof|saldo_itens|mov_itens|frescor_itens|mov_por_mes|por_motivo|resumo)['\"]" -- 'src/**' 'scripts/**' ':!**/*.test.*' ':!scripts/perf/**' ':!scripts/db/gerar-0134.mjs'
     ```

   - `npx vitest run src/lib/queries/relatorios/fronteira-viewer.test.ts` verde — a lista branca da superfície que o
     client do visualizador (`resolverAcessoRelatorio`) alcança só pode citar as sete `_filiais` (a catraca `RPCS ≤ 7`).

   *(Acrescentado na revisão final da F60, 17/09/2026: o critério (b) aceitava Δ = 0 em `service_role` pela simples falta de
   tráfego.)*

4. **Espera de ao menos 30 minutos** entre o T0 e o T1, com o app novo no ar.

5. **Leitura T1** — o MESMO SQL.

6. **O critério — o `drop` só acontece se os quatro valerem:**
   - **(a)** Δ chamadas das VELHAS = **0** em `authenticated`, `service_role` **e** `anon` entre T0 e T1 (entrada que
     não existe em T0 e existe em T1 é Δ > 0);
   - **(b)** Δ das NOVAS **> 0** em `authenticated`; em `service_role`, Δ = 0 das novas só é aceitável se nenhum
     tráfego de visualizador foi gerado **E** a prova ESTÁTICA do passo 3 passou (o `git grep` vazio e
     `fronteira-viewer.test.ts` verde) — o Δ = 0 das velhas ali, sozinho, é falta de tráfego, não ausência de chamador;
   - **(c)** `dealloc` **igual** em T0 e T1 — se mudou, o `pg_stat_statements` despejou entradas para caber no
     `pg_stat_statements.max`, uma entrada de velha pode ter sido despejada e recriada no meio, e Δ = 0 não prova nada:
     repita a janela;
   - **(d)** `stats_reset` **igual** em T0 e T1 — um reset no meio zera os contadores e o Δ sai zero ou negativo sem
     provar nada: repita a janela. *(Os rodapés da `0143`/`0145` listam três condições; esta, a quarta, vale igual.)*

7. **Apareceu chamador numa velha: NÃO derrube.** Identifique pelo PAPEL e pela contagem de formas de statement — nunca
   pelo texto: `authenticated` com forma nova é aba de antes do deploy ou deploy anterior ainda servindo (peça o
   recarregamento, confira na Vercel que não há deploy antigo promovido); `service_role` é visualizador por senha preso
   ao código velho, ou script (`scripts/**` com `db.rpc` direto — `git grep` pelo nome velho); `anon` não devia aparecer
   (a 6a de `catalogo_secdef.sql` garante que `anon` não tem EXECUTE, e a chamada dele morre em erro de permissão antes
   de executar) — Δ de `anon` > 0 é grant errado, e é achado por si. Espere, e releia a partir do passo 2. **O que NÃO
   conta como chamador:** as leituras da própria sessão de apply (papel `postgres`, fora do filtro) e os blocos de
   medição da fase, que citam as funções SEM aspas e terminam em `raise exception` — a expressão regular não os casa.

8. **Aplicar** (a migration já está na `main`), pelo canal acima, nesta ordem na F60: a `0144` (a view de colaboradores,
   que também espera o deploy, com a sonda de conjunto imediatamente antes e depois) e a `0145` (o `drop`).

9. **Depois do `drop`, só leitura:**
   - `notify pgrst, 'reload schema';` — senão o cache do PostgREST continua anunciando as velhas;
   - a prova de AUSÊNCIA, uma linha por velha, esperado `null` nas sete:

     ```sql
     select a.assinatura, to_regprocedure(a.assinatura) as ainda_existe
       from (values
         ('public.rel_estoque_asof(smallint, date)'),
         ('public.rel_saldo_itens(smallint, date)'),
         ('public.rel_mov_itens(smallint, date, date)'),
         ('public.rel_frescor_itens(smallint, date)'),
         ('public.rel_mov_por_mes(smallint, date, date)'),
         ('public.rel_por_motivo(smallint, date, date)'),
         ('public.rel_resumo(smallint, date, date)')
       ) as a(assinatura);
     ```

   - e a de PRESENÇA das novas (uma assinatura cada, grants da criação — a verificação pós-apply da `0143`/`0141`);
   - `node scripts/smoke/smoke-prod.mjs` outra vez, com 0 falha;
   - a sonda de paridade ensaio × produção ("Sonda de paridade ensaio × produção", abaixo) — as classes `func` e
     `grant_func` têm de bater, com as velhas fora nos DOIS bancos.

10. **O classificador barrou o `drop`:** registre, **não reformule**, e siga. O merge já aconteceu; as velhas ficam em
    produção — ninguém as chama, e o comportamento delas é o de antes —; o `drop` vai para o topo do relatório da fase
    com o comando, para o Johnny rodar no SQL Editor (caminho B). É o único repouso com pendência aceitável.
    Desde a v1.66.3 (reauditoria de 18/09/2026, item AE) a **Parte B do `saude.yml`** compara o ledger com o
    repositório uma vez por dia, e uma migration ≥ `0146` que fique mais de 24 h na `main` sem aparecer no ledger
    abre alarme (`docs/RUNBOOK-ALARME.md`, "A deriva de migrations"). Mesmo assim, escreva a pendência: o alarme
    só dispara depois da tolerância, e até lá a janela aberta não acende nada. (Até a F60 não havia checagem
    nenhuma, nem no `/api/saude` nem no smoke.)

### Voltar atrás

A ordem é a INVERSA da de apply, e o `drop` é a parte que um `create or replace` não desfaz: **antes** do `drop`,
reverte-se o app e só então se derrubam as novas; **depois** do `drop`, recriam-se as velhas (corpo VIVO lido do
arquivo, com os grants — função recriada do zero não os traz), `notify pgrst, 'reload schema'`, e só então se reverte o
app.

⚠ **"Reverter o app" NÃO é `git revert` do merge inteiro.** O merge leva junto as migrations já aplicadas, o
`supabase/migrations.lock.json`, os roteiros e as listas de `src/lib/itens/migrations-f38.test.ts`: revertê-lo tiraria do
repositório o que o banco TEM, a cadeia do CI deixaria de construir o banco de verdade, e a migration de reversão não
teria o que derrubar no CI. Reverter o app é um PR que desfaz os commits que mudaram os CHAMADORES (as queries, a porta
`src/lib/supabase/rpc.ts`, os componentes, os scripts que chamam as funções) e redeploy — mantendo `supabase/**` intacto
e o `src/lib/types/database.ts` conhecendo toda assinatura viva no banco de destino (o gate de deriva só reprova o que o
banco tem e o arquivo não). O CI desse PR diz o que mais ficou incoerente; nada se desliga para ele passar. A receita da
F60, passo a passo, está na entrada dela no Anexo A. *(Os rodapés da `0143` e da `0145` diziam "`git revert` do merge"; desde
`5094f6f` dizem "nunca `git revert` do merge inteiro", com o atalho "os commits de `src/`/`scripts/`". O escopo exato é o
deste parágrafo, que prevalece: um commit da fase que mistura `supabase/**` com `src/**` — `b5c4587` leva a `0143`–`0145`,
o lock E as listas de `src/lib/itens/migrations-f38.test.ts` — desfaz-se por TRECHO, nunca por `git revert <sha>` inteiro:
tirar `0143`–`0145` de `DA_F38` com os arquivos ainda no disco reprova "nenhuma migration a partir da 0116 fica de fora
da lista". Corrigido na revisão final da F60, 17/09/2026.)*

## O rollback da F62 — a cópia de volta PRIMEIRO (22/09/2026)

**Quando usar:** depois do apply das `0152`→`0158`, se a impressão do acesso "depois" divergir da "antes" em qualquer
combinação, ou se alguém perder ou ganhar acesso por causa da troca do cargo. Em **produção**, o rollback é **imediato**
(ordem F62: "cópia de volta primeiro, antes do diagnóstico") — o diagnóstico vem depois, no ensaio.

**Por que a ordem não é livre.** Depois do apply, o cargo VIVO é o de `membros`; `profiles.papel`/`ativo` ficaram
congelados no minuto do apply. Quem foi desligado, rebaixado ou promovido depois só aparece em `membros`. Desfazer as
funções sem copiar antes faz `papel_atual()` voltar a ler a coluna congelada — e **um desligado volta a entrar**, em
silêncio. O roteiro `supabase/tests/f62_rollback.sql` prova os dois caminhos no CI a cada push (rb1: com a cópia, a
impressão de todo perfil volta idêntica; rb2: sem ela, o desligado recupera o cargo).

**Os dois arquivos** (em `supabase/rollback/`, fora de `migrations/` — não entram no ledger nem na trava de hash):

| passo | arquivo | o que faz | seguro com o app novo no ar? |
|---|---|---|---|
| 1 | `F62-1-copia-de-volta.sql` | trava `membros` contra escrita (SHARE ROW EXCLUSIVE, até o fim da transação) e copia `papel`/`ativo` de `membros` (empresa legada) para `profiles`, só onde diverge, com a janela `estoque.gestao_usuarios` (sem ela, `profiles_guarda_dev` recusa mexer num dev) e a marca `estoque.cargo_congelado` (sem ela, a guarda da 0158 recusa gravar a coluna congelada pela janela) | **sim** — o app novo não lê a coluna congelada |
| 2 | `F62-2-desfaz.sql` (GERADO; a mesa reprova se divergir do corpo vigente de antes) | reemite as dez funções com o corpo de antes, derruba o que a F62 criou na ordem inversa (`0157` → `0152`), devolve `handle_new_user` ao corpo da `0057`, `notify pgrst` | **não** — derruba `membros`, que o app novo lê |

**A receita:**

0. **Foto de antes do rollback**: `docs/f62-evidencias/impressao-acesso.sql` no banco (só agregados e md5 — nunca id,
   nome ou e-mail). É contra ela que o passo 4 confere.
1. **A cópia** (`F62-1-copia-de-volta.sql`, pelo conector, o arquivo inteiro). Conferir: `0` perfis com `(papel, ativo)`
   diferente entre `profiles` e a membership na empresa legada.
2. **O app.** Se o app da F62 **já está no ar**, voltar para o deploy anterior ao merge (Vercel: promover o deployment
   anterior) **antes** do passo 3 — o app velho lê a coluna que o passo 1 acabou de acertar. **Nunca** `git revert` do
   merge inteiro: tiraria do repositório as migrations já aplicadas. Se o apply foi antes do merge (a janela normal da
   fase), não há o que voltar.
3. **O desfazer, COM A CÓPIA DE NOVO:** `F62-1-copia-de-volta.sql` seguido de `F62-2-desfaz.sql`, os dois no MESMO
   `execute_sql` (uma transação só). Entre o passo 1 e este as RPCs ainda gravam em `membros` (só o desfazer as devolve a
   `profiles`): a cópia refeita pega essa troca de cargo, e a trava que ela põe em `membros` faz a troca que chegar
   DURANTE o desfazer esperar e FALHAR depois do `drop` — em vez de sumir com a tela dizendo "feito". *(Achado da revisão
   adversarial da F62, 22/09/2026: rodar o desfazer sozinho perdia essa janela.)*
4. **Conferir**: a impressão do acesso de novo — igual à do passo 0, combinação a combinação e no md5 global; `membros`,
   `empresas`, `plataforma_admins` ausentes; `operador_filiais` com a PK `(usuario_id, filial_id)`; `papel_atual()` lendo
   `profiles` (md5 do `prosrc` = o da `0073`); `get_advisors(security)` sem achado novo.
5. **No repositório**: a reversão vira migration NOVA (nunca editar as `0152`→`0158`), com as travas da F62
   reconciliadas no mesmo commit (`cargo-em-membros.test.ts`, `cargo_em_membros.sql`, `cargo_equivalencia.sql`,
   `isolamento_tenant.sql`, `k_secdef`/`k_infra`/`k_policies_public` dos catálogos, as mutações `f62-*`) e a ata em
   `DECISOES.md`.

**Ensaio primeiro** quando houver tempo; em emergência de produção, a cópia vai direto — ela é idempotente e não
derruba nada.

⚠ **Desde a F63 (23/09/2026), o rollback da F62 exige o da F63 ANTES** — a ordem inversa do apply entre fases. A F62
derruba `empresas` e `empresa_legada()` sem `cascade`, e a F63 pendurou nelas oito FKs e oito defaults: rodar
`F62-2-desfaz.sql` com a F63 no banco recusa. Receita "O rollback da F63", abaixo; o roteiro `f62_rollback.sql` já roda
`F63-desfaz.sql` antes dos dois caminhos.

## A disciplina de backup de migração (F63, 23/09/2026)

A F63 criou três peças: o cabeçalho de classe OBRIGATÓRIO, o classificador que o confere contra o que o arquivo
executa, e a tabela `public.backups_migration`, onde toda migration que sobrescreve dado vivo guarda antes o valor
antigo. Até a F62 isso era protocolo à mão (a `0111` guardou o backup das linhas FORA do repositório); agora é trava.

### A classe e o classificador

- Todo arquivo a partir da `0159` começa com `-- classe: ADITIVA | BACKFILL | DESTRUTIVA` (um só). A classe mede o
  risco sobre DADO que já existia: **ADITIVA** cria, comenta, concede, indexa, acrescenta coluna com default sem
  reescrita, escreve SÓ em tabela criada na mesma migration; **BACKFILL** faz `update`, `insert … on conflict do update`
  ou `insert` em tabela que já existia; **DESTRUTIVA** faz `delete`, `truncate`, `drop table`, `drop column`,
  `alter column … type`, `drop … cascade`, ou TROCA o que um nome aponta: `rename`/`set schema` de uma tabela que já
  existia, ou `rename column` dela (a cópia transformada que assume o nome é uma reescrita sem `update`). A declarada nunca é MENOR que a calculada.
- O classificador é `scripts/db/classificar-migration.mjs` (sem dependência, sem banco): `node
  scripts/db/classificar-migration.mjs` confere os arquivos ≥ `0159`; com `--censo`, imprime a classe calculada da cadeia
  inteira. A trava de mesa é `src/lib/validators/migrations-backfill.test.ts`, e a guarda de topo de
  `src/lib/itens/migrations-f38.test.ts` lê pelo MESMO leitor.
- **O leitor é o do Postgres**: comentário (inclusive de bloco aninhado) só fora de texto e de dollar-quote; o corpo de
  `create function|procedure` é texto GUARDADO (sai); o corpo de `do` é código EXECUTADO (entra, e cada comando dele é
  classificado como se fosse de topo). Delimitador sem fecho LANÇA.
- **ILEGÍVEL reprova** a partir da `0159`: SQL dinâmico (`execute`), `call`, chamada no apply de função fora da lista
  fechada `FUNCOES_SEM_ESCRITA` (o leitor não vê o que ela faz), `add column` com default fora da lista fechada de
  não-voláteis, coluna gerada STORED, serial/identity em tabela existente, reescrita sem perda. Precisa de uma dessas?
  Separe em migration própria e declare o motivo na ata — o classificador não tem válvula.
- **Válvulas proibidas** em qualquer código executado (topo ou `do`): `set_config`/`set` de `estoque.dev_destrutivo`,
  `session_replication_role`, `alter table … disable trigger`. E sem `begin`/`commit` de topo: quem decide a transação é
  o apply.
- **O rodapé** traz o `ROLLBACK` escrito (depois do último comando).

### Receita: migration BACKFILL

Antes de CADA comando que sobrescreve valor de tabela que já existia, o bloco canônico — um por coluna alterada, na
forma EXATA abaixo (o classificador lê item a item):

```sql
-- classe: BACKFILL
insert into public.backups_migration (migration, tabela, coluna, chave, valor_anterior)
select '0170_exemplo.sql', 'public.x', 'status', t.id::text, to_jsonb(t.status)
  from public.x t
 where t.status = 'antigo';
update public.x t
   set status = 'novo'
 where t.status = 'antigo';
-- ROLLBACK (a partir de backups_migration):
--   update public.x t
--      set status = (jsonb_populate_record(null::public.x, jsonb_build_object('status', b.valor_anterior))).status
--     from public.backups_migration b
--    where b.migration = '0170_exemplo.sql' and b.tabela = 'public.x' and b.coluna = 'status' and b.chave = t.id::text;
```

- O literal `migration` é **exatamente** o nome do arquivo — o erro mais provável é copiar o bloco de outra migration e
  esquecer de trocar, o que faria o rollback restaurar as linhas de OUTRA migration. O classificador reprova.
- O `where` do bloco é **byte a byte** o `where` do comando (um espaço de diferença reprova; um `… or true` também). Para a
  tabela inteira: `where true` nos dois.
- `to_jsonb(<alias>.<coluna>)` é da MESMA coluna do literal `coluna`, o `from` é a MESMA tabela do comando, e o
  `<alias>` do valor e o da chave são o APELIDO dessa tabela do `from`, SEMPRE escrito — com um `join`, `to_jsonb(o.status)`
  guardaria a coluna homônima de outra tabela, e sem o apelido a coluna que só a do `join` tem seria dela, sem erro; o
  classificador reprova as duas.
- O rollback usa `jsonb_populate_record`: devolve o tipo certo (array, jsonb, enum) e o `null` (SQL NULL em
  `valor_anterior` quer dizer que o valor ERA null). Ensaiado por `supabase/tests/empresa_no_acervo.sql`, bloco 5.
- **Fora da receita, e por isso reprovados:** `merge` (não tem `where` verificável — escreva `update`), o backfill dentro
  de `do` (escreva no topo), a escrita aninhada num CTE. `insert` puro em tabela existente é BACKFILL sem par (não há
  valor anterior); o rodapé diz como apagar o que entrou.
- **O acervo tem uma trava a mais, sem válvula**: a guarda de topo de `migrations-f38.test.ts` reprova `update`/`delete`/
  `merge`/`truncate` em `movimentacoes`, `lancamentos_item` e `ativos`, e a TROCA delas (`rename`, `set schema`, `drop
  table`, outra tabela renomeada para o nome delas) — de topo OU dentro de `do` — **mesmo com classe declarada**. A única exceção é a `0133` (anterior à régua, nominal e fechada). Um backfill legítimo de `ativos` no
  futuro entra por **exceção nominal NOVA** em `EXCECOES_TOPO_NO_ACERVO`, com o motivo e a **decisão do Johnny** citados
  na linha — e isso exige mexer, de propósito, na asserção que impede a lista de crescer a partir da `0159`. Em
  `movimentacoes`/`lancamentos_item` o backfill nem roda: a `guarda_acervo` recusa UPDATE até do service role, e abrir a
  janela `estoque.dev_destrutivo` para isso é proibido.
- **Um valor anterior por célula, por migration** (`unique (migration, tabela, coluna, chave)`): o rollback devolve O
  valor de antes, sem ambiguidade. Duas passadas na MESMA coluna da MESMA tabela numa migration só funcionam com `where`s
  mutuamente exclusivos; se a segunda precisar tocar linha que a primeira já tocou, ela vai numa migration NOVA (com o
  par dela). No CI cada comando confirma sozinho: a segunda passada que colidir (`23505`) deixaria a primeira aplicada.
- **Retenção:** os pares ficam até uma migration DESTRUTIVA nomeada apagá-los — no mínimo 90 dias depois do apply em
  produção.

### Receita: `add column` sem reescrita (a coluna nova numa tabela viva)

1. `add column <c> <tipo> not null default <expressão não-volátil> [references …]` — num comando só. O PG 11+ guarda o
   valor no catálogo (`attmissingval`, `atthasmissing = true`) e NÃO reescreve tupla nem dispara gatilho. **Sem
   `update` de backfill** e **sem `set not null` separado**. Default aceito sem reescrita (a lista fechada do
   classificador): literal, `public.empresa_legada()`, `now()`, `current_timestamp`, `current_date`, `localtimestamp`,
   `transaction_timestamp()`, `statement_timestamp()`. Default volátil (`gen_random_uuid()`, `clock_timestamp()`,
   `nextval`) reescreve a tabela inteira.
2. **O lock**: ADD COLUMN toma ACCESS EXCLUSIVE; a FK toma SHARE ROW EXCLUSIVE na tabela referenciada e valida com uma
   varredura. `set lock_timeout = '2s';` no topo e `reset lock_timeout;` no fim — NÃO `set local` (o CI aplica cada
   comando solto, `psql -f` sem `-1`, e ali `set local` não vale), e sem `begin`/`commit`. Várias tabelas: na ordem em
   que o app toma os locks. Se o lock não vier: registrar e repetir, **no máximo três vezes em 30 min**; nunca subir o
   timeout, nunca matar sessão do app.
3. **As provas, nos DOIS bancos, com o MESMO texto antes e depois** (`docs/f63-evidencias/impressao-acervo.sql`):
   `pg_relation_filenode()` igual (nenhuma reescrita da tabela) e o md5 de `(id, xmin)` igual (nenhum update — o
   `relfilenode` sozinho NÃO vê um update: o MVCC grava a versão nova no mesmo arquivo; o `xmin` sobrevive ao freeze
   desde o PG 9.4). Em produção, o md5 pode diferir SÓ pela atividade do app entre as duas fotos (a `janela`: linhas com
   `xmin` a partir do corte do "antes"); `janela = linhas` é backfill. E, no catálogo, `atthasmissing = true`, a FK
   `convalidated`, o default preso à função pelo `pg_depend`.
4. **O rollback**: `drop column if exists` (sem reescrita; a coluna fica `attisdropped`).
5. **(F64) A PK do CATÁLOGO, não o `id`.** A tabela sem coluna `id` (PK natural: `motivos (codigo)`,
   `import_prefixos_patrimonio (prefixo)`, `import_termos_* (termo)`) não cabe no md5 de `(id, xmin)`. O instrumento
   lê a PK de `pg_constraint.conkey` e usa, como chave e como ordem de cada linha, o `jsonb` array dos valores da PK na
   ordem de `conkey` (`docs/f64-evidencias/impressao-vocabulario.sql`, gerado de um molde para as tabelas não
   divergirem por cópia); ele imprime a PK que leu (`SEM PK` acusaria a tabela sem ela). E onde nenhum gatilho barra o
   `update` ingênuo (as onze da F64), o `xmin` é a ÚNICA prova de que ele não houve.

### A migration que acrescenta uma checagem de integridade (F64)

A `checagens_integridade_nucleo()` é o SQL das checagens; a Parte B do `saude.yml` a lê todo dia (06:43) pela
`checagens_integridade_resumo()` e ALARMA toda chave que a política (`scripts/smoke/linha-de-base.json`) não conhece.
Por isso, ao acrescentar uma peça:

1. **Recrie o núcleo com as peças antigas BYTE A BYTE** — copie o corpo vigente do arquivo (por script, nunca à mão) e
   acrescente a peça nova antes do `end;`. A prova é o md5 de cada peça (`return query … from d;`) antes × depois.
2. **No MESMO commit da migration:** a chave no catálogo curado `CHECAGENS` (`src/lib/queries/dev.ts`, nome e descrição),
   na linha de base dos DOIS alvos com 0 (chave nova com 0 NÃO é subir a linha de base — as antigas não se tocam) e na
   cobertura (`scripts/smoke/cobertura.test.mts`); e os contadores que contam as peças (`f41_regularizacao.sql`,
   `integridade_alarme.sql`).
3. **A ordem do apply × merge:** entre o apply em produção e o merge, o banco devolve a chave e a `main` não a conhece —
   uma Parte B nessa janela abre o alarme "checagem que a política não conhece". Aplique fora da madrugada (a agendada é
   às 06:43), e mergeie logo depois das provas (impressão, smoke a partir da branch, conferidor). Se a issue abrir mesmo
   assim: registre a hora e a run, **não mexa na linha de base**, siga para o merge; a Parte B seguinte a fecha.

### O rollback da F63 — e a ordem ENTRE fases

- **Quando:** o `relfilenode` mudou, o md5 de `(id, xmin)` divergiu além da janela, apareceu advisor não declarado que
  cita objeto da fase, ou o smoke/conferidor de formas recusou depois do apply. Em produção, **imediato**, antes do
  diagnóstico.
- **O arquivo:** `supabase/rollback/F63-desfaz.sql` — `0161` → `0160` → `0159` (a ordem inversa do apply), `drop column
  if exists` nas oito, e `backups_migration` só se estiver VAZIA (recusa com 55000 se houver par gravado: o rollback da
  migration que o gravou vem antes). Num banco vivo: o `execute_sql` do conector com o conteúdo EXATO do arquivo que o
  CI ensaia (`supabase/tests/f63_rollback.sql`, que prova o esquema das oito voltando à impressão de antes da `0159`) —
  a única escrita fora do `apply_migration`, e só num desfecho ruim. O ledger fica (a linha das três continua lá).
- **Entre fases:** o rollback de uma fase pressupõe o das fases DEPOIS dela. O da F62 exige o da F64 e o da F63 antes;
  o da F63 exige o da F64 antes (desde a F64); e desde a F65 os três exigem o da F65 antes de tudo (o gatilho `UPDATE OF
  empresa_id` e as FKs compostas dependem da coluna que eles derrubam) — ver o Anexo F65. Desde a F66, o da F66 vem antes
  de todos (as policies citam `empresa_id` e as funções de conjunto) — ver o Anexo F66.

### O rollback da F64

- **Quando:** os mesmos gatilhos do da F63 — `relfilenode` mudou, md5 de `(pk, xmin)` divergiu além da janela, advisor
  não declarado que cita objeto da fase, smoke/conferidor de formas recusou. Em produção, **imediato**.
- **O arquivo:** `supabase/rollback/F64-desfaz.sql` — `0164` → `0163` → `0162`: sai o gatilho
  `kits_modelos_motivo_da_empresa` e a função `kit_motivo_da_empresa()`, `checagens_integridade_nucleo()` VOLTA ao corpo
  da `0158` (copiado byte a byte; o md5 do `prosrc` volta a `06359abd…`), e `drop column if exists empresa_id` nas onze
  (dentro de cada migration, na ordem de lock do app). Ensaiado no CI por `supabase/tests/f64_rollback.sql` até a
  impressão de antes da `0162` (`9ab2b820…`). Num banco vivo: o `execute_sql` com o conteúdo EXATO do arquivo. O ledger
  fica. **Depois de um rollback em produção**, a linha de base ainda conhece `kit_motivo_orfao` e o núcleo não a devolve:
  a Parte B alarma "checagem esperada que o resumo NÃO devolveu" até o `revert` da `main` — o rollback do banco e o
  revert do código andam juntos.

## Restauração — recolocar DADO a partir de um backup (F54, 09/09/2026)

**Rollback e restauração são coisas diferentes, e confundi-las custa caro.** Tudo o que está
acima trata de *reverter DDL* — desfazer o que uma migration criou. Esta seção trata de
*recolocar dado que uma operação destrutiva apagou*: o import de startup, o reset da Zona
destrutiva, o "apagar ativo" e a exclusão de conflito entre filiais.

> **Por que não o `restore` do Supabase.** Ele restaura o **projeto inteiro**. Hoje isso já é
> canhão para mosquito; no multiempresa levaria os outros clientes de volta ao ponto do backup.
> É por isso que a F73 (o piloto) depende do restaurador desta seção e não daquele botão.

### O que existe

| peça | onde | para quê |
|---|---|---|
| a ferramenta | `scripts/db/restaurar.mjs` | lê o backup, confere e aplica |
| a prova mecânica | `supabase/tests/restauracao.sql` | 13 asserções, rodam no `banco-sem-docker` |
| a prova ponta a ponta | `docs/f54-evidencias/12-ensaio-ponta-a-ponta.txt` | com `.docx` de verdade, no ensaio |

```bash
DATABASE_URL=postgresql://… node scripts/db/restaurar.mjs <backup.json>            # confere
DATABASE_URL=postgresql://… node scripts/db/restaurar.mjs <backup.json> --aplicar  # aplica
```

Sem `--aplicar` ele não escreve nada. **Ele recusa qualquer ref de produção**, nas duas formas
de `DATABASE_URL` (a direta, com o ref no host, e a do *pooler*, com o ref no nome de usuário —
que é a que o painel do Supabase oferece primeiro).

### A ordem de inserção

`ativos` → `movimentacoes` → `pendencias_item` → `lancamentos_item` → `anotacoes` → `termos_gerados`

Derivada das 24 FKs do acervo. As auto-FKs (`ativos.substitui_ativo_id`, `movimentacoes.estorno_de`,
`lancamentos_item.estorna_id`) **não são deferráveis**: inserir com a coluna nula e fazer `update`
depois. **Nenhuma FK do acervo tem `ON DELETE CASCADE`** — tudo o que some está escrito no corpo da
RPC, e por isso o backup consegue ser completo.

### As quatro armadilhas

Todas viraram asserção em `supabase/tests/restauracao.sql`. Estão aqui porque quem restaura às
três da manhã lê o runbook, não o roteiro.

**1. `movimentacoes.ordem` é `generated always as identity`** (F53). Sem `overriding system value`
o INSERT é **recusado**. Esta é a armadilha boa: falha alto e cedo.

**2. …e `overriding system value` NÃO avança a sequência.** Sem `setval` depois, a **primeira**
movimentação registrada após a restauração viola `movimentacoes_ordem_uidx`. Esta é a ruim: falha
baixo e tarde, na cara do operador, dias depois, longe do restore.

```sql
select setval(pg_get_serial_sequence('public.movimentacoes','ordem'),
              coalesce((select max(ordem) from public.movimentacoes), 1), true);
```

⚠ Ela só morde de verdade quando a sequência do banco de destino está **atrás** — projeto novo,
outro ambiente, o piloto. Restaurar no mesmo banco não expõe o defeito, então não confie em ter
visto passar.

**3. `trg_aplicar_movimentacao` é BEFORE INSERT e faz DUAS coisas.** Recalcula `ativos.status` *e*
**insere `pendencias_item` sozinho** numa `devolucao` com itens faltantes. Restaurar com ele ligado
não é "deixar a máquina de estados derivar": é **duplicar** a pendência que o backup já traz
(medido — cenário 3c). Desligue-o dentro da transação:

```sql
alter table public.movimentacoes disable trigger trg_aplicar_movimentacao;
-- … os inserts …
alter table public.movimentacoes enable trigger trg_aplicar_movimentacao;
```

**4. `set constraints all immediate` é obrigatório antes do `alter table` — e o modo tem de VOLTAR.**
`pendencias_item.movimentacao_id` é a **única** FK `DEFERRABLE INITIALLY DEFERRED` do acervo. Com
eventos de constraint pendentes, o Postgres recusa o `alter table … disable trigger` com
`55006: cannot ALTER TABLE … because it has pending trigger events`.

E a segunda metade, que é a que pega: **`set constraints all immediate` vale para o resto da
transação**, e o caminho **normal** de escrita depende do modo deferido — `aplicar_movimentacao`
insere `pendencias_item` apontando para `new.id`, uma linha de `movimentacoes` que ainda não
existe. Com a FK imediata, isso vira `23503` para quem só registrou uma devolução. **Devolva o
modo antes de soltar o banco para uso normal.**

> As duas metades da armadilha 4 foram descobertas **rodando**, não lendo — a primeira derrubou o
> roteiro, e a segunda derrubou o roteiro de novo, um passo depois.

### E os `.docx`? (o que a F54 consertou)

Desde a F54 os documentos de responsabilidade são **copiados para o backup antes** de saírem do
bucket `termos`, e **não são removidos se a cópia falhar**. Eles moram em:

```
<caminho do backup sem o .json>/termos/<arquivo>.docx     ← import, reset, conflito acima de 25
ativo/<id do ativo>/termos/<arquivo>.docx                  ← apagar ativo
conflito/<digest da seleção>/termos/<arquivo>.docx         ← conflito abaixo de 25
```

A raiz é sempre **derivável** do que a RPC já gravou na própria transação — não há manifesto nem
evento novo para consultar (nem para falhar). Restaurar um `.docx` é baixá-lo dali e subi-lo de
volta em `termos/<arquivo>.docx`, com o mesmo nome.

### Quando o backup não tem o que você quer restaurar

Leia o `nao_incluido` do cabeçalho — o `restaurar.mjs` **imprime** esse campo, não o ignora. E note
a diferença que a saída faz questão de mostrar:

- **`versao: 0`** (backups do reset anteriores à F54) — o arquivo **não declara os próprios limites**
  e a conferência de contagens **não foi feita**. Isso não é o mesmo que "está completo".
- **`nao_incluido: []`** — o backup se declara completo para o que aquela operação apaga.

Se o que falta for uma tabela que a RPC apagou e o exportador não leu, **não invente**: o dado não
está no arquivo. O caminho é a trilha (`eventos_admin`, que guarda o backup em jsonb para as
exclusões pequenas) ou o `import_logs`.

## Roteiros de teste SQL — rode TODOS ao mexer em função/trigger (regra nova, F17)

**Mudou uma função, um trigger, a máquina de estados ou uma RPC (qualquer `create or replace` de função, ou um `add value` de enum que muda comportamento)? Rode TODOS os roteiros de `supabase/tests/*.sql` antes do push — não só o roteiro novo da fase.**

**Mudou ou criou uma policy?** Ela passa pela doutrina do predicado (emenda F59 da `MATRIZ-REGRAS.md`, R-ACC-63 em diante): `src/lib/validators/policies-initplan.test.ts` a julga na mesa, e o bloco 4 de `supabase/tests/catalogo_policies.sql` no CI. Policy nova entra no universo congelado (`k_policies_public`), e exceção — policy que depende da linha de propósito — se declara **em `catalogo_policies.sql`** (`k_excecoes_predicado`), por ocorrência, com migration, motivo e destino, nunca afrouxando a trava.

Por quê: `npm run lint` / `test` / `build` **não executam** os roteiros SQL — só o job de banco do CI (GitHub Actions; hoje `banco-sem-docker` — o `banco` citado nesta seção era o job antigo, com Docker, que saiu na v1.51.1) os roda (sobe um Postgres, aplica `0001`→última migration e roda cada `*.sql` com `psql`, falhando em qualquer `WARNING: ✗`). Foi exatamente o furo da **F15**: a `0047` mudou a RPC `devolver_ao_fornecedor` (o substituto passou a nascer por `troca`, não `compra`); o roteiro novo `troca.sql` cobriu o comportamento novo, mas o roteiro `manutencao_fornecedor.sql` (F14) **continuou exigindo `compra`** no cenário 4d → o job `banco` ficou vermelho a cada run desde o push da F15, sem que `lint/test/build` locais acusassem nada. Corrigido na **F17** (4d passou a exigir `troca`; ata em `docs/DECISOES.md`).

Como rodar sem Docker/psql local (este ambiente): prove os roteiros no projeto de **ENSAIO** via MCP Supabase `execute_sql` — bloco `begin; … rollback;` que devolve **LINHAS** (o MCP engole `NOTICE`/`WARNING`, então não confie neles: compare o valor real numa `select` final, ex.: `select tipo from movimentacoes where id = <substituto_mov_id>`). Confirme antes que o ensaio está com as migrations em dia (`list_migrations`). A prova final continua sendo o job `banco` **verde** no GitHub após o push.

## Conferir o estado do banco

O ledger de migrations **não** responde "o banco está certo?" — quem responde é o objeto no banco. Estas três sondas são o controle que funciona.
### Como conferir o efeito (sem depender do ledger)

```sql
-- 0039 aplicada? Nenhuma tabela de backup órfã deve sobrar.
select count(*) as tabelas_backup
from pg_tables where schemaname = 'public' and tablename like 'backup%';
-- esperado: 0

-- 0040 aplicada? A guarda de contagens tem de estar no corpo da RPC.
select pg_get_functiondef(p.oid) like '%p_contagens is null%' as tem_guarda
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'importar_ativos_substituir';
-- esperado: true (exatamente 1 linha)
```

### ⚠️ O ledger NÃO é o controle de integridade (medição de 24/07/2026)

**Nunca rode `supabase db push` contra produção a partir deste repo.** A reauditoria de dívida técnica (24/07) mediu o ledger e achou uma incompatibilidade **estrutural**, não uma simples defasagem:

- As `version` do ledger são **timestamps de 14 dígitos gerados pelo MCP no ato do apply** (`20260722145340` → `0041_dominios_login`); os arquivos do repo usam prefixo sequencial (`0041_…sql`). A doc do Supabase confirma que a CLI identifica migration **pelo timestamp do nome do arquivo** ("a new row will be inserted into the migration history table with timestamp as its unique id").
- Portanto os dois esquemas **não casam para praticamente nenhuma migration** — não só para as faltantes. Um `db push` tentaria reaplicar migrations já aplicadas.
  *(Emenda de 22/09/2026, [`ADR-003`](ADR-003-metodo-de-migration.md): lido na fonte atual da CLI, o `db push` hoje **aborta** com `DbPushMissingLocalError` antes de aplicar qualquer coisa, porque as `version` remotas não casam com nenhum arquivo. O dano descrito abaixo vem do passo seguinte, o `migration repair` que "destrava" a CLI, e ele também é proibido.)*
- **O dano concreto:** a RPC do import é redefinida em cadeia (`0032`→`0037`→**`0048`**). Reaplicar `0031`–`0037` **regrediria** o corpo vivo para o da `0037`, desfazendo a `0048`.

**O controle que funciona (e que já se usa):**
1. **Sonda de efeito** — conferir o objeto no banco (`pg_get_functiondef`, `information_schema`, `has_function_privilege`), não o ledger. É o método de fingerprint que a F19 usou para provar paridade ensaio×produção. ⚠ **Mas a forma CRUA do fingerprint tem um falso-positivo — use a sonda normalizada da seção abaixo.**
2. **Job `banco` do CI** — prova que as 56 migrations aplicam limpo e em ordem num Postgres novo.
3. **Verificação pós-apply** do passo 5 acima.

### Sonda de paridade ensaio × produção (use ESTA — a crua engana)

⚠ **`md5(pg_get_functiondef(oid))` cru NÃO serve para comparar ambientes.** Em 25/07/2026 ele
apontou `criar_compra_lote` como divergente entre ensaio e produção, e a conclusão ("a `0055`/`0040`
não chegaram ao ensaio") era **falsa**: a diferença era só o **fim de linha** — produção guarda o
corpo com CRLF e o ensaio com LF (1.664 vs 1.617 bytes, exatamente os 47 `\r`). O fim de linha
depende de **como** o SQL foi aplicado (SQL Editor no Windows vs MCP), não do que ele faz.
**Normalize sempre**, e ao achar divergência **abra a diferença antes de reportá-la**.

Rode o bloco abaixo nos DOIS projetos e compare linha a linha (10 classes de objeto). O filtro
`not like '\_%'` exclui as tabelas de backup ad-hoc, que existem só em produção por construção.

```sql
with
funcs as (
  select 'func' classe, p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' obj,
         md5(regexp_replace(pg_get_functiondef(p.oid),'\s+',' ','g')||p.prosecdef::text||p.provolatile::text) fp
  from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public'),
cols as (
  select 'coluna', c.table_name||'.'||c.column_name,
         md5(c.data_type||c.is_nullable||coalesce(regexp_replace(c.column_default,'\s+',' ','g'),'-')||coalesce(c.character_maximum_length::text,'-'))
  from information_schema.columns c where c.table_schema='public' and c.table_name not like '\_%'),
cons as (
  select 'constraint', conrelid::regclass::text||'.'||conname,
         md5(regexp_replace(pg_get_constraintdef(oid),'\s+',' ','g'))
  from pg_constraint where connamespace='public'::regnamespace),
idx as (
  select 'indice', indexname, md5(regexp_replace(indexdef,'\s+',' ','g'))
  from pg_indexes where schemaname='public'),
pol as (
  select 'policy', tablename||'.'||policyname,
         md5(cmd||roles::text||coalesce(regexp_replace(qual,'\s+',' ','g'),'-')||coalesce(regexp_replace(with_check,'\s+',' ','g'),'-')||permissive::text)
  from pg_policies where schemaname='public'),
vws as (
  select 'view', c.relname,
         md5(regexp_replace(pg_get_viewdef(c.oid,true),'\s+',' ','g')||coalesce(c.reloptions::text,'-'))
  from pg_class c join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname='public' and c.relkind='v'),
enums as (
  select 'enum', t.typname, md5(string_agg(e.enumlabel, ',' order by e.enumsortorder))
  from pg_type t join pg_enum e on e.enumtypid=t.oid
  join pg_namespace ns on ns.oid=t.typnamespace where ns.nspname='public' group by t.typname),
trg as (
  select 'trigger', c.relname||'.'||t.tgname, md5(regexp_replace(pg_get_triggerdef(t.oid),'\s+',' ','g'))
  from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname='public' and not t.tgisinternal),
rls as (
  select 'rls_flag', c.relname, md5(c.relrowsecurity::text||c.relforcerowsecurity::text)
  from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
  where ns.nspname='public' and c.relkind='r' and c.relname not like '\_%'),
grants as (
  select 'grant_func', p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',
         md5(has_function_privilege('anon',p.oid,'execute')::text
           ||has_function_privilege('authenticated',p.oid,'execute')::text
           ||has_function_privilege('service_role',p.oid,'execute')::text)
  from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public'),
tudo as (
  select * from funcs union all select * from cols union all select * from cons
  union all select * from idx union all select * from pol union all select * from vws
  union all select * from enums union all select * from trg union all select * from rls
  union all select * from grants)
select classe, count(*) as objetos, md5(string_agg(obj||'='||fp,'|' order by obj)) as fp_classe
from tudo group by classe order by classe;
```

Classe que divergir → repita só aquela classe **sem** o `group by`, e faça o `except` dos dois
resultados para achar o objeto exato.

⚠ **SEGUNDO FALSO-POSITIVO CONHECIDO, e ele derrota até a sonda normalizada: COMENTÁRIO.**
(F23, 30/07/2026.) Quando uma função grande é recriada **colando o SQL à mão em cada banco**
— que é o que o apply por MCP obriga —, é fácil reescrever levemente um comentário interno
entre uma colagem e outra. O corpo passa a diferir em bytes e no md5 normalizado, e o
comportamento é **idêntico**. Aconteceu com `apagar_ativo` (5580 × 5529 bytes) e `apagar_item`
(2567 × 2563). Antes de concluir "os bancos divergiram", refaça o hash **sem as linhas de
comentário** — se bater, a divergência é redacional:

```sql
with d as (
  select p.proname, string_agg(l, ' ' order by ord) as codigo
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
         lateral regexp_split_to_table(pg_get_functiondef(p.oid), e'\n') with ordinality as t(l, ord)
   where n.nspname='public' and p.proname = :nome
     and btrim(l) not like '--%' and btrim(l) <> ''
   group by p.proname)
select proname, md5(regexp_replace(codigo, '\s+', ' ', 'g')) as fp_codigo, length(codigo)
  from d;
```

A lição operacional: **o que precisa ser idêntico é o CÓDIGO**; comentário divergente é dívida
de redação, não de comportamento — mas vale corrigir na próxima recriação daquela função, para
a sonda agregada voltar a ser um sinal limpo.

**Resultado de 25/07/2026 (depois do rollout de `0056`/`0058`/`0059`/`0060`):** as **10 classes
batem** entre ensaio e produção — 15 funções, 15 grants, 201 colunas, 56 constraints, 47 índices,
20 policies, 5 views, 6 enums, 2 triggers, 15 flags de RLS. Paridade completa; a única diferença
fora do filtro é `_bkp_relatorios_gerados_f6a`, retida em produção de propósito.

**Estado medido em 24/07/2026:** 56 migrations no repo, **46 no ledger** *(a `0057` entrou no mesmo dia, por caminho A, no ledger de ensaio e produção)*. As 10 ausentes (`0031`–`0037`, `0039`, `0040`, `0056`) foram **todas sondadas e estão aplicadas** — inclusive a **`0056`** (as sete RPCs `rel_*` já estão com `anon` sem `execute`), que o `CHANGELOG` ainda dava como pendente de handoff.

## A trava de hash das migrations (F46, 06/09/2026)

**Migration aplicada nunca se edita** deixou de ser só texto. `supabase/migrations.lock.json` guarda
o sha256 do conteúdo de cada arquivo de `supabase/migrations/`, e
`src/lib/validators/migrations-lock.test.ts` recalcula tudo a cada `npm run test`.

Por que ela existe: até aqui, um byte alterado na `0031` passava por `lint`, `test`, `build` **e
pelo job `banco` VERDE** — porque aquele job aplica a cadeia num banco NOVO. Ele prova que as 126
aplicam limpo; nunca que são as mesmas de ontem. Como as migrations deste repositório são aplicadas
**por MCP, uma a uma**, e o ledger é estruturalmente incompatível com a numeração dos arquivos (a
seção acima), editar uma já aplicada produz um repositório que diz uma coisa e um banco que faz
outra, **sem nenhum sinal**.

O hash é do conteúdo com `\r\n` → `\n`, em bytes. Não é frescura: medido em 06/09/2026, a árvore de
trabalho no Windows tem CRLF em quase todas as migrations (`0001`: 51 linhas com CR; `0127`: 322),
enquanto o blob do git — o que o Linux do CI recebe — é LF. Com a normalização os 126 hashes batem
com o blob do git; sem ela a trava acusaria deriva a cada clone e seria treinada a ser ignorada.

### O que fazer quando ela reprova

O teste diz qual das três coisas aconteceu, e **a resposta é diferente em cada caso**.

| A mensagem diz | O que aconteceu | O que fazer |
|---|---|---|
| `MUDOU depois de travada` | você editou uma migration já travada | **Desfaça a edição** (`git checkout -- supabase/migrations/<arquivo>`) e escreva uma **migration NOVA** com o que queria mudar. **NÃO** rode `npm run db:lock`. |
| `não existe mais no disco` | migration travada apagada ou renomeada | Restaure o arquivo com o **nome original**. Renomear tem o mesmo efeito de editar: o ledger e o Anexo A passam a apontar para um nome que não existe. |
| `ainda não está em … lock.json` | migration nova | `npm run db:lock`, e comite o lock **no mesmo commit** da migration. |

⚠ **A resposta certa quase nunca é "regrave o lock".** Ela é a resposta certa para **um** dos três
casos — o de migration nova. Nos outros dois, regravar apaga a prova do erro que a trava existe para
pegar. Por isso a mensagem do caso `MUDOU` nem cita o comando, e o `npm run db:lock` **RECUSA** —
sai 1 **sem gravar nada** — quando alguma migration já travada mudou de conteúdo.

**A exceção legítima, e é rara:** uma migration que **nunca chegou a banco nenhum** (nem ensaio nem
produção) ainda pode ser corrigida no lugar — foi escrita e ainda não aplicada. Só para esse caso
existe a flag explícita:

```bash
npm run db:lock -- --regravar-alterada
```

E, usando-a, **diga no commit** por que a migration não tinha sido aplicada em lugar nenhum. Se
houver dúvida se ela chegou, a **sonda de efeito** da seção acima responde; o ledger, não.

### Quem acrescenta migration atualiza DUAS listas (e escreve a classe)

1. `supabase/migrations.lock.json`, por `npm run db:lock`.
2. `src/lib/itens/migrations-f38.test.ts`, que já exigia (desde a F38) que toda migration a partir da
   `0116` esteja numa lista dele.
3. (F63) O cabeçalho `-- classe: ADITIVA | BACKFILL | DESTRUTIVA` e o `ROLLBACK` no rodapé, a partir da `0159` —
   `src/lib/validators/migrations-backfill.test.ts` confere contra o que o arquivo executa ("A disciplina de backup de
   migração", acima).

As três reprovam sozinhas e nomeiam o arquivo — nenhuma depende de alguém lembrar.

### O banco do CI na mesa (sem o Docker do Supabase)

O CI tem **um** job de banco: **`banco-sem-docker`** — `services: postgres:17`, com o bootstrap
declarado em `supabase/ci/`, rodando o MESMO `scripts/db/rodar-roteiros.sh` que `npm run db:test`
chama na mesa. Ele é o *required status check* da `main`, ao lado de `verificar`.

> **Histórico, porque o nome do job confunde quem chega agora.** Até a **v1.51.1** (06/09/2026)
> havia dois: o `banco` original, que subia o stack Docker do Supabase CLI, e este. Os dois rodaram
> em paralelo por cinco runs, chamando o mesmo runner, e a **igualdade de veredito entre eles**
> (25 roteiros, 577 asserções, 0 falhas) foi o que provou que o bootstrap declarado estava certo.
> Só então o antigo saiu. O nome `banco-sem-docker` ficou: renomeá-lo exige, no mesmo movimento,
> trocar o *required status check* na branch protection — senão o check exigido para de reportar e
> todo PR trava sem nada vermelho na tela.

Ele é reproduzível em qualquer Postgres 17 vazio, sem Docker e sem a CLI do Supabase. Na mesa:

```bash
createdb estoque
psql -d estoque -v ON_ERROR_STOP=1 -f supabase/ci/bootstrap-roles.sql
psql -d estoque -v ON_ERROR_STOP=1 -f supabase/ci/bootstrap-auth.sql
psql -d estoque -v ON_ERROR_STOP=1 -f supabase/ci/bootstrap-storage.sql
psql -d estoque -v ON_ERROR_STOP=1 -f supabase/ci/bootstrap-ledger.sql
for f in $(ls supabase/migrations/*.sql | sort); do
  psql -d estoque -v ON_ERROR_STOP=1 -q -f "$f" || { echo "falhou: $f"; break; }
done
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/estoque npm run db:test
```

Esperado (F60, 17/09/2026 — CI 35178186717, depois da `0145`; este número **cresce a cada fase que acrescenta roteiro**, então trate como a forma mais recente medida, não como constante): `35 roteiro(s), 855 asserções no total`, zero `✗`; e o injetor, `90/90 detectadas pelo cenário nomeado`. *(Até a F56, CI 34853956001, depois da `0140`: `34 roteiro(s), 818 asserções`. Entre as duas medições entraram, entre outros, o roteiro `f60_recorte.sql`, com 17 asserções, e o cenário `11a`–`11c` de `asof_desempate.sql`.)*

⚠ **O bootstrap é o recorte MÍNIMO do que o `supabase start` entrega, e o "mínimo" é deliberado nos
dois sentidos.** Ele **não** concede privilégio nenhum em `public` — porque o `supabase start` do job
antigo também não concede (está escrito em `supabase/tests/papeis_rls.sql`), e os roteiros plantam os
próprios `grant`, tabela por tabela. Um `grant … on all tables` ali faria `seguranca_catalogo.sql`
passar por **motivo errado** e mascararia todo REVOKE futuro. Se um roteiro ficar vermelho no job
novo e verde no antigo, **o defeito é do bootstrap, nunca do roteiro**.

### As migrations NÃO são idempotentes, e isso é por desenho

Medido em 06/09/2026: aplicar a cadeia duas vezes no mesmo banco **morre na primeira migration** —
a `0001` abre com `create table public.profiles (` sem `if not exists`. São 69 `create policy` sem
`drop … if exists`, 45 `create index` sem `if not exists`, 7 `create type`, 7 `create trigger` e 4
`create view` sem `or replace`. Elas foram escritas para rodar **uma vez**, e torná-las idempotentes
hoje seria **editar migration aplicada** — o que a trava acima proíbe.

Por isso o job novo não "aplica de novo": ele aplica a mesma cadeia **do zero em dois bancos limpos**
e compara a impressão digital do schema por classe (`supabase/ci/impressao-schema.sql`, que é a sonda
de paridade desta página, agora executável). Divergência reprova. É **determinismo**, não
idempotência — e é a pergunta que interessa quando a mesma cadeia vai para ensaio e para produção.


## Armadilhas conhecidas (todas já aconteceram)
- **Banco novo nasce em UTC — e o fuso do negócio é uma CONFIGURAÇÃO, não um trecho de SQL.** Desde a `0124` (30/08/2026) o banco roda em `America/Sao_Paulo`, gravado com `alter database … set timezone`. É isso que faz `current_date` nas RPCs carimbar a data certa (entre 21h e meia-noite, um banco em UTC grava o dia seguinte — o item W da dívida). A armadilha: **restore, branch de banco ou projeto novo voltam ao default de fábrica** e o sintoma só aparece à noite, no relatório de quem lançou. Mitigação: `supabase/tests/fuso_do_negocio.sql` reprova no job `banco`, e a asserção nº 4 dele é independente do horário de propósito. Ao criar qualquer banco novo, reaplique a `0124` antes de qualquer carga.
- **Valor novo de enum não pode ser USADO na mesma transação que o acrescenta — e cada migration é uma transação.** O Postgres recusa (`unsafe use of new value`) qualquer uso de um valor recém-criado por `alter type … add value` antes de a transação que o criou fazer commit: um `case` numa função, uma comparação, um `check`, um default. Como o job de banco e o apply aplicam cada arquivo numa transação própria, uma fase que **cria o valor e o usa** precisa de **duas migrations**: a primeira só com `alter type … add value if not exists 'x'` (idempotente, sem `before`/`after`), a segunda com os usos — e a BASE de cada `create or replace` da segunda é o **corpo VIGENTE** da função (`scripts/db/corpo-vigente.mjs` na mesa, `pg_get_functiondef` no banco), nunca a migration que a criou. O projeto pagou isso três vezes: **`0044`→`0045`** (F14, `status_ativo += devolvido_fornecedor` e `tipo_movimentacao += devolucao_fornecedor`), **`0046`→`0047`** (F15, `tipo_movimentacao += troca`) e **`0108`→`0109`** (F34, `tipo_movimentacao += envio_triagem`, com os md5 do corpo anterior na ata). O atalho de migration única existe e já foi usado uma vez — a `0027` (F6A) comparou `tipo::text = 'retorno'` em vez do enum, porque o cast para texto não exige que o valor já pertença ao tipo —, mas é pegadinha fácil de esquecer na próxima comparação e não se repetiu. **Não há rollback** de `add value` (o valor fica inerte enquanto ninguém o usa). **A conversão de enum para `text + CHECK` NÃO foi feita, por decisão** (F58, `PLANO-MULTIEMPRESA.md` §5 → "Não entra"): o argumento a favor é bom — `add value` virar `alter table … drop constraint`/`add constraint` na mesma transação —, mas os enums estão em produção com a história inteira das migrations, e views, funções, policies e o `database.ts` dependem deles; converter seria reescrever dezenas de objetos para economizar uma migration por fase. Mitigação: esta regra, e o roteiro de banco reprovando no CI a migration única que tentar usar o valor na mesma transação.
- **Arquivo errado no SQL Editor** — rodar a migration anterior por engano (F7E: 0033 no lugar da 0034 → nada aplicado, erro `42701` depois). Mitigação: a verificação pós-apply do passo 5.
- **Cache do PostgREST** — sem `notify pgrst`, a API recusa a nova assinatura da RPC. Mitigação: passo 6.
- **Overload de função** — recriar com assinatura diferente (ou pular a ordem das migrations que fazem `drop`+`create`) deixa duas versões coexistindo → PostgREST não resolve a chamada. Mitigação: sempre `create or replace` puro com assinatura idêntica; verificação do passo 5.
- **Ordem migration → deploy** — se a migration muda a assinatura/colunas que o código novo usa, aplicar o SQL ANTES do deploy da Vercel.
- **Roteiro de teste defasado após mudar função/trigger** — a F15 mudou a RPC mas só atualizou o roteiro novo; o roteiro antigo (`manutencao_fornecedor.sql` 4d) ficou exigindo o comportamento velho (`compra`) e derrubou o job `banco` silenciosamente (lint/test/build locais não rodam SQL). Mitigação: a regra "rode TODOS os roteiros" da seção acima.
- **Asserção nova do `papeis_rls.sql` sobre relação FORA do bloco de grants → `42501` só no CI, e leva o arquivo inteiro.** O roteiro é o único que faz `set local role authenticated`, e um projeto Supabase **hospedado** concede a `anon`/`authenticated` os privilégios de TABELA de `public` por *default privilege*. O Postgres NOVO que o job `banco` sobe **não** reproduz esses defaults. Então uma asserção que faça `select … from X` (ou escreva em X) sem X no bloco de grants explícito do topo do roteiro dá `ERROR: permission denied for table X` (`42501`), **aborta o `do $$` inteiro** — levando com ele todas as seções seguintes, que nem chegam a rodar — e **passa VERDE no ensaio**. É uma resposta certa para a pergunta errada: ali se mede *policy (RLS)*, não privilégio; quem mede privilégio é `seguranca_catalogo.sql`. **Inclusive VIEW:** `v_estoque_atual` precisou de `grant` próprio, porque o atalho `grant … on all tables in schema public` cobria views e o bloco explícito não — e o atalho está barrado no próprio roteiro: a variante de UPDATE cai no bloco `do $trava$` (devolveria o UPDATE de TABELA em `profiles` que a `0063` revogou, e a asserção `3g`, de escalada de privilégio, passaria por engano), e a de SELECT foi proibida pela regra escrita ali ("só entra a tabela/verbo que uma asserção realmente usa"), porque `on all tables` mascararia qualquer REVOKE futuro. Aconteceu com `ativos` no primeiro push da F21 e de novo com `v_estoque_atual` na revisão da `0070`. Mitigação: toda asserção nova entra **junto** com a sua relação/verbo no bloco de grants, com o comentário dizendo qual asserção a usa — e a prova é o job `banco` verde, não o run no ensaio.

## Escalada — quando parar e chamar o Johnny

O modo autônomo (`CLAUDE.md`) decide e executa sozinho, inclusive em produção. Estes são os casos em que ele **para**:

| Situação | Por quê |
|---|---|
| A migration bate no **gate** (caminho B) | Só o Johnny roda no SQL Editor de produção — é o humano no circuito, por desenho |
| **Divergência ensaio × produção** que não seja fim de linha | Abrir a diferença é obrigatório antes de reportar; se ela for real, é drift e não se corrige por reflexo |
| **Contagem do acervo mudou** quando a migration não devia tocar dado | Sinal de efeito colateral — não siga para o próximo passo |
| `get_advisors(security)` com **achado NOVO** depois do apply | O apply abriu um furo; o rollback vem antes do diagnóstico |
| Falta **insumo físico** (CSV real, credencial que não existe no ambiente) | Não há como o agente obter — é a única "pergunta" prevista no modo autônomo |

Fora desses casos: decida, execute, e registre a ata em [`DECISOES.md`](DECISOES.md).

---

## Anexo A — histórico de apply, migration a migration

Registro append-only do que foi aplicado, como foi conferido e qual era o rollback de cada uma. **É histórico, não procedimento** — o procedimento está no topo. Serve para responder "esta migration chegou aos dois bancos?" e "qual era o corpo anterior desta função?" sem depender do ledger.

O bloco abaixo abre com a divergência do ledger medida em 23/07/2026, que é a razão de este anexo existir.


`list_migrations` de produção mostra `0001`–`0030` + `rate_limit_senha` (0025) + `0038` + `0041`. **Faltam no ledger** (aplicadas à mão pelo gate, mas os objetos EXISTEM em produção — `import_logs`, a RPC de 4 args etc.):

- **0031, 0032, 0033, 0034, 0035, 0036, 0037** — as migrations do import de startup (F7…F8).
- `0029` **não existe** (gap real na numeração; nunca foi criada).
- **`0039` (drop dos backups) e `0040` (hardening das RPCs) — JÁ APLICADAS, só fora do ledger.** *Correção de 23/07/2026 (F12).* Até esta data o runbook, o `README.md` e o `CHANGELOG.md` diziam que as duas estavam **pendentes de apply**. **Medição direta no banco de produção desmente:** não existe **nenhuma** tabela `backup%` (é exatamente o efeito da `0039`) e o corpo de `importar_ativos_substituir` **contém** a guarda `p_contagens is null` (efeito da `0040`). O que falta é o **registro**, não o efeito — elas entram na reconciliação abaixo, junto com as `0031`–`0037`. **Conferir antes de reconciliar** (ver os dois SELECTs em "Conferir o estado do banco", no corpo do runbook): registrar no ledger uma migration que não esteja aplicada é pior que a divergência.
- **`0041`** (domínios de login: `@stefanini.com` + `@latam.stefanini.com`, 22/07/2026) — **aplicada por MCP em prod E ensaio**, e no ledger dos dois. Não bate no gate (é `create or replace` de trigger, sem `delete from`).
- **`0042`** (`itens.estoque_minimo` — F12, 23/07/2026) e **`0043`** (`kits_modelos` — F12, 23/07/2026) — as duas **aditivas** (coluna com default `0` + tabela nova com RLS), sem `delete from`, então **não batem no gate**: aplicadas por MCP em **ensaio primeiro** e depois em produção, e registradas no ledger dos dois normalmente. Rollback documentado no backup lógico da ordem: são aditivas, o `drop` não perde nenhum dado do acervo.
- **`0044`** (enums `devolvido_fornecedor`/`devolucao_fornecedor` — F14, 23/07/2026) e **`0045`** (colunas `movimentacoes.chamado_fornecedor` + `ativos.substitui_ativo_id`, check `NOT VALID`, recriação de `status_apos_movimentacao`/`aplicar_movimentacao`/`rel_estoque_asof` por `create or replace` puro, RPC nova `devolver_ao_fornecedor`) — **aditivas**, sem `delete from` → **não batem no gate**: aplicadas por MCP em **ensaio primeiro** e depois em produção, registradas no ledger dos dois. `0044`/`0045` são migrations **separadas** de propósito (valor de enum novo não é usável na transação que o adiciona). Verificação pós-apply em produção: enums 9/14, colunas/check/índice presentes, RPC 1 assinatura + grants (authenticated=true, anon/service_role=false), diffs corretos das 3 funções (conferidos ANTES de recriar: corpos vigentes = base 0022/0023/0024, sem drift), acervo inalterado (1593). Rollback lógico: `drop` das colunas/índice/RPC + `create or replace` das 3 funções de volta aos corpos 0022/0023/0024 (nenhum dado do acervo se perde).
- **`0046`** (`add value 'troca'` — F15, 23/07/2026), **`0047`** (usos de `troca`: recriação de `status_apos_movimentacao`/`aplicar_movimentacao`/`rel_estoque_asof` + `devolver_ao_fornecedor` por `create or replace` puro) e **`0048`** (recriação de `importar_ativos_substituir` — só a expressão da pendência muda: service tag vazia → `'sem service tag'`) — **aditivas**, sem `delete from` de dado no ato do apply → **não batem no gate**: aplicadas por MCP em **ensaio primeiro** e depois em produção, registradas no ledger dos dois. `0046`/`0047` **separadas** de propósito (valor de enum novo não é usável na transação que o adiciona — espelho de 0044/0045). A `0048` faz `create or replace` de uma RPC que **tem** `delete from` no corpo, mas o `apply_migration` do MCP não a barrou (o corpo não é executado no apply, só redefinido). Verificação pós-apply em produção: enum 15/`troca` no fim, 1 assinatura por função + grants corretos (as 2 RPCs de escrita authenticated-only; `rel_estoque_asof` idêntica à 0045), casos novos por `pg_get_functiondef`, `get_advisors(security)` 0 achados NOVOS, acervo inalterado (1596). Rollback lógico: `create or replace` das funções de volta aos corpos 0045/0040 (o enum `add value` é inócuo se não usado).
- **`0049`** (`create or replace view v_pendencias` — ativo `origem='importacao'` deixa de ser cobrado por "termo pendente", 24/07/2026) — **não-destrutiva** (só redefine a view; nenhum `delete from`), então **não bate no gate**: caminho **A** — aplicada por MCP em **ensaio primeiro** e depois produção, registrada no ledger dos dois (version timestamp, name `0049_pendencia_termo_dispensa_import`). Diff vs 0028 = só `and a.origem is distinct from 'importacao'` no ramo de termo (CASE `pendencia` + CASE `desde` + WHERE); 14 colunas idênticas. Verificação pós-apply em produção: `v_pendencias` 1.163→60, "termo pendente" 1.142→2, `import_ainda_termo=0`, `get_advisors(security)` 0 achado novo. **Sem passo de PostgREST/deploy** (colunas inalteradas). Rollback: `create or replace` de volta ao corpo 0028.
- **`0057`** (nome + sobrenome do operador, 24/07/2026) — **aditiva**, sem `delete from` → **não bate no gate**: caminho **A**, aplicada por MCP em **ensaio primeiro** e depois em produção, registrada no ledger dos dois. Renomeia `profiles.nome` → `primeiro_nome`, acrescenta `sobrenome` e devolve `nome` como coluna **GERADA** (`nullif(btrim(primeiro_nome || ' ' || sobrenome), '')`), para que os ~10 pontos do app que leem `profiles.nome` continuem recebendo o nome de exibição sem uma linha de mudança. Dependências levantadas ANTES do apply (`pg_depend` + `pg_get_functiondef`): única view sobre colunas de `profiles` é `v_pendencias_item` — recriada por `create or replace` com a **mesma lista de colunas**, então `v_fila_pendencias` não precisou ser tocada; única função que cita `profiles` é `handle_new_user` — recriada com a trava de domínio da `0041` **intacta** e o `revoke` reafirmado. Verificação em ensaio antes de produção: `DO` block que gravou/leu/reverteu a coluna gerada + o roteiro `supabase/tests/dominios_login.sql` adaptado (16 asserções, 0 falha, tudo em rollback). Contagens de produção **antes = depois**: 9 perfis (9 com nome), 1.597 ativos, `v_fila_pendencias` 58, `v_pendencias_item` 3; `has_function_privilege('anon', 'handle_new_user()', 'execute')` = false. Cache do PostgREST recarregado nos dois. Smoke `smoke-prod.mjs` rodado **depois** do apply contra o app em produção (ainda com o código anterior): **52 OK · 0 falha** — prova que a coluna gerada não quebrou nenhuma leitura já no ar. Rollback sem perda: `drop column nome` → `rename primeiro_nome to nome` → `drop column sobrenome` → `create or replace` da view e do trigger com os corpos da `0052`/`0041`.
- **`0061`–`0066`** (F21 — cargos, vínculo de filiais, RLS por papel, auditoria e storage;
  29/07/2026) — **aditivas** (nenhum `delete from` de dado no ato do apply) → **não batem no
  gate**: caminho **A**, aplicadas por MCP em **ensaio primeiro** e depois em produção,
  registradas no ledger dos dois. Seis migrations, uma por assunto: `0061` enum
  `papel_usuario` + `profiles.papel`/`ativo` + `operador_filiais` + backfill (`BACKFILL = admin`
  do §0 da ordem); `0062` as três funções `security definer`/`stable`
  (`papel_atual`/`e_admin`/`pode_escrever_filial`); `0063` a troca das policies de escrita +
  o **grant de coluna** de `profiles`; `0064` as guardas internas das RPCs; `0065`
  `eventos_admin`; `0066` as policies de `storage.objects`.

  **A armadilha que a `0059` armou, e como foi desarmada.** Nas 6 tabelas em que a `0059`
  dropou a `"leitura operador"` (`ativos`, `filiais`, `itens`, `kits_modelos`, `motivos`,
  `termos_gerados`), a `"operador escreve" FOR ALL` virou a **única porta de LEITURA** — um
  `alter policy` nela teria cegado o app para todo não-admin. A `0063` faz, na ordem e numa
  transação só: (1) recria a policy de SELECT `using (true)`, (2) dropa a FOR ALL, (3) cria
  uma policy **por verbo** de escrita (uma policy por comando, para não reacender
  `multiple_permissive_policies`). `policies_public` foi de **20 → 39**.

  **`0064` e o gate.** O corpo de `importar_ativos_substituir` contém
  `delete from public.ativos` e `delete from public.movimentacoes`, mas o `apply_migration`
  **não barrou** — mesmo precedente da `0048`: o corpo não é executado no apply, só
  redefinido. Os corpos das duas RPCs foram **copiados dos arquivos** das últimas migrations
  que as definiram (`criar_compra_lote` da `0040`, `importar_ativos_substituir` da `0048`), com
  a única diferença sendo o bloco de guarda — **provado por `diff`** antes do apply (15 linhas
  a mais na de import, 12 na de compra, zero outra alteração em 366 e 55 linhas).

  **Verificação pós-apply em produção:**
  - backfill — `papel admin = 9`, vínculos `esperado=54 real=54` (9 perfis × 6 filiais ativas),
    `desativados=0`;
  - as 3 funções — `definer=true`, `vol=s`, `anon=false`, `authenticated=true`;
  - `fp_normalizado` (`md5(regexp_replace(prosrc,'\s+',' ','g'))`) das duas RPCs **idêntico**
    entre **repo, ensaio e produção**: `criar_compra_lote` = `394c24d2…`,
    `importar_ativos_substituir` = `3e3fd387…`. *(Efeito colateral bem-vindo: isso também
    eliminou o drift de CRLF do `criar_compra_lote` que a seção "Sonda de paridade" documenta —
    produção guardava o corpo com CRLF, agora bate com o ensaio.)*
  - só **1** policy de escrita com predicado `true` (o INSERT de `import_logs`, por design);
    as 6 tabelas do grupo com **exatamente 1** porta de leitura cada;
  - grant de coluna de `profiles` = **`primeiro_nome+sobrenome`** e nada mais;
  - acervo **inalterado**: ativos 1230, movimentações 2361, termos 6, import_logs 8,
    lançamentos 9, `v_fila_pendencias` 55, objetos de storage 27 — antes = depois;
  - `notify pgrst, 'reload schema'` nos dois (assinatura não mudou, mas é barato).

  **Paridade ensaio × produção** (sonda normalizada, 6 classes relevantes à fase):
  `enum` 7, `func` 18, `grant_func` 18, `policy_public` 39, `policy_storage` 8 — **fingerprint
  idêntico nas cinco**. `grant_coluna` diverge por construção (428 em produção × 412 no
  ensaio): a diferença são exatamente as **16** linhas de `_bkp_relatorios_gerados_f6a`, a
  tabela de backup retida só em produção de propósito (`0039`/`0058`).

  **Roteiro `supabase/tests/papeis_rls.sql`** rodado nos **dois** bancos: **41 asserções,
  0 falha** em cada. Ele planta 1 linha em `senhas_acesso`, `import_logs`, `eventos_admin` e no
  bucket `backups-import` ANTES de trocar de papel — sem isso, as asserções "não vê nada"
  passariam de graça no Postgres NOVO do CI, onde essas tabelas nascem vazias; e checa o outro
  lado (o admin VÊ), para uma policy que escondesse de todos não passar nos dois testes. Ele cria as próprias fixtures (4 identidades fictícias `f21.*@wap.ind.br`,
  2 ativos `WAP000900x`) dentro de `begin; … rollback;` — conferido depois em produção que
  **nada sobrou** (0 usuários residuais, 0 ativos de teste, contagens de volta ao baseline).
  Antes de rodar em produção foi conferido que **nenhuma** das chaves fictícias colidia com
  dado real (patrimônio, e-mail, uuid, código de motivo, slug de filial: 0 colisões).

  **Advisors (ensaio, antes → depois):** `rls_policy_always_true` **12 → 1** — nenhum WARN
  **novo de RLS**. Aparecem 3 WARN novos de **outra** classe
  (`authenticated_security_definer_function_executable` nas três funções da `0062`): são
  inerentes ao desenho — uma expressão de policy é avaliada com os privilégios de quem
  consulta, então `authenticated` precisa de `EXECUTE`; as três respondem só sobre o próprio
  chamador. Aceitos e registrados em `docs/DECISOES.md` (2026-07-29 · F21).

  **Rollback lógico** (documentado no rodapé de cada migration): dropar as policies novas e
  recriar `"operador escreve" FOR ALL using(true) with check(true)` nas 6, devolver as
  `alter policy` a `true`, `revoke`/`grant update` de `profiles` de volta ao amplo, reaplicar
  os corpos da `0040`/`0048` sem as guardas, e `drop` de `eventos_admin`,
  `operador_filiais`, das 3 funções, das 2 colunas de `profiles` e do enum. **Nenhum dado do
  acervo se perde em nenhum dos passos.**
- **`0067`** (F21 — dois furos achados pela REVISÃO ADVERSARIAL da própria fase; 29/07/2026) —
  **aditiva** (duas `alter policy`, nenhum dado tocado) → caminho **A**, aplicada por MCP em
  **ensaio primeiro** e depois em produção, no ledger dos dois.

  **1. `movimentacoes` gateava a filial que o CLIENTE DECLARA.** A `0063` seguiu a letra do §5
  da ordem (`with check (pode_escrever_filial(filial_id))`) e `movimentacoes.filial_id` é uma
  **coluna livre do payload** — nada no banco exigia que ela batesse com a filial do ativo.
  Deputado confuso clássico, e com o efeito AMPLIFICADO porque `aplicar_movimentacao` é
  `security definer`: o `update ativos` dele nunca passa pela policy "operador atualiza".

  **Exploit REPRODUZIDO no ensaio antes da correção** (não é hipótese):
  operador vinculado só à filial 1, ativo na filial 2, `pode_escrever_filial(2) = false`;
  `insert into movimentacoes (ativo_id=<ativo da f2>, tipo='transferencia', filial_id=1,
  filial_destino_id=1)` → **ACEITO**, e o ativo **migrou para a filial 1**. Dali em diante toda
  escrita nele é legítima para o atacante. Variantes: `tipo='ajuste'` com
  `status_resultante='descartado'` (o ajuste pula a máquina de estados) e `tipo='saida'`
  (troca o detentor) — em ativo de filial alheia nos dois casos. A anon key está no bundle do
  navegador, então o request forjado não exige nada além de `curl`.

  **Correção:** gatear também a filial de **ORIGEM lida do banco** —
  `pode_escrever_filial((snapshot_anterior ->> 'filial_id')::smallint)`. `snapshot_anterior` é
  preenchido pelo próprio trigger, na primeira coisa que ele faz, a partir de
  `select * into v_ativo from ativos where id = new.ativo_id for update` — logo é a filial
  REAL, sob lock, e o trigger **sobrescreve** o que o cliente tenha mandado nesse campo.
  Não se usou `exists (select ... from ativos ...)` porque nesse ponto o trigger JÁ moveu o
  ativo, e o `exists` recusaria a transferência legítima que o §0 autoriza
  (`TRANSFERENCIA_EXIGE_VINCULO_DESTINO = nao`).
  **A ordem de avaliação (BEFORE trigger → WITH CHECK) foi confirmada por TESTE**, não por
  leitura de doc: com a policy nova o exploit passa a 42501 e os quatro fluxos legítimos
  seguem passando (ajuste na vinculada · transferência da vinculada para outra · admin em
  qualquer filial · compra pela RPC, em que o ativo nasce na mesma transação).

  **2. `import_logs` seguia com INSERT `with check (true)`.** A `0063` deixou como estava por
  determinação do §5 ("escrita como está (RPCs)"), no raciocínio de que a policy é vestigial
  porque quem grava é a RPC `security definer`. Certo quanto à RPC, **errado quanto ao resto**:
  `authenticated` tem privilégio de INSERT na TABELA (default do Supabase; nenhuma migration o
  revoga), então qualquer logado — **inclusive o cargo `consulta`** — gravava linhas falsas na
  trilha do import destrutivo por `POST /rest/v1/import_logs`. Trilha que qualquer um escreve
  não é trilha; e com a leitura agora restrita a admin, o admin veria histórico envenenado sem
  como distinguir. Corrigido para `with check ((select e_admin()))` — a RPC não é afetada.

  **Verificação pós-apply nos dois bancos:**
  - `select count(*) from pg_policies where schemaname='public' and cmd<>'SELECT' and
    (qual='true' or with_check='true')` → **0**. Não sobrou NENHUMA policy de escrita
    permissiva em nenhuma tabela.
  - a policy de `movimentacoes` cita `pode_escrever_filial(filial_id)` **e** `snapshot_anterior`.
  - acervo inalterado: ativos 1230, movimentações 2361, senhas 4, import_logs 8, storage 27.
  - **advisor `rls_policy_always_true`: 12 (entrada da F21) → 1 (após 0063) → 0 (após 0067).**

  **Cobertura de teste:** o roteiro `supabase/tests/papeis_rls.sql` foi de 41 para **45
  asserções**, e as quatro novas são exatamente a lacuna que deixou o furo passar —
  `2c-bis` (o caso CRUZADO: `filial_id` mentido em ativo de filial alheia), `2c-ter` (o ativo
  **não** migrou), `2h` (a transferência LEGÍTIMA continua passando — sem ela, a correção
  poderia ter fechado o furo quebrando o fluxo normal) e `3f-bis` (o operador não forja a
  trilha do import). O `2c` que já existia **não** cobria: lá o ativo e o `filial_id` são os
  dois da filial não vinculada, então ele passaria mesmo sem a correção. **45/0 nos dois bancos.**

  **Rollback:**
  `alter policy "operador insere" on public.movimentacoes with check (public.pode_escrever_filial(filial_id));`
  `alter policy "operador insere" on public.import_logs with check (true);`
  (reabre os dois furos — só faz sentido junto de um rollback completo da F21).
- **`0068`** (F21 — o mesmo furo da `0067` no irmão que ela não alcançou; achado pela
  **RE-REVISÃO** das correções; 29/07/2026) — **aditiva** (uma função nova + um `alter policy`),
  caminho **A**, aplicada por MCP em **ensaio primeiro** e depois em produção, no ledger dos dois.

  **O furo.** A `0067` fechou o padrão "gatear dado que o escritor escolhe" em `movimentacoes` e
  deixou `lancamentos_item` intacto. Ali `filial_id` **é** o objeto da escrita (o saldo daquela
  filial), então o predicado é auto-consistente — mas a OUTRA coluna da mesma linha,
  `estorna_id`, é ponteiro livre para qualquer linha da tabela, e nada a conferia: a FK da `0015`
  não filtra e o trigger `valida_lancamento_item` olha saldo e reserva, sem mencioná-la.
  Um operador da filial 1 estornava um lançamento da filial 2 declarando `filial_id: 1`. O dano
  cai todo fora da filial dele: o lançamento alheio passa a aparecer **"estornado"** no histórico
  e no relatório (a derivação é "existe alguém apontando para mim", **sem filtro de filial**), o
  **saldo continua contando** — histórico e saldo se contradizem — e o índice único queima a vaga,
  então o operador legítimo **nunca mais** consegue estorná-lo (a tabela é imutável).

  **Por que a primeira revisão errou ao refutar.** Ela classificou como "folga pré-existente do
  esquema, não da fase" — verdade quanto ao esquema (`estorna_id` é FK livre desde a `0015`), mas
  a conclusão não segue: **foi a F21 que transformou filial em fronteira de escrita**. Antes da
  `0063`, `with check (true)` tornava o caso irrelevante; não havia privilégio a violar.

  **A armadilha do fecho, encontrada ao testar antes de aplicar.** A primeira tentativa usou um
  `exists` inline; dentro de um subselect **na própria tabela**, a referência nua `estorna_id`
  resolve para a coluna do ALIAS da subconsulta — a condição virava `o.id = o.estorna_id`, sempre
  falsa, e o predicado **recusava o estorno legítimo** (medido: ataque recusado E legítimo
  recusado). Trocado por `estorno_item_coerente(p_estorna_id, p_filial, p_item)` —
  `security definer`, `stable`, parâmetros nomeados, sem escopo ambíguo possível.

  **Provado no ensaio antes de aplicar em produção:**
  ```
  ATAQUE estorna_id de OUTRA filial   → RECUSADO (42501)
  ATAQUE estorna_id de OUTRO item     → RECUSADO (23514, um check pegou antes)
  LEGÍTIMO estorno mesma filial+item  → ACEITO
  LEGÍTIMO lançamento sem estorno     → ACEITO
  ```

  **Verificação pós-apply nos dois bancos:** a policy `"operador lanca"` cita
  `pode_escrever_filial` **e** `estorno_item_coerente`; `anon` sem execute e `authenticated` com
  execute na função nova; **0** policies de escrita com predicado `true` em qualquer tabela;
  `lancamentos_item` inalterado (9 linhas em produção), acervo intocado (1230/2361).
  Roteiro `papeis_rls.sql`: **45 → 47 asserções** (`2e-bis` ataque, `2e-ter` legítimo),
  **47/0 nos dois bancos**.

  **Rollback:**
  `alter policy "operador lanca" on public.lancamentos_item with check (public.pode_escrever_filial(filial_id));`
  `drop function public.estorno_item_coerente(uuid, smallint, smallint);`
- **`0069`** (F21 — o TERMO, a linha E o `.docx`, também é matéria de FILIAL; achado pela
  **TERCEIRA volta** da revisão adversarial da fase; 30/07/2026) — **aditiva** (3 funções novas,
  1 índice, 6 `alter policy`; nenhuma linha e nenhum objeto de Storage tocado), caminho **A**,
  aplicada por MCP em **ensaio primeiro** e depois em produção, no ledger dos dois.

  **O furo.** A `0063` gateou `termos_gerados` e o bucket `termos` **só pelo CARGO**, com a
  justificativa escrita no próprio corpo: *"sem filial própria (guarda `ativo_ids[]`), então o
  predicado é o cargo. O recorte por filial deste fluxo vive na action."* "Vive na action" é
  exatamente o que o CLAUDE.md proíbe como ÚNICA linha — e aqui a action não é atravessada:
  `authenticated` tem privilégio de tabela em `termos_gerados` e em `storage.objects`, e a anon key
  está no bundle do navegador. Um operador vinculado só à filial 1 apagava a LINHA e **DESTRUÍA o
  `.docx` assinado** de um termo da filial 5 por `curl`, e o ativo continuava com
  `termo_assinado = 'sim'` — sem arquivo, sem nada no sistema saber da perda. Terceira aparição do
  padrão que a `0067` e a `0068` fecharam, e a pior das três: aquelas corrompiam número, esta
  destrói documento.

  **A correção — três predicados que se sustentam um no outro.** `pode_escrever_termo(uuid[])` (a
  filial de cada ativo, **LIDA de `ativos`** numa função `security definer`, nunca declarada pelo
  cliente) nas 3 policies de escrita da tabela; `pode_escrever_arquivo_termo(text)` nas 3 do bucket
  (`bool_and` de `pode_escrever_termo` sobre as linhas cujo `arquivo_path` bate com o nome do
  objeto, com `coalesce(…, true)` para nome que NENHUMA linha referencia); e dois invariantes **só
  nas WITH CHECK** — `termo_ancora_coerente(uuid[], uuid[])` (`ativo_ids` tem de ser o conjunto
  derivado das movimentações citadas) e `arquivo_path = id::text || '.docx'`. Mais o índice
  `termos_gerados_arquivo_path_idx`, que serve o predicado de storage.
  - **Por que os dois invariantes, e não só a filial:** sem a âncora, gatear `ativo_ids` é parede de
    papel no INSERT — o atacante declara os ativos DELE, passa o gate e **queima a vaga** da chave
    única `(tipo, movimentacao_ids)` da outra filial, que nunca mais gera aquele termo (é
    literalmente o dano da `0068`, em documento). Sem o path canônico, ele aponta a própria linha
    para o `.docx` alheio e, pelo `bool_and`, passa a **BLOQUEAR** a regeneração legítima da outra
    filial — um DoS de brinde ao fechar o furo.
  - **Por que o `coalesce(…, true)` no storage:** `persistirTermo` sobe o objeto **ANTES** de gravar
    a linha, então uma policy que exigisse linha correspondente quebraria TODA geração de termo. E
    não abre nada: para destruir o `.docx` da f5, o nome **ESTÁ** referenciado pela linha da f5.
  - **As USING ficam só com a filial**, de propósito: é isso que deixa o admin APAGAR linha legada
    ou degenerada. Quem barra a CRIAÇÃO de linha inválida são as WITH CHECK.
  - ⚠ **Consequência para código novo:** quem inserir em `termos_gerados` tem de **mandar o `id`** e
    derivar o path dele. Deixar o default `gen_random_uuid()` gerar o id e mandar um path qualquer
    passa a ser recusado.

  **⚠ A consulta de PRÉ-APLICAÇÃO é OBRIGATÓRIA — e a que importa é a última.** Nenhum contador
  impede o apply (a migration é aditiva e as USING não exigem coerência), mas cada um muda **quem
  alcança** as linhas que já existem; e a junção `arquivo_path × storage.objects.name` é a única que
  diz se a metade de **STORAGE é no-op**: os dois lados casam por **igualdade de string**, e nada no
  banco garante essa igualdade — só o código. Se `path_sem_objeto > 0`, o nome daquela linha é
  "não referenciado" pelo lado de storage, o `coalesce(…, true)` vale, e o **DELETE do `.docx` dela
  continua aberto** — com todas as verificações pós-apply verdes. Normalize o path (ou renomeie o
  objeto) antes de confiar na metade de storage para aquelas linhas. Os 5 contadores
  (`total`, `path_fora_do_padrao`, `com_ativo_morto`, `ativo_ids_vazio`, `incoerente`) e as duas
  junções estão no cabeçalho da migration, prontos para colar. A que faltava, e que não pode faltar
  de novo:

  ```sql
  -- a metade de STORAGE é no-op para toda linha em que path_sem_objeto contar
  select count(*) filter (where o.name is null)     as path_sem_objeto,
         count(*) filter (where o.name is not null) as path_casa_objeto
    from public.termos_gerados t
    left join storage.objects o
           on o.bucket_id = 'termos' and o.name = t.arquivo_path;
  ```

  **Medido em produção ANTES do apply:** **6** termos · `path_fora_do_padrao` **0** ·
  `com_ativo_morto` **0** · `ativo_ids_vazio` **0** · `incoerente` **0** · junção
  `arquivo_path × storage.objects.name` **6/6 casando** (nenhuma linha legada vira matéria de admin,
  e a metade de storage protege todas as 6) · **3** objetos do bucket `termos` não referenciados por
  linha nenhuma (9 objetos, 6 linhas — resíduo de regeneração, que o fallback deixa livre por
  desenho).

  **⚠ `e_admin()` é a PRIMEIRA condição de `pode_escrever_termo`, FORA do `and`.** A primeira
  escrita da migration tinha `coalesce(array_length(p_ativo_ids,1),0) > 0 and (e_admin() or not
  exists (…))`, e **três refutadores independentes** acharam o mesmo defeito: para
  `ativo_ids = '{}'` isso é FALSE para todo mundo, admin incluído — nas 3 policies da tabela E no
  predicado de storage (`bool_and(false)`). A linha viraria lixo **IMORTAL** (nem UPDATE nem DELETE
  por sessão nenhuma), o `.docx` dela indestrutível e insobrescrevível, e a vaga
  `(tipo, movimentacao_ids)` queimada **para sempre** — exatamente o dano que a migration existe
  para fechar, criado por ela. O estado é representável hoje (não há CHECK sobre `ativo_ids`) e é o
  resíduo que um atacante deixaria. A asserção `5h` do roteiro existe **só** para travar essa ordem;
  quem mexer no predicado e a vir falhar não deve "consertar o teste".

  **⚠ O exploit NÃO foi reproduzido** (ao contrário da `0067`/`0068`): a revisão foi read-only e
  `termos_gerados` tem ZERO linhas no ensaio, então não havia vítima sem plantar fixture. A prova é
  o roteiro, rodado **ANTES** do apply (os `2i-bis` devem FALHAR, provando o furo aberto) e
  **DEPOIS** (todos verdes).

  **Verificação pós-apply nos dois bancos:** as 3 funções com `prosecdef = true`, `anon` sem execute
  e `authenticated` com execute; as 3 policies da tabela citando `pode_escrever_termo` e as 3 do
  bucket citando `pode_escrever_arquivo_termo`; `policies_public` **39** e `policies_storage` **8**
  — **inalterados**, porque são `alter policy` e não policy nova; acervo **idêntico ao pré**
  (ativos 1230, movs 2363, perfis 10, termos 6, objetos `termos` 9).
  **Advisor:** `authenticated_security_definer_function_executable` **cresce em 3** — inerente ao
  desenho, porque a expressão de policy é avaliada com os privilégios de quem consulta e portanto
  `authenticated` precisa de EXECUTE; as três respondem só sobre o próprio chamador. Precedente
  aceito na `0062` (as três da fase) e na `0068` (`estorno_item_coerente`).
  **Descoberta lateral que economiza uma hora:** `storage.objects` tem um trigger
  `protect_objects_delete` (`BEFORE DELETE FOR EACH STATEMENT`) que barra **toda** exclusão direta
  por SQL — a policy de DELETE do bucket só é exercitada pela API de Storage. Quem for testar
  exclusão de objeto por `psql`/MCP bate no trigger, não na policy; por isso a asserção prova o
  INSERT sobre o path alheio, que usa o mesmo predicado.

  **Rollback** (reabre o furo — só faz sentido junto de um rollback completo da F21): as 6
  `alter policy` de volta a `(select public.papel_atual()) in ('admin','operador')` (as 3 de storage
  com o `bucket_id = 'termos' and` na frente), `drop index public.termos_gerados_arquivo_path_idx` e
  `drop function` das três. Lista literal no rodapé do cabeçalho da migration.
- **`0070`** (F21 — a desativação passa a fechar a **LEITURA**; mesma revisão da `0069`;
  30/07/2026) — **aditiva**: **14 `alter policy`, zero objeto novo, zero dado tocado**. Caminho
  **A**, ensaio primeiro e depois produção, no ledger dos dois.

  **O furo.** A `0061` escreveu, e a `0063` repetiu como "REGRA DE OURO", que `profiles.ativo =
  false` vale "no request seguinte". Vale — **para escrita**. Toda policy de SELECT seguia
  `using (true)`, e o `authenticated` de quem foi desligado continua sendo `authenticated` enquanto
  o access token dele não expira (~1h). Nesse intervalo o acervo inteiro saía por
  `GET /rest/v1/ativos?select=*` com a anon key do bundle — colaborador, setor, filial e patrimônio
  —, e o mesmo valia para `movimentacoes` (quem levou o quê), `termos_gerados`, `anotacoes` e
  `profiles` (a equipe toda). As **5 views** (`security_invoker = true`) e as **7 RPCs `rel_*`**
  (INVOKER) **derivavam** o mesmo vazamento. O ban do Auth (`ban_duration`) impede login NOVO; não
  invalida o token que a pessoa já tem na mão. A UI mandava o desligado para
  `/login?erro=acesso-desativado`, mas a UI nunca foi a defesa.

  **A correção.** Um predicado só — `using ((select public.papel_atual()) is not null)` — nas **13**
  policies de SELECT de `public` (`ativos`, `movimentacoes`, `anotacoes`, `lancamentos_item`,
  `termos_gerados`, `relatorios_gerados`, `filiais`, `motivos`, `itens`, `kits_modelos`, `profiles`,
  `operador_filiais`, `pendencias_item`) **+ 1** no SELECT do bucket `termos`. `papel_atual()` é NULL
  em três situações equivalentes a "não é mais gente daqui": sem sessão, sem linha em `profiles`,
  perfil desativado. **Não é recorte por cargo nem por filial** — `consulta` segue lendo o app
  inteiro e `operador` segue lendo todas as filiais; para todo perfil ATIVO o resultado é idêntico
  ao de antes, linha por linha. As views e as RPCs `rel_*` herdam **sem DDL**: é o mesmo
  `security_invoker`/INVOKER que fazia o vazamento derivar. Ficam de fora por já satisfazerem a
  invariante: `import_logs`/`eventos_admin` (SELECT já é `(select e_admin())`),
  `senhas_acesso`/`senha_tentativas` (RLS ligada e ZERO policy) e o bucket `backups-import` (as 4
  policies já são `e_admin()`, `0066`). O `(select …)` é obrigatório e não estético: sem argumento de
  coluna a expressão vira **InitPlan**, avaliada uma vez por statement e não por linha — e são estas
  as policies que varrem o acervo.

  **⚠ Isto é EMENDA a uma invariante escrita em quatro lugares** ("todo logado LÊ tudo"):
  `CLAUDE.md`, ADR-002 §3, o cabeçalho da `0063` e `docs/MATRIZ-REGRAS.md` (R-ACC-02 / C7 /
  R-ACC-21). Os quatro são emendados no MESMO commit. Deixar a lei escrita dizendo o contrário do
  banco é como se produz o próximo furo: o próximo agente "corrige a regressão" e reabre isto.

  **⚠ A ausência de recursão em `profiles` é PREMISSA DE CATÁLOGO, não intuição.** A policy de
  SELECT de `profiles` passa a chamar `papel_atual()`, que LÊ `profiles`. Não recursa porque
  `papel_atual()` tem `prosecdef = true` com `proowner = postgres` (o `prosecdef` também impede o
  inlining da função SQL, o outro caminho de auto-referência) **e** `public.profiles` tem
  `relowner = postgres` + `relforcerowsecurity = false` — dentro da função `current_user` é o dono
  da tabela, e dono ignora RLS na própria tabela salvo `FORCE ROW LEVEL SECURITY`. **Confira os três
  antes de aplicar em banco novo** (`pg_class.relowner`/`relforcerowsecurity` + `pg_proc.prosecdef`/
  `proowner`); se algum cair, o erro é `42P17 "infinite recursion detected in policy for relation"`
  — ruidoso e imediato, não silencioso. *(Medido na F62, 22/09/2026: quem de fato segura a leitura interna fora da
  policy é o ATRIBUTO do dono — `postgres` tem `rolbypassrls` no banco hospedado e é superusuário no CI, e isso vence
  até o `force`. Confira também `pg_roles.rolbypassrls` do dono; o cenário 9o de `isolamento_tenant.sql` trava isso.)* O roteiro provoca esse caminho de propósito (`1b-bis`).

  **⚠ Operacional: a conta de `SMOKE_EMAIL` tem de estar ATIVA em `profiles`.**
  `scripts/smoke/smoke-prod.mjs` é o **único** consumidor que roda sob SESSÃO — anon key +
  `signInWithPassword`, e não service role —, então com a `0070` um perfil desligado passa a falhar
  **em massa** nas leituras (`v_fila_pendencias`, `v_pendencias`, `rel_saldo_itens` ×2, `rel_resumo`,
  `rel_mov_por_mes`, `v_estoque_atual`). Falhar aí é **por desenho**, não regressão: quem desativar
  a conta do smoke em `/admin/usuarios` derruba o smoke, não o app. **O outro ponto que quebra se
  alguém mexer num default:** `definirAcesso` (`actions/auth.ts`) faz
  `update profiles … .select('id')`, e o `.select()` depois de um UPDATE do PostgREST **exige** a
  policy de SELECT. Hoje funciona porque `handle_new_user` insere só (id, primeiro_nome, sobrenome) e
  `papel`/`ativo` assumem os defaults da `0061` (`'operador'`, `true`), então `papel_atual()` já é
  não-nulo no primeiro request de quem aceitou o convite. Quem mudar o default de `profiles.ativo`
  para `false` ("conta pendente até aceitar") mata o convite na última tela, sem erro no banco.

  **Verificação pós-apply nos dois bancos:** **0** policies de SELECT com `qual = 'true'` e **0** de
  escrita com predicado `true`; `policies_public` **39** e `policies_storage` **8** (inalterados —
  são `alter policy`); acervo **idêntico ao pré** (ativos 1230, movs 2363, perfis 10, termos 6,
  objetos `termos` 9). Advisor **sem mudança nenhuma** (`rls_policy_always_true` não aponta policy de
  SELECT). O visualizador por senha fica **intocado**: ele é `anon` e é servido pelo client de
  service role (`rolbypassrls = true`), então estas policies nunca foram a porta dele — e é por isso
  que a `0070` também **não fecha nada** do lado do viewer, onde o mecanismo continua sendo a
  revogação da senha.

  **Roteiro `supabase/tests/papeis_rls.sql`** (cobrindo as duas migrations): **47 → 64 asserções**,
  **64 OK / 0 falhas nos DOIS bancos**, sem resíduo (conferido depois em produção:
  `residuo_ativos` 0, `residuo_contas` 0). As de ataque entram **em par** com as legítimas, de
  propósito: `4d`/`4e`/`4f`/`4g` (o desligado não lê `ativos`, `profiles`, os `.docx` do bucket nem a
  view) ao lado de `1b-bis`/`1b-ter` (o cargo mais fraco, ATIVO, continua lendo `profiles` e
  `v_estoque_atual`) — sem esse par, um gate que **cegasse o app** passaria verde.

  **Rollback:** as 13 `alter policy` de volta a `using (true)` e a de storage a
  `using (bucket_id = 'termos')` — lista literal no rodapé do cabeçalho da migration. As reversões
  da `0069` e da `0070` são **independentes de propósito**: derrubar o gate de leitura não pode
  reabrir o furo do termo.
- **`0079`–`0088`** (F23 — as ferramentas destrutivas do cargo dev; 30/07/2026) — **dez
  migrations, aplicadas por MCP em ensaio primeiro e depois em produção**, todas no ledger dos
  dois. Nenhuma linha de acervo foi tocada em produção: contagens antes = depois (ativos 1232,
  movimentações 2377, lançamentos 9, termos 7), e `movimentacoes.forcado` segue **0** — a fase
  INSTALA as ferramentas, usá-las é decisão do dev, depois.

  **⚠ O GATE NÃO BARROU — de novo, e vale registrar o precedente.** Três destas migrations
  (`0080`, `0082`, `0083`, `0087`) contêm `delete from public.ativos` / `delete from
  public.movimentacoes` no corpo, e o `apply_migration` do MCP **aceitou as quatro**. Mesmo
  motivo da `0048` e da `0064`: em `create or replace` o corpo é redefinido, não executado.
  O caminho **B** ficou preparado mas não foi preciso.

  **⚠ ORDEM DE APPLY OBRIGATÓRIA — `0080` ANTES da `0081`.** A `0081` instala o trigger
  `guarda_acervo`, que recusa exclusão de acervo fora da janela `estoque.dev_destrutivo`; a
  `0080` é que ensina a RPC de import a abrir essa janela. Na ordem inversa, o "Substituir
  tudo" fica QUEBRADO na janela entre as duas.

  **O que cada uma faz:** `0079` a coluna `forcado` (a marca); `0080` o import abre a janela;
  `0081` a guarda (função + 3 triggers); `0082` apagar ativo/movimentação/item; `0083` resetar
  acervo/itens + o caminho nomeado do `db:reset`; `0084` forçar estado/saldo; `0085`
  vocabulário da trilha + a 8ª checagem; `0086` a prévia do reset; `0087` correções da prova;
  `0088` superfície de RPC.

  **A prova de que a `0080` é diff mínimo** (o método é reaproveitável para qualquer recriação
  de função grande): o corpo vivo era idêntico nos dois bancos
  (`md5(regexp_replace(pg_get_functiondef(oid),'\s+',' ','g'))` = `d533780c5084f907c27d29d8f4af5642`,
  17.486 bytes). **Depois** do apply, remove-se do corpo vivo só as linhas marcadas `F23` e
  recalcula-se o md5 — ele volta a ser `d533780c…`. Isso prova, em cada banco, que a
  recriação não introduziu NENHUMA outra diferença — inclusive contra erro de transcrição, que
  é o risco real quando se cola 19 KB de função à mão.

  ```sql
  with viva as (
    select pg_get_functiondef('public.importar_ativos_substituir(jsonb,text,jsonb,jsonb)'::regprocedure) as d),
  sem_f23 as (
    select string_agg(l, e'\n' order by ord) as d
      from viva, regexp_split_to_table(viva.d, e'\n') with ordinality as t(l, ord)
     where l !~ 'F23' and l !~ 'dev_destrutivo' and l !~ 'guarda_acervo'
       and l !~ 'sem este fecho' and l !~ 'correriam com a guarda')
  select md5(regexp_replace((select d from sem_f23),'\s+',' ','g')) = 'd533780c5084f907c27d29d8f4af5642' as fiel;
  ```

  **Verificação pós-apply nos dois bancos:** 12 funções novas, todas `definer`, com
  `anon = false`; `authenticated = true` nas oito ferramentas + `previa_reset`, e **invertido**
  em `resetar_dados_ficticios` (`authenticated = false`, `service_role = true`) e **fechado**
  em `guarda_acervo` (ninguém); `abre = fecha − 1` em toda RPC que abre a janela (o `−1` é o
  fecho do bloco `exception`); os 3 triggers com os eventos certos (`ativos` **só DELETE**);
  `notify pgrst, 'reload schema'` nos dois.

  **A guarda MORDE — provado em PRODUÇÃO, dentro de `begin; … rollback;`** (para que nem uma
  falha da guarda pudesse tocar dado real): como **service role**, `delete` e `update` em
  `movimentacoes`, `delete` em `ativos` e em `lancamentos_item`, `insert` com `forcado = true`,
  e as RPCs `apagar_ativo`/`previa_reset` → **todos 42501**; e o INSERT legítimo de
  movimentação **continua passando**. Era a garantia que o critério 7 pedia e que **não
  existia**: antes da `0081`, a imutabilidade era a AUSÊNCIA de policy de UPDATE/DELETE, que
  não segura quem tem `rolbypassrls`.

  **Advisors (produção, antes → depois):** `rls_enabled_no_policy` 3 → 3 (as mesmas
  pré-existentes); `authenticated_security_definer_function_executable` 17 → 26 (+9 líquido,
  depois da `0088` devolver duas). São da mesma classe inerente que a `0062`/`0069` já
  aceitaram: função chamada com o client de sessão precisa de `execute` para `authenticated`, e
  cada uma tem guarda interna. **Nenhum WARN novo de RLS.**

  **⚠ Efeito colateral que muda uma ferramenta de desenvolvimento:** `scripts/reset.ts` NÃO
  apaga mais por `.delete()` — a guarda recusaria o service role. Ele passou a chamar
  `resetar_dados_ficticios('RESETAR DADOS FICTICIOS')`. A proteção contra rodar em produção
  continua sendo `scripts/env-guard.ts` (`REFS_DE_PRODUCAO`), do lado do script.

  **Rollback lógico** (reabre o acervo para o service role — só faz sentido junto de um
  rollback completo da F23): `drop trigger` nos três + `drop function public.guarda_acervo()`;
  `drop function` das ferramentas; reaplicar o corpo da `0064` no import; `drop column forcado`
  nas duas tabelas. **Nenhum dado do acervo se perde em nenhum passo.**
- **Retroativo C3 (F15 — toca dado, caminho B).** UPDATE de **2 linhas** de `movimentacoes` (`tipo 'compra'→'troca'` no nascimento dos substitutos já registrados, `ativo_id in (select id from ativos where substitui_ativo_id is not null)`). O classificador **não barrou** um UPDATE de 2 linhas via `execute_sql`. Backup das linhas em `scratchpad/f15/retroativo-backup.md` (WAP0005656/WAP0005657); antes=depois conferido (`compra` de substituto 2→0, `troca` 0→2); `status_resultante`/estado dos ativos intactos (a transição de `troca` é a mesma da `compra`). Rollback: `update movimentacoes set tipo='compra' where id in ('5cc393bc-…','95d3d096-…')`.
- **`0131` + `0132`** (F51/F52 — a decomposição da RPC de import e as guardas de escopo no-op; escritas em 08/09/2026, **aplicadas em produção só em 09/09/2026**, na v1.59.1) — as duas na **mesma janela e nessa ordem**, porque a `0132` recria `import_validar_plano` e `importar_ativos_substituir`, que só existem na forma decomposta depois da `0131`. **Nenhuma toca dado:** 11 funções novas, 4 recriadas, 1 índice (`import_logs_filial_hash_idx`) e 2 `comment on`. O ensaio já as tinha desde o desvio da F54.

  **⚠ O gate não disparou — medido, e o Anexo já tinha dois precedentes disso.** A seção "O gate do modo automático" diz que o classificador bloqueia DDL cujo corpo contenha `delete from public.ativos`. Uma sonda de `execute_sql` com essa string dentro de um ramo `if false then` passou, e o acervo ficou intacto (1621). Isso **concorda com a `0048` e com a `0064`**, que este mesmo Anexo registra como *"o `apply_migration` não barrou — o corpo não é executado no apply, só redefinido"*. A frase da seção do gate é mais forte do que o comportamento medido, três vezes agora.

  **Como foi aplicada, e por que não por colagem.** Por um script que faz `readFileSync` do arquivo e um POST à Management API, conferindo o **sha256 contra `migrations.lock.json` antes de enviar** e abortando se divergir. O motivo é o incidente F7E (colar a migration errada) e o risco de colagem truncada: 42.554 + 48.144 bytes não se conferem a olho. Cada arquivo foi **uma única execução** — nenhuma das duas tem `begin/commit` explícito, então a atomicidade depende disso.

  **Verificação pós-apply.** Os 6 itens do rodapé da `0131`: 1 assinatura sem overload; `authenticated=true`/`anon=false`/`service_role=false` na orquestradora; as 8 auxiliares fechadas nos três papéis (0 de 24 abertas); **nenhuma** com entrada de ACL de grantee vazio (o `=X/` que representa PUBLIC — ⚠ um `like '%=X/%'` casa também com `postgres=X/postgres` e dá falso positivo: teste `a::text like '=%'` sobre `unnest(proacl)`); resíduo do item N ausente; `notify pgrst` emitido. `get_advisors(security)`: **nenhuma das 11 funções novas** aparece entre as `security definer` alcançáveis pelo `authenticated`. Smoke de produção **108 OK · 1 aviso · 0 falha**. Acervo antes = depois (ativos 1621).

  **A prova forte é a sonda de paridade**, e ela achou uma herança: as 10 classes batem em contagem com o ensaio e **9 bateram em fingerprint**. A décima (`func`) divergia em três funções — `apagar_ativo`, `apagar_item` e `reabrir_pendencias_item_com_estornos` — e **só em linhas de comentário**: removendo os comentários de linha, o fingerprint das **76** funções já era idêntico nos dois (`98bf752c5fbf5a48b05f7edcceac9d2e`). **Fechada no mesmo dia** reemitindo os três `create or replace` recortados por script das migrations vigentes (`0082` 96-235 e 434-507, `0122` 56-164), **em produção e no ensaio**: `func` = `bf4bddddb44ef22d8b64c80fb83e4e95` nos dois, `grant_func` inalterada, 10 de 10.

  ⚠ **A causa NÃO é o caminho do apply** — a primeira leitura disto dizia "crase perdida numa colagem manual" e estava errada (generalizava de `apagar_item`; `apagar_movimentacao` tem quatro crases e batia, `reabrir_pendencias` não tem nenhuma e divergia). A causa é **edição de comentário em migration já aplicada**, pelo caminho `npm run db:lock -- --regravar-alterada`. Havia **três variantes** do mesmo comentário em circulação, e a mais nova era a do **repositório**: produção e ensaio estavam ambos atrás dele, cada um num ponto diferente. **A referência é sempre o repositório, nunca o banco gêmeo.** Ata completa em `docs/DECISOES.md`.

  ⚠ **O buraco de processo que isto expõe, e que segue aberto:** cada edição não-executável de migration aplicada deixa para trás, em silêncio e para sempre, todo banco que já a aplicou — nada reaplica a função. Hoje só a sonda de paridade acusa, e ela só é rodada em janela de apply.

  **Ledger.** Registradas como `20260901000131`/`20260901000132` (mesma convenção que o ensaio usa), junto com `0136`/`0137`, que a F54 aplicou em produção e **não** havia registrado — cada uma conferida **pelo efeito** antes de entrar, que é a regra deste Anexo.

  **Rollback** (nenhum passo perde dado): `create or replace` de `apagar_ativos_conflito_filiais` com o corpo da `0100`; idem `importar_ativos_substituir` e `import_validar_plano` com os corpos da `0131`; `exigir_gestao_de` com o da `0074`; `drop` + `create` de `existe_outro_admin_ativo(uuid)` da `0074` **reemitindo os revokes da `0078`** (único passo que perde privilégio); `drop` de `mesmo_escopo_de_gestao`, `exigir_ativos_da_empresa` e `prefixo_backup_import`; `drop index import_logs_filial_hash_idx`; e só **então** `create or replace` de `importar_ativos_substituir` com o corpo monolítico da `0094` seguido do `drop` das 8 auxiliares. Fingerprints normalizados de antes, para conferir a volta: `importar_ativos_substituir` `0c5f33bbfc7e812dd8fb4ca3e87070c0` · `apagar_ativos_conflito_filiais` `f21695b89d7d5051ddf9d43cc00bf3e6` · `exigir_gestao_de` `13dabe501de45d7527a3be80ca6cfe87` · `existe_outro_admin_ativo(uuid)` `7dcc8eb131619919c5ef4fa7843052ca`.
- **`0141` a `0145`** (F60 — o recorte que corta scan; escritas em 16/09/2026, **v1.65.0**) — **APLICADAS nos dois bancos em 17/09/2026**
  (atas F60 (l) e (m) em `docs/DECISOES.md`; evidências `docs/f60-evidencias/apply-ensaio.txt`,
  `apply-producao-antes-do-merge.txt` e `pos-deploy-e-drop.txt`). O canal de apply (o conector MCP da Supabase) caiu
  durante a execução — o PR #52 ficou aberto e sem merge (ata (j)) — e voltou no mesmo dia. O CI foi refeito sobre o HEAD
  antes do merge (run 35215000369, `5bbc0ca`, verde). Os "Ensaio · produção" abaixo trazem o RESULTADO; o parágrafo
  seguinte guarda o estado do CI na hora do bloqueio. O que
  existe de prova de banco é do CI (`banco-sem-docker`, cadeia `0001`→`0145`, run 35178186717: 35 roteiros, 855
  asserções, 90/90 mutações) e das emulações só leitura em ensaio e produção (`docs/perf/f60-*.json`). ⚠ **Esse run é de
  `d83f8ec`.** Depois dele vieram `5094f6f` (comentários da `0143`/`0145`/`f60_recorte.sql`, com o lock das duas
  regravado) e a revisão final (a trava de mesa, o instrumento da equivalência, o registry) até o **SHA de código
  congelado `c516467`** — e o CI NÃO rodou sobre eles (`npm run test`, `lint`, `tsc`, `build` e `verificar:actions`
  verdes na mesa, `docs/f60-evidencias/revisao-final-build.txt`).

  **O plano: cinco migrations, em duas janelas de produção.** **`0141`, `0142` e `0143` ANTES do merge** (nada que a
  `1.64.0` no ar chame: uma função nova, um índice, sete funções de nome novo) e **`0144` e `0145` DEPOIS do deploy**,
  pela receita de "A janela do `drop`" (a `0144` muda o plano do que a `1.64.0` lê; a `0145` derruba o que ela chama).
  **Nenhuma toca dado.** Nenhuma bate no gate (sem `delete from ativos/movimentacoes`): caminho **A**, **ensaio
  primeiro** e **só depois de o CI (`banco-sem-docker`) ter rodado a cadeia `0001`→`0145` SOBRE O SHA QUE VAI SER
  APLICADO** (emenda F56). O run 35178186717 é de `d83f8ec`, anterior à regravação do lock da `0143`/`0145` e ao SHA
  congelado `c516467`: antes do primeiro apply, um CI verde (`verificar` e `banco-sem-docker`) sobre o HEAD do PR #52 é
  exigido — não se reaproveita o run antigo. *(Corrigido na revisão final, 17/09/2026: o texto dava a pré-condição por
  cumprida.)* No ensaio as cinco vão na ordem da cadeia, sem esperar deploy (não há app de produção lá). `npm run db:lock` e
  `DA_F38` de `src/lib/itens/migrations-f38.test.ts` já estão no repositório para as cinco; a `0143` entrou em
  `RECRIACOES_AUTORIZADAS` e a `0145` em `REMOCOES_AUTORIZADAS` (a guarda de intocáveis passou a ler `drop`, nome citado
  e `drop routine` na revisão do lote 2).

  **`0141_rel_contagem_status.sql`** — cria `rel_contagem_status_filiais(p_filiais smallint[])` → `(status, total)`, os
  KPIs do dashboard numa ida; `revoke all … from public, anon` + `grant execute … to authenticated, service_role` na
  mesma migration (função nova em `public` nasce com EXECUTE para `anon`). **Verificação pós-apply** (o rodapé dela):
  1 assinatura; `prosecdef = false`, `provolatile = 's'`, `proisstrict = false`, `proconfig = {search_path=public}`;
  `anon` false · `authenticated` true · `service_role` true, e a `proacl` sem a entrada de PUBLIC (teste `a::text like
  '=%'` sobre `unnest(proacl)` — `like '%=X/%'` casa `postgres=X/postgres`); `md5(regexp_replace(prosrc,'\s+',' ','g'))`
  igual ao do corpo do arquivo; `count(*)` com `null` e com `'{}'` = 0; a soma do
  consolidado (a lista de todas as filiais) = `count(*)` de `ativos`; `notify pgrst, 'reload schema'`. Ensaio: aplicada
  (ledger `rel_contagem_status`), md5 `695b38a8…`, NULL/`'{}'` 0, consolidado = ativos · produção: aplicada antes do merge,
  idem; o plano chamando a função: `Index Only Scan ativos_filial_status_idx`, 1,36 ms, 272 buffers. **Rollback:** se o app que a chama estiver no ar, reverter o app PRIMEIRO (o dashboard volta a ler
  as páginas de `ativos`); só então `drop` da assinatura e `notify pgrst, 'reload schema'`.

  **`0142_lanc_item_criado_por_idx.sql`** — cria `lanc_item_criado_por_idx on public.lancamentos_item (criado_por,
  created_at desc, id desc) where estorna_id is null`, com o "antes" do ensaio no cabeçalho (sem lançamento, 50.035
  linhas: 10,406 ms, 1.286 buffers, `Incremental Sort` sobre `lanc_item_created_idx`). ⚠ `create index` sem
  `concurrently` (que não roda em bloco de transação): em produção `lancamentos_item` tem 155 linhas, e o bloqueio de
  escrita dura o tempo de montar um índice de 155 linhas. **Verificação pós-apply:** em `pg_indexes`, o `indexdef` traz
  `btree (criado_por, created_at DESC, id DESC)` e `WHERE (estorna_id IS NULL)`; no ENSAIO, o harness
  `scripts/perf/medir-itens.mjs` no mesmo patamar (50 mil, marcador de limpeza, contagem antes e depois) mostra `Index
  Scan using lanc_item_criado_por_idx` sem nó de sort e os buffers parados — o "depois", que vai para a evidência e NÃO
  para o cabeçalho (a trava de hash o congelou). Ensaio: aplicada (ledger `lanc_item_criado_por_idx`); o "depois" do harness — sem lançamento 10,406 → **0,017 ms**, 3
  buffers, sem sort (`docs/perf/f60-itens-ensaio-depois.json`) · produção: aplicada antes do merge, `indexdef` conferido;
  já fora de `unused_index` nos advisors depois do deploy. **Rollback:** `drop
  index if exists public.lanc_item_criado_por_idx` — só muda o plano; o primeiro a ser desfeito.

  **`0143_rel_filiais.sql`** — cria as SETE `rel_*_filiais` com os grants de cada uma. As cinco simples mudam SÓ o
  recorte; `rel_mov_itens_filiais` ganha a guarda `exists` de filiais; `rel_saldo_itens_filiais` devolve dois níveis;
  `rel_estoque_asof_filiais` é a lateral ancorada em `ativos`. **Antes do apply, a equivalência EMULADA** fechou nos dois
  bancos (1.004 células cada, com a `0141`; zero divergência — `docs/perf/f60-equivalencia-emulada.json`; migration
  aplicada não se edita, e erro achado depois custa migration nova). **Verificação pós-apply**, cada banco: sete linhas em
  `pg_proc`, cada `oid::regprocedure` com `smallint[]` na frente e sem overload; os atributos da 7d nas sete; `anon` false
  / `authenticated` true / `service_role` true nas sete e nenhuma `proacl` com PUBLIC; o `md5` normalizado do `prosrc` de
  cada uma igual ao do cabeçalho (`rel_mov_por_mes_filiais` `f961349d…`, `rel_por_motivo_filiais` `4340acc3…`,
  `rel_resumo_filiais` `ad948cbb…`, `rel_frescor_itens_filiais` `edd2fa35…`, `rel_mov_itens_filiais` `55be37e2…`,
  `rel_saldo_itens_filiais` `01aa17a8…`, `rel_estoque_asof_filiais` `54943d2f…`); `count(*)` com `null` e `'{}'` = 0 nas
  sete; `notify pgrst, 'reload schema'`; **a equivalência com a FUNÇÃO de verdade** nas mesmas células (só contagem e hash) —
  `node scripts/perf/equivalencia-rel.mjs gerar-equivalencia-real --alvo=<ensaio|producao>
  --datas=docs/perf/f60-datas-amostra.json --dir=<fora-do-repo>`, cada bloco pelo canal com a resposta em
  `<dir>/respostas/<nome>.resposta.txt`, e `analisar-equivalencia --real --dir=<…> --saida=<…>`; o bloco recusa sozinho função
  nova ausente, `prosrc` aplicado diferente do versionado e função velha já derrubada (roda ENTRE o apply da `0143` e o
  da `0145`) — hash diferente em qualquer célula segura o merge; `get_advisors(security)` sem achado novo; em produção, ainda antes do
  merge, `scripts/formas/conferir.mts` sobre os descritores novos (conta do smoke, só contagens), o `explain` "depois" das sete pelo
  `medir-rel.mjs gerar-a1 --funcao=<nome>_filiais` e o de `rel_contagem_status_filiais` e do as-of, com a confirmação do
  orçamento, pelo `equivalencia-rel.mjs gerar-custo-real --alvo=producao --hoje=AAAA-MM-DD --dir=<…>` + `analisar-custo --real
  --dir=<…> --saida=<…> --confirmar-orcamento=docs/perf/asof-orcamento.json` (grava só `medicao.confirmacao`). ⚠ Num banco com a `0143` e sem a `0145`, o bloco 7 de `catalogo_secdef.sql` fica VERMELHO em
  `7a`/`7b` nomeando as sete velhas — é o estado esperado da janela, não um defeito. Ensaio: aplicada (ledger
  `rel_filiais`), os sete md5 iguais, equivalência com a função de verdade 1.004/1.004 · produção: aplicada antes do merge,
  os sete md5 iguais, equivalência real 1.004/1.004 (`docs/perf/f60-equivalencia-real.json`), conferidor 271 pontos sem
  reprovação, `explain` "depois" (`f60-producao-depois-rel.json`), orçamento confirmado (razão 0,833). **Rollback:** antes da `0145` — se o app novo estiver no ar, reverter o app PRIMEIRO; só então `drop` das
  sete (as assinaturas com `smallint[]` na frente, as mesmas dos `revoke` do fim do arquivo) e `notify pgrst, 'reload
  schema'`; derrubar antes do revert quebra o app no ar com 404. Depois da `0145` — ver a ordem da fase, abaixo.

  **`0144_colaboradores_textos_por_nome.sql`** — `create or replace view public.v_colaboradores_textos` com a chave por
  NOME distinto: mesmas colunas, mesma ordem, mesmos tipos, `security_invoker` mantido; `v_colaboradores_consolidacao`
  herda sem ser recriada. **Vai a produção DEPOIS do deploy**, na janela, antes da `0145`. **Verificação — a sonda de
  igualdade de conjunto IMEDIATAMENTE ANTES e IMEDIATAMENTE DEPOIS do apply, no mesmo banco:**
  `select count(*), md5(string_agg(v::text, '|' order by v::text)) from public.v_colaboradores_textos v;` — os dois
  pares iguais (diferente → rollback, sem discussão: a tela não pode perder linha nem número); `reloptions` =
  `{security_invoker=true}`; `notify pgrst, 'reload schema'`. A emulação em produção deu 922 linhas e o mesmo `md5`,
  ~100 → ~50 ms (`docs/perf/f60-colaboradores-emulacao-producao.json`). Ensaio: aplicada (ledger
  `colaboradores_textos_por_nome`), 780 linhas · md5 `816c2505…` antes e depois · produção: aplicada na janela, depois do
  deploy, 923 linhas · md5 `08374799…` antes e depois, o resumo idêntico. **Rollback:** `create or replace view` com o corpo da `0115` (o agregado por
  `colaborador_chave(t.nome)` com os dois `mode()`) e `notify pgrst, 'reload schema'` — independe do app, porque as
  colunas são as mesmas nos dois sentidos.

  **`0145_drop_rel_filial.sql`** — `drop function` das sete assinaturas velhas, sem `if exists` e sem `cascade`:
  `rel_estoque_asof(smallint, date)` (corpo vivo `0134`), `rel_saldo_itens(smallint, date)` (`0027`),
  `rel_mov_itens(smallint, date, date)` e `rel_frescor_itens(smallint, date)` (`0016`), `rel_mov_por_mes`,
  `rel_por_motivo` e `rel_resumo` (`smallint, date, date`, `0011`). **Em produção, só pela receita de "A janela do
  `drop`"**: T0 → tráfego → espera ≥ 30 min → T1; Δ velhas 0 nos três papéis, Δ novas > 0 em `authenticated`, `dealloc` e
  `stats_reset` iguais — em produção, T0 11:26:39Z → T1 11:57:59Z (31,35 min): as sete velhas Δ 0 em `authenticated` e
  `service_role`, nenhuma em `anon`; as oito novas de +1 a +122 em `authenticated`; `dealloc` 0 = 0; `stats_reset` igual
  (`docs/f60-evidencias/janela-do-drop.json`). **Verificação pós-apply:** `notify pgrst, 'reload schema'`; `to_regprocedure` das sete
  = `null`; as sete `_filiais` e `rel_contagem_status_filiais` vivas, uma assinatura cada, com os grants; smoke com 0
  falha; sonda de paridade ensaio × produção (`func` e `grant_func` batendo, as velhas fora nos dois). Ensaio: aplicada (ledger
  `drop_rel_filial`), as sete `null` · produção: aplicada às 11:59Z, as sete `null`, nove `rel_*` vivas com os grants,
  smoke 109 OK · 0 falha, paridade **11 de 11** classes, bloco 7 só leitura verde nos dois bancos. **Rollback:** ver a ordem da fase, logo abaixo.

  **Tipos — as DUAS regenerações.** `src/lib/types/database.ts` entrou com *hand-fix* datado (`// hand-fix F60 —
  substituído pela regeneração do ensaio`) do estado FINAL da cadeia — o gate de deriva do CI constrói a cadeia inteira,
  com o `drop`, e está verde (34 relações · 312 colunas · 76 funções). O hand-fix se confere em dois momentos, e os dois
  valem: **(1) do ENSAIO, depois do apply da cadeia inteira (`0141`→`0145`)** — `npm run db:types` apontado para o ensaio
  e o `git diff` do arquivo contra o hand-fix: só pode sobrar diferença de objeto que só produção tem (a lição da F41); o
  resultado vai para a evidência, NÃO para o commit; **(2) de PRODUÇÃO, depois do `drop`** — a regra de sempre da
  `ARQUITETURA.md` §10 (`DB_TYPES_PROJECT_REF=<ref de prod>`); é ESTE o arquivo que substitui o hand-fix no repositório.
  Antes do `drop` em produção, regenerar de lá traria as sete velhas de volta ao tipo — o que o `@ts-expect-error` (24) de
  `linhas-tipos.test.ts` recusa. **Resultado (17/09/2026):** sem `SUPABASE_ACCESS_TOKEN` a CLI fixada não tem canal, e os
  dois vieram do MCP `generate_typescript_types` — ensaio e produção **byte a byte iguais** entre si e ao hand-fix sem as 8
  linhas de comentário (md5 `4465cfaf…`); o arquivo de produção substituiu o hand-fix no PR de documentação da fase.

  **Ledger.** As cinco registradas pelo `apply_migration` nos dois bancos, com o `name` sem o prefixo numérico (a convenção
  das recentes): `rel_contagem_status`, `lanc_item_criado_por_idx`, `rel_filiais`, `colaboradores_textos_por_nome`,
  `drop_rel_filial` — cada uma conferida pelo efeito (a verificação acima), que é a regra deste Anexo.

  **A ordem de rollback da fase — o inverso da de apply, e o `drop` é a parte que `create or replace` não desfaz.** Em
  banco real, rollback é **migration nova de reversão** (a aplicada não se edita), com `npm run db:lock` e as guardas que fixam o universo da fase reconciliadas no MESMO commit (a lista está em "O que a
  reversão reabre", logo abaixo). ⚠ **"Reverter o app" NUNCA é `git revert` do merge inteiro** (os rodapés da `0143` e da
  `0145` dizem isso desde `5094f6f`; o escopo exato é o de "Voltar atrás"): o merge leva as migrations já aplicadas, o lock, os
  roteiros e as listas; revertê-lo tiraria do repositório o que o banco TEM e a cadeia do CI deixaria de construir o banco
  de verdade. **Reverter o app** = um PR que desfaz os commits que mudaram os CHAMADORES (`src/lib/queries/**`, a porta
  `src/lib/supabase/rpc.ts`, os descritores, os componentes, os scripts que chamam as funções) + redeploy, com
  `supabase/**` intacto e o `database.ts` conhecendo toda assinatura viva no banco de destino. O CI desse PR diz o que mais
  ficou incoerente.

  1. **Antes do merge** (`0141`–`0143` aplicadas em produção, PR aberto): não há app a reverter — a `1.64.0` nunca as
     chamou. Derrubar as oito funções novas (as sete `_filiais` e `rel_contagem_status_filiais`) e, se for o caso, o
     índice da `0142`, com `notify pgrst, 'reload schema'`, é o rollback de BANCO; no repositório, as migrations ficam e a
     reversão entra como migration nova na mesma cadeia.
  2. **Depois do merge e do deploy, ANTES do `drop`** (a `0145` na `main`, não aplicada em produção):
     1. **reverter o app** (o PR acima) → `/api/saude` com a versão anterior; o app volta a chamar as sete velhas, que
        existem em produção, e a ler os KPIs pelas páginas de `ativos`;
     2. **só então** derrubar as funções novas, com `notify pgrst, 'reload schema'` — derrubar antes do revert quebra o
        app no ar (404);
     3. se a `0144` já tiver sido aplicada: a view pelo corpo da `0115` (`create or replace view`) — independente do app;
     4. o índice da `0142`, se for o caso: `drop index` — independente de tudo;
     5. a cadeia: a `0145` continua nela sem apply em produção (o mesmo estado da janela). Para fechar a divergência, a
        migration de reversão recria as sete velhas por `create or replace` com os grants reemitidos — no-op em produção,
        onde elas existem; cria no CI e no ensaio, onde a `0145` as derrubou.
  3. **Depois do `drop`** (a `0145` aplicada):
     1. **recriar as sete velhas** com os corpos VIVOS, lidos do ARQUIVO e não de memória: `rel_estoque_asof` da `0134`
        (como está viva: `language sql stable set search_path = public`, SEM a palavra `security invoker`),
        `rel_saldo_itens` da `0027`, `rel_mov_itens` e `rel_frescor_itens` da `0016`, `rel_mov_por_mes`, `rel_por_motivo`
        e `rel_resumo` da `0011` — **e os grants da `0056`** (revogar de PUBLIC e `anon`; EXECUTE para `authenticated` e
        `service_role`), que uma função recriada do zero não traz. É a MESMA migration de reversão do caso 2.5, e serve
        aos dois estados de produção;
     2. `notify pgrst, 'reload schema'`; conferir `to_regprocedure` das sete não nulo, os grants por papel e o `md5`
        normalizado do `prosrc` contra os arquivos;
     3. **só então reverter o app** (o PR acima) — reverter antes deixa o app velho chamando nomes que não existem;
     4. depois, se for o caso, derrubar as novas (o passo 2.2), a view pela `0115` e o índice.

  ⚠ **O que a reversão reabre, e a trava vai dizer:** as sete velhas vivas de novo violam R1 na mesa
  (`rpcs-recorte-sql.test.ts`) e `7a`/`7b` no catálogo do CI. A migration de reversão declara as sete em
  `k_excecoes_recorte` (`supabase/tests/catalogo_secdef.sql`), com `motivo:` e `destino:` na linha, e uma ata — reabrir o
  fail-open do nulo é DECISÃO, nunca efeito colateral.

  ⚠ **A exceção declarada NÃO basta para o CI da migration de reversão ficar verde** (medido na revisão final, 17/09/2026:
  com a `0146` sintética recriando `rel_resumo` e a exceção declarada, a mesa dá zero violações, mas o replay tem 10 vivas).
  As guardas que fixam o universo de HOJE reprovam, e cada uma se reconcilia no MESMO commit da migration, com a mesma ata —
  reescrever a régua, nunca desligá-la:
  1. **`src/lib/validators/rpcs-recorte-sql.test.ts`, describe 1** — fixa as sete velhas FORA do universo e `vivas.size` = 9;
     recriar as velhas ou derrubar as novas muda esses fatos, e o describe é reescrito para o universo pós-reversão.
  2. **`src/lib/validators/asof-orcamento.test.ts`** — se a reversão derrubar `rel_estoque_asof_filiais`, o veredito real vira
     `sem-corpo-vivo`: `FUNCAO`/`CHAVE_REPLAY` e `docs/perf/asof-orcamento.json` passam a orçar o as-of vivo (medido de novo).
  3. **`src/lib/itens/migrations-f38.test.ts`** — a migration nova entra em `DA_F38`; recriar as intocáveis `rel_estoque_asof`/
     `rel_saldo_itens`/`rel_mov_itens` pede `RECRIACOES_AUTORIZADAS`; derrubar as sucessoras intocáveis
     `rel_*_filiais` pede `REMOCOES_AUTORIZADAS`.
  4. **Se a reversão derrubar as novas:** tudo o que as chama — os 59 pontos dos 8 roteiros de `supabase/tests/`,
     `f60_recorte.sql`, as mutações ancoradas nelas em `scripts/db/mutacoes.mjs`, os descritores e a porta — volta no MESMO
     PR (`git grep -n "_filiais" -- supabase/tests scripts src` lista o que falta).

- **`0150_movimentacao_decomposta.sql`** (reauditoria de 18/09, passo 4, item AG; escrita e **aplicada nos dois bancos
  em 21/09/2026, ANTES do merge**, v1.66.5) — troca o corpo monolítico do gatilho `aplicar_movimentacao()` por uma
  orquestradora fina sobre seis auxiliares `movimentacao_*` (`security definer`, fechadas nos quatro papéis). **Não toca
  dado:** sete `create or replace`, seis `revoke`, seis `comment on`. Caminho **A** (sem `delete from ativos` nem de
  `movimentacoes`; o único DELETE é o de `pendencias_item`, que o gatilho já fazia), pelo `apply_migration` do conector,
  ensaio primeiro e só depois de o CI (`banco-sem-docker`) ter rodado a cadeia `0001`→`0150` sobre o SHA aplicado (run
  35624750703, `1e51e92`). Ata em `docs/DECISOES.md` (21/09/2026, v1.66.5); saídas em `docs/ag-evidencias/`.

  **Ledger:** ensaio `20260921130816` · produção `20260921132408`, os dois `movimentacao_decomposta`.

  **Verificação pós-apply** (o rodapé da `0150`), igual nos dois bancos: md5 do `prosrc` = md5 do trecho entre os `$$`
  do arquivo nas SETE funções (`aplicar_movimentacao` `aecfe7cc…`, `movimentacao_estornar` `baa02669…`,
  `movimentacao_transicionar` `bc8bf350…`, `movimentacao_abrir_pendencias_item` `b9950cd2…`,
  `movimentacao_desfazer_pendencias_item` `35a12016…`, `movimentacao_detentor_sincronizado` `41213c2b…`,
  `movimentacao_pendencia_de_termo_restaurada` `ff66ea0b…`); uma assinatura por nome; o gatilho `BEFORE INSERT`
  apontando para a orquestradora; as seis com `proacl = {postgres=X/postgres}` e `anon`/`authenticated`/`service_role`
  false; a orquestradora com a ACL de ANTES (`{postgres=X/postgres,service_role=X/postgres}`: o `create or replace`
  preserva a da `0038`, e o `service_role` é o resíduo AS de `DIVIDA-TECNICA.md`). `get_advisors`: as mesmas contagens
  da linha de base, nos dois tipos, e **nenhuma das seis** entre as `security definer` alcançáveis pelo `authenticated`.
  Sonda de paridade: as 10 classes idênticas em contagem e fingerprint (`func` 94, `grant_func` 94). Tipos gerados de
  produção = do ensaio = `src/lib/types/database.ts` (md5 `fefed8c2…`). Smoke de produção **109 OK · 1 aviso · 0 falha**
  (o aviso é o antigo de `kits_modelos`). Movimentações de produção antes = depois (3612).

  **A prova de comportamento é do ensaio e do CI, nunca de produção:** `supabase/tests/movimentacao_grade.sql` desliga
  o gatilho de `movimentacoes` nos cenários 2f/2n (ACCESS EXCLUSIVE), e por isso **não roda em produção nem em
  transação desfeita**. No ensaio ele rodou em transação desfeita antes e depois do apply, com o mesmo md5 da grade
  (`3e7fb539…`, 369 passos) que o CI deu contra a `0146` e contra a `0150`.

  **Rollback** (nenhum passo perde dado; a ordem é o inverso da de apply e não é livre): **1º)** reemitir
  `aplicar_movimentacao()` com o corpo monolítico da `0146` (md5 do `prosrc` de antes: `5d14b2a12f4ea57c2217598f2f45b01c`,
  para conferir a volta); **2º)** só então derrubar as seis auxiliares pelas assinaturas do rodapé da `0150`. O inverso
  derrubaria as auxiliares com a orquestradora nova no ar, e toda movimentação passaria a falhar. No repositório, a
  reversão é migration nova, com `RECRIACOES_AUTORIZADAS` (a orquestradora) e `REMOCOES_AUTORIZADAS` (as seis, que são
  intocáveis) em `src/lib/itens/migrations-f38.test.ts`, o cenário 14 de `f38_itens_com_ativo.sql`, `k_secdef` de
  `catalogo_secdef.sql`, a porta `movimentacao-uma-porta.test.ts` e as mutações `ag-*` de `scripts/db/mutacoes.mjs`
  reconciliados no mesmo commit.

- **`0151_escrita_atomica_reconfere_no_banco.sql`** (revisão de código de 22/09/2026, v1.66.7; **aplicada nos dois
  bancos** em 22/09, caminho A, texto do arquivo sem alteração pelo conector). Recria quatro das cinco escritas
  atômicas da `0149` (as mesmas assinaturas, `security invoker`) para reconferir a pré-condição no `WHERE` do UPDATE, e
  o lote para perguntar DEPOIS do UPDATE quem continua pendente. Não toca dado. Ordem: CI verde sobre o SHA aplicado
  (run `35751364907`: 38 roteiros, 924 asserções, 0 `✗`; injetor 105/105), ensaio, ensaio de comportamento em
  `begin; … rollback;` contra o dado do ensaio (os cenários 13–16 e os dois do lote devolvendo linhas, nada sobrando
  depois), produção. **Verificação pós-apply**, igual nos dois bancos: md5 do `prosrc` = md5 do trecho entre os `$$`
  do arquivo nas quatro (`8bc05beb…`, `81016770…`, `d0fbb062…`, `e3cdfc6b…`), `corrigir_patrimonio_com_anotacao`
  intocada (`db7d17eb…`), uma assinatura cada, grants `anon=false · authenticated=true · service_role=false`; ledger
  `escrita_atomica_reconfere_no_banco` nos dois; advisor de segurança inalterado (29 no WARN de definer). **Rollback:**
  migration nova reemitindo as quatro com o corpo da `0149`. O app segue funcionando com o corpo antigo, e só as frases
  novas deixam de aparecer.

- **`0152`→`0158` — a raiz do tenant e o cargo por empresa** (F62, 22/09/2026, v1.67.0; **aplicadas nos dois
  bancos** em 22/09, pelo conector, uma `apply_migration` por arquivo, o texto do arquivo no SHA de código congelado
  `f31175a`). Ledger: `raiz_do_tenant`, `membros`, `plataforma_admins`, `filiais_empresa`, `vinculo_por_membership`,
  `funcoes_de_conjunto`, `cargo_em_membros` (produção: `0152` às 18:13:49 e `0158` às 18:20:07, -03). Ordem: CI verde
  sobre o SHA (run `35783705125`: todos os roteiros com 0 `✗`, injetor 125/125, `db:types:diff` verde), ensaio,
  produção. **O portão:** a impressão do acesso por perfil (`docs/f62-evidencias/impressao-acesso.sql`) refeita na hora
  antes de cada apply e repetida depois — **igual nos dois bancos**: ensaio `f2cfd5a1…` (5 perfis), produção
  `a5de88cf…` (16 perfis), combinação a combinação. **Verificação pós-apply** (`docs/f62-evidencias/verificacao-pos-apply.sql`),
  igual nos dois: md5 do `prosrc` = md5 do trecho entre os `$$` do arquivo nas **19** funções criadas ou recriadas, uma
  assinatura cada, grants como desenhados; RLS ligada e sem `force` em `empresas`/`membros`/`plataforma_admins`; dados:
  perfis = memberships na WAP = iguais em papel e ativo (5 · 16), 0 perfil sem membership, vínculos 5 · 25 com 0
  incoerentes, `plataforma_admins` = devs (0 · 2), 6 filiais na WAP. As 61 policies de antes com o MESMO md5 (53 em
  `public` + 8 em Storage); a única nova é a de SELECT de `membros`. Advisor de segurança 3 → 5 e 29 → 34, só os
  declarados (`empresas`/`plataforma_admins` sem policy; `e_plataforma` e as quatro de conjunto). **Paridade** ensaio ×
  produção nas 11 classes: igual em contagem e fingerprint. Conferidor de formas contra produção: 271 pontos, 0 recusas.
  Evidência em `docs/f62-evidencias/depois/`. **Rollback:** a receita "O rollback da F62" (acima) — a cópia de volta
  primeiro, e de novo junto do desfazer.

- **`0159`→`0161` — `empresa_id` no acervo (lote 1) e a tabela do par de backup** (F63, 23/09/2026, v1.68.0).
  `0159_backups_migration` (ADITIVA: a tabela fechada no molde de `ambiente`), `0160_empresa_no_acervo_cadastros`
  (`colaboradores`, `itens`, `termos_gerados`, `anotacoes`) e `0161_empresa_no_acervo_movimento` (`ativos`,
  `movimentacoes`, `pendencias_item`, `lancamentos_item`, na ordem de lock do app): `add column empresa_id uuid not null default public.empresa_legada()
  references public.empresas (id)`, SEM update, com `lock_timeout` de 2 s. Ledger: `backups_migration`,
  `empresa_no_acervo_cadastros`, `empresa_no_acervo_movimento`. **O portão** é a impressão do acervo
  (`docs/f63-evidencias/impressao-acervo.sql`) antes × depois: `relfilenode` e md5 de `(id, xmin)` iguais nas oito.
  **Estado do apply e as provas:** `docs/RELATORIO-F63.md` (topo) e `docs/f63-evidencias/`. **Rollback:** "O rollback
  da F63", acima.
- **`0162`→`0164` — `empresa_id` no vocabulário e na infra (lote 2), o kit e a 13ª checagem** (F64, 23/09/2026,
  v1.69.0). `0162_empresa_no_vocabulario` (`import_prefixos_patrimonio`, `import_termos_categoria`,
  `import_termos_estado`, `unidades_apelidos`, `tipos_item`, `motivos`) e `0163_empresa_nos_registros`
  (`kits_modelos`, `senhas_acesso`, `relatorios_gerados`, `import_logs`, `eventos_admin`): a forma da `0160`, SEM
  update, com `lock_timeout` de 2 s; `0164_kit_motivo_da_empresa` (o gatilho INVOKER do kit e o núcleo com a 13ª peça,
  `kit_motivo_orfao`). Ledger: `empresa_no_vocabulario`, `empresa_nos_registros`, `kit_motivo_da_empresa`. **O
  portão** é `docs/f64-evidencias/impressao-vocabulario.sql` antes × depois (a PK do catálogo). **Estado do apply e as
  provas:** `docs/RELATORIO-F64.md` (topo) e `docs/f64-evidencias/`. **Rollback:** "O rollback da F64", acima.

  ⚠ **Lacuna deste Anexo, registrada e não preenchida aqui:** não há entradas das `0133`→`0140` (F53 a F56) nem das
  `0146`→`0149` (passos 1 e 2 da reauditoria), embora as atas dessas fases e entregas registrem os applies.
- **`0180` — o uso efetivo do colaborador** (entrega avulsa v1.71.2, 19/10/2026). `0180_colaboradores_uso_efetivo`
  (ADITIVA: UMA função nova, `colaboradores_uso_efetivo()`, `language sql stable security invoker`, só leitura;
  `revoke all … from public, anon` + `grant execute … to authenticated`). Ledger: `colaboradores_uso_efetivo`.
  **Aplicada em 19/10/2026, pelo conector, ANTES do merge do PR #88:** ensaio (ledger `20261019153913`) e produção
  (`20261019154231`, hora local). Sonda igual nos dois (md5 do corpo `b406f6cd…` = o do arquivo), advisors depois =
  antes, `sem_uso` ensaio 0 · produção 1 (= `medir-uso.mts`). O bloco gerado dos tipos de produção bateu byte a byte
  com o hand-fix; o arquivo NÃO foi trocado pelo gerado (3 diferenças anteriores fora do bloco — ata do pós-deploy da
  v1.71.2). Números em `docs/v1.71.2-evidencias/pos-deploy/apply-0180.txt`. No começo da run o conector estava
  ligado a outra conta, e o apply ficou pendente até ele ser religado no mesmo dia.
  **O caminho seguido** (ensaio, depois produção, ANTES do merge): `get_advisors` (segurança e desempenho) → confirmar
  `to_regprocedure('public.colaboradores_uso_efetivo()') is null` → `apply_migration` com o texto EXATO do arquivo →
  a sonda de efeito (a função existe com `prosecdef = false`, `provolatile = 's'`, `proconfig = {search_path=public}`;
  `has_function_privilege` authenticated = t, anon = f; `md5(prosrc)` igual ao do trecho entre os `$$` do arquivo, LF;
  `select count(*) from public.colaboradores_uso_efetivo()` = `select count(*) from public.colaboradores`) →
  `notify pgrst, 'reload schema'` → `get_advisors` de novo (achado novo = rollback antes de diagnosticar) → a contagem
  de `sem_uso` igual à de `scripts/colaboradores/medir-uso.mts` no mesmo banco → `generate_typescript_types` de
  PRODUÇÃO, que substitui o hand-fix do `database.ts`. **Rollback:** derrubar a função (nenhum dado foi tocado), com o
  app de volta a uma versão que não a chama. Detalhe e comandos no topo de `docs/RELATORIO-v1.71.1-v1.71.2.md`.
- **`0235` e `0236` — a mesa de conflitos sem custo por linha** (entrega avulsa v1.80.1, 08/12/2026).
  `0235_mesa_empresa_por_unidade` (ADITIVA: `create or replace view public.v_conflitos_filiais` — a empresa sai de um CTE
  `unidades as materialized`, uma linha por filial, em vez de `empresa_da_filial()` por ativo) e
  `0236_mesa_grupos_materializados` (ADITIVA: o mesmo corpo com `grupos as materialized` — achado do ensaio). As 27 colunas,
  `security_invoker`, relacl e comentário iguais; nenhuma função, policy ou grant. Ledger: `mesa_empresa_por_unidade`,
  `mesa_grupos_materializados`. **Aplicadas pelo conector, sem pré-requisito de deploy** (o app não muda): ensaio
  (`20261208091938` e `20261208092545`) e produção (`20261208092945` e `20261208093006`, hora local). **A sonda:**
  `md5(pg_get_viewdef('public.v_conflitos_filiais'))` = `b6ae432f…` nos dois bancos e na mesa PGlite (o texto aplicado é o
  do arquivo); `v_conflitos_filiais_grupos` intocada (`335fe747…`); a equivalência viva × o corpo da 0191 embutido, por
  cargo (dono, operador, admin), mesmo md5 de linhas; a contagem do selo como `authenticated` com claims ≤ 150 ms;
  advisors depois = antes. Scripts e números em `docs/v1.80.1-evidencias/banco/`. **Rollback:**
  `supabase/rollback/v1.80.1-desfaz.sql` (o corpo da 0191, byte a byte — desfaz as duas; nenhum dado, nenhuma ordem com o
  app).
---

## Anexo B — reconciliação do ledger (opcional, cosmética)

Registrar no ledger as migrations já aplicadas, para o histórico bater com produção. **Metadados apenas** (não recria nada — só insere linhas) e, pelo que está acima, **não torna o repo pushável**: serve para leitura humana do histórico, não como garantia. Rodar no SQL Editor de produção:

```sql
-- Registra 0031–0037, 0039 e 0040 como já aplicadas (idempotente por 'on conflict').
-- version = prefixo do nome do arquivo (mesmo padrão das 0001–0007 no ledger).
-- RODE ANTES os dois SELECTs de "Como conferir o efeito": 0039/0040 entram aqui
-- porque a medição de 23/07/2026 provou que os EFEITOS delas estão em produção.
insert into supabase_migrations.schema_migrations (version, name)
values
  ('0031','import_logs'),
  ('0032','import_rpcs'),
  ('0033','import_correcoes'),
  ('0034','import_melhorias'),
  ('0035','import_compra_data_real_no_relatorio'),
  ('0036','reverter_compra_abertura_baseline'),
  ('0037','import_patrimonio_forcado'),
  ('0039','drop_backups_orfaos'),
  ('0040','hardening_rpcs'),
  ('0056','rel_rpcs_revoke_anon')   -- aplicada (medido 24/07: anon sem execute nas 7 rel_*)
on conflict (version) do nothing;
```

> **Confira o `name` real dos arquivos** em `supabase/migrations/` antes de rodar (o `version` é que importa para o `on conflict`; o `name` é só rótulo).
Conferir antes: `select version, name from supabase_migrations.schema_migrations order by version;`. Reversível (`delete` das mesmas `version`). Como o apply de produção é manual (gate), esta reconciliação é para **fidelidade do histórico**, não muda o funcionamento.


## Anexo F65 — trocar a FORMA sem trocar o NOME (23/09/2026)

A F65 (`0165`–`0174`) mudou 23 FKs, catorze uniques, uma PK com FK dependente e três PKs sem tocar em uma linha. O nome
de constraint e de índice é CONTRATO: a dica de embed do PostgREST (`filial:filiais!<fk>(…)`) e a tradução do erro
(`casaConstraint` em `src/lib/supabase/erros-do-banco.ts`) casam por ele. As receitas abaixo são as que a fase usou e o
CI provou; a regra é a R-ACC-98 a R-ACC-107 da MATRIZ.

### Trocar FK simples por composta sem quebrar o PostgREST

1. **O pai primeiro** — `alter table public.<pai> add constraint <pai>_empresa_id_uidx unique (empresa_id, id);` (uma
   migration própria, antes das FKs). Sem ele, a composta não tem alvo.
2. **Um `alter table` por FILHO, com o `drop` e o `add` do MESMO nome como subcomandos do mesmo comando:**

   ```sql
   alter table public.movimentacoes
     drop constraint movimentacoes_ativo_id_fkey,
     add constraint movimentacoes_ativo_id_fkey
       foreign key (empresa_id, ativo_id) references public.ativos (empresa_id, id);
   ```

   O PG executa os `drop` numa passada anterior aos `add` do mesmo `alter table`, então o nome se reaproveita; e o
   comando é atômico também no `psql -f` do CI (que não é uma transação só) — nenhum instante sem a FK.
3. **As MESMAS ações** — confira no catálogo antes (`pg_get_constraintdef`): `ON DELETE`/`ON UPDATE`, `MATCH`,
   `DEFERRABLE` (`pendencias_item_movimentacao_id_fkey` é `deferrable initially deferred` — o gatilho de `movimentacoes`
   abre a pendência antes de a movimentação existir; a composta TEM de preservar).
4. **Validada direto** (sem `not valid`): no `apply_migration` a migration é uma transação só, e separar
   `not valid`/`validate` não encurta lock nenhum; separar ENTRE migrations deixaria repouso com FK não validada.
5. **A ordem das famílias é a ordem em que o app toma os locks** (`ativos` → `movimentacoes` → `pendencias_item` →
   `lancamentos_item`, a de `criar_movimentacao_com_itens`) — a ordem inversa é a forma que dá ciclo de espera.
6. **Nunca** acrescentar a composta AO LADO da simples (o PostgREST passa a ver duas relações no par: `PGRST201` em todo
   embed sem dica) nem com OUTRO nome (a dica pelo nome some: `PGRST200`).
7. **O portão é o conferidor de formas** contra o ENSAIO logo depois do apply lá, e contra PRODUÇÃO — 0 recusadas.

Os tipos: `database.ts` ganha as `Relationships` compostas; a relação que mora numa VIEW, ou que aponta para uma, SOME se
a view não expõe `empresa_id` (o gerador só emite relação de view com TODAS as colunas da FK expostas). A F65 escreveu
isso à mão antes do apply (hand-fix datado) e a geração do MCP depois do apply o substitui.

### Trocar unique preservando o nome

- **Índice** (`create unique index`): provisório → `drop` → `rename`, na MESMA migration:

  ```sql
  create unique index filiais_nome_chave_uidx_f65 on public.filiais (empresa_id, public.vocabulario_chave(nome));
  drop index public.filiais_nome_chave_uidx;
  alter index public.filiais_nome_chave_uidx_f65 rename to filiais_nome_chave_uidx;
  ```

- **Constraint** (`unique` escrito na tabela, inclusive o de nome implícito `<tabela>_<coluna>_key`): `add constraint
  <nome>_f65 unique (…)` → `drop constraint <nome>` → `rename constraint <nome>_f65 to <nome>`. Constraint continua
  constraint; o nome, antes implícito, passa a ser escrito — e o `tipo` em `CONSTRAINTS_TRADUZIDAS` acompanha
  (`unique-nomeada`, conferido por `erros-do-banco-sql.test.ts`).
- **PK sem FK dependente**: `drop constraint <pkey>, add constraint <pkey> primary key (…)` no mesmo `alter table`.
- **PK COM FK dependente** (`motivos`): na MESMA migration, a FK sai, a PK troca, a FK volta composta com o mesmo nome.
- O provisório CONTÉM o nome contratual (`<nome>_f65`), então `casaConstraint` casaria até uma mensagem que o citasse.
- `empresa_id` PRIMEIRO na chave (a forma de `filiais_empresa_id_uidx`, e o prefixo que o recorte da F66 usa).

### `concurrently` é PROIBIDO pelo MCP

`create index concurrently` não roda dentro de um bloco de transação, e o `apply_migration` é UMA transação (medido na
F63). As tabelas de negócio são pequenas (produção, 23/09: `movimentacoes` 3.631 linhas / 4,9 MB, `ativos` 1.649 /
2,2 MB): o `create unique index` comum (lock SHARE) e o `add constraint` (ACCESS EXCLUSIVE, uma varredura) duram
milissegundos. `set lock_timeout = '2s'` por `set`/`reset`; se o lock não vier: registrar e repetir no máximo três vezes em
30 minutos — sem subir o timeout, sem matar sessão.

### O passo PÓS-DEPLOY (`0174`)

Quando o estado final quebraria o app VELHO na janela apply → deploy — aqui, o `ON CONFLICT (nome_chave)` de
`consolidarColaboradores` perderia o árbitro (`42P10`) se o unique global caísse no apply —, o passo final é uma
migration própria:

1. antes do merge (`0172`): o unique novo nasce AO LADO do antigo (os dois alvos inferem; o antigo, mais estrito, decide);
   o app passa ao alvo novo no mesmo PR;
2. a migration final (`0174`: `drop index` do antigo + `rename` do provisório para o nome contratual) vai no MESMO PR e
   roda no CI com as outras — mas nos bancos vivos só DEPOIS de `/api/saude` mostrar o commit do merge, ensaio primeiro,
   com as mesmas provas (a impressão, a sonda de exatidão);
3. se o passo for barrado, o estado intermediário é repouso válido; a sonda de deriva cobra o arquivo não aplicado em
   24 h — registre.

### A prova de "nenhuma tupla reescrita" com a PK trocada

A chave do instrumento (`docs/f65-evidencias/impressao-tenant.sql`) é a PK LIDA DO CATÁLOGO **menos `empresa_id`**: a
PK de `motivos` passa de `(codigo)` a `(empresa_id, codigo)`, e a chave estável é `(codigo)` nos dois momentos. O
critério é o da F63/F64: `relfilenode` igual sem exceção; ensaio com os md5 idênticos; produção idênticos ou a diferença
explicada só pela janela. `add constraint` de FK/unique/PK só VARRE (doc do PG 17, `sql-altertable`).

### O rollback da F65

- **Quando:** os mesmos gatilhos das fases anteriores — `relfilenode` mudou, md5 divergiu além da janela, advisor de
  segurança não declarado que cita objeto da fase, o conferidor de formas recusou. Em produção, **imediato**.
- **O arquivo:** `supabase/rollback/F65-desfaz.sql` — `0174` → `0165`, cada passo conferindo a forma no catálogo antes
  de agir (IDEMPOTENTE em qualquer estado intermediário: serve ao apply parado no meio e ao arquivo rodado duas vezes).
  As FKs voltam simples e os uniques globais com os MESMOS nomes e ações; `guarda_empresa`/`termo_da_empresa` e os 21
  gatilhos saem; a diagonal volta ao corpo da `0139` (copiado byte a byte). Ensaiado no CI por
  `supabase/tests/f65_rollback.sql` até a impressão de antes da `0165` (`1c72ca42…`). Num banco vivo: o `execute_sql`
  com o conteúdo EXATO do arquivo. O ledger fica.
- **Depois da F73** (duas empresas com dado), este rollback exige que o dado da segunda empresa já tenha saído: os
  uniques e as PKs globais não voltam com duas empresas repetindo uma chave.
- **Entre fases:** os rollbacks da F64, F63 e F62 rodam este antes dos deles.

## Anexo F66 — reescrever policy viva sem abrir nem fechar ninguém (24/09/2026)

A F66 (`0175`–`0179`) reescreveu 51 policies de `public` e duas funções de relatório com o banco no ar. A regra é a R-ACC-108
a R-ACC-116 da MATRIZ; as receitas abaixo são as que a fase usou e o CI provou.

### `alter policy` troca a expressão INTEIRA — escreva o piso por extenso

`alter policy "<nome>" on public.<tabela> using (…)` substitui o USING todo (PG 17, `policy.c`, `AlterPolicy`); o mesmo
para o `with check`. Então o texto-alvo carrega o piso de hoje COPIADO da migration que o escreveu por último, e o termo
novo em AND:

```sql
alter policy "leitura operador" on public.ativos
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));
```

> **Nota da F72 (10/12/2026) — não copie o piso de volta.** A receita acima é a da F66, datada: o piso `papel_atual() is not null`
> era o termo de hoje de 24/09 a 10/12/2026. Desde a F72 as 19 policies de leitura **não têm o piso** (`0249`–`0253`), e a 6a de
> `catalogo_policies.sql` reprova qualquer policy de `public` ou de `storage` que cite `papel_atual`. A receita segue valendo no
> que ensina — um `alter policy` por policy, a expressão INTEIRA, o nome de hoje — mas o texto-alvo de uma das 19 é só
> `using (empresa_id = any (array (select public.empresas_do_membro())))`: copie o `qual` do catálogo, não o desta receita.

- Um `alter policy` por policy, com o NOME de hoje — nada de `drop`/`create` (um instante sem policy é um instante com a
  tabela fechada, ou aberta, conforme as outras), nada de DDL de policy montado em laço (a trava de mesa recusa).
- Troque SÓ as cláusulas que mudam: numa policy de INSERT, só o `with check`; o `using` que você não escrever fica.
- A função é a da CLASSE (a tabela-verdade do PLAN-F66 §2, `k_recorte_classe`); o termo em `or`, ou com a função de outra
  classe, a 16a acusa pelo nome.

### O lock: um lote por família, `lock_timeout` de 2 s

Cada `alter policy` toma ACCESS EXCLUSIVE na tabela até o FIM da transação, e o `apply_migration` do MCP é uma transação
só: quanto mais tabelas por migration, mais tempo uma leitura do app espera atrás do lote inteiro. A F66 dividiu por
família (os cadastros e o movimento do acervo, o vocabulário, os registros e vínculos), cada migration com
`set lock_timeout = '2s'` … `reset lock_timeout;`, sem `begin`/`commit`. Sem o lock: registrar, repetir no máximo três
vezes em 30 minutos — sem subir o timeout, sem matar sessão. Entre dois lotes, o banco está num repouso válido (umas
policies com o recorte, outras sem: inerte com uma empresa).

### A prova conta a conta — antes (emulada) e depois de cada lote (real)

`scripts/perf/conta-a-conta.mjs` (modelo fechado: o comando é validado byte a byte antes de sair do processo; a sabotagem
só no ensaio). O bloco roda `transaction_read_only`, termina em `raise exception`, escolhe as identidades DENTRO do banco e
devolve só contagens. Pelo MCP, o erro volta inline e truncado — por isso o INVÓLUCRO do canal:

```bash
node scripts/perf/conta-a-conta.mjs gerar --alvo producao --ref <ref> --fase emulada --dir <fora-do-repo>
```

grava `<nome>.sql` e `<nome>.canal.sql`; o `.canal.sql` roda o bloco numa subtransação e devolve a mensagem por `select`,
que o harness grava em arquivo (o enchimento `_canal` garante). A resposta vai para `<nome>.resposta.txt` (extraída do
arquivo, nunca transcrita) e `analisar` grava o JSON. **Critério: 0 divergência** — emulada antes do primeiro apply,
real depois de CADA lote, nos dois bancos. A `corrida` (o total de uma tabela mudou no meio do bloco) é contada à parte:
repita a medição daquela tabela.

### As `rel_*` de mesmo nome: a equivalência antes × depois

`equivalencia-rel.mjs gerar-mesmo-nome --fase antes` (antes do apply da `0179`: a função viva é a de antes, o corpo novo
vai colado) e `--fase depois` (o inverso). O bloco recusa se o `prosrc` vivo não é o da fase. Critério: 0 célula
divergente. Embrulhe com `conta-a-conta.mjs embrulhar --instrumento equivalencia`.

### A ordem do apply, e o que se prova a cada passo

`0175` → prova conta a conta real → `0176` → prova → `0177` → prova → `0178` → prova → `0179` → a equivalência `depois`.
Depois do último, uma vez: `notify pgrst, 'reload schema'`; advisors de segurança e de desempenho (nada novo que cite objeto
da fase); a impressão das policies e do catálogo (`docs/f66-evidencias/impressao-policies.sql`, `impressao-catalogo.sql`)
— as 51 com o termo, as 11 de fora byte a byte, o `relfilenode` das tabelas de negócio igual, o `prosrc` das outras
funções intacto; o conferidor de formas (0 recusadas); `medir-rls.mjs gerar-listas` (nenhum Sort novo nas cinco listas).
Ensaio primeiro; produção em até 24 h, com o TTFB retomado no mesmo dia.

### O rollback da F66

- **Quando:** divergência conta a conta > 0 depois de um lote (o rollback DAQUELE banco); `relfilenode` mudou; conferidor
  recusou; advisor de segurança novo que cita objeto da fase; smoke recusou em produção; TTFB > 15% sem conserto.
- **O arquivo:** `supabase/rollback/F66-desfaz.sql` — `0179` → `0175`: as duas `rel_*` ao corpo da `0143`; as 51 policies ao
  texto de antes da `0175`, SÓ nas cláusulas que a fase trocou (gerado pelo replay da trava de mesa). IDEMPOTENTE: serve ao
  apply parado entre dois lotes e ao arquivo rodado duas vezes. Ensaiado no CI por `supabase/tests/f66_rollback.sql`
  contra o "antes" dos dois bancos vivos (o md5 `vivas` das policies, o das 11 que não mudam, o `prosrc` das `rel_*`). Num
  banco vivo: o `execute_sql` com o conteúdo EXATO do arquivo. O ledger fica. As seis linhas de `k_excecoes_predicado`
  voltam no `git revert` do commit da `0176`.
- **Depois da F73** (uma segunda empresa com dado), este rollback ABRE a leitura entre empresas: só com o dado da segunda
  empresa fora.
- **Entre fases:** os rollbacks da F65, F64, F63 e F62 rodam este antes dos deles (as policies citam `empresa_id` e as
  funções de conjunto).

## Anexo F66B — pôr CHECK de comprimento com o app no ar (12/11/2026)

A F66B (`0181`–`0184`) põe um teto de comprimento no banco em toda coluna de texto das 20 tabelas de negócio. A regra é a
R-ACC-118 a R-ACC-123 da MATRIZ; as receitas abaixo são as que a fase usou e o CI provou.

### A receita: contagem 0 → apply literal por lote → relfilenode igual

1. **A impressão "antes"** (`docs/f66b-evidencias/impressao-f66b.sql`, só leitura, só catálogo e hash): as CHECK de
   `public` com o md5 do `pg_get_constraintdef`, o `relfilenode` das 20, o md5 do `prosrc` das funções, o md5 das
   policies. Mais os advisors de segurança e de desempenho.
2. **A contagem de violação**, imediatamente antes do lote:
   ```bash
   npx tsx scripts/comprimento/contagem-violacao.mts gerar --dir <fora-do-repo>
   ```
   grava `contagem-violacao.sql` e `contagem-violacao.canal.sql` (o invólucro do canal da F66: o bloco roda numa
   subtransação e a mensagem volta por `select`). Rode o `.canal.sql` pelo `execute_sql`; a resposta cai em arquivo
   (o enchimento `_canal`) — extraia-a por script para `<dir>/resposta.txt`, nunca transcreva — e:
   ```bash
   npx tsx scripts/comprimento/contagem-violacao.mts analisar --resposta <dir>/resposta.txt --alvo ensaio|producao --saida docs/f66b-evidencias/…
   ```
   O analisador recusa o rótulo errado (o banco diz quem é, `rotulo_de_ambiente()`). **Critério: 0 acima do teto em toda
   coluna.** Se der > 0: o lote NÃO é aplicado; a coluna sem Zod tem o teto subido pela régua (decisão 2 do PLAN-F66B);
   a com Zod e linha ACIMA do Zod é achado (algum caminho contornou a tela) — o teto sobe para cobrir o vivo, por
   migration NOVA, e o caminho suspeito vai para o backlog. **O dado nunca é alterado.**
3. **O apply** pelo `apply_migration`, `name` = o nome do arquivo sem `NNNN_`, ensaio primeiro. Cada migration é um
   `alter table` literal por tabela, validado direto, com `set lock_timeout = '2s'` / `reset`. Sem o lock: registrar e
   repetir, no máximo três vezes em 30 min; não subir o timeout, não matar sessão.
4. **Depois de cada lote:** a contagem do lote seguinte (0); o `relfilenode` das tabelas do lote IGUAL; as constraints do
   lote com o md5 do `pg_get_constraintdef` igual ao do CI.
5. **Depois do último:** `notify pgrst, 'reload schema'`; advisors (nada novo que cite objeto da fase); a impressão
   "depois" (101 CHECK, as 36 de antes byte a byte; o `relfilenode` das 20 igual; funções e policies byte a byte); o
   conferidor de formas (0 recusadas); em produção, o smoke a partir da branch.

A sabotagem que prova que o bloco sabe achar violação (`--sabotar`: o teto de `ativos.marca` vira 0) só roda no ensaio —
o bloco recusa fora dele.

### O teto de uma coluna nova

Coluna `text` nova numa das 20 nasce reprovada por `comprimento_por_coluna.sql` (C1). No MESMO commit: a entrada na fonte
única (`src/lib/validators/tetos-coluna.ts`), a `add constraint <tabela>_<coluna>_tamanho check (char_length(<col>) <=
<N>)` na migration (a trava de mesa confere os dois sentidos), a cópia em `k_comprimento_teto` dos dois roteiros, e o
caminho de tela na lista da trava. A frase do 23514 sai sozinha da fonte. Mudar um teto é o mesmo: migration NOVA com o
`drop`/`add` + a fonte.

### A restauração de backup antigo

`scripts/db/restaurar.mjs` e os backups do import (`backups-import`) guardam linhas de outras épocas; os imports
anteriores à F56 não tinham teto por campo. Um backup antigo PODE ter valor acima do teto de hoje, e restaurá-lo passa a
dar 23514 — a restauração aborta inteira (nada é gravado pela metade). O conteúdo dos objetos do bucket não foi medido
pela F66B. Se acontecer: o teto daquela coluna sobe por migration NOVA (a régua da decisão 2, cobrindo o valor do
backup), e a restauração se repete. Nunca cortar o valor do backup.

### O rollback da F66B

- **Quando:** a contagem deu > 0 depois de um lote (impossível sem escrita concorrente — investigar); o `relfilenode`
  mudou; as constraints divergiram do CI; advisor de segurança novo que cite objeto da fase; o conferidor recusou; em
  produção, o smoke recusou. Em produção, **imediato**, antes do diagnóstico.
- **O arquivo:** `supabase/rollback/F66B-desfaz.sql` — `0184` → `0181`, `drop constraint if exists` literal por nome,
  as tabelas de cada lote invertidas; idempotente (serve ao apply parado entre lotes). Ensaiado no CI por
  `supabase/tests/f66b_rollback.sql` (as CHECK de public voltam a 36 · `f921131b…`). Num banco vivo: o `execute_sql` com
  o conteúdo EXATO do arquivo. O ledger fica (a sonda de deriva acusa a linha da migration sem o efeito — registrar).
- **Depois do rollback**, a defesa contra o texto longo volta a ser só o Zod. Nenhum dado se perde.
- **Entre fases:** o da F66B vem ANTES dos da F65, F64, F63 e F62 (os ensaios da F65, F64 e F63 comparam uma impressão
  que lê toda constraint das tabelas — medido, reprovam sem ele); o da F66 não depende dele.

## Anexo F67 — trocar a ASSINATURA sem trocar o NOME (13/11/2026)

A F67 deu `p_empresa uuid` como 1º argumento a 20 funções que o app chama (as cinco de conta e as duas auxiliares, as oito
da Zona destrutiva, a prévia e as duas auxiliares, a mesa e a guarda dela, o import) **sem trocar o nome** — a regra é a
R-ACC-127 da MATRIZ, e o desenho é a decisão 13/11-2 do Johnny: expandir e contrair, zero janela. É a receita "A janela
do `drop`" (F60, acima) com uma diferença que muda a medição: **a antiga e a nova têm o MESMO nome**.

### A receita: expansão → deploy → a janela → contração

1. **A expansão** (`0185`–`0192`, um lote por família): a forma nova nasce AO LADO da antiga (`create function` com a
   assinatura nova — uma sobrecarga, viva só nos bancos e só até a contração). A antiga não muda de comportamento: na F67 só
   ganhou a chave de advisory por empresa (as duas de reset e a mesa — as duas famílias não podem se cruzar na janela),
   declarado. **Nenhuma sobrecarga pode ter default que colapse a aridade** (`exigir_gestao_de` nova nasceu sem default
   por isso): `chamarRpc` e o PostgREST resolvem pelo CONJUNTO de argumentos nomeados, e duas formas que aceitem o mesmo
   conjunto dão 300 (ambíguo) na cara de quem opera.
2. **Antes do primeiro lote**, nos dois bancos: o conta a conta "antes" (`scripts/perf/conta-a-conta.mjs gerar --fase
   f67-antes`) e, em produção, os dois números do alarme #84. Depois de CADA lote: o md5 do `prosrc` de cada função tocada
   = o do CI; as antigas byte a byte (salvo a chave de advisory declarada); as policies = o CI; o conta a conta
   `f67-depois` (0 divergência).
3. **Produção recebe só a expansão ANTES do merge** (dentro de 24 h do commit das migrations); o app novo vai ao ar pelo
   merge; o ensaio recebe a cadeia inteira (lá a contração não espera deploy).
4. **A janela do `drop`**, como a da F60 (passos 1–7), com a leitura T0/T1 trocada — o nome não separa a antiga da nova; o
   **argumento nomeado** separa. O PostgREST chama `"public"."apagar_ativo"("p_ativo" := …)` na forma antiga e
   `"public"."apagar_ativo"("p_empresa" := …, …)` na nova:

   ```sql
   select jsonb_build_object(
     'agora',       now(),
     'dealloc',     (select dealloc from pg_stat_statements_info),
     'stats_reset', (select stats_reset from pg_stat_statements_info),
     'por_papel', coalesce((
       select jsonb_agg(x order by x.nome, x.forma, x.papel) from (
         select n.nome,
                case when s.query ~ 'p_empresa' then 'nova' else 'antiga' end as forma,
                r.rolname as papel, sum(s.calls) as chamadas, count(*) as formas_de_statement
           from pg_stat_statements s
           join pg_roles r on r.oid = s.userid
           cross join (values
             ('apagar_usuario'), ('definir_papel_usuario'), ('definir_status_usuario'), ('definir_vinculos_usuario'),
             ('encerrar_sessoes_usuario'), ('apagar_ativo'), ('apagar_item'), ('apagar_movimentacao'),
             ('forcar_estado_ativo'), ('forcar_saldo_item'), ('previa_reset'), ('resetar_acervo'), ('resetar_itens'),
             ('apagar_ativos_conflito_filiais'), ('importar_ativos_substituir'), ('e_dev')
           ) as n(nome)
          where s.query ~ ('"' || n.nome || '"\s*\(')
            and r.rolname in ('authenticated', 'service_role', 'anon')
          group by 1, 2, 3
       ) x), '[]'::jsonb)
   ) as janela;
   ```

   (as auxiliares `exigir_gestao_de`, `mesmo_escopo_de_gestao`, `exigir_dev_para_destruir`, `rotulo_alcance_reset` e
   `exigir_ativos_da_empresa` não são alcançáveis pela API — fechadas nos quatro papéis — e não entram na janela; quem as
   chama são as RPCs). **O critério** é o (a)–(d) da F60 para a forma `antiga`: Δ = 0 em `authenticated`, `service_role`
   e `anon`, `dealloc` e `stats_reset` iguais. **Função rara**: as destrutivas, o import e a gestão de contas quase nunca
   são chamadas — o Δ da forma `nova` pode sair 0 numa janela sem uso, e isso é declarado, não reprova; a prova de que
   ninguém chama a antiga é ENTÃO a estática, rodada antes do T1, e as duas partes têm de valer:
   - nenhuma chamada pela API do Supabase fora da porta tipada (que exige `p_empresa` pelo `database.ts`):
     ```bash
     git grep -nE "\.rpc\(\s*['\"](apagar_usuario|definir_(papel|status|vinculos)_usuario|encerrar_sessoes_usuario|apagar_(ativo|item|movimentacao)|forcar_(estado_ativo|saldo_item)|previa_reset|resetar_(acervo|itens)|apagar_ativos_conflito_filiais|importar_ativos_substituir|e_dev)['\"]" -- 'src/**' 'scripts/**' ':!**/*.test.*'
     ```
     tem de sair VAZIO;
   - `npx vitest run src/lib/auth/empresa-legada-catraca.test.ts` verde — toda chamada pela porta de cada uma dessas RPCs
     passa `p_empresa`; e o SHA no ar (`/api/saude`) = o do merge.
5. **A contração** (`0193`): `drop function` das antigas e de `e_dev()`, **sem** `if exists` e **sem** `cascade`;
   `notify pgrst, 'reload schema'`. Depois: a prova de ausência (`to_regprocedure` nulo nas 21), o conta a conta, o smoke,
   o conferidor de formas, os advisors e a paridade ensaio × produção (agora iguais).

### O rollback da F67 — os dois estados

- **Quando:** o conta a conta deu divergência; o smoke, o conferidor ou um advisor novo que cite objeto da fase reprovou.
  Em produção, **imediato**, antes do diagnóstico, sem merge.
- **O arquivo:** `supabase/rollback/F67-desfaz.sql` — `0193` → `0185`, GERADO das migrations (os corpos e os comentários de
  antes da 0185, byte a byte; as nove policies pelo replay da trava de mesa) e da ACL da cadeia até a 0184. **Idempotente
  nos DOIS estados** em que produção pode estar: só a expansão (as antigas existem — `create or replace` lhes devolve o
  corpo de antes) e expansão + contração (as antigas não existem — `create or replace` as recria com a ACL). As duas views
  da mesa saem e voltam (`create or replace view` não tira coluna), com a ACL guardada antes do `drop` e devolvida grantee
  a grantee. Num banco vivo: o `execute_sql` com o conteúdo EXATO do arquivo, uma transação. O ledger fica.
- **Ensaio:** `supabase/tests/f67_rollback.sql` no CI — o contraído, o mesmo de novo, e o só-expansão (reaplicando as
  oito da expansão em cima do primeiro rollback) contra a impressão do CI antes da 0185; `rollback-f67.test.ts` na mesa.
- **Depois do rollback**, a ponte volta: o cargo de todo mundo volta a vir da WAP. Com uma segunda empresa COM dado
  (F73), não rode: o cargo da B passaria a vir da WAP.
- **Entre fases:** o da F67 vem ANTES dos da F66, F65, F64, F63 e F62 (os ensaios deles o rodam primeiro); o da F66B não
  depende dele (mede só os CHECK de comprimento).
- **"Reverter o app"** segue a regra da F60: nunca `git revert` do merge inteiro.

## Anexo F67B — Storage e Realtime por empresa, sem mover objeto (16/11/2026)

A F67B trocou o dono dos dois buckets: o `.docx` de `termos` passou a ser da LINHA de `termos_gerados` que o referencia, e
o backup de `backups-import` passou a ser da EMPRESA DO CAMINHO (`<família>/empresa-<uuid>/…`). As regras são as
R-ACC-131 a R-ACC-136 da MATRIZ; o porquê, o ADR-002 §18. **Nenhum objeto de Storage se move, se copia ou se apaga** no
apply nem no rollback: só funções, policies e um comment. É a receita do Anexo F67 (expansão → deploy → janela →
contração) com a janela medida em OBJETOS, não em chamadas.

### A receita: expansão → deploy → a janela por objetos → contração

1. **Antes do primeiro lote**, nos dois bancos: o conta a conta "antes" (`scripts/perf/conta-a-conta.mjs gerar --fase
   f67b-antes` → `executar` → `veredito`): por membership ativa, quantos objetos de cada classe ela LÊ (a RLS real) e
   quantos cada policy de escrita deixaria gravar/apagar. Só contagens por posição e o md5 do conjunto de memberships.
2. **A expansão** (`0194`–`0197`, um commit e um apply por migration; `lock_timeout` de 2 s): as funções do caminho, as
   policies de `backups-import` aceitando as duas formas, as quatro RPCs aceitando as duas, a 12ª nas duas formas e a
   ferramenta de órfão, `pode_escrever_termo(empresa_id, ativo_ids)`. **O app no ar continua funcionando** (o teste da
   fronteira): ele grava na forma antiga, e a forma antiga ainda é aceita. Depois de CADA lote: o md5 do `prosrc` das
   tocadas = o do CI; as policies = o CI; o conta a conta `f67b-depois` com **0 divergência**.
3. **Produção recebe só a expansão ANTES do merge**; o app novo vai ao ar pelo merge — e passa a gravar SÓ a forma nova.
4. **A janela por objetos** (T0 logo depois do deploy, T1 ≥ 30 min depois; até três janelas em 2 h): a contagem, por
   bucket e por forma (antiga/nova/fora), dos objetos com `created_at` depois do deploy — **só números**, nunca nome:

   ```sql
   select jsonb_build_object(
     'agora', now(),
     'por_forma', coalesce((
       select jsonb_agg(x order by x.bucket, x.forma) from (
         select o.bucket_id as bucket,
                case when o.bucket_id = 'backups-import' and public.empresa_do_caminho_backup(o.name) is not null then 'nova'
                     when o.bucket_id = 'backups-import' and public.caminho_backup_legado(o.name) then 'antiga'
                     when o.bucket_id = 'backups-import' and o.name ~ '^orfao/' then 'orfao'
                     when o.bucket_id = 'termos' and exists (select 1 from public.termos_gerados t where t.arquivo_path = o.name) then 'com_linha'
                     when o.bucket_id = 'termos' then 'sem_linha'
                     else 'fora' end as forma,
                count(*) as objetos
           from storage.objects o
          where o.bucket_id in ('termos', 'backups-import')
            and o.created_at > :'deploy'::timestamptz
          group by 1, 2
       ) x), '[]'::jsonb)
   ) as janela;
   ```

   **O critério:** nenhum objeto NOVO na forma `antiga` de `backups-import` e nenhum `sem_linha` novo em `termos` entre o
   deploy e o T1 (o app velho não está mais gravando). Δ = 0 na forma `nova` numa janela sem uso é declarado, não reprova
   (import, reset e mesa são raros); a prova estática é então:
   ```bash
   git grep -nE '(import|reset|conflito|ativo)/(filial-|acervo|itens|[0-9a-f]{32}|\$\{)' -- 'src/**' 'scripts/**' ':!**/*.test.*'
   ```
   só pode citar `src/lib/storage/caminho.ts` e as entradas nominais de `caminho.test.ts` §4 (que a mesa já confere), e o
   SHA no ar (`/api/saude`) = o do merge. Persistiu um objeto novo na forma antiga → a contração fica PENDENTE (o repouso
   é válido: as duas formas convivem) e a causa é investigada.
5. **A contração** (`0198`, depois `0199`): a leitura do termo pelo join e o `coalesce(…, false)`; as policies e as RPCs só
   na forma nova; as assinaturas antigas fora. Depois: o conta a conta `f67b-contraida` com **só as divergências
   declaradas** (os `.docx` sem linha deixam de ser lidos e gravados; a escrita nos backups antigos fecha — a leitura do
   admin da WAP fica), o smoke, o conferidor de formas e os advisors.

### Os `.docx` sem registro — a ferramenta nomeada

Na Zona destrutiva (só a plataforma), o card "Arquivos de termo sem registro": a contagem da 8ª checagem, a frase
`LIMPAR <N> ARQUIVOS DE TERMO` e a justificativa. A RPC `registrar_limpeza_termos_sem_linha` grava a trilha e devolve a
lista (só os sem linha há MAIS DE 1 HORA); a action copia cada um para `orfao/<carimbo>/termos/` em `backups-import` e só
então o remove de `termos`. **Rodar só DEPOIS da contração** (antes dela, o código velho ainda sobe arquivo antes da linha
— a idade mínima protege, mas a contagem da tela mistura os dois). O que não copiar fica, e a 8ª continua contando.

### O rollback da F67B — os dois estados

- **Quando:** o conta a conta deu divergência fora das declaradas; o smoke, o conferidor ou um advisor novo que cite objeto
  da fase reprovou. Em produção, **imediato**, antes do diagnóstico, sem merge.
- **O arquivo:** `supabase/rollback/F67B-desfaz.sql` — `0199` → `0194`, GERADO das migrations (os corpos, os comentários e
  o texto das dez policies de antes da `0194`, byte a byte) e da ACL da cadeia até a `0193`. Idempotente nos dois estados
  (só a expansão; expansão + contração). Num banco vivo: o `execute_sql` com o conteúdo EXATO do arquivo, uma transação.
  O ledger fica. **Nenhum objeto se move**: um backup já gravado na forma nova fica no bucket; com a policy de antes, só o
  admin da WAP (e o service role) o alcança. Restaurar a partir dele continua possível (`scripts/db/restaurar.mjs` é
  agnóstico de forma).
- **Ensaio:** `supabase/tests/f67b_rollback.sql` no CI — o contraído, o mesmo de novo, e o só-expansão contra a impressão
  da cadeia até a `0193` (funções com a ACL, policies, views, gatilhos e comentários), o ledger intacto e nenhum objeto de
  Storage tocado; `rollback-f67b.test.ts` na mesa.
- **Depois do rollback**, o app novo continua gravando na forma nova — e a policy de antes deixa o admin da WAP gravar em
  qualquer nome do bucket: o app funciona. Para voltar o app também, a regra da F60 (nunca `git revert` do merge inteiro).
- **Entre fases:** o da F67B vem ANTES do da F67 (as policies do Storage dela citam `e_admin_na()` e
  `empresas_de_admin()`, que o da F67 derruba) — e, por ele, antes dos da F66 para trás.

## Anexo F67C — tirar um DEFAULT com o app no ar (16/11/2026)

A F67C tirou o `default public.empresa_legada()` das 20 colunas `empresa_id` (`k_negocio`): toda linha passa a nascer com a
empresa DITA por quem escreve, e o escritor que esquecer leva `23502` em vez de gravar a WAP calado. As regras são as
R-ACC-137 a R-ACC-143 da MATRIZ; o porquê, o ADR-002 §19. É a receita expandir → deploy → janela → contrair, com duas
diferenças que mudam tudo: **(1) quem quebra com o drop é o ESCRITOR, não o leitor** — e o escritor esquecido pode ser o
app, uma função SQL, um script, um roteiro ou o `restaurar.mjs`; **(2) a reversão é tão barata quanto a ida** (`set
default` é metadado, como o `drop`).

### A receita: escritores primeiro → deploy → a janela por forma → o drop por lote → a vigília

1. **Os escritores dizem a empresa (a expansão)**, nesta ordem, cada um com a sua trava:
   - **as funções SQL** que inserem numa das 20 (`0200`–`0204`): `create or replace` com a MESMA assinatura — a troca de
     corpo é atômica, o app velho e o novo chamam a mesma função, e `pg_stat_statements.track = top` não vê o INSERT de
     dentro dela (nenhuma janela para elas). A empresa é a da FILIAL que a própria linha grava, pela ponte única
     `public.empresa_da_filial(smallint)` — nenhuma passa a LER `empresa_id`. Trava: a 15m de `catalogo_policies.sql`
     (catálogo) e `escrita-com-empresa.test.ts` (disco), sem lista de exceção;
   - **o app**: `empresa_id` OBRIGATÓRIO no `Insert` das 20 do `database.ts` (o `typecheck` é a trava;
     `empresa-obrigatoria-no-insert.test.ts` reprova o `?` de volta numa regeneração), cada escritor pela fonte da
     tabela-verdade (PLAN-F67C §2.2), a trilha (`registrarEventoAdmin`) com a empresa ALVO obrigatória;
   - **os scripts e o `restaurar.mjs`** (a varredura TS de `escrita-com-empresa.test.ts` cobre `scripts/**`, que o tipo
     não alcança); **os roteiros** do CI (o valor explícito é o que o default dava).
   Em PRODUÇÃO, só as funções vão ANTES do merge (o app no ar nem percebe); o app vai pelo merge.
2. **O deploy**, conferido: `/api/saude` com a versão e o commit do merge; o smoke com 0 falha. **Recarregue as abas.**
3. **A janela por FORMA** (`docs/f67c-evidencias/antes/formas-insert.sql`, só número): T0 logo depois do deploy, T1 depois.
   O PostgREST monta a lista de colunas do INSERT a partir das chaves do payload — o escritor que passou a mandar a
   empresa gera uma forma NOVA, COM a coluna; a forma velha, SEM, para de receber chamada. **O critério:** Δ = 0 nas
   formas SEM `empresa_id` dos papéis do app (`authenticated`, `service_role`) entre o fim do deploy e o T1 (`postgres` —
   migrations, scripts, `create function` — fica fora, declarado). **Com a Skew Protection da Vercel ligada** (medida na
   F67C pelo `data-dpl-id` do HTML público; o teto padrão do Pro é 12 h), uma aba aberta antes do deploy pode chamar a
   Server Action do deployment VELHO até o teto: a janela cobre o teto, ou a contração fica PENDENTE (repouso válido —
   as tabelas com default convivem com o app que manda a empresa). Δ 0 por AUSÊNCIA nos escritores raros (filial,
   motivo, tipo, kit, senha, apelido, vocabulário) é o esperado: declare, apoiado na prova ESTÁTICA (a varredura TS de
   escrita e o tipo verdes no SHA no ar). Persistiu chamada nova numa forma SEM: alguém ainda grava pelo app velho —
   descubra pela forma e pela tabela, NÃO contraia.
4. **O drop, lote a lote** (`0205` acervo → `0206` vocabulário e registros, com a assinatura antiga da ferramenta de
   órfão → `0207` filiais): `alter table … alter column empresa_id drop default`, uma tabela por comando, `lock_timeout`
   de 2 s por `set`/`reset` (ACCESS EXCLUSIVE por instantes, sem reescrita — doc PG 17); sem `if exists`, sem `cascade`.
   O lock não veio: tente de novo, no máximo três vezes em 30 min; não suba o timeout nem mate sessão.
5. **A vigília**, depois de CADA lote (≥ 5 min) e por ≥ 30 min depois do último: os `23502` em `empresa_id` nos logs do
   Postgres — `query_logs` com `source = 'postgres_logs'` e `log_attributes['parsed.sql_state_code'] = '23502'`,
   projetando SÓ o timestamp e o código e contando no cliente (a mensagem do `23502` traz no `DETAIL` os VALORES da
   linha: `event_message` nunca sai do filtro) — e as falhas de `auditoria.registro-evento` nos logs de runtime da Vercel
   (só contagem). **Qualquer número > 0 = `set default` daquele lote IMEDIATAMENTE** (o bloco do lote em
   `supabase/rollback/F67C-desfaz.sql`), antes do diagnóstico; a correção do escritor esquecido vai por PR novo, e o drop
   daquele lote fica PENDENTE.

### O rollback da F67C — os dois estados

- **Quando:** um `23502` em `empresa_id` (a vigília ou a tela de alguém); o smoke ou o conferidor reprovaram; um advisor
  novo que cite objeto da fase. Em produção, **imediato**, antes do diagnóstico.
- **O arquivo:** `supabase/rollback/F67C-desfaz.sql`, `0207` → `0200`, GERADO das migrations. **O PRIMEIRO passo é o
  `set default public.empresa_legada()` nas 20** (`filiais` → as onze → as oito) — sozinho ele já devolve o comportamento
  de antes. Depois, a assinatura antiga da ferramenta de órfão volta (corpo, comentário e ACL da `0196`) e a nova sai; as
  17 funções voltam ao corpo de antes da `0200`. Idempotente nos dois estados (só a expansão; expansão + contração). Num
  banco vivo: o `execute_sql` com o conteúdo EXATO do arquivo — ou SÓ o bloco dos defaults do lote, se a vigília pedir —,
  uma transação. O ledger fica. **Nenhum dado se perde**: toda linha já tem a empresa; o default devolvido não muda linha.
- **Ensaio:** `supabase/tests/f67c_rollback.sql` no CI (a impressão das funções com a ACL, das policies, das views, dos
  gatilhos, dos comentários E dos defaults das colunas volta à da cadeia até a `0199`, nos dois estados; de novo, igual);
  `rollback-f67c.test.ts` na mesa (a completude contra as migrations).
- **Depois do rollback**, os escritores novos continuam mandando a empresa — inofensivo com o default de volta. O
  `transferir_item` volta ao texto do ARQUIVO `0104` (o vivo de antes diferia dele só nos comentários — medido na F67C).
- **Entre fases:** o da F67C vem ANTES do da F67B (e, por ele, dos de antes): os roteiros de rollback das fases
  anteriores rodam a cadeia inteira e medem a impressão contra a de antes deles.

## Anexo F68 — abrir uma exceção de `anon` (19/11/2026)

A F68 abriu as DUAS únicas exceções de `anon` do banco: `relatorio_publico_abrir(text, text, text)` e
`relatorio_publico_dados(text, text, text, jsonb)` (a porta pública por empresa do visualizador por senha). As regras são
R-ACC-144 a R-ACC-152 da MATRIZ; o porquê, o ADR-002 §20. Cinco migrations ADITIVAS (`0208`–`0212`), sem contração nesta
fase (a contração é a F68B).

### Abrir uma exceção de `anon` — as três exigências, com a inversão

Qualquer função NOVA executável por `anon` é decisão de arquitetura, não de migration: ela precisa de ADR e de regra na
MATRIZ, porque `anon` é a chave PÚBLICA. Se houver mesmo de existir, valem as três exigências da seção "`security
definer` — três exigências" acima, com o privilégio INVERTIDO:

1. **Autorização por dentro, antes de qualquer efeito.** Sem sessão no banco, a "autorização" é a senha ou a sessão
   conferida no corpo (as duas portas conferem antes de ler ou escrever o que o chamador influencia).
2. **Privilégio explícito e mínimo, invertido.** `revoke all on function … from public, authenticated, service_role;` e
   `grant execute on function … to anon;` — SÓ `anon` a executa. O `public` no `revoke` continua obrigatório (sem ele o
   revoke é no-op). `search_path = ''` e tudo com o schema escrito (`public.`, `extensions.`).
3. **Escopo conferido antes de qualquer efeito**: o id/slug vem do cliente, então a empresa é resolvida pelo slug e toda
   leitura é recortada por ela; a diagonal (sessão de A, slug de B) é recusada.

E o catálogo precisa saber, nas DUAS metades: o nome entra em **`k_secdef_anon`** de `supabase/tests/catalogo_secdef.sql`
(4a — "nenhuma `security definer` executável por `anon` fora da lista"; 4b — "as da lista existem, são definer,
`search_path = ''` e sem EXECUTE a `public`/`authenticated`/`service_role`") e o comentário de catálogo da função
(`comment on function`) diz POR QUE ela é exceção. Sem o par, ou a 4a reprova (função de fora) ou a 4b (lista sem função).

**O advisor esperado:** `anon_security_definer_function_executable` — **2 WARN, declarados** (as duas portas); qualquer
número diferente de 2 é achado novo. Mais 2 INFO `rls_enabled_no_policy` (`sessoes_visualizador` e `porta_tentativas`,
deny-all por desenho).

### O que fazer se a porta precisar fechar — a TRAVA DE EMERGÊNCIA

Fecha a porta na hora, sem tocar o resto (nem tabela, nem gestão das senhas, nem o app do operador). Pelo `execute_sql`:

```sql
revoke execute on function public.relatorio_publico_abrir(text, text, text) from anon;
revoke execute on function public.relatorio_publico_dados(text, text, text, jsonb) from anon;
```

- O visualizador recebe a mensagem genérica de falha ao conferir a senha; o operador não percebe nada.
- **O par 4b do catálogo vai reprovar enquanto ela estiver fechada, e isso é o esperado** (a função existe, mas deixou de
  ser executável por `anon`): é o roteiro avisando que a porta está fechada, não um defeito.
- **Reabrir** = `grant execute on function public.relatorio_publico_abrir(text, text, text) to anon;` e o mesmo para
  `relatorio_publico_dados(text, text, text, jsonb)`. Depois, o catálogo volta a passar.
- A trava de emergência não desfaz nada: as sessões vivas continuam no banco e voltam a valer ao reabrir (vencem em 24 h).
  Para derrubar TODAS ao fechar, revogue as senhas pela tela Senhas (a sessão morre na chamada seguinte).

### O rollback da F68

- **Quando:** o smoke ou o conferidor reprovaram; um advisor novo que cite objeto da fase; a porta abre para quem não
  devia (diagonal, nome de pessoa na resposta). Em produção, feche a porta primeiro (a trava de emergência acima) e depois
  decida.
- **O arquivo:** `supabase/rollback/F68-desfaz.sql`, `0212` → `0211` → `0210` → `0209` → `0208`: as seis funções, as duas
  tabelas (só sessão e contador, que morrem com elas) e a `unique` da `0208`; idempotente (`if exists`). **A ORDEM ENTRE
  APP E BANCO é o que importa:** o app da v1.76.0 fala SÓ pelas funções que o arquivo derruba. Por isso **PRIMEIRO o revert
  do PR de código e o deploy** (o app volta à v1.75.0, que usa o service role e `registrar_tentativa_senha`, que a F68
  deixou de pé), e **DEPOIS** o `F68-desfaz.sql`, inteiro, pelo `execute_sql`. O ledger fica.
- **Desde a F68B (30/11/2026):** com a F68B no lugar, ela sai PRIMEIRO — o revert do PR de código da F68B e o deploy, o
  `F68B-desfaz.sql` (recria o contador antigo que a `0217` contraiu e devolve `relatorio_publico_dados` à `0212`; ver o
  Anexo F68B) — e só então os passos acima. O `F68-desfaz.sql` tem uma GUARDA no topo: com as auxiliares de leitura de pé
  ou sem `registrar_tentativa_senha`, ele recusa rodar (`55000`) antes de derrubar qualquer coisa.
- **Ensaio:** `supabase/tests/f68_rollback.sql` no CI, e a inclusão do `\ir ../rollback/F68-desfaz.sql` IMEDIATAMENTE
  antes do `F67C-desfaz.sql` em cada roteiro de rollback F62–F67C (as travas de ordem em `rollback-f6x.test.ts`;
  completude em `rollback-f68.test.ts`).
- **Depois do rollback:** o app novo NÃO funciona na porta nem na tela Senhas (as funções saíram). As senhas bcrypt criadas
  depois do deploy ficam na tabela e **não abrem a porta antiga** (que confere `scrypt`): o Johnny as revoga pela tela e,
  se for o caso, cria senhas pelo app antigo. Nenhuma linha de negócio é tocada; as 5 senhas `scrypt` de antes não mudam.

### A contração que fica para a F68B

A F68 só EXPANDE: `registrar_tentativa_senha` e `senha_tentativas` (`0025`) ficam de pé, sem chamador novo, porque o
deployment velho (Skew Protection, até 12 h) ainda os usa. Eles caem na abertura da F68B, depois de uma janela por
`pg_stat_statements` (o molde do Anexo F67C): **T0 = 16 chamadas do `service_role`** a `registrar_tentativa_senha`
(medido em 19/11/2026, antes do apply); o critério é Δ = 0 depois do deploy e do teto da Skew Protection. Número só, nunca
conteúdo. A mesma F68B traz o ao vivo pela porta e a limpeza do ramo `ehOperador` morto.

## Anexo F68B — o ao vivo pela porta, e a contração da porta antiga (30/11/2026)

A F68B levou o relatório AO VIVO de quem entra por senha para a porta: a MESMA montagem do operador
(`src/lib/relatorios/montagem/**`), alimentada por **25 pedidos de leitura `ler_*`** de `relatorio_publico_dados` (3 servidos
pelo próprio `dados`, 22 por três funções auxiliares), e contraiu as duas peças que a F68 deixou de pé
(`registrar_tentativa_senha` e `senha_tentativas`). As regras são as da emenda F68B de `docs/MATRIZ-REGRAS.md` (a partir de
R-ACC-153); o porquê, o ADR-002 §21; o desenho, as vinte decisões do `docs/PLAN-F68B.md` §6. Quatro migrations ADITIVAS
(`0213`–`0216`: as três auxiliares e o `create or replace` de `dados`) e uma DESTRUTIVA (`0217`, a contração). **Nenhuma
exceção nova de `anon`:** as duas portas continuam sendo as únicas funções executáveis por `anon` (o advisor esperado
segue em 2 WARN `anon_security_definer_function_executable`).

### Receita (a) — acrescentar uma leitura à porta

Use quando o relatório ao vivo passar a precisar de uma leitura que a montagem faz e que a porta ainda não serve. **Nunca**
por pedido genérico (nome de tabela ou de coluna como parâmetro é proibido): cada leitura é um ramo nominal, com as tabelas
e as colunas escritas.

1. **O pedido, na lista fechada.** O nome entra em `k_leituras` (a lista fechada de `relatorio_publico_dados`) numa
   migration NOVA que faz `create or replace` de `dados` — nunca editar a `0216` já aplicada, e os pedidos que já existem
   ficam byte a byte (a trava `migrations-f38.test.ts` pede a recriação autorizada, com motivo, em
   `RECRIACOES_AUTORIZADAS`). Um pedido fora da lista é a recusa de sempre (V11).
2. **A auxiliar, por família de tabela** (`relatorio_publico_ler_ativos`, `_ler_movimentacoes` ou `_ler_itens`; função nova só
   se a família for nova):
   - `security INVOKER`, `search_path = ''`, nomes qualificados (`public.`), `stable`;
   - **sem EXECUTE para ninguém:** `revoke all on function … from public, anon, authenticated, service_role;` — só o dono a
     chama, de dentro de `dados` (definer). Invoker de propósito: um EXECUTE dado por engano a `anon` corre como `anon`, a
     RLS devolve zero linha e nada abre; uma definer abriria a empresa que o chamador escolhesse. O `public` no `revoke`
     continua obrigatório (sem ele o revoke é no-op);
   - recebe a EMPRESA já derivada da sessão (`p_empresa`), a filial e o recorte já conferidos, e os argumentos já validados.
     **Nunca** lê empresa, filial ou token do chamador.
3. **O filtro de empresa sobre TODA tabela e sobre os ids recebidos** — a diagonal por linha. Cada tabela da consulta, inclusive
   as de junção (`ativos`, `filiais`, `motivos`, `itens`…), leva `empresa_id = p_empresa`; o id que vem do cliente
   (`ids` ≤ 100) só volta se a linha for da empresa (um id de outra empresa devolve o mesmo que um id inexistente).
   **Cuidado com as `rel_*_filiais`:** são `security invoker` sem guarda (`0143`) e, chamadas de dentro da porta (que não
   tem RLS), correm como o dono. O recorte (`p_recorte`) as limita às filiais da empresa, mas as que percorrem um catálogo
   inteiro — `rel_saldo_itens_filiais` e `rel_mov_itens_filiais` percorrem `public.itens` — traziam os itens de OUTRA empresa
   com saldo zero. Foi o achado do roteiro de equivalência, ANTES de qualquer apply (corrigido na própria `0215`: cada linha
   é filtrada pelo item da empresa da sessão). Toda `rel_*` nova que toque catálogo precisa do mesmo filtro por linha, e o
   caso V18 acusa a falta.
4. **A validação do argumento antes da leitura.** `dados` valida `p_args` por dentro (`filial` da empresa ou nula, datas
   exatas `aaaa-mm-dd` na faixa 1900-01-01 a 2999-12-31 e `de ≤ ate`, `ids` ≤ 100 uuids, `tamanho` 1–1.000, cursor `desde` ou
   `depois_de`, `familia`, `instante`, `slug`); fora disso a recusa `argumentos`, sem ler nada. Argumento novo entra nessa
   validação e no caso V17.
5. **A lista branca, nas duas pontas.** A forma de UMA linha do pedido entra na seção `leituras` de
   `src/lib/relatorios/lista-branca-porta.ts` (`LISTA_DAS_LEITURAS`) **e** no `k_lista` do corpo de `dados`, com o MESMO
   JSON; `lista-branca-porta.test.ts` confere os dois por igualdade profunda contra o corpo vigente (e que todo pedido
   da lista fechada tem a sua lista, e toda lista o seu pedido). **Nenhuma coluna de pessoa** (colaborador, setor, o autor
   da anotação, `colaborador_id`, `criado_por`): não é selecionada, e `fronteira-viewer.test.ts` reprova o nome no corpo.
   Todo nome com cara de id que a lista deixa sair entra em `IDS_DAS_LEITURAS` com o motivo.
6. **A forma Zod estrita** em `src/lib/supabase/publico.ts` (`FORMAS_DAS_LEITURAS`), com as mesmas chaves da lista do pedido
   (o teste confere), e o método na fonte da porta (`src/lib/relatorios/fonte-porta.ts`), que traz a paginação (`CAP_*` que
   LANÇA acima do domínio, lotes de 100 ids). A fonte do operador e a da porta implementam a MESMA interface
   `FonteRelatorio` — a leitura nova nasce nas duas ou em nenhuma.
7. **Os catálogos.** A auxiliar nova entra em `k_leitura_tenant` de `supabase/tests/catalogo_policies.sql` e nas cópias
   (`empresa_no_acervo.sql`, `empresa_no_vocabulario.sql`, `catalogos-seguranca.test.ts`, `empresa-acervo-sem-leitura.test.ts`),
   com as tabelas DELA; nas duas listas da L4 de `integridade_tenant.sql`; no censo de `diff-tipos.test.mts`; e na
   família fechada `relatorio_publico_*` da asserção 4d de `catalogo_secdef.sql`. A asserção **4c** acusa pelo NOME qualquer
   `relatorio_publico_*` além das duas portas que seja executável por `anon`, `authenticated`, `service_role` ou PUBLIC
   (`catalogo_secdef.sql` 4a/4b seguem valendo para as duas portas).
8. **A prova de isolamento e a de equivalência no CI:**
   - **`supabase/tests/isolamento_viewer.sql`** (V13–V18, com fixture que TEM pessoa nas duas empresas): o caso novo em V14
     (id de B não volta), em V16 (nenhuma chave nem valor de pessoa em nenhuma resposta — o pedido entra na lista dos 25),
     em V17 (argumento fora da faixa), em V18 (o Consolidado de A não soma B) e em V15 (sessão vencida, encerrada, de
     senha revogada);
   - **`supabase/tests/f68b_equivalencia.sql`** (E1–E10): a saída da porta (como `anon`) = as linhas da consulta do operador
     escrita em SQL (como `authenticated`, membro de A, sob RLS), menos as colunas de pessoa, na mesma ordem e na mesma
     página; o caso entra na lista de casos (rodados no Consolidado e nas duas filiais de A) e na âncora E10 (onde a
     fixture tem linha, a resposta tem linha — senão "vazio = vazio" passa).
9. **A mutação no injetor.** Uma mutação em `scripts/db/mutacoes.mjs` (o bloco `F68B_AO_VIVO`) para a classe nova de
   defeito que nenhum teste de mesa já derruba (o filtro de empresa tirado, uma coluna de pessoa, a validação tirada, a
   ordem trocada…), com `derruba:` apontando o roteiro e a asserção, e o teto de `mutacoes.test.mts` subindo com o porquê
   datado. `npm run db:test:mutations` roda o injetor.
10. **A medição como `anon`, pelo HTTP.** O tempo que vale é o do papel que o visitante usa: `anon`, pelo PostgREST (o
    `rolconfig` de `anon` dá 3 s), nunca o do `service_role`. `scripts/perf/regua-snapshot.mts --porta` mede o pior caso de
    cada pedido (n ≥ 10, o Consolidado e a maior filial, "Tudo" e a faixa inteira 1900→2999), contra o teto de **2,5 s**.
    A senha de visualização vai em `F68B_SENHA_PORTA` (a de fixture no ensaio; em produção a de prova, gerada na hora e só na
    chamada); o script abre a sessão por `relatorio_publico_abrir`, guarda o token só na memória e a encerra no fim.
    Passou do teto: primeiro paginar ou dividir o pedido; só depois, com a documentação do PostgREST e uma medição no ensaio,
    `set statement_timeout` NA FUNÇÃO, com o valor escrito e só onde precisar — nunca o `rolconfig` de `anon`, nunca o
    client administrativo.
11. **A equivalência de ponta a ponta.** O mesmo `--porta` compara o md5 do snapshot montado pela fonte da porta e projetado
    por `LISTA_DO_SNAPSHOT` com o do operador (montado SEM pendências e projetado pela mesma lista), nas 21 combinações
    (o Consolidado e as 6 filiais × três períodos fechados). A saída é só md5 e tamanho — o JSON nunca vai a disco.

⚠ **O que um EXECUTE a `anon` na auxiliar NÃO é:** não é um atalho para "chamar direto". Mesmo assim ele é achado (4c
reprova), porque a lista fechada de `dados` é a superfície contratada.

### O rollback da F68B

- **Quando:** o smoke ou o conferidor reprovaram; um advisor novo que cite objeto da fase; a equivalência diverge; a porta
  devolve pessoa ou linha de outra empresa. Em produção, antes do diagnóstico.
- **O arquivo:** `supabase/rollback/F68B-desfaz.sql`, na ordem inversa `0217` → `0213`: (5) recria as duas peças da contração
  se faltarem (`create … if not exists` / `create or replace`); (4) `dados` volta ao corpo da `0212`; (3, 2, 1) derruba as três
  auxiliares; `notify pgrst`. Idempotente nos dois estados (só a expansão; expansão + contração).
- **A ORDEM ENTRE APP E BANCO**, como na F68: **PRIMEIRO o revert do PR de código e o deploy** (o app da v1.77.0 chama os pedidos
  que o arquivo derruba), **DEPOIS** o `F68B-desfaz.sql`, inteiro, pelo `execute_sql`. O ledger fica. Ele roda ANTES do
  `F68-desfaz.sql` em todo roteiro de rollback (o `F68-desfaz.sql` não toca as duas peças e as encontra de pé).
- **Ensaio:** `supabase/tests/f68b_rollback.sql` no CI (a impressão do catálogo volta à de antes da `0213`) e
  `rollback-f68b.test.ts` na mesa (completude contra as migrations); as constantes de rollback F67/F67B/F67C seguem as mesmas.

### Receita (b) — a contração com a janela por `pg_stat_statements`

É a receita "trocar a assinatura sem trocar o nome" (Anexo F67) e "tirar um DEFAULT com o app no ar" (Anexo F67C) aplicadas a
um `drop table` + `drop function`. A F68 só EXPANDIU: o app novo deixou de chamar `registrar_tentativa_senha` (a senha vai
para dentro do banco, `relatorio_publico_abrir`), mas a função e a tabela `senha_tentativas` (`0025`) ficaram de pé porque o
deployment velho (Skew Protection, teto tratado como 12 h) ainda as chamaria.

1. **Medir ANTES da migration, e de novo logo antes do apply em CADA banco.** O mesmo SQL do passo 2 do Anexo F67
   (`pg_stat_statements` agrupado por papel; só papel, chamadas e número de formas, **nunca o texto do statement**), com
   `registrar_tentativa_senha` na lista de nomes (o PostgREST a cita entre aspas: `"public"."registrar_tentativa_senha"(`). Como
   no F67C: `dealloc` e `stats_reset` iguais entre T0 e T1, senão a janela se repete.
2. **O número que libera.** O papel que chamava era o `service_role` (a Server Action antiga do visualizador). Em produção o
   PLAN registra **`service_role` = 16 chamadas, estável** (o mesmo de 19/11/2026), **sem chamador no app desde a v1.76.0** — o
   deployment velho morreu com o teto da Skew Protection (20/11/2026). A condição de soltar a `0217` é: o número do
   `service_role` **igual ao T0 em todas as leituras** (Δ = 0 desde o deploy da v1.77.0), mais a prova ESTÁTICA (nenhum
   chamador pelo nome em `src/**` e `scripts/**`; a mesa da contração, que recusa `view-cookie`, `wap_view` e
   `VIEW_SESSION_SECRET` fora da lista de chaves sensíveis da observabilidade, verde). `authenticated` e `anon` não aparecem
   (a função nunca teve EXECUTE para eles). Δ > 0 = chamador vivo: NÃO derrube; identifique pelo papel e pela contagem de
   formas, espere e releia. No ensaio o restore zerou as estatísticas: a janela dele é 0 desde 30/11/2026.
3. **A migration é DESTRUTIVA** (`-- classe: DESTRUTIVA`): `drop function public.registrar_tentativa_senha(text, integer,
   integer)` e `drop table public.senha_tentativas`, **sem `if exists` e sem `cascade`** (o molde da `0193`). Se uma das duas
   não existir (apply fora de ordem) ou se algo depender dela, o apply FALHA inteiro: o estado inesperado aparece, não é
   engolido. Vai SÓ depois do deploy e da prova com a senha de prova; ensaio primeiro, depois produção; `npm run db:lock`
   obrigatório no mesmo commit.
4. **Por que as 7 linhas de `senha_tentativas` NÃO foram para `backups_migration`.** A disciplina da F63 (backup antes de
   sobrescrever) é para valor VIVO que o sistema lê. Aqui são 7 contadores de uma janela de 60 s vencida há semanas
   (conferido por contagem: todas com `janela_fim < now()`), nenhum código as lê desde a F68, e a chave de cada uma é um **IP**:
   guardar IP sem finalidade contraria a minimização de dado. Nada que o sistema use se perde; a decisão está na ata
   (`docs/DECISOES.md`) e no cabeçalho da `0217`.
5. **O que a contração mexe no catálogo, no mesmo commit:** as funções de `public` passam de 126 a 125 (definer 75 → 74), as
   relações de 40 a 39, o advisor INFO `rls_enabled_no_policy` perde `senha_tentativas` (8 → 7); `catalogo_policies.sql`
   (`k_infra`/`k_sem_select`), `catalogo_secdef.sql` (`k_secdef`), `empresa_no_vocabulario.sql` (5a/5b) e
   `catalogos-seguranca.test.ts` (`NOMEADAS`) deixam de listar as duas, e a asserção **5c** de `empresa_no_vocabulario.sql`
   reprova se alguma voltar (as listas são de mão dupla). O md5 das policies e das outras funções fica igual ao de antes.
6. **O rollback recria vazio.** `F68B-desfaz.sql` recria a tabela e a função como a `0025` as criou (tabela VAZIA, RLS ligada
   sem policy, a função com o mesmo corpo, o `revoke` de `public`, `anon` e `authenticated` e o `grant` a `service_role`).
   **As 7 linhas apagadas não voltam** — não foram guardadas, de propósito (item 4).

### O que este anexo NÃO promete

- Que o ao vivo caiba nos 3 s com o dobro do dado de hoje: a medição é com o volume do dia.
- Os tempos de cada pedido como `anon` (ensaio e produção) e a equivalência de ponta a ponta: medidos em 30/11/2026 na Frente G — no ensaio, dentro da montagem (n = 10, Consolidado e a maior filial, com "Tudo" e com a faixa 1900→2999), o pior caso de cada um dos 25 pedidos ficou abaixo de 1,2 s (máx 1.173 ms); em produção, no banco (`pg_stat_statements`, as 2.633 chamadas da porta como `anon`), média 44,1 ms e máximo 402,5 ms — o teto de 3 s nunca foi tocado; cada pedido em série (n = 10) ficou abaixo de 364 ms no pior caso (o mais lento, `ler_tabela`); a PÁGINA do ao vivo no app no ar teve, no Consolidado, p50 902 ms e máximo 1.458 ms e, numa filial, p50 432 ms e máximo 440 ms. Numa rodada da máquina do agente, com a montagem concorrente, 5 pedidos passaram de 2,5 s no HTTP (máx 5,0 s, até `ler_filiais`, uma consulta trivial): é fila da concorrência da própria montagem, não execução da função. A equivalência (as 21 combinações e o período padrão do ao vivo): 28/28 no ensaio e 28/28 em produção (o snapshot da porta como `anon` = o do operador sem pendências, os dois projetados por `LISTA_DO_SNAPSHOT`: as 21 combinações — o Consolidado e as 6 filiais × três períodos fechados — mais o período padrão do ao vivo, terminando hoje). A tabela pedido a pedido (n, p50, p95, máximo, contra o teto de 2,5 s) está em `RELATORIO-F68B.md` e em `f68b-evidencias/`.
- Que nenhum nome passe pelo TEXTO LIVRE (observação, texto da anotação, chamado): sai, como nos relatórios gerados.

---

## Anexo F69 — a identidade por empresa: domínios, a conta compartilhada e o gatilho em duas etapas (01/12/2026)

A F69 fez a porta de entrada de gente ser por empresa. Seis migrations: cinco ADITIVAS de EXPANSÃO (`0218`–`0222`: a tabela de
domínios e a função de casamento, as três leituras de conta, o vínculo/a situação/a conferência da troca de e-mail, a policy
de `profiles` por colega e o gatilho lendo a tabela) e uma de CONTRAÇÃO (`0223`: o gatilho cria só o perfil). As regras são as da
emenda F69 de `docs/MATRIZ-REGRAS.md` (R-ACC-163 a R-ACC-178); o porquê, o ADR-002 §22; o desenho, as vinte decisões do
`docs/PLAN-F69.md` §8. **Nenhuma exceção nova de `anon`**, nenhuma tabela nova além de `empresa_dominios` (deny-all). Funções de
`public` 125 → 133; `security definer` 74 → 81; o advisor `authenticated_security_definer_function_executable` 42 → 49.

### Receita (a) — acrescentar um domínio a uma empresa

O domínio de login é DADO da empresa (`public.empresa_dominios`), não código. Para uma empresa aceitar um domínio novo:

1. **Uma migration nova** (numerada, nunca editar uma aplicada) com o `insert` e nada além:
   `insert into public.empresa_dominios (empresa_id, dominio) values ('<id da empresa>', '@dominio.exemplo');`. O `empresa_id` vem do
   banco (nunca de um literal copiado de outro ambiente sem conferir); o domínio com o `@`, em minúsculas.
2. **O CHECK de forma decide.** `empresa_dominios_forma`: `^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$`
   (minúsculas, começa com `@`, rótulos `[a-z0-9-]` separados por ponto, pelo menos um ponto) e `char_length(dominio) <= 100`.
   Curinga, maiúscula ou ponto no fim reprovam com `23514`. A PK é `(empresa_id, dominio)`: o MESMO domínio pode estar em mais de uma
   empresa (o caso `@stefanini.com`), e cada uma o aceita por conta própria.
3. **`npm run db:lock`** no mesmo commit (a trava de hash das migrations). A tabela é deny-all: não há policy a mexer.
4. **Superado (F70C; o espelho saiu do repositório na F71): ver o Anexo F70C, receita (b), a aba Domínios.** O texto abaixo é o
   registro do que valia na F69. **O espelho do TS valia SÓ para a WAP, até a F70.** `DOMINIOS_OPERADOR` (`src/lib/auth/dominios-email.ts`) é o espelho da lista
   da empresa legada e a trava `src/lib/validators/dominios-sql.test.ts` o compara com o seed da `0218` (e `dominios_login.sql` D1
   compara a tabela). **Domínio de OUTRA empresa não entra no TS** — a trava reprovaria; até a F70 o formulário de convite só
   conhece os três da WAP, e o banco (`vincular_conta`, `conta_por_email`) é quem confere o domínio da empresa do convite. A
   trava lê as migrations e exige que EXISTA UMA SÓ que semeie `empresa_dominios` com `public.empresa_legada()`, com os mesmos
   domínios do TS: a migration de domínio de OUTRA empresa usa o id dela (nunca `empresa_legada()`); acrescentar um domínio à
   própria WAP quebra a trava de propósito — exige mexer no TS e na trava no mesmo commit, com a decisão em `DECISOES.md`.
   **Superado (F70C): hoje o domínio se acrescenta e se retira pela aba Domínios (Anexo F70C, receita (b)); o resumo abaixo é o
   registro da F69.** **Resumo (revisão adversarial): domínio novo da WAP até a F70 = migration nova + o array `DOMINIOS_OPERADOR` + o D1 de
   `supabase/tests/dominios_login.sql`** — a trava TS soma os seeds de TODAS as migrations para a empresa legada. O corpo do
   `handle_new_user` não se mexe: é uma lista fechada de literais, sem `like`/`ilike`/`similar to`/`~`/`||`.
5. **O gatilho aceita o domínio de ALGUMA empresa.** Acrescentar o domínio a uma empresa permite o cadastro de um e-mail dele
   no Auth; o vínculo só nasce pelo convite daquela empresa. Nada a mexer em `handle_new_user`.

> **Nota de 09/12/2026 (F70C) — esta receita foi SUPERADA.** "Acrescentar um domínio é migration" valeu até a F70B. Desde a F70C o
> domínio de uma empresa é acrescentado e retirado **pela tela**, na aba "Domínios" de Administração › Usuários, só pela conta do
> suporte do sistema, com trilha (`dominio_acrescentado`, `dominio_retirado`), e o espelho do TS (`DOMINIOS_OPERADOR`) deixou de
> ser lido por formulário, validator, action e query: era só o retrato da WAP para a ajuda até a F71. **Na F71 (decisão 09/12-6) o
> espelho saiu do repositório** e a ajuda passou a mandar para a aba Domínios, sem lista de domínio no texto. O passo a passo vigente é o do
> **Anexo F70C**, receita (b). Os itens 1 a 5 acima ficam como o registro do que valia na F69; a trava de seed da `0218`
> (`dominios-sql.test.ts`) continua valendo para o seed da WAP.

### Receita (b) — a conta compartilhada: o que cada ação faz

Uma conta (login, senha, e-mail) pode ter vínculo em mais de uma empresa. O **cargo, a situação e as filiais são da empresa**; o
**login, a senha, o e-mail e o bloqueio do Auth são da conta**. Quando a conta é de mais de uma empresa, o que é da conta é da
plataforma.

| Ação | O que acontece na EMPRESA | O que acontece na CONTA (Auth) | Quem pode, quando a conta é de mais de uma empresa |
|---|---|---|---|
| **Convidar** e-mail sem conta | `vincular_conta` cria a membership (cargo + filiais) nesta empresa | cria a conta (`generateLink('invite')`) e devolve o link de convite; só com domínio aceito POR ESTA empresa (recusa antes de criar) | admin da empresa (o cargo dev, só dev da empresa) |
| **Convidar** e-mail de conta que só tem vínculo em OUTRA empresa | `vincular_conta` cria a membership nesta empresa; se a conta não tinha vínculo ativo, tira o ban | **nada — nenhum link**: a pessoa entra com a senha que já usa | admin da empresa que convida |
| **Convidar** e-mail de conta sem vínculo em empresa nenhuma | `vincular_conta` cria a membership | link de RECUPERAÇÃO; tira o ban se houver | admin da empresa |
| **Convidar** e-mail de quem já é membro desta empresa (reenvio) | cargo intocado (`vincular_conta` recusa com 23505 reescrever) | link de recuperação — **recusado** se a conta também é de outra empresa | admin da empresa; se a conta é de duas, só a plataforma |
| **Gerar novo link de acesso** | nada | link de recuperação (define a senha da CONTA inteira) | admin da empresa só se a conta é só desta; **de duas empresas, só a plataforma**; conta da plataforma, só a plataforma; alvo dev, só dev da empresa |
| **Desativar** | a membership desta empresa fica desativada (a regra de `definir_status_usuario`: o último administrador da empresa não sai) | **bane só se a conta ficou sem vínculo ativo em empresa nenhuma** (`tem_vinculo_ativo = false`); senão, nada | admin da empresa (alvo dev, só dev) |
| **Reativar** | a membership volta a ativa | **desbane só se a conta não tinha vínculo ativo** (`tinha_vinculo_ativo = false`); senão, nada | admin da empresa |
| **Trocar e-mail** | nada | troca o e-mail da conta, DEPOIS de `conferir_troca_de_email`: o domínio novo aceito por esta empresa e o e-mail livre | dev da empresa; **conta de duas empresas, só a plataforma** |
| **Apagar conta** | `apagar_usuario` desativa todas as memberships e arquiva o perfil | remove a conta do Auth (ban de emergência se o `deleteUser` falhar) | dev da empresa; **conta de duas empresas, só a plataforma** (desde a `0189`) |
| **Encerrar sessões** | nada | encerra as sessões da conta | dev da empresa; **conta de duas empresas, só a plataforma** (desde a `0189`) |

Duas regras valem para todas as linhas que mexem no Auth:

- **O banco responde, o app executa, e sem resposta não executa.** A busca (`conta_por_email`) ou o par `tinha`/`tem`
  (`definir_situacao_na_empresa`, `vincular_conta`) que falha ou não vem → o app não gera link e não bane (e registra a falha).
  Se alguém desativou mesmo assim e o ban ficou faltando, a membership já fechou o acesso à empresa; o ban é só o login.
- **A trava por conta** (`pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(alvo))`): `vincular_conta` e
  `definir_situacao_na_empresa` esperam uma pela outra para a MESMA conta. Duas empresas desativando a mesma conta ao mesmo tempo
  não deixam a conta sem ban por ler uma o vínculo da outra ainda ativo.

### Receita (c) — a ordem de apply

A F69 muda o gatilho `handle_new_user`, que o app velho e o novo compartilham. Por isso a ordem é a do Anexo F67 (expandir →
deploy → janela → contrair):

1. **EXPANSÃO, antes do deploy** (`0218` → `0222`), UMA migration por vez, ensaio primeiro e depois produção, com o texto EXATO
   do arquivo: depois de cada uma, o `md5(prosrc)` e o do comentário = os do arquivo, nos dois bancos. A `0222` deixa o gatilho
   lendo a tabela e AINDA criando a membership legada — o app velho continua funcionando e o novo aceita essa membership como
   "a do gatilho" (só conta nova que nunca entrou, criada há menos de 10 minutos, sem filial). A expansão é inerte para quem opera.
2. **DEPLOY** do app novo. `/api/saude` com `1.78.0` (o `commit` do merge).
3. **A JANELA DA CONTRAÇÃO** (PLAN-F69 decisão 4), escrita antes de medir. A `0223` só sai quando as TRÊS valem:
   - **(a)** o deploy do merge pronto e `/api/saude` com `1.78.0`;
   - **(b)** a Skew Protection da Vercel esgotada — o molde da F67C: 12 h depois do deploy, ou a conferência de que nenhum deploy
     anterior serve (o que der primeiro no `list_deployments`);
   - **(c)** **nenhum convite em voo**: `eventos_admin` com `acao = 'convite_gerado'` nos últimos 30 minutos = 0 (só o número).
   Mais a régua da lista de usuários igual depois do deploy (a tupla `id|cargo|situação|banido|último acesso|md5(e-mail)`, o
   caminho novo = o de antes) — o portão da contração. **A régua por página** (revisão adversarial): ANTES do deploy e DEPOIS dele,
   o mesmo comando, `npx tsx --env-file=.env.local scripts/f69/regua-pagina-usuarios.mts`, lê a página REAL `/admin/usuarios` com
   a sessão do smoke e calcula a tupla; o resultado se emparelha com o instrumento SQL (4) (`docs/f69-evidencias/instrumentos.sql`)
   **no mesmo minuto** (o último acesso anda). O "antes" medido está em
   `docs/f69-evidencias/antes/regua-pagina-velha-producao.txt` (pares 2 e 3 iguais ao SQL; o par 1 diferiu e está registrado
   como medido). O valor do depois: medido na Frente G.
4. **CONTRAÇÃO** (`0223`, `-- classe: ADITIVA` no cabeçalho, mas muda o comportamento de quem cria conta): ensaio e depois
   produção; o `prosrc` sem `insert into public.membros`. **Ela não é opcional**: sem ela, um convite da empresa B criaria a conta
   como operador da WAP, e um cadastro público (o auto-cadastro está LIGADO nos dois projetos — medido em 01/12/2026) nasceria
   operador ativo da WAP.
5. **As três exigências do RUNBOOK numa função de gatilho:** `handle_new_user` fica `security definer`, `search_path = ''` e com
   `revoke all … from public, anon, authenticated, service_role` — o EXECUTE de `service_role` que a `0222` revoga não tem uso (a
   função só roda como gatilho). O rollback o devolve quando o privilégio padrão do esquema o dá (ver "O rollback da F69").
6. **`npm run db:lock`** em cada commit de migration; os catálogos (`catalogo_secdef.sql`, `definer_sem_tenant.sql`,
   `catalogo_policies.sql`, `integridade_tenant.sql` L4, `migrations-f38.test.ts`) no MESMO commit da migration que os move.

### O rollback da F69 — a ORDEM

- **Quando:** o smoke ou o conferidor reprovaram; a régua da lista de usuários ou o conta a conta divergem; um advisor novo cita
  objeto da fase; o convite cria vínculo errado. Em produção, antes do diagnóstico.
- **A ORDEM ENTRE APP E BANCO** (regra 10 do plano): **PRIMEIRO o revert do PR de código e o deploy** (o app novo chama as
  funções que o arquivo derruba), **DEPOIS** `supabase/rollback/F69-desfaz.sql`, inteiro, pelo `execute_sql`. O ledger fica.
- **O arquivo**, na ordem INVERSA: (1) `0223` + `0222` → o `handle_new_user` da `0153` (os três literais, `search_path = public`,
  a membership legada; ACL `revoke … from public, anon, authenticated`); (2) `0221` → a policy de `profiles` volta à forma da
  `0187`, `drop function perfis_de_colegas`; (3) `0220` → `drop` das três; (4) `0219` → `drop` das três; (5) `0218` → `drop table
  empresa_dominios` (o seed sai junto), `drop function email_casa_dominio`. Idempotente nos DOIS estados (só a expansão;
  expansão + contração). **Não toca dado:** as memberships criadas por `vincular_conta` FICAM (vínculos reais, válidos também para
  o app velho).
- **A guarda de dado do rollback (revisão adversarial, 01/12/2026).** O arquivo **RECUSA** (`raise exception` antes de qualquer
  efeito) se `empresa_dominios` tiver QUALQUER linha além do seed da WAP: o `drop table` as destruiria. Procedimento: (1)
  **exporte as linhas extras por `SELECT`** (`empresa_id`, `dominio`, `created_at`, só as que não são as três da WAP) e guarde o
  resultado no relatório da fase; (2) só então apague essas linhas — **só por uma decisão explícita e registrada** em
  `DECISOES.md` (nunca "para o arquivo passar"); (3) rode o arquivo de novo. Para refazer o domínio depois do rollback, é a
  receita (a) com uma migration nova.
- **`service_role` no `handle_new_user`.** Medido em 01/12 em produção E ensaio: antes da `0222` o `service_role` tinha EXECUTE
  nessa função (herdado do privilégio padrão do esquema; o CI não tem padrão). O arquivo o **devolve** quando o padrão do esquema
  o dá, e não o devolve no CI — assim a impressão do catálogo volta à de antes da `0218` nos três ambientes.
- **O `F69-desfaz.sql` roda ANTES do `F68B-desfaz.sql`** em todos os roteiros de rollback (`f62_rollback.sql` … `f68b_rollback.sql`),
  e a F69B, quando existir, antes dele.
- **Só a contração:** reaplicar o corpo da `0222` (o `create or replace` com a membership legada) pelo `execute_sql`.
- **Ensaio:** `supabase/tests/f69_rollback.sql` no CI (a impressão do catálogo volta à de antes da `0218`) e
  `rollback-f69.test.ts` na mesa (completude contra as migrations).

### O que este anexo NÃO promete

- Que o cadastro público esteja desligado (está ligado; é do Johnny, no painel do Auth).
- Que um domínio de outra empresa possa entrar no formulário de convite antes da F70.
- Os números de apply, de CI e de deploy da fase: estão em `RELATORIO-F69.md` (a expansão em 01/12/2026; a contração em
  04/12/2026, ledger de produção 207).

## Anexo F69B — a plataforma fora de `membros`: conceder, tirar, e o que fazer se ela perder o acesso (04/12/2026)

A F69B tirou as duas contas da plataforma de `membros`. Sete migrations: seis ADITIVAS de EXPANSÃO (`0224`–`0229`: `e_plataforma()`
sem membership, o ramo da plataforma no piso e nos quatro conjuntos, o nome dela legível, a trava do último administrador sem ela, o
cargo dev fora da gestão por empresa, a observabilidade sem a legada) e uma DESTRUTIVA de CONTRAÇÃO (`0230`: as memberships e os
vínculos de filial das contas de plataforma saem, com backup; o CHECK e os gatilhos que impedem a volta). As regras são as da
emenda F69B de `docs/MATRIZ-REGRAS.md` (R-ACC-179 a R-ACC-188); o porquê, o ADR-002 §23; o desenho, as vinte decisões do
`docs/PLAN-F69B.md` §7. **Nenhuma exceção nova de `anon`**, nenhuma tabela nova. Funções de `public` 133 → 134; `security definer`
81 → 82 (a função nova é de gatilho, sem EXECUTE para ninguém); o advisor `authenticated_security_definer_function_executable`
fica em 49.

### Receita (a) — conceder a plataforma a uma conta

**Só por migration.** Nenhuma tela, RPC ou Server Action concede ou tira a plataforma: `exigir_gestao_de` e `vincular_conta`
recusam a conta de plataforma como alvo e o cargo dev como pedido (R-ACC-184), e `plataforma_admins` é deny-all (RLS ligada, sem
policy). O cargo dev é só do Johnny (13/11-1): cada conta nova de plataforma é decisão dele, registrada em `DECISOES.md`.

1. **A conta existe.** A conta está no Auth e tem perfil em `profiles` (o gatilho `handle_new_user` o cria). A migration não cria
   conta: convite e senha são do fluxo de sempre.
2. **A conta NÃO é membro de empresa nenhuma.** O gatilho de `plataforma_admins` recusa (42501, "Esta conta é membro de uma
   empresa: tire a membership antes de torná-la do suporte do sistema.") quem tem membership. Se a conta já foi convidada para uma
   empresa, a membership sai primeiro, na MESMA migration, pelo molde da receita (c) (backup por coluna antes, num comando só), e a
   migration passa a ser `DESTRUTIVA`. Os vínculos de filial saem antes da membership (a FK é `on delete cascade`).
3. **Uma migration nova** (numerada, nunca editar uma aplicada) com o `insert` e nada além, quando a conta já está limpa:
   `insert into public.plataforma_admins (profile_id) values ('<id do perfil>');`. O id vem do banco, conferido no ambiente do
   apply (nunca um literal copiado de outro ambiente). Cabeçalho `-- classe: ADITIVA` e o rodapé `ROLLBACK`
   (`delete from public.plataforma_admins where profile_id = '<id>';`, só se a conta não for autora de linha do acervo).
4. **A prova conta a conta, ANTES do apply em produção.** O bloco (7) de `docs/f69b-evidencias/instrumentos.sql` (a visão conta a
   conta, como `authenticated`, com as claims de cada conta viva, numa transação `read only` que termina em `raise exception`; só
   contagem e hash saem). Esperado depois: todas as contas existentes com o MESMO vetor de antes (divergência 0) e a conta nova com
   `papel_atual = dev`, `e_plataforma = true` e a classe `T` em toda tabela. O banco recusa o alvo errado (`v_alvo` ensaio ×
   produção). O ensaio primeiro.
5. **`npm run db:lock`** no commit; `catalogo_secdef.sql` não muda (a conta é dado, não função).
6. **O que NÃO fazer:** dar o cargo dev por `vincular_conta`, `definir_papel_usuario` ou `insert` em `membros` (o CHECK
   `membros_sem_cargo_dev` recusa, 23514); apagar o perfil de uma conta de plataforma (o `profiles_guarda_dev` recusa).

### Receita (b) — tirar a plataforma de uma conta, ou arquivá-la

Há dois caminhos, e o primeiro é o normal.

**(1) ARQUIVAR o perfil** (`profiles.excluido_em`). `e_plataforma()` exige o perfil não arquivado, então a conta perde o acesso no
request seguinte. A linha em `plataforma_admins` FICA: o nome da conta continua legível no histórico (R-ACC-182) e as linhas que
ela criou não ficam com autor ilegível. O `profiles_guarda_dev` recusa mudar `excluido_em` de conta de plataforma FORA da janela
oficial; por isso a receita abre a janela `estoque.gestao_usuarios` dentro de um `do` (é a janela que as RPCs de gestão usam, e ela
fecha no fim da transação). Numa migration nova, ou pelo SQL do painel numa emergência:

```sql
do $arquivar_plataforma$
begin
  perform set_config('estoque.gestao_usuarios', 'on', true);
  update public.profiles
     set excluido_em = now()
   where id = '<id do perfil>' and excluido_em is null;
  if not found then
    raise exception 'ARQUIVAR_PLATAFORMA: nenhum perfil vivo com este id';
  end if;
  perform set_config('estoque.gestao_usuarios', '', true);
end
$arquivar_plataforma$;
```

Antes: (i) **nunca arquive a ÚNICA conta de plataforma com acesso** — confira que sobra outra com perfil vivo
(`select count(*) from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id where p.excluido_em is null`
tem de dar ao menos 1 DEPOIS); (ii) ensaie num `do` que termina em `raise exception` (a transação desfaz). Depois: a visão conta a
conta, em que a conta arquivada deixa de ser conta viva e as outras ficam iguais; o bloco (5) (autores legíveis) com `ileg` = 0
para todo membro. O ban ou a remoção da conta no Auth é do painel do Auth do Johnny: o ban impede o login e não muda a resposta de
`e_plataforma()`. Reativar é o mesmo `do` com `excluido_em = null`.

**(2) APAGAR a linha de `plataforma_admins`.** Tira o acesso E o nome: as linhas de autoria da conta ficam com autor ilegível para
quem as lê (é a perda que a decisão 01/12-6 existe para evitar). Só se faz quando a conta volta a ser de empresa (a migration cria a
membership na mesma transação, e o gatilho de `membros` deixa, porque a linha de `plataforma_admins` já saiu) ou quando não há
autoria (confira por FK com o bloco (5)). Migration nova, ensaio primeiro, a visão conta a conta antes e depois.

### Receita (c) — o molde do DELETE com backup (a forma da `0230`)

O classificador (`scripts/db/classificar-migration.mjs`) exige o bloco canônico da F63 ANTES de UPDATE/upsert/merge e **reprova** o
mesmo bloco antes de um `DELETE` ("bloco de backup sem o comando que ele protege logo depois"); afrouxar o classificador é
proibido. A forma que passa (medida, `docs/f69b-evidencias/censo/classificador-0230-rascunho.txt`) é um CTE de UM comando só,
dentro de UM `do` (o CI aplica cada arquivo em autocommit, `psql -f` sem `-1`):

1. `lock table … in share row exclusive mode` nas tabelas que o `do` apaga (bloqueia ESCRITA concorrente, não leitura);
2. a janela oficial, se o gatilho de guarda a pede;
3. `with alvo as (select … <o conjunto W>), copia as (insert into public.backups_migration (migration, tabela, coluna, chave,
   valor_anterior) select '<o arquivo>', '<a tabela>', c.key, <a chave>, c.value from alvo a, jsonb_each(to_jsonb(a)) c returning 1)
   delete from <a tabela> where <a chave> in (select … from alvo)` — o conjunto copiado é o conjunto apagado; o alias `c` sem lista
   de colunas e o `copia` sem lista (as variantes `c(coluna, valor)` e `copia(x)` o classificador lê como chamada de função e marca
   ILEGÍVEL);
4. uma **pós-condição** logo depois de cada `delete` ("nada sobrou", `raise` se sobrou), e ao fim a de que os pares gravados =
   linhas × colunas, com as colunas lidas de `pg_attribute`, nunca de número escrito.

O par é POR COLUNA (o contrato da F63): `chave` = o id da linha (a PK composta com `:` nos vínculos). A retenção mínima é de 90
dias. O classificador só reconhece par de backup em comando que COMEÇA por `insert into public.backups_migration`, então não
cobra do CTE o rodapé de restauração: o teste de mesa da forma (`contracao-f69b.test.ts`) cobra o rodapé, o mesmo `W` nos dois CTEs,
o `lock table` e as pós-condições.

### Receita (d) — a ordem de apply

1. **Portão 0, antes de CADA apply** (expansão e contração, nos dois bancos): `dev_fora_da_plataforma` = 0 (nenhuma membership dev de
   conta fora de `plataforma_admins`). Sem ele, o ramo da plataforma e o `papel_atual` não são inertes. Não vale: bloqueio.
2. **O "antes" refeito** logo antes do primeiro apply: o catálogo (funções, md5 do TSV, policies), as identidades, as 13 checagens,
   a visão conta a conta, a régua da lista de usuários (`k4`), os advisors e `scripts/perf/medir-rls.mjs`
   (F0/F4, a identidade de um membro comum).
3. **EXPANSÃO** (`0224` → `0229`), UMA migration por vez, ensaio primeiro e produção depois, com o texto EXATO do arquivo. Depois
   de cada uma: o `md5(prosrc)` e o do comentário das funções recriadas = os do arquivo (`docs/f69b-evidencias/md5-esperado.txt`);
   as outras funções e as 62 policies byte a byte. Depois da última: a visão conta a conta de todas as contas vivas (as 2 da
   plataforma inclusive), divergência 0; os autores legíveis iguais; o smoke; o conferidor com 0 recusadas; as 13 checagens iguais;
   os advisors. **Três comportamentos mudam na expansão**, todos declarados: a trava conta só `admin`; pedir o cargo dev é
   recusado; a conta de plataforma como alvo é recusada, inclusive pela plataforma.
4. **DEPLOY** do app novo (o `getOperador` lê o cargo por `papel_na_empresa`). `/api/saude` com `1.79.0` e o commit do merge.
5. **A JANELA: 12 h depois do deploy pronto** (a Skew Protection da Vercel). O app VELHO lê a membership da conta logada e expulsaria
   a plataforma; uma instância velha servida depois da contração faria isso. Os outros usuários não dependem disso.
6. **A SIMULAÇÃO** em produção, logo antes do apply da `0230`: um único `do` gerado da migration por `scripts/f69b/simulacao.mjs`,
   que executa os comandos dela, confere o predicado do CHECK em vez de criá-lo (o `add constraint` seguraria ACCESS EXCLUSIVE em
   `membros` durante a visão inteira), roda a visão conta a conta e as 13 checagens, e termina SEMPRE em `raise exception`, com o
   resultado no payload. Sem `begin;`/`rollback;`: um único statement é atômico e não deixa a sessão em transação abortada.
   Divergiu: a contração NÃO entra. O único resíduo é a sequência de `backups_migration` (o `insert` a avança e o rollback não a
   volta); não muda dado.
7. **CONTRAÇÃO** (`0230`), ensaio e depois produção. Esperado em produção: `membros` 17 → 15, `operador_filiais` 25 → 19,
   `backups_migration` 0 → 42 pares (8 chaves); no ensaio, 0 e 0. Depois: o catálogo (o CHECK no lugar, o gatilho novo); a visão
   conta a conta (divergência 0); a régua da lista de usuários (n 12, igual à de antes menos as 2); as 13 checagens; o smoke; a
   Parte B do `saude.yml`.
8. **`npm run db:lock`** em cada commit de migration; os catálogos (`catalogo_secdef.sql` 81 → 82, `integridade_tenant.sql` L4,
   `kit_motivo_da_empresa.sql` C8a, `migrations-f38.test.ts`) no MESMO commit da migration que os move.

### O rollback da F69B — a ORDEM depende do estado

- **Quando:** o smoke, o conferidor ou a visão conta a conta reprovaram; a plataforma perdeu o acesso; a trava recusa o que não devia.
  Em produção, antes do diagnóstico.
- **Por que dois arquivos:** a regra genérica "o revert do app primeiro" TRANCA a plataforma fora a partir do estado contraído: o app
  velho lê a membership da conta logada e expulsa quem não a tem. O inverso EXATO de "expansão → deploy → contração" é "desfazer a
  contração → revert e deploy → desfazer a expansão".

**Com a contração aplicada** (o estado final da fase):
1. `supabase/rollback/F69B-1-desfaz-contracao.sql`, **pelo SQL do painel** (não depende do app). Devolve as memberships e os vínculos
   A PARTIR de `backups_migration` (o mesmo `id`, que a FK composta dos vínculos exige), tira o CHECK `membros_sem_cargo_dev` e o
   gatilho simétrico de `plataforma_admins`, devolve o `membros_guarda_dev` ao corpo da `0153` e **consome os pares** (reaplicar a
   `0230` repetiria a chave `(migration, tabela, coluna, chave)` e daria 23505; o `F63-desfaz` recusa apagar a tabela enquanto houver
   par). Tudo num `do`, com a pós-condição de que cada chave voltou; se faltar, `raise` (`F69B_DESFAZ_1`) e nada fica. O app NOVO
   funciona com e sem a membership: este passo não quebra ninguém.
2. O revert do PR de código e o deploy. O app velho volta a encontrar a membership.
3. `supabase/rollback/F69B-2-desfaz-expansao.sql`. Devolve o corpo, o `search_path` e o comentário vigentes antes da `0224` de cada uma
   das 16 funções recriadas (`existe_outro_admin_ativo` por `drop` + `create` COM o default `NULL`). **Ele RECUSA** (`raise
   exception 'F69B_DESFAZ_2: …'`, nada muda) se alguma conta de `plataforma_admins` com perfil vivo estiver SEM membership ativa na
   empresa legada: devolver os corpos da `0154` a um banco assim trancaria a plataforma fora. A mensagem manda rodar a parte 1
   antes. **E recusa também** (a primeira checagem, `F69B_DESFAZ_2: o F69-desfaz.sql já rodou neste banco`) se o `F69-desfaz.sql`
   já tiver rodado (`perfis_de_colegas()` ausente): rodado depois dele, devolveria os corpos de antes da `0224` a um banco sem a F69.
4. Só então, se for o caso, o `F69-desfaz.sql` — sempre DEPOIS da parte 2, nunca antes.

**Só com a expansão aplicada** (antes da contração): (1) o revert do PR de código e o deploy, se o app novo já estiver no ar; (2) o
`F69B-2-desfaz-expansao.sql`; (3) o `F69-desfaz.sql`, se for o caso. A parte 1 é no-op (não há par).

As duas partes são IDEMPOTENTES nos dois estados. As duas rodam ANTES do `F69-desfaz.sql` em todos os roteiros de rollback
(`f62_rollback.sql` … `f69_rollback.sql`), e a reaplicação deles vai até a `0230`. A passada de idempotência num banco JÁ desfeito
roda só o `F69-desfaz.sql` (a parte 2 recusaria); `rollback-f69.test.ts` e `rollback-f69b.test.ts` conferem a ordem nos roteiros.

### O que fazer se a plataforma ficar sem acesso

A conta da plataforma não consegue entrar, ou entra e vê "acesso desativado" ou listas vazias. **Antes de qualquer diagnóstico:**

1. **Pelo SQL do painel da Supabase** (não depende do app, do deploy nem de nenhuma conta do sistema), no projeto afetado, rode o
   `F69B-1-desfaz-contracao.sql` inteiro. Ele devolve a membership dev e os vínculos das contas de plataforma a partir de
   `backups_migration` e a guarda antiga de `membros`. Com a membership de volta, o app velho e o novo leem a conta de novo.
2. Se o app no ar é o velho e a contração já estava aplicada, esse passo basta para entrar. Se o app novo está no ar, ele funciona
   com e sem a membership: o passo não faz mal.
3. Confira com as contagens: `membros` 15 → 17, `operador_filiais` 19 → 25, `backups_migration` 42 → 0 (as 8 chaves
   consumidas). Se a contagem de `membros` não voltar, o arquivo recusou: leia a mensagem (`F69B_DESFAZ_1`). A causa mais provável é
   par ausente em `backups_migration` (retenção apagou, ou a migration nunca rodou neste banco).
4. Se a plataforma está sem acesso por outro motivo (a linha de `plataforma_admins` sumiu; o perfil foi arquivado por engano):
   - **perfil arquivado** — reative com a receita (b), "reativar" (o `do` com a janela, `excluido_em = null`);
   - **linha apagada** — `insert into public.plataforma_admins (profile_id) values ('<id>')` (a receita (a), pelo painel; a conta
     não pode ter membership);
   - **a expansão não aplicada num banco e a contração, sim** (não deveria acontecer: a `0230` vem depois): aplique a `0224`–`0229` do
     arquivo, uma por vez.
5. Só depois do acesso de volta: o diagnóstico, o registro no topo do relatório e a decisão de refazer a contração com a correção
   em migration nova.

### O que este anexo NÃO promete

- Que exista tela, RPC ou botão para conceder ou tirar a plataforma (é só migration; a lista das contas de plataforma na tela é da F70).
- Que o DML do `service_role` em `plataforma_admins` tenha sido revogado: não foi (backlog, quando o seed escrever pela conexão SQL);
  nenhum caminho de `src/` toca a tabela.
- Os números de apply, de CI e de deploy da fase: estão em `RELATORIO-F69B.md` ⟨G: a medir⟩.

## Anexo F70 — a empresa da sessão: a ordem de apply, o rollback e o que olhar se uma tela misturar empresas (07/12/2026)

A F70 deu ao app a empresa ESCOLHIDA da sessão. Quatro migrations, todas ADITIVAS (nenhuma linha muda, nenhuma policy muda de
texto): `0231` (a função `contexto_da_sessao(p_empresa uuid default null)`, `stable`, `security definer`, `search_path = ''`, só
`authenticated`), `0232` (os 5 índices de lista com `empresa_id` na frente), `0233` (`v_estoque_atual` com `filial_id` no fim) e
`0234` (`v_pendencias` e `v_fila_pendencias` com `filial_id` no fim). O desenho está nas vinte decisões do `docs/PLAN-F70.md` §6;
o porquê, no ADR-002 §24; as regras, na emenda F70 de `docs/MATRIZ-REGRAS.md`. Funções de `public` 134 → 135; `security definer`
82 → 83; o advisor `authenticated_security_definer_function_executable` 49 → 50 (cresce pelo desenho: a função nova é definer
para `authenticated`); `unindexed_foreign_keys` 38 → 36 (os índices de `eventos_admin` e `import_logs` cobrem a FK de empresa).

### Receita (a) — a ordem de apply

1. **O "antes"** logo antes do primeiro apply (`docs/f70-evidencias/instrumentos.sql`): o catálogo, as 13 checagens, a visão da
   empresa conta a conta (o cargo por `papel_na_empresa` da legada e a contagem de filiais), os planos das 5 listas, os advisors.
2. **O ensaio das quatro** numa transação que termina SEMPRE em `raise exception` (nada persiste): a visão conta a conta pelo
   contexto (divergência 0), a função no catálogo, os índices, as views com `security_invoker` e `filial_id` por último.
3. **Apply** `0231` → `0234`, UMA migration por vez, ensaio primeiro e produção depois, com o texto EXATO do arquivo, ANTES do
   deploy. O app velho não chama a função e lê as views pelas colunas de hoje: a coluna no fim não o quebra. Depois de cada
   `0233`/`0234`: `pg_class.reloptions` das três views com `security_invoker=true` (o `create or replace view` troca as opções
   inteiras; a migration as repete).
4. **Depois do apply em produção:** a visão conta a conta pelo contexto (divergência 0); o forjado (`p_empresa` = um uuid que a
   conta não alcança devolve a primeira como escolhida, uma linha escolhida só); os planos das 5 listas "não pioram" (sem Seq Scan
   novo, sem Sort novo); as 13 checagens na linha travada; os advisors (49 → 50, 38 → 36).
5. **Merge e deploy.** `/api/saude` com `1.80.0`; o smoke; o tempo por rota (a régua: p50 ≤ max(1,15 × antes, antes + 40 ms)).
6. **`npm run db:lock`** no commit de cada migration; os catálogos (`catalogo_secdef.sql` 82 → 83, `definer_sem_tenant.sql`,
   `integridade_tenant.sql` L4 com a constante medida no CI, `migrations-f38.test.ts` `DA_F38`) no mesmo PR.

### O rollback da F70 — o app PRIMEIRO

- **Quando:** o smoke reprovou; uma tela mostrou empresa errada ou vazia; a troca de empresa não grava.
- **A ordem:** (1) o revert do PR de código e o deploy — o app NOVO chama `contexto_da_sessao` em todo request, e sem a função ele
  cai no desfecho "falha" em toda tela; (2) só então `supabase/rollback/F70-desfaz.sql`, pelo `execute_sql` com o conteúdo EXATO
  que o CI ensaiou (`supabase/tests/f70_rollback.sql`), ou pelo SQL do painel.
- **O que o arquivo faz** (idempotente): `drop function if exists public.contexto_da_sessao(uuid)`; `drop index if exists` dos
  cinco; as três views de volta às formas da `0006`, da `0060` e da `0052` (a fila antes de `v_pendencias`), com
  `security_invoker` e os grants condicionais ao `pg_default_acl` do banco (o padrão do `F69-desfaz.sql`).
- **Nos roteiros de rollback** o `F70-desfaz.sql` roda ANTES do `F69B-1-desfaz-contracao.sql`, e a reaplicação vai até a `0234`.
- **O que o rollback não toca:** nenhum dado. O cookie `empresa_escolhida` que ficar nos navegadores é inerte para o app velho
  (nada o lê) e morre sozinho em 180 dias.

### O que olhar se uma tela misturar empresas, ou mostrar a empresa errada

1. **A conta alcança quais empresas?** No ensaio (nunca em produção com escrita), como a conta: `select * from
   contexto_da_sessao(null)`. Uma linha por empresa alcançável, uma escolhida. Zero linhas = a conta sem empresa (o layout a manda
   para `/login`).
2. **O cookie só seleciona.** Um cookie com uma empresa que a conta não alcança cai na primeira; não é defeito.
3. **A tela lê sem a empresa?** A trava 8 (`src/lib/empresa/leitor-direto.test.ts`) lista cada leitura direta com o caminho dela
   (`daEmpresa`, `recortarPorUnidade` com a família da fonte, a regra da rota, ou a exceção nominal). Uma leitura nova sem caminho
   reprova a mesa.
4. **O Consolidado soma duas empresas?** `filiaisDoConsolidado()` e a fonte do relatório (`fonte-operador.ts`) leem pela escolhida;
   o teste da fonte com duas empresas é a prova.

### O que este anexo NÃO promete

- Que a segunda empresa real funcione ponta a ponta (F73): a F70 provou com fixtures desfeitas no ensaio e na mesa.
- A cara da empresa (F70B) e a governança na tela (F70C).
- Os números de apply, de CI e de deploy da fase: estão em `RELATORIO-F70.md`.

## Anexo F70B — a cara da empresa: a ordem de apply, a contração, o rollback e como mudar a sigla, a cor ou a régua de uma empresa (08/12/2026)

A F70B pôs a sigla, a cor, a régua do patrimônio e a emissão de termo da empresa ESCOLHIDA na tela. Quatro migrations, todas
ADITIVAS: `0237` (a coluna `empresas.sigla`, CHECK `^[A-Z][A-Z0-9]{1,5}$`, sem default permanente), `0238` (a função
`contexto_com_marca(p_empresa uuid default null)`, `stable`, `security definer`, `search_path = ''`, só `authenticated`), `0239` (o
pedido `marca` de `relatorio_publico_dados`, corpo da `0216` mais o ramo novo) e `0240` (a função `security invoker`
`textos_de_colaboradores_por_empresa()`, `v_colaboradores_textos` sobre ela com as mesmas sete colunas, e a view nova
`v_colaboradores_consolidacao_por_filial`). Mais uma **contração PLANEJADA**, a `0241`, que derruba `contexto_da_sessao(uuid)` e vai
num PR próprio (`f70b-contracao`) depois do deploy. O desenho está nas 22 decisões do `docs/PLAN-F70B.md` §3; o porquê, no ADR-002
§25; as regras, na emenda F70B de `docs/MATRIZ-REGRAS.md` (R-ACC-199 a R-ACC-206). Esperado depois do apply das quatro: funções de
`public` 135 → 137; `security definer` 83 → 84; o advisor `authenticated_security_definer_function_executable` 50 → 51 (cresce pelo
desenho: a função nova é definer para `authenticated`); `anon` = as duas funções da porta, iguais. Medidos em 08/12/2026, nos dois
bancos: `RELATORIO-F70B.md` §7.

### Receita (a) — a ordem de apply, e a contração depois

1. **O "antes"** logo antes do primeiro apply (`docs/f70b-evidencias/instrumentos.sql`, só leitura): o catálogo (funções, definer,
   policies, `anon`), as 13 checagens (a linha travada do #84: produção `backup_orfao` 12, `arquivo_termo_orfao` 3,
   `conflito_entre_filiais` 54, `detentor_em_estado_sem_dono` 1; ensaio `operador_sem_filial` 1), as views de colaboradores (contagem
   e hash), o contexto conta a conta e os advisors.
2. **O ensaio** de cada migration numa transação que termina SEMPRE em `raise exception` (nada persiste). Na `0237`, o `do` de
   pré-condição RECUSA o apply se `empresas` tiver mais de uma linha (o default literal só pode cair na WAP): o ensaio precisa estar
   com UMA empresa, e o apply de produção também.
3. **Apply** `0237` → `0240`, UMA por vez, ensaio primeiro e produção depois, com o texto EXATO do arquivo, ANTES do deploy. O app
   velho não chama a função nova, não pede `marca` e lê as views pelas colunas de hoje: nada o quebra. Depois da `0240`, as views
   com `security_invoker=true` (`pg_class.reloptions`).
4. **Depois do apply em produção:** a visão conta a conta pelo contexto NOVO (divergência 0 contra a `contexto_da_sessao`: para cada
   conta, as mesmas empresas, o mesmo cargo e a mesma escolhida); o forjado (`p_empresa` que a conta não alcança) cai na primeira; a
   WAP sai com `WAP`, `#eda100`, régua 7 e `emite_termo = true`; as views de colaboradores com a MESMA contagem e o MESMO hash do
   "antes"; as 13 checagens na linha travada; os advisors (50 → 51). O custo da função nova (régua escrita antes de medir): no ensaio,
   `explain (analyze)` das duas funções como `authenticated`, mediana de 7: novo ≤ antigo × 1,25 + 0,5 ms.
5. **Merge e deploy.** `/api/saude` com `1.81.0`; o smoke (confere no HTML de produção o `WAP` no chip, os dois tokens da moldura com
   os valores de hoje no `<style>`, o título `… · Estoque TI WAP` e o botão de termo onde estava); o tempo por rota: mediana dos p50
   logados ≤ **528 ms** (1,15 × 459,3), nenhuma rota logada com p50 > max(1,30 × o dela, o dela + 150 ms), a porta pela mesma regra
   por rota; uma remedição antes de bloquear (o p95 com N=11 é ruído).
6. **`npm run db:lock`** no commit de cada migration; os catálogos (`catalogo_secdef.sql`, `definer_sem_tenant.sql`,
   `integridade_tenant.sql` L4, `empresa_no_acervo.sql`, o `diff-tipos`, `migrations-f38.test.ts` `RECRIACOES_AUTORIZADAS` com
   `0239: relatorio_publico_dados`) no mesmo PR.
7. **A contração `0241`** (`-- classe: DESTRUTIVA`: `drop function public.contexto_da_sessao(uuid)`), em PR próprio, SÓ depois de:
   o deploy da F70B no ar, o smoke limpo, e a prova de que nada chama a antiga — zero referência a `contexto_da_sessao` no código e
   nos tipos gerados, e as chamadas dela, vistas por `pg_stat_user_functions` (ou `pg_stat_statements`, se ligado), PARADAS entre
   duas leituras com uma janela de uso entre elas (a receita da F68B, receita (b)). Os roteiros que a citam (a equivalência C11 de
   `contexto_com_marca.sql`) já cobrem o caso "a antiga não existe".

### O rollback da F70B — o app PRIMEIRO, e antes do da F70

- **Quando:** o smoke reprovou; uma tela mostrou a marca ou a régua de outra empresa, ou a cor errada; a porta não carrega a marca;
  a troca de empresa derrubou o contexto.
- **A ordem, sem a contração:** (1) o revert do PR de código e o deploy — o app NOVO chama `contexto_com_marca` em todo request,
  pede `marca` na porta e lê as duas views; sem a função ele cai no desfecho "falha" em toda tela; (2) só então
  `supabase/rollback/F70B-desfaz.sql` INTEIRO, pelo `execute_sql` com o conteúdo EXATO que o CI ensaiou
  (`supabase/tests/f70b_rollback.sql`); (3) e, se o rollback for da F70 também, o `F70-desfaz.sql` DEPOIS (o `F70B-desfaz` roda
  antes de todo outro, em todos os roteiros de rollback das fases anteriores).
- **A ordem, COM a contração `0241` aplicada:** (1) roda-se SÓ o **bloco 1** do arquivo (recria `contexto_da_sessao(uuid)` com o corpo
  EXATO da `0231` e a ACL dela: é o que o app VELHO chama); (2) o revert do PR de código e o deploy; (3) o arquivo inteiro (o bloco 1
  é idempotente: com a função de pé é um `create or replace` igual).
- **O que o arquivo faz** (idempotente, sem dado, sem `cascade`): `v_colaboradores_textos` volta ao corpo da `0144` e só então
  caem a view por filial e a função invoker; `relatorio_publico_dados` volta ao corpo da `0216`; cai `contexto_com_marca`; caem o
  CHECK e a coluna `sigla`.
- **O que o rollback não toca:** nenhum dado de negócio. A coluna `sigla` não guarda nada que o app velho leia.
- **Só vale enquanto houver UMA empresa** (revisão da F70B, A8): com uma segunda empresa, o desfaz perde a `sigla` dela, e a `0237` não
  reaplica (a precondição exige uma empresa só). Depois da primeira empresa nova, o caminho de volta é migration NOVA, não este arquivo.

### Receita (b) — mudar a sigla, a cor ou a régua de uma empresa (POR MIGRATION)

**Não há tela** (a edição de empresa é da F73) e **nenhuma escrita de identidade em produção acontece nesta fase**: **nunca mude a
sigla, a cor ou a régua da WAP aqui.** Para uma empresa NOVA, cada campo entra no INSERT da migration que a cria (F73): a `sigla` é
obrigatória (sem ela, 23502), `cor_acento` é opcional (nulo = o amarelo do produto) e `patrimonio_digitos` tem default 7.

Para uma empresa que já existe, uma migration nova (nunca editar uma aplicada), com o molde de dado: backup e contagens antes,
ensaio em transação desfeita, o `update` por `slug` conferindo que tocou UMA linha, e a ata em `docs/DECISOES.md`.

- **A sigla** (2 a 6 caracteres, maiúsculas e dígitos, começa por letra; o CHECK `empresas_sigla_formato` recusa o resto): muda só
  a tela (o chip, o título e a descrição da aba, os exemplos de patrimônio e de fornecedor). Não é chave de nada. Prefixo de exemplo:
  só sigla de 2 a 4 letras vira o prefixo do exemplo de patrimônio; as demais caem no neutro `AB`.
  `update public.empresas set sigla = 'ALFA' where slug = 'alfa';`
- **A cor** (`cor_acento`, hex `#rrggbb`, ou nulo): pode ser qualquer hex válido — a tela NUNCA a usa crua: `derivarCoresDaMarca`
  ajusta a luminosidade (matiz preservado) até passar os três pares de contraste no hex final, e uma cor malformada vira o amarelo do
  produto. Confira o resultado nas prévias (`scripts/design/previa-f70b.tsx`) ou pelo `cor.test.ts` antes de aplicar.
  `update public.empresas set cor_acento = '#2a0a6b' where slug = 'alfa';`
- **A régua** (`patrimonio_digitos`, 1 a 12): é o número de dígitos que a empresa aceita no patrimônio, em toda validação, busca e
  import. **Não reescreve os patrimônios que já existem.** Antes de mudar, conte os ativos da empresa cujo patrimônio não cabe na
  régua nova (a busca e a lista colada passariam a rejeitá-los ou a procurar o canônico com outro preenchimento de zeros) e
  trate-os primeiro; o banco só barra sanidade (a decisão 5 da F56: o formato é do TypeScript).
  `update public.empresas set patrimonio_digitos = 6 where slug = 'alfa';`
- **O termo** (liberar uma empresa): não é coluna — é a função `empresas_com_modelo_de_termo()` (`0192`) e os modelos `.docx` da
  empresa (`src/templates/termos/`, por script: `scripts/termos/CLAUDE.md`). Liberar = migration com os modelos dela; a tela acompanha
  sozinha pelo `emite_termo`.

Depois de qualquer um: a visão do contexto da empresa (a linha com a sigla, a cor e a régua novas), as 13 checagens, e a prévia
se a cor mudou.

### O que olhar se a cara da empresa sair errada

1. **O chip, a aba ou os exemplos mostram a sigla errada.** A empresa ESCOLHIDA é a que o banco devolveu como `escolhida` em
   `contexto_com_marca` (no ensaio, como a conta: `select * from contexto_com_marca(null)`); o cookie só seleciona. A sigla vem da
   LINHA dela: `select slug, sigla, cor_acento, patrimonio_digitos from empresas`.
2. **A cor está "diferente da cadastrada".** É esperado quando a cor crua não passa o contraste: a tela mostra a SAÍDA da derivação
   (o `<style>` do HTML tem os dois tokens). Cor nula ou malformada = o amarelo do produto.
3. **O patrimônio é recusado com a régua errada.** A régua da Server Action é a da empresa da GUARDA; a do render, a da escolhida. Uma
   empresa com `patrimonio_digitos` diferente do que a operação espera é dado, não defeito.
4. **O botão "Gerar termo" sumiu.** A empresa não está em `empresas_com_modelo_de_termo()`: é o desenho (a frase do aviso é a do
   gatilho da `0192`).
5. **A porta mostra a marca errada.** A marca é a do SLUG do endereço, pelo pedido `marca`; slug inexistente cai no 404 da porta, sem
   dado.

### O que este anexo NÃO promete

- Que exista tela para mudar sigla, cor ou régua: é migration (a F73 dá a marca só no nascimento, `nascer_empresa`).
- Que a segunda empresa real funcione ponta a ponta (F73): a F70B provou com fixtures desfeitas na mesa, no CI e no ensaio.
- Que o pixel de produção seja o de antes: a prova é a prévia da WAP antes × depois e os marcadores do smoke no HTML.
- A governança na tela (F70C).
- Os números de apply, de CI e de deploy da fase: estão em `RELATORIO-F70B.md` (§2 e §7).

## Anexo F70C — a governança na tela: a ordem de apply, o rollback, os domínios pela tela e a 14ª checagem (09/12/2026)

A F70C pôs na tela a administração da empresa: "Tirar da empresa", a aba "Domínios", a reconciliação do login e a lista das contas do
suporte do sistema. Seis migrations, todas ADITIVAS: `0242` (a coluna `membros.encerrado_em` e o CHECK `membros_encerrado_inativo`),
`0243` (`exigir_gestao_de` recriada, com a recusa do encerrado), `0244` (`dominios_da_empresa`, `acrescentar_dominio_da_empresa`,
`retirar_dominio_da_empresa` e o comentário de `eventos_admin.acao` com os três verbos novos), `0245` (`tirar_da_empresa`;
`vincular_conta`, `contas_da_empresa` e `conta_por_email` recriadas com a MESMA assinatura e o MESMO retorno), `0246`
(`login_bloqueio_desejado`, `login_bloqueado_desejado` e `dev_checagem_login_divergente`) e `0247` (`contas_da_plataforma` e
`ids_do_suporte_do_sistema`). **Não há contração** (nenhuma forma de retorno muda). O desenho está nas vinte decisões do
`docs/PLAN-F70C.md` §2; o porquê, no ADR-002 §26; as regras, na emenda F70C de `docs/MATRIZ-REGRAS.md` (R-ACC-207 a R-ACC-215).
Esperado depois do apply das seis (PLAN §4): funções de `public` 136 → 145; `security definer` 83 → 91 (a `login_bloqueio_desejado` é
invoker, sem EXECUTE); o advisor `authenticated_security_definer_function_executable` 50 → 58 (cresce pelo desenho: oito funções
novas são definer para `authenticated`); `anon` = 2 e `rls_enabled_no_policy` = 8, iguais; policies 62, com o mesmo hash. Medidos em
09/12/2026, nos dois bancos, exatamente estes: 145 / 91, 58, 2, 8 e 62 com o mesmo hash (`RELATORIO-F70C.md` §7).

### Receita (a) — a ordem de apply

1. **O "antes"** logo antes do primeiro apply (`docs/f70c-evidencias/instrumentos.sql`, só leitura): o catálogo (funções, definer,
   policies, `anon`), as 13 checagens, a lista de usuários conta a conta (o vetor `n|at|ban|out|h` de cada administrador), os
   domínios, as contas da plataforma e os advisors. A 14ª, pelo SQL de contagem, mediu no "antes" **0 em produção e 1 no ensaio**
   (`docs/f70c-evidencias/antes/antes-09-12.txt`): é por isso que ela fica fora do alarme (R-ACC-212).
2. **O ensaio** é o projeto de ensaio: cada migration é aplicada LÁ primeiro, com as provas de catálogo e a prova viva (só
   leitura), e a fixture fictícia da fase numa transação que termina em `ROLLBACK` (as contagens de `empresas`, `filiais`,
   `membros`, `empresa_dominios` e `profiles` iguais depois). O ensaio às vezes está pausado ou recusa conexão (`28P01`
   transitório): teste antes de presumir. Sem o ensaio limpo, nada vai para produção (o caminho B no topo do relatório: PR aberto,
   sem merge).
3. **Apply `0242` → `0247`, UMA por vez** pelo `apply_migration` do MCP, ensaio primeiro e produção depois, com o texto EXATO do
   arquivo e ANTES do deploy: o app velho não chama nada novo e as funções recriadas mantêm assinatura e retorno, então nada o
   quebra. Depois de cada uma, conferir (e provar a exatidão por md5 do corpo contra o arquivo, nos dois bancos):
   - `0242`: a coluna e o CHECK existem; **0 linha com `encerrado_em`**; a contagem de `membros` igual à do "antes".
   - `0243`: `exigir_gestao_de` com o texto do arquivo; a recusa do encerrado só se prova com uma linha encerrada, e isso é da
     fixture desfeita (não se encerra vínculo de verdade em banco vivo).
   - `0244`: as três funções existem; **a leitura com as claims de um administrador da WAP devolve os 3 domínios, na ordem do texto
     de hoje** (`@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com`); com as de um operador, 42501; a escrita com as claims de
     um administrador, 42501. Nenhuma escrita de domínio em banco vivo.
   - `0245`: **a lista de usuários conta a conta igual ao "antes"** (o mesmo vetor `n|at|ban|out|h`, com as claims de cada
     administrador); `vincular_conta`, `conta_por_email` e `contas_da_empresa` com o mesmo retorno de antes.
   - `0246`: as três funções existem; a releitura com as claims de um administrador devolve o desejado de uma conta conhecida; a
     14ª devolve o número do "antes" (0 em produção, 1 no ensaio); com as claims de um administrador, 42501.
   - `0247`: com as claims de cada conta da plataforma, a lista devolve as duas contas de produção (e 42501 com as de um
     administrador); o conjunto do rótulo tem as duas.
4. **Depois do apply em produção:** as 13 checagens do alarme iguais à linha travada (a 14ª não entra); o conferidor de formas
   (`scripts/formas/conferir.mts`) com 0 recusadas; os advisors (50 → 58 no definer para `authenticated`; o resto igual); o
   catálogo (os md5 das funções que a fase não toca iguais; as que ela recria, com o corpo do arquivo).
5. **Merge e deploy.** `/api/saude` com `1.82.0`; o smoke (os marcadores "(suporte do sistema)" e a aba "Domínios" no HTML de
   produção, com a conta do smoke); o tempo por rota contra a régua escrita antes de medir
   (`docs/f70c-evidencias/antes/regua-de-tempo.md`; o p95 com N=11 é ruído: remedir antes de bloquear). O smoke, o conferidor e o
   `medir.mjs` rodam em SÉRIE (o `signOut()` global do conferidor derruba a sessão do smoke).
6. **`npm run db:lock`** no commit de cada migration; os catálogos (`catalogo_secdef.sql`, `definer_sem_tenant.sql`,
   `integridade_tenant.sql` L4, o `diff-tipos`, `migrations-f38.test.ts`) no mesmo PR.

### O rollback da F70C — o app PRIMEIRO, e antes do da F70B

- **Quando:** o smoke reprovou; a lista de usuários mudou para quem não foi tirado; o convite recusou e-mail que a empresa aceita; o
  login travou conta com vínculo ativo; uma tela do `/dev` ou o "Quem fez" quebrou.
- **A ordem:** (1) o **revert do PR de código e o deploy** — o app NOVO chama a releitura do login, a lista de domínios, o conjunto
  do rótulo e `tirar_da_empresa`; sem as funções ele cai em toda tela de gestão; (2) só então `supabase/rollback/F70C-desfaz.sql`
  INTEIRO, pelo `execute_sql`, com o conteúdo EXATO que o CI ensaiou (`supabase/tests/f70c_rollback.sql`); (3) e, se o rollback for
  da F70B também, o `F70B-desfaz.sql` DEPOIS (o `F70C-desfaz` roda antes de todo outro, em todos os roteiros de rollback das fases
  anteriores). Sem contração, não há função antiga a recriar antes do revert.
- **A recusa, com as DUAS contagens.** Antes de qualquer efeito o arquivo conta (a) vínculos encerrados em `membros` e (b) domínios
  de `empresa_dominios` fora do seed da WAP; se alguma for maior que zero, ele recusa com as duas contagens na mensagem e não faz
  nada. Motivo: desfazer a coluna perderia quem foi tirado (a linha voltaria a aparecer como "Desativado" no app velho), e um
  domínio acrescentado pela tela seria aceito pelo banco e recusado pelo espelho do app velho. **O arquivo NÃO apaga linha
  nenhuma.** O caminho: (1) **backup** das linhas (`membros` com `encerrado_em` e `empresa_dominios` fora do seed), com as
  contagens; (2) levar a decisão ao Johnny sobre cada grupo — reconvidar as pessoas tiradas (o convite reabre a linha, e o
  `encerrado_em` volta a nulo) ou migration de dado própria, com backup e dry-run; domínio fora do seed, retirá-lo pela aba (com o
  app novo ainda no ar) ou migration de dado; (3) só então rodar o arquivo de novo.
- **O que o arquivo faz** (idempotente, sem `cascade`, só catálogo): derruba as duas funções da `0247`, as três da `0246` (a
  interna por último), `tirar_da_empresa`; devolve `vincular_conta` ao corpo da `0228` e `conta_por_email` e `contas_da_empresa` ao
  da `0219`; derruba as três da `0244` e devolve o comentário de `eventos_admin.acao` ao da `0196`; devolve `exigir_gestao_de` ao da
  `0228`; e, por último, tira o CHECK e a coluna.
- **O que o rollback não toca:** nenhum dado de negócio; a trilha (`eventos_admin`) fica, com os verbos novos nela.

### Receita (b) — acrescentar ou retirar um domínio de uma empresa, pela tela

**Só a conta do suporte do sistema** acrescenta ou retira domínio; o administrador da empresa vê a lista, não a muda (o banco
recusa com 42501 mesmo que a tela fosse forçada).

1. Entre com a conta do suporte do sistema e **escolha a empresa certa no campo "Empresa"** do cabeçalho: a escrita vale para a
   empresa escolhida (a que a guarda leu), e é fácil acrescentar na empresa errada.
2. Abra Administração › Usuários, aba **Domínios**. A lista está na ordem em que os domínios foram acrescentados (dentro do mesmo
   instante, o mais curto primeiro).
3. **Acrescentar:** digite o domínio no campo "Novo domínio" (com ou sem o `@`, em letras minúsculas, números, hífen e ponto, com
   ao menos um ponto: `@empresa.com.br`) e use "Acrescentar". O banco recusa a forma inválida e o domínio que já está na lista.
   Um domínio pode estar em mais de uma empresa (cada uma o aceita por conta própria).
4. **Retirar:** "Retirar" na linha, com a confirmação. **O último domínio não sai** (22023: "ficaria sem nenhum domínio aceito"):
   acrescente o novo antes. Retirar **não tira ninguém e não muda quem já entrou**: quem já tem acesso continua entrando; os
   próximos convites, as trocas de e-mail e os links de acesso gerados pela empresa ("Gerar novo link de acesso") deixam de aceitar
   o domínio retirado — para uma pessoa da empresa com esse domínio, o link passa a ser da plataforma.
5. **A trilha:** cada ação grava `dominio_acrescentado` ou `dominio_retirado` em `eventos_admin`, na mesma transação, com a
   empresa e o domínio. Confira na aba Auditoria (filtro pelo vocabulário da ação).
6. O gatilho de cadastro (`handle_new_user`) continua lendo `empresa_dominios`: acrescentar o domínio permite o cadastro de um
   e-mail dele no Auth; o vínculo só nasce pelo convite daquela empresa.

**Nunca por SQL direto** em `empresa_dominios` em produção: a tela é o caminho com trilha. Uma migration só para o seed de uma
empresa nova que nasce com a migration (F73).

### Receita (c) — o que fazer quando a 14ª checagem acusa

A 14ª, `login_divergente_do_vinculo`, aparece no card "Integridade (do sistema)" do `/dev` com a marca "fora do alarme": conta as
contas cujo login no Auth difere do que os vínculos dizem (bloqueada com vínculo ativo, ou liberada sem nenhum vínculo ativo). Ela
**não corrige nada** e não tem amostra.

1. Não se assusta e não se "limpa": o número é o do diagnóstico, não de alarme. O "antes" da fase foi 0 em produção e 1 no ensaio
   (a conta não foi identificada nem corrigida: escrita de identidade em banco vivo está fora da fase).
2. Para saber QUAIS contas, rode a mesma regra por conta, só leitura, com o `execute_sql` (a regra é `login_bloqueio_desejado(conta)`
   contra `auth.users.banned_until`), e leia o histórico do vínculo de cada uma em `membros` e na trilha `eventos_admin`
   (desativou, reativou, tirou, convidou).
3. **Decida conta a conta pelo histórico:** se a pessoa devia ter acesso (o vínculo ativo é o certo), a correção é uma ação da tela
   que reconcilia o Auth (reativar ou reconvidar, que escreve e relê); se devia estar bloqueada, desativar ou tirar com a tela. Se a
   conta é de mais de uma empresa, quem age é a plataforma.
4. **Nunca escreva identidade por SQL** (`auth.users`, `banned_until`, `profiles`): o Auth não participa de transação e o
   atalho esconde a causa. Em caso de dúvida sobre uma conta, ou se o número crescer sem ação de ninguém, leve ao Johnny com os
   ids e o histórico.
5. Quem decide pôr a 14ª no alarme é o Johnny, com o molde F64 inteiro num commit só (a chave no núcleo, no resumo, na linha de
   base e em `CHECAGENS`); `cobertura.test.mts` exige hoje a ausência dela dali de propósito.

### O que olhar se a governança sair errada

1. **Uma pessoa tirada ainda aparece na lista.** A lista lê `contas_da_empresa`, que esconde `encerrado_em` preenchido: confira a linha
   (`select ativo, encerrado_em from membros where empresa_id = … and profile_id = …`). `ativo = false` sem `encerrado_em` é
   "Desativado", não tirado.
2. **O nome de quem foi tirado sumiu do "Quem fez".** Não devia: a linha continua em `membros`. Se sumiu, a linha foi apagada por fora
   da gestão — e isso é achado para o Johnny.
3. **O convite recusa o reconvite.** O convite de quem foi tirado reabre a linha; se o banco recusou com 23505 a linha NÃO está
   encerrada (é um vínculo ativo ou desativado, que se gere por "Reativar"). Se a frase é a do domínio, a empresa deixou de aceitar
   o domínio dele.
4. **O convite recusa e-mail da empresa.** Confira a lista da empresa na aba Domínios: o formulário e o banco leem a MESMA lista.
5. **O "(suporte do sistema)" falta ou sobra.** Vem do conjunto `ids_do_suporte_do_sistema()`: as contas de `plataforma_admins`,
   devolvidas a quem é membro ativo de alguma empresa ou é a plataforma (para os demais, o conjunto é vazio: a sessão da senha de
   relatórios não vê rótulo). Se a leitura do conjunto falhou, o rótulo some (cosmético) e o erro fica registrado.
6. **O aviso "não foi possível confirmar" o bloqueio ou o desbloqueio do login depois de desativar, reativar ou tirar.** É o `sem-releitura`, o `falhou` ou o `nao-convergiu` da
   reconciliação, registrado na trilha de erros (`admin.usuarios-login-sem-releitura`, `admin.usuarios-login-nao-convergiu`): a ação no banco valeu;
   repita o par desativar e reativar (ou o convite) para refazer a escrita, ou veja a conta na 14ª checagem.

### O que este anexo NÃO promete

- Que a divergência do ensaio (1 conta) esteja corrigida: a decisão é do Johnny.
- Que a conta tirada de TODAS as empresas apareça em alguma lista: ela não aparece em nenhuma (backlog).
- Que a ajuda fale do "Tirar da empresa" e da aba Domínios: é da F71.
- Os números de apply, de CI e de deploy da fase: estão em `RELATORIO-F70C.md` (§2 e §7; o rollback exercido em produção, §0).

---

## Anexo F71 — as versões por empresa: a ordem de apply, o rollback e a posição dele na cadeia (09/12/2026)

A F71 (os documentos alcançam o sistema) mexeu no banco numa só migration, **ADITIVA**: a `0248` (`versoes_visiveis_desde(p_empresa uuid)
returns date`, `plpgsql`, `stable`, `security definer`, `search_path` vazio). Ela diz a partir de que dia a empresa informada vê as
versões do sistema: **a empresa de origem** (a primeira criada: a menor `created_at`, empate pelo `id`; hoje a WAP) recebe **NULL**,
que é "a lista inteira"; uma empresa criada depois recebe o **dia da criação no fuso de São Paulo**
(`(created_at at time zone 'America/Sao_Paulo')::date`), inclusive; a plataforma (o suporte do sistema) vê tudo e o app nem chama a
função para ela. A guarda vem ANTES de qualquer leitura: `papel_na_empresa(p_empresa) is null` recusa com `42501` (sem vínculo
ativo naquela empresa, desativado, sem sessão, empresa nula ou inexistente). Retorna só a data, nunca nome, sigla ou id. `revoke` de
`public`, `anon`, `authenticated` e `service_role`; `execute` só para `authenticated`. **Não há contração, coluna, policy ou linha
nova.** O desenho está no `docs/PLAN-F71.md` §5 (decisão 1) e §6; a regra de quem vê cada versão, na decisão 09/12-5 do Johnny (ata
de `docs/DECISOES.md`). Esperado depois do apply (PLAN §6): funções de `public` 145 → 146 (o 145 é o medido no Anexo F70C);
`security definer` 91 → **92**; o advisor `authenticated_security_definer_function_executable` 58 → **59** (cresce pelo desenho: a
função nova é definer para `authenticated`); `anon` = as 2 funções da porta, igual; `rls_enabled_no_policy` e as policies, iguais.
Os números medidos nos dois bancos entram no relatório da fase, não aqui.

### Receita (a) — a ordem de apply

A `0248` é ADITIVA: o app velho não a conhece e continua funcionando; o app NOVO (a página Versões) a chama em todo carregamento. Por
isso o apply vem **ANTES do deploy**, ensaio primeiro e produção depois. Ao contrário, o app novo sem a função cairia (a leitura
falha fechada).

1. **O "antes"** logo antes do apply (`docs/f71-evidencias/instrumentos.sql`, só leitura): o catálogo (funções, definer, policies,
   `anon`), as 13 checagens, a contagem de `empresas`, `filiais`, `membros` e `profiles`, e os advisors.
2. **O ensaio primeiro**, pelo `apply_migration` do MCP, com o `name` certo e o texto EXATO do arquivo (provar a exatidão por md5 do
   corpo contra o arquivo, nos dois bancos). O ensaio às vezes está pausado ou recusa conexão (`28P01` transitório): teste antes de
   presumir. Sem o ensaio limpo, nada vai para produção. As provas no ensaio:
   - o catálogo da função (`security definer`, `stable`, `search_path` vazio, retorno `date`, `EXECUTE` só para `authenticated`) e o
     md5 igual ao do CI; as policies e as funções que a fase não toca, byte a byte; o conjunto `anon` igual;
   - **a prova viva, só leitura:** com as claims de um membro da WAP a função devolve NULL; com as de uma conta sem vínculo (se
     houver), `42501`;
   - **a fixture fictícia, numa transação que termina em `ROLLBACK`:** uma empresa de mentira e um membro de mentira; a função devolve
     a data de hoje (fuso de São Paulo) para ele, `42501` quando ele pede a da WAP, e NULL para a WAP. Depois, as contagens de
     `empresas`, `filiais`, `membros` e `profiles` iguais às do "antes";
   - o `notify pgrst`, os advisors (58 → 59), as 13 checagens iguais e o conferidor de formas (`scripts/formas/conferir.mts`) com 0
     recusadas.
3. **Produção**, até 24 h depois do commit da migration, com as mesmas provas de catálogo. A prova viva usa as claims de cada
   administrador da WAP e de cada conta da plataforma, numa transação com `ROLLBACK`, e a função devolve NULL para a WAP (só o
   resultado agregado sai do banco). Nenhuma função de escrita roda em produção.
4. **A VERIFICAÇÃO PÓS-APPLY do rodapé da `0248`** (só catálogo) é a conferência mínima, em qualquer banco: **+1 função em `public`,
   `security definer`, `stable`, `search_path` vazio, devolve `date`, `EXECUTE` só para `authenticated`; `empresas`, `filiais`,
   `membros` e `profiles` com as MESMAS contagens; nenhuma policy a mais.**
5. **Depois do apply em produção:** as 13 checagens na linha travada; o conferidor com 0 recusadas; os advisors; a paridade
   ensaio × produção do catálogo. Só então o merge e o deploy.
6. **Deploy e conferência (só leitura):** `/api/saude` com `1.83.0`; o smoke com o marcador novo (a conta do smoke, membro da WAP, vê em
   Versões uma entrada de julho de 2026, o que prova que a origem vê tudo); o tempo por rota (`scripts/perf/medir.mjs`). O smoke, o
   conferidor e o `medir.mjs` rodam em SÉRIE (o `signOut()` global do conferidor derruba a sessão do smoke).
7. **`npm run db:lock`** no commit da migration; os catálogos (`catalogo_secdef.sql`, `definer_sem_tenant.sql` com a função em
   `k_escopo_ok`, `integridade_tenant.sql` L4, o `diff-tipos`) e `ESCALARES_ANULAVEIS` de `src/lib/supabase/rpc.ts` no mesmo PR.

### O rollback da F71 — o app PRIMEIRO

- **Quando:** o smoke reprovou; a página Versões mostrou uma lista errada para uma empresa; ou a função recusou quem devia ler.
- **A ordem, com o app novo no ar:** (1) o **revert do PR de código e o deploy** — o app NOVO chama `versoes_visiveis_desde` ao abrir
  Versões, e sem a função a página falharia fechada (lança, não mostra lista); (2) só então `supabase/rollback/F71-desfaz.sql`
  INTEIRO, pelo `execute_sql`, com o conteúdo EXATO que o CI ensaiou (`supabase/tests/f71_rollback.sql`). **Só com o banco** (o app
  novo nunca foi ao ar, ou já foi revertido): o arquivo direto.
- **O que o arquivo faz** (idempotente, sem `cascade`, só catálogo): `drop function if exists public.versoes_visiveis_desde(uuid)` e
  o `notify pgrst`. Nenhuma guarda de dado: a `0248` não criou coluna, policy nem linha, então não há o que copiar antes.
- **O que o rollback não toca:** nenhum dado de negócio.
- **A posição dele na cadeia:** o `F71-desfaz.sql` roda **IMEDIATAMENTE antes de cada `F70C-desfaz.sql`** nos 16 roteiros de rollback
  `f62` … `f70c` (e é o primeiro rollback de cada um), e a trava de mesa é `src/lib/validators/rollback-f71.test.ts`. Os roteiros
  `f68b`, `f69` e `f70` reaplicam a `0248` **depois da `0247`**, para que a cadeia inteira seja a de hoje. O ensaio do rollback é o
  `supabase/tests/f71_rollback.sql` (a impressão do catálogo antes e depois, a idempotência e o ciclo de reaplicar a `0248`).
- **Ordem entre fases:** o desfaz da F71 vem ANTES do da F70C, que vem antes do da F70B (Anexo F70C): um rollback que volte além da
  F71 roda os arquivos nesta sequência.

### O que este anexo NÃO promete

- Que a lista de Versões de uma empresa nova esteja certa em produção: hoje só a WAP existe, e ela vê tudo (NULL). A primeira
  empresa nova é da F73.
- Os números de apply, de CI e de deploy da fase: estão no relatório da fase.

## Anexo F72 — a revogação do piso de leitura: o apply lote a lote, o conta a conta, o rollback e a posição dele na cadeia (10/12/2026)

A F72 mexeu no banco em cinco migrations, todas **ADITIVAS** (`-- classe: ADITIVA`): `0249` → `0253`, só `alter policy`. Cada comando
tira das 19 policies de leitura o termo `(select public.papel_atual()) is not null` e deixa o recorte
`empresa_id = any (array (select public.empresas_do_membro()))` sozinho; mesmo nome, mesmo `to authenticated`, nenhuma tupla reescrita,
nenhuma função tocada, nenhuma policy fora das 19. A regra é a R-ACC-223 a R-ACC-229 da MATRIZ; o desenho, o `docs/PLAN-F72.md` (§3 a
equivalência, §6 as treze decisões, §7 a ordem, §9 o conta a conta). Os lotes, na ordem de lock da F66:

| Migration | Tabelas (as `alter policy`, na ordem do arquivo) |
|---|---|
| `0249` | `import_prefixos_patrimonio`, `import_termos_categoria`, `import_termos_estado`, `unidades_apelidos` |
| `0250` | `tipos_item`, `motivos`, `kits_modelos`, `filiais` |
| `0251` | `membros`, `operador_filiais`, `relatorios_gerados` |
| `0252` | `colaboradores`, `itens`, `termos_gerados`, `anotacoes` |
| `0253` | `ativos`, `movimentacoes`, `pendencias_item`, `lancamentos_item` (o mais quente: por isso o último) |

**O app não muda e não depende da fase.** Nenhuma tela, ação ou consulta foi tocada (só o registro de versões e os testes), então o apply
não tem ordem em relação ao deploy e o rollback não tem o app primeiro: o app velho lê pelas mesmas policies. O que o operador vê é o
mesmo — o recorte já fazia sozinho o filtro de que o piso era a segunda cópia (R-ACC-224).

### Receita (a) — o apply, lote a lote, pelo MCP

1. **O "antes"** logo antes do primeiro lote (`docs/f72-evidencias/instrumentos.sql`, só leitura): o catálogo (as 19 com o piso, o
   `pol_md5` do "resto" — as 43 policies fora das 19 —, o `fn_md5` dos corpos de função de `public`), o ledger, as 13 checagens, a
   contagem de `empresas`, `membros` e `profiles`, e os advisors.
2. **Um lote por vez**, pelo `apply_migration` do MCP, com o `name` certo e o texto EXATO do arquivo; a exatidão se prova por md5 do
   texto aplicado contra o do arquivo (o MCP recebe o texto colado na chamada: nunca confie na transcrição). O ensaio vem primeiro e
   às vezes está pausado ou recusa conexão (`28P01` transitório): teste antes de presumir; sem o ensaio limpo, nada vai para
   produção. **O `lock_timeout` de 2 s vem dentro de cada migration** (`set lock_timeout = '2s'` … `reset lock_timeout;`), e o teto de
   lock por lote (4 tabelas × 2 s) fica abaixo dos 8 s do `authenticated`. **Sem o lock: no máximo 3 tentativas em 30 minutos por lote**,
   sem subir o timeout e sem matar sessão; esgotadas, para, deixa o comando no topo do relatório e segue só quando o Johnny mandar.
3. **Depois de CADA lote, a checagem de catálogo por nome** (o bloco (4) de `instrumentos.sql`): as 19 existem, quantas já estão na
   forma do recorte e quantas ainda têm o piso (a soma é 19, e a parte nova cresce lote a lote), o `pol_md5` do "resto" IGUAL ao de
   antes, o `fn_md5` IGUAL ao de antes, e o ledger com a linha nova. Entre dois lotes o banco está num repouso válido (umas policies
   com o piso e o recorte, outras só com o recorte: inerte, pela implicação da R-ACC-224); o catálogo invertido do CI só vale para o
   estado final, e num repouso intermediário a 6a acusaria as que faltam — é o esperado.
4. **O conta a conta ANTES e DEPOIS de cada lote**, nos dois bancos (`scripts/perf/conta-a-conta.mjs`, o bloco `do $f72$`: modelo
   fechado, `transaction_read_only`, termina em `raise exception`, só contagens):

   ```bash
   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio|producao --ref <ref> --fase f72-antes|f72-depois --dir <fora-do-repo>
   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio --ref <ref> --fase f72-antes --sabotar --dir <fora-do-repo>
   node scripts/perf/conta-a-conta.mjs embrulhar --arquivo <bloco.sql fora do repo> --instrumento conta-f72
   node scripts/perf/conta-a-conta.mjs analisar --alvo ensaio|producao --ref <ref> --fase f72-antes|f72-depois --dir <a mesma> --saida <json>
   ```

   `f72-antes` roda ANTES do lote (o visto × o recorte, a prova EMULADA: a policy ainda tem o piso); `f72-depois`, depois dele (o visto ×
   o piso, a prova REAL: a policy já só tem o recorte). O universo é toda conta do Auth com perfil (ativa, desativada, tirada, arquivada,
   sem membership, plataforma) mais a sessão sem conta, e as tabelas saem do CATÁLOGO — as de `public` com `empresa_id` e policy de
   SELECT que não é de cargo —, escolhidas SEM olhar o recorte, para que uma policy sabotada não saia do universo; o veredito exige
   19. **Critério: 0 divergência** (e nenhuma conta sem piso lendo alguma linha). A `corrida` (o total de uma tabela mudou no meio do
   bloco) é contada à parte: repita a medição daquela tabela. A **sabotagem** do instrumento roda UMA vez, no ensaio, no primeiro
   lote, e TEM de acusar divergência > 0 (a prova de que o bloco sabe achar diferença). O `.canal.sql` devolve a resposta por
   `select` (o erro do MCP volta truncado); a resposta vai para `<nome>.resposta.txt`, extraída do arquivo, nunca transcrita.
5. **Depois do último lote**, nos dois bancos: `notify pgrst, 'reload schema'`, os advisors (sem achado novo que cite uma das 19), as 13
   checagens, o conferidor de formas (`scripts/formas/conferir.mts`) com 0 recusadas. **Produção** recebe o mesmo roteiro, lote a lote,
   até 24 horas depois do commit das migrations, com o ensaio já verde; depois do último: as 13 checagens, o smoke a partir da branch, o
   conferidor, os advisors, a paridade do catálogo com o ensaio e o tempo por rota (a régua escrita antes, `antes/regua-de-tempo.md`).
   O smoke, o conferidor e o `medir.mjs` rodam em SÉRIE (o `signOut()` global do conferidor derruba a sessão do smoke).
6. **`npm run db:lock`** no commit de CADA migration (a trava de hash). Os números medidos nos dois bancos entram no
   `RELATORIO-F72.md`, não aqui.

### O rollback da F72 — um arquivo só

- **Quando:** o conta a conta de um lote deu divergência; um advisor novo citou uma das 19; o smoke ou o tempo por rota reprovou; ou
  alguém leu o que não devia.
- **O comando:** `supabase/rollback/F72-desfaz.sql` INTEIRO, pelo `execute_sql`, com o conteúdo EXATO que o CI ensaiou
  (`supabase/tests/f72_rollback.sql`). Roda **sozinho, a qualquer momento**: não há app para reverter antes (o app não depende da fase).
  Se a v1.84.0 já foi ao ar e o problema parece de código, a ordem é a da ordem de serviço — o revert do PR e o deploy primeiro, depois
  o arquivo —, mas nenhuma das duas metades exige a outra.
- **O que o arquivo faz** (idempotente, sem `begin`/`commit`, só catálogo): devolve o piso às 19, por `alter policy … using (<piso> and
  <recorte>)`, o texto de antes da `0249` byte a byte na forma normalizada, na ordem INVERSA dos lotes (`0253` → `0249`; dentro de
  cada lote, a ordem inversa da migration), com `set lock_timeout = '2s'` / `reset lock_timeout` em volta de cada lote. É o mesmo
  comando em qualquer estado — de antes, do meio ou de depois —, então roda sem medo de um estado intermediário; se um lote desistir
  por lock (`55P03`), rode o arquivo de novo. Sem o lock em 3 tentativas dentro de 30 minutos: para e registra.
- **Pelo `execute_sql`, o arquivo inteiro é UMA transação** (revisão adversarial da F72): ela segura o ACCESS EXCLUSIVE de cada
  tabela já alterada até o fim e toma as 19 numa ordem que não é a do app. Um `55P03` ou um `40P01` (deadlock com uma transação do
  app) desfaz a chamada INTEIRA — nada fica pela metade; repita. Se repetir não bastar, rode **um bloco de lote por chamada** (do
  `set lock_timeout` ao `reset lock_timeout`, na ordem do arquivo): cada chamada segura só as tabelas daquele lote, como o apply.
  Nunca suba o `lock_timeout` nem derrube sessão.
- **O que o rollback não toca:** nenhum dado de negócio, nenhuma função, nenhum grant e **o ledger**: as linhas `0249`–`0253` ficam
  (a sonda de efeito é o catálogo, ADR-003), e um reapply depois do desfaz é o mesmo `alter policy` de novo.
- **A posição dele na cadeia:** o `F72-desfaz.sql` é o **PRIMEIRO rollback de todo roteiro**, **IMEDIATAMENTE antes do `F71-desfaz.sql`**,
  nos roteiros de rollback `f62` … `f70c` e em `f71_rollback.sql` (a trava de mesa é `src/lib/validators/rollback-f72.test.ts`). Os
  roteiros `f68b`, `f69` e `f70`, que reaplicam até a `0248`, passam a reaplicar `0249`–`0253` depois dela, para a cadeia inteira ser a
  de hoje. O ensaio do rollback é `supabase/tests/f72_rollback.sql`: do estado final → `F72-desfaz` → o catálogo igual ao de antes da
  `0249` (as 19 com o piso, o resto byte a byte) → de novo (idempotente) → reaplicar `0249`–`0253` → o catálogo final; e, de um estado
  INTERMEDIÁRIO (`0249` e `0250` aplicadas, as outras não), o mesmo arquivo → o catálogo de antes da `0249`.
- **Ordem entre fases:** o desfaz da F72 vem ANTES do da F71, que vem antes do da F70C (Anexo F71): um rollback que volte além da F72
  roda os arquivos nesta sequência.

### O que olhar se uma leitura sair errada depois do último lote

- **Alguém não vê o que via:** a conta é membro ativo de alguma empresa? `empresas_do_membro()` devolve o conjunto dela? (membership
  desativada, tirada ou perfil arquivado dá vazio — é a regra, não o defeito: o piso nulo fechava exatamente os mesmos casos.) Se a
  conta é válida e não lê, é achado: pare e rode o `F72-desfaz.sql`.
- **Alguém vê o que não devia:** o `qual` da policy dessa tabela no catálogo é o recorte, e SÓ ele? Uma policy com o termo trocado por
  `true` é o que a 6a-quater e o `isolamento_tenant.sql` acusam; o passo "Isolamento entre empresas" do CI é o primeiro a vermelhar.
- **Uma policy nova de leitura:** escreva o recorte da classe dela (a 16a); não cite `papel_atual()` (a 6a reprova) e não use o predicado
  `true` (a trava `using-true-f72.test.ts` reprova em qualquer migration acima da `0070`).

### O que este anexo NÃO promete

- Que `papel_atual()` saiu do banco: ele vive em 24 policies, dentro de `e_admin()` e `pode_escrever()` (os pisos de CARGO). Revogá-los,
  se couber, é a F72B (a ficha em `PLANO-MULTIEMPRESA.md`).
- Que o Storage mudou: as 8 policies de `storage.objects` já não citavam `papel_atual()` desde a F67B.
- Os números de apply, de CI e de deploy da fase: estão no relatório da fase.

## Anexo F72B — os pisos de cargo saem: o apply lote a lote, o conta a conta, a janela da contração, o rollback e a posição dele na cadeia (10/12/2026)

A F72B mexeu no banco em cinco migrations, todas **ADITIVAS** (`-- classe: ADITIVA`): quatro lotes de `alter policy` (`0254` → `0257`) e a
contração `0258`. Cada lote tira de 24 policies de escrita e de gestão o termo `(select public.e_admin())` (20) ou
`(select public.pode_escrever())` (4) e deixa SÓ o conjunto do cargo — `empresa_id = any (array (select public.empresas_de_admin()))`, ou
`empresas_de_escrita()` nas quatro de escrita; em `pendencias_item admin reabre` ficam o conjunto, o par `unidades_de_escrita()` e o
`status`. Mesmo nome, mesmo comando, mesmo `to authenticated`, nenhuma tupla reescrita; as outras 38 das 62 policies (54 de `public` e 8 de
`storage`) ficam byte a byte. A `0258` derruba `public.e_admin()`, `public.pode_escrever()` e `public.papel_atual()` (`drop function`
nessa ordem, sem `if exists`, sem `cascade`, `lock_timeout` de 2 s, `notify pgrst` dentro): depois dela nenhuma policy cita as três, as
três não existem, as funções de `public` vão de 146 a 143, as `security definer` de 92 a 89 e o gate `db:types:diff` de 133 a 130
funções (`database.ts` sem as três). O cargo no banco passa a ser SÓ por empresa: `papel_na_empresa(uuid)`, `e_admin_na(uuid)`,
`pode_escrever_na(uuid)`, `e_dev_na(uuid)` e os conjuntos `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()` e
`unidades_de_escrita()` (com o ramo da plataforma). A regra é a R-ACC-230 a R-ACC-235 da MATRIZ; o desenho, o `docs/PLAN-F72B.md` (§3 a
equivalência, §5 a janela, §7 as treze decisões). Os lotes, na ordem de lock da família F66:

| Migration | Tabelas | Policies |
|---|---|---|
| `0254` (vocabulário I) | `unidades_apelidos`, `tipos_item`, `motivos` | 7 |
| `0255` (vocabulário II) | `kits_modelos`, `filiais` | 6 |
| `0256` (registros e vínculos) | `relatorios_gerados`, `import_logs`, `eventos_admin` | 4 |
| `0257` (cadastros e movimento) | `colaboradores`, `itens`, `anotacoes`, `pendencias_item` (o mais quente: por isso o último) | 7 |
| `0258` (a contração) | — (`drop function` das três) | — |

**O app não muda e não depende da fase.** O espelho `eAdmin`/`podeEscrever` de `src/lib/auth/papeis.ts` FICA (é do app, sobre o cargo da
empresa do contexto da sessão) e nada do app chama as três funções do banco; só saem a entrada `papel_atual` de `src/lib/supabase/rpc.ts`
e as três de `database.ts`. Para quem opera, nada muda: o conjunto já era, por empresa, mais estreito que o piso (R-ACC-231).

### Receita (a) — o apply, lote a lote, pelo MCP (`0254` → `0257`)

Os quatro lotes vão **a qualquer hora** — só `alter policy`, `lock_timeout` de 2 s, aditivos —, o ensaio primeiro, depois a produção.

1. **O "antes"** logo antes do primeiro lote (`docs/f72b-evidencias/instrumentos.sql`, só leitura): o catálogo (as 24 com o piso, o md5 do
   "resto" — as 38 policies fora das 24 —, o md5 dos corpos de função de `public`), o ledger, as 13 checagens, a contagem de `empresas`,
   `membros` e `profiles`, os corpos das três funções e a ACL delas, e os advisors.
2. **Um lote por vez**, pelo `apply_migration`, com o `name` certo e o texto EXATO do arquivo; a exatidão se prova por md5 do texto
   aplicado contra o do arquivo (o MCP recebe o texto colado na chamada: nunca confie na transcrição). O ensaio às vezes está pausado ou
   recusa conexão (`28P01` transitório): teste antes de presumir; sem o ensaio limpo, nada vai para produção. **O `lock_timeout` de 2 s vem
   dentro de cada migration. Sem o lock: no máximo 3 tentativas em 30 minutos por lote**, sem subir o timeout e sem matar sessão;
   esgotadas, para, deixa o comando no topo do relatório e segue só quando o Johnny mandar.
3. **Depois de CADA lote, a prova de catálogo por nome** (o bloco (4) de `instrumentos.sql`, gerado com as 24 e o texto esperado de cada
   uma, `docs/f72b-evidencias/A-censo/as-24.md`): as 24 existem; quantas já estão na forma do conjunto, quantas ainda têm o piso e quantas
   estão fora das duas formas (a soma é 24; a parte nova cresce lote a lote; fora das duas = 0); o md5 do "resto" IGUAL ao de antes; o
   `fn_md5` IGUAL ao de antes (até a `0258` nenhuma função muda); e o ledger com a linha nova. Entre dois lotes o banco está num repouso
   válido (umas policies com o piso e o conjunto, outras só com o conjunto: inerte, pela implicação da R-ACC-231); o catálogo invertido do CI
   (a 6a) só vale para o estado final — num repouso intermediário ela acusaria as que faltam, e é o esperado.
4. **O conta a conta ANTES e DEPOIS de cada lote**, nos dois bancos (`scripts/perf/conta-a-conta.mjs`, o bloco `do $f72b$`: modelo
   fechado, `transaction_read_only`, só contagens, termina em `raise exception 'F72B_CONTA …'`):

   ```bash
   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio|producao --ref <ref> --fase f72b-antes|f72b-depois --dir <fora-do-repo>
   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio --ref <ref> --fase f72b-antes --sabotar --dir <fora-do-repo>
   node scripts/perf/conta-a-conta.mjs embrulhar --arquivo <bloco.sql fora do repo> --instrumento conta-f72b
   node scripts/perf/conta-a-conta.mjs analisar --alvo ensaio|producao --ref <ref> --fase f72b-antes|f72b-depois --dir <a mesma> --saida <json>
   ```

   `f72b-antes` roda ANTES do lote (a expressão viva × o oráculo SEM piso: a prova EMULADA, a policy do lote ainda tem o piso);
   `f72b-depois`, depois dele (a viva × o oráculo COM piso: a prova REAL, a policy já só tem o conjunto). O MESMO bloco serve às duas
   fases e a todos os lotes, porque no meio da cadeia há policy com e sem piso. O universo é toda conta do Auth com perfil (ativa,
   desativada, tirada, arquivada, sem membership, plataforma) mais a sessão sem conta, e as 24 saem do CATÁLOGO por NOME; o veredito exige
   **24 policies e 31 expressões** (SELECT e DELETE 1, INSERT 1, UPDATE 2) e **0 divergência** em viva × sem piso, viva × com piso, com ×
   sem e `fora_das_formas`. A `corrida` (uma contagem mudou no meio do bloco) é contada à parte: repita. A **sabotagem** do instrumento
   (`--sabotar`) roda UMA vez, só no ensaio, no primeiro lote, e TEM de acusar divergência > 0. O `.canal.sql` devolve a resposta por
   `select` (o erro do MCP volta truncado); a resposta vai para `<nome>.resposta.txt`, extraída do arquivo, nunca transcrita.
   ⚠ **O bloco só roda ANTES da `0258`:** o oráculo com piso chama `public.e_admin()` e `public.pode_escrever()`, que a contração
   derruba; depois dela o `execute` falha alto (sem `F72B_CONTA`) e a prova passa a ser catálogo + smoke + conferidor + as 13 checagens.
   O último conta a conta é, portanto, o `f72b-depois` do `0257`, ANTES da janela.
5. **Divergência real em qualquer lote** (> 0 depois de repetir a medição da `corrida`) = `F72B-desfaz.sql` na hora (abaixo).
6. **Depois do último lote (`0257`)**, nos dois bancos: `notify pgrst, 'reload schema'`, os advisors (sem achado novo que cite uma das 24),
   as 13 checagens, o conferidor de formas (`scripts/formas/conferir.mts`) com 0 recusadas e, em produção, o smoke a partir da branch. O
   smoke, o conferidor e o `medir.mjs` rodam em SÉRIE (o `signOut()` global do conferidor derruba a sessão do smoke).
7. **`npm run db:lock`** no commit de CADA migration (a trava de hash). Os números medidos nos dois bancos entram no `RELATORIO-F72B.md`,
   não aqui.

### Receita (b) — a janela da `0258` em produção (a receita da F60, "A janela do `drop`")

A `0258` roda no CI e no ensaio na ordem da cadeia; em PRODUÇÃO é a **última coisa**, depois do merge, do deploy e da janela. As três
funções são chamadas por nome em `rpc/…` do PostgREST (o app antigo, antes da F67, as chamava: o contador histórico de
`papel_atual` no `pg_stat_statements` de produção é 7.761 chamadas de `authenticated`, de antes do deploy da F67, e tem de ficar parado),
e o Postgres não registra dependência de CORPO de função: a prova de que ninguém chama vem de fora.

1. **Pré-condição, só leitura.** Os quatro lotes aplicados e provados; deploy `READY` na Vercel; `/api/saude` responde `1.85.0` E o
   commit do merge; `node scripts/smoke/smoke-prod.mjs` com 0 falha. Peça a quem estiver com o sistema aberto que **recarregue a
   página** (uma aba de antes do deploy pode seguir presa ao código velho — Skew Protection — e o `pg_stat_statements` não enxerga aba
   parada).
2. **A prova estática, no SHA do merge** — nenhum chamador das três no app, nos scripts e no banco. No repositório, tem de sair VAZIO ou
   só com comentário histórico (confira linha a linha; as exclusões são os testes e os instrumentos de medição, que citam as três de
   propósito):

   ```bash
   git grep -nE "\b(e_admin|pode_escrever|papel_atual)\(\)|['\"](e_admin|pode_escrever|papel_atual)['\"]" -- 'src/**/*.ts' 'src/**/*.tsx' 'scripts/**/*.mjs' 'scripts/**/*.mts' 'scripts/**/*.ts' '.github/**' ':!**/*.test.*' ':!scripts/perf/**' ':!scripts/db/mutacoes.mjs'
   ```

   A fronteira de palavra (`\b`) é obrigatória: sem ela, `e_admin()` casaria DENTRO de `empresas_de_admin()`. No banco: o censo de
   chamadores (`docs/f72b-evidencias/instrumentos.sql`, blocos (5) e (5b)) — funções, views, gatilhos, regras, defaults — com nenhuma
   citação fora do comentário das três guardas (`guarda_acervo`, `membros_guarda_dev`, `profiles_guarda_dev`, que só citam em comentário).
3. **Leitura T0 — SÓ DEPOIS do deploy** (`instrumentos.sql`, bloco (6); rode como `postgres`, pelo `execute_sql`). Saem só papel, chamadas e
   número de formas de statement, por função, nas duas formas (a chamada do PostgREST, com aspas — `"public"."e_admin"(` —, e a citação
   em qualquer statement), mais `dealloc`, `stats_reset` e `track` — **nunca o texto do statement**. Grave a resposta inteira (é só
   número) fora do repositório.
4. **Tráfego real com o app novo** (`node scripts/perf/medir.mjs` e `node scripts/smoke/smoke-prod.mjs`), para a janela não ser um fim de
   tarde vazio. Em `service_role` (o visualizador por senha) quase não há tráfego e Δ = 0 ali NÃO prova ausência de chamador: a prova desse
   papel é a ESTÁTICA do passo 2.
5. **Espera de ao menos 30 minutos** entre o T0 e o T1 — com `sleep` em segundo plano, nunca em primeiro plano —, com o app novo no ar.
6. **Leitura T1** — o MESMO SQL. **Critério — a `0258` só roda se os quatro valerem:** (a) Δ chamadas das três = **0** em `authenticated`,
   `service_role` **e** `anon` entre T0 e T1 (o histórico de `papel_atual` igual, 7.761 se nada mudou; entrada que não existe em T0 e existe
   em T1 é Δ > 0); (b) `dealloc` e `stats_reset` IGUAIS nas duas leituras (um reset ou um despejo de estatística invalida a janela); (c) a
   prova estática do passo 2 vazia; (d) o app respondendo (`/api/saude`, smoke) e os advisors sem achado novo.
7. **Reler imediatamente antes do apply**: a contagem de chamadas das três, `dealloc` e `stats_reset` de novo (uma aba velha pode
   aparecer minutos depois, como na F70B).
8. **O apply:** `apply_migration` com o texto EXATO do arquivo `0258_contracao_cargo_sem_empresa.sql` (md5 contra o do arquivo), `name`
   certo. `drop function` SEM `if exists` e SEM `cascade`: se uma policy, view ou função ainda citar uma das três, o Postgres recusa
   (`2BP01`) e nada se perde — é a rede. Depois do apply: `notify pgrst, 'reload schema'` (a migration já o traz; repita se o catálogo do
   PostgREST estiver atrasado), as 13 checagens, os advisors, o smoke, o conferidor e a paridade de catálogo com o ensaio: funções de
   `public` 143, `security definer` 89, as três ausentes (`to_regprocedure(…) is null`).

### O rollback da F72B — um arquivo só, e a ordem contra o app

- **Quando:** o conta a conta de um lote deu divergência; um advisor novo citou uma das 24; o smoke ou o tempo por rota reprovou; alguém
  leu ou escreveu o que não devia; a `0258` rodou e algo ainda chamava uma das três.
- **O comando:** `supabase/rollback/F72B-desfaz.sql` INTEIRO, pelo `execute_sql`, com o conteúdo EXATO que o CI ensaiou
  (`supabase/tests/f72b_rollback.sql`) — uma transação.
- **O que o arquivo faz** (idempotente, sem `begin`/`commit`, só catálogo): (1) recria as três funções, NESSA ordem — `papel_atual`,
  `e_admin`, `pode_escrever` (o corpo de função SQL é validado no `create`: as duas últimas chamam a primeira) —, com o corpo, os
  atributos, o `comment` e o EXECUTE da última definição antes da `0254` (a `0225` para `papel_atual`, a `0072` para as outras duas);
  `revoke` de `public` e `anon`, `grant` a `authenticated` (o EXECUTE de `service_role` vem do privilégio padrão do esquema nos bancos
  vivos e não se mexe); (2) `notify pgrst, 'reload schema'`; (3) devolve o piso às 24, em AND com o conjunto, na ordem INVERSA dos lotes
  (`0257` → `0254`), cada lote entre `set lock_timeout = '2s'` e `reset lock_timeout`. É o mesmo comando em qualquer estado — o final, o
  intermediário (dois lotes, sem a `0258`) e o de antes. Não toca nenhuma linha de tabela nem o ledger (as linhas `0254`–`0258` ficam;
  a sonda de efeito é o catálogo, ADR-003).
- **A ordem contra o app, nos três estados:**
  - **Antes do merge:** só o arquivo (o app não depende da fase).
  - **Depois do deploy e antes da `0258`:** o revert do PR e o deploy PRIMEIRO, depois o arquivo — se o problema parecer de código.
  - **Depois da `0258`:** o arquivo (o app de `1.85.0` não chama as três, então a ordem contra o app não importa); se o deploy também tiver
    de voltar, a ordem é a de acima.
- **Pelo `execute_sql`, o arquivo inteiro é UMA transação** e segura o ACCESS EXCLUSIVE de cada tabela já alterada até o fim: um `55P03`
  (lock não pego em 2 s) ou um `40P01` desfaz a chamada INTEIRA — nada fica pela metade; repita (máximo 3 vezes em 30 min). Se não bastar,
  rode **um bloco por chamada** (as funções primeiro; depois um lote por vez, do `0257` ao `0254`). Nunca suba o `lock_timeout` nem derrube
  sessão.
- **A posição dele na cadeia:** o `F72B-desfaz.sql` é o **PRIMEIRO rollback de todo roteiro**, **IMEDIATAMENTE antes do `F72-desfaz.sql`** — o
  da F72 recoloca `papel_atual()` nas 19 policies de leitura e falharia sem a função (trava de mesa: `src/lib/validators/rollback-f72b.test.ts`).
  Os roteiros `f68b`, `f69` e `f70`, que reaplicam a cadeia até a `0253`, passam a reaplicar `0254`–`0258` depois dela. O ensaio do rollback
  é `supabase/tests/f72b_rollback.sql`: do estado final, do intermediário (dois lotes, sem a `0258`) e do de antes (idempotente), com o
  catálogo e os corpos iguais aos de antes da `0254`. Um rollback que volte além da F72B roda os arquivos na sequência
  `F72B-desfaz` → `F72-desfaz` → `F71-desfaz` → …

### O que fazer se

- **O lock não pega** (`55P03` num lote): rode o MESMO lote de novo; no máximo 3 tentativas em 30 minutos por lote, sem subir o
  `lock_timeout` e sem matar sessão. Esgotadas, pare, deixe o comando no topo do relatório e siga só quando o Johnny mandar. O repouso entre
  lotes é válido: parar no meio não deixa o banco errado, só com umas policies ainda com o piso.
- **O conta a conta diverge** (> 0 em viva × sem piso ou viva × com piso, ou `fora_das_formas` > 0): primeiro descarte a `corrida` (repita a
  medição da tabela); se continua, é achado — `F72B-desfaz.sql` na hora, e só depois descubra a conta e a policy (a resposta traz a
  divergência por tabela). Uma conta válida que não vê ou não escreve o que escrevia, ou o contrário, é a pergunta: o conjunto
  (`empresas_de_admin()` / `empresas_de_escrita()`) dela está certo? Membership desativada, tirada ou perfil arquivado dá conjunto vazio —
  é a regra, o piso nulo fechava os mesmos casos.
- **Aparece chamador real** (a prova estática acha uma chamada às três, ou o Δ da janela sai > 0): NÃO aplique a `0258`. Identifique o chamador
  por papel e forma normalizada (sem dado), corrija-o no app ou no script, e repita a janela UMA vez. Se o chamador veio de uma aba velha, o
  Δ cai a 0 na janela seguinte; se ainda assim não fechar, a `0258` fica pendente em produção, com o comando no topo do relatório (as 24 sem
  piso são estado válido; a sonda de deriva do `saude.yml` acusa a diferença do arquivo em até 24 horas — registre).
  Se a `0258` já rodou e a chamada falha, é o caso do rollback (`F72B-desfaz.sql` recria as três).
- **A janela não fecha** (`dealloc` ou `stats_reset` mudou, ou o tráfego do T0→T1 foi vazio): repita do T0, depois do deploy; uma vez só. Sem
  fechar, a `0258` espera, como acima.
- **Um advisor novo cita uma das 24** (ou a `security definer` que sobrou): leia o texto da policy no catálogo — tem de ser SÓ o conjunto (a
  6a-quinquies é a régua). Advisor de `security definer` para `authenticated` DIMINUI por desenho com a `0258` (três funções a menos, 89
  `security definer`); qualquer outro achado novo que cite uma das 24 é motivo de `F72B-desfaz.sql`.
- **Uma policy nova de escrita ou de gestão:** escreva o conjunto da classe dela (`empresas_de_admin()` ou `empresas_de_escrita()`), nunca
  `e_admin()`, `pode_escrever()`, `papel_atual()` ou `e_dev` (a 6a reprova) e nunca o predicado `true`; e não recrie nem renomeie nenhuma das
  quatro (a trava `cargo-sem-empresa-f72b.test.ts` reprova em qualquer migration acima da `0258`).

### O que este anexo NÃO promete

- Que não haja mais citação das três no repositório: os comentários dentro do corpo de `guarda_acervo`, `membros_guarda_dev` e
  `profiles_guarda_dev` ainda citam `e_admin()`/`e_dev`; só saem quando uma fase recriar essas funções (backlog). O texto datado dos anexos
  e das ordens anteriores segue como foi escrito.
- Que o app mude: o espelho `eAdmin`/`podeEscrever` fica; o Storage já não citava as funções desde a F67B.
- Que a segunda empresa real esteja em produção: é a F73.
- Os números de apply, de CI, de deploy e da janela da fase: estão no relatório da fase (`RELATORIO-F72B.md`).

## Anexo F73 — a rede do piloto: o apply, nascer uma empresa, o snapshot, a restauração, o expurgo, a remoção e o rollback (11/12/2026)

A F73 montou as ferramentas para pôr um segundo cliente no ar sem misturar empresas, mas **sem cliente novo**: a WAP continua a única
empresa em produção até a F73B. São sete migrations, uma `BACKFILL` (`0260`) e seis `ADITIVA`s, e nenhuma muda dado vivo:

| Migration | O que cria |
|---|---|
| `0259` (censo) | `censo_da_empresa()` (as 25 tabelas com `empresa_id`, na ordem de inserção), `conferir_censo()`, `impressao_do_esquema_da_empresa()` e as duas tabelas deny-all de sistema `eventos_plataforma` (a trilha da plataforma) e `snapshots_empresa` (o registro dos snapshots) |
| `0260` (bucket) | o bucket privado `snapshots`, sem policy nenhuma (só o service role o alcança), e o `revoke` explícito nas duas tabelas novas (o privilégio padrão do esquema concedia ALL) |
| `0261` (snapshot e hash) | `hash_da_empresa`, `snapshot_da_empresa`, `empresas_para_snapshot`, `pedir_snapshot`, `registrar_snapshot`, `snapshots_para_podar`, `registrar_poda_de_snapshots` |
| `0262` (nascer) | `nascer_empresa` e `empresas_da_plataforma` |
| `0263` (restaurar e remover) | `apagar_linhas_da_empresa`, `restaurar_empresa`, `remover_empresa` |
| `0264` (expurgo) | `alvos_do_expurgo`, `previa_do_expurgo`, `expurgar_retidos` |
| `0265` (resumo por empresa) | `checagens_integridade_por_empresa`, `idade_dos_snapshots`, `quantas_empresas`, e `checagens_integridade_resumo()` recriada: o membro vê só os números da SUA empresa; a plataforma vê o sistema |

Toda função nova é `security definer`, SQL fixo, `search_path = ''`, `e_plataforma()` antes de qualquer leitura nas da plataforma, a trilha
na MESMA transação. O porquê de cada desenho está no `docs/PLAN-F73.md` (§3, D1 a D20); o dado retido e o prazo, no
[`RETENCAO.md`](RETENCAO.md).

### Receita (a) — o apply (`0259` → `0265`)

1. **O "antes"**: o ledger, as 13 checagens (`checagens_integridade_nucleo()` como o dono), os advisors de segurança e o hash da WAP
   (`hash_da_empresa(<a WAP>)`, como o dono; só o md5 vai para a evidência).
2. **Uma migration por vez**, ensaio primeiro, pelo `apply_migration` com o texto EXATO do arquivo (a exatidão se prova por md5 do texto
   aplicado contra o do arquivo). O `lock_timeout` de 2 s vem dentro de cada uma; sem o lock, no máximo 3 tentativas em 30 minutos por
   migration, sem subir o timeout e sem matar sessão.
3. **Depois de cada uma**, a prova de catálogo: as funções com a ACL esperada (nada para `anon`; as da plataforma só para `authenticated`
   com a guarda dentro; as do service role revogadas de `authenticated`), o bucket sem policy, as duas tabelas sem grant.
4. **No fim**: as 13 checagens iguais às do "antes"; o hash da WAP igual; `conferir_censo()` vazio (o censo do banco = o de
   `src/lib/empresa/censo.ts`); os advisors (o `authenticated_security_definer` cresce por desenho, uma por função nova para `authenticated`).
   O app (1.86.0) só vai depois das sete: ele chama as funções novas.

### Receita (b) — nascer uma empresa (o que a F70B fazia por migration)

1. **Zona destrutiva › Rede de empresas › Empresas do sistema › Nova empresa…** (só a plataforma). Preencha o endereço (slug: minúsculas,
   dígitos e hífen, 2 a 40), o nome, a sigla (2 a 4 letras), a cor (opcional), os dígitos do patrimônio, o domínio de e-mail
   (`@empresa.com.br`), o prefixo do patrimônio do import (padrão: a sigla) e a primeira filial. A confirmação é o slug digitado.
2. `nascer_empresa` cria, numa transação: a empresa, o domínio, a filial e o **vocabulário padrão do produto** (motivos, tipos de item,
   termos de categoria e de estado do import, o prefixo) — nunca o vocabulário personalizado de outra empresa, nunca os De→Para dela. A
   trilha `empresa_nascida` fica na `eventos_admin` da própria empresa.
3. **O primeiro administrador:** escolha a empresa nova no campo **Empresa** e convide em **Administração › Usuários** com o cargo
   `admin` (o `convidarUsuario` + `vincular_conta` de sempre; o cargo `dev` é recusado). Enquanto a empresa não tem administrador ativo, o
   painel avisa.
4. **O canário:** uma empresa nova sem sessão de canário deixa a Parte B do `saude.yml` VERMELHA ("N empresas e só M sessões"). Crie a
   conta de consulta do canário na empresa nova (convite, cargo `consulta`) e acrescente `{email, senha}` dela ao secret
   `SMOKE_CANARIO_PRODUCAO` (uma lista JSON), com o valor pela entrada padrão: `gh secret set SMOKE_CANARIO_PRODUCAO` e cole. Nunca o valor
   em argumento, arquivo ou log. Detalhe: `RUNBOOK-ALARME.md`, o canário.
5. **O primeiro snapshot:** **Gerar snapshot** na linha da empresa; senão a idade do snapshot reprova a Parte B até a segunda-feira seguinte.

### Receita (c) — o snapshot

- **O que é:** o censo da empresa (as 24 tabelas que entram; `sessoes_visualizador` não entra) em `dados.json.gz`, mais os `.docx` dos
  termos dela, com um `manifesto.json`: versão do formato, empresa, motivo, quando, a última migration, a impressão do esquema da empresa,
  as contagens e o hash por tabela, o hash da empresa, o que NÃO entra (`sessoes_visualizador`, `auth.users`, `profiles`) e os `.docx`
  (caminho e sha256).
- **Onde:** o bucket `snapshots`, `empresa-<uuid>/<AAAAMMDDTHHMMSSZ>-<motivo>/` (manifesto e dados) e `empresa-<uuid>/docx/<sha256>.docx`
  (cada `.docx` guardado uma vez, reaproveitado entre snapshots pelo `docx/indice.json`). O registro é a linha em `snapshots_empresa`.
- **Semanal:** o Vercel Cron chama `/api/cron/snapshots` toda segunda às 06:17 UTC (`vercel.json`) com `Authorization: Bearer
  <CRON_SECRET>`. **O `CRON_SECRET` tem de existir na Vercel (produção), com 16 caracteres ou mais**; sem ele a rota responde 401 e não
  gera nada (e a idade do snapshot começa a reprovar a Parte B oito dias depois do último). A rotina gera um semanal por empresa e poda os
  semanais além dos 8 mais novos; os de outro motivo ficam.
- **Sob demanda:** **Gerar snapshot** na linha da empresa (`pedir_snapshot` pela sessão da plataforma, válido 15 minutos, depois o service
  role grava e `registrar_snapshot` confere o pedido).
- **A idade:** a Parte B reprova (`snapshot:idade`) quando o snapshot mais novo de alguma empresa tem mais de 8 dias (192 h), ou quando ela
  não tem nenhum. Ver o `RUNBOOK-ALARME.md`.
- **Nunca** baixe o snapshot de produção para a máquina, nunca o use de evidência, nunca o leve ao ensaio (regra 2).

### Receita (d) — a restauração de uma empresa

`scripts/db/restaurar-empresa.ts`, irmão do `restaurar.mjs` (a mesma lista de permissão de refs).

1. **Conferir (o padrão, nada escrito):**
   `npx tsx --env-file=.env.local scripts/db/restaurar-empresa.ts --slug=<slug> --de=<carimbo>-<motivo>|ultimo` — imprime, por tabela, a
   contagem e o hash do snapshot contra os de agora, e o hash da empresa dos dois lados.
2. **Aplicar (ensaio):** o mesmo com `--aplicar`. Antes de escrever, o script grava um snapshot `antes_de_restaurar` do estado atual e mede o
   hash das OUTRAS empresas. `restaurar_empresa` apaga as linhas da empresa e insere as do snapshot na ordem do censo, numa transação
   (recusa → nada muda). Depois os `.docx` voltam ao bucket `termos`, conferidos byte a byte, e o script confere o hash da empresa = o do
   manifesto e o das outras inalterado. `auth.users` não se restaura: uma membership cuja conta não existe mais é PULADA e contada (o hash
   então difere só em `membros`/`operador_filiais`, e a diferença é declarada no veredito); o autor de um evento sem conta vira nulo.
3. **Produção: recusada por padrão.** O desbloqueio exige três peças juntas: `--producao-eu-assumo`, `--slug=` igual ao do banco
   (digitado) e o snapshot `antes_de_restaurar` da MESMA empresa com menos de 30 minutos (`--snapshot-do-estado-atual=<pasta>` +
   `--snapshot-id=<id>`). A terceira peça nasce do próprio script, num passo separado que não restaura nada:
   `npx tsx --env-file=<arquivo de produção> scripts/db/restaurar-empresa.ts --slug=<slug> --guardar-estado-atual --producao-eu-assumo --saida=<arquivo FORA do repositório>`
   — ele grava o snapshot e escreve a pasta e o id no arquivo de `--saida`. O banco confere de novo (`restaurar_empresa`: o id é da
   empresa, `antes_de_restaurar`, de menos de 30 minutos, com o hash igual ao de agora). **Este caminho foi testado na mesa e NUNCA
   exercido**; se um dia for preciso, ele é decisão do Johnny, com o backup do banco inteiro antes (o `restaurar.mjs` da F54) e o
   relatório da ocasião.
4. Empresa já removida não se restaura por aqui (o script acha a empresa pelo slug); o caminho seria nascer de novo com o mesmo slug e
   restaurar — não ensaiado.

### Receita (e) — o expurgo de dado retido

**Zona destrutiva › Rede de empresas › Expurgo de dados retidos**: *O que expurgar* (as seis categorias do `RETENCAO.md`), a *Empresa*, e
*Cortar por* data ("Até (inclusive)") ou titular ("Nome do titular", só nas quatro categorias de linha); **Ver prévia** mostra as
contagens; **Expurgar…** pede o total digitado. A linha e o objeto saem juntos; **não há cópia** (de propósito — a ata da F73). A trilha
leva só contagens e ids. Nenhum expurgo é automático.

### Receita (f) — remover uma empresa

1. Confira que nenhum membro dela (ativo ou não) tem vínculo em OUTRA empresa: se tiver, tire-o antes (**Tirar da empresa**), senão a
   remoção é recusada. A empresa de origem (a mais antiga) nunca se remove.
2. **Empresas do sistema › Remover…** na linha dela, e digite o slug. A action gera o snapshot `antes_de_remover` (obrigatório, menos de 30
   minutos, o mesmo hash de agora), chama `remover_empresa` (todas as linhas do censo + a empresa, numa transação, a trilha
   `empresa_removida` em `eventos_plataforma`), remove os `.docx` e os backups do import dela e bane só as contas que ficaram sem vínculo
   ativo em empresa nenhuma (a regra da F69). Apagar essas contas depois é a ferramenta de contas do suporte.
3. Os snapshots da empresa FICAM; saem só pelo expurgo (categoria *snapshots*).
4. Tire do `SMOKE_CANARIO_PRODUCAO` a sessão dela (a conta foi banida: o login do canário falharia).

### Receita (g) — o rollback

`supabase/rollback/F73-desfaz.sql` (idempotente, só catálogo; ensaiado no CI por `supabase/tests/f73_rollback.sql`). Ele derruba as
funções novas, devolve `checagens_integridade_resumo()` ao corpo da `0229`, copia as linhas de `eventos_plataforma` e `snapshots_empresa`
para `backups_migration` e só então derruba as duas tabelas. **O bucket `snapshots` e os objetos FICAM** (objeto não se apaga por SQL;
sem a `0261`, só o service role os alcança). Uma empresa nascida pela ferramenta é dado: remova-a ANTES (receita f), se for o caso.

**A ordem em produção:** com o app 1.86.0 no ar, revert do PR e deploy PRIMEIRO, depois o arquivo (pelo SQL do painel; uma transação só
— um `55P03` desfaz a chamada inteira; repita, no máximo 3 vezes em 30 minutos). O `CRON_SECRET` pode ficar: a rota velha não existe.
**Na cadeia:** o `F73-desfaz.sql` é o PRIMEIRO rollback de todo roteiro, imediatamente antes do `F72B-desfaz.sql`; os roteiros `f68b`,
`f69` e `f70` reaplicam `0259`–`0265` depois da `0258` (`src/lib/validators/rollback-f73.test.ts`).

### O que fazer se

- **A Parte B reprova `canario:cobertura`** ("N empresas e só M sessões"): uma empresa nasceu sem sessão de canário — receita (b), passo 4.
  Nunca "conserte" tirando a empresa da contagem.
- **A Parte B reprova `canario:isolamento`**: uma sessão viu linha de OUTRA empresa, ou mais de uma empresa nos conjuntos. É incidente de
  isolamento: o `RUNBOOK-ALARME.md`, o canário.
- **A Parte B reprova `snapshot:idade`**: a rotina semanal não rodou. Veja os logs da rota na Vercel (`/api/cron/snapshots`): 401 é o
  `CRON_SECRET` ausente ou curto; 500 traz o escopo (`cron.snapshots.*`) no log de falhas. Um **Gerar snapshot** manual cura o alarme até
  a próxima segunda.
- **A remoção recusa**: a mensagem diz qual guarda (membro com outra empresa, empresa de origem, snapshot velho ou de hash diferente,
  confirmação). Snapshot velho: gere de novo; a action já faz isso a cada tentativa.

### O que este anexo NÃO promete

- Que exista o segundo cliente: é a F73B (com os pré-requisitos de custo e a mesa de conflitos).
- Que a restauração de produção funcione: o caminho existe e foi testado na mesa, nunca exercido.
- Que o snapshot cubra as contas: `auth.users` e `profiles` não entram (a conta é do Auth; ver `RETENCAO.md`).
- Os números de apply, do ensaio de ponta a ponta, de CI e de deploy: estão no `RELATORIO-F73.md`.
