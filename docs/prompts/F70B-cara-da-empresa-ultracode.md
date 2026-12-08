# F70B — A cara da empresa

Ordem de serviço da fase **F70B** do `PLANO-MULTIEMPRESA.md` (§7). É a segunda das três em que a decisão 07/12-1 do Johnny
dividiu a ficha F70 original ("A camada de UI multiempresa"):
- **F70** (fechada em 07/12/2026, v1.80.0): a empresa da sessão. O app sabe qual empresa a pessoa está vendo, e tudo o que
  lê, lista, soma e grava sem filial parte dela;
- **F70B** (esta): a cara da empresa. A marca (sigla, nome, cor), o título da aba, o crédito, a máscara de patrimônio, o
  aviso de termo indisponível, as frases que falam da empresa e a decisão "filial" × "unidade";
- **F70C**: a governança na tela. Os domínios e o convite, "Tirar da empresa", as contas da plataforma, o "suporte do
  sistema" no histórico.

Hoje a empresa da sessão existe, mas a tela continua com a cara da WAP para todo mundo. O chip amarelo diz `WAP`, a aba diz
"Estoque TI WAP", o patrimônio só aceita 7 dígitos e o botão "Gerar termo" aparece para qualquer empresa, embora o banco
recuse o termo de quem não tem modelo próprio (fatos 5, 6, 10 e 12). Com a segunda empresa, o cliente dela veria a sigla, a
cor e as frases de outra empresa, e clicaria num botão que sempre falha. Esta fase põe a cara da empresa escolhida onde o
cliente a lê, com o banco como fonte de cada resposta.

Esta fase entrega:
- **a identidade por empresa**: a sigla (coluna nova), o nome e a cor da empresa escolhida no chip, no topo, no título e
  na descrição da aba; o nome do sistema e o crédito continuam do produto;
- **a cor na moldura** (decisão 08/12-1): a cor da empresa veste o chip, o topo e os destaques da marca, com o contraste
  garantido por construção, medido no hex final. Selos, âmbar de pendência, vermelho destrutivo e gráficos não mudam;
- **a máscara de patrimônio por empresa**: a quantidade de dígitos vem da linha da empresa (`patrimonio_digitos`), em toda
  validação, prévia, import e busca;
- **o termo na tela**: para empresa sem modelo próprio, o botão não aparece e o fluxo explica por quê. A fonte é a lista do
  banco (`0192`);
- **a porta pública com a cara da empresa do endereço**, e as frases da empresa (o censo da F61) resolvidas;
- **a função nova do contexto**, com a marca, a régua e o termo, a troca do app para ela e a remoção da antiga (a nota
  F70);
- **o que a F70 deixou para cá**: a trava 8 por consulta, as views de colaboradores por empresa, as exceções por arquivo
  da trava "sem mistura" e o gatilho do seletor no topo;
- **a ficha F70B reescrita** com o escopo real e as notas para a F70C, a F71 e a F73.

Três condições não se negociam:
- **Nada muda para quem opera a WAP.** Mesmos pixels (provado pela comparação da prévia antes × depois), mesmo título,
  mesmos textos (toda exceção vem declarada, uma a uma), mesma régua de 7 dígitos, termos saindo como sempre. A WAP passa
  pelo mesmo algoritmo que as outras empresas: nenhum ramo especial para ela.
- **A cor nunca derruba o contraste nem a língua funcional.** Todo par derivado passa a razão exigida, medido no hex que
  chega ao navegador. Nenhum token de selo, de pendência, de ação destrutiva ou de gráfico consome a cor da empresa. Nenhum
  valor do banco é interpolado cru no CSS.
- **Nenhuma segunda empresa em banco vivo.** A prova de duas empresas é de fixture: no CI, na mesa, nas fotos e, no
  ensaio, só dentro de uma transação que termina em ROLLBACK. Nenhuma escrita de identidade em produção. A marca não é
  autorização: trocar a sigla ou a cor não muda o acesso de ninguém.

**As decisões do Johnny.**

De 08/12/2026, na conversa que gerou esta ordem:
1. **(08/12-1) A cor por empresa entra, só na moldura.** O chip, o topo e os destaques da marca levam a cor da empresa, com
   contraste garantido por construção; selos, âmbar de pendência e vermelho destrutivo não mudam. A alternativa descartada:
   cortar a peça e manter o amarelo para todas.
2. **(08/12-2) "Filial" continua "filial" para todas as empresas.** A decisão fica registrada e nada muda na tela nem na
   ajuda. As alternativas descartadas: o rótulo por empresa só nas telas; trocar para "unidade" em tudo.
3. **(08/12-3) O crédito "Desenvolvido por vmatusita" aparece em todas as empresas.** É a assinatura do produto, igual para
   todo cliente. As alternativas descartadas: configurável por empresa; só na WAP.
4. **(08/12-4) As telas sem sessão mostram a marca da WAP até a F73.** Login, definir senha e confirmar e-mail continuam
   como hoje; a decisão volta na F73, com o cliente real. A porta `/r/<empresa>`, que sabe a empresa pelo endereço, mostra
   a marca dela. As alternativas descartadas: a marca neutra do produto; a última empresa do aparelho.

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(07/12-1)** a divisão em F70, F70B e F70C; **(07/12-2)** o registro de outra empresa avisa e oferece trocar (aqui só
  muda a cara do aviso, se mudar);
- **(13/11-1) "dev sou só eu"**, **(13/11-2) expandir e contrair, zero janela** (a função nova antes do deploy, a antiga
  sai depois) e **(13/11-3) o #84 travado** (as 13 checagens remedidas no começo e que não podem subir);
- **(01/12-4 a 01/12-6)** a F69B: a plataforma faz tudo em toda empresa, sem membership; o nome dela é legível por todo
  membro ativo;
- **a decisão 7 do plano**: termos adiados, com a recusa do banco (`0192`) como garantia; esta fase é a cortesia na tela;
- **a decisão 5 da F56**: a validação do FORMATO do patrimônio é monopólio do TypeScript; o banco só barra sanidade
  (`patrimonio-sql.test.ts`). A régua por empresa entra no TS, lida da linha da empresa (suposição 2 do guia);
- **a decisão iii da F61**: o nome do sistema numa fonte só, com uma grafia; as frases da empresa listadas (§5.2 do
  `PLAN-F61.md`), que agora são desta fase;
- **F70**: o contexto por request (`contextoDoApp()`, `cache()`), o cookie que só seleciona, a empresa da guarda nas
  actions, a empresa DA FILIAL onde a operação tem filial (`empresaDaFilial`), o termo com os rótulos da empresa da filial
  (ata (z)).

## Estado de partida: os 19 fatos medidos (08/12/2026, ~10:40)

1. **O estado.** `main` em `4bed206f` (o merge do PR #114, v1.80.1), árvore limpa, tags `v1.80.0` e `v1.80.1` publicadas.
   A F70 fechou em 07/12 (✅ na ficha, PR de documentação #113). Depois dela, a entrega avulsa v1.80.1 (08/12) mudou só a
   forma de `v_conflitos_filiais` (`0235`, `0236`) e os instrumentos (`signOut({ scope: 'local' })`,
   `scripts/perf/decompor-layout.mjs`); o app não mudou. A última migration é a `0236`: esta fase começa na **`0237`**.
   Versão **`1.81.0`**.
2. **A ficha.** No §7 do plano, "F70B — A cara da empresa" é curta: a marca (nome, sigla, cor), o título, o crédito; a cor e
   o contraste (`cor_acento`, só se houver cor por empresa); a máscara (`patrimonio_digitos`, lida da linha da empresa,
   nunca de parâmetro); a UI da trava de termo; a decisão filial × unidade; e a nota F70 (função nova, troca do app, remoção
   da antiga numa migration seguinte). O detalhe está na **ficha de origem da F70**, preservada logo abaixo (a derivação com
   busca binária e varredura do cubo sRGB; "a marca veste a moldura; a língua funcional não se mexe"; o custo medido da
   troca de rótulo; o texto do termo indisponível). O `RELATORIO-F70.md` §15 lista o backlog F70B, com 4 itens da própria
   F70 (fato 18).
3. **A linha da empresa** (`0152`). `empresas` tem `slug`, `nome` (exibição, 1 a 80), `razao_social`, `cnpj`,
   **`patrimonio_digitos smallint not null default 7`** (CHECK 1 a 12), **`cor_acento text`** (CHECK `^#[0-9a-fA-F]{6}$`,
   anulável) e `config jsonb` (CHECK de objeto). A WAP: `slug 'wap'`, `nome 'WAP'`, `cor_acento '#eda100'`, 7 dígitos. **Não
   existe coluna de sigla.** A tabela é deny-all (RLS ligada, sem policy, `revoke` de `anon` e `authenticated`): só as
   funções do dono a leem.
4. **O contexto** (`0231`). `contexto_da_sessao(p_empresa)` devolve uma linha por empresa alcançável com `id`, `slug`,
   `nome`, `papel` e `escolhida`. A forma Zod (`LEITURA_CONTEXTO_DA_SESSAO`, `src/lib/queries/formas/auth.ts`) é
   `strictObject`, com as 5 colunas não nulas, e o comentário dela já diz: coluna nova no retorno é FUNÇÃO NOVA, nunca
   recriação (`create or replace` não muda o tipo de retorno de `returns table`, e a forma estrita derrubaria o app velho na
   janela entre a migration e o deploy). `contextoDoApp()` é chamado no `(app)/layout.tsx` (linhas 65 e 234).
5. **A identidade.** `src/lib/identidade/sistema.ts`, `identidadeDoSistema()`: pura (sem ambiente, sem banco; importável
   por Client Component e pela superfície do visualizador, `confinamento-viewer.test.ts`). Devolve `sigla 'WAP'`, `nome
   'Estoque TI'`, `nomeCompleto 'Estoque TI WAP'`, `descricao 'Controle de ativos de TI da WAP'` e o `credito` (`vmatusita`,
   o site). Consumidores fora de teste: `marca.tsx` (o chip e o rótulo padrão), `credito-autor.tsx`, o `metadata` ESTÁTICO de
   `src/app/layout.tsx` (`default`, `template`, `description`), `not-found.tsx`, os `metadata` de `(app)/ajuda/page.tsx` e
   `(app)/versoes/page.tsx` e o rodapé de `/versoes`, `auth/confirm`, `auth/definir-senha`, `login/page.tsx`,
   `casco-de-autenticacao.tsx`, `rodape-sidebar.tsx`, `viewer-header.tsx` e `relatorios/acesso-form.tsx` (a porta). Trava:
   `src/lib/identidade/sem-literais.test.ts`. Nenhum `generateMetadata` em `(app)/layout.tsx` nem em `src/app/r/**`.
6. **A cor.** `globals.css`: `--brand-amarelo: #eda100` e `--brand-amarelo-texto: #000000` (o texto repetido no `.dark`: o
   cromo não acompanha o tema; `scripts/contraste.mjs` mede pelo NOME, nos dois temas), `--color-brand-amarelo` no `@theme`,
   e **`--chart-2: var(--brand-amarelo)`** nos dois temas. Fora de teste e do `globals.css`, `brand-amarelo*` aparece em **37
   linhas de 23 arquivos**: o chip (`marca.tsx`); o topo (`app-header.tsx`: anel de foco e um indicador; `user-menu.tsx`:
   anel e fundo; `viewer-header.tsx` e `viewer-nav.tsx`: anel); a barra de progresso (`progresso-navegacao.tsx`); as bordas
   de aba e de item ativo (`admin-nav.tsx`, `filial-tabs.tsx`, `chips-ancora.tsx`); as bordas de hover da ajuda e de
   `/versoes`; o texto e a borda de `bloco-ajuda.tsx` e de `observacao-card.tsx`; o texto da lista de gerados (o app e a
   porta); os fundos de `gerar-relatorio-dialog.tsx` e `importar-wizard.tsx`; **quatro gráficos** (`barras-divergentes.tsx`,
   `grafico-mov-serie.tsx`, `corpo-relatorio.tsx`, `corpo-relatorio-v2.tsx`, por `--color-brand-amarelo`); e a regra de
   tinta (`src/lib/layout/regra-de-tinta.ts`).
7. **O contraste da WAP hoje** (contas à mão; remeça com o `contraste.mjs`): `#eda100` com texto `#000000` ≈ **9,7:1**;
   `#eda100` sobre o cromo `#111110` ≈ **8,7:1**; `#eda100` sobre `#ffffff` ≈ **2,2:1**. Ou seja: o chip e o destaque sobre o
   cromo escuro passam com folga; o amarelo usado como texto ou traço sobre superfície clara já não passa 4,5:1 nem 3:1 hoje.
   Um uso desses não pode virar moldura com régua de contraste sem mudar o pixel da WAP. Repare também que, para qualquer
   cor de fundo, o melhor entre texto preto e texto branco passa 4,5:1 (o pior caso fica perto de 4,6:1): o texto do chip
   sai por escolha, sem mexer na cor da empresa.
8. **A injeção.** Nenhuma `Content-Security-Policy` no repositório (busca em `src/` e `next.config.*` vazia). O Tailwind v4
   gera classe só de nome literal; os tokens passam por variável CSS. Os conteúdos de menu e diálogo do Radix vão para um
   portal no `<body>`: uma variável posta num `div` do layout não chega a eles.
9. **O termo no banco** (`0192`). `empresas_com_modelo_de_termo()` é um `uuid[]` literal `immutable`, só com a WAP, com
   `EXECUTE` para `authenticated` e `service_role`. O gatilho `termo_exige_modelo_da_empresa` (BEFORE INSERT em
   `termos_gerados`) recusa com 42501 e *"A emissão de termo ainda não está disponível para esta empresa."*. A frase está
   mapeada em `src/lib/actions/erros.ts:393` e `src/lib/supabase/erros-do-banco.ts:217`. Liberar uma empresa é migration nova
   junto com os modelos `.docx` dela (não um clique).
10. **O termo na tela.** Nenhum componente sabe se a empresa emite termo. Os pontos: `movimentacoes/gerar-termo-dialog.tsx`,
    `movimentacoes/nova/painel-sucesso.tsx` ("Gerar termo", "Gerar termo de devolução (N)", "Nenhum termo pendente neste
    lote"), `ativos/termos-da-ficha.tsx`, a fila de `/pendencias` (o tipo `termo`: `pendencias/fila-pendencias-tabela.tsx`,
    `src/lib/pendencias/rotulos.ts`, `filtro.ts`), a coluna "Termo" de `relatorios/tabela-saidas.tsx` e
    `layout/paleta-comandos.tsx`.
11. **A máscara.** `src/lib/patrimonio.ts`: `PREFIXO_PATRIMONIO_FONTE = '[A-Z]{2,4}'` e **`DIGITOS_PATRIMONIO = 7`**, de onde
    derivam `PATRIMONIO_CANONICAL_RE` e `FAIXA_RE`; `canonicalizarPatrimonio` ainda tem o **7 literal duas vezes** (o teto de
    significativos e o `padStart`); `src/lib/import/deparas.ts` monta `PATRIMONIO_EMBUTIDO_RE` com `{1,DIGITOS_PATRIMONIO}`.
    Os usos: os validators `compra.ts` e `devolucao-fornecedor.ts` (regex no nível do módulo), `ativo.ts`, `movimentacao.ts`;
    `queries/movimentacoes.ts` (a busca); o import (`deparas.ts`, `resolver-patrimonio.ts`, `index.ts`); e os Client
    Components `ativos/nova-compra-form.tsx` (a faixa), `ativos/rascunho-compra.ts`, `admin/importar/grupos-erros.tsx`,
    `admin/importar/ops-grupo.ts`, `relatorios/use-filtros-tabela.ts`. As mensagens ilustram com `WAP0006026` em mais de um
    lugar; `exemploFormatoPatrimonio(prefixo)` (F56) monta `<prefixo>0001234`. Os prefixos já são por empresa
    (`import_prefixos_patrimonio`, `0139`, com empresa desde a F64). `patrimonio.test.ts` tem 41 casos.
12. **O formato no banco** (F56, decisão 5). `patrimonio-sql.test.ts` prova que nenhum corpo SQL vigente reimplementa o
    formato: o Postgres só barra vazio ou mais de 60 caracteres. A ficha de origem fala em "RPC" e "CHECK de formato na
    coluna"; a decisão 5 diz o contrário. Esta ordem fica com a decisão 5 (suposição 2).
13. **Filial × unidade.** Em `src/lib/ajuda/`, 578 ocorrências de "filial/filiais", cobertas por 427 asserções `toContain`
    (a ficha de origem mediu 549 e 424 em setembro). Pela 08/12-2, nada disso muda.
14. **As frases da empresa** (o censo da F61, `PLAN-F61.md` §5.2; a F70 não tocou nenhuma): o placeholder `voce@wap.ind.br`
    no login; "É operador da WAP?" e "Não tem a senha? Peça à TI da WAP." em `relatorios/acesso-form.tsx` (a porta, que já
    recebe `empresaNome` por prop); "defasados / posse WAP" em `relatorios/kpi-tiles.tsx`; a legenda de reserva em
    `src/lib/relatorios/legendas.ts`; o placeholder `WAP-NB-1234` em `ativos/editar-ativo-dialog.tsx` e
    `movimentacoes/devolucao-fornecedor-form.tsx`; o fornecedor `WAP` em `ativos/nova-compra-form.tsx`; e o domínio de login
    (`dominios-email.ts`, F70C). Hoje, 40 arquivos de `src/` fora de teste (sem a ajuda, o `registry.ts` e o `database.ts`)
    contêm "WAP", a maioria em comentário ou nome interno. O censo que vale é por AST, só literal (a réplica da
    `sem-wapismo` que a F61 usou).
15. **A porta.** `/r/[empresa]`: a entrada (`relatorios/acesso/page.tsx`) pede `porta` a `relatorio_publico_dados` (a função
    `anon` da `0216`) e recebe a empresa `{ slug, nome }`; o layout `(sessao)` pede `sessao`. As formas são `strictObject`
    (`src/lib/supabase/publico.ts:76-81`). O `ViewerHeader` desenha a `Marca` com a sigla padrão (`WAP`) e o rótulo "Estoque
    TI · Relatórios". O conjunto de funções executáveis por `anon` em `public` é travado por catálogo: uma função `anon` nova
    reprova.
16. **O título.** `src/app/layout.tsx` exporta um `metadata` estático (`default`, `template '%s · Estoque TI WAP'`,
    `description`), e o comentário da F61 já anuncia o `generateMetadata` por request.
17. **Os instrumentos.** `npm run contraste` (`scripts/contraste.mjs`, Node puro: pares pelo nome no `globals.css`, nos dois
    temas, sai 1 se um par `exigir` reprova); `scripts/design/capturar.mjs` (recusa produção), `comparar-pixels-f61.mjs`
    (identidade de pixel), as prévias estáticas (`previa-f70.tsx` é o molde mais novo); `medir-acessibilidade.mjs` só mede
    `<details>` (ata F70 (ii): a F70 usou uma sonda CDP fora do repositório); `scripts/perf/medir.mjs` (depois da v1.80.1, o
    p50 das 15 rotas logadas ficou entre 355 e 676 ms, mediana 410 ms).
18. **O que a F70 deixou aqui** (`RELATORIO-F70.md` §15, ata F70 (u), (aa) e (ii)):
    - a trava 8 (`src/lib/empresa/leitor-direto.test.ts`) aprova por DECLARAÇÃO, não por consulta: um `daEmpresa` numa
      função isenta as outras leituras da mesma função (achado 9 da revisão);
    - `v_colaboradores_textos` e `v_colaboradores_consolidacao` agrupam por `nome_chave` sem empresa (categoria
      `VIEW_SEM_EMPRESA`, com `TETO_DAS_LACUNAS`); particionar é migration, e a regra 7c de `empresa_no_acervo.sql` proíbe
      `empresa_id` em view com uma das oito tabelas (a F70 resolveu as outras views com `filial_id`);
    - a lista de exceções da trava "sem mistura" (`sem-mistura.test.ts`) não é por arquivo;
    - o gatilho do seletor no topo tem 32 px a 1366 px (`h-8`); o do menu tem 40 px, a régua da casa.
19. **A linha de base.** No fecho da F70: 323 arquivos de teste e 9.976 casos (CI); a suíte rodou 5 vezes; o teto do
    injetor é 229. Na F69B, suíte, lint, typecheck, build e contraste levaram juntos cerca de 8 min. As pendências que
    continuam com o Johnny: o cadastro público, as senhas dos gestores no formato antigo, `VIEW_SESSION_SECRET` na Vercel e
    as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84, não por fase).

## As frentes, e por que nesta ordem

A: o censo e o "antes". Nada se decide sem a tabela-verdade de cada consumidor da identidade, de cada uso da cor, de cada
uso do patrimônio e de cada ponto do termo. B: as travas, vermelhas antes da correção. C: o banco, todo aditivo (a sigla, a
função nova do contexto, a marca da porta, as views de colaboradores), aplicado antes do deploy. D: o app, que passa a ler
a função nova. E: os roteiros, o rollback e o injetor. F: os documentos. G: o fechamento, com a contração (a função antiga
sai) só depois do deploy e do smoke, como a nota F70 manda.

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F70B do `docs/PLANO-MULTIEMPRESA.md` (§7), a segunda das três em que a decisão 07/12-1 do Johnny dividiu a
ficha F70: a cara da empresa. Ao terminar:
- `empresas` tem a sigla (coluna nova, com CHECK), e a WAP tem `WAP` nos dois bancos;
- existe uma função NOVA de contexto (o nome é seu) que devolve o que a `contexto_da_sessao` devolve hoje e mais a marca
  (sigla, nome, cor), a régua do patrimônio e se a empresa emite termo, este lido de `empresas_com_modelo_de_termo()`. O app
  lê só ela, uma vez por request, e a `contexto_da_sessao` sai depois do deploy;
- o chip, o rótulo da marca, o título e a descrição da aba são os da empresa escolhida em toda tela logada, e os da empresa
  do endereço na porta `/r/<empresa>`. As telas sem sessão continuam com a WAP (08/12-4). O nome do sistema ("Estoque TI")
  e o crédito são do produto, iguais para todas (08/12-3);
- a cor da empresa veste só a moldura (08/12-1), por tokens próprios, com cada par derivado passando a razão exigida no hex
  final, nos dois temas, provado por varredura do cubo sRGB. Selos, âmbar de pendência, vermelho destrutivo e gráficos não
  consomem a cor da empresa;
- toda validação, prévia, import e busca de patrimônio usa a régua da empresa (`patrimonio_digitos`), lida da linha da
  empresa e nunca da entrada do usuário. O formato continua monopólio do TypeScript (decisão 5 da F56);
- empresa sem modelo de termo não vê o botão de gerar termo, e onde o fluxo o pressupõe, lê *"A emissão de termo ainda não
  está disponível para esta empresa."*. Para a WAP, tudo igual;
- as frases da empresa do censo da F61 estão resolvidas (pela empresa, ou mantidas com motivo);
- "filial" continua "filial" (08/12-2), registrado na ata e na ficha;
- o que a F70 deixou aqui está feito: a trava 8 por consulta, as views de colaboradores por empresa, as exceções por
  arquivo da trava "sem mistura" e o gatilho do seletor decidido;
- provado: com empresas fictícias de cores e réguas diferentes (CI, mesa, fotos), cada uma tem a sua cara e nenhum par de
  cor reprova; com a WAP sozinha em produção, a prévia da WAP é pixel a pixel a de hoje, o contexto novo devolve conta a
  conta o mesmo que o antigo mais a marca da WAP, e nenhuma tela muda;
- a ficha F70B reescrita com o escopo real, as decisões e as notas.

Uma run, um PR de código, um PR de contração depois do deploy e um PR de documentação com a tag. Versão `1.81.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0, §1 (em especial a decisão 7, os termos), §3 e §4, com as 10 regras comuns (a 2, estado de repouso; a 4, trava antes
    da correção; a 5, no-op primeiro; a 8, migration nunca se edita; a 10, a ORDEM de rollback);
  - a ficha **F70B** no §7, a ficha **F70** fechada logo acima dela, e a **ficha de origem da F70** preservada embaixo, com
    as notas F66 a F69B. A ficha de origem é a fonte do detalhe (a derivação, a moldura, o termo, o custo do rótulo), exceto
    onde esta ordem declara divergência medida e onde as decisões 08/12-1 a 08/12-4 fecham o que ela deixou em aberto;
  - as fichas **F70C**, **F71**, **F72** e **F73**, para saber o que NÃO antecipar.
- `docs/prompts/F70B-cara-da-empresa-ultracode.md`: o cabeçalho, com os **19 fatos medidos** e as decisões do Johnny. Este
  prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md`, e os aninhados `src/components/layout/CLAUDE.md`, `src/components/relatorios/CLAUDE.md`,
  `src/components/ativos/CLAUDE.md`, `src/lib/termos/CLAUDE.md`, `src/lib/auth/CLAUDE.md`, `src/lib/colaboradores/CLAUDE.md`,
  `src/lib/pendencias/CLAUDE.md`, `src/lib/ajuda/CLAUDE.md` (para saber o que não tocar), `supabase/CLAUDE.md`,
  `scripts/db/CLAUDE.md` e `scripts/import/CLAUDE.md`. As regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- **Os moldes:**
  - a **F70** (`PLAN-F70.md` §10 e o relatório inteiro, a ata de 07/12: (u), (z), (aa), (ii)): o contexto, a forma estrita,
    a empresa da guarda, as travas 1 a 10, a prévia `previa-f70.tsx`, o conta a conta, o forjado;
  - a **F61** (`PLAN-F61.md` §5 e §6, `RELATORIO-F61.md` §8): a identidade numa fonte, o par de tokens da marca, o cromo
    escuro, o censo das frases da empresa, a comparação de pixels;
  - a **F40** e a **F19/F29** (o design system, `scripts/contraste.mjs`, as famílias de selo) e a **F44**
    (`medir-acessibilidade.mjs`);
  - a **F56** (a decisão 5: a régua de patrimônio numa fonte; `patrimonio-sql.test.ts`; `sem-wapismo.test.ts`;
    `import_prefixos_patrimonio`) e a **F67** (a decisão 11: a trava do termo, `0192`, `termo_bloqueado.sql`);
  - a **F68/F68B** (a porta: `relatorio_publico_dados`, `publico.ts`, `fronteira-viewer.test.ts`, o catálogo dos executáveis
    por `anon`) e a **F60/F67C/F68B** (expandir e contrair: a função nova antes, a antiga sai depois do deploy).

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F67 a F70), o `ADR-002` (§13 a §24), o
  `ADR-003`, a `docs/ARQUITETURA.md` (§4 e §10) e a `docs/MATRIZ-REGRAS.md` (até o R-ACC-198).
- O código, nesta ordem:
  - as migrations `0152` (`empresas`), `0192` (o termo), `0216` (a porta), `0231` (o contexto), `0112`, `0115` e `0144` (as
    views de colaboradores), `0233`/`0234` (o molde do `filial_id` em view);
  - `src/lib/identidade/`, `src/lib/empresa/` (todos), `src/lib/queries/formas/auth.ts`, `src/lib/supabase/{publico,
    erros-do-banco}.ts`, `src/lib/actions/erros.ts`, `src/lib/patrimonio.ts` e os testes, `src/lib/import/{deparas,
    resolver-patrimonio,index}.ts`, os validators do fato 11, `src/lib/queries/{movimentacoes,colaboradores}.ts`,
    `src/lib/relatorios/{porta-sessao,legendas}.ts`, `src/lib/layout/regra-de-tinta.ts`, `src/lib/pendencias/`;
  - `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/app/not-found.tsx`, `src/app/login/page.tsx`,
    `src/app/auth/**`, `src/app/r/[empresa]/**`, `src/app/(app)/{ajuda,versoes}/page.tsx`, `src/app/globals.css`;
  - os componentes dos fatos 5, 6, 10, 11 e 14, mais `layout/{app-header,seletor-empresa,casco-de-autenticacao}.tsx`;
  - os roteiros `supabase/tests/{isolamento_tenant,contexto_da_sessao,termo_bloqueado,empresa_no_acervo,catalogo_secdef,
    catalogo_policies,seguranca_catalogo,definer_sem_tenant,_asserts}.sql`, os da porta, `supabase/ci/bootstrap-*.sql`, os
    `f6*_rollback.sql` e `f70_rollback.sql`;
  - `scripts/contraste.mjs`, `scripts/design/{capturar,comparar-pixels-f61,medir-acessibilidade}.mjs`,
    `scripts/design/previa-f70.tsx`, `scripts/smoke/smoke-prod.mjs`, `scripts/formas/conferir.mts`,
    `scripts/perf/{medir,medir-rls,conta-a-conta}.mjs`, `scripts/db/{classificar-migration,mutacoes,run-mutation-tests,
    corpo-vigente,diff-tipos}.mjs` e `.github/workflows/{ci,saude}.yml` (só leitura).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 19 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a `main` está em `v1.80.1`, sem trabalho aberto da F70 nem da v1.80.1? Qual é a primeira migration e a versão;
- **fatos 5, 6 e 14**: o censo completo dos consumidores da identidade, dos usos da cor da marca e das frases da empresa,
  inclusive o que este cabeçalho não listou;
- **fato 7**: o contraste de cada uso da cor da marca contra a superfície em que ele de fato aparece, nos dois temas, com
  o `contraste.mjs` (ou a mesma fórmula), não com a conta à mão daqui;
- **fatos 10 e 11**: cada ponto que oferece ou pressupõe termo e cada uso de patrimônio, com de onde viria a régua;
- **as 13 checagens**, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos. O CI é a
  autoridade.
- `node scripts/perf/conta-a-conta.mjs` para o contexto novo conta a conta; `node scripts/perf/medir-rls.mjs` para o custo
  da função nova; `node scripts/perf/medir.mjs` para o tempo por rota, antes e depois do deploy.
- `node scripts/design/capturar.mjs`, `node scripts/design/comparar-pixels-f61.mjs` e `node
  scripts/design/medir-acessibilidade.mjs` sobre prévias estáticas com dados fictícios (nunca banco).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f70b-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs` e
  `generate_typescript_types`.
- A documentação oficial atual (regra 6), pelo Context7 ou on-line: `generateMetadata` em layout no Next 16 e a
  deduplicação com o `cache()` do React 19 dentro do mesmo request; `<style>` com `precedence`/`href` no React 19 (ou a
  alternativa que você escolher para pôr variável CSS no `<html>`); `@theme` e variáveis CSS no Tailwind v4; a fórmula de
  contraste e o critério 1.4.11 da WCAG 2.1; o OKLCH (as matrizes que o `contraste.mjs` já usa).

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F70B.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 19 fatos remedidos**, com cada divergência anotada, e a confirmação de que a `main` está em `v1.80.1` sem nada
  aberto.
- **A tabela-verdade da IDENTIDADE**: cada consumidor de `identidadeDoSistema()` e cada lugar que mostra sigla, nome, título
  ou descrição (fato 5), com: a rota tem sessão? de onde vem a empresa (a escolhida, o endereço da porta, nenhuma), o que
  mostra hoje e depois para a WAP, para a "Empresa Alfa" (fictícia) e sem sessão. Nenhuma linha sem destino.
- **A tabela-verdade da COR** (08/12-1): cada um dos usos do fato 6, com a superfície em que aparece (o cromo escuro, o
  fundo claro, o fundo escuro do tema, o próprio acento), o tipo (texto, traço ou indicador, preenchimento), a razão exigida
  (4,5:1 para texto; 3:1 para indicador e traço de componente; nenhuma para decoração pura, declarada), a razão da WAP hoje
  e a classe: **moldura** (passa a usar a cor da empresa), **língua funcional** (selo, pendência, destrutivo: não muda),
  **dado** (gráfico: não muda) ou **casa** (fica no amarelo da casa, com motivo). A regra que decide a classe vem escrita
  antes da tabela. Nenhum uso cuja razão a WAP já reprova hoje entra na moldura (fato 7): mudaria o pixel da WAP.
- **A tabela-verdade da MÁSCARA**: cada uso do fato 11, com quem chama (Server Component, Client Component, Server Action,
  import), de onde vem a régua depois (o contexto da escolhida, a empresa da guarda, a empresa da filial do import), e o
  texto de cada mensagem que ilustra o formato, antes e depois para a WAP.
- **A tabela-verdade do TERMO**: cada ponto do fato 10, com o que mostra hoje e depois para empresa com modelo e sem modelo,
  de onde vem a resposta (a função do banco, pelo contexto) e o que acontece com uma pendência de termo de empresa sem
  modelo.
- **A tabela-verdade das FRASES DA EMPRESA**: o censo por AST, só literal, de `src/**` fora de teste (a réplica da
  `sem-wapismo`, o molde da F61), com cada frase da empresa, a classe e o destino (pela empresa escolhida, pela empresa do
  endereço, mantida pela 08/12-4, F70C, nome interno), e o texto antes e depois para a WAP.
- **A tabela-verdade das TRAVAS** tocadas: `sem-literais.test.ts`, `patrimonio.test.ts`, `patrimonio-sql.test.ts`,
  `sem-wapismo.test.ts`, `leitor-direto.test.ts`, `sem-mistura.test.ts`, `nada-muda.test.ts`, `confinamento-viewer.test.ts`,
  `fronteira-viewer.test.ts`, a regra de tinta, a consistência de classes, a forma do contexto, os catálogos (`anon`,
  `secdef`, policies), o que cada uma exige hoje e depois, com a contagem.
- **O desenho**, com as decisões 1 a 22 de "Autonomia" tomadas por escrito.
- **A ordem das migrations e a de rollback** (o inverso do apply, com o revert do app ANTES do banco, e a função antiga
  recriada ANTES do revert do app, se a contração já tiver rodado), também no rodapé de cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f70b-evidencias/antes/`:
  - o md5 de `qual`/`with_check` das policies e do `prosrc` de todas as funções de `public`, com assinatura; o conjunto
    das executáveis por `anon`;
  - **o contexto conta a conta** (o molde da F70): para cada conta viva, com as claims dela numa transação com rollback, o
    que `contexto_da_sessao(null)` devolve (contagem de linhas, a escolhida é a WAP, o cargo). Só contagens e cargos, sem
    id. É a linha que a função nova tem de reproduzir;
  - as views de colaboradores: contagem de linhas e um hash do resultado ordenado, por view (nunca o conteúdo);
  - o tempo por rota (`medir.mjs`), com a régua escrita ANTES de medir;
  - as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados por nível e nome.

  Só contagem, nome de objeto de esquema, texto de esquema, plano, configuração e hash.
- **As fotos "antes"**, da prévia estática com dados fictícios (a WAP, nos dois temas, desktop e celular: o topo, o menu do
  usuário aberto, a barra de progresso, a ficha de um ativo com termos, o painel de sucesso da movimentação, a fila de
  pendências, o login, a porta), em `docs/f70b-evidencias/antes/fotos/`. São o gabarito da comparação de pixels.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f70b-evidencias/B-travas/`. Fica vermelha no PR
em rascunho e verde no commit seguinte (o molde das F64 a F70).
- **A identidade por empresa** (mesa): com a "Empresa Alfa" no contexto, o chip, o rótulo, o título e a descrição são da
  Alfa; com a WAP, os de hoje, byte a byte; nas telas sem sessão, os da WAP (08/12-4); na porta, os da empresa do
  endereço; o nome do sistema e o crédito iguais em todas (08/12-3). Hoje reprova.
- **A derivação da cor** (mesa): a varredura do cubo sRGB (um passo que cubra o cubo inteiro; escreva qual, e o tempo que
  a varredura leva), nos dois temas: todo par derivado passa a razão da tabela da cor, medido no hex final; o matiz da cor
  da empresa é preservado (tolerância escrita) sempre que a cor tem matiz; a WAP (`#eda100`) sai `#eda100` com texto
  `#000000`, pelo mesmo algoritmo; `cor_acento` nulo sai a cor padrão do produto. Hoje reprova (a função não existe).
- **A moldura e a língua funcional** (mesa): só os arquivos da classe moldura consomem os tokens da empresa, numa lista
  nominal e contada; nenhum token de selo, de pendência, de destrutivo ou de gráfico consome a cor da empresa. Hoje reprova.
- **A injeção** (mesa): o valor que chega ao CSS sai só da função de derivação, como hex normalizado; um `cor_acento` de
  fixture malformado (por exemplo, `red;}body{x:y`) não chega ao HTML; nenhuma classe montada em runtime. Hoje reprova.
- **A máscara** (mesa): com régua 6, a lista, a faixa, a compra, a edição, a devolução ao fornecedor, o import e a busca
  aceitam 6 dígitos e recusam 7; com régua 7, os 41 casos de `patrimonio.test.ts` passam sem mudar asserção; uma catraca
  conta cada chamada de patrimônio com a régua (nenhuma sem régua, nenhum 7 fixo fora da constante que espelha o default da
  coluna); a régua nunca vem de `FormData`, de `searchParams` nem de prop vinda do cliente para a Server Action. Hoje
  reprova.
- **O termo na tela** (mesa): com empresa sem modelo, nenhum botão de gerar termo é renderizado (o diálogo, o painel de
  sucesso, a ficha) e o texto explicativo aparece onde o fluxo o pressupõe; com a WAP, igual a hoje; nenhuma lista de
  empresas com termo em TypeScript (a fonte é o banco). Hoje reprova.
- **O banco** (roteiros):
  - a função nova do contexto: as mesmas linhas, cargos e escolhida que a `contexto_da_sessao` para as fixtures de hoje
    (membro de uma empresa, conta compartilhada, membership desativada, plataforma, sem empresa), mais a marca, a régua e o
    termo de cada empresa; **o parâmetro forjado** em `isolamento_tenant.sql` repetido para ela; `anon` e `service_role`
    recebem o que a ACL escrita diz. Hoje reprova;
  - a sigla: o CHECK recusa vazio, minúscula, acento e tamanho fora da faixa; a WAP tem `WAP`. Hoje reprova;
  - a porta: a marca da empresa do endereço, e nada para slug inexistente; o conjunto de executáveis por `anon` igual. Hoje
    reprova;
  - as views de colaboradores: com duas empresas de fixture, o mesmo nome nas duas vira dois grupos, um por empresa. Hoje
    reprova.
- **A trava 8 por consulta** (mesa): a leitura sem empresa ao lado de uma com empresa, na mesma função, reprova (o caso
  sintético do achado 9). Hoje passa, e é esse o defeito: o caso sintético nasce vermelho.
- **Os testes de componente**, vermelhos antes: o topo com a cor e a sigla da Alfa; o menu do usuário (que abre em portal)
  com a cor da Alfa; o painel de sucesso e a ficha sem o botão de termo para empresa sem modelo; o formulário de compra com
  a prévia de faixa em 6 dígitos.

### Frente C: o banco (migrations `0237`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK);
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para cada função ou view recriada, com motivo e migration.

Todas ADITIVAS, menos a contração, que é a última e só roda depois do deploy. Sem tocar texto de policy, sem `cascade`, sem
DDL dinâmica, sem backfill de negócio, sem apagar linha. A proposta, e a ordem final é sua, escrita:
1. **A sigla** (decisão 1): `empresas.sigla`, com o CHECK de formato e tamanho, e a WAP com `WAP` (a proposta: `add column
   … not null default 'WAP'` e `drop default` na mesma migration, para a próxima empresa ter de dizer a dela). Escreva por
   que isso não é backfill de negócio, ou escolha outro caminho que o classificador aceite.
2. **A função nova do contexto** (decisão 2): as cinco colunas de hoje, com a mesma semântica, mais a marca, a régua e o
   termo. `STABLE`, uma chamada por request, a ACL só de `authenticated`. Entra na porta única de RPC com a forma Zod
   estrita e no conferidor. O app velho não a chama: vai antes do deploy, sem janela.
3. **A marca na porta** (decisão 8): a porta passa a saber a sigla e a cor da empresa do endereço, sem função `anon` nova e
   sem mudar a forma das respostas `porta` e `sessao` que o app velho lê (a proposta: um pedido novo em
   `relatorio_publico_dados`, recriada com exceção nominal; o app velho nunca o faz).
4. **As views de colaboradores por empresa** (decisão 16): a partição respeitando a regra 7c, com o resultado da WAP igual
   ao de hoje (contagem e hash).
5. **A contração** (decisão 19): `drop function public.contexto_da_sessao(uuid)` (confira a assinatura), numa migration
   própria, aplicada só depois do deploy, do smoke e da prova de que nada a chama. Ela vai no PR de contração.

### Frente D: o app
- **O contexto novo** (decisão 2): `contextoDoApp()` passa a ler a função nova; o tipo ganha a marca, a régua e o termo de
  cada empresa alcançável; as guardas e as actions pegam a régua e o termo da empresa delas (a da guarda; a da filial no
  import) nas linhas do contexto, sem leitura nova. Conte as leituras por request antes e depois.
- **A identidade** (decisões 3, 4, 13 e 14): o que é do produto (o nome do sistema, o crédito) fica em
  `src/lib/identidade/sistema.ts`, puro; o que é da empresa (a sigla, o nome, a cor, o título, a descrição) sai do
  contexto, no servidor, e desce por prop (a `Marca` já recebe `sigla` e `label`). `identidadeDoSistema()` continua sendo o
  padrão da instância (a WAP) para as telas sem sessão (08/12-4) e para quem não pode importar o contexto. O título e a
  descrição viram `generateMetadata` no `(app)/layout.tsx` e no layout da porta; o `src/app/layout.tsx` continua com o
  padrão. O crédito continua em todas as empresas (08/12-3), e os comentários que diziam "a F70 liga o crédito à
  configuração da empresa" passam a dizer o que foi decidido.
- **A cor** (decisões 5, 6 e 7): os tokens da moldura (o nome é seu; a proposta: `--marca-acento`, `--marca-acento-texto` e
  o que a tabela pedir) com o padrão do produto no `globals.css` (os valores de hoje), mapeados no `@theme`, consumidos só
  pelos arquivos da classe moldura; o `--brand-amarelo` fica para o que é casa, dado e língua funcional. A derivação é uma
  função pura (`src/lib/empresa/` ou `src/lib/identidade/`; escreva onde e por quê), testada pela varredura. A injeção põe
  os valores derivados onde os portais também os herdam, sem pisca na troca de empresa, nos dois temas.
- **A porta** (decisões 8 e 9): o `ViewerHeader` e a entrada com a sigla, a cor e o nome da empresa do endereço; as frases
  "É operador da …?" e "Peça à TI da …" pela empresa do endereço.
- **As frases da empresa** (decisão 9): cada linha da tabela-verdade das frases resolvida. O placeholder de e-mail do login
  fica (08/12-4); o domínio é da F70C.
- **A máscara** (decisão 10): `src/lib/patrimonio.ts` com a régua como parâmetro obrigatório (as regex montadas a partir de
  um inteiro de 1 a 12 conferido antes); os validators viram fábricas (ou `superRefine` com a régua) chamados pela action com
  a régua da empresa dela; o import com a régua da empresa da filial; os Client Components com a régua por prop, vinda de um
  Server Component; as mensagens ilustram com o primeiro prefixo da empresa e a régua dela. Para a WAP, cada mensagem
  igual a hoje, ou declarada.
- **O termo na tela** (decisão 11): o termo da empresa vem do contexto (a coluna da função nova, lida da função do banco);
  cada ponto da tabela-verdade do termo segue a linha dele; o texto explicativo tem uma fonte só, testada contra o literal
  da `0192`.
- **"Filial" × "unidade"** (08/12-2, decisão 12): nada muda na tela nem na ajuda; a decisão vai para a ata e para a ficha.
- **O que a F70 deixou aqui** (decisões 15 a 18): a trava 8 por consulta, com as heranças nomeadas; as leituras das views
  de colaboradores pela empresa (a categoria `VIEW_SEM_EMPRESA` sai, `TETO_DAS_LACUNAS` a zero); as exceções da trava "sem
  mistura" por arquivo, contadas; o gatilho do seletor no topo.
- **As prévias e as fotos**: uma prévia estática nova (`scripts/design/previa-f70b.tsx`, no molde da `previa-f70.tsx`) com a
  WAP e três empresas fictícias de cor difícil: uma escura e saturada, uma clarinha e uma de luminância média (perto do ponto
  em que preto e branco empatam); uma delas com régua 6 e sem modelo de termo. As telas da Frente A, nos dois temas, no
  desktop e no celular. A WAP comparada pixel a pixel com as fotos "antes" (`comparar-pixels-f61.mjs` ou equivalente): a
  régua é zero pixel diferente, e qualquer diferença vem explicada e aceita por escrito, ou é defeito. A acessibilidade pela
  sonda que a F70 usou, ou pelo `medir-acessibilidade.mjs` onde ele alcança.
- A porta única de RPC, os mapas, as formas Zod, os tipos e as superfícies atualizados no mesmo commit de cada mudança.

### Frente E: os roteiros, o rollback e o injetor
- **Os roteiros**: o da função nova (cópia fiel dos casos de `contexto_da_sessao.sql`, mais a marca, a régua e o termo),
  `isolamento_tenant.sql` (o forjado na função nova), o da sigla, o da porta, o das views de colaboradores, `termo_bloqueado`
  (intocado, verde), `catalogo_secdef` (a função nova com a ACL), `catalogo_policies` (o texto de todas igual, byte a byte),
  `seguranca_catalogo` (o conjunto `anon` igual), `definer_sem_tenant` (a função nova no universo), `empresa_no_acervo`
  (a 7c verde com as views novas).
- **O rollback**: `supabase/rollback/F70B-desfaz.sql`, idempotente, ensaiado por `supabase/tests/f70b_rollback.sql` até a
  impressão do catálogo de antes da `0237`, com o irmão de mesa `rollback-f70b.test.ts`. Ele recria a `contexto_da_sessao`
  com o corpo exato da `0231` (se a contração já tiver rodado) ANTES de tudo, devolve a porta e as views às formas de antes,
  derruba a função nova e a coluna `sigla`. A ordem: recriar a antiga, o revert do PR de código e o deploy, e só então o
  resto. Os rollbacks F62 a F70 medidos no CI com a F70B no lugar.
- **O injetor** (decisão 20).

### Frente F: os documentos
- **A ficha F70B reescrita** no `PLANO-MULTIEMPRESA.md`: o escopo real, as decisões 08/12-1 a 08/12-4, os números medidos e
  as divergências (a máscara só no TS, contra a "RPC e CHECK" da ficha de origem; a sigla como coluna nova; a porta com a
  marca; o que a F70 deixou aqui), com ✅ e a versão no título depois do fecho. A linha da tabela de fases (§11).
- **As notas**: para a **F70C** (o que muda na tela de usuários e de domínios com a marca no topo, se algo mudar); para a
  **F71** (a spec e o `CLAUDE.md` da raiz: "filial" fica (08/12-2); a cara da empresa; o "Patrimônio no formato canônico
  (`WAP0004491`)" das convenções da raiz passa a depender da régua da empresa; só listadas); para a **F73** (as telas sem
  sessão com a marca da WAP, a revisitar com o cliente real (08/12-4); como uma empresa nova ganha sigla, cor e régua (por
  migration, enquanto não houver tela); liberar o termo de uma empresa = migration com os modelos dela).
- **MATRIZ**: a emenda F70B a partir do primeiro R-ACC livre. Ela fixa: a marca não é autorização; a cor só na moldura; o
  contraste por construção; a régua da linha da empresa, nunca da entrada; o termo pela lista do banco; as telas sem sessão
  com o padrão da instância.
- **ADR, ARQUITETURA e RUNBOOK**: o `ADR-002` ganha o §25 (a cara da empresa: por que a cor só veste a moldura; por que a
  régua fica no TS; por que as telas sem sessão ficam com a WAP até a F73; por que o crédito é do produto). A
  `ARQUITETURA.md` ganha a identidade por empresa no §4 e o mapa do §10 (quero mudar a cor → mexo em …). O `RUNBOOK-BANCO.md`
  ganha o **Anexo F70B** (a contração, o rollback com a ordem, e como mudar a sigla, a cor ou a régua de uma empresa por
  migration).
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/components/layout/CLAUDE.md`: a marca por prop e os tokens da
  moldura; `src/lib/termos/CLAUDE.md`: o termo na tela; `src/components/relatorios/CLAUDE.md`: o amarelo dos gráficos é
  dado, não marca; `src/lib/colaboradores/CLAUDE.md`: as views por empresa). O da raiz não se edita (F71).
- **A ajuda**: só se algum texto ficou falso. Pela 08/12-2, o vocabulário fica. Confira as asserções `toContain` antes de
  mexer.
- **Os índices** (`docs/README.md`, `docs/prompts/README.md`).
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (08/12-1 a 08/12-4 e as herdadas que esta fase aplica) e as
  vinte e duas da fase.

### Frente G: o fechamento, nesta ordem
1. `1.81.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código: `cobertura-changelog.test.ts`);
   entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE OPERADOR e o efeito real. Por
   exemplo:
   - cada empresa vê, no topo da tela e na aba do navegador, a sigla e a cor dela;
   - a página de relatórios aberta pela senha mostra a marca da empresa do endereço;
   - o número de patrimônio segue o formato de cada empresa;
   - quem trabalha numa empresa que ainda não emite termo vê o aviso no lugar do botão "Gerar termo";
   - para quem trabalha na WAP, as telas continuam as mesmas.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit do PR de código que toca `src/**`, `scripts/**` ou `supabase/**`, gravado
   no `PLAN-F70B.md`. Depois dele, nesse PR, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo, as migrations aditivas (não a contração):
   - logo antes: o "antes" refeito;
   - uma a uma. Depois de cada uma: o md5 da função = o do CI; a coluna, o pedido da porta e as views no catálogo; as
     policies e as funções fora da fase byte a byte; o conjunto `anon` igual;
   - **a prova viva**: a função nova conta a conta das contas do ensaio igual à linha do "antes", mais a marca da WAP
     (`WAP`, `#eda100`, 7, emite termo); o forjado; a porta com o slug da WAP e com um slug inexistente; as views de
     colaboradores com a contagem e o hash do "antes". E, numa transação que termina em ROLLBACK, uma segunda empresa de
     FIXTURE (empresa com outra sigla, outra cor e régua 6, uma filial, uma conta fictícia com membership nas duas) com as
     claims dela: a função nova devolve a marca e a régua de cada uma, e a escolha muda a marca. Confira depois que as
     contagens de `empresas`, `filiais` e `membros` não mudaram;
   - o `notify pgrst`; os advisors; as 13 checagens iguais; o conferidor com 0 recusadas.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as mesmas provas de catálogo, migration a migration. Depois
   da última aditiva:
   - a função nova conta a conta de TODAS as contas vivas (as 2 da plataforma inclusive), com as claims de cada uma numa
     transação com rollback: as mesmas linhas e o mesmo cargo do "antes", mais a marca da WAP. Divergência 0, só a contagem
     sai do banco;
   - o forjado em produção, sem segunda empresa: um uuid que não é empresa e o nulo caem na WAP, para cada conta;
   - a porta: o slug da WAP com a marca dela, o slug inexistente sem nada;
   - as views de colaboradores: contagem e hash iguais aos do "antes";
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - os advisors; as 13 checagens iguais; a paridade ensaio × produção do catálogo.

   Algo reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge, com o registro no topo do relatório.
7. Ata e `docs/RELATORIO-F70B.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes, logo
   depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.81.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha, e a prova de que nada mudou para a WAP por marcadores no HTML que o smoke
     passa a conferir nesta fase (a sigla `WAP` no chip, os valores dos tokens da moldura iguais aos de hoje, o título
     "… · Estoque TI WAP", o botão de termo presente onde estava), nunca por captura de tela;
   - o tempo por rota (`medir.mjs`) depois × antes, dentro da régua escrita na Frente A.
9. **A contração**, num PR próprio (`f70b-contracao`), a partir da `main` com o deploy no ar:
   - a prova de que nada chama a `contexto_da_sessao`: zero referência no código e nos tipos, e o contador de chamadas da
     função (se `pg_stat_user_functions` estiver ligado; senão, a evidência que você escrever) parado entre duas leituras
     separadas por uma janela de uso;
   - a migration de contração, o rollback dela no `F70B-desfaz.sql`, os tipos e os roteiros; o CI verde;
   - o apply no ensaio e depois em produção, com o catálogo conferido; o smoke e o conferidor de novo;
   - o merge, sem deploy de app (o código não muda).
10. **A Parte B** do `saude.yml` disparada à mão:
    - a deriva sem pendente;
    - as 13 checagens iguais aos números travados;
    - qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios").

    Nenhuma captura de tela de produção.
11. Um PR SÓ de documentação com a evidência pós-deploy, a contração e o fecho do relatório. A tag anotada `v1.81.0` vai no
    merge dele, o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F70C**: os domínios da empresa na tela e no Zod do convite, a leitura de `empresa_dominios`, "Tirar da empresa", a
    lista das contas da plataforma, o "suporte do sistema" no histórico, a corrida do ban entre duas empresas;
  - **F71**: o `CLAUDE.md` da raiz, a `ESPECIFICACAO.md`, a reescrita da ajuda, o escopo de `/versoes`; **F72**: o piso;
    **F73**: o piloto, a segunda empresa real, o seed com duas empresas (16/11-4), a marca das telas sem sessão (08/12-4).
- **O que esta ordem acrescenta:**
  - trocar "filial" por "unidade" em qualquer texto (08/12-2);
  - uma tela de configurar a marca, a cor ou a régua da empresa (até a F73, esses valores mudam por migration);
  - a lista `empresas_com_modelo_de_termo()`, o gatilho da `0192`, os modelos `.docx` e o conteúdo do termo (liberar uma
    empresa é migration com os modelos dela, fora desta fase); a regra de quando uma pendência de termo nasce;
  - o formato de patrimônio no banco (CHECK, regex em SQL, RPC que valida formato): a decisão 5 da F56 fica;
    `import_prefixos_patrimonio` e o prefixo `[A-Z]{2,4}`;
  - os tokens das famílias de selo, do âmbar de pendência, do vermelho destrutivo e dos gráficos; o cromo escuro
    (`--brand-dark`, `--brand-dark-texto`, marcador do smoke);
  - criar empresa, filial, membership ou conta em banco vivo fora de uma transação que termina em ROLLBACK (no ensaio) ou
    em qualquer forma (em produção); mudar a sigla, a cor ou a régua da WAP;
  - qualquer escrita de identidade em produção: convidar, vincular, desativar, reativar, gerar link, banir, trocar e-mail,
    apagar conta, criar ou revogar senha, mudar `plataforma_admins`;
  - o texto de qualquer policy (md5 byte a byte); as funções de conjunto, `papel_na_empresa` e `e_plataforma`;
  - a porta além da marca: a sessão por senha, o login da porta, as leituras da F68B, uma função `anon` nova;
  - empresa na URL (`?empresa=`, segmento ou subdomínio) nas rotas de `(app)`; Storage;
  - a decomposição dos componentes gigantes; `src/lib/ajuda/conteudo/**`; o histórico do `registry.ts` (as entradas antigas
    não se reescrevem);
  - derrubar `profiles.papel`/`profiles.ativo` (backlog);
  - `update`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F70, a trava da F63, a
    trava 8 (só fica mais estrita), R-ACC-95, ou pôr exceção nominal sem motivo e sem contagem;
  - `.github/workflows/**` e a proteção da `main`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows, a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F70B.md` tem: os 19 fatos remedidos; as tabelas-verdade da identidade, da cor, da máscara, do termo, das
   frases e das travas, sem linha sem destino; as vinte e duas decisões; a ordem das migrations e a de rollback. Ele é
   anterior ao primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com o contexto conta a conta, as views de
   colaboradores (contagem e hash) e o tempo por rota (com a régua escrita antes), e as fotos "antes" da prévia. Só números,
   nomes e textos de esquema, planos, configurações e hashes.
4. As migrations começam na `0237`, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo commit; todas
   ADITIVAS, menos a contração, aplicada só depois do deploy. As recriações estão em `RECRIACOES_AUTORIZADAS` com motivo.
   Nenhuma policy mudou de texto; não há `cascade`, DDL dinâmica, backfill de negócio nem linha apagada.
5. **A sigla**: a coluna com o CHECK nos dois bancos; a WAP com `WAP`; a próxima empresa tem de informar a dela.
6. **O contexto novo**: nos dois bancos, com a ACL exata; as mesmas linhas, cargos e escolhida que a função antiga, mais a
   marca, a régua e o termo; o forjado passa no CI e em produção; conta a conta com divergência 0 em produção; avaliado uma
   vez por request (contado). A `contexto_da_sessao` saiu dos dois bancos depois do deploy, com a prova de que nada a chamava.
7. **A identidade**: o chip, o rótulo, o título e a descrição são da empresa escolhida nas telas logadas e da empresa do
   endereço na porta; as telas sem sessão mostram a WAP (08/12-4); o nome do sistema e o crédito iguais em todas (08/12-3);
   `confinamento-viewer.test.ts` e `fronteira-viewer.test.ts` verdes.
8. **A cor** (08/12-1): a tabela da cor classifica cada uso; só a moldura consome a cor da empresa (a trava, com a lista
   contada); a varredura do cubo sRGB passa nos dois temas, com o matiz preservado; a cor nula sai o padrão do produto; o
   valor do banco nunca chega cru ao CSS; nenhuma classe montada em runtime; a cor chega também ao conteúdo em portal.
9. **Nada mudou para quem opera a WAP**: a prévia da WAP depois é a de antes, pixel a pixel (ou cada diferença explicada e
   aceita por escrito); os marcadores do smoke iguais; o título igual; os textos iguais, fora a lista declarada; a régua de
   7; o botão de termo onde estava; o tempo por rota dentro da régua; as 13 checagens nos números travados; o conferidor
   com 0 recusadas.
10. **A porta**: a marca da empresa do endereço na entrada e no cabeçalho; as frases da porta pela empresa do endereço; o
    conjunto de executáveis por `anon` igual; as formas `porta` e `sessao` intactas; slug inexistente dá 404, sem dado.
11. **A máscara**: só no TypeScript (`patrimonio-sql.test.ts` verde); a régua obrigatória, da linha da empresa, nunca da
    entrada; com 6 e com 7, a lista, a faixa, a compra, a edição, a devolução ao fornecedor, o import e a busca; os 41 casos
    sem mudar asserção; a catraca de chamadas.
12. **O termo na tela**: a resposta vem do banco; para empresa sem modelo, nenhum botão de gerar termo e o texto
    explicativo de fonte única; para a WAP, igual; nenhuma lista de empresas em TypeScript; `termo_bloqueado.sql` intocado e
    verde.
13. **"Filial"** fica (08/12-2): registrado na ata e na ficha; nenhum texto de tela nem de ajuda mudou por isso.
14. **As frases da empresa**: cada linha do censo com destino; as da porta e dos relatórios pela empresa; o login mantido
    (08/12-4); nenhum literal novo da WAP em `src/**` fora da lista permanente.
15. **O que a F70 deixou aqui**: a trava 8 reprova a leitura sem empresa ao lado de uma com empresa, com as heranças
    nomeadas; as views de colaboradores por empresa, com a WAP igual (contagem e hash) e `TETO_DAS_LACUNAS` em zero; as
    exceções da trava "sem mistura" por arquivo, contadas; o gatilho do seletor decidido e medido.
16. Os advisors de segurança não ganharam nada que não esteja declarado. A paridade ensaio × produção do catálogo fecha.
17. O rollback está em `supabase/rollback/F70B-desfaz.sql`, ensaiado no Postgres do CI até o catálogo de antes da `0237`, com
    a ordem (recriar a antiga, o revert do app, o resto) escrita; os rollbacks F62 a F70 medidos com a F70B no lugar.
18. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no número
    exato (229 → N), com o porquê datado, e a quarentena abaixo de ⅓.
19. `database.ts` mudou SÓ no que esta fase mudou (a coluna, a função nova, a antiga que saiu, o que as views mudarem), e
    `db:types:diff` está verde.
20. Os documentos estão feitos: a ficha F70B reescrita, as notas F70C/F71/F73, a MATRIZ (F70B), o `ADR-002` §25, a
    `ARQUITETURA.md`, o `RUNBOOK-BANCO.md` (Anexo F70B), os aninhados, os índices e a ata.
21. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**`, o `CLAUDE.md` da raiz, a ajuda, a lista de termo do
    banco, as identidades em produção e o texto das policies. Nenhum número de linha de base subiu.
22. `package.json` em `1.81.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.81.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
23. As sabotagens A a L estão com saída real em `docs/f70b-evidencias/`.
24. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash de senha, token, texto de linha, a `amostra` das
    checagens) em migration, teste, roteiro, prévia, foto, evidência ou log. Da produção, só números, nomes de esquema,
    textos de esquema, planos e hashes. Ninguém abriu o `.env.local`.
25. `docs/RELATORIO-F70B.md` segue o padrão F45 a F70, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, perto de 10 mil casos; na F69B, suíte, lint, typecheck,
build e contraste levaram juntos cerca de 8 min) e `npm run build` rodam uma vez, antes de congelar o SHA, e de novo só se o
código mudar depois disso. A varredura do cubo sRGB entra na suíte: escreva quanto tempo ela leva e escolha um passo que a
mantenha abaixo de alguns segundos. Tudo o que é SQL (roteiros, injetor, `db:types:diff`) passa pelo `banco-sem-docker` do
PR, e cada push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada
disto:
- um ramo especial para a WAP na derivação, na marca ou na régua: ela passa pelo mesmo caminho que as outras, e a
  identidade de hoje tem de SAIR do algoritmo;
- baixar a razão exigida, tirar um uso da moldura só para a varredura passar sem registrar o motivo, ou medir a cor teórica
  em vez do hex final;
- deixar a régua com valor padrão silencioso (`digitos = 7`) num chamador de empresa; ler a régua da entrada do usuário;
- esconder o botão de termo por uma lista em TypeScript; mudar a lista do banco;
- manter a `contexto_da_sessao` viva "por garantia" depois da prova, ou derrubá-la antes do deploy;
- trocar detecção por `skip`; afrouxar a trava 8, a da F63, um catálogo, o classificador, a guarda de topo, R-ACC-95 ou a
  doutrina do predicado;
- subir a linha de base; aceitar diferença de pixel "pequena" na WAP sem explicá-la por escrito;
- mudar uma asserção existente sem a declaração no relatório (as que contam a identidade fixa mudam de forma: declare cada
  arquivo).

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva limpa libera o apply de
produção. Produção com o catálogo, o contexto conta a conta, o forjado, a porta, as views, o smoke e o conferidor limpos
libera o merge. O deploy com o smoke limpo e o tempo por rota na régua libera a contração. A contração aplicada com o smoke
limpo libera a Parte B. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f70b-evidencias/`:
- **Sabotagem A, a cor que derruba o contraste.** A derivação devolvendo a cor crua, sem a busca: a varredura acusa, com a
  cor e o par que reprovaram.
- **Sabotagem B, o matiz que muda.** A busca mexendo no matiz (ou dessaturando até o cinza): a trava do matiz acusa.
- **Sabotagem C, a WAP que muda.** O texto do chip da WAP trocado para branco, ou o acento dela alterado em um ponto: a
  trava da identidade e a comparação de pixels acusam.
- **Sabotagem D, a marca na língua funcional.** Um selo, o âmbar de pendência ou um gráfico consumindo o token da empresa:
  a trava da moldura acusa.
- **Sabotagem E, a injeção crua.** O `cor_acento` interpolado sem passar pela derivação: a trava da injeção acusa com o
  valor malformado da fixture.
- **Sabotagem F, a régua que cai no 7.** Uma chamada de patrimônio sem a régua, ou com 7 fixo, para a empresa de régua 6:
  o teste da máscara e a catraca acusam.
- **Sabotagem G, a régua da entrada.** A action lendo a régua de um campo do formulário: a trava acusa.
- **Sabotagem H, o botão do termo.** O botão de gerar termo renderizado para empresa sem modelo, ou uma lista de empresas
  com termo em TypeScript: os testes de componente e a trava da fonte acusam.
- **Sabotagem I, o contexto que autoriza.** A função nova devolvendo o `p_empresa` pedido sem conferir o conjunto: o forjado
  de `isolamento_tenant.sql` acusa.
- **Sabotagem J, a porta que vaza.** O pedido da marca devolvendo a marca de uma empresa que não é a do endereço, ou
  respondendo com dado a um slug inexistente: o roteiro da porta acusa.
- **Sabotagem K, as empresas juntas de novo.** As views de colaboradores sem a partição: o roteiro das duas empresas e a
  trava 8 acusam.
- **Sabotagem L, o rollback.** `F70B-desfaz.sql` devolve o catálogo à impressão de antes da `0237`, com a
  `contexto_da_sessao` de volta. Os rollbacks F62 a F70, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI; o tempo da varredura;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon`; o universo de `definer_sem_tenant`;
  - policies (o texto igual); as colunas de `empresas`;
  - advisors por nível e nome;
  - o contexto conta a conta (divergência 0) no ensaio e em produção; o forjado; a porta;
  - as views de colaboradores (contagem e hash) no ensaio e em produção;
  - os pixels da WAP (antes × depois, por tela e tema); os pares da cor por empresa fictícia;
  - o tempo por rota, antes e depois;
  - as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F70B e a ficha de origem da F70 no §7 do plano, menos as divergências que esta ordem declara;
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
- **08/12-1, a cor**: entra, só na moldura (chip, topo, destaques da marca), com contraste garantido por construção; selos,
  âmbar de pendência e vermelho destrutivo não mudam.
- **08/12-2, o vocabulário**: "filial" continua "filial" para todas; nada muda na tela nem na ajuda.
- **08/12-3, o crédito**: aparece em todas as empresas; é a assinatura do produto.
- **08/12-4, as telas sem sessão**: login, definir senha e confirmar e-mail com a marca da WAP até a F73; a porta mostra a
  marca da empresa do endereço.
- **Herdadas, aplicadas aqui**: 07/12-1 e 07/12-2; 13/11-1, 13/11-2 e 13/11-3; 01/12-4 a 01/12-6; a decisão 7 do plano; a
  decisão 5 da F56; a decisão iii da F61; F70 (o contexto, o cookie que só seleciona, a empresa da guarda, a empresa da
  filial, a ata (z)); 16/11-4.

**As vinte e duas decisões que esta fase precisa tomar por escrito:**
1. **A sigla.** Coluna nova (a proposta), o formato (a proposta: 2 a 6 caracteres, maiúsculas e dígitos), o CHECK, como a
   WAP ganha `WAP` sem backfill de negócio e sem default permanente, e o que a sigla faz quando a empresa a trocar (nada além
   da tela: a marca não é chave de nada). A alternativa, se você medir melhor: guardar em `config`, com o porquê.
2. **A função nova do contexto.** O nome, a assinatura, as colunas (as cinco de hoje, com a mesma semântica, mais a sigla,
   a cor, a régua e se a empresa emite termo, este lido de `empresas_com_modelo_de_termo()` e nunca copiado), se toda linha
   alcançável carrega a marca e a régua (a proposta: sim, porque a action e o import precisam da régua da empresa DELES, que
   pode não ser a escolhida), `security definer` ou não (escreva como ela lê `empresas`), `STABLE`, a ACL. Meça o custo com
   `medir-rls.mjs` ou EXPLAIN, para o membro comum e para a plataforma, com a régua escrita antes. A forma Zod estrita e o
   conferidor.
3. **Produto × empresa na identidade.** O que fica em `sistema.ts` (o nome do sistema, o crédito, o padrão da instância) e
   o que sai do contexto (a sigla, o nome, a cor, o título, a descrição); como `nomeCompleto` e `descricao` se montam; como
   o cliente recebe (por prop de um Server Component; nenhum `'use client'` importa o contexto); o que a superfície do
   visualizador pode importar (`confinamento-viewer.test.ts`).
4. **O título e a descrição.** `generateMetadata` no `(app)/layout.tsx` e no layout da porta; o `src/app/layout.tsx` com o
   padrão (08/12-4); as páginas com `metadata` próprio que repetem o nome (`/ajuda`, `/versoes`, `not-found`): o que cada uma
   mostra. Prove que o contexto continua avaliado uma vez por request com o `generateMetadata` junto (conte), conforme a
   documentação do Next 16.
5. **A moldura.** A regra que classifica cada uso (a tabela da cor), a lista final da classe moldura, os tokens novos e o
   que fica no `--brand-amarelo`. A proposta para os gráficos: ficam no amarelo da casa (a série é dado, e a cor dela não
   pode mudar de sentido entre empresas). Para os usos sobre superfície clara que a WAP já reprova hoje (fato 7): ficam na
   casa, e a dívida de contraste vai para o backlog com o número medido.
6. **A derivação.** O algoritmo (o matiz preservado; a luminosidade, ou o L do OKLCH, resolvida por busca binária até a
   razão de cada par; o texto sobre o acento por escolha entre preto e branco, que sempre passa 4,5:1), os pares e as razões
   da tabela da cor, a tolerância do matiz, o que acontece com cor sem matiz (cinza), a cor nula (o padrão do produto, os
   valores de hoje), e o passo da varredura. A conta de contraste é a mesma do `contraste.mjs` (prove com amostras
   cruzadas).
7. **A injeção.** Onde os valores derivados entram (a proposta: no `<html>` ou no `:root` por um `<style>` do layout, para
   os portais herdarem), em quais layouts (o `(app)` e a porta; as telas sem sessão ficam no padrão), como o valor é
   normalizado antes de entrar no CSS, o que acontece no primeiro paint e na troca de empresa (sem pisca), e nos dois temas.
8. **A marca na porta.** Como a porta sabe a sigla e a cor sem função `anon` nova e sem mudar as respostas `porta` e
   `sessao` (a proposta: um pedido novo em `relatorio_publico_dados`); o custo de uma leitura a mais por request da porta, ou
   como evitá-la; a entrada (sem sessão) e o `not-found` da porta.
9. **As frases da empresa.** Cada linha da tabela-verdade das frases: pela empresa escolhida, pela empresa do endereço,
   neutra, mantida (08/12-4) ou F70C. O texto para a WAP igual ao de hoje, ou declarado. O `sem-literais.test.ts` e a réplica
   da `sem-wapismo` como trava, com a lista permanente contada.
10. **A máscara.** A API de `patrimonio.ts` com a régua (o tipo, sem padrão silencioso; a constante que espelha o default da
    coluna, testada contra a `0152`); as regex montadas por chamada a partir de um inteiro conferido (1 a 12); os validators
    (fábrica ou `superRefine`); de onde cada chamador tira a régua (a tabela da máscara); o import (a régua da empresa da
    filial); a busca (a da escolhida); as mensagens com o exemplo (o primeiro prefixo da empresa e a régua dela); a catraca.
    E a divergência da ficha de origem ("RPC" e "CHECK de formato na coluna"), declarada contra a decisão 5 da F56.
11. **O termo na tela.** A coluna do contexto que responde; cada ponto da tabela do termo (o diálogo, o painel de sucesso,
    a ficha, a fila, a coluna "Termo" do relatório, a paleta); a pendência de termo de empresa sem modelo (a proposta: a
    fila a mostra com o texto explicativo no lugar da ação, sem escondê-la; a regra de quando ela nasce não muda); a fonte
    única do texto, testada contra o literal da `0192`. O termo de uma movimentação usa a empresa DA FILIAL (ata (z) da F70),
    e a tela só oferece o que a empresa daquela filial pode emitir.
12. **"Filial" × "unidade"** (08/12-2): a redação da decisão na ata e na ficha, e a nota para a F71.
13. **As telas sem sessão** (08/12-4): quais são (login, definir senha, confirmar, o `not-found` da raiz, os erros sem
    sessão); a trava de que nenhuma delas chama o contexto; a nota para a F73.
14. **O crédito** (08/12-3): fica do produto, igual em todas; os comentários de `credito-autor.tsx` e `sistema.ts` passam a
    dizer isso.
15. **A trava 8 por consulta** (o achado 9): como ela passa a aprovar por consulta (cada `.from(…)` com o seu filtro, ou a
    herança nomeada), e as heranças que ficam, contadas.
16. **As views de colaboradores** (ata (u) da F70): a forma da partição respeitando a regra 7c (a proposta: a empresa entra
    na chave do grupo pela filial, e a view expõe `filial_id`, como a `0233`/`0234`); a prova de que o resultado da WAP não
    muda (contagem e hash); as leituras pela empresa; `consolidarColaboradores`; a categoria `VIEW_SEM_EMPRESA` e o teto a
    zero.
17. **As exceções da trava "sem mistura"** por arquivo, com a contagem e o motivo de cada uma.
18. **O gatilho do seletor no topo** (ata (ii) da F70): 40 px como o do menu, ou o motivo medido para ficar em 32 px. Com
    uma empresa só, o seletor não aparece, e nada muda para a WAP.
19. **A contração.** Quando (depois do deploy e do smoke), como provar que nada chama a função antiga, o PR próprio, e a
    ordem de rollback depois dela (recriar a antiga ANTES do revert do app).
20. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: a função
    nova aceitando o `p_empresa` fora do conjunto; a função nova devolvendo a régua ou a marca da empresa errada; o pedido
    da porta respondendo a slug inexistente; o termo da empresa respondendo sempre "sim"; as views sem a partição. Teto novo
    exato, ou a ata diz por que não entrou.
21. **A versão e o texto do registry**: o que muda para quem trabalha em outra empresa e o que não muda para a WAP, em
    linguagem de operador.
22. **A prova de "nada muda" para a WAP.** O que cada camada prova (a comparação de pixels da prévia, os marcadores do smoke
    no HTML de produção, o conta a conta, as views pelo hash, o tempo por rota) e o que nenhuma prova.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A `main` não está em `v1.80.1`**, ou há trabalho de outra fase sem commit na árvore. Não comece a Frente C. Entregue só
  o `PLAN-F70B.md` com o censo e ponha no topo do relatório o que achou.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não leia o Gerenciador de
  Credenciais, não abra o `.env.local`. Se o ensaio falhar: nada vai a produção sem ele. Entregue tudo o que não depende de
  banco vivo, com o PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o
  rollback.
- **O contexto novo diverge** do antigo em alguma conta, **o forjado passa**, ou **as views de colaboradores mudam** para a
  WAP: é bloqueio. Ache a causa, corrija em migration NOVA e refaça. Em produção, o rollback vem antes do diagnóstico.
- **O pixel da WAP mudou** na prévia e você não consegue explicar a diferença como aceitável por escrito: é defeito. Corrija
  antes do merge. Se a única saída for mudar a WAP, não mude: tire o uso da moldura, registre e siga.
- **Nenhuma derivação passa** num par da tabela para alguma cor do cubo: o par está mal escolhido (o texto sobre o acento
  sempre tem saída). Reveja a tabela, registre e siga; não baixe a razão.
- **O tempo por rota passa da régua** depois do deploy: o contexto novo, a injeção ou o `generateMetadata` custaram mais do
  que o escrito. Reverta o deploy se a diferença for de experiência (a régua diz o limite), registre a medição e corrija por
  PR novo. Não suba a régua.
- **A transação de fixture no ensaio não desfez** (as contagens de `empresas`, `filiais` ou `membros` mudaram depois): pare
  as provas no ensaio, apague só o que a fixture criou, pela mesma chave fictícia, registre o incidente no topo do
  relatório e refaça a prova com o ROLLBACK conferido.
- **Algo ainda chama a `contexto_da_sessao`** depois do deploy: não contraia. Ache o chamador, corrija por PR novo e só
  então a contração; se não der na run, o PR de contração fica aberto sem merge, com o motivo no topo do relatório.
- **Os números das checagens mudaram** depois da linha travada: se foi a fase, rollback e bloqueio no topo; se não foi (o
  dado de produção andou sozinho), registre os números (só número), não conserte nada, e declare em "o que este relatório
  NÃO prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F70B-desfaz.sql` que o CI ensaiou. Esta é uma das exceções ao "`execute_sql` só leitura"; as outras são
  as transações de prova (as claims de uma conta, a fixture do ensaio), que terminam sempre em ROLLBACK. Se o app novo já
  estiver no ar, o revert do PR de código e o deploy vêm ANTES (e, se a contração já rodou, a recriação da função antiga vem
  antes de tudo). Se o classificador barrar o rollback, não reformule: o comando exato vai no topo do relatório.
- **O lock não veio** (`lock_timeout`): registre e tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout
  nem mate sessões. Depois da terceira, pare o apply daquele banco: PR aberto sem merge, com o comando no topo do relatório.
- **Advisor de segurança novo** depois do apply, não declarado: se cita objeto desta fase, escalada do runbook e rollback
  antes do diagnóstico. Se não cita, é lint novo da Supabase sem relação com a fase: registre e siga.
- **O smoke ou o conferidor recusam** depois de um apply de produção, do deploy ou da contração: rollback daquele estado
  (revert + deploy primeiro, se o app novo estiver no ar), PR sem merge ou correção por PR novo, e a causa no topo do
  relatório. Não tente consertar na mesma run.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, uma transação de prova com claims, a
  fixture do ensaio, merge, push de tag, disparo de workflow, rollback): registre, não repita, não reformule, siga no que
  não depende dela e ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt acrescenta à ficha: as decisões 08/12-1 a 08/12-4; a sigla como coluna; a marca na porta; os quatro itens
que a F70 deixou aqui; a comparação de pixels da WAP como prova; o PR de contração.

# Git e segurança
- **Branch** `f70b-cara-da-empresa`, a partir da `main` em `v1.80.1`, com commits pequenos e frequentes: o git é o jeito de
  desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no padrão conventional
  (`docs(f70b): …`, `test(f70b): …`, `feat(f70b): …`, `refactor(f70b): …`, `fix(f70b): …`, `chore(f70b): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F70B-cara-da-empresa-ultracode.md`) num commit de
  documentação. O `PLAN-F70B.md` e as fotos "antes" vêm antes do primeiro commit que toca `supabase/`, `src/` ou
  `scripts/` (a prévia "antes" é gerada a partir do código de hoje; se ela precisar de um arquivo novo em `scripts/design/`,
  ele vai num commit próprio, sem tocar o app).
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. as migrations aditivas, um commit por migration, com `db:lock`;
  3. os roteiros, os catálogos, o rollback;
  4. o contexto novo no app e os tipos;
  5. a identidade (produto × empresa), o título e a descrição;
  6. a cor: a derivação, os tokens, a moldura, a injeção;
  7. a porta;
  8. a máscara, em lotes por área;
  9. o termo na tela; as frases da empresa;
  10. o que a F70 deixou aqui (a trava 8, as views, as exceções, o gatilho);
  11. as prévias e as fotos;
  12. o injetor;
  13. os documentos;
  14. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge do PR de código só acontece
  quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations aditivas estão aplicadas nos dois bancos, com as provas, o contexto conta a conta e o forjado;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A contração vai pelo PR `f70b-contracao`, depois do deploy. A evidência pós-deploy vai por um PR só de documentação, e
  qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  backfill de negócio;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, qualquer escrita fora dos applies, das transações de
  prova que terminam em ROLLBACK e do rollback autorizado; no ENSAIO, qualquer escrita fora dos applies e da transação de
  fixture desfeita; qualquer escrita de identidade; mudar a sigla, a cor ou a régua da WAP; imprimir ou gravar valor de
  coluna, id, nome, e-mail, patrimônio, rótulo de senha, hash, token, senha, a `amostra` das checagens ou texto de linha
  (nem em log, nem em evidência, nem na resposta); a marca da WAP (`WAP`, `#eda100`, 7) é configuração de esquema e pode
  aparecer;
- **no Auth:** chamar a API administrativa do Supabase Auth contra produção ou contra o ensaio;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot,
  subir número da linha de base, editar o `CLAUDE.md` da raiz.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: mapear e ler código, os censos dos fatos 5, 6, 10, 11 e 14 (a identidade, a cor, o termo, o patrimônio, as
  frases), buscar referências, resumir logs do CI;
- **sonnet**: trocar os usos de patrimônio por lote de arquivos depois que a API da régua estiver fixada, os pontos do
  termo depois que a coluna do contexto existir, escrever testes e roteiros a partir de um desenho já escrito, a prévia e as
  fotos, a documentação (ficha, MATRIZ, ADR, RUNBOOK) depois do código congelado;
- **opus**: a revisão adversarial final e o cético.

A função nova do contexto, a separação produto × empresa, a derivação da cor, os tokens e a injeção ficam com você,
sequenciais: eles se cruzam. A troca dos usos de patrimônio e dos pontos do termo pode ir em paralelo, com conjuntos
DISJUNTOS de arquivos, só depois que a API estiver escrita no `PLAN-F70B.md`. O prompt de cada subagente diz, com todas as
letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, planos, configurações, textos de esquema e hashes (nunca valores de linha, nunca
  e-mail, nunca a `amostra` das checagens, nunca o texto de um log de erro), e que não chama a API administrativa do Auth
  nem escreve em banco vivo;
- que dado de prévia, teste e foto é fictício (regra 2), e as empresas fictícias têm nomes fictícios;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que ele tocou,
  `npm run typecheck`, `npm run lint`). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não
  conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **a identidade e as frases** (fatos 5, 14, 15 e 16): os consumidores, as rotas com e sem sessão, a porta, o censo por
  AST;
- (b) **a cor** (fatos 6, 7 e 8): cada uso, a superfície, a razão medida, os portais;
- (c) **a máscara** (fatos 11 e 12): cada uso e de onde viria a régua;
- (d) **o termo** (fatos 9 e 10): cada ponto da tela e da fila;
- (e) **o que a F70 deixou** (fato 18): a trava 8, as views, as exceções, o gatilho;
- (f) **a documentação oficial** (regra 6): `generateMetadata` e `cache()`, o `<style>` do React 19, o `@theme` do Tailwind
  v4, a WCAG 2.1 (contraste e 1.4.11), o OKLCH;
- (g) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F70B.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F70B.md` e os 25 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Algum valor do banco (a cor, a sigla, o nome) chega ao HTML ou ao CSS sem passar pela normalização?
- Algum par de cor reprova para alguma cor do cubo, em algum tema? Algum uso de língua funcional ou de dado consome a cor
  da empresa? Algum portal fica sem a cor?
- A WAP mudou em algum pixel, título, texto ou régua que não esteja declarado?
- Alguma chamada de patrimônio usa a régua errada (a da escolhida onde a operação tem filial de outra empresa, ou o 7 fixo),
  ou tira a régua da entrada?
- Algum ponto ainda oferece termo para empresa sem modelo, ou decide isso por lista em TypeScript?
- A função nova devolve algo a quem não alcança aquela empresa? É avaliada mais de uma vez por request?
- A porta devolve marca de outra empresa, ou dado para slug inexistente? O conjunto `anon` mudou?
- As views de colaboradores ainda juntam empresas? A trava 8 ainda aprova por declaração em algum caminho?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência ou foto tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (o texto de policy, as funções de conjunto, a lista de termo do banco, a ajuda, a
  governança da F70C, o `CLAUDE.md` da raiz, workflows)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F70B.md`, em pt-BR, no padrão dos relatórios F45 a F70, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, o merge, a contração ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se o
  MCP faltou);
- **o rollback**, sempre: a recriação da função antiga (se a contração rodou), o revert do PR de código + o deploy, e depois
  o resto do `F70B-desfaz.sql`;
- **a conferência dele**: entrar com a conta do dia a dia e usar o sistema como sempre (o topo, a aba do navegador, uma
  movimentação com termo, uma compra com faixa de patrimônio, o relatório, a porta pela senha); conferir que nada mudou na
  WAP; abrir as fotos fictícias das três empresas de cor difícil, da porta, do termo indisponível e da régua de 6 dígitos;
- as pendências que continuam dele, das fases anteriores (o cadastro público; as senhas dos gestores;
  `VIEW_SESSION_SECRET`; as issues #103 e #84), sem repetir o passo a passo que já está nos relatórios da F68B e da F69;
- conferir `/api/saude` com `1.81.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa e as 13 checagens nos
  números travados;
- o `git diff v1.80.1 v1.81.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F70C**; o diagnóstico do #84 continua como entrega avulsa; o seed de duas
  empresas continua no backlog; as telas sem sessão voltam na F73 (08/12-4).

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada;
- as decisões do Johnny e as vinte e duas decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade da identidade, da cor, da máscara, do termo, das frases e das travas;
- o contexto conta a conta e o forjado (ensaio e produção); a porta; as views (contagem e hash); a contração e a prova de
  que nada chamava a antiga;
- a comparação de pixels da WAP e os pares das empresas fictícias; o tempo por rota;
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 25 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa, com a cara de hoje;
  a marca, a régua e o termo prontos para a segunda; nada agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que a cara de uma segunda empresa real funciona (provado com fixtures no CI, na mesa, nas fotos e numa transação
    desfeita no ensaio);
  - que a cor de um cliente real é agradável: a fase garante contraste, não gosto;
  - que a régua de outra empresa serve ao acervo real dela (medida com fixture);
  - que o leitor de tela anuncia a marca como deve em todo navegador (medido onde o instrumento alcança);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F70C**: os domínios e o convite, a leitura de `empresa_dominios`, "Tirar da empresa", as contas da plataforma, o
  "suporte do sistema" no histórico, a corrida do ban;
- **F71**: as frases da spec e do `CLAUDE.md` da raiz (inclusive "Patrimônio no formato canônico" e o vocabulário "filial",
  que fica pela 08/12-2);
- **F72**: o piso; **F73**: o piloto, a primeira empresa nova com sigla, cor, régua e admin próprios, as telas sem sessão
  (08/12-4), liberar o termo de uma empresa com os modelos dela;
- **a dívida de contraste** dos usos do amarelo da casa sobre superfície clara (fato 7), com os números medidos;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; o write-skew da trava do último admin;
  apagar admin inativo; o DML do `service_role` em `plataforma_admins`; o código morto do `'dev'` nas RPCs de conta;
  `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B;
  `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a paginação keyset; o WARN
  `multiple_permissive_policies` de `pendencias_item`; a retenção dos backups antigos; a fila da montagem pela porta; as
  `rel_*` como as rotas mais lentas (v1.80.1).

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`empresa`, `marca`, `sigla`, `cor`, `regua`, `termo`, `filial`); utilitários e
  infraestrutura em inglês, como o repositório já faz. Os nomes que o projeto fixou (`contextoDoApp`, `identidadeDoSistema`,
  `Marca`, `CreditoAutor`, `canonicalizarPatrimonio`, `empresas_com_modelo_de_termo`, `patrimonio_digitos`, `cor_acento`)
  ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F70B.md existe com as tabelas-verdade da identidade, da cor, da mascara, do termo, das frases e das travas; package.json em 1.81.0; docs/RELATORIO-F70B.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F70B reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo, o PR de contracao e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0237+ aplicadas no ensaio e em producao, a sigla WAP nos dois bancos, a funcao nova do contexto conta a conta com divergencia 0 em producao e o forjado caindo na WAP, contexto_da_sessao removida depois do deploy com a prova de que nada a chamava, a porta com a marca da empresa do endereco e o conjunto anon igual, a varredura do cubo sRGB verde nos dois temas, so a moldura consumindo a cor da empresa, a previa da WAP igual pixel a pixel a de antes, a mascara pela regua da empresa provada com 6 e com 7, o botao de termo ausente para a empresa ficticia sem modelo e presente para a WAP, as views de colaboradores por empresa com a contagem e o hash da WAP iguais, a trava 8 por consulta, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha e com os marcadores da WAP depois do deploy, o tempo por rota dentro da regua e a tag v1.81.0 publicada; (b) a main nao estava em v1.80.1 ou havia trabalho aberto: so o PLAN-F70B.md, com o motivo no topo do docs/RELATORIO-F70B.md; (c) o apply de producao ou a contracao nao aconteceram (classificador, lock, divergencia ou chamador da funcao antiga): PR aberto sem merge, com o comando no topo do docs/RELATORIO-F70B.md; (d) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F70B.md; (e) o conta a conta, o forjado, a porta, as views, os pixels da WAP, uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F70B.md; ou (f) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F70B.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~20 minutos)

Esta fase toca os dois bancos duas vezes. Na primeira, só acrescenta: a coluna da sigla (com `WAP` para a WAP), uma função
nova de contexto, um pedido novo na função da porta e as views de colaboradores separadas por empresa. Na segunda, depois do
deploy, tira a função de contexto antiga. Nenhuma policy muda, nenhum dado de negócio é escrito.

O efeito visível, depois do deploy: **nenhum, para quem usa só a WAP**. O chip continua amarelo com `WAP`, a aba continua
"… · Estoque TI WAP", o patrimônio continua com 7 dígitos e o botão "Gerar termo" continua onde está. O que muda é por
dentro: tudo isso passa a vir da linha da empresa, e uma segunda empresa teria a cara dela. Você vê as outras empresas nas
fotos fictícias que o agente gera.

Este arquivo já está salvo em `docs/prompts/F70B-cara-da-empresa-ultracode.md`, **sem commit**. O agente o commita na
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

# A main em v1.80.1 e a árvore limpa.
git tag --list v1.80.1
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F70B-cara-da-empresa-ultracode.md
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
- o Context7 responde (a fase confere a documentação do Next 16, do React 19 e do Tailwind v4);
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga: são três PRs.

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

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção (inclusive a contração, que é um
`drop function`), nas transações de prova com as claims de uma conta, na fixture de duas empresas no ensaio, no merge na
`main`, no push da tag e no disparo da Parte B. Se barrar, o agente registra, segue no resto e põe o comando no topo do
relatório.

**Custo.** A parte cara é o censo (identidade, cor, patrimônio, termo, frases), a troca dos usos de patrimônio em lotes
paralelos (sonnet), a prévia com quatro empresas nos dois temas e a varredura de cor. A revisão adversarial é uma rodada só,
com um cético opus só para os achados críticos e altos. Haiku faz os censos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f70b
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Seis momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F70B.md` com as tabelas-verdade (a identidade, a cor, a máscara, o termo, as frases)
   e `docs/f70b-evidencias/antes/` com o contexto conta a conta (só contagens e cargos), o hash das views de colaboradores,
   o tempo por rota e as fotos "antes" da prévia. **Se aparecer um nome, um e-mail ou um id ali, interrompa a sessão.**
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito (a varredura de cor, a máscara com 6 dígitos, o
   termo, o forjado na função nova, a porta, as views).
3. **O ensaio.** A fixture de duas empresas numa transação desfeita, com as contagens de `empresas`, `filiais` e `membros`
   iguais depois.
4. **Produção.** O contexto novo conta a conta com divergência 0, o forjado caindo na WAP, a porta, as views com o hash do
   "antes", o smoke e o conferidor limpos.
5. **O deploy.** `/api/saude` em `1.81.0`, o smoke com os marcadores da WAP e o tempo por rota dentro da régua.
6. **A contração.** O PR `f70b-contracao` com a prova de que nada chama a função antiga, aplicado nos dois bancos.

### Ao voltar

1. **Entre com a sua conta do dia a dia e use o sistema como sempre**: o topo, a aba do navegador, uma movimentação com
   termo, uma compra com faixa de patrimônio, o relatório, a porta pela senha. Nada deve ter mudado na tela. Se algo
   estiver errado, o caminho de volta está no topo do relatório (a recriação da função antiga, se a contração já rodou; o
   revert do PR e o deploy; depois o `F70B-desfaz.sql` pelo SQL do painel da Supabase).
2. Abra as fotos em `docs/f70b-evidencias/`: as três empresas fictícias de cor difícil nos dois temas (o topo, o menu do
   usuário, a barra de progresso), a porta com a marca da empresa, o aviso de termo indisponível no lugar do botão e a compra
   com a régua de 6 dígitos. E a comparação de pixels da WAP: zero diferença, ou cada uma explicada.
3. `git diff v1.80.1 v1.81.0 --stat`. Devem aparecer:
   - `supabase/migrations/0237_*` em diante (a última é a contração), `supabase/migrations.lock.json`,
     `supabase/rollback/F70B-desfaz.sql`;
   - `supabase/tests/`: o roteiro da função nova, `isolamento_tenant.sql`, o da sigla, o da porta, o das views, os
     catálogos, `f70b_rollback.sql`;
   - `src/lib/empresa/`, `src/lib/identidade/`, `src/lib/patrimonio.ts`, `src/lib/import/**`, `src/lib/validators/**`,
     `src/lib/queries/**`, `src/lib/actions/**`, `src/lib/supabase/publico.ts`, `src/app/globals.css`, os layouts, os
     componentes de `layout/`, `ativos/`, `movimentacoes/`, `pendencias/`, `relatorios/` e `admin/importar/`,
     `src/lib/types/database.ts`;
   - `scripts/design/previa-f70b.tsx`, `scripts/smoke/` (os marcadores da WAP), `scripts/db/mutacoes.mjs`, `registry.ts`,
     `package.json`, `CHANGELOG.md`, `docs/**`.

   **Não** devem aparecer:
   - migration antiga alterada; texto de policy mudado; a `0192` ou a lista de termo do banco;
   - `src/lib/ajuda/conteudo/**`; a troca de "filial" por "unidade" em qualquer lugar;
   - a tela de usuários e de domínios (F70C); o `CLAUDE.md` da raiz; `.github/workflows/**`;
   - `scripts/smoke/linha-de-base.json` com número que SUBIU; mudança de dependência no `package-lock.json`.
4. Rode você mesmo `npm run test` uma vez.
5. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o
   aprendizado e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas quatro escolhas de hoje viraram as decisões 08/12-1 a 08/12-4**: a cor entra só na moldura; "filial" fica; o
   crédito aparece em todas; as telas sem sessão ficam com a WAP até a F73, e a porta mostra a empresa do endereço.
2. **A máscara fica só no TypeScript**, lida da linha da empresa pelo contexto, como a decisão 5 da F56 manda: o banco
   continua barrando só sanidade. A ficha de origem fala em "RPC" e "CHECK de formato na coluna"; o agente declara a
   divergência. Se você quiser o banco validando o formato por empresa, é uma fase própria.
3. **A sigla vira coluna nova** em `empresas` (2 a 6 maiúsculas ou dígitos), com `WAP` para a WAP. O nome do sistema
   ("Estoque TI") é do produto, igual para todas: o título da aba de outra empresa seria "… · Estoque TI <sigla dela>".
4. **Empresa sem cor cadastrada usa a cor padrão do produto**, o amarelo de hoje.
5. **Os gráficos dos relatórios ficam no amarelo da casa.** A série é dado, não moldura: mudar a cor dela por empresa mudaria
   o sentido do gráfico. O agente pode decidir diferente se medir um motivo, e registra.
6. **Os quatro itens que a F70 deixou para cá entram nesta fase**, como o relatório dela mandou: a trava 8 por consulta, as
   views de colaboradores por empresa, as exceções por arquivo da trava "sem mistura" e o gatilho do seletor no topo.
7. **Não há tela para configurar a marca, a cor ou a régua.** Até a F73, uma empresa nova ganha esses valores por migration
   (o RUNBOOK ganha o passo a passo).
8. **A função de contexto antiga sai na mesma run**, por um PR de contração depois do deploy, como a nota F70 pede.
9. **Nenhuma segunda empresa em banco vivo.** A prova é de fixture: no CI, na mesa, nas fotos e, no ensaio, só dentro de uma
   transação desfeita.
