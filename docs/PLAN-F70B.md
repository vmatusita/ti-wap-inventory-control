# PLAN-F70B — A cara da empresa

> Ordem: [`docs/prompts/F70B-cara-da-empresa-ultracode.md`](prompts/F70B-cara-da-empresa-ultracode.md). Escrito em
> 08/12/2026, 11:15–12:10, na branch `f70b-cara-da-empresa` (a partir da `main` em `4bed206f`, v1.80.1), ANTES do primeiro
> commit que toca `supabase/`, `src/` ou `scripts/`. É o gabarito da revisão adversarial e sobrevive à compactação.
> Versão alvo **1.81.0**; primeira migration **0237**.
>
> O "antes" medido está em [`docs/f70b-evidencias/antes/antes-08-12.txt`](f70b-evidencias/antes/antes-08-12.txt) (os dois
> bancos, só leitura, pelos blocos de [`instrumentos.sql`](f70b-evidencias/instrumentos.sql)), com o tempo por rota em
> `tempo-antes.json` e as fotos em `antes/fotos/`. Aqui só o que decide o desenho.

**SHA de código congelado:** `d372078acdd79ea2d6b2170f977f8b4802354d55` (08/12, 13:40 — o último commit do PR de código que toca
`src/**`, `scripts/**` ou `supabase/**`, já com as correções da revisão adversarial; ata da F70B, item (u)). Depois dele, neste
PR, só `docs/**` e `CHANGELOG.md`.

---

## 1. Os 19 fatos, remedidos (08/12, 10:40–11:15)

| # | Fato da ordem | Medido | Divergência |
|---|---|---|---|
| 1 | `main` em `4bed206f`, tags `v1.80.0`/`v1.80.1`, árvore limpa; última migration `0236`; versão 1.81.0 | ✅ igual. Árvore: só a ordem (commitada em `83800184`) e `docs/f70b-evidencias/` (desta fase). Ledger: produção 220 linhas, ensaio 233, o último `mesa_grupos_materializados` nos dois | — |
| 2 | A ficha F70B curta + a ficha de origem da F70 | ✅ lidas (`PLANO-MULTIEMPRESA.md` 2027–2190) | — |
| 3 | `empresas` sem sigla; `patrimonio_digitos` 7 (CHECK 1–12); `cor_acento` anulável (CHECK hex); deny-all | ✅ 9 colunas, 10 constraints, iguais nos dois bancos; a WAP: `wap`/`WAP`/`#eda100`/7 | — |
| 4 | `contexto_da_sessao(p_empresa)`: 5 colunas; forma `strictObject`; chamado no `(app)/layout.tsx` 65 e 234 | ✅ (prosrc md5 `ad8b0832…` nos dois) | — |
| 5 | `identidadeDoSistema()` e os consumidores | ✅ 10 arquivos importam (ajuda, versoes, auth/confirm, app/layout, login, not-found, credito-autor, marca, rodape-sidebar, viewer-header); `casco-de-autenticacao`, `acesso-form` e `auth/definir-senha` usam a `Marca` com o padrão | a ordem lista `casco-de-autenticacao.tsx` e `acesso-form.tsx` como consumidores: eles usam a `Marca` (o padrão), não a função |
| 6 | `brand-amarelo*` em 37 linhas de 23 arquivos | ✅ **37 linhas, 23 arquivos** (fora de teste e do `globals.css`); `--chart-2: var(--brand-amarelo)` nos dois temas | — |
| 7 | WAP: 9,7:1 / 8,7:1 / 2,2:1 | ✅ pelo `contraste.mjs`: texto preto sobre `#eda100` **9,70:1**; `#eda100` sobre o cromo `#111110` **8,73:1**; sobre `card`/`background` claros **2,17:1** (reprova 3:1); sobre o card escuro 8,27:1, o fundo escuro 9,14:1 | — |
| 8 | Sem CSP; portais do Radix no `<body>` | ✅ nenhuma `Content-Security-Policy` | — |
| 9 | `empresas_com_modelo_de_termo()` (0192); frase em `erros.ts:393` e `erros-do-banco.ts:217` | ✅ (o registry da v1.75.x também cita a frase, `registry.ts:133`, histórico — não se reescreve) | — |
| 10 | Pontos do termo na tela | ✅ `gerar-termo-dialog`, `painel-sucesso` (renderizado em `nova-movimentacao-form.tsx:1239`), `termos-da-ficha` (`ativos/[id]/page.tsx:465`), a fila (`fila-pendencias-tabela`: a ação do tipo `termo` é "confirmar assinatura"), `tabela-saidas` (coluna "Termo", só texto), `paleta-comandos` (só alias) | — |
| 11 | A máscara: `DIGITOS_PATRIMONIO = 7`; o 7 literal duas vezes; `patrimonio.test.ts` com 41 casos | o 7 literal está **três** vezes em `patrimonio.ts` (o teto de significativos, o `padStart` de `canonicalizarPatrimonio` e o `padStart(7, '0')` de `expandirFaixa`, linha 194) e uma vez em `scripts/import/normalizar.ts:130` (`/^\d{1,7}$/`, `slice(-7)`, carga F4 — fora do app); `patrimonio.test.ts` tem **43** `it(` hoje | +1 literal; 43 casos, não 41 (os dois a mais são da F56/F61; o critério 11 vale para os 43) |
| 12 | Decisão 5 da F56: o formato só no TS | ✅ `patrimonio-sql.test.ts` exige o texto literal `{1,${DIGITOS_PATRIMONIO}}` em `deparas.ts` | — |
| 13 | 578 "filial/filiais" na ajuda, 427 asserções | 578 ocorrências; **426** `toContain(` em `src/lib/ajuda` (grep `toContain(`) | −1, contagem por método (a ordem não diz o comando); nada muda (08/12-2) |
| 14 | Frases: 40 arquivos com "WAP"; "É operador da WAP?" e "Peça à TI da WAP." | grep simples: 60 arquivos (`src/` fora de teste, sem ajuda/registry/database.ts). **O censo por AST (só literal): 27 literais em 18 arquivos** (§2.5). As frases da porta **já** saem da empresa do endereço desde a F68 (`acesso-form.tsx:60`: "Peça à TI da {empresaNome}."; "É operador…" não existe mais como literal) | a porta já está resolvida; a contagem de arquivos depende do grep — vale o AST |
| 15 | A porta: `porta`/`sessao` strictObject; `ViewerHeader` com a sigla padrão | ✅ (`publico.ts:77-83`); `porta` responde sem sessão (slug → nome) | — |
| 16 | `metadata` estático no `src/app/layout.tsx` | ✅ | — |
| 17 | Instrumentos; p50 logado entre 355 e 676 ms, mediana 410 | o "antes" de hoje (11 rodadas, `tempo-antes.json`): mediana dos p50 logados **459,3 ms** (407,7–773,0) | o ar de hoje é mais lento que o da v1.80.1 (mesmo código): a régua (§5) usa o de HOJE |
| 18 | O que a F70 deixou: trava 8 por declaração; views sem empresa; "sem mistura" não por arquivo; gatilho 32 px | ✅ `EXCECOES` 77 entradas/80 leituras (POR_ID 34, POR_FILIAL 26, GESTAO 18, VIEW_SEM_EMPRESA 2; `TETO_DAS_LACUNAS = 2`); `FILIAIS_SEM_EMPRESA` 5 arquivos sem contagem; `seletor-empresa.tsx:98` `h-8` (topo), `:99` `h-10` (menu) | — |
| 19 | Linha de base: 323 arquivos, 9.976 casos; teto 229 | **324 arquivos, 10.002 casos, verde** (`npm run test`, 08/12 11:05, 129 s); a v1.80.1 trouxe o +1/+26 (`rollback-v1-80-1.test.ts`); teto do injetor 229 | +1 arquivo/+26 casos (v1.80.1) |

**O "antes" dos bancos** (detalhe em `antes-08-12.txt`): funções 135/definer 83 (md5 `b6f2c02f…`), policies 62
(`4b479600…`), `anon` = as duas da porta, idênticos nos dois; as 13 checagens (produção: `backup_orfao` 12,
`arquivo_termo_orfao` 3, `conflito_entre_filiais` 54, `detentor_em_estado_sem_dono` 1; ensaio: `operador_sem_filial` 1);
as views de colaboradores (produção 979 linhas `5035ff5f…` e 2 `ed292ed5…`; ensaio 780 `816c2505…` e 1 `7fb11ca6…`); o
contexto conta a conta (produção 14 contas `1eb180e0…`; ensaio 5 `aa1a6564…`); os advisors (segurança: INFO
`rls_enabled_no_policy` 8, WARN `anon_security_definer_function_executable` 2, `authenticated_security_definer_function_executable`
50, `auth_leaked_password_protection` 1, iguais nos dois).

---

## 2. As tabelas-verdade

### 2.1 A IDENTIDADE

Legenda da origem: **E** = a empresa ESCOLHIDA (o contexto, no servidor); **P** = a empresa do ENDEREÇO da porta (o
pedido novo `marca`); **I** = o padrão da instância (a WAP, `identidadeDoSistema()`, 08/12-4); **produto** = igual em todas
(08/12-3). "Alfa" = empresa fictícia (sigla `ALFA`).

| Onde | Sessão? | Origem | Hoje (WAP) | Depois — WAP | Depois — Alfa | Sem sessão |
|---|---|---|---|---|---|---|
| Chip da `Marca` no topo (`app-header.tsx`, desktop e a gaveta do celular) | logado | E | `WAP` | `WAP` | `ALFA` | — |
| Rótulo da `Marca` no topo | logado | produto | `Estoque TI` | igual | `Estoque TI` | — |
| `<title>` das rotas de `(app)` (`generateMetadata` do `(app)/layout.tsx`: `default` e `template`) | logado | E | `… · Estoque TI WAP` | igual | `… · Estoque TI ALFA` | — |
| `description` das rotas de `(app)` | logado | E | `Controle de ativos de TI da WAP` | igual | `Controle de ativos de TI da ALFA` | — |
| `metadata` de `/ajuda` e `/versoes` (description) | logado | E (`generateMetadata` da página) | `…WAP` | igual | `…ALFA` | — |
| Rodapé de `/versoes` (nome + crédito) | logado | nome do sistema: produto; sigla: E | `Estoque TI WAP` | igual | `Estoque TI ALFA` | — |
| Crédito (`credito-autor`: login, pé da sidebar, `/versoes`) | todos | produto | `vmatusita` | igual | `vmatusita` | igual |
| `src/app/layout.tsx` (o `metadata` raiz) | — | I | `Estoque TI WAP` | igual | (sobrescrito pelos layouts de baixo) | `Estoque TI WAP` |
| `/login`, `/auth/confirm`, `/auth/definir-senha` (`casco-de-autenticacao`) | sem | I | `WAP` | igual | — | `WAP` (até a F73) |
| `not-found` da raiz, `error`/`global-error` sem sessão | sem | I | `WAP` | igual | — | `WAP` |
| Porta: entrada `/r/<slug>/relatorios/acesso` (`acesso-form`: chip, "Peça à TI da …") | sem (porta) | P | `WAP` / "Peça à TI da WAP." | igual | `ALFA` / "Peça à TI da Empresa Alfa." | — |
| Porta: `ViewerHeader` (chip; rótulo `Estoque TI · Relatórios`) | porta | chip: P; rótulo: produto | `WAP` | igual | `ALFA` | — |
| Porta: `<title>`/`description` (`generateMetadata` do layout novo `r/[empresa]/layout.tsx`) | porta | P | `… · Estoque TI WAP` | igual | `… · Estoque TI ALFA` | — |
| Porta: `not-found` de `/r/[empresa]` (slug inexistente) | porta | I | `WAP` | igual | — | `WAP` |
| `rodape-sidebar` (`'use client'`): versão + crédito | logado | produto | — | igual | igual | — |

Nenhum `'use client'` importa o contexto: a sigla desce por prop do Server Component (`(app)/layout.tsx` → `AppHeader` →
`Marca`; porta: layout → `ViewerHeader`/`AcessoForm`).

### 2.2 A COR

**A regra (escrita antes da tabela).** Um uso de `brand-amarelo*` é:
- **moldura** se a superfície dele é o **cromo escuro** (`--brand-dark`, o mesmo pixel nos dois temas) ou o **próprio
  acento com o texto dele**, num componente do cromo (o topo, o menu do usuário, a barra de progresso, o cabeçalho e a
  navegação da porta, a `Marca`). Passa a consumir a cor da empresa (`--marca-acento`/`--marca-acento-texto`);
- **dado** se é a cor de uma série de gráfico (o sentido de "Saídas" não pode mudar entre empresas): fica no amarelo da
  casa;
- **casa** se está no CONTEÚDO (card, aba, item de lista, ajuda, `/versoes`, admin, diálogo): a superfície acompanha o tema,
  e sobre o claro o amarelo da WAP já reprova 3:1 hoje (2,17:1) — pôr um par desses na régua mudaria o pixel da WAP. Fica no
  amarelo da casa, e a dívida de contraste vai para o backlog com o número;
- **língua funcional** (selo, âmbar de pendência, vermelho destrutivo): nenhum uso de `brand-amarelo` é dessa classe hoje
  (o âmbar é `--warning`, os selos são as nove famílias da F40); a trava garante que nenhum passe a consumir a cor da empresa.

Razão exigida: 4,5:1 texto (14 px ou 12 px bold < 18,66 px); 3:1 indicador/traço de componente (WCAG 2.1, 1.4.11, e o anel
de foco); decoração pura declarada (sem razão).

| # | Arquivo:linha | Uso | Superfície | Tipo | Razão exigida | WAP hoje | Classe |
|---|---|---|---|---|---|---|---|
| 1 | `layout/marca.tsx:38` | chip: fundo + texto | acento (o chip) | texto | 4,5 | 9,70 | **moldura** |
| 2 | `layout/app-header.tsx:114` | anel de foco do link da marca | cromo | indicador | 3 | 8,73 | **moldura** |
| 3 | `layout/app-header.tsx:171` | CTA "Nova movimentação": fundo + texto (e o hover `/90`) | acento sobre o cromo | texto | 4,5 (repouso e hover) | 9,70 / hover 8,04 | **moldura** |
| 4 | `layout/user-menu.tsx:96` | anel de foco do avatar | cromo (o vão branco do offset é parte do indicador) | indicador | 3 | 8,73 | **moldura** |
| 5 | `layout/user-menu.tsx:99` | avatar: fundo + iniciais | acento | texto | 4,5 | 9,70 | **moldura** |
| 6 | `layout/progresso-navegacao.tsx:120` | barra de progresso (3 px, `aria-hidden`) | cromo (fixa no topo) | indicador | 3 | 8,73 | **moldura** |
| 7 | `layout/progresso-navegacao.tsx:121` | brilho da barra | cromo | decoração pura | — | — | **moldura** (declarada) |
| 8 | `layout/viewer-header.tsx:44` | anel de foco da marca na porta | cromo | indicador | 3 | 8,73 | **moldura** |
| 9 | `layout/viewer-nav.tsx:57` | anel de foco das abas da porta (offset `brand-dark`) | cromo | indicador | 3 | 8,73 | **moldura** |
| 10 | `admin/admin-nav.tsx:43` | borda da aba ativa | conteúdo (tema) | indicador | 3 | 2,17 claro | casa |
| 11 | `relatorios/filial-tabs.tsx:60` | borda da aba ativa (app e porta) | conteúdo | indicador | 3 | 2,17 claro | casa |
| 12–13 | `relatorios/chips-ancora.tsx:106-107` | borda hover/ativo do chip | conteúdo | indicador | 3 | 2,17 claro | casa |
| 14–18 | `(app)/ajuda/page.tsx:61,78,107`, `ajuda/[slug]/page.tsx:126,138` | borda de hover | conteúdo | decoração (o texto identifica) | — | — | casa |
| 19 | `(app)/versoes/page.tsx:69` | borda do card da versão atual | conteúdo | indicador | 3 | 2,17 claro | casa |
| 20–22 | `ajuda/bloco-ajuda.tsx:74,75,269` | borda/fundo da dica, ícone, hover de link | conteúdo | indicador/decoração | 3 | 2,17 claro | casa |
| 23–24 | `relatorios/observacao-card.tsx:12,14` | borda + fundo 5% + ícone | conteúdo | decoração | — | — | casa |
| 25 | `(app)/relatorios/gerados/page.tsx:195` | ícone de observação | conteúdo | decoração (`MessageSquareText` ao lado do texto) | — | — | casa |
| 26 | `r/[empresa]/relatorios/(sessao)/gerados/page.tsx:109` | idem, na porta | conteúdo | decoração | — | — | casa |
| 27 | `relatorios/gerar-relatorio-dialog.tsx:166` | botão "Gerar relatório": fundo + texto | conteúdo (botão) | texto 9,70; borda 2,17 claro | — | — | casa (o botão é do conteúdo; o contorno reprova no claro) |
| 28 | `admin/importar/importar-wizard.tsx:185` | passo atual: fundo + texto | conteúdo | idem | — | — | casa |
| 29–30 | `relatorios/barras-divergentes.tsx:19,86` | série "Saídas" + legenda | gráfico | dado | 3 (escuro 8,27) | — | **dado** |
| 31–32 | `relatorios/grafico-mov-serie.tsx:42,195` | série "Saídas" + legenda | gráfico | dado | — | — | **dado** |
| 33 | `relatorios/corpo-relatorio.tsx:158` | série | gráfico | dado | — | — | **dado** |
| 34 | `relatorios/corpo-relatorio-v2.tsx:292` | série | gráfico | dado | — | — | **dado** |
| 35 | `layout/marca.tsx:16` | comentário | — | — | — | — | (texto) |
| 36–37 | `lib/layout/regra-de-tinta.ts:27,101` | a regra de tinta (texto sobre o amarelo) | — | — | — | — | (a regra; ganha o par da moldura) |
| — | `globals.css:145,348` `--chart-2: var(--brand-amarelo)` | a série 2 dos gráficos | gráfico | dado | — | — | **dado** (intocado) |

**Moldura final: 6 arquivos, 9 usos** (linhas 1–9). O resto fica no `--brand-amarelo`. Dívida de contraste para o
backlog: os usos 10–13, 19 e 20–22 sobre o claro, a 2,17:1 (exigido 3:1).

### 2.3 A MÁSCARA

A régua é o `patrimonio_digitos` da LINHA da empresa, lido pelo contexto (§3, decisão 2). Para a WAP a régua é 7 e cada
mensagem sai igual à de hoje (o prefixo de exemplo é a sigla `WAP`, decisão 10).

| Uso | Quem chama | De onde vem a régua depois | Mensagem/placeholder hoje → depois (WAP) |
|---|---|---|---|
| `patrimonio.ts` `canonicalizarPatrimonio`, `parsearLista`, `expandirFaixa`, regex canônica e de faixa | todos abaixo | parâmetro obrigatório `FormatoPatrimonio` | `(ex.: WAP0006026)` → igual |
| `validators/compra.ts:23` (regex de módulo) | Server Action `compras.ts:45` | fábrica `schemaCompra(formato)`; a action tira o formato da empresa da GUARDA | igual |
| `validators/devolucao-fornecedor.ts:46-47` (regex de módulo) | Server Action `devolucao-fornecedor.ts:39` | fábrica; empresa da guarda | igual |
| `validators/ativo.ts:130-134` `validarCorrecaoPatrimonio` | Server Action `ativos.ts` (110/166/265/329) e o Client `corrigir-patrimonio-dialog.tsx:70` | action: empresa da guarda; client: prop do Server Component (a escolhida) | `(ex.: WAP0001234).` → igual |
| `validators/movimentacao.ts:534-556` (lista do lote) | Server Action `movimentacoes.ts` (248/642) | empresa da guarda | igual |
| `queries/movimentacoes.ts:615-706` (a busca por patrimônio) | Server Component `/movimentacoes` | a escolhida (a lista é da escolhida) | igual |
| `queries/ativos.ts`, `queries/import-logs.ts` (`canonicalizarPatrimonio` na busca) | Server Components | a escolhida | igual |
| `ativos/nova-compra-form.tsx` (faixa, lista, prévia), `ativos/rascunho-compra.ts` | Client | prop do Server Component (`/ativos/nova`: a escolhida) | placeholders `WAP0006026`, `WAP0006035`, a lista `WAP0006026, ST-AAA111…` → iguais; fornecedor `WAP` → `{sigla}` (igual) |
| `movimentacoes/nova/colar-lista-dialog.tsx:282` | Client | prop | `WAP0001234\nWAP0001235…` → igual |
| `movimentacoes/devolucao-fornecedor-form.tsx:350,503` | Client | prop | `WAP0006026`, `WAP-NB-1234` → iguais |
| `ativos/editar-ativo-dialog.tsx:268` | Client | prop | `WAP-NB-1234` → igual |
| `ativos/corrigir-patrimonio-dialog.tsx:144` | Client | prop | `WAP0001234` → igual |
| `dev/destrutivo/painel-ativo.tsx:109` | Client | prop | `WAP0004491` → igual |
| `(app)/movimentacoes/page.tsx:231` | Server Component | a escolhida | `(ex.: WAP0001234 …)` → igual |
| `relatorios/use-filtros-tabela.ts` (busca livre: `canonicalizarPatrimonio`) | Client (app e porta) | prop (app: a escolhida; porta: a empresa do endereço) | — |
| `import/deparas.ts` `PATRIMONIO_EMBUTIDO_RE` `{1,${DIGITOS}}` | motor do import | a régua da empresa da FILIAL do import | — |
| `import/resolver-patrimonio.ts:98` | motor do import | idem; o exemplo continua com `prefixos[0]` do vocabulário (como hoje) | igual |
| `import/index.ts`, `plano.ts`, `vocabulario.ts`, `admin/importar/grupos-erros.tsx`, `ops-grupo.ts` | import (Server Action + Client) | empresa da filial (a página do import conhece a filial e a empresa dela) | `(ex.: WAP0004491)` → igual |
| `actions/movimentacoes.ts` (`MAX_LOTE_COMPRA`), `ajuda/conteudo` | — | não é régua (teto de lote) | — |
| `scripts/import/normalizar.ts:130` | carga F4 (fora do app) | fica (a carga global da WAP; fora do escopo) | — |

### 2.4 O TERMO

A resposta vem do banco: `emite_termo` = `e.id = any (public.empresas_com_modelo_de_termo())`, uma coluna da função nova
do contexto, por empresa alcançável. Toda tela abaixo só renderiza registros da ESCOLHIDA (F70: ficha de outra empresa vira
o aviso), então a empresa da filial do termo é a escolhida; a action `gerarTermo` continua tirando a empresa da filial e o
gatilho da `0192` continua sendo a autoridade.

| Ponto | Hoje | Depois — empresa com modelo (WAP) | Depois — sem modelo |
|---|---|---|---|
| `painel-sucesso.tsx` "Gerar termo"/"Gerar próximo termo"/"Gerar termo de devolução (N)" | botões | iguais | nenhum botão; no lugar, *"A emissão de termo ainda não está disponível para esta empresa."* |
| `painel-sucesso.tsx` "Nenhum termo pendente neste lote." / "Dá para gerar depois…" | textos | iguais | o texto explicativo no lugar dos dois (o "gerar depois" seria falso) |
| `gerar-termo-dialog.tsx` | aberto pelos botões | igual | não abre (sem botão) |
| `termos-da-ficha.tsx` "Responsabilidade"/"Devolução"/"Editar" | botões | iguais | sem os botões de gerar; o texto explicativo; os termos já gerados (se houver) continuam listados |
| `/pendencias` — linha `termo` ("confirmar assinatura") | ação | igual | a linha CONTINUA na fila (a regra de nascimento não muda); no lugar da ação, o texto explicativo |
| `tabela-saidas.tsx` coluna "Termo" | texto do estado | igual | igual (só leitura) |
| `paleta-comandos.tsx` | alias de busca | igual | igual (não gera nada) |

Fonte única do texto: `src/lib/termos/disponibilidade.ts` (`MSG_TERMO_INDISPONIVEL`), testada contra o literal do gatilho
da `0192`; `erros.ts:393` passa a importá-la. Nenhuma lista de empresas em TypeScript.

### 2.5 AS FRASES DA EMPRESA (censo por AST, só literal, `src/**` fora de teste, sem ajuda/registry/database.ts)

`coletarLiterais` (`src/lib/varredura/literais.ts`), padrão `\bWAP\b|WAP\d|WAP-|wap\.ind|Estoque TI|vmatusita|operador da|TI da`:
**27 literais em 18 arquivos** (fora os nomes internos `x-wap-*`, `wap:*`, `wap-*`, a chave `wap` de `porta-rotas.ts`).

| Literal (arquivo:linha) | Classe | Destino | WAP antes → depois |
|---|---|---|---|
| `"WAP"` (`identidade/sistema.ts:68`) | padrão da instância | mantida (08/12-4: telas sem sessão) | igual |
| `"Estoque TI"` (`sistema.ts:69`), `"vmatusita"`/site (`:78`) | produto | mantidas (08/12-3) | igual |
| `"Controle de ativos de TI da "` (`sistema.ts:77`) | pela empresa | `descricaoDaEmpresa(sigla)` (E/P) | `…da WAP` → igual |
| `"voce@wap.ind.br"` (`login/page.tsx:64`) | sem sessão | mantida (08/12-4); domínio é F70C | igual |
| `"@wap.ind.br"` (`auth/dominios-email.ts:22`) | nome interno | F70C | igual |
| `"\n Não tem a senha? Peça à TI da "` (`acesso-form.tsx:60`) | já pela empresa do endereço (F68) | P (intocado) | igual |
| `"defasados / posse WAP"` (`relatorios/kpi-tiles.tsx:59`) | pela empresa | `posse {sigla}` (E no app, P na porta) | igual |
| `"…ainda em posse da WAP como reserva…"` (`relatorios/legendas.ts:149`) | pela empresa | `{sigla}` (E/P) | igual |
| `"WAP-NB-1234"` (`editar-ativo-dialog.tsx:268`, `devolucao-fornecedor-form.tsx:503`) | pela empresa | `{prefixo}-NB-1234` (E) | igual |
| `"WAP"` fornecedor (`nova-compra-form.tsx:1368`) | pela empresa | `{sigla}` (E) | igual |
| `"WAP0006026"`, `"WAP0006035"`, a lista (`nova-compra-form.tsx:1004,1027,1040`) | máscara | `exemploPatrimonio(formato, n)` (E) | igual |
| `"WAP0006026"` (`devolucao-fornecedor-form.tsx:350`) | máscara | idem | igual |
| `"WAP0001234\nWAP0001235…"` (`colar-lista-dialog.tsx:282`) | máscara | idem | igual |
| `"WAP0001234"` (`corrigir-patrimonio-dialog.tsx:144`) | máscara | idem | igual |
| `"WAP0004491"` (`dev/destrutivo/painel-ativo.tsx:109`) | máscara | idem | igual |
| `"ainda fora do formato (ex.: WAP0004491)"`, `"WAP0004491"` (`grupos-erros.tsx:251,531`) | máscara (import) | idem, empresa da filial | igual |
| `"…(ex.: WAP0001234 ou a plaqueta…"` (`(app)/movimentacoes/page.tsx:231`) | máscara | idem (E) | igual |
| `"…(ex.: WAP0006026)"` (`patrimonio.ts:98`) | máscara | idem | igual |
| `"Patrimônio fora do formato (ex.: WAP0001234)."` (`validators/ativo.ts:134`) | máscara | idem | igual |
| `"…canônico (ex.: WAP0006026)"` (`validators/compra.ts:23`, `devolucao-fornecedor.ts:47`) | máscara | idem | igual |

Trava: a réplica da `sem-wapismo` para `src/**` com a **lista permanente contada** (os 5 literais mantidos: `sistema.ts`
×1 `WAP`, `login` ×1, `dominios-email` ×1, mais os do produto que não casam o padrão da sigla) — qualquer literal novo da
sigla fora dela reprova. `sem-literais.test.ts` continua cobrindo os consumidores da identidade.

### 2.6 AS TRAVAS tocadas

| Trava | Hoje | Depois |
|---|---|---|
| `identidade/sem-literais.test.ts` | 10 arquivos leem a fonte; proíbe `WAP`/`Estoque TI`/`vmatusita` neles | os mesmos + os layouts com `generateMetadata` e `r/[empresa]/layout.tsx`; a sigla nunca literal |
| a réplica da `sem-wapismo` para `src/**` (nova, `src/lib/identidade/sem-sigla.test.ts`) | — | 27 literais classificados; lista permanente contada |
| `patrimonio.test.ts` | 43 casos, régua implícita 7 | os 43 com `FORMATO_7` (só a CHAMADA muda: a régua vira argumento; nenhuma asserção) + régua 6 |
| `patrimonio-sql.test.ts` | o literal `{1,${DIGITOS_PATRIMONIO}}` em `deparas.ts`; nenhum corpo SQL com o formato | o texto exigido passa a ser o da régua por parâmetro; o resto igual |
| catraca da régua (nova, `patrimonio-regua.test.ts`) | — | cada chamada de `patrimonio.ts` em `src/**` passa um formato; nenhum `7` de patrimônio fora de `DIGITOS_PATRIMONIO_PADRAO`; nenhuma régua de `FormData`/`searchParams`/entrada |
| `import/sem-wapismo.test.ts` | import sem sigla | igual |
| `empresa/leitor-direto.test.ts` (trava 8) | por declaração; 77/80; teto 2 | **por consulta** (AST); `VIEW_SEM_EMPRESA` sai; teto 0 |
| `empresa/sem-mistura.test.ts` | `FILIAIS_SEM_EMPRESA` 5 arquivos | por arquivo COM contagem |
| `nada-muda.test.ts` | o que a F70 travou | intocado (verde) |
| `confinamento-viewer.test.ts`, `fronteira-viewer.test.ts` | a porta não alcança `queries/**`/contexto | verdes; a derivação da cor (`identidade/cor.ts`) é pura e entra no fecho permitido |
| regra de tinta (`dominio/cores.test.ts` §5, `regra-de-tinta.ts`) | o par do amarelo | + o par da moldura (`--marca-acento-texto` sobre `--marca-acento`) |
| consistência de classes (`regua-de-classes`) | literais | igual (nenhuma classe montada em runtime) |
| moldura × língua funcional (nova, `identidade/moldura.test.ts`) | — | só os 6 arquivos consomem `marca-acento` (9 usos contados); nenhum token de selo/âmbar/destrutivo/gráfico o consome; os 6 não usam mais `brand-amarelo` |
| derivação (nova, `identidade/cor.test.ts`) | — | varredura do cubo sRGB nos dois temas; matiz; WAP sai `#eda100`/`#000000`; nulo = padrão |
| injeção (nova, `identidade/injecao-marca.test.tsx`) | — | só hex normalizado chega ao `<style>`; a fixture malformada não chega ao HTML |
| forma do contexto (`queries/formas/auth.ts`) | 5 colunas `strictObject` | a forma nova, 9 colunas, estrita |
| porta única de RPC, mapas, conferidor | `contexto_da_sessao` | `contexto_com_marca`; o pedido `marca` |
| `lista-branca-porta.test.ts` | `k_lista` ↔ TS | + a seção `marca` |
| `migrations-f38.test.ts` `RECRIACOES_AUTORIZADAS` | — | + `0239: relatorio_publico_dados` |
| catálogos SQL: `catalogo_secdef` (`k_secdef_anon` 2 — igual), `catalogo_policies` (62, texto igual), `seguranca_catalogo`, `definer_sem_tenant` (+1 no universo), `empresa_no_acervo` (7c verde; `k_leitura_tenant` +1), `integridade_tenant` (L4 +1), `diff-tipos` (censo +3 objetos) | — | ver §4 |

---

## 3. O desenho — as 22 decisões

**1. A sigla.** Coluna nova `empresas.sigla text not null`, CHECK `empresas_sigla_formato` `sigla ~ '^[A-Z][A-Z0-9]{1,5}$'`
(2 a 6, maiúsculas e dígitos, começa por letra; recusa vazio, minúscula, acento, espaço e tamanho fora). A `0237` faz
`add column sigla text not null default 'WAP'` e, no mesmo arquivo, `alter column sigla drop default`: o default literal é
não-volátil (o PG 11+ guarda o valor no catálogo, sem reescrita e sem `update`); o classificador aceita os dois como ADITIVA
(precedente: `0206`). **Não é backfill de negócio** porque não há `update` nem linha de negócio: é a configuração de
exibição da única empresa, e um `do` de pré-condição recusa o apply se `empresas` tiver mais de uma linha (o default só
pode cair na WAP; medido: 1 nos dois bancos). Sem default permanente, a próxima empresa tem de dizer a dela (23502). A
sigla não é chave de nada: trocá-la muda só a tela (chip, título, descrição, exemplos). `config` foi descartado: a sigla
precisa do CHECK de forma, e `config` é um objeto livre.

**2. A função nova do contexto.** `public.contexto_com_marca(p_empresa uuid default null)`
`returns table (id uuid, slug text, nome text, papel public.papel_usuario, escolhida boolean, sigla text, cor_acento text,
patrimonio_digitos smallint, emite_termo boolean)`. O corpo é o da `0231` (as mesmas CTEs `alcancaveis`/`validas`/`escolha`,
a mesma ordem, a mesma escolha forjada → a primeira válida) com as quatro colunas novas lidas da MESMA linha de `empresas`
(`e.sigla`, `e.cor_acento`, `e.patrimonio_digitos`) e `emite_termo = e.id = any (public.empresas_com_modelo_de_termo())`
(lida da função, nunca copiada). **Toda linha alcançável carrega a marca e a régua** (a action e o import precisam da régua
da empresa DELES). `security definer` porque `empresas` é deny-all (sem policy, sem grant): é a única forma de lê-la, como a
`0231`; `set search_path = ''`, nomes qualificados; `STABLE`; `revoke all … from public, anon, authenticated,
service_role` + `grant execute … to authenticated`. Custo (régua escrita antes de medir): no ensaio, depois do apply,
`explain (analyze)` das duas funções como `authenticated` com as claims de um membro e de uma conta da plataforma (se houver
no ensaio; senão a do admin), mediana de 7: **novo ≤ antigo × 1,25 + 0,5 ms**. Forma Zod `LEITURA_CONTEXTO_COM_MARCA`
(`strictObject`, `cor_acento` `^#[0-9a-fA-F]{6}$` ou nulo, `patrimonio_digitos` inteiro 1–12, `sigla` no formato do CHECK)
na porta única; o conferidor ganha o ponto. O app velho não a chama: vai antes do deploy, sem janela.

**3. Produto × empresa.** Fica em `sistema.ts` (puro): o nome do sistema (`Estoque TI`), o crédito, e o PADRÃO da instância
(a sigla `WAP`), que é o que as telas sem sessão mostram. Nova função pura `identidadeDaEmpresa({ sigla })` monta
`nomeCompleto = 'Estoque TI ' + sigla` e `descricao = 'Controle de ativos de TI da ' + sigla`; `identidadeDoSistema()` =
`identidadeDaEmpresa({ sigla: SIGLA_PADRAO })` (mesmos valores de hoje). A empresa (sigla, nome, cor, régua, termo) sai do
contexto no servidor e desce por prop; nenhum `'use client'` importa o contexto. A superfície do visualizador importa só
`sistema.ts` e `identidade/cor.ts` (puros).

**4. O título e a descrição.** `generateMetadata` no `(app)/layout.tsx` (lê o `contextoDoApp()` memoizado: o mesmo `cache`
do layout, uma chamada por request) e no layout novo `src/app/r/[empresa]/layout.tsx` (lê a marca do endereço, memoizada).
O `src/app/layout.tsx` fica com o `metadata` estático do padrão (08/12-4). `/ajuda` e `/versoes` trocam o `metadata` por
`generateMetadata` (a descrição pela escolhida); `not-found` da raiz fica no padrão. A contagem "uma por request" é provada
em produção pelo `pg_stat_statements` (chamadas da função nova ÷ requests logados do `medir.mjs` ≈ 1) e pela documentação
do Next 16 (`generateMetadata` e o layout compartilham o `cache` do React no mesmo request; conferida pelo Context7, regra 6).

**5. A moldura.** A regra e a tabela do §2.2. Tokens novos: `--marca-acento` e `--marca-acento-texto` (`:root`, valores de
hoje `#eda100`/`#000000`; não repetidos no `.dark` porque o cromo não acompanha o tema — mas medidos nos dois pelo
`contraste.mjs`), mapeados no `@theme` (`--color-marca-acento`, `--color-marca-acento-texto`). Consumidos só pelos 6 arquivos
da moldura. `--brand-amarelo` fica para casa e dado (os gráficos: a série é dado).

**6. A derivação.** `src/lib/identidade/cor.ts`, pura (o que a tela mostra; vive ao lado de `sistema.ts`, importável pela
porta). Entrada: `cor_acento` cru (ou nulo). (a) Nulo ou fora de `^#[0-9a-fA-F]{6}$` → o padrão do produto (`#eda100`). (b)
Os pares (todos medidos no **hex final** de 6 dígitos, pela mesma conta do `contraste.mjs` — luminância WCAG, composição
alfa no espaço gama):
- P1 acento × cromo `#111110` ≥ **3:1** (anéis, barra);
- P2 texto × acento ≥ **4,5:1**;
- P3 texto × (acento a 90% sobre o cromo) ≥ **4,5:1** (o hover do CTA).

O texto é preto ou branco, o que passa P2 e P3 com a MAIOR razão mínima (empate → preto). Se a cor crua passa tudo, ela
sai como veio (a WAP: `#eda100`, preto — pelo mesmo caminho, sem ramo especial). Senão, a cor é convertida a OKLCH e o L é
resolvido por **busca binária** (40 iterações) mantendo o H e o C (o C cai só o necessário para caber no gamut sRGB), em dois
candidatos: (B) o menor L acima do de partida que passa P1 com texto BRANCO passando P2/P3; (A) o menor L que passa tudo com
texto PRETO (sempre existe: no topo, o preto chega a 21:1). Escolhe o de menor |ΔL|; depois de arredondar para hex, confere
de novo e, se o arredondamento derrubou um par, sobe o L em passos de 0,001 até passar. Matiz preservado: |ΔH| ≤ **3°**
quando o C da cor original ≥ 0,02 (abaixo disso a cor é tratada como cinza: o matiz não é definido, e só o L muda). A
varredura: o cubo sRGB com **passo 17** por canal (16³ = 4.096 cores, todas as combinações de `00,11,…,ff`, cantos inclusive)
mais 2.000 cores pseudoaleatórias de semente fixa (`seedrandom`), nos dois temas; o tempo é medido e escrito (alvo < 5 s).

**7. A injeção.** Um componente de servidor `<MarcaDaEmpresa marca={…} />` renderiza `<style>` com
`:root{--marca-acento:#rrggbb;--marca-acento-texto:#rrggbb}` — o texto CSS é montado SÓ a partir da saída da derivação (um
tipo `HexNormalizado`, produzido por `cor.ts` a partir de números), nunca do valor do banco. Entra no `(app)/layout.tsx`
(antes do cromo) e no `r/[empresa]/layout.tsx`. `:root` porque os portais do Radix vão para o `<body>` e herdam de lá; o
`<style>` no corpo vem depois da folha do `<head>` e vence com a mesma especificidade; os dois temas leem as mesmas
variáveis. Primeiro paint: o `<style>` chega no HTML antes do cabeçalho (sem pisca); troca de empresa: o `router.refresh()`
da action troca o texto do `<style>` e o chip no mesmo commit. As telas sem sessão não recebem `<style>` e ficam no padrão
do `globals.css`.

**8. A marca na porta.** Pedido novo `marca` em `relatorio_publico_dados` (a `0239`, `create or replace` com o corpo da
`0216` byte a byte + o ramo novo, exceção nominal em `RECRIACOES_AUTORIZADAS`): sem sessão, `slug → {slug, nome, sigla,
cor_acento}` pela lista branca nova `k_lista -> 'marca'`; slug inexistente → `{"ok": false, "recusa": "empresa"}` (a
mesma recusa do `porta`). Nenhuma função `anon` nova; `porta` e `sessao` intactos (o app velho nunca pede `marca`). O custo:
o layout novo `r/[empresa]/layout.tsx` faz UMA leitura `marca` memoizada por request; a entrada passa a usar essa leitura no
lugar do `porta` (o mesmo número de chamadas que hoje); as páginas com sessão ganham uma (em paralelo com a da sessão, por
segmento). Slug inexistente: o layout chama `notFound()` → o `not-found` da porta (padrão), sem dado.

**9. As frases da empresa.** A tabela do §2.5: cada linha com destino; para a WAP todas iguais. Trava:
`sem-literais.test.ts` + a réplica nova da `sem-wapismo` em `src/**` (`src/lib/identidade/sem-sigla.test.ts`) com a lista
permanente contada.

**10. A máscara.** `src/lib/patrimonio.ts`:
- `DIGITOS_PATRIMONIO_PADRAO = 7` (espelha o default da coluna; testado contra o texto da `0152`); `DIGITOS_PATRIMONIO` sai;
- `type FormatoPatrimonio = { readonly digitos: number; readonly prefixoExemplo: string }`, construído SÓ por
  `formatoPatrimonio(digitos, sigla)`, que confere o inteiro 1–12 (lança fora disso) e escolhe o prefixo de exemplo: a sigla
  se ela tem a forma de prefixo (`^[A-Z]{2,4}$`), senão `AB` (neutro, como a F56);
- as funções recebem o formato **sem padrão** (`canonicalizarPatrimonio(raw, f)`, `parsearLista(texto, f)`,
  `expandirFaixa(ini, fim, f)`, `patrimonioCanonicoRe(f)`), com as regex montadas por chamada a partir do inteiro conferido;
- `exemploPatrimonio(f, n)` = prefixo + `n` com zeros à esquerda até a régua (`(f, 6026)` → `WAP0006026` para a WAP);
- os validators de módulo viram fábricas (`schemaCompra(f)`, `schemaDevolucaoFornecedor(f)`), chamadas pela action com o
  formato da empresa DA GUARDA (`guarda.empresaId` → a linha dela no contexto memoizado, sem leitura nova); o import com o da
  empresa da FILIAL; a busca com o da escolhida; Client Components recebem o formato por prop de um Server Component.
- **Divergência declarada:** a ordem pede "o primeiro prefixo da empresa" nas mensagens. Medido: `import_prefixos_patrimonio`
  não tem ordem (PK `(empresa_id, prefixo)`), e a leitura do vocabulário ordena alfabeticamente — o primeiro da WAP seria
  `LEA`, e cada mensagem da WAP mudaria de `WAP0006026` para `LEA0006026`. Fica a sigla (com a forma de prefixo) como
  prefixo de exemplo; o motor do import continua com `prefixos[0]` (o comportamento de hoje).
- A ficha de origem fala em "RPC" e "CHECK de formato na coluna": fica a decisão 5 da F56 (o formato só no TS).

**11. O termo na tela.** A coluna `emite_termo` do contexto; a tabela do §2.4. Os componentes recebem `emiteTermo` por prop
(o Server Component lê a escolhida). A pendência de termo de empresa sem modelo fica na fila, com o texto no lugar da ação.
Texto de fonte única (`termos/disponibilidade.ts`) testado contra a `0192`.

**12. "Filial" × "unidade" (08/12-2).** Redação para a ata e a ficha: *"'Filial' continua sendo o rótulo para todas as
empresas. Nenhum texto de tela, de ajuda ou de mensagem muda. A troca custaria 578 ocorrências e 426 asserções da ajuda e não
tem pedido de cliente; volta à mesa na F71, com a spec."* Nota para a F71.

**13. As telas sem sessão (08/12-4).** `/login`, `/auth/confirm`, `/auth/definir-senha`, o `not-found` da raiz, `error` e
`global-error`, e o `not-found` da porta. Trava: nenhuma delas importa `@/lib/empresa/contexto` nem chama `contextoDoApp`
(varredura de import, em `sem-sessao-sem-contexto.test.ts`). Nota para a F73.

**14. O crédito (08/12-3).** Do produto, igual em todas; os comentários de `sistema.ts` e `credito-autor.tsx` passam a dizer
isso (sai a promessa "o crédito respeita a configuração da empresa").

**15. A trava 8 por consulta.** O motor passa a ler o AST (o compilador TypeScript, como `varredura/literais.ts`): cada
`.from('<tabela do universo>')` aplica a empresa só se (a) está DENTRO dos argumentos de uma chamada aplicadora
(`daEmpresa(`, `daEmpresaDaMesa(`, `recortarPorUnidade(` ou uma função do mesmo arquivo que as chama), (b) a cadeia dela foi
atribuída a uma variável e essa variável é argumento de uma aplicadora (ou reatribuída por uma) na mesma função, ou (c) a
consulta é o retorno de uma função que é passada/retornada a uma aplicadora (a herança nomeada). Uma `daEmpresa` noutra
consulta da mesma função não conta mais. O caso sintético do achado 9 nasce vermelho. As exceções que restarem são contadas.

**16. As views de colaboradores.** A regra 7c proíbe `empresa_id` em view com as oito tabelas. A partição vai numa função
`security invoker` nova, `public.textos_de_colaboradores_por_empresa()` (`stable`, `set search_path = ''`, `language sql`),
com o corpo da `0144` agrupando por **(empresa da filial, `nome_chave`)** e o `left join` de `colaboradores` por
`(c.empresa_id, c.nome_chave)`; registrada em `k_leitura_tenant` (+ as cópias), na L4 de `integridade_tenant` e no censo do
`diff-tipos`; `execute` só para `authenticated`. `v_colaboradores_textos` vira `create or replace view … as select … from
public.textos_de_colaboradores_por_empresa()` com as MESMAS 7 colunas (o app não muda de forma; para uma empresa o resultado
é o mesmo, contagem e hash). View nova `v_colaboradores_consolidacao_por_filial (ja_cadastrado, filial_id, grupos,
registros)`, lida pelo app com `recortarPorUnidade` (as unidades da escolhida) e somada; `consolidarColaboradores` filtra
pela escolhida (`recortarPorUnidade`). `v_colaboradores_consolidacao` fica para o app velho (a janela) e vai ao backlog.
`VIEW_SEM_EMPRESA` sai; `TETO_DAS_LACUNAS` a zero.

**17. As exceções da "sem mistura".** `FILIAIS_SEM_EMPRESA` vira `{ arquivo: { usos, motivo } }`, e a trava confere o número
de leituras de `filiais` sem empresa em cada arquivo = `usos` (os 5 de hoje, com a contagem medida).

**18. O gatilho do seletor no topo.** Fica em **32 px** no topo do desktop: é a linha da busca (`h-8`) e do CTA (28 px no
desktop); 40 px quebraria o alinhamento da linha; o alvo de toque (celular) é a linha do menu, já com 40 px; o WCAG 2.5.8
pede 24 px. Com uma empresa o seletor não aparece: nada muda para a WAP.

**19. A contração.** `0241_contracao_contexto_da_sessao.sql` (`-- classe: DESTRUTIVA`, como a `0217`): `drop function
public.contexto_da_sessao(uuid)`. PR próprio `f70b-contracao`, a partir da `main` com o deploy no ar e o smoke limpo. Prova:
zero referência no código e nos tipos; `pg_stat_statements` (ou `pg_stat_user_functions`, se ligado) das chamadas da antiga
parado entre duas leituras com uma janela de uso entre elas. Rollback depois dela: recriar a antiga (bloco 1 do
`F70B-desfaz.sql`) ANTES do revert do app.

**20. O injetor.** Cinco mutações (teto 229 → **234**): (M1) `contexto_com_marca` aceitando `p_empresa` fora do conjunto
(`isolamento_tenant.sql`, o forjado); (M2) a régua/marca da escolhida em todas as linhas (`contexto_com_marca.sql`, duas
empresas com réguas diferentes); (M3) o pedido `marca` respondendo a slug inexistente com a WAP (`porta_marca.sql`); (M4)
`emite_termo` sempre verdadeiro (`contexto_com_marca.sql`); (M5) a função das views sem a partição
(`colaboradores_por_empresa.sql`).

**21. A versão e o registry.** 1.81.0 (fase → MINOR). As mudanças em linguagem de operador: cada empresa vê a sigla e a cor
dela no topo e na aba; a página de relatórios aberta pela senha mostra a marca da empresa do endereço; o número de
patrimônio segue o formato de cada empresa; quem trabalha numa empresa que ainda não emite termo vê o aviso no lugar do
botão "Gerar termo"; para quem trabalha na WAP, as telas continuam as mesmas.

**22. A prova de "nada muda" para a WAP.** Pixel: a prévia `previa-f70b.tsx` da WAP antes × depois (as fotos deste
"antes"), régua zero; título e textos: a trava da identidade e a réplica da `sem-wapismo`; produção: os marcadores do smoke
no HTML (`WAP` no chip, os dois tokens da moldura com os valores de hoje no `<style>`, o título `… · Estoque TI WAP`, o botão
de termo onde estava), o conta a conta (divergência 0), as views (contagem e hash), o tempo por rota (régua do §5). O que
nenhuma prova: o pixel da produção real (não há captura de tela de produção), o hover e a animação (a prévia congela), o
leitor de tela em todo navegador.

---

## 4. As migrations e o rollback

| Ordem | Arquivo | Classe | O quê |
|---|---|---|---|
| 1 | `0237_empresa_sigla.sql` | ADITIVA | pré-condição (1 empresa); `sigla` + CHECK + `drop default`; comentário |
| 2 | `0238_contexto_com_marca.sql` | ADITIVA | a função nova + ACL + comentário |
| 3 | `0239_porta_marca.sql` | ADITIVA | `relatorio_publico_dados` com o pedido `marca` (corpo da `0216` + o ramo; `k_lista` + `marca`) |
| 4 | `0240_colaboradores_por_empresa.sql` | ADITIVA | a função invoker; `v_colaboradores_textos` sobre ela; a view nova por filial |
| 5 (PR de contração) | `0241_contracao_contexto_da_sessao.sql` | DESTRUTIVA | `drop function public.contexto_da_sessao(uuid)` |

Cada uma com `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`, o rollback no rodapé, `db:lock` no mesmo commit.

**Rollback** (`supabase/rollback/F70B-desfaz.sql`, idempotente, ensaiado por `supabase/tests/f70b_rollback.sql` até a
impressão do catálogo de antes da `0237`; os roteiros `f6x`/`f70` passam a rodá-lo PRIMEIRO):
1. **Bloco 1** — se a `contexto_da_sessao` não existe (a contração rodou): recriá-la com o corpo EXATO da `0231` e a ACL dela.
   Com o app novo no ar, roda-se SÓ este bloco primeiro.
2. O revert do PR de código e o deploy (o app volta a chamar a `contexto_da_sessao`).
3. O resto do arquivo: `v_colaboradores_textos` de volta ao corpo da `0144`; `drop view` da por filial; `drop function` da
   invoker; `relatorio_publico_dados` de volta ao corpo da `0216`; `drop function contexto_com_marca`; `drop constraint` +
   `drop column sigla`. O app velho não lê nenhuma dessas.

---

## 5. A régua de tempo (escrita ANTES de medir o "depois")

Do `tempo-antes.json` (produção, v1.80.1, 11 rodadas, 08/12 ~11:00): mediana dos p50 das 15 rotas logadas **459,3 ms**;
`/login` 52,4 ms; a porta `/r/wap/relatorios/acesso` 142,4 ms.
- a mediana dos p50 logados depois ≤ **528 ms** (1,15×);
- nenhuma rota logada com p50 > max(1,30 × o dela, o dela + 150 ms);
- a porta, pela mesma regra por rota;
- uma remedição antes de bloquear (o p95 com N=11 é ruído — memória da F66).

---

## 6. A ordem dos commits (a da ordem)

1. docs: este plano + o "antes" (feito antes de tudo); a prévia `previa-f70b.tsx` + as fotos "antes" da WAP num commit
   próprio, sem tocar o app;
2. as travas vermelhas; 3. as migrations, uma por commit; 4. roteiros, catálogos, rollback; 5. o contexto novo no app e os
tipos; 6. a identidade e o título; 7. a cor; 8. a porta; 9. a máscara (lotes); 10. o termo e as frases; 11. o que a F70
deixou; 12. as prévias e as fotos "depois"; 13. o injetor; 14. os documentos; 15. a versão.
