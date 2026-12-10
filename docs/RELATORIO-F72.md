# RELATÓRIO F72 — A revogação do piso de leitura (v1.84.0)

*10/12/2026 · ordem: [`docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`](prompts/F72-revogacao-do-piso-de-leitura-ultracode.md)
· plano: [`PLAN-F72.md`](PLAN-F72.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-10 · F72 (v1.84.0)) · branch
`f72-revogacao-do-piso-de-leitura` · PR de código [#122](https://github.com/vmatusita/ti-wap-inventory-control/pull/122) ·
migrations `0249`–`0253` (ADITIVAS, sem contração) · evidências: [`f72-evidencias/`](f72-evidencias/).*

> **Estado: ENTREGUE em 10/12, v1.84.0 no ar** (`/api/saude`: `1.84.0` · `5278dc6` · ok, às 12:54:39). As cinco migrations
> estão no ar no ensaio (12:13–12:18) e em produção (12:21–12:26). Não há contração. A tag `v1.84.0` vai no merge do PR de
> documentação que traz este fecho.
> - **O código:** congelado em `b71f4ab5`. CI verde em `c2c24ada` (o código congelado + docs), run 48575467632, com
>   `verificar` e `banco-sem-docker` verdes. O passo novo "Isolamento entre empresas" rodou em 0,4 s com 53 asserções.
> - **O ensaio** (12:11–12:20): o "antes" refeito igual ao da manhã; os cinco lotes, um de cada vez, cada um com o catálogo igual ao
>   calculado na mesa, o resto do catálogo e os corpos de função byte a byte, o ledger com o texto exato do arquivo e o **conta a
>   conta real com 0 divergência**; a sabotagem do instrumento no 1º lote acusou 3 divergências; o "depois" igual ao "antes" em tudo
>   o que não é das 19; os advisors sem achado novo; o conferidor com 0 recusadas.
> - **Produção** (12:21–12:35): o "antes" refeito; os cinco lotes com as mesmas provas (o `pol_md5` de cada lote = o do ensaio = o
>   da mesa); o conta a conta real com **0 divergência a cada lote** (14 contas reais + a sessão sem conta, 285 leituras); as 13
>   checagens nos números travados; os advisors iguais; o smoke da branch com 117 OK · 1 aviso · 0 falha (o mesmo de antes do
>   apply); o conferidor com 277 pontos e **0 recusadas, 0 reprovados**; o tempo por rota **dentro da régua** (mediana dos p50
>   logados 453,2 → 428,3 ms; teto 521,2) e o custo da RLS medido (o `InitPlan` do piso saiu do plano; a execução da leitura real
>   ficou igual ou menor nas quatro células).
> - **O merge e o deploy:** o merge normal do #122 às 12:53:54 (`5278dc68`), com o CI do último commit verde (`fa40c531`,
>   run 48584635857) e o estado CLEAN. Depois do deploy, em série:
>   - o smoke da `main`, sem flag: 117 OK · 1 aviso (o do kit) · 0 falha, o mesmo de antes do apply;
>   - o tempo dentro da régua na primeira medida: a mediana dos p50 logados foi de 453,2 para 394,7 ms (razão 0,871; teto
>     1,15), com 0 rotas acima do teto;
>   - a Parte B (run 48586675815): igual à execução agendada de hoje cedo, de antes dos applies (run 48516293338), linha a
>     linha, com uma única diferença: a deriva termina na `0253`, sem pendente. O vermelho é pelos mesmos 2 achados do #84.
> - **Nenhum rollback nesta run.** Nenhuma função de escrita rodou em produção. O `F72-desfaz.sql` só rodou no CI e na mesa.

A fase muda o texto de 19 regras de leitura do banco e mais nada:
- **Antes:** cada uma das 19 lia `(select public.papel_atual()) is not null and empresa_id = any (array (select
  public.empresas_do_membro()))` — o "piso" (ter cargo) E o "recorte" (as empresas de que você é membro).
- **Depois:** cada uma lê só o recorte, `empresa_id = any (array (select public.empresas_do_membro()))`. O nome, o comando
  (`SELECT`), o papel (`authenticated`) e a tabela de cada policy não mudaram.
- **Por que nada muda para ninguém:** o recorte só é não vazio para quem tem membership ativa com perfil não arquivado, ou para a
  plataforma — e nesses dois casos o piso já era verdadeiro. O piso era redundante (PLAN §3, a prova caso a caso); a fase prova
  isso em dados, conta a conta, antes e depois de cada lote, nos dois bancos.

**Para a WAP, nada muda:** as mesmas linhas em toda tela (o conferidor, o smoke e o conta a conta), as 13 checagens nos números
travados, as 146 funções e as 43 policies de fora byte a byte, o tempo das páginas dentro da régua.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e use o sistema.** Abra Ativos, Movimentações, Itens e um relatório: as mesmas linhas de
   ontem. A F72 não mudou tela nenhuma; mudou o texto de 19 regras de leitura do banco, que já davam o mesmo resultado.
2. **Abra `/api/saude`**: `1.84.0` e o commit do merge.
3. **No dia seguinte**, confira a execução agendada da Parte B do `saude.yml`: a deriva sem pendente (a `0253` como a mais nova
   no ledger) e as 13 checagens nos números travados (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
   detentor_em_estado_sem_dono 1`, as outras 0). A Parte B segue vermelha pelos 2 achados de dados do #84, como antes da fase.
4. **Leia a ficha F72B** (`PLANO-MULTIEMPRESA.md` §7, "F72B — Os pisos de cargo"). Ela é só o censo e a pergunta, não uma
   ordem: 24 policies com piso de CARGO (20 por `e_admin()`, 4 por `pode_escrever()`; 2 SELECT, 10 INSERT, 7 UPDATE, 5 DELETE).
   As cinco perguntas que ela deixa para você:
   1. apagar `e_admin()` e `pode_escrever()` (DDL de função, numa contração) ou só deixar de usá-las em policy (`alter policy`,
      reversível em segundos)?
   2. `papel_atual()`: manter para o app mostrar o cargo, ou apagar também?
   3. os comentários que citam essas policies no app são atualizados na F72B ou numa fase de documentos?
   4. basta a prova lógica do censo, ou a ordem exige o ensaio em banco antes do apply? (a recomendação é as duas, como na F72)
   5. confirmar que não existe arquivamento de EMPRESA (só de perfil e de conta).
5. **`git diff v1.83.0 v1.84.0 --stat`**.
   - **Devem aparecer:** `supabase/migrations/0249`–`0253` com o `migrations.lock.json`; `supabase/rollback/F72-desfaz.sql`;
     `supabase/tests/catalogo_policies.sql` (invertido), `f72_rollback.sql` (novo), os `f6x/f7x_rollback.sql` com o
     `F72-desfaz.sql` na cadeia e os roteiros com a descrição do piso reescrita; `.github/workflows/ci.yml` (só o passo
     "Isolamento entre empresas"); `src/lib/ci-passos.test.ts`, `src/lib/validators/**` (o catálogo, a trava de `using (true)`,
     os rollbacks); `scripts/perf/conta-a-conta.mjs` e o teste; `scripts/db/mutacoes.mjs` e o teste; `scripts/docs/docs-vivos.test.ts`;
     `src/lib/versoes/registry.ts`, `package.json`, `CHANGELOG.md`; os `CLAUDE.md` de `supabase/` e `src/lib/auth/`; `docs/**`.
   - **Não devem aparecer:** migration antiga alterada, corpo de função, policy fora das 19, `src/app/**`, `src/components/**`,
     `AGENTS.md`, `scripts/smoke/linha-de-base.json` com número maior, `package-lock.json`, entrada antiga do registry.
6. **Abra [`f72-evidencias/`](f72-evidencias/)**: `antes/` (o "antes" dos dois bancos, a régua, o tempo, a RLS medida),
   `A-censo/` (os censos), `B-travas/` (os vermelhos), `C-mesa/` (o conta a conta e o isolamento por parada), `D-injetor/` (a
   mesa do injetor), `E-rollback/` (a cadeia), `F-docs/` (as frases), `G-ensaio/` e `G-producao/` (os lotes, as provas, o smoke,
   o conferidor, o tempo e o custo), `depois/` (o build) e `H-sabotagens/` (as sabotagens A–G).

## 1.2 O rollback, se precisar

O `F72-desfaz.sql` devolve as 19 policies de leitura ao texto de antes (o piso `(select public.papel_atual()) is not null` por
extenso, com o recorte), na ordem inversa dos lotes (`0253` → `0249`), cada lote entre `set lock_timeout = '2s'` e `reset
lock_timeout`. É idempotente, só catálogo, não toca o ledger e volta de qualquer estado (do final e de um intermediário: CI,
`supabase/tests/f72_rollback.sql`; RUNBOOK-BANCO, Anexo F72).

1. **Se o app novo já estiver no ar**, primeiro o revert do PR de código e o deploy: `git revert -m 1 <merge do PR>`, um PR com o
   revert e o merge normal; confira `/api/saude` com `1.83.0`. O app da `1.84.0` não depende do texto das policies (só a
   versão muda), mas a ordem da fase é essa e fica.
2. **Depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F72-desfaz.sql`](../supabase/rollback/F72-desfaz.sql) pelo SQL
   do painel (ou o `execute_sql`), primeiro no ensaio e depois em produção. Sem `begin`/`commit`; pelo `execute_sql` o arquivo
   inteiro é UMA transação: se o lock não vier em 2 s (`55P03`) ou houver deadlock (`40P01`), a chamada inteira se desfaz —
   repita, ou mande um bloco de lote por chamada. Não suba o timeout.
3. **Se for preciso descer mais** (F71), o `F72-desfaz.sql` vem ANTES do `F71-desfaz.sql`, nunca depois.
4. **Os documentos não precisam de rollback:** são texto; o revert do PR os devolve junto.

## 1.3 As pendências que continuam suas (das fases anteriores)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84; a Parte A, pela sonda sem as variáveis `SMOKE_SUPABASE_*`
  no ambiente do workflow — o #103, que esta fase não toca).

O passo a passo de cada uma está nos relatórios da F68B, da F69 e da F70C.

## 1.4 Lembretes

- O próximo prompt é o da **F72B** (os 24 pisos de cargo) ou o da **F73** (o piloto), conforme você decidir.
- O diagnóstico do **#84** continua como entrega avulsa.
- O **seed com duas empresas** (16/11-4) continua no backlog.

---

# 2. A tabela de tempo

Horário de Brasília. Os horários com segundos são da saída do `date`, do ledger, do `now()` das consultas ou do log do CI. Os de
minuto vêm do commit ou do arquivo de evidência.

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada e commitada (`6cb2d02f`), com a `main` em `v1.83.0` (`de0602d7`) | 10:2x | 10:26 |
| Frente A: o "antes" dos dois bancos (catálogo, 13 checagens, corpos; `antes/antes-10-12.txt`), a régua escrita antes do tempo, o tempo "antes" (10:39:25–10:41:45), os censos, o PLAN (`1f2ac3f9`) | 10:26 | 10:50 |
| Frente B: as travas vermelhas (`0fe2ecc1`, [`B-travas/`](f72-evidencias/B-travas/)) | 10:50 | 10:59 |
| Frente C: o conta a conta (`74906ea0`), as `0249`–`0253`, uma por commit com `db:lock` (10:59:21–10:59:36), o `F72-desfaz.sql` (`04e07551`), o passo do CI (`4cea8e68`) | 10:59 | 10:59 |
| O "antes" conta a conta EMULADO nos dois bancos (0 divergência) e a sabotagem do instrumento no ensaio (3 divergências), o `medir-rls` "antes" (11:03–11:06), o smoke da branch contra produção ANTES do apply (11:09:46–11:10:33: 0 falha) (`e3937d85`) | 11:0x | 11:11 |
| Frente D e E (um workflow de três agentes): os roteiros, o injetor, a lista da F38, a emenda da MATRIZ, a ARQUITETURA, o RUNBOOK, as fichas, a ata, as frases revogadas; a versão `1.84.0` (`1b40ea23` … `94abc968`) | 11:0x | 11:21 |
| A suíte completa da mesa PGlite (88 roteiros, 1.779 asserções; 5 vermelhos de ambiente) (11:15:43–11:17:05); `npm run test` #1 (11:17:11–11:19:49: 1 falha da `f38`, corrigida); o build (11:22:08–11:23:20), o lint e o typecheck (até 11:25:50); o push e o PR #122 em rascunho | 11:15 | 11:26 |
| O CI #1 sobre `94abc968`: verde (`verificar` 4m52s, `banco-sem-docker` 6m21s; o passo novo < 1 s) | 11:26 | 11:32 |
| A revisão adversarial (cinco lentes + céticos, pelo SHA `94abc968`) | 11:22 | 11:34 |
| As correções da revisão (`c5fb5b62`, `ffb53d1d`, `627a5ed5`, `2e181e9f`, `2baf2771`) e o agente da 4n/16a/quatro mutações (`b71f4ab5`); `npm run test` #2 (11:41:52–11:45:52: 5 falhas do agente ainda em curso) e #3 (11:57:56–12:01:40: 357 arquivos, 10.813 casos, verde) | 11:35 | 12:02 |
| O SHA de código congelado `b71f4ab5` (12:02:45); o build sobre ele (12:02:55–12:03:21); o PLAN §12 e a ata (`c2c24ada`, 12:03:31); o push | 12:02 | 12:04 |
| O CI #2 sobre `c2c24ada` (= o código congelado + docs): verde, run 48575467632 (`verificar` 12:03:44–12:07:37; `banco-sem-docker` 12:03:44–12:12:45; o passo "Isolamento entre empresas" 12:05:52, 0,43 s) | 12:03 | 12:12 |
| O ENSAIO: o "antes" refeito (12:11:06), os cinco lotes (ledger 12:13:17 · 12:15:01 · 12:16:03 · 12:17:04 · 12:18:05), a prova e o conta a conta real de cada um, a sabotagem no 1º (12:14), o `notify` (12:18:58), os advisors, o "depois" (12:19:29), o conferidor (12:19–12:20:18) | 12:11 | 12:20 |
| PRODUÇÃO: o "antes" refeito (12:21:03), os cinco lotes (ledger 12:21:37 · 12:22:48 · 12:23:51 · 12:24:51 · 12:25:52), a prova e o conta a conta real de cada um (o último 12:26:42), o `notify`, os advisors, o "depois" (12:27:05) | 12:21 | 12:27 |
| PRODUÇÃO, em série: o smoke da branch (12:27:25–12:28:02), o conferidor (12:28:19–12:29:02), o tempo por rota (12:29:22–12:31:34), o `medir-rls` "depois" (12:32:50–12:35:30) | 12:27 | 12:35 |
| As evidências (sabotagens D e G, conferidor, células da MATRIZ), este relatório, a suíte cheia de novo (12:42:58–12:45:30: 357/10.813), o lint, o typecheck, o contraste e o `verificar:actions`; o commit `fa40c531`, o push e o #122 fora de rascunho | 12:35 | 12:47 |
| O CI sobre `fa40c531`: verde, run 48584635857 | 12:47 | 12:53 |
| O merge normal do #122 (`date` 12:53:49; `5278dc68` às 12:53:54) e o deploy (`/api/saude` `1.84.0` · `5278dc6` às 12:54:39) | 12:53 | 12:54 |
| O smoke sem a flag, da `main` (`date` 12:54:47–12:55:33: 0 falha) e depois o tempo por rota (`date` 12:55:37–12:57:40: dentro da régua), em série | 12:54 | 12:57 |
| A Parte B disparada à mão (`date` 12:57:45; run 48586675815) | 12:57 | 12:59 |
| A evidência do pós-deploy, a ficha, os índices, o fecho deste relatório e o PR de documentação | 13:00 | o horário do merge está no PR |
| O PR de documentação, o CI, o merge normal e a tag anotada `v1.84.0` no commit do merge | — | no PR de documentação |

As migrations foram commitadas às 10:59:21–10:59:36 e o último apply de produção foi às 12:25:52: **1 h 26 min**, dentro das 24 h
da ordem (prazo 11/12 10:59).

**Quantas vezes:**
- **`npm run test` cheio na mesa:** 4 (o 2º com um agente ainda escrevendo; o 3º sobre o código congelado, verde; o 4º com as
  evidências e o relatório, verde);
- **o build:** 2 (11:22 sobre `94abc968`; 12:02 sobre `b71f4ab5`, colado no §10.3);
- **o CI na branch do código:** 3 runs, os três verdes — `94abc968` (run 48567760470), `c2c24ada` (run 48575467632) e
  `fa40c531` (run 48584635857); depois, o CI do PR de documentação e a Parte B disparada uma vez;
- **a mesa PGlite:** a cadeia até a `0253`, a suíte completa uma vez, os 18 roteiros de rollback e o injetor da fase;
- **os applies:** 10 (5 no ensaio, 5 em produção), nenhum repetido, nenhum `55P03`;
- **o conta a conta real:** 10 (um por lote por banco) + 1 sabotada no ensaio; o emulado: 3 (ensaio, ensaio sabotado, produção).

---

# 3. O que mudou, por arquivo e por quê

**O banco (Frente C).**
- `supabase/migrations/0249`–`0253` (cinco, ADITIVAS, uma por lote): só `alter policy "<nome>" on public.<tabela> using
  (empresa_id = any (array (select public.empresas_do_membro())));`, um comando por tabela, na ordem de comandos da família F66
  (`0175`–`0178`), entre `set lock_timeout = '2s';` e `reset lock_timeout;`, com o `ROLLBACK` no rodapé. `migrations.lock.json`
  regravado por `npm run db:lock` no commit de cada uma. Os lotes:
  - `0249` vocabulário do import: `import_prefixos_patrimonio`, `import_termos_categoria`, `import_termos_estado`, `unidades_apelidos`;
  - `0250` vocabulário do cadastro: `filiais`, `kits_modelos`, `motivos`, `tipos_item`;
  - `0251` registros e vínculos: `membros`, `operador_filiais`, `relatorios_gerados`;
  - `0252` cadastros do acervo: `anotacoes`, `colaboradores`, `itens`, `termos_gerados`;
  - `0253` movimento do acervo: `ativos`, `lancamentos_item`, `movimentacoes`, `pendencias_item`.
- `supabase/rollback/F72-desfaz.sql` (novo): as 19 de volta ao texto de antes (piso ∧ recorte), ordem inversa dos lotes,
  idempotente, só catálogo, sem tocar o ledger; o cabeçalho diz que, pelo `execute_sql`, o arquivo é uma transação só (repetir,
  ou um bloco de lote por chamada).
- `supabase/tests/f72_rollback.sql` (novo): o desfaz a partir do estado final e de dois lotes aplicados, o catálogo de volta à
  impressão de antes da `0249`, e a reaplicação. Os roteiros de rollback `f62` … `f71` rodam o `F72-desfaz.sql` como o
  PRIMEIRO rollback, e `f68b`/`f69`/`f70` reaplicam `0249`–`0253` depois da `0248`.

**As travas (Frentes B e D).**
- `supabase/tests/catalogo_policies.sql` **invertido**: a 6a reprova QUALQUER policy de `public` ou de `storage` que cite
  `papel_atual`; a 6a-quater congela as 19 de `k_leitura_recorte` com o texto EXATO do recorte; a 16a aceita a classe
  `empresas_do_membro` só nas policies de SELECT dessas 19 (uma policy de cargo lida só pelo recorte reprova — ata (j)).
- `supabase/tests/papeis_rls.sql`: 4j–4m (o catálogo das 19 sem o piso; o desativado e o tirado leem 0 em cada uma das 19 e o
  ativo lê a sua empresa) e 4n (o perfil ARQUIVADO com membership ativa lê 0 nas 19); `isolamento_tenant.sql` e
  `plataforma_sem_membership.sql` com a descrição do piso reescrita (os tokens das asserções não mudaram);
  `cargo_por_empresa.sql` com a P7 (a equivalência em dados, conta a conta, na grade).
- `.github/workflows/ci.yml`: só o passo **"Isolamento entre empresas"** no `banco-sem-docker`, antes dos roteiros completos, sem
  `if:` e sem `continue-on-error`; `src/lib/ci-passos.test.ts` (describe 10) o trava, com o `DATABASE_URL` IGUAL ao do passo cheio.
- `src/lib/validators/using-true-f72.test.ts` (novo): nenhuma migration acima da `0070` executa `using (true)`/`with check (true)`;
  os comentários da `0070` não acusam; o limite (SQL dinâmico, predicado equivalente escrito de outro jeito) está no cabeçalho.
- `src/lib/validators/rollback-f72.test.ts` (novo) e os `rollback-f6x/f7x.test.ts`: a posição do `F72-desfaz.sql` na cadeia, e o
  texto das `0249`–`0253` no disco (classe, `lock_timeout`, só `alter policy` das 19 na forma exata, rodapé).
- `src/lib/validators/catalogos-seguranca.test.ts`: a lista `k_leitura_recorte` e a inversão.
- `scripts/db/mutacoes.mjs` / `.test.mts`: **8 mutações novas** da F72 (o piso de volta em `tipos_item`, o recorte trocado por
  `true` em `kits_modelos` e na gêmea de `ativos`, a escrita só com o recorte da leitura, `empresas_do_membro()` esquecendo o
  arquivado, a equivalência sem o arquivado na grade, o desativado lendo pelo recorte, a auditoria lida pelo recorte), três
  mutações antigas com o destino declarado (§4.2) e o teto 245 → **253**, no número exato.
- `scripts/perf/conta-a-conta.mjs` / `.test.mts`: o bloco `f72` (visto pela RLS × o recorte emulado × o piso emulado, por conta e
  por tabela, válido em qualquer estado dos lotes) e a sabotagem.
- `scripts/docs/docs-vivos.test.ts`: quatro frases revogadas e três citações contadas novas (13 → 17 e 17 → 20).
- `src/lib/itens/migrations-f38.test.ts`: `0249`–`0253` na lista `DA_F38` (a trava de cobertura exige toda migration nova lá).

**Os documentos (Frente E).** `ARQUITETURA.md` §4, `MATRIZ-REGRAS.md` (emenda F72, R-ACC-223 a R-ACC-229; R-ACC-02/25/32
reescritas, pontes datadas em R-ACC-21, R-ACC-36 e na emenda F49; as células `⟨G: a medir⟩` da emenda preenchidas com o medido),
`RUNBOOK-BANCO.md` (Anexo F72 e a nota datada na receita do Anexo F66), `PLANO-MULTIEMPRESA.md` (a ficha F72 reescrita e a F72B
escrita), `ADR-002` §27, `INVENTARIO-CREDENCIAIS.md`, `docs/README.md`, `docs/prompts/README.md`, `DECISOES.md` (a ata) e
`DECISOES-INDICE.md` (regenerado), os `CLAUDE.md` de `supabase/` e `src/lib/auth/`.

**A versão.** `package.json` `1.84.0`; `CHANGELOG.md` e `src/lib/versoes/registry.ts` com a entrada da F72 (126 entradas).

**O que NÃO mudou:** nenhuma função (o `fn_md5` `9bf73623…` igual nos dois bancos, antes e depois), nenhuma policy fora das 19
(o `pol_md5_resto` `6bfbf8ab…` igual), nenhum grant, nenhuma tupla, nada em `src/app/**` ou `src/components/**`.

---

# 4. Os números MEDIDOS × a ficha

## 4.1 As divergências

| A ficha (escrita na F66) dizia | Medido em 10/12/2026 (catálogo dos dois bancos) | Consequência |
|---|---|---|
| **16** policies com o piso | **19** (as 15 da F21/F48 + as 4 do vocabulário do import, F56), todas SELECT, `{authenticated}`, sem `with_check`, **1** texto só; a lista é a `k_piso_papel` do catálogo (19 entradas). `profiles` NÃO está entre elas desde a F69 (`perfis_de_colegas`) | cinco lotes de 4/4/3/4/4 |
| o Storage com o piso | **0** das 8 policies de `storage` citam `papel_atual` (a `0198`, F67B, trocou o corpo de `pode_ler_arquivo_termo` para `papel_na_empresa(t.empresa_id)`) | o Storage fica fora da fase |
| migrations `0171`–`0174` | `0249`–`0253` (a numeração andou 78 migrations desde a ficha) | — |
| o check à parte, numa janela "combinada" | um passo NOMEADO do job `banco-sem-docker` ("Isolamento entre empresas"), sem `if:` (decisão 10/12-3 da ordem) | `ci-passos.test.ts`, describe 10 |
| 24 pisos de cargo | 24 (2 SELECT · 10 INSERT · 7 UPDATE · 5 DELETE; 20 por `e_admin()`, 4 por `pode_escrever()`) | ficha F72B, não tocados |
| `using (true)` só em comentário | 34 comandos executados, todos em migrations ≤ `0063`; acima da `0070`, 0 | a trava olha acima da `0070` |

As 62 policies (54 de `public` + 8 de `storage`), o `pol_md5` `4b479600…` e o `fn_md5` `9bf73623…` eram iguais nos dois bancos
antes da fase (`f72-evidencias/antes/antes-10-12.txt`), como os deixou a F71. O PLAN chama de "6a-bis" a asserção que o código
chama de **6a-quater** (o PLAN é datado e não se reescreve; ata (m)).

## 4.2 As asserções trocadas (cada uma declarada, nenhuma afrouxada)

| Onde | Antes | Depois | Por que é mais forte (ou igual) |
|---|---|---|---|
| `catalogo_policies.sql` 6a | o piso `papel_atual()` está EXATAMENTE nas 19 (`k_piso_papel`), por `ilike '%papel_atual%'` | NENHUMA policy de `public` ou de `storage` cita `papel_atual()`, no USING ou no WITH CHECK | a inversão que a fase pede; a lista congelada passa à 6a-quater |
| `catalogo_policies.sql` 6a-quater (nova) | — | as 19 de `k_leitura_recorte` têm o `qual` IGUAL ao texto normalizado do recorte, `with_check` nulo, SELECT, `{authenticated}`, PERMISSIVE | igualdade de texto (não `ilike`): qualquer termo a mais ou a menos reprova |
| `catalogo_policies.sql` 6c | "numa das listas do piso" | "numa das listas da leitura" (recorte, cargo, legada vazia, colegas) | só o rótulo; o predicado é o mesmo |
| `catalogo_policies.sql` 16a | a classe da leitura reconhecida pelo piso (`papel_atual:empresas_do_membro`) | pelo recorte (`empresas_do_membro:empresas_do_membro`), só em SELECT e só nas 19 de `k_leitura_recorte` | a escrita só com o recorte e a auditoria lida pelo recorte reprovam (mutações próprias) |
| `papeis_rls.sql` 4j–4n (novas) | — | o catálogo das 19 sem o piso; o desativado e o tirado leem 0 em cada uma das 19 com o controle positivo; o arquivado com membership ativa lê 0 | asserção nova, nenhuma tirada |
| `cargo_por_empresa.sql` P7 (nova) | — | a equivalência recorte ⇔ piso, conta a conta, na grade | asserção nova |
| roteiros com o texto "pelo piso" | rótulos que descreviam a leitura "pelo piso" | o mesmo predicado, o rótulo diz "pelo recorte" | só o texto do rótulo (os tokens `✗ <id>` que o injetor procura não mudaram) |
| `mutacoes.mjs` `catalogo-policy-volta-a-ser-sempre-verdadeira` | `derruba ['5','6a']` | `['5','6a-quater','16a']` | a 6a já não olha essa policy (ela não cita `papel_atual` depois de `using (true)`); quem pega é a 6a-quater e a 16a — medido no CI |
| `mutacoes.mjs` `f69b-piso-sem-ramo-da-plataforma` | `derruba ['P2d']` | `['P2d','P3c','P3d','P3e']` | mais cenários acusam (a plataforma lê pelo recorte nas 19) — medido |
| `mutacoes.mjs` `rls-piso-de-leitura-aberto-em-ativos` (a `prova`) | `qual like '%papel_atual%'` = `f` (vazia depois da F72: dava `f` com ou sem a mutação) | `qual = 'true'` = `t` | a prova volta a provar que a mutação aplicou |
| `mutacoes.test.mts` o teto | 245 | **253** (245 + 4 da F72 + 4 da revisão) | o número exato, sem folga |
| `ci-passos.test.ts` o `DATABASE_URL` do passo novo | contém o do passo cheio | UMA linha, IGUAL ao do passo cheio, sem `shell:`/`working-directory:` | igualdade no lugar de substring |

## 4.3 A ata só cresce

`git diff v1.83.0 -- docs/DECISOES.md` só acrescenta no fim (a entrada `2026-12-10 · F72 (v1.84.0)`), e o índice gerado foi
regenerado (`indice-decisoes.test.ts` verde). Nenhuma linha de ata de outra fase mudou.

---

# 5. As decisões

O texto inteiro, com o motivo, está no PLAN §6 (as treze) e na ata (os itens (a)–(m)). Aqui o que cada uma fixou:

1. **Os lotes:** cinco, na ordem de lock da F66 (§3).
2. **A forma final:** `empresa_id = any (array (select public.empresas_do_membro()))`, a R2 da doutrina do predicado.
3. **A classe:** ADITIVA nas cinco (o classificador: 0 motivos de BACKFILL/DESTRUTIVA, 0 escritas).
4. **O rollback:** um arquivo, idempotente, o PRIMEIRO da cadeia.
5. **A inversão do catálogo:** `k_piso_papel` → `k_leitura_recorte`; a 6a reprova qualquer citação de `papel_atual`.
6. **A trava de `using (true)`:** pelo lexer do classificador, acima da `0070`.
7. **O passo do CI:** "Isolamento entre empresas", antes do passo cheio, sem mecanismo de pular.
8. **O conta a conta:** o mesmo bloco antes (emulado) e depois (real) de cada lote, nos dois bancos; só contagens.
9. **O injetor:** as mutações novas e o destino das que dependiam do piso.
10. **As frases revogadas:** quatro; `piso de leitura` e `papel_atual() is not null` NÃO são revogadas (há frases verdadeiras com elas).
11. **A ficha F72B:** só o censo e as perguntas.
12. **A versão:** `1.84.0` (fase → MINOR), com a entrada em linguagem de operador.
13. **O comentário de `papel_atual()`:** fica como está, sem `comment on function` (nenhuma função muda).

Da revisão adversarial e do coordenador: (h) o inventário de credenciais e as pontes datadas; (i) a equivalência em DADOS no CI
(a P7 e a 4n); (j) a 16a só nas SELECT das 19; (k) o `F72-desfaz.sql` pelo `execute_sql` é uma transação só; (l) as travas de
mesa mais justas (o texto das `0249`–`0253` no disco, o `DATABASE_URL` por igualdade, o limite da trava de `true` declarado); (m)
os achados registrados sem mudança.

---

# 6. A equivalência e o conta a conta

**A prova lógica** (PLAN §3): o recorte `empresa_id = any (array (select empresas_do_membro()))` só é verdadeiro com o conjunto não
vazio; `empresas_do_membro()` só devolve empresa para membership ativa com perfil não arquivado ou para a plataforma (`0225`); nos
dois casos `papel_atual()` não é nulo. Logo recorte ⇒ piso, e piso ∧ recorte = recorte. A prova em dados no CI: a P7 de
`cargo_por_empresa.sql` (dez contas da grade) e a 4n de `papeis_rls.sql` (o arquivado com membership ativa), cada uma com mutação.

**A prova conta a conta** (`scripts/perf/conta-a-conta.mjs`, bloco `f72`): para cada conta real do banco (e a sessão sem conta),
como `authenticated` com as claims dela, numa transação `read only` terminada em `raise exception`, conta em cada uma das 19
tabelas (a) o que a RLS mostra, (b) o recorte emulado, (c) o piso ∧ recorte emulado, e confere os oráculos (recorte não vazio ⇒
piso não nulo) — cinco classes de divergência, todas têm de ser 0. Só saem contagens.

| Banco · momento | Contas | Leituras | Divergências (oráculos · implicação · sem_piso_le · leitura×piso · leitura×recorte) | Evidência |
|---|---|---|---|---|
| ensaio · antes (emulado) | 5 + sem conta | 114 | 0 · 0 · 0 · 0 · 0 | `G-ensaio/conta-f72-antes.json` |
| ensaio · antes (SABOTADO) | 5 + sem conta | 114 | 0 · 0 · **1 · 1 · 1** (total 3) | `G-ensaio/conta-f72-antes-sabotada.json` |
| produção · antes (emulado) | 14 + sem conta | 285 | 0 · 0 · 0 · 0 · 0 | `G-producao/conta-f72-antes.json` |
| ensaio · depois da `0249` | 5 + sem conta | 114 | 0 · 0 · 0 · 0 · 0 | `G-ensaio/lotes/0249-conta-f72-depois.json` |
| ensaio · depois da `0249` (SABOTADO) | 5 + sem conta | 114 | 0 · 0 · **1 · 1 · 1** (total 3) | `G-ensaio/lotes/0249-conta-f72-depois-sabotada.json` |
| ensaio · depois da `0250` · `0251` · `0252` · `0253` | 5 + sem conta | 114 cada | 0 em todas, nas quatro | `G-ensaio/lotes/025{0..3}-conta-f72-depois.json` |
| produção · depois da `0249` · `0250` · `0251` · `0252` · `0253` | 14 + sem conta | 285 cada | 0 em todas, nas cinco | `G-producao/lotes/02{49..53}-conta-f72-depois.json` |

As contas de produção por classe: 12 ativas, 2 da plataforma, 2 sem membership, 1 sem piso, 0 desativadas, 0 tiradas, 0
arquivadas (as classes vazias em produção são cobertas no CI: 4d–4n de `papeis_rls.sql`, a P7, `isolamento_tenant.sql`). Em
nenhuma das 14 rodadas houve corrida (`corrida 0`): o acervo não mudou entre as leituras de uma mesma rodada.

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

- **Portão 1** (a conta a conta emulada limpa nos dois bancos, as travas e o CI verdes liberam o ensaio): o emulado com 0
  divergência no ensaio e em produção (11:0x), a sabotagem acusando; CI #2 verde sobre o código congelado (12:12:45). ✅
- **Portão 2** (o ensaio com os cinco lotes, a conta a conta real limpa a cada um e o conferidor liberam produção): §7.2 e §9
  (12:11–12:20). ✅
- **Portão 3** (produção com os cinco lotes, a conta a conta real, o smoke da branch e o conferidor limpos liberam o merge):
  §7.2 e §9 (12:21–12:29). ✅
- **Portão 4** (o deploy com o smoke e o tempo por rota na régua libera a Parte B): `1.84.0` no ar às 12:54:39, o smoke da
  `main` com 0 falha, o tempo por rota dentro da régua na primeira medida (§8, §9). ✅
- **Portão 5** (a Parte B limpa libera o fechamento): igual à execução agendada de antes dos applies, com a deriva na `0253` e
  nenhum achado novo (os 2 do #84 seguem, como antes da fase) (§9). ✅

## 7.2 Lote a lote

Cada apply pelo `apply_migration` do conector, com o `name` sem o número e o TEXTO EXATO do arquivo; depois de cada um, a prova de
catálogo (`instrumentos.sql`, bloco 4) e o conta a conta real. O md5 do texto que o ledger guardou = o md5 do arquivo, nos dez.

| Lote | Ensaio (ledger) | Produção (ledger) | As 19 no recorte / com o piso | `pol_md5` (= mesa = ensaio = produção) | md5 do arquivo = ledger |
|---|---|---|---|---|---|
| `0249` | 12:13:17 | 12:21:37 | 4 / 15 | `894985dc…` | `8f46b4dc…` |
| `0250` | 12:15:01 | 12:22:48 | 8 / 11 | `8fa41898…` | `e12a9b4d…` |
| `0251` | 12:16:03 | 12:23:51 | 11 / 8 | `c53360f2…` | `233b6320…` |
| `0252` | 12:17:04 | 12:24:51 | 15 / 4 | `7d56d5b4…` | `ef7362f8…` |
| `0253` | 12:18:05 | 12:25:52 | **19 / 0** | **`5cfcce34089520eb66d61b5541bb08b1`** | `5f580070…` |

Em todos os dez: `pol_md5_resto` `6bfbf8ab…` (as 43 de fora) e `fn_md5` `9bf73623…` (as 146 funções) iguais ao "antes"; 62
policies. Os detalhes, lote a lote: [`G-ensaio/lotes/catalogo-por-lote.txt`](f72-evidencias/G-ensaio/lotes/catalogo-por-lote.txt)
e [`G-producao/lotes/catalogo-por-lote.txt`](f72-evidencias/G-producao/lotes/catalogo-por-lote.txt).

## 7.3 O catálogo, antes × depois

| | Antes (os dois bancos) | Depois (os dois bancos) |
|---|---|---|
| policies | 62 (public 54 · storage 8) | 62 (public 54 · storage 8) |
| por comando, `public` | DELETE 6 · INSERT 14 · SELECT 23 · UPDATE 11 | iguais |
| por comando, `storage` | DELETE 2 · INSERT 2 · SELECT 2 · UPDATE 2 | iguais |
| citam `papel_atual` | **19** | **0** |
| `pol_md5` | `4b47960002a1d5c030801e850a5af8e8` | `5cfcce34089520eb66d61b5541bb08b1` (paridade ensaio × produção × mesa) |
| `pol_md5_resto` (as 43 de fora) | `6bfbf8ab162e134c4ed65fe1578ee35f` | igual |
| funções · `security definer` | 146 · 92 | iguais |
| `fn_md5` | `9bf73623657d015e6a6a6181b69a6c25` | igual |
| os oito corpos guardados (`e_admin`, `e_plataforma`, `empresas_de_admin`, `empresas_de_escrita`, `empresas_do_membro`, `papel_atual`, `papel_na_empresa`, `pode_escrever`) | md5 do corpo e do comentário | iguais, byte a byte, nos dois bancos |
| ledger | ensaio 245 · produção 238 | ensaio 250 · produção 243 (+5, a última `piso_revogado_movimento_do_acervo`) |
| linhas em `empresas` · `membros` · `profiles` | ensaio 1 · 5 · 5; produção 1 · 15 · 17 | iguais |

O `notify pgrst, 'reload schema'` rodou depois do último lote em cada banco (ensaio 12:18:58; produção ~12:26:45).

## 7.4 As 13 checagens e os advisors

- **As 13 checagens** (só lidas, antes e depois): produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
  detentor_em_estado_sem_dono 1`, as outras 9 em 0, a 14ª (fora do alarme) 0; ensaio `operador_sem_filial 1`, as outras 12 em 0,
  a 14ª 1. **Iguais ao "antes" nos dois bancos.**
- **Advisors de segurança** (os dois bancos, antes = depois): `rls_enabled_no_policy` 8 · `anon_security_definer_function_executable`
  2 · `authenticated_security_definer_function_executable` 59 · `auth_leaked_password_protection` 1. **Nenhum achado novo, nenhum
  que cite uma das 19.**
- **Advisors de desempenho:** produção `unindexed_foreign_keys` 36 · `no_primary_key` 1 · `unused_index` 6 ·
  `multiple_permissive_policies` 1 (`pendencias_item` UPDATE, fora das 19), iguais ao "antes"; ensaio os mesmos, com `unused_index`
  34 → 33 (um índice passou a ser usado pelas leituras do ensaio; a F72 não cria nem remove índice).

## 7.5 A ata da janela (os três cenários de sessão viva)

A análise está no PLAN §5 e em [`A-censo/janela-tres-cenarios.md`](f72-evidencias/A-censo/janela-tres-cenarios.md); o que o apply
mostrou:
- **O lock:** cada `alter policy` pede `ACCESS EXCLUSIVE` na tabela; cada lote rodou numa transação curta com `lock_timeout` de
  2 s. Nos dez applies, nenhum `55P03`, nenhum `40P01`, nenhuma repetição. O tempo de lock em si não foi medido (o conector não o
  devolve); o apply de cada lote foi uma chamada de segundos, do envio ao ledger.
- **O Realtime** (3 das 19 na publication: `movimentacoes`, `lancamentos_item`, `anotacoes`): o evento é autorizado contra a policy
  de SELECT da hora; antes e depois o conjunto visível é o mesmo (o conta a conta), então um assinante recebe os mesmos eventos.
- **O visualizador da porta pública** não passa por RLS (as funções da porta); a fase não o toca.
- **Uma sessão aberta no meio** lê pelo texto de antes ou pelo de depois, conforme o instante; os dois dão as mesmas linhas.

---

# 8. O custo e o tempo por rota

**O custo da leitura (`medir-rls.mjs`, produção, as quatro células de `ativos`/`movimentacoes` × administrador/operador, N=9,
como `authenticated` com as claims de uma identidade escolhida dentro do banco).** Os quatro blocos do "depois" são byte a byte os
do "antes" (11:03–11:06); o "depois" rodou às 12:32:50–12:35:30. A forma real é a **F0** (a leitura com a RLS de hoje):

| Célula | F0 exec mediana antes → depois (ms) | Subplanos de F0 | Linhas (conferem) | Custo estimado |
|---|---|---|---|---|
| `ativos` · admin | 2,851 → **2,415** | `InitPlan 1, InitPlan 2` → `InitPlan 1` | 1.634 = 1.634 | 149,29 → 149,03 |
| `ativos` · operador | 2,600 → **2,501** | idem | 1.634 = 1.634 | 149,29 → 149,03 |
| `movimentacoes` · admin | 3,884 → **3,652** | idem | 4.087 → 4.090 (o acervo andou) | 380,26 → 380,00 |
| `movimentacoes` · operador | 3,882 → **3,303** | idem | 4.087 → 4.090 | 380,26 → 380,00 |

O `InitPlan` do piso saiu do plano em todas as formas (`piso_rls_no_plano` true → false), o controle negativo (sem identidade,
como `authenticated`) segue em 0 linha, e a execução da leitura real ficou igual ou menor nas quatro células. As formas F1/F2
(a função por linha, emuladas, que nenhuma tela usa) oscilaram ±25% entre as duas medidas — é o ruído de uma forma de 0,5–1,6 s
com N=9, não a policy (o custo estimado delas caiu 0,26). Evidência: `antes/rls-producao-antes.json` × `G-producao/rls-producao-depois.json`.

**O tempo por rota** (`medir.mjs`, a régua da F71 escrita antes do "antes": a mediana dos p50 logados depois ≤ 1,15 × a de antes;
nenhuma rota com p50 > max(1,30 × o seu, o seu + 150 ms)). **Depois dos applies**, com a v1.83.0 ainda no ar (12:29:22–12:31:34):

- **mediana dos p50 das 18 rotas logadas: 453,2 → 428,3 ms** (razão 0,945; teto 521,2 ms);
- **0 rotas acima do teto**; a maior alta, `/ativos/[id]` +3,8 ms e `/login` +2,1 ms; a maior queda, `/relatorios/[filial]` −119 ms;
- a porta pública `/r/wap/relatorios/acesso` 142,4 → 130,2 ms.

A tabela rota a rota: [`G-producao/tempo-depois-applies.json`](f72-evidencias/G-producao/tempo-depois-applies.json).

**Depois do deploy**, com a v1.84.0 no ar e logo depois do smoke, em série (12:55:37–12:57:40):
- **mediana dos p50 das 18 rotas logadas: 453,2 → 394,7 ms** (razão 0,871; teto 521,2 ms), na primeira medida, sem remedição;
- **0 rotas acima do teto**; as maiores altas, `/itens/conferencia` +0,2 ms e `/login` +0,1 ms; a maior queda, `/` (dashboard)
  −130,4 ms;
- a porta pública 142,4 → 132,0 ms.

A tabela: [`G-producao/tempo-depois.json`](f72-evidencias/G-producao/tempo-depois.json); a leitura:
[`G-producao/pos-deploy-10-12.txt`](f72-evidencias/G-producao/pos-deploy-10-12.txt).

---

# 9. O conferidor e o smoke

**O smoke da branch** (`node --env-file=.env.local scripts/smoke/smoke-prod.mjs`, sem flag, o app no ar é a v1.83.0):
- antes do apply (11:09:46–11:10:33): **117 OK · 1 aviso · 0 n/a · 0 falha**;
- depois dos cinco lotes (12:27:25–12:28:02): **117 OK · 1 aviso · 0 n/a · 0 falha** — o mesmo aviso (`kits_modelos` sem kit
  cadastrado em produção). `/api/saude` ainda `1.83.0` (`de0602d`), como esperado antes do merge;
- depois do deploy, da `main` (12:54:47–12:55:33): **117 OK · 1 aviso · 0 n/a · 0 falha**, com `/api/saude` em `1.84.0` ·
  `5278dc6`.
- Evidência: [`G-producao/smoke-antes-do-apply.txt`](f72-evidencias/G-producao/smoke-antes-do-apply.txt) e
  [`G-producao/smoke-depois-do-apply.txt`](f72-evidencias/G-producao/smoke-depois-do-apply.txt).

**O conferidor** (`scripts/formas/conferir.mts`, toda forma de leitura do app, com a sessão do smoke):

| Banco | F71 (09/12) | F72 (10/12, depois dos cinco lotes) | Ponto a ponto |
|---|---|---|---|
| ensaio | 253 pontos · 88.239 linhas · 0 recusadas · 3 com erro · 4 reprovados | 253 · 88.243 · **0 recusadas** · 3 com erro · 4 reprovados | 251/253 idênticos; os 2 diferentes são a "data 3" relativa ao dia |
| produção | 277 · 115.817 · 0 recusadas · 0 · 0 | 277 · 115.912 · **0 recusadas · 0 com erro · 0 reprovados** | 235/277 idênticos; os 42 diferentes são o volume do dia (+4 movimentações, +2 termos, +2 colaboradores), a data relativa e a rotação das pessoas amostradas |

Os 4 reprovados do ensaio são os mesmos da F71 e nenhum é leitura das 19 (três RPCs de administrador com a conta do conferidor
sem cargo de administrador no ensaio, `42501`; e `itens.saldo-colaborador` sem colaborador no ensaio). A leitura de cada
diferença: [`G-ensaio/conferidor-ensaio-leitura.txt`](f72-evidencias/G-ensaio/conferidor-ensaio-leitura.txt) e
[`G-producao/conferidor-producao-leitura.txt`](f72-evidencias/G-producao/conferidor-producao-leitura.txt).

**A Parte B do `saude.yml`**, disparada à mão depois do deploy (run 48586675815): a sonda abre a sessão da conta de consulta e lê
`filiais` e `ativos` pelas policies novas; o resumo com 13 chaves; a releitura 2 → 2; `backup_orfao` 10 → 12 e
`detentor_em_estado_sem_dono` 0 → 1 acima da linha de base (o #84); o aviso de `conflito_entre_filiais` (54, base 69); a deriva
com 0 pendentes e a `0253` como a mais nova. A execução agendada de hoje cedo, antes de qualquer apply (run 48516293338), deu
o mesmo, linha a linha, com a deriva na `0248`. Nenhum achado novo.

---

# 10. As sabotagens e a contagem final

## 10.1 As sabotagens

| | O que foi sabotado | O que acusou | Evidência |
|---|---|---|---|
| **A** | o piso reposto numa das 19 (transação desfeita, na mesa) | o catálogo (6a e 6a-quater) | `H-sabotagens/A-piso-volta-catalogo.txt` |
| **B** | uma das 19 com `using (true)` | o catálogo (5, 6a-quater, 16a), o `isolamento_tenant.sql` (a leitura cruzada, 10a/10c/10e), a trava de mesa numa migration temporária; o comentário da `0070` NÃO acusa | `H-sabotagens/B-using-true-catalogo.txt`, `B-using-true-isolamento.txt`, `B-using-true-mesa.txt` |
| **C** | o passo do isolamento com `if:`, com `continue-on-error` e depois do passo cheio | `ci-passos.test.ts`, os três | `H-sabotagens/C-ci-passos.txt` |
| **C16** | uma policy de ESCRITA com o recorte da leitura | a 16a | `H-sabotagens/C16-escrita-com-recorte-catalogo.txt` |
| **D** | o conta a conta com uma comparação invertida, só no ensaio, antes e no 1º lote | 3 divergências nas duas rodadas (a par limpa: 0) | `H-sabotagens/D-instrumento.txt` |
| **E** | na mesa, uma membership desativada e uma tirada, sem o piso | as duas leem 0 em cada uma das 19, com o controle positivo antes (4j–4m) | `H-sabotagens/E-desativada-tirada.txt` |
| **F** | a frase revogada reposta na `ARQUITETURA.md` | `docs-vivos.test.ts`, apontando o arquivo | `H-sabotagens/F-frase-revogada.txt` |
| **G** | o `F72-desfaz.sql` do estado final e de dois lotes aplicados; os rollbacks da F62 à F71 | o catálogo de volta à impressão de antes da `0249` (rb1, rb4), idempotente (rb2), o ciclo (rb3), nenhum dado (rb5); os 18 roteiros de rollback verdes no CI | `H-sabotagens/G-rollback.txt`, `E-rollback/mesa-rollbacks.txt` |

E o injetor: as 8 mutações da F72 detectadas pelo cenário nomeado no CI (253/253), cada uma a sabotagem de uma trava.

## 10.2 A contagem final, antes × depois

| | Antes (v1.83.0) | Depois (v1.84.0, o código congelado `b71f4ab5`) |
|---|---|---|
| testes (Vitest, CI) | 355 arquivos · 10.662 casos | **357 arquivos · 10.813 casos** (run 48575467632) |
| roteiros SQL do CI | 87 · 1.763 asserções | **88 · 1.791 asserções** · 0 falhas |
| o passo "Isolamento entre empresas" | — | 1 roteiro · 53 asserções · 0,43 s |
| mutações (teto) | 245/245 | **253/253** (296,7 s no injetor) |
| `db:types:diff` | 41 relações · 379 colunas · 133 funções | iguais (VERDE, sem mudança de tipos) |
| funções em `public` · `security definer` | 146 · 92 | iguais (nos dois bancos) |
| policies (`public` · `storage`) | 62 (54 · 8) | iguais |
| por comando em `public` | DELETE 6 · INSERT 14 · SELECT 23 · UPDATE 11 | iguais |
| citam `papel_atual` | **19** | **0** |
| `pol_md5` | `4b479600…` | `5cfcce34…` (ensaio = produção = mesa) |
| executáveis por `anon` | as 2 portas | iguais |
| advisors de segurança (`rls_enabled_no_policy` · `anon_security_definer` · `authenticated_security_definer` · senha vazada) | 8 · 2 · 59 · 1 | iguais |
| advisors de desempenho, produção (`unindexed_foreign_keys` · `no_primary_key` · `unused_index` · `multiple_permissive_policies`) | 36 · 1 · 6 · 1 | iguais |
| frases revogadas por documento vivo (descrição de hoje × citação contada) | `ARQUITETURA` 1 × 0 · `MATRIZ` 4 × 0 · `prompts/README` 1 × 0 (das quatro frases novas) | `ARQUITETURA` 0 × 0 · `MATRIZ` 0 × 2 · `prompts/README` 0 × 1 (`F-docs/frases-antes-depois.md`) |
| `REVOGADAS` · `CITACOES` em `docs-vivos.test.ts` | 13 · 17 | **17 · 20** |
| as 13 checagens | produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`; ensaio `operador_sem_filial 1` | iguais |
| a 14ª (fora do alarme) | ensaio 1; produção 0 | iguais |
| conta a conta (contas · tabelas · divergências) | emulado: ensaio 5+1 · 19 · 0; produção 14+1 · 19 · 0 | real, a cada lote: ensaio 5+1 · 19 · 0 (×5); produção 14+1 · 19 · 0 (×5) |
| conferidor | ensaio 253/88.239/0 recusadas; produção 277/115.817/0 recusadas | ensaio 253/88.243/**0**; produção 277/115.912/**0** recusadas, 0 reprovados |
| smoke | 117 OK · 1 aviso · 0 falha | 117 OK · 1 aviso · 0 falha (o app de antes com o banco novo, e de novo com a v1.84.0 no ar) |
| custo da leitura real (F0, exec mediana) | 2,85 · 2,60 · 3,88 · 3,88 ms | 2,42 · 2,50 · 3,65 · 3,30 ms (§8) |
| tempo por rota (mediana dos p50 logados) | 453,2 ms | 428,3 ms depois dos applies; **394,7 ms** depois do deploy; 0 rotas acima do teto nas duas (§8) |
| custo do passo novo no CI | — | +0,43 s no `banco-sem-docker` (o roteiro também roda no passo cheio) |
| entradas do registry | 125 | 126 (`1.84.0`) |
| ledger | ensaio 245 · produção 238 | ensaio 250 · produção 243 |
| Parte B | 13 chaves · 2 achados (#84) · deriva até a `0248` | 13 chaves · os mesmos 2 achados · deriva até a `0253`, 0 pendentes |

## 10.3 O `npm run build`, colado por inteiro

Sobre o SHA congelado `b71f4ab5`, 10/12 12:02:55–12:03:21 (também em [`depois/build-b71f4ab5.txt`](f72-evidencias/depois/build-b71f4ab5.txt)):

```
> estoque-ti-wap@1.84.0 build
> next build

▲ Next.js 16.3.5 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 39ms
- Experiments (use with caution):
  · serverActions

  Creating an optimized production build ...
✓ Compiled successfully in 6.9s
  Running TypeScript ...
  Finished TypeScript in 9.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/32) ...
  Generating static pages using 7 workers (8/32) 
  Generating static pages using 7 workers (16/32) 
  Generating static pages using 7 workers (24/32) 
✓ Generating static pages using 7 workers (32/32) in 1695ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ○ /_not-found
├ ƒ /admin/colaboradores
├ ƒ /admin/filiais
├ ƒ /admin/importar
├ ƒ /admin/itens
├ ƒ /admin/kits
├ ƒ /admin/motivos
├ ƒ /admin/senhas
├ ƒ /admin/tipos-item
├ ƒ /admin/usuarios
├ ƒ /ajuda
├ ƒ /ajuda/[slug]
├ ƒ /ajuda/manual
├ ƒ /api/saude
├ ƒ /ativos
├ ƒ /ativos/[id]
├ ƒ /ativos/novo
├ ƒ /auth/confirm
├ ƒ /auth/definir-senha
├ ƒ /dev
├ ƒ /dev/destrutivo
├ ƒ /itens
├ ƒ /itens/conferencia
├ ƒ /itens/historico
├ ○ /login
├ ƒ /movimentacoes
├ ƒ /movimentacoes/devolucao-fornecedor
├ ƒ /movimentacoes/nova
├ ƒ /pendencias
├ ƒ /r/[empresa]/relatorios/[filial]
├ ƒ /r/[empresa]/relatorios/acesso
├ ƒ /r/[empresa]/relatorios/gerados
├ ƒ /r/[empresa]/relatorios/gerados/[id]
├ ƒ /relatorios/[filial]
├ ƒ /relatorios/acesso
├ ƒ /relatorios/gerados
├ ƒ /relatorios/gerados/[id]
└ ƒ /versoes


ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

---

# 11. A revisão adversarial

Cinco lentes em contexto limpo (segurança, correção do SQL, travas, documentos, operação), pelo SHA `94abc968`, com céticos
votando cada achado. O destino de cada um está na ata ((h)–(m)):

| Gravidade | Achado | Destino |
|---|---|---|
| MÉDIA | nenhum teste exercia o filtro do perfil ARQUIVADO no recorte; sem o piso, ele é a única coisa entre um perfil arquivado e a leitura | corrigido (`b71f4ab5`, `2baf2771`): a 4n de `papeis_rls.sql` e a P7 de `cargo_por_empresa.sql`, com as mutações `f72-empresas-do-membro-esquece-arquivado` e `f72-equivalencia-sem-arquivado-na-grade` |
| MÉDIA (de ALTA, pelo cético) | a 16a aceitava uma policy de CARGO (`eventos_admin`, `import_logs`) lida só pelo recorte | corrigido (`b71f4ab5`): a 16a aceita a classe só nas SELECT das 19, com a mutação `f72-auditoria-lida-pelo-recorte` |
| MÉDIA | descrições no presente que a F72 tornou falsas (`docs/README.md`, a emenda F49 da MATRIZ, o inventário de credenciais) | corrigido (`627a5ed5`): pontes datadas, nunca reescrita da emenda antiga; o ADR-002 ganhou a §27 |
| MÉDIA | o `F72-desfaz.sql` pelo `execute_sql` é uma transação só; a ordem de lock é a inversa da do app | registrado (`2e181e9f`): o cabeçalho e o RUNBOOK dizem "repetir, ou um lote por chamada"; a ordem NÃO mudou (os testes a travam e ela espelha os lotes) |
| BAIXA | o texto das `0249`–`0253` no disco não era conferido por teste; o `DATABASE_URL` do passo novo era conferido por substring; o limite da trava de `true` não estava escrito | corrigido (`c5fb5b62`) |
| BAIXA | a segunda frase da entrada `1.84.0` do registro se lia ao contrário | corrigido (`ffb53d1d`) |
| — | o PLAN chama de "6a-bis" o que o código chama de 6a-quater; a ficha reescrita perdeu as notas datadas (estão na tag `v1.83.0`); o CHANGELOG fala do conta a conta "depois" antes de ele rodar | registrados sem mudança (ata (m)); o conta a conta "depois" rodou (§6) |

Depois das correções: `npm run test` cheio verde (357/10.813), o lint, o typecheck e o build; o injetor com o teto 253; o código
congelado em `b71f4ab5`; o CI #2 verde sobre ele.

---

# 12. Os 17 critérios, autoverificados

| # | Critério | Estado | Onde está a prova |
|---|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e `verificar:actions` verdes; `banco-sem-docker` verde com o passo novo, os roteiros, o injetor e o `db:types:diff` sem mudança | ✅ | a mesa sobre `b71f4ab5` (357 arquivos, 10.813 casos; lint 0; `tsc --noEmit` 0; build ✓, §10.3; contraste OK; `verificar:actions` VERDE) e o CI, run 48575467632 (§10.2) |
| 2 | o `PLAN-F72.md` antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`, com os 16 fatos, a tabela das 19, a equivalência, os censos, a ata da janela, as treze decisões, a ordem das migrations e do rollback | ✅ | `1f2ac3f9` (10:50) antes de `0fe2ecc1` (10:59); PLAN §1–§7 |
| 3 | a conta a conta EMULADA nos dois bancos antes do primeiro apply, 0 divergência; a sabotagem acusou no ensaio; só contagens | ✅ | §6; `G-ensaio/conta-f72-antes*.json`, `G-producao/conta-f72-antes.json`; `H-sabotagens/D-instrumento.txt` |
| 4 | as `0249`–`0253` são as únicas migrations: uma por lote, só `alter policy` das 19, classe validada, `lock_timeout` 2 s, rollback no rodapé, `db:lock` no mesmo commit | ✅ | `1694d6b3` … `326a16e8`; `rollback-f72.test.ts` (o texto no disco); o classificador no CI |
| 5 | nos dois bancos, depois do último lote: nenhuma policy cita `papel_atual` (pelo catálogo); as 19 na forma exata; as 43 de fora e os corpos de função byte a byte; a conta a conta real com 0 divergência depois de CADA lote | ✅ | §7.2, §7.3, §6 |
| 6 | `catalogo_policies.sql` invertido e verde no CI; a sabotagem do piso de volta o derruba | ✅ | o CI; sabotagem A; a mutação `f72-piso-volta-em-tipos-item` |
| 7 | o passo "Isolamento entre empresas" no `banco-sem-docker`, antes dos outros roteiros, travado em `ci-passos.test.ts`, sem `if:` e sem pular; a proteção da `main` não mudou | ✅ | `4cea8e68`; o log do CI (12:05:52, 53 asserções); sabotagem C; nenhuma chamada à proteção da `main` |
| 8 | a trava de `using (true)` verde, recusa a sabotagem, não acusa os comentários da `0070` | ✅ | `using-true-f72.test.ts`; sabotagem B (`B-using-true-mesa.txt`) |
| 9 | o rollback em `supabase/rollback/F72-desfaz.sql`: idempotente, ensaiado do estado final e de um intermediário, na posição certa, com F62–F71 medidos com a F72 no lugar | ✅ | `f72_rollback.sql` rb1–rb5 e os 17 anteriores no CI (sabotagem G) |
| 10 | as mutações novas, cada uma pelo cenário nomeado; as que dependiam do piso com o destino declarado; o teto exato | ✅ | 8 novas, 253/253 no CI; §4.2 (três com destino declarado); teto 253 |
| 11 | para a WAP nada mudou: smoke 0 falha antes do merge (o app velho com o banco novo) e depois do deploy; conferidor 0 recusadas; 13 checagens travadas; tempo na régua | ✅ | §9 (o smoke antes do apply, depois dos lotes e depois do deploy; o conferidor), §7.4 (checagens), §8 (o tempo depois dos applies e depois do deploy) |
| 12 | os documentos vivos sem o piso como termo da leitura (`docs-vivos.test.ts` verde, frases e citações novas); a emenda F72 da MATRIZ, o Anexo F72 do RUNBOOK, a ficha F72 reescrita e a F72B escrita | ✅ | `868fc4d7`, `78721f01`, `41f5a06f`, `87669142`; sabotagem F |
| 13 | a ata da janela e as decisões em `DECISOES.md`; o índice regenerado | ✅ | `98a10c5b`, `c2c24ada`; `indice-decisoes.test.ts` |
| 14 | `1.84.0` no `package.json`, `CHANGELOG.md` e `registry.ts`; a tag anotada `v1.84.0` publicada no merge do PR de documentação | ✅ | `94abc968`; a tag anotada no merge do PR de documentação (o comando e o SHA no PR) |
| 15 | as sabotagens A a G com saída real em `docs/f72-evidencias/` | ✅ | §10.1, `H-sabotagens/` |
| 16 | nenhum dado real em migration, teste, roteiro, evidência ou log; ninguém abriu o `.env.local` | ✅ | as fixtures fictícias; as provas vivas devolvem só contagens e hashes (o id da identidade fica dentro do banco); o `.env.local` só entrou por `--env-file` |
| 17 | o relatório no padrão da F45 à F71: o roteiro do Johnny no topo, a tabela de tempo, o estado de repouso e o "não prova" | ✅ | este arquivo, §1, §2, §13, §14 |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **a leitura das 19 tabelas é só o recorte da empresa**, nos dois bancos, e o app (a v1.84.0, no ar desde 12:54 de 10/12) lê as
  mesmas linhas de antes. Nenhuma policy cita `papel_atual()`; ele só vive dentro de `e_admin()` e `pode_escrever()`, nos 24
  pisos de CARGO (a F72B);
- **as travas seguram o estado:** a 6a reprova o piso de volta em qualquer policy; a 6a-quater congela o texto exato das 19; a
  16a impede que uma escrita ou uma auditoria seja lida só pelo recorte; a trava de `using (true)`; o passo "Isolamento entre
  empresas" falha o CI se uma empresa vir a outra; o injetor com 253 mutações;
- **o rollback está pronto e ensaiado:** `F72-desfaz.sql`, o primeiro da cadeia, idempotente, de qualquer estado;
- **nada agendado por esta fase.** Não há contração e não há janela a esperar: as cinco migrations são o estado final. A Parte B
  segue vermelha pelos 2 achados de dados do #84, e a Parte A pelo #103, como antes;
- **os tipos** não mudaram (o `db:types:diff` verde, 133 funções).

---

# 14. O que este relatório NÃO prova

- **Que uma segunda empresa REAL fica isolada.** Produção e ensaio têm uma empresa só. O isolamento entre empresas foi provado
  com fixtures fictícias: o passo "Isolamento entre empresas" do CI (`isolamento_tenant.sql`, `plataforma_sem_membership.sql`)
  e o conta a conta, que mede cada conta real contra os dois oráculos, mas sem uma segunda empresa para cruzar. É a F73 (o
  piloto) que põe a segunda empresa no ar.
- **Que as classes vazias em produção se comportam como no CI.** Produção não tem conta desativada, tirada nem arquivada hoje; o
  conta a conta real as cobriria se existissem, e o CI as cobre com fixture (4d–4n, P7).
- **Que os 24 pisos de CARGO são redundantes.** A ficha F72B traz a prova lógica pelos corpos; nenhuma medição foi feita nas
  policies de escrita, e nenhuma delas mudou. É a F72B, se o Johnny decidir.
- **Quanto tempo cada `alter policy` segurou o lock.** O conector não devolve; a prova é que nenhum dos dez applies esbarrou no
  `lock_timeout` de 2 s (§7.5).
- **Que o Realtime entregou cada evento durante a troca.** A ata da janela é medida no código e na documentação oficial; nenhum
  assinante foi observado durante o apply.
- **Que a trava de `using (true)` pega todo predicado verdadeiro.** Ela lê o texto literal; SQL dinâmico e `1 = 1` ficam com o
  catálogo (5, 16a, 6a-quater), que olha o estado aplicado — o limite está no cabeçalho do teste.
- **O ganho de tempo das páginas como efeito da fase.** A mediana caiu 5,5% depois dos applies, mas a régua protege contra a
  piora; uma queda dessa ordem está dentro do ruído entre duas medidas (memória da F66), e o custo da leitura real caiu décimos
  de milissegundo (§8).
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas, antes e depois; os números travados não sobem nem descem por
  esta fase.

---

# 15. Pendências e backlog nomeado

- **F72B** — os 24 pisos de cargo (só o censo e as perguntas, ficha no `PLANO-MULTIEMPRESA.md` §7).
- **F73** — o piloto: a primeira empresa nova, o cadastro público, as telas sem sessão; o **seed com duas empresas** (16/11-4).
- **O diagnóstico do #84** (entrega avulsa).
- **Backlog das fases anteriores, sem mudança:** a lista do `RELATORIO-F70C.md` §15 e do `RELATORIO-F71.md` §15 (o write-skew
  da trava do último administrador, a diferença P0002 × 42501 nas RPCs de gestão, o `RUNBOOK-ALARME.md` com "doze checagens",
  e o resto) — por ponteiro, sem repetir.
