# F69 — Identidade e governança de contas por empresa (com as contas dev ainda em `membros`)

Ordem de serviço da fase **F69** do `PLANO-MULTIEMPRESA.md` (§7). É a primeira das duas em que a decisão 01/12-3 do
Johnny dividiu a ficha F69 original:
- **F69** (esta): a porta de entrada de gente passa a ser por empresa. Os domínios de login viram dado do banco, o convite
  cria o vínculo, a conta usada em mais de uma empresa ganha regras próprias (o link de acesso e o bloqueio de login), a
  leitura de perfis ganha recorte, e o segundo módulo sem RLS (`queries/admin.ts`) passa a ler só a empresa de quem opera.
  As duas contas dev do Johnny **continuam em `membros`**;
- **F69B** (depois, prompt próprio): a plataforma sai de `membros`. É o que mexe em `e_plataforma()`, `papel_atual()`, nas
  quatro funções de conjunto que 55 policies usam, em `existe_outro_admin_ativo` e nos 6 vínculos de filial das contas dev.

Hoje, uma conta só existe na WAP. O trigger `handle_new_user` aceita três domínios escritos à mão no corpo da função e
põe toda conta nova na empresa legada como operador. O convite de um e-mail que já tem conta gera um link de
RECUPERAÇÃO: quem abre o link define a senha da conta inteira. Desativar alguém bane a conta no Supabase Auth, e o ban
vale para todas as empresas. A tela de usuários enumera o projeto Auth inteiro (`listUsers`, até 10 mil contas) para
achar e-mails. Com uma empresa, nada disso vaza. Com duas, cada um vira um caminho para o admin da empresa B mexer na
conta de alguém da empresa A.

Esta fase entrega:
- **domínios por empresa**: a tabela `empresa_dominios`, com a WAP semeada com os três de hoje. O trigger consulta a
  tabela e não tem mais domínio escrito no corpo. Uma trava TS↔SQL compara a lista do TS com o banco (hoje nenhum teste
  compara os dois lados, fato 5);
- **o convite cria o vínculo**: a membership (empresa + cargo + filiais) nasce do convite, numa empresa só, com o domínio
  conferido contra a lista DAQUELA empresa. O trigger para de criar membership na legada. Sem isso, um convite da empresa
  B criaria a conta dentro da WAP como operador;
- **a conta compartilhada** (decisões 01/12-1 e 01/12-2): convidar quem já tem conta em outra empresa vincula sem link; o
  link de acesso é recusado para conta que também é de outra empresa (só a plataforma gera); desativar vale só na empresa,
  e o bloqueio de login no Auth só entra quando a conta fica sem nenhum vínculo ativo;
- **`queries/admin.ts` escopado**: toda função recebe a empresa, sem default. A lista de usuários e a busca por e-mail
  deixam de enumerar o Auth. A lista de senhas sai do client administrativo e mostra o formato (antigo ou atual);
- **a leitura de perfis por empresa**: quem lê é membro ativo; quem é lido é colega (membro da mesma empresa, mesmo
  desativado, porque o histórico precisa do nome de quem já saiu);
- **`fronteira-admin.test.ts`** nasce allow-list;
- **a ficha F69 reescrita e a ficha F69B nova** no plano.

Três condições não se negociam:
- **Nada muda para quem opera a WAP hoje.** Com uma empresa, a lista de usuários mostra as mesmas pessoas com o mesmo
  cargo, situação, e-mail e último acesso (provado por hash, caminho velho × caminho novo). A leitura de perfis enxerga o
  mesmo, conta a conta. O smoke, o conferidor e as 13 checagens ficam iguais, com os números do #84 travados.
- **Nenhuma escrita de identidade em produção além das migrations.** O agente não convida, não desativa, não gera link,
  não cria conta, não cria nem revoga senha em produção. As provas de produção são de catálogo, de contagem e de leitura
  com as claims de uma conta, dentro de transação que termina em rollback.
- **As contas dev ficam onde estão.** `membros`, `plataforma_admins`, `e_plataforma()`, `papel_atual()`, as funções de
  conjunto e os 6 vínculos das contas dev são da F69B.

**As decisões do Johnny.**

De 01/12/2026, na conversa que gerou esta ordem:
1. **(01/12-1) Convite de quem já tem conta em outra empresa: vincula sem link.** O convite cria o vínculo nesta empresa
   (o cargo e as filiais pedidos) e não gera link nenhum: a pessoa entra com a senha que já tem. O "Gerar novo link de
   acesso" (e o ramo de reenvio do convite) é recusado para conta que também pertence a outra empresa; só a plataforma
   gera esse link. As alternativas descartadas: vincular e gerar o link mesmo assim (o admin de B poderia assumir a conta
   de quem é de A) e recusar o convite (só a plataforma vincularia).
2. **(01/12-2) Desativar: o bloqueio de login só sem vínculo ativo.** Desativar vale só na empresa (a membership). O ban do
   Supabase Auth entra apenas quando a conta fica sem nenhuma membership ativa, em empresa nenhuma, e sai quando a
   primeira volta (reativação ou um vínculo novo). A alternativa descartada: o ban global de hoje, em que desativar na
   empresa A tranca a pessoa fora da B.
3. **(01/12-3) A ficha F69 dividida em F69 + F69B.** Esta fase é a identidade e a governança, com as contas dev ainda em
   `membros`. A saída da plataforma de `membros` é a F69B, com prompt próprio. As alternativas descartadas: uma fase só
   com a plataforma vendo tudo, e uma fase só com a saída das contas dev adiada para a F73.

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(decisão 6 do plano)** uma conta, vários vínculos: `membros` com cargo POR EMPRESA;
- **(13/11-1) "dev sou só eu"**: a plataforma é o Johnny; o cargo dev é só dele;
- **(13/11-2) expandir e contrair, zero janela**: aqui a expansão (a tabela, as funções novas, o trigger lendo a tabela e
  ainda criando a membership legada) entra antes do deploy, e a contração (o trigger sem membership) só depois;
- **(13/11-3) o #84 travado**: os números das 13 checagens são remedidos no começo e não podem subir;
- **(12/11-3)** as contas dev CONTAM na trava do último administrador enquanto forem membros (a forma muda na F69B);
- **F67, a regra da empresa**: a da OPERAÇÃO (`empresaDaOperacao()`) quando a operação não tem de onde tirá-la, até a
  F70. **F67, decisão 1**: a trilha grava a empresa ALVO;
- **F66B**: toda coluna `text` nova nasce com teto;
- **(16/11-4)** o seed com duas empresas fica no backlog: a prova de duas empresas é de fixture no CI.

---

## Estado de partida: os 15 fatos medidos (01/12/2026, ~09:00)

Os de banco foram medidos pelo conector do claude.ai, nos dois bancos, só contagem e catálogo.

1. **A partida.** `main` em `c1a186af` (merge do PR #107), versão `1.77.0`, tag `v1.77.0`. A última migration é a `0217`,
   aplicada nos dois bancos. Esta fase começa na **`0218`** e é a versão **`1.78.0`**. A ficha F69 ainda diz "migrations
   `0169`–`0170`" (numeração de 04/09).
2. **Os bancos.** Produção (`pbtjcalbmepmrqzprusb`) e ensaio (`sgmvldiizsrjbxzzpmhh`) `ACTIVE_HEALTHY` às 09:00. O ensaio
   pausa depois de dias parado (plano Free).
3. **Produção, as identidades.** 1 empresa · 17 perfis, 3 arquivados · 14 contas no Auth (as 3 arquivadas já saíram do
   Auth) · **0 contas banidas** · 17 memberships, uma por perfil, **0 contas com vínculo em duas empresas** · por cargo:
   dev 2, admin 2 (+1 inativo), operador 5 (+2 inativos), consulta 5; os 3 inativos são os 3 arquivados ·
   `plataforma_admins` 2 (as duas contas dev) · 25 vínculos de filial, **6 deles das contas dev** (F69B).
4. **Ensaio, as identidades.** 1 empresa · 5 perfis = 5 contas = 5 memberships (admin 1 + 2 inativos, operador 1,
   consulta 1) · **`plataforma_admins` 0**: o ensaio não tem dev nem plataforma. Toda prova de plataforma é de CI.
5. **O trigger e a lista do TS.** O `handle_new_user` vivo é o corpo da `0153` (md5 `6d766504…`, igual nos dois bancos):
   três `ilike` literais e o insert da membership na legada como operador. Foi redefinido em `0001`, `0041`, `0057` e
   `0153` (`create or replace`). A `0038` e a `0041` têm `revoke all on function public.handle_new_user()`, que casa com
   uma âncora ingênua sem redefinir a função. `src/lib/auth/dominios-email.ts` diz "mexeu aqui, mexa lá também", e o
   `src/lib/auth/CLAUDE.md` diz "sem teste automático hoje". Existem `dominios-email.test.ts` (só o TS) e
   `supabase/tests/dominios_login.sql` (110 linhas, só o SQL). Nenhum compara os dois lados.
6. **O custo da contração do trigger.** São **46 `insert into auth.users` em 35 roteiros** de `supabase/tests/`, mais
   `scripts/seed.ts`, contando com a membership que o trigger cria hoje.
7. **O convite de hoje** (`src/lib/actions/admin.ts`):
   - conta nova: `generateLink('invite')`, depois o cargo e as filiais pela RPC;
   - e-mail que já tem conta: `generateLink('recovery')`, sem tocar no cargo. **Não cria vínculo nenhum**: hoje não existe
     caminho para pôr uma conta em duas empresas;
   - a única checagem antes do link é "o alvo não é dev", por `perfilPorEmail`, que enumera o Auth. `gerarLinkDeAcesso`
     (o link por linha da tabela) é o mesmo caminho.
8. **O que é da CONTA, não da empresa.**
   - o ban do Auth na desativação (`actions/admin.ts:561`): global;
   - o link de recuperação: quem abre define a senha da conta inteira;
   - a troca de e-mail (`actions/dev.ts`): o domínio é validado só no Zod, e não há checagem de conta compartilhada;
   - apagar a conta e encerrar sessões: o banco JÁ recusa conta de outra empresa, salvo a plataforma (`0189`).
9. **`src/lib/queries/admin.ts`.**
   - 10 funções exportadas (a ficha diz nove);
   - `listUsers` em dois laços (`lerContasAuth` e `perfilPorEmail`), com teto de 50 × 200;
   - 5 leituras com `EMPRESA_LEGADA_ID`;
   - `.from` de OITO relações: `filiais` 3, `membros` 4, `motivos` 1, `operador_filiais` 2, `profiles` 4, `senhas_acesso`
     1, `unidades_apelidos` 2, `v_estoque_atual` 1. A allow-list da ficha tem seis nomes e não cobre `unidades_apelidos`
     nem `v_estoque_atual`;
   - importado por 11 arquivos: as 4 páginas de `admin/`, 3 de `dev/`, a tabela de usuários e as actions `admin`, `dev` e
     `unidades-apelidos`.
10. **O Auth administrativo, por arquivo.** `actions/admin.ts`: `generateLink` ×2, `getUserById` ×1, `updateUserById` ×1
    (o ban). `actions/dev.ts`: `deleteUser` ×1, `updateUserById` ×2 (o e-mail; o ban depois de apagar).
    `queries/admin.ts`: `listUsers` ×2, `getUserById` ×1. O censo `superficie-admin.test.ts` tem 6 arquivos.
11. **As policies de `profiles`, em produção.** "atualiza proprio perfil" (UPDATE, `id = auth.uid()`) e "leitura operador"
    (SELECT, `papel_na_empresa(empresa_legada()) is not null`: sem par, e é a única de `k_piso_legada` no
    `catalogo_policies.sql`). No total: 62 policies em `public` + `storage`, 19 com o piso `papel_atual()`, 55 com função
    de conjunto.
12. **As funções com `empresa_legada()` no corpo** (9):
    - `handle_new_user` → **esta fase**;
    - `e_plataforma`, `existe_outro_admin_ativo`, `dev_checagens_integridade`, `ultima_migracao_aplicada`,
      `checagens_integridade_resumo`, `ledger_de_migracoes`, `checagens_integridade_nucleo` → **F69B** (a plataforma e a
      decisão 14 da F67);
    - `empresas_com_modelo_de_termo` → decisão 7 do plano, permanente até os termos voltarem.

    As que citam `e_plataforma()` (4): `papel_na_empresa`, `apagar_usuario`, `encerrar_sessoes_usuario`,
    `registrar_limpeza_termos_sem_linha`. Em `public`: 125 funções, 74 `security definer`, 2 executáveis por `anon`.
    `auth.users` tem índice por e-mail.
13. **As senhas, em produção.** 5 `scrypt` ativas e 1 `bcrypt` revogada (a de prova da F68B): os gestores ainda não têm
    senha nova. `listarSenhasAcesso` lê com o client administrativo, sem recorte de empresa, e a tela não mostra o formato.
    O Zod (`validators/senha.ts`) já diz 8 caracteres no mínimo e 72 bytes no máximo; `senha_acesso_criar` recusa a sexta
    ativa; o comentário de `testar-senha-dialog.tsx` ainda fala de scrypt.
14. **As contagens no fim da F68B.** 286 arquivos de teste · 9.202 casos; 69 roteiros · 1.432 asserções; injetor 205/205,
    quarentena 2. MATRIZ até o R-ACC-162; `ADR-002` até o §21; `RUNBOOK-BANCO.md` até o Anexo F68B.
15. **As pendências herdadas, fora desta fase.** `VIEW_SESSION_SECRET` na Vercel (o passo do Johnny da F68B); a issue #103
    (o `env` da Parte A do `saude.yml`); a issue #84 (dado de produção). Remeça o estado das duas issues.

---

## As frentes, e por que nesta ordem

O censo vem primeiro porque a ficha está velha em três números (fatos 1, 9 e 12). As travas nascem vermelhas antes do
código (regra 4). O banco vem em duas metades porque o trigger é compartilhado pelo app velho e pelo novo: a expansão faz
o banco servir aos dois, o deploy troca o app, e só então a contração tira a membership legada do trigger. O app entra
entre as duas metades. Os documentos fecham com o código congelado.

---

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F69 do `docs/PLANO-MULTIEMPRESA.md` (§7), na divisão da decisão 01/12-3 do Johnny: a identidade e a
governança de contas por empresa, com as duas contas dev ainda em `membros`. Ao terminar:
- os domínios de login são dado do banco: `empresa_dominios`, com a WAP semeada com os três de hoje. `handle_new_user` não
  tem domínio literal no corpo, e uma trava TS↔SQL compara a lista do TS com o banco;
- o convite cria o vínculo numa empresa só, com o domínio conferido contra a lista daquela empresa; `handle_new_user` cria
  só o `profile` (a membership legada saiu na contração, depois do deploy);
- a conta usada em mais de uma empresa segue as decisões 01/12-1 e 01/12-2: o convite de quem já tem conta em outra
  empresa vincula sem link; o link de acesso é recusado para conta que também é de outra empresa, salvo a plataforma; o
  ban do Auth só entra quando a conta fica sem nenhum vínculo ativo e sai quando o primeiro volta; a troca de e-mail
  segue a mesma regra de conta compartilhada que apagar e encerrar sessões já seguem;
- `src/lib/queries/admin.ts` lê só a empresa informada: toda função recebe `empresaId` sem default; nenhuma enumera o Auth
  (`listUsers` some do repositório); a lista de senhas sai do client administrativo e mostra o formato;
- a policy de leitura de `profiles` tem recorte por empresa: quem lê é membro ativo; quem é lido é colega (membro da mesma
  empresa, mesmo desativado) ou o próprio leitor;
- `fronteira-admin.test.ts` existe e é allow-list;
- provado com duas empresas fictícias no CI: o mesmo e-mail com cargos diferentes em cada uma; desativar em A não fecha
  B; o admin de A não lista, não lê e não gere usuário de B; o convite em B de uma conta de A vincula sem link; o link é
  recusado; a busca por e-mail de B não revela o cargo em A;
- **nada mudou para quem opera a WAP**: a lista de usuários igual por hash (caminho velho × novo), a leitura de perfis
  igual conta a conta, as policies fora de `profiles` byte a byte, o smoke, o conferidor e as 13 checagens iguais (o #84
  travado);
- a ficha F69 reescrita, a ficha F69B nova, e as notas para F70 a F73.

Uma run, um PR de código e um PR de documentação com a tag. Versão `1.78.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §1, §3 e §4, as 10 regras comuns (em especial a 2, estado de repouso; a 4, trava antes da correção; a 8, migration
    nunca se edita; a 10, a ORDEM de rollback);
  - a ficha **F69** inteira no §7, com as notas F66B, F67, F68 e F68B. Ela é a fonte da verdade do objetivo, exceto onde
    esta ordem declara divergência medida (fatos 1, 9 e 12) e onde as decisões 01/12-1, 01/12-2 e 01/12-3 a mudam;
  - as fichas **F68B** (reescrita), **F70**, **F71**, **F72** e **F73**, para saber o que NÃO antecipar.
- `docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`: o cabeçalho, com os **15 fatos medidos** e as
  decisões do Johnny. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md`, e os aninhados `supabase/CLAUDE.md`, `scripts/db/CLAUDE.md` e `src/lib/auth/CLAUDE.md`. As
  regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- **Os moldes:**
  - a **F67** (`docs/PLAN-F67.md`, `docs/RELATORIO-F67.md`): as RPCs de conta por empresa (`0189`), `exigir_gestao_de`, a
    regra "conta de outra empresa, só a plataforma" de `apagar_usuario`/`encerrar_sessoes_usuario`, a catraca da legada;
  - a **F68B** e a **F67C**: expandir e contrair com a contração depois do deploy e da janela remedida; a Skew Protection;
  - a **F66** (a prova em produção "conta a conta", com as claims de um usuário numa transação, saindo só contagem) e a
    **F59** (a doutrina do predicado; `medir-rls.mjs`);
  - a **F63** (`backups_migration` e o classificador de classe) e a **F58** (`chamarRpc`, `linhasDe`/`linhaDe`, as formas
    Zod de `queries/formas/`).

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F67, F67C e F68B), o `ADR-002`
  (§13 a §21), o `ADR-003`, a `docs/MATRIZ-REGRAS.md` (R-ACC-130 a R-ACC-162) e o `docs/INVENTARIO-LEITURAS.md`.
- O código, nesta ordem:
  - as migrations `0001`, `0038`, `0041`, `0057`, `0152`–`0158`, `0185`, `0187`, `0189`, `0211`;
  - `src/lib/auth/{dominios-email,acesso,empresa-legada,papeis}.ts` e os testes deles, `empresa-legada-catraca.test.ts`;
  - `src/lib/queries/admin.ts`, `src/lib/queries/formas/admin.ts`, `src/lib/supabase/superficie-admin.test.ts`;
  - `src/lib/actions/{admin,dev,senhas}.ts`, `src/lib/validators/{admin,senha}.ts`, os testes das actions;
  - `src/app/(app)/admin/{usuarios,senhas}/**`, `src/app/(app)/dev/**`, `src/components/admin/**` (o diálogo do convite, a
    tabela de usuários, as senhas);
  - os roteiros `supabase/tests/{cargo_dev,cargo_por_empresa,dominios_login,isolamento_tenant,catalogo_policies,
    catalogo_secdef,seguranca_catalogo,_asserts}.sql`, `supabase/ci/bootstrap-*.sql`, os `f6*_rollback.sql`;
  - `scripts/seed.ts`, `scripts/smoke/smoke-prod.mjs`, `scripts/formas/conferir.mts`, `scripts/perf/medir-rls.mjs`,
    `scripts/db/{classificar-migration,mutacoes,run-mutation-tests,corpo-vigente,diff-tipos}.mjs` e
    `.github/workflows/{ci,saude}.yml` (só leitura).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 15 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a primeira migration é a `0218`, e a versão é `1.78.0`;
- **fatos 3 e 4**: as identidades por cargo e situação, nos dois bancos, só contagem. Viram a linha de comparação do fim;
- **fato 5**: o md5 do `handle_new_user` vivo, nos dois bancos;
- **fato 6**: o censo exato dos roteiros e scripts que contam com a membership do trigger;
- **fatos 7 a 10**: o censo completo de `queries/admin.ts` e de cada chamada ao Auth administrativo, inclusive as que este
  cabeçalho não listou;
- **as 13 checagens**, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

E confira uma coisa que ninguém mediu: se o auto-cadastro (signup público) está desligado no Supabase Auth dos dois
projetos. Pela documentação oficial e pelo que o MCP ou o painel permitirem ler; sem como conferir, escreva isso no plano.
Hoje um signup com domínio aceito nasceria operador da WAP pelo trigger; depois da contração, nasce sem vínculo nenhum.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos. O CI é
  a autoridade.
- `node scripts/perf/medir-rls.mjs` para as formas do predicado de `profiles` (no ensaio, depois em produção, só leitura).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f69-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs` e
  `generate_typescript_types`.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair`
nem `db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F69.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 15 fatos remedidos**, com cada divergência contra a ficha anotada, e o estado do auto-cadastro no Auth.
- **A tabela-verdade de `queries/admin.ts`**, função a função, sem linha sem destino: o que lê hoje (relação, client,
  filtro de empresa), quem chama (arquivo:linha e a guarda), o que lê depois (relação ou RPC, client, `empresaId`), e a
  prova.
- **A tabela-verdade do Auth administrativo**, chamada a chamada (fato 10, completado): o que faz, se age sobre a CONTA ou
  sobre a empresa, a regra depois desta fase (01/12-1, 01/12-2, a regra da `0189`), quem decide (o banco responde; o app
  só executa a chamada do Auth) e como falha.
- **A tabela-verdade do convite**: cada caso (conta nova; conta só desta empresa; conta só de outra empresa; conta desta e
  de outra; conta sem vínculo nenhum; domínio não aceito nesta empresa; alvo dev; quem convida é a plataforma), com o que
  o banco devolve, o que o app faz (vínculo, link, nenhum dos dois) e a mensagem.
- **A tabela-verdade das TRAVAS**: o que cada trava tocada exige hoje e depois, com a contagem.
- **O censo da contração do trigger** (fato 6): arquivo a arquivo, quantos inserts, e o helper que passa a criar a
  membership explicitamente.
- **O desenho**, com as decisões 1 a 20 de "Autonomia" tomadas por escrito.
- **A ordem das migrations** (a expansão antes do deploy; a contração depois) e **a ordem de rollback** (o inverso do
  apply), também no rodapé de cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f69-evidencias/antes/`:
  - as identidades dos fatos 3 e 4 (só contagem);
  - o md5 de `qual`/`with_check` de TODAS as policies e do `prosrc` de TODAS as funções de `public`, com assinatura;
  - a leitura de perfis **conta a conta** (o molde F66): para cada conta, quantos perfis ela enxerga hoje. Só a contagem
    por conta, sem id;
  - **a régua da lista de usuários**: o md5 do conjunto ordenado (id, cargo, situação, banido, último acesso, md5 do
    e-mail) que a tela monta hoje, pelo caminho velho (`main`, com `listUsers`). Só o md5 e o tamanho; nada da lista vai
    para o disco. O script lê o `.env.local` por `--env-file`; você não abre o arquivo;
  - as senhas por formato e status; as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados
    por nível e nome.

  Só contagem, nome de objeto de esquema, texto de esquema, configuração e hash.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f69-evidencias/B-travas/`. Fica vermelha no
PR em rascunho e verde no commit seguinte (o molde das F64 a F68B).
- **`src/lib/validators/dominios-sql.test.ts`** (TS↔SQL): a lista do TS é igual à do seed da migration (e, no CI, à da
  tabela); a âncora é `create or replace function public.handle_new_user`, nunca `function public.handle_new_user` (a
  armadilha da `0038`/`0041`, fato 5); e o corpo vigente do `handle_new_user` (pelo `corpo-vigente.mjs`) não contém domínio
  literal nem `ilike`. Hoje reprova (não há tabela; há três literais).
- **A asserção de catálogo** no CI: o `prosrc` do `handle_new_user` não cita domínio literal, e cita a tabela. Hoje reprova.
- **`src/lib/queries/fronteira-admin.test.ts`**, allow-list (a decisão 12): falha em qualquer `.from('X')` fora da lista,
  em qualquer `auth.admin.<método>` fora da lista nominal com motivo, em `listUsers` em qualquer lugar de `src/`, e em
  função exportada sem `empresaId` obrigatório. Hoje reprova.
- **A trava do link de acesso** (mesa): nos dois caminhos que chamam `generateLink('recovery')`, a chamada só acontece
  depois da resposta do banco de que a conta não é de outra empresa (ou de que quem opera é a plataforma), e a falha da
  leitura recusa. Hoje reprova (não há essa leitura).
- **A trava do ban** (mesa): `updateUserById` com `ban_duration` só depois da resposta do banco de que a conta ficou sem
  vínculo ativo; reativar ou vincular tira o ban só quando a conta tinha ficado sem nenhum. Hoje reprova (o ban é
  incondicional).
- **Os roteiros de duas empresas** (decisão 15): no `cargo_dev.sql` estendido ou num roteiro novo
  (`identidade_por_empresa.sql`, decida). Hoje reprovam (as funções não existem).

### Frente C: o banco (migrations `0218`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK). O `handle_new_user` recriado passa a
  `search_path = ''` também;
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para cada função recriada, com motivo e migration;
- toda coluna `text` nova com teto (F66B), e a tabela nova classificada nos catálogos.

Sem `update`/`delete`/backfill de negócio, sem tocar policy fora de `profiles`, sem `cascade`, sem DDL dinâmica, sem tocar
`membros`, `plataforma_admins`, `e_plataforma()`, `papel_atual()` nem as funções de conjunto (F69B). As únicas linhas
escritas por migration são as três do seed de domínios da WAP.

**A EXPANSÃO** (aplicada antes do deploy). A proposta, e a ordem final é sua, escrita:
1. **`empresa_dominios`** e o seed da WAP (decisões 1 e 2), com a RLS, a policy de leitura e a classificação.
2. **A função de domínio** (decisão 2): uma só, usada pelo trigger, pelo vínculo e pela troca de e-mail.
3. **As leituras de conta por empresa** (decisões 7 e 8): a busca por e-mail sem enumerar e a lista de contas da empresa,
   as duas `security definer`, guardadas por `e_admin_na(p_empresa)`, lendo `auth.users` de forma pontual.
4. **O vínculo** (decisões 5 e 6): a RPC que cria a membership numa empresa, com o domínio daquela empresa, o cargo, as
   filiais e as regras de dev.
5. **A resposta da conta** (decisão 9): a desativação e a reativação passam a devolver se a conta ainda tem vínculo ativo
   em alguma empresa (só o booleano).
6. **A lista de senhas por empresa** (decisão 14): a leitura sem hash, com o formato derivado, por `e_admin_na(p_empresa)`.
7. **A policy de leitura de `profiles`** (decisão 13): `alter policy`, a única policy desta fase.
8. **O `handle_new_user` da expansão** (decisão 4): o domínio pela tabela, a membership legada AINDA criada (o app velho
   depende dela).

**A CONTRAÇÃO** é uma migration SEPARADA, aplicada só na Frente G, depois do deploy e da janela: o `handle_new_user` cria
só o `profile`. No mesmo commit dela: o helper dos roteiros e o `scripts/seed.ts` (fato 6), os catálogos e o rollback.

### Frente D: o app
- **`queries/admin.ts` escopado** (decisões 7, 8 e 11): cada função recebe `empresaId` obrigatório; os chamadores passam
  `empresaDaOperacao()` (destino F70 na catraca). `lerContasAuth` e o laço de `perfilPorEmail` somem; a lista de usuários
  e a busca por e-mail vêm das RPCs da Frente C. As leituras pelo client de sessão ganham o filtro de empresa explícito.
  `listarSenhasAcesso` sai do client administrativo.
- **O convite** (decisões 5 e 6), com a decisão por caso num módulo puro (`src/lib/auth/convite.ts`, o nome da ficha),
  testável na mesa: dada a resposta do banco, qual caminho (vincular; vincular e gerar o link de convite; gerar o link de
  recuperação; recusar) e qual mensagem. `convidarUsuario` e `gerarLinkDeAcesso` passam pelo mesmo módulo. O resultado da
  action ganha o caso "vinculado sem link", e o diálogo mostra a mensagem dele.
- **A desativação** (decisão 9): `definirStatusUsuario` só bane quando o banco responde que a conta ficou sem vínculo
  ativo, e só tira o ban quando ela tinha ficado sem nenhum. O vínculo novo numa conta banida tira o ban.
- **A troca de e-mail** (decisão 10): o domínio conferido pelo banco, e a regra de conta compartilhada.
- **As senhas** (decisão 14): a lista pela leitura nova, com o formato visível; o texto da tela alinhado ao que o banco
  recusa; o comentário de scrypt corrigido.
- **A tela**: só o que o comportamento novo exige (decisão 18). Sem seletor de empresa e sem empresa visível (F70).
- **A catraca da legada**, `superficie-admin.test.ts`, `rpc-unica-porta.test.ts`, os mapas de RPC e as formas Zod
  atualizados no mesmo commit de cada mudança, com o destino escrito.

### Frente E: os roteiros, o rollback e o injetor
- **A prova de duas empresas** (decisão 15), nos roteiros, com fixtures fictícias.
- **`dominios_login.sql`** passa a ler a tabela, com os casos de hoje (caixa, nulo, domínio de fora, sufixo parecido,
  vizinho, no meio do endereço, subdomínio) e os novos (domínio de outra empresa no vínculo; `_` e `%` no endereço não
  servem de curinga).
- **`isolamento_tenant.sql`**: os perfis de B invisíveis a quem é só de A; a busca por e-mail e a lista de contas de B não
  devolvem nada de A além do booleano "tem vínculo em outra empresa".
- **Os catálogos**: `catalogo_policies` (`profiles` sai de `k_piso_legada` para a forma nova, coerente com a F72),
  `catalogo_secdef` (as funções novas), `seguranca_catalogo`, a tabela nova classificada.
- **O helper da contração** (fato 6): uma função de fixture que cria a conta E a membership, usada pelos 35 roteiros, no
  commit da migration de contração.
- **O rollback**: `supabase/rollback/F69-desfaz.sql` desfaz a contração (o trigger da expansão) e a expansão (o
  `handle_new_user` da `0153`, a policy de `profiles` da `0187`, o `drop` das funções e da tabela, nesta ordem), ensaiado
  por `supabase/tests/f69_rollback.sql` até a impressão do catálogo de antes da `0218`, com o irmão de mesa
  `rollback-f69.test.ts`. Os rollbacks F62 a F68B medidos no CI com a F69 no lugar. A ordem: revert do PR de código e
  deploy primeiro, `F69-desfaz.sql` depois.
- **O injetor** (decisão 16).

### Frente F: os documentos
- **A ficha F69, reescrita** no `PLANO-MULTIEMPRESA.md`: a divisão da decisão 01/12-3, o escopo real, os números medidos,
  as divergências (fatos 1, 9 e 12), a linha da tabela de fases e a entrega real. A ficha de origem fica preservada
  embaixo, como a F68 fez.
- **A ficha F69B, nova** (decisão 19).
- **As notas** para a **F70** (os domínios da empresa na tela e na validação do formulário de convite; a empresa da
  sessão no convite, na lista de usuários e na de senhas; "tirar da empresa" como ação de tela), a **F71** (as frases do
  `CLAUDE.md` da raiz que esta fase deixou velhas: "Login = domínios corporativos (`dominios-email.ts`)", o convite, o
  ban; só listadas — **este arquivo não é editado aqui**), a **F72** (`profiles` com a forma nova) e a **F73**.
- **MATRIZ**: a emenda F69 a partir do R-ACC-163. Ela fixa: o domínio por empresa e o casamento exato; o convite cria o
  vínculo; a conta compartilhada (o link e o ban); a leitura de perfis por colega; `queries/admin.ts` por empresa e sem
  enumerar o Auth.
- **ADR e RUNBOOK**: o `ADR-002` ganha o §22 (o que é da conta e o que é da empresa; por que as decisões de Auth ficam no
  app com a resposta do banco e falham fechadas; a divulgação mínima da busca por e-mail). O `RUNBOOK-BANCO.md` ganha o
  **Anexo F69**: "acrescentar um domínio a uma empresa" e "a conta compartilhada: o que cada ação faz".
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/lib/auth/CLAUDE.md`: `dominios-email.ts` deixa de ser "sem
  teste automático"; `convite.ts`; `supabase/CLAUDE.md`). O da raiz, não.
- **A ajuda**: o texto sobre convite, link de acesso e desativação, se ele afirmar o comportamento antigo. Confira as
  asserções `toContain` antes de mexer.
- **`docs/INVENTARIO-LEITURAS.md`** (as leituras de conta) e **os índices** (`docs/README.md`, `docs/prompts/README.md`).
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (01/12-1, 01/12-2, 01/12-3 e as herdadas que esta fase aplica) e as
  vinte da fase.

### Frente G: o fechamento, nesta ordem
1. `1.78.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código:
   `cobertura-changelog.test.ts`); entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE
   OPERADOR e o efeito real. Por exemplo:
   - em Senhas de acesso, cada senha mostra se é do formato antigo (que não abre mais) ou do atual;
   - a lista de usuários passou a buscar e-mail e último acesso só das pessoas desta empresa;
   - convidar alguém que já tem conta no sistema dá acesso a esta empresa sem gerar link: a pessoa entra com a senha que
     já usa.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F69.md`. Depois dele, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes: o "antes" refeito;
   - as migrations da EXPANSÃO, uma a uma. Depois de cada uma: o md5 de cada função nova = o do CI; as policies fora de
     `profiles` e as funções fora da fase byte a byte;
   - depois, **a prova viva** (decisão 17): a leitura de perfis conta a conta (divergência 0); as leituras de conta com as
     claims de um admin do ensaio, numa transação com rollback, só contagem; o domínio pela tabela com inserts em
     `auth.users` DENTRO de transação com rollback (no ensaio, só); o `notify pgrst`; os advisors; as 13 checagens
     iguais; o conferidor com 0 recusadas;
   - a migration de CONTRAÇÃO no ensaio vem só depois do deploy (passo 9), junto com a de produção.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as da EXPANSÃO com as mesmas provas de catálogo, migration a
   migration. Depois da última:
   - a leitura de perfis conta a conta, com as claims de cada uma das 14 contas vivas numa transação com rollback: a
     divergência entre a forma velha e a nova é 0, e só a contagem sai do banco;
   - as leituras de conta com as claims da conta dev do Johnny (13/11-1), numa transação com rollback: só contagens (a
     lista de contas da WAP tem o tamanho do fato 3);
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - os advisors; as 13 checagens iguais; a paridade ensaio × produção do catálogo.

   Smoke, conferidor, checagem ou conta a conta reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge,
   com o registro no topo do relatório.
7. Ata e `docs/RELATORIO-F69.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes,
   logo depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.78.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha;
   - **a régua da lista de usuários**: o md5 do conjunto montado pelo caminho NOVO = o do "antes" (pelo caminho velho).
     Se o dado andou entre as duas medições (um login muda o último acesso), explique com contagem e meça de novo os dois
     caminhos no mesmo minuto.
9. **A CONTRAÇÃO** (decisão 4), nos dois bancos, ensaio primeiro, depois da janela escrita na decisão 4: o catálogo (o
   `handle_new_user` sem a membership; nada mais mudou); as 13 checagens; o smoke de novo. Nenhuma conta é criada para
   provar a contração em produção: a prova é o CI e o ensaio (com transação e rollback).
10. **A Parte B** do `saude.yml` disparada à mão:
    - a deriva sem pendente;
    - as 13 checagens iguais aos números travados;
    - qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios").

    Nenhuma captura de tela de produção.
11. Um PR SÓ de documentação com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.78.0` vai no merge dele,
    o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - a plataforma fora de `membros`, `e_plataforma()`, `papel_atual()`, as quatro funções de conjunto,
    `existe_outro_admin_ativo` e o default legado dela, `membros_guarda_dev` e o cargo dev, os 6 vínculos das contas dev, as
    funções de observabilidade com a legada (fato 12), o nome das contas de plataforma na leitura de perfis (**F69B**);
  - a empresa da sessão, o seletor, a tela de domínios, a validação do formulário pelos domínios da empresa, a empresa
    escolhida ao criar senha, a ação de tela "tirar da empresa" (**F70**);
  - o `CLAUDE.md` da raiz (**F71**); o piso e a sua revogação (**F72**); o piloto (**F73**).
- **O que esta ordem acrescenta:**
  - qualquer escrita de identidade em produção fora das migrations: convidar, vincular, desativar, reativar, gerar link,
    banir, trocar e-mail, apagar conta, criar ou revogar senha. Nem para provar;
  - mudar o cargo, a situação ou os vínculos de qualquer conta viva;
  - derrubar `profiles.papel`/`profiles.ativo` (backlog);
  - policy existente fora de `profiles "leitura operador"` (md5 byte a byte);
  - Storage, Realtime, a porta pública (`relatorio_publico_*`, `anon`);
  - `update`/`delete`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F68B, R-ACC-95, ou pôr
    exceção nominal sem motivo;
  - `.github/workflows/**` e a proteção da `main` (o env da Parte A, issue #103, continua fora);
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows, a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F69.md` tem: os 15 fatos remedidos e o estado do auto-cadastro; as tabelas-verdade de `queries/admin.ts`, do
   Auth administrativo, do convite e das travas, sem linha sem destino; o censo da contração; as vinte decisões; a ordem
   das migrations e a de rollback. Ele é anterior ao primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com a leitura de perfis conta a conta e a régua da
   lista de usuários. Só números, nomes e textos de esquema, configurações e hashes.
4. As migrations começam na `0218`, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo commit. As
   recriações estão em `RECRIACOES_AUTORIZADAS` com motivo. Não há `update`/`delete`/backfill de negócio, policy tocada fora
   de `profiles`, `cascade`, DDL dinâmica nem nome-sem-prefixo repetido. As únicas linhas escritas por migration são as
   três do seed de domínios.
5. **Os domínios**: `empresa_dominios` existe, com CHECK de forma e teto, RLS e classificação; a WAP tem os três de hoje;
   o casamento é por sufixo exato com `@`, sem curinga; o `handle_new_user` vivo nos dois bancos não tem domínio literal;
   `dominios-sql.test.ts` verde com a âncora certa; `dominios_login.sql` verde pela tabela.
6. **O vínculo**: a membership nasce do convite, numa empresa, com o domínio daquela empresa; o `handle_new_user` vivo nos
   dois bancos cria só o `profile` (depois da contração); o convite funcionou nos três estados (banco velho com app novo
   não existe; banco da expansão com app velho; banco da expansão e da contração com app novo), provado no CI.
7. **A conta compartilhada** (01/12-1, 01/12-2): no CI, com duas empresas fictícias, o convite em B de uma conta de A
   vincula sem link; o link de acesso é recusado para conta de A e B, salvo a plataforma; desativar em A mantém B e não
   bane; desativar o último vínculo ativo bane; reativar ou vincular tira o ban; a troca de e-mail de conta de outra
   empresa é recusada, salvo a plataforma. Na mesa, os dois caminhos de link e o ban esperam a resposta do banco e falham
   fechados.
8. **`queries/admin.ts`**: toda função exportada recebe `empresaId` sem default; `listUsers` não aparece em `src/`; a
   lista de senhas não usa o client administrativo; as leituras com `EMPRESA_LEGADA_ID` no arquivo são 0 (a empresa vem
   do chamador, contado na catraca); `fronteira-admin.test.ts` verde, allow-list.
9. **A leitura de perfis**: a forma nova está no ar nos dois bancos; a divergência conta a conta é 0 nos dois; no CI, quem
   é só de A não lê perfis de B, o desativado não lê, o colega desativado continua legível, o nome do autor de toda linha
   visível continua legível; a forma segue a doutrina da F59 e foi medida.
10. **A prova de duas empresas** do critério 7 e mais: o mesmo e-mail com cargos diferentes em A e B (`papel_na_empresa`,
    `pode_escrever_unidade`); o admin de A não lista nem gere usuário de B; a busca por e-mail de B não devolve o cargo em
    A; a trava do último administrador continua por empresa.
11. **Nada mudou para quem opera a WAP**: a régua da lista de usuários igual (caminho velho × novo); a leitura de perfis
    igual conta a conta; as policies fora de `profiles` e as funções fora da fase byte a byte; o smoke com 0 falha; o
    conferidor com 0 recusadas; as 13 checagens nos números travados; as identidades dos fatos 3 e 4 iguais no fim.
12. Os advisors de segurança não ganharam nada que não esteja declarado. A paridade ensaio × produção do catálogo fecha.
13. O rollback está em `supabase/rollback/F69-desfaz.sql`, foi ensaiado no Postgres do CI, e a ordem (revert do app
    primeiro) está escrita. Os rollbacks F62 a F68B foram medidos com a F69 no lugar.
14. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no
    número exato (205 → N), com o porquê datado, e a quarentena abaixo de ⅓.
15. `database.ts` mudou SÓ no que esta fase mudou, e `db:types:diff` está verde.
16. A tela mudou só no que o comportamento exige (decisão 18), com fotos fictícias antes e depois.
17. Os documentos estão feitos: a ficha F69 reescrita, a ficha F69B nova, as notas F70/F71/F72/F73, a MATRIZ (F69), o
    `ADR-002` §22, o `RUNBOOK-BANCO.md` (Anexo F69), os aninhados tocados, a ajuda, o inventário, os índices e a ata.
18. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**`, o `CLAUDE.md` da raiz, `membros` e
    `plataforma_admins` (estrutura e linhas), as policies fora de `profiles`, a porta pública e as senhas. Nenhum número
    de linha de base subiu.
19. `package.json` em `1.78.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.78.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
20. As sabotagens A a J estão com saída real em `docs/f69-evidencias/`.
21. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash, token, senha, texto de linha, a `amostra` das
    checagens) em migration, teste, roteiro, evidência ou log. Da produção, só números, nomes de esquema, textos de
    esquema e hashes. Ninguém abriu o `.env.local`. Os domínios da WAP no seed são os três que já estão no código.
22. `docs/RELATORIO-F69.md` segue o padrão F45 a F68B, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, mais de 9.200 casos) e `npm run build` rodam uma vez,
antes de congelar o SHA, e de novo só se o código mudar depois disso. Tudo o que é SQL (roteiros, injetor, `db:types:diff`)
passa pelo `banco-sem-docker` do PR, e cada push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a
causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada
disto:
- alargar a allow-list da fronteira para caber um caso que devia reprovar, ou pôr exceção sem motivo;
- trocar detecção por `skip`;
- afrouxar um catálogo, o classificador, a guarda de topo, R-ACC-95 ou a doutrina do predicado;
- subir a linha de base;
- mudar uma asserção existente sem a declaração no relatório (as que contam com a membership do trigger mudam de forma na
  contração: declare cada arquivo);
- devolver `listUsers` "só por enquanto", ou um default de empresa numa função de `queries/admin.ts`.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva limpa libera o apply de
produção. Produção com o catálogo, o conta a conta, o smoke e o conferidor limpos libera o merge. A régua da lista de
usuários igual depois do deploy libera a contração. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f69-evidencias/`:
- **Sabotagem A, o domínio literal.** Um `ilike` com domínio de volta ao `handle_new_user`: a trava TS↔SQL e a asserção de
  catálogo acusam.
- **Sabotagem B, o curinga.** O casamento trocado por `like '%' || dominio`: o roteiro acusa (um endereço com `_` ou `%`
  passa a casar com um domínio que não é o dele).
- **Sabotagem C, o vínculo na empresa errada.** O vínculo conferindo o domínio pela união das empresas, e não pela
  empresa do convite: o roteiro acusa (um e-mail aceito só em A vira membro de B).
- **Sabotagem D, o trigger que vaza.** A contração desfeita (o trigger volta a criar a membership legada): o roteiro acusa
  (uma conta convidada por B nasce membro da WAP).
- **Sabotagem E, o link alheio.** O caminho do link de recuperação sem a resposta do banco: a trava de mesa acusa; a
  resposta do banco forjada para "não é de outra empresa" com a conta de A e B: o roteiro acusa.
- **Sabotagem F, o ban global.** O ban incondicional de volta em `definirStatusUsuario`: a trava de mesa acusa.
- **Sabotagem G, a enumeração.** `listUsers` de volta em `queries/admin.ts`, ou uma função sem `empresaId`: a fronteira
  acusa.
- **Sabotagem H, o perfil de fora.** A policy de `profiles` sem o recorte de colega: o roteiro acusa (quem é só de A lê
  perfis de B).
- **Sabotagem I, a busca que conta demais.** A busca por e-mail devolvendo o cargo da conta em outra empresa: o roteiro
  acusa.
- **Sabotagem J, o rollback.** `F69-desfaz.sql` devolve o catálogo à impressão de antes da `0218`. Os rollbacks F62 a F68B
  com a F69 no lugar, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon` (2 → 2); o universo de `definer_sem_tenant`;
  - policies (md5: só `profiles` muda);
  - advisors por nível e nome;
  - as identidades dos fatos 3 e 4 (iguais);
  - a leitura de perfis conta a conta (divergência 0); a régua da lista de usuários (igual);
  - as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F69 no §7 do plano, menos as divergências que esta ordem declara e o que a decisão 01/12-3 manda para a
   F69B;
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
- **01/12-1, o convite de quem já tem conta em outra empresa**: cria o vínculo nesta empresa e não gera link; o link de
  acesso (o reenvio do convite e o "Gerar novo link de acesso") é recusado para conta que também pertence a outra
  empresa, salvo a plataforma.
- **01/12-2, o bloqueio de login**: desativar vale só na empresa; o ban do Auth só entra quando a conta fica sem nenhum
  vínculo ativo e sai quando o primeiro volta.
- **01/12-3, a divisão**: esta fase é a identidade e a governança com as contas dev em `membros`; a saída da plataforma é
  a F69B.
- **Herdadas, aplicadas aqui**: a decisão 6 do plano; 13/11-1 ("dev sou só eu"); 13/11-2 (expandir e contrair); 13/11-3
  (o #84 travado, nada de consertar dado); 12/11-3 (as contas dev contam na trava do último administrador); F67 (a
  empresa da operação até a F70; a trilha com a empresa ALVO); F66B (texto novo com teto); 16/11-4 (o seed de duas
  empresas no backlog).

**As vinte decisões que esta fase precisa tomar por escrito:**
1. **A tabela de domínios.** A proposta: `empresa_dominios (empresa_id, dominio)`, chave composta, FK para `empresas`. O
   `dominio` guardado em minúsculas, começando por `@`, só com `[a-z0-9.-]` depois dele, com teto de comprimento (F66B) e
   CHECK de forma. Um domínio pode estar em mais de uma empresa: é o caso `@stefanini.com`, cuja equipe opera para a WAP e
   pode operar para um próximo cliente. RLS ligada; a leitura, decida (a proposta: admin da empresa); escrita por
   ninguém pela API nesta fase (só migration ou SQL da plataforma; a tela é F70). Classifique nos catálogos.
2. **O casamento.** Uma função só, usada pelo trigger, pelo vínculo e pela troca de e-mail: `lower(btrim(email))` termina
   exatamente com o domínio, que começa com `@`. Sem `like`/`ilike` com padrão: o `_` e o `%` são curingas. O trigger
   aceita o e-mail se o domínio estiver na lista de ALGUMA empresa (ele não sabe de qual convite veio); o vínculo exige a
   lista da empresa do convite.
3. **A trava TS↔SQL.** `DOMINIOS_OPERADOR` passa a ser o espelho da lista da WAP até a F70, e a trava confere: o TS = o
   seed da migration; o seed = a tabela no CI; o `handle_new_user` vigente sem domínio literal. A âncora é `create or
   replace function public.handle_new_user` (fato 5). Escreva o destino do TS na F70 (a tela e o formulário passam a ler
   a lista da empresa).
4. **O `handle_new_user` em duas etapas** (13/11-2). Na expansão: o domínio pela tabela, a membership legada mantida (o
   app velho a usa para gravar o cargo). Na contração: só o `profile`. Escreva a janela antes de medir: o deploy pronto, a
   Skew Protection da Vercel esgotada (o molde da F67C) e nenhum convite em voo (a contagem de `convite_gerado` em
   `eventos_admin` nos últimos minutos, só o número). O helper dos 35 roteiros e o `scripts/seed.ts` mudam no commit da
   contração (fato 6). Sem a contração, um convite da empresa B criaria a conta como operador da WAP: ela não é opcional.
5. **O vínculo.** A proposta: uma RPC `security definer` por empresa (nome seu; `vincular_conta(p_empresa, p_alvo, p_papel,
   p_filiais)`, por exemplo), com a sessão de quem convida. Ela confere: sessão; empresa; `e_admin_na(p_empresa)`; o alvo
   não é quem chama; o perfil existe e não está arquivado; o e-mail do alvo (lido de `auth.users`) casa com um domínio da
   empresa; o cargo dev só com `e_dev_na(p_empresa)`; as filiais são da empresa. Cria a membership com o cargo e as
   filiais pela `estoque.gestao_usuarios`, como as RPCs da `0189`. Grava a trilha com a empresa ALVO. O caso da janela da
   expansão: uma conta recém-criada pelo trigger velho já tem a membership legada (operador, sem filial). Decida como o
   vínculo a trata sem abrir uma porta para "reconvidar" quem já é membro com outro cargo (as travas de autoproteção vivem
   em `editarUsuario`), e prove os três estados do critério 6.
6. **O link de acesso** (01/12-1). Os dois caminhos que chamam `generateLink('recovery')` (o reenvio do convite e
   `gerarLinkDeAcesso`) passam por uma pergunta ao banco ANTES da chamada: a conta tem membership em outra empresa? Se
   tem, recusa, salvo a plataforma. A regra do dev de hoje continua. O link de convite de conta NOVA não muda. Uma conta
   sem vínculo nenhum (convite que falhou no meio) pode receber o link. A falha da leitura recusa (falha fechada). A
   mensagem diz o que fazer, sem dizer qual é a outra empresa.
7. **A busca por e-mail sem enumerar.** A proposta: uma função `security definer` (nome seu) guardada por
   `e_admin_na(p_empresa)`, que lê `auth.users` pelo e-mail (há índice, fato 12) e devolve só o necessário: o id; se é
   membro desta empresa (cargo e situação); se tem membership em OUTRA empresa (o booleano, nunca qual); se é dev ou
   plataforma; se nunca entrou. Nada além disso sai de outra empresa. Escreva a divulgação mínima no `ADR-002` §22.
   `perfilPorEmail` passa a chamá-la.
8. **A lista de usuários sem `listUsers`.** A proposta: uma função `security definer` guardada por `e_admin_na(p_empresa)`
   que devolve, para os membros (qualquer situação, conta não arquivada) da empresa, o e-mail, o último acesso e se está
   banido. A alternativa é `getUserById` por membro: meça as duas no ensaio e escreva. `lerContasAuth` some. O aviso de
   "Auth não respondeu" continua coerente com o que a tela mostra hoje.
9. **O ban** (01/12-2). A proposta: as RPCs de situação passam a devolver, na mesma transação, se a conta ainda tem
   membership ativa em alguma empresa (só o booleano), com uma trava advisory por conta contra a corrida de duas empresas
   ao mesmo tempo. O app só bane quando a resposta é "nenhuma" e só tira o ban quando a conta tinha ficado sem nenhuma (a
   reativação e o vínculo novo). Se a resposta não vier: não bane, registra a falha e avisa (a membership desta empresa já
   fechou o acesso a ela; banir sem saber trancaria a pessoa fora das outras). Apagar a conta continua como está (`0189`).
10. **A troca de e-mail.** O domínio novo conferido pela função da decisão 2, contra a empresa da operação. A conta com
    membership em outra empresa: só a plataforma troca o e-mail, a mesma regra que apagar e encerrar sessões já seguem.
    Avalie um gatilho de UPDATE de e-mail em `auth.users` que confira o domínio no banco (hoje o trigger só cobre INSERT,
    fato 5): se entrar, ele cobre o painel do Supabase também; escreva o porquê da escolha.
11. **`queries/admin.ts` escopado.** Toda função exportada recebe `empresaId` obrigatório, sem default. Os chamadores
    passam `empresaDaOperacao()`, contados na catraca com destino F70. As leituras pelo client de sessão ganham
    `.eq('empresa_id', empresaId)` mesmo onde a RLS já corta (a fronteira não depende de policy). `idsDeAdminsAtivos` e
    `getEstadoUsuario` continuam pelo client administrativo, se o motivo de hoje (a trava do último administrador não pode
    depender de policy) continuar valendo: escreva.
12. **`fronteira-admin.test.ts`.** Allow-list desde o nascimento: `.from` por client (o administrativo e o de sessão em
    listas separadas), derivada do censo (oito relações hoje, fato 9, e não as seis da ficha), cada nome com motivo;
    `auth.admin.<método>` em lista nominal com motivo, para `queries/admin.ts` e para as actions de conta; `listUsers` em
    lugar nenhum de `src/`; nenhuma função exportada sem `empresaId`. O `superficie-admin.test.ts` com os motivos
    atualizados.
13. **A leitura de perfis.** Quem lê é membro ativo de alguma empresa; quem é lido é colega (tem membership, de qualquer
    situação, numa empresa em que quem lê é membro ativo) ou é o próprio leitor. A forma pela doutrina da F59 (conjunto
    içado, `id = any (array (select …))`), medida com `medir-rls.mjs` no ensaio e em produção. Confira que o nome do autor
    de toda linha visível continua legível: os autores são membros da empresa da linha (meça, com contagem); a plataforma
    é da F69B. O catálogo: `profiles` sai de `k_piso_legada` para a forma nova, e a F72 continua sabendo o que apagar.
14. **As senhas.** A lista por empresa por uma leitura nova (sem hash, com o formato `antigo`/`atual` derivado do hash por
    dentro), guardada por `e_admin_na(p_empresa)`; a plataforma lista e gere senhas de qualquer empresa pelo `p_empresa`
    (provado no CI). A tela mostra o formato e diz que a senha antiga não abre mais. O texto de criar senha bate com o que
    o banco recusa (8 caracteres, 72 bytes, 5 ativas por empresa). O comentário de scrypt sai.
15. **A prova de duas empresas.** Nos roteiros, com fixtures fictícias: o mesmo e-mail admin em A e consulta em B; todos os
    casos do critério 7 e do 10; a sessão de quem é só de A contra cada função nova com `p_empresa` de B (42501 ou vazio,
    escreva qual e por quê).
16. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: o
    vínculo pela união dos domínios; o trigger criando a membership legada depois da contração; a busca por e-mail sem a
    guarda de empresa; a resposta de "tem vínculo ativo" ignorando a situação; a policy de `profiles` sem o recorte. Teto
    novo exato (205 → N), ou a ata diz por que não entrou.
17. **A prova viva.** No ensaio: o domínio pela tabela com inserts em `auth.users` dentro de transação com rollback; as
    funções novas com as claims de um admin do ensaio; o conta a conta. Em produção: só leitura, com as claims dentro de
    transação com rollback, saindo só contagem (o molde da F66). Nenhuma conta, vínculo, link ou ban é criado em produção
    para provar nada.
18. **A tela.** Só o que o comportamento exige: o diálogo do convite mostra o caso "vinculado sem link"; as recusas novas
    têm mensagem pt-BR; a lista de senhas mostra o formato. Sem seletor de empresa, sem a empresa escrita na tela, sem
    tela de domínios. Fotos antes e depois por `scripts/design/capturar.mjs`, com dado fictício.
19. **A ficha F69B**, escrita no plano com: a saída das duas contas dev de `membros`; `e_plataforma()` sem membership; o
    que a plataforma vê (as funções de conjunto e `papel_atual()`); `existe_outro_admin_ativo` sem o default legado e o
    lugar da plataforma nessa conta; `membros_guarda_dev` e o cargo dev; os 6 vínculos das contas dev para
    `backups_migration`; as funções de observabilidade com a legada (fato 12); o nome das contas de plataforma na leitura
    de perfis; o seed e as personas; o que esta fase deixou pronto para ela. Os números medidos hoje entram na ficha.
20. **A versão e o texto do registry**: o que o operador nota (a lista de senhas com o formato; o convite de quem já tem
    conta) e o efeito real do resto, em duas frases honestas.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não leia o Gerenciador de
  Credenciais, não abra o `.env.local`.
  - Se só o ENSAIO falhar: nada vai a produção sem o ensaio antes. Entregue tudo o que não depende de banco vivo, com o
    PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o rollback.
  - Se os dois falharem: o mesmo.
- **A leitura de perfis diverge** em alguma conta (ensaio ou produção): é bloqueio do merge. Ache a causa pela contagem,
  corrija em migration NOVA, e refaça. Não aceite "diferença pequena".
- **A régua da lista de usuários diverge** depois do deploy, e não é o último acesso que andou: rollback (revert + deploy
  primeiro), e a causa no topo do relatório.
- **Os números das checagens mudaram** depois da linha travada:
  - se foi a fase: rollback e bloqueio no topo;
  - se não foi (o dado de produção andou sozinho): registre os números (só número), não conserte nada, e declare na seção
    "o que este relatório NÃO prova".
- **A janela da contração não fechou** (um convite em voo, ou o app velho ainda servindo): não aplique a contração.
  Espere e remeça; se não fechar na run, deixe a migration no PR com o comando no topo do relatório. Enquanto a contração
  não entrar, a WAP continua como hoje (o trigger cria a membership legada); declare isso no estado de repouso.
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F69-desfaz.sql` que o CI ensaiou. Esta é a única exceção ao "`execute_sql` só leitura", além das
  transações de prova que terminam em rollback (decisão 17). Se o app novo já estiver no ar, o revert do PR de código e o
  deploy vêm ANTES. Se o classificador barrar o rollback, não reformule: o comando exato vai no topo do relatório.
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
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, uma transação de prova com claims, merge,
  push de tag, disparo de workflow, rollback): registre, não repita, não reformule, siga no que não depende dela e ponha o
  comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Aqui já há
três divergências medidas de saída (fatos 1, 9 e 12), e elas vão no relatório. Declare também o que este prompt acrescenta
à ficha: a divisão F69/F69B (01/12-3); o link de acesso e o ban por conta (01/12-1, 01/12-2); a troca de e-mail; a lista
de senhas por empresa com o formato; a régua da lista de usuários por hash.

# Git e segurança
- **Branch** `f69-identidade-por-empresa`, com commits pequenos e frequentes: o git é o jeito de desfazer depois, porque o
  desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no padrão conventional (`docs(f69): …`,
  `test(f69): …`, `feat(f69): …`, `refactor(f69): …`, `fix(f69): …`, `chore(f69): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`)
  num commit de documentação. O `PLAN-F69.md` vem antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. as migrations da expansão, um commit por migration, com `db:lock`;
  3. os roteiros de duas empresas, `dominios_login.sql`, os catálogos, o rollback;
  4. o app: `queries/admin.ts` escopado, o convite, o link, o ban, a troca de e-mail, as senhas, a fronteira, a tela;
  5. a migration de contração, com o helper dos roteiros, o `scripts/seed.ts` e os catálogos;
  6. o injetor;
  7. os documentos;
  8. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge só acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations da expansão estão aplicadas nos dois bancos, com as provas e o conta a conta;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A migration de contração vai no mesmo PR (o CI a roda), e é aplicada nos bancos depois do deploy. A evidência
  pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  `update`/`delete`/backfill;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, qualquer escrita de identidade (criar conta,
  vincular, desativar, reativar, gerar link, banir, trocar e-mail, apagar, criar ou revogar senha) e qualquer RPC que
  escreva fora do apply e do rollback autorizado; imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio,
  rótulo de senha, hash, token, senha, a `amostra` das checagens ou texto de linha (nem em log, nem em evidência, nem na
  resposta);
- **no Auth:** chamar a API administrativa do Supabase Auth contra produção ou contra o ensaio (`generateLink`,
  `updateUserById`, `deleteUser`, `listUsers`), salvo a leitura do caminho velho da régua da lista de usuários, pelo
  script, que só lê;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot,
  subir número da linha de base, editar o `CLAUDE.md` da raiz.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao
criar um subagente, passe o modelo:
- **haiku**: mapear e ler código, o censo de `queries/admin.ts` e do Auth administrativo (fatos 7 a 10), o censo dos 46
  inserts (fato 6), buscar referências, resumir logs do CI;
- **sonnet**: escrever testes e roteiros a partir de um desenho já escrito, a troca mecânica dos 35 roteiros para o helper,
  a documentação (fichas, MATRIZ, ADR, RUNBOOK, ajuda, inventário) depois do código congelado;
- **opus**: a revisão adversarial final e o cético.

O desenho das funções novas, o `handle_new_user` das duas etapas, a policy de `profiles`, o convite e o ban ficam com
você, sequenciais: eles se cruzam. Em paralelo, só com conjuntos DISJUNTOS de arquivos.

O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, configurações, textos de esquema e hashes (nunca valores de linha, nunca e-mail,
  nunca a `amostra` das checagens, nunca o texto de um log de erro), e que não chama a API administrativa do Auth;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver. Ele trabalha até terminar a parte dele,
  roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **`queries/admin.ts` e o Auth administrativo** (fatos 7 a 10);
- (b) **o trigger, os domínios e o censo da contração** (fatos 5 e 6);
- (c) **`profiles` e os catálogos** (fato 11, `catalogo_policies.sql`, a F72);
- (d) **a documentação oficial** (regra 6): Supabase Auth (a API administrativa, `generateLink`, `ban_duration`, o
  signup público), PostgREST, PG 17, Next 16;
- (e) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F69.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F69.md` e os 22 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Algum caminho cria membership fora da empresa do convite, ou com o domínio de outra empresa? O trigger da contração
  ainda cria alguma?
- Algum caminho chama `generateLink('recovery')` sem a resposta do banco, ou trata a falha da leitura como "pode"?
- Algum caminho bane sem a resposta "nenhum vínculo ativo", ou deixa de tirar o ban quando o primeiro volta?
- A busca por e-mail ou a lista de contas devolve algo de outra empresa além do booleano? Aceita `p_empresa` de quem não
  é admin dela?
- A policy de `profiles` deixa quem é só de A ler perfis de B? Esconde o nome de um autor que o leitor precisa ver?
- Alguma função de `queries/admin.ts` lê sem `empresaId`, ou com default? `listUsers` sobrou em algum lugar?
- O casamento de domínio aceita curinga, caixa diferente ou sufixo sem `@`?
- O convite funciona nos três estados do critério 6? A janela da contração foi medida antes do apply?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência tem valor real de linha ou e-mail?
- Algum arquivo fora do escopo foi tocado (`membros`/`plataforma_admins`/as funções de conjunto, policies fora de
  `profiles`, a porta pública, workflows, o `CLAUDE.md` da raiz)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F69.md`, em pt-BR, no padrão dos relatórios F45 a F68B, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, a contração, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se
  o MCP faltou);
- **o rollback**, sempre: o revert do PR de código + o deploy, e depois o bloco de `F69-desfaz.sql`;
- **a conferência dele**: em Administração › Usuários, as mesmas pessoas, cargos, e-mails e último acesso de antes; em
  Senhas de acesso, as 5 antigas marcadas como formato antigo; no próximo convite real que ele fizer, a pessoa nasce com
  o cargo escolhido;
- as pendências que continuam dele, das fases anteriores (as senhas dos gestores; `VIEW_SESSION_SECRET` na Vercel; o
  `env` da Parte A, issue #103), sem repetir o passo a passo que já está no relatório da F68B;
- conferir `/api/saude` com `1.78.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa e as 13 checagens nos
  números travados;
- o `git diff v1.77.0 v1.78.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F69B**; o diagnóstico do #84 continua como entrega avulsa; o seed de duas
  empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada, a começar pelas três já conhecidas;
- as decisões do Johnny e as vinte decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade de `queries/admin.ts`, do Auth administrativo, do convite e das travas;
- o conta a conta da leitura de perfis e a régua da lista de usuários (antes, depois);
- a contração (a janela, o catálogo depois);
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 22 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (o convite cria o vínculo; a WAP continua a
  única empresa; as contas dev seguem em `membros` até a F69B);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que um convite real em produção cria o vínculo (a prova foi no CI e no ensaio, com transação e rollback);
  - que uma segunda empresa real funciona (não há segunda empresa nos bancos vivos; provado no CI);
  - que o ban e o desbanimento do Auth acontecem em produção como no teste (a API do Auth não foi chamada em produção);
  - que o auto-cadastro está desligado, se não deu para conferir;
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F69B**: a ficha nova inteira (decisão 19);
- **F70**: os domínios na tela e no formulário; a empresa da sessão no convite e nas listas; "tirar da empresa";
- **F71**: as frases do `CLAUDE.md` da raiz (os domínios, o convite, o ban, o visualizador da F68/F68B);
- **F72**: `profiles` na lista do que o piso apaga, se mudou;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; o conta a conta com as memberships
  desativadas; os caminhos sem `.max()` e os pares de tetos da F66B; `movimentacoes.itens_faltantes`; o `savepoint` por
  linha na RPC do import; a paginação keyset; o WARN `multiple_permissive_policies` de `pendencias_item`; a retenção dos
  backups antigos; `senha_testada` no vocabulário da trilha; a URL sem rota em `/r/**`; `scripts/smoke-f19.mjs` segue o
  308; a fila da montagem pela porta.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas
em pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`conta`, `vinculo`, `dominio`, `convite`, `empresa`); utilitários e infraestrutura em
  inglês, como o repositório já faz. Os nomes que o projeto fixou (`handle_new_user`, `membros`, `plataforma_admins`,
  `dominios-email.ts`, `fronteira-admin.test.ts`) ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build e npx tsc --noEmit limpos; docs/PLAN-F69.md existe com as tabelas-verdade de queries/admin.ts, do Auth administrativo, do convite e das travas; package.json em 1.78.0; docs/RELATORIO-F69.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; as fichas F69 (reescrita) e F69B (nova) no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR da fase e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0218+ (expansao e contracao) aplicadas no ensaio e em producao, empresa_dominios com os tres dominios da WAP, o handle_new_user vivo sem dominio literal e sem criar membership nos dois bancos, listUsers fora de src/, toda funcao de queries/admin.ts com empresaId obrigatorio, fronteira-admin.test.ts verde, a leitura de perfis com divergencia 0 conta a conta nos dois bancos, a regua da lista de usuarios igual antes e depois, os roteiros de duas empresas verdes (convite sem link, link recusado, ban so sem vinculo ativo), as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha depois do deploy e a tag v1.78.0 publicada; (b) o apply ou a contracao de producao nao aconteceu (classificador, lock ou janela aberta): PR aberto sem merge ou contracao pendente, com o comando no topo do docs/RELATORIO-F69.md; (c) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F69.md; (d) o conta a conta, a regua da lista de usuarios, uma checagem, o conferidor ou o smoke reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F69.md; ou (e) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F69.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~20 minutos)

Esta fase **toca os dois bancos duas vezes**. A primeira acrescenta: a tabela de domínios, as funções de conta por
empresa, a leitura de perfis com recorte e o trigger lendo os domínios da tabela (ainda criando o vínculo na WAP, como
hoje). A segunda, depois do deploy, tira do trigger a criação do vínculo: a partir dali, quem cria o vínculo é o convite.

O efeito visível, depois do deploy:
- em **Senhas de acesso**, cada senha mostra o formato (as 5 antigas aparecem como "não abre mais");
- convidar alguém que já tem conta no sistema dá acesso a esta empresa sem gerar link (com uma empresa só, isso não
  acontece na prática);
- a lista de usuários fica igual: mesmas pessoas, cargos, e-mails e último acesso.

Este arquivo já está salvo em `docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`, **sem commit**. O
agente o commita na branch da fase. O prompt cita os 15 fatos do cabeçalho pelo número, então o arquivo precisa estar lá
quando você colar o bloco.

**1. Confira o ensaio.** Às 09:00 de hoje ele estava **ativo**. Se você for rodar dias depois, abra o projeto
`estoque-ti-wap-ensaio` no painel da Supabase e, se estiver pausado, clique em **Restore** (leva alguns minutos). Sem
ensaio, nada vai a produção, e a run termina com o PR aberto sem merge.

**2. Não mexa em contas nem senhas durante a run.** O agente conta as identidades e as senhas no começo e no fim. Não
convide, não desative, não troque cargo e não crie nem revogue senha enquanto ele roda. Se quiser criar as senhas dos
gestores (pendente da F68), faça antes de colar o prompt ou depois que a run acabar.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Onde o projeto parou: 1.77.0, main em c1a186af (PR #107); fora do git, só este arquivo.
type package.json | findstr version
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# Produção com a mesma versão, e os alarmes #84 e #103.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE: é a conferência da fase.
node scripts/smoke/smoke-prod.mjs

# gh autenticado.
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

**4. Configuração do Claude Code** (uma vez por máquina). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

O primeiro é o modelo padrão de subagente criado sem modelo (o prompt nomeia haiku, sonnet ou opus para cada um, e isso tem
prioridade). O segundo faz a sessão esperar o limite de uso resetar, em vez de falhar no meio. Em `/permissions`, nada pode
negar `git push`, `gh`, `node`, `npx tsx` nem as ferramentas do MCP da Supabase.

**5. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um (peça ao Claude Code). As ferramentas
  `execute_sql`, `apply_migration`, `list_migrations`, `get_advisors`, `get_logs` e `generate_typescript_types` estão
  ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga (as travas nascem vermelhas, o `banco-sem-docker` roda
  algumas vezes, mais o PR de documentação e a Parte B).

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

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção, nas transações de prova com as claims
de uma conta, no merge na `main`, no push da tag e no disparo da Parte B. Se barrar, o agente registra, segue no resto e
põe o comando no topo do relatório.

**Custo.** A parte cara é a prova de duas empresas (as regras de conta compartilhada em todos os casos) e a troca dos 35
roteiros para o helper na contração, que é mecânica e vai para sonnet. A revisão adversarial é uma rodada só, com um cético
opus só para os achados críticos e altos. Haiku faz os censos e as buscas.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f69
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F69.md` com a tabela do convite (caso a caso) e a de `queries/admin.ts`, e
   `docs/f69-evidencias/antes/` com as identidades por cargo, o conta a conta da leitura de perfis e o md5 da lista de
   usuários. Só números, nomes de esquema e hashes. **Se aparecer um nome, um e-mail, um id ou um rótulo de senha ali,
   interrompa a sessão.**
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito (a trava TS↔SQL, a fronteira, o link e o ban).
3. **O ensaio.** O conta a conta com divergência 0 e as funções novas respondendo.
4. **Produção e o merge.** O conta a conta das 14 contas com divergência 0; o smoke e o conferidor limpos.
5. **Depois do deploy.** A régua da lista de usuários igual; a contração nos dois bancos.

### Ao voltar

1. **Execute o roteiro que está no topo do relatório.** Em Administração › Usuários, confira que aparecem as mesmas
   pessoas, com o mesmo cargo, e-mail e último acesso de antes. Em Senhas de acesso, as 5 antigas devem aparecer como
   formato antigo (que não abre mais).
2. No próximo convite real que você fizer, confira que a pessoa nasce com o cargo e as filiais que você escolheu.
3. `git diff v1.77.0 v1.78.0 --stat`. Devem aparecer:
   - `supabase/migrations/0218_*` em diante, `supabase/migrations.lock.json`, `supabase/rollback/F69-desfaz.sql`;
   - `supabase/tests/`: `cargo_dev.sql` (ou o roteiro novo de identidade), `dominios_login.sql`, `isolamento_tenant.sql`,
     os catálogos, `f69_rollback.sql`, `_asserts.sql` e os roteiros que passaram a usar o helper;
   - `src/lib/queries/admin.ts`, `src/lib/queries/fronteira-admin.test.ts`, `src/lib/auth/{dominios-email,convite}.ts`,
     `src/lib/validators/dominios-sql.test.ts`, `src/lib/actions/{admin,dev,senhas}.ts`, `src/components/admin/**`,
     `src/lib/types/database.ts`, as travas de mesa;
   - `scripts/seed.ts`, `scripts/db/mutacoes.mjs`, `registry.ts`, `package.json`, `CHANGELOG.md`, `docs/**`.

   **Não** devem aparecer:
   - migration antiga alterada; policy nova ou reescrita fora de `profiles`;
   - mudança em `membros`, `plataforma_admins`, `e_plataforma`, `papel_atual` ou nas funções de conjunto (são da F69B);
   - `src/lib/supabase/publico.ts` ou `src/app/r/**`; o `CLAUDE.md` da raiz; `.github/workflows/**`;
   - `scripts/smoke/linha-de-base.json` com número que SUBIU; mudança de dependência no `package-lock.json`.
4. Abra `docs/f69-evidencias/`: o conta a conta, a régua da lista de usuários e a saída das sabotagens.
5. Rode você mesmo `npm run test` uma vez.
6. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o
   aprendizado e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje viraram as decisões 01/12-1, 01/12-2 e 01/12-3**: convidar quem já tem conta em outra
   empresa vincula sem link (e o link de acesso dessa conta só a plataforma gera); desativar vale só na empresa, com o
   bloqueio de login no Auth apenas quando a conta fica sem vínculo ativo; e a ficha se divide em F69 (esta) e F69B (a
   plataforma fora de `membros`).
2. **Um domínio pode pertencer a mais de uma empresa.** É o caso `@stefanini.com`: a sua equipe opera para a WAP e pode
   operar para um próximo cliente. O convite confere o domínio contra a lista da empresa que convida; o trigger só confere
   que o domínio é aceito por alguma empresa.
3. **Os domínios não ganham tela nesta fase.** A WAP nasce com os três de hoje, por migration. Acrescentar um domínio, até
   a F70, é migration (o RUNBOOK ganha o passo a passo).
4. **A conta que já existe em outra empresa e nunca definiu senha** recebe o vínculo, mas não o link: ela usa o link que
   recebeu da outra empresa, ou você (a plataforma) gera um. Uma conta sem vínculo nenhum (um convite que falhou no meio)
   pode receber o link normalmente.
5. **A mensagem ao admin diz que a conta é usada em outra empresa, sem dizer qual.** A busca por e-mail devolve só esse
   sim/não de fora da empresa.
6. **A troca de e-mail passa a seguir a mesma regra de apagar e encerrar sessões**: conta usada em outra empresa, só a
   plataforma troca. Hoje só você (dev) troca e-mail, então nada muda na prática.
7. **Nenhuma escrita de identidade em produção para provar nada.** As provas de produção são de catálogo, contagem e
   leitura com as claims de uma conta, em transação desfeita no fim. O ban e o desbanimento do Auth são provados no CI e
   na mesa, não em produção.
8. **Os números do cabeçalho foram medidos hoje cedo nos dois bancos pelo conector do claude.ai**, só contagens e
   catálogo. O agente remede tudo antes de agir.
