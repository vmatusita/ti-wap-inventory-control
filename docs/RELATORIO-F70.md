# RELATÓRIO F70 — A empresa da sessão (v1.80.0)

*07/12/2026 · ordem: [`docs/prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) · plano:
[`PLAN-F70.md`](PLAN-F70.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-07 · F70, bloqueio; 2026-12-07 · F70 (execução)) ·
branch `f70-empresa-da-sessao` · PR de código [#112](https://github.com/vmatusita/ti-wap-inventory-control/pull/112) (merge
`5e3ccab2`) · migrations `0231`–`0234` (todas ADITIVAS) · evidências: [`f70-evidencias/`](f70-evidencias/).*

> **Estado: a F70 FECHOU — desfecho (a).** As quatro migrations estão nos dois bancos: no ensaio às 16:56–17:03 e em produção às 17:03–17:05.
> O merge do PR #112 foi às 17:13 (`5e3ccab2`) e o deploy da `1.80.0` às 17:14. Todos os portões da ordem passaram, nesta
> sequência:
> 1. o CI verde (verificar + banco-sem-docker, injetor 229/229);
> 2. o ensaio com a prova viva limpa (fixture de duas empresas numa transação desfeita);
> 3. produção com o catálogo, o contexto conta a conta (14 contas, divergência 0), o forjado (14 de 14 na WAP), o smoke e o
>    conferidor (0 recusadas) limpos;
> 4. o smoke pós-deploy com 0 falha e o tempo por rota dentro da régua (19 de 19);
> 5. a Parte B igual à de antes da fase: deriva sem pendente, e só os 2 achados de dados do #84.
>
> O fechamento é este PR de documentação, com a tag `v1.80.0` no merge dele.
>
> **O que muda para quem opera a WAP: nada na tela.** O seletor de empresa só aparece para quem alcança duas ou mais empresas.
> Hoje toda conta viva de produção alcança uma, a WAP. Medido conta a conta nas 14 contas, com divergência 0 (§7.3); e o smoke
> pós-deploy conferiu as 63 rotas logadas sem o marcador do seletor (§9). O que mudou é por baixo: a empresa da tela vem do
> banco (`contexto_da_sessao`), não mais de uma constante do código. As listas de movimentações, ativos, lançamentos de item e
> eventos de administração deixaram de ordenar em memória em produção (§7.4).
>
> **⚠ ACHADO, fora da fase, para você ler:** as rotas logadas de produção levam **~4,3 a 5,0 s** para responder, antes E depois da fase. A causa
> principal está medida: o layout conta os conflitos entre filiais em todo request, e essa contagem custa **2,8 s como operador
> e 1,8 s como admin**. A mesma consulta sem RLS leva 43 ms; é a RLS avaliada por linha dentro da view
> ([`G-tempo/achado-ttfb.txt`](f70-evidencias/G-tempo/achado-ttfb.txt)). A F70 não mexe nisso: as views de conflito e as
> policies estão fora desta ordem. O conserto vai para uma entrega avulsa de desempenho (§15). Além disso, as rotas logadas
> subiram em média +233 ms (+5%) com a F70, dentro da régua (§8).

A sessão passa a ter uma **empresa escolhida**, confirmada pelo banco. `contexto_da_sessao(p_empresa)` devolve as empresas que a
conta alcança, o cargo em cada uma e qual vale. O cookie `empresa_escolhida` só **seleciona**: um valor que a conta não alcança
cai na primeira empresa (ordem `created_at`, `id`), e nenhum código decide autorização por ele. Tudo o que não tem filial passa a
ler e escrever na escolhida: item, kit, colaborador, tipo, senha, motivo, a gestão de contas, a Zona destrutiva e a mesa. O que tem
filial continua na empresa DA FILIAL. `recorteDe()` fica restrito às unidades da escolhida. O Consolidado, `listarFiliais`, todo
"todas" e o `/dev` mostram só a escolhida. Um link para um registro de outra empresa mostra "Este registro é da <B>" e o botão
"Abrir na <B>", sem nenhum dado do registro; empresa não alcançável dá 404. Entram cinco índices de lista com `empresa_id` na
frente, e as três views ganham `filial_id` (`v_estoque_atual`, `v_pendencias`, `v_fila_pendencias`). Nenhuma das 62 policies
mudou de texto, e nenhuma função fora da fase mudou um byte.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e use o sistema como sempre**: uma movimentação, os relatórios (o Consolidado e uma
   filial), `/itens`, `/pendencias` e o `/dev` (a Zona destrutiva: só abrir, nada de executar). **Nenhuma tela ganhou seletor**:
   você alcança uma empresa, e com uma ele não é desenhado. O topo, os menus e os números são os de ontem.
2. **Abra as fotos fictícias** do seletor e do aviso de registro de outra empresa, com uma e com duas empresas, claro e escuro,
   1366 e 390: [`f70-evidencias/previa/`](f70-evidencias/previa/) (`f70__claro__1366.png`, `f70__escuro__1366.png`, os 390 e
   o HTML). As empresas são "Empresa Alfa" e "Empresa Beta", fictícias.
3. **Abra `/api/saude`**: `1.80.0` e o commit `5e3ccab`. No dia seguinte, confira a execução agendada da Parte B do
   `saude.yml` (06:43). A deriva tem de estar sem pendente, com a mais nova no ledger sendo a `0234_fila_pendencias_com_filial`.
   As 13 checagens têm de estar nos números travados: `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
   detentor_em_estado_sem_dono 1`, as outras 0. A Parte B segue vermelha pelos mesmos 2 achados de dados do #84
   (`backup_orfao` e `detentor_em_estado_sem_dono`), como antes da fase. O `conflito_entre_filiais` desceu de 56 para 54 entre o fecho
   da F69B (13:39) e o "antes" desta fase (13:55), antes de qualquer apply dela.
4. **`git diff v1.79.0 v1.80.0 --stat`** (cerca de 340 arquivos).
   - **Devem aparecer:**
     - `supabase/migrations/0231_*` a `0234_*` e `migrations.lock.json`;
     - `supabase/rollback/F70-desfaz.sql`;
     - em `supabase/tests/`: `contexto_da_sessao.sql`, `planos_listas_f70.sql` e `f70_rollback.sql` (novos), o bloco F70 de
       `isolamento_tenant.sql`, os catálogos e as linhas F70 nos 13 `f6*_rollback.sql`;
     - `src/lib/empresa/**` (novo) e `src/lib/auth/**`, `src/lib/actions/**`, `src/lib/queries/**`;
     - `src/components/layout/seletor-empresa.tsx` e `registro-de-outra-empresa.tsx`, e as rotas de `src/app/(app)/**`;
     - `src/lib/types/database.ts`;
     - `scripts/db/mutacoes.mjs`, `scripts/smoke/smoke-prod.mjs` (o marcador do seletor) e `scripts/design/previa-f70.tsx`;
     - `package.json`, `registry.ts`, `CHANGELOG.md`;
     - a linha do mapa no `CLAUDE.md` da raiz (`empresa/`) e os `CLAUDE.md` aninhados;
     - `docs/**`.
   - **Não devem aparecer:**
     - migration antiga alterada, ou texto de policy;
     - `.github/workflows/**`, `package-lock.json` ou `scripts/smoke/linha-de-base.json`;
     - `src/lib/publico.ts` e `porta-*`.
   - **Uma exceção esperada:** `src/app/r/**` aparece em um arquivo, com 3 linhas. É o renome obrigatório de
     `recorteDe(null)` para `recorteDaPorta()`, a única mudança que a ordem permite na porta (ata (x)).
5. **Abra [`f70-evidencias/`](f70-evidencias/)**:
   - [`E-ensaio/`](f70-evidencias/E-ensaio/ensaio-07-12.txt) e [`F-producao/`](f70-evidencias/F-producao/producao-07-12.txt):
     o apply, o conta a conta, o forjado e os planos;
   - [`G-tempo/`](f70-evidencias/G-tempo/): o tempo por rota;
   - [`D-sabotagens/`](f70-evidencias/D-sabotagens/): as sabotagens.
6. **Rode `npm run test` uma vez.** Se vier errado de forma ampla, vale a regra dos 2 strikes: depois de duas correções que
   falham, escreva um prompt novo com o aprendizado, em sessão limpa.

## 1.2 O rollback, se precisar

**O app PRIMEIRO** (RUNBOOK-BANCO, Anexo F70; ensaiado em `supabase/tests/f70_rollback.sql` e nos 13 roteiros de rollback
anteriores, todos verdes no CI do `a6944bdb`):

1. **O revert do PR de código e o deploy:** `git revert -m 1 5e3ccab2`, um PR com o revert e o merge. A Vercel publica a
   `1.79.0` de volta. Confira `/api/saude`.
2. **Só depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F70-desfaz.sql`](../supabase/rollback/F70-desfaz.sql) pelo
   SQL do painel (ou `execute_sql`), primeiro no ensaio e depois em produção. Ele derruba a função, os cinco índices e a
   coluna `filial_id` das três views, devolvendo-as às formas de antes da `0233`/`0234`, com os grants. É idempotente, não toca
   nenhum dado e não mexe no ledger de migrations.
   - Rodá-lo com o app novo no ar quebraria a sessão: o app chama `contexto_da_sessao` em todo request.
   - Se for preciso descer mais (F69B), o `F70-desfaz.sql` vem ANTES do `F69B-1`, nunca depois.

## 1.3 As pendências que continuam suas (das fases anteriores; o passo a passo está nos relatórios da F68B e da F69)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84, não pela fase).

## 1.4 Lembretes

- O próximo prompt é o da **F70B** (a cara da empresa: a marca, a cor, a máscara de patrimônio, a trava de termo na tela).
- O diagnóstico do #84 continua como entrega avulsa. O seed com duas empresas continua no backlog (16/11-4).
- **A entrega avulsa de desempenho**: as rotas logadas a ~4,3 s, por causa da contagem de conflitos do layout
  sob RLS (§8 e `G-tempo/achado-ttfb.txt`). Proposta como sessão própria no fim desta run, ela não depende da F70B e pode vir
  antes dela.

---

# 2. A tabela de tempo

Horário de Brasília, pelo relógio da sessão (o `date` dos comandos e os carimbos da transcrição).

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada, a branch e o estado da F69B | 10:40 | 10:45 |
| Frente A, 1ª passada: o censo (8 leituras + 4 verificações), os instrumentos nos dois bancos e o PLAN (`8359b401`) | 10:45 | 11:13 |
| A revisão adversarial do plano (3 lentes + cético, 20 agentes), os 45 achados aplicados e o bloqueio pela F69B aberta (`4029a3fe`) | 11:14 | 11:56 |
| O fecho da F69B, a pedido do Johnny: a contração no ensaio (13:35) e em produção (13:39), o smoke, a Parte B, o PR #111 e a tag `v1.79.0` | 13:30 | 13:53 |
| Frente A, o "antes" definitivo nos dois bancos (`d7a7ab5f`) | 13:54 | 13:57 |
| A preparação: os tipos à mão (ata (e)), a forma do contexto no conferidor, a guarda de acesso | 14:02 | 14:24 |
| As Frentes B a F em paralelo (as travas vermelhas, as 4 migrations, os roteiros e catálogos, o app, os documentos), um workflow com as frentes em arquivos disjuntos (ata (h)) | 14:24 | 15:35 |
| A integração na mesa: o typecheck, a suíte 1 (15:39) e a 2 (15:45), lint, contraste, `verificar:actions` e o build 1 (15:49) | 15:35 | 15:51 |
| Frente G, passo 2: a revisão adversarial da execução (4 lentes + voto cético) e as correções 1–8, com a suíte 3 (16:06), a 4 (16:09) e o build 2 (16:14) | 15:50 | 16:15 |
| As sabotagens, o marcador do smoke, os commits 1–10 (código congelado em `e02cd274`, ver §4), o push e o PR #112 | 16:15 | 16:25 |
| Passo 4: o CI do PR. A 1ª execução terminou em `startup_failure` às 16:27 (GitHub). Seguiram o commit vazio (16:28), a reabertura do PR (16:31) e `verificar` + `banco-sem-docker` verdes (16:44–16:53) | 16:25 | 16:54 |
| O "antes" refeito no ensaio | 16:30 | 16:31 |
| O tempo por rota "antes" (`medir.mjs`, produção, 19 rotas × 11 rodadas) | 16:38 | 16:53 |
| Passo 5: o ensaio (4 applies, catálogo, conta a conta, prova viva com fixture desfeita, checagens, advisors, conferidor) | 16:56 | 17:03 |
| Passo 6: produção (o "antes" refeito, 4 applies, catálogo, paridade, conta a conta, forjado, planos, checagens, advisors) | 17:03 | 17:05 |
| Passo 6: o conferidor e o smoke contra produção, com o app velho no ar (o 1º smoke derrubado pela colisão de sessão, ata (ff)) | 17:05 | 17:12 |
| Passo 7: o merge do PR #112 (`5e3ccab2`), merge normal, CLEAN | 17:13 | 17:13 |
| Passo 8: o deploy (`/api/saude` com `1.80.0` · `5e3ccab`) e o smoke pós-deploy | 17:14 | 17:15 |
| Passo 8: o tempo por rota "depois" | 17:16 | 17:36 |
| Passo 9: a Parte B do `saude.yml` disparada à mão (run 47913362152) | 17:36 | 17:38 |
| O achado do TTFB (EXPLAIN ANALYZE só leitura em produção) e a sonda de acessibilidade da prévia | 17:37 | 17:42 |
| Passo 10: este relatório, a ata (ff)–(ii), o PR de documentação e a tag `v1.80.0` | 17:42 | (o merge deste PR) |

**A suíte completa** (`npm run test`) rodou **5 vezes** na F70 (15:39, 15:45, 16:06, 16:09 e 17:42, esta sobre a árvore do PR de documentação: 323 arquivos ·
9.976 testes, os números do CI), mais 1 no fecho da F69B. O build
rodou 2 vezes. **O CI do PR de código** rodou 2 vezes: o `startup_failure` sem job, e a execução verde. O do PR de documentação
rodou 1 vez (este PR).

---

# 3. O que mudou, por arquivo e por quê

O desenho inteiro está no [`PLAN-F70.md`](PLAN-F70.md), com as tabelas-verdade e as vinte decisões. Esta é a mudança do PR #112,
área por área.

| Área | O que mudou | Por quê |
|---|---|---|
| `supabase/migrations/0231`–`0234` + `migrations.lock.json` | `0231`: a função `contexto_da_sessao(p_empresa)` (`stable`, `security definer`, `search_path = ''`, só `authenticated`). `0232`: os cinco índices de lista com `empresa_id` na frente. `0233`/`0234`: `filial_id` no fim de `v_estoque_atual`, `v_pendencias` e `v_fila_pendencias` | o banco decide a empresa da sessão (o cookie só seleciona); as listas por empresa sem Sort; as views filtráveis pelo id da filial, porque o slug de filial só é único dentro da empresa |
| `supabase/rollback/F70-desfaz.sql`, `supabase/tests/**` (20 arquivos) | o rollback e `f70_rollback.sql`; `contexto_da_sessao.sql` (22 provas); `planos_listas_f70.sql` (7); o bloco F70 de `isolamento_tenant.sql`; os catálogos (`catalogo_secdef` 82 → 83, `definer_sem_tenant`, `k_escopo_ok`); os 13 rollbacks F62–F69B reaplicando até a `0234` | a prova SQL de cada decisão, rodada pelo `banco-sem-docker` |
| `src/lib/empresa/**` (12, área nova) | `contexto.ts` (os três desfechos: ok, sem empresa, falha); `igualdade.ts` (`daEmpresa`, a ÚNICA igualdade por empresa); `destino-da-troca.ts`; as travas 1–10 (a ficha, o leitor direto, sem mistura, nada muda) | a empresa da tela vem da sessão, nunca da legada, e cada leitura tem caminho declarado |
| `src/lib/auth/**` (8) | as guardas devolvem `{ papel, empresaId }`; `exigirEscritaEm` lê o cargo na empresa das filiais e recusa lote de duas empresas; `empresaDaOperacao()` saiu de `empresa-legada.ts` | a escrita vale pela empresa do alvo; a catraca reprova a legada de volta |
| `src/lib/actions/**` (28) | toda action de escrita sem filial confere a empresa do render (`conferirEmpresaDoRender`, `MSG_EMPRESA_MUDOU`); as correções 1–5 da revisão | uma aba velha não grava na empresa nova |
| `src/lib/queries/**` (34) | `listarFiliais`, `filiaisDoConsolidado`, a fonte do relatório, os catálogos, a busca, as sugestões, o painel, a mesa de conflitos e a fila por id lendo pela escolhida | sem mistura com duas empresas |
| as outras áreas de `src/lib` (escopo, unidades, ativos, filtros, itens, relatorios, import, identidade, colaboradores, ajuda, validators, supabase, versoes) | o alcance `empresa` no recorte (sai o `restrito`); a chave dos rascunhos do navegador por empresa; o `filial_id` das views; a forma `LEITURA_CONTEXTO_DA_SESSAO` | o recorte universal não volta; o rascunho de uma empresa não aparece na outra |
| `src/components/layout/**` (13) | `seletor-empresa.tsx` (só com 2+ empresas, com o marcador `data-seletor-empresa`); `registro-de-outra-empresa.tsx`; o painel de falha ao conferir; o escopo do navegador entre abas (`BroadcastChannel`) | a troca é visível e anunciada; um link de outra empresa avisa sem mostrar dado |
| `src/app/(app)/**` (28) e os componentes de admin, ativos, itens, movimentações, relatórios e dev | as rotas da tabela-verdade das rotas (PLAN §3): o aviso, o 404, o `?filial=` de outra empresa; a empresa do render nos formulários | o registro de outra empresa nunca renderiza campo dele |
| `src/app/r/**` (1) | só o renome obrigatório `recorteDe(null)` → `recorteDaPorta()` (ata (x)) | a porta pública fica fora da fase |
| `scripts/db/mutacoes.mjs` (+ teste) | 4 mutações novas, teto 229 | o injetor com as mutações da fase |
| `scripts/smoke/smoke-prod.mjs` | a Parte C reprova se o HTML de uma rota logada tiver o marcador do seletor | a prova de "nenhuma tela de produção tem o seletor", sem captura de tela |
| `scripts/design/previa-f70.tsx`, `scripts/{perf,manutencao,formas}`, `scripts/carac-relatorios.ts` | a prévia fictícia com uma e duas empresas; a empresa nas chamadas dos instrumentos; o conferidor com a forma nova | as fotos e as medições da fase |
| `docs/**`, os `CLAUDE.md` aninhados, a linha do mapa da raiz | a ficha em três (F70, F70B, F70C) no `PLANO-MULTIEMPRESA.md`; o ADR-002 §24; a `ARQUITETURA.md`; o `RUNBOOK-BANCO.md` (Anexo F70); a emenda F70 do documento das regras de acesso (R-ACC-189 a 198); a ata | os documentos da Frente F |
| `package.json`, `registry.ts`, `CHANGELOG.md` | `1.80.0` | regra 8 |

`src/lib/types/database.ts` mudou só no que a fase mudou: a função nova e a coluna `filial_id` das três views. O
`db:types:diff` do CI está verde, e os blocos batem com os tipos gerados de produção por md5 (§7.6).

---

# 4. Os números MEDIDOS × a ficha

A tabela dos 19 fatos remedidos está no PLAN §1. As divergências com a ficha, cada uma explicada lá:

1. **A F69B não estava fechada** às 10:42 (fato 1). A run da manhã parou no plano (desfecho b). O Johnny pediu o fecho no chat, e
   ele foi feito por esta sessão às 13:30–13:53 (ata F69B, (i)). A execução da F70 começou às 13:54 sobre a `main` com a
   `v1.79.0`.
2. **O literal da WAP** está em `legada-permanente.ts`, não em `porta-rotas.ts` (fato 6), que só tem o SLUG `'wap'`.
3. **`recorteDe()` tinha 14 chamadas reais**, não 18 (fato 8): 13 na área logada e 1 na porta.
4. **Havia um segundo `ESCOPO_UNICO = 'wap'`** em `src/lib/escopo/chave.ts` (fato 11): a chave dos rascunhos do navegador. Ela
   passou a ser por empresa (ata (x)).
5. **`v_estoque_atual` com `empresa_id` faria a 7c de `empresa_no_acervo.sql` reprovar** (fato 12). A coluna nova é `filial_id`
   (decisão 11). O critério 12 fala em `empresa_id`; a coluna entregue é `filial_id`, que dá a empresa pela filial sem
   reabrir a 7c.
6. **`getDiagnostico` conta 8 tabelas** (fato 13). As leituras da Zona destrutiva e o backup do reset "tudo" também
   misturariam empresas; entraram no desenho (ata (p)).
7. **Os volumes andaram**: 4.063 movimentações e 1.634 ativos em produção (fato 14).
8. **O documento das regras de acesso** ia até o R-ACC-188, não o 183 (fato 18). A emenda F70 é R-ACC-189 a 198.
9. **`RPCS_POR_EMPRESA` tinha 22 entradas**, não 21. A 22ª é `papel_na_empresa`, que a F70 deixa sem chamada.

E quatro pontos em que a execução diverge do texto da ordem, cada um com o motivo no PLAN e na ata:
- **Quatro migrations, não três.** A `0234` dá `filial_id` à fila de pendências. Sem ela, um slug de filial repetido em duas
  empresas misturaria a fila.
- **A troca de empresa faz `redirect`**, em vez de "devolver a rota". O redirect evita um quadro da página velha com a
  empresa nova.
- **As views recriadas não entram em `RECRIACOES_AUTORIZADAS`.** O mecanismo só aceita função, e uma entrada com nome de view
  derruba a trava. As migrations entram na cobertura `DA_F38`.
- **O SHA de código congelado.** O PLAN §9 grava `e02cd274` (o commit 8, o injetor). Dois commits vieram depois dele:
  - o `93b8012e`, que mexe em 5 `CLAUDE.md` aninhados dentro de `src/` e `supabase/` (documentação);
  - o `29b93776`, que mexe em `package.json`, `registry.ts` e `CHANGELOG.md` (a versão, que a ordem põe no passo 1, ANTES do
    congelamento).

  A rigor, o último commit que toca `src/**` é o `29b93776`. O CI verde é sobre o `a6944bdb`, que contém os três (ata (gg)).

---

# 5. As decisões

**Do Johnny, aplicadas:**
- 07/12-1, a divisão em F70, F70B e F70C;
- 07/12-2, o registro de outra empresa: avisa, oferece trocar, não mostra nada dele, e a empresa não alcançável dá 404;
- 07/12-3, os índices de lista entram medidos, e nenhum antigo caiu;
- as herdadas: 01/12-1 a 01/12-6, 13/11-1 a 13/11-3, as decisões 6 e 7 do plano, F50, F57, F61, F67 (a trilha com a empresa
  ALVO), a 12 da F67B e 16/11-4.

**As vinte decisões da fase** estão no PLAN §6 e na ata (`DECISOES.md`, 2026-12-07 · F70 (execução), itens (a) a (ii)).
As que mudam ou detalham o que a ordem escreveu:
- (c) `semEmpresa` com a frase de hoje;
- (f) o alcance `restrito` sai, entra `empresa`;
- (i) a constante da L4 de `integridade_tenant` NÃO muda, porque a função nova não lê `empresa_id`;
- (r) as rotas de duplicar e de lote;
- (u) as views de colaboradores não particionam por empresa: backlog F70B;
- (w) a falha ao conferir não desloga;
- (y) o contexto sem empresa pedida não manda nulo;
- (bb) reabrir pendência é do administrador NA EMPRESA DO REGISTRO;
- (dd) a sabotagem F achou um furo na catraca, e ele foi fechado;
- (ee) o CI esperou a queda do GitHub Actions;
- (ff) a colisão de sessão entre o conferidor e o smoke;
- (gg) o SHA congelado;
- (hh) o tempo por rota passou na régua, com o deslocamento declarado, e a causa do TTFB alto é medida;
- (ii) a acessibilidade do seletor foi provada por uma sonda na árvore de acessibilidade, porque o `medir-acessibilidade.mjs`
  só mede `<details>`.

---

# 6. As tabelas-verdade

No [`PLAN-F70.md`](PLAN-F70.md):
- **§2, a empresa no app:** os 66 usos um a um, os leitores de filiais, o recorte e os leitores diretos (§2.6);
- **§3:** as rotas;
- **§4:** as listas e os índices;
- **§5:** as travas.

Nenhuma linha ficou sem destino. A execução mudou três destinos, e cada um está na ata: a fila por `filial_id` (§4 → `0234`), as
rotas de duplicar e de lote (ata (r)) e o catálogo de tipos do termo (ata (z)).

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

O CI do PR #112 sobre o `a6944bdb` (run 47902733864) passou nos dois jobs.

**`verificar` (16:44–16:48):**
- lint;
- 323 arquivos e 9.976 testes;
- contraste;
- `verificar:actions`.

**`banco-sem-docker` (16:44–16:53):**
- o `db:types:diff` VERDE (40 relações, 373 colunas, 122 funções);
- **76 roteiros e 1.651 asserções**;
- o controle verde em 42 roteiros;
- o injetor com **229/229 mutações detectadas** pelo cenário nomeado (2 em quarentena).

## 7.2 Os applies

As quatro migrations entraram pelo `apply_migration` do MCP, UMA por chamada, com o texto EXATO do arquivo, primeiro no ensaio
(16:56) e depois em produção (17:03). O ledger foi de 227 → 231 no ensaio e de 214 → 218 em produção. Evidência:
[`ensaio-07-12.txt`](f70-evidencias/E-ensaio/ensaio-07-12.txt) (A, B) e
[`producao-07-12.txt`](f70-evidencias/F-producao/producao-07-12.txt) (0, A, B).

| Prova | Ensaio | Produção |
|---|---|---|
| `0231`: md5 do corpo / do comentário | `ad8b0832…` / `12e718ea…` = o calculado do arquivo | os mesmos |
| `0231`: a forma | `stable` · definer · `search_path=""` · dono postgres · ACL `{postgres=X, authenticated=X}` | idem |
| funções / definer em `public` | 134 / 82 → 135 / 83 | 134 / 82 → 135 / 83 |
| md5 das funções SEM a nova | `f9e9aa2a…` = o "antes" | `f9e9aa2a…` = o "antes" |
| md5 de todas as funções | `b6f2c02f…` | `b6f2c02f…` (paridade) |
| policies / md5 | 62 / `4b479600…` = o "antes" | 62 / `4b479600…` = o "antes" |
| `0232`: índices por tabela (ativos · import_logs · eventos_admin · movimentacoes · lancamentos_item) | 9·4·3·14·13 → 10·5·4·15·14 | idem; md5 do conjunto `066dc178…` = o do ensaio |
| `0233`/`0234`: as views | `filial_id smallint` na última coluna (5 / 15 / 16 colunas) · `security_invoker=true` · grants iguais · contagens iguais ao "antes" · nenhum `filial_id` nulo | idem; definição (md5) igual à do ensaio |
| `notify pgrst` | depois do último apply | idem |

## 7.3 O contexto conta a conta e o forjado

Cada conta viva foi lida com as claims dela, numa transação que voltou. Para cada uma, comparei o vetor de antes do apply (o
cargo pela membership, a plataforma, as empresas e as unidades) com a resposta da função nova. Só a contagem sai do banco.

| | Ensaio | Produção |
|---|---|---|
| contas | 5 | **14** (as 2 da plataforma inclusive) |
| md5 do vetor = o do "antes" | `7f842dc6…` = sim | `d3691c37…` = sim |
| **divergências** | **0** | **0** |
| uma alcançável, a WAP escolhida, o cargo = `papel_na_empresa` | as 3 com empresa (as 2 sem empresa: zero linhas) | as 14; a plataforma: `dev`, pelo ramo dela, sem membership |
| um uuid forjado cai na WAP | 3 de 3 | **14 de 14** |
| pedir a WAP devolve a WAP | 3 de 3 | 14 de 14 |

O histograma das 14 de produção é este: 2 da plataforma (`dev`), 2 `admin`, 5 `consulta` e 5 `operador`. Os operadores têm 1 ou
2 filiais de escrita.

**O forjado de uma empresa que EXISTE e a conta não alcança** se prova no ensaio, porque produção tem uma empresa só (P3 da
prova viva). Numa transação desfeita, entrou uma empresa "Beta" de fixture. As 5 contas vivas pediram a Beta, e o resultado foi:
- nenhuma linha da Beta;
- a resposta igual à de sem `p_empresa` em 5 de 5.

A mesma prova roda no CI (`contexto_da_sessao.sql` e o bloco F70 de `isolamento_tenant.sql`). Ali também passam a conta
compartilhada, a membership desativada e a plataforma.

**A prova viva no ensaio** foi um `do` terminado em `raise exception`, com tudo voltando. Ela montou a Beta, uma conta fictícia
com membership nas duas empresas, uma plataforma de fixture e 3.000 linhas em cada uma das cinco tabelas, com os gatilhos
ligados.
- **P1:** a conta das duas empresas vê 2 alcançáveis com a WAP escolhida. Pedindo a Beta, troca para a Beta com o cargo
  `admin`; pedindo um uuid forjado, cai na WAP.
- **P2:** a plataforma vê as duas empresas, com o cargo `dev` em ambas.
- **P3:** o forjado, acima.
- **P4:** os planos (§7.4).
- **P5:** o custo do contexto:
  - membro: 0,797 ms;
  - plataforma: 0,820 ms;
  - `papel_na_empresa`: 0,156 ms.
  
  A régua do PLAN §6.1 é ≤ 2 ms e ≤ `papel_na_empresa` + 1 ms (1,156 ms): **dentro**.

Depois do `do`, as contagens de `empresas`, `filiais`, `membros`, `plataforma_admins` e contas, e as cinco tabelas, eram as de
antes.

## 7.4 Os planos das cinco listas

**No ensaio, com a fixture (régua "Index Scan sem Sort"):** as cinco listas da Beta (3.000 linhas) e as cinco da WAP saem no
índice novo. As de movimentações e import saem em Index Scan; as de ativos, lançamentos e eventos, em Index Only Scan. **Sort
em nenhuma das dez.** No CI, `planos_listas_f70.sql` prova o mesmo, e a sabotagem I (a ordem de colunas trocada) o faz acusar o
Sort.

**Em produção (régua "o plano não piorou"):** EXPLAIN sem `analyze`, como `authenticated`.

| Lista | antes (17:03) | depois (17:05) |
|---|---|---|
| movimentações, com a igualdade | Index Scan [`movimentacoes_data_ordem_idx`] | **Index Scan [`movimentacoes_empresa_data_ordem_idx`], sem Sort** |
| ativos, com a igualdade | Sort > Seq Scan | **Index Only Scan [`ativos_empresa_atualizado_idx`], sem Sort** |
| lançamentos, com a igualdade | Incremental Sort > Index Scan | **Index Only Scan [`lanc_item_empresa_created_idx`], sem Sort** |
| eventos, com a igualdade | Incremental Sort > Index Scan | **Index Only Scan [`eventos_admin_empresa_quando_idx`], sem Sort** |
| import, com a igualdade | Sort > Seq Scan | igual: o planejador prefere varrer as 12 linhas |
| ativos, a consulta de hoje (sem a igualdade) | Sort > Seq Scan | Sort > Index Only Scan [o índice novo] |
| as outras três consultas de hoje | — | iguais |

Nenhum Seq Scan novo e nenhum Sort novo. Quatro das cinco listas saíram do Sort. Nenhum índice antigo caiu (07/12-3).

## 7.5 As 13 checagens e os advisors

| | Ensaio | Produção |
|---|---|---|
| as 13 checagens, antes = depois | `operador_sem_filial 1`, as outras 0 | `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 0 |
| identidades (contagem) | iguais ao "antes" | empresas 1 · filiais 6 · membros 15 · plataforma_admins 2 · contas 14 (nada mudou) |
| advisors de segurança | `authenticated_security_definer_function_executable` 49 → 50 (a `contexto_da_sessao`, pelo desenho); os outros iguais | idem |
| advisors de desempenho | `unindexed_foreign_keys` 38 → 36 (duas FKs cobertas pela `0232`); `unused_index` 35 → 37 (índice novo ainda sem uso) | `unindexed_foreign_keys` 38 → 36; `unused_index` 6 → 11 (os cinco novos, que o app de antes do deploy não consultava) |

**Nenhum advisor novo.** O +1 do WARN de definer executável por `authenticated` é o previsto no PLAN.

## 7.6 Os tipos

Gerei os tipos de produção pelo MCP e comparei por md5, sem transcrever:
- o bloco de `contexto_da_sessao` é IGUAL ao de `database.ts`;
- os blocos das três views são iguais, descontada a linha `ComputedFields: never`. O gerador do MCP a põe em 40 blocos e o do
  CI não; é forma do gerador, não do esquema.

O gate de deriva é o `db:types:diff` do CI, verde.

---

# 8. O tempo por rota

`node --env-file=.env.local scripts/perf/medir.mjs` contra produção, com a sessão da conta do smoke: 19 rotas, 2
aquecimentos e 11 rodadas round-robin. O **antes** é de 16:38–16:53, com o app `1.79.0` e o banco ainda sem a F70
([`antes.json`](f70-evidencias/G-tempo/antes.json)). O **depois** é de 17:19–17:36, com o app `1.80.0` e o banco com a F70
([`depois.json`](f70-evidencias/G-tempo/depois.json)). **A régua, escrita no PLAN §8 antes de medir:** p50 do TTFB depois ≤
max(1,15 × antes, antes + 40 ms); o p95 só se registra.

| Rota | p50 antes (ms) | p50 depois (ms) | Δ | teto da régua | p95 antes → depois | falhas | régua |
|---|---:|---:|---:|---:|---|---:|---|
| /vercel.svg (controle estático) | 20,8 | 19,2 | -1,6 | 60,8 | 34,7 → 21,1 | 0 | dentro |
| /login | 45,4 | 38,1 | -7,3 | 85,4 | 105,5 → 66,3 | 0 | dentro |
| /r/wap/relatorios/acesso | 172,8 | 171,4 | -1,4 | 212,8 | 257,2 → 338,6 | 0 | dentro |
| /login (com sessão — sonda do getUser do proxy) | 80,8 | 88,3 | +7,5 | 120,8 | 126,8 → 130,5 | 0 | dentro |
| / (dashboard) | 4359,5 | 4590,8 | +231,3 | 5013,4 | 5123,4 → 6784,4 | 0 | dentro |
| /ativos | 4349,0 | 4967,2 | +618,2 | 5001,3 | 4838,6 → 6036,7 | 0 | dentro |
| /ativos/[id] | 4321,7 | 4726,8 | +405,1 | 4970,0 | 5853,3 → 5409,5 | 0 | dentro |
| /movimentacoes | 4640,3 | 4636,2 | -4,1 | 5336,3 | 6014,8 → 4998,6 | 0 | dentro |
| /movimentacoes/nova | 4538,4 | 4537,6 | -0,8 | 5219,2 | 5493,9 → 4974,4 | 0 | dentro |
| /itens | 4540,3 | 4600,7 | +60,4 | 5221,3 | 5496,2 → 4818,8 | 0 | dentro |
| /itens/historico | 4537,8 | 4668,9 | +131,1 | 5218,5 | 5899,0 → 5090,6 | 0 | dentro |
| /itens/conferencia | 4453,7 | 4670,9 | +217,2 | 5121,8 | 5917,2 → 5200,5 | 0 | dentro |
| /pendencias | 4619,8 | 4953,9 | +334,1 | 5312,8 | 6178,5 → 6574,1 | 0 | dentro |
| /ajuda | 4386,1 | 4619,0 | +232,9 | 5044,0 | 5386,1 → 6251,9 | 0 | dentro |
| /admin/colaboradores | 4657,9 | 5003,2 | +345,3 | 5356,6 | 5821,9 → 6616,5 | 0 | dentro |
| /relatorios/geral | 4946,8 | 5466,0 | +519,2 | 5688,8 | 6345,9 → 7175,8 | 0 | dentro |
| /relatorios/[filial] | 4788,4 | 5010,2 | +221,8 | 5506,7 | 5751,6 → 7777,3 | 0 | dentro |
| /relatorios/gerados | 4391,6 | 4713,8 | +322,2 | 5050,3 | 5196,0 → 5520,1 | 0 | dentro |
| /relatorios/gerados/[id] | 4353,3 | 4696,5 | +343,2 | 5006,3 | 5075,7 → 5883,5 | 0 | dentro |

**Resultado: 19 de 19 rotas dentro da régua, 0 falhas.** O portão passou.

**O que a régua não esconde:** nas 15 rotas logadas o deslocamento é sistemático:
- a mediana dos Δ é **+233 ms (≈ +5%)**;
- o maior é `/ativos`, com **+618 ms (+14%)**, a 34 ms do teto;
- só `/movimentacoes` e `/movimentacoes/nova` ficaram iguais;
- as 4 rotas públicas não mudaram.

Não declaro isso como ruído. A F70 acrescenta a leitura do contexto em todo request: `contexto_da_sessao` custa < 1 ms no
banco, mas é uma ida ao PostgREST. Soma-se a isso a conferência da empresa nas páginas de registro. A ida e volta é o
candidato. O que a fase não mede é quanto do +233 ms é dela e quanto é a variação da contagem de conflitos, que vai de 1,8 a
2,8 s conforme a conta e a carga.

**O achado do TTFB (fora da fase).** O "antes" já tinha **~4,3 s** em toda rota logada, inclusive `/ajuda`, que só desenha o
layout. Medido em produção, só leitura ([`achado-ttfb.txt`](f70-evidencias/G-tempo/achado-ttfb.txt)):

| `count` como o app faz | operador | admin | dono (sem RLS) |
|---|---:|---:|---:|
| `v_conflitos_filiais_grupos` pela escolhida (o selo do layout) | **2.761,5 ms** | **1.822,7 ms** | **43,0 ms** |
| `v_conflitos_filiais` pela escolhida | 1.960,6 ms | 1.832,3 ms | — |
| `v_fila_pendencias` | 8,6 ms | 7,4 ms | — |

O plano é o mesmo nos três casos. A diferença de 43 ms para 1,8–2,8 s é da RLS avaliada por linha dentro das views
`security_invoker`, e é o maior pedaço medido do TTFB de toda rota logada. O resto (~1,5 s) não foi decomposto. Fica fora
desta fase: mexer nas views de conflito ou nas policies está fora da ordem, que proíbe o texto de policy. O destino é a
entrega avulsa de desempenho (§15).

---

# 9. O conferidor e o smoke

**O conferidor de formas** (só contagens):

| | pontos | linhas | recusadas | reprovados |
|---|---|---|---|---|
| ensaio ([json](f70-evidencias/E-ensaio/conferidor-ensaio.json)) | 250 | 88.227 | **0** | 3, os mesmos da F69B e da F69 |
| produção ([json](f70-evidencias/F-producao/conferidor-producao.json)) | 274 | 115.546 | **0** | **0** |

Os 3 reprovados do ensaio não são da fase:
- `admin.senhas-acesso` e `admin.contas-da-empresa` dão 42501, porque a conta do smoke no ensaio é `consulta`;
- `itens.saldo-colaborador` não roda: o ensaio não tem colaborador.

Os dois pontos novos, `auth.contexto-da-sessao` (sem empresa pedida e com a empresa legada), leram com 0 recusadas nos dois
bancos.

**O smoke:**

| Quando | App no ar | Resultado |
|---|---|---|
| 17:09, depois do apply | `1.79.0` (`0b6acb6`) com o banco novo | **115 OK · 1 aviso · 0 falha** ([saída](f70-evidencias/F-producao/smoke-pos-apply.txt)): a expansão é compatível com o app no ar |
| 17:15, depois do deploy | **`1.80.0` (`5e3ccab`)** | **115 OK · 1 aviso · 0 falha** ([saída](f70-evidencias/F-producao/smoke-pos-deploy.txt)) |

Nos dois, o aviso é o de sempre: `kits_modelos`, porque não há kit para provar a RLS. **Nenhuma das 63 rotas logadas da Parte C
tem o seletor:** a Parte C reprova uma rota se o HTML vier com o marcador `data-seletor-empresa`. A conta do smoke alcança uma
empresa.

**⚠ Um erro de procedimento meu (ata (ff)).** O 1º smoke depois do apply rodou EM PARALELO com o conferidor, que usa a mesma
conta. O `signOut()` global do fim do conferidor (`scripts/formas/conferir.mts:392`) revogou a sessão do smoke no meio da Parte
C, e saíram 63 OK e 53 avisos "sessão não aceita", com 0 falha
([saída](f70-evidencias/F-producao/smoke-pos-apply-sessao-derrubada.txt)). O smoke foi refeito sozinho, e é dele o resultado da
tabela. Daqui em diante, smoke, conferidor e `medir.mjs` não rodam juntos.

**A Parte B do `saude.yml`**, disparada à mão às 17:36 depois do deploy (run 47913362152;
[`H-parte-b/parte-b-07-12.txt`](f70-evidencias/H-parte-b/parte-b-07-12.txt)):

| | antes da fase (13:41, fecho da F69B) | depois do deploy (17:36) |
|---|---|---|
| deriva de migrations | 0 pendente · a mais nova é a `0230` | **0 pendente · a mais nova é a `0234`** |
| `backup_orfao` | 12 (FALHA contra a base antiga 10) | 12 (a mesma) |
| `detentor_em_estado_sem_dono` | 1 (FALHA contra a base antiga 0) | 1 (a mesma) |
| `conflito_entre_filiais` | 56 (AVISO: pode descer) | 54 (AVISO: pode descer) |
| veredito | VERMELHO, 2 achados (os dados do #84) | VERMELHO, os mesmos 2 achados |

Nenhum número passou do travado no "antes" da fase, e nenhum achado é novo. Pela régua da ordem, a Parte B está **limpa para a
fase**. O vermelho é o do #84, que precede a F70.

---

# 10. As sabotagens e a contagem final

**As sabotagens A a J, com a saída real:** [`f70-evidencias/D-sabotagens/`](f70-evidencias/D-sabotagens/). As travas vermelhas
contra o código de antes e verdes depois estão em [`B-travas/`](f70-evidencias/B-travas/), em 21 pares.

| | Sabotagem | Quem acusou |
|---|---|---|
| A | a função devolve o `p_empresa` pedido sem conferir | o forjado de `isolamento_tenant.sql` (injetor) |
| B | a "primeira" sem ordem determinística | o roteiro do contexto (injetor) |
| C | a função sem o ramo da plataforma | o roteiro: a plataforma não escolhe B (injetor) |
| D | `filiaisDoConsolidado` sem a empresa | `sem-mistura.test.ts` |
| E | `recorteDe()` devolve `RECORTE_UNIVERSAL` | `recorte.test.ts`, `sem-mistura.test.ts`, `nada-muda.test.ts` |
| F | `empresaDaOperacao()` de volta num arquivo do app | a catraca. **A variante do literal (o UUID da WAP à mão) saiu VERDE na 1ª passada.** Era um furo real, e a catraca ganhou o caso (ata (dd)) |
| G | a ficha renderiza o ativo de outra empresa; e a variante: o `<title>` com o patrimônio | `rotas-por-empresa.test.tsx`, pelo HTML e pelo payload |
| H | `.eq('empresa_id', x)` cru numa lista, fora do helper | `empresa-acervo-sem-leitura.test.ts` (a trava da F63 emendada), `leitor-direto.test.ts` |
| I | um índice com a ordem de colunas trocada | `planos_listas_f70.sql` acusa o Sort (injetor) |
| J | o rollback | `F70-desfaz.sql` devolve o catálogo à impressão de antes da `0231`; os 13 rollbacks F62–F69B verdes com a F70 no lugar |

**A contagem final, antes (`v1.79.0`) × depois (`v1.80.0`):**

| | antes | depois |
|---|---|---|
| testes (Vitest) | 298 arquivos · 9.509 casos | **323 arquivos · 9.976 casos** (CI) |
| roteiros e asserções do CI | 73 · 1.612 | **76 · 1.651** |
| mutações do injetor (teto) e quarentena | 225 · 2 | **229 · 2** (2/231 < ⅓) |
| funções e definer em `public` | 134 · 82 | **135 · 83** (nos dois bancos) |
| definer executável por `anon` (advisor) | 2 | 2 |
| policies (texto) | 62 · `4b479600…` | 62 · `4b479600…` (igual) |
| índices (ativos · import_logs · eventos_admin · movimentacoes · lancamentos_item) | 9·4·3·14·13 | 10·5·4·15·14 |
| advisors | — | §7.5: só o +1 previsto |
| o contexto conta a conta | — | divergência 0 (ensaio 5, produção 14); o forjado: 14 de 14 na WAP |
| os planos das cinco listas | §7.4 | ensaio: 10 de 10 sem Sort; produção: nada piorou, 4 saíram do Sort |
| o tempo por rota (p50 do TTFB, rotas logadas) | 4.321–4.947 ms | 4.537–5.466 ms: 19 de 19 na régua; mediana dos Δ +233 ms (§8) |
| as 13 checagens | §7.5 | iguais |
| o conferidor | — | ensaio 250 / 88.227 / 0; produção 274 / 115.546 / 0 |

**O `npm run build` colado por inteiro:** [`f70-evidencias/build-07-12.txt`](f70-evidencias/build-07-12.txt) (o do CI, sobre o
`a6944bdb`, a árvore final; os dois builds da mesa, 15:49 e 16:14, também passaram, mas o de 16:14 é anterior ao marcador do seletor).

---

# 11. As revisões adversariais

**A revisão do plano** (11:14–11:37, antes de qualquer código) foi feita por 3 lentes e um cético. Ela trouxe 45 achados (1
crítico, 16 altos), e todos foram aplicados no PLAN, com o destino de cada um em
[`revisao/plano.md`](f70-evidencias/revisao/plano.md). O crítico: o Consolidado do relatório lia sem empresa.

**A revisão da execução** (15:50–16:15, antes do 1º commit de código) leu a árvore de trabalho. Foram 4 lentes: vazamento de
leitura, guardas de escrita, contexto/cookie/rotas, e travas e testes, com voto cético por achado. Resultado: **9 confirmados e 5
refutados** ([`revisao/achados-e-veredictos.md`](f70-evidencias/revisao/achados-e-veredictos.md)). Os achados 1 a 8 foram
corrigidos antes do commit, cada um com um teste que reprova sem a correção. O 9 é um limite declarado.

| # | Achado | Correção |
|---|---|---|
| 1 | a mesa de conflitos lia os lados e o backup sem a empresa | `empresa` obrigatória em `ladosDosAtivos`/`acervoDosAtivos` |
| 2 | o catálogo da resolução de pendência de item lido de A+B | `empresaDaFilial` antes; `daEmpresa` em `tipos_item` e `itens` |
| 3 | o saldo de uma pessoa por id sem conferir a empresa | a pessoa é lida pela escolhida antes da RPC |
| 4 | reabrir pendência: admin na escolhida, escrita pelo cargo na empresa das filiais | `papelAtende(aut.papel, 'admin')` depois de `exigirEscritaEm` |
| 5 | `gerarRelatorio` sem a conferência do render | `empresaDoRender` e `conferirEmpresaDoRender` |
| 6 | `/ativos` e `/movimentacoes` descartavam o aviso de `?filial=` de outra empresa | o aviso renderiza; trava em `rotas.test.ts` |
| 7 | o layout velho quando outra aba troca a empresa | `BroadcastChannel` e o aviso "A empresa mudou em outra aba" |
| 8 | a trava de `filiais` com janela de texto | delimitada pela cadeia de métodos |
| 9 | a trava 8 aprova por declaração | limite declarado; F70B |

**O que as revisões não provam:** elas leram o código. Nenhuma executou nada contra banco vivo.

---

# 12. Os 23 critérios, autoverificados

| # | Critério | Estado |
|---|---|---|
| 1 | lint, test, typecheck, build; contraste e `verificar:actions`; `banco-sem-docker` | ✅ na mesa (4 suítes, 2 builds) e no CI do `a6944bdb` (§7.1) |
| 2 | o PLAN com os 19 fatos, a F69B fechada, as tabelas-verdade, as vinte decisões e as ordens; anterior ao 1º commit de código | ✅ `8359b401` (11:13) e `d7a7ab5f` (13:57), antes do `4bcd4543` (16:23) |
| 3 | o "antes" nos dois bancos, antes de qualquer apply, com o conta a conta, os planos e o tempo por rota com a régua escrita antes | ✅ `antes/antes-07-12.txt` (13:54), refeito logo antes de cada apply; o tempo em `G-tempo/antes.json` (16:38–16:53), com a régua no PLAN §8 |
| 4 | `0231`+, ADITIVAS, cabeçalho, rollback no rodapé, `db:lock` no mesmo commit; sem policy, `cascade`, DDL dinâmica, backfill | ✅ (as views fora de `RECRIACOES_AUTORIZADAS`: §4) |
| 5 | o contexto: ACL exata, só alcançáveis, o forjado na primeira, ordem escrita; no CI o forjado, a conta compartilhada, a membership desativada e a plataforma; em produção o forjado na WAP | ✅ §7.2, §7.3 |
| 6 | o cookie: só a action grava, depois do banco; nada autoriza por ele; formato inválido = ausente; atributos testados | ✅ `contexto.test.ts`, os testes de `escolherEmpresa`; sabotagem A |
| 7 | zero `empresaDaOperacao()` e zero literal da WAP fora da lista; a catraca; as escritas sem filial na escolhida | ✅ a catraca, a trava 9; sabotagens F e F2 |
| 8 | sem mistura com duas empresas fictícias; `confinamento-viewer` e `use-filtros-tabela` verdes; as travas com sabotagem | ✅ `sem-mistura.test.ts` e o resto da suíte; sabotagens D e E |
| 9 | o seletor só com 2+; a troca muda o que mostra, não o que autoriza; teclado e leitor de tela; fotos com uma e duas, nos dois temas | ✅ só com 2+ (`seletor-empresa.dom.test.tsx`, e o smoke sem o marcador em produção); a troca não muda o que autoriza (os roteiros e os testes de action: o cargo vem do banco). Teclado e leitor de tela: o `medir-acessibilidade.mjs` só mede `<details>`, por isso a prova é uma sonda pela árvore de acessibilidade (ata (ii), [`previa/acessibilidade.txt`](f70-evidencias/previa/acessibilidade.txt)): `button` com nome e `aria-haspopup=menu`, alcançado pelo Tab; o anúncio e o foco estão no teste de DOM. As fotos: uma e duas empresas, claro e escuro, 1366 e 390. ⚠ O gatilho do topo tem 32 px (F70B) |
| 10 | o registro de outra empresa: o aviso, "Abrir na <nome>", nada do registro no HTML nem no RSC; 404 | ✅ `rotas-por-empresa.test.tsx`, `ficha.test.ts`; sabotagens G e G2 |
| 11 | os cinco índices nos dois bancos; ensaio sem Sort; produção sem piora; nenhum antigo caiu; a trava da F63 emendada | ✅ §7.2, §7.4; sabotagens H e I |
| 12 | `v_estoque_atual` com a empresa, os grants iguais, `listarFiliaisAdmin` por empresa | ✅ com a divergência declarada: a coluna é `filial_id` (§4, item 5) |
| 13 | nada mudou para quem opera a WAP | ✅ divergência 0 conta a conta (§7.3); as 62 policies e as funções fora da fase byte a byte (§7.2); o smoke com 0 falha e sem o seletor (§9); o conferidor com 0 recusadas; as 13 checagens nos números travados (§7.5, e a Parte B: §9); o tempo por rota dentro da régua, 19 de 19, com o deslocamento declarado (§8) |
| 14 | advisors sem nada não declarado; a paridade fecha | ✅ §7.2, §7.5 |
| 15 | o rollback ensaiado no CI, com a ordem escrita; os rollbacks F62–F69B com a F70 no lugar | ✅ `f70_rollback.sql` e os 13 `f6*_rollback.sql`; sabotagem J |
| 16 | o injetor: a decisão na ata, as mutações detectadas, o teto exato, a quarentena < ⅓ | ✅ 225 → 229, 229/229, 2 em quarentena |
| 17 | `database.ts` só no que a fase mudou; `db:types:diff` verde | ✅ §7.6 |
| 18 | os documentos | ✅ a ficha em três, F70B, F70C, as notas F71–F73, a emenda F70 das regras (R-ACC-189–198), ADR-002 §24, ARQUITETURA, RUNBOOK Anexo F70, os aninhados, a linha do mapa, os índices, a ata |
| 19 | nenhuma dependência nova; intocados os workflows, o resto do `CLAUDE.md` da raiz, a porta, as identidades e as policies; nenhuma linha de base subiu | ✅ `git diff v1.79.0 v1.80.0` (§1.1, item 4) |
| 20 | `1.80.0`, CHANGELOG, registry; a tag publicada no merge do PR de documentação | ✅ `1.80.0` desde o `29b93776`; a tag anotada `v1.80.0` vai no merge deste PR de documentação (se não for, o motivo e o comando estarão no topo) |
| 21 | as sabotagens A a J com saída real | ✅ §10 |
| 22 | nenhum dado real; da produção só números, nomes e textos de esquema, planos e hashes; ninguém abriu o `.env.local` | ✅ varredura das evidências antes do commit (uuid, e-mail, patrimônio); credenciais só por `--env-file` |
| 23 | o relatório no padrão, com o roteiro no topo, a tabela de tempo, o repouso e o "NÃO prova" | ✅ este documento |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **a WAP é a única empresa.** Toda conta alcança uma, o seletor não é desenhado, e a tela é a de antes da fase;
- **os índices servem:** quatro das cinco listas de produção usam o índice novo sem Sort. A de import (12 linhas) segue na
  varredura, e não há nada a ajustar;
- **nada agendado por esta fase.** A sonda de deriva fica limpa (a `0234` é a mais nova, aplicada nos dois bancos). A Parte B
  segue vermelha pelos 2 achados de dados do #84, como antes;
- **o cookie `empresa_escolhida`** pode ficar velho no navegador sem risco: o banco o confere a cada request, e uma empresa que
  a conta não alcança cai na primeira;
- **o TTFB de ~4,3 s das rotas logadas** continua como estava antes da fase, porque a contagem de conflitos sob RLS
  não muda sozinha. Com mais conflitos ou mais linhas no acervo, ele tende a subir: a RLS é avaliada por linha. É o
  primeiro item da entrega avulsa de desempenho.

---

# 14. O que este relatório NÃO prova

- **Que uma segunda empresa real funciona.** Foi provado com fixtures: no CI, na mesa, nas fotos e numa transação desfeita no
  ensaio. Nenhuma segunda empresa existe em produção.
- **Que o Johnny usou o seletor de verdade.** Com uma empresa ele não aparece.
- **Que os índices servem com o volume de dois clientes reais.** Foram medidos com 3.000 linhas de fixture por tabela.
- **Que o forjado de uma empresa que existe cai na primeira EM PRODUÇÃO.** Produção tem uma empresa só; a prova é a do ensaio
  e a do CI.
- **Que a troca de empresa não muda o que autoriza com dados reais.** Isso foi provado nos roteiros e nos testes de action com
  fixture.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas.
- **Quanto do +233 ms das rotas logadas é da F70.** A régua passou, mas a fase não decompôs o deslocamento
  entre a leitura do contexto e a variação da contagem de conflitos (§8). **E o resto do TTFB** (~1,5 s além da contagem de
  conflitos) não foi decomposto.

---

# 15. Pendências e backlog nomeado

- **F70B:**
  - a marca por empresa (nome, sigla, cor no chip), o `metadata` do layout, o crédito, a cor e o contraste;
  - a máscara de patrimônio;
  - a UI da trava de termo;
  - a decisão filial × unidade;
  - **desta fase:** a trava 8 aprovando por consulta, não por declaração, e nomeando as heranças (achado 9); as views de
    colaboradores particionadas por empresa (ata (u)); a lista de exceções por arquivo da trava "sem mistura".
- **F70C:**
  - os domínios e o convite;
  - a leitura de `empresa_dominios`;
  - "Tirar da empresa";
  - as contas da plataforma;
  - o "suporte do sistema" no histórico;
  - a corrida do ban entre duas empresas.
- **F71:** as frases da spec e do `CLAUDE.md` da raiz que a F70 deixou velhas.
- **F72:** o piso e a sua revogação.
- **F73:**
  - o piloto;
  - a segunda empresa real, com admin próprio;
  - o seed com duas empresas (16/11-4);
  - a régua de custo do contexto com muitas empresas.
- **Entregas avulsas:**
  - o diagnóstico do #84;
  - **o desempenho das rotas logadas** (a proposta desta run): a contagem de conflitos do layout sob RLS
    (2,8 s como operador; 43 ms sem RLS), o resto do TTFB de ~4,3 s e a parte da F70 no +233 ms. Também a troca do
    `signOut()` global do conferidor por `scope: 'local'` (ata (ff)).
- **Backlog das fases anteriores, sem mudança:**
  - derrubar `profiles.papel`/`ativo`;
  - o write-skew da trava do último admin;
  - apagar admin inativo;
  - o DML do `service_role` em `plataforma_admins`;
  - o código morto do `'dev'` nas RPCs de conta;
  - `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`;
  - os caminhos sem `.max()` e os pares de tetos da F66B;
  - `movimentacoes.itens_faltantes`;
  - o `savepoint` por linha na RPC do import;
  - a paginação keyset;
  - o WARN `multiple_permissive_policies` de `pendencias_item`;
  - a retenção dos backups antigos;
  - a fila da montagem pela porta.
