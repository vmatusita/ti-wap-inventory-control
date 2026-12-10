# RELATÓRIO F72B — Os pisos de cargo saem, e o cargo sem empresa acaba (v1.85.0)

*10/12/2026 · ordem: [`docs/prompts/F72B-pisos-de-cargo-ultracode.md`](prompts/F72B-pisos-de-cargo-ultracode.md)
· plano: [`PLAN-F72B.md`](PLAN-F72B.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-10 · F72B (v1.85.0)) · branch
`f72b-pisos-de-cargo` · PR de código [#124](https://github.com/vmatusita/ti-wap-inventory-control/pull/124) ·
migrations `0254`–`0257` (ADITIVAS, quatro lotes de `alter policy`) e `0258` (a contração: `drop function` das três) ·
evidências: [`f72b-evidencias/`](f72b-evidencias/).*

> **Estado: ENTREGUE em 10/12, v1.85.0 no ar** (`/api/saude`: `1.85.0` · `2f5442b` · ok, às 17:52:46). Os quatro lotes estão no
> ar no ensaio e em produção, e a contração `0258` também: no ensaio na ordem da cadeia, em produção às 18:26:06, por último. A
> tag `v1.85.0` vai no merge do PR de documentação que traz este fecho.
> - **O código:** congelado em `42f82f5b` (PLAN §10). CI verde em `1d34aa0a` (o código congelado + docs), run 48631511182:
>   `verificar` (359 arquivos, 10.966 casos) e `banco-sem-docker` (90 roteiros, 1.815 asserções; injetor 258/258; o passo
>   "Isolamento entre empresas" com 53 asserções em 0,2 s; `db:types:diff` com 130 funções) —
>   [`depois/ci-1d34aa0a.txt`](f72b-evidencias/depois/ci-1d34aa0a.txt).
> - **O ensaio** (16:43–17:01): o "antes" refeito; os quatro lotes, um de cada vez, cada um com o catálogo igual ao da mesa, o
>   resto das policies e os corpos de função byte a byte, o ledger com o texto exato do arquivo e o **conta a conta real com 0
>   divergência**; a sabotagem do instrumento no 1º lote acusou 2. Depois, a **`0258`**: as três funções ausentes, 143 funções e
>   89 `security definer`, o `authenticated_security_definer` de 59 para 56 (nada novo), as 13 checagens iguais, o conferidor
>   com 0 recusadas.
> - **Produção, os quatro lotes** (17:02–17:11): o "antes" refeito igual ao da tarde; os lotes com as mesmas provas (o `pol_md5`
>   de cada um = o do ensaio = o da mesa); o **conta a conta real com 0 divergência a cada lote** (14 contas reais + a sessão
>   sem conta, 1.710 avaliações por lote); as 13 checagens nos números travados; os advisors iguais; o smoke da branch com 117
>   OK · 1 aviso · 0 falha (o mesmo de antes do apply); o conferidor com 277 pontos e **0 recusadas, 0 com erro, 0
>   reprovados**; o tempo por rota **dentro da régua** (mediana dos p50 logados 406,8 → 407,3 ms; teto 467,8); o custo das duas
>   leituras de auditoria medido (o `InitPlan` do piso saiu; ~0,6–0,8 ms a menos por consulta do admin).
> - **O merge e o deploy:** o #124 saiu do rascunho com o CI do último commit verde (`5731812b`, run 48642810126: `verificar` e
>   `banco-sem-docker`) e o estado CLEAN; merge normal às 17:51:48 (`2f5442b2`). Depois do deploy, em série: o smoke da `main`
>   com 117 OK · 1 aviso (o do kit) · 0 falha; o tempo dentro da régua na primeira medida (mediana dos p50 logados 406,8 → 439,8
>   ms; razão 1,081; teto 467,8; 0 rotas acima — a medida começou 1 min depois do deploy, ver §8).
> - **A janela e a contração:** a prova estática no SHA do merge (11 linhas, todas comentário histórico; o censo de chamadores
>   no banco igual ao da tarde); T0 às 17:54:05 e T1 às 18:24:32 com **Δ = 0** das três em `authenticated`, `service_role` e
>   `anon` (o `papel_atual` de `authenticated` parado no histórico 7.761), `dealloc` 9 e `stats_reset` iguais; a releitura às
>   18:25:31 igual. A janela não teve uso real: o gateway não registrou pedido entre 17:56:10 e 18:27:35 — o Δ = 0 cumpre o
>   critério, e o que sustentou a decisão foi o estático (§7.5). A **`0258` em produção às 18:26:06**, na primeira tentativa, com o texto exato do arquivo (md5 do ledger =
>   o do arquivo). Depois: as três ausentes, **143 funções e 89 `security definer`** (o `fn_md5` = o da mesa e do ensaio), as
>   policies byte a byte iguais às de depois da `0257`, as 13 checagens iguais, o `authenticated_security_definer` de **59
>   para 56** (nada novo), o smoke com 0 falha, o conferidor com **0 recusadas, 0 com erro, 0 reprovados** (277 pontos,
>   115.990 linhas — iguais aos de depois dos lotes), o tempo dentro da régua (406,8 → 414,6 ms) e os tipos gerados do banco
>   com o mesmo conteúdo do `database.ts` no bloco `Functions`, sem as três. Nas `edge_logs`, do deploy até 18:38: 0 pedidos
>   às três e nenhuma resposta 4xx/5xx.
> - **A Parte B** (run 48652388295): igual à última de antes dos applies (run 48586675815), linha a linha, salvo a deriva, que
>   termina na `0258` sem pendente. O vermelho é pelos mesmos 2 achados de dados do #84.
> - **Nenhum rollback nesta run.** Fora os cinco applies, produção só foi lida: o smoke, o conferidor e o `medir.mjs` só leem
>   (além do login das sessões deles), e os blocos de prova terminam em `raise exception`. O `F72B-desfaz.sql` só rodou no CI e
>   na mesa.

A fase muda o texto de 24 regras de escrita e de `/admin` do banco e apaga três funções:
- **Antes:** cada uma das 24 lia `(select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin()))`
  (20 delas) ou `(select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita()))` (4) — o
  "piso" (ter o cargo em QUALQUER empresa) E o conjunto (as empresas onde você tem o cargo). `pendencias_item "admin reabre"`
  tem ainda o par de `unidades_de_escrita()` e o `status`.
- **Depois:** cada uma lê só o conjunto. Nome, comando, papel (`authenticated`) e tabela não mudaram; `admin reabre` guarda o
  par e o `status`. E a `0258` derruba `e_admin()`, `pode_escrever()` e `papel_atual()`: o banco não tem mais cargo sem empresa.
- **Por que nada muda para ninguém:** o conjunto só é não vazio para quem tem membership ativa do cargo, com perfil não
  arquivado, ou para a plataforma — e nesses casos o piso já era verdadeiro. O piso era redundante (PLAN §3, a prova caso a
  caso); a fase prova isso em dados, conta a conta, antes e depois de cada lote, nos dois bancos.

**Para a WAP, nada muda:** as mesmas linhas em toda tela (o conferidor, o smoke e o conta a conta), as 13 checagens nos números
travados, as 38 policies de fora e as 143 funções que ficam byte a byte, o tempo das páginas dentro da régua.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e use o sistema.** Abra Ativos, Movimentações, Itens e um relatório: as mesmas linhas de
   ontem. Faça uma escrita que você faria de qualquer jeito — uma anotação num ativo, um colaborador novo ou um tipo de item — e
   veja que funciona como ontem. A F72B não mudou tela nenhuma; mudou o texto de 24 regras de escrita do banco (que já davam o
   mesmo resultado) e apagou três funções que nada mais chamava.
2. **Abra `/api/saude`**: `1.85.0` e o commit do merge.
3. **No dia seguinte**, confira a execução agendada da Parte B do `saude.yml`: a deriva sem pendente (a `0258` como a mais nova
   no ledger) e as 13 checagens nos números travados (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
   detentor_em_estado_sem_dono 1`, as outras 0). A Parte B segue vermelha pelos 2 achados de dados do #84, como antes da fase.
   Se quiser uma prova a mais: no painel do Supabase, Logs → API Gateway, filtre por `rpc/papel_atual`, `rpc/e_admin` e
   `rpc/pode_escrever` — nenhum pedido desde o deploy. A janela da fase rodou num fim de tarde sem uso (§7.5), então o primeiro
   dia de uso normal é a prova dinâmica que faltou.
4. **`git diff v1.84.0 v1.85.0 --stat`** (até o merge do #124: 183 arquivos; o PR de documentação acrescenta o fecho).
   - **Devem aparecer:** `supabase/migrations/0254`–`0258` com o `migrations.lock.json`; `supabase/rollback/F72B-desfaz.sql`;
     `supabase/tests/` — `catalogo_policies.sql` e `catalogo_secdef.sql` invertidos, `cargo_por_conjunto.sql` e
     `f72b_rollback.sql` novos, os roteiros de cargo reescritos pela família por empresa (`cargo_dev`, `cargo_equivalencia`,
     `cargo_por_empresa`, `isolamento_tenant`, `papeis_rls`, `plataforma_sem_membership`, `definer_sem_tenant`,
     `integridade_tenant`), os `f6x/f7x_rollback.sql` com o `F72B-desfaz.sql` na cadeia e roteiros só com comentário;
     `src/lib/types/database.ts` e `src/lib/supabase/rpc.ts` sem as três; `src/lib/validators/**` (a trava de mesa
     `cargo-sem-empresa-f72b.test.ts`, `rollback-f72b.test.ts`, os rollbacks antigos, os catálogos); `scripts/db/mutacoes.mjs`
     e o teste; `scripts/perf/conta-a-conta.mjs` e o teste; `scripts/docs/docs-vivos.test.ts`; comentários em `src/lib/actions/**`,
     `src/lib/auth/**`, `src/lib/queries/**`, `src/app/**`, `src/components/**` e `scripts/smoke/checagens.ts` (29 arquivos, **só
     comentário** — a prova está em [`depois/so-comentario.txt`](f72b-evidencias/depois/so-comentario.txt)); `src/lib/versoes/registry.ts`,
     `package.json`, `CHANGELOG.md`; os `CLAUDE.md` de `supabase/` e `src/lib/auth/`; `docs/**`.
   - **Não devem aparecer:** migration antiga alterada, corpo de função recriado, policy fora das 24, `.github/workflows/**`,
     `AGENTS.md`, `scripts/smoke/linha-de-base.json` com número maior, `package-lock.json`, entrada antiga do registry.
5. **Abra [`f72b-evidencias/`](f72b-evidencias/)**: `antes/` (o "antes" dos dois bancos, a régua e o tempo), `A-censo/` (as 24,
   os chamadores, os comentários, as frases, as travas), `B-travas/` (os vermelhos e as sabotagens A, B, C, E, F, H), `C-mesa/`
   (o catálogo por parada, o conta a conta da mesa, o desfaz), `D-injetor/` (a mesa do injetor), `E-ensaio/` e `F-producao/` (os
   lotes, as provas, o conta a conta, o smoke, o conferidor, o tempo e o custo), `G-rollback/` (a sabotagem G), `depois/` (o
   build, a prova de só comentário, os comentários por arquivo e o CI #1) e `H-janela/` (a prova estática no SHA do merge, o
   censo de chamadores, a janela, a `0258` em produção com os checks, o pós-deploy, os tipos e a Parte B).

## 1.2 O rollback, se precisar

O `F72B-desfaz.sql` recria `papel_atual()`, `e_admin()` e `pode_escrever()` (nessa ordem: o corpo, o comentário e o EXECUTE de
antes da `0254`), roda o `notify pgrst`, e devolve o piso às 24 policies na ordem inversa dos lotes (`0257` → `0254`), cada lote
entre `set lock_timeout = '2s'` e `reset lock_timeout`. É idempotente, só catálogo, não toca o ledger e volta de qualquer estado:
do final (com a `0258`), de um intermediário (dois lotes, sem a `0258`) e do de antes (CI, `supabase/tests/f72b_rollback.sql`;
RUNBOOK-BANCO, Anexo F72B).

1. **Se o app novo já estiver no ar**, primeiro o revert do PR de código e o deploy: `git revert -m 1 <merge do #124>`, um PR com
   o revert e o merge normal; confira `/api/saude` com `1.84.0`. O app da `1.85.0` não chama as três (a prova estática), mas a
   ordem da fase é essa e fica.
2. **Depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F72B-desfaz.sql`](../supabase/rollback/F72B-desfaz.sql) pelo SQL
   do painel (ou o `execute_sql`), primeiro no ensaio e depois em produção. Sem `begin`/`commit`; pelo `execute_sql` o arquivo
   inteiro é UMA transação: se o lock não vier em 2 s (`55P03`) ou houver deadlock (`40P01`), a chamada inteira se desfaz —
   repita. Não suba o timeout.
3. **Se for preciso descer mais** (F72), o `F72B-desfaz.sql` vem ANTES do `F72-desfaz.sql`, nunca depois (o da F72 devolve o piso
   `papel_atual()` às 19 de leitura e precisa da função de volta).
4. **Os documentos não precisam de rollback:** são texto; o revert do PR os devolve junto.

## 1.3 As pendências que continuam suas (das fases anteriores)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84; a Parte A, pela sonda sem as variáveis `SMOKE_SUPABASE_*`
  no ambiente do workflow — o #103, que esta fase não toca).

O passo a passo de cada uma está nos relatórios da F68B, da F69 e da F70C.

## 1.4 Lembretes

- O próximo prompt é o da **F73** (o piloto), que tem pré-requisitos de custo que são seus.
- O diagnóstico do **#84** continua como entrega avulsa.
- O **seed com duas empresas** (16/11-4) continua no backlog.

---

# 2. A tabela de tempo

Horário de Brasília. Os horários com segundos são da saída do `date`, do ledger, do `now()` das consultas ou do log do CI; os de
minuto vêm do commit ou do arquivo de evidência.

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada e commitada (`9b20efc2`), com a `main` em `v1.84.0` (`c7f6db53`) | 14:4x | 14:45 |
| Frente A: o "antes" dos dois bancos (catálogo, 13 checagens e corpos 14:46:59–14:47:53; `pg_stat_statements` 14:48:22 e 14:49:26, de novo 15:00:50; advisors de segurança 14:5x), os 16 fatos, os censos, o PLAN (`0293e6a9`) | 14:45 | 15:04 |
| Frente B: as travas vermelhas e as sabotagens de mesa (C 15:18:06, A/B 15:19:39, H 15:46:07) (`96c3e5d2`) | 15:04 | 15:47 |
| Frente C: o conta a conta f72b (`29553fa1`), as `0254`–`0258`, uma por commit com o lock gravado num worktree (15:52:18–15:52:39), o `F72B-desfaz.sql` e a cadeia (`137d10a9`); a sabotagem G na mesa (15:45:30) | 15:47 | 15:53 |
| Frentes D e E: os roteiros pela família por empresa, os tipos, os comentários, os documentos, as frases revogadas (sabotagem F 15:55:29), a matriz `cargo_por_conjunto.sql` (16:03:42; sabotagem E), o injetor (`dfbdc7cc`), a ata (`c57b9479`) e a versão `1.85.0` (`d5e31e15`) | 15:53 | 16:05 |
| A mesa: o build (15:5x), o lint, o typecheck, o contraste e o `verificar:actions` (até 16:00:38); `npm run test` cheio #1 (16:05:23–16:08:57: 359 arquivos, 10.942 casos, verde) | 15:55 | 16:09 |
| A revisão adversarial: quatro lentes pelo SHA `d5e31e15` | 16:1x | 16:31 |
| As correções da revisão (`55654564` … `949d39ea`, 16:42:52–16:43:05); `npm run test` cheio #2 (16:40:25: 359/10.966, verde); o SHA congelado `42f82f5b` e o PLAN §10 (`1d34aa0a`, 16:43:14); o push e o #124 em rascunho | 16:35 | 16:43 |
| O CI #1 sobre `1d34aa0a`: verde, run 48631511182 (`verificar` 16:43:36–16:47:42; `banco-sem-docker` 16:43:36–16:50:00; o passo "Isolamento entre empresas" 16:45:09,9–16:45:10,2) | 16:43 | 16:50 |
| O "antes" de novo: o ensaio refeito (16:43–16:44); o conta a conta EMULADO nos dois bancos e a sabotagem D no ensaio; o smoke da branch contra produção ANTES do apply; o tempo "antes" (16:45:53–16:47:56), com a régua escrita antes (`1534b742`) | 16:43 | 16:48 |
| ENSAIO, o "antes": o bloco (4) e o `fn_md5` esperado sem as três (16:49:16–16:50:30, nos dois bancos) | 16:49 | 16:50 |
| ENSAIO, lote `0254`: apply (ledger 16:51:23), prova (16:51:29–16:52:07), conta a conta real (16:52–16:53), a sabotagem D (16:53), `notify` (16:54) | 16:51:20 | 16:54 |
| ENSAIO, lote `0255`: apply (ledger 16:54:20), prova (16:54:25–16:55:04), conta a conta real (16:55) | 16:54:15 | 16:55 |
| ENSAIO, lote `0256`: apply (ledger 16:56:17), prova (16:56:22–16:57:00), conta a conta real (16:57) | 16:56:12 | 16:57 |
| ENSAIO, lote `0257`: apply (ledger 16:58:11), prova (16:58:15–16:58:54), conta a conta real (16:59), `notify` (16:59:50), `pg_stat_statements` (16:59:53) | 16:58:06 | 16:59:53 |
| ENSAIO, a `0258`: apply (ledger 17:00:12), as provas (17:00:23 e 17:01:02), os advisors (17:01:03), o conferidor (17:01:18–17:01:51) (`a3320d1e`) | 17:00:05 | 17:01:51 |
| PRODUÇÃO, o "antes" refeito: 13 checagens (17:02:32), `pg_stat_statements` (17:02:35), bloco (4) (17:03:19), advisors (17:03:41) | 17:02:32 | 17:03:41 |
| PRODUÇÃO, lote `0254`: apply (ledger 17:04:04), prova (17:04:09–17:04:48), conta a conta real, `notify` (17:05:47) | 17:04 | 17:05:47 |
| PRODUÇÃO, lote `0255`: apply (ledger 17:06:00), prova (17:06:05–17:06:44), conta a conta real, `notify` (17:07:38) | 17:06 | 17:07:38 |
| PRODUÇÃO, lote `0256`: apply (ledger 17:07:49), prova (17:07:53–17:08:33), conta a conta real, `notify` (17:09:27) | 17:07:49 | 17:09:27 |
| PRODUÇÃO, lote `0257`: apply (ledger 17:09:42), prova (17:09:46–17:10:25), conta a conta real, `notify` (17:11:19) | 17:09:42 | 17:11:19 |
| PRODUÇÃO, depois dos lotes: as 13 checagens e o `pg_stat_statements` (17:11:23), os advisors de segurança (17:11:27) | 17:11:23 | 17:11:27 |
| PRODUÇÃO, em série: o smoke da branch (17:11:50–17:12:29), o conferidor (17:12:43–17:13:28), o tempo por rota (17:16:46–17:18:47), o custo das 2 leituras de auditoria (17:19:52) (`31cee31e`) | 17:11 | 17:20 |
| A tabela das asserções trocadas (um agente de leitura sobre o diff), o build sobre o código congelado (17:23:07–17:23:30), a prova de só comentário, este relatório conferido por seis leituras, a ata do fecho; os quatro commits (17:41:01–17:41:04, `ec94b084` … `5731812b`) | 17:20 | 17:41 |
| O push, o #124 fora de rascunho (17:41:17), o CI do último commit verde (`5731812b`, run 48642810126: `verificar` 17:41:20–17:46:28, `banco-sem-docker` 17:41:20–17:48:32), o estado CLEAN e o merge normal (17:51:48, `2f5442b2`) | 17:41 | 17:51:48 |
| O deploy: `/api/saude` com `1.85.0` · `2f5442b` · ok | 17:51:48 | 17:52:46 |
| A prova estática no SHA do merge (17:52:06) e o censo de chamadores no banco de produção (17:52:23) | 17:52:06 | 17:52:23 |
| Em série com o app novo: o smoke da `main` (17:52:54–17:53:48) e o tempo por rota (17:53:56–17:56:10) | 17:52:54 | 17:56:10 |
| A janela: T0 (17:54:05), os advisors de segurança (17:54:19), a espera de 30 min em segundo plano, T1 (18:24:32), a releitura imediatamente antes do apply (18:25:31) | 17:54:05 | 18:25:31 |
| A `0258` em PRODUÇÃO (ledger 18:26:06) e as provas: ledger, ausência e 143/89 (18:26:18), bloco (4) (18:27:05), 13 checagens (18:27:15), advisors (18:27:18) | 18:26:06 | 18:27:18 |
| Em série depois da `0258`: o smoke (18:27:34–18:28:14), o conferidor (18:28:18–18:29:00), o tempo por rota (18:29:13–18:31:20); os tipos gerados do banco (18:29) | 18:27:34 | 18:31:20 |
| A Parte B disparada à mão (run 48652388295) | 18:31:55 | 18:33:47 |
| As `edge_logs` do gateway (só contagens): 0 pedidos às três e 0 respostas 4xx/5xx desde o deploy; o tráfego por bloco de 5 min | 18:38:15 | 18:4x |
| A evidência de `H-janela/`, a ficha, os índices, o fecho deste relatório e o PR de documentação | 18:34 | o horário do merge está no PR |
| O PR de documentação, o CI, o merge normal e a tag anotada `v1.85.0` no commit do merge | — | no PR de documentação |

As migrations foram commitadas às 15:52:18–15:52:39 e o último lote de produção foi às 17:09:42: **1 h 17 min**, dentro das 24 h
da ordem (prazo 11/12 15:52).

**Quantas vezes:**
- **`npm run test` cheio na mesa:** 5 — 2 vermelhas durante a escrita das Frentes D/E (início 15:33:30: 4 arquivos e 6 casos falhos
  de 10.922; início 15:38:45: 3 arquivos e 5 casos de 10.923 — o `migrations-lock`, o `diff-tipos` e o `mutacoes` ainda em
  edição) e 3 verdes (início 16:05:23, 10.942 casos; início 16:40:25, 10.966 casos, com as correções da revisão; início 18:41:14, 10.966
  casos, na branch do PR de documentação), todas de 359 arquivos;
- **o build:** 2 (15:5x, antes da revisão; 17:23 sobre `42f82f5b`, colado no §10.3);
- **o CI na branch do código:** 2 runs, os dois verdes — `1d34aa0a` (run 48631511182) e `5731812b` (run 48642810126, o do
  merge); depois, o CI do PR de documentação e a Parte B disparada uma vez (run 48652388295);
- **a mesa PGlite:** a cadeia até cada parada (`0253` … `0258`), a suíte completa nas paradas, os 19 roteiros de rollback, o injetor
  da fase e da revisão;
- **os applies:** 10 (5 no ensaio, 5 em produção — a `0258` por último, às 18:26:06), nenhum repetido, nenhum `55P03`;
- **a janela:** 1 (T0 → T1 com 30 min 27 s), fechada na primeira, sem uso real dentro dela (§7.5); o tempo por rota: 3 medidas em produção (depois dos lotes, do
  deploy e da `0258`), todas dentro da régua na primeira;
- **o conta a conta real:** 8 (um por lote por banco) + 1 sabotado no ensaio; o emulado: 3 (ensaio, ensaio sabotado, produção).

---

# 3. O que mudou, por arquivo e por quê

**O banco (Frente C).**
- `supabase/migrations/0254`–`0257` (ADITIVAS, uma por lote): só `alter policy "<nome>" on public.<tabela> using (…)` / `with
  check (…)`, com o conjunto sozinho, um comando por policy, entre `set lock_timeout = '2s';` e `reset lock_timeout;`, com o
  `ROLLBACK` no rodapé. Os lotes:
  - `0254` vocabulário I: `unidades_apelidos`, `tipos_item`, `motivos` (7);
  - `0255` vocabulário II: `kits_modelos`, `filiais` (6);
  - `0256` registros e vínculos: `relatorios_gerados`, `import_logs`, `eventos_admin` (4);
  - `0257` cadastros e movimento: `colaboradores`, `itens`, `anotacoes`, `pendencias_item` (7).
- `supabase/migrations/0258` (a contração, ADITIVA pelo classificador — `drop function` não toca dado, como a `0193`): `drop function
  public.e_admin(); drop function public.pode_escrever(); drop function public.papel_atual();`, sem `if exists`, sem `cascade`, com
  `lock_timeout` de 2 s e o `notify pgrst` dentro. O `migrations.lock.json` regravado no commit de cada uma (ata (d)).
- `supabase/rollback/F72B-desfaz.sql` (novo) e a cadeia: o PRIMEIRO rollback de todo roteiro, imediatamente antes de cada
  `F72-desfaz.sql`; `f68b`/`f69`/`f70` reaplicam `0254`–`0258` depois da `0253`; `supabase/tests/f72b_rollback.sql` (novo, rb0–rb6,
  de três pontos de partida).

**As travas (Frentes B e D).**
- `supabase/tests/catalogo_policies.sql` **invertido**: a 6a reprova QUALQUER policy de `public` ou de `storage` que cite
  `papel_atual()`, `e_admin()`, `pode_escrever()` ou `e_dev()`, com fronteira de palavra (`\me_admin\(` não casa dentro de
  `empresas_de_admin(`); a 6a-quinquies (nova) congela as 24 de `k_cargo_por_conjunto` no texto EXATO do conjunto; a 16a tira a
  classe das 24 da lista nominal; `k_piso_cargo` virou `k_leitura_por_cargo` e a 6b também reprova o afrouxamento ao recorte de
  todo membro.
- `supabase/tests/catalogo_secdef.sql`: 1c (as quatro funções do cargo sem empresa ausentes, qualquer assinatura e `prokind`), 1d
  (89 `security definer`), 1e (143 funções de `public`).
- `supabase/tests/cargo_por_conjunto.sql` (novo, ata (a)): a matriz de COMPORTAMENTO das 24 — oito contas × 24 policies, 192
  células, M0–M8 (a escrita de verdade, recusada com `42501` ou 0 linhas, com o controle positivo na mesma célula).
- `src/lib/validators/cargo-sem-empresa-f72b.test.ts` (novo): nenhuma migration acima da `0258` executa `create`/`rename to` de uma
  das quatro (comentário não acusa; 64 casos; o limite `U&"…"`/SQL dinâmico declarado — a rede é a 1c).
- `src/lib/validators/rollback-f72b.test.ts` (novo) e os `rollback-f6x/f7x/v1-80-1.test.ts`: a posição do `F72B-desfaz.sql` na cadeia
  e o texto das `0254`–`0258` no disco.
- Os roteiros que chamavam as três foram reescritos pela regra do PLAN §6 (a família por empresa, ou o comportamento) — a tabela
  está no §4.2.
- `scripts/db/mutacoes.mjs` / `.test.mts`: 5 mutações novas, as que dependiam das três reescritas (nenhuma apagada, nenhum
  `derruba` mudou) e o teto 253 → **258**, no número exato.
- `scripts/perf/conta-a-conta.mjs` / `.test.mts`: o bloco `do $f72b$` (cada conta × as 24 × as 31 expressões × cada valor de
  chave; a viva × com piso × sem piso; o universo tem de ser 24/31) e a sabotagem.
- `scripts/docs/docs-vivos.test.ts`: duas frases revogadas (`pisos de cargo`, `24 pisos`) e sete citações datadas contadas (17 → 19
  e 20 → 27).
- `scripts/db/corpo-vigente.test.mts`, `scripts/db/diff-tipos.test.mts` (130 funções; as quatro ausentes por nome — as três e `e_dev` — e as 5 da família presentes),
  `src/lib/supabase/linhas-tipos.test.ts` ((17) e (17b)), `src/lib/itens/migrations-f38.test.ts` (`DA_F38` + `0254`–`0258`).

**Os tipos.** `src/lib/types/database.ts` sem as três (à mão, molde F67) e a entrada `papel_atual` fora do `ESCALARES_ANULAVEIS` de
`src/lib/supabase/rpc.ts`; `db:types:diff` 133 → 130 no CI. A geração do conector depois da `0258` em produção (18:29) tem o mesmo
conteúdo no bloco `Functions`: 130 nomes iguais, as três ausentes, e as 40 entradas com texto diferente são todas forma do gerador
(16) ou comentário de hand-fix (24) — [`H-janela/tipos-depois-0258.txt`](f72b-evidencias/H-janela/tipos-depois-0258.txt).

**Os comentários (decisão 10/12-5).** 29 arquivos de código (`src/lib/actions/**`, `src/lib/auth/**`, `src/lib/queries/**`,
`src/lib/storage/**`, `src/app/**`, `src/components/**`, `scripts/smoke/checagens.ts`) e os `CLAUDE.md` de `supabase/` e
`src/lib/auth/`: a descrição do piso de cargo no presente virou o conjunto, ou "até a F72B". **Nenhum token executável mudou** —
o TypeScript imprime cada arquivo sem comentários nas duas versões e as impressões são iguais nos 29
([`depois/so-comentario.txt`](f72b-evidencias/depois/so-comentario.txt)).

**Os documentos (Frente E).** `ARQUITETURA.md` §4/§10, `ADR-002` §28, `MATRIZ-REGRAS.md` (emenda F72B, R-ACC-230 a R-ACC-235; as
regras antigas com ponte datada, nenhuma reescrita — ata (o)), `RUNBOOK-BANCO.md` (Anexo F72B), `PLANO-MULTIEMPRESA.md` (a ficha
F72B reescrita, a nota na F73, o §11), `docs/README.md`, `docs/prompts/README.md`, `DECISOES.md` (a ata) e `DECISOES-INDICE.md`
(regenerado).

**A versão.** `package.json` `1.85.0`; `CHANGELOG.md` e `src/lib/versoes/registry.ts` com a entrada da F72B (127 entradas).

**O que NÃO mudou:** nenhuma função além das três (o `fn_md5` das 143 que ficam é o mesmo, `f443b20a…`, medido ANTES de qualquer
lote, nos dois bancos), nenhuma policy fora das 24 (o `resto_md5` `2a1b7f4d…` das 38 igual em todo lote), nenhum grant além do
EXECUTE das três, nenhuma tupla, nenhuma linha de `src/app/**` ou `src/components/**` além de comentário.

---

# 4. Os números MEDIDOS × a ficha

## 4.0 A ficha, o cabeçalho e o medido

A ficha F72B de `v1.84.0` (`PLANO-MULTIEMPRESA.md:2637`, "proposta; só o censo e a pergunta") × o cabeçalho da ordem × o medido em
10/12 (PLAN §1, 14:44–15:01, e as evidências):

| | A ficha (`v1.84.0`) | O cabeçalho da ordem | Medido |
|---|---|---|---|
| as policies com o piso de cargo | 24: 2 SELECT · 10 INSERT · 7 UPDATE · 5 DELETE; 20 `e_admin()`, 4 `pode_escrever()` | o mesmo, + 62 policies (54+8), 5 textos | **igual** nos dois bancos (`A-censo/as-24.md`) |
| as três funções | pergunta 1 e 2: apagar `e_admin()`/`pode_escrever()`? e `papel_atual()`? | 146 funções, 92 definer; corpos `0072`/`0225` | igual; a decisão 10/12-4 apaga as três (a `0258`) |
| quem chama as três | "nenhuma função nem policy as chama" depois da F72B | só `e_admin`/`pode_escrever` chamam `papel_atual`; 3 guardas em comentário | igual (§7.5); as 3 guardas a ficha não viu |
| `pg_stat_statements` | — | 0 chamadas de `authenticated`/`anon`/`service_role` | **≠ 7.761** de `authenticated` a `papel_atual` (o contador histórico; Δ 0) |
| os comentários do app | pergunta 3: na F72B ou depois? | 52 linhas em 30 arquivos | 66 linhas em 33 arquivos (≈: com os `CLAUDE.md` aninhados); a decisão 10/12-5 os reescreve aqui |
| a prova | pergunta 4: lógica, ou ensaio em banco? | — | a decisão 10/12-6: as duas (§6) |
| arquivamento de empresa | pergunta 5: confirmar que não existe | `empresas` sem situação (10 colunas) | **igual: não existe** — a linha 8 do censo não muda |
| as travas | — | por nome (injetor 26+29) | 391 ocorrências em 37 arquivos SQL; 38 mutações (F 7 · P 15 · N 16) |
| os tipos | — | `db:types:diff` 133 funções | igual; depois, 130 |

**Os 16 fatos do cabeçalho** (PLAN §1, a tabela completa com o medido ao lado): 12 bateram (✓: 1, 2, 4, 5, 7, 8, 9, 10, 11, 14, 15, 16
— a `main` e o ledger, a ficha, os corpos e as 146/92, o censo de chamadores, os tipos, a equivalência, `empresas` sem situação, o
molde das migrations, a receita da contração, a ordem do rollback, a linha de base, as pendências); 2 bateram com classificação a mais
(≈: 12 as travas, 13 os comentários); 2 divergiram (≠: 3 a FÓRMULA do md5 — as contagens bateram —, 6 o `pg_stat_statements`).

## 4.1 As divergências

As que não bateram, e a consequência de cada uma:

| O cabeçalho da ordem dizia | Medido em 10/12/2026 (catálogo dos dois bancos) | Consequência |
|---|---|---|
| os md5 do catálogo `1803c6b4…` / `d73bfe05…` | pela fórmula escrita em `instrumentos.sql` (a da F71/F72): lista `60ca5eb0…`, catálogo `5cfcce34…`, textos `9e5df4f6…`, resto `2a1b7f4d…` — iguais nos dois bancos | a fórmula do cabeçalho não está escrita; vale a daqui, que se repete igual no depois |
| **0 chamadas** de `authenticated`/`anon`/`service_role` às três no `pg_stat_statements` | **7.761 chamadas de `authenticated` a `papel_atual`**, 1 forma (a citada do PostgREST), `stats_since` 30/07 — o contador histórico do `lerPapel()` de antes da F67 (`v1.73.0`); Δ 0 entre 14:48, 17:02 e 17:11 | não é chamador vivo; a janela prova (Δ = 0 em T0 → T1) |
| travas por nome (injetor 26+29) | 391 ocorrências em 37 arquivos SQL; 38 mutações pelo censo (palavra inteira em `sql`, `prova` e `porque`: F 7 · P 15 · N 16) | o censo classifica (§4.2) |
| 52 linhas de comentário em 30 arquivos | 66 linhas em 33 arquivos (com os `CLAUDE.md` aninhados) | o censo inclui os aninhados |

As contagens das 24 (2 SELECT · 10 INSERT · 7 UPDATE · 5 DELETE; 20 por `e_admin()`, 4 por `pode_escrever()`; 5 textos), as 146 funções
e 92 `security definer`, os corpos das três (`0072`, `0225`), os chamadores (só as próprias três, fora de comentário) e os tipos
(133 funções no `db:types:diff`) bateram.

## 4.2 As asserções trocadas (cada uma declarada, nenhuma afrouxada)

A regra de substituição foi escrita ANTES de qualquer reescrita (PLAN §6). A leitura completa do diff `v1.84.0 → 42f82f5b`, linha
a linha, foi feita por um agente de leitura em contexto limpo e conferida aqui; o essencial, por arquivo:

| Onde | Antes | Depois | Por que é igual ou mais forte |
|---|---|---|---|
| `catalogo_policies.sql` 6a | `ilike '%papel_atual%'` em `public` | o mesmo `or ~ '\m(e_admin\|pode_escrever\|e_dev)"?\s*\('`, em `public` e `storage` | a inversão que a fase pede; fronteira de palavra (o `like '%e_admin%'` casava dentro de `empresas_de_admin`) |
| `catalogo_policies.sql` 6a-quinquies (nova) | — | as 24 por nome, comando, `PERMISSIVE`, `{authenticated}`, árvores com igualdade de texto normalizado (`admin reabre` com o par e o `status`) | igualdade de texto: qualquer termo a mais ou a menos reprova |
| `catalogo_policies.sql` 6b | `ilike '%papel_atual%'` nas 3 de leitura por cargo | o mesmo `or ~ '\mempresas_do_membro"?\s*\('` (`k_piso_cargo` → `k_leitura_por_cargo`) | reprova também o afrouxamento ao recorte de todo membro |
| `catalogo_policies.sql` 16a/16b | a classe pela tabela-verdade `k_recorte_classe` (com `e_admin:`/`pode_escrever:`) | as duas entradas saem; a classe das 24 vem da lista nominal; 16b exige também as funções dos conjuntos | uma policy das 24 fora da lista = "sem classe", reprova |
| `catalogo_policies.sql` 7 | `k_funcoes_acesso` com `e_admin`, `e_dev`, `pode_escrever` | saem | uma policy de Storage com o cargo sem empresa reprova a 7 e a 6a |
| `catalogo_policies.sql` doutrina (árvore sintética) | `'public.e_admin()'::regprocedure` | `'public.e_plataforma()'::regprocedure` | só precisa de uma função sem argumento que exista; a asserção é sobre a FORMA |
| `catalogo_secdef.sql` 1a/1b | a lista de classificadas com `papel_atual`, `e_admin`, `pode_escrever` | só `pode_escrever_filial` | a ausência é afirmada na 1c (nova), com 1d (89) e 1e (143) |
| `cargo_dev.sql` 1z, 4a, 4d, 6e, 8a | `papel_atual()`, `e_admin()`, `pode_escrever()` | `papel_na_empresa(legada)`, `e_admin_na(legada)`, `pode_escrever_na(legada)` | com uma membership por empresa, o global = o da empresa dela (§6/F) |
| `cargo_equivalencia.sql` (a grade antigo × vivo) | as colunas `piso=` e `e_admin/pode_escrever` do vivo pelas funções | por `pg_temp.cargo_mais_forte()` — o mais forte dos `papel_na_empresa(e.id)` — e `in ('admin','dev')` / `in ('dev','admin','operador')` | as funções saíram do banco; a emulação é a definição delas (`0072`/`0225`) sobre a família por empresa. **Limite:** deixou de ser uma segunda fonte independente (a mesma partição, outra fonte) |
| `cargo_por_empresa.sql` P6 | 15 células com as três | 22 células por empresa (A e B), com o ∅/false provado nas DUAS para inativo, arquivado e plataforma arquivada | `_na` distingue a outra empresa (células novas) |
| `cargo_por_empresa.sql` P7 | `exists(empresas_do_membro()) = (papel_atual() is not null)` | `… = exists (select 1 from empresas e where papel_na_empresa(e.id) is not null)` | a linha literal do PLAN §6 ("cargo em alguma empresa") |
| `cargo_por_empresa.sql` Qc | a sabotagem B usava a `e_admin()` real | planta um `e_admin()` (`select false`) só se não existir e o remove no fim | a asserção é a mesma (ata (i)) |
| `isolamento_tenant.sql` 9a, 9o | `papel_atual()` | `papel_na_empresa(v_emp_a)` | a conta é de A só; **limite:** o carimbo vê só A — a B está no 9g |
| `isolamento_tenant.sql` 9g | `papel_atual()` (o mais forte de duas memberships) | `papel_na_empresa(A)`/`(B)` duas vezes: `admin/consulta/admin/consulta`; só em B: `∅/operador` | o cargo de CADA empresa, não só o mais forte |
| `isolamento_tenant.sql` bateria 10 (a classe "tabela de cargo") | `qual ~ '\me_admin\M'` | `qual ~ '\mempresas_de_admin\M'` | a mesma partição com e sem o piso (as duas SELECT de cargo, fixadas pela 6a-quinquies); a parada `0256` da mesa ficou verde (PLAN §4.1) |
| `isolamento_tenant.sql` sabotagem "a escrita confere o cargo e esquece o termo" | `with check ((select pode_escrever()))` | `with check ((select pode_escrever_na(empresa_legada())))` | o mesmo defeito: não olha o `empresa_id` da linha |
| `papeis_rls.sql` 1a, 4a, 4n-a/d/f, 5a | as três | a família por empresa na legada | §6/F |
| `plataforma_sem_membership.sql` P2d, P11c | `papel_atual() = 'dev'` | `papel_na_empresa(A) = 'dev' and (B) = 'dev' and e_admin_na(A, B) and pode_escrever_na(A, B)`; `["dev","dev"]` | duas empresas e os dois derivados |
| `definer_sem_tenant.sql` C1 | a função de sabotagem chamava `e_admin()` | chama `e_plataforma()` | continua "classificada, mas só chama guarda sem empresa" — a mesma classe de defeito |
| `integridade_tenant.sql` L4 | `k_funcoes_pre_0165 = cede7290…` (38) | `fc786a67…` (36; `e_admin` e `pode_escrever` na exclusão nominal) | medida na mesa, confirmada no CI (ata (c)) |
| `mutacoes.test.mts` o teto | 253 | **258** | o número exato, sem folga |
| `mutacoes.test.mts` a classe "papel confere, escopo esquecido" | `toContain 'pode_escrever()'` | `toContain 'empresas_de_escrita()'` e dois `not.toContain` | uma asserção a mais |
| `corpo-vigente.test.mts` ALVOS | `papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()` | `papel_na_empresa(uuid)`, `e_admin_na(uuid)`, `pode_escrever_na(uuid)`, `empresas_de_admin()`; + "as quatro pedidas pelo nome não resolvem" | ata (f) |
| `diff-tipos.test.mts` | `funcoes.size === 133` | `=== 130`, as quatro ausentes por nome e as 5 da família presentes | presença e ausência nomeadas |
| `linhas-tipos.test.ts` (17), (17b) | `chamarRpc('papel_atual')` | `ultima_migracao_aplicada` (a mesma forma de escalar anulável) e `@ts-expect-error` em `papel_atual` | ata (e) |
| `catalogos-seguranca.test.ts` | `k_recorte_classe` com as duas entradas | sem elas, e `k_cargo_por_conjunto` = as 24 lidas das migrations `0254`–`0257` | lista derivada do disco |
| as travas dos rollbacks antigos | `(?!F72-desfaz\.sql)` | `(?!F72B?-desfaz\.sql)` (em `rollback-f72.test.ts`, `(?!F72B-desfaz\.sql)` acrescentado onde não havia lookahead); `f70c` deixa o `f72b_rollback.sql` fora; `f71`/`f72` tiram a linha do `F72B-desfaz` do trecho "entre o begin e o topo" | o único afrouxamento de forma; **compensado**: a ordem nova é EXIGIDA em `rollback-f72b.test.ts` (imediatamente antes de cada `F72-desfaz`) |

**As mutações do injetor.** Medido sobre o módulo, `v1.84.0` × agora: **nenhuma sumiu** (os 253 ids de antes existem), **nenhum
`derruba` mudou**, **5 novas** (`f72b-e-admin-volta`, `f72b-admin-com-escrita`, `f72b-admin-com-membro`, `f72b-reabre-sem-par`,
`f72b-e-admin-volta-funcao`), e o CI detectou **258/258** pelo cenário nomeado. As que citavam as três, pelo censo da Frente A
(palavra inteira em `sql`, `prova` e `porque`: 38 — F 7 chamam como executável, P 15 em policy ou texto, N 16 só em comentário SQL ou
na descrição), medidas mutação a mutação:
- **as 7 F e as 15 P mudaram** — as 22 reescritas que a ata registra;
- **das 16 N** (a ata: "16 intactas"), **14 estão byte a byte** e **2 foram tocadas**: a `prova` de `catalogo-storage-decide-so-por-bucket`
  (a prova cega desde a F72, ata (n)) e só o `porque` de `f72-auditoria-lida-pelo-recorte` (correção no fecho da ata, (ab));
- por palavra seguida de parêntese só em `sql`/`prova`: 31 citam — 22 reescritas, 9 intactas, e as 9 citam só dentro de comentário
  SQL (os corpos copiados de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev`).

O número que não depende de critério: nenhuma removida, nenhum `derruba` afrouxado, 258/258 detectadas.

**Suspeitas que a leitura levantou e o destino de cada uma:**
- os blocos ANTIGOS de `conta-a-conta.mjs` `f66`, `f67` e `f72` (não os `f67b` e `f69`) chamam as três no SQL de prova e falham depois da
  `0258`, sem a guarda "só antes da `0258`" que o bloco `f72b` tem. Não afrouxa asserção (são instrumentos de medição de fases
  passadas, excluídos da prova estática); vai ao backlog (§15);
- `cargo_equivalencia.sql` e `isolamento_tenant.sql` 9a/9o: os limites estão na tabela acima;
- a classe "tabela de cargo" da bateria 10 por `empresas_de_admin`: uma 3ª policy de SELECT por esse conjunto mudaria o universo
  da bateria sem aviso no roteiro — a 16a e a 6a-quinquies a pegam antes.

## 4.3 A ata só cresce

`git diff v1.84.0 -- docs/DECISOES.md` só acrescenta no fim (a entrada `2026-12-10 · F72B (v1.85.0)`), e o índice gerado foi
regenerado (`indice-decisoes.test.ts` verde). Nenhuma linha de ata de outra fase mudou.

---

# 5. As decisões

O texto inteiro, com o motivo, está no PLAN §7 (as treze) e na ata (os itens (a)–(z) e os do fecho). As decisões do Johnny que a
fase aplica: **10/12-4** (apagar as três numa contração, em produção por último), **10/12-5** (os comentários na própria fase, só
comentário), **10/12-6** (a prova lógica + o conta a conta nos dois bancos); herdadas: 10/12-2, 13/11-1 a 13/11-3, 01/12-4 a 01/12-6,
16/11-4. O que cada uma das treze fixou:

1. **Os lotes:** quatro, 7/6/4/7, e a contração.
2. **A forma final:** o conjunto sozinho; `admin reabre` com o par e o `status`.
3. **A classe:** ADITIVA nas cinco.
4. **O rollback:** um arquivo, idempotente, o PRIMEIRO da cadeia, ensaiado de três pontos.
5. **A inversão dos catálogos:** a 6a pelas quatro, com fronteira de palavra; a 6a-quinquies; a 1c/1d.
6. **A trava de mesa:** `create`/`rename to` de uma das quatro acima da `0258` reprova.
7. **O conta a conta f72b:** cada conta × as 24 × as 31 expressões, viva × com piso × sem piso.
8. **A janela e a contração:** T0 depois do deploy, ≥ 30 min, Δ = 0.
9. **A regra de substituição** (§4.2).
10. **O injetor:** reescritas, nenhuma apagada, 4 novas (+1 da revisão), teto exato.
11. **As frases revogadas:** `pisos de cargo` e `24 pisos`; as datadas contadas.
12. **Os tipos:** à mão, `db:types:diff` 133 → 130.
13. **A versão:** `1.85.0`, duas frases de operador.

**O que esta ordem muda na ficha** (a ficha de `v1.84.0` era "proposta; só o censo e a pergunta"):
- **de "proposta" a fase**, com as três decisões do Johnny (10/12-4, 10/12-5, 10/12-6) e a resposta MEDIDA da pergunta 5: não existe
  arquivamento de empresa (`empresas` tem 10 colunas e nenhuma situação; só perfil e conta se arquivam), então o conjunto e o piso
  filtram pelo mesmo perfil e a equivalência vale sem caso a mais;
- **a contração das três funções**, que a ficha só perguntava (perguntas 1 e 2): a `0258` derruba `e_admin()`, `pode_escrever()` e
  `papel_atual()`, em produção por último;
- **os comentários do app nesta fase** (pergunta 3): 29 arquivos de código e 2 `CLAUDE.md`, só comentário;
- **as migrations `0254`–`0258`**: quatro lotes de `alter policy` e a contração (a ficha não numerava);
- **o censo de chamadores** com as três guardas que citam `e_admin()` só em comentário (`guarda_acervo`, `membros_guarda_dev`,
  `profiles_guarda_dev`), que a ficha não viu (§7.5).

---

# 6. A equivalência e o conta a conta

**A prova lógica** (PLAN §3): com A = `e_admin()`, B = `empresa_id ∈ empresas_de_admin()`, C = `pode_escrever()`, D = `empresa_id ∈
empresas_de_escrita()`: B ⇒ A (o conjunto só tem empresa para membership ativa `dev`/`admin` com perfil não arquivado — e então o
mais forte das ativas é `dev` ou `admin` — ou para a plataforma, que tem `papel_atual() = 'dev'`), e D ⇒ C da mesma forma. Nenhum
termo é NULL (A e C são `coalesce(…, false)`; o `array(select …)` vazio é `{}`). Logo A ∧ B ≡ B e C ∧ D ≡ D como valores de verdade.
A armadilha (o `papel_atual()` não é por empresa) só tornava A mais FRACO que B; tirar A não abre nada.

**A prova em comportamento** (CI): `cargo_por_conjunto.sql`, oito contas × 24, nas paradas `0253` … `0258` da mesa, com e sem o
piso: o mesmo resultado em todas (`B-travas/matriz-cargo-por-conjunto.txt`).

**A prova conta a conta** (`scripts/perf/conta-a-conta.mjs`, bloco `f72b`): para cada conta real do banco (e a sessão sem conta),
com as claims dela, numa transação `read only` terminada em `raise exception`, avalia cada uma das 24 policies por NOME (31
expressões: o USING e o WITH CHECK de cada comando) para cada empresa (as que existem e uma ausente) e, em `admin reabre`, cada filial
e cada `status`: a expressão VIVA do catálogo × o oráculo com o piso × o oráculo sem o piso, e a viva fora das duas formas. Quatro
classes de divergência, todas têm de ser 0. Só saem contagens.

| Banco · momento | Contas | Avaliações | Vivas com piso / sem | Divergências (viva×sem · viva×com · com×sem · fora) | Evidência |
|---|---|---|---|---|---|
| ensaio · antes (emulado) | 5 + sem conta | 684 | 31 / 0 | 0 · 0 · 0 · 0 | `E-ensaio/conta-f72b-antes.json` |
| ensaio · antes (SABOTADO) | 5 + sem conta | 684 | 31 / 0 | **1 · 1** · 0 · 0 (total 2) | `E-ensaio/conta-f72b-antes-sabotada.json` |
| produção · antes (emulado) | 14 + sem conta | 1.710 | 31 / 0 | 0 · 0 · 0 · 0 | `F-producao/conta-f72b-antes.json` |
| ensaio · depois da `0254` | 5 + sem conta | 684 | 22 / 9 | 0 · 0 · 0 · 0 | `E-ensaio/lotes/0254-conta-f72b-depois.json` |
| ensaio · depois da `0254` (SABOTADO) | 5 + sem conta | 684 | 22 / 9 | **1 · 1** · 0 · 0 (total 2) | `E-ensaio/lotes/0254-conta-f72b-depois-sabotada.json` |
| ensaio · depois da `0255` · `0256` · `0257` | 5 + sem conta | 684 cada | 14/17 · 10/21 · **0/31** | 0 em todas | `E-ensaio/lotes/025{5,6,7}-conta-f72b-depois.json` |
| produção · depois da `0254` · `0255` · `0256` · `0257` | 14 + sem conta | 1.710 cada | 22/9 · 14/17 · 10/21 · **0/31** | 0 em todas | `F-producao/lotes/025{4..7}-conta-f72b-depois.json` |
| a mesa (PGlite) · `0253` e `0257` | 9 + sem conta | 1.950 | — | 0; a sabotagem D: 2 | `C-mesa/conta-a-conta-mesa.txt` |

As contas por classe: produção 12 ativas, 2 da plataforma, 2 sem membership, 0 desativadas, 0 tiradas, 0 arquivadas; ensaio 3
ativas, 2 desativadas. As classes vazias são cobertas no CI pela matriz (M4 desativado, M5 tirado, M6 arquivado). Em nenhuma das 12
rodadas houve corrida (`corrida 0`) e o universo deu 24/31 em todas.

**Depois da `0258` o conta a conta não roda mais:** o oráculo "com piso" chama `e_admin()`. O estado final é provado pelo catálogo
(as 24 na forma exata, as três ausentes), pela matriz do CI e pelo conferidor e o smoke.

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

- **Portão 1** (a conta a conta emulada limpa nos dois bancos, as travas e o CI verdes liberam o ensaio): o emulado com 0
  divergência no ensaio e em produção, a sabotagem acusando; CI #1 verde sobre o código congelado (16:50:00). ✅
- **Portão 2** (o ensaio com os quatro lotes, a conta a conta real limpa a cada um, a `0258` e o conferidor liberam produção):
  §7.2 e §9 (16:49–17:01). ✅
- **Portão 3** (produção com os quatro lotes, a conta a conta real, o smoke da branch e o conferidor limpos liberam o merge):
  §7.2 e §9 (17:02–17:13); o tempo dentro da régua (§8). ✅
- **Portão 4** (o deploy com o smoke e o tempo por rota na régua libera a janela): `/api/saude` com `1.85.0` · `2f5442b`
  (17:52:46); o smoke da `main` com 0 falha; o tempo 406,8 → 439,8 ms, dentro da régua (§8, §9). ✅
- **Portão 5** (a janela com Δ = 0 e a prova estática liberam a `0258` em produção): a prova estática no SHA do merge só com
  comentário histórico; T0 17:54:05 → T1 18:24:32 com Δ = 0 nos três papéis e `dealloc`/`stats_reset` iguais; a releitura às
  18:25:31 igual (§7.5). ✅
- **Portão 6** (a `0258` com o smoke, o conferidor e as checagens limpos libera a Parte B): §7.2–§7.4 e §9 (18:26–18:31). ✅
- **Portão 7** (a Parte B sem achado novo libera o fechamento): igual à última de antes dos applies, salvo a deriva, que termina
  na `0258` sem pendente; o vermelho é o dos 2 achados de dados do #84, como antes da fase (§9). ✅

## 7.2 Lote a lote

Cada apply pelo `apply_migration` do conector, com o `name` sem o número e o TEXTO EXATO do arquivo; depois de cada um, a prova de
catálogo (`instrumentos.sql`, bloco 4), o conta a conta real e o `notify pgrst`. O md5 do texto que o ledger guardou
(`md5(array_to_string(statements, ''))`) = o md5 do arquivo, em todos.

| Lote | Ensaio (ledger) | Produção (ledger) | As 24: no conjunto / com o piso | Citam as três | `pol_md5` (= mesa = ensaio = produção) | md5 do arquivo = ledger |
|---|---|---|---|---|---|---|
| antes | — | — | 0 / 24 | 24 | `5cfcce34…` | — |
| `0254` | 16:51:23 | 17:04:04 | 7 / 17 | 17 | `85bfcb1a…` | `bf18f83c…` |
| `0255` | 16:54:20 | 17:06:00 | 13 / 11 | 11 | `fbe693aa…` | `f49a7921…` |
| `0256` | 16:56:17 | 17:07:49 | 17 / 7 | 7 | `b3658fb2…` | `60c78329…` |
| `0257` | 16:58:11 | 17:09:42 | **24 / 0** | **0** | **`a18abe7a3f7d870dea3d4abe12e4bf89`** | `e5a9c2ef…` |
| `0258` | 17:00:12 | **18:26:06** | 24 / 0 | 0 | `a18abe7a…` (igual) | `5d9e9929…` |

Em todos os lotes: `resto_md5` `2a1b7f4d…` (as 38 de fora) e, até a `0257`, `fn` 146/92 `9bf73623…` iguais ao "antes"; 62
policies. Depois da `0258`, no ensaio (17:00) e em produção (18:26): `fn` **143/89 `f443b20af0a1dfefdb66189feeeb2af6`** — o valor ESPERADO, medido nos dois bancos
antes de qualquer lote pela fórmula do bloco 4 sem as três — e `to_regprocedure` das três NULL, nenhuma função com esses nomes em
esquema algum. Os detalhes: [`E-ensaio/lotes/catalogo-por-lote.txt`](f72b-evidencias/E-ensaio/lotes/catalogo-por-lote.txt) e
[`F-producao/lotes/catalogo-por-lote.txt`](f72b-evidencias/F-producao/lotes/catalogo-por-lote.txt); a `0258` em produção:
[`H-janela/0258-producao.txt`](f72b-evidencias/H-janela/0258-producao.txt).

## 7.3 O catálogo, antes × depois

| | Antes (os dois bancos) | Depois dos lotes (os dois) | Depois da `0258` (os dois) |
|---|---|---|---|
| policies | 62 (public 54 · storage 8) | iguais | iguais |
| por comando, `public` | DELETE 6 · INSERT 14 · SELECT 23 · UPDATE 11 | iguais | iguais |
| as 24 com o piso | **24** (20 `e_admin`, 4 `pode_escrever`) | **0** | 0 |
| policies que citam as três | 24 | 0 | 0 |
| `pol_md5` | `5cfcce34089520eb66d61b5541bb08b1` | `a18abe7a3f7d870dea3d4abe12e4bf89` | igual |
| `resto_md5` (as 38 de fora) | `2a1b7f4db8a8261cd0f25063e763be01` | igual | igual |
| funções · `security definer` | 146 · 92 | iguais | **143 · 89** |
| `fn_md5` | `9bf73623657d015e6a6a6181b69a6c25` | igual | `f443b20af0a1dfefdb66189feeeb2af6` (= o esperado) |
| as três existem | 3 | 3 | **0** |
| ledger | ensaio 250 · produção 243 | ensaio 254 · produção 247 | ensaio 255 · produção **248** |

## 7.4 As 13 checagens e os advisors

- **As 13 checagens** (só lidas, antes e depois de cada etapa): produção `backup_orfao 12 · arquivo_termo_orfao 3 ·
  conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 9 em 0, a 14ª (fora do alarme) 0; ensaio
  `operador_sem_filial 1`, as outras 12 em 0, a 14ª 1. **Iguais ao "antes" nos dois bancos**, depois dos lotes e depois da
  `0258`. Produção foi lida no "antes" (17:02:32), depois dos quatro lotes (17:11:23) e depois da `0258` (18:27:15); o ensaio, no "antes" (16:43–16:44) e
  depois da `0258` (17:01) — no ensaio não houve leitura entre o último lote e a contração.
- **Advisors de segurança:** produção no "antes" (17:03:41) e depois dos lotes (17:11:27); ensaio no "antes" e depois da `0258`
  (17:01:03). Antes, nos dois bancos, `rls_enabled_no_policy` 8 · `anon_security_definer_function_executable`
  2 · `authenticated_security_definer_function_executable` 59 · `auth_leaked_password_protection` 1. Depois da `0258` no ensaio:
  **59 → 56** (saíram `e_admin`, `papel_atual`, `pode_escrever`; nenhum novo). Produção depois dos lotes: 8 · 2 · 59 · 1, igual; antes da
  `0258` (17:54:19), igual; depois dela (18:27:18), **59 → 56**, as mesmas três a menos. **Nenhum achado novo,
  nenhum que cite uma das 24.**
- **Advisors de desempenho, produção** (17:25, depois dos lotes): `unindexed_foreign_keys` 36 · `no_primary_key` 1 · `unused_index`
  6 · `multiple_permissive_policies` 1 — iguais aos que a F72 registrou no "depois" dela (o estado de partida desta fase). O
  `multiple_permissive_policies` é o de `pendencias_item` UPDATE (`admin reabre` + `operador resolve`), que já existia: duas policies
  permissivas no mesmo comando, não o texto delas. O "antes" desta fase não leu os de desempenho; a comparação é com a F72 (ata (ae)).
  Evidência: [`F-producao/advisors-desempenho.txt`](f72b-evidencias/F-producao/advisors-desempenho.txt).

## 7.5 A janela da contração

**A janela, como rodou** ([`H-janela/janela.txt`](f72b-evidencias/H-janela/janela.txt)):
- **a prova estática no SHA do merge** (`2f5442b2`, 17:52:06, o comando do RUNBOOK): 11 linhas, 0 fora de comentário, cada uma
  lida — comentário histórico datado ou JSDoc de exemplo ([`H-janela/prova-estatica.txt`](f72b-evidencias/H-janela/prova-estatica.txt));
  o censo de chamadores refeito no banco de produção depois do merge (17:52:23): o mesmo da tarde, com os mesmos md5
  ([`H-janela/censo-chamadores-producao.txt`](f72b-evidencias/H-janela/censo-chamadores-producao.txt));
- **T0 às 17:54:05**, 1 min 19 s depois do `/api/saude` com a versão nova: em `authenticated`, só o histórico `papel_atual`
  7.761; `service_role` e `anon` sem entrada; `dealloc` 9; `stats_reset` 09/07 12:30:38. Os advisors de segurança às 17:54:19,
  iguais (8 · 2 · 59 · 1);
- **a espera:** `sleep 1810` em segundo plano. **T1 às 18:24:32** (30 min 27 s): todas as linhas iguais ao T0 — **Δ = 0** em
  `authenticated`, `service_role` e `anon`; `dealloc` e `stats_reset` iguais. A janela fechou na primeira tentativa;
- **o tráfego — o limite da janela, medido depois:** o `medir.mjs` atravessou o T0 (cerca de 2 min dentro da janela; sintético,
  com a sessão de operador); o smoke rodou antes. Lidas às 18:38, as `edge_logs` do gateway (só contagens) mostram que **de 17:56:10
  a 18:27:35 nenhum pedido chegou ao Supabase**: ninguém usou o sistema durante a janela. O Δ = 0 cumpre o critério do RUNBOOK, mas
  como prova dinâmica cobriu ~2 min de tráfego meu. **Dois desvios da receita (RUNBOOK, Anexo F72B), declarados:** o passo 4 pede o
  tráfego sintético para a janela não ficar vazia, e eu o rodei logo depois do deploy, quase todo antes do T0; o passo 1 (pedir a quem
  estiver com o sistema aberto que recarregue a página) não teve canal nesta run autônoma. A decisão de aplicar se apoiou, de fato, no estático — a prova no SHA do merge, o
  censo de chamadores do banco e as versões anteriores sem chamada às três (o item seguinte). Depois do drop, as mesmas `edge_logs`:
  **0 pedidos às três e 0 respostas 4xx/5xx** em qualquer rota de 17:52:46 a 18:38:15 (9.836 pedidos, todos do smoke, do conferidor
  e do `medir.mjs`) — [`H-janela/edge-logs-as-tres.txt`](f72b-evidencias/H-janela/edge-logs-as-tres.txt). Ata (am);
- **a Skew Protection:** na F70B, uma aba presa à versão anterior chamou a função 37–48 min depois do deploy. Aqui a versão
  anterior não chama nenhuma das três: `rpc('…')` às três dá 0 em `v1.84.0`, `v1.83.0`, `v1.82.0` e `v1.81.0` (de 08/12 a hoje,
  mais que o teto de 12 h), e a única linha fora de `//`/`*` nelas é a continuação de um comentário JSX
  (`checklist-faltantes.tsx:248`, lido). As 24 policies moram no banco e valem para qualquer versão do app;
- **a releitura imediatamente antes do apply** (18:25:31): igual ao T1; ledger 247; as três presentes; 146/92;
- **o apply** às 18:26:06, na primeira tentativa (`lock_timeout` 2 s, sem `55P03`), com o texto exato do arquivo: o md5 do
  ledger = o do arquivo (`5d9e9929…`), ledger 248 ([`H-janela/0258-producao.txt`](f72b-evidencias/H-janela/0258-producao.txt)).

**O censo de chamadores** ([`A-censo/chamadores.md`](f72b-evidencias/A-censo/chamadores.md), nos dois bancos, 14:4x, e no repositório):
- **no banco:** fora de comentário, só `e_admin()` e `pode_escrever()` chamam `papel_atual()` (e saem juntas na `0258`); as 24 policies
  as citam (saíram nos lotes); `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` citam `e_admin()`/`e_dev()` **só em comentário**
  do corpo (ficam: backlog); 0 views, matviews, regras, defaults e CHECKs; nenhum dos 67 gatilhos as chama; `cron.job` e
  `supabase_functions.hooks` não existem; nenhuma Edge Function nos dois projetos. Universo: 255 funções em 8 esquemas, 13 views, 67
  gatilhos. O Postgres não registra dependência de corpo de função, então a busca é por texto com fronteira de palavra; a de policy
  ele registra (o `drop` recusaria com `2BP01` — a `0258` não aplica sobre a `0253` na mesa);
- **no repositório:** nenhum chamador fora de comentário (a prova estática no SHA do merge, acima: 11 linhas, todas comentário).

O que já se sabe, de hoje: o `pg_stat_statements` de produção mostra, para as três, só o contador histórico de `papel_atual` em
`authenticated` (7.761, forma RPC, do `lerPapel()` de antes da F67), **Δ 0** entre 14:48, 17:02 e 17:11 com a v1.84.0 no ar e os
lotes aplicados; `service_role` e `anon` 0; `dealloc` 9 e `stats_reset` 09/07 iguais. No ensaio, depois da `0257` e antes da `0258`:
só o papel `postgres` (os instrumentos).

**O lock:** cada `alter policy` pede `ACCESS EXCLUSIVE` na tabela; cada lote rodou numa transação curta com `lock_timeout` de 2 s.
Em produção, os cinco applies (os quatro lotes e a `0258`) na 1ª tentativa, sem `55P03` (registrado em
`F-producao/lotes/catalogo-por-lote.txt` e `H-janela/0258-producao.txt`); no ensaio, uma
linha de ledger por lote (251 a 255), sem registro escrito de erro ou de tentativa repetida. O tempo de lock em si não foi medido (o
conector não o devolve).

---

# 8. O custo e o tempo por rota

**O custo das 2 leituras de auditoria** (as duas SELECT das 24: `eventos_admin "admin le auditoria"` e `import_logs "leitura
operador"`), em produção, depois dos lotes e antes da `0258` (17:19:52), pela forma do `medir-rls.mjs` (F59/F66) num bloco à parte
— o script não cobre estas duas tabelas e está congelado. A identidade escolhida DENTRO do banco; `explain (analyze)` como
`authenticated` com as claims; N = 9 intercaladas; F0 = a leitura com a RLS de hoje (só o conjunto), FP = a mesma com o piso de
antes por cima (`and (select public.e_admin())`). Controle negativo (sem identidade) 0 linha; o admin leu o esperado (50 e 12):

| Leitura · identidade | F0 (hoje) exec mediana | FP (com o piso) | Custo estimado F0 → FP | Subplanos F0 → FP |
|---|---:|---:|---|---|
| `eventos_admin` · admin | **0,643 ms** | 1,437 ms | 15,57 → 15,83 | `InitPlan 1` → `InitPlan 1, InitPlan 2` |
| `import_logs` · admin | **0,645 ms** | 1,273 ms | 7,58 → 7,84 | idem |
| `eventos_admin` · operador (0 linha) | 0,547 ms | 0,589 ms | idem | idem |
| `import_logs` · operador (0 linha) | 0,597 ms | 0,669 ms | idem | idem |

O piso era um `InitPlan` a mais por consulta (`e_admin()` → `papel_atual()`, que lê `plataforma_admins`, `profiles` e `membros`); sem
ele, a leitura da auditoria pelo admin ficou ~0,6–0,8 ms mais curta por consulta, com as mesmas linhas. Um defeito do bloco,
declarado: o indicador `piso_no_plano` por texto deu `true` também em F0 — casou dentro de `empresas_de_admin()`, a armadilha do
PLAN §4.1 —; a evidência é a contagem de subplanos. Evidência: [`F-producao/custo-auditoria.txt`](f72b-evidencias/F-producao/custo-auditoria.txt).
As outras 22 das 24 são de escrita (INSERT/UPDATE/DELETE) e nenhuma é avaliada pelas rotas GET.

**O tempo por rota** (`medir.mjs`, a régua escrita antes do "antes": a mediana dos p50 logados depois ≤ 1,15 × a de antes; nenhuma
rota com p50 > max(1,30 × o seu, o seu + 150 ms)). O "antes" (16:45:53–16:47:56) é de hoje, com a v1.84.0 no ar e as 24 com o
piso. **Depois dos lotes**, com a v1.84.0 ainda no ar (17:16:46–17:18:47):
- **mediana dos p50 das 18 rotas logadas: 406,8 → 407,3 ms** (razão 1,001; teto 467,8 ms), na primeira medida, sem remedição;
- **0 rotas acima do teto**; a maior alta, `/ajuda/acesso-e-sessoes` +27,9 ms; a maior queda, `/movimentacoes/nova` −62,9 ms;
- a porta pública `/r/wap/relatorios/acesso` 137,0 → 137,1 ms; `/login` 39,7 → 35,5 ms.

A tabela rota a rota: [`F-producao/tempo-depois-lotes-leitura.md`](f72b-evidencias/F-producao/tempo-depois-lotes-leitura.md).

**Depois do deploy** (a v1.85.0 no ar, 17:53:56–17:56:10): mediana **406,8 → 439,8 ms** (razão 1,081; teto 467,8), **0 rotas
acima do teto**, na primeira medida. É mais que os 407,3 de depois dos lotes, com o mesmo código executável e o mesmo banco: a medida
começou 1 min 10 s depois do `/api/saude` mostrar a versão nova, e atribuo a alta a instâncias recém-criadas (é
uma leitura, não uma medida); as três rotas públicas ficaram iguais
([`H-janela/tempo-depois-deploy-leitura.md`](f72b-evidencias/H-janela/tempo-depois-deploy-leitura.md)).

**Depois da `0258`** (18:29:13–18:31:20): mediana **406,8 → 414,6 ms** (razão 1,019), **0 rotas acima do teto**; a maior alta,
`/movimentacoes` +36,8 ms; a maior queda, `/movimentacoes/nova` −46,9 ms
([`H-janela/tempo-depois-0258-leitura.md`](f72b-evidencias/H-janela/tempo-depois-0258-leitura.md)). A volta para perto do
antes, com o mesmo código e as mesmas policies, apoia a leitura do pós-deploy.

---

# 9. O conferidor e o smoke

**O smoke da branch** (`node --env-file=.env.local scripts/smoke/smoke-prod.mjs`, sem flag; o app no ar é a v1.84.0):
- antes do apply (16:4x): **117 OK · 1 aviso · 0 n/a · 0 falha**;
- depois dos quatro lotes (17:11:50–17:12:29): **117 OK · 1 aviso · 0 n/a · 0 falha** — o mesmo aviso (`kits_modelos` sem kit
  cadastrado em produção, a policy de anon não provada), linha a linha igual ao de antes salvo o volume do dia (termos 367 → 368 e
  tamanhos de página);
- depois do deploy, a `main` (17:52:54–17:53:48): **117 OK · 1 aviso · 0 n/a · 0 falha**, o mesmo aviso;
- depois da `0258` (18:27:34–18:28:14): **117 OK · 1 aviso · 0 n/a · 0 falha**, o mesmo aviso.
- Evidência: [`F-producao/smoke-antes-do-apply.txt`](f72b-evidencias/F-producao/smoke-antes-do-apply.txt) e
  [`F-producao/smoke-depois-dos-lotes.txt`](f72b-evidencias/F-producao/smoke-depois-dos-lotes.txt); depois do deploy e da `0258`:
  [`H-janela/smoke-depois-deploy.txt`](f72b-evidencias/H-janela/smoke-depois-deploy.txt) e
  [`H-janela/smoke-depois-0258.txt`](f72b-evidencias/H-janela/smoke-depois-0258.txt).

**O conferidor** (`scripts/formas/conferir.mts`, toda forma de leitura do app, com a sessão do smoke):

| Banco | F72 (10/12, manhã) | F72B | Ponto a ponto |
|---|---|---|---|
| ensaio, depois da `0258` (17:01:18–17:01:51) | 253 pontos · 88.243 linhas · 0 recusadas · 3 com erro · 4 reprovados | 253 · 88.243 · **0 recusadas** · 3 · 4 | **253/253 idênticos** |
| produção, depois dos quatro lotes (17:12:43–17:13:28) | 277 · 115.912 · 0 · 0 · 0 | 277 · 115.990 · **0 recusadas · 0 com erro · 0 reprovados** | 247/277 idênticos; os 30 diferentes são o volume do dia (movimentações 4.090 → 4.093, termos 365 → 368, anotações 69 → 70, as sugestões +1); em todos, lidas = count |
| produção, depois da `0258` (18:28:18–18:29:00) | — | 277 · 115.990 · **0 recusadas · 0 com erro · 0 reprovados** | **277/277 idênticos** aos de depois dos lotes; lidas = count em todos |

Os 4 reprovados do ensaio são os mesmos da F71 e da F72, e nenhum é das 24 (três RPCs de administrador com a conta do conferidor
sem cargo de administrador no ensaio, `42501`; e `itens.saldo-colaborador` sem colaborador no ensaio). A leitura de cada
diferença: [`F-producao/conferidor-producao-leitura.txt`](f72b-evidencias/F-producao/conferidor-producao-leitura.txt). A leitura
da auditoria (`eventos-admin.listar`, 132 linhas) está entre os idênticos; o histórico de imports não é ponto do conferidor — a
prova dele é o conta a conta e o smoke (`/admin/importar` 200).

O conferidor depois da `0258`: [`H-janela/conferidor-depois-0258.json`](f72b-evidencias/H-janela/conferidor-depois-0258.json).

**A Parte B do `saude.yml`** (run 48652388295, 18:31:55–18:33:47, disparada à mão): comparada com a última Parte B de antes dos
applies (run 48586675815, 12:57 — a agendada de hoje cedo, 48516293338, rodou só a Parte A), **uma linha muda: a deriva, que
termina na `0258` com 0 pendente** (antes, na `0253`). Os mesmos 2 achados de dados do #84 (`backup_orfao` 12 > base 10;
`detentor_em_estado_sem_dono` 1 > base 0), o mesmo aviso de `conflito_entre_filiais` (54, base 69), a releitura de 90 s 2 → 2.
Nenhuma linha de base mexida ([`H-janela/parte-b.txt`](f72b-evidencias/H-janela/parte-b.txt)).

---

# 10. As sabotagens e a contagem final

## 10.1 As sabotagens

| | O que foi sabotado | O que acusou | Evidência |
|---|---|---|---|
| **A** | o piso reposto numa das 24 (`motivos / admin apaga`), com um `e_admin()` de mentira — na base `0258` a função não existe (mesa) | o catálogo: 6a e 6a-quinquies; a matriz M1/M8 na policy sabotada | `B-travas/sabotagens-A-B-catalogo.txt`, `B-travas/matriz-cargo-por-conjunto.txt` |
| **B** | `filiais / admin atualiza` com `empresas_de_escrita()` (o operador atualizaria uma filial) e `eventos_admin / admin le auditoria` com `empresas_do_membro()` (o consulta leria a trilha) | o catálogo: 6a-quinquies, 6b, 16a; a matriz: M2 (e M3); o `papeis_rls.sql` sozinho NÃO acusava — por isso a matriz nasceu (ata (a)) | idem |
| **C** | uma migration temporária `0259` recriando `papel_atual()`; depois a mesma linha só em comentário | a trava de mesa (1 falha; o comentário não acusa); na mesa, a 1a, 1c, 1d, 4a e 6a de `catalogo_secdef.sql` | `B-travas/sabotagem-C.txt` |
| **D** | o conta a conta com a 1ª avaliação viva invertida, só no ensaio, antes e no 1º lote | 2 divergências nas duas rodadas (a par limpa: 0) | `E-ensaio/conta-f72b-antes-sabotada.json`, `E-ensaio/lotes/0254-conta-f72b-depois-sabotada.json` |
| **E** | na mesa, sem o piso: o desativado, o tirado e o arquivado (com a membership ativa) | os três RECUSAM nas 24 (as 22 de escrita e as 2 de auditoria), com o controle M1/M8 permitindo na mesma célula | `B-travas/sabotagem-E.txt` |
| **F** | a frase revogada reposta na `ARQUITETURA.md` | `docs-vivos.test.ts`, 2 falhas apontando o arquivo; verde depois de desfazer (md5 conferido) | `B-travas/sabotagem-F.txt` |
| **G** | o `F72B-desfaz.sql` do estado final, do meio (`0254`+`0255`) e do antes; o `F72-desfaz.sql` depois dele; os rollbacks da F62 à F72 | o catálogo e os corpos de volta à impressão de antes da `0254` nos três pontos; os 19 roteiros de rollback verdes no CI (na mesa, as constantes md5 medidas no CI de `f67`/`f67b` diferem por ambiente — e dão o MESMO valor partindo da `0253` e da `0258`) | `G-rollback/rollbacks-mesa.txt`, `C-mesa/desfaz-impressao.txt` |
| **H** | na mesa, uma função temporária que chama `pode_escrever()` fora de comentário, e outra que só a cita em comentário | o censo de chamadores acha a primeira; a segunda fica com as três guardas do backlog (só comentário) | `B-travas/sabotagem-H.txt` |

E o injetor: as 5 mutações da F72B detectadas pelo cenário nomeado no CI (258/258), cada uma a sabotagem de uma trava.

## 10.2 A contagem final, antes × depois

| | Antes (v1.84.0) | Depois (v1.85.0, o código congelado `42f82f5b`) |
|---|---|---|
| testes (Vitest, CI) | 357 arquivos · 10.813 casos | **359 arquivos · 10.966 casos** (run 48631511182) |
| roteiros SQL do CI | 88 · 1.791 asserções | **90 · 1.815 asserções** · 0 falhas |
| o passo "Isolamento entre empresas" | 1 roteiro · 53 asserções | igual (0,2 s) |
| mutações (teto) | 253/253 | **258/258** (209 s no injetor) |
| `db:types:diff` | 41 relações · 379 colunas · 133 funções | 41 · 379 · **130** |
| funções em `public` · `security definer` | 146 · 92 | **143 · 89** (os dois bancos) |
| policies (`public` · `storage`) | 62 (54 · 8) | iguais |
| por comando em `public` | DELETE 6 · INSERT 14 · SELECT 23 · UPDATE 11 | iguais |
| policies que citam as três | **24** | **0** (os dois bancos) |
| `pol_md5` | `5cfcce34…` | `a18abe7a…` (ensaio = produção = mesa) |
| executáveis por `anon` | as 2 portas | iguais |
| grants a `authenticated` das três | EXECUTE em `e_admin`, `pode_escrever`, `papel_atual` | as funções não existem (os dois bancos) |
| advisors de segurança (`rls_enabled_no_policy` · `anon_security_definer` · `authenticated_security_definer` · senha vazada) | 8 · 2 · 59 · 1 | 8 · 2 · **56** · 1 (ensaio, depois da `0258`); produção 8 · 2 · 59 · 1 depois dos lotes e 8 · 2 · **56** · 1 depois da `0258` (18:27:18) |
| advisors de desempenho, produção | 36 · 1 · 6 · 1 (o "depois" da F72) | iguais, depois dos lotes (`F-producao/advisors-desempenho.txt`) |
| frases revogadas por documento vivo (descrição de hoje × citação contada) | `pisos de cargo`/`24 pisos` descrevendo hoje em `ARQUITETURA.md:121`, `src/lib/auth/CLAUDE.md:136`, `supabase/CLAUDE.md:25` | 0 descrevendo hoje; 7 entradas novas em `CITACOES`, 14 ocorrências datadas contadas (`ARQUITETURA` 2+1, `RUNBOOK` 2, `MATRIZ` 4+2, `prompts/README` 2+1) |
| `REVOGADAS` · `CITACOES` em `docs-vivos.test.ts` | 17 · 20 | **19 · 27** |
| comentários de `src/**` e dos aninhados (H descreve hoje × X história) | 66 linhas em 33 arquivos (H 54 · X 6 · D 2 · código 4) | 85 linhas tiradas e 84 postas nos 32 arquivos da tabela do censo; ficam 19 linhas que citam, todas datadas ou no passado; 29 arquivos de código só com comentário, 0 token executável mudado — por arquivo: [`depois/comentarios-por-arquivo.md`](f72b-evidencias/depois/comentarios-por-arquivo.md) |
| as 13 checagens | produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`; ensaio `operador_sem_filial 1` | iguais |
| a 14ª (fora do alarme) | ensaio 1; produção 0 | iguais |
| conta a conta (contas · policies/expressões · divergências) | emulado: ensaio 5+1 · 24/31 · 0; produção 14+1 · 24/31 · 0 | real, a cada lote: ensaio 5+1 · 24/31 · 0 (×4); produção 14+1 · 24/31 · 0 (×4) |
| a janela | — | T0 17:54:05 → T1 18:24:32: Δ = 0 em `authenticated` · `service_role` · `anon`; `dealloc` 9 e `stats_reset` iguais; sem uso real dentro dela (o gateway sem pedido de 17:56:10 a 18:27:35) |
| conferidor | ensaio 253/88.243/0 recusadas; produção 277/115.912/0 | ensaio 253/88.243/**0**; produção 277/115.990/**0** recusadas, 0 reprovados, depois dos lotes e (277/277 idênticos) depois da `0258` |
| smoke | 117 OK · 1 aviso · 0 falha | 117 OK · 1 aviso · 0 falha (o app de antes com o banco novo), depois do deploy e depois da `0258` |
| custo das 2 leituras de auditoria (admin, exec mediana) | com o piso: 1,437 · 1,273 ms | **0,643 · 0,645 ms** (§8) |
| tempo por rota (mediana dos p50 logados) | 406,8 ms | 407,3 depois dos lotes · 439,8 depois do deploy · 414,6 depois da `0258`; 0 rotas acima do teto nas três |
| entradas do registry | 126 | 127 (`1.85.0`) |
| ledger | ensaio 250 · produção 243 | ensaio 255 · produção **248** |
| Parte B | 13 chaves · 2 achados (#84) · deriva até a `0253` | 13 chaves · os mesmos 2 achados · deriva até a `0258`, 0 pendente |

## 10.3 O `npm run build`, colado por inteiro

Sobre o código congelado `42f82f5b` (o `git diff 42f82f5b HEAD -- src scripts supabase .github package.json` vazio), 10/12
17:23:07–17:23:30 (também em [`depois/build-42f82f5b.txt`](f72b-evidencias/depois/build-42f82f5b.txt)):

```

> estoque-ti-wap@1.85.0 build
> next build

▲ Next.js 16.3.5 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 44ms
- Experiments (use with caution):
  · serverActions

  Creating an optimized production build ...
✓ Compiled successfully in 4.4s
  Running TypeScript ...
  Finished TypeScript in 10.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/32) ...
  Generating static pages using 7 workers (8/32) 
  Generating static pages using 7 workers (16/32) 
  Generating static pages using 7 workers (24/32) 
✓ Generating static pages using 7 workers (32/32) in 1439ms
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

Quatro lentes em contexto limpo, pelo SHA `d5e31e15`: equivalência e segurança; documentos; migrations, rollback e catálogos; testes e
injetor. A equivalência foi confirmada por medição independente do revisor (19 sessões × 45 avaliações sem divergência em `0253` e
`0257`, registrado na ata — a saída dessa medição não foi salva; a do conta a conta da mesa está em `C-mesa/conta-a-conta-mesa.txt`;
nenhum chamador das três em corpo, view, gatilho, regra, default ou CHECK; o `F72B-desfaz.sql` devolvendo `0253` de qualquer ponto).
Dezoito achados, 3 médios e 15 baixos, nenhum crítico ou alto (o cético não precisou votar). Um a um, com o destino (o texto inteiro na
ata, (o)–(z)):

| # | Lente | Gravidade | Achado | Destino |
|---|---|---|---|---|
| doc-1 | documentos | MÉDIA | a MATRIZ tinha reescrito cinco regras antigas (R-ITE-30, R-IMP-28, R-ACC-21, R-ACC-24, Notas A5) | corrigido (`1ae3a5a2`): o texto de `c7f6db53` de volta, byte a byte, com a ponte datada ao lado — ata (o) |
| doc-2 | documentos | MÉDIA | a fase declarada entregue antes do fecho (✅ na ficha, no §11 do PLANO e no CHANGELOG, "aceita e aplicada" no ADR, "entregue" no README, pastas de evidência que não existiam) | corrigido em `78be4183` — ata (p); **a linha do §11 do PLANO (`:2910`) tinha ficado com o ✅: corrigida no fecho** (a conferência do relatório a achou; ata (af)). O ✅ volta no PR de documentação |
| eq-1 | testes e injetor | MÉDIA | a ata dizia que a tabela de trocas "está no relatório" | corrigido (`949d39ea`): "vai no relatório, §7" (é o §4.2 daqui) — ata (q) |
| trava-1 | migrations, rollback e catálogos | BAIXA | a trava de mesa deixava passar `alter routine … rename to`, `create aggregate` e aspas coladas | corrigido (`55654564`): quatro variantes novas, 64 casos; o limite `U&"…"`/SQL dinâmico declarado — ata (r) |
| trava-1 | testes e injetor | BAIXA | o mesmo (a segunda lente que o achou) | idem |
| inj-1 | testes e injetor | BAIXA | o injetor não provava a 1c/1d | corrigido (`72993361`): `f72b-e-admin-volta-funcao`, teto 258 — ata (s) |
| sec-1 | testes e injetor | BAIXA | o total de funções de `public` sem asserção | corrigido (`b7b9c2c0`): a 1e (143) — ata (t) |
| eq-1 | equivalência e segurança | BAIXA | a prova estática com duas definições; o cabeçalho da `0258` impreciso sobre `scripts/**` | o PLAN remete ao comando do RUNBOOK (`78be4183`); o cabeçalho fica (travado no lock; o comentário não muda o que a migration executa) — ata (u) |
| doc-3 | documentos | BAIXA | o conta a conta da mesa sem a saída salva | corrigido (`ad866d39`): `C-mesa/conta-a-conta-mesa.txt` — ata (v) |
| doc-4 | documentos | BAIXA | `checagens.ts` e `ledger_de_migracoes.sql` descreviam o hoje errado | corrigido (`42f82f5b`), só comentário — ata (w) |
| doc-5 | documentos | BAIXA | `papeis.ts` falava das "~20 policies que chamam `e_admin()`" no presente | corrigido (`42f82f5b`), só comentário — ata (w) |
| doc-6 | documentos | BAIXA | o README da F72 com a ponte "executada na v1.85.0" ao lado de "proposta" | corrigido (`78be4183`) — ata (x) |
| doc-7 | documentos | BAIXA | o PLAN §4.3 com os rótulos do censo trocados (H/X) | corrigido (`78be4183`) — ata (x) |
| doc-8 | documentos | BAIXA | a frase revogada do PLAN (`so vive dentro de e_admin()`) × as revogadas de fato (`pisos de cargo`, `24 pisos`) | registrado, com o limite declarado — ata (y) |
| doc-9 | documentos | BAIXA | R-ACC-233 dizia que o backup f6a decide pelo conjunto | corrigido (`1ae3a5a2`): `e_dev_na(empresa_legada())` — ata (x) |
| doc-10 | documentos | BAIXA | o §11 do PLANO contava quinze fases de virada | corrigido (`78be4183`): dezenove — ata (x) |
| doc-11 | documentos | BAIXA | a emenda F72B da ARQUITETURA sem dizer de onde as frases saíram | corrigido (`78be4183`) — ata (x) |
| cat-1 | migrations, rollback e catálogos | BAIXA | o catálogo reconhece o piso por NOME fora das 24 (um `exists (… empresas_de_escrita())` em AND numa das 11 outras passaria) | não abre acesso (o termo em AND é redundante; o OR é pego pela 16a); backlog (§15) — ata (z) |

Depois das correções: `npm run test` cheio verde (359/10.966), o lint, o typecheck, o contraste, o `verificar:actions`; o código
congelado em `42f82f5b`; o CI #1 verde sobre `1d34aa0a` (o código congelado + documentos).

---

# 12. Os 18 critérios, autoverificados

| # | Critério | Estado | Onde está a prova |
|---|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e `verificar:actions` verdes; `banco-sem-docker` verde com o passo "Isolamento entre empresas", os roteiros, o injetor e o `db:types:diff` (130) | ✅ | a mesa (359/10.966; lint 0; `tsc --noEmit` 0; build ✓ §10.3; contraste OK; `verificar:actions` VERDE) e o CI, run 48631511182 (§10.2) |
| 2 | o `PLAN-F72B.md` antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`, com os 16 fatos, a tabela das 24 dos dois bancos, a equivalência, os censos, a regra de substituição, as treze decisões, a ordem das migrations e do rollback | ✅ | `0293e6a9` (15:04) antes de `96c3e5d2` (15:46); PLAN §1–§10 |
| 3 | a conta a conta EMULADA nos dois bancos antes do primeiro apply, 0 divergência; a sabotagem acusou no ensaio; só contagens | ✅ | §6; `E-ensaio/conta-f72b-antes*.json`, `F-producao/conta-f72b-antes.json` |
| 4 | as `0254`–`0258` são as únicas migrations: quatro lotes só de `alter policy` das 24 e a contração só com os três `drop`, classes validadas, `lock_timeout` 2 s, rollback no rodapé, `db:lock` no mesmo commit | ✅ | `ae6cfc8e` … `176fd167`; `rollback-f72b.test.ts` (o texto no disco); o classificador no CI |
| 5 | nos dois bancos, no fim: nenhuma policy cita as três (catálogo); as 24 na forma da classe; as 38 de fora byte a byte; as três ausentes; os outros corpos byte a byte; 143 e 89; a conta a conta REAL com 0 divergência depois de CADA lote | ✅ | §7.2, §7.3, §6; `H-janela/0258-producao.txt` |
| 6 | em produção, a `0258` depois do deploy e da janela com Δ = 0, a prova estática registrada | ✅ | §7.5; `H-janela/` |
| 7 | `catalogo_policies.sql` e `catalogo_secdef.sql` invertidos e verdes no CI; o piso de volta, a função recriada e a escrita pelo recorte de leitura derrubam pelo menos um | ✅ | o CI; sabotagens A, B, C; as mutações `f72b-e-admin-volta`, `f72b-e-admin-volta-funcao`, `f72b-admin-com-membro`, `f72-escrita-so-com-o-recorte-da-leitura` |
| 8 | a trava "o cargo sem empresa não volta" verde, recusa a sabotagem, não acusa comentário | ✅ | `cargo-sem-empresa-f72b.test.ts`; sabotagem C |
| 9 | o rollback idempotente, ensaiado no CI do estado final, de um intermediário e do de antes, antes do `F72-desfaz.sql`, com F62–F72 medidos | ✅ | `f72b_rollback.sql` rb0–rb6 e os 18 anteriores no CI; sabotagem G |
| 10 | as mutações novas pelo cenário nomeado; as que dependiam das três com o destino declarado; o teto exato | ✅ | 5 novas, 258/258 no CI; §4.2; teto 258 |
| 11 | nenhuma asserção mais fraca; cada troca declarada com o antes e o depois | ✅ | §4.2 (com os três limites declarados: a emulação de `cargo_equivalencia`, o carimbo de 9a/9o, o lookahead compensado) |
| 12 | para a WAP nada mudou: smoke 0 falha antes do merge, depois do deploy e depois da `0258`; conferidor 0 recusadas; 13 checagens travadas; tempo na régua | ✅ | §9, §7.4, §8 |
| 13 | comentários e documentos vivos sem as três como coisa de hoje (`docs-vivos.test.ts` verde); nenhum token executável mudou nos arquivos só de comentário; a emenda F72B da MATRIZ, o Anexo F72B do RUNBOOK, a ficha reescrita e a nota na F73 | ✅ | `docs-vivos` verde; `depois/so-comentario.txt` (29 arquivos, 0); `b27affdb`, `75295af6`, `e7b00e93`; sabotagem F |
| 14 | as decisões em `DECISOES.md`; o índice regenerado | ✅ | `c57b9479`, `949d39ea` e o fecho; `indice-decisoes.test.ts` |
| 15 | `1.85.0` no `package.json`, `CHANGELOG.md` e `registry.ts`; a tag anotada `v1.85.0` publicada no merge do PR de documentação | ✅ versão · a tag no merge do PR de documentação | `d5e31e15`; a tag anotada vai no commit do merge do PR que traz este fecho |
| 16 | as sabotagens A a H com saída real | ✅ | §10.1 |
| 17 | nenhum dado real em migration, teste, roteiro, evidência ou log; ninguém abriu o `.env.local` | ✅ | as fixtures fictícias; as provas vivas devolvem só contagens, hashes e nomes de objeto (a identidade fica dentro do banco); a varredura de uuid/e-mail nas evidências de produção deu 0; o `.env.local` só entrou por `--env-file` |
| 18 | o relatório no padrão da F45 à F72: o roteiro no topo, a tabela de tempo, o estado de repouso, o "não prova" | ✅ | este arquivo, §1, §2, §13, §14 |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **as 24 policies de escrita e de `/admin` decidem só pelo conjunto do cargo**, nos dois bancos, e o app (a v1.85.0 — que só muda o
  registro de versões) escreve e lê como antes. Nenhuma policy cita `e_admin()`, `pode_escrever()`
  ou `papel_atual()`;
- **as três funções não existem** nos dois bancos (143 funções, 89 `security definer`); a sonda de deriva da Parte B termina na
  `0258`, sem pendente;
- **as travas seguram o estado:** a 6a reprova as três de volta em qualquer policy; a 6a-quinquies congela o texto exato das 24; a
  1c reprova as funções de volta; a trava de mesa recusa a migration que as recrie; a matriz `cargo_por_conjunto.sql` falha o CI se
  um cargo passar a escrever onde não devia; o injetor com 258 mutações;
- **o rollback está pronto e ensaiado:** `F72B-desfaz.sql`, o primeiro da cadeia, idempotente, de qualquer estado;
- **nada agendado por esta fase** além da execução diária da Parte B, que já existia (vermelha pelos 2 achados do #84 e, a Parte A,
  pelo #103, como antes);
- **os tipos:** `database.ts` sem as três; o `db:types:diff` verde com 130 funções.

---

# 14. O que este relatório NÃO prova

- **Que uma segunda empresa REAL fica isolada na escrita.** Produção e ensaio têm uma empresa só. O isolamento foi provado com
  fixtures fictícias de duas empresas (a matriz M7, `isolamento_tenant.sql`, `plataforma_sem_membership.sql`, no CI) e o conta a
  conta mediu cada conta real contra os dois oráculos, inclusive numa empresa ausente — mas sem uma segunda empresa real para
  cruzar. O canário com dois tenants reais é da F73.
- **Que nenhum cliente fora do app chamaria as três depois da janela.** A janela prova só o que chamou nela (T0 17:54:05 → T1 18:24:32),
  e nela não houve uso real: o gateway não registrou pedido entre 17:56:10 e 18:27:35 (§7.5). As `edge_logs` mostram 0 pedidos às
  três e 0 erros até 18:38:15; um cliente que chamasse `rpc/papel_atual` depois disso recebe 404 do PostgREST (`PGRST202`), que o
  `pg_stat_statements` não vê — as `edge_logs` sim.
- **Quanto tempo cada `alter policy` e cada `drop` segurou o lock.** O conector não devolve; a prova é que nenhum apply esbarrou no
  `lock_timeout` de 2 s.
- **Que as classes vazias em produção se comportam como no CI.** Produção não tem conta desativada, tirada nem arquivada hoje; o
  conta a conta as cobriria se existissem, e o CI as cobre com fixture (M4–M6).
- **Que os instrumentos de medição das fases passadas ainda rodam.** Os blocos `f66`, `f67` e `f72` do
  `conta-a-conta.mjs` chamam as três e falham depois da `0258` (backlog, §15).
- **O ganho de tempo das páginas como efeito da fase.** A régua protege contra a piora; as 22 rotas são GET e quase nenhuma avalia
  as 24. O custo das duas leituras de auditoria caiu frações de milissegundo por consulta (§8), abaixo do ruído de uma página.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas, antes e depois; os números travados não sobem nem descem por esta
  fase.

---

# 15. Pendências e backlog nomeado

- **F73** — o piloto: a primeira empresa nova, o cadastro público, o canário com dois tenants reais; o que as notas dela listam
  (a nota F72B na ficha: quem recriar as funções de conjunto mantém o ramo da plataforma e parte do corpo vivo).
- **O diagnóstico do #84** (entrega avulsa) e **o seed com duas empresas** (16/11-4).
- **Os comentários de corpo** de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev`, que citam `e_admin()`/`e_dev()` como
  história: saem na próxima vez que alguma fase recriar essas funções por outro motivo, nunca por si só (recriar é mudar corpo).
- **Comentários falsos desde antes da F72B** (não citam as três; ata (l)): `exportar.ts:118` e `guardas-de-action.ts:53` ("as policies
  de SELECT seguem `using (true)`") e `colaboradores.ts:394` ("todo logado ativo lê tudo") — falsos desde o recorte por empresa.
- **cat-1** (ata (z)): uma trava de FORMA para as 11 policies de `public` que não são nem as 24 nem as 19 (hoje um termo redundante
  em AND, por nome, passaria pelos catálogos).
- **Os blocos antigos do `conta-a-conta.mjs`** (`f66`, `f67` e `f72`; os `f67b` e `f69` não) chamam as três: depois da `0258` falham. Ganham a
  guarda "só antes da `0258`" (como o `f72b`), ou saem, numa fase que mexa no instrumento.
- **Backlog das fases anteriores, sem mudança:** a lista do `RELATORIO-F70C.md` §15 e do `RELATORIO-F71.md` §15 — por ponteiro,
  sem repetir.
