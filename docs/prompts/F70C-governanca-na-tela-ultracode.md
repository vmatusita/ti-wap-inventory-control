# F70C — A governança na tela

Ordem de serviço da fase **F70C** do `PLANO-MULTIEMPRESA.md` (§7). É a última das três em que a decisão 07/12-1 do Johnny
dividiu a ficha F70 original ("A camada de UI multiempresa"):
- **F70** (fechada em 07/12/2026, v1.80.0): a empresa da sessão;
- **F70B** (fechada em 08/12/2026, v1.81.0): a cara da empresa;
- **F70C** (esta): a governança na tela. Os domínios da empresa e o convite, "Tirar da empresa", a lista das contas da
  plataforma, o "suporte do sistema" no histórico e a corrida do bloqueio de login.

A F69 e a F69B fecharam a governança de contas no BANCO e deixaram a tela para depois: o domínio de login virou dado da
empresa (`empresa_dominios`), mas o formulário de convite ainda valida pelo espelho da WAP em TypeScript (fato 4); a
membership é por empresa, mas o admin de um cliente só consegue desativar alguém, nunca tirá-lo da empresa (fato 8); a
plataforma saiu de `membros`, mas nenhuma tela a mostra, e o histórico não diz que um autor é do suporte (fatos 10 e 11); e a
corrida do bloqueio de login entre duas empresas ficou como resíduo aceito "até a F70" (fato 12). Com a segunda empresa,
cada um desses buracos vira um problema na frente de um cliente. Esta fase fecha os cinco.

Esta fase entrega:
- **os domínios da empresa na tela**: a lista dos domínios aceitos no convite, por empresa, lida do banco. O admin da empresa
  vê a lista; só a plataforma acrescenta e retira, pela tela, com trilha (decisão 09/12-2). O formulário de convite e o de
  troca de e-mail validam pela lista da empresa, e o espelho TS deixa de ser fonte;
- **"Tirar da empresa"** como ação de tela (decisão 09/12-1): o vínculo fica guardado como encerrado, a pessoa sai da lista
  de usuários, o nome dela continua no "Quem fez", o login segue a regra do desativar, e um convite novo reabre o vínculo;
- **a lista das contas da plataforma** no `/dev`, só leitura, por função nomeada (decisão 09/12-4);
- **"(suporte do sistema)" no histórico**: onde o nome de uma conta da plataforma aparece como autor, a marca aparece junto,
  com a fonte certa (o conjunto de `plataforma_admins`), e não pela heurística de hoje;
- **a corrida do bloqueio de login fechada** (decisão 09/12-3): a ação que mexe no Auth relê o banco depois e corrige se
  divergiu, e o resumo de integridade ganha a 14ª checagem, que conta contas com o login divergente do vínculo;
- **a ficha F70C reescrita** com o escopo real e as notas para a F71, a F72 e a F73.

Três condições não se negociam:
- **Nenhuma escrita de identidade em banco vivo.** Nenhum convite, tirar, desativar, reativar, vínculo, bloqueio, domínio
  acrescentado ou retirado, conta criada ou link gerado, em produção ou no ensaio, fora de uma transação no ENSAIO que
  termina em ROLLBACK. A API administrativa do Auth não é chamada contra nenhum dos dois bancos: a prova do Auth é de mesa
  (cliente falso) e de CI.
- **A empresa B não alcança nada da A, e ninguém perde histórico.** A leitura dos domínios, o tirar, a lista da plataforma e
  a releitura do login recusam com 42501 quem não tem o direito, antes de qualquer leitura. Tirar da empresa não apaga linha
  nem nome. Nenhuma função nova revela QUAL outra empresa uma conta tem.
- **Para a WAP, só muda o que a fase põe na tela.** A aba de domínios (só leitura para o admin), a ação "Tirar da empresa" e
  a marca "(suporte do sistema)" ao lado do nome das contas da plataforma. O texto do convite e da troca de e-mail, a lista
  de usuários, os cargos, o login e o resto das telas ficam iguais, byte a byte ou com a diferença declarada.

**As decisões do Johnny.**

De 09/12/2026, na conversa que gerou esta ordem:
1. **(09/12-1) "Tirar da empresa" encerra o vínculo e o nome fica.** A linha de `membros` fica, marcada como encerrada: a
   pessoa some da lista de usuários, o nome continua no histórico, o login segue a regra do desativar (bloqueio só quando a
   conta fica sem vínculo ativo em empresa nenhuma), e o reconvite reabre o vínculo. As alternativas descartadas: apagar a
   linha (o nome vira autor em branco no histórico daquela empresa); não criar a ação (desativar bastaria).
2. **(09/12-2) Os domínios: só a plataforma edita.** A plataforma acrescenta e retira domínio pela tela, com trilha na
   Auditoria; o admin da empresa vê a lista e não mexe. As alternativas descartadas: o admin da empresa edita; a tela só lê e
   mudar continua sendo migration.
3. **(09/12-3) A corrida do bloqueio: reconcilia e sonda.** Depois de mexer no Auth, a ação relê o banco e corrige se
   divergiu; e o resumo de integridade ganha uma checagem nova que conta as contas com o login divergente do vínculo. As
   alternativas descartadas: só reconciliar na ação; aceitar o resíduo até a F73.
4. **(09/12-4) A lista das contas da plataforma fica no `/dev`.** Um card "Contas do suporte do sistema" junto do
   diagnóstico, só leitura. A alternativa descartada: uma seção em Administração › Usuários.

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(07/12-1)** a divisão em F70, F70B e F70C; **(08/12-4)** as telas sem sessão com a marca da WAP até a F73 (o
  placeholder `voce@wap.ind.br` do login fica);
- **(13/11-1) "dev sou só eu"**, **(13/11-2) expandir e contrair, zero janela** e **(13/11-3) o #84 travado** (as 13
  checagens remedidas no começo e que não podem subir);
- **(01/12-1)** o convite de quem já tem conta em outra empresa VINCULA sem link, e o link de acesso dessa conta só a
  plataforma gera; **(01/12-2)** desativar vale só na empresa, e o bloqueio de login do Auth só entra quando a conta fica sem
  vínculo ativo em empresa nenhuma;
- **(01/12-4 a 01/12-6)** a F69B: a plataforma faz tudo em toda empresa, sem membership; ela não conta na trava do último
  administrador; o nome dela é legível por todo membro ativo de qualquer empresa;
- **ADR-002 §22**: as decisões de Auth ficam no app, com a resposta do banco, e falham FECHADAS; 42501, não vazio; a
  divulgação mínima (`tem_outra_empresa` só como booleano, nunca qual);
- **F70**: o contexto por request, o cookie que só seleciona, a empresa da guarda nas actions, a empresa do render nos
  formulários de gestão.

## Estado de partida: os 16 fatos medidos (09/12/2026, ~09:15)

1. **O estado.** `main` em `7a14f118` (o merge do PR #117, o fecho da F70B), árvore limpa, tags `v1.80.0`, `v1.80.1` e
   `v1.81.0` publicadas. A última migration é a `0241` (a contração da `contexto_da_sessao`): esta fase começa na
   **`0242`**. Versão **`1.82.0`**.
2. **A ficha.** No §7 do plano, "F70C — A governança na tela" é curta: os domínios e o convite (a tela de domínios e a
   validação do formulário pela lista da empresa da sessão; a leitura de `empresa_dominios` pelo administrador); "Tirar da
   empresa" como ação de tela; a lista das contas da plataforma (só leitura, por função nomeada); o "suporte do sistema" no
   histórico; a corrida do ban (ADR-002 §22). As notas F71, F72, F73 e a nota F70B (a marca no topo não muda as telas de
   usuários e de domínios; tela nova com cabeçalho próprio recebe a sigla por prop de `escolhidaDaSessao()`). O detalhe está
   na **ficha de origem da F70**, preservada abaixo da F70B, nas notas F69 (itens 1 a 5) e F69B (itens 1 a 5). O
   `RELATORIO-F70.md` §15 lista o backlog F70C em 6 itens, e o ADR-002 §22.10 registra a corrida como "resíduo aceito,
   destino F70".
3. **Os domínios no banco** (`0218`). `empresa_dominios (empresa_id, dominio, created_at)`, PK composta (um domínio pode
   estar em mais de uma empresa: o caso `@stefanini.com`), CHECK de forma (minúsculas, começa com `@`, rótulos
   `[a-z0-9-]` separados por ponto), teto de 100. RLS ligada e nenhuma policy (deny-all), sem `guarda_empresa`
   (`k_empresa_id_sem_guarda` de `imutabilidade_tenant.sql`). O seed: os três da WAP. Quem a lê, todos como dono:
   `email_casa_dominio` (o casamento, invoker, sem EXECUTE para ninguém), o gatilho `handle_new_user` ("ALGUMA empresa
   aceita?", `0222`/`0223`), `conta_por_email` (`dominio_aceito_aqui`), `vincular_conta` (22023) e
   `conferir_troca_de_email`. O advisor `rls_enabled_no_policy` conta 8, com ela e `plataforma_admins` entre eles.
4. **O espelho TS.** `src/lib/auth/dominios-email.ts`: `DOMINIOS_OPERADOR` (os três), `emailDeOperador()`,
   `DOMINIOS_TEXTO`. Os consumidores fora da ajuda:
   - `components/admin/convidar-usuario-dialog.tsx` (a validação no cliente, `:69`; o texto, `:221` e `:242`; o placeholder
     `nome${DOMINIOS_OPERADOR[0]}`, `:232`);
   - `components/admin/usuarios/alterar-email-dialog.tsx` (o mesmo, `:48`, `:94`, `:115`, `:127`);
   - `lib/validators/admin.ts` (o Zod do convite, `:20`, e o da troca de e-mail, `:99`);
   - `lib/auth/convite.ts` (`msgDominioNaoAceito`, `:99`).
   As travas: `src/lib/validators/dominios-sql.test.ts` (o array = o que as migrations semeiam para a legada) e
   `supabase/tests/dominios_login.sql` (D0 e D1). Na **ajuda**: 8 usos de `DOMINIOS_TEXTO` em 6 arquivos de conteúdo
   (`acesso-e-sessoes`, `administracao`, `limites-e-atalhos`, `mensagens-de-erro`, `problemas-import-e-acesso`,
   `usuarios-e-senhas`) e 3 testes da ajuda (`comecar`, `gestao`, `referencia`). A ajuda é da F71. Comentários citam o
   arquivo em `proxy.ts:10`, `papeis.ts:7` e `auditoria.ts:6`. `src/lib/identidade/sem-sigla.test.ts` mantém duas exceções
   com destino F70C: `login/page.tsx` (`voce@wap.ind.br`, sem sessão, que fica pela 08/12-4) e `dominios-email.ts`.
5. **A ordem da lista.** O texto de hoje é `@wap.ind.br, @stefanini.com ou @latam.stefanini.com` (a ordem do array), e o
   placeholder do convite usa o primeiro. As três linhas do seed nasceram no mesmo `insert`, então têm o mesmo `created_at`:
   o banco não guarda a ordem de hoje. Ordem alfabética muda o texto da WAP. "Domínio decrescente" reproduz a ordem de hoje
   por coincidência.
6. **A tela de usuários.** `/admin/usuarios` (`page.tsx`, 170 linhas) tem duas abas (`abas-usuarios.tsx`: "Usuários" e
   "Auditoria", por `?aba=`). A lista vem de `listarUsuarios(empresa)` → `contas_da_empresa(p_empresa)` (`0219`: `id`,
   `email`, `ultimo_acesso`, `banido`, `ativo_em_outra_empresa`; membros de qualquer situação, perfil não arquivado; guarda
   `e_admin_na`, 42501). As ações de linha: `usuarios-tabela.tsx` (315 linhas), `status-usuario-acoes.tsx`
   (desativar/reativar), `editar-usuario-dialog.tsx` e `cargo-e-filiais.tsx`, `gerar-link-acesso.tsx`, e as do dev em
   `acoes-dev.tsx` (trocar e-mail, apagar, encerrar sessões). A `AdminNav` tem 9 itens, nenhum de domínios.
7. **O desativar e o login hoje.** `definirStatusUsuario` (`actions/admin.ts:610`): a guarda e a empresa do render →
   `definir_situacao_na_empresa(p_empresa, p_alvo, p_ativo)` (`0220`; trava advisory por conta,
   `hashtext('conta_vinculos')`; devolve `tinha_vinculo_ativo` e `tem_vinculo_ativo`) → `decidirLoginNoAuth`
   (`src/lib/auth/conta-compartilhada.ts`, puro) → `aplicarLoginNoAuth` (`actions/admin.ts:309`, `updateUserById` com
   `ban_duration` `876000h` ou `none`) → `registrarEventoAdmin`. Avisos para `falhou`, `sem-resposta` e `mantido`. O
   convite (`convidarUsuario`, `:124`) faz o mesmo no evento `vinculou` (`:178`).
8. **Não existe "Tirar da empresa".** O admin da empresa só desativa. Apagar a conta (`apagarUsuario`,
   `actions/dev.ts:131` → `apagar_usuario`, `0189`) é só do dev e, se a conta é de outra empresa também, só da plataforma:
   ela arquiva o perfil, desliga TODAS as memberships sem apagar linha (o "Quem fez" depende delas) e apaga os vínculos de
   filial. `vincular_conta` (`0228`) recusa com 23505 quem já tem linha em `membros` desta empresa, em qualquer situação ("use
   Editar"); e o `v_outra` dela (`tem_outra_empresa`) conta membership de outra empresa em QUALQUER situação. `conta_por_email`
   (`0219`) devolve uma linha com `existe`, `conta_id`, `membro_aqui`, `papel_aqui`, `ativo_aqui`, `perfil_arquivado`,
   `tem_outra_empresa`, `alvo_plataforma`, `nunca_entrou`, `dominio_aceito_aqui`, `sou_dev_aqui` e `sou_plataforma`, e o app
   a lê por forma estrita (`respostaDeConta`, `convite.ts`): uma coluna a mais derruba a leitura do app velho.
9. **O nome no histórico.** `perfis_de_colegas()` (`0226`) libera o perfil de todo membro das empresas de
   `empresas_do_membro()`, em QUALQUER situação, mais a plataforma. `empresas_do_membro()` (`0225`) devolve só as memberships
   ATIVAS de perfil não arquivado (mais todas, para a plataforma). Então: apagar a linha de `membros` tira o nome do "Quem
   fez" daquela empresa; manter a linha (inativa) o preserva. `membros` (`0153`): `id`, `empresa_id`, `profile_id`, `papel`,
   `ativo`, `created_at`; `unique (empresa_id, profile_id)`; sem `updated_at`; escrito só por RPC `security definer` (as
   guardas de `0153`, `0228` e `0230`).
10. **A plataforma.** `plataforma_admins (profile_id pk, created_at)` (`0154`), deny-all; `e_plataforma()` (`0224`) lê só
    ela. Nenhuma função devolve a LISTA, e nenhuma tela a mostra (ADR-002 §23.6). O `/dev`
    (`src/app/(app)/dev/page.tsx`: os cards "Diagnóstico", "Integridade (do sistema)", "Auditoria completa" e os seguintes)
    só abre para o cargo dev de navegação (`dev/layout.tsx:26`), e desde a F69B o dev é só a plataforma (CHECK
    `membros_sem_cargo_dev`). Em produção são 2 contas da plataforma (F69B).
11. **O "suporte do sistema" e o "Quem fez".** O rótulo `ROTULO_SUPORTE_DO_SISTEMA = '(suporte do sistema)'` existe só no
    filtro "Quem fez" da Auditoria completa do `/dev` (`listarAutoresDaAuditoria`, `queries/eventos-admin.ts:124-146`), e a
    regra dele é uma heurística: "perfil sem membership em empresa nenhuma = suporte". Com o cadastro público ligado (ata F69
    (vi)), um perfil de auto-cadastro também não tem membership e sai rotulado como suporte para a plataforma, que lê todos os
    perfis. Os pontos que leem o nome de quem fez (embeds `autor:profiles!…(nome)`):
    - movimentações (`queries/formas/movimentacoes.ts:35` e `:179`);
    - anotações (`queries/formas/ativos.ts:113`, `relatorios/fonte-operador.ts:349`);
    - lançamentos de item (`queries/formas/itens.ts:57`);
    - termos (`queries/formas/termos.ts:51`);
    - relatórios gerados (`queries/formas/relatorios-gerados.ts:306`, `queries/formas/relatorios.ts:198`);
    - a trilha (`queries/formas/eventos-admin.ts:15`);
    - os exports (`actions/exportar.ts:456`, `app/(app)/dev/acoes-export.ts`).

    Os componentes e rotas que mostram: `ativos/linha-do-tempo.tsx`, `itens/historico-lancamentos.tsx`,
    `movimentacoes/lista-movimentacoes.tsx`, `/movimentacoes`, `admin/usuarios/auditoria-tabela.tsx`,
    `relatorios/manutencao-casos.tsx`, `relatorios/gerados/**`, `lib/relatorios/versao-snapshot.ts`,
    `lib/relatorios/montagem/estoque.ts`. A porta não mostra nome de pessoa (F68), e fica assim. Na F69B, 872 das 4.038
    movimentações de produção tinham a plataforma como autora.
12. **A corrida** (ADR-002 §22.10). A trava por conta ordena as LEITURAS do banco, não as chamadas ao Auth feitas depois do
    commit. Um desfecho possível: a empresa A desativa (o banco diz "sem vínculo ativo": banir) e a B reativa quase junto (o
    banco diz "não tinha": desbanir); o desbanir de B chega ao Auth antes do banir de A, e a conta fica bloqueada com vínculo
    ativo em B. O inverso deixa o login liberado sem vínculo nenhum: inócuo para dado (`papel_atual()` fecha tudo), mas é
    estado divergente. Hoje é inalcançável, porque há uma empresa só.
13. **O resumo de integridade.** 13 chaves. O núcleo `checagens_integridade_nucleo()`, o `checagens_integridade_resumo()` e
    o `dev_checagens_integridade()` (`0229`); a lista `CHECAGENS` em `src/lib/queries/dev.ts` (`TOTAL_CHECAGENS`);
    `scripts/smoke/linha-de-base.json` (uma linha por alvo); `scripts/smoke/cobertura.test.mts`, `alarme.test.mts`;
    `supabase/tests/integridade_alarme.sql`. O molde de chave nova é a F64 (`kit_motivo_orfao`, `0164`): entrou com 0 nos
    dois alvos, em todos esses lugares, no mesmo commit da migration, e "acrescentar uma chave NOVA com 0 não é subir a linha
    de base" (o `_f64` do JSON). O alarme trata chave sem base como achado (`alarme.test.mts:436`). As chaves
    `perfil_sem_conta` e `conta_sem_perfil` já leem `auth.users` no núcleo. No fecho da F70B, produção:
    `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, o resto 0;
    ensaio: `operador_sem_filial 1`.
14. **A trilha.** `src/lib/auditoria.ts`, `ACOES_ADMIN` (lista TS; a coluna `acao` só tem o CHECK de comprimento ≤ 80,
    `0184`), com os rótulos e o filtro da Auditoria. É escrita pelo app, depois da RPC, com a empresa ALVO
    (`registrarEventoAdmin`).
15. **As travas que encostam na fase.** De mesa: `queries/fronteira-admin.test.ts` (allow-list de `queries/admin.ts`),
    `auth/conta-compartilhada.test.ts`, `auth/convite.test.ts`, `actions/guardas-de-action.test.ts`,
    `actions/catalogo-empresa-do-render.test.ts`, `actions/empresa-do-render-gestao.test.ts`,
    `validators/dominios-sql.test.ts`, `identidade/sem-sigla.test.ts`, `identidade/sem-literais.test.ts`. Roteiros:
    `dominios_login.sql`, `cargo_por_empresa.sql`, `plataforma_sem_membership.sql`, `identidade_por_empresa.sql`,
    `isolamento_tenant.sql`, `catalogo_secdef.sql`, `catalogo_policies.sql`, `seguranca_catalogo.sql`,
    `definer_sem_tenant.sql`, `integridade_alarme.sql`, `imutabilidade_tenant.sql`.
16. **A linha de base** (fecho da F70B, 08/12):
    - 340 arquivos e 10.339 casos de teste (CI); o injetor em 234/234 (quarentena 2 de 236);
    - `public` com 136 funções, 83 `security definer`; executáveis por `anon`: 2;
    - advisors `anon_security_definer` 2 · `authenticated_security_definer` 50 · `rls_enabled_no_policy` 8 · senha vazada 1;
    - a MATRIZ até o R-ACC-206, o ADR-002 até o §25, o RUNBOOK até o Anexo F70B;
    - suíte, lint, typecheck, build e contraste juntos: cerca de 8 min (F69B).

    As pendências que continuam com o Johnny: o cadastro público ligado, as senhas antigas dos gestores,
    `VIEW_SESSION_SECRET` na Vercel e as issues #103 e #84.

## As frentes, e por que nesta ordem

A: o censo e o "antes". Nada se decide sem a tabela-verdade de cada estado da membership contra cada leitor e escritor, de
cada consumidor dos domínios, de cada ponto do "Quem fez" e de cada entrelaçamento da corrida. B: as travas, vermelhas antes
da correção. C: o banco, todo aditivo (o vínculo encerrado, os domínios, o tirar, a releitura do login, a plataforma, a 14ª
checagem), aplicado antes do deploy. D: o app. E: os roteiros, o rollback e o injetor. F: os documentos. G: o fechamento, com
a contração só se alguma forma de retorno mudar.

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F70C do `docs/PLANO-MULTIEMPRESA.md` (§7), a última das três em que a decisão 07/12-1 do Johnny dividiu a
ficha F70: a governança na tela. Ao terminar:
- os domínios aceitos de cada empresa são lidos do banco por uma função nomeada, com guarda do administrador DA empresa
  (42501); a tela mostra a lista da empresa escolhida; só a plataforma acrescenta e retira domínio, pela tela, com trilha
  (09/12-2); `empresa_dominios` continua deny-all;
- o convite e a troca de e-mail validam pela lista da empresa (o formulário pela lista que o servidor passa; a action pela
  lista lida para a empresa da guarda; o banco continua a garantia). O espelho TS da WAP não é consumido por formulário,
  validator, action nem query; para a WAP, os textos são os de hoje;
- "Tirar da empresa" existe na tela e no banco (09/12-1): a linha de `membros` fica, encerrada e inativa; a pessoa some da
  lista de usuários; o nome continua no "Quem fez"; os vínculos de filial saem; o bloqueio de login segue a regra do
  desativar; um convite novo reabre o vínculo com o cargo e as filiais do convite;
- a ação que mexe no bloqueio de login reconcilia: depois do Auth, relê o banco e corrige até convergir, com o protocolo
  provado contra os entrelaçamentos da corrida; o resumo de integridade tem a 14ª chave, que conta as contas com o login
  divergente do vínculo, nos lugares do molde da F64 (09/12-3);
- o `/dev` tem o card "Contas do suporte do sistema", só leitura, por função nomeada que recusa quem não é plataforma
  (09/12-4);
- todo "Quem fez" (tela, export, relatório gerado) marca as contas da plataforma com "(suporte do sistema)", pelo conjunto de
  `plataforma_admins`, e a heurística "sem membership = suporte" saiu;
- provado: com uma empresa fictícia e uma conta fictícia nas duas (CI, mesa, fotos e, no ensaio, só dentro de uma transação
  desfeita), os domínios, o tirar, o reconvite e o login funcionam por empresa; com a WAP sozinha em produção, a lista de
  usuários, os cargos, os textos e as 13 checagens são os de antes;
- a ficha F70C reescrita com o escopo real, as decisões e as notas.

Uma run, um PR de código e um PR de documentação com a tag (mais um PR de contração só se alguma forma de retorno mudar).
Versão `1.82.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0, §1, §3 e §4, com as 10 regras comuns (a 2, estado de repouso; a 4, trava antes da correção; a 5, no-op primeiro; a
    8, migration nunca se edita; a 10, a ORDEM de rollback);
  - a ficha **F70C** no §7, as fichas **F70** e **F70B** fechadas logo acima dela, e a **ficha de origem da F70**, com as
    notas F69 e F69B. A ficha de origem e as notas são a fonte do detalhe, exceto onde esta ordem declara divergência medida e
    onde as decisões 09/12-1 a 09/12-4 fecham o que elas deixaram em aberto;
  - as fichas **F71**, **F72** e **F73**, para saber o que NÃO antecipar.
- `docs/prompts/F70C-governanca-na-tela-ultracode.md`: o cabeçalho, com os **16 fatos medidos** e as decisões do Johnny. Este
  prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md` e os aninhados `src/lib/auth/CLAUDE.md`, `src/components/layout/CLAUDE.md`,
  `src/lib/ajuda/CLAUDE.md` (para saber o que não tocar), `src/lib/versoes/CLAUDE.md`, `supabase/CLAUDE.md` e
  `scripts/db/CLAUDE.md`. As regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- **Os moldes:**
  - a **F69** (`PLAN-F69.md`, `RELATORIO-F69.md`, a ata de 01/12, o ADR-002 §22): os domínios por empresa, a conta
    compartilhada, `conta_por_email`, `vincular_conta`, `definir_situacao_na_empresa`, a trava por conta, as decisões de Auth
    no app com resposta do banco, `fronteira-admin.test.ts`;
  - a **F69B** (ADR-002 §23, o Anexo F69B do RUNBOOK): a plataforma fora de `membros`, `e_plataforma()`, a trava do último
    administrador sem a plataforma, o nome dela legível;
  - a **F70** e a **F70B** (os relatórios, a ata de 07/12 e 08/12): o contexto, a empresa da guarda, a empresa do render, as
    prévias estáticas e as fotos, o conta a conta, a transação de fixture desfeita no ensaio, expandir e contrair;
  - a **F64** (a 13ª chave, `kit_motivo_orfao`, `0164`, e o `_f64` da linha de base) e a **F55** (o alarme, a conta do
    smoke).

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F69 a F70B), o `ADR-002` (§13 a §25), o
  `ADR-003`, a `docs/ARQUITETURA.md` (§4 e §10) e a `docs/MATRIZ-REGRAS.md` (até o R-ACC-206).
- O código, nesta ordem:
  - as migrations `0153` (`membros`), `0154` (`plataforma_admins`), `0189` (`apagar_usuario`, `exigir_gestao_de`), `0218`
    a `0223` (a F69), `0224` a `0230` (a F69B), `0184` (os CHECK de comprimento da trilha), `0164` e `0229` (o resumo de
    integridade);
  - `src/lib/auth/` (todos), `src/lib/actions/{admin,dev,erros}.ts`, `src/lib/queries/{admin,eventos-admin,dev}.ts`,
    `src/lib/validators/admin.ts`, `src/lib/auditoria.ts`, `src/lib/empresa/` (o contexto, a empresa do render), e os
    leitores do fato 11;
  - `src/app/(app)/admin/**`, `src/app/(app)/dev/**`, os componentes de `admin/` e `admin/usuarios/`, e os do fato 11;
  - os roteiros do fato 15, `supabase/tests/_asserts.sql`, `supabase/ci/bootstrap-*.sql`, `f69_rollback.sql`,
    `f69b_rollback.sql`, `f70b_rollback.sql`;
  - `scripts/smoke/{smoke-prod,integridade,alarme}.mjs` e `linha-de-base.json`, `scripts/formas/conferir.mts`,
    `scripts/perf/{medir,medir-rls,conta-a-conta}.mjs`, `scripts/db/{classificar-migration,mutacoes,run-mutation-tests,
    corpo-vigente,diff-tipos}.mjs`, `scripts/design/previa-f70b.tsx` (o molde da prévia) e `.github/workflows/{ci,saude}.yml`
    (só leitura).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 16 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a `main` está em `v1.81.0`, sem trabalho aberto da F70B? Qual é a primeira migration e a versão;
- **fatos 4 e 11**: o censo completo dos consumidores do espelho TS e de todo ponto que mostra quem fez, inclusive o que este
  cabeçalho não listou;
- **fato 5**: a ordem dos domínios que reproduz o texto da WAP, e se o banco tem alguma ordem guardada;
- **fatos 8 e 9**: o que cada leitor e escritor de `membros` faz com uma linha inativa, e o que faria com uma encerrada;
- **fato 12**: os entrelaçamentos da corrida, escritos como linha do tempo (quem comita, quem lê, quem chama o Auth);
- **fato 13, antes de existir a chave**: a contagem da 14ª checagem nos dois bancos, pelo SQL de contagem só leitura. Só
  `chave, total`;
- **a heurística do fato 11**: quantos perfis não arquivados, fora de `plataforma_admins`, não têm membership nenhuma nos
  dois bancos (só a contagem). É quantos o filtro de hoje rotula errado;
- **as 13 checagens**, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos (a F70B usou
  PGlite). O CI é a autoridade.
- `node scripts/perf/conta-a-conta.mjs` para a lista de usuários conta a conta; `node scripts/perf/medir.mjs` para o tempo
  por rota, antes e depois do deploy.
- `node scripts/design/capturar.mjs` sobre prévias estáticas com dados fictícios (nunca banco).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f70c-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs` e
  `generate_typescript_types`.
- A documentação oficial atual (regra 6), pelo Context7 ou on-line: `auth.admin.updateUserById` e `ban_duration` no
  `@supabase/supabase-js`; `cache()` do React 19 em Server Component e o que vale dentro de Server Action; os Server Actions
  do Next 16.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F70C.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 16 fatos remedidos**, com cada divergência anotada, e a confirmação de que a `main` está em `v1.81.0` sem nada
  aberto.
- **A tabela-verdade da MEMBERSHIP**: as linhas são os estados (ativa, desativada, encerrada, conta arquivada, plataforma,
  perfil sem membership); as colunas são cada leitor e escritor: a lista de usuários (`contas_da_empresa`), `papel_atual` e
  as funções de conjunto, `perfis_de_colegas`, `conta_por_email`, `vincular_conta`, `definir_situacao_na_empresa`,
  `apagar_usuario`, `idsDeAdminsAtivos` e a trava do último administrador, o seletor e o contexto, a regra do bloqueio, o
  reconvite, o "Reativar". Nenhuma célula sem destino.
- **A tabela-verdade dos DOMÍNIOS**: cada consumidor dos fatos 3 e 4, de onde vem a lista depois (a função nova, para qual
  empresa), o texto antes e depois para a WAP e para a "Empresa Alfa" (fictícia, domínio `@alfa.example`).
- **A tabela-verdade do "QUEM FEZ"**: cada ponto do fato 11, quem lê, a fonte do conjunto da plataforma, o texto antes e
  depois para um autor da plataforma, um membro, um ex-membro encerrado e um perfil de auto-cadastro.
- **A tabela-verdade do LOGIN**: cada ação (convidar/vincular, desativar, reativar, tirar, reconvidar) × o estado da conta nas
  duas empresas → o estado desejado no Auth; e a corrida do fato 12 como linha do tempo, com cada entrelaçamento e o desfecho
  do protocolo em cada um.
- **A tabela-verdade das TRAVAS** tocadas (fato 15), o que cada uma exige hoje e depois, com a contagem.
- **O desenho**, com as decisões 1 a 20 de "Autonomia" tomadas por escrito.
- **A ordem das migrations e a de rollback** (o inverso do apply, com o revert do app ANTES do banco; e, se houver
  contração, a função antiga recriada ANTES do revert do app), também no rodapé de cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f70c-evidencias/antes/`:
  - o md5 de `qual`/`with_check` das policies e do `prosrc` de todas as funções de `public`, com assinatura; o conjunto das
    executáveis por `anon`;
  - **a lista de usuários conta a conta**: para cada administrador vivo da WAP, com as claims dele numa transação com
    rollback, o que `contas_da_empresa` devolve: linhas, ativos, banidos, `ativo_em_outra_empresa` verdadeiros. Só contagens;
  - a contagem da 14ª checagem pelo SQL de contagem (antes de a chave existir) e a dos perfis sem membership fora da
    plataforma;
  - as linhas de `empresa_dominios` da WAP (os três domínios são configuração e já estão no código);
  - o tempo por rota (`medir.mjs`), com a régua escrita ANTES de medir;
  - as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados por nível e nome.

  Só contagem, nome de objeto de esquema, texto de esquema, plano, configuração e hash.
- **As fotos "antes"**, da prévia estática com dados fictícios: Administração › Usuários (a lista com uma conta ativa, uma
  desativada e uma "login liberado por outra empresa"), a aba Auditoria, a linha do tempo de um ativo com um autor da
  plataforma, a lista de movimentações, o diálogo de convite e o `/dev`, nos dois temas, desktop e celular, em
  `docs/f70c-evidencias/antes/fotos/`.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f70c-evidencias/B-travas/`. Fica vermelha no PR
em rascunho e verde no commit seguinte (o molde das F64 a F70B).
- **O tirar** (roteiro): a linha fica, inativa e encerrada; os vínculos de filial saem; o nome continua legível por um
  colega da empresa; o último administrador não sai (a plataforma não conta, 01/12-5); ninguém tira a si mesmo; a conta da
  plataforma não é alvo; outra empresa recebe 42501; a resposta "tinha/tem" vem certa. Hoje reprova (a função não existe).
- **O reconvite** (roteiro): convidar uma conta encerrada reabre a mesma linha, com o cargo e as filiais do convite; "Reativar"
  numa linha encerrada recusa com a frase que manda convidar de novo; a resposta de `conta_por_email` deixa o app distinguir
  reabertura de "já tem acesso". Hoje reprova (23505).
- **Os domínios** (roteiro): a leitura só para o administrador DA empresa (42501 para operador, para administrador de outra
  empresa e para sem sessão); a escrita só para a plataforma (42501 para o administrador da empresa); a forma, o duplicado e o
  que retirar não faz (não tira ninguém, não mexe em conta). Hoje reprova.
- **A plataforma** (roteiro): a lista só para a plataforma (42501 para qualquer membro, inclusive administrador); o conjunto
  para o rótulo vazio para sem sessão e para perfil sem membership. Hoje reprova.
- **O login** (mesa): o estado desejado como função pura, com a tabela do login inteira; o protocolo de reconciliação com um
  Auth falso, rodando cada entrelaçamento da Frente A: todos convergem para o estado do banco depois do último commit; sem
  resposta do banco, nada no Auth (fail closed); sem estabilizar em 3 tentativas, falha registrada e aviso. Hoje reprova.
- **A 14ª checagem** (roteiro + cobertura): com uma conta de fixture bloqueada e com vínculo ativo, e outra sem vínculo ativo
  e liberada, a chave conta 2; a plataforma, o perfil arquivado e o perfil sem membership não contam; a chave está nos lugares
  do molde F64. Hoje reprova.
- **O formulário** (componente e action): com a Alfa, o convite aceita `@alfa.example` e recusa `@wap.ind.br`, no cliente e na
  action, e a action lê a lista da empresa da guarda, nunca do formulário; com a WAP, os textos de hoje byte a byte. Hoje
  reprova.
- **O espelho** (mesa): nenhum formulário, validator, action ou query importa `dominios-email.ts`; só a ajuda e as travas.
  Hoje reprova.
- **O "Quem fez"** (mesa e componente): um autor da plataforma sai com "(suporte do sistema)" em cada ponto do fato 11; um
  perfil de auto-cadastro sem membership não recebe o rótulo (é o defeito da heurística, que nasce vermelho); um encerrado sai
  com o nome, sem rótulo.
- **A lista de usuários** (mesa): o encerrado não aparece; o desativado aparece como hoje.

### Frente C: o banco (migrations `0242`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK);
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para cada função recriada, com motivo e migration.

Todas ADITIVAS. Sem tocar texto de policy, sem `cascade`, sem DDL dinâmica, sem backfill de negócio, sem apagar linha. A
proposta, e a ordem final é sua, escrita:
1. **O vínculo encerrado** (decisão 1): a coluna em `membros` e o CHECK que a amarra a `ativo`; e, se o protocolo da decisão
   12 pedir, a versão do login por conta. Nenhuma linha existente muda.
2. **Os domínios** (decisões 5 a 7): a função de leitura (administrador da empresa, 42501), as duas de escrita (só
   plataforma) e o que a ordem da lista pedir.
3. **O tirar e o reconvite** (decisões 2 a 4): a função de tirar; `vincular_conta` reabrindo o encerrado;
   `definir_situacao_na_empresa` recusando reativar o encerrado; `contas_da_empresa` sem os encerrados; `conta_por_email`
   dizendo o que o app precisa, sem mudar a forma de retorno (se mudar, é função nova, decisão 17). Recriações com exceção
   nominal.
4. **A releitura do login** (decisão 12): a função que devolve, para uma conta que é ou foi membro da empresa de quem pede,
   só o estado de que a reconciliação precisa.
5. **A plataforma** (decisões 14 e 15): a lista (só plataforma) e o conjunto para o rótulo (membro ativo ou plataforma).
6. **A 14ª checagem** (decisão 13): o núcleo, o resumo e o diagnóstico do `/dev`, no mesmo commit da linha de base, da lista
   de `dev.ts` e da cobertura.

### Frente D: o app
- **Os domínios** (decisões 7 a 10): a aba de domínios (a lista da escolhida; os controles de acrescentar e retirar só para a
  plataforma; para o administrador, a frase de quem muda a lista); o convite e a troca de e-mail com a lista da empresa (o
  `'use client'` recebe a lista por prop de um Server Component; o Zod vira fábrica chamada pela action com a lista lida para
  `aut.empresaId`); as mensagens derivadas da lista da empresa, iguais às de hoje para a WAP; o placeholder pelo primeiro
  domínio da empresa. O espelho TS fica só para a ajuda e para as travas, com o comentário dizendo isso.
- **Tirar da empresa** (decisão 11): a ação na linha, ao lado de Desativar, com a confirmação que diz o que acontece; a action
  no molde de `definirStatusUsuario` (guarda, empresa do render, RPC, decisão de login, reconciliação, trilha, avisos); a
  ação nova na trilha e no filtro da Auditoria; o reconvite pelo diálogo de convite que já existe.
- **A reconciliação** (decisão 12): o estado desejado num módulo puro em `src/lib/auth/` (junto de `conta-compartilhada.ts`),
  o protocolo num lugar só, usado pelo convite, pelo desativar/reativar e pelo tirar. `aplicarLoginNoAuth` continua recebendo
  só uma decisão tipada (a trava da F69 sobre a fonte das actions continua valendo).
- **O "(suporte do sistema)"** (decisão 15): o conjunto lido uma vez por request, o rótulo de fonte única
  (`ROTULO_SUPORTE_DO_SISTEMA`) aplicado em cada ponto da tabela do "Quem fez" (tela, CSV, relatório gerado), e
  `listarAutoresDaAuditoria` pelo conjunto, sem a heurística.
- **O `/dev`** (decisão 14): o card "Contas do suporte do sistema", só leitura, sem botão, com a frase de que conceder ou tirar
  é por migration (RUNBOOK, Anexo F69B); a 14ª checagem na lista do diagnóstico, com nome e descrição em linguagem de
  operador (o molde das 13).
- **As prévias e as fotos**: uma prévia estática nova (`scripts/design/previa-f70c.tsx`, no molde da `previa-f70b.tsx`) com
  a WAP e a Alfa: a aba de domínios (a visão do administrador e a da plataforma), o convite da Alfa com o domínio dela, a
  confirmação de "Tirar da empresa", a lista sem o encerrado, a linha do tempo e a lista de movimentações com
  "(suporte do sistema)", e o card do `/dev`. Nos dois temas, desktop e celular. A WAP comparada com as fotos "antes" nas telas
  que esta fase não muda; nas que muda, cada diferença declarada.
- A porta única de RPC, os mapas, as formas Zod estritas, os tipos, `fronteira-admin.test.ts` e o conferidor atualizados no
  mesmo commit de cada mudança.

### Frente E: os roteiros, o rollback e o injetor
- **Os roteiros**: um novo para o tirar e o reconvite, um para os domínios por tela, um para a plataforma e o conjunto do
  rótulo; `dominios_login.sql` (o gatilho continua lendo a tabela), `cargo_por_empresa.sql`, `plataforma_sem_membership.sql`,
  `isolamento_tenant.sql` (as funções novas com a empresa de outro), `integridade_alarme.sql` (a 14ª), `catalogo_secdef`
  (as funções novas com a ACL), `catalogo_policies` (o texto de todas igual, byte a byte), `seguranca_catalogo` (o conjunto
  `anon` igual), `definer_sem_tenant` (as novas no universo), `imutabilidade_tenant`.
- **O rollback**: `supabase/rollback/F70C-desfaz.sql`, idempotente, ensaiado por `supabase/tests/f70c_rollback.sql` até a
  impressão do catálogo de antes da `0242`, com o irmão de mesa `rollback-f70c.test.ts`. Ele recusa (com a contagem) se
  existir linha encerrada ou domínio que não seja o seed: desfazer a coluna com dado nela perderia o estado. A ordem: o revert
  do PR de código e o deploy, depois o arquivo. Os rollbacks F62 a F70B medidos no CI com a F70C no lugar.
- **O injetor** (decisão 18).

### Frente F: os documentos
- **A ficha F70C reescrita** no `PLANO-MULTIEMPRESA.md`: o escopo real, as decisões 09/12-1 a 09/12-4, os números medidos e as
  divergências, com ✅ e a versão no título depois do fecho. A linha da tabela de fases (§11).
- **As notas**: para a **F71** (o `CLAUDE.md` da raiz: "Login = domínios corporativos (`src/lib/auth/dominios-email.ts`)" e
  "Só o dev: trocar e-mail, apagar conta…" ficaram velhos; a ajuda dos domínios virou retrato da WAP; "Tirar da empresa" e a
  aba de domínios na ajuda de usuários; só listadas); para a **F72** (as funções novas e o piso); para a **F73** (os domínios
  da empresa nova pela tela da plataforma; o primeiro administrador dela; o cadastro público).
- **MATRIZ**: a emenda F70C a partir do R-ACC-207. Ela fixa: tirar não apaga linha nem nome; o reconvite reabre; o domínio é
  escrito só pela plataforma e lido só pelo administrador da empresa; o formulário segue a lista da empresa e o banco é a
  garantia; o login reconcilia; a 14ª checagem; a lista da plataforma só para ela; o rótulo pelo conjunto.
- **ADR, ARQUITETURA e RUNBOOK**: o `ADR-002` ganha o §26 (a governança na tela: por que o vínculo encerrado e não apagado;
  por que só a plataforma escreve domínio; o protocolo da reconciliação e o resíduo que sobra, se sobrar; por que a lista da
  plataforma fica no `/dev`). A `ARQUITETURA.md` ganha o §4 (os estados da membership) e o mapa do §10 (quero mudar os
  domínios de uma empresa → …). O `RUNBOOK-BANCO.md` ganha o **Anexo F70C** (a ordem de apply, o rollback, como acrescentar ou
  retirar um domínio pela tela, o que fazer quando a 14ª checagem acusa), e o Anexo F69 ganha a nota de que "acrescentar um
  domínio é migration" foi superado.
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/lib/auth/CLAUDE.md`: o espelho só da ajuda, o tirar, a
  reconciliação). O da raiz não se edita (F71).
- **A ajuda** não se edita (F71). Confira que nenhum teste dela quebra por causa do espelho.
- **Os índices** (`docs/README.md`, `docs/prompts/README.md`).
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (09/12-1 a 09/12-4 e as herdadas que esta fase aplica) e as vinte da
  fase.

### Frente G: o fechamento, nesta ordem
1. `1.82.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código: `cobertura-changelog.test.ts`);
   entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE OPERADOR e o efeito real. Por
   exemplo:
   - em Administração › Usuários, "Tirar da empresa" tira a pessoa da lista sem apagar o nome dela do histórico, e um convite
     novo a traz de volta;
   - a aba "Domínios" mostra os e-mails aceitos no convite desta empresa;
   - o convite e a troca de e-mail aceitam os domínios da empresa em que você está;
   - no histórico, as ações do suporte do sistema aparecem marcadas como "(suporte do sistema)";
   - o bloqueio de login de quem trabalha em mais de uma empresa fica certo mesmo quando duas empresas mexem na conta ao
     mesmo tempo.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit do PR de código que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F70C.md`. Depois dele, nesse PR, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes: o "antes" refeito;
   - uma a uma. Depois de cada uma: o md5 da função = o do CI; a coluna e as funções no catálogo; as policies e as funções
     fora da fase byte a byte; o conjunto `anon` igual;
   - **a prova viva, só leitura**: a lista de usuários conta a conta igual à do "antes"; a leitura de domínios com as claims
     de um administrador da WAP devolve os três e com as de um operador recusa 42501; a lista da plataforma com as claims de
     uma conta da plataforma devolve a contagem certa (só a contagem) e com as de um administrador recusa 42501; a 14ª chave
     com o número do "antes";
   - **a fixture, numa transação que termina em ROLLBACK**: uma empresa fictícia com domínio `@alfa.example`, uma filial, e
     uma conta fictícia membro das duas. Com as claims de cada papel: a plataforma acrescenta e retira um domínio fictício; o
     administrador fictício da Alfa tira a conta fictícia, e ela continua legível por um colega; o reconvite reabre; a
     releitura do login responde o estado certo em cada passo; a 14ª chave conta o que a fixture montou. Confira depois que
     as contagens de `empresas`, `filiais`, `membros`, `empresa_dominios` e `profiles` não mudaram;
   - o `notify pgrst`; os advisors; as 13 checagens iguais; o conferidor com 0 recusadas.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as mesmas provas de catálogo, migration a migration. Depois da
   última:
   - a lista de usuários conta a conta, para cada administrador vivo da WAP, com as claims numa transação com rollback: as
     mesmas contagens do "antes". Divergência 0, só a contagem sai do banco;
   - a leitura de domínios com as claims de um administrador da WAP: os três de hoje, na ordem que dá o texto de hoje;
   - a lista da plataforma com as claims de cada conta da plataforma: a contagem (2); com as de um administrador: 42501;
   - o conjunto do rótulo com as claims de um membro: as contas da plataforma, e só elas (contagem);
   - a 14ª chave com o número do "antes"; as 13 iguais;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - os advisors; a paridade ensaio × produção do catálogo.

   Nenhuma função de escrita roda em produção, nem dentro de transação. Algo reprovou? Rollback imediato em produção, antes do
   diagnóstico, sem merge, com o registro no topo do relatório.
7. Ata e `docs/RELATORIO-F70C.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes, logo
   depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.82.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha, e marcadores no HTML que o smoke passa a conferir nesta fase (por exemplo,
     "(suporte do sistema)" numa lista que a conta do smoke lê), nunca captura de tela;
   - o tempo por rota (`medir.mjs`) depois × antes, dentro da régua escrita na Frente A.
9. **A contração**, só se a decisão 17 criou função nova: PR próprio (`f70c-contracao`), com a prova de que nada chama a
   antiga (o molde da F70B: zero referência no código e nos tipos; o `pg_stat_statements` dela parado entre duas leituras
   separadas por uma janela de uso), o apply no ensaio e depois em produção, o smoke e o conferidor de novo.
10. **A Parte B** do `saude.yml` disparada à mão: a deriva sem pendente; as 13 checagens iguais aos números travados; a 14ª
    no número da linha de base. Qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios"). Nenhuma captura de tela
    de produção.
11. Um PR SÓ de documentação com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.82.0` vai no merge dele, o
    commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F71**: o `CLAUDE.md` da raiz, a `ESPECIFICACAO.md`, `src/lib/ajuda/conteudo/**` (inclusive o texto dos domínios, que
    vira retrato da WAP), o escopo de `/versoes`;
  - **F72**: o piso e qualquer texto de policy;
  - **F73**: o piloto, a segunda empresa real, o seed com duas empresas (16/11-4), a marca das telas sem sessão (08/12-4),
    desligar o cadastro público (é do Johnny).
- **O que esta ordem acrescenta:**
  - apagar linha de `membros`, de `profiles` ou de `empresa_dominios` por qualquer caminho novo; tirar como sinônimo de
    apagar conta;
  - deixar o administrador da empresa escrever domínio (09/12-2); policy nova em `empresa_dominios` ou em
    `plataforma_admins`;
  - botão ou RPC para conceder ou tirar a plataforma (é migration, RUNBOOK, Anexo F69B); mostrar a lista da plataforma a quem
    não é plataforma;
  - mudar a regra do link de acesso (01/12-1) ou a do bloqueio (01/12-2): a reconciliação executa a regra, não a muda;
  - revelar a um administrador QUAL outra empresa uma conta tem;
  - nome de pessoa pela porta pública;
  - qualquer escrita de identidade em banco vivo fora da transação de fixture do ensaio (convidar, vincular, tirar, desativar,
    reativar, gerar link, bloquear, trocar e-mail, apagar conta, criar ou revogar senha, acrescentar ou retirar domínio, mudar
    `plataforma_admins`); a API administrativa do Auth contra qualquer banco;
  - mudar os três domínios da WAP;
  - o texto de qualquer policy (md5 byte a byte); as funções de conjunto, `papel_na_empresa`, `e_plataforma`;
  - a decomposição dos componentes gigantes; o histórico do `registry.ts`;
  - derrubar `profiles.papel`/`profiles.ativo`; o código morto do `'dev'` nas RPCs de conta (backlog);
  - `update`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F70B, a trava 8, R-ACC-95, ou
    pôr exceção nominal sem motivo e sem contagem;
  - `.github/workflows/**` e a proteção da `main`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows, a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F70C.md` tem: os 16 fatos remedidos; as tabelas-verdade da membership, dos domínios, do "Quem fez", do login e
   das travas, sem célula sem destino; as vinte decisões; a ordem das migrations e a de rollback. Ele é anterior ao primeiro
   commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com a lista de usuários conta a conta, a contagem da 14ª
   checagem e a dos perfis sem membership, o tempo por rota (com a régua escrita antes), e as fotos "antes" da prévia. Só
   números, nomes e textos de esquema, planos, configurações e hashes.
4. As migrations começam na `0242`, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo commit; todas
   ADITIVAS. As recriações estão em `RECRIACOES_AUTORIZADAS` com motivo. Nenhuma policy mudou de texto; não há `cascade`,
   DDL dinâmica, backfill de negócio nem linha apagada.
5. **O tirar** (09/12-1): a linha fica, inativa e encerrada, nos dois bancos com a função pronta e nenhuma linha encerrada; os
   vínculos de filial saem; o nome continua legível por colega; o último administrador, a si mesmo e a plataforma recusam;
   outra empresa recebe 42501. A tela tem a ação com a confirmação.
6. **O reconvite**: reabre a mesma linha com o cargo e as filiais do convite; "Reativar" de encerrado recusa com a frase
   certa; o app distingue reabertura de "já tem acesso"; a regra do link (01/12-1) continua: conta que é ou foi de outra
   empresa só recebe link pela plataforma.
7. **Os domínios** (09/12-2): a leitura pela função nomeada, só administrador DA empresa; a escrita só da plataforma, com
   trilha; `empresa_dominios` deny-all; a aba na tela; o convite e a troca de e-mail pela lista da empresa, no cliente e na
   action, com o banco como garantia; para a WAP, os textos de hoje; o espelho TS sem consumidor fora da ajuda e das travas.
8. **O login** (09/12-3): o estado desejado num módulo puro; o protocolo de reconciliação no convite, no desativar/reativar e
   no tirar, provado contra todos os entrelaçamentos da tabela do login; sem resposta do banco, nada no Auth; a 14ª chave nos
   lugares do molde F64, com o número da linha de base medido antes.
9. **A plataforma** (09/12-4): o card no `/dev`, só leitura, sem botão; a função recusa quem não é plataforma.
10. **O "(suporte do sistema)"**: em cada ponto da tabela do "Quem fez" (tela, CSV, relatório gerado), pelo conjunto de
    `plataforma_admins`, lido uma vez por request; a heurística saiu; o perfil de auto-cadastro não é rotulado; a porta
    continua sem nome de pessoa.
11. **Para a WAP**: a lista de usuários conta a conta igual (divergência 0 em produção); os cargos e o login iguais; os
    textos do convite e da troca de e-mail iguais; as diferenças de tela declaradas uma a uma (a aba, a ação, o rótulo); o
    tempo por rota dentro da régua; as 13 checagens nos números travados; o conferidor com 0 recusadas.
12. Os advisors de segurança não ganharam nada que não esteja declarado (o `authenticated_security_definer` cresce pelo
    desenho, com o número escrito antes). A paridade ensaio × produção do catálogo fecha.
13. O rollback está em `supabase/rollback/F70C-desfaz.sql`, ensaiado no Postgres do CI até o catálogo de antes da `0242`, com
    a recusa quando há dado novo e a ordem escrita; os rollbacks F62 a F70B medidos com a F70C no lugar.
14. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no número
    exato (234 → N), com o porquê datado, e a quarentena abaixo de ⅓.
15. `database.ts` mudou SÓ no que esta fase mudou, e `db:types:diff` está verde.
16. Os documentos estão feitos: a ficha F70C reescrita, as notas F71/F72/F73, a MATRIZ (F70C), o `ADR-002` §26, a
    `ARQUITETURA.md`, o `RUNBOOK-BANCO.md` (Anexo F70C e a nota no Anexo F69), o aninhado de `src/lib/auth`, os índices e a
    ata.
17. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**`, o `CLAUDE.md` da raiz, a ajuda, as identidades em
    produção, os domínios da WAP e o texto das policies. Nenhum número de linha de base subiu.
18. `package.json` em `1.82.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.82.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
19. As sabotagens A a L estão com saída real em `docs/f70c-evidencias/`.
20. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash, token, texto de linha, a `amostra` das checagens)
    em migration, teste, roteiro, prévia, foto, evidência ou log. Da produção, só números, nomes de esquema, textos de
    esquema, planos e hashes; os três domínios da WAP são configuração. Ninguém abriu o `.env.local`.
21. `docs/RELATORIO-F70C.md` segue o padrão F45 a F70B, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, perto de 10,3 mil casos; na F69B, suíte, lint, typecheck,
build e contraste levaram juntos cerca de 8 min) e `npm run build` rodam uma vez, antes de congelar o SHA, e de novo só se o
código mudar depois disso. Tudo o que é SQL (roteiros, injetor, `db:types:diff`) passa pelo `banco-sem-docker` do PR, e cada
push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada disto:
- apagar a linha de `membros` "porque a lista fica mais simples"; ou esconder o encerrado só na tela, sem o banco saber;
- validar o domínio só no cliente, ou ler a lista do formulário na action;
- reconciliar banindo às cegas quando o banco não respondeu; ou dar a reconciliação por provada só com o caminho feliz;
- pôr a 14ª chave com o número que der para o alarme ficar verde sem o "antes" medido; subir qualquer linha de base;
- rotular "(suporte do sistema)" pela ausência de membership;
- trocar detecção por `skip`; afrouxar um catálogo, o classificador, a guarda de topo, R-ACC-95 ou a doutrina do predicado;
- mudar uma asserção existente sem a declaração no relatório.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva e a fixture desfeita limpos
libera o apply de produção. Produção com o catálogo, a lista conta a conta, as leituras novas, o smoke e o conferidor limpos
libera o merge. O deploy com o smoke limpo e o tempo por rota na régua libera a contração (se houver) e a Parte B. A Parte B
limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f70c-evidencias/`:
- **Sabotagem A, o tirar que apaga.** A função de tirar com `delete` na linha de `membros`: o roteiro acusa (o nome some para
  o colega).
- **Sabotagem B, o último administrador.** A função de tirar sem a trava do último administrador: o roteiro acusa.
- **Sabotagem C, o reconvite.** `vincular_conta` voltando a recusar o encerrado com 23505, e, à parte, reabrindo sem gravar o
  cargo e as filiais do convite: o roteiro acusa os dois.
- **Sabotagem D, os domínios abertos.** A leitura de domínios sem a guarda (um operador, ou o administrador de outra empresa,
  recebe a lista): o roteiro acusa.
- **Sabotagem E, o administrador que escreve domínio.** A escrita aceitando `e_admin_na` no lugar de `e_plataforma()`: o
  roteiro acusa.
- **Sabotagem F, o espelho de volta.** O convite usando `DOMINIOS_OPERADOR` para a Alfa: o teste de componente, o da action e
  a trava do espelho acusam.
- **Sabotagem G, a reconciliação de uma passada.** O protocolo sem a releitura (aplica e sai): o teste dos entrelaçamentos
  acusa o desfecho divergente.
- **Sabotagem H, o bloqueio às cegas.** A reconciliação banindo sem a resposta do banco: o teste acusa.
- **Sabotagem I, a chave muda.** A 14ª chave devolvendo sempre 0: o roteiro com a fixture acusa.
- **Sabotagem J, a plataforma aberta.** A lista da plataforma sem a guarda: o roteiro acusa com as claims de um
  administrador.
- **Sabotagem K, a heurística.** O rótulo pela ausência de membership: o caso do perfil de auto-cadastro acusa.
- **Sabotagem L, o rollback.** `F70C-desfaz.sql` devolve o catálogo à impressão de antes da `0242`, e recusa com a contagem
  quando há linha encerrada ou domínio fora do seed. Os rollbacks F62 a F70B, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon`; o universo de `definer_sem_tenant`;
  - policies (o texto igual); as colunas de `membros`;
  - advisors por nível e nome;
  - a lista de usuários conta a conta (divergência 0) no ensaio e em produção; as leituras novas com as claims;
  - a 14ª chave e as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - o tempo por rota, antes e depois;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F70C, a ficha de origem da F70 e as notas F69 e F69B, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o ADR-002, o código existente, os
   moldes);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. Notas de andamento são bem-vindas,
junto com a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder
andar sem mim, e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **09/12-1, tirar da empresa**: a linha de `membros` fica, encerrada; a pessoa some da lista; o nome continua no histórico; o
  login segue a regra do desativar; o reconvite reabre o vínculo.
- **09/12-2, os domínios**: só a plataforma acrescenta e retira, pela tela, com trilha; o administrador da empresa vê.
- **09/12-3, a corrida**: a ação reconcilia depois do Auth, e o resumo de integridade ganha a checagem do login divergente.
- **09/12-4, a plataforma**: a lista das contas fica num card do `/dev`, só leitura.
- **Herdadas, aplicadas aqui**: 07/12-1; 08/12-4; 13/11-1, 13/11-2 e 13/11-3; 01/12-1 e 01/12-2; 01/12-4 a 01/12-6; o ADR-002
  §22 (decisão de Auth no app com resposta do banco, fail closed, 42501, divulgação mínima); F70 (o contexto, a empresa da
  guarda, a empresa do render); 16/11-4.

**As vinte decisões que esta fase precisa tomar por escrito:**
1. **A forma do vínculo encerrado.** A coluna (a proposta: `membros.encerrado_em timestamptz`, nula, com CHECK `encerrado_em
   is null or not ativo`), quem a escreve (só RPC `security definer`, pela janela de gestão que as guardas de `membros` já
   exigem), e o que `papel_atual`, as funções de conjunto e `perfis_de_colegas` fazem com ela (a proposta: nada muda, porque
   encerrado já é inativo e a linha continua lá). Escreva também por que não é backfill (nenhuma linha muda).
2. **A função de tirar.** Nome, assinatura (`p_empresa`, `p_alvo`), a guarda de gestão (`exigir_gestao_de`, administrador da
   empresa, a plataforma em toda empresa), a trava por conta, o "tinha/tem" para o bloqueio, os vínculos de filial que saem, a
   trava do último administrador (sem a plataforma, 01/12-5), ninguém tira a si mesmo, a plataforma não é alvo, tirar quem
   já está desativado, tirar quem nunca entrou. A mensagem de cada recusa.
3. **O reconvite.** `vincular_conta` reabre a linha encerrada (o cargo e as filiais do convite, `ativo` verdadeiro,
   `encerrado_em` nulo) em vez de 23505; o que `conta_por_email` diz ao app para ele distinguir reabertura de "já tem
   acesso" sem mudar a forma de retorno (a proposta: o encerrado responde como "não é membro aqui"; escreva o que isso muda
   em cada ramo de `convite.ts`); e "Reativar" numa linha encerrada recusa, com a frase que manda convidar de novo.
4. **O encerrado e o link de acesso.** `tem_outra_empresa` conta membership de outra empresa em qualquer situação (`v_outra`
   da `0228`). A proposta: manter, de modo que uma conta que é ou foi de outra empresa só receba link pela plataforma
   (01/12-1). Escreva o custo (quem foi tirado de A e nunca entrou não recebe link de B) e por que ele é aceitável.
5. **A leitura dos domínios.** Função nomeada `security definer`, guarda `e_admin_na(p_empresa)` com 42501 antes de qualquer
   leitura (a doutrina do ADR-002 §22.2, item 7), não policy (uma policy nasceria com o piso em conjunção e seria mais uma para
   a F72). O advisor que ela acrescenta, declarado antes.
6. **A escrita dos domínios** (09/12-2). Duas funções, só para a plataforma (`e_plataforma()`, 42501 para todo o resto): a
   normalização (minúsculas, o `@`), o CHECK da tabela como forma, o duplicado, o domínio inexistente ao retirar, o último
   domínio da empresa (permitir ou recusar: escreva), e a trilha em `eventos_admin` com a empresa alvo (pelo app depois da
   RPC, como a casa faz, ou na mesma transação; escreva por quê). O que retirar NÃO faz: não tira ninguém, não mexe em conta
   existente, não muda quem já entrou.
7. **A ordem da lista** (fato 5). O texto da WAP tem de sair byte a byte (`@wap.ind.br, @stefanini.com ou
   @latam.stefanini.com`), e o placeholder com `@wap.ind.br`. A regra, escrita: uma ordem guardada (coluna nova, com o valor
   da WAP escrito pela migration, e escreva por que isso não é backfill de negócio) ou uma ordem derivada que reproduza a de
   hoje e faça sentido para a próxima empresa. "Domínio decrescente" reproduz a WAP por coincidência: se usar, diga por que é
   regra e não acaso.
8. **O formulário e o Zod.** A lista chega ao `'use client'` por prop de Server Component; o Zod do convite e da troca de
   e-mail viram fábrica, chamada pela action com a lista lida para `aut.empresaId` (nunca do formulário); as mensagens saem
   da lista da empresa (a mesma função de texto que gerou `DOMINIOS_TEXTO`); o banco continua a garantia (22023,
   `dominio_aceito_aqui`, `conferir_troca_de_email`). A troca de e-mail é da plataforma e vale para a empresa escolhida.
9. **O espelho TS.** O que sobra em `dominios-email.ts` (a proposta: só a constante que a ajuda lê e a trava contra o seed das
   migrations, com o comentário dizendo que é retrato da WAP até a F71), a trava de que nenhum formulário, validator, action
   ou query o importa, e o destino das duas exceções de `sem-sigla.test.ts` (a do login fica pela 08/12-4).
10. **A tela de domínios.** Onde (a proposta: uma terceira aba em Administração › Usuários, "Domínios"), o que o
    administrador vê (a lista e a frase de quem muda), o que a plataforma vê (acrescentar e retirar, com confirmação), o
    estado vazio, e a acessibilidade (o molde da casa: rótulos, foco, 44 px no toque). A sigla, se houver cabeçalho próprio,
    desce por prop (nota F70B).
11. **"Tirar da empresa" na tela.** Onde (o menu da linha, ao lado de Desativar), quem vê a ação, o texto da confirmação (sai
    da lista, o nome fica no histórico, o login segue a regra, o reconvite traz de volta), os avisos de login (os mesmos de
    `definirStatusUsuario`), a ação nova na trilha e no filtro da Auditoria (`ACOES_ADMIN`, os rótulos), e as ações novas de
    domínio na trilha.
12. **A reconciliação do login** (09/12-3). O estado desejado como função pura (a proposta: bloqueada ⇔ perfil não arquivado,
    não é plataforma, tem membership e nenhuma ativa; conta só com perfil não se mexe), e o protocolo, com a prova escrita
    de que converge. A proposta: uma versão por conta, incrementada sob a mesma trava em toda mudança de vínculo ativo,
    encerrado ou arquivado; a action aplica no Auth, relê `(estado, versão)` e, se a versão mudou, reaplica o estado atual,
    até 3 vezes, registrando falha e avisando se não estabilizar. O argumento: a releitura vem depois da escrita no Auth, então,
    se ela ainda vê a própria versão, qualquer commit posterior será seguido por uma escrita no Auth posterior a esta. Onde mora
    a versão, quem lê a releitura (a guarda do administrador da empresa de que a conta é ou foi membro, devolvendo só o
    booleano e a versão, nunca qual empresa), e o custo (uma RPC e uma chamada ao Auth a mais, só nas ações de conta).
13. **A 14ª checagem** (09/12-3). O nome da chave, a regra (a mesma função pura da decisão 12, em SQL, contra
    `auth.users.banned_until`), só `chave, total`, e os lugares do molde F64 no mesmo commit da migration. O "antes" mede a
    contagem antes de a chave existir: com 0 nos dois bancos, ela entra com 0. Maior que 0: veja "Bloqueios".
14. **A lista da plataforma** (09/12-4). A função nomeada (guarda `e_plataforma()`, 42501), as colunas (a proposta: nome,
    e-mail, último acesso, bloqueio, desde quando), o card no `/dev`, sem botão, com a frase sobre conceder e tirar por
    migration.
15. **O "(suporte do sistema)".** A fonte do conjunto (a proposta: uma função nomeada que devolve os ids de
    `plataforma_admins` a quem é membro ativo ou plataforma, a régua da `perfis_de_colegas`), lida uma vez por request
    (`cache()`), aplicada em cada ponto da tabela do "Quem fez", com o rótulo de fonte única; o CSV com o mesmo texto;
    `listarAutoresDaAuditoria` pelo conjunto. A porta continua sem nome de pessoa.
16. **As formas e a fronteira.** As formas Zod estritas das funções novas na porta única de RPC, os mapas,
    `fronteira-admin.test.ts`, as guardas de action e a empresa do render nas actions novas, e o conferidor.
17. **A contração.** Se alguma forma de retorno mudou (a nota F70: `returns table` não muda de tipo por `create or
    replace`, e a forma Zod é estrita), a função nova vai antes do deploy e a antiga sai por PR de contração depois dele (o
    molde da F70B). Se nenhuma mudou, não há contração, e o relatório diz por quê.
18. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: o tirar
    apagando a linha; o tirar sem a trava do último administrador; o reconvite recusando o encerrado; a leitura de domínios
    sem guarda; a escrita de domínio aceitando o administrador; a lista da plataforma para quem não é; o conjunto do rótulo
    para quem não é membro; a 14ª chave sempre zero. Teto novo exato, ou a ata diz por que não entrou.
19. **A versão e o texto do registry**: o que muda para quem administra uma empresa e para quem lê o histórico, em linguagem
    de operador.
20. **A prova de "só muda o que a fase põe" para a WAP.** O que cada camada prova (a lista conta a conta, a leitura dos
    domínios na ordem do texto de hoje, as prévias e as fotos, os marcadores do smoke, as 13 checagens, o tempo por rota) e o
    que nenhuma prova.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A `main` não está em `v1.81.0`**, ou há trabalho de outra fase sem commit na árvore. Não comece a Frente C. Entregue só o
  `PLAN-F70C.md` com o censo e ponha no topo do relatório o que achou.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não leia o Gerenciador de
  Credenciais, não abra o `.env.local`. Se o ensaio falhar: nada vai a produção sem ele. Entregue tudo o que não depende de
  banco vivo, com o PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o
  rollback.
- **A 14ª checagem mede mais que 0 no "antes"** em algum banco: é um achado real. Não conserte conta nenhuma (escrita de
  identidade em banco vivo está fora). A chave não entra no alarme nesta run (o alarme trata chave sem base como achado, e pôr
  a base no número medido seria aceitar o achado sem o Johnny): a regra entra no diagnóstico do `/dev`, onde não alarma, e o
  topo do relatório traz o número e a decisão para ele (entrar no alarme com esse número, ou corrigir as contas antes).
- **A lista de usuários diverge** do "antes" em alguma conta, ou **a leitura de domínios devolve outra ordem** que a do texto
  de hoje: é bloqueio. Ache a causa, corrija em migration NOVA e refaça. Em produção, o rollback vem antes do diagnóstico.
- **A transação de fixture no ensaio não desfez** (as contagens de `empresas`, `filiais`, `membros`, `empresa_dominios` ou
  `profiles` mudaram depois): pare as provas no ensaio, apague só o que a fixture criou, pela mesma chave fictícia, registre o
  incidente no topo do relatório e refaça a prova com o ROLLBACK conferido.
- **O tempo por rota passa da régua** depois do deploy (o conjunto do rótulo ou a leitura dos domínios custaram mais do que o
  escrito): reverta o deploy se a diferença for de experiência, registre a medição e corrija por PR novo. Não suba a régua.
- **Algo ainda chama uma função antiga** depois do deploy (só se houver contração): não contraia. Ache o chamador, corrija por
  PR novo e só então a contração; se não der na run, o PR de contração fica aberto sem merge, com o motivo no topo do
  relatório.
- **Os números das checagens mudaram** depois da linha travada: se foi a fase, rollback e bloqueio no topo; se não foi (o dado
  de produção andou sozinho), registre os números (só número), não conserte nada, e declare em "o que este relatório NÃO
  prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F70C-desfaz.sql` que o CI ensaiou. Esta é uma das exceções ao "`execute_sql` só leitura"; as outras são as
  transações de prova (as claims de uma conta, só funções de leitura em produção; a fixture do ensaio), que terminam sempre em
  ROLLBACK. Se o app novo já estiver no ar, o revert do PR de código e o deploy vêm ANTES. Se o classificador barrar o
  rollback, não reformule: o comando exato vai no topo do relatório.
- **O lock não veio** (`lock_timeout`): registre e tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout nem
  mate sessões. Depois da terceira, pare o apply daquele banco: PR aberto sem merge, com o comando no topo do relatório.
- **Advisor de segurança novo** depois do apply, não declarado: se cita objeto desta fase, escalada do runbook e rollback antes
  do diagnóstico. Se não cita, é lint novo da Supabase sem relação com a fase: registre e siga.
- **O smoke ou o conferidor recusam** depois de um apply de produção ou do deploy: rollback daquele estado (revert + deploy
  primeiro, se o app novo estiver no ar), PR sem merge ou correção por PR novo, e a causa no topo do relatório. Não tente
  consertar na mesma run.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, uma transação de prova com claims, a fixture
  do ensaio, merge, push de tag, disparo de workflow, rollback): registre, não repita, não reformule, siga no que não depende
  dela e ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt acrescenta à ficha: as decisões 09/12-1 a 09/12-4; a escrita de domínio pela plataforma na tela; o reconvite
que reabre; a 14ª checagem; o fim da heurística do rótulo.

# Git e segurança
- **Branch** `f70c-governanca-na-tela`, a partir da `main` em `v1.81.0`, com commits pequenos e frequentes: o git é o jeito
  de desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no padrão conventional
  (`docs(f70c): …`, `test(f70c): …`, `feat(f70c): …`, `refactor(f70c): …`, `fix(f70c): …`, `chore(f70c): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F70C-governanca-na-tela-ultracode.md`) num commit de
  documentação. O `PLAN-F70C.md` e as fotos "antes" vêm antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`
  (se a prévia "antes" precisar de um arquivo novo em `scripts/design/`, ele vai num commit próprio, sem tocar o app).
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. as migrations, um commit por migration, com `db:lock` (a da 14ª checagem junto da linha de base, da lista de `dev.ts` e
     da cobertura);
  3. os roteiros, os catálogos, o rollback;
  4. as formas, a porta única e os tipos;
  5. os domínios (a leitura, a aba, a escrita da plataforma, o formulário e o Zod, o espelho);
  6. o tirar e o reconvite;
  7. a reconciliação do login;
  8. a plataforma no `/dev` e o "(suporte do sistema)";
  9. as prévias e as fotos;
  10. o injetor;
  11. os documentos;
  12. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge do PR de código só acontece
  quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations estão aplicadas nos dois bancos, com as provas e a lista de usuários conta a conta;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A evidência pós-deploy vai por um PR só de documentação, a contração (se houver) pelo PR `f70c-contracao`, e qualquer
  correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  backfill de negócio;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, qualquer escrita fora dos applies, das transações de
  prova só com funções de leitura e do rollback autorizado; no ENSAIO, qualquer escrita fora dos applies e da transação de
  fixture desfeita; qualquer escrita de identidade; mudar os domínios da WAP; imprimir ou gravar valor de coluna, id, nome,
  e-mail, patrimônio, rótulo de senha, hash, token, senha, a `amostra` das checagens ou texto de linha (nem em log, nem em
  evidência, nem na resposta); os três domínios da WAP são configuração e podem aparecer;
- **no Auth:** chamar a API administrativa do Supabase Auth contra produção ou contra o ensaio;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09); ler
  o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot, subir
  número da linha de base, editar o `CLAUDE.md` da raiz.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: mapear e ler código, os censos dos fatos 4, 6, 8, 9 e 11 (o espelho, a tela de usuários, os leitores de
  `membros`, o "Quem fez"), buscar referências, resumir logs do CI;
- **sonnet**: aplicar o rótulo nos pontos do "Quem fez" por lote de arquivos depois que a fonte do conjunto estiver fixada,
  escrever testes e roteiros a partir de um desenho já escrito, a prévia e as fotos, a documentação (ficha, MATRIZ, ADR,
  RUNBOOK) depois do código congelado;
- **opus**: a revisão adversarial final e o cético.

O vínculo encerrado, o tirar e o reconvite, a escrita de domínio e o protocolo da reconciliação ficam com você, sequenciais:
eles se cruzam na trava por conta e na regra do login. O rótulo nos pontos do "Quem fez" e os testes de componente podem ir em
paralelo, com conjuntos DISJUNTOS de arquivos, só depois que o desenho estiver escrito no `PLAN-F70C.md`. O prompt de cada
subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, planos, configurações, textos de esquema e hashes (nunca valores de linha, nunca
  e-mail, nunca a `amostra` das checagens, nunca o texto de um log de erro), e que não chama a API administrativa do Auth nem
  escreve em banco vivo;
- que dado de prévia, teste e foto é fictício (regra 2), e a empresa e as contas fictícias têm nomes e domínios fictícios
  (`@alfa.example`);
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que ele tocou, `npm
  run typecheck`, `npm run lint`). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não conseguir
  rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **os domínios** (fatos 3, 4 e 5): o banco, o espelho, a ajuda, a ordem;
- (b) **a membership** (fatos 6, 8 e 9): cada leitor e escritor de `membros`, o que muda com uma linha encerrada;
- (c) **o login** (fatos 7 e 12): os caminhos que chamam o Auth, os entrelaçamentos;
- (d) **a plataforma e o "Quem fez"** (fatos 10 e 11);
- (e) **o resumo de integridade** (fato 13): os lugares do molde F64;
- (f) **a documentação oficial** (regra 6): `updateUserById`/`ban_duration`, `cache()` e Server Actions no Next 16;
- (g) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F70C.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F70C.md` e os 21 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- O administrador de uma empresa alcança, por alguma função nova, um domínio, uma conta, uma lista ou um estado de outra
  empresa? Alguma revela QUAL outra empresa uma conta tem?
- Algum caminho apaga linha de `membros`, ou tira o nome de alguém do histórico?
- O reconvite reabre com o cargo e as filiais certos? Um encerrado consegue voltar por "Reativar"? A regra do link
  (01/12-1) continua de pé para quem foi tirado?
- O formulário ou a action ainda aceitam um domínio pela lista da WAP numa empresa que não o aceita? A action lê a lista de
  algum dado do cliente?
- A reconciliação converge em todos os entrelaçamentos? Ela age sem a resposta do banco em algum caminho? Algum caminho que
  mexe no Auth ficou sem ela?
- A 14ª chave conta o que a regra diz, e só isso? Está em todos os lugares do molde?
- O rótulo vem do conjunto em todos os pontos? Algum perfil sem membership é rotulado? A porta mostra nome?
- A WAP mudou em algum texto, cargo, lista ou login que não esteja declarado?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência ou foto tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (o texto de policy, as funções de conjunto, a ajuda, o `CLAUDE.md` da raiz,
  workflows, os domínios da WAP)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F70C.md`, em pt-BR, no padrão dos relatórios F45 a F70B, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, o merge, a contração ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se o MCP
  faltou);
- se a 14ª checagem mediu mais que 0 no "antes", o número e a decisão que é dele;
- **o rollback**, sempre: o revert do PR de código + o deploy, e depois o `F70C-desfaz.sql` (com a recusa quando há dado
  novo, e o que fazer nesse caso);
- **a conferência dele**: entrar com a conta do dia a dia e usar o sistema como sempre; abrir Administração › Usuários e ver a
  aba de domínios (como plataforma, os controles; não precisa acrescentar nada em produção para conferir); ver "(suporte do
  sistema)" ao lado do próprio nome no histórico; abrir o card das contas do suporte no `/dev`. **Não testar "Tirar da
  empresa" em gente de verdade**: a prova com contas fictícias está nas fotos e nas evidências;
- as pendências que continuam dele, das fases anteriores (o cadastro público; as senhas dos gestores; `VIEW_SESSION_SECRET`;
  as issues #103 e #84), sem repetir o passo a passo que já está nos relatórios da F68B e da F69;
- conferir `/api/saude` com `1.82.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa, as 13 checagens nos
  números travados e a 14ª na linha de base;
- o `git diff v1.81.0 v1.82.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F71** (os documentos alcançam o sistema); o diagnóstico do #84 continua como
  entrega avulsa; o seed de duas empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada;
- as decisões do Johnny e as vinte decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade da membership, dos domínios, do "Quem fez", do login e das travas;
- a lista de usuários conta a conta (ensaio e produção); as leituras novas com as claims; a fixture desfeita;
- a prova da reconciliação (os entrelaçamentos e o desfecho de cada um); a 14ª chave;
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 21 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa; a governança pronta
  para a segunda; a 14ª checagem rodando todo dia; nada mais agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que a governança funciona com uma segunda empresa real (provado com fixtures no CI, na mesa, nas fotos e numa transação
    desfeita no ensaio);
  - que a reconciliação funciona contra o Auth real sob corrida real (provada com um Auth falso e os entrelaçamentos
    escritos; a 14ª checagem é a rede para o que sobrar);
  - que "Tirar da empresa" foi exercido em produção (não foi, de propósito);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F71**: o `CLAUDE.md` da raiz e a spec (o login por domínios, "só o dev", o tirar, a aba de domínios), e a ajuda (o texto dos
  domínios como retrato da WAP; a página de usuários sem o tirar);
- **F72**: o piso; **F73**: o piloto, a primeira empresa nova com domínios, admin próprio, sigla, cor e régua, as telas sem
  sessão (08/12-4), o cadastro público;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; o write-skew da trava do último admin;
  apagar admin inativo; o DML do `service_role` em `plataforma_admins`; o código morto do `'dev'` nas RPCs de conta;
  `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B;
  `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a paginação keyset; o WARN
  `multiple_permissive_policies` de `pendencias_item`; a retenção dos backups antigos; a fila da montagem pela porta; as
  `rel_*` como as rotas mais lentas; a dívida de contraste dos usos de conteúdo do amarelo da casa.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`empresa`, `dominio`, `membro`, `vinculo`, `encerrado`, `plataforma`, `login`);
  utilitários e infraestrutura em inglês, como o repositório já faz. Os nomes que o projeto fixou (`contas_da_empresa`,
  `conta_por_email`, `vincular_conta`, `definir_situacao_na_empresa`, `empresa_dominios`, `email_casa_dominio`,
  `plataforma_admins`, `e_plataforma`, `perfis_de_colegas`, `decidirLoginNoAuth`, `aplicarLoginNoAuth`,
  `ROTULO_SUPORTE_DO_SISTEMA`) ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F70C.md existe com as tabelas-verdade da membership, dos dominios, do quem fez, do login e das travas; package.json em 1.82.0; docs/RELATORIO-F70C.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F70C reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo e o PR de documentacao mergeados (e o de contracao, se houve funcao nova) com verificar e banco-sem-docker verdes, as migrations 0242+ aplicadas no ensaio e em producao, a lista de usuarios conta a conta com divergencia 0 em producao, a leitura de dominios so para o admin da empresa e na ordem do texto de hoje, a escrita de dominio so para a plataforma, tirar da empresa mantendo a linha e o nome e o reconvite reabrindo (provados no CI e na fixture desfeita do ensaio), a reconciliacao do login provada contra todos os entrelacamentos, a 14a checagem nos lugares do molde F64 com a base medida antes, o card das contas do suporte no /dev so para a plataforma, o rotulo (suporte do sistema) pelo conjunto em todo quem fez e sem a heuristica, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha depois do deploy, o tempo por rota dentro da regua e a tag v1.82.0 publicada; (b) a main nao estava em v1.81.0 ou havia trabalho aberto: so o PLAN-F70C.md, com o motivo no topo do docs/RELATORIO-F70C.md; (c) o apply de producao nao aconteceu (classificador, lock ou divergencia): PR aberto sem merge, com o comando no topo do docs/RELATORIO-F70C.md; (d) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F70C.md; (e) a lista conta a conta, a ordem dos dominios, uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F70C.md; ou (f) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F70C.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~20 minutos)

Esta fase toca os dois bancos uma vez, só acrescentando: uma coluna em `membros` para o vínculo encerrado, as funções de
domínio (ler, acrescentar, retirar), a de tirar da empresa, a releitura do login, a lista da plataforma, o conjunto do rótulo
e a 14ª checagem do alarme. Nenhuma policy muda, nenhuma linha existente muda, nenhum dado de negócio é escrito.

O efeito visível, depois do deploy, para quem usa a WAP:
- em Administração › Usuários, a aba **Domínios** (o admin vê os três domínios; você, como plataforma, vê também acrescentar
  e retirar) e a ação **Tirar da empresa** em cada linha;
- no histórico (movimentações, ficha do ativo, itens, Auditoria, relatórios gerados, exports), o seu nome aparece com
  **(suporte do sistema)** ao lado;
- no `/dev`, o card **Contas do suporte do sistema**.

O resto fica igual: o convite com os mesmos textos, a lista de usuários, os cargos, o login.

Este arquivo já está salvo em `docs/prompts/F70C-governanca-na-tela-ultracode.md`, **sem commit**. O agente o commita na
branch da fase. O prompt cita os 16 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você colar o
bloco.

**1. Desligue o cadastro público** (pendência da F69, se ainda não fez). No painel da Supabase de cada projeto:
*Authentication › Sign In / Providers › User Signups* → desligar **"Allow new users to sign up"**. Com ele ligado, qualquer
pessoa com e-mail de um domínio aceito cria um perfil (sem acesso a nada), e a fase passa a mostrar quantos desses existem.

**2. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**3. Não mexa em contas, senhas nem domínios durante a run.** O agente mede a lista de usuários de cada admin no começo e no
fim. Use o sistema normalmente, mas não convide, não desative, não troque cargo e não crie nem revogue senha.

**4. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A main em v1.81.0 e a árvore limpa.
git tag --list v1.81.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F70C-governanca-na-tela-ultracode.md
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

**5. Configuração do Claude Code** (uma vez por máquina; você já fez nas fases anteriores). Em
`C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

Em `/permissions`, nada pode negar `git push`, `gh`, `node`, `npx tsx` nem as ferramentas do MCP da Supabase.

**6. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um (peça ao Claude Code). As ferramentas
  `execute_sql`, `apply_migration`, `list_migrations`, `get_advisors`, `get_logs` e `generate_typescript_types` estão
  ligadas;
- o Context7 responde (a fase confere a documentação do `supabase-js` para o bloqueio de login e a do Next 16);
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga: são dois ou três PRs.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e o `medir.mjs` leem o `.env.local`, que
   não vai para a worktree, e o prompt proíbe o agente de copiá-lo. Rode no diretório principal e não mexa no repositório
   enquanto a run durar.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M). `bypassPermissions` numa máquina com credencial de
   produção está fora de questão.
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais nova).
   Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal active"
   e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na tomada
   e de tampa aberta. Com a tampa fechada, ele dorme do mesmo jeito.

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção, nas transações de prova com as claims de
uma conta, na fixture de duas empresas no ensaio, no merge na `main`, no push da tag e no disparo da Parte B. Se barrar, o
agente registra, segue no resto e põe o comando no topo do relatório.

**Custo.** A parte cara é o censo (a membership, o "Quem fez" em uns 15 pontos), o protocolo da reconciliação com os testes de
entrelaçamento, e a prévia com duas empresas nos dois temas. O rótulo nos pontos do histórico vai em lotes paralelos (sonnet);
haiku faz os censos. A revisão adversarial é uma rodada só, com um cético opus só para os achados críticos e altos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f70c
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F70C.md` com as tabelas-verdade (a membership, os domínios, o "Quem fez", o login) e
   `docs/f70c-evidencias/antes/` com a lista de usuários conta a conta (só contagens), a contagem da 14ª checagem, a dos
   perfis sem membership e o tempo por rota. **Se aparecer um nome, um e-mail ou um id ali, interrompa a sessão.** Se a 14ª
   checagem medir mais que 0, a decisão volta para você no relatório.
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito (o tirar, o reconvite, os domínios, a plataforma, a
   14ª checagem).
3. **O ensaio.** A fixture de duas empresas numa transação desfeita, com as contagens de `empresas`, `filiais`, `membros`,
   `empresa_dominios` e `profiles` iguais depois.
4. **Produção.** A lista de usuários conta a conta com divergência 0, a leitura dos domínios na ordem de hoje, a lista da
   plataforma só para a plataforma, o smoke e o conferidor limpos.
5. **O deploy.** `/api/saude` em `1.82.0`, o smoke com os marcadores e o tempo por rota dentro da régua.

### Ao voltar

1. **Entre com a sua conta do dia a dia e use o sistema como sempre.** Abra Administração › Usuários: a aba **Domínios** com os
   três de hoje (você vê os controles de acrescentar e retirar; não precisa usar em produção para conferir) e a ação **Tirar da
   empresa** nas linhas. **Não teste "Tirar da empresa" em gente de verdade**: a prova está nas fotos com contas fictícias.
   Veja o seu nome com "(suporte do sistema)" numa movimentação e o card das contas do suporte no `/dev`. Se algo estiver
   errado, o caminho de volta está no topo do relatório (o revert do PR e o deploy; depois o `F70C-desfaz.sql` pelo SQL do
   painel da Supabase).
2. Abra as fotos em `docs/f70c-evidencias/`: a aba de domínios da Alfa fictícia (a visão do admin e a da plataforma), o
   convite aceitando o domínio dela, a confirmação de "Tirar da empresa", a lista sem a conta tirada e o histórico com o nome
   dela ainda lá.
3. `git diff v1.81.0 v1.82.0 --stat`. Devem aparecer:
   - `supabase/migrations/0242_*` em diante, `supabase/migrations.lock.json`, `supabase/rollback/F70C-desfaz.sql`;
   - `supabase/tests/`: os roteiros novos (o tirar e o reconvite, os domínios, a plataforma), `dominios_login.sql`,
     `integridade_alarme.sql`, os catálogos, `f70c_rollback.sql`;
   - `src/lib/auth/`, `src/lib/actions/{admin,dev,erros}.ts`, `src/lib/queries/**`, `src/lib/validators/admin.ts`,
     `src/lib/auditoria.ts`, `src/app/(app)/admin/usuarios/**`, `src/app/(app)/dev/**`, os componentes de `admin/` e os do
     histórico, `src/lib/types/database.ts`;
   - `scripts/smoke/linha-de-base.json` (só a 14ª chave nova), `scripts/smoke/*.test.mts`, `scripts/design/previa-f70c.tsx`,
     `scripts/db/mutacoes.mjs`, `registry.ts`, `package.json`, `CHANGELOG.md`, `docs/**`.

   **Não** devem aparecer:
   - migration antiga alterada; texto de policy mudado;
   - `src/lib/ajuda/conteudo/**`; o `CLAUDE.md` da raiz; `.github/workflows/**`;
   - um número que SUBIU em `scripts/smoke/linha-de-base.json`; mudança de dependência no `package-lock.json`.
4. Rode você mesmo `npm run test` uma vez.
5. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o aprendizado
   e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas quatro escolhas de hoje viraram as decisões 09/12-1 a 09/12-4**: o tirar guarda a linha e o nome; só a plataforma
   edita domínio; a ação reconcilia o login e o alarme ganha a 14ª checagem; a lista das contas do suporte fica no `/dev`.
2. **"Tirar da empresa" é do administrador da empresa** (e da plataforma, que faz tudo em toda empresa), com as mesmas travas
   do desativar: ninguém tira a si mesmo, o último administrador não sai, a conta do suporte não é alvo.
3. **"Reativar" não traz de volta quem foi tirado**: o caminho de volta é o convite, que reabre o vínculo com o cargo e as
   filiais escolhidos na hora. O agente pode decidir diferente se medir um motivo, e registra.
4. **Quem foi tirado de uma empresa conta como "de outra empresa" para o link de acesso**: se ele for convidado por uma
   segunda empresa e nunca tiver entrado, o link só sai pela plataforma, como a regra da F69 já manda para contas
   compartilhadas.
5. **A ajuda não muda nesta fase.** O texto dos domínios na ajuda continua o da WAP e vira retrato até a F71, que reescreve a
   ajuda e o `CLAUDE.md` da raiz.
6. **A 14ª checagem só entra no alarme se medir 0 hoje.** Se medir mais que 0 em algum banco, ela fica só no diagnóstico do
   `/dev` e a decisão volta para você, porque pôr a linha de base num número acima de zero seria aceitar o achado.
7. **Não há contração planejada.** Ela só acontece se alguma função precisar mudar a forma de retorno; aí segue o molde da
   F70B (função nova antes do deploy, a antiga sai depois).
8. **Nenhuma segunda empresa em banco vivo.** A prova é de fixture: no CI, na mesa, nas fotos e, no ensaio, só dentro de uma
   transação desfeita. Em produção, só leituras com as claims de uma conta.
