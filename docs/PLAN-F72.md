# PLAN-F72 — a revogação do piso de leitura

Ordem: [`docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`](prompts/F72-revogacao-do-piso-de-leitura-ultracode.md).
Ficha: `PLANO-MULTIEMPRESA.md` §7, F72 (`:2590`). Branch `f72-revogacao-do-piso-de-leitura`, a partir de `main` em `de0602d7`
(tag `v1.83.0`). Escrito em 10/12/2026, antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`.
Versão `1.84.0`; migrations `0249`–`0253`.

As evidências da Frente A estão em [`f72-evidencias/`](f72-evidencias/): o "antes" dos dois bancos
([`antes/antes-10-12.txt`](f72-evidencias/antes/antes-10-12.txt), com os instrumentos em
[`instrumentos.sql`](f72-evidencias/instrumentos.sql)), os advisors ([`antes/advisors-antes.md`](f72-evidencias/antes/advisors-antes.md)),
o tempo por rota ([`antes/tempo-antes.json`](f72-evidencias/antes/tempo-antes.json), com a régua escrita antes em
[`antes/regua-de-tempo.md`](f72-evidencias/antes/regua-de-tempo.md)) e os quatro censos de `A-censo/`.

---

## 1. Os 16 fatos, remedidos

O cabeçalho da ordem traz 16 fatos medidos às ~09:30. Remedi os que se medem; a coluna "medido" é de hoje, 10:26–10:41.

| # | O fato | Escrito | Medido | Fonte |
|---|---|---|---|---|
| 1 | O estado | `main` `de0602d7`, `v1.83.0`, última `0248` (247 arquivos, gap `0029`), ledger na `0248` nos dois, 1 empresa | igual: `de0602d7`, `package.json` 1.83.0, 247 arquivos, ledger produção 238 linhas (último `20261209155800`), ensaio 245 (`20261209155402`), 1 empresa nos dois | `antes/antes-10-12.txt` (0), (1) |
| 2 | A ficha e as notas | 3 números superados | os três confirmados (16 policies → 19; `0171`–`0174` → `0249`–`0253`; check à parte → passo no job, 10/12-3) | ficha `:2590` |
| 3 | As 19 | todas SELECT/`{authenticated}`/sem `with_check`, 1 texto, = `k_piso_papel` | **igual nos dois bancos**: 62 policies (54 + 8), 23 SELECT em `public`, 19 com o piso, 1 texto distinto, a lista é `k_piso_papel` (19 entradas, `catalogo_policies.sql:411`), `pol_md5` `4b479600…` (= o da F71) | (1); o censo de travas dizia "20 = 19 + profiles" por inferência — **errado**, a lista tem 19 |
| 4 | Storage sem piso | 0 das 8 citam `papel_atual`; só `e_admin()` e `pode_escrever()` citam no corpo | 0 das 8, nos dois; `pode_ler_arquivo_termo` lê por `papel_na_empresa(t.empresa_id)` desde a `0198` | (1); `0198` |
| 5 | A equivalência | os corpos filtram igual | **os cinco corpos vivos = o arquivo, byte a byte, nos dois bancos** (md5 `2ae86edc…`, `ad30c2d1…`, `5e3026b2…`, `8b8aaadf…`, `99785673…`); a prova caso a caso está no §3 | (3) |
| 6 | Os 24 pisos de cargo | 2 SELECT · 10 INSERT · 7 UPDATE · 5 DELETE | igual (regex `\m(e_admin\|pode_escrever)\(\)` no catálogo de produção); 20 com `e_admin()`, 4 com `pode_escrever()` | `A-censo/pisos-de-cargo.md` |
| 7 | As famílias da F66 | `0175`–`0178` | conferido nos cabeçalhos das quatro | §2 |
| 8 | As travas que falam do piso | `catalogo_policies` 20 · `cargo_por_empresa` 24 · `isolamento_tenant` 10 · `papeis_rls` 7 · `plataforma_sem_membership` 7 · `mutacoes.mjs` 31 | igual; no total, 138 ocorrências em 27 roteiros (42 dependem do piso na policy, 91 falam da função, 5 de outro piso) | `A-censo/travas-papel-atual.md` |
| 9 | `using (true)` | os comentários da `0070` dão falso positivo | 34 comandos EXECUTADOS com `using (true)`/`with check (true)`, todos em migrations ≤ `0063`; acima da `0070`, **0**; linhas cruas só em comentário (`0070` 15, `0103` 1, `0112` 1, `0149` 2) | `semComentarios` do classificador |
| 10 | O CI | 396 linhas, 2 jobs, 9 `describe` em `ci-passos.test.ts` | igual | `.github/workflows/ci.yml` |
| 11 | As sessões vivas | Realtime em 3 das 19; o visualizador fora da RLS; o assistente pelas policies | igual (a publication tem `anotacoes`, `lancamentos_item`, `movimentacoes` nos dois bancos) | §5; `A-censo/janela-tres-cenarios.md` |
| 12 | Os documentos | ARQUITETURA `:59`, `:86–87`, `:114`; MATRIZ R-ACC-25/32 | 7 descrições de hoje a reescrever, 35 citações históricas, 15 neutras, em 28 documentos vivos | `A-censo/frases-vivas.md` |
| 13 | `papel_atual()` viva | o app chama pela RPC; `e_admin()`/`pode_escrever()` a usam | igual | `src/lib/auth/acesso.ts`, `rpc.ts` |
| 14 | Os instrumentos | `conta-a-conta.mjs` (F66), `medir-rls.mjs`, o conferidor, o smoke, `medir.mjs` | igual; o `conta-a-conta.mjs` ganha o bloco da F72 (§9) | — |
| 15 | A linha de base | 355 arquivos/10.662 casos; 87 roteiros/1.763; injetor 245; 62 policies; 146/92; advisors 59; 13 checagens; smoke 117/1/0; conferidor 277/0; p50 456,0 ms | catálogo, funções, advisors e checagens iguais (§4); o tempo de hoje: mediana dos p50 das 18 rotas logadas **453,2 ms** (teto 521,2 ms) (`antes/tempo-antes.json`, 10:39–10:41) | (1), (2); advisors |
| 16 | As pendências do Johnny | só lembrete | — | relatório §1 |

**Uma divergência de censo, corrigida pela medida:** o censo de frases afirma que "o piso do bucket `termos` continua depois
da F72" (`RUNBOOK-BANCO.md:127–130`). Não continua desde a F67B: a `0198` trocou o corpo de `pode_ler_arquivo_termo` para
`papel_na_empresa(t.empresa_id) is not null`. O trecho do RUNBOOK descreve a `0129` e está no passado ("intencional até a
F67 fechar por join"); a Frente E o marca como histórico.

**As 13 checagens (a linha travada desta fase):** produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54
· detentor_em_estado_sem_dono 1`, as outras 9 em 0, a 14ª 0; ensaio `operador_sem_filial 1`, o resto 0, a 14ª 1. Os números
travados da F70C/F71, sem deriva.

---

## 2. As 19, os lotes e o Realtime

Cada lote é uma família da F66 (`0175`–`0178`), na MESMA ordem de comandos da migration da família — a ordem de lock que a
F66 já usou em produção. Nenhum lote passa de 4 tabelas (decisão 1).

| Lote | Migration | Tabela | Policy | Família F66 | Realtime |
|---|---|---|---|---|---|
| 1 | `0249_piso_revogado_vocabulario_do_import` | `import_prefixos_patrimonio` | leitura operador | vocabulário (`0177`) | — |
| 1 | | `import_termos_categoria` | leitura operador | vocabulário (`0177`) | — |
| 1 | | `import_termos_estado` | leitura operador | vocabulário (`0177`) | — |
| 1 | | `unidades_apelidos` | leitura operador | vocabulário (`0177`) | — |
| 2 | `0250_piso_revogado_vocabulario_do_cadastro` | `tipos_item` | leitura operador | vocabulário (`0177`) | — |
| 2 | | `motivos` | leitura operador | vocabulário (`0177`) | — |
| 2 | | `kits_modelos` | leitura operador | vocabulário (`0177`) | — |
| 2 | | `filiais` | leitura operador | vocabulário (`0177`) | — |
| 3 | `0251_piso_revogado_registros_e_vinculos` | `membros` | leitura operador | registros e vínculos (`0178`) | — |
| 3 | | `operador_filiais` | leitura operador | registros e vínculos (`0178`) | — |
| 3 | | `relatorios_gerados` | leitura operador | registros e vínculos (`0178`) | — |
| 4 | `0252_piso_revogado_cadastros_do_acervo` | `colaboradores` | leitura operador | cadastros do acervo (`0175`) | — |
| 4 | | `itens` | leitura operador | cadastros do acervo (`0175`) | — |
| 4 | | `termos_gerados` | leitura operador | cadastros do acervo (`0175`) | — |
| 4 | | `anotacoes` | leitura operador | cadastros do acervo (`0175`) | **sim** |
| 5 | `0253_piso_revogado_movimento_do_acervo` | `ativos` | leitura operador | movimento do acervo (`0176`) | — |
| 5 | | `movimentacoes` | leitura operador | movimento do acervo (`0176`) | **sim** |
| 5 | | `pendencias_item` | pendencias_item leitura operador | movimento do acervo (`0176`) | — |
| 5 | | `lancamentos_item` | leitura operador | movimento do acervo (`0176`) | **sim** |

A ordem dos lotes vai do que menos se lê (o vocabulário do import, lido só no `admin/importar`) ao que mais se lê (o
movimento do acervo, com duas das três tabelas do Realtime): se algo surpreender, surpreende primeiro onde ninguém está.

Os 19 `alter policy` trocam só o `using`. O nome, o `to authenticated`, o `for select` e a ausência de `with check` não estão
no comando e não mudam (o `alter policy … using` não toca o resto). O texto escrito é `empresa_id = any (array (select
public.empresas_do_membro()))`; o Postgres o guarda normalizado como
`(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))`.

---

## 3. A equivalência, caso a caso (refeita nos corpos vivos)

Os dois corpos (produção e ensaio = o arquivo da `0225`, §1):

- `papel_atual()` = `'dev'` se `e_plataforma()`; senão o cargo mais forte de `membros m join profiles p on p.id = m.profile_id
  where m.profile_id = auth.uid() and m.ativo and p.excluido_em is null`; senão `NULL`.
- `empresas_do_membro()` = as `m.empresa_id` do MESMO filtro (`m.ativo`, `p.excluido_em is null`, `auth.uid()`) `union` todas as
  empresas se `e_plataforma()`.
- `e_plataforma()` (`0224`) = linha em `plataforma_admins` para `auth.uid()` com o perfil não arquivado.
- `membros.papel` é NOT NULL (enum): uma membership que passa no filtro SEMPRE dá cargo.

A afirmação: para toda sessão, `empresa_id = any (array (select empresas_do_membro()))` verdadeiro ⇒ `papel_atual() is not null`.
Logo `piso ∧ recorte ≡ recorte`, linha a linha, e apagar o piso não muda nenhuma linha para ninguém.

| Sessão | `empresas_do_membro()` | `papel_atual()` | piso ∧ recorte | recorte | Igual? |
|---|---|---|---|---|---|
| membro ativo (perfil vivo) de E₁…Eₙ | {E₁…Eₙ} | o cargo mais forte (não nulo) | linhas de E₁…Eₙ | linhas de E₁…Eₙ | ✓ |
| membro ativo em E₁, desativado em E₂ | {E₁} | o cargo de E₁ | linhas de E₁ | linhas de E₁ | ✓ |
| desativado em todas (`ativo = false`) | ∅ | `NULL` | nenhuma | nenhuma (`= any` de vazio é falso) | ✓ |
| tirado (`0245`: `ativo = false`, `encerrado_em`) | ∅ (cai no `m.ativo`) | `NULL` | nenhuma | nenhuma | ✓ |
| arquivado (`profiles.excluido_em`) | ∅ (cai no `p.excluido_em`) | `NULL` (e `e_plataforma()` falso) | nenhuma | nenhuma | ✓ |
| conta sem membership | ∅ | `NULL` | nenhuma | nenhuma | ✓ |
| plataforma (perfil vivo) | todas | `'dev'` | todas | todas | ✓ |
| plataforma arquivada | ∅ (`e_plataforma()` falso) | `NULL` | nenhuma | nenhuma | ✓ |
| sessão sem `sub` (`auth.uid()` nulo) | ∅ | `NULL` | nenhuma | nenhuma | ✓ |
| `anon` | — (as 19 são `to authenticated`; `anon` não tem policy nem grant de SELECT nelas) | — | — | — | ✓ |
| `service_role` | — (`bypassrls`) | — | — | — | ✓ |

A implicação é estrutural (o mesmo filtro nos dois corpos), não estatística: ela vale para qualquer quantidade de empresas.
As três provas que a ordem pede:
1. **nos corpos vivos** — esta tabela, sobre os md5 do §1;
2. **no CI** — `isolamento_tenant.sql` (duas empresas fictícias, as 19 na bateria 10), `papeis_rls.sql` 4d–4g (o desativado
   não lê), `plataforma_sem_membership.sql` (a plataforma lê as duas), `cargo_por_empresa.sql`, rodados na mesa em CADA parada
   da cadeia (`0248`, `0249` … `0253`) e no CI no estado final;
3. **conta a conta nos dois bancos** — o bloco da F72 (§9), antes de cada lote e depois dele.

---

## 4. Os censos (Frente A)

- **As travas que citam `papel_atual`** ([`A-censo/travas-papel-atual.md`](f72-evidencias/A-censo/travas-papel-atual.md)): 138
  ocorrências em 27 roteiros — 42 dependem do piso NA POLICY (a maioria em `catalogo_policies.sql` e em comentários de
  roteiros que descrevem a leitura), 91 falam da FUNÇÃO (que não muda), 5 de outro piso (`ledger_de_migracoes`, a guarda de
  função). `mutacoes.mjs`: 31 — 15 dependem do piso na policy, 14 da função, 2 de outro piso. Nenhuma das 15 deixa de aplicar
  (os `alter policy` das mutações trocam o texto inteiro); o destino de cada uma está na decisão 9.
- **Os 24 pisos de cargo** ([`A-censo/pisos-de-cargo.md`](f72-evidencias/A-censo/pisos-de-cargo.md)): confirmados no catálogo
  de produção; nenhuma função vigente de `public` chama `e_admin()`/`pode_escrever()` (as quatro que chamaram já não chamam);
  o app não chama nenhuma das duas fora de testes. Insumo da ficha F72B (decisão 11).
- **As frases vivas** ([`A-censo/frases-vivas.md`](f72-evidencias/A-censo/frases-vivas.md)): 28 documentos vivos; 7 descrições
  de hoje a reescrever (ARQUITETURA §4, MATRIZ R-ACC-02/25/32 e a linha da emenda F66, `src/lib/auth/CLAUDE.md`), 35
  citações históricas, 15 neutras. As frases candidatas a `REVOGADAS` na decisão 10.
- **Os advisors** ([`antes/advisors-antes.md`](f72-evidencias/antes/advisors-antes.md)): produção e ensaio iguais em security
  (`rls_enabled_no_policy` 8, `anon_security_definer_function_executable` 2, `authenticated_security_definer_function_executable`
  59, `auth_leaked_password_protection` 1) e em performance (36 / 1 / `unused_index` 6 em produção, 34 no ensaio / 1). Os 59
  são os da F71 depois do apply dela (`versoes_visiveis_desde` somou o 59º; o "58" do censo é o "antes" da F71). Nenhum cita
  uma das 19; a F72 não cria função, então nenhum deles pode mudar.

---

## 5. A ata da janela (os três cenários de sessão viva)

Medido no código, no catálogo e na documentação oficial do Supabase (Realtime/Postgres Changes, pelo Context7); o detalhe
com as linhas de código está em [`A-censo/janela-tres-cenarios.md`](f72-evidencias/A-censo/janela-tres-cenarios.md). O
fundamento dos três: pelo §3, a policy velha e a nova liberam as mesmas linhas para a mesma sessão. O que muda durante a
troca é só o lock.

1. **Realtime** (`RealtimeRefresh`, em `/relatorios/[filial]`, `/itens` e `/itens/historico`): assina só `INSERT` em
   `movimentacoes`, `lancamentos_item` e `anotacoes`, filtrado por empresa; o Realtime autoriza cada evento contra cada
   assinante pela policy de SELECT. Antes, durante e depois: o mesmo evento chega a quem chegava. No pior caso, um INSERT
   que cai nos milissegundos do `alter policy` da tabela dele espera o lock e o "atualizado agora" atrasa um ou dois
   segundos; o evento não se perde (a fonte é a replicação lógica), e o foco da aba refaz o relatório velho de 30 s.
2. **O visualizador** (`ViewerAutoRefresh`, a cada 60 s, na porta `/r/<slug>`): lê por `relatorio_publico_dados`
   (`security definer`, só `anon`), como o dono, sem passar por policy de `authenticated`. A troca não muda nada do que ele
   vê; ele só pode esperar o lock como qualquer leitor (o `anon` tem `statement_timeout` de 3 s — §6, decisão 1, o teto de lock).
3. **O assistente de movimentação** (`/movimentacoes/nova`): lê 9 das 19 no servidor (sessão `authenticated`) e grava por
   `criar_movimentacao_com_itens`, `security invoker` (`0201`): a RLS do operador vale dentro dela, com o mesmo resultado
   antes e depois. Uma submissão no meio da troca espera o lock da tabela e segue.
4. **O lock.** `alter policy` toma ACCESS EXCLUSIVE na tabela até o fim da transação do apply (o `apply_migration` do MCP é
   UMA transação com o ledger — memória). Cada comando leva `lock_timeout` de 2 s: se uma leitura longa segura a tabela, o
   `alter` desiste com `55P03` e NADA do lote fica (a transação inteira volta). O pior caso de retenção, num lote de 4, é a
   primeira tabela presa enquanto as outras três esperam até 2 s cada (~6 s); o caso real são milissegundos (as tabelas
   estão livres fora de uma leitura em curso). Medido no ensaio: o tempo de cada apply (§7).

**A pergunta da ficha — "o que o usuário vê durante a troca?"** Nada que ele consiga distinguir: as mesmas linhas, e no pior
caso um ou dois segundos a mais numa tela que estava lendo a tabela daquele lote naquele instante.

---

## 6. As treze decisões

1. **Os lotes.** Cinco, como o §2: vocabulário do import (4), vocabulário do cadastro (4), registros e vínculos (3), cadastros do
   acervo (4), movimento do acervo (4), cada um na ordem de comandos da migration da família F66. Entre dois lotes o banco
   está num **repouso válido**: cada estado intermediário é provado na mesa (o conta a conta em cada parada — §9 — e os três
   roteiros de isolamento em cada parada — §8) e o catálogo invertido só vale para o estado final (ele afirma "nenhuma
   policy cita `papel_atual()`"; num repouso intermediário a 6a acusaria as que faltam — é o esperado, e o catálogo é
   conferido no CI só na cadeia inteira). O teto de lock por lote (4 tabelas × 2 s) fica abaixo dos 8 s do `authenticated`.
2. **A forma final.** `empresa_id = any (array (select public.empresas_do_membro()))` — a R2 da doutrina do predicado (a função
   dentro de `(select …)`, consumida como conjunto, sem dado da linha). Conferida pelo `predicado-policies.mjs` com as cinco
   migrations no replay: 0 violações, 0 ilegíveis, 233 policies consumidas. Normalizada:
   `(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))` — o texto exato que o catálogo invertido exige.
3. **A classe.** `-- classe: ADITIVA` nas cinco. O classificador (`classificar-migration.mjs`) disse, nas cinco: calculada
   `ADITIVA`, veredito `ADITIVA`, 0 motivos de BACKFILL/DESTRUTIVA, 0 ilegíveis, 0 escritas, 0 trocas, 0 criadas; e
   `conferirMigration` sem achado ("todas as migrations a partir da 0159 passam pela regra"). Nenhuma tupla é reescrita.
4. **O rollback.** Um arquivo só, `supabase/rollback/F72-desfaz.sql`, idempotente (o `alter policy … using (<piso ∧ recorte>)`
   é o mesmo comando em qualquer estado — de antes, do meio ou de depois), na ordem INVERSA dos lotes (`0253` → `0249`, e
   dentro de cada lote a ordem inversa da migration), com `set lock_timeout = '2s'`/`reset lock_timeout` em volta de cada lote,
   sem `begin`/`commit` (roda em autocommit no CI e por `execute_sql` no banco vivo; cada `alter` é atômico). Ele devolve as 19
   ao texto de hoje, byte a byte na forma normalizada. Na cadeia dos rollbacks: o `F72-desfaz.sql` roda **IMEDIATAMENTE ANTES
   do `F71-desfaz.sql`** em todo roteiro que roda o `F71-desfaz.sql` (os `f62`…`f70c` e o `f71_rollback.sql`), e é o
   PRIMEIRO rollback de todos; os roteiros `f68b`, `f69` e `f70` que reaplicam até a `0248` passam a reaplicar `0249`–`0253`
   depois dela. O `f72_rollback.sql` (novo) prova: do estado final → `F72-desfaz` → a impressão do catálogo igual à de antes da
   `0249` (as 19 com o piso, o resto byte a byte) → de novo (idempotente) → reaplicar `0249`–`0253` → o catálogo final; e, de um
   estado INTERMEDIÁRIO (`0249`+`0250` aplicadas, as outras não), o mesmo `F72-desfaz` → o catálogo de antes da `0249`.
5. **A inversão do catálogo.** Em `catalogo_policies.sql`:
   - `k_piso_papel` vira `k_leitura_recorte` (as mesmas 19), e a 6a se inverte: **nenhuma** policy de `public` ou de `storage`
     cita `papel_atual` (contagem 0, pelo `pg_policies` dos dois esquemas, `qual` e `with_check`); a 6a-bis-F72 (nova) exige que
     as 19 sejam EXATAMENTE `SELECT`, `{authenticated}`, permissivas, sem `with_check`, com o `qual` IGUAL ao texto normalizado do
     recorte (igualdade de texto, como a 6a-ter faz para `profiles`) — e que o nome seja o de hoje;
   - a 6b (as três de cargo não afrouxam) e a 6c (toda policy de SELECT de `public` está numa lista) ficam, com a lista nova;
   - o cabeçalho "O PISO DE LEITURA CONGELADO" vira história datada (o que era, até a F72) seguida da regra de hoje;
   - no bloco 6 (16a), a tabela-verdade `k_recorte_classe` perde `papel_atual:empresas_do_membro` e ganha
     `empresas_do_membro:empresas_do_membro` — a classe da leitura passa a ser reconhecida pelo próprio recorte — **só para
     SELECT**: uma policy de escrita que cite só `empresas_do_membro()` continua reprovando (como "a classe da leitura só vale
     para SELECT"), para que a lista nova não afrouxe a 16a; a 16g (árvores sintéticas) ganha o caso;
   - o `k_funcoes_acesso` do bloco do Storage fica (ele lista funções que as policies de storage PODEM citar; `papel_atual`
     sai dele se nenhuma policy de storage a cita e a asserção é nos dois sentidos — decidido na implementação pelo que a
     asserção afirma, registrado no relatório).
6. **A trava de `using (true)`.** Um teste de mesa (`src/lib/validators/using-true-f72.test.ts`) varre `supabase/migrations/`
   com o lexer do classificador (`comandosExecutados`, que já descarta comentário e corpo de função não executado) e reprova
   qualquer comando EXECUTADO `create policy`/`alter policy` com `using (true)` ou `with check (true)` — em qualquer caixa,
   com espaços ou parênteses a mais — em migration de número maior que `0070`, inclusive as futuras. Sem exceção nominal: a
   medida dá 0 ocorrências acima da `0070`. O teste prova o falso positivo evitado: a `0070` (15 linhas cruas em comentário)
   passa, e uma migration sintética com o mesmo texto EXECUTADO reprova.
7. **O passo do CI.** No job `banco-sem-docker`, o passo **"Isolamento entre empresas"**, com
   `bash scripts/db/rodar-roteiros.sh supabase/tests/isolamento_tenant.sql`, imediatamente ANTES de "Rodar os roteiros de
   teste SQL…" (depois do "Determinismo"), sem `if:`, sem `continue-on-error`, sem `|| true`. O passo cheio continua rodando
   o `isolamento_tenant.sql` também (o roteiro é `begin; … rollback;` — rodar duas vezes é inócuo; o custo, medido no CI, entra
   no relatório). `ci-passos.test.ts` ganha o describe 10: o passo existe no job certo, pelo nome exato; vem antes do passo
   cheio e do injetor; roda o roteiro certo; não tem `if:` nem `continue-on-error` nem `|| true`; o passo cheio não exclui o
   roteiro (nenhum filtro que o tire).
8. **O conta a conta.** O bloco `do $f72$` do `conta-a-conta.mjs` (§9): o mesmo bloco antes (emulado) e depois (real) de cada
   lote, nos dois bancos, com sabotagem uma vez no ensaio (no primeiro lote). Universo: toda conta do Auth com perfil (ativa,
   desativada, tirada, arquivada, sem membership, plataforma) e a sessão sem conta; tabelas do catálogo (as de `public` com
   `empresa_id` e policy de SELECT que não é de cargo — 19 —, escolhidas SEM olhar o recorte). Corridas contadas à parte. Teste
   de mesa: `conta-a-conta.test.mts` (describe 7) e a prova na mesa PGlite
   ([`C-mesa/conta-a-conta-mesa.txt`](f72-evidencias/C-mesa/conta-a-conta-mesa.txt)).
9. **O injetor.** Mutações novas: (a) o piso de volta numa das 19 (`alter policy … using ((select public.papel_atual()) is not
   null and <recorte>)`) → `catalogo_policies.sql` acusa na 6a; (b) o recorte trocado por `true` numa das 19 → 6a-bis-F72 e
   `isolamento_tenant.sql` acusam; (c) uma policy de escrita só com o recorte (a classe da leitura fora do SELECT) → 16a acusa.
   O destino das 31 citações de `papel_atual` em `mutacoes.mjs`: as 14 de FUNÇÃO e as 2 de outro piso ficam; as 15 que dependem
   do piso na policy são lidas uma a uma — a que ainda aplica e ainda é detectada fica; a que passou a ser detectada só por
   outro rótulo tem o `derruba` corrigido; a que perdeu o sentido (o censo aponta a `f69b-piso-sem-ramo-da-plataforma`, que
   deixa de afetar as 19) é REESCRITA para ter efeito de novo, nunca apagada. O teto sai de 245 para o número exato que o
   injetor contar (registrado no relatório).
10. **As frases revogadas.** Entram em `REVOGADAS` da `docs-vivos.test.ts`, com o porquê e a migration (`0249`–`0253`):
    `em and com o piso` e `em conjuncao com o piso` (a leitura das 19 não tem mais o piso em AND), `13 + 1` (a contagem da
    R-ACC-25, superada desde a F67B), `19 policies de select` (o número da leitura PELO PISO). `piso de leitura` NÃO entra: ele
    é o nome da fase e de documentos datados, e continua em frases verdadeiras ("a F72 revogou o piso de leitura"). A expressão
    `papel_atual() is not null` NÃO entra: ela continua viva como guarda de função (`checagens_integridade_resumo`,
    `ledger_de_migracoes`). As citações históricas que contêm uma frase revogada entram em `CITACOES` com a contagem exata. As
    7 descrições de hoje são reescritas antes (Frente E), e só então a lista fica verde.
11. **A ficha F72B.** Escrita no `PLANO-MULTIEMPRESA.md` depois da F72, com o censo dos 24 (2 SELECT, 10 INSERT, 7 UPDATE, 5
    DELETE; 20 por `e_admin()`, 4 por `pode_escrever()`), a implicação a provar (`empresa_id ∈ empresas_de_admin()` ⇒
    `e_admin()`; `empresa_id ∈ empresas_de_escrita()` ⇒ `pode_escrever()`), o que a F72 deixa pronto (o bloco conta a conta,
    o passo de isolamento, a trava de `using (true)`) e as perguntas ao Johnny (apagar ou só deixar de usar `e_admin()` e
    `pode_escrever()`).
12. **A versão e o registro.** `1.84.0` (fase → MINOR). A entrada do `registry.ts`, em linguagem de operador, duas frases
    honestas sobre o efeito: o que cada pessoa vê nas telas não muda; a regra que decide o que cada um lê ficou com uma peça a
    menos, a da empresa, a mesma que já decidia. Sem "nada mudou para você".
13. **O comentário de `papel_atual()`.** Fica como está, sem `comment on function`: "Só vale pareado numa policy com o termo de
    empresa" continua verdade — a função ainda vive pareada em 24 policies (dentro de `e_admin()`/`pode_escrever()`) e o app a
    chama só para mostrar o cargo. Mudar o comentário é DDL de função, fora da ordem ("nenhuma função muda"). A nota vai na
    emenda F72 da MATRIZ.

---

## 7. A ordem das migrations, dos applies e do rollback

- **Arquivos:** `0249` → `0250` → `0251` → `0252` → `0253` (§2). Cada um com o cabeçalho `-- classe: ADITIVA`, o porquê, o
  lock, o que não muda, `set lock_timeout = '2s'`, os `alter policy`, `reset lock_timeout`, a verificação pós-apply e o
  `ROLLBACK` no rodapé (o comando de volta de cada tabela, e o ponteiro para o `F72-desfaz.sql`). Um commit por migration,
  cada um com `npm run db:lock`.
- **Ensaio** (pelo MCP `apply_migration`, o texto exato do arquivo, md5 conferido): para cada lote, o conta a conta ANTES
  (emulado; no lote 1, também a sabotagem), o apply, a checagem de catálogo por nome (bloco 4 de `instrumentos.sql`:
  as 19 existem, quantas na forma do recorte, quantas com o piso, `pol_md5_resto` das 43 de fora igual, `fn_md5` igual, o
  ledger), o conta a conta DEPOIS (real). Depois do último: `notify pgrst`, advisors, as 13 checagens, o conferidor (0 recusadas).
- **Produção:** dentro de 24 h do commit das migrations, o mesmo roteiro lote a lote, `lock_timeout` de 2 s, no máximo 3
  tentativas em 30 min por lote (sem o lock: para e deixa o comando no topo do relatório). Depois do último: as 13 checagens,
  o smoke a partir da branch, o conferidor, os advisors, a paridade com o ensaio, o tempo por rota (régua escrita antes).
- **Rollback:** `supabase/rollback/F72-desfaz.sql` pelo `execute_sql` com o conteúdo EXATO do arquivo testado no CI. Ordem
  inversa: `0253` (lancamentos_item, pendencias_item, movimentacoes, ativos) → `0252` (anotacoes, termos_gerados, itens,
  colaboradores) → `0251` (relatorios_gerados, operador_filiais, membros) → `0250` (filiais, kits_modelos, motivos,
  tipos_item) → `0249` (unidades_apelidos, import_termos_estado, import_termos_categoria, import_prefixos_patrimonio). Não
  toca o ledger: as linhas `0249`–`0253` ficam (a sonda de efeito é o catálogo, ADR-003); um reapply depois do desfaz é o
  mesmo `alter policy` de novo.

---

## 8. A mesa entre os lotes

Para cada parada da cadeia (`0248`, `0249`, `0250`, `0251`, `0252`, `0253`) na mesa PGlite (o dump `base-0248` estendido
lote a lote): `isolamento_tenant.sql`, `papeis_rls.sql`, `plataforma_sem_membership.sql`, com a saída real em
`f72-evidencias/C-mesa/`. O catálogo invertido só no estado final (e, de propósito, vermelho a partir de `0248`, a evidência
da trava vermelha em `B-travas/`). Depois, a suíte inteira e o injetor na mesa antes do push; o CI é a autoridade (as três
diferenças de ambiente da mesa: ICU, `pg_locks`/fuso, md5 de `prosrc`).

---

## 9. A prova conta a conta (o bloco da F72)

`node scripts/perf/conta-a-conta.mjs gerar --alvo ensaio|producao --ref <ref> --fase f72-antes|f72-depois [--sabotar] --dir <fora>`
grava o bloco e o invólucro do canal; o bloco vai pelo `execute_sql` do MCP; `analisar` lê a resposta e grava o JSON em
`f72-evidencias/G-ensaio/` e `G-producao/`.

O bloco (`do $f72$ … raise exception 'F72_CONTA %'`, só leitura, validado byte a byte):
1. o banco confirma o alvo (`rotulo_de_ambiente()`), a sabotagem só no ensaio;
2. as tabelas do catálogo (as de `public` com `empresa_id` e policy de SELECT que não cita `e_admin`/`e_dev`) e quantas ainda
   citam o piso; o total de cada uma como o dono;
3. as contas (todo perfil com conta no Auth, mais a sessão sem `sub`) e as classes delas (ativas, plataforma, desativadas,
   tiradas, arquivadas, sem membership, sem piso) — só contagens; com as claims de cada conta, como o dono: o recorte sozinho
   e o piso ∧ o recorte, no MESMO statement, por tabela; e a implicação (`empresas_do_membro()` não vazio com `papel_atual()`
   nulo é violação);
4. como `authenticated`, com as claims de cada conta, o `count(*)` pela policy VIVA;
5. as divergências: visto × recorte (a prova emulada, enquanto a policy tem o piso), visto × piso (a prova real, depois que
   ela saiu), os oráculos entre si, a conta sem piso que lê alguma linha, e o universo ≠ 19; a corrida à parte.

Na mesa (PGlite, duas empresas fictícias, 8 contas + a sessão sem conta, uma linha por tabela por empresa): **0 divergência em
todas as seis paradas da cadeia**; a sabotagem do instrumento dá 2; `tipos_item` com `using (true)` dá 21; `motivos` só com o
piso dá 6; o alvo trocado é recusado pelo banco. A primeira versão do bloco escolhia as tabelas pela policy que cita o recorte
— e uma policy sabotada SAÍA do universo (18 tabelas, 0 divergência): o furo que a mesa achou, corrigido antes de qualquer
banco vivo (o universo sem olhar o recorte, e o veredito exige 19).

---

## 10. Os documentos (Frente E)

- `MATRIZ-REGRAS.md`: a emenda F72 (a leitura das 19 é o recorte sozinho; a implicação; o catálogo invertido; `force row level
  security` reafirmado como proibido — o dono/`service_role` seguem fora da RLS por desenho; o comentário de `papel_atual()`
  fica, decisão 13); R-ACC-02/25/32 e a linha da emenda F66 reescritas para o estado de hoje.
- `ARQUITETURA.md` §4 (`:59`, `:86–89`, `:114`): a leitura pelo recorte; o piso como história.
- `ADR-002` e a spec §3: só onde o censo achou (o censo não achou descrição de hoje no ADR-002 nem na spec §3; nada a mudar).
- Os `CLAUDE.md` aninhados: `src/lib/auth/CLAUDE.md` (a linha da leitura), `supabase/CLAUDE.md` (a frase "o piso só vale
  pareado numa policy" — vira "não está em policy de leitura nenhuma desde a F72"; a cadeia de rollback ganha o `F72-desfaz`).
- `docs-vivos.test.ts`: as REVOGADAS e as CITACOES da decisão 10.
- `RUNBOOK-BANCO.md`: o Anexo F72 (o apply lote a lote, o rollback, a ordem da cadeia); o trecho `:127–130` marcado como da
  `0129`/até a F67B.
- `PLANO-MULTIEMPRESA.md`: a ficha F72 reescrita com o escopo real (19, não 16; o Storage já sem piso; `0249`–`0253`; o passo
  no job, não check à parte); a ficha F72B (decisão 11); as notas para a F73; a linha do §11.
- Índices: `docs/README.md`, `CHANGELOG.md` (com versão), a ata em `DECISOES.md` (data · contexto · escolha · motivo) e o
  `DECISOES-INDICE.md` regenerado pelo script.

---

## 11. Os commits, as réguas e o que fica de fora

**Ordem dos commits:** (1) as travas vermelhas, com a evidência em `B-travas/`; (2) o instrumento conta a conta e o teste de mesa;
(3) as migrations `0249`–`0253`, uma por commit, cada uma com `npm run db:lock`; (4) o rollback e a cadeia; (5) o passo do CI;
(6) os roteiros do censo; (7) o injetor; (8) os documentos, um commit por documento grande; (9) a versão. Pushes agrupados; o
PR em rascunho no primeiro push que precisa de CI.

**Réguas** (não sobem): o tempo por rota (`antes/regua-de-tempo.md`, a da F71); o custo (`medir-rls.mjs`, as formas com a RLS
no plano, produção, antes e depois do último lote — a expectativa é igual ou menor, um initplan a menos por policy); as 13
checagens (não sobem); smoke 0 falha; conferidor 0 recusadas; advisors sem achado novo que cite uma das 19.

**Fora:** a F72B (os 24 pisos de cargo — só censo e ficha); a F73; qualquer função criada, recriada ou apagada; qualquer
policy fora das 19 (as de escrita, `profiles`, `_bkp_relatorios_gerados_f6a`, as 8 do Storage); a porta pública; o código do
app em `src/` (só o registro de versões, testes e — se a decisão 6 extraísse — o filtro de comentário; ela não extrai: o
filtro já é exportado pelo classificador); a proteção da `main`; em `.github/workflows/**`, só o passo novo do `ci.yml`.

---

## 12. O SHA de código congelado (Frente F, passo 3)

**`b71f4ab5`** (10/12/2026 12:02) — o último commit do PR que toca `src/**`, `scripts/**`, `supabase/**` ou `.github/**`, depois
da revisão adversarial e das correções dela. Sobre ele: `npm run test` 357 arquivos / 10.813 casos verdes, `tsc --noEmit` e
`npm run lint` limpos, `npm run build` limpo (12:02:55–12:03:21), injetor na mesa 253 mutações / 0 problema. Daqui até o merge,
neste PR, só `docs/**`, os `CLAUDE.md` aninhados e o `CHANGELOG.md`.
