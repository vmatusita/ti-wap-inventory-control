# F69B — A plataforma fora de `membros`

Ordem de serviço da fase **F69B** do `PLANO-MULTIEMPRESA.md` (§7). É a segunda das duas em que a decisão 01/12-3 do
Johnny dividiu a ficha F69 original:
- **F69** (no ar desde 01/12, v1.78.0): a identidade por empresa. Domínios no banco, o convite cria o vínculo, a conta
  compartilhada, `queries/admin.ts` escopado, a leitura de perfis por colega;
- **F69B** (esta): as duas contas dev do Johnny saem de `membros` e passam a ser só a **plataforma**.

Hoje a plataforma é "membro dev da WAP". É por ser membro que ela passa nas policies: o piso `papel_atual()` lê `membros`,
as quatro funções de conjunto leem `membros`, `perfis_de_colegas()` lê `membros`, e `e_plataforma()` exige membership
ativa na empresa legada. Se a membership sair sem mais nada, o Johnny fica trancado fora do próprio sistema: a conta do
dia a dia dele fez 872 das 4.038 movimentações da WAP (fato 5). E o nome dele sumiria do histórico, porque a leitura de
perfis é só entre colegas desde a F69.

Esta fase entrega:
- **a plataforma como lugar próprio**: `e_plataforma()` decide só por `plataforma_admins` e perfil vivo, sem `membros` e
  sem a empresa legada. Uma conta de plataforma não é membro de empresa nenhuma, e o banco recusa criar essa membership;
- **o que a plataforma vê e faz** (decisão 01/12-4): tudo, em toda empresa, como dev. O piso, as quatro funções de
  conjunto e `perfis_de_colegas()` ganham o ramo da plataforma. O dia a dia do Johnny na WAP fica igual;
- **o nome da plataforma no histórico** (decisão 01/12-6): os perfis da plataforma são legíveis por todo membro ativo;
- **a trava do último administrador** (decisão 01/12-5): a plataforma não conta. Conta só o admin da empresa, e o cargo
  dev deixa de existir dentro de `membros` (ser dev é ser plataforma, concedido só por migration);
- **as funções de observabilidade sem a empresa legada**: a plataforma lê o sistema, não uma empresa;
- **a contração**: as 2 memberships e os 6 vínculos de filial das contas dev vão para `backups_migration` e saem, depois
  de provado, numa transação desfeita em produção, que a plataforma enxerga o mesmo sem eles;
- **a ficha F69B reescrita** e as notas para F70 a F73.

Três condições não se negociam:
- **O Johnny não fica trancado fora.** Antes de apagar qualquer membership em produção, a contração é simulada numa
  transação que termina em ROLLBACK, e a visão das duas contas da plataforma, tabela a tabela, sai igual à de hoje. O
  rollback que devolve as memberships está ensaiado no CI antes do apply.
- **Nada muda para quem opera a WAP.** As outras 12 contas vivas enxergam exatamente o mesmo, conta a conta. O nome de
  todo autor continua legível. A lista de usuários da WAP é a de hoje menos as 2 linhas da plataforma. O smoke, o
  conferidor e as 13 checagens ficam iguais, com os números do #84 travados.
- **Nenhuma escrita de identidade em produção além das migrations** e da simulação desfeita. O agente não convida, não
  desativa, não gera link, não cria conta nem senha.

**As decisões do Johnny.**

De 01/12/2026, na conversa que gerou esta ordem (a tarde, depois da F69 no ar):
4. **(01/12-4) A plataforma faz tudo, em toda empresa.** As duas contas saem de `membros`, e a plataforma lê e escreve como
   dev em qualquer empresa (o que `papel_na_empresa` já responde desde a F67). O dia a dia dele na WAP fica igual, e as
   duas contas somem da lista Administração › Usuários da WAP. A alternativa descartada: a conta do dia a dia continuar
   membro da WAP como admin (perdendo o cargo dev) e só a outra virar plataforma.
5. **(01/12-5) A plataforma não conta na trava do último administrador.** Cada empresa precisa manter pelo menos um admin
   próprio. A WAP tem 2 admins ativos hoje (fato 3). A alternativa descartada: a plataforma valer como administrador em
   toda empresa, o que deixaria uma empresa sem admin próprio.
6. **(01/12-6) O nome da plataforma é legível por todo membro ativo.** Os perfis de `plataforma_admins` entram no conjunto
   de leitura de qualquer membro ativo de qualquer empresa. A alternativa descartada: só nas empresas em que a plataforma
   é autora de alguma linha (mais restrito e mais caro no banco).

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(01/12-1, 01/12-2, 01/12-3)** a F69: o convite sem link para conta de outra empresa; o ban só sem vínculo ativo; a
  divisão F69/F69B;
- **(13/11-1) "dev sou só eu"**: o cargo dev é só do Johnny. Por isso ele sai de `membros` e vira a plataforma;
- **(13/11-2) expandir e contrair, zero janela**: aqui a expansão (as funções com o ramo da plataforma) entra antes do
  deploy, e a contração (as memberships e os vínculos fora) só depois;
- **(13/11-3) o #84 travado**: os números das 13 checagens são remedidos no começo e não podem subir;
- **decisão 6 do plano**: uma conta, vários vínculos (`membros` com cargo POR EMPRESA);
- **F55**: a conta do smoke (cargo consulta) lê o resumo de integridade;
- **F63**: `backups_migration` e o classificador de classe para toda migration que apaga linha;
- **F67, a regra da empresa**: a da OPERAÇÃO (`empresaDaOperacao()`) até a F70; a trilha com a empresa ALVO;
- **(16/11-4)** o seed com duas empresas fica no backlog: a prova de duas empresas é de fixture no CI.

---

## Estado de partida: os 15 fatos medidos (01/12/2026, ~13:40)

Os de banco foram medidos pelo conector do claude.ai, só contagem e catálogo. Nesse horário a F69 estava no ar com a
expansão aplicada e a contração (`0223`) esperando a janela de 12 h da Skew Protection, que fecha às 23:50 de 01/12.
Esta fase só começa com a F69 FECHADA (fato 1).

1. **A partida.** `main` em `d4e8f8f1` (merge do PR #108), `package.json` em `1.78.0`. **A F69 ainda não fechou** às 13:40:
   faltavam a contração `0223` nos dois bancos (depois das 23:50), a Parte B do `saude.yml`, o PR de documentação e a tag
   `v1.78.0`. A sessão da F69 estava na branch `f69-pos-deploy` com documentos sem commit. A primeira migration desta fase
   é a **`0224`** e a versão é **`1.79.0`**. Se a F69 não tiver fechado quando esta ordem rodar, é bloqueio (ver
   "Bloqueios").
2. **Os bancos.** Produção (`pbtjcalbmepmrqzprusb`) e ensaio (`sgmvldiizsrjbxzzpmhh`) `ACTIVE_HEALTHY` às 13:40.
3. **Produção, as identidades.** 1 empresa · 17 perfis, 3 arquivados · 14 contas no Auth · 17 memberships, uma por perfil ·
   por cargo: dev 2, admin 2 ativos (+1 inativo), operador 5 (+2 inativos), consulta 5 · `plataforma_admins` 2, as mesmas
   duas contas dev (nenhuma dev fora da plataforma) · 25 vínculos de filial, **6 deles das duas memberships dev**.
4. **As duas contas da plataforma.** Uma fez login hoje; a outra **nunca fez login**. No ensaio, `plataforma_admins` tem 0
   linhas e não há membership dev: toda prova de plataforma no ensaio é com fixture, dentro de transação desfeita.
5. **A autoria da plataforma, em produção** (só contagem). movimentações 872 de 4.038 · `eventos_admin` 105 de 128 ·
   lançamentos de item 36 de 519 · termos 14 · `import_logs` 11 de 12 · relatórios gerados 10 de 15 · `senhas_acesso` 6 de 6
   · anotações 5 de 68 · colaboradores 3 de 145 · itens, kits e pendências 0. São 16 FKs de `public` para `profiles(id)`; a
   F69 mediu 0 autor fora da empresa da linha (`docs/f69-evidencias/antes/autores-legiveis.txt`) porque a plataforma ainda
   era membro. Fora de `membros`, os autores da plataforma passam a ser "fora": é o que a decisão 01/12-6 resolve.
6. **As funções com `empresa_legada()` no corpo** (9 às 13:40; 8 depois da `0223`, que tira a do `handle_new_user`):
   - `e_plataforma()`: exige membership ativa na legada;
   - `existe_outro_admin_ativo(uuid, uuid)`: `coalesce(p_escopo, empresa_legada())`, e conta `dev` e `admin`;
   - `dev_checagens_integridade()` e `ultima_migracao_aplicada()`: `e_dev_na(empresa_legada())`;
   - `checagens_integridade_resumo()` e `ledger_de_migracoes()`: `papel_na_empresa(empresa_legada()) is null` → recusa;
   - `checagens_integridade_nucleo()`: a checagem `operador_sem_filial` só olha a legada;
   - `empresas_com_modelo_de_termo()`: decisão 7 do plano, **permanente** até os termos voltarem.
7. **Quem cita a plataforma.** `e_plataforma()` é citada por 7 funções: `papel_na_empresa`, `apagar_usuario`,
   `encerrar_sessoes_usuario`, `registrar_limpeza_termos_sem_linha`, `vincular_conta`, `conta_por_email`,
   `conferir_troca_de_email`. `plataforma_admins` é lida por `e_plataforma`, `vincular_conta` (que hoje deixa só a
   plataforma vincular uma conta de plataforma) e `conta_por_email` (que devolve `alvo_plataforma`).
8. **Quem cita `membros` e o cargo dev.** 26 funções de `public` citam `membros` e 19 citam `'dev'` (o censo completo vai no
   plano). Os gatilhos: `membros_guarda_dev` (em `membros`), `profiles_guarda_dev` (em `profiles`) e
   `trg_on_auth_user_created` (em `auth.users`). `operador_filiais_deriva_membership()` amarra o vínculo à membership.
9. **Por onde a plataforma passa nas policies hoje** (62 policies em `public` + `storage`):
   - o piso `papel_atual()` em 19; `e_admin()` (que é `papel_atual() in ('admin','dev')`) em 24; `pode_escrever()` (idem,
     com operador) em 4;
   - as funções de conjunto: `empresas_de_admin` em 24, `empresas_do_membro` em 19, `empresas_de_escrita` em 12,
     `unidades_de_escrita` em 6; `perfis_de_colegas` em 1 (`profiles`); `e_admin_na` e `e_dev_na` em 1 cada.

   Todas leem `membros`. Nenhuma tem ramo de plataforma: ela passa por ser membro dev da WAP.
10. **`perfis_de_colegas()`** (`0221`): `select distinct profile_id from membros where empresa_id in (select
    empresas_do_membro())`. Sem membership, a plataforma não lê nome nenhum e ninguém lê o nome dela.
11. **A trava do último administrador, em três camadas que contam o MESMO conjunto**: `existe_outro_admin_ativo` no banco,
    `eAdminAtivo` em `src/lib/validators/admin.ts` e `idsDeAdminsAtivos` em `src/lib/queries/admin.ts` (`.in('papel',
    ['admin','dev'])`, com o comentário "a forma muda na F69B"). Hoje as contas dev contam (12/11-3).
12. **O cargo dev no app.** `PAPEIS = ['dev','admin','operador','consulta']` (`src/lib/auth/papeis.ts`) é ao mesmo tempo o
    cargo de navegação e a lista oferecida em `components/admin/usuarios/cargo-e-filiais.tsx`. `exigirDev` (`acesso.ts`)
    lê `papel_na_empresa`, que já responde `'dev'` para a plataforma. `convite.ts` recusa pedir dev sem ser dev. A paleta de
    comandos cita `'dev'`. `scripts/seed.ts` e `scripts/smoke/persona.ts` criam as personas.
13. **As contagens no fim da F69** (antes do PR de documentação): 292 arquivos de teste · 9.376 casos; 71 roteiros · 1.509
    asserções; injetor 217/217, quarentena 2; 133 funções em `public`, 81 `security definer`, 2 executáveis por `anon`.
    MATRIZ até o R-ACC-178; `ADR-002` até o §22; `RUNBOOK-BANCO.md` até o Anexo F69. Remeça tudo depois do fecho da F69.
14. **A régua da lista de usuários da F69** (produção): n 14, md5 `bfa107a9…`, com o instrumento
    `scripts/f69/regua-pagina-usuarios.mts` e o par SQL (4t)/(7t). Depois desta fase, a lista da WAP perde exatamente as 2
    linhas da plataforma.
15. **Pendências do Johnny, fora desta fase.** O cadastro público ligado nos dois projetos (`disable_signup: false`, medido
    pela F69); as senhas dos gestores (as 5 ativas são do formato antigo e não abrem a porta); `VIEW_SESSION_SECRET` na
    Vercel; a issue #103; a issue #84; a persona `seed.admin` desativada no ensaio.

---

## As frentes, e por que nesta ordem

O censo vem primeiro, porque o risco desta fase é de trancar alguém (o Johnny) fora, e só a visão conta a conta, medida
antes, mostra isso. As travas nascem vermelhas antes do código (regra 4). O banco vem em duas metades: a expansão faz
todas as funções reconhecerem a plataforma sem depender de membership, enquanto a membership ainda existe (os resultados
saem iguais e dá para provar); o deploy troca o app; a contração tira as memberships só depois de simulada em produção
numa transação desfeita. Os documentos fecham com o código congelado.

---

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F69B do `docs/PLANO-MULTIEMPRESA.md` (§7): as duas contas dev do Johnny saem de `membros` e passam a ser
só a plataforma. Ao terminar:
- `e_plataforma()` decide só por `plataforma_admins` e perfil vivo, sem `membros` e sem a empresa legada; o banco recusa
  membership para conta de plataforma, e o cargo dev não existe mais dentro de `membros`;
- a plataforma lê e escreve como dev em toda empresa (decisão 01/12-4): o piso `papel_atual()`, as quatro funções de
  conjunto e `perfis_de_colegas()` têm o ramo da plataforma; o dia a dia do Johnny na WAP é o mesmo;
- os perfis da plataforma são legíveis por todo membro ativo (01/12-6): o nome de todo autor continua legível;
- a trava do último administrador conta só o admin da empresa (01/12-5), igual nas três camadas, sem o default legado;
- as sete funções que ainda citam `empresa_legada()` sem ser permanentes não a citam mais; sobra só
  `empresas_com_modelo_de_termo`;
- as 2 memberships e os 6 vínculos de filial das contas dev estão em `backups_migration` e fora das tabelas, nos dois
  bancos, com a contração simulada antes em produção numa transação desfeita;
- provado conta a conta: as 2 contas da plataforma enxergam o mesmo de antes; as 12 outras contas vivas, idem; a lista de
  usuários da WAP é a de antes menos as 2 linhas da plataforma; o smoke, o conferidor e as 13 checagens ficam iguais (o
  #84 travado);
- a ficha F69B reescrita, e as notas para F70 a F73.

Uma run, um PR de código e um PR de documentação com a tag. Versão `1.79.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §1, §3 e §4, as 10 regras comuns (em especial a 2, estado de repouso; a 4, trava antes da correção; a 8, migration
    nunca se edita; a 10, a ORDEM de rollback);
  - a ficha **F69B** inteira no §7. Ela é a fonte da verdade do objetivo, exceto onde esta ordem declara divergência
    medida e onde as decisões 01/12-4, 01/12-5 e 01/12-6 do Johnny fecham o que ela deixou em aberto;
  - a ficha **F69** reescrita e as fichas **F70**, **F71**, **F72** e **F73**, para saber o que NÃO antecipar.
- `docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`: o cabeçalho, com os **15 fatos medidos** e as decisões do
  Johnny. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md`, e os aninhados `supabase/CLAUDE.md`, `scripts/db/CLAUDE.md` e `src/lib/auth/CLAUDE.md`. As
  regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- **Os moldes:**
  - a **F69** (`docs/PLAN-F69.md`, `docs/RELATORIO-F69.md`, `docs/f69-evidencias/`): o conta a conta da leitura de perfis,
    a régua da lista de usuários, os autores legíveis, `identidade_por_empresa.sql`, a contração depois do deploy;
  - a **F62** (`membros`, `plataforma_admins`, a cópia de volta no rollback) e a **F67** (`papel_na_empresa`, `e_dev_na`,
    as RPCs de conta por empresa, a regra "conta de outra empresa, só a plataforma");
  - a **F66** (a prova em produção "conta a conta", com as claims de um usuário numa transação, saindo só contagem) e a
    **F59** (a doutrina do predicado; `medir-rls.mjs`);
  - a **F63** (`backups_migration` e o classificador de classe), para a contração.

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F67, F67C e F69), o `ADR-002`
  (§13 a §22), o `ADR-003` e a `docs/MATRIZ-REGRAS.md` (R-ACC-130 a R-ACC-178).
- O código, nesta ordem:
  - as migrations `0152`–`0158` (a raiz, `membros`, `plataforma_admins`, as funções de conjunto, o cargo em `membros`),
    `0185`, `0188`, `0189`, `0218`–`0223`, e as que definem as sete funções do fato 6 (ache pelo `corpo-vigente.mjs`);
  - `src/lib/auth/{papeis,acesso,convite,conta-compartilhada,empresa-legada}.ts` e os testes deles,
    `empresa-legada-catraca.test.ts`;
  - `src/lib/queries/admin.ts`, `src/lib/validators/admin.ts`, `src/lib/actions/{admin,dev}.ts`,
    `src/components/admin/usuarios/**`, `src/components/layout/paleta-comandos.tsx`, as páginas de `admin/` e `dev/`;
  - os roteiros `supabase/tests/{cargo_dev,cargo_por_empresa,identidade_por_empresa,isolamento_tenant,catalogo_policies,
    catalogo_secdef,seguranca_catalogo,integridade_alarme,ledger_de_migracoes,_asserts}.sql`, `supabase/ci/bootstrap-*.sql`,
    os `f6*_rollback.sql`;
  - `scripts/seed.ts`, `scripts/smoke/{persona,smoke-prod}.mjs`/`.ts`, `scripts/f69/`, `scripts/formas/conferir.mts`,
    `scripts/perf/medir-rls.mjs`, `scripts/db/{classificar-migration,mutacoes,run-mutation-tests,corpo-vigente,
    diff-tipos}.mjs` e `.github/workflows/{ci,saude}.yml` (só leitura).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 15 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a F69 fechou? A `0223` está nos dois bancos, o PR de documentação da F69 está mergeado e a tag `v1.78.0`
  publicada? A primeira migration desta fase é a `0224`, e a versão é `1.79.0`;
- **fatos 3 e 4**: as identidades, nos dois bancos, só contagem. Viram a linha de comparação do fim;
- **fato 5**: a autoria da plataforma, por FK, só contagem;
- **fatos 6 a 9**: o censo completo de quem cita `empresa_legada()`, `e_plataforma()`, `plataforma_admins`, `membros`,
  `'dev'`, `papel_atual()`, `e_admin()`, `pode_escrever()` e as funções de conjunto, em funções E policies, inclusive o
  que este cabeçalho não listou;
- **as 13 checagens**, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos. O CI é
  a autoridade.
- `node scripts/perf/medir-rls.mjs` para as formas do predicado com o ramo da plataforma (no ensaio, depois em produção,
  só leitura).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f69b-evidencias/…`;
  - a régua da lista de usuários, com o instrumento da F69 (`scripts/f69/regua-pagina-usuarios.mts`) ou o sucessor dele;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs` e
  `generate_typescript_types`.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair`
nem `db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F69B.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 15 fatos remedidos**, com cada divergência contra a ficha anotada, e a confirmação de que a F69 fechou.
- **A tabela-verdade das FUNÇÕES**, sem linha sem destino: cada função de `public` que cita `membros`, `'dev'`,
  `papel_atual()`, `e_plataforma()`, `plataforma_admins` ou `empresa_legada()`, com o que ela responde hoje para a
  plataforma, o que responde depois, e a prova. As que não mudam também entram, com o porquê.
- **A tabela-verdade das POLICIES**: as 62, agrupadas pela função que decide (fato 9), com o que a plataforma passa a ver
  em cada uma e o que os outros passam a ver (só a leitura de perfis muda para eles: o nome da plataforma).
- **A tabela-verdade do APP**: cada ponto que conta com a plataforma ser membro (o cargo de navegação, a lista de
  usuários, a trava do último administrador nas três camadas, os cargos oferecidos na tela, o convite, a paleta, as
  personas, o seed), com o que muda.
- **A tabela-verdade das TRAVAS**: o que cada trava tocada exige hoje e depois, com a contagem.
- **O desenho**, com as decisões 1 a 20 de "Autonomia" tomadas por escrito.
- **A ordem das migrations** (a expansão antes do deploy; a contração depois) e **a ordem de rollback** (o inverso do
  apply; o `F69B-desfaz.sql` ANTES do `F69-desfaz.sql`), também no rodapé de cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f69b-evidencias/antes/`:
  - as identidades dos fatos 3 e 4 e a autoria do fato 5 (só contagem);
  - o md5 de `qual`/`with_check` de TODAS as policies e do `prosrc` de TODAS as funções de `public`, com assinatura;
  - **a visão conta a conta** (o molde F66, decisão 8): para cada uma das contas vivas (as 2 da plataforma inclusive) e,
    em cada tabela com policy de SELECT, quantas linhas ela enxerga; mais o que `papel_atual()`, as quatro funções de
    conjunto, `perfis_de_colegas()`, `e_plataforma()` e `papel_na_empresa(<a WAP>)` respondem para ela. Só contagens e
    os cargos, sem id;
  - **os autores legíveis** (o instrumento da F69, `docs/f69-evidencias/instrumentos.sql` (5)), por FK, para quem lê a
    linha;
  - **a régua da lista de usuários** (fato 14), pelo instrumento da F69;
  - as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados por nível e nome.

  Só contagem, nome de objeto de esquema, texto de esquema, configuração e hash.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f69b-evidencias/B-travas/`. Fica vermelha no
PR em rascunho e verde no commit seguinte (o molde das F64 a F69).
- **Um roteiro novo da plataforma sem membership** (`supabase/tests/plataforma_sem_membership.sql`, ou o nome que você
  escrever): com duas empresas fictícias e uma conta de plataforma SEM membership, a plataforma lê e escreve nas duas
  (cada família de policy do fato 9, por amostra de tabela), é dev nas duas (`papel_na_empresa`, `e_dev_na`,
  `pode_escrever_unidade`), lê todos os perfis; um membro de A lê o nome da plataforma e não lê perfis de B; a plataforma
  não conta na trava do último administrador; uma membership para a conta da plataforma é recusada; pedir o cargo dev é
  recusado. Hoje reprova.
- **A catraca da legada no SQL**: um teste de mesa (sobre o corpo vigente de cada função, pelo `corpo-vigente.mjs`) e uma
  asserção de catálogo no CI de que nenhuma função de `public` cita `empresa_legada()` fora da lista permanente (hoje:
  `empresas_com_modelo_de_termo`, e a própria `empresa_legada`). Hoje reprova (sete nomes, fato 6).
- **A trava das três camadas** (mesa): `existe_outro_admin_ativo`, `eAdminAtivo` e `idsDeAdminsAtivos` contam o mesmo
  conjunto, e esse conjunto não tem `'dev'` nem a plataforma. Hoje reprova (as três contam dev).
- **A trava dos cargos concedíveis** (mesa): a lista que a tela oferece e o que o convite e a edição aceitam não têm
  `'dev'`; o cargo de navegação continua tendo. Hoje reprova.
- **`cargo_dev.sql` e `identidade_por_empresa.sql` estendidos** com o mundo sem dev em `membros`. Hoje reprovam.

### Frente C: o banco (migrations `0224`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK);
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para cada função recriada, com motivo e migration.

Sem tocar policy (as policies não mudam de texto: mudam as funções que elas chamam), sem `cascade`, sem DDL dinâmica, sem
`update`/backfill de negócio. As únicas linhas apagadas são as da contração (as 2 memberships e os 6 vínculos), com
backup antes.

**A EXPANSÃO** (aplicada antes do deploy, com as memberships dev AINDA no lugar). A proposta, e a ordem final é sua,
escrita:
1. **`e_plataforma()` sem membership** (decisão 1).
2. **O ramo da plataforma** no piso `papel_atual()` e nas funções de conjunto (`empresas_do_membro`, `empresas_de_escrita`,
   `empresas_de_admin`, `unidades_de_escrita`) e em `perfis_de_colegas()`, com os perfis da plataforma legíveis por todo
   membro ativo (decisões 2 e 3).
3. **A trava do último administrador** sem dev, sem plataforma e sem o default legado (decisão 4).
4. **O cargo dev fora da gestão por empresa** (decisão 5): as RPCs de conta e o vínculo recusam pedir dev; os gatilhos
   (`membros_guarda_dev`, `profiles_guarda_dev`) reescritos para o mundo em que dev é a plataforma; o banco recusa
   membership NOVA para conta de plataforma.
5. **As funções de observabilidade sem a legada** (decisão 6).

Com uma empresa e as memberships dev no lugar, a expansão responde igual a hoje em TODA leitura (a visão conta a conta não
muda). A única mudança de comportamento é a da trava (dev deixa de contar) e a do cargo dev recusado. Prove as duas.

**A CONTRAÇÃO** é uma migration SEPARADA, `DESTRUTIVA`, aplicada só na Frente G, depois do deploy e da simulação
(decisão 9): copia as 2 memberships dev e os 6 vínculos delas para `backups_migration`, apaga os vínculos e depois as
memberships, e só então põe a restrição de que `membros` não tem cargo dev (validada sobre a tabela já limpa).

### Frente D: o app
- **A trava do último administrador** (decisão 4): `idsDeAdminsAtivos` e `eAdminAtivo` contam só `admin`, como o banco.
- **Os cargos concedíveis** (decisão 5): uma lista nova (o nome é seu) sem `'dev'`, usada pela tela de cargo e filiais,
  pelo convite e pela edição. `PAPEIS` continua com `'dev'`, porque é o cargo de navegação da plataforma.
- **O convite**: `convite.ts` deixa de ter o caso "pedir dev sendo dev"; a conta de plataforma é recusada como alvo.
- **A lista de usuários**: as 2 contas da plataforma saem dela naturalmente (não são membros). Confira que nada na tela
  quebra (a contagem, o aviso do Auth, a régua).
- **As personas e o seed** (decisão 10): `scripts/seed.ts` e `scripts/smoke/persona.ts` criam a persona dev como plataforma
  (`plataforma_admins`, sem membership).
- **A catraca da legada no TS**, `superficie-admin.test.ts`, `rpc-unica-porta.test.ts`, os mapas de RPC e as formas Zod
  atualizados no mesmo commit de cada mudança, com o destino escrito.

### Frente E: os roteiros, o rollback e o injetor
- **`plataforma_sem_membership.sql`**, **`cargo_dev.sql`**, **`identidade_por_empresa.sql`** e **`isolamento_tenant.sql`**:
  a plataforma vê A e B; um membro de A não vê B mas lê o nome da plataforma; o caso de escopo nulo na trava do último
  administrador (o NULL propaga: escreva o que a função faz e prove).
- **Os catálogos**: `catalogo_secdef` (as funções recriadas), `catalogo_policies` (o texto das 62 igual, byte a byte),
  `seguranca_catalogo`, `integridade_alarme` e `ledger_de_migracoes` (as funções de observabilidade).
- **O rollback**: `supabase/rollback/F69B-desfaz.sql` desfaz a contração (recria as 2 memberships e os 6 vínculos A PARTIR
  de `backups_migration`, tira a restrição) e depois a expansão (os corpos anteriores de cada função recriada), ensaiado
  por `supabase/tests/f69b_rollback.sql` até a impressão do catálogo de antes da `0224`, com o irmão de mesa
  `rollback-f69b.test.ts`. Os rollbacks F62 a F69 medidos no CI com a F69B no lugar, e o encadeamento `F69B-desfaz.sql` →
  `F69-desfaz.sql` provado. A ordem: revert do PR de código e deploy primeiro, `F69B-desfaz.sql` depois.
- **O injetor** (decisão 15).

### Frente F: os documentos
- **A ficha F69B, reescrita** no `PLANO-MULTIEMPRESA.md`: o escopo real, as decisões 01/12-4, 01/12-5 e 01/12-6, os
  números medidos, as divergências, a linha da tabela de fases e a entrega real. A ficha de origem fica preservada
  embaixo, como a F68 fez.
- **As notas** para a **F70** (a plataforma na tela: onde ela se vê, a escolha de empresa pela plataforma, a lista das
  contas de plataforma; o Consolidado que mistura empresas para quem vê mais de uma), a **F71** (as frases do `CLAUDE.md` da
  raiz que esta fase deixou velhas: a hierarquia "dev ⊃ admin ⊃ operador ⊃ consulta" como cargo por empresa, "Só o dev:",
  `e_dev()`; só listadas — **este arquivo não é editado aqui**), a **F72** (o piso com o ramo da plataforma: o que a
  revogação precisa preservar) e a **F73** (a primeira empresa nova nasce com um admin próprio, pela decisão 01/12-5).
- **MATRIZ**: a emenda F69B a partir do R-ACC-179. Ela fixa: a plataforma fora de `membros`; o que ela vê e faz; o nome dela
  legível; a trava do último administrador sem ela; o cargo dev fora da gestão por empresa; a observabilidade sem a legada.
- **ADR e RUNBOOK**: o `ADR-002` ganha o §23 (a plataforma como lugar próprio; por que ela é dev em toda empresa; por que
  não conta na trava; por que o nome dela é público para membros). O `RUNBOOK-BANCO.md` ganha o **Anexo F69B**: "conceder
  ou tirar a plataforma de uma conta" (só por migration, com a prova conta a conta) e "o que fazer se a plataforma ficar
  sem acesso" (o `F69B-desfaz.sql`, pelo SQL do painel, que não depende do app).
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/lib/auth/CLAUDE.md`: os cargos concedíveis × o de navegação;
  `supabase/CLAUDE.md`). O da raiz, não.
- **A ajuda**: o texto sobre cargos, se ele oferecer "Desenvolvedor" como cargo que o admin concede. Confira as asserções
  `toContain` antes de mexer.
- **Os índices** (`docs/README.md`, `docs/prompts/README.md`).
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (01/12-4, 01/12-5, 01/12-6 e as herdadas que esta fase aplica) e as
  vinte da fase.

### Frente G: o fechamento, nesta ordem
1. `1.79.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código:
   `cobertura-changelog.test.ts`); entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE
   OPERADOR e o efeito real. Por exemplo:
   - as contas do suporte do sistema deixaram de aparecer na lista de usuários: elas não são usuários da empresa;
   - o cargo Desenvolvedor deixou de ser oferecido ao convidar ou editar um usuário;
   - o histórico continua mostrando quem fez cada registro, inclusive o suporte.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F69B.md`. Depois dele, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes: o "antes" refeito;
   - as migrations da EXPANSÃO, uma a uma. Depois de cada uma: o md5 de cada função recriada = o do CI; as policies e as
     funções fora da fase byte a byte;
   - depois, **a prova viva** (decisão 8): a visão conta a conta das contas do ensaio igual à de antes; e, como o ensaio não
     tem plataforma (fato 4), uma plataforma de FIXTURE criada DENTRO de uma transação que termina em ROLLBACK (conta,
     perfil, linha em `plataforma_admins`, sem membership), com as claims dela, lendo e sendo lida como a decisão diz;
     o `notify pgrst`; os advisors; as 13 checagens iguais; o conferidor com 0 recusadas;
   - a migration de CONTRAÇÃO no ensaio vem só depois do deploy (passo 9). No ensaio ela apaga zero linha (não há dev):
     prove isso com a contagem.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as da EXPANSÃO com as mesmas provas de catálogo, migration a
   migration. Depois da última:
   - a visão conta a conta de TODAS as contas vivas (as 2 da plataforma inclusive), com as claims de cada uma numa
     transação com rollback: igual à de antes, divergência 0, só a contagem sai do banco;
   - os autores legíveis iguais aos de antes;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - os advisors; as 13 checagens iguais; a paridade ensaio × produção do catálogo.

   Smoke, conferidor, checagem ou conta a conta reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge,
   com o registro no topo do relatório.
7. Ata e `docs/RELATORIO-F69B.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes,
   logo depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.79.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha;
   - a régua da lista de usuários: a de antes MENOS as 2 linhas da plataforma, campo a campo (escreva como prova isso só
     com hash).
9. **A SIMULAÇÃO da contração em produção** (decisão 9), logo antes do apply dela: numa transação que termina em ROLLBACK,
   o mesmo SQL da migration de contração e, dentro dela, a visão conta a conta com as claims das 2 contas da plataforma e
   de todas as outras. Tem de sair igual à de antes, divergência 0, para TODAS. Só a contagem sai do banco, e a transação
   é desfeita. Divergiu: a contração NÃO entra (bloqueio).
10. **A CONTRAÇÃO** (decisão 9), nos dois bancos, ensaio primeiro, depois da janela escrita na decisão 9: o catálogo (a
    restrição no lugar; nada mais mudou); `membros` e `operador_filiais` com 2 e 6 linhas a menos em produção e as 8
    linhas em `backups_migration`; a visão conta a conta de novo, só leitura, igual à de antes; os autores legíveis; as 13
    checagens; o smoke de novo.
11. **A Parte B** do `saude.yml` disparada à mão:
    - a deriva sem pendente;
    - as 13 checagens iguais aos números travados;
    - qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios").

    Nenhuma captura de tela de produção.
12. Um PR SÓ de documentação com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.79.0` vai no merge dele,
    o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - a empresa da sessão, o seletor, onde a plataforma se vê na tela, a lista das contas de plataforma numa tela, o
    Consolidado de quem vê mais de uma empresa (**F70**);
  - o `CLAUDE.md` da raiz (**F71**); o piso e a sua revogação (**F72**): aqui o piso ganha o ramo da plataforma, mas
    continua em todas as policies; o piloto e a primeira empresa nova (**F73**).
- **O que esta ordem acrescenta:**
  - criar conta de plataforma nova, tirar uma das duas da plataforma, ou mudar qualquer linha de `plataforma_admins`;
  - qualquer escrita de identidade em produção fora das migrations e da simulação desfeita: convidar, vincular,
    desativar, reativar, gerar link, banir, trocar e-mail, apagar conta, criar ou revogar senha;
  - mudar o cargo, a situação ou os vínculos das 15 memberships que não são da plataforma;
  - apagar a membership de qualquer conta que não esteja em `plataforma_admins`;
  - o texto de qualquer policy (md5 byte a byte nas 62);
  - derrubar `profiles.papel`/`profiles.ativo` (backlog);
  - Storage, Realtime, a porta pública (`relatorio_publico_*`, `anon`), os domínios e o convite da F69 além do caso dev;
  - `update`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F69, R-ACC-95, ou pôr
    exceção nominal sem motivo;
  - `.github/workflows/**` e a proteção da `main`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows, a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F69B.md` tem: os 15 fatos remedidos e a confirmação da F69 fechada; as tabelas-verdade das funções, das
   policies, do app e das travas, sem linha sem destino; as vinte decisões; a ordem das migrations e a de rollback. Ele é
   anterior ao primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com a visão conta a conta, os autores legíveis e a
   régua da lista de usuários. Só números, nomes e textos de esquema, configurações e hashes.
4. As migrations começam na `0224`, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo commit. As
   recriações estão em `RECRIACOES_AUTORIZADAS` com motivo. Nenhuma policy mudou de texto; não há `cascade`, DDL dinâmica,
   backfill de negócio nem nome-sem-prefixo repetido. As únicas linhas apagadas são as 8 da contração, com as 8 em
   `backups_migration` antes.
5. **A plataforma**: `e_plataforma()` vivo nos dois bancos não cita `membros` nem `empresa_legada()`; o banco recusa
   membership para conta de plataforma e cargo dev em `membros`; as 2 contas da plataforma não têm membership nem vínculo
   em produção.
6. **O que a plataforma vê** (01/12-4): a visão conta a conta das 2 contas da plataforma igual antes e depois, em produção,
   na simulação e depois da contração; no CI, a plataforma sem membership lê e escreve em duas empresas fictícias e é dev
   nas duas.
7. **O nome da plataforma** (01/12-6): os autores legíveis iguais antes e depois em produção (0 autor ilegível); no CI, um
   membro de A lê o nome da plataforma e não lê perfis de B.
8. **A trava do último administrador** (01/12-5): as três camadas contam só `admin` da empresa; a plataforma não conta;
   sem default legado; o caso de escopo nulo escrito e provado; a WAP com 2 admins ativos não trava nada.
9. **O cargo dev**: a tela, o convite e a edição não oferecem nem aceitam `'dev'`; as RPCs recusam; o cargo de navegação da
   plataforma continua `'dev'` (o `exigirDev` e a área `/dev` funcionam para ela).
10. **A legada**: nenhuma função de `public` cita `empresa_legada()` fora da lista permanente, nos dois bancos e no CI (a
    trava de mesa e a asserção de catálogo verdes); a conta do smoke continua lendo o resumo de integridade (F55).
11. **Nada mudou para quem opera a WAP**: a visão conta a conta das 12 outras contas vivas igual; a lista de usuários igual
    à de antes menos as 2 linhas da plataforma; o texto das 62 policies e as funções fora da fase byte a byte; o smoke com
    0 falha; o conferidor com 0 recusadas; as 13 checagens nos números travados.
12. **A simulação** em produção saiu igual (divergência 0 para todas as contas) ANTES do apply da contração, com a evidência
    só de contagem.
13. Os advisors de segurança não ganharam nada que não esteja declarado. A paridade ensaio × produção do catálogo fecha.
14. O rollback está em `supabase/rollback/F69B-desfaz.sql`, foi ensaiado no Postgres do CI (inclusive devolvendo as
    memberships e os vínculos a partir de `backups_migration`), e a ordem (revert do app primeiro; `F69B-desfaz.sql` antes
    do `F69-desfaz.sql`) está escrita. Os rollbacks F62 a F69 foram medidos com a F69B no lugar.
15. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no
    número exato (217 → N), com o porquê datado, e a quarentena abaixo de ⅓.
16. `database.ts` mudou SÓ no que esta fase mudou, e `db:types:diff` está verde.
17. A tela mudou só no que o comportamento exige (o cargo Desenvolvedor fora da lista concedível), com fotos fictícias
    antes e depois.
18. Os documentos estão feitos: a ficha F69B reescrita, as notas F70/F71/F72/F73, a MATRIZ (F69B), o `ADR-002` §23, o
    `RUNBOOK-BANCO.md` (Anexo F69B), os aninhados tocados, a ajuda, os índices e a ata.
19. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**`, o `CLAUDE.md` da raiz, `plataforma_admins` (as
    linhas), as 15 memberships que não são da plataforma, a porta pública e as senhas. Nenhum número de linha de base
    subiu.
20. `package.json` em `1.79.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.79.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
21. As sabotagens A a J estão com saída real em `docs/f69b-evidencias/`.
22. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash, token, senha, texto de linha, a `amostra` das
    checagens) em migration, teste, roteiro, evidência ou log. Da produção, só números, nomes de esquema, textos de esquema
    e hashes. Ninguém abriu o `.env.local`.
23. `docs/RELATORIO-F69B.md` segue o padrão F45 a F69, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, mais de 9.300 casos) e `npm run build` rodam uma vez,
antes de congelar o SHA, e de novo só se o código mudar depois disso. Tudo o que é SQL (roteiros, injetor, `db:types:diff`)
passa pelo `banco-sem-docker` do PR, e cada push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a
causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada
disto:
- pôr a plataforma de volta em `membros` "para o teste passar", ou uma membership de fixture para a conta de plataforma;
- trocar detecção por `skip`;
- afrouxar um catálogo, o classificador, a guarda de topo, R-ACC-95 ou a doutrina do predicado;
- subir a linha de base;
- mudar uma asserção existente sem a declaração no relatório (as que contam com a plataforma membro, ou com `'dev'` em
  `membros`, mudam de forma: declare cada arquivo);
- aceitar uma divergência de visão conta a conta "pequena".

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva limpa libera o apply de
produção. Produção com o catálogo, o conta a conta, o smoke e o conferidor limpos libera o merge. O deploy com a régua da
lista de usuários certa e a simulação limpa liberam a contração. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f69b-evidencias/`:
- **Sabotagem A, a plataforma presa à membership.** `e_plataforma()` de volta ao corpo da `0154`: o roteiro da plataforma
  sem membership acusa.
- **Sabotagem B, o conjunto sem a plataforma.** Uma das funções de conjunto (ou o piso) sem o ramo da plataforma: o roteiro
  acusa pela família de policy daquela função.
- **Sabotagem C, o nome que some.** `perfis_de_colegas()` sem os perfis da plataforma: o roteiro acusa (um membro de A não
  lê o nome da plataforma) e o instrumento dos autores legíveis acusa.
- **Sabotagem D, o nome que vaza.** `perfis_de_colegas()` devolvendo todos os perfis para um membro comum: o roteiro acusa
  (um membro de A lê perfis de B).
- **Sabotagem E, a plataforma que conta.** `existe_outro_admin_ativo` contando a plataforma ou `'dev'`: o roteiro e a trava
  das três camadas acusam.
- **Sabotagem F, o dev concedido.** Uma RPC de conta aceitando o cargo dev, ou a lista concedível com `'dev'`: o roteiro e
  a trava de mesa acusam.
- **Sabotagem G, a membership da plataforma.** O banco aceitando membership para conta de plataforma: o roteiro acusa.
- **Sabotagem H, a legada de volta.** `empresa_legada()` reinserida numa das sete funções: a trava de mesa e a asserção de
  catálogo acusam.
- **Sabotagem I, o rollback sem backup.** O `F69B-desfaz.sql` recriando as memberships de um literal, e não de
  `backups_migration`: o roteiro de rollback acusa.
- **Sabotagem J, o rollback.** `F69B-desfaz.sql` devolve o catálogo à impressão de antes da `0224` e as 8 linhas. O
  encadeamento com o `F69-desfaz.sql` e os rollbacks F62 a F69, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon` (2 → 2); o universo de `definer_sem_tenant`;
  - policies (o texto das 62 igual);
  - advisors por nível e nome;
  - as identidades dos fatos 3 e 4 (memberships 17 → 15, vínculos 25 → 19 em produção; o resto igual);
  - a visão conta a conta (divergência 0) na expansão, na simulação e depois da contração; os autores legíveis;
  - a régua da lista de usuários (a de antes menos 2);
  - as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F69B no §7 do plano, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o código existente, os moldes);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. Notas de andamento são bem-vindas,
junto com a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder
andar sem mim, e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **01/12-4, o que a plataforma faz**: tudo, em toda empresa, como dev; as duas contas saem de `membros` e somem da lista de
  usuários da WAP.
- **01/12-5, a trava do último administrador**: a plataforma não conta; cada empresa mantém um admin próprio.
- **01/12-6, o nome da plataforma**: legível por todo membro ativo de qualquer empresa.
- **Herdadas, aplicadas aqui**: 01/12-1, 01/12-2 e 01/12-3 (a F69); 13/11-1 ("dev sou só eu"); 13/11-2 (expandir e
  contrair); 13/11-3 (o #84 travado, nada de consertar dado); a decisão 6 do plano; F55 (a conta do smoke lê o resumo de
  integridade); F63 (`backups_migration`); F67 (a empresa da operação até a F70; a trilha com a empresa ALVO); 16/11-4 (o
  seed de duas empresas no backlog).

**As vinte decisões que esta fase precisa tomar por escrito:**
1. **A forma da plataforma.** `e_plataforma()` = linha em `plataforma_admins` + perfil não arquivado, sem `membros` e sem
   `empresa_legada()`. Escreva como a plataforma "sai" (só migration ou SQL, sem tela; perfil arquivado = fora) e o que o
   ban do Auth significa para ela (impede o login; não muda a resposta da função). Confira as 7 funções que a citam (fato
   7): cada uma continua certa com a forma nova?
2. **O ramo da plataforma no piso e nos conjuntos** (01/12-4). A proposta: `papel_atual()` devolve `'dev'` para a
   plataforma; `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin` devolvem todas as empresas;
   `unidades_de_escrita` todas as filiais de todas as empresas. Com isso `e_admin()` e `pode_escrever()` passam a valer
   para ela sem mudar o corpo. A forma segue a doutrina da F59: o teste da plataforma avaliado uma vez por consulta
   (`InitPlan`), não por linha. Meça com `medir-rls.mjs` o custo para um membro COMUM (o caminho quente de todo mundo) antes
   e depois, no ensaio e em produção, e escreva a régua antes de medir.
3. **O nome da plataforma** (01/12-6). `perfis_de_colegas()` devolve, para todo membro ativo, os colegas MAIS os perfis de
   `plataforma_admins` (não arquivados; decida e escreva o caso do perfil de plataforma arquivado); para a plataforma, todos
   os perfis. Prove com os autores legíveis (fato 5): depois da contração, 0 autor ilegível para quem lê a linha.
4. **A trava do último administrador** (01/12-5). `existe_outro_admin_ativo` conta só `admin` ativo, com conta viva, da
   empresa informada; nem `'dev'` nem a plataforma. Sem o default legado: `p_escopo` obrigatório. Escreva o que acontece
   com `NULL` (a proposta: falha fechada, recusando a mudança, com mensagem pt-BR) e prove. Tirar o default exige recriar a
   função (o `create or replace` não remove default): escreva como, sem janela, e os chamadores. As três camadas (fato
   11) passam a contar o mesmo conjunto no mesmo commit.
5. **O cargo dev fora da gestão por empresa.** Dev = plataforma, concedida só por migration. As RPCs de conta
   (`exigir_gestao_de`, `definir_papel_usuario`, `vincular_conta`) recusam pedir o cargo dev, com mensagem pt-BR. O banco
   recusa membership NOVA para conta de plataforma (gatilho ou restrição: decida). Na contração, `membros` ganha a
   restrição de que não há cargo dev. `membros_guarda_dev` e `profiles_guarda_dev` passam a proteger o que importa nesse
   mundo (os perfis da plataforma), e a regra "ninguém age sobre o próprio acesso" continua. `vincular_conta` deixa de
   aceitar a conta de plataforma como alvo, nem pela própria plataforma (ela não é membro de nada). O enum
   `papel_usuario` fica como está.
6. **As funções de observabilidade sem a legada** (fato 6). A proposta:
   - `dev_checagens_integridade()` e `ultima_migracao_aplicada()`: só a plataforma (`e_plataforma()`);
   - `checagens_integridade_resumo()` e `ledger_de_migracoes()`: membro ativo de alguma empresa ou a plataforma (a conta
     do smoke, consulta da WAP, continua lendo: F55);
   - `checagens_integridade_nucleo()`: `operador_sem_filial` em toda empresa (com uma empresa, o mesmo número);
   - `existe_outro_admin_ativo`: a decisão 4; `e_plataforma`: a decisão 1.

   A lista permanente (`empresas_com_modelo_de_termo` e `empresa_legada` em si) fica escrita numa fonte só, usada pela
   trava de mesa e pela asserção de catálogo.
7. **A ordem expandir/contrair.** A proposta: a expansão inteira com as memberships dev no lugar (as leituras saem iguais;
   só a trava e o cargo dev mudam de comportamento); o deploy; a simulação; a contração. Escreva o que no app VELHO
   depende da plataforma ser membro (a medição decide se há janela): se o app velho funciona com o banco contraído
   (provado na mesa e no ensaio), a janela é só o deploy pronto; se não, as 12 h da Skew Protection (o molde da F67C e da
   F69).
8. **A visão conta a conta.** O instrumento: para cada conta viva (as 2 da plataforma inclusive), com as claims dela numa
   transação com rollback, a contagem de linhas visíveis em cada tabela com policy de SELECT, mais as respostas de
   `papel_atual()`, das quatro funções de conjunto (contagem), de `perfis_de_colegas()` (contagem), de `e_plataforma()` e
   de `papel_na_empresa(<a WAP>)`. Saída: só números e cargos, sem id. Rodado no "antes", depois da expansão, na
   simulação, e depois da contração. Divergência 0 em todos.
9. **A simulação e a contração.** A migration de contração: `DESTRUTIVA`, com as 2 memberships e os 6 vínculos copiados
   para `backups_migration` (na forma que o `F69B-desfaz.sql` lê) ANTES de apagar, os vínculos antes das memberships, a
   restrição por último. Antes do apply em produção, o mesmo SQL numa transação que termina em ROLLBACK, com a visão conta a
   conta dentro dela (a decisão 8). É a única escrita autorizada em produção fora dos applies: escreva-a como tal, rode só
   o que a migration rodaria, e garanta o ROLLBACK (nada de autocommit; confira depois que as contagens de `membros`,
   `operador_filiais` e `backups_migration` não mudaram). Divergiu: não aplica, bloqueio.
10. **As personas e o seed.** A persona dev do seed e do smoke nasce como plataforma (`plataforma_admins`, sem
    membership). O ensaio continua sem plataforma real (fato 4): não crie uma. Escreva o que o conferidor do ensaio faz
    sem ela (o relatório da F69 já declara a persona admin desativada lá).
11. **A lista de usuários e a régua.** As 2 contas somem da lista da WAP (elas não são membros). A régua prova "a de antes
    menos as 2 linhas da plataforma" só com hash (por exemplo, o md5 do conjunto de antes sem as 2, calculado no "antes",
    comparado com o md5 de depois). Nenhuma tela nova para listar a plataforma (F70).
12. **Os cargos na tela.** Uma lista de cargos concedíveis sem `'dev'` para a tela, o convite e a edição; `PAPEIS` continua
    o cargo de navegação. O rótulo "Desenvolvedor" continua onde a plataforma aparece navegando (o cabeçalho, a área
    `/dev`). Fotos fictícias antes e depois por `scripts/design/capturar.mjs`.
13. **Os catálogos.** `catalogo_secdef` (as funções recriadas, com as ACL), `catalogo_policies` (o texto das 62 igual),
    `seguranca_catalogo`, o roteiro de integridade e o do ledger. Os números do universo de `definer_sem_tenant` escritos.
14. **A prova de duas empresas** no CI: a plataforma sem membership lê e escreve em A e B; um membro de A não lê perfis de B
    mas lê o nome da plataforma; a trava do último administrador por empresa sem a plataforma; o pedido de cargo dev
    recusado; a membership de plataforma recusada; a sessão de quem é só de A contra cada função mudada com `p_empresa`
    de B (42501 ou vazio, escreva qual e por quê).
15. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: o ramo
    da plataforma tirado de uma função de conjunto ou do piso; `perfis_de_colegas()` sem os perfis da plataforma, ou com
    todos para o membro comum; `existe_outro_admin_ativo` contando `'dev'`; a membership de plataforma aceita; a legada
    de volta numa função. Teto novo exato (217 → N), ou a ata diz por que não entrou.
16. **O rollback e o encadeamento.** `F69B-desfaz.sql` devolve as 8 linhas a partir de `backups_migration` (nunca de
    literal), os corpos anteriores de cada função recriada e tira a restrição; idempotente nos dois estados (só a
    expansão; expansão + contração). Ele roda ANTES do `F69-desfaz.sql`, e os dois em sequência voltam ao catálogo de
    antes da `0218`: prove no CI. O RUNBOOK diz como rodá-lo pelo SQL do painel, sem depender do app (é o caminho se a
    plataforma ficar sem acesso).
17. **A trilha.** A contração não passa por RPC de gestão: decida se ela grava um evento em `eventos_admin` (a proposta: não;
    a trilha dela é `backups_migration` e a ata) e escreva.
18. **As 13 checagens.** Confira, antes de aplicar, se alguma delas conta perfis sem membership ou memberships dev (a
    contração tiraria 2 de uma contagem, ou poria 2 em outra). Se alguma mudaria, decida a forma (excluir a plataforma da
    contagem é correção de conceito, não de dado) e escreva antes do apply; os números travados não podem subir.
19. **A ficha F69B** reescrita com o escopo real e as notas para F70 a F73.
20. **A versão e o texto do registry**: o que o operador nota (as contas do suporte fora da lista; o cargo Desenvolvedor
    fora do convite) e o efeito real do resto (o histórico continua mostrando quem fez), em linguagem de operador.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A F69 não fechou** (a `0223` não está nos dois bancos, ou o PR de documentação da F69 não foi mergeado, ou há
  trabalho da F69 sem commit na árvore). Não comece a Frente C. Entregue só o `PLAN-F69B.md` com o censo, e ponha no topo
  do relatório o que falta da F69. Não feche a F69 você mesmo: ela tem sessão e relatório próprios.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não leia o Gerenciador de
  Credenciais, não abra o `.env.local`.
  - Se só o ENSAIO falhar: nada vai a produção sem o ensaio antes. Entregue tudo o que não depende de banco vivo, com o
    PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o rollback.
  - Se os dois falharem: o mesmo.
- **A visão conta a conta diverge** em alguma conta (ensaio, produção ou simulação): é bloqueio. Ache a causa pela
  contagem, corrija em migration NOVA, e refaça. Na simulação: a contração não entra nesta run se não fechar.
- **A plataforma perdeu acesso depois da contração** (a visão das contas da plataforma caiu): rollback imediato, pelo
  `F69B-desfaz.sql`, antes do diagnóstico. Ele não depende do app.
- **Os números das checagens mudaram** depois da linha travada:
  - se foi a fase: rollback e bloqueio no topo;
  - se não foi (o dado de produção andou sozinho): registre os números (só número), não conserte nada, e declare na seção
    "o que este relatório NÃO prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F69B-desfaz.sql` que o CI ensaiou. Esta é uma das duas exceções ao "`execute_sql` só leitura"; a outra
  é a simulação da contração (decisão 9), além das transações de prova que só leem. Se o app novo já estiver no ar, o
  revert do PR de código e o deploy vêm ANTES (salvo se a plataforma perdeu acesso: aí o banco primeiro). Se o
  classificador barrar o rollback, não reformule: o comando exato vai no topo do relatório.
- **O lock não veio** (`lock_timeout`): registre e tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout
  nem mate sessões. Depois da terceira, pare o apply daquele banco: PR aberto sem merge, com o comando no topo do
  relatório.
- **Advisor de segurança novo** depois do apply, não declarado: se cita objeto desta fase, escalada do runbook e rollback
  antes do diagnóstico. Se não cita, é lint novo da Supabase sem relação com a fase: registre e siga.
- **O smoke ou o conferidor recusam** depois de um apply de produção ou do deploy: rollback daquele estado (revert +
  deploy primeiro, se o app novo estiver no ar), PR sem merge ou correção por PR novo, e a causa no topo do relatório.
  Não tente consertar na mesma run.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, a simulação, uma transação de prova com
  claims, merge, push de tag, disparo de workflow, rollback): registre, não repita, não reformule, siga no que não depende
  dela e ponha o comando no topo do relatório. Se a recusa for da simulação, a contração não entra nesta run.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também
o que este prompt acrescenta à ficha: as decisões 01/12-4, 01/12-5 e 01/12-6; o cargo dev fora da gestão por empresa (a
lista concedível); a simulação da contração em produção; a régua da lista de usuários "menos 2".

# Git e segurança
- **Branch** `f69b-plataforma-fora-de-membros`, a partir da `main` com a F69 fechada, com commits pequenos e frequentes: o
  git é o jeito de desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no
  padrão conventional (`docs(f69b): …`, `test(f69b): …`, `feat(f69b): …`, `refactor(f69b): …`, `fix(f69b): …`,
  `chore(f69b): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`) num
  commit de documentação. O `PLAN-F69B.md` vem antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. as migrations da expansão, um commit por migration, com `db:lock`;
  3. os roteiros, os catálogos, o rollback;
  4. o app: a trava das três camadas, os cargos concedíveis, o convite, as personas e o seed;
  5. a migration de contração, com os catálogos e o rollback dela;
  6. o injetor;
  7. os documentos;
  8. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge só acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations da expansão estão aplicadas nos dois bancos, com as provas e o conta a conta;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A migration de contração vai no mesmo PR (o CI a roda), e é aplicada nos bancos depois do deploy e da simulação. A
  evidência pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  backfill de negócio;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, qualquer escrita fora dos applies, da simulação
  desfeita (decisão 9) e do rollback autorizado; qualquer escrita de identidade (criar conta, vincular, desativar,
  reativar, gerar link, banir, trocar e-mail, apagar, criar ou revogar senha, mudar `plataforma_admins`); imprimir ou
  gravar valor de coluna, id, nome, e-mail, patrimônio, rótulo de senha, hash, token, senha, a `amostra` das checagens ou
  texto de linha (nem em log, nem em evidência, nem na resposta);
- **no Auth:** chamar a API administrativa do Supabase Auth contra produção ou contra o ensaio, salvo o que o instrumento da
  régua da lista de usuários já faz, só lendo;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot,
  subir número da linha de base, editar o `CLAUDE.md` da raiz.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao
criar um subagente, passe o modelo:
- **haiku**: mapear e ler código, os censos dos fatos 6 a 12, buscar referências, resumir logs do CI;
- **sonnet**: escrever testes e roteiros a partir de um desenho já escrito, o instrumento da visão conta a conta, a
  documentação (ficha, MATRIZ, ADR, RUNBOOK, ajuda) depois do código congelado;
- **opus**: a revisão adversarial final e o cético.

O desenho das funções (a forma da plataforma, o ramo nos conjuntos e no piso, a trava, o cargo dev), a migration de
contração e a simulação ficam com você, sequenciais: eles se cruzam. Em paralelo, só com conjuntos DISJUNTOS de arquivos.

O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, configurações, textos de esquema e hashes (nunca valores de linha, nunca e-mail,
  nunca a `amostra` das checagens, nunca o texto de um log de erro), e que não chama a API administrativa do Auth nem
  escreve em banco vivo;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver. Ele trabalha até terminar a parte dele,
  roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **as funções e as policies** (fatos 6 a 10): quem lê `membros`, o cargo dev, o piso, os conjuntos, a legada;
- (b) **o app** (fatos 11 e 12): a trava das três camadas, os cargos na tela, o convite, as personas, o seed;
- (c) **os roteiros** que contam com a plataforma membro ou com dev em `membros`;
- (d) **a documentação oficial** (regra 6): PostgreSQL 17 (`create or replace` e defaults, `InitPlan`), Supabase (RLS e
  `auth.uid()`), Next 16;
- (e) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F69B.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F69B.md` e os 23 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Alguma função ou policy por onde a plataforma passa hoje ainda depende de membership? Alguma família do fato 9 ficou sem
  o ramo?
- O ramo da plataforma é avaliado por linha em algum lugar (o custo de todo mundo)?
- Um membro comum passa a ler algum perfil além dos colegas e da plataforma? O nome de algum autor fica ilegível?
- A trava do último administrador conta a plataforma ou `'dev'` em alguma das três camadas? O caso NULL falha fechado?
- Algum caminho ainda concede o cargo dev, ou cria membership para a plataforma?
- Sobrou `empresa_legada()` fora da lista permanente?
- A migration de contração copia para `backups_migration` ANTES de apagar? O rollback lê de lá? A simulação foi desfeita
  de verdade?
- O app velho funciona com o banco contraído, ou a janela foi escrita e respeitada?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (o texto de policy, `plataforma_admins`, as 15 memberships de fora, a porta
  pública, workflows, o `CLAUDE.md` da raiz)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F69B.md`, em pt-BR, no padrão dos relatórios F45 a F69, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, a simulação, a contração, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B
  completo, se o MCP faltou);
- **o rollback**, sempre: o revert do PR de código + o deploy, e depois o bloco de `F69B-desfaz.sql`; e o caminho se a
  plataforma ficar sem acesso (o SQL do painel, antes do app);
- **a conferência dele**: entrar com a conta do dia a dia e usar o sistema como sempre (movimentações, relatórios, `/dev`,
  Zona destrutiva); conferir que o nome dele continua nas movimentações antigas; em Administração › Usuários, as mesmas
  pessoas de antes sem as 2 contas dele; o cargo Desenvolvedor fora do convite;
- as pendências que continuam dele, das fases anteriores (o cadastro público; as senhas dos gestores;
  `VIEW_SESSION_SECRET`; a issue #103), sem repetir o passo a passo que já está nos relatórios da F68B e da F69;
- conferir `/api/saude` com `1.79.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa e as 13 checagens nos
  números travados;
- o `git diff v1.78.0 v1.79.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F70**; o diagnóstico do #84 continua como entrega avulsa; o seed de duas
  empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada;
- as decisões do Johnny e as vinte decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade das funções, das policies, do app e das travas;
- a visão conta a conta (antes, depois da expansão, na simulação, depois da contração), os autores legíveis e a régua da
  lista de usuários;
- a contração (a janela, a simulação, o backup, o catálogo depois);
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 23 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a plataforma fora de `membros`; a WAP com os
  2 admins dela; ninguém mais concede dev);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que o Johnny usou o app logado como plataforma depois da contração (a prova foi pela visão conta a conta, com as
    claims; o login real é a conferência dele);
  - que uma segunda empresa real funciona (provado no CI, com fixtures);
  - que o custo do ramo da plataforma continua baixo com o dobro do dado (medido com o volume de hoje);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F70**: a plataforma na tela (onde ela se vê, a escolha de empresa, a lista das contas de plataforma); o Consolidado de
  quem vê mais de uma empresa;
- **F71**: as frases do `CLAUDE.md` da raiz (a hierarquia de cargos, "Só o dev:", `e_dev()`, o visualizador, os domínios);
- **F72**: o piso com o ramo da plataforma;
- **F73**: a primeira empresa nova com admin próprio;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; a corrida do ban entre duas empresas
  (F70); `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da
  F66B; `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a paginação keyset; o WARN
  `multiple_permissive_policies` de `pendencias_item`; a retenção dos backups antigos; a fila da montagem pela porta.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas
em pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`plataforma`, `conta`, `membro`, `cargo`, `empresa`); utilitários e infraestrutura em
  inglês, como o repositório já faz. Os nomes que o projeto fixou (`membros`, `plataforma_admins`, `e_plataforma`,
  `papel_atual`, `perfis_de_colegas`, `existe_outro_admin_ativo`) ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build e npx tsc --noEmit limpos; docs/PLAN-F69B.md existe com as tabelas-verdade das funcoes, das policies, do app e das travas; package.json em 1.79.0; docs/RELATORIO-F69B.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F69B reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR da fase e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0224+ (expansao e contracao) aplicadas no ensaio e em producao, e_plataforma sem membros e sem empresa_legada nos dois bancos, as 2 contas da plataforma sem membership nem vinculo e as 8 linhas em backups_migration, nenhuma funcao de public citando empresa_legada fora da lista permanente, a visao conta a conta com divergencia 0 depois da expansao, na simulacao e depois da contracao, os autores legiveis iguais, a regua da lista de usuarios igual a de antes menos as 2 linhas da plataforma, as tres camadas da trava do ultimo administrador sem dev nem plataforma, o cargo dev fora da lista concedivel, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha depois do deploy e a tag v1.79.0 publicada; (b) a F69 nao estava fechada: so o PLAN-F69B.md, com o que falta da F69 no topo do docs/RELATORIO-F69B.md; (c) o apply, a simulacao ou a contracao de producao nao aconteceu (classificador, lock, janela ou divergencia): PR aberto sem merge ou contracao pendente, com o comando no topo do docs/RELATORIO-F69B.md; (d) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F69B.md; (e) o conta a conta, a regua, uma checagem, o conferidor ou o smoke reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F69B.md; ou (f) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F69B.md; ou pare apos 8 turnos
```

---

## Como executar

### Antes de tudo: feche a F69

Às 13:40 de hoje a F69 **ainda não tinha terminado**. A expansão está nos dois bancos e a v1.78.0 está no ar, mas a
contração (`0223`) espera a janela de 12 h da Skew Protection, que fecha às **23:50 de hoje**. Depois dela vêm a Parte B,
o PR de documentação e a tag `v1.78.0`. A sessão da F69 estava na branch `f69-pos-deploy`, com o relatório e a MATRIZ
modificados sem commit.

- Se a sessão da F69 ainda está aberta no Claude Code esperando a janela, deixe o computador acordado até ela terminar.
- Se ela parou, depois das 23:50 volte nela (ou abra uma sessão nova na pasta do projeto) e peça para continuar a Frente
  G da F69 a partir do passo 9, a contração.

Só cole este prompt com a F69 fechada. Se colar antes, o agente só escreve o plano e para (desfecho b do `/goal`).

### Pré-voo (uma vez, ~20 minutos)

Esta fase **toca os dois bancos duas vezes**. A primeira só muda funções: a plataforma passa a ser reconhecida sem
depender de ser membro. Com as suas contas ainda em `membros`, tudo sai igual. A segunda, depois do deploy e de uma
simulação desfeita em produção, tira as 2 memberships e os 6 vínculos de filial das suas contas (com backup).

O efeito visível, depois do deploy:
- as suas 2 contas somem de Administração › Usuários da WAP;
- o cargo **Desenvolvedor** deixa de aparecer no convite e na edição de usuário;
- para você, logado, o resto fica igual: movimentações, relatórios, `/dev` e Zona destrutiva. O seu nome continua no
  histórico.

Este arquivo já está salvo em `docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`, **sem commit**. O agente o
commita na branch da fase. O prompt cita os 15 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você
colar o bloco.

**1. Desligue o cadastro público** (pendência da F69, se ainda não fez). No painel da Supabase de cada projeto:
*Authentication › Sign In / Providers › User Signups* → desligar **"Allow new users to sign up"**. Não é pré-requisito
desta fase, mas é o passo de segurança mais importante que está com você.

**2. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**3. Não mexa em contas nem senhas durante a run.** O agente conta as identidades e a visão de cada conta no começo e no
fim. Use o sistema normalmente para o trabalho do dia, mas não convide, não desative, não troque cargo e não crie nem
revogue senha.

**4. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A F69 fechada: a tag v1.78.0 publicada e a árvore limpa.
git tag --list v1.78.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Produção com a mesma versão, e os alarmes #84 e #103.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE: é a conferência da fase.
node scripts/smoke/smoke-prod.mjs

# gh autenticado.
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

**5. Configuração do Claude Code** (uma vez por máquina). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

O primeiro é o modelo padrão de subagente criado sem modelo (o prompt nomeia haiku, sonnet ou opus para cada um, e isso tem
prioridade). O segundo faz a sessão esperar o limite de uso resetar, em vez de falhar no meio. Em `/permissions`, nada pode
negar `git push`, `gh`, `node`, `npx tsx` nem as ferramentas do MCP da Supabase.

**6. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um (peça ao Claude Code). As ferramentas
  `execute_sql`, `apply_migration`, `list_migrations`, `get_advisors`, `get_logs` e `generate_typescript_types` estão
  ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e a régua da lista de usuários leem o
   `.env.local`, que não vai para a worktree, e o prompt proíbe o agente de copiá-lo. Rode no diretório principal e não
   mexa no repositório enquanto a run durar.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M). `bypassPermissions` numa máquina com credencial de
   produção está fora de questão.
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais
   nova). Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal
   active" e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na
   tomada e de tampa aberta. Com a tampa fechada, ele dorme do mesmo jeito.

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção, na simulação desfeita da contração,
nas transações de prova com as claims de uma conta, no merge na `main`, no push da tag e no disparo da Parte B. Se barrar,
o agente registra, segue no resto e põe o comando no topo do relatório. Se for a simulação, a contração fica para outra
run, e as suas contas continuam em `membros` (tudo funciona como hoje).

**Custo.** A parte cara é a visão conta a conta, medida quatro vezes (antes, depois da expansão, na simulação e depois da
contração), e a prova de duas empresas no CI. A revisão adversarial é uma rodada só, com um cético opus só para os achados
críticos e altos. Haiku faz os censos; sonnet escreve roteiros, o instrumento e os documentos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f69b
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F69B.md` com a tabela das funções e a das policies, e `docs/f69b-evidencias/antes/`
   com a visão conta a conta (só contagens), os autores legíveis e a régua. **Se aparecer um nome, um e-mail ou um id ali,
   interrompa a sessão.**
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito (o roteiro da plataforma sem membership, a
   catraca da legada, as três camadas, os cargos concedíveis).
3. **Produção, a expansão.** A visão conta a conta das 14 contas com divergência 0; o smoke e o conferidor limpos.
4. **A simulação.** A visão das suas 2 contas igual, numa transação desfeita, ANTES de qualquer membership sair.
5. **A contração.** `membros` com 15 linhas, `operador_filiais` com 19, as 8 linhas em `backups_migration`, e a visão de
   novo igual.

### Ao voltar

1. **Entre com a sua conta do dia a dia e use o sistema como sempre**: uma movimentação, um relatório, a área `/dev`. Se
   algo estiver bloqueado para você, o caminho de volta está no topo do relatório (o `F69B-desfaz.sql` pelo SQL do painel
   da Supabase, que não depende do app).
2. Abra uma movimentação antiga feita por você: o seu nome tem de continuar lá.
3. Em Administração › Usuários, as mesmas pessoas de antes, sem as suas 2 contas. Em "Convidar usuário", o cargo
   Desenvolvedor não aparece mais.
4. `git diff v1.78.0 v1.79.0 --stat`. Devem aparecer:
   - `supabase/migrations/0224_*` em diante, `supabase/migrations.lock.json`, `supabase/rollback/F69B-desfaz.sql`;
   - `supabase/tests/`: o roteiro da plataforma sem membership, `cargo_dev.sql`, `identidade_por_empresa.sql`,
     `isolamento_tenant.sql`, os catálogos, `f69b_rollback.sql`;
   - `src/lib/queries/admin.ts`, `src/lib/validators/admin.ts`, `src/lib/auth/{papeis,convite}.ts`,
     `src/components/admin/usuarios/**`, `src/lib/types/database.ts`, as travas de mesa;
   - `scripts/seed.ts`, `scripts/smoke/persona.ts`, `scripts/db/mutacoes.mjs`, `registry.ts`, `package.json`,
     `CHANGELOG.md`, `docs/**`.

   **Não** devem aparecer:
   - migration antiga alterada; texto de policy mudado;
   - a porta pública (`src/app/r/**`, `publico.ts`); o `CLAUDE.md` da raiz; `.github/workflows/**`;
   - `scripts/smoke/linha-de-base.json` com número que SUBIU; mudança de dependência no `package-lock.json`.
5. Abra `docs/f69b-evidencias/`: a visão conta a conta nas quatro medições, os autores legíveis e a saída das sabotagens.
6. Rode você mesmo `npm run test` uma vez.
7. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o
   aprendizado e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje à tarde viraram as decisões 01/12-4, 01/12-5 e 01/12-6**: a plataforma faz tudo em toda
   empresa (e as suas contas somem da lista de usuários da WAP); a plataforma não conta na trava do último administrador;
   o nome da plataforma é legível por todo membro ativo.
2. **O cargo Desenvolvedor deixa de existir dentro das empresas.** Ser dev passa a ser ser plataforma, e isso só se
   concede por migration (o RUNBOOK ganha o passo a passo). É a consequência de "dev sou só eu" (13/11). Ninguém mais
   recebe esse cargo pela tela.
3. **As duas contas saem juntas**, inclusive a que nunca fez login. Nenhuma conta de plataforma é criada ou removida.
4. **A plataforma não ganha tela própria nesta fase.** Ela não aparece em Administração › Usuários; onde ela se vê e
   escolhe empresa é da F70.
5. **A contração é simulada em produção antes de valer**: o agente roda o SQL da contração numa transação que é desfeita no
   fim e confere que as suas contas enxergam o mesmo. É a única escrita em produção fora das migrations, e não deixa nada
   gravado.
6. **Os 6 vínculos de filial das suas contas não fazem falta**: como dev, você escreve em todas as filiais. Eles vão para o
   backup de migração, e o rollback os devolve.
7. **Esta fase começa só com a F69 fechada** (a contração `0223`, a Parte B, o PR de documentação e a tag). Colado antes,
   o agente só escreve o plano.
8. **Os números do cabeçalho foram medidos hoje às 13:40 nos dois bancos pelo conector do claude.ai**, só contagens e
   catálogo, com a F69 ainda sem a contração. O agente remede tudo antes de agir.
