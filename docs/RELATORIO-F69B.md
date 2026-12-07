# RELATÓRIO F69B — A plataforma fora de `membros` (v1.79.0)

*04/12/2026 · ordem: [`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md)
· plano: [`PLAN-F69B.md`](PLAN-F69B.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-04 · F69B) · branch
`f69b-plataforma-fora-de-membros` · PR de código [#110](https://github.com/vmatusita/ti-wap-inventory-control/pull/110) ·
migrations `0224`–`0229` (expansão, ADITIVA) e `0230` (contração, DESTRUTIVA) · evidências: [`f69b-evidencias/`](f69b-evidencias/).*

> **Estado: a F69B FECHOU.** A expansão (`0224`–`0229`) está nos dois bancos desde 04/12. O merge do PR #110 e o deploy da
> `1.79.0` são de 04/12, 13:04. A janela de 12 h fechou em 05/12, 01:04. Em **07/12**, das 13:33 às 13:40, vieram nesta ordem: a
> contração no ensaio (0 linhas), a simulação em produção (divergência 0) e a contração em produção (2 memberships + 6 vínculos, 42
> pares). Depois vieram a visão conta a conta igual (`5ef44fe0…`), a régua da lista com n 12 / `3de1f4ec…` (o previsto), o smoke, a
> Parte B (deriva sem pendente, só os 2 achados de dados do #84), o PR de documentação e a tag `v1.79.0`.
> **Quem fechou:** a run de 04/12 parou na janela. Os passos 9 a 12 da Frente G foram feitos em 07/12 pela sessão da F70, que
> estava bloqueada pela F69B aberta, a pedido do Johnny no chat ("veja de finalizar f69b para continuar essa"). Ata F69B, (i).
>
> **⚠ DESVIO, para você auditar: a régua de custo da decisão 2 rodou sem o "antes" vivo.** O PLAN mandava medir o
> `medir-rls.mjs` antes e depois, nos dois bancos. O "antes" não foi medido antes do apply da expansão, e só foi notado às 13:07,
> com a expansão já nos dois bancos. Medido no lugar ([`G-custo/regua-custo.txt`](f69b-evidencias/G-custo/regua-custo.txt)):
> a **forma** em produção está cumprida (InitPlan único, nenhum SubPlan por linha). O **p50**, na mesa PGlite antes × depois, sobe
> um valor fixo por consulta (não cresce com o dado). Em produção ele só se estima: cerca de +0,5 ms no F0 de ativos, na fronteira
> do limite. A contração seguiu porque não toca nenhuma das funções medidas; a decisão está na ata (F69B, (h)). Medir o ganho, se
> houver, fica com a F72, no ensaio.
>
> **O que muda para quem opera a WAP:** as duas contas do suporte do sistema deixam de ser usuários da empresa (somem de
> Administração › Usuários depois da contração); o cargo Desenvolvedor não é mais oferecido ao convidar ou editar; o histórico
> continua mostrando quem fez cada registro, inclusive o suporte; a WAP precisa manter um Administrador próprio (tem 2 ativos).
> Para todas as outras contas, a visão do sistema é a mesma — medida conta a conta (§6).

A plataforma (`plataforma_admins` + o perfil vivo) passa a ler e escrever como dev em toda empresa **sem membership**: o ramo
`e_plataforma()` entra no piso, nos quatro conjuntos e na leitura de perfis; a trava do último administrador conta só o `admin`
da empresa; o cargo dev sai da gestão por empresa; a observabilidade deixa de chamar `empresa_legada()`. Nenhuma das 62 policies
muda de texto. A contração tira as 2 memberships e os 6 vínculos das contas da plataforma, com o backup antes (8 chaves em 42
pares de `backups_migration`), e põe o CHECK `membros_sem_cargo_dev` e os dois gatilhos que impedem a volta.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência (depois da contração)

1. Entre com a sua conta do dia a dia e use o sistema como sempre: uma movimentação, os relatórios, a área `/dev` e a Zona
   destrutiva (só abrir; nada de executar). Você é a plataforma: o cargo que aparece é Desenvolvedor.
2. Abra a ficha de um ativo antigo: o seu nome continua nas movimentações que você fez.
3. Em Administração › Usuários: as mesmas pessoas de antes, **sem as suas 2 contas**. Em "Convidar usuário", o cargo
   Desenvolvedor não aparece; ao editar alguém, também não.
4. Abra `/api/saude`: `1.79.0` e o commit do merge. No dia seguinte, confira a execução agendada da Parte B do `saude.yml`: a
   deriva sem pendente e as 13 checagens nos números travados (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 56
   · detentor_em_estado_sem_dono 1`, as outras 0 — o #84 continua vermelho por esses dados, como antes da fase).
5. `git diff v1.78.0 v1.79.0 --stat`. **Devem aparecer:** `supabase/migrations/0224_*` a `0230_*` e `migrations.lock.json`;
   `supabase/rollback/F69B-1-desfaz-contracao.sql` e `F69B-2-desfaz-expansao.sql` (o rollback ficou em DUAS partes — decisão 16,
   não um `F69B-desfaz.sql` só); `supabase/tests/` (`plataforma_sem_membership.sql` novo, `cargo_dev`, `identidade_por_empresa`,
   `isolamento_tenant`, os catálogos, `f69b_rollback.sql` novo e as duas linhas da F69B nos 12 `f6*_rollback.sql`);
   `src/lib/queries/admin.ts`, `src/lib/validators/admin.ts`, `src/lib/auth/{acesso,papeis,convite}.ts`,
   `src/components/admin/**`, `src/lib/types/database.ts`, as travas de mesa; `scripts/seed.ts`, `scripts/db/mutacoes.mjs`,
   `scripts/f69b/simulacao.mjs`, `registry.ts`, `package.json`, `CHANGELOG.md`, `docs/**`. **Não devem aparecer:** migration
   antiga alterada; texto de policy; `src/app/r/**` e `publico.ts`; o `CLAUDE.md` da raiz; `.github/workflows/**`;
   `package-lock.json`; `scripts/smoke/linha-de-base.json`. (`scripts/smoke/persona.ts` não mudou: a persona do smoke é admin, não dev.)
6. Abra [`f69b-evidencias/`](f69b-evidencias/): a visão conta a conta nas quatro medições (§6), os autores legíveis e as
   [sabotagens](f69b-evidencias/sabotagens/README.md).
7. Rode `npm run test` uma vez. Veio errado de forma ampla? Regra dos 2 strikes: depois de duas correções falhas, um prompt novo
   com o aprendizado, em sessão limpa.

## 1.2 O rollback, se precisar

**A ordem depende do estado** (RUNBOOK-BANCO, Anexo F69B; ensaiada em `f69b_rollback.sql` e nos 12 roteiros anteriores):

- **Com a contração aplicada:** (1) `supabase/rollback/F69B-1-desfaz-contracao.sql` pelo SQL do painel (devolve as 2
  memberships e os 6 vínculos de `backups_migration` e consome os pares) → (2) o revert do PR de código e o deploy → (3)
  `F69B-2-desfaz-expansao.sql` → (4) o `F69-desfaz.sql`, se for o caso. Nunca "o app primeiro" a partir daqui: o app velho lê a
  membership e trancaria você fora.
- **Só com a expansão:** o revert e o deploy → o `F69B-2` → o `F69-desfaz`, se for o caso.
- O `F69B-2` **recusa** se a plataforma estiver sem membership (rode a parte 1 antes) e se o `F69-desfaz` já tiver rodado (ele
  vem antes, nunca depois).

## 1.3 As pendências que continuam suas (das fases anteriores; o passo a passo está nos relatórios da F68B e da F69)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório já não a usa desde a F68B);
- a issue #103;
- a issue #84 (os dados das 13 checagens — a Parte B segue vermelha por eles, não pela fase).

## 1.4 Lembretes

- O próximo prompt é o da **F70** (a plataforma na tela, a escolha de empresa, o Consolidado de quem vê mais de uma empresa).
- O diagnóstico do #84 continua como entrega avulsa. O seed com duas empresas continua no backlog (16/11-4).

---

# 2. O que mudou, por arquivo e por quê

| Onde | O quê | Por quê |
|---|---|---|
| `0224_plataforma_sem_membership.sql` | `e_plataforma()` = `plataforma_admins` + perfil não arquivado, sem `membros`, sem `empresa_legada()` | decisão 1 |
| `0225_piso_e_conjuntos_da_plataforma.sql` | o ramo `where public.e_plataforma()` em `papel_atual` (dev ANTES da membership), `empresas_do_membro/de_escrita/de_admin`, `unidades_de_escrita`; os ramos de membership byte a byte | decisão 01/12-4 e 2 |
| `0226_perfis_da_plataforma_legiveis.sql` | `perfis_de_colegas()` com o ramo da plataforma (lê todos) e o ramo 3 (todo membro ativo lê os perfis da plataforma, arquivados inclusive) | decisão 01/12-6 e 3 |
| `0227_ultimo_admin_sem_a_plataforma.sql` | `existe_outro_admin_ativo(uuid, uuid)` sem default, só `admin` ativo da empresa, escopo NULL → `false` | decisão 01/12-5 e 4 |
| `0228_cargo_dev_da_plataforma.sql` | `exigir_gestao_de`/`vincular_conta` recusam o pedido `'dev'` e o alvo de plataforma (42501, frases próprias); `profiles_guarda_dev` trata a plataforma como dev | decisão 5 |
| `0229_observabilidade_sem_legada.sql` | as cinco funções de checagem e de ledger sem chamar `empresa_legada()` | decisão 6 |
| `0230_contracao_plataforma_fora_de_membros.sql` | backup em pares + DELETE das 2 memberships e 6 vínculos num `do`; CHECK `membros_sem_cargo_dev`; `membros_guarda_dev` e `plataforma_admins_fora_de_membros` sob trava advisory | decisão 9 |
| `supabase/rollback/F69B-1…`, `F69B-2…` | o rollback em duas partes, idempotente nos dois estados; a parte 2 recusa fora de ordem | decisão 16, revisão R1 e contracao-3 |
| `supabase/tests/plataforma_sem_membership.sql` | P0–P11 com duas empresas fictícias e a plataforma sem membership (74 asserções na mesa) | as provas da fase |
| os roteiros reescritos | `cargo_dev`, `cargo_por_empresa`, `identidade_por_empresa`, `isolamento_tenant` (o 10l com a plataforma), os catálogos, `f69b_rollback.sql` e os 12 `f6*_rollback.sql` | o modelo sem membership |
| `src/lib/auth/acesso.ts` | `getOperador` lê o cargo por `papel_na_empresa(empresaDaOperacao())`, a membership só para os vínculos do operador | o app velho expulsaria a plataforma sem membership (fato 12) |
| `src/lib/auth/papeis.ts`, `validators/admin.ts`, `auth/convite.ts`, `components/admin/**` | `CARGOS_CONCEDIVEIS` no seletor, no schema e no convite; as guardas puras = a `0228` para qualquer autor; a trava só com `admin`; a linha do suporte com as ações desligadas na janela | decisões 5, 4 e o app |
| `src/lib/queries/admin.ts` | `idsDeAdminsAtivos` = `.eq('papel', 'admin')` | a terceira camada da trava |
| `src/lib/actions/erros.ts`, `supabase/erros-do-banco.ts` | as três frases da plataforma, a mais específica primeiro | revisão app-2 |
| `src/lib/ajuda/conteudo/**` | os cargos da empresa, a conta do suporte, a ressalva da janela | revisão app-6 |
| `scripts/seed.ts` | sem persona de plataforma | decisão 10 / revisão app-1 |
| `scripts/db/mutacoes.mjs` | 12 mutações novas, 17 reapontadas, 4 retiradas por equivalência; teto 225 | decisão 15 |
| `scripts/f69b/simulacao.mjs` | a simulação da contração num `do` desfeito, com a visão conta a conta dentro | decisão 9 |
| as travas de mesa | `legada-no-sql`, `ultimo-admin-tres-camadas`, `cargos-concediveis`, `contracao-f69b`, `rollback-f69b`, `acesso-cargo` e as reescritas | as travas da §5 do PLAN |
| `docs/**` | o PLAN §14, a ata, o ADR-002 §23, a MATRIZ R-ACC-179–183, o Anexo F69B do RUNBOOK, o inventário de leituras, a ficha F69B reescrita, os aninhados | critério 18 |

`src/lib/types/database.ts` mudou 2 linhas (a assinatura nova de `existe_outro_admin_ativo` sem o opcional); o gate de deriva
(`db:types:diff`) passou no CI de `6fc1363d`.

---

# 3. Os números MEDIDOS × a ficha

| | A ficha / o plano | Medido |
|---|---|---|
| funções de `public` · definer | 133 · 81 → 134 · 82 (a nova `plataforma_admins_fora_de_membros`) | antes: 133 · 81 nos dois bancos · depois da expansão 133 · 81 nos dois (as 116 fora da fase `503480b5…` intocadas a cada apply) · depois da contração **134 · 82 nos dois**, o TSV `04eeaf32…` igual nos dois, as 116 fora da fase `503480b5…` intocadas, as 2 funções da `0230` = o md5 do arquivo |
| policies | 62, nenhuma muda de texto | antes `4b479600…` nos dois · depois de cada apply da expansão `4b479600…` nos dois · depois da contração **`4b479600…` nos dois** |
| memberships · vínculos (produção) | 17 → 15 · 25 → 19 | antes 17 · 25 · depois **15 · 19** (no ensaio, 5 · 5 antes e depois: 0 linhas) |
| `backups_migration` | 0 → 42 pares, 8 chaves | antes 0 · depois **42 pares, 8 chaves** (2 em `public.membros`, 6 em `public.operador_filiais`); no ensaio 0 |
| injetor | 217 → N | **225** (217 − 4 + 12), quarentena 2 de 227; o lote inteiro detectado na mesa e no CI (225/225 pelo cenário nomeado) |
| `integridade_tenant` L4 | +8 (as funções da fase) | `cede7290…`, 38 funções, medida no CI (o 1º CI do PR caiu por ela, como manda a trava: a constante só se mede lá) |
| a suíte | > 9.300 | **298 arquivos · 9.509 testes** (12:20–12:22) |
| roteiros e asserções do CI | — | **73 roteiros · 1.612 asserções** (`plataforma_sem_membership` 74, `f69b_rollback` 15) |
| a régua da lista de usuários | n 14 → 12, k4 `2c042470…` → `3de1f4ec…` | depois do deploy: n 14 · `2c042470…` (= o antes) · depois da contração **n 12 · `3de1f4ec…`** (= o previsto) |

---

# 4. As decisões

As decisões do Johnny (01/12-4, 01/12-5, 01/12-6) e as vinte da fase, com o "como ficou" de cada uma, estão na ata
([`DECISOES.md`](DECISOES.md), 2026-12-04 · F69B). As mudanças de desenho da execução são as (a)–(g) da ata e as (g)–(j) do
[PLAN §14](PLAN-F69B.md): os ramos de membership byte a byte; `plantar_cargo` intocado; a ACL das recriadas; o `search_path ''`;
a classe parcial `P`; o seed sem plataforma; a ordem do rollback executável; as guardas puras iguais à `0228`; as provas da
revisão.

# 5. As tabelas-verdade

No [PLAN-F69B.md](PLAN-F69B.md): §2 as funções (17 que mudam + 1 nova; as 31 que não mudam, com o porquê), §3 as 62 policies por
família, §4 o app, §5 as travas. Nenhuma linha sem destino.

---

# 6. A visão conta a conta, os autores legíveis e a régua da lista

O instrumento é o bloco (7) de [`instrumentos.sql`](f69b-evidencias/instrumentos.sql): um `do` read-only que termina em
`raise`, as claims de cada conta viva, o vetor (cargo, plataforma, os conjuntos, a classe do que cada tabela mostra, `ileg`).

| medição | produção | ensaio |
|---|---|---|
| antes (04/12 10:42–10:43) | 14 contas · `5ef44fe0…` · `ileg` 0 em todas | 5 contas · `a12e3b48…` · `ileg` 0 |
| depois da expansão (produção 12:55 · ensaio 12:46) | 14 contas · `5ef44fe0…` = o antes · as 14 posições iguais · `ileg` 0 · divergência 0 | 5 contas · `a12e3b48…` = o antes · divergência 0 |
| o "antes" refeito (07/12 13:33–13:36) | 14 contas · `5ef44fe0…` (= 04/12) · parciais `storage.termos` [356] · `ileg` 0 | 5 contas · `a12e3b48…` (= 04/12) |
| na simulação da contração (07/12 13:37:54) | 14 contas · `5ef44fe0…` = o antes · as 14 posições iguais · divergência 0 (as 2 da plataforma sem membership, tudo `T`) | — |
| depois da contração (produção 13:39:56 · ensaio 13:35:46) | 14 contas · `5ef44fe0…` = o antes · as 14 posições iguais · `ileg` 0 · divergência 0 | 5 contas · `a12e3b48…` = o antes · divergência 0 |

A plataforma de fixture no ensaio (decisão 8; o ensaio não tem plataforma), num `do` que termina sempre em `raise`
([`G-ensaio/fixture-plataforma.sql`](f69b-evidencias/G-ensaio/fixture-plataforma.sql)). É uma conta fictícia em
`plataforma_admins`, SEM membership. Como ela: `e_plataforma` true, `papel_atual` e `papel_na_empresa(WAP)` dev, os três
conjuntos 1/1/1, `unidades_de_escrita` 6, e ela lê perfis, ativos, movimentações e membros nos totais do dono. Como o admin da
WAP: o perfil da plataforma é legível (o ramo 3), e `existe_outro_admin_ativo` dá false, porque o ensaio tem 1 admin e a
plataforma não conta. Depois do `raise`: `plataforma_admins` 0, nada ficou.

A régua da lista de usuários (o instrumento da F69, a página no ar com a conta do smoke): depois do deploy, n 14 · `2c042470…`
(= o antes; [`G-producao/regua-lista-pos-deploy.txt`](f69b-evidencias/G-producao/regua-lista-pos-deploy.txt), regravada às
13:20). Depois da contração (07/12 13:40): **n 12 · k4 `3de1f4ec…`**, o alvo que o "antes" calculou tirando as 2 contas da
plataforma dos 14 ([`G-contracao/regua-lista-pos-contracao.txt`](f69b-evidencias/G-contracao/regua-lista-pos-contracao.txt)).

Os autores legíveis depois da contração (07/12 13:40): 16 FKs, `ilegivel_com_a_regra_nova` **0**. Antes, eram 5.430 registros
com autor, 1.074 deles da plataforma; depois, 5.422 e 1.066. A diferença de 8 é exatamente as 2 memberships e os 6 vínculos
apagados (`membros.profile_id`, `operador_filiais.usuario_id`), todos de autor da plataforma. `fora_da_empresa_hoje` foi de 0 para
1.064, igual ao `fora_sem_dev`: a plataforma deixou de ser membro, como esperado, e a regra nova continua lendo o nome dela.

Os autores legíveis (o bloco (5), produção, 12:56): 16 FKs para `profiles`, 5.413 registros com autor, 1.074 deles da plataforma;
`fora_da_empresa_hoje` 0 e `ilegivel_com_a_regra_nova` 0; o md5 sem `com_autor` `86f6a1e6…` é igual ao de antes.

# 7. A contração

A evidência inteira está em [`G-contracao/contracao-07-12.txt`](f69b-evidencias/G-contracao/contracao-07-12.txt).

- **A janela.** O deploy da `1.79.0` ficou pronto em 04/12, às 13:04:28 (o T0). A Skew Protection dá 12 h, e o T1 foi 05/12, às
  01:04:28. A run de 04/12 parou esperando o T1. A contração entrou em 07/12, ~3 dias depois do T1. Nesse intervalo o app no ar
  continuou na `1.79.0` · `0d1bf94` (`/api/saude` às 13:32), e o banco continuou na expansão (ledger 213 em produção, 226 no
  ensaio).
- **O texto aplicado é o arquivo.** O md5 do texto colado foi medido NO BANCO antes de cada apply e deu `e90c862d…`, o mesmo do
  arquivo (LF, commit `04e7b816`). Depois do apply, as duas funções da `0230` têm o md5 de `prosrc` e o do comentário iguais ao
  esperado (`467107f3…`/`ec53e87c…` e `73a40e8a…`/`4ef18c0d…`).
- **O ensaio, primeiro (13:33–13:35).** O "antes" refeito saiu igual ao de 04/12. Depois do apply (ledger `20261207133508`):
  - 134 · 82;
  - as 116 fora da fase e as 62 policies intocadas;
  - o gatilho novo e o CHECK `membros_sem_cargo_dev` validado;
  - **0 linhas apagadas** (5 memberships, 5 vínculos, 0 pares: o ensaio não tem plataforma);
  - a visão `a12e3b48…` igual à de antes e as checagens iguais.
- **A simulação em produção (13:37:54).** O texto vem de `scripts/f69b/simulacao.mjs --alvo producao` (11 comandos da `0230` e a
  troca T2) e roda num `do` que termina sempre em `raise`. Dentro dele, depois dos comandos da `0230`:
  - membros 15 e vínculos 19;
  - 42 pares em 8 chaves;
  - o invariante zerado (nenhuma membership de plataforma, nenhum cargo dev);
  - as 13 checagens iguais;
  - a visão `5ef44fe0…` com as 14 posições iguais. **Divergência 0 para todas as contas**, as 2 da plataforma inclusive: elas
    seguem `dev`, com os conjuntos 1/1/1 e 6 unidades, e enxergam tudo `T`, sem membership.

  Depois do `raise`, o banco estava intacto (17 · 25 · 0, sem gatilho novo, a guarda antiga).
- **A contração em produção (13:39, ledger `20261207133916`).**
  - Catálogo: 134 · 82, e o TSV das funções `04eeaf32…` é o MESMO do ensaio (a paridade). As 116 fora da fase e as 62 policies
    estão intocadas, e o gatilho e o CHECK estão no lugar.
  - Linhas: membros **17 → 15** (sem nenhum `dev`), operador_filiais **25 → 19**, `backups_migration` **0 → 42 pares**, 8 chaves.
    `plataforma_admins` segue com 2 contas, nenhuma com membership. A WAP segue com 2 admins ativos. `eventos_admin` segue em 130:
    a contração não grava trilha (decisão 17).
  - A visão conta a conta: **`5ef44fe0…` = o antes**, as 14 posições iguais, `ileg` 0, divergência 0.
  - Os autores: 0 ilegível (§6).
  - As 13 checagens iguais, e o `notify pgrst` às 13:40:06.

# 8. O conferidor, o smoke, as 13 checagens, as sabotagens e a contagem final

- **O conferidor** (`scripts/formas/conferir.mts`, só contagens), sobre a expansão:
  - ensaio: 249 pontos · 88.226 linhas · 0 recusadas · com_erro 2 · reprovados 3, igual ao da F69 (os 2 erros são as duas RPCs de
    admin recusando a conta consulta do smoke com 42501);
  - produção: 273 pontos · 115.205 linhas · 0 recusadas · 0 com erro · 0 reprovados;
  - os arquivos: [`G-ensaio/conferidor-ensaio.json`](f69b-evidencias/G-ensaio/conferidor-ensaio.json) e
    [`G-producao/conferidor-producao.json`](f69b-evidencias/G-producao/conferidor-producao.json).
- **O smoke** (`scripts/smoke/smoke-prod.mjs`), produção:
  - com o banco novo e o app velho: 115 OK · 1 aviso · 0 falha;
  - depois do deploy: 115 OK · 1 aviso (`kits_modelos` vazio, "RLS não comprovada", o de sempre) · 0 falha, `/api/saude` 1.79.0 ·
    `0d1bf94` ([`smoke-pos-deploy.txt`](f69b-evidencias/G-producao/smoke-pos-deploy.txt));
  - depois da contração (07/12 13:40–13:45): 115 OK · 1 aviso (o mesmo `kits_modelos`) · 0 falha, `/api/saude` 1.79.0 · `0d1bf94`
    ([`G-contracao/smoke-pos-contracao.txt`](f69b-evidencias/G-contracao/smoke-pos-contracao.txt), a saída inteira).
- **As 13 checagens:** antes `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 56 · detentor_em_estado_sem_dono 1`,
  as outras 0; no ensaio, `operador_sem_filial 1`, as outras 0. Depois da expansão, iguais nos dois. Na simulação e depois da
  contração, iguais nos dois. **A Parte B** do `saude.yml`, disparada à mão às 13:41 de 07/12 (run `47869500646`): deriva com 0
  pendente, a mais nova no ledger é a `0230`, e o veredito foi VERMELHO com 2 achados, os de dados do #84 (`backup_orfao` 10 → 12 e
  `detentor_em_estado_sem_dono` 0 → 1 contra a linha de base). A execução agendada de 06/12, antes do apply, tinha 3: esses 2 e a
  `0230` pendente. Nenhum número subiu e nenhum achado é novo
  ([`G-contracao/parte-b-pos-contracao.txt`](f69b-evidencias/G-contracao/parte-b-pos-contracao.txt)).
- **Os advisors:** antes, segurança igual nos dois (WARN de authenticated 49). Depois da expansão, segurança e desempenho iguais
  nos dois. A paridade ensaio × produção: o TSV inteiro das funções de `public` `36765a90…` nos dois. Depois da contração, em
  produção, segurança `rls_enabled_no_policy` 8 · anon 2 · authenticated 49 · senha vazada 1 e desempenho 38 · 1 · 6 · 1, **iguais**
  (a função nova não é executável por ninguém: ACL `{postgres}`). No ensaio, pelo catálogo: definer executável por `authenticated` 49 e
  por `anon` 2. A paridade depois da contração: o TSV `04eeaf32…` nos dois.
- **As sabotagens A–J**, com a saída real: [`f69b-evidencias/sabotagens/`](f69b-evidencias/sabotagens/README.md). A–H pelo
  injetor (todas DETECTADAS, cada uma pelo cenário nomeado); I numa cópia do `supabase/` fora do repositório (`f69b_rollback`
  vermelho em rb4) — **mais fraca que a da ordem**: só o `created_at` da membership restaurada vem do literal, o resto da linha
  ainda lê o backup; o detector é o mesmo; J os 13 roteiros de rollback verdes, salvo as falhas de ambiente da mesa.
- **A contagem final:** testes 298 arquivos · 9.509 casos; injetor 225 (era 217), quarentena 2; roteiros e asserções do CI 73 ·
  1.612.

---

# 9. A revisão adversarial da execução

Quatro frentes (app, banco, contração, provas) sobre o SHA do injetor. Achado a achado na ata. **Corrigidos:** app-1 (o seed),
app-2 (a ordem das frases), app-4/app-5 (as guardas puras = `0228`; `MSG_SO_DEV_GERE_DEV` fora), app-6 (a Ajuda), app-7 (os
documentos citados existem no SHA congelado), banco-1/provas-6 (P3k–P3q), contracao-3 (a ordem do rollback executável),
contracao-5 (a nota da retenção), provas-4 (as sabotagens com saída), provas-5 (a P11d e a mutação 225), provas-8 (a camada 2
da trava), provas-9/10/11/13.

**Não corrigidos nesta ordem**, com o porquê:
- **banco-2** — a primeira empresa nova nasce sem admin próprio: é a F73 (o piloto), fora do escopo.
- **banco-3** — write-skew: duas sessões que rebaixam, ao mesmo tempo, os dois últimos admins de uma empresa podem passar as
  duas (cada uma vê o outro admin). Pré-existente (a trava da F22 tem a mesma forma); fechar pede trava por empresa nas três
  RPCs, fora do escopo. Backlog.
- **banco-4** — o risco de deadlock entre os dois gatilhos da `0230` com a trava advisory em ordens diferentes: os dois pegam a
  MESMA chave `(hashtext('plataforma_membership'), hashtext(profile_id))` antes de olhar a outra tabela, então a ordem é a mesma
  por conta; o residual é só o de duas contas na mesma transação. Registrado.
- **banco-5/app-3** — apagar um admin INATIVO não passa pela trava (ele não é "admin ativo"): o comportamento de antes, mantido.
- **contracao-1** — a prova do rollback é circular (o roteiro planta o que restaura); a sabotagem I compensa em parte.
- **contracao-6, provas-7, provas-12** — notas de redação e de cobertura sem efeito no comportamento; a ata as lista.

---

# 10. Os 23 critérios, autoverificados

| # | Critério | Estado |
|---|---|---|
| 1 | lint, test, typecheck, build, contraste, verificar:actions; o CI | ✅ na mesa (12:20–12:28: 9.509 testes, lint, typecheck, build, contraste, `verificar:actions` VERDE) · o CI verde em `6fc1363d` (`verificar` + `banco-sem-docker`) e no push da `main` (`0d1bf942`) |
| 2 | o PLAN anterior ao primeiro commit de código | ✅ o PLAN em `db778a10`/`cadc73f1`; o primeiro commit de código é `aa91573a` (as travas vermelhas) |
| 3 | o "antes" nos dois bancos | ✅ [`antes/antes-04-12.txt`](f69b-evidencias/antes/antes-04-12.txt) (10:41–10:44), refeito logo antes da expansão (ensaio 12:33–12:35, produção 12:48: iguais) e antes da contração (07/12: ensaio 13:33, produção 13:36 — iguais aos de 04/12) |
| 4 | as migrations a partir da `0224`, classe, rollback, `db:lock`, as recriações autorizadas | ✅ 6 ADITIVA + 1 DESTRUTIVA, 0 problemas no classificador; o lock no mesmo commit de cada uma |
| 5 | a plataforma sem membership nos dois bancos | ✅ produção: as 2 contas de `plataforma_admins` com 0 membership e 0 vínculo, o CHECK `membros_sem_cargo_dev` validado, os dois gatilhos no lugar · ensaio: 0 plataforma, o CHECK e os gatilhos no lugar ([`G-contracao/`](f69b-evidencias/G-contracao/contracao-07-12.txt)) |
| 6 | o que a plataforma vê | ✅ no CI/mesa (P2/P3, duas empresas) · a fixture sem membership no ensaio lê os totais do dono · produção depois da expansão: as 2 contas da plataforma com tudo `T` · depois da contração, sem membership: `dev`, 1/1/1, 6 unidades, tudo `T` (a mesma posição da visão) |
| 7 | o nome da plataforma | ✅ no CI/mesa (P4) · produção depois da expansão: `ileg` 0 em todas as contas, autores `ilegivel_com_a_regra_nova` 0 · depois da contração: `ileg` 0, `ilegivel_com_a_regra_nova` 0 |
| 8 | a trava do último admin | ✅ as três camadas (`ultimo-admin-tres-camadas.test.ts`), P5a–P5d, P11d, `cargo_dev` 5d/7f; a WAP com 2 admins ativos |
| 9 | o cargo dev | ✅ a tela, o convite e a edição (`cargos-concediveis.test.ts`, fotos); as RPCs (P6, P7); o cargo de navegação da plataforma `'dev'` (`acesso-cargo.test.ts`) |
| 10 | a legada | ✅ `legada-no-sql.test.ts`, `definer_sem_tenant.sql` 4c · nos dois bancos nenhuma função de `public` chama `empresa_legada()` (só o comentário do literal, decisão 7); a conta do smoke lê o resumo (smoke 0 falha, conferidor 0 recusadas) |
| 11 | nada mudou para a WAP | ✅ depois da expansão e depois da contração: a visão conta a conta igual nos dois bancos, 0 autor ilegível, as checagens iguais; a lista de usuários = a de antes menos as 2 (n 12, `3de1f4ec…`) |
| 12 | a simulação | ✅ 07/12 13:37:54, produção: divergência 0 para as 14 contas, 15 · 19 · 42 pares · 8 chaves, o invariante zerado, as checagens iguais; o banco intacto depois do `raise` |
| 13 | advisors e paridade | ✅ depois da expansão: advisors iguais nos dois; o TSV das funções `36765a90…` nos dois · depois da contração: advisors iguais, o TSV `04eeaf32…` nos dois |
| 14 | o rollback | ✅ em DUAS partes (decisão 16), ensaiado na mesa e no CI: `f69b_rollback.sql` 15 asserções e os 12 `f6*_rollback.sql` verdes |
| 15 | o injetor | ✅ decisão 15 na ata; 225, quarentena 2 de 227 (< ⅓); no CI 225/225 detectadas pelo cenário nomeado |
| 16 | `database.ts` e `db:types:diff` | ✅ 2 linhas, só a assinatura da fase; o gate de deriva verde no CI |
| 17 | a tela | ✅ só o seletor de cargo e a linha do suporte; fotos fictícias antes/depois em [`F-tela/`](f69b-evidencias/F-tela/) |
| 18 | os documentos | ✅ o PLAN, a ata, o ADR-002 §23, a MATRIZ, o RUNBOOK, os aninhados, a ajuda, os índices, a ficha F69B |
| 19 | nenhuma dependência; os intocáveis | ✅ `package-lock.json`, `.github/workflows/**`, o `CLAUDE.md` da raiz e a porta pública fora do diff; `plataforma_admins` (2) e as 15 memberships que não são da plataforma intocadas, conferido depois da contração |
| 20 | a versão e a tag | ✅ `1.79.0`, CHANGELOG e registry · a tag anotada `v1.79.0` no merge do PR de documentação, publicada |
| 21 | as sabotagens com saída real | ✅ [`sabotagens/`](f69b-evidencias/sabotagens/README.md) (a I mais fraca, declarada) |
| 22 | nenhum dado real | ✅ até aqui: só contagem, cargo, nome e texto de esquema e hash; a única conta nomeada é a fixture fictícia; ninguém abriu o `.env.local` |
| 23 | este relatório no padrão | ✅ o roteiro no topo, a tabela de tempo, o estado de repouso e o "NÃO prova" |

---

# 11. A tabela de tempo (04/12/2026, horário de Brasília)

| passo | quando |
|---|---|
| a F69 fechada remedida (o fato 1) | 10:25 |
| o rebase da branch na `main` (`04f6cd8d`) | 10:26 |
| o "antes" nos dois bancos; o md5 esperado | 10:41 – 10:45 |
| as Frentes B a E (as travas vermelhas, as 7 migrations, os roteiros, o app) — workflow | 10:40 – 11:08 (commits 11:07–11:08) |
| a Frente F (as fotos fictícias) | – 11:16 |
| o injetor (as mutações da fase) | – 11:34 |
| a revisão adversarial da execução (4 frentes) | 11:10 – 11:52 |
| as correções da revisão (app, a ordem do rollback, as provas SQL e as sabotagens em paralelo) | 11:55 – 12:19 |
| os documentos e a versão | 12:20 |
| a suíte completa (1ª e única vez sobre o código congelado) · lint · build · typecheck · contraste · actions | 12:20 – 12:28 |
| o push, o PR #110 (rascunho), o CI sobre `2856c0a5` (vermelho: a constante L4, medida lá) | 12:25 – 12:28 |
| a constante L4 (`5828c87a`, o SHA de código congelado), os docs (`6fc1363d`), o CI verde | 12:29 – 12:40 |
| o ensaio: o "antes" refeito, a expansão (6 applies), a prova viva, a fixture, o conferidor, os advisors | 12:33 – 12:48 |
| produção: o "antes" refeito, a expansão (6 applies), a visão, os autores, o smoke, os advisors, a paridade, o conferidor | 12:48 – 13:02 |
| o merge do PR #110 (`0d1bf942`) e o deploy pronto (T0 da janela) | 13:03 – 13:04:28 |
| `/api/saude`, o smoke pós-deploy, a régua da lista | 13:06 – 13:10 (a régua regravada às 13:20) |
| a régua de custo: o desvio notado, o depois em produção, a mesa antes × depois | 13:07 – 13:16 |
| a ata (h) e este relatório com o que já se sabe; o commit na `f69b-pos-deploy` | 13:16 – 13:25 |
| a janela de 12 h (o T1 da Skew Protection) | 05/12 01:04:28 |
| **07/12** — a F69B retomada pela sessão da F70, a pedido do Johnny; o estado remedido (`/api/saude`, o ledger, a branch) | 13:28 – 13:32 |
| o ensaio: o "antes" refeito, o md5 do texto colado, a contração (0 linhas), o depois, a visão, o `notify` | 13:33 – 13:35 |
| produção: o "antes" refeito (catálogo, identidades, checagens, autores, a visão) | 13:36 |
| produção: a simulação (divergência 0) e a conferência de que nada ficou | 13:37 – 13:38 |
| produção: a contração, o catálogo, a visão, os autores, o `notify` | 13:39 – 13:40 |
| a régua da lista; os advisors; o smoke (em segundo plano) | 13:40 – 13:45:48 |
| a Parte B (run `47869500646`) | 13:41 – 13:43 |
| este relatório, a ata, a ficha, o PR de documentação, o merge, a tag | 13:43 – 13:46 (o commit); o merge e a tag logo depois do CI verde do PR |

A suíte completa rodou **1** vez, sobre o código congelado de 04/12; o fecho de 07/12 só mexeu em `docs/**`. O CI rodou 3 vezes até o
deploy (duas no PR #110 e uma no push da `main`); o fecho acrescenta o CI do PR de documentação e o do push da `main` do merge dele.

---

# 12. O estado de repouso — se o projeto parar aqui por dois meses

Depois da contração (07/12): a plataforma fora de `membros` (o CHECK e os dois gatilhos impedem a volta); a
WAP com os 2 admins dela; ninguém mais concede dev (só migration, Anexo F69B); os 42 pares em `backups_migration` por no mínimo
90 dias; nada agendado por esta fase.

# 13. O que este relatório NÃO prova

- Que o Johnny usou o app logado como plataforma depois da contração: a prova foi pela visão conta a conta, com as claims; o
  login real é a conferência dele (§1.1).
- Que uma segunda empresa real funciona: provado no CI e na mesa, com fixtures (A e B fictícias).
- Que o p50 em produção ficou dentro da régua da decisão 2: sem o "antes" vivo (o desvio no topo), só a forma foi provada em
  produção; o p50 foi medido antes × depois na mesa e ESTIMADO para produção, na fronteira do limite no F0 de ativos. Que o custo
  continua baixo com o dobro do dado também é inferência: o acréscimo é fixo por consulta (InitPlan único), não medido com o dobro.
- Nada sobre os dados do #84.
- Que a sabotagem I cobre um rollback 100% por literal: a versão rodada troca só o `created_at` (o README diz).
- Que o write-skew da trava do último admin (banco-3) não acontece: não foi fechado nesta ordem.

# 14. Pendências e backlog nomeado

- **F70**: a plataforma na tela (onde ela se vê, a escolha de empresa, a lista das contas de plataforma); o Consolidado de quem vê
  mais de uma empresa; os leitores de filiais sem `empresa_id`.
- **F71**: as frases do `CLAUDE.md` da raiz (a hierarquia de cargos, "Só o dev:", `e_dev()`, o visualizador, os domínios).
- **F72**: o piso com o ramo da plataforma.
- **F73**: a primeira empresa nova com admin próprio (banco-2); o resumo de integridade por empresa.
- **O diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4).
- **Desta fase:** o write-skew da trava do último admin (banco-3); apagar admin inativo (banco-5/app-3); revogar o DML do
  `service_role` em `plataforma_admins`; o código morto do `'dev'` em `apagar_usuario`, `definir_papel_usuario` e
  `definir_status_usuario`; a sabotagem I completa.
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; a corrida do ban entre duas empresas (F70);
  `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B;
  `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a paginação keyset; o WARN
  `multiple_permissive_policies` de `pendencias_item`; a retenção dos backups antigos; a fila da montagem pela porta.
