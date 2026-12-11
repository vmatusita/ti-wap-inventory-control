# F73 — A rede do piloto: nascer, guardar, restaurar, expurgar e apagar por empresa

Ordem de serviço da fase **F73** do `PLANO-MULTIEMPRESA.md` (§7). A ficha F73 ("O piloto") põe o segundo cliente no ar, exige
Supabase Pro e SMTP pagos e só fecha depois de uma semana do cliente operando. Esse cliente ainda não existe. Por isso o Johnny
dividiu a fase em duas (11/12-1):

- **F73, esta ordem: a rede do piloto.** Tudo o que dá para fazer a R$ 0 e sem cliente, e que precisa estar pronto e ensaiado
  ANTES de a segunda empresa real nascer: o nascimento e a remoção de uma empresa como ferramentas nomeadas, o snapshot por
  empresa, a restauração por empresa, a retenção (a ferramenta de expurgo e a política escrita), o resumo de integridade por
  empresa e o canário de isolamento. Tudo é provado de ponta a ponta no **ensaio**, com uma empresa de prova fictícia que nasce,
  opera, é danificada, é restaurada, tem dados expurgados e é apagada na mesma run. Produção recebe as migrations aditivas, o
  código e um snapshot da WAP, e **nenhuma empresa nova**.
- **F73B, a próxima: o piloto.** Os custos (Pro, SMTP, ensaio que não pausa, talvez WAF), o token rotacionado, o cadastro
  público desligado, o onboarding real, o canário ligado em produção com dois clientes reais, a decisão da mesa de conflitos com a
  planilha do cliente na mão e a semana de operação. Esta fase só escreve a ficha dela.

Três condições não se negociam:

- **Nada de uma empresa alcança outra.** Nenhuma ferramenta nova (snapshot, restauração, expurgo, remoção) lê ou escreve linha
  ou objeto de outra empresa. Isso é provado no CI com duas empresas fictícias e no ensaio por hash por empresa: a WAP do ensaio
  termina byte a byte igual ao começo.
- **Produção não ganha empresa nem perde dado.** Em produção esta fase só aplica migrations aditivas, faz deploy, gera um
  snapshot da WAP e lê. Restauração, expurgo e remoção nunca rodam em produção nesta run.
- **O canário não passa no vazio.** Uma sessão que não lê nada também "não vê a outra empresa". Cada sessão do canário tem de
  ler pelo menos uma linha da própria empresa em cada tabela que afirma, ou a seção reprova.

**As decisões do Johnny (11/12/2026, na conversa que gerou esta ordem):**

1. **(11/12-1) Dividir.** F73 = a rede, a R$ 0 e sem cliente; F73B = o cliente no ar. Descartados: a F73 inteira agora (não há
   cliente) e pausar a F73 para fazer as avulsas antes.
2. **(11/12-2) O canário: ensaio agora, produção com o cliente.** A seção e a trava entram no smoke e são provadas no ensaio com
   duas empresas; em produção ela fica dormente até nascer a segunda empresa. Descartados: uma empresa-sentinela fictícia fixa
   em produção, e criar e apagar uma empresa de prova em produção.
3. **(11/12-3) O snapshot por empresa.** JSON da empresa + os `.docx` num bucket privado, gerado sob demanda pela Zona
   destrutiva e semanalmente por agendamento; o restaurador da F54 estendido para restaurar uma empresa; ensaiado no ensaio.
   Descartados: só sob demanda, e esperar o Supabase Pro.
4. **(11/12-4) A retenção: a ferramenta + prazo por contrato.** Apagar o dado retido (a linha e o objeto do bucket) pela Zona
   destrutiva, com trilha; os prazos ficam "definidos em contrato com cada empresa" e documentados. Descartados: expurgo
   automático por prazo fixo, e só documentar.

**Herdadas, aplicadas aqui:** 13/11-1 ("dev sou só eu"); 13/11-2 (expandir e contrair, zero janela); 13/11-3 (o #84 travado:
os números das checagens não sobem); 10/12-2 (`lock_timeout` de 2 s, até 3 tentativas); 01/12-4 a 01/12-6 (a plataforma pelos
conjuntos, fora da trava do último administrador, com o nome legível); 01/12-5 (a empresa nova nasce com admin próprio);
16/11-4 (o seed com duas empresas segue no backlog); 08/12-4 (as telas sem sessão seguem com a marca da WAP, agora até a F73B).

## Estado de partida (medido em 11/12/2026, ~09:20)

1. `main` em `v1.85.0` (merge `5558b96b`, PR #125), árvore limpa. Última migration `0258`: esta fase começa na `0259`. Versão
   desta fase: `1.86.0`.
2. `scripts/db/restaurar.mjs` restaura os backups da F54 (o acervo que o import, o reset e a mesa apagam), na ordem
   `ativos → movimentacoes → pendencias_item → lancamentos_item → anotacoes → termos_gerados`, com as quatro armadilhas tratadas
   (a identidade de `ordem`, o `setval`, o gatilho desligado na transação e o `set constraints`). Ele **recusa qualquer ref de
   produção** por lista de PERMISSÃO (`REFS_DE_ENSAIO`), espelhada em `scripts/env-guard.ts` e travada por
   `scripts/db/restaurar-guarda.test.mts`.
3. A Zona destrutiva (`src/lib/actions/dev-destrutivo.ts`) tem apagar ativo, movimentação e item, resetar bloco, limpar termos
   sem linha, forçar estado e forçar saldo. Nada por empresa inteira, nada de retenção, nada de snapshot.
4. `saude.yml`: Parte A quatro vezes por dia; Parte B às 09:43 UTC, com a conta do smoke (cargo consulta na WAP, F55);
   `workflow_dispatch` com `alvo` `producao|ensaio` e `partes` `ab|a|b`. A Parte B segue vermelha pelos dados do #84, e a Parte A
   pela issue #103.
5. O resumo de integridade (`checagens_integridade_resumo()`, última definição na `0229`) e o `ledger_de_migracoes()` servem a
   TODO membro ativo de qualquer empresa com os totais do SISTEMA (nota F69B da ficha). Com uma empresa, é o mesmo número.
6. Uma empresa nova hoje nasce por MIGRATION (RUNBOOK, Anexo F70B): `sigla` obrigatória, `cor` opcional, régua do patrimônio com
   default 7, termo liberado por `empresas_com_modelo_de_termo()` (`0192`). Não há ferramenta para apagar uma empresa.
7. `vercel.json` só tem `regions: ["gru1"]`, sem `crons`. `src/app/api/` só tem `saude`.
8. A quarentena `conflito-serializacao-por-advisory-lock` (`scripts/db/mutacoes.mjs:5414`) foi reapontada para a F73 pela F55,
   com o argumento de que o canário traria um provador de duas sessões simultâneas.
9. Os tempos da F72B: `npm run test` cheio ~3,5 min (359 arquivos, ~11 mil casos); CI ~7 min (`verificar` ~5, `banco-sem-docker`
   ~7); a run inteira ~4 h.
10. Pendências que continuam do Johnny: o cadastro público ligado nos dois projetos, as senhas dos gestores no formato antigo,
    `VIEW_SESSION_SECRET` na Vercel, as issues #103 e #84.

## As frentes, e por que nesta ordem

- **A: o censo e o plano.** Toda tabela com `empresa_id` (e as que pertencem à empresa por FK), sai do catálogo dos dois bancos,
  nunca de lista. Ela é a fonte única do snapshot, da restauração, da remoção e do hash por empresa; sem ela, as quatro peças
  divergem na primeira tabela nova.
- **B: as travas, vermelhas antes do código.**
- **C: o banco.** As funções nomeadas, o bucket e as policies, o resumo por empresa.
- **D: o app e os scripts.** O gerador de snapshot, a rota agendada, o restaurador por empresa, a Zona destrutiva, o canário.
- **E: o ensaio de ponta a ponta**, a prova que dá nome à fase.
- **F: os documentos e as fichas.**
- **G: produção e fechamento.**

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F73 do docs/PLANO-MULTIEMPRESA.md (§7), na forma dividida pelo Johnny (11/12-1): a rede do piloto. Ao terminar,
tudo o que a segunda empresa real vai precisar no dia em que nascer existe, está travado no CI e foi provado de ponta a ponta no
ensaio:
- uma empresa NASCE por uma ferramenta nomeada (não por migration com o nome do cliente), já operável: com sigla, cor, régua,
  endereço da porta, domínio, o vocabulário padrão do produto e um admin próprio ativo antes de qualquer outra coisa;
- o SNAPSHOT de uma empresa (as linhas de todas as tabelas dela + os .docx dos termos dela, com manifesto de contagens e hashes)
  é gerado sob demanda pela Zona destrutiva e uma vez por semana por agendamento, num bucket que só a plataforma lê;
- uma empresa é RESTAURADA a partir do snapshot dela sem tocar em nenhuma outra;
- o dado RETIDO de uma empresa (logs de import, detalhe da auditoria, relatórios gerados, backups de migração, backups de import,
  snapshots) é expurgado por categoria e corte de data, ou pelo nome de um titular, pela Zona destrutiva, linha e objeto do
  bucket juntos, com trilha só de contagens; e a política de retenção está escrita (os prazos "definidos em contrato");
- uma empresa é APAGADA por uma ferramenta nomeada (a reversão do piloto), que nunca alcança a empresa de origem;
- o resumo de integridade é POR EMPRESA: membro de uma empresa não vê número de outra, e o alarme não perde cobertura;
- o smoke tem a seção de CANÁRIO de isolamento por sessão de cada empresa, provada no ensaio com duas empresas, dormente e
  declarada em produção enquanto houver uma só, e reprovando se houver mais empresas do que sessões.
Na prova, uma empresa fictícia nasce no ensaio, opera, ganha um termo .docx, tem snapshot, sofre um dano, é restaurada igual ao
antes, tem dado expurgado e é apagada, e a WAP do ensaio termina byte a byte igual ao começo. Produção ganha as migrations, o
deploy 1.86.0 e um snapshot da WAP, e nenhuma empresa nova. A ficha F73 fica reescrita com o que entregou e a F73B ganha ficha
própria. Uma run, um PR de código e um PR de documentação com a tag. Versão 1.86.0, migrations a partir da 0259.

# Contexto

## Leia antes de escrever qualquer coisa
- Este arquivo (docs/prompts/F73-rede-do-piloto-ultracode.md): o cabeçalho, com as decisões 11/12-1 a 11/12-4 e os 10 fatos
  de partida, que este prompt cita pelo número.
- docs/PLANO-MULTIEMPRESA.md: §0, §1, §3, §4; as fichas F54, F55, F56, F69, F69B, F70B, F72 e F72B; a ficha F73 inteira, com
  todas as notas (F69, F69B, F70B, F71, F72, F72B); o §8 (itens 13 e 20), o §9 e o §10.
- CLAUDE.md, AGENTS.md (não se edita), supabase/CLAUDE.md, scripts/db/CLAUDE.md, scripts/import/CLAUDE.md,
  src/lib/auth/CLAUDE.md, src/lib/termos/CLAUDE.md e docs/README.md (as regras de quem escreve documentação).
- docs/RUNBOOK-BANCO.md: o topo (passos 1 a 8), a seção da restauração da F54 ("Por que não o restore do Supabase" até "Quando o
  backup não tem o que você quer"), os Anexos F67B, F69B, F70B e F72B. docs/RUNBOOK-ALARME.md inteiro.
- docs/MATRIZ-REGRAS.md (as regras de destrutivo e de Storage) e docs/ADR-002-papeis-e-permissoes.md §13 a §26.
- Os moldes, nesta ordem: o RELATORIO-F54.md e docs/f54-evidencias/ (a restauração ensaiada com .docx); o RELATORIO-F55.md
  (a sonda, a conta do smoke, o alarme por issue); o RELATORIO-F72B.md (as regras de segurança da run, o rollback de um
  arquivo, a tabela de tempo) e a ordem docs/prompts/F72B-pisos-de-cargo-ultracode.md.
- O código: scripts/db/restaurar.mjs, scripts/env-guard.ts, scripts/db/restaurar-guarda.test.mts,
  src/lib/actions/dev-destrutivo.ts e os testes vizinhos (backup-formato.test.ts, backup-completude.test.ts),
  scripts/smoke/{smoke-prod.mjs,integridade.mjs,checagens.ts,cobertura.test.mts,import-ensaio.ts,guarda-ensaio.ts,
  alarme.mjs,alarme-issue.mjs}, .github/workflows/saude.yml, src/app/api/saude, as migrations 0186, 0192, 0198, 0229 e as da
  F67B (Storage por empresa) e da F69/F69B (convite, vincular_conta, contas sem vínculo).

## O diagnóstico: confira cada ponto antes de aceitar
Remeça os 10 fatos contra o disco e os dois bancos de hoje. Onde a sua medição contrariar o número escrito, a sua medição ganha,
desde que vá para o relatório. E meça também, na primeira hora:
- as checagens de integridade nos dois bancos (só chave e total): viram a linha travada (13/11-3);
- o tamanho do banco e do Storage nos dois projetos, por bucket (só números), contra os limites do plano Free conferidos na
  documentação oficial de hoje;
- o hash por empresa da WAP no ensaio (uma fórmula escrita no PLAN, sobre as linhas de toda tabela do censo, a mesma fórmula
  nos dois bancos): é o "antes" que a Frente E tem de reencontrar.

## Comandos que já existem: use, não reinvente
- npm run lint · npm run test · npm run typecheck · npm run build · npm run contraste · npm run verificar:actions. Checagem
  rápida: npx vitest run <arquivos>.
- npm run db:lock (obrigatório no commit de cada migration) e node scripts/db/classificar-migration.mjs.
- npm run db:test, npm run db:test:um <roteiro>, npm run db:test:mutations e npm run db:types:diff precisam de Postgres e
  rodam no job banco-sem-docker; na mesa, só num Postgres descartável (as fases recentes usaram PGlite). O CI é a autoridade.
- node scripts/smoke/smoke-prod.mjs; o conferidor (NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local
  scripts/formas/conferir.mts --alvo=ensaio|producao --saida=docs/f73-evidencias/…); a Parte B por
  gh workflow run saude.yml -f alvo=<alvo> -f partes=b.
- O MCP da Supabase: list_projects; restore_project (só o ensaio, se pausado); execute_sql (leitura, salvo as exceções desta
  ordem); apply_migration; list_migrations; get_advisors; get_logs; generate_typescript_types.
- A documentação oficial atual (regra 6), antes de escrever código que dependa dela: Vercel Cron Jobs (o cabeçalho com
  CRON_SECRET, os limites do plano), Supabase Storage (policies, cópia de objeto, limites do Free), Supabase Auth admin.
Não rode db:seed, db:reset, carga, supabase db push, migration repair nem db reset --linked. Não suba next dev nem next start
contra o ensaio nem contra produção: no ensaio, a operação da empresa de prova passa pelos mesmos RPCs e módulos que o app usa,
chamados pelos scripts de ensaio que já existem (ou por um novo no mesmo molde, com a guarda de ensaio).

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o plano
- O censo das tabelas da empresa, derivado do catálogo dos dois bancos: toda tabela de public com empresa_id, e as que pertencem
  a uma empresa só por FK (sem coluna própria). Para cada uma: a FK que a liga à empresa, a ordem de inserção (derivada das FKs,
  com as auto-FKs e as deferráveis), os gatilhos que reagem a insert e delete, as colunas identity e as sequências. Mais os
  objetos de Storage de cada empresa (bucket termos pela linha de termos_gerados; backups-import pelo prefixo da F67B).
- Essa lista vira UMA fonte no código (um módulo e o espelho SQL, com teste que exige os dois iguais e igual ao catálogo), usada
  pelo snapshot, pela restauração, pela remoção e pelo hash por empresa.
- O que uma empresa nova precisa para operar: as tabelas de vocabulário que a compra, a movimentação, o import de startup, o termo
  e o relatório exigem com linha, e qual é o padrão do PRODUTO para cada uma (nunca uma cópia do vocabulário customizado da WAP,
  como os apelidos do De→Para).
- As checagens de integridade, uma a uma: é dado de uma empresa ou do sistema? Revela algo de outra empresa? Hoje chega ao alarme
  por qual sessão?
- As categorias de dado retido, uma a uma (import_logs.correcoes, eventos_admin.detalhe, relatorios_gerados.dados,
  backups_migration, os objetos de backups-import, os snapshots novos): o que guardam de pessoa, quem alcança hoje (pelas policies
  do catálogo, não por leitura de código), quanto ocupam (só números) e o que quebra se a linha sumir (por exemplo, os relatórios
  gerados que a porta pública mostra).
- Escreva docs/PLAN-F73.md com o censo, as decisões de forma abaixo, a fórmula do hash por empresa, a projeção de um ano de
  snapshots semanais da WAP contra os limites do Free, o roteiro da Frente E passo a passo e a verificação final.

### Frente B: as travas, vermelhas antes do código
- A cobertura: uma tabela nova com empresa_id que não esteja na fonte única reprova (na mesa e no catálogo do CI).
- O canário: cobertura.test.mts (ou a trava que o substitui) reprova se a seção de isolamento sumir do smoke.
- O formato: backup-formato.test.ts estendido ao snapshot por empresa (versão, manifesto, nao_incluido).
- O restaurador por empresa recusa produção por padrão (o molde de restaurar-guarda.test.mts).
- A Zona destrutiva: as ferramentas novas existem só para a plataforma, com SQL fixo, sem tabela nem coluna como parâmetro.
- O registry sem nome de cliente e a frase "a WAP é a única em produção até a F73" atualizada onde ela é viva.
Rode cada trava e veja vermelho antes de escrever o que a satisfaz.

### Frente C: o banco (migrations a partir da 0259, todas aditivas)
- As funções nomeadas, security definer, SQL fixo, só para a plataforma (e_plataforma()), com search_path fixo e trilha em
  eventos_admin na mesma transação:
  - nascer uma empresa (empresa, slug da porta, sigla, cor, régua, o vocabulário padrão do produto) e, com o convite e o
    vincular_conta que já existem, o primeiro admin. "A empresa tem 1 admin ativo" é conferido pelo procedimento antes de
    qualquer outra coisa (nota F69B). O cargo dev não se concede a ninguém dela;
  - apagar uma empresa: recusa a empresa de origem (a primeira criada) e qualquer empresa com membro de outra empresa que perderia
    o único vínculo sem aviso; exige um snapshot da própria empresa gerado imediatamente antes e registrado na trilha; apaga na
    ordem inversa das FKs, as linhas de toda tabela do censo e os objetos de Storage dela; as contas sem nenhum vínculo ativo
    seguem a regra da F69 (o ban só sem vínculo);
  - restaurar uma empresa (se a restauração passar pelo banco) e as partes de banco do snapshot (o índice dos snapshots, se houver
    tabela);
  - o expurgo de retenção: por categoria e corte de data, ou pelos registros que citam um titular, com prévia de contagens; apaga
    a linha e o objeto do bucket; na auditoria, apaga o conteúdo do detalhe e mantém o evento (quem, quando, que tipo), marcado
    como expurgado. O expurgo NÃO guarda cópia do que apaga (o ponto é não guardar): a trilha leva categoria, corte, contagens e
    ids, nunca conteúdo. Isso diverge da regra "backup + trilha" das destrutivas de propósito: registre em DECISOES.md.
- O bucket dos snapshots: privado, lido e escrito só pela plataforma e pelo service role, com prefixo por empresa. Use bucket
  novo se as policies do backups-import não derem essa garantia; decida no PLAN.
- O resumo de integridade por empresa: membro ativo vê os números da empresa dele; a plataforma vê o sistema; uma checagem de
  sistema que não revela dado de empresa nenhuma (o ledger de migrações, por exemplo) pode seguir visível a todo membro. Se a
  forma mudar, expanda e contraia (13/11-2): a função nova e o app e o smoke trocados primeiro, a contração em produção por último,
  depois do deploy. Com a WAP sozinha, os números dela em produção ficam iguais à linha travada.
- O rollback de um arquivo, supabase/rollback/F73-desfaz.sql: idempotente, só catálogo (as funções, as policies, o bucket vazio
  ou não), ensaiado no CI por supabase/tests/f73_rollback.sql e listado no lugar certo da cadeia de rollbacks. Os objetos de
  snapshot já gravados não são apagados pelo rollback: documente.
- Cada migration com set lock_timeout = '2s' onde mexer em objeto quente, db:lock no commit, e aplicada no ensaio antes de
  produção (10/12-2).

### Frente D: o app e os scripts
- O gerador de snapshot: um módulo de servidor (só service role, nunca em componente cliente) que, para UMA empresa, lê as linhas
  da fonte única e os .docx dela e grava no bucket um arquivo versionado com manifesto (contagens por tabela, hash por tabela, o
  hash da empresa, nao_incluido, a versão do esquema pela última migration). Os .docx entram por conteúdo (hash), sem duplicar o
  que um snapshot anterior já guardou: o Storage não pode crescer na proporção dos termos a cada semana.
- Sob demanda: um botão na Zona destrutiva (plataforma), por empresa, com o mesmo módulo.
- Semanal: uma rota de servidor chamada pelo Vercel Cron, protegida pelo CRON_SECRET no cabeçalho, que gera o snapshot de cada
  empresa e poda os semanais antigos (guarde os N mais recentes; N decidido no PLAN pela projeção de espaço). Sem extensão nova no
  banco (pg_cron exige aprovação do Johnny) e sem a chave service_role fora da Vercel, onde ela já mora. Sem CRON_SECRET, a rota
  recusa (401) e nada é gravado.
- A idade do último snapshot de cada empresa chega ao alarme sem expor conteúdo (por exemplo, como número no resumo da empresa).
  Decida a régua (ex.: reprova acima de 8 dias) no PLAN; a checagem nova não entra no conjunto travado do #84.
- O restaurador por empresa: estende scripts/db/restaurar.mjs (ou um irmão que reusa as quatro armadilhas, sem copiá-las): lê um
  snapshot, CONFERE por padrão e só escreve com --aplicar; antes de escrever, gera um snapshot do estado atual da empresa; apaga as
  linhas atuais da empresa e insere as do arquivo na ordem do censo; devolve os .docx; confere o hash da empresa contra o
  manifesto; não toca em linha de outra empresa (o hash das outras antes e depois). Contas (auth.users) não são restauradas: um
  vínculo de conta que não existe mais é pulado e listado. A guarda de produção fica como está (lista de permissão); o caminho de
  produção fica DESENHADO no RUNBOOK, com um desbloqueio explícito (flag nomeada + o slug da empresa digitado + o snapshot do
  estado atual), testado na mesa e nunca exercido nesta run.
- O expurgo na Zona destrutiva: prévia com contagens por categoria; confirmação digitada (ConfirmacaoDigitada); por titular, a
  busca devolve contagens por categoria e os registros afetados sem mostrar o conteúdo.
- O canário no smoke (Parte B): uma sessão por empresa (as credenciais das sessões entram por env, a partir de secrets, sem eco).
  Para cada sessão: empresas_do_membro(), empresas_de_escrita() e empresas_de_admin() contêm só a própria empresa (ou vazio, pelo
  cargo); em cada tabela afirmada, toda linha lida é da própria empresa E existe pelo menos uma; nenhuma escrita é tentada em
  produção. Com uma empresa só e uma sessão, imprime "canário dormente: 1 empresa" e passa. Se o número de empresas do sistema
  passar o número de sessões configuradas, reprova (uma empresa nova não pode nascer sem o canário saber). O número de empresas
  chega ao smoke sem revelar nome nem dado de nenhuma.
- O saude.yml muda só no que o canário exige (as variáveis das sessões). Nenhuma outra mudança de workflow.

### Frente E: o ensaio de ponta a ponta (a prova da fase)
Tudo no projeto de ensaio, com dados 100% fictícios (regra 2: "Empresa Alfa", domínio .example, WAP0001234/"Fulano" nos
exemplos), nesta ordem, com o hash por empresa da WAP medido no começo e no fim:
1. aplicar as migrations no ensaio; conferir catálogo, advisors e as checagens;
2. nascer a empresa de prova pela ferramenta; criar as contas fictícias dela pelo Auth admin do ENSAIO (o primeiro admin e uma
   conta de canário com cargo consulta), conferir "1 admin ativo";
3. operar como o cliente vai operar: o import de startup com CSV fictício numa filial, uma compra, uma movimentação com termo,
   o .docx gerado, um relatório; conferir as contagens;
4. o canário: o smoke local contra o ensaio com as duas sessões (WAP e prova) passa; com uma sabotagem (por exemplo, a conta do
   canário vinculada também à WAP) ele reprova, e a sabotagem é desfeita; depois, um disparo do saude.yml com alvo=ensaio, com as
   duas sessões por secret, verde no canário (o vermelho do #84 e do #103 é esperado e não conta);
5. o resumo: a sessão da prova vê só os números dela; a da WAP, os da WAP;
6. o snapshot da prova (sob demanda e pela rotina semanal chamada uma vez pelo mesmo módulo), com manifesto;
7. o dano: apagar parte do acervo da prova pelas ferramentas destrutivas que já existem;
8. a restauração da prova: conferir, aplicar, e o hash da prova igual ao do manifesto, os .docx byte a byte, a sequência de
   ordem saudável (uma movimentação nova depois funciona), a WAP do ensaio com o hash do começo;
9. o expurgo na prova: por categoria e corte, e por titular; linha e objeto somem; trilha só com contagens;
10. a remoção da prova pela ferramenta: snapshot antes, zero linha e zero objeto da prova em toda tabela e bucket do censo, as
    contas fictícias sem vínculo tratadas pela regra da F69 e depois apagadas pelo caminho da plataforma; os secrets de ensaio do
    canário removidos;
11. o fim: o ensaio com uma empresa só, a WAP com o hash do começo, as checagens iguais à linha travada.
Qualquer passo que divergir para a fase antes de produção (desfecho c do /goal).

### Frente F: os documentos e as fichas
- A política de retenção (um documento novo em docs/, nomeado pela regra do docs/README.md): por categoria, o que guarda de
  pessoa, quem alcança (do catálogo), por quanto tempo ("definido em contrato com cada empresa; sem contrato, até a empresa pedir"),
  como se apaga (a ferramenta) e o que a ferramenta não alcança e por quê (o cadastro vivo do colaborador, as movimentações, os
  termos .docx de responsabilidade em vigor). Sem afirmação jurídica: o documento descreve o mecanismo, não dá parecer.
- O RUNBOOK-BANCO.md ganha o Anexo F73: nascer uma empresa (o procedimento inteiro, o que a F70B fazia por migration), o snapshot,
  a restauração por empresa (no ensaio e o caminho desenhado de produção), o expurgo, a remoção, o rollback.
- O RUNBOOK-ALARME.md: o canário (dormente, ativo, reprovado por empresa a mais) e a idade do snapshot.
- A MATRIZ-REGRAS.md (a emenda F73), a ARQUITETURA.md onde descreve backup e restauração, os CLAUDE.md aninhados que mudarem.
- A ficha F73 reescrita com o que a fase entregou (no molde das fichas F72/F72B), e a ficha nova F73B, com tudo o que ficou para
  o piloto: os pré-requisitos de custo com o preço consultado na página oficial de hoje (link e data em cada um: Supabase Pro,
  um SMTP, o ensaio que não pausa, o WAF se fizer sentido); o token SUPABASE_ACCESS_TOKEN rotacionado; o cadastro público
  desligado nos dois projetos; o onboarding real pela ferramenta de nascimento; o canário ligado com o segundo cliente (a conta
  de canário na empresa dele e os secrets); as telas sem sessão (08/12-4); o selo "N" abaixo de 4,5:1 em parte das cores
  derivadas (ata da F70B); a decisão da mesa de conflitos com a planilha do cliente (§8, item 13); o prazo de retenção no contrato;
  a semana de operação e o critério de pronto da ficha original. O §11 ganha a linha F73B.
- A quarentena conflito-serializacao-por-advisory-lock: o canário desta fase não precisa de duas sessões simultâneas, então o
  argumento que a trouxe para cá caiu. Reaponte-a para o backlog com o motivo escrito no próprio mutacoes.mjs e na ata.
- O índice docs/README.md, docs/prompts/README.md, a ata em DECISOES.md (as decisões do Johnny e as da fase) e o
  DECISOES-INDICE.md regenerado.

### Frente G: produção e fechamento
1. O PR de código como rascunho desde o primeiro push que precisar de CI; o CI verde.
2. Antes de produção: o "antes" de produção (checagens, advisors, catálogo das funções e policies, hash de catálogo).
3. As migrations em produção, uma a uma, com a prova de catálogo depois de cada uma e o lock_timeout de 2 s (até 3 tentativas).
4. O merge, o deploy, /api/saude em 1.86.0, o smoke da main, o conferidor com 0 recusadas, a Parte B disparada uma vez: as
   checagens da WAP iguais à linha travada, o canário "dormente: 1 empresa".
5. O CRON_SECRET na Vercel (produção): se você tiver acesso pela CLI da Vercel, gere um valor aleatório e grave pela entrada
   padrão, sem imprimir; se não, a rota fica recusando e o passo vai para o roteiro do Johnny no topo do relatório.
6. Um snapshot da WAP em produção, pelo mesmo caminho da rotina semanal (a rota com o segredo, ou o módulo por script com a
   guarda de produção para LEITURA e gravação no bucket dos snapshots): o manifesto conferido contra as contagens de produção (só
   números). O arquivo nunca é baixado para fora do bucket, nunca vira evidência e nunca é restaurado em lugar nenhum.
7. A contração do resumo, se houve expansão, por último em produção.
8. O PR de documentação com a evidência pós-deploy, o merge e a tag anotada v1.86.0 no commit do merge.

## Fora: não toque
- Criar empresa, conta ou vínculo em PRODUÇÃO; rodar restauração, expurgo ou remoção em produção; restaurar dado real em
  qualquer lugar (o snapshot da WAP nunca vai para o ensaio: dado real só em produção, regra 2).
- Os itens da F73B: contratar ou configurar serviço pago, SMTP, rotacionar o token, desligar o cadastro público, o onboarding
  real, a mesa de conflitos, as telas sem sessão, o selo "N".
- Dependência nova, extensão nova no banco, serviço novo (regra 3). O Vercel Cron é recurso do plano Pro que o Johnny já tem.
- Expurgo automático por prazo (a decisão 11/12-4 o descartou): a rotina semanal só poda os SEUS próprios snapshots antigos.
- O backlog das fases anteriores (os comentários de corpo de guarda_acervo e companhia, os comentários falsos de exportar.ts e
  vizinhos, a trava cat-1, os blocos antigos do conta-a-conta.mjs, o seed com duas empresas, o diagnóstico do #84).
- A proteção da main, os PRs do dependabot, o AGENTS.md, as linhas de base do smoke.
Entregue o que foi pedido, no tamanho pedido: sem abstrações para uso único e sem arrumar o código em volta. Se algo no pedido
parecer errado ou houver caminho melhor, diga em uma frase no relatório e siga com o pedido como está.

# Critérios de aceitação
1. A fonte única das tabelas da empresa existe, é igual ao catálogo dos dois bancos e reprova (mesa e CI) quando uma tabela com
   empresa_id fica de fora.
2. Nascer: no CI (roteiro com duas empresas fictícias) e no ensaio, a empresa nasce pela ferramenta, com 1 admin ativo antes de
   qualquer outra coisa, e opera: import de startup, compra, movimentação, termo .docx e relatório funcionam nela.
3. Snapshot: sob demanda e semanal pelo mesmo módulo; arquivo versionado com manifesto e nao_incluido; .docx por conteúdo, sem
   duplicar; bucket que só a plataforma e o service role alcançam (provado por policy no CI); a rota recusa sem CRON_SECRET.
4. Restauração: no ensaio, a prova danificada volta com o hash do manifesto e os .docx byte a byte, uma movimentação nova
   funciona depois, e a WAP do ensaio não muda; no CI, restaurar A não muda B; a guarda recusa produção sem o desbloqueio.
5. Expurgo: por categoria e corte, e por titular, com prévia; linha e objeto somem juntos; a auditoria mantém o evento com o
   detalhe expurgado; a trilha não tem conteúdo; só a plataforma executa (provado no CI); provado no ensaio na empresa de prova.
6. Remoção: recusa a empresa de origem; snapshot antes; zero linha e zero objeto da empresa removida em toda tabela e bucket do
   censo (CI e ensaio); a outra empresa intacta.
7. Resumo por empresa: no CI, membro de A não lê número de B; a cobertura do alarme não encolhe (tabela no relatório: cada
   checagem, por qual sessão chega ao alarme antes e depois); em produção, os números da WAP iguais à linha travada.
8. Canário: no ensaio com duas sessões, verde; com a sabotagem, vermelho; sem linha lida, vermelho (não passa no vazio); com mais
   empresas do que sessões, vermelho; em produção, "dormente: 1 empresa"; a trava de texto reprova se a seção sumir.
9. O ensaio termina com uma empresa só e o hash da WAP igual ao do começo; as checagens dos dois bancos iguais à linha travada.
10. Produção: migrations aplicadas depois do ensaio; deploy 1.86.0; smoke sem falha; conferidor com 0 recusadas; advisors sem
    achado novo não declarado; nenhuma empresa nova; um snapshot da WAP com manifesto igual às contagens de produção.
11. O F73-desfaz.sql idempotente, ensaiado no CI, no lugar certo da cadeia.
12. A política de retenção, o Anexo F73 do RUNBOOK, o RUNBOOK-ALARME, a MATRIZ, a ficha F73 reescrita, a ficha F73B com os
    preços consultados (link e data) e o §11 atualizado; docs-vivos verde.
13. lint, test, typecheck, build, contraste e verificar:actions limpos; verificar e banco-sem-docker verdes; versão 1.86.0 no
    package.json, no registry (linguagem de operador, sem nome de cliente) e no CHANGELOG; tag v1.86.0 publicada.
14. Nenhum dado real (nome, e-mail, patrimônio, id, conteúdo de linha, conteúdo de snapshot) em evidência, teste, fixture ou
    commit.

# Verificação
Depois de cada etapa, rode só a checagem rápida da área que mudou: npx vitest run nos arquivos tocados, npm run typecheck,
npm run lint, e npm run db:test:um nos roteiros tocados num Postgres descartável. A suíte completa (npm run test, cerca de 4 min)
roda na mesa antes da revisão adversarial e de novo só se algo mudar depois dela; o CI (cerca de 7 min) é a autoridade e roda a
cada push agrupado. Se algo falhar, corrija a causa. Os testes e roteiros existentes são o contrato do comportamento: não os
desative, pule nem afrouxe para passar. Se um estiver errado de fato, registre em DECISOES.md e explique no relatório. Cada trava
nova é vista vermelha antes de ficar verde (a saída real vai para a evidência).

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir, use nesta
ordem:
1. uma medição sua contra o disco, os dois bancos de hoje e a documentação oficial;
2. as decisões do Johnny (11/12-1 a 11/12-4 e as herdadas, no cabeçalho);
3. a ficha F73, menos o que esta ordem declara diferente (a divisão, o nascimento por ferramenta, o expurgo sem cópia);
4. este prompt, no que ele detalha;
5. as convenções do repositório (CLAUDE.md, AGENTS.md, docs/README.md, os RUNBOOKs, a MATRIZ, o ADR-002, o código existente e os
   moldes da F54, da F55 e da F72B);
6. a opção mais simples e reversível.
Registre cada decisão não óbvia em docs/DECISOES.md (data, contexto, escolha, alternativas, motivo). As decisões de forma que esta
fase precisa tomar por escrito, no PLAN e na ata: a fonte única e o espelho SQL; o vocabulário padrão do produto para uma empresa
nova; o bucket dos snapshots (novo ou reusado); o formato e a versão do snapshot; a deduplicação dos .docx; N (os semanais
guardados); a régua de idade do snapshot no alarme; a classificação de cada checagem (empresa ou sistema); se o resumo muda de forma
(e então a expansão e a contração); como o canário sabe o número de empresas; como as credenciais do canário chegam ao workflow; o
desbloqueio de produção do restaurador; o que a remoção faz com as contas.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que anuncia o
próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim quando nenhuma delas
trava o resto, nem porque o turno ficou longo ou uma etapa terminou. A espera do CI ou do deploy também não é motivo para parar:
adiante o que não depende dele e confira de novo. Notas de andamento são bem-vindas, junto com a próxima chamada de ferramenta.
Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder andar sem mim, e aí diga exatamente o que falta.

Bloqueios e o que fazer:
- Ensaio pausado: restore_project e espere; se não voltar, nada vai a produção (desfecho e).
- A Frente E divergiu (a restauração não voltou igual, a WAP do ensaio mudou, o canário passou com a sabotagem, a remoção deixou
  resto): pare antes de produção, conserte a causa se estiver ao seu alcance e refaça a Frente E inteira a partir do passo 2; se
  não, PR sem merge e o caso no topo do relatório.
- O lock não veio em 3 tentativas numa migration de produção: pare de aplicar; o que já subiu fica (é aditivo); PR aberto sem
  merge, com os comandos que faltam no topo do relatório.
- Smoke, conferidor ou checagens reprovaram em produção por causa da fase: F73-desfaz.sql (e, se o app novo já estiver no ar, o
  revert do PR e o deploy antes), causa no topo. Se os números mudaram sem ser pela fase (o dado andou), registre só os números e
  não conserte nada.
- Recusa do classificador de segurança em qualquer ação (um apply, o merge, a tag, um secret, o disparo de workflow, a criação de
  conta no ensaio): registre, não repita, não reformule, siga no que não depende dela e ponha o comando exato no topo do relatório.
- Cota de Actions esgotada ou CI fora do ar: entregue o resto e registre; nenhuma migration toca banco real sem o CI tê-la rodado.
- A mesma falha voltando depois de umas 3 tentativas: mude de abordagem e registre a troca.

# Git e segurança
- Branch f73-rede-do-piloto, a partir da main em v1.85.0, com commits pequenos e frequentes: o git é o jeito de desfazer depois,
  porque o desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR, conventional (docs(f73): …, test(f73): …,
  feat(f73): …, fix(f73): …, chore(f73): …).
- Documentação primeiro: commite esta ordem num commit de documentação; o docs/PLAN-F73.md vem antes do primeiro commit que toca
  supabase/, src/, scripts/ ou .github/.
- A ordem dos commits: as travas vermelhas; as migrations (uma por commit, com db:lock); o rollback e a cadeia; os roteiros; o
  injetor (se ganhar mutações); o app e os scripts por área; os documentos (um commit por documento grande); a versão.
- Pushes agrupados (cada um custa CI numa cota apertada). PR com gh pr create, como rascunho desde o primeiro push com CI. O merge
  acontece quando verificar e banco-sem-docker estão verdes, a Frente E fechou limpa e as migrations estão aplicadas no ensaio e
  em produção. A evidência pós-deploy vai num PR só de documentação, com a tag.
Fica fora desta run, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- no git: push forçado, git reset --hard, git checkout -- ., git clean -fd, amend de commit que não é seu;
- nas migrations: editar migration já aplicada, supabase db push, migration repair, db reset --linked, cascade, DDL dinâmica,
  função com SQL, tabela ou coluna como parâmetro;
- nos bancos vivos: db:seed, db:reset, carga, pg_stat_statements_reset(); qualquer escrita em PRODUÇÃO além dos applies, do
  snapshot da WAP e do rollback autorizado; imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio, token, a amostra das
  checagens ou conteúdo de snapshot;
- nas credenciais: abrir, filtrar, imprimir ou copiar o .env.local (nem você, nem subagente: os scripts o leem por --env-file);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave service_role, um token, uma senha ou o CRON_SECRET. Senha
  de conta fictícia do ensaio é gerada aleatória e vai direto para o secret pela entrada padrão;
- no repositório: a proteção da main, workflows além do que o canário exige no saude.yml, dependências, linhas de base, AGENTS.md.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar um
subagente, passe o modelo:
- haiku: as buscas no repositório (quem consome o resumo, onde a frase "única em produção até a F73" vive, os testes vizinhos da
  Zona destrutiva, as referências à F73 nos documentos), resumir logs do CI;
- sonnet: os roteiros SQL do CI (nascer, remover, expurgar, resumo por empresa, restauração com duas empresas), um subagente por
  roteiro, em paralelo, a partir do PLAN; o gerador de snapshot e a rota agendada com os testes; o restaurador por empresa com os
  testes; a seção do canário e a trava; a UI da Zona destrutiva; os rascunhos da política de retenção, do Anexo F73, do
  RUNBOOK-ALARME e das fichas F73/F73B;
- opus: a revisão adversarial final e o cético.
Ficam com você, sequenciais: o censo e o PLAN, as funções security definer e as policies (o caminho crítico de isolamento), o
rollback, a Frente E inteira e os applies. No prompt de cada subagente, diga com todas as letras: que ele não abre nem imprime o
.env.local; que de banco só lê catálogo, contagens e hashes e não escreve em banco vivo; que todo dado de teste é fictício (regra
2, domínio .example); que cada frase sobre o sistema leva a fonte (arquivo:linha ou migration) no rascunho; o que é "pronto" na
parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos tocados, typecheck, lint, db:test:um nos
roteiros tocados). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não conseguir rodar, diz qual não
rodou e por quê. Volta só com resumo e números medidos.

Escreva docs/PLAN-F73.md antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de aplicar em produção, uma revisão adversarial em contexto limpo, numa rodada só: subagentes leem o diff pelo SHA contra o
PLAN-F73.md e os 14 critérios e listam todas as lacunas de correção e de requisito com arquivo:linha, evidência e severidade
(estilo fica de fora); um cético opus tenta refutar só os críticos e altos. Corrija os que sobreviverem; os demais vão para o
relatório. As perguntas: um admin ou operador de A consegue gerar, ler, restaurar, expurgar ou apagar algo de B? Alguém que não é a
plataforma chama alguma ferramenta nova? Alguma tabela ou objeto da empresa fica fora do snapshot, da restauração ou da remoção? A
restauração ou a remoção tocam linha de outra empresa (gatilho, sequência compartilhada, FK)? O snapshot fica legível por quem não
devia (policy do bucket, URL assinada)? O expurgo guarda cópia em algum lugar (trilha, log, backup automático)? O canário passa no
vazio, ou fica verde com uma empresa a mais? O resumo revela número de outra empresa? A rota agendada responde sem o segredo? Há dado
real em alguma evidência?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
docs/RELATORIO-F73.md, em pt-BR, no padrão dos relatórios da F45 à F72B, no tamanho que o conteúdo pede, sem seções de enchimento,
com o roteiro do Johnny no TOPO:
- se algo ficou pendente (um apply, o merge, a tag, o CRON_SECRET, um secret, a contração), os comandos exatos primeiro;
- o rollback, sempre: o F73-desfaz.sql e, com o app novo no ar, o revert do PR e o deploy antes;
- a conferência dele: entrar com a conta do dia a dia e ver tudo igual; abrir a Zona destrutiva e ver as ferramentas novas;
  /api/saude com 1.86.0; no dia seguinte, a Parte B com o canário "dormente: 1 empresa"; na semana seguinte, o primeiro snapshot
  semanal da WAP no bucket;
- as pendências que continuam dele (o cadastro público, as senhas dos gestores, VIEW_SESSION_SECRET, #103 e #84), sem repetir o
  passo a passo;
- o git diff v1.85.0 v1.86.0 --stat, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da F73B (o piloto), que só faz sentido com o cliente e os custos decididos; o #84 e o seed com
  duas empresas seguem como avulsas.
Depois: o que mudou, por arquivo e por quê; os números medidos lado a lado com os 10 fatos, cada divergência explicada; as decisões
(aponte DECISOES.md); o censo; a Frente E passo a passo com as contagens e os hashes (só números); a tabela de cobertura do
alarme; as sabotagens com a saída real; o espaço medido e a projeção de um ano; os 14 critérios autoverificados; uma tabela de
tempo (início e fim de cada frente e de cada passo da Frente E e de produção, pelo horário do comando date, e quantas vezes a suíte
completa e o CI rodaram); o estado de repouso (o que acontece se o projeto parar aqui dois meses: a rotina semanal gravando e
podando, o canário dormente, nada a mais agendado); e a seção "o que este relatório NÃO prova", no mínimo: o isolamento com duas
empresas REAIS em produção (F73B); a restauração em produção (desenhada, nunca exercida); o envio de e-mail do convite (SMTP é da
F73B); nada sobre os dados do #84.
Evidências, não afirmações: a saída real dos comandos, em docs/f73-evidencias/. Termine a resposta final com um resumo de até 5
linhas em pt-BR.

# Idioma
Narrativa, plano, ata, relatório, documentos e comentários em pt-BR. Domínio em português sem acento (empresa, snapshot,
retencao, expurgo, canario, nascer, remover); utilitários e infraestrutura em inglês, como o repositório já faz; os nomes que o
projeto fixou ficam como estão. Commits em pt-BR, conventional. As mudanças do registry.ts em linguagem de operador e sem nome de
cliente.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F73.md com o censo das tabelas da empresa derivado do catalogo dos dois bancos; package.json em 1.86.0; docs/RELATORIO-F73.md com o roteiro do Johnny, o rollback e a tabela de tempo; a ficha F73 reescrita e a ficha F73B escrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo e o de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations aplicadas no ensaio e em producao, a Frente E inteira no ensaio (nascer, operar, canario verde e vermelho com sabotagem, snapshot, dano, restauracao com o hash do manifesto e os docx iguais, expurgo, remocao) com o ensaio de volta a uma empresa e o hash da WAP igual ao do comeco, o deploy 1.86.0 com smoke sem falha, conferidor com 0 recusadas, checagens iguais a linha travada, canario dormente em producao, um snapshot da WAP em producao com manifesto igual as contagens, nenhuma empresa nova em producao e a tag v1.86.0 publicada; (b) a main nao estava em v1.85.0 ou havia trabalho aberto: so o PLAN-F73.md, com o motivo no topo do RELATORIO-F73.md; (c) a Frente E divergiu: nada em producao, PR sem merge, o caso no topo do RELATORIO-F73.md; (d) o lock nao veio ou o classificador barrou um apply: o aplicado fica, PR aberto sem merge, comandos no topo do RELATORIO-F73.md; (e) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, caminho B no topo do RELATORIO-F73.md; (f) smoke, conferidor ou checagens reprovaram em producao: rollback aplicado (ou o comando no topo), causa no topo do RELATORIO-F73.md; ou (g) CI ou cota de Actions bloqueados, com a pendencia no topo do RELATORIO-F73.md; ou pare apos 8 turnos
```

---

## Como executar

### O que esta fase muda, em português claro

Nada muda na tela de quem opera o sistema. Muda o que você, como plataforma, passa a ter na mão antes de pôr um cliente dentro:
um jeito nomeado de criar uma empresa, de guardar uma foto completa dela toda semana, de devolver só ela a um ponto anterior, de
apagar dado retido quando um cliente pedir, e de apagar a empresa inteira se o piloto der errado. E o alarme diário passa a vigiar
o isolamento entre empresas e a idade do último backup de cada uma. A prova de tudo isso acontece no ensaio, com uma empresa de
mentira que nasce e morre na mesma run.

### Pré-voo (uma vez, ~15 minutos)

Este arquivo já está salvo em `docs/prompts/F73-rede-do-piloto-ultracode.md`, **sem commit**. O agente o commita na branch da
fase. O prompt cita os 10 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você colar o bloco.

**1. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Esta fase usa o ensaio mais do que qualquer outra: sem ele, nada vai a produção.

**2. Não mexa em contas, vínculos nem empresas durante a run.** Use o sistema normalmente.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A main em v1.85.0 e a árvore limpa.
git tag --list v1.85.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F73-rede-do-piloto-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Produção com a mesma versão, e os alarmes #84 e #103.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE.
node scripts/smoke/smoke-prod.mjs

# gh autenticado (o agente vai criar e apagar secrets do ENSAIO para o canário).
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

**4. Opcional, mas evita uma pendência: a CLI da Vercel logada.** Se `vercel whoami` responder com a sua conta, o agente grava
sozinho o `CRON_SECRET` de produção (um valor aleatório, sem imprimir). Se não, a rota semanal fica recusando até você criar a
variável no painel da Vercel (Settings › Environment Variables › `CRON_SECRET`, só Production) e fazer um redeploy. O relatório
traz o passo no topo.

**5. Configuração do Claude Code** (você já tem das fases anteriores). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

Em `/permissions`, nada pode negar `git push`, `gh`, `node`, `npx tsx`, `vercel` nem as ferramentas do MCP da Supabase.

**6. Dentro do Claude Code, antes de colar:** o MCP da Supabase lista os dois projetos e um `select 1` responde em cada um;
`/memory` lista o `CLAUDE.md` do projeto; a cota de Actions (github.com/settings/billing) tem folga para dois PRs e um disparo
do `saude.yml` contra o ensaio.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**: o smoke, o conferidor e os scripts de ensaio leem o `.env.local`,
   que não vai para a worktree, e o prompt proíbe o agente de copiá-lo.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M).
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais nova). Se
   a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal`. Confira o indicador "◎ /goal active" e, em ⋮ ›
   **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: **Keep computer awake** (Settings › This computer › System), notebook na tomada e de tampa
   aberta.

**Onde o classificador de segurança pode barrar:** a criação das contas fictícias no Auth do ensaio, os `gh secret set`, os
`apply_migration` em produção, o merge, a tag, o `CRON_SECRET` e o disparo do `saude.yml`. Se barrar, o agente registra, segue
no resto e põe o comando exato no topo do relatório.

**Custo.** O caminho crítico fica no Opus: o censo, as funções que decidem quem alcança o quê, o rollback, a Frente E e os
applies. Os roteiros SQL, o gerador de snapshot, o restaurador, o canário, a tela e os rascunhos dos documentos vão em Sonnet, em
paralelo; as buscas no repositório, em Haiku. A revisão adversarial é uma rodada só, com um cético Opus só para os achados
críticos e altos. Espere uma run maior que a F72B (que levou ~4 h): a Frente E tem onze passos no ensaio.

**CLI, se preferir o terminal:**

```powershell
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f73
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Quatro momentos para acompanhar:

1. **O plano.** `docs/PLAN-F73.md` com o censo das tabelas da empresa e a fórmula do hash. Se aparecer um nome, e-mail, id ou
   patrimônio real em `docs/f73-evidencias/`, interrompa a sessão.
2. **A Frente E.** O passo 8 (a restauração voltando igual) e o 11 (o ensaio de volta a uma empresa, com o hash da WAP do
   começo) são os que contam. Se algum divergir, a run para antes de produção sozinha.
3. **O deploy.** `/api/saude` em `1.86.0` e o smoke limpo.
4. **O snapshot da WAP.** O manifesto com as contagens de produção, e o bucket dos snapshots fechado para todo mundo que não é a
   plataforma.

### Ao voltar

1. **Entre e use o sistema** com a conta do dia a dia: tudo igual a ontem. Abra a Zona destrutiva e veja as ferramentas novas
   (snapshot, expurgo, remoção).
2. `git diff v1.85.0 v1.86.0 --stat`. Devem aparecer: as migrations a partir da `0259`, o lock, `F73-desfaz.sql` e
   `f73_rollback.sql`, os roteiros novos, o restaurador, o gerador e a rota agendada, `vercel.json` (o `crons`), a Zona
   destrutiva, o smoke e o `saude.yml` (só as variáveis do canário), o registry, o `package.json`, o `CHANGELOG.md` e os
   documentos (a política de retenção, o PLAN, o relatório, o RUNBOOK, o RUNBOOK-ALARME, a MATRIZ, as fichas F73/F73B). **Não**
   devem aparecer: migration antiga alterada, `package-lock.json` com dependência nova, outro workflow, `AGENTS.md`, número que
   subiu em `scripts/smoke/linha-de-base.json`.
3. Rode você mesmo `npm run test` uma vez.
4. No dia seguinte, a Parte B: o canário "dormente: 1 empresa". Na semana seguinte, o primeiro snapshot semanal da WAP.
5. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o aprendizado e
   rode em sessão limpa.

---

## Suposições que fiz

Confira antes de rodar; qualquer uma que você vetar, me diga e eu ajusto o prompt.

1. **Suas quatro escolhas viraram as decisões 11/12-1 a 11/12-4.**
2. **A empresa nasce por ferramenta nomeada, não por migration.** O RUNBOOK (Anexo F70B) dizia "por migration". Mudei porque uma
   migration levaria o nome do cliente real para o repositório e para o ensaio e o CI, e não serviria para criar a empresa de
   prova só no ensaio (toda migration também roda em produção).
3. **O expurgo não guarda cópia do que apaga.** As ferramentas destrutivas de hoje fazem "backup + trilha"; no expurgo o ponto é
   justamente não guardar, então a trilha leva só contagens e ids. Na auditoria, o evento fica e só o detalhe é apagado.
4. **A rotina semanal usa o Vercel Cron**, que já vem no seu plano Pro da Vercel, com a chave service_role onde ela já mora.
   Descartei o `pg_cron` (extensão nova, que pela regra do projeto precisa da sua aprovação) e o GitHub Actions (exigiria pôr a
   service_role nos secrets do GitHub).
5. **A restauração por empresa continua recusando produção por padrão.** O caminho de produção fica desenhado e testado na mesa,
   com um desbloqueio explícito, mas não é exercido nesta run.
6. **O resumo por empresa:** cada membro vê os números da própria empresa e a plataforma vê o sistema. Checagens que não revelam
   dado de empresa nenhuma podem seguir visíveis a todos. O alarme não pode perder cobertura.
7. **Foram para a F73B:** o selo "N" com contraste baixo em algumas cores e as telas sem sessão com a marca da WAP, porque só
   fazem diferença com a cor e o cliente reais.
8. **A quarentena do advisory lock sai da F73 para o backlog:** o canário desta fase não usa duas sessões simultâneas, então o
   motivo que a trouxe para cá deixou de valer.
9. **Um snapshot da WAP é gerado em produção uma vez**, conferido só por contagens e nunca baixado nem restaurado. É o primeiro
   da série semanal.
