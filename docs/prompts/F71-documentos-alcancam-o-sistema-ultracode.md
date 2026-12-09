# F71 — Os documentos alcançam o sistema

Ordem de serviço da fase **F71** do `PLANO-MULTIEMPRESA.md` (§7). A F62 à F70C viraram o sistema para multiempresa no banco
e na tela. Os documentos que mandam no trabalho ficaram onde estavam. O `CLAUDE.md` manda resolver contradição **pela spec**,
e a spec, autoridade nº 1, ainda se apresenta como "v1.1 · 09/07/2026 … nenhum código gerado ainda" e descreve um sistema de
uma empresa só (fato 5). O cabeçalho de escopo que a F59 pôs nela era um paliativo com prazo: "até a spec ser emendada na
F71". O próprio `CLAUDE.md` da raiz, que todo agente lê primeiro, descreve o modelo de acesso de antes da virada (fato 3), e o
mapa dele já não bate com o disco: a regra "PARE e reporte" dispara ao abrir esta ordem (fato 4).

Do lado do operador, a página Versões conta a história da implementação da WAP a qualquer perfil ativo (fato 10). Com um
segundo cliente, esse "qualquer" vira qualquer usuário de qualquer empresa. A ajuda ficou com duas pontas que a F70C deixou
para cá: "Tirar da empresa" e a aba "Domínios" não têm prosa, e o texto dos domínios é um retrato fixo da WAP (fatos 12 a 15).

Esta fase entrega:
- **a spec descrevendo o sistema de hoje**: a camada de empresa entra como parte dela, com o vocabulário final, e o
  cabeçalho paliativo da F59 sai. A `PLANEJAMENTO.md` e a `ARQUITETURA.md` acompanham;
- **o `CLAUDE.md` da raiz enxuto e verdadeiro** (decisão 09/12-7): o modelo de acesso de hoje em poucas linhas, com
  ponteiros, o mapa e os aninhados batendo com o disco, a numeração das regras intacta e o arquivo sem crescer;
- **o índice da documentação reclassificado**, um índice por fase para as ~587 atas de `DECISOES.md` e a ficha F71
  reescrita, com as pendências 2 e 4 do §10 respondidas;
- **a página Versões por empresa** (decisão 09/12-5): cada empresa vê as versões a partir de quando entrou, a WAP continua
  vendo tudo e a plataforma vê tudo. As entradas novas passam a ser escritas sem nome de cliente, com trava;
- **a ajuda alcança a F70C e deixa de chamar a empresa de "WAP"** (decisão 09/12-6): a prosa de "Tirar da empresa" e da
  aba "Domínios"; o texto dos domínios aponta para a aba em vez de listar os da WAP; as frases que usam "WAP" como nome da
  empresa ficam neutras. O espelho `dominios-email.ts` perde o último consumidor;
- **duas travas novas que tornam os documentos executáveis**: nenhum documento vivo descreve o sistema com uma frase
  revogada, e o mapa do `CLAUDE.md` bate com o disco.

Três condições não se negociam:
- **Documento é afirmação, e afirmação tem fonte.** Cada frase nova sobre o sistema, na spec, no `CLAUDE.md`, na
  `ARQUITETURA.md` ou na ajuda, sai de uma migration, de um arquivo de código ou de um teste que você abriu nesta run, e não
  da memória nem de uma ficha. Se não der para medir, a frase não entra como fato: vai como pendência.
- **Documento datado não se reescreve.** Relatórios, planos de fase, ordens executadas, atas e o histórico do `registry.ts`
  ficam como estão (regras 2 e 3 do `docs/README.md`). `DECISOES.md` é append-only. A correção vai no documento vivo, e a
  visibilidade das versões muda pela página, não pelo texto delas.
- **Para a WAP, só muda o que a fase põe na tela.** Isso é a ajuda: a prosa nova, o texto dos domínios e as frases neutras,
  declarados um a um. Um membro da WAP abre Versões e vê exatamente as entradas de hoje, mais a `1.83.0`. Todo o resto fica
  igual, byte a byte ou com a diferença declarada. O banco só ganha uma função de leitura: nenhuma policy muda de texto,
  nenhuma linha muda.

**As decisões do Johnny.**

De 09/12/2026, na conversa que gerou esta ordem. A numeração continua a da F70C, do mesmo dia (09/12-1 a 09/12-4):
1. **(09/12-5) Versões: cada empresa desde que entrou.** A WAP continua vendo tudo, igual hoje. Uma empresa nova vê só as
   versões publicadas a partir da data em que foi criada, e a plataforma vê tudo. As entradas novas, da `1.83.0` em diante,
   são escritas sem nome de cliente, com trava no teste. As alternativas descartadas: só a plataforma (a recomendação
   original do plano, em que os operadores da WAP perdem o histórico); e todos veem tudo, só com a linguagem neutra daqui para
   a frente.
   - *Correção medida depois da pergunta.* A opção dizia "não precisa de migration: `empresas.created_at` já existe". A
     medição contrariou: `empresas` não tem policy de leitura (0152), o contexto da sessão não devolve data, e a WAP foi
     criada pela própria `0152`, em 22/09/2026. "Desde a criação", sozinho, esconderia dela as versões de 09/07 a 22/09 (fato
     11). A regra precisa de uma função de leitura nova (a migration aditiva `0248`) e de uma regra para a empresa de origem
     (decisão 1 da fase). A escolha do Johnny não muda: muda o mecanismo.
2. **(09/12-6) A ajuda: o que a F70C deixou, mais tirar o "WAP".** Entra a prosa de "Tirar da empresa" e da aba
   "Domínios". O texto dos domínios deixa de listar os da WAP e aponta para a aba "Domínios". As frases que usam "WAP" como
   nome da empresa ("posse da WAP", "aqui na WAP", "controle de estoque da TI da WAP") ficam neutras. O exemplo de
   patrimônio (`WAP0001234`) continua. Isso reverte a decisão F56-12 ("a ajuda cita a empresa de propósito"), que hoje
   isenta a ajuda da trava da sigla (fato 14). As alternativas descartadas: só o que a F70C deixou (as frases "da WAP" iriam
   para a F73); e listar os domínios reais da empresa da sessão (as páginas deixariam de ser texto fixo, e a busca e o manual
   em uma página passariam a depender do request).
3. **(09/12-7) O `CLAUDE.md` da raiz: enxuto, com ponteiros.** O "Modelo de acesso" vira as regras que o agente aplica (o
   cargo por empresa, a plataforma, as duas portas, quem destrói), em poucas linhas, com o detalhe no `ADR-002` e na
   `ARQUITETURA.md` §4. O mapa e os aninhados são atualizados, a numeração das regras fica e o arquivo não cresce. A
   alternativa descartada: corrigir cada frase velha ali mesmo, por extenso (o arquivo cresceria, e com ele os tokens de toda
   sessão).

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(08/12-2)** "filial" continua "filial" para todas as empresas, e "unidade" só volta à mesa com pedido de cliente.
  **(08/12-3)** o crédito "Desenvolvido por vmatusita" é do produto. **(08/12-4)** as telas sem sessão mostram a marca da
  WAP até a F73;
- **(13/11-1)** "dev sou só eu", **(13/11-2)** expandir e contrair, zero janela, e **(13/11-3)** o #84 travado (as 13
  checagens remedidas no começo e que não podem subir);
- **(07/12-1)** a divisão F70/F70B/F70C; **(09/12-1 a 09/12-4)** o que a F70C entregou e que agora a spec, o `CLAUDE.md` e a
  ajuda descrevem;
- **(16/11-4)** o seed com duas empresas continua no backlog.

## Estado de partida: os 18 fatos medidos (09/12/2026, ~13:30)

1. **O estado.** `main` em `ca5e9ae3` (o merge do PR #119, o fecho da F70C), árvore limpa, tag `v1.82.0` publicada. A última
   migration é a `0247`: esta fase começa na **`0248`**. Versão **`1.83.0`**.
2. **A ficha e as notas.** A ficha F71 está em `PLANO-MULTIEMPRESA.md:2427`: a spec, a `PLANEJAMENTO.md`, a `ARQUITETURA.md`,
   o `docs/README.md`, o escopo de `/versoes`, o índice de `DECISOES.md` e a trava `docs-vivos.test.ts`. Fora dela: reescrever
   as ~5.900 linhas da ajuda. As frases velhas que outras fases listaram e deixaram de propósito para cá estão em notas
   espalhadas:
   - dentro da própria ficha: F67 (13/11), F67B (16/11), F69 (01/12), F69B (04/12) e F70B (08/12);
   - em outras fichas: F67C → F71 (`:1275`), F68 → F71 (`:1412`), F68B → F71 (`:1581`), a de origem da F70C (`:2327`) e a
     F70C (`:2295`);
   - no `RELATORIO-F70C.md` §1.4 e §15.

   Somadas, são umas 35 frases. O §10 do plano tem os itens 2 (a ajuda) e 4 (`/versoes`) em aberto: as decisões 09/12-6 e
   09/12-5 os respondem. Os itens 1 e 3 já foram respondidos (08/12-2 e 08/12-3).
3. **O `CLAUDE.md` da raiz**: 107 linhas e 14.298 bytes. A linha 1 diz "Sistema interno de controle de ativos de TI da WAP (5
   filiais)". O "Modelo de acesso" é um parágrafo de uma linha só que descreve o sistema de antes da virada:
   - "**Login** = domínios corporativos (`src/lib/auth/dominios-email.ts`)";
   - "quatro cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`";
   - "**Todo logado ATIVO lê tudo**" e "dev/admin escrevem em todas as filiais";
   - "`e_dev()` = só dev";
   - "**Só o dev:** trocar e-mail, … conceder/revogar o cargo dev";
   - o visualizador com "hash `scrypt` **nativo**", "cookie httpOnly, só `/relatorios/**`" e "client administrativo
     (`resolverAcessoRelatorio`)".

   A regra 2 diz "identidade do ativo é **por filial**" e "recusando par de qualquer filial" sem a empresa. As convenções dizem
   "Patrimônio no formato canônico (`WAP0004491`)" sem a régua da empresa.
4. **O mapa do `CLAUDE.md` não bate com o disco.**
   - `src/app` tem `r/` (a porta pública) e `api/`, e o mapa não cita nenhum dos dois.
   - O mapa cita `relatorios/acesso` como rota pública de topo, mas ela mora em `src/app/(app)/relatorios/acesso/page.tsx`
     e é o endereço antigo, que leva a `/r/<slug>/relatorios/acesso`.
   - Há **15** `CLAUDE.md` aninhados no disco e **14** na lista: falta `src/lib/relatorios/montagem/CLAUDE.md`. Por isso a
     regra "PARE e reporte" dispara ao começar esta ordem. **O descompasso é conhecido, e corrigi-lo é trabalho desta fase:
     não pare por ele.** Pare só se achar outro.
   - Os topos de `src/lib` (25 diretórios) e de `src/components` batem com o mapa.
5. **A spec**: 486 linhas, "v1.1 · 09/07/2026".
   - O status diz "**nenhum código gerado ainda**", e o cabeçalho de escopo da F59 está logo abaixo.
   - "filial/filiais" aparece 181 vezes e "empresa" 4.
   - Ela já carrega emendas no corpo: a F7 e a §10.2, a F7F à F7H e a revogação do "nível único" na §3 (`:71`).
   - As seções: §1 contexto (as planilhas e as filiais da WAP), §2 objetivos, §3 usuários e perfis, §4 a máquina de estados,
     §5 o modelo de dados, §6 as telas, §7 os relatórios, §8 as regras, §9 a stack, §10 a carga, §11 as fases, §12 os riscos,
     §13 as perguntas em aberto e o glossário.
6. **A `PLANEJAMENTO.md`**: 180 linhas, "v1.0 · 09/07/2026", com a frase "Nenhuma linha de código antes deste plano ser
   validado pelo Johnny". É a nº 2 da autoridade. O §1 traz os princípios de julho ("Os dados reais só entram quando a WAP
   quiser"), o §2 a stack e o §4 as fases de julho.
7. **A `ARQUITETURA.md`**: 424 linhas. O §2 e o §4 **já foram reescritos em 22/09/2026** (a reauditoria, item AF; a nota está
   na linha 51). A ficha manda corrigir o "nível único / `USING (true)`" ali, mas isso já está feito: é uma divergência medida.
   A F70C atualizou o §4 (os estados da membership) e o §10.
8. **O `docs/README.md`**: 370 linhas.
   - A tabela de documentos vivos tem 15 linhas.
   - O "Catálogo" tem `SYSTEM-DESIGN-ACERVO-2026-08-31.md`, `PLANO-PRODUTO-MULTIEMPRESA.md` e `prompt-produto-f0-fundacao.md`,
     todos já com o cabeçalho de "catálogo de requisitos".
   - A "Exploração" tem `PLANO-ESPELHO-SHAREPOINT.md` e `ROTEIRO-ESPELHO-ENTRA.md`, que não tratam de multiempresa, embora a
     ficha os ponha na mesma frase dos outros.
   - O "Histórico" virou diário: dois parágrafos de uma linha só, com **9.674** e **5.154** caracteres. A regra 3 do próprio
     índice diz que "documento vivo não vira diário".
9. **A `DECISOES.md`**: 15.992 linhas e umas 587 entradas `## AAAA-MM-DD · F… · título`, sem índice. O índice da
   documentação a declara "append-only, nunca reescrito", e 143 arquivos de `src/`, `supabase/` e `scripts/` a citam pelo nome.
10. **A página Versões.**
    - `src/app/(app)/versoes/page.tsx` tem 138 linhas e lê só o registry. O comentário dela diz "Leitura livre para qualquer
      perfil ativo".
    - Chega-se a ela pelo badge do rodapé da sidebar (`rodape-sidebar.tsx`), pela paleta de comandos (`paleta-comandos.tsx:225`,
      sem `soAdmin`) e pela página de ajuda `versoes-do-sistema`.
    - O `src/lib/versoes/registry.ts` tem 1.519 linhas e 125 entradas. "WAP" aparece 20 vezes, "Linhares" 2, "Matriz" 1 e
      "Stefanini" 1, e a `1.82.0` diz "Para quem trabalha na WAP, a lista e os textos continuam os mesmos."
    - `registry.test.ts` proíbe 21 termos de desenvolvedor e nenhum nome de cliente. `sem-sigla.test.ts` isenta o registry.
11. **A data de entrada de uma empresa não chega ao app.**
    - `empresas` tem RLS ligada e **zero policy** (0152: "ninguém lê pela sessão").
    - A coluna `created_at` existe. A WAP foi inserida pela própria `0152` com o `created_at` da hora do apply: 22/09/2026 em
      produção (F62).
    - `contexto_com_marca` (`EmpresaDoContexto` em `src/lib/empresa/contexto.ts`) não devolve data.

    Logo, "desde a criação", sozinho, esconderia da WAP as versões de 09/07 a 22/09, e a data só chega ao app por uma função
    nova.
12. **A ajuda e a F70C.**
    - `src/lib/ajuda/conteudo/` tem 39 arquivos, com ~6.000 linhas de conteúdo fora dos testes.
    - `DOMINIOS_TEXTO` (de `dominios-email.ts`) é importado em 6 arquivos de conteúdo (acesso-e-sessoes, administracao,
      limites-e-atalhos, mensagens-de-erro, problemas-import-e-acesso, usuarios-e-senhas) e em 3 testes (comecar, gestao,
      referencia): 19 ocorrências fora dos testes, contando os imports.
    - "Tirar da empresa" não tem prosa. A única frase sobre tirar é anterior à F70C: `usuarios-e-senhas.ts:330`, "Para tirar
      o acesso de quem saiu, use "Desativar"…".
    - A aba "Domínios" não tem prosa.
    - A lista de ações da Auditoria já sai de `ACOES_ADMIN` (`gestao.test.ts:694`), com os três verbos novos.
13. **"WAP" como nome da empresa na ajuda**: umas 14 linhas em 8 arquivos (por `grep`; remeça).
    - Onde: `comece-aqui:28`, `manutencao:64` e `:144`, `mapa-das-telas:80` e `:113`, `relatorio-ao-vivo:57`,
      `status-do-ativo:23`, `tipos-de-movimentacao:36`, `transferir-defasar-descartar:27`, `:71`, `:78`, `:80` e `:81`, e
      `acesso-e-sessoes:146`.
    - Várias citam um rótulo da tela que, desde a F70B, já mostra a sigla da empresa: `kpi-tiles.tsx`, "posse {sigla}", e a
      marca.
    - Ficam: os exemplos de patrimônio (`WAP0001234`, `NB-WAP0001234`, "wap 1234"), que são o exemplo do formato, e os nomes
      de filial usados como exemplo ("Matriz" 3 vezes, "Linhares" 2).
14. **`src/lib/identidade/sem-sigla.test.ts`.**
    - `ISENTOS` tem `src/lib/ajuda/`, com o motivo "a ajuda cita a empresa de propósito (decisão da F56, 12)", e o registry.
    - `PERMANENTES` conta 3 literais, e um deles é `src/lib/auth/dominios-email.ts`, com destino F71.
    - `espelho-dominios.test.ts` garante que nada de `src/` fora da ajuda e dos testes importa o espelho.
15. **O espelho.** `DOMINIOS_OPERADOR` (os 3 domínios da WAP) é o seed da `0218`, e `src/lib/validators/dominios-sql.test.ts`
    o compara com ele. `src/lib/auth/CLAUDE.md:10` diz "**só para a ajuda** (até a F71)".
16. **As frases revogadas nos documentos vivos**, por `grep -F` (remeça; parte delas é citação histórica dentro de emenda):
    - "nível único": spec 2, `ARQUITETURA` 1, `MATRIZ` 4, `ADR-002` 1, `ADR-001` 4;
    - "USING (true)" e "using (true)": `ARQUITETURA` 1, `ADR-001` 2, `RUNBOOK-BANCO` 3, `MATRIZ` 1, `ADR-002` 2, `DIVIDA` 1;
    - "lê tudo": `CLAUDE.md` 1, spec 1, `ARQUITETURA` 1, `DIVIDA` 1;
    - "dev ⊃ admin": `CLAUDE.md` 1, spec 1, `ARQUITETURA` 1, `ADR-002` 2, `DIVIDA` 1;
    - "scrypt": `CLAUDE.md` 1, spec 3, `ARQUITETURA` 2, `RUNBOOK` 2, `MATRIZ` 6, `ADR-002` 4;
    - "e_dev()": `CLAUDE.md` 1, spec 1, `ARQUITETURA` 1, `RUNBOOK` 2, `MATRIZ` 3, `ADR-002` 9, `DIVIDA` 1;
    - "nenhum código gerado": spec 1;
    - "dominios-email.ts": `CLAUDE.md` 1, spec 1, `ARQUITETURA` 3, `RUNBOOK` 1, `MATRIZ` 4.

    `docs-vivos.test.ts` não existe.
17. **A linha de base.**
    - O CI da F70C: 348 arquivos e 10.544 casos; 85 roteiros com 1.746 asserções; o injetor em 243/243. Na F69B, a suíte, o
      lint, o typecheck, o build e o contraste levaram juntos cerca de 8 min.
    - As 13 checagens estão travadas. A 14ª ficou fora do alarme (ensaio 1, produção 0 na F70C).
    - A Parte B segue vermelha pelos dados do #84, não por fase.
18. **As pendências do Johnny** (o cadastro público, as senhas no formato antigo, `VIEW_SESSION_SECRET`, as issues #103 e
    #84) não são desta fase. Elas só entram no relatório como lembrete.

## As frentes, e por que nesta ordem

- **A: o censo e o "antes".** Nada se reescreve sem a tabela de cada frase velha com o destino dela, e sem a medição das
  versões e da ajuda.
- **B: as travas, vermelhas antes da correção.**
- **C: o banco**, com uma função de leitura, aditiva, aplicada antes do deploy.
- **D: o app**: Versões por empresa, a ajuda e o espelho.
- **E: os roteiros, o rollback e o injetor.**
- **F: os documentos**, o coração da fase, escritos depois do código congelado em comportamento, para descreverem o que
  existe.
- **G: o fechamento.**

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F71 do `docs/PLANO-MULTIEMPRESA.md` (§7): os documentos alcançam o sistema. Ao terminar:
- `docs/ESPECIFICACAO.md`, a autoridade nº 1, descreve o sistema de hoje. A camada de empresa entra como parte dela, com o
  vocabulário final. O cabeçalho de escopo da F59 e o "nenhum código gerado ainda" saem, e o contexto de origem (as planilhas
  da WAP) fica marcado como contexto de origem. A `PLANEJAMENTO.md` e a `ARQUITETURA.md` acompanham: nenhuma frase delas
  descreve o sistema errado;
- o `CLAUDE.md` da raiz está enxuto e verdadeiro (09/12-7), e não ficou maior que os 14.298 bytes de hoje:
  - o modelo de acesso de hoje cabe em poucas linhas, com ponteiros para o `ADR-002` e a `ARQUITETURA.md` §4;
  - cada frase velha das notas F67 a F70C tem destino;
  - o mapa e a lista de aninhados batem com o disco;
  - a numeração e o sentido das regras permanentes ficam iguais.

  Os aninhados cujo contrato mudou acompanham;
- `docs/README.md` está reclassificado, com o histórico em forma de índice e não de diário, e `DECISOES.md` tem um índice por
  fase, gerado e travado, sem reescrever uma linha da ata;
- a página Versões é por empresa (09/12-5). A plataforma vê tudo, a empresa de origem (a WAP) vê tudo, e uma empresa criada
  depois vê as versões a partir da data em que foi criada, com um estado vazio honesto. A data vem de uma função de leitura
  nova, com guarda (42501). As entradas da `1.83.0` em diante não nomeiam cliente, com trava;
- a ajuda (09/12-6) tem a prosa de "Tirar da empresa" e da aba "Domínios". O texto dos domínios aponta para a aba, e nenhuma
  frase usa "WAP" como nome da empresa (os exemplos de patrimônio continuam). A isenção da ajuda em `sem-sigla.test.ts` vira
  uma trava contada, e `dominios-email.ts` sai de `src/` ou deixa de ter literal de domínio (`PERMANENTES` cai de 3 para 2);
- duas travas novas: `docs-vivos.test.ts` (nenhum documento vivo descreve o sistema com uma frase revogada; a lista de vivos
  sai do índice) e a do mapa do `CLAUDE.md` (aninhados, topos de diretório e o teto de bytes). As duas nascem vermelhas e
  terminam verdes;
- a ficha F71 está reescrita com o escopo real, o §10 com os itens 2 e 4 respondidos, e as notas para a F72 e a F73.

Uma run, um PR de código e documentação, e um PR só de documentação pós-deploy, com a tag. Não há contração: a função é nova e
nenhuma forma de retorno muda. Versão `1.83.0`, migration `0248`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0, §1, §3 e §4, com as regras comuns;
  - a ficha **F71** (`:2427`) e todas as notas do fato 2, que são o inventário das frases velhas;
  - as fichas **F72** e **F73**, para saber o que NÃO antecipar;
  - o **§10**, as pendências.
- `docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md`: o cabeçalho, com os **18 fatos medidos** e as decisões
  09/12-5 a 09/12-7. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md` (não se edita) e **todos os 15 aninhados**: esta fase reescreve o mapa deles.
- `docs/README.md` inteiro, com as regras para quem escreve documentação no fim. As regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- Os documentos a emendar: a `ESPECIFICACAO.md` inteira, a `PLANEJAMENTO.md`, a `ARQUITETURA.md` e o `ADR-002`. O ADR é a
  fonte do porquê do modelo de acesso, §13 a §26.
- **Os moldes:**
  - a **F59**: o cabeçalho de escopo da spec que sai agora;
  - a **F35** e o `src/lib/versoes/CLAUDE.md`: o registry, a regra 8 e os dois testes;
  - a **F61** e a **F70B**: os pontos de injeção, `src/lib/identidade/sistema.ts`, `sem-sigla.test.ts`, `sem-literais.test.ts`,
    a prévia estática e as fotos;
  - a **F70C**: o espelho dos domínios, a aba "Domínios", "Tirar da empresa", `dominios-texto.ts` e
    `espelho-dominios.test.ts`;
  - a **F69B** e a **F70**: as funções de conjunto, com o ramo da plataforma; o contexto da sessão; a porta única de RPC; a
    fixture de duas empresas numa transação desfeita no ensaio.
- O código, nesta ordem:
  - as migrations `0152` (`empresas`), `0157` e `0225` (as funções de conjunto), `0238` (`contexto_com_marca`) e `0244` (o
    molde de uma função nomeada com guarda);
  - `src/lib/versoes/**`, `src/app/(app)/versoes/page.tsx`, `src/components/layout/{rodape-sidebar,paleta-comandos}.tsx`;
  - `src/lib/empresa/{contexto,identidade}.ts` e `src/lib/auth/acesso.ts` (onde a sessão sabe se é plataforma);
  - `src/lib/ajuda/**`: o registry, o conteúdo e os testes;
  - `src/lib/auth/{dominios-email,dominios-texto}.ts` e os testes, `src/lib/validators/dominios-sql.test.ts` e
    `src/lib/identidade/*.test.ts`;
  - `supabase/tests/` (os catálogos, `_asserts.sql`, o molde do roteiro da `0244`) e `supabase/rollback/F70C-desfaz.sql`;
  - `scripts/smoke/{smoke-prod,linha-de-base}.*`, `scripts/perf/medir.mjs`, `scripts/db/{classificar-migration,mutacoes}.mjs`
    e `scripts/design/` (o molde da prévia).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 18 fatos, no cabeçalho desta ordem. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua
medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a `main` está em `v1.82.0`, sem trabalho aberto da F70C? Qual é a primeira migration e a versão;
- **fatos 2 e 3**: a lista completa das frases velhas, com cada nota aberta e lida, inclusive as que este cabeçalho resumiu;
- **fato 4**: o mapa contra o disco (aninhados, topos de `src/lib`, `src/components` e `src/app`, e as rotas públicas);
- **fato 11**: a `created_at` de cada empresa nos dois bancos (só a data e a contagem de empresas) e o que a sessão já sabe
  sobre ser plataforma;
- **fatos 12 e 13**: cada uso de `DOMINIOS_TEXTO` e cada "WAP" da ajuda, um a um, separando nome da empresa, exemplo de
  patrimônio e citação de rótulo da tela;
- **fato 16**: cada ocorrência das frases revogadas nos documentos vivos, separando descrição (errada) de citação histórica;
- **as 13 checagens** e a 14ª, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit da migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só num Postgres descartável (a F70B e a F70C usaram PGlite). O CI é a autoridade.
- `node scripts/perf/medir.mjs` para o tempo por rota, antes e depois do deploy, com `/versoes` incluída.
- `node scripts/design/capturar.mjs` sobre prévias estáticas com dados fictícios (nunca banco).
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f71-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase:
  - `list_projects`;
  - `restore_project`, só no ensaio e se ele estiver pausado;
  - `execute_sql`, só leitura, salvo as exceções escritas aqui;
  - `apply_migration`, `list_migrations` e `get_advisors` (segurança e performance);
  - `get_logs` e `generate_typescript_types`.
- A documentação oficial atual (regra 6), pelo Context7 ou on-line, só para o que o código novo usar: o `cache()` do React 19
  em Server Component e o `generateMetadata` do Next 16, se a página Versões mudar a forma de ler.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
- **Os 18 fatos remedidos**, com o número medido ao lado do escrito.
- **A tabela das frases velhas**. Cada frase de cada nota do fato 2, mais as que o censo achar no `CLAUDE.md` da raiz, nos
  aninhados e nos documentos vivos, ganha uma linha com:
  - o documento e a linha;
  - a frase;
  - o que é verdade hoje, com a fonte (migration, arquivo ou teste);
  - o destino: corrigida no lugar, trocada por ponteiro, marcada como citação histórica, ou "continua verdade".

  Nenhuma célula fica sem destino.
- **O censo da spec, por seção, não por ocorrência.** Para cada seção da `ESPECIFICACAO.md`, diga:
  - o que ela afirma que continua verdade;
  - o que ficou errado com a virada (o sistema "da WAP", as cinco filiais como universo, a identidade, o visualizador, o
    acesso);
  - o que é contexto de origem (as planilhas, os e-mails, os volumes de julho).

  O mesmo para a `PLANEJAMENTO.md` e para a `ARQUITETURA.md` (o fato 7: confirme o §2 e o §4 já reescritos e procure o que
  sobrou).
- **O censo das frases revogadas** (fato 16): cada ocorrência classificada como descrição errada ou citação histórica, por
  documento. Ele decide o desenho da trava (decisão 11).
- **O censo da ajuda** (fatos 12 a 14):
  - cada uso de `DOMINIOS_TEXTO`, com o texto novo;
  - cada "WAP" como nome da empresa, com a frase neutra, e conferindo se ela cita um rótulo da tela (o rótulo de hoje, lido
    no componente, manda);
  - cada exemplo de patrimônio e de nome de filial que fica;
  - cada asserção de teste que esses textos derrubam, e a asserção mais forte que a substitui (`gestao.test.ts`: "Testes só
    crescem").
- **O censo das versões**: as entradas por data, com a contagem antes e depois de 22/09/2026, e os nomes de cliente que
  aparecem nelas (a lista da trava da decisão 4).
- **O "antes" dos dois bancos, só leitura**:
  - o `created_at` de cada empresa (só a data) e a contagem de empresas;
  - as 13 checagens e a 14ª (só `chave, total`);
  - os advisors por nível e nome;
  - a última migration do ledger.
- **O tempo por rota**: a régua escrita ANTES de medir, com o critério da F70C. Depois, o "antes" de `/versoes` e de duas
  páginas de ajuda pelo `medir.mjs`.
- **As fotos "antes"**, pela prévia estática com dados fictícios:
  - a página Versões, como hoje;
  - as páginas de ajuda que a fase muda (usuários e senhas, acesso e sessões, comece aqui, transferir, defasar e
    descartar).
- `docs/PLAN-F71.md` com tudo isso, as dezesseis decisões e a ordem das migrations e do rollback, **antes do primeiro commit
  que toca `supabase/`, `src/` ou `scripts/`**.

### Frente B: as travas, vermelhas
Cada uma vermelha contra a `main` de hoje (ou contra uma sabotagem, quando a de hoje já passa), com a saída real em
`docs/f71-evidencias/B-travas/`:
- **`docs-vivos.test.ts`** (decisão 11): nenhum documento vivo descreve o sistema com uma frase revogada. Vermelha hoje no
  `CLAUDE.md` e na spec.
- **A trava do mapa do `CLAUDE.md`** (decisão 10). A lista de aninhados é igual ao conjunto de `CLAUDE.md` no disco, os topos
  de `src/lib`, `src/components` e `src/app` aparecem no mapa, e o arquivo está no teto de bytes. Vermelha hoje (fato 4).
- **A linguagem neutra das versões** (decisão 4): nenhuma entrada acima da `1.82.0` nomeia cliente. Ela passa hoje, então a
  prova é a sabotagem C.
- **O filtro das versões** (decisão 2). A função pura: a empresa de origem vê tudo, uma empresa nova vê a partir da data
  dela, a plataforma vê tudo e o vazio é vazio. Vermelha até a função existir.
- **O roteiro SQL da função nova** (decisão 1): a guarda com 42501, a origem e a empresa nova. Vermelho no CI antes da
  `0248`.
- **A ajuda** (decisões 12 e 13): a prosa de "Tirar da empresa" e da aba "Domínios" existe, nenhuma lista de domínios da WAP
  aparece, e nenhum "WAP" como nome da empresa. A isenção `src/lib/ajuda/` de `sem-sigla.test.ts` dá lugar a uma regra
  contada. Vermelha hoje.
- **O espelho**: `PERMANENTES` com 2 entradas. Vermelha enquanto o literal de `dominios-email.ts` existir.
- **O índice de `DECISOES.md`** (decisão 9): ele reflete o arquivo. Vermelha até o índice existir.

### Frente C: o banco (migration `0248`)
- Uma migration, **ADITIVA**: a função de leitura da data de entrada (decisão 1), `security definer`, `stable`, só para
  `authenticated`, com `revoke` de `public, anon`. Leva o cabeçalho de classe validado, o rollback no rodapé e o `db:lock` no
  mesmo commit.
- Nenhuma coluna nova, nenhuma policy, nenhuma linha. Se a sua medição mostrar que a regra exige coluna, ela vira decisão
  escrita: `add column` sem default para as linhas existentes, nenhum backfill, e o porquê na ata.
- Os catálogos que contam funções e `security definer` (a lista de `definer`, o conjunto `anon`, as funções com parâmetro de
  empresa e guarda) acompanham, com o número antes e depois. Os tipos (`database.ts`) mudam só nisso.

### Frente D: o app
- **A página Versões** (09/12-5):
  - o filtro como função pura em `src/lib/versoes/`;
  - a leitura da data pela porta única de RPC, com forma Zod estrita, numa query de `src/lib/queries/`;
  - a página: plataforma vê tudo, sem chamar a função; membro chama a função com a empresa ESCOLHIDA; nulo → tudo; data → só
    as entradas com `data` maior ou igual a ela; vazio → o estado vazio (decisão 3);
  - o comentário "Leitura livre…" reescrito;
  - a página de ajuda `versoes-do-sistema` dizendo, em linguagem de operador, que cada empresa vê o que mudou desde que
    começou a usar o sistema.

  O badge do rodapé e o item da paleta não mudam: todo mundo vê o número da versão no ar e chega à página.
- **A ajuda** (09/12-6), pelo censo da Frente A:
  - a prosa de "Tirar da empresa" em `usuarios-e-senhas`. A frase de `:330` passa a distinguir desativar (reversível pelo
    "Reativar") de tirar (sai da lista, o nome fica no histórico, volta pelo convite);
  - a prosa da aba "Domínios": quem vê, quem muda e o que muda no convite;
  - o texto dos domínios, nos 6 arquivos, apontando para a aba;
  - as frases neutras.
- **O espelho** (decisão 13): `dominios-email.ts` sem consumidor. A comparação com o seed da `0218` vai para onde ainda faz
  sentido, ou sai se o CI de banco (`dominios_login.sql`) já a cobre. Isso vale também para `espelho-dominios.test.ts`,
  `dominios-email.test.ts` e o `src/lib/auth/CLAUDE.md`.
- **A trava da sigla**: `ISENTOS` sem `src/lib/ajuda/`, e no lugar a regra contada da decisão 12.

### Frente E: os roteiros, o rollback e o injetor
- Um roteiro SQL da função, no molde da `0244`, com uma fixture de duas empresas fictícias (nomes e domínios `.example`):
  - um membro da origem recebe nulo;
  - um membro da empresa nova recebe a data dela;
  - um membro de uma pede a da outra e recebe 42501;
  - quem não é membro de nada recebe 42501;
  - a plataforma recebe o valor de qualquer uma.
- `supabase/rollback/F71-desfaz.sql`: o drop da função, ensaiado no Postgres do CI até a impressão de antes da `0248`. A ordem
  de rollback é ele ANTES do `F70C-desfaz.sql`. Os rollbacks da F62 à F70C são medidos com a F71 no lugar.
- O injetor (decisão 14): o teto `243 → N` exato, com o porquê datado.

### Frente F: os documentos
1. **A `ESPECIFICACAO.md`** (a ficha, e a decisão 5 para a forma):
   - a camada de empresa entra como parte da spec, com o vocabulário final: empresa (nome, sigla, cor na moldura, régua do
     patrimônio, emissão de termo), filial dentro da empresa ("filial" para todas, 08/12-2), o vínculo por empresa (ativo,
     desativado, tirado), os cargos por empresa (`admin ⊃ operador ⊃ consulta`, com o operador pelas filiais vinculadas), a
     plataforma (o suporte do sistema), a empresa da sessão, os domínios de login por empresa, a porta pública por empresa,
     a identidade do ativo, o Storage e o termo por empresa, o Consolidado sem mistura e as versões por empresa;
   - cada fato sai do código, das migrations e do `ADR-002`, nunca de memória;
   - o que ainda não existe fica dito como tal: a segunda empresa real; criar empresa só por migration, sem tela; as telas
     sem sessão com a marca da WAP até a F73; a retenção;
   - o cabeçalho F59, o "nenhum código gerado ainda" e a versão do documento atualizados;
   - as "Perguntas em aberto" apontam para o §10 do plano.
2. **A `PLANEJAMENTO.md` e a `ARQUITETURA.md`** pelo censo: o que é vivo diz a verdade de hoje, e o que é de julho fica
   marcado como histórico, sem apagar (decisão 6). A ficha manda corrigir o §2 e o §4 da `ARQUITETURA.md`, mas eles já estão
   corrigidos: diga isso na ata e no relatório. O §10 ganha "quero mudar quem vê as versões → …" e "quero escrever na
   ajuda sobre a empresa → …".
3. **O `CLAUDE.md` da raiz** (09/12-7, decisão 10):
   - a linha 1 descreve o produto como ele é (multiempresa, com a WAP como primeira empresa e única em produção até a F73).
     A contagem de filiais é medida, e o nome do sistema vem de `src/lib/identidade/sistema.ts`;
   - o "Modelo de acesso" é enxuto, com ponteiros;
   - a regra 2 e as convenções ficam com a empresa onde a frase de hoje está errada, sem mudar o sentido da regra;
   - o mapa e os aninhados batem com o disco;
   - "PARE e reporte" continua, agora com trava.

   Escreva você, não um subagente: é o arquivo de maior alavanca do repositório. Os aninhados cujo contrato mudou acompanham
   (`src/lib/auth`, `src/lib/ajuda`, `src/lib/versoes`, `src/components/layout`, e os que a tabela apontar).
4. **O `docs/README.md`** (decisão 8):
   - a reclassificação: vivo, plano de área, catálogo, exploração, histórico;
   - os documentos de exploração do multiempresa marcados como superados pelo plano. `PLANO-ESPELHO-SHAREPOINT.md` e
     `ROTEIRO-ESPELHO-ENTRA.md` ficam pelo que medir (fato 8);
   - o "Histórico" como índice (uma linha por fase ou por pasta de evidência), cumprindo a regra 3 do próprio arquivo, sem
     perder nenhuma informação que os parágrafos de hoje dão;
   - as seções "Antes de…" da F61 à F70C ganham a F71 (os documentos e as versões).
5. **O índice de `DECISOES.md`** (decisão 9), gerado, sem reescrever a ata.
6. **O `PLANO-MULTIEMPRESA.md`**:
   - a ficha F71 reescrita: o escopo real, as decisões 09/12-5 a 09/12-7, as divergências medidas (o §2 e o §4 da
     `ARQUITETURA.md`, a função nova) e o ✅ com a versão no título depois do fecho;
   - o §10 com os itens 2 e 4 respondidos;
   - a linha do §11;
   - as notas para a **F72** (a função nova não lê pelo piso; a `docs-vivos.test.ts` ganha as frases que a F72 revogar) e
     para a **F73** (a primeira empresa nova vê as versões a partir da data dela; as telas sem sessão; os nomes de filial nos
     exemplos da ajuda, se o cliente pedir).
7. **A `MATRIZ-REGRAS.md`**: a emenda F71, com o próximo número `R-ACC` medido. Ela fixa:
   - quem vê cada versão;
   - a guarda da função;
   - a linguagem neutra das entradas novas;
   - a ajuda sem o nome da empresa;
   - as duas travas de documento.
8. **O `RUNBOOK-BANCO.md`**: o Anexo F71 (a ordem de apply, o rollback e a posição dele na cadeia).
9. **Os índices** (`docs/README.md` e `docs/prompts/README.md`) e a **ata** em `docs/DECISOES.md`: as decisões 09/12-5 a
   09/12-7, as herdadas que esta fase aplica e as dezesseis da fase.

### Frente G: o fechamento, nesta ordem
1. `1.83.0` no `package.json`; uma entrada no `CHANGELOG.md`; e uma no topo de `src/lib/versoes/registry.ts`, a primeira sob
   a regra da linguagem neutra, com 2 a 6 mudanças em LINGUAGEM DE OPERADOR e o efeito real. Por exemplo:
   - em Versões, cada empresa vê o que mudou desde que começou a usar o sistema;
   - a ajuda explica "Tirar da empresa" e a aba "Domínios";
   - a ajuda passa a falar da sua empresa, sem nome de empresa no texto.

   Nunca "nada mudou", e nunca nome de cliente.
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit do PR que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F71.md`. Depois dele, nesse PR, só `docs/**`, `CLAUDE.md`, os aninhados e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes, o "antes" refeito;
   - depois do apply, o md5 da função igual ao do CI, o catálogo, as policies e as funções fora da fase byte a byte, e o
     conjunto `anon` igual;
   - **a prova viva, só leitura**: com as claims de um membro da WAP, a função devolve nulo; com as de uma conta sem
     membership (se houver), 42501;
   - **a fixture, numa transação que termina em ROLLBACK**: uma empresa fictícia e um membro fictício. A função devolve a
     data de hoje para ele, 42501 quando ele pede a da WAP, e nulo para a WAP. Depois, confira que as contagens de `empresas`,
     `filiais`, `membros` e `profiles` não mudaram;
   - o `notify pgrst`, os advisors, as 13 checagens iguais e o conferidor com 0 recusadas.

   Divergiu? Rollback no ensaio, causa raiz, e o ciclo de novo com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit da migration, as mesmas provas de catálogo. Depois:
   - com as claims de cada administrador vivo da WAP e de cada conta da plataforma, numa transação com rollback, a função
     devolve nulo para a WAP. Só o resultado agregado sai do banco;
   - as 13 checagens iguais;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho);
   - o conferidor contra PRODUÇÃO, com 0 recusadas;
   - os advisors e a paridade ensaio × produção do catálogo.

   Nenhuma função de escrita roda em produção. Algo reprovou? Rollback imediato, antes do diagnóstico, sem merge, com o
   registro no topo do relatório.
7. A ata e o `docs/RELATORIO-F71.md` com o que já dá para escrever. O PR sai do rascunho, e o merge acontece com os dois
   checks verdes.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.83.0` e o commit do merge;
   - o smoke com 0 falha e um marcador novo: a conta do smoke, membro da WAP, vê em `/versoes` uma entrada de julho de 2026,
     o que prova que a origem vê tudo. Nunca captura de tela;
   - o tempo por rota (`medir.mjs`), depois × antes, dentro da régua.
9. **A Parte B** do `saude.yml`, disparada à mão: a deriva sem pendente e as 13 checagens nos números travados. Número maior
   ou achado novo é bloqueio.
10. Um PR SÓ de documentação, com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.83.0` vai no merge dele, o
    commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F72**: o piso e qualquer texto de policy;
  - **F73**: o piloto, a segunda empresa real, a marca das telas sem sessão (08/12-4), desligar o cadastro público (é do
    Johnny), a retenção, a restauração por tenant e o seed com duas empresas (16/11-4).
- **O que esta ordem não autoriza:**
  - reescrever a ajuda além do censo (o resto das ~6.000 linhas fica);
  - trocar "filial" por "unidade" (08/12-2);
  - tirar os exemplos de patrimônio `WAP0001234` ou os nomes de filial dos exemplos;
  - reescrever documento datado: relatórios, `PLAN-F*`, ordens em `docs/prompts/`, atas, o conteúdo existente de
    `DECISOES.md` e as entradas antigas do `registry.ts`. O histórico das versões fica: muda só quem vê;
  - mudar o badge do rodapé, o item da paleta ou a forma de `EntradaVersao`;
  - renumerar as regras permanentes, ou mudar o sentido de uma regra ao corrigir uma frase dela;
  - editar o `AGENTS.md`;
  - pôr no `CLAUDE.md` da raiz o que já está no `ADR-002` ou na `ARQUITETURA.md` (é ponteiro, 09/12-7);
  - escrever na spec, no `CLAUDE.md` ou na ajuda uma afirmação sobre o sistema sem fonte medida;
  - nome de pessoa pela porta pública; nome de cliente nas entradas novas do registry;
  - policy nova, texto de policy, as funções de conjunto, `papel_na_empresa` e `e_plataforma`;
  - `update` ou backfill em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F70C, a trava 8 ou R-ACC-95,
    ou pôr exceção nominal sem motivo e sem contagem;
  - `.github/workflows/**` e a proteção da `main`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows e a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos. `npm run contraste` e `npm run
   verificar:actions` verdes. No CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F71.md` existe antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`, com:
   - os 18 fatos remedidos;
   - a tabela das frases velhas, sem célula sem destino;
   - os censos da spec, da ajuda, das versões e das frases revogadas;
   - as dezesseis decisões;
   - a ordem da migration e a de rollback.
3. O "antes" existe nos dois bancos, tirado antes do apply: as datas das empresas, as checagens, os advisors, o tempo por rota
   (com a régua escrita antes) e as fotos "antes". Só números, datas, nomes e textos de esquema, e hashes.
4. A `0248` é a única migration. Ela é ADITIVA, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo
   commit. Nenhuma policy mudou de texto e nenhuma linha mudou.
5. **As versões** (09/12-5):
   - um membro da WAP vê as mesmas entradas de hoje, mais a `1.83.0`, provado no smoke de produção;
   - a plataforma vê tudo;
   - uma empresa criada depois vê só as entradas a partir da data dela, provado na mesa, no CI e na fixture desfeita do
     ensaio;
   - o estado vazio existe;
   - a função recusa com 42501 quem não é membro da empresa pedida;
   - nenhuma entrada acima da `1.82.0` nomeia cliente.
6. **A ajuda** (09/12-6):
   - a prosa de "Tirar da empresa" e da aba "Domínios" existe;
   - nenhuma lista de domínios da WAP aparece;
   - nenhum "WAP" como nome da empresa, pela trava contada;
   - os exemplos de patrimônio ficam;
   - cada asserção de teste trocada foi trocada por uma mais forte e está declarada no relatório;
   - `sem-sigla.test.ts` tem `PERMANENTES` com 2 entradas e nenhuma isenção para a ajuda inteira.
7. **O `CLAUDE.md` da raiz** (09/12-7):
   - tem no máximo 14.298 bytes;
   - toda frase velha da tabela tem destino cumprido;
   - o mapa e os aninhados batem com o disco, pela trava;
   - as regras permanentes têm a mesma numeração e o mesmo sentido;
   - o modelo de acesso descrito é o do `ADR-002`, com ponteiro.
8. **A spec** descreve o sistema de hoje, sem o cabeçalho F59 e sem "nenhum código gerado ainda". Ela tem a camada de empresa
   com o vocabulário final, o que ainda não existe dito como tal, e cada afirmação nova com fonte no `PLAN-F71.md`. A
   `PLANEJAMENTO.md` e a `ARQUITETURA.md` estão alinhadas pelo censo.
9. **`docs-vivos.test.ts`**: a lista de vivos sai do `docs/README.md`, a lista de frases revogadas está escrita com o porquê,
   e as citações históricas passam só pelo mecanismo da decisão 11, contado. A sabotagem A está com saída real.
10. **O índice de `DECISOES.md`**: gerado, travado, e nenhuma linha da ata original mudou (o `git diff` de `DECISOES.md`
    mostra só o que esta fase acrescentou no fim).
11. **O `docs/README.md`** está reclassificado, com o "Histórico" como índice e nenhuma informação perdida (a revisão confere
    pasta a pasta).
12. A ficha F71 reescrita, o §10 com os itens 2 e 4 respondidos, as notas F72/F73, a emenda F71 da `MATRIZ`, o Anexo F71 do
    `RUNBOOK` e os aninhados.
13. O rollback está em `supabase/rollback/F71-desfaz.sql`, ensaiado no CI, e os rollbacks da F62 à F70C foram medidos com a
    F71 no lugar.
14. A decisão sobre o injetor está na ata. As mutações entraram, são detectadas pelo cenário nomeado, e o teto está no número
    exato.
15. Para a WAP, as telas que não são da fase continuam iguais: o tempo por rota está dentro da régua, as 13 checagens nos
    números travados, e o conferidor com 0 recusadas.
16. `package.json` em `1.83.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.83.0` foi publicada no merge do
    PR de documentação; se não foi, o motivo e o comando estão no topo do relatório.
17. As sabotagens A a I estão com saída real em `docs/f71-evidencias/`.
18. Nenhum dado real (nome, e-mail, id, patrimônio, texto de linha, a `amostra` das checagens) em migration, teste, roteiro,
    prévia, foto, evidência ou log. Ninguém abriu o `.env.local`.
19. `docs/RELATORIO-F71.md` segue o padrão da F45 à F70C, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, perto de 10,5 mil casos) e o `npm run build` rodam uma vez,
antes de congelar o SHA, e de novo só se o código mudar depois disso. Tudo o que é SQL passa pelo `banco-sem-docker` do PR, e
cada push custa CI numa cota apertada: agrupe os pushes. A trava de documento roda no Vitest; rode-a de novo depois de cada
documento grande que reescrever. Se algo falhar, corrija a causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada disto:
- pôr uma frase revogada na lista de exceções da trava para ela passar, em vez de corrigir a frase;
- marcar como "citação histórica" uma frase que descreve o sistema de hoje;
- subir o teto de bytes do `CLAUDE.md`;
- afrouxar uma asserção da ajuda sem trocá-la por uma mais forte;
- filtrar as versões pela `created_at` crua (a WAP perderia o histórico) ou esconder entradas da plataforma;
- reescrever entrada antiga do registry para ela parar de nomear a WAP;
- trocar detecção por `skip`;
- mudar uma asserção existente sem declarar no relatório.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Se a falha persistir depois de umas 3
tentativas, mude de abordagem e registre a troca.

A ordem dos portões:
1. As travas e o CI verdes liberam o apply no ensaio.
2. O ensaio com a prova viva e a fixture desfeita limpos libera o apply de produção.
3. Produção com o catálogo, a função, o smoke e o conferidor limpos libera o merge.
4. O deploy com o smoke (e o marcador de julho em `/versoes`) e o tempo por rota na régua libera a Parte B.
5. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f71-evidencias/`:
- **Sabotagem A, a frase velha de volta.**
  - "Todo logado ATIVO lê tudo" reposta no `CLAUDE.md`: `docs-vivos.test.ts` acusa.
  - "nenhum código gerado ainda" reposta na spec: acusa.
  - A mesma frase marcada como exceção sem contagem: acusa.
- **Sabotagem B, o mapa torto.**
  - `src/lib/relatorios/montagem` tirado da lista de aninhados: a trava do mapa acusa.
  - Um `CLAUDE.md` aninhado novo, numa pasta temporária de teste: acusa.
  - O `CLAUDE.md` acima do teto: acusa.
- **Sabotagem C, cliente no registry.** Uma entrada `1.83.0` com "WAP" e, à parte, com um nome de filial do censo: a trava
  acusa as duas. A mesma palavra na `1.82.0` não acusa, porque o histórico fica.
- **Sabotagem D, o filtro errado.**
  - O filtro pela `created_at` crua: a origem perde as entradas de julho, e o teste acusa.
  - A plataforma filtrada: acusa.
  - Uma empresa nova vendo entrada anterior à data dela: acusa.
- **Sabotagem E, a função aberta e a origem errada.**
  - A função sem a guarda: o roteiro acusa com as claims de um membro de outra empresa.
  - A função devolvendo a `created_at` para a origem: acusa.
- **Sabotagem F, a ajuda velha.**
  - `DOMINIOS_TEXTO` da WAP de volta numa página: acusa.
  - "posse da WAP" de volta: acusa.
  - A prosa de "Tirar da empresa" removida: acusa.
- **Sabotagem G, o espelho.** `@wap.ind.br` como literal num arquivo de `src/` fora da lista: `sem-sigla.test.ts` acusa.
- **Sabotagem H, o índice velho.** Uma entrada fictícia acrescentada ao fim de `DECISOES.md` sem regerar o índice: acusa.
- **Sabotagem I, o rollback.** `F71-desfaz.sql` devolve o catálogo à impressão de antes da `0248`. Os rollbacks da F62 à F70C,
  com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`, e os executáveis por `anon`;
  - os advisors por nível e nome;
  - as frases revogadas por documento vivo (descrição × citação);
  - os bytes do `CLAUDE.md`;
  - as linhas da spec e da ajuda tocadas;
  - as 13 checagens;
  - o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - o tempo por rota;
  - o `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F71 e as notas do fato 2, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `docs/README.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o ADR-002, o
   código existente, os moldes);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. Notas de andamento são bem-vindas,
junto com a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder
andar sem mim, e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **09/12-5, Versões**: cada empresa vê as versões desde que entrou; a WAP (a origem) e a plataforma veem tudo; as entradas
  novas não nomeiam cliente, com trava. O mecanismo é uma função de leitura nova (fato 11).
- **09/12-6, a ajuda**: a prosa de "Tirar da empresa" e da aba "Domínios"; o texto dos domínios aponta para a aba; nenhuma
  frase usa "WAP" como nome da empresa; os exemplos de patrimônio ficam. A F56-12 está revertida.
- **09/12-7, o `CLAUDE.md` da raiz**: enxuto, com ponteiros, sem crescer, com a numeração intacta.
- **Herdadas, aplicadas aqui**: 08/12-2, 08/12-3 e 08/12-4; 13/11-1, 13/11-2 e 13/11-3; 07/12-1; 09/12-1 a 09/12-4 (o que
  a spec e a ajuda agora descrevem); 16/11-4.

**As dezesseis decisões que esta fase precisa tomar por escrito:**
1. **A função da data de entrada.** O nome, a assinatura (`p_empresa uuid`) e o retorno (`date`, ou nulo para "todas").
   - A guarda, com 42501 antes de qualquer leitura. A proposta: `p_empresa = any (array (select
     public.empresas_do_membro()))`, que já tem o ramo da plataforma (0225) e não lê pelo piso, então a F72 não a toca.
   - A regra da origem, escrita como regra e não como acaso. A proposta: a empresa de menor `(created_at, id)`, a mesma
     ordem do contexto, é a origem e recebe nulo, porque a história do sistema até a virada é a dela; as outras recebem a
     data do `created_at` no fuso `America/Sao_Paulo`.
   - Escreva o caso-limite (um empate na `created_at`; a origem deixando de existir) e por que nenhum nome, slug ou
     `empresa_legada()` aparece no corpo (a catraca da F69B).
   - A alternativa, se a medição a exigir: uma coluna nova sem default para as linhas existentes. Nesse caso, o porquê vai
     na ata.
2. **O filtro e a página.** A função pura (as entradas, a data ou nulo, e se é plataforma), a comparação de datas como texto
   `AAAA-MM-DD` ou como data (escreva qual e por quê), onde a página lê a escolhida (`escolhidaDaSessao`) e onde ela sabe que é
   plataforma, e o custo: uma RPC por render de `/versoes`, memoizada por request.
3. **O estado vazio.** O texto, em linguagem de operador, quando uma empresa nova ainda não tem versão desde que entrou. O
   badge continua mostrando a versão no ar. A acessibilidade segue o molde da casa.
4. **A linguagem neutra das entradas novas.** A lista de nomes proibidos, derivada do censo e não de memória: a sigla e o nome
   da empresa que existe hoje, as filiais citadas nas entradas antigas, "Stefanini" e "Fresnomaq". O padrão de busca é o de
   `sem-sigla.test.ts` (`WAP0001234` não casa). A trava vale só acima da `1.82.0`, e o `ISENTOS` do registry em
   `sem-sigla.test.ts` fica escrito assim.
5. **A forma da emenda da spec.** Ela pode ser uma seção nova da empresa com emendas nas seções afetadas, ou uma reescrita
   das seções afetadas com o histórico marcado. Diga qual, a versão nova do documento, o que acontece com o §1 (contexto de
   origem), o §11 (as fases de julho) e o §13, e como o leitor distingue o vivo do histórico dentro do arquivo.
6. **A `PLANEJAMENTO.md`**: o que continua vivo (a stack, a definição de pronto e a estratégia de dados, se ainda valerem) e o
   que vira histórico (os princípios e as fases de julho). Diga também se ela continua nº 2 da autoridade. Se mudar, mude o
   `CLAUDE.md` e o `docs/README.md` no mesmo commit.
7. **A `ARQUITETURA.md`**: o que o censo achou além do §2 e do §4 (já corrigidos) e as linhas novas do §10.
8. **O `docs/README.md`**: as categorias, os documentos que mudam de categoria (os de exploração do multiempresa como
   superados; os dois do SharePoint pelo que medir), a forma do "Histórico" como índice e o critério de "nenhuma informação
   perdida". Diga também se os ADRs são vivos inteiros ou só no status (o texto de contexto de um ADR é datado por natureza),
   porque isso decide o que a trava varre.
9. **O índice de `DECISOES.md`.** A proposta: um arquivo gerado à parte (`docs/DECISOES-INDICE.md`), com uma linha por entrada
   agrupada por fase e a âncora do cabeçalho, por um script em `scripts/docs/` e um teste que reprova quando ele não reflete o
   arquivo. Assim `DECISOES.md` continua append-only e as 143 citações dele no código não mudam. A alternativa é o índice no
   topo do próprio arquivo; escreva por que não.
10. **O `CLAUDE.md` da raiz e a trava do mapa.** O teto de bytes (14.298 hoje; depois, o número medido, que deve cair) e o
    porquê de subir exigir ata. O que fica no "Modelo de acesso", frase a frase, e o ponteiro de cada parte que sai. A trava:
    os aninhados igual ao disco, os topos de `src/lib`, `src/components` e `src/app` no mapa, e o teto. Isso transforma o
    "PARE e reporte" em teste, sem tirar a frase.
11. **A trava `docs-vivos.test.ts`.**
    - A lista de vivos sai do `docs/README.md` (fonte única), mais o `CLAUDE.md` da raiz e os aninhados.
    - A lista de frases revogadas parte das três da ficha ("nível único", "sem papéis" e `USING (true)` como descrição do
      modelo) e das de multiempresa do censo ("todo logado ativo lê tudo", a hierarquia com `dev` como cargo de empresa,
      `e_dev()` como função existente, o visualizador `scrypt`, "nenhum código gerado ainda"), cada uma com o porquê e a
      migration que a revogou.
    - As citações históricas passam por um mecanismo só: a exceção contada por arquivo e frase, com motivo, que só encolhe
      (o molde de `PERMANENTES`), ou um marcador explícito na linha. Escreva qual e por quê.
    - Normalize a busca (caixa, acento, crase), para não reprovar por formatação nem deixar passar por ela.
12. **A ajuda sem o nome da empresa.**
    - A regra que substitui a isenção `src/lib/ajuda/` em `sem-sigla.test.ts`: a sigla só pode aparecer na ajuda como
      exemplo de patrimônio, pelo padrão, ou como citação de rótulo que a tela ainda mostra assim, contada com o arquivo.
    - A forma das frases neutras ("da empresa", "da sua empresa"), sem prometer um rótulo que a tela não tem.
    - O que acontece com "É operador da WAP? Entrar com sua conta" (`acesso-e-sessoes:146`): confira no código da porta o
      que a tela mostra hoje, e a ajuda cita o rótulo real.
13. **O espelho.** O destino de `dominios-email.ts`, de `espelho-dominios.test.ts`, de `dominios-email.test.ts` e da
    comparação com o seed em `dominios-sql.test.ts`. Escreva o que prova, depois, que os domínios da WAP no banco são os do
    seed. A proposta: o roteiro `dominios_login.sql` do CI, com os três literais no próprio roteiro SQL, onde a sigla é
    configuração e não texto de tela.
14. **O injetor.** Uma mutação por classe de trava SQL desta fase que nenhum teste de mesa já derruba. As candidatas: a
    função sem a guarda e a origem recebendo a data. Escreva o teto novo exato, ou por que uma delas não entrou.
15. **A versão e o texto do registry.** A `1.83.0` é a primeira entrada sob a regra neutra: o que muda para quem usa a WAP (a
    ajuda) e para uma empresa nova (as versões), em linguagem de operador.
16. **A prova de "só muda o que a fase põe" para a WAP.** O que cada camada prova (o smoke com o marcador de julho, a função
    nula com as claims da WAP, as fotos da ajuda antes e depois, o tempo por rota e as 13 checagens) e o que nenhuma prova.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A `main` não está em `v1.82.0`**, ou há trabalho de outra fase sem commit na árvore. Não comece a Frente C. Entregue só
  o `PLAN-F71.md` com o censo e ponha no topo do relatório o que achou.
- **O mapa tem outro descompasso além do fato 4**: um diretório de topo novo, ou outro aninhado. Isso é o "PARE" de verdade.
  Registre no topo do `PLAN-F71.md`, ponha na tabela das frases velhas com destino, e siga. Esta fase é a que corrige o mapa.
- **Uma frase velha cuja verdade de hoje você não consegue medir** (o código é ambíguo, ou há duas leituras possíveis): não
  escreva nenhuma das duas como fato. Ela vai com o destino "pendência", a pergunta escrita e a fonte que falta, e o relatório
  a lista.
- **A origem não é a de menor `created_at`** num dos bancos (outra empresa mais antiga, ou um empate): pare a Frente C e
  escreva a regra que cobre o que você mediu. Se nenhuma regra derivada servir, vá para a coluna da decisão 1, com a ata.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`. Não procure token, não leia o Gerenciador de Credenciais e não abra o `.env.local`. Sem ensaio,
  nada vai a produção: entregue tudo o que não depende de banco vivo, com o PR ABERTO e SEM merge, e o caminho B no topo do
  relatório (a migration, as provas e o rollback).
- **A transação de fixture no ensaio não desfez** (as contagens mudaram): pare as provas, apague só o que a fixture criou,
  pela chave fictícia, registre o incidente no topo do relatório e refaça com o ROLLBACK conferido.
- **O smoke não vê a entrada de julho em `/versoes`** depois do deploy, ou o tempo por rota passa da régua: reverta o deploy
  (revert do PR e deploy), registre a medição e corrija por PR novo. Não suba a régua.
- **Os números das checagens mudaram** depois da linha travada. Se foi a fase, rollback e bloqueio no topo. Se não foi (o
  dado de produção andou sozinho), registre os números (só número), não conserte nada e declare em "o que este relatório NÃO
  prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F71-desfaz.sql` que o CI ensaiou. Se o app novo já estiver no ar, o revert do PR de código e o deploy vêm
  ANTES. Se o classificador barrar, não reformule: o comando exato vai no topo do relatório.
- **O lock não veio**: tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout nem mate sessões. Depois da
  terceira, o PR fica aberto sem merge, com o comando no topo do relatório.
- **Advisor de segurança novo** depois do apply, não declarado. Se cita a função desta fase, rollback antes do diagnóstico.
  Se não cita, é lint novo da Supabase: registre e siga.
- **A sonda de deriva abre alarme** porque a migration ficou mais de 24 h no repositório sem apply: registre. O alarme fecha
  sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (o apply em produção, uma transação de prova com claims, a
  fixture do ensaio, o merge, o push da tag, o disparo de workflow, o rollback): registre, não repita, não reformule, siga no
  que não depende dela e ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt acrescenta à ficha:
- as decisões 09/12-5 a 09/12-7;
- a função `0248` (a ficha dizia "docs");
- a ajuda além do "não entra" da ficha: o censo da 09/12-6, e não a reescrita;
- a trava do mapa e o índice gerado;
- o fim da isenção da ajuda em `sem-sigla.test.ts`.

# Git e segurança
- **Branch** `f71-documentos-alcancam-o-sistema`, a partir da `main` em `v1.82.0`, com commits pequenos e frequentes: o git é
  o jeito de desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. As mensagens vão em pt-BR no padrão
  conventional (`docs(f71): …`, `test(f71): …`, `feat(f71): …`, `refactor(f71): …`, `fix(f71): …`, `chore(f71): …`).
- **Documentação primeiro.** Commite esta ordem (`docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md`) num commit de
  documentação. O `PLAN-F71.md` e as fotos "antes" vêm antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`. Se
  a prévia "antes" precisar de um arquivo novo em `scripts/design/`, ele vai num commit próprio.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. a migration `0248`, com `db:lock`;
  3. o roteiro, os catálogos e o rollback;
  4. a forma, a porta única e os tipos;
  5. as versões (o filtro, a query, a página, o estado vazio);
  6. a ajuda, o espelho e a trava da sigla;
  7. o injetor;
  8. as prévias e as fotos "depois";
  9. o índice de `DECISOES.md` (o script, o teste e o arquivo gerado);
  10. os documentos, um commit por documento grande (a spec, a `PLANEJAMENTO.md`, a `ARQUITETURA.md`, o `CLAUDE.md` com os
      aninhados, o `docs/README.md`, a ficha, a MATRIZ e o RUNBOOK);
  11. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - a `0248` está aplicada nos dois bancos, com as provas;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A evidência pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada, `supabase db push`, `migration repair`, `db reset --linked`, reescrever
  `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica, backfill;
- **nos bancos vivos:**
  - `db:seed`, `db:reset` ou `carga`;
  - em PRODUÇÃO, qualquer escrita fora do apply, das transações de prova só com a função de leitura e do rollback
    autorizado;
  - no ENSAIO, qualquer escrita fora do apply e da transação de fixture desfeita;
  - imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio, token, a `amostra` das checagens ou texto de linha (as
    datas de criação das empresas são configuração e podem aparecer);
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09); ler
  o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot,
  subir número de linha de base, editar o `AGENTS.md`.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: os censos (as frases revogadas em cada documento vivo; os usos de `DOMINIOS_TEXTO` e de "WAP" na ajuda; os
  nomes de cliente no registry; o mapa contra o disco), buscar referências e resumir logs do CI;
- **sonnet**: os rascunhos das emendas da spec, da `PLANEJAMENTO.md` e da `ARQUITETURA.md`, seção por seção, só depois que a
  tabela das frases velhas e os censos estiverem no `PLAN-F71.md`; a prosa nova da ajuda a partir do censo; os testes e o
  roteiro a partir de um desenho já escrito; a prévia e as fotos; o `docs/README.md` reclassificado;
- **opus**: a revisão adversarial final e o cético.

Ficam com você, sequenciais: a função da data de entrada e a regra da origem, o desenho das duas travas de documento, o
`CLAUDE.md` da raiz e a seção da empresa na spec. São as peças que todo o resto cita. Os rascunhos por seção e por página de
ajuda podem ir em paralelo, com conjuntos DISJUNTOS de arquivos. Você relê cada rascunho contra a fonte antes do commit:
documento é afirmação. O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, datas de criação das empresas, configurações, textos de esquema e hashes, e que
  não escreve em banco vivo;
- que dado de prévia, teste e foto é fictício (regra 2), com a empresa fictícia de domínio `.example`;
- que cada frase que ele escrever sobre o sistema tem a fonte (arquivo:linha ou migration) anotada ao lado no rascunho, e
  que frase sem fonte vai como pendência;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que tocou, `npm run
  typecheck`, `npm run lint`, e a `docs-vivos.test.ts` quando mexer em documento). Ele trabalha até terminar a parte dele,
  roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

Escreva `docs/PLAN-F71.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), faça uma revisão adversarial em contexto limpo, numa rodada só.
- Subagentes leem o código e os documentos pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F71.md` e os 19
  critérios. Eles listam todas as lacunas de correção e de requisito com arquivo:linha, evidência e severidade; estilo fica de
  fora.
- Um subagente lê a spec, o `CLAUDE.md` e a `ARQUITETURA.md` nova como um executor sem contexto, tentando achar uma frase que
  descreva o sistema errado ou que não tenha fonte.
- Um subagente opus cético tenta refutar só os achados críticos e altos.

Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Alguma frase nova da spec, do `CLAUDE.md`, da `ARQUITETURA.md` ou da ajuda afirma algo que o código ou as migrations
  contradizem? Alguma foi escrita sem fonte?
- Alguma regra permanente mudou de sentido ao ser reescrita? Alguma numeração mudou?
- A trava de documentos deixa passar uma descrição errada disfarçada de citação? Ela reprova uma citação histórica legítima?
- A WAP perde alguma versão em `/versoes`? A plataforma perde alguma? Uma empresa nova vê alguma de antes da data dela? A
  função revela algo de outra empresa?
- A ajuda ainda chama a empresa de "WAP" em algum lugar fora dos exemplos de patrimônio e das citações de rótulo contadas? A
  prosa nova promete um rótulo ou um comportamento que a tela não tem?
- Algum documento datado foi reescrito? Alguma linha antiga de `DECISOES.md` ou do registry mudou?
- O `docs/README.md` perdeu alguma informação que os parágrafos de antes davam?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (o texto de policy, as funções de conjunto, workflows, o `AGENTS.md`)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F71.md`, em pt-BR, no padrão dos relatórios da F45 à F70C, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se o MCP faltou);
- **o rollback**, sempre: o revert do PR de código e o deploy, e depois o `F71-desfaz.sql`, que vem antes do da F70C;
- **a leitura dele**: o `CLAUDE.md` novo inteiro (é o que todo agente lê primeiro, e ele precisa concordar com cada linha), a
  seção da empresa na spec, e a tabela das frases velhas com o destino de cada uma;
- **a conferência dele**:
  - entrar e abrir Versões (como plataforma, vê tudo);
  - abrir as páginas de ajuda que mudaram (a lista, com o caminho de cada uma) e ler a prosa de "Tirar da empresa" e da aba
    "Domínios";
  - confirmar que o resto da ajuda continua igual;
- as pendências que continuam dele, das fases anteriores (o cadastro público, as senhas dos gestores, `VIEW_SESSION_SECRET`,
  as issues #103 e #84), sem repetir o passo a passo;
- conferir `/api/saude` com `1.83.0` e, no dia seguinte, a Parte B do `saude.yml`;
- o `git diff v1.82.0 v1.83.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F72** (a revogação do piso de leitura, com a janela combinada); o diagnóstico do
  #84 continua como entrega avulsa; o seed de duas empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada (no mínimo o §2 e o §4 da `ARQUITETURA.md` e a
  função nova);
- as decisões do Johnny e as dezesseis da fase (aponte `DECISOES.md`);
- a tabela das frases velhas, com o destino cumprido de cada uma;
- os censos da spec, da ajuda e das versões;
- as duas travas de documento, as exceções contadas e o porquê de cada uma;
- a função com as claims, no ensaio e em produção, e a fixture desfeita;
- o smoke com o marcador, o conferidor, as 13 checagens antes e depois, as sabotagens com a saída real e a contagem final;
- os 19 critérios autoverificados;
- **uma tabela de tempo**: o início e o fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e
  quantas vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa, os documentos
  dizendo a verdade e travados, nada agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que uma empresa nova real vê as versões certas (provado com fixture no CI, na mesa e numa transação desfeita no ensaio);
  - que a spec está completa, porque a trava prova a ausência das frases conhecidas, não a presença de toda verdade;
  - que a ajuda inteira está neutra além do censo;
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F72**: o piso, com as frases que ela revogar entrando na `docs-vivos.test.ts`;
- **F73**: o piloto, as telas sem sessão (08/12-4), o cadastro público, a primeira empresa nova vendo as versões desde a data
  dela, e os nomes de filial nos exemplos da ajuda, se o cliente pedir;
- **o diagnóstico do #84** (entrega avulsa) e **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança; o `RELATORIO-F70C.md` §15 tem a lista inteira, então aponte em vez de
  copiar).

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório, documentos e comentários em pt-BR.
- Domínio em português sem acento (`empresa`, `versoes`, `desde`, `origem`, `dominio`); utilitários e infraestrutura em
  inglês, como o repositório já faz. Os nomes que o projeto fixou (`empresas_do_membro`, `contexto_com_marca`,
  `escolhidaDaSessao`, `VERSOES`, `versaoAtual`, `DOMINIOS_TEXTO`, `textoDosDominios`, `PERMANENTES`, `ISENTOS`) ficam como
  estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR e, a partir desta versão, sem nome de cliente: há teste que
  recusa as duas coisas.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F71.md existe com a tabela das frases velhas sem celula sem destino e os censos da spec, da ajuda e das versoes; package.json em 1.83.0; docs/RELATORIO-F71.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F71 reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, a migration 0248 aplicada no ensaio e em producao, a funcao da data de entrada com guarda 42501 devolvendo nulo para a WAP com as claims de producao, /versoes por empresa (a WAP e a plataforma veem tudo, a empresa nova so desde a data dela, provado na fixture desfeita do ensaio e no CI), nenhuma entrada acima da 1.82.0 com nome de cliente, a ajuda com a prosa de tirar da empresa e da aba dominios e sem WAP como nome da empresa, sem-sigla com PERMANENTES em 2, o CLAUDE.md da raiz com no maximo 14298 bytes e o mapa batendo com o disco pela trava, a spec sem o cabecalho F59 e com a camada de empresa, docs-vivos.test.ts verde, o indice de DECISOES gerado e travado sem linha antiga alterada, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha e com a entrada de julho em /versoes depois do deploy, o tempo por rota dentro da regua e a tag v1.83.0 publicada; (b) a main nao estava em v1.82.0 ou havia trabalho aberto: so o PLAN-F71.md, com o motivo no topo do docs/RELATORIO-F71.md; (c) o apply de producao nao aconteceu (classificador, lock ou divergencia): PR aberto sem merge, com o comando no topo do docs/RELATORIO-F71.md; (d) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F71.md; (e) a funcao, uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F71.md; ou (f) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F71.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~15 minutos)

Esta fase é quase toda de documentos. O banco ganha uma coisa só, uma função de leitura que diz desde quando a empresa usa o
sistema. Ela serve à página Versões. Nenhuma policy muda, nenhuma linha muda.

O efeito visível, depois do deploy, para quem usa a WAP:
- **a ajuda**:
  - a página de usuários explica "Tirar da empresa" e a aba "Domínios";
  - o texto sobre os domínios de e-mail aponta para a aba, em vez de listar os três;
  - umas 14 frases que diziam "WAP" (como "continua em posse da WAP") passam a falar da empresa;
- **Versões**: para a WAP e para você, igual a hoje, com a `1.83.0` no topo.

O que muda para você como dono do projeto: o `CLAUDE.md` da raiz é reescrito (enxuto) e a spec ganha a camada de empresa.
**Leia os dois no fim**: são o que todo agente lê primeiro.

Este arquivo já está salvo em `docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md`, **sem commit**. O agente o
commita na branch da fase. O prompt cita os 18 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você
colar o bloco.

**1. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**2. Não mexa em empresas, contas nem domínios durante a run.** Use o sistema normalmente.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A main em v1.82.0 e a árvore limpa.
git tag --list v1.82.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Produção com a mesma versão, e os alarmes #84 e #103.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE.
node scripts/smoke/smoke-prod.mjs

# gh autenticado.
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

**4. Configuração do Claude Code** (você já fez nas fases anteriores). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

Em `/permissions`, nada pode negar `git push`, `gh`, `node`, `npx tsx` nem as ferramentas do MCP da Supabase.

**5. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um. As ferramentas `execute_sql`,
  `apply_migration`, `list_migrations`, `get_advisors`, `get_logs` e `generate_typescript_types` estão ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga: são dois PRs.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e o `medir.mjs` leem o `.env.local`, que
   não vai para a worktree, e o prompt proíbe o agente de copiá-lo.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M).
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais nova).
   Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal active"
   e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na tomada
   e de tampa aberta.

**Onde o classificador de segurança pode barrar:** o `apply_migration` em produção, as transações de prova com claims, a
fixture no ensaio, o merge na `main`, o push da tag e o disparo da Parte B. Se barrar, o agente registra, segue no resto e
põe o comando no topo do relatório.

**Custo.** A parte cara é o censo (umas 35 frases velhas, as frases revogadas em 11 documentos vivos, a ajuda) e os
rascunhos dos documentos por seção. Os censos vão em haiku, os rascunhos em sonnet, e o `CLAUDE.md` e a seção da empresa na
spec ficam com o Opus. O banco é pequeno: uma função. A revisão adversarial é uma rodada só, com um cético opus só para os
achados críticos e altos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório (já existe se você usou na F70C)
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f71
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Quatro momentos para acompanhar:

1. **O plano.** `docs/PLAN-F71.md` com a tabela das frases velhas e o destino de cada uma. Se aparecer uma frase com o destino
   "pendência", é uma pergunta que vai voltar para você no relatório. Se aparecer um nome, um e-mail ou um id em
   `docs/f71-evidencias/`, interrompa a sessão.
2. **As travas vermelhas.** O primeiro push com o CI vermelho de propósito: as duas de documento, a do filtro, a da ajuda e
   o roteiro da função.
3. **O ensaio e produção.** A função nula para a WAP, a fixture desfeita com as contagens iguais, o smoke e o conferidor
   limpos.
4. **O deploy.** `/api/saude` em `1.83.0` e o smoke vendo a entrada de julho em `/versoes`.

### Ao voltar

1. **Leia o `CLAUDE.md` novo inteiro.** Ele é curto de propósito. Cada regra tem de dizer o que você quer que um agente faça
   amanhã. Se uma frase não estiver certa, corrija você mesmo (não precisa de fase) ou peça uma entrega avulsa.
2. **Leia a seção da empresa na spec** e a tabela das frases velhas no `PLAN-F71.md`.
3. **Entre e use o sistema.** Abra Versões: como plataforma, você vê tudo, igual a antes. Abra a ajuda de usuários e senhas
   e leia "Tirar da empresa" e "Domínios".
4. `git diff v1.82.0 v1.83.0 --stat`. Devem aparecer:
   - `supabase/migrations/0248_*`, `supabase/migrations.lock.json`, `supabase/rollback/F71-desfaz.sql`, o roteiro novo e os
     catálogos;
   - `src/lib/versoes/**`, `src/app/(app)/versoes/page.tsx`, `src/lib/queries/**`, `src/lib/ajuda/**`, `src/lib/auth/**`,
     `src/lib/identidade/sem-sigla.test.ts`, `src/lib/types/database.ts`;
   - `scripts/docs/**`, `scripts/db/mutacoes.mjs`, `scripts/design/**`, `scripts/smoke/**`;
   - `CLAUDE.md` (menor), os aninhados, `docs/ESPECIFICACAO.md`, `docs/PLANEJAMENTO.md`, `docs/ARQUITETURA.md`,
     `docs/README.md`, `docs/DECISOES-INDICE.md` e o fim de `docs/DECISOES.md`.

   **Não** devem aparecer:
   - migration antiga alterada; texto de policy mudado;
   - o meio de `docs/DECISOES.md`, um `RELATORIO-F*` antigo, um `PLAN-F*` antigo, uma ordem antiga em `docs/prompts/`;
   - `AGENTS.md`, `.github/workflows/**`;
   - um número que SUBIU em `scripts/smoke/linha-de-base.json`; mudança de dependência no `package-lock.json`.
5. Rode você mesmo `npm run test` uma vez.
6. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o aprendizado
   e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje viraram as decisões 09/12-5 a 09/12-7**, continuando a numeração que a F70C usou no mesmo
   dia.
2. **"Sem migration" na pergunta das Versões estava errado, e eu corrigi depois de medir.** `empresas` não é legível pela
   sessão, e a WAP "nasceu" na F62 (22/09/2026). Para a WAP continuar vendo tudo, a fase cria uma função de leitura (`0248`),
   e a regra é "a empresa mais antiga do sistema é a de origem e vê tudo". Se preferir uma coluna explícita em `empresas`, diga
   antes de rodar; o prompt já deixa o agente ir para ela se a medição pedir.
3. **A plataforma vê todas as versões em qualquer empresa escolhida**, porque é o suporte do sistema.
4. **O badge do rodapé e o item da paleta não mudam**: todo mundo continua vendo o número da versão no ar e chegando à página.
5. **Os nomes de filial nos exemplos da ajuda ("Matriz", "Linhares") ficam.** A sua escolha falou de "WAP" como nome da
   empresa. Eles vão listados para a F73, se um cliente estranhar.
6. **O índice de `DECISOES.md` é um arquivo gerado à parte**, para a ata continuar append-only e as 143 citações dela no código
   não mudarem.
7. **A `ARQUITETURA.md` §2 e §4 já estavam corrigidas** (22/09/2026). A ficha manda corrigir, e o agente só confere e registra
   a divergência.
8. **O agente reescreve o `CLAUDE.md` da raiz e você lê no fim.** Ele é a instrução de todo agente; se alguma linha não
   disser o que você quer, a correção é sua, sem precisar de fase.
