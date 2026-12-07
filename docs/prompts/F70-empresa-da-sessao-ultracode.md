# F70 — A empresa da sessão

Ordem de serviço da fase **F70** do `PLANO-MULTIEMPRESA.md` (§7). É a primeira das três em que a decisão 07/12-1 do
Johnny dividiu a ficha F70 original ("A camada de UI multiempresa"):
- **F70** (esta): a empresa da sessão. O app passa a saber qual empresa a pessoa está vendo, e tudo o que lê, lista,
  soma e grava sem filial passa a partir dela;
- **F70B**: a cara da empresa. A marca (nome, sigla, cor), o título da página, o crédito, a máscara de patrimônio, o aviso
  de termo indisponível e a decisão "filial" × "unidade";
- **F70C**: a governança na tela. Os domínios da empresa e o convite, "Tirar da empresa", a lista das contas da plataforma
  e o "suporte do sistema" no histórico.

Hoje o app conhece uma empresa só. `empresaDaOperacao()` devolve o literal da WAP para todo mundo, em 66 chamadas
contadas pela catraca (fato 6). `recorteDe()` devolve o recorte universal (fato 8). `listarFiliais` e
`filiaisDoConsolidado` leem todas as filiais que a RLS mostra (fato 9). Com uma empresa, é a resposta certa. Com a
segunda, a plataforma (e toda conta compartilhada entre duas empresas, possível desde a F69) veria as filiais das duas no
mesmo seletor, o Consolidado somaria as duas, e todo cadastro sem filial (item, kit, colaborador, tipo, senha) nasceria na
WAP. Esta fase dá ao app um lugar para "qual empresa estou vendo" e põe todo mundo para ler dali.

Esta fase entrega:
- **o contexto**: uma função no banco que devolve as empresas que a sessão alcança, qual delas vale e o cargo nela; e
  `contextoDoApp()`, memoizado por request, que a chama uma vez. O cookie de empresa só guarda a escolha. Quem decide se
  ela vale é o banco: um id fora do conjunto cai na primeira empresa da pessoa;
- **a escolha**: o seletor de empresa no header, visível só para quem alcança duas ou mais (a plataforma inclusive), e a
  Server Action que troca;
- **a empresa da sessão em toda parte**: os 66 usos de `empresaDaOperacao()`, o cargo de navegação, `recorteDe()` com
  corpo, o Consolidado, os leitores de filiais, o tempo real, a fechadura do backup, `podeLer` e a paleta;
- **o registro de outra empresa** (decisão 07/12-2): o aviso com "Abrir na <empresa>", sem mostrar nada do registro;
- **os índices de lista** (decisão 07/12-3): cinco, liderados por `empresa_id`, cada um medido;
- **`v_estoque_atual` com a empresa** (a nota 5 da F69);
- **a ficha F70 reescrita em três** (F70, F70B, F70C), com as notas.

Três condições não se negociam:
- **O cookie seleciona, nunca autoriza.** Nenhuma leitura e nenhuma escrita depende do valor do cookie para ser segura. O
  banco recebe o id, confere contra as empresas da sessão e cai na primeira quando não confere. Conferir o formato do
  cookie em TypeScript não é conferir o direito. Provado com o parâmetro forjado no CI e em produção.
- **Nada muda para quem opera a WAP.** Com uma empresa, toda conta viva resolve para a WAP com o cargo de hoje (o
  contexto conta a conta, divergência 0). Nenhuma tela de produção ganha elemento novo: o seletor só aparece com duas
  empresas. O smoke, o conferidor e as 13 checagens ficam iguais, com os números do #84 travados. O tempo por rota não
  passa da régua escrita antes de medir.
- **Nenhuma segunda empresa em banco vivo.** A prova de duas empresas é de fixture: no CI, na mesa, nas fotos fictícias e,
  no ensaio, só dentro de uma transação que termina em ROLLBACK. Nenhuma escrita de identidade em produção.

**As decisões do Johnny.**

De 07/12/2026, na conversa que gerou esta ordem:
1. **(07/12-1) A F70 vira três fases.** F70 = a empresa da sessão (esta ordem); F70B = a cara da empresa; F70C = a
   governança na tela. As alternativas descartadas: duas fases (F70 com a cara da empresa junto); uma run só, como a ficha.
2. **(07/12-2) O registro de outra empresa avisa e oferece trocar.** Quem alcança duas empresas e abre um ativo, um
   relatório gerado ou a página de uma filial que é da empresa B, estando com a A escolhida, vê "Este registro é da
   <B>" com o botão "Abrir na <B>". Nada do registro aparece antes da troca. Registro de empresa que a pessoa não alcança
   continua no 404 de hoje. As alternativas descartadas: trocar de empresa sozinho e avisar; responder 404.
3. **(07/12-3) Os índices de lista entram na F70, medidos.** Os cinco candidatos da F66 (fato 14), em migrations aditivas
   nos dois bancos, cada um provado com EXPLAIN e fixture de duas empresas. Um índice antigo só cai se nenhum consumidor
   depender dele. A alternativa descartada: deixar para o piloto (F73).

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(01/12-4, 01/12-5, 01/12-6)** a F69B: a plataforma faz tudo em toda empresa, como dev, sem membership; não conta na
  trava do último administrador; o nome dela é legível por todo membro ativo;
- **(01/12-1, 01/12-2, 01/12-3)** a F69: a conta compartilhada entre empresas existe, e é ela, com a plataforma, que
  alcança duas;
- **(13/11-1) "dev sou só eu"** e **(13/11-2) expandir e contrair, zero janela**: aqui o banco só ganha (função nova,
  índices, coluna na view) e vai antes do deploy; nada é contraído;
- **(13/11-3) o #84 travado**: os números das 13 checagens são remedidos no começo e não podem subir;
- **as decisões 6 e 7 do plano**: uma conta, vários vínculos, cargo POR EMPRESA; termos adiados com a recusa do banco;
- **F50**: `podeLer` nasceu trivial e a paleta já o consome; o visualizador por senha tem o seu `ViewerAutoRefresh`;
- **F57**: o recorte de leitura mora em `src/lib/auth/recorte-leitura.ts`, com tipo nominal, e nunca em
  `filtros/filial.ts`;
- **F67**: a empresa da OPERAÇÃO até a F70 (aqui ela vira a da sessão); a trilha com a empresa ALVO; onde a operação tem
  filial, a empresa é a DELA (`empresaDaFilial`);
- **F67B, decisão 12**: a fechadura de `urlBackup` como segunda linha, a RLS de `import_logs` como primeira;
- **F61**: os pontos de injeção da marca ficam prontos para a F70B, sem uso aqui;
- **(16/11-4)** o seed com duas empresas fica no backlog: a prova de duas empresas é de fixture.

---

## Estado de partida: os 19 fatos medidos (07/12/2026, ~09:20)

Os de banco foram medidos pelo conector do claude.ai, só contagem e catálogo. Nesse horário a F69B **não tinha fechado**.
Esta fase só começa com a F69B fechada (fato 1).

1. **A partida.** `main` em `0d1bf942` (merge do PR #110 da F69B, 04/12 13:03), `package.json` em `1.79.0`. **A F69B não
   fechou**: a contração `0230` não está em nenhum dos dois bancos (a última migration aplicada nos dois é
   `observabilidade_sem_legada`, a `0229`); a branch `f69b-pos-deploy` está no `origin` (`afd1ca1e`, 04/12 13:20) com as
   evidências da expansão e do deploy, sem PR mergeado; a tag `v1.79.0` não foi publicada (a última é `v1.78.0`). O
   `RELATORIO-F69B.md` na `main` ainda tem os marcadores `⟨G⟩`. A primeira migration desta fase é a **`0231`** e a versão
   é **`1.80.0`**, se a F69B fechar sem migration nova; a sua medição ganha.
2. **Os bancos.** Produção (`pbtjcalbmepmrqzprusb`) e ensaio (`sgmvldiizsrjbxzzpmhh`) responderam às 09:18. O ledger de
   produção tem 213 linhas; o do ensaio, 226.
3. **Produção, as identidades.** 1 empresa (slug `wap`) · 17 perfis · 14 contas no Auth · 17 memberships, 14 ativas (15
   depois da contração da F69B) · 25 vínculos em `operador_filiais` (19 depois) · `plataforma_admins` 2 (as duas ainda em
   `membros`) · 6 filiais · 3 domínios em `empresa_dominios` · 62 policies (`public` + `storage`). **Ensaio:** 1 empresa,
   5 memberships, nenhuma plataforma (a F69B decidiu não criar uma lá).
4. **`public.empresas`.** Colunas `id, slug, nome, razao_social, cnpj, patrimonio_digitos, cor_acento, config,
   created_at`. **Zero policy** desde a `0152` (deny-all, classe `k_sem_select`), revogada de `anon` e `authenticated`.
   Nenhuma tela lê o nome de empresa hoje. `cor_acento`, `patrimonio_digitos`, `razao_social` e `cnpj` são da F70B.
5. **As funções de conjunto.** Existem `e_plataforma()`, `empresas_do_membro()`, `empresas_de_escrita()`,
   `empresas_de_admin()`, `unidades_de_escrita()` e `papel_na_empresa(uuid)`; desde a expansão da F69B, todas com o ramo
   da plataforma. Não existe função que devolva "a empresa escolhida", a lista das empresas alcançáveis com o nome, nem o
   nome de uma empresa.
6. **A empresa no app.** `empresaDaOperacao()` (`src/lib/auth/empresa-legada.ts`) é SÍNCRONA e devolve o literal
   `EMPRESA_LEGADA_ID`. A catraca (`src/lib/auth/empresa-legada-catraca.test.ts`) conta **66 chamadas em 24 arquivos**,
   todas com destino "F70 — … a empresa da SESSÃO". As maiores: `actions/admin.ts` 16, `actions/dev.ts` 11,
   `actions/dev-destrutivo.ts` 7; as páginas de `admin/` e `dev/`; as três do tempo real; `auth/acesso.ts` 2. O literal
   aparece fora de teste só em `empresa-legada.ts` e em `porta-rotas.ts` (a porta pública, fora desta fase).
   `src/lib/auth/legada-permanente.ts` guarda a lista do SQL: nenhuma função chama `empresa_legada()`, e só duas carregam o
   literal.
7. **O cargo e as filiais.** `getOperador` (`acesso.ts`, com `cache()`) lê o perfil, `papel_na_empresa(empresaDaOperacao())`,
   as filiais ativas da empresa e os vínculos (`membros`, `operador_filiais`): várias leituras por request. `papelAtual`,
   `podeEscreverFilial` e `exigirPapel`/`exigirAdmin`/`exigirDev` leem pela mesma empresa.
8. **O recorte de leitura.** `recorteDe()` (`src/lib/auth/recorte-leitura.ts`) devolve `RECORTE_UNIVERSAL` para toda
   sessão; são 18 chamadas fora de teste. `efetivar()` já é interseção de verdade, e o cabeçalho do módulo diz que o corpo
   vem na F70/F72. O tipo `RecorteDeLeitura` já tem a forma `restrito` com `unidades` e `alcancaSemUnidade`.
9. **Os leitores que somariam empresas.** `listarFiliais` (`queries/filiais.ts`, ~33 chamadas, `cache()`, sem empresa) e
   `filiaisDoConsolidado` (`queries/relatorios/recorte-filiais.ts`, todas as filiais que a RLS mostra, sem empresa).
   `resolverFilialPorSlug` (`fonte-operador.ts`) já recorta pela empresa informada desde a F67C. Remeça o que a nota F69B
   (4) da ficha nomeou.
10. **As permissões na tela.** `Permissoes` (`src/components/layout/permissoes.ts`) = `{ papel, escopoEscrita }`;
    `podeLer(p)` = `p` não nulo. A paleta (`paleta-comandos.tsx`, 681 linhas) já consome `podeLer` desde a F50.
    `permissoes.test.ts` já trava "nenhum componente deriva autorização de `filiais.length` ou `filiais[0]`", e
    `use-filtros-tabela.test.ts` traz o aviso escrito contra um `CampoFiltro` `empresa`.
11. **O tempo real e o backup.** Três páginas montam o `RealtimeRefresh` com `filter: 'empresa_id=eq.<empresaDaOperacao()>'`:
    `/itens`, `/itens/historico` e `/relatorios/[filial]`. Em `urlBackup` (`actions/importar.ts`, ~L908), a fechadura
    `pertenceAoEscopo` responde sempre `true` (decisão 12 da F67B).
12. **`v_estoque_atual`** (`0006`) agrupa por slug de filial, sem empresa. `listarFiliaisAdmin(empresaId)`
    (`queries/admin.ts`, ~L219) a recorta por `.in('filial', slugs da empresa)`: dois slugs iguais em empresas diferentes
    seriam somados.
13. **As rotas que abrem um registro.** Em `src/app/(app)`: `/ativos/[id]`, `/relatorios/gerados/[id]` e
    `/relatorios/[filial]`. Os outros pontos que chegam a um registro por id, slug ou parâmetro de URL (o
    pré-preenchimento de uma movimentação, os links de pendência e de conflito, `?filial=`) entram no censo da Frente A.
    `getDiagnostico` (`queries/dev.ts`) conta 6+ tabelas inteiras sob a RLS da plataforma, sem empresa.
14. **As listas e os índices** (decisão 07/12-3). Fora de teste, as leituras `.from(...)` das cinco tabelas estão
    concentradas em `queries/relatorios/fonte-operador.ts` (13), `queries/movimentacoes.ts` (12), `queries/import-logs.ts`
    (12), `queries/dev-destrutivo.ts` (12), `queries/ativos.ts` (10) e `queries/itens.ts` (8). Os índices de hoje em
    produção:
    - `movimentacoes`: `(data desc, ordem desc)`, `(data desc, created_at desc, id desc)`, `(filial_id, data desc)` e o
      único `(empresa_id, id)`;
    - `ativos`: nenhum por `updated_at`; `(filial_id, status)` e o único `(empresa_id, id)`;
    - `lancamentos_item`: `(created_at desc)`, `(filial_id, data desc)` e o único `(empresa_id, id)`;
    - `eventos_admin`: `(quando desc, acao)`, nenhum com `empresa_id`;
    - `import_logs`: `(created_at desc)`, `(filial_id, created_at desc)`, nenhum com `empresa_id`.

    Volumes: movimentações 4.059 · ativos 1.633 · lançamentos 531 · `eventos_admin` 130 · `import_logs` 12. Os candidatos
    da F66 (`PLAN-F66.md` §3.2): `(empresa_id, data desc, ordem desc)` em `movimentacoes`; `(empresa_id, updated_at desc,
    id)` em `ativos`; `(empresa_id, created_at desc, id desc)` em `lancamentos_item`; `(empresa_id, quando desc, id desc)`
    em `eventos_admin`; `(empresa_id, created_at desc)` em `import_logs`.
15. **A trava da F63.** `src/lib/validators/empresa-acervo-sem-leitura.test.ts` varre o TS: ninguém lê `empresa_id` das 19
    tabelas de negócio, salvo as exceções nominais contadas (F64, F65, F67C, F69). Toda igualdade `.eq('empresa_id', …)`
    nova precisa de uma emenda F70 com o número exato de usos.
16. **A borda do Next.** `src/proxy.ts` (o `middleware` do Next 16) chama `updateSession`; `src/lib/supabase/server.ts` lê
    `cookies()`. Nenhum cookie de empresa existe.
17. **O mapa do `CLAUDE.md` da raiz** lista os diretórios de topo de `src/lib` e manda PARAR se não baterem. A ficha
    entrega `src/lib/empresa/contexto.ts`, um diretório de topo novo (decisão 18 de "Autonomia").
18. **As contagens.** 298 arquivos de teste no disco (a F69B mediu 9.509 casos na mesa); 74 roteiros SQL; o injetor com o
    teto que a F69B deixou (225 na mesa dela). MATRIZ até o R-ACC-183; `ADR-002` até o §23; `RUNBOOK-BANCO.md` até o
    Anexo F69B. Remeça tudo depois do fecho da F69B.
19. **Pendências do Johnny, fora desta fase.** O cadastro público ligado nos dois projetos; as senhas dos gestores no
    formato antigo; `VIEW_SESSION_SECRET` na Vercel; as issues #103 e #84.

---

## As frentes, e por que nesta ordem

O censo vem primeiro, porque o risco desta fase é de mistura: uma tela que, com duas empresas, soma ou lista as duas. Só a
tabela-verdade de cada uso da empresa e de cada leitor de filial mostra onde isso pode acontecer. As travas nascem
vermelhas antes do código (regra 4). O banco só ganha coisas (a função do contexto, os índices, a coluna na view), então vai
inteiro antes do deploy e o app velho não percebe. O app troca de uma vez, porque a empresa da sessão tem uma fonte só. Os
documentos fecham com o código congelado.

---

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F70 do `docs/PLANO-MULTIEMPRESA.md` (§7), a primeira das três em que a decisão 07/12-1 do Johnny dividiu a
ficha F70: a empresa da sessão. Ao terminar:
- existe uma função no banco (nova; o nome é seu) que devolve, para quem pede, as empresas que a sessão alcança (membro
  ativo: as dele; plataforma: todas), qual delas vale e o cargo nela. Um id fora do conjunto cai na primeira empresa da
  pessoa; sem nenhuma, nada;
- `contextoDoApp()` (`src/lib/empresa/contexto.ts`, só servidor, memoizado por request com `cache()`) lê o cookie de
  seleção e chama essa função uma vez por request. O cookie só é gravado pela Server Action que troca de empresa, e nunca é
  autorização;
- os 66 usos de `empresaDaOperacao()` (fato 6) leem a empresa da sessão; o cargo de navegação, as filiais e os vínculos
  vêm dela; a catraca conta a empresa da sessão arquivo a arquivo, e a legada não aparece mais no app fora da porta
  pública;
- `recorteDe()` devolve as unidades da empresa escolhida; o Consolidado, `listarFiliais`, `filiaisDoConsolidado` e todo
  "todas" agregam só a empresa escolhida; o tempo real filtra por ela; a fechadura de `urlBackup` tem corpo; `Permissoes`
  tem `empresaId` e `podeLer` responde "lê nesta empresa?";
- o seletor de empresa no header aparece só para quem alcança duas ou mais empresas (a plataforma inclusive). Trocar muda o
  que a tela mostra e nada do que ela autoriza;
- abrir um registro de outra empresa que a pessoa alcança mostra o aviso com "Abrir na <empresa>" e nada do registro
  (decisão 07/12-2); de empresa que ela não alcança, o 404 de hoje;
- os cinco índices de lista existem nos dois bancos, cada um provado (decisão 07/12-3), e as listas das cinco tabelas pedem
  a empresa escolhida como igualdade, por um caminho só;
- `v_estoque_atual` tem a empresa, e `listarFiliaisAdmin` recorta por ela;
- provado: com duas empresas fictícias (CI, mesa, fotos), nenhuma tela mistura e o parâmetro forjado devolve a empresa
  certa; com a WAP sozinha em produção, toda conta viva resolve para a WAP com o cargo de hoje e nenhuma tela muda;
- a ficha F70 reescrita em três (F70, F70B, F70C), com as notas.

Uma run, um PR de código e um PR de documentação com a tag. Versão `1.80.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0 (em especial o aviso de que `?empresa=todas` viraria chave mestra), §1, §3 e §4, com as 10 regras comuns (a 2,
    estado de repouso; a 4, trava antes da correção; a 5, no-op primeiro; a 8, migration nunca se edita; a 10, a ORDEM de
    rollback);
  - a ficha **F70** inteira no §7, com as notas F66, F67, F67B, F69 e F69B. Ela é a fonte da verdade do objetivo, exceto
    onde esta ordem declara divergência medida e onde as decisões 07/12-1, 07/12-2 e 07/12-3 fecham o que ela deixou em
    aberto. Desta ficha, esta fase leva o contexto, o seletor, `podeLer` e a paleta, as notas F66 (os índices e o
    `getDiagnostico`), F67 e F67B (a empresa da sessão, o tempo real, `urlBackup`), a nota F69 (5) (`v_estoque_atual`) e
    as notas F69B (2) a (5) (a escolha pela plataforma, o Consolidado, os leitores de filiais, o `getOperador`). O resto é
    da F70B e da F70C;
  - as fichas **F71**, **F72** e **F73**, para saber o que NÃO antecipar.
- `docs/prompts/F70-empresa-da-sessao-ultracode.md`: o cabeçalho, com os **19 fatos medidos** e as decisões do Johnny. Este
  prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md`, e os aninhados `src/lib/auth/CLAUDE.md`, `src/components/layout/CLAUDE.md`,
  `src/components/relatorios/CLAUDE.md`, `supabase/CLAUDE.md` e `scripts/db/CLAUDE.md`. As regras permanentes 1, 2, 3, 5,
  6, 7 e 8.
- **Os moldes:**
  - a **F57** (`recorte-leitura.ts`, `UnidadesEfetivas`, os quatro significados de filial) e a **F50** (`podeLer`, a paleta,
    `use-filtros-tabela`, o `ViewerAutoRefresh`);
  - a **F67** (`empresaDaOperacao`, `empresaDaFilial`, a catraca), a **F67B** (o tempo real por empresa, a decisão 12 de
    `urlBackup`) e a **F67C** (a escrita informa a empresa; as exceções `LEITORES_F67C` da trava da F63);
  - a **F69** e a **F69B** (o conta a conta com as claims de cada conta numa transação com rollback, só contagem; a
    plataforma sem membership; a conta compartilhada; as fotos fictícias por prévia);
  - a **F66** (`PLAN-F66.md` §3, a medição dos índices de lista; `scripts/perf/conta-a-conta.mjs`) e a **F59** (a doutrina
    do predicado; `scripts/perf/medir-rls.mjs`);
  - a **F61** (`scripts/design/capturar.mjs`, as prévias estáticas, `medir-acessibilidade.mjs`) e a **F33/F49** (o custo
    por rota, `scripts/perf/medir.mjs`);
  - a **F68** e a **F68B** só para saber o que NÃO tocar: a sessão por senha e `/r/<empresa>` já são por empresa.

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F67 a F69B), o `ADR-001`, o
  `ADR-002` (§13 a §23), o `ADR-003`, a `docs/ARQUITETURA.md` (§4 e §10) e a `docs/MATRIZ-REGRAS.md` (até o R-ACC-183, mais
  o que o fecho da F69B acrescentar).
- O código, nesta ordem:
  - as migrations `0152`–`0158` (a raiz, `membros`, `plataforma_admins`, as funções de conjunto), `0006` (a view),
    `0185`, `0218`–`0230`;
  - `src/lib/auth/{acesso,papeis,empresa-legada,legada-permanente,recorte-leitura,porta-rotas}.ts` e os testes deles,
    `empresa-legada-catraca.test.ts`; `src/lib/escopo/{empresa-da-filial,pertencimento}.ts`; `src/lib/filtros/filial.ts`;
  - `src/lib/queries/{filiais,admin,dev,movimentacoes,ativos,itens,import-logs,eventos-admin,dev-destrutivo}.ts`,
    `src/lib/queries/relatorios/{fonte-operador,recorte-filiais}.ts`; as actions do fato 6;
  - `src/app/(app)/layout.tsx`, `src/app/layout.tsx`, as páginas do fato 13, `src/components/layout/{app-header,
    permissoes,paleta-comandos,user-menu,sidebar-nav}.tsx`/`.ts`, o `RealtimeRefresh` e os testes
    `confinamento-viewer.test.ts`, `use-filtros-tabela.test.ts`, `permissoes.test.ts`;
  - `src/proxy.ts`, `src/lib/supabase/{server,proxy}.ts`, a porta única de RPC (`rpc-unica-porta.test.ts`, os mapas, as
    formas Zod da F58);
  - os roteiros `supabase/tests/{isolamento_tenant,cargo_por_empresa,identidade_por_empresa,plataforma_sem_membership,
    catalogo_policies,catalogo_secdef,definer_sem_tenant,seguranca_catalogo,_asserts}.sql`, `supabase/ci/bootstrap-*.sql`,
    os `f6*_rollback.sql`;
  - `scripts/seed.ts`, `scripts/smoke/{persona,smoke-prod}.*`, `scripts/formas/conferir.mts`, `scripts/perf/{medir,
    medir-rls,conta-a-conta}.mjs`, `scripts/design/`, `scripts/db/{classificar-migration,mutacoes,run-mutation-tests,
    corpo-vigente,diff-tipos}.mjs` e `.github/workflows/{ci,saude}.yml` (só leitura).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 19 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a F69B fechou? A `0230` está nos dois bancos, o PR de documentação da F69B está mergeado e a tag `v1.79.0`
  publicada? Qual é a primeira migration desta fase e a versão;
- **fato 6**: a catraca, arquivo a arquivo, contra o código de hoje;
- **fatos 8, 9 e 13**: o censo completo de quem lê filiais, agrega "todas", chama `recorteDe()` ou abre um registro por id
  ou slug, inclusive o que este cabeçalho não listou;
- **fato 14**: as consultas reais de lista das cinco tabelas (a ordem que cada uma pede) contra os cinco candidatos;
- **as 13 checagens**, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos. O CI é a
  autoridade.
- `node scripts/perf/conta-a-conta.mjs` (o molde da F66) para o contexto conta a conta; `node scripts/perf/medir-rls.mjs`
  para o custo da função do contexto; `node scripts/perf/medir.mjs` para o tempo por rota, antes e depois do deploy.
- `node scripts/design/capturar.mjs` e `node scripts/design/medir-acessibilidade.mjs` sobre prévias estáticas com dados
  fictícios (nunca banco).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f70-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs` e
  `generate_typescript_types`.
- A documentação oficial atual (regra 6), pelo Context7 ou on-line: `cookies()` e Server Actions no Next 16, `cache()` do
  React 19, `proxy.ts`, o Realtime do Supabase com `filter`, `CREATE INDEX` no PostgreSQL 17.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F70.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 19 fatos remedidos**, com cada divergência anotada, e a confirmação de que a F69B fechou.
- **A tabela-verdade da EMPRESA NO APP**, sem linha sem destino: cada um dos 66 usos da catraca e cada leitura que lista
  filiais, agrega "todas" ou chama `recorteDe()` (os fatos 8, 9, 11, 12 e 13), com o que responde hoje e depois para três
  pessoas: o membro de uma empresa só, a plataforma, e a conta compartilhada (admin em A, consulta em B). E a prova de cada
  linha.
- **A tabela-verdade das ROTAS**: cada rota de `src/app/(app)` e cada ponto que chega a um registro por id, slug ou
  parâmetro de URL, com o que faz quando o registro é de outra empresa alcançável (07/12-2), de empresa não alcançável, e
  quando a URL traz uma filial de outra empresa (`?filial=`).
- **A tabela-verdade das LISTAS e dos ÍNDICES** (07/12-3): cada consulta de lista das cinco tabelas, a ordem que pede, o
  índice que a serve hoje e o que a servirá com a igualdade de empresa; e os consumidores de cada índice antigo
  (`pg_stat_user_indexes` mais o censo: as `rel_*`, as `security definer`, as leituras da porta). Um antigo só sai com a
  prova de que ninguém depende dele.
- **A tabela-verdade das TRAVAS** tocadas: a catraca, `empresa-acervo-sem-leitura.test.ts`, `rpc-unica-porta.test.ts`, os
  mapas de RPC e as formas Zod, `permissoes.test.ts`, `confinamento-viewer.test.ts`, `use-filtros-tabela.test.ts`,
  `legada-no-sql.test.ts`, as superfícies; o que cada uma exige hoje e depois, com a contagem.
- **O desenho**, com as decisões 1 a 20 de "Autonomia" tomadas por escrito.
- **A ordem das migrations e a de rollback** (o inverso do apply, com o revert do app ANTES do banco), também no rodapé de
  cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f70-evidencias/antes/`:
  - o md5 de `qual`/`with_check` das 62 policies e do `prosrc` de todas as funções de `public`, com assinatura;
  - **a visão da empresa conta a conta** (o molde da F66): para cada conta viva, com as claims dela numa transação com
    rollback, o que `papel_na_empresa(<a WAP>)`, `e_plataforma()` e as funções de conjunto respondem (contagem), e quantas
    filiais ela enxerga. Só contagens e cargos, sem id. É a linha que a função do contexto tem de reproduzir;
  - os planos de hoje (EXPLAIN, só `SELECT`, como `authenticated`) das listas das cinco tabelas;
  - o tempo por rota (`medir.mjs`), com a régua escrita ANTES de medir;
  - as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados por nível e nome.

  Só contagem, nome de objeto de esquema, texto de esquema, plano, configuração e hash.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f70-evidencias/B-travas/`. Fica vermelha no PR
em rascunho e verde no commit seguinte (o molde das F64 a F69B).
- **O parâmetro forjado** em `supabase/tests/isolamento_tenant.sql` (o cenário que a ficha pede): com duas empresas
  fictícias, quem é só de A pede o contexto com o id de B e recebe A; pede com um uuid que não é empresa e recebe A; pede
  nulo e recebe A. A plataforma pede B e recebe B. Uma conta sem membership e sem plataforma recebe nada. Hoje reprova (a
  função não existe).
- **Um roteiro novo do contexto** (`supabase/tests/contexto_da_sessao.sql`, ou o nome que você escrever): a ordem da
  "primeira" empresa, determinística; o cargo devolvido = `papel_na_empresa` daquela empresa; a conta compartilhada (admin
  em A, consulta em B) com o cargo certo em cada uma; a membership desativada fora do conjunto; a plataforma em todas, como
  dev; o que `anon` e `service_role` recebem. Hoje reprova.
- **A catraca da sessão** (mesa): zero `empresaDaOperacao()` e zero `EMPRESA_LEGADA_ID` no app, fora da lista permanente
  (a porta pública e o espelho testado); cada uso da empresa da sessão contado por arquivo, com o que ele faz. Hoje
  reprova.
- **A trava "sem mistura"** (mesa): nenhum leitor de `filiais` sem a empresa, fora das exceções nominais contadas (a porta,
  que já recorta pela empresa da senha); `filiaisDoConsolidado` e todo "todas" com a empresa escolhida; `recorteDe()`
  restrito. Hoje reprova.
- **As travas da ficha**, que nascem verdes porque são varredura (vão no mesmo commit, cada uma com um caso sintético que
  prova que acusa): nenhum parâmetro de URL `empresa` em `src/**` fora de `/r/[empresa]` (o `?empresa=` não existe);
  `CampoFiltro` não conhece `empresa`; nenhum componente deriva autorização de lista recebida por prop.
- **Os testes de componente**, vermelhos antes: o header com uma empresa não tem seletor; com duas tem, lista as
  alcançáveis, marca a escolhida e chama a action; o aviso de registro de outra empresa mostra o nome da empresa e o botão,
  e nenhum campo do registro.
- **O roteiro dos planos** (07/12-3): com fixture de duas empresas, cada lista das cinco tabelas, com a igualdade de
  empresa, sai com Index Scan no índice novo e sem Sort. Hoje reprova (os índices não existem).

### Frente C: o banco (migrations `0231`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK);
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para cada função ou view recriada, com motivo e migration.

Todas ADITIVAS. Sem tocar texto de policy, sem `cascade`, sem DDL dinâmica, sem `update`/backfill, sem apagar linha. A
proposta, e a ordem final é sua, escrita:
1. **A função do contexto** (decisões 1 a 3). Devolve só empresas alcançáveis, com `id`, `slug` e `nome` (nada de
   `razao_social`, `cnpj`, `config` ou `cor_acento`: a F70B decide o que mais a marca precisa), qual vale e o cargo nela.
   `STABLE`, uma chamada por request. Entra na porta única de RPC com a forma Zod e no conferidor.
2. **Os cinco índices de lista** (07/12-3, decisão 9), conferidos contra as consultas reais do censo antes de nascer.
3. **`v_estoque_atual` com `empresa_id`** (decisão 11), no fim da lista de colunas, com o mesmo modo de segurança e os
   mesmos grants.

O app velho não chama a função nova nem lê a coluna nova: tudo vai antes do deploy, sem janela, e nada é contraído.

### Frente D: o app
- **O contexto** (decisões 3 e 4): `src/lib/empresa/contexto.ts`, `import 'server-only'`, `contextoDoApp()` com
  `cache()`. Lê o cookie (só o id; formato inválido = ausente), chama a função uma vez e devolve a empresa escolhida, as
  alcançáveis e o cargo (mais o que a decisão 4 medir que vale trazer junto). Nenhum `'use client'` importa esse módulo:
  o cliente recebe o que precisa por prop, de um Server Component.
- **A escolha**: uma Server Action (o arquivo é seu, em `src/lib/actions/`) recebe o id, valida com Zod, chama a função,
  grava o cookie só se a resposta confirmar, e devolve a rota para onde ir (decisão 7). Ela é a única que grava o cookie.
- **A empresa da sessão em toda parte** (decisão 5): os 66 usos; `getOperador`, `papelAtual`, `podeEscreverFilial`,
  `exigirPapel`/`exigirAdmin`/`exigirDev` pela empresa da sessão (a plataforma continua `dev` em qualquer uma); a catraca
  reescrita como a catraca da sessão, com o mesmo rigor (cada uso contado por arquivo; uma chamada nova ou sumida
  reprova).
- **O recorte** (decisão 6): `recorteDe()` ganha corpo, as unidades da empresa escolhida; `listarFiliais`,
  `filiaisDoConsolidado` e todo "todas" pela empresa escolhida; os 18 chamadores de `recorteDe()` conferidos. O
  visualizador por senha mantém o recorte dele (a empresa da senha, F68).
- **As permissões**: `Permissoes` ganha `empresaId`; `podeLer(p)` responde "lê nesta empresa?"; a paleta continua
  consumindo `podeLer`.
- **O tempo real e o backup** (decisão 12): as três páginas passam a empresa da sessão ao `RealtimeRefresh`; `urlBackup`
  confere que o log é da empresa escolhida.
- **`v_estoque_atual`**: `listarFiliaisAdmin` recorta por `empresa_id`, não mais pela lista de slugs.
- **O `/dev`** (decisão 13): `getDiagnostico` pela empresa escolhida, com o nome dela no painel.
- **O seletor** (decisão 7): `src/components/layout/seletor-empresa.tsx`, no header do desktop e no menu do celular,
  visível só com duas ou mais empresas alcançáveis. Mostra o nome da empresa como texto; a marca continua a do sistema
  (a marca por empresa é da F70B).
- **O registro de outra empresa** (07/12-2, decisão 8): um componente só (o nome é seu), usado por toda rota da
  tabela-verdade das rotas. Mostra "Este registro é da <nome>" e o botão "Abrir na <nome>"; o nome vem do contexto
  (empresas alcançáveis), nunca da linha. Nada do registro é renderizado nem enviado ao navegador antes da troca.
- **As listas** (07/12-3, decisão 10): as listas das cinco tabelas pedem `empresa_id = <escolhida>` por um helper único (o
  nome é seu), e a trava da F63 ganha a emenda F70 com o número exato de usos.
- **As prévias e as fotos**: uma prévia estática (`scripts/design/previa-f70.tsx`, no molde da F69B) com duas empresas
  fictícias ("Empresa Alfa", "Empresa Beta"): o header com uma empresa (igual ao de hoje) e com duas, o seletor aberto, o
  aviso de outra empresa, no tema claro e no escuro, no desktop e no celular. Fotos por `capturar.mjs` e a medição de
  acessibilidade.
- A porta única de RPC, os mapas, as formas Zod e as superfícies atualizados no mesmo commit de cada mudança.

### Frente E: os roteiros, o rollback e o injetor
- **Os roteiros**: o do contexto, `isolamento_tenant.sql` (o forjado), o dos planos, `catalogo_secdef` (a função nova, com
  a ACL), `catalogo_policies` (o texto das 62 igual, byte a byte), `seguranca_catalogo`, `definer_sem_tenant` (a função
  nova no universo: ela recebe uma empresa e confere o pertencimento).
- **O rollback**: `supabase/rollback/F70-desfaz.sql` tira a função, os cinco índices e devolve a view à forma da `0006`
  (com os grants), ensaiado por `supabase/tests/f70_rollback.sql` até a impressão do catálogo de antes da `0231`, com o
  irmão de mesa `rollback-f70.test.ts`. Os rollbacks F62 a F69B medidos no CI com a F70 no lugar. A ordem: revert do PR de
  código e deploy primeiro (o app novo chama a função), `F70-desfaz.sql` depois.
- **O injetor** (decisão 16).

### Frente F: os documentos
- **A ficha F70, reescrita em três** no `PLANO-MULTIEMPRESA.md`: a F70 com o escopo real, as decisões 07/12-1 a 07/12-3,
  os números medidos e as divergências; as fichas **F70B** e **F70C** novas, com o que cada uma leva da ficha de origem e
  das notas (a F70B: a marca, o título, o crédito, a cor e o contraste, a máscara de patrimônio, a UI da trava de termo, a
  decisão filial × unidade; a F70C: os domínios e o convite, a leitura de `empresa_dominios`, "Tirar da empresa", a lista
  das contas da plataforma, o "suporte do sistema" no histórico, a corrida do ban). A linha da tabela de fases (§11) e as
  dependências. A ficha de origem fica preservada embaixo, como a F68 fez.
- **As notas** para a **F70B** (o que o contexto já entrega para a marca e o que ela precisa acrescentar), a **F70C**, a
  **F71** (as frases da spec e do `CLAUDE.md` da raiz que esta fase deixou velhas, como "Todo logado ATIVO lê tudo"; só
  listadas), a **F72** (o recorte da tela já não depende do piso) e a **F73**.
- **MATRIZ**: a emenda F70 a partir do primeiro R-ACC livre. Ela fixa: o cookie seleciona e o banco decide; a primeira
  empresa; nenhuma tela mistura empresas; o registro de outra empresa; a empresa da sessão nas escritas sem filial; os
  índices de lista.
- **ADR, ARQUITETURA e RUNBOOK**: o `ADR-002` ganha o §24 (a empresa da sessão: por que cookie e não URL nem subdomínio;
  por que o banco decide; por que a primeira; o que a troca muda e o que não muda). A `ARQUITETURA.md` ganha a empresa da
  sessão no §4 e `src/lib/empresa/` no mapa do §10. O `RUNBOOK-BANCO.md` ganha o **Anexo F70** (os índices, o rollback, e o
  que fazer se uma conta ficar sem empresa na sessão).
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/lib/auth/CLAUDE.md`: a empresa da sessão no lugar da operação;
  `src/components/layout/CLAUDE.md`: o seletor e `podeLer`). O da raiz, só a linha do mapa (decisão 18).
- **A ajuda**: só se algum texto ficou falso. A reescrita da ajuda está fora. Confira as asserções `toContain` antes de
  mexer.
- **Os índices** (`docs/README.md`, `docs/prompts/README.md`).
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (07/12-1, 07/12-2, 07/12-3 e as herdadas que esta fase aplica) e as
  vinte da fase.

### Frente G: o fechamento, nesta ordem
1. `1.80.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código: `cobertura-changelog.test.ts`);
   entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE OPERADOR e o efeito real. Por
   exemplo:
   - quem tem acesso a mais de uma empresa escolhe, no topo da tela, qual está vendo;
   - o Consolidado e as listas de filiais mostram só a empresa escolhida;
   - um link para um registro de outra empresa avisa de quem ele é e oferece abrir lá;
   - para quem trabalha só na WAP, as telas continuam as mesmas.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F70.md`. Depois dele, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes: o "antes" refeito;
   - as migrations, uma a uma. Depois de cada uma: o md5 da função = o do CI; os índices e a view no catálogo; as policies
     e as funções fora da fase byte a byte;
   - **a prova viva**: o contexto conta a conta das contas do ensaio igual à linha do "antes" (a WAP, uma alcançável, o
     cargo de antes); e, numa transação que termina em ROLLBACK, uma segunda empresa de FIXTURE (empresa, filial, uma
     conta fictícia com membership nas duas) com as claims dela: o parâmetro forjado, a troca, e o EXPLAIN das cinco
     listas com volume de fixture (07/12-3). Confira depois que as contagens de `empresas`, `filiais` e `membros` não
     mudaram;
   - o `notify pgrst`; os advisors; as 13 checagens iguais; o conferidor com 0 recusadas.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as mesmas provas de catálogo, migration a migration. Depois
   da última:
   - o contexto conta a conta de TODAS as contas vivas (as 2 da plataforma inclusive), com as claims de cada uma numa
     transação com rollback: a WAP escolhida, uma alcançável, o cargo igual ao do "antes" (a plataforma, `dev`).
     Divergência 0, só a contagem sai do banco;
   - o forjado em produção, sem segunda empresa: um uuid que não é empresa e o nulo caem na WAP, para cada conta;
   - os planos das cinco listas com a igualdade (EXPLAIN, só `SELECT`, como `authenticated`). Com uma empresa, o
     planejador pode preferir o índice antigo: a régua de produção é "o plano não piorou"; a de "serve sem Sort" é a do
     ensaio com fixture;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - os advisors; as 13 checagens iguais; a paridade ensaio × produção do catálogo.

   Algo reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge, com o registro no topo do relatório.
7. Ata e `docs/RELATORIO-F70.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes, logo
   depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.80.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha, e a prova de que nenhuma tela de produção tem o seletor (por um marcador no
     HTML que o smoke passa a conferir nesta fase, nunca por captura de tela);
   - o tempo por rota (`medir.mjs`) depois × antes, dentro da régua escrita na Frente A.
9. **A Parte B** do `saude.yml` disparada à mão:
   - a deriva sem pendente;
   - as 13 checagens iguais aos números travados;
   - qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios").

   Nenhuma captura de tela de produção.
10. Um PR SÓ de documentação com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.80.0` vai no merge dele,
    o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F70B**: a marca por empresa (nome, sigla, cor no chip), o `metadata` de `src/app/layout.tsx`, `credito-autor.tsx`, a
    cor por empresa e o contraste, a máscara de patrimônio (`patrimonio_digitos` nos validators, no import e na RPC), a UI
    da trava de termo, a decisão filial × unidade;
  - **F70C**: os domínios da empresa na tela e no Zod do convite, a leitura de `empresa_dominios`, "Tirar da empresa", a
    lista das contas da plataforma, o "suporte do sistema" no histórico, a corrida do ban entre duas empresas;
  - **F71**: o `CLAUDE.md` da raiz (fora a linha do mapa, decisão 18) e a `ESPECIFICACAO.md`; **F72**: o piso e a sua
    revogação; **F73**: o piloto, a segunda empresa real, o seed com duas empresas (16/11-4).
- **O que esta ordem acrescenta:**
  - criar empresa, filial, membership ou conta em banco vivo fora de uma transação que termina em ROLLBACK (no ensaio) ou
    em qualquer forma (em produção);
  - qualquer escrita de identidade em produção: convidar, vincular, desativar, reativar, gerar link, banir, trocar e-mail,
    apagar conta, criar ou revogar senha, mudar `plataforma_admins`;
  - o texto de qualquer policy (md5 byte a byte nas 62); as funções de conjunto, `papel_na_empresa` e `e_plataforma`
    (aqui elas só são lidas);
  - a porta pública: `src/app/r/**`, `publico.ts`, `porta-*`, a sessão por senha, o `ViewerAutoRefresh`,
    `relatorio_publico_*`, `anon`;
  - empresa na URL (`?empresa=`, segmento ou subdomínio) nas rotas de `(app)`;
  - apagar um índice antigo sem a prova de consumidor; `CREATE INDEX` fora de migration;
  - Storage, as policies de `storage.objects`;
  - a decomposição dos componentes gigantes; a reescrita da ajuda;
  - derrubar `profiles.papel`/`profiles.ativo` (backlog);
  - `update`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F69B, a trava da F63,
    R-ACC-95, ou pôr exceção nominal sem motivo e sem contagem;
  - `.github/workflows/**` e a proteção da `main`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows, a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F70.md` tem: os 19 fatos remedidos e a confirmação da F69B fechada; as tabelas-verdade da empresa no app,
   das rotas, das listas e dos índices, e das travas, sem linha sem destino; as vinte decisões; a ordem das migrations e a
   de rollback. Ele é anterior ao primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com a visão da empresa conta a conta, os planos das
   listas e o tempo por rota (com a régua escrita antes). Só números, nomes e textos de esquema, planos, configurações e
   hashes.
4. As migrations começam na `0231` (ou na que a F69B deixar), todas ADITIVAS, com cabeçalho de classe validado, rollback no
   rodapé e `db:lock` no mesmo commit. As recriações estão em `RECRIACOES_AUTORIZADAS` com motivo. Nenhuma policy mudou de
   texto; não há `cascade`, DDL dinâmica, backfill nem linha apagada.
5. **O contexto**: a função existe nos dois bancos com a ACL exata; devolve só empresas alcançáveis; o id fora do conjunto
   cai na primeira; a ordem da primeira é determinística e escrita; no CI, o forjado, a conta compartilhada, a membership
   desativada e a plataforma passam; em produção, o forjado cai na WAP para toda conta.
6. **O cookie**: só a Server Action o grava, e só depois da confirmação do banco; nenhum código decide autorização pelo
   valor dele; formato inválido equivale a ausente; os atributos (`httpOnly`, `secure`, `sameSite`, `path`, validade) estão
   escritos e testados.
7. **A empresa da sessão**: zero `empresaDaOperacao()` e zero literal da WAP no app fora da lista permanente; a catraca da
   sessão conta cada uso por arquivo; as escritas sem filial (item, kit, colaborador, tipo, senha, motivo, a gestão de
   contas, a Zona destrutiva, a mesa) recebem a empresa escolhida, e o banco confere.
8. **Sem mistura**: com duas empresas fictícias, o Consolidado, `listarFiliais`, `filiaisDoConsolidado`, todo "todas",
   `recorteDe()`, o tempo real, `urlBackup`, `listarFiliaisAdmin` e o `/dev` mostram só a empresa escolhida (mesa e CI);
   `confinamento-viewer.test.ts` e `use-filtros-tabela.test.ts` verdes; as travas da ficha verdes, com a sabotagem que
   prova que acusam.
9. **O seletor**: aparece só com duas ou mais empresas; a troca muda o que a tela mostra e nada do que autoriza (o cargo
   de cada empresa é o do banco); acessível por teclado e leitor de tela (`medir-acessibilidade.mjs`); fotos fictícias com
   uma e com duas empresas, nos dois temas.
10. **O registro de outra empresa** (07/12-2): toda rota da tabela-verdade das rotas mostra o aviso com "Abrir na <nome>"
    e nenhum dado do registro (nem no HTML, nem no payload do RSC); a empresa não alcançável dá 404; provado por teste.
11. **Os índices** (07/12-3): os cinco nos dois bancos; no ensaio, com fixture de duas empresas numa transação desfeita,
    cada lista com a igualdade sai com Index Scan e sem Sort; em produção, nenhum plano piorou; nenhum índice antigo caiu
    sem a prova de consumidor; a trava da F63 com a emenda F70 contada.
12. **`v_estoque_atual`** com `empresa_id`, os grants iguais, `listarFiliaisAdmin` por empresa.
13. **Nada mudou para quem opera a WAP**: o contexto conta a conta com divergência 0 (toda conta viva na WAP, uma
    alcançável, o cargo de antes); o texto das 62 policies e as funções fora da fase byte a byte; o smoke com 0 falha e sem
    o seletor em nenhuma tela; o conferidor com 0 recusadas; as 13 checagens nos números travados; o tempo por rota dentro
    da régua.
14. Os advisors de segurança não ganharam nada que não esteja declarado. A paridade ensaio × produção do catálogo fecha.
15. O rollback está em `supabase/rollback/F70-desfaz.sql`, ensaiado no Postgres do CI até o catálogo de antes da `0231`, com
    a ordem (revert do app primeiro) escrita; os rollbacks F62 a F69B medidos com a F70 no lugar.
16. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no número
    exato (o da F69B → N), com o porquê datado, e a quarentena abaixo de ⅓.
17. `database.ts` mudou SÓ no que esta fase mudou (a função, a coluna da view), e `db:types:diff` está verde.
18. Os documentos estão feitos: a ficha F70 reescrita em três, as fichas F70B e F70C, as notas F71/F72/F73, a MATRIZ (F70), o
    `ADR-002` §24, a `ARQUITETURA.md`, o `RUNBOOK-BANCO.md` (Anexo F70), os aninhados, a linha do mapa da raiz, os índices e a
    ata.
19. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**`, o resto do `CLAUDE.md` da raiz, a porta pública, as
    identidades em produção e o texto das policies. Nenhum número de linha de base subiu.
20. `package.json` em `1.80.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.80.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
21. As sabotagens A a J estão com saída real em `docs/f70-evidencias/`.
22. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash de senha, token, texto de linha, a `amostra` das
    checagens) em migration, teste, roteiro, prévia, foto, evidência ou log. Da produção, só números, nomes de esquema,
    textos de esquema, planos e hashes. Ninguém abriu o `.env.local`.
23. `docs/RELATORIO-F70.md` segue o padrão F45 a F69B, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, mais de 9.500 casos; na F69B, suíte, lint, typecheck,
build e contraste levaram juntos cerca de 8 min) e `npm run build` rodam uma vez, antes de congelar o SHA, e de novo só se o
código mudar depois disso. Tudo o que é SQL (roteiros, injetor, `db:types:diff`)
passa pelo `banco-sem-docker` do PR, e cada push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a
causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada
disto:
- confiar no cookie em algum ramo "para o teste passar", ou devolver o `p_empresa` pedido sem conferir;
- manter `empresaDaOperacao()` como apelido da sessão para a catraca não reclamar;
- trocar detecção por `skip`; afrouxar a trava da F63, um catálogo, o classificador, a guarda de topo, R-ACC-95 ou a
  doutrina do predicado;
- subir a linha de base;
- mudar uma asserção existente sem a declaração no relatório (as que contam com a legada fixa mudam de forma: declare
  cada arquivo);
- aceitar uma divergência "pequena" no contexto conta a conta, ou um Sort "barato" no plano do ensaio.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva limpa libera o apply de
produção. Produção com o catálogo, o contexto conta a conta, o forjado, o smoke e o conferidor limpos libera o merge. O
deploy com o smoke limpo e o tempo por rota na régua libera a Parte B. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f70-evidencias/`:
- **Sabotagem A, o cookie que autoriza.** A função devolvendo o `p_empresa` pedido sem conferir o conjunto: o forjado de
  `isolamento_tenant.sql` acusa.
- **Sabotagem B, a primeira que muda.** A "primeira" sem ordem determinística: o roteiro do contexto acusa.
- **Sabotagem C, a plataforma presa a uma empresa.** A função sem o ramo da plataforma: o roteiro acusa (a plataforma não
  escolhe B).
- **Sabotagem D, o Consolidado que soma.** `filiaisDoConsolidado` (ou `listarFiliais`) sem a empresa: a trava "sem
  mistura" e o teste de mesa com duas empresas acusam.
- **Sabotagem E, o recorte universal de volta.** `recorteDe()` devolvendo `RECORTE_UNIVERSAL`: a trava e
  `recorte.test.ts` acusam.
- **Sabotagem F, a legada de volta.** Um `empresaDaOperacao()` ou o literal da WAP num arquivo do app: a catraca da sessão
  acusa.
- **Sabotagem G, o registro que vaza.** Uma rota de detalhe renderizando o registro de outra empresa sem o aviso: o teste
  da rota acusa, pelo HTML e pelo payload.
- **Sabotagem H, a igualdade fora do caminho.** Um `.eq('empresa_id', x)` cru numa lista, fora do helper: a trava da F63
  emendada acusa.
- **Sabotagem I, o índice que não serve.** Um dos índices com a ordem de colunas trocada (ou a lista sem a igualdade): o
  roteiro dos planos acusa o Sort.
- **Sabotagem J, o rollback.** `F70-desfaz.sql` devolve o catálogo à impressão de antes da `0231`. Os rollbacks F62 a
  F69B, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon`; o universo de `definer_sem_tenant`;
  - policies (o texto das 62 igual); índices por tabela;
  - advisors por nível e nome;
  - o contexto conta a conta (divergência 0) no ensaio e em produção; o forjado;
  - os planos das cinco listas (ensaio com fixture, produção);
  - o tempo por rota, antes e depois;
  - as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F70 no §7 do plano, menos as divergências que esta ordem declara;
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
- **07/12-1, a divisão**: F70 = a empresa da sessão (esta); F70B = a cara da empresa; F70C = a governança na tela.
- **07/12-2, o registro de outra empresa**: avisa ("Este registro é da <B>") e oferece trocar ("Abrir na <B>"); nada do
  registro aparece antes; empresa não alcançável = 404.
- **07/12-3, os índices de lista**: entram nesta fase, medidos; o antigo só cai sem consumidor.
- **Herdadas, aplicadas aqui**: 01/12-4, 01/12-5 e 01/12-6 (a F69B); 01/12-1 a 01/12-3 (a F69); 13/11-1, 13/11-2 e
  13/11-3; as decisões 6 e 7 do plano; F50; F57; F67 (a trilha com a empresa ALVO; a empresa da filial onde a operação tem
  filial); a decisão 12 da F67B; F61; 16/11-4.

**As vinte decisões que esta fase precisa tomar por escrito:**
1. **A forma da função do contexto.** O nome, a assinatura (a proposta: recebe a empresa pedida, ou nulo, e devolve uma
   linha por empresa alcançável com `id`, `slug`, `nome`, o cargo nela e a marca de qual vale), `security definer` ou não
   (`empresas` é deny-all, fato 4: escreva como a função lê o nome sem abrir a tabela), `STABLE`, a ACL (só
   `authenticated`). Meça o custo com `medir-rls.mjs` ou EXPLAIN, para o membro comum e para a plataforma, e escreva a
   régua antes de medir.
2. **A primeira empresa.** A ordem determinística (a proposta: `empresas.created_at`, depois `id`, o que põe a WAP
   primeiro para todo mundo hoje). O que acontece sem nenhuma empresa alcançável (a proposta: o app trata como hoje trata
   a sessão sem perfil ativo; escreva a tela) e com a membership desativada na escolhida (cai na primeira ativa).
3. **O cookie.** O nome, o conteúdo (só o uuid), os atributos (`httpOnly`, `secure`, `sameSite=lax`, `path=/`, a
   validade), quem grava (só a action), quem lê (só `contexto.ts`). Formato inválido = ausente. O que acontece no logout e
   na troca de conta no mesmo navegador (a proposta: o banco já recusa uma empresa que a conta nova não alcança; limpar no
   logout é cortesia, decida). O cookie nunca entra em `proxy.ts` para decidir rota.
4. **O que o contexto carrega.** A empresa escolhida, as alcançáveis, o cargo e, se a medição mostrar que vale, as
   unidades da empresa escolhida e o escopo de escrita, para o `getOperador` fazer uma leitura em vez de várias. Conte as
   leituras por request antes e depois.
5. **A empresa da sessão no lugar da operação.** O que acontece com `empresaDaOperacao()` (a proposta: some; o literal
   `EMPRESA_LEGADA_ID` fica só como espelho testado de `empresa_legada()` e na porta), o nome da função nova (assíncrona,
   lendo o contexto), os 66 usos, e a catraca da sessão. Onde a operação tem filial, a empresa continua sendo a DA FILIAL
   (`empresaDaFilial`); a empresa da sessão é para o que não tem filial. A trilha continua com a empresa ALVO.
6. **O recorte.** `recorteDe()` restrito às unidades da empresa escolhida; o que `alcancaSemUnidade` significa agora (as
   linhas sem unidade da empresa escolhida, como o consolidado dos relatórios gerados: prove pela coluna `empresa_id`
   delas); os 18 chamadores; `listarFiliais` e os ~33 chamadores; `filiaisDoConsolidado`; todo "todas". O que muda para a
   plataforma (só a empresa escolhida) e o que não muda para o membro de uma empresa (o mesmo conjunto de hoje).
7. **O seletor e a troca.** Onde aparece (header no desktop, menu no celular), quando (duas ou mais alcançáveis), o
   rótulo, o que a troca faz com a rota atual (a proposta: rota com id ou slug de filial volta para a lista da área; as
   outras ficam), o refresh, o foco depois da troca, o anúncio para leitor de tela.
8. **O registro de outra empresa** (07/12-2). Onde se aplica (a tabela-verdade das rotas); como saber de que empresa é o
   registro sem abrir mão da trava da F63 (a proposta: a consulta de detalhe com a igualdade volta vazia; só então uma
   leitura nomeada, exceção contada, pergunta a empresa da linha, e o nome sai das empresas alcançáveis do contexto); o que
   acontece com `/relatorios/[filial]` quando o slug existe em mais de uma empresa alcançável; o que o botão faz (a troca e
   a volta à mesma URL).
9. **Os índices** (07/12-3). A forma de cada um, conferida contra as consultas reais (os cinco da F66 são o ponto de
   partida, não o fim); `CREATE INDEX` ou `CONCURRENTLY` (o segundo não roda dentro de transação; com os volumes do fato
   14 o lock é curto, mas escreva a escolha e o `lock_timeout`); um por migration ou juntos; a régua (ensaio com fixture:
   Index Scan sem Sort; produção: não piorou); o custo de escrita; os antigos ficam salvo prova.
10. **A igualdade nas listas.** O helper único; quais consultas o usam (as listas ordenadas e paginadas das cinco tabelas;
    as outras leituras ficam com o recorte por unidade); o que NÃO o usa (as `rel_*`, as `security definer`, a porta); a
    emenda F70 na trava da F63 com o número exato de usos.
11. **`v_estoque_atual`.** A forma (a coluna no fim; o modo de segurança e os grants de hoje); como o rollback a devolve
    (um `create or replace` não tira coluna); `listarFiliaisAdmin` por `empresa_id`.
12. **O tempo real e o backup.** As três assinaturas pela empresa da sessão (a segurança continua sendo a RLS de SELECT de
    cada assinante); a fechadura de `urlBackup` com corpo: o log é da empresa escolhida.
13. **O `/dev`.** `getDiagnostico` pela empresa escolhida, com o nome dela no painel (a proposta); o resumo de integridade
    e o ledger continuam do sistema.
14. **`Permissoes` e `podeLer`.** `empresaId` no tipo; `podeLer(p)` = há empresa escolhida e cargo nela; a paleta
    continua consumindo; o que nenhum componente pode fazer (derivar autorização de lista por prop: a trava da F50).
15. **A prova de duas empresas e a de "nada muda".** No CI: fixtures A e B (o forjado, a conta compartilhada, a
    plataforma). Na mesa: os testes de componente e de rota com duas empresas. Nas fotos: a prévia fictícia. No ensaio: a
    segunda empresa só dentro de transação com ROLLBACK, conferida depois pelas contagens. Em produção: o contexto conta a
    conta e o forjado sem segunda empresa. Escreva o que cada camada prova e o que nenhuma prova.
16. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: a função
    aceitando o `p_empresa` fora do conjunto; a função sem o ramo da plataforma; a primeira sem ordem; o índice com a ordem
    trocada. Teto novo exato, ou a ata diz por que não entrou.
17. **O rollback e a ordem.** `F70-desfaz.sql` idempotente; o revert do app e o deploy ANTES dele; os rollbacks
    anteriores medidos com a F70 no lugar.
18. **O mapa da raiz.** A ficha entrega `src/lib/empresa/`, um diretório de topo novo, e o `CLAUDE.md` da raiz manda parar
    quando o mapa não bate (fato 17). A proposta: criar o diretório e acrescentar só a palavra `empresa/` à linha do mapa
    da raiz, registrado na ata; o resto do arquivo é da F71. A alternativa, se você medir que é melhor: pôr o módulo num
    diretório que já existe e não tocar a raiz. Escreva qual e por quê.
19. **A ficha F70** reescrita em três, com as notas para F70B, F70C, F71, F72 e F73.
20. **A versão e o texto do registry**: o que muda para quem alcança mais de uma empresa e o que não muda para a WAP, em
    linguagem de operador.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A F69B não fechou** (a `0230` não está nos dois bancos, o PR de documentação da F69B não foi mergeado, a tag `v1.79.0`
  não existe, ou há trabalho da F69B sem commit na árvore). Não comece a Frente C. Entregue só o `PLAN-F70.md` com o
  censo, e ponha no topo do relatório o que falta da F69B. Não feche a F69B você mesmo: ela tem sessão e relatório
  próprios.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não leia o Gerenciador de
  Credenciais, não abra o `.env.local`. Se o ensaio falhar: nada vai a produção sem ele. Entregue tudo o que não depende de
  banco vivo, com o PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o
  rollback.
- **O contexto conta a conta diverge** em alguma conta, ou **o forjado passa** em algum banco: é bloqueio. Ache a causa,
  corrija em migration NOVA e refaça. Em produção, o rollback vem antes do diagnóstico.
- **O tempo por rota passa da régua** depois do deploy: o contexto custou mais do que o escrito. Reverta o deploy se a
  diferença for de experiência (a régua diz o limite), registre a medição e corrija por PR novo. Não suba a régua.
- **A transação de fixture no ensaio não desfez** (as contagens de `empresas`, `filiais` ou `membros` mudaram depois): pare
  as provas no ensaio, apague só o que a fixture criou, pela mesma chave fictícia, registre o incidente no topo do
  relatório e refaça a prova com o ROLLBACK conferido.
- **Os números das checagens mudaram** depois da linha travada: se foi a fase, rollback e bloqueio no topo; se não foi (o
  dado de produção andou sozinho), registre os números (só número), não conserte nada, e declare em "o que este relatório
  NÃO prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F70-desfaz.sql` que o CI ensaiou. Esta é uma das exceções ao "`execute_sql` só leitura"; as outras são
  as transações de prova (as claims de uma conta, a fixture do ensaio), que terminam sempre em ROLLBACK. Se o app novo já
  estiver no ar, o revert do PR de código e o deploy vêm ANTES. Se o classificador barrar o rollback, não reformule: o
  comando exato vai no topo do relatório.
- **O lock não veio** (`lock_timeout`): registre e tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout
  nem mate sessões. Depois da terceira, pare o apply daquele banco: PR aberto sem merge, com o comando no topo do relatório.
- **Advisor de segurança novo** depois do apply, não declarado: se cita objeto desta fase, escalada do runbook e rollback
  antes do diagnóstico. Se não cita, é lint novo da Supabase sem relação com a fase: registre e siga.
- **O smoke ou o conferidor recusam** depois de um apply de produção ou do deploy: rollback daquele estado (revert +
  deploy primeiro, se o app novo estiver no ar), PR sem merge ou correção por PR novo, e a causa no topo do relatório. Não
  tente consertar na mesma run.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, uma transação de prova com claims, a
  fixture do ensaio, merge, push de tag, disparo de workflow, rollback): registre, não repita, não reformule, siga no que
  não depende dela e ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt acrescenta à ficha: as decisões 07/12-1, 07/12-2 e 07/12-3; o aviso de outra empresa; a régua do tempo por
rota; a fixture de duas empresas no ensaio dentro de transação desfeita; a linha do mapa da raiz.

# Git e segurança
- **Branch** `f70-empresa-da-sessao`, a partir da `main` com a F69B fechada, com commits pequenos e frequentes: o git é o
  jeito de desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no padrão
  conventional (`docs(f70): …`, `test(f70): …`, `feat(f70): …`, `refactor(f70): …`, `fix(f70): …`, `chore(f70): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F70-empresa-da-sessao-ultracode.md`) num commit de
  documentação. O `PLAN-F70.md` vem antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. as migrations, um commit por migration, com `db:lock`;
  3. os roteiros, os catálogos, o rollback;
  4. o contexto, o cookie e a action;
  5. a empresa da sessão no app (a catraca, os 66 usos, o cargo), em lotes por área;
  6. o recorte, os leitores de filiais, o tempo real, o backup, a view, o `/dev`;
  7. o seletor, o aviso de outra empresa, as listas com a igualdade, as prévias e as fotos;
  8. o injetor;
  9. os documentos;
  10. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge só acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations estão aplicadas nos dois bancos, com as provas, o contexto conta a conta e o forjado;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A evidência pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  backfill de negócio;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, qualquer escrita fora dos applies, das transações de
  prova que terminam em ROLLBACK e do rollback autorizado; no ENSAIO, qualquer escrita fora dos applies e da transação de
  fixture desfeita; qualquer escrita de identidade; imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio,
  rótulo de senha, hash, token, senha, a `amostra` das checagens ou texto de linha (nem em log, nem em evidência, nem na
  resposta);
- **no Auth:** chamar a API administrativa do Supabase Auth contra produção ou contra o ensaio;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot,
  subir número da linha de base, editar o `CLAUDE.md` da raiz além da linha do mapa (decisão 18).

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: mapear e ler código, os censos dos fatos 6, 8, 9, 13 e 14, buscar referências, resumir logs do CI;
- **sonnet**: trocar os usos da empresa por lote de arquivos depois que a API do contexto estiver fixada, escrever testes e
  roteiros a partir de um desenho já escrito, a prévia e as fotos, a documentação (ficha, MATRIZ, ADR, RUNBOOK) depois do
  código congelado;
- **opus**: a revisão adversarial final e o cético.

O desenho da função do contexto, `contexto.ts`, o cookie, a action e o recorte ficam com você, sequenciais: eles se cruzam.
A troca dos 66 usos pode ir em paralelo, com conjuntos DISJUNTOS de arquivos, só depois que a API do contexto estiver
escrita no `PLAN-F70.md`. O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, planos, configurações, textos de esquema e hashes (nunca valores de linha, nunca
  e-mail, nunca a `amostra` das checagens, nunca o texto de um log de erro), e que não chama a API administrativa do Auth
  nem escreve em banco vivo;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que ele tocou,
  `npm run typecheck`, `npm run lint`). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não
  conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **a empresa no app** (fatos 6, 7 e 10): a catraca, o cargo, as permissões, a paleta;
- (b) **o recorte e os leitores** (fatos 8, 9, 11 e 12): `recorteDe()`, as filiais, o Consolidado, o tempo real, o backup,
  a view;
- (c) **as rotas** (fato 13): cada rota e cada ponto que abre registro por id, slug ou parâmetro;
- (d) **as listas e os índices** (fato 14): as consultas reais, a ordem de cada uma, os consumidores dos índices antigos;
- (e) **a documentação oficial** (regra 6): `cookies()`, Server Actions e `cache()` no Next 16 e no React 19, o Realtime
  com `filter`, `CREATE INDEX` e os planos no PostgreSQL 17;
- (f) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F70.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F70.md` e os 23 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Algum caminho decide autorização pelo valor do cookie, ou devolve a empresa pedida sem o banco conferir?
- Sobrou leitor de filiais, "todas", soma ou lista que, com duas empresas, mistura as duas? Algum dos 18 chamadores de
  `recorteDe()` ficou sem o recorte?
- Alguma escrita sem filial ainda nasce na WAP, ou ganhou a empresa da sessão onde a operação TEM filial?
- Alguma rota mostra ou envia ao navegador dado de um registro de outra empresa antes da troca?
- O seletor aparece com uma empresa só? A troca muda algum cargo além do que o banco responde?
- Algum índice não serve a consulta real que deveria servir? Algum antigo saiu sem prova?
- A função do contexto é avaliada mais de uma vez por request?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência ou foto tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (o texto de policy, as funções de conjunto, a porta pública, workflows, a marca
  da F70B, a governança da F70C, o resto do `CLAUDE.md` da raiz)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F70.md`, em pt-BR, no padrão dos relatórios F45 a F69B, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se o MCP faltou);
- **o rollback**, sempre: o revert do PR de código + o deploy, e depois o bloco de `F70-desfaz.sql`;
- **a conferência dele**: entrar com a conta do dia a dia e usar o sistema como sempre (movimentações, relatórios, o
  Consolidado, `/itens`, `/dev`); conferir que nenhuma tela ganhou seletor (com uma empresa ele não aparece); abrir as
  fotos fictícias do seletor e do aviso de outra empresa;
- as pendências que continuam dele, das fases anteriores (o cadastro público; as senhas dos gestores;
  `VIEW_SESSION_SECRET`; as issues #103 e #84), sem repetir o passo a passo que já está nos relatórios da F68B e da F69;
- conferir `/api/saude` com `1.80.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa e as 13 checagens nos
  números travados;
- o `git diff v1.79.0 v1.80.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F70B**; o diagnóstico do #84 continua como entrega avulsa; o seed de duas
  empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada;
- as decisões do Johnny e as vinte decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade da empresa no app, das rotas, das listas e dos índices, e das travas;
- o contexto conta a conta e o forjado (ensaio e produção); os planos (ensaio com fixture, produção); o tempo por rota;
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 23 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa, o seletor
  invisível, os índices servindo, nada agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que uma segunda empresa real funciona (provado com fixtures no CI, na mesa, nas fotos e numa transação desfeita no
    ensaio);
  - que o Johnny usou o seletor de verdade (com uma empresa ele não aparece);
  - que os índices servem com o volume de dois clientes reais (medido com o volume de fixture);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F70B**: a marca por empresa, o título, o crédito, a cor e o contraste, a máscara de patrimônio, a UI da trava de termo,
  a decisão filial × unidade;
- **F70C**: os domínios e o convite, a leitura de `empresa_dominios`, "Tirar da empresa", as contas da plataforma, o
  "suporte do sistema" no histórico, a corrida do ban;
- **F71**: as frases da spec e do `CLAUDE.md` da raiz que esta fase deixou velhas;
- **F72**: o piso; **F73**: o piloto, a primeira empresa nova com admin próprio;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; o write-skew da trava do último admin;
  apagar admin inativo; o DML do `service_role` em `plataforma_admins`; o código morto do `'dev'` nas RPCs de conta;
  `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B;
  `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a paginação keyset; o WARN
  `multiple_permissive_policies` de `pendencias_item`; a retenção dos backups antigos; a fila da montagem pela porta.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`empresa`, `contexto`, `sessao`, `filial`, `recorte`); utilitários e infraestrutura em
  inglês, como o repositório já faz. Os nomes que o projeto fixou (`contextoDoApp`, `recorteDe`, `podeLer`, `Permissoes`,
  `empresaDaFilial`, `papel_na_empresa`, `empresas_do_membro`) ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build e npx tsc --noEmit limpos; docs/PLAN-F70.md existe com as tabelas-verdade da empresa no app, das rotas, das listas e dos indices, e das travas; package.json em 1.80.0; docs/RELATORIO-F70.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F70 reescrita em tres (F70, F70B, F70C) no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR da fase e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0231+ aplicadas no ensaio e em producao, a funcao do contexto nos dois bancos devolvendo so empresas alcancaveis, o parametro forjado caindo na primeira empresa no CI e em producao, zero empresaDaOperacao e zero literal da WAP no app fora da lista permanente, recorteDe restrito a empresa escolhida, o Consolidado e os leitores de filiais sem mistura com duas empresas ficticias, o aviso de registro de outra empresa com o botao de trocar e sem dado do registro, os cinco indices de lista nos dois bancos com Index Scan sem Sort no ensaio com fixture, v_estoque_atual com empresa_id, o contexto conta a conta com divergencia 0 em producao, o seletor invisivel com uma empresa, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha depois do deploy, o tempo por rota dentro da regua e a tag v1.80.0 publicada; (b) a F69B nao estava fechada: so o PLAN-F70.md, com o que falta da F69B no topo do docs/RELATORIO-F70.md; (c) o apply de producao nao aconteceu (classificador, lock ou divergencia): PR aberto sem merge, com o comando no topo do docs/RELATORIO-F70.md; (d) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F70.md; (e) o conta a conta, o forjado, uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F70.md; ou (f) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F70.md; ou pare apos 8 turnos
```

---

## Como executar

### Antes de tudo: feche a F69B

Hoje às 09:18 a F69B **ainda não tinha terminado**. O código está na `main` (PR #110) e a expansão está nos dois bancos,
mas faltam a simulação e a contração (`0230`), a Parte B, o PR de documentação (a branch `f69b-pos-deploy` está no GitHub
sem PR mergeado) e a tag `v1.79.0`. Produção ainda tem as suas 2 contas em `membros` (17 memberships).

A janela de 12 h depois do deploy de 04/12 já passou. Volte na sessão da F69B (ou abra uma sessão nova na pasta do projeto)
e peça para continuar a Frente G da F69B a partir do passo 9, a simulação da contração. Ela fecha com o PR de documentação
e a tag `v1.79.0`.

Só cole este prompt com a F69B fechada. Se colar antes, o agente só escreve o plano e para (desfecho b do `/goal`).

### Pré-voo (uma vez, ~20 minutos)

Esta fase toca os dois bancos uma vez, e só acrescenta: uma função nova (o contexto), cinco índices e uma coluna na view
`v_estoque_atual`. Nada é apagado, e nenhuma policy muda.

O efeito visível, depois do deploy: **nenhum, para quem usa só a WAP**. O seletor de empresa só aparece para quem alcança
duas empresas, e hoje só existe uma. Para você, como plataforma, também nada aparece enquanto a WAP for a única. O que
muda é por dentro: o app passa a ler a empresa da sessão em vez do literal da WAP, e o Consolidado e as listas de filiais
passam a pedir a empresa escolhida. Você vê o seletor e o aviso de outra empresa nas fotos fictícias que o agente gera.

Este arquivo já está salvo em `docs/prompts/F70-empresa-da-sessao-ultracode.md`, **sem commit**. O agente o commita na
branch da fase. O prompt cita os 19 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você colar o
bloco.

**1. Desligue o cadastro público** (pendência da F69, se ainda não fez). No painel da Supabase de cada projeto:
*Authentication › Sign In / Providers › User Signups* → desligar **"Allow new users to sign up"**.

**2. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**3. Não mexa em contas nem senhas durante a run.** O agente mede a empresa e o cargo de cada conta no começo e no fim. Use o
sistema normalmente, mas não convide, não desative, não troque cargo e não crie nem revogue senha.

**4. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A F69B fechada: a tag v1.79.0 publicada e a árvore limpa.
git tag --list v1.79.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F70-empresa-da-sessao-ultracode.md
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
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e o `medir.mjs` leem o `.env.local`,
   que não vai para a worktree, e o prompt proíbe o agente de copiá-lo. Rode no diretório principal e não mexa no
   repositório enquanto a run durar.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M). `bypassPermissions` numa máquina com credencial de
   produção está fora de questão.
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais
   nova). Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal
   active" e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na
   tomada e de tampa aberta. Com a tampa fechada, ele dorme do mesmo jeito.

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção, nas transações de prova com as claims
de uma conta, na fixture de duas empresas no ensaio, no merge na `main`, no push da tag e no disparo da Parte B. Se barrar,
o agente registra, segue no resto e põe o comando no topo do relatório.

**Custo.** A parte cara é a troca dos 66 usos da empresa (em lotes paralelos, sonnet), o contexto conta a conta nos dois
bancos e a prova dos índices com fixture. A revisão adversarial é uma rodada só, com um cético opus só para os achados
críticos e altos. Haiku faz os censos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f70
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F70.md` com as tabelas-verdade (a empresa no app, as rotas, as listas e os
   índices) e `docs/f70-evidencias/antes/` com a visão da empresa conta a conta (só contagens e cargos), os planos e o
   tempo por rota. **Se aparecer um nome, um e-mail ou um id ali, interrompa a sessão.**
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito (o forjado, o contexto, a catraca da sessão, o
   "sem mistura", os planos).
3. **O ensaio.** A fixture de duas empresas numa transação desfeita, com as contagens de `empresas`, `filiais` e `membros`
   iguais depois.
4. **Produção.** O contexto conta a conta com divergência 0, o forjado caindo na WAP, o smoke e o conferidor limpos.
5. **O deploy.** `/api/saude` em `1.80.0`, o smoke sem o seletor em nenhuma tela e o tempo por rota dentro da régua.

### Ao voltar

1. **Entre com a sua conta do dia a dia e use o sistema como sempre**: uma movimentação, o Consolidado, `/itens`, a área
   `/dev`. Nada deve ter mudado na tela. Se algo estiver errado, o caminho de volta está no topo do relatório (o revert do
   PR, o deploy e depois o `F70-desfaz.sql` pelo SQL do painel da Supabase).
2. Abra as fotos em `docs/f70-evidencias/`: o header com uma empresa (igual ao de hoje) e com duas, o seletor aberto e o
   aviso "Este registro é da …" com o botão de trocar.
3. `git diff v1.79.0 v1.80.0 --stat`. Devem aparecer:
   - `supabase/migrations/0231_*` em diante, `supabase/migrations.lock.json`, `supabase/rollback/F70-desfaz.sql`;
   - `supabase/tests/`: o roteiro do contexto, `isolamento_tenant.sql`, o roteiro dos planos, os catálogos,
     `f70_rollback.sql`;
   - `src/lib/empresa/`, `src/lib/auth/**`, `src/lib/queries/**`, `src/lib/actions/**`, `src/components/layout/**`, as
     páginas de `src/app/(app)/**`, `src/lib/types/database.ts`, as travas de mesa;
   - `scripts/design/previa-f70.tsx`, `scripts/smoke/` (a conferência de que o seletor não aparece),
     `scripts/db/mutacoes.mjs`, `registry.ts`, `package.json`, `CHANGELOG.md`,
     `docs/**`, e uma linha no `CLAUDE.md` da raiz (o mapa).

   **Não** devem aparecer:
   - migration antiga alterada; texto de policy mudado;
   - a porta pública (`src/app/r/**`, `publico.ts`); `.github/workflows/**`;
   - a marca, o título da página ou o crédito (são da F70B); a tela de usuários e de domínios (F70C);
   - `scripts/smoke/linha-de-base.json` com número que SUBIU; mudança de dependência no `package-lock.json`.
4. Rode você mesmo `npm run test` uma vez.
5. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o
   aprendizado e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje viraram as decisões 07/12-1, 07/12-2 e 07/12-3**: a F70 em três fases (esta é a empresa da
   sessão); o registro de outra empresa avisa e oferece trocar; os índices de lista entram nesta fase, medidos.
2. **A "primeira" empresa é a mais antiga** (pela data de criação). Hoje é a WAP para todo mundo, você inclusive. Quem
   alcança mais de uma empresa e nunca escolheu cai nela.
3. **A escolha fica num cookie por navegador**, não no seu perfil. Em outra máquina, você escolhe de novo. Ele só guarda
   qual empresa você quer ver; quem decide se vale é o banco.
4. **Nenhuma segunda empresa em banco vivo.** A prova de duas empresas é de fixture: no CI, na mesa, nas fotos e, no
   ensaio, só dentro de uma transação desfeita. O seed com duas empresas continua no backlog (16/11-4).
5. **O módulo novo fica em `src/lib/empresa/`**, como a ficha diz, e isso acrescenta uma palavra no mapa do `CLAUDE.md` da
   raiz (a regra do próprio arquivo manda o mapa bater). O resto da raiz fica para a F71. O agente pode escolher pôr o
   módulo numa pasta que já existe, se medir que é melhor, e registra.
6. **Os índices antigos ficam.** Os cinco novos entram ao lado; um antigo só sai com prova de que nada depende dele.
7. **O `/dev` passa a contar pela empresa escolhida**, com o nome dela no painel. O resumo de integridade continua do
   sistema inteiro.
8. **Trocar de empresa numa página de detalhe leva à lista da área** (um ativo da A não existe na B). Nas outras páginas, a
   tela fica onde está e recarrega com a outra empresa.
9. **Esta fase começa só com a F69B fechada** (a contração `0230`, a Parte B, o PR de documentação e a tag). Colado antes,
   o agente só escreve o plano.
10. **Os números do cabeçalho foram medidos hoje às 09:18 nos dois bancos pelo conector do claude.ai**, só contagens e
    catálogo, com a F69B ainda sem a contração. O agente remede tudo antes de agir.
