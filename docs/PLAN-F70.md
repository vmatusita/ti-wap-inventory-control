# PLAN-F70: a empresa da sessão

> **Estado: em execução desde 07/12/2026, à tarde.** A run da manhã parou aqui (desfecho b do `/goal`): a F69B não tinha
> fechado. À tarde, a pedido do Johnny no chat, a mesma sessão fechou a F69B (a contração `0230` nos dois bancos às 13:35 e
> 13:39, o PR #111 mergeado em `0b6acb6d`, a tag `v1.79.0`), trouxe a `main` para esta branch (`110012ca`) e refez o "antes"
> às 13:54–13:56: [`f70-evidencias/antes/antes-07-12.txt`](f70-evidencias/antes/antes-07-12.txt). O §0 e o §8 abaixo
> registram as duas medições; as tabelas-verdade (§2 a §5) e as vinte decisões (§6) valem como estão, e são o gabarito da
> execução.
>
> **Revisado.** Uma revisão adversarial (três lentes contra o código no `8359b401`, com cético nos achados críticos e
> altos) devolveu 45 achados: 1 crítico, 16 altos, 16 médios e 12 baixos. O cético não refutou nenhum: rebaixou 8 dos 16 altos
> para médio e manteve o crítico. Todos estão aplicados nesta versão, e o destino de cada um está em
> [`f70-evidencias/revisao/plano.md`](f70-evidencias/revisao/plano.md) (§12). As mudanças de desenho:
> - **o recorte da empresa:** a tela continua em "todas", e a consulta ganha a igualdade de empresa (decisão 6);
> - **os leitores diretos** que não passam pelo recorte, com uma trava nova que os conta (§2.6);
> - **a `0234`:** a fila de pendências ganha `filial_id` (decisão 11);
> - **a empresa do render viaja com o formulário** (decisão 5);
> - **a troca tem dois modos** e só grava o cookie depois de o banco confirmar (decisão 7).

Ordem: [`docs/prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) · relatório:
[`RELATORIO-F70.md`](RELATORIO-F70.md) · censo: [`f70-evidencias/censo-07-12.md`](f70-evidencias/censo-07-12.md) ·
instrumentos: [`f70-evidencias/instrumentos.sql`](f70-evidencias/instrumentos.sql).

---

## 0. A F69B: aberta de manhã, fechada à tarde

**À tarde (13:30–13:57), a F69B fechou** nesta sessão, a pedido do Johnny no chat ("veja de finalizar f69b para continuar
essa"):

| O que a ordem exige para começar | Medido depois do fecho | Fecha? |
|---|---|---|
| A `0230` nos dois bancos | aplicada no ensaio às 13:35 (ledger 227) e em produção às 13:39 (ledger 214), depois da simulação com divergência 0 | sim |
| O PR de documentação da F69B mergeado | PR #111, merge `0b6acb6d` às 13:53, com `verificar` e `banco-sem-docker` verdes | sim |
| A tag `v1.79.0` publicada | anotada no `0b6acb6d` e publicada | sim |
| Nenhum trabalho da F69B sem commit na árvore | árvore limpa; a `main` trazida para esta branch por merge (`110012ca`) | sim |
| `RELATORIO-F69B.md` sem marcador `⟨G⟩` | todos preenchidos no PR #111 | sim |

A primeira migration da F70 é a **`0231`** e a versão é **`1.80.0`**: a F69B fechou sem migration nova. A medição da manhã,
que bloqueou a run, segue abaixo como registro.

**De manhã (10:40–10:58), a F69B não tinha fechado:**

| O que a ordem exige para começar | Medido às 10:40–10:58 | Fecha? |
|---|---|---|
| A `0230` (contração da F69B) nos dois bancos | Ausente nos dois ledgers. A última aplicada é `observabilidade_sem_legada` (a `0229`). Ledger de produção com 213 linhas; ensaio com 226 | não |
| O PR de documentação da F69B mergeado | `origin/f69b-pos-deploy` em `afd1ca1e`, sem PR. Os PRs abertos são só do dependabot | não |
| A tag `v1.79.0` publicada | Ausente local e no `origin`. A última é `v1.78.0` | não |
| Nenhum trabalho da F69B sem commit na árvore | Árvore limpa. Só `docs/f70-evidencias/` (desta run) sem commit | sim |
| `RELATORIO-F69B.md` sem marcador `⟨G⟩` | Os marcadores continuam | não |

A F69B tem sessão e relatório próprios. Esta run não a fecha. O que falta e o passo a passo estão no topo do
[`RELATORIO-F70.md`](RELATORIO-F70.md).

**Consequência para os números.** A primeira migration da F70 continua sendo a `0231` e a versão `1.80.0`, se a F69B fechar
sem migration nova. Com a `0230` aplicada, produção passa a 15 memberships ativas e 19 vínculos (o fato 3), e a visão conta
a conta (§8.4) muda nas 2 contas de plataforma (sem membership). A run seguinte remede.

---

## 1. Os 19 fatos remedidos

Fonte: disco na branch `f70-empresa-da-sessao` (`b58b4136`), produção (`pbtjcalbmepmrqzprusb`) e ensaio
(`sgmvldiizsrjbxzzpmhh`) pelo MCP, só leitura. Detalhe e comandos: [`f70-evidencias/censo-07-12.md`](f70-evidencias/censo-07-12.md).

| # | A ordem diz | Medido | Divergência |
|---|---|---|---|
| 1 | A F69B não fechou; `0231`; `1.80.0` | Igual (§0) | nenhuma: é o bloqueio |
| 2 | Ledger: produção 213, ensaio 226 | 213 / 226 | nenhuma |
| 3 | 1 empresa · 17 perfis · 14 contas · 17 memberships (14 ativas) · 25 vínculos · 2 plataformas · 6 filiais · 3 domínios · 62 policies. Ensaio: 1 empresa, 5 memberships, 0 plataforma | Produção igual. Ensaio: 1 empresa, 5 perfis, 5 memberships (3 ativas), 5 vínculos, 0 plataforma, 6 filiais | nenhuma |
| 4 | `empresas` deny-all, sem policy | Confirmado: `rls_enabled_no_policy` cita `empresas` nos dois bancos | nenhuma |
| 5 | As seis funções de conjunto com o ramo da plataforma; nenhuma função de contexto | `empresas_do_membro`/`_de_escrita`/`_de_admin` (`0225`) com `union` + `where public.e_plataforma()`; `papel_na_empresa` igual desde a `0185` (a plataforma é `dev` em toda empresa que existe). Nenhuma função `^contexto` nos dois bancos | nenhuma |
| 6 | 66 chamadas em 24 arquivos; o literal fora de teste em `empresa-legada.ts` e `porta-rotas.ts` | 66 em 24 (§2.3, cada uma com a função que a contém). O literal uuid está em `empresa-legada.ts` e `legada-permanente.ts` | **diverge**: `porta-rotas.ts` tem o SLUG `'wap'` (`SLUG_EMPRESA_LEGADA`), não o uuid. O uuid em `legada-permanente.ts` é o espelho do SQL (lista permanente) |
| 7 | `getOperador` com várias leituras | `getOperador` (`acesso.ts:215`, `cache`): `getUser`, `profiles`, a RPC `papel_na_empresa`, `filiais` ativas da empresa (`:261`) e, para operador, `membros` + `operador_filiais`. O layout faz 9 leituras por request para operador e 7 para os outros. `papelAtual` e `podeEscreverFilial` têm 0 consumidores fora de teste | anotação: os dois sem consumidor saem ou ficam mortos; decisão 5 |
| 8 | `recorteDe()` universal; 18 chamadas | Universal (`RECORTE_UNIVERSAL`); **14** chamadas reais fora de teste (13 na área logada + `recorteDe(null)` na porta, `src/app/r/**`) | **diverge**: 14, não 18 (as 4 a mais da contagem da ordem são comentário e a declaração) |
| 9 | `listarFiliais` ~33 chamadas; `filiaisDoConsolidado` sem empresa | `listarFiliais`: 33 chamadas em 29 arquivos fora de teste (19 diretas na área logada + a ligação `fonte-operador.ts:743` + 2 pela interface da fonte). `filiaisDoConsolidado`: 5 usos, sem `ativo` e sem empresa. `resolverFilialPorSlug` já recorta pela empresa | nenhuma no número. Achado novo: `recusarFilialInexistente` (`pertinencia.ts:63/76`) e o slug de `gerados.ts:82` também leem `filiais` sem empresa (§2.4) |
| 10 | `Permissoes = { papel, escopoEscrita }`; paleta 681 linhas | Igual; paleta com 681 linhas; `permissoes.test.ts` com 1 exceção nominal | nenhuma |
| 11 | 3 páginas com o tempo real; `pertenceAoEscopo` sempre `true` | Igual. Assinaturas só de INSERT (`movimentacoes`, `lancamentos_item`, `anotacoes`), filtro `empresa_id=eq.<uuid>`. A fechadura é no-op porque `pertencimento.ts:48` tem `ESCOPO_UNICO = { empresa: 'wap' }` | anotação: há um **segundo** `ESCOPO_UNICO = 'wap'` em `src/lib/escopo/chave.ts:34` (`chaveDoEscopo()`), com 8 consumidores no navegador (rascunhos e "visitados" no `localStorage`). Com duas empresas, o rascunho de uma aparece na outra (§2.4) |
| 12 | `v_estoque_atual` por slug, sem empresa | Igual (`0006`, `security_invoker`); colunas `filial, categoria, status, total`; leitor único `queries/admin.ts:219` | **diverge na forma**: a coluna `empresa_id` faria a 7c de `empresa_no_acervo.sql` reprovar ("nenhuma view de public lê `empresa_id` junto de uma das oito"), e afrouxar catálogo é proibido. A coluna nova é `filial_id` (decisão 11) |
| 13 | 3 rotas abrem registro; `getDiagnostico` conta 6+ tabelas | 30 `page.tsx` na área logada, 4 dinâmicas (`ajuda/[slug]`, `ativos/[id]`, `relatorios/gerados/[id]`, `relatorios/[filial]`); 7 rotas leem `?filial=` (5 por id, 2 por slug) e 1 tem a filial no caminho; 3 leituras por id sem `ehUuid`. `getDiagnostico` conta 8 tabelas | anotação: são 8 tabelas, e as leituras da Zona destrutiva (`buscarAtivosDestrutivo`, `carregarFichaDestrutiva`, `alvoDaMovimentacao`, `listarItensDestrutivo`, `montarBackupDoReset` com "tudo") também leem sem empresa |
| 14 | `.from` concentrado em 6 arquivos (13/12/12/12/10/8); índices; volumes 4.059 / 1.633 / 531 / 130 / 12 | Os 6 arquivos com os mesmos números (131 ocorrências textuais em `src` fora de teste). Índices iguais. Volumes: 4.063 / 1.634 / 531 / 130 / 12 | volumes andaram (+4 movimentações, +1 ativo) |
| 15 | Trava da F63 com emendas contadas | `EXCECOES_TS_F65`: 13 entradas, 16 usos; `LEITORES_F67C`: 10 entradas, 12 usos; `EMPRESA_ID_NO_APP`: 14 arquivos | nenhuma |
| 16 | `proxy.ts` chama `updateSession`; nenhum cookie de empresa | Igual. `proxy.ts` lê só os cookies da sessão do Supabase | nenhuma |
| 17 | O mapa da raiz manda parar se não bater | Bate hoje. `src/lib/empresa/` não existe | decisão 18 |
| 18 | 298 testes; 74 roteiros; teto 225; R-ACC-183; ADR §23; Anexo F69B | 298 arquivos de teste; 74 arquivos `.sql` em `supabase/tests/` (73 roteiros + o `_asserts.sql`); 225 mutações + 2 em quarentena; documento de regras de acesso até o **R-ACC-188**; `ADR-002` até o §23; RUNBOOK até o Anexo F69B | **diverge**: R-ACC-188 (a ordem diz 183) |
| 19 | Pendências do Johnny | Não remedidas (fora desta fase; o relatório as aponta) | não remedido |

---

## 2. A tabela-verdade da EMPRESA NO APP

### 2.1 As quatro pessoas e o que o banco responde

Para comparar "hoje" e "depois" num mundo com duas empresas fictícias, A e B: A é a legada (a WAP de hoje), B é outra.
"Hoje" é o código de hoje (o literal da WAP) diante desse mundo. Produção de hoje só tem A, e todas as contas são P1 de A ou
P2. Por isso, para a WAP, nada muda (§2.5).

| Pessoa | Quem é | `empresas_do_membro()` | `papel_na_empresa(A)` | `papel_na_empresa(B)` |
|---|---|---|---|---|
| **P1** | membro de uma empresa só (A, ou só B) | {a dela} | o cargo dela, ou null se for de B | o cargo dela, ou null se for de A |
| **P2** | plataforma (`plataforma_admins`, sem membership desde a `0230`) | {A, B} (o ramo `e_plataforma()`) | `dev` | `dev` |
| **P3** | conta compartilhada: admin em A, consulta em B | {A, B} | `admin` | `consulta` |
| **P4** | conta compartilhada: admin em A, operador em B (com filiais de B) | {A, B} | `admin` | `operador` |

A leitura (RLS) já é por conjunto desde a F66: P2, P3 e P4 enxergam linhas de A e de B. O que mistura empresas hoje é o
**app**: o cargo sai sempre de A, e os leitores de filiais, o recorte e os leitores diretos (§2.6) não pedem empresa. P4 é o
caso da escrita em lote (decisão 5): o cargo vale na empresa das filiais do lote (`admin` nas de A, `operador` nas de B), e
um lote que mistura filiais de A e de B é recusado pela mensagem, e não só pelo banco.

### 2.2 As classes de uso (as 66 chamadas)

| Classe | O que a chamada faz | Usos | Hoje (P1 · P2 · P3) | Depois (P1 · P2 · P3) | Prova |
|---|---|---|---|---|---|
| **A · cargo** | o cargo do request (`lerPapel`, `getOperador`) | 2 | P1 de A: o cargo; P1 de B: null (fica fora do app) · P2: `dev` em A · P3: `admin` em A, e as telas leem A+B | P1: o cargo na sua empresa (de A ou de B) · P2: `dev` na escolhida · P3: `admin` com A escolhida, `consulta` com B | roteiro do contexto (cargo = `papel_na_empresa` da escolhida); `acesso-cargo.test.ts` com a empresa da sessão; o conta a conta em produção (divergência 0) |
| **B · leitura de gestão sem filial** | listas de `/admin` e `/dev` por empresa, o alvo de conta, os admins ativos | 19 | sempre A. P1 de B: não chega (sem cargo) · P2: A · P3: A | a escolhida. P3 com B: `/admin` recusa (cargo `consulta` na escolhida) | `leitores-por-empresa.test.ts` (as duas) com a sessão simulada; `fronteira-admin.test.ts` |
| **C · RPC de gestão ou destrutiva sem filial** | `p_empresa` das RPCs de conta, senha, mesa, item, reset, faxina; a empresa da trilha | 22 | `p_empresa` = A; o banco recusa quem não é admin/dev em A | `p_empresa` = a escolhida; o banco decide (`e_admin_na`, `e_dev_na`). P3 com B: 42501 | catraca (`RPCS_POR_EMPRESA`: 22 entradas hoje, 21 depois, sem `papel_na_empresa`, §5); os roteiros por empresa da F67 |
| **D · escrita sem filial** | `insert` com `empresa_id` (filial, motivo, item, kit, tipo, colaborador sem filial), o filtro do `update` de motivo | 9 | nasce em A, mesmo quando quem escreve queria B | nasce na escolhida; o `with check` decide (`pode_escrever_na`, `e_admin_na`) | `leitores-por-empresa.test.ts` (homônimo entre empresas); `isolamento_tenant.sql` |
| **E · a operação TEM filial** | o alvo tem filial (ativo, movimentação, a própria filial, o apelido; os ternários com filial) | 6 (#28, 36, 37, 41, 56, 64; e o ramo com filial dos ternários #31, 32, 35, 39) | A, e a RPC recusa (42501) se a filial for de B | a empresa DA FILIAL (`empresaDaFilial`), como a F67 decidiu; a trilha com a empresa ALVO | catraca da sessão classifica cada um como "da filial"; a RPC confere a mesma empresa |
| **F · consulta sem filial** | sugestão de colaborador, saldo por nome, relatório gerado e a versão do período, o slug de `/relatorios/[filial]` | 5 | A | a escolhida | `leitores-por-empresa.test.ts`; o teste de rota de `/relatorios/[filial]` (§3) |
| **G · tempo real** | o filtro `empresa_id=eq.` do `RealtimeRefresh` | 3 | A (P2/P3 com tela de B não recebem evento) | a escolhida | `assinatura-realtime.test.ts` (a prop vem do servidor) |

Soma: 2 + 19 + 22 + 9 + 6 + 5 + 3 = **66**.

### 2.3 Os 66 usos, um a um

Destino: **S** = a empresa da sessão (`await empresaDaSessao()`); **F** = a empresa da filial (`empresaDaFilial`); **S/F** =
ternário que já existe (sem filial, sessão; com filial, filial). Toda action lê a empresa da sessão **uma vez**, numa
constante no topo (decisão 5), e não por chamada.

| # | Arquivo:linha | Função | O que faz | Classe | Destino |
|---|---|---|---|---|---|
| 1 | `app/(app)/admin/filiais/page.tsx:31` | `AdminFiliaisPage` | `listarFiliaisAdmin(empresa)` | B | S |
| 2 | `app/(app)/admin/importar/page.tsx:57` | `AdminImportarPage` | `lerVocabularioImport(client, empresa)` | B | S |
| 3 | `app/(app)/admin/motivos/page.tsx:32` | `AdminMotivosPage` | `listarMotivosAdmin(empresa)` | B | S |
| 4 | `app/(app)/admin/senhas/page.tsx:35` | `AdminSenhasPage` | `listarSenhasAcesso(empresa)` | B | S |
| 5 | `app/(app)/admin/usuarios/page.tsx:89` | `SecaoUsuarios` | `listarUsuarios(empresa)` | B | S |
| 6 | `app/(app)/admin/usuarios/page.tsx:90` | `SecaoUsuarios` | `listarFiliaisParaVinculo(empresa)` | B | S |
| 7 | `app/(app)/admin/usuarios/page.tsx:130` | `SecaoAuditoria` | `listarFiliaisParaVinculo(empresa)` | B | S |
| 8 | `app/(app)/dev/acoes-export.ts:169` | `exportarAuditoriaCSV` | `listarFiliaisParaVinculo(empresa)` | B | S |
| 9 | `app/(app)/dev/destrutivo/page.tsx:74` | `DevDestrutivoPage` | `listarFiliaisParaVinculo(empresa)` | B | S |
| 10 | `app/(app)/dev/page.tsx:100` | `DevPage` | `listarFiliaisParaVinculo(empresa)` | B | S |
| 11 | `app/(app)/itens/historico/page.tsx:216` | `HistoricoItensPage` | `<RealtimeRefresh empresaId>` | G | S |
| 12 | `app/(app)/itens/page.tsx:282` | `ItensPage` | `<RealtimeRefresh empresaId>` | G | S |
| 13 | `app/(app)/relatorios/[filial]/page.tsx:111` | `RelatorioFilialPage` | `resolverFilialPorSlug(…, empresa)` | F | S (slug de outra empresa alcançável: aviso, §3) |
| 14 | `app/(app)/relatorios/[filial]/page.tsx:181` | `RelatorioFilialPage` | `<RealtimeRefresh empresaId>` | G | S |
| 15 | `lib/actions/admin.ts:144` | `convidarUsuario` | a empresa do convite (RPC + trilha) | C | S |
| 16 | `lib/actions/admin.ts:353` | `gerarLinkDeRecuperacao` | a empresa da trilha (a mesma da RPC de conta) | C | S |
| 17 | `lib/actions/admin.ts:385` | `gerarLinkDeAcesso` | `contaPorEmail(empresa, email)` | C | S |
| 18 | `lib/actions/admin.ts:449` | `aplicarCargoEVinculos` | `p_empresa` | C | S |
| 19 | `lib/actions/admin.ts:470` | `aplicarCargoEVinculos` | `p_empresa` | C | S |
| 20 | `lib/actions/admin.ts:493` | `carregarAlvo` | `getEstadoUsuario(empresa, id)` | B | S |
| 21 | `lib/actions/admin.ts:494` | `carregarAlvo` | `idsDeAdminsAtivos(empresa)` | B | S |
| 22 | `lib/actions/admin.ts:512` | `alvoLegivel` | `emailDoUsuario(empresa, id)` | B | S |
| 23 | `lib/actions/admin.ts:563` | `editarUsuario` | a empresa da trilha | C | S |
| 24 | `lib/actions/admin.ts:572` | `editarUsuario` | a empresa da trilha | C | S |
| 25 | `lib/actions/admin.ts:628` | `definirStatusUsuario` | a empresa da RPC e da trilha | C | S |
| 26 | `lib/actions/admin.ts:701` | `criarFilial` | o vocabulário de unidades onde a filial nasce | B | S |
| 27 | `lib/actions/admin.ts:711` | `criarFilial` | `insert` com `empresa_id` | D | S |
| 28 | `lib/actions/admin.ts:743` | `atualizarFilial` | o vocabulário da empresa da filial editada | E | F (a própria filial) |
| 29 | `lib/actions/admin.ts:835` | `criarMotivo` | `insert` com `empresa_id` | D | S |
| 30 | `lib/actions/admin.ts:868` | `atualizarMotivo` | `.eq('empresa_id', …)` no `update` | D | S |
| 31 | `lib/actions/colaboradores.ts:120` | `criarColaboradorInline` | ternário sem/com filial | D/E | S/F |
| 32 | `lib/actions/colaboradores.ts:210` | `criarColaborador` | ternário sem/com filial | D/E | S/F |
| 33 | `lib/actions/colaboradores.ts:422` | `buscarSaldoPorNomeDeColaborador` | `resolverColaboradoresPorNome(…, empresa)` | F | S |
| 34 | `lib/actions/conflitos.ts:208` | `apagarConflito` | a empresa da mesa (`p_empresa`) | C | S (a mesa lista só os grupos da escolhida, pela coluna `empresa` da view, §2.4; a RPC recusa id de outra empresa, `exigir_ativos_da_empresa`, `0191`) |
| 35 | `lib/actions/dev-destrutivo.ts:186` | `calcularPreviaReset` | ternário (bloco "tudo" sem filial) | C/E | S/F |
| 36 | `lib/actions/dev-destrutivo.ts:234` | `apagarAtivo` | `p_empresa` e a raiz das cópias | E | F (a filial do ativo, da ficha já carregada) |
| 37 | `lib/actions/dev-destrutivo.ts:298` | `apagarMovimentacao` | `p_empresa` | E | F (a filial da movimentação: `alvoDaMovimentacao` devolve hoje só `{ ativoId, rotulo }` e passa a trazer `filial_id`, na mesma leitura) |
| 38 | `lib/actions/dev-destrutivo.ts:345` | `apagarItem` | `p_empresa` (item do catálogo, sem filial) | C | S |
| 39 | `lib/actions/dev-destrutivo.ts:390` | `resetarBloco` | ternário | C/E | S/F |
| 40 | `lib/actions/dev-destrutivo.ts:515` | `limparTermosSemLinha` | a empresa do carimbo da trilha | C | S |
| 41 | `lib/actions/dev-destrutivo.ts:552` | `forcarEstado` | `p_empresa` | E | F (a filial do ativo: uma leitura nova de `ativos.filial_id` por id, contada na trava da §2.6) |
| 42 | `lib/actions/dev.ts:71` | `alterarEmailUsuario` | `emailDoUsuario(empresa, id)` | B | S |
| 43 | `lib/actions/dev.ts:77` | `alterarEmailUsuario` | `p_empresa` | C | S |
| 44 | `lib/actions/dev.ts:103` | `alterarEmailUsuario` | a empresa da trilha | C | S |
| 45 | `lib/actions/dev.ts:144` | `apagarUsuario` | `getEstadoUsuario` | B | S |
| 46 | `lib/actions/dev.ts:145` | `apagarUsuario` | `idsDeAdminsAtivos` | B | S |
| 47 | `lib/actions/dev.ts:146` | `apagarUsuario` | `emailDoUsuario` | B | S |
| 48 | `lib/actions/dev.ts:173` | `apagarUsuario` | `p_empresa` | C | S |
| 49 | `lib/actions/dev.ts:185` | `apagarUsuario` | a empresa da trilha | C | S |
| 50 | `lib/actions/dev.ts:257` | `encerrarSessoes` | `p_empresa` | C | S |
| 51 | `lib/actions/dev.ts:264` | `encerrarSessoes` | a empresa da trilha | C | S |
| 52 | `lib/actions/dev.ts:267` | `encerrarSessoes` | `emailDoUsuario` (o alvo da trilha) | B | S |
| 53 | `lib/actions/itens.ts:584` | `criarItem` | `insert` com `empresa_id` | D | S |
| 54 | `lib/actions/itens.ts:668` | `criarItemInline` | a empresa do item novo | D | S |
| 55 | `lib/actions/kits.ts:78` | `criarKit` | `insert` com `empresa_id` | D | S |
| 56 | `lib/actions/movimentacoes.ts:344` | `registrarMovimentacoes` | ternário (o lote com filial usa a dela) | E | S/F |
| 57 | `lib/actions/movimentacoes.ts:992` | `buscarColaboradoresDoCampo` | `sugestoesDoCampoColaborador(prefixo, empresa)` | F | S |
| 58 | `lib/actions/relatorios.ts:95` | `gerarRelatorio` | a empresa do slug e do Consolidado | F | S |
| 59 | `lib/actions/relatorios.ts:267` | `consultarVersaoDoPeriodo` | idem | F | S |
| 60 | `lib/actions/senhas.ts:77` | `criarSenhaAcesso` | `p_empresa` | C | S |
| 61 | `lib/actions/senhas.ts:122` | `testarSenhaAcesso` | `p_empresa` | C | S |
| 62 | `lib/actions/senhas.ts:151` | `definirStatusSenha` | `p_empresa` | C | S |
| 63 | `lib/actions/tipos-item.ts:67` | `criarTipoItem` | a empresa do tipo novo | D | S |
| 64 | `lib/actions/unidades-apelidos.ts:57` | `incluirApelidoUnidade` | o vocabulário da empresa da filial do apelido | E | F |
| 65 | `lib/auth/acesso.ts:119` | `lerPapel` | `papel_na_empresa(empresa)` | A | o contexto (a RPC de contexto substitui a de cargo) |
| 66 | `lib/auth/acesso.ts:259` | `getOperador` | a empresa das filiais ativas e dos vínculos | A | o contexto |

Contagem por destino: **S** 54 · **F** 5 (#28, 36, 37, 41, 64) · ternários **S/F** 5 (#31, 32, 35, 39, 56) · **contexto** 2
= 66. A catraca da sessão (§5) conta `empresaDaSessao(` por arquivo, e trava em zero `empresaDaOperacao(` e zero
`EMPRESA_LEGADA_ID` no app fora da lista permanente (o espelho testado `empresa-legada.ts` e `legada-permanente.ts`).

### 2.4 Os leitores de filiais, os "todas" e o recorte

**O recorte da empresa (decisão 6).** O recorte deixa de ser universal, mas não vira uma lista de filiais. Ele separa a
**vista da tela** do **filtro da consulta**:
- **Sem filtro pedido,** `efetivar` devolve `modo: 'todas'`, como hoje. Os chips, os textos ("da fila") e o `consolidado` de
  `/itens` não mudam.
- **Na consulta,** `recortarPorUnidade` traduz `todas` para a igualdade de empresa, por família:
  - tabela com `empresa_id` → `daEmpresa(query, escolhida)`;
  - view sem `empresa_id` (a 7c proíbe) → `.in('filial_id', ids de TODAS as unidades da escolhida, ativas e desativadas)`;
  - `v_conflitos_filiais` e `_grupos` → `.eq('empresa', escolhida)`.
- **Com filtro pedido,** o modo é `lista`, como hoje, dentro das unidades da escolhida e sempre pelo **id**.
- **A família "slug"** deixa de filtrar. O slug fica só na URL e é resolvido para id dentro da escolhida, porque o slug de
  filial é único só dentro da empresa (`0170`).

Isso responde a quatro achados da revisão:
- a WAP não vê mudança na tela;
- dois slugs iguais em A e B não se somam;
- o layout faz uma condição a mais por leitura, e não uma lista de N slugs mais uma varredura;
- as unidades têm uma fonte única.

| Ponto | Hoje (P1 · P2/P3/P4) | Depois | Prova |
|---|---|---|---|
| `unidadesDaEscolhida()` (nova, `src/lib/empresa/contexto.ts`) | não existe. `getOperador` lê só os **ids** das filiais **ativas** (`acesso.ts:261`), e só para o `escopoEscrita` | uma leitura de `filiais` por `empresa_id` da escolhida, ativas e desativadas, `{ id, slug, ativo }`. Usa `cache()` no render e é chamada direto dentro de Server Action (uma leitura). É a fonte única das unidades do recorte e das ativas de `getOperador`, que deixa de ter leitura própria de filiais | `recorte.test.ts`; contagem de leituras por request (decisão 4) |
| `listarFiliais(client?)` (`queries/filiais.ts:30`, 33 chamadas em 29 arquivos; 5 passam o client: `admin/importar:50`, `pendencias:115`, `relatorios/[filial]:134`, `relatorios/gerados:96`, `fonte-operador.ts:743`) | as ativas que a RLS mostra. P1: as da sua · os outros: **A+B, misturadas** | as ativas da escolhida. **Mantém a assinatura `(client?)`.** O client só escolhe a sessão da leitura, e a empresa sai sempre do contexto. O `cache()` é por argumento: quem passa o client não compartilha a entrada, como hoje | trava "sem mistura" (§5); fixture de duas empresas |
| `filiaisDoConsolidado()` (`recorte-filiais.ts:42`, 5 usos: `(app)/page.tsx:166`, `dashboard.ts:35`, `itens.ts:282` e `:452`, `recorte-filiais.ts:79`) | todas as da RLS, ativas ou não. P2/P3/P4: **o Consolidado soma A+B** | as da escolhida, ativas e desativadas (o mesmo critério de hoje, `recorte-filiais.ts:16-21`) | idem; o teste do Consolidado com A e B |
| `recorteDe(contexto)` (`recorte-leitura.ts`; 13 chamadas na área logada) | `RECORTE_UNIVERSAL` para toda sessão: cada lista mostra tudo o que a RLS deixa | `{ alcance: 'empresa', empresaId, unidades }` (o campo real é `alcance`). `recorteDe` **exige** o contexto: o tipo não aceita `null` nem `undefined`. A chamada de `actions/relatorios.ts:107` (`{ papel: aut.papel }`) passa a receber a autorização da guarda, que traz a empresa (decisão 5). `alcancaSemUnidade` = as linhas sem filial DA ESCOLHIDA, pela igualdade de `empresa_id` (o Consolidado de `relatorios_gerados`, a exceção F65 de `gerados.ts`, recontada) | `recorte.test.ts` (PRESENÇA e a forma nova); as 13 chamadas uma a uma; `tsc` |
| `recorteDe(null)` (`app/r/[empresa]/relatorios/[filial]/page.tsx:125`) | universal (a porta, que já recorta pela empresa da senha) | vira `recorteDaPorta()`, nome próprio, só em `src/app/r/**` (1 chamada). A porta continua fora desta fase | trava "sem mistura"; `tsc` (`recorteDe(null)` não compila) |
| `recusarFilialInexistente` (`unidades/pertinencia.ts:63` por id, `:76` por slug) | aceita filial de qualquer empresa alcançável | da escolhida: segue. De outra alcançável: o aviso (§3). Não alcançável: 404. Lista mista: a regra da §3 | teste de rota |
| `gerados.ts:82` (filial por slug) | qualquer empresa alcançável | da escolhida | idem |
| `importar.ts:378`, `termos.ts:140`, `unidades-apelidos.ts:132`, `admin.ts:806` | leitura ou `update` de UMA filial por id já validado | **ficam**: não somam nem listam | nenhuma mudança |
| `api/saude/route.ts:75` | conta filiais (saúde do sistema, service) | **fica**: não é tela | nenhuma mudança |
| `resolverFilialPorSlug` (`fonte-operador.ts:79`) | já recorta pela empresa recebida | recebe a escolhida (#13) | `leitores-por-empresa.test.ts` |
| `v_fila_pendencias` (o painel, `pendencias-detalhe.ts:127` e `:208`, `relatorios/pendencias.ts:28`; e `contarPendenciasAbertas` no layout, em toda rota) | filtra por **slug** (`recortarPorUnidade(…, 'filial', …)`), sem `filial_id` nem empresa. Com o mesmo slug em A e B, a fila de A traz as linhas de B | a view ganha `filial_id` no fim. `v_pendencias` também ganha, porque a fila a lê. As duas estão na `0234` (decisão 11). Os leitores passam para a família id: `todas` → `.in('filial_id', ids de todas as unidades da escolhida)`; `lista` → `.in('filial_id', ids pedidos)` | roteiro das views; teste das queries com o MESMO slug em A e B (o selo, `/pendencias`, o painel) |
| `v_conflitos_filiais` / `v_conflitos_filiais_grupos` (`queries/conflitos.ts`, 7 + 2 leituras: o selo do layout, `/pendencias`, o painel, o snapshot) | filtra por slug (`.in('filial', slugs)`); a mesma colisão | `todas` → `.eq('empresa', escolhida)`. A coluna `empresa` existe nas duas views desde a `0191`, calculada por `empresa_da_filial`; não é `empresa_id`, e a 7c não a vê. `lista` → `.in('filial_id', ids)`. `contarGruposConflito` deixa de fazer a varredura `chavesDasFiliais` no modo `todas` | idem |
| `chaveDoEscopo()` (`escopo/chave.ts:34`, `ESCOPO_UNICO = 'wap'`; 8 consumidores: `components/ativos/lista-visitada.ts`, `components/ativos/rascunho-compra.ts`, `components/itens/conferencia/rascunho.ts`, `components/movimentacoes/nova/rascunho.ts`, `components/relatorios/realtime-refresh.tsx`, `components/relatorios/relatorio-visitado.ts`, `lib/ativos/ativos-recentes.ts`, `lib/identidade/sistema.ts`) | a chave dos rascunhos e dos "visitados" no `localStorage` é a mesma para toda empresa | a chave usa o **slug** da escolhida no lugar do literal. A WAP continua com `'wap'`, e nenhum rascunho, preferência ou "visitado" de hoje some. A assinatura vira `chaveDoEscopo(escopo)`, e o `tsc` aponta cada chamada. O valor chega por um provider de cliente (`EscopoDoNavegador`) no layout de `(app)`, que recebe o slug por **prop** do Server Component; os módulos puros recebem o escopo como argumento do componente que os chama. Nenhum `'use client'` importa o contexto | teste de componente (dois slugs, duas chaves); teste de que a chave da WAP é a de hoje |
| `pertencimento.ts:48` (`ESCOPO_UNICO = { empresa: 'wap' }`) e `urlBackup` (`actions/importar.ts:908`) | a fechadura responde sempre `true` | `escopoDeGestaoAtual()` = a escolhida; `escopoDoImportLog(log)` = a empresa do log (o `select` passa a trazer `empresa_id`: exceção F70 contada, 1 uso). Log de outra empresa: recusa | teste de action com dois logs |
| `RealtimeRefresh` (3 páginas) | filtro pela WAP | filtro pela escolhida | `assinatura-realtime.test.ts` |
| `v_estoque_atual` + `listarFiliaisAdmin` (`queries/admin.ts:219`, `.in('filial', slugs)`) | dois slugs iguais em empresas diferentes somariam | a view ganha `filial_id` (a `0233`); `listarFiliaisAdmin` recorta por `.in('filial_id', ids de todas as unidades da escolhida)` | roteiro da view; teste da query |
| `getDiagnostico` (`queries/dev.ts:87`, 8 tabelas) | contagens do sistema inteiro sob a RLS da plataforma | 7 contagens pela escolhida; `profiles` continua do sistema, com o rótulo "do sistema"; o nome da escolhida no painel | teste da query |
| Zona destrutiva: `buscarAtivosDestrutivo`, `carregarFichaDestrutiva`, `alvoDaMovimentacao`, `listarItensDestrutivo`, `nomeDoItem` (`queries/dev-destrutivo.ts:272`) | leem por RLS, sem empresa: a plataforma vê A+B na mesma busca | pela escolhida: os ativos e as movimentações pelo recorte; os itens e `nomeDoItem` por `daEmpresa` | teste das queries |
| `montarBackupDoReset` com o bloco "tudo" (`filialId` nulo, `queries/dev-destrutivo.ts:400`) | lê as tabelas inteiras (`movimentacoes`, `anotacoes`, `pendencias_item`, `termos_gerados`, `lancamentos_item` e as outras do bloco): o backup junta A+B, e a RPC só apaga a empresa do `p_empresa` | `daEmpresa` em cada tabela do bloco. As oito do acervo têm `empresa_id` desde a F65, então nenhuma precisa de lote de ids | as contagens do backup, tabela por tabela, iguais às da prévia `previaDoReset(p_empresa)`, com duas empresas |
| `listarAutoresDaAuditoria` (`queries/eventos-admin.ts:113`, o filtro "Quem fez" do `/dev`) | todos os perfis do sistema | os membros da escolhida, mais as contas da plataforma com o rótulo "(suporte do sistema)" (o mesmo rótulo que a F70C usa no histórico) | teste da query |

### 2.5 O que muda para a WAP hoje

**Nada na tela.** Em produção só existe A, e as 14 contas vivas são P1 de A (12) ou P2 (2). A escolhida é sempre A, e o seletor
não aparece (há uma empresa só). `listarFiliais` devolve as mesmas 6 filiais. O cargo de cada conta é o mesmo.

O recorte da empresa mantém `modo: 'todas'` sem filtro, então os chips, os textos, o `consolidado` de `/itens` e o selo dão
o mesmo resultado. A chave do `localStorage` continua `'wap'`, pelo slug.

**O que muda é a consulta.** Cada leitura do acervo ganha a igualdade da empresa (ou o `in(filial_id)` das 6 filiais, nas
views), e essas leituras são o motivo dos índices da §4.

**As provas, escritas antes de medir:**
- **O conta a conta (§8.4).** A função do contexto reproduz, conta por conta, o cargo e a contagem de filiais de hoje, com
  divergência 0.
- **A foto de "nada muda".** Numa fixture de uma empresa só, o HTML das telas tocadas e as URLs do PostgREST que elas montam
  são comparados antes e depois. Pode diferir só a condição de empresa acrescentada. Os chips, os textos e as contagens têm
  de sair iguais.
- **O tempo por rota (§8.6).** A régua é a mesma da F66.

### 2.6 Os leitores diretos: o acervo e o catálogo fora do recorte

O recorte e os leitores de filiais não cobrem tudo. Muitas leituras vão direto a uma tabela com `.from(…)`, confiam na RLS, e
a RLS mostra A+B para P2/P3/P4. A revisão achou as listadas abaixo, e o cético confirmou cada uma no código. **A lista não é a
autoridade.** A trava nova 8 (§5) é: ela varre todo `.from('<tabela com empresa_id>')` e toda leitura de view do acervo em
`src/lib/queries`, `src/lib/actions` e `src/app`, e cada uma tem de passar por um destes caminhos:
- `daEmpresa`;
- `recortarPorUnidade`;
- leitura por id com a regra de rota da §3;
- exceção nominal com motivo.

A saída vermelha da trava, no commit 1, é o inventário completo. Hoje há 260 ocorrências literais de `.from('<nome>')` em 50
arquivos fora de teste. O número inclui escrita, Storage e tabelas sem empresa: a trava classifica.

**A fonte do relatório com `filialId` nulo (o Consolidado). Crítico.** A maior parte das leituras de `fonte-operador.ts` não
tem filtro nenhum quando o relatório é o Consolidado. Só os `rel_*` passam por `recorteDeFiliais`. Ao vivo,
`/relatorios/geral` soma A+B para P2/P3/P4.

O pior é o snapshot. `gerarRelatorio` monta o relatório com a fonte e grava em `relatorios_gerados` com `empresa_id` = a
escolhida. Um Consolidado de A levaria dado de B, e a policy de leitura (`0178`) o abriria a qualquer membro de A, inclusive a
quem não alcança B. É a única lacuna em que uma empresa passaria a ver dado de outra.

| Leitura (`fonte-operador.ts`) | Leva dado de B à saída? | Depois, com `filialId` nulo |
|---|---|---|
| `lerEstadoAtual` (`:101`: KPIs, categorias, modelos, reservados, manutenção; o caminho rápido de `estoque.ts`/`snapshot.ts` quando `ate >= hoje`) | sim | o recorte da empresa (`todas` → a igualdade) |
| `lerRetornosManutencao` (`:240`) | sim | idem |
| `lerDevolucoesFornecedor` (`:262`) | sim | idem |
| `lerSerieCurta` (`:361`) | sim | idem |
| `consultaDaTabela` (`:420`, as três tabelas do período) | sim | idem |
| `lerLancamentosDoPeriodo` (`:693`) | sim | idem |
| `lerObservacoesItens` (`:638`) | não: cruza por id com linhas já recortadas (`montagem/itens.ts:105-113`) | `daEmpresa` mesmo assim, para a trava não depender da montagem |
| `lerMinimosDoCatalogo` (`:546`) | não: idem (`:210-230`) | `daEmpresa` |
| `lerLancEstornadosAteData` (`:668`) | não: idem | o recorte da empresa |

A prova tem duas partes:
- um teste da fonte com fixture de duas empresas, em que o KPI do Consolidado de A não conta ativo de B;
- um teste de action em que o snapshot gravado com `empresa_id` A não contém nenhuma linha de B.

**O painel `/`.**
- `getUltimasMovimentacoes(client, null, …, 5)` (`(app)/page.tsx:165`; definida em `fonte-operador.ts:816`) passa a ler pelo recorte da empresa.
- `listarItensAtivos()` (`:167`), o catálogo do card de reposição, passa a ler por `daEmpresa`. Sem isso, `rel_saldo_itens_filiais`
  (INVOKER, `cross join public.itens`) devolve os itens de B com saldo 0, e o mínimo deles alerta no painel de A.
- A prova é o teste do Consolidado, que passa a cobrir os dois cards.

**Os catálogos e a gestão.** Todos passam a `daEmpresa(query, escolhida)`, provados em `leitores-por-empresa.test.ts`:

| Leitor | Arquivo:linha | Tela |
|---|---|---|
| `listarItensAtivos`, `listarItensAdmin` | `queries/itens.ts:105`, `:119` | `/movimentacoes/nova`, `/admin/itens`, o painel, `/itens/historico` (`:146`) |
| `listarTiposItemAtivos`, `listarTiposItem`, `listarTiposItemAdmin` | `queries/tipos-item.ts:25`, `:54`, `:68` | `/admin/tipos-item`, os formulários |
| `listarMotivos` | `queries/motivos.ts:15` | a movimentação |
| `listarKitsAtivos`, `listarKitsAdmin` | `queries/kits.ts:71`, `:83` | `/admin/kits`, a compra |
| `listarColaboradoresAdmin`, `filaDeConsolidacao`, `resumoDaConsolidacao` | `queries/colaboradores.ts:141`, `:192`, `:231` | `/admin/colaboradores` |

Só `listarMotivosAdmin(empresa)` (#3) já estava coberto. A escrita cruzada continua recusada pelo banco: as FKs compostas
`(empresa_id, item_id)` (`0166:98`) e `(empresa_id, motivo)` (`0168:53`) e a policy de update (`0175`). O que muda é a tela, que
deixa de mostrar o catálogo de B na escolhida A.

**A busca e as sugestões.** Todas passam a `daEmpresa`, ou ao recorte das unidades quando a busca é por filial:
- `buscarAtivosParaCombobox` (`queries/ativos.ts:484`), chamada por `buscarAtivosParaMovimentacao` (`actions/movimentacoes.ts:799`):
  a paleta, em toda tela, e o combobox da movimentação. `patrimoniosDuplicados` conta só na escolhida.
- `buscarAtivosRecentesDoOperador` (`actions/movimentacoes.ts:944`).
- `ultimaMovimentacaoDoUsuario` (`queries/movimentacoes.ts:194`, lida em `/movimentacoes/nova`).
- `buscarSugestoesMarca`, `buscarSugestoesModelo`, `buscarSugestoesFornecedor` (`actions/compras.ts:224`, `:228`, `:235`) e
  `buscarSugestoesSetores` (`actions/movimentacoes.ts:1000`).
- `resolverPatrimoniosParaLote` (`actions/movimentacoes.ts:851`), que chama `buscarAtivosPorPatrimonios` (`queries/ativos.ts:652`;
  o "Colar lista" do wizard).
- `buscarPossiveisDuplicatasDoDia` (`actions/movimentacoes.ts:1017`).

Sem isso, P2 com A escolhida acha na paleta um ativo de B e começa uma movimentação de B: o #56 resolve a empresa pela
filial, e P2 escreve em B. A prova é um teste de action com o MESMO patrimônio em A e B: a busca de A devolve só A.

**O relatório gerado aberto.**
- `vizinhosDoRelatorio` (`queries/gerados.ts:222-230`) e a consulta `versaoMaisNova` de `buscarRelatorioGerado` (`:271`, a consulta em `:293-301`)
  passam a ler com a igualdade da empresa **do próprio gerado**, e não só a da escolhida.
- Com `filial_id` nulo, hoje o link "há versão mais nova" e o anterior/próximo atravessam para o Consolidado de B do mesmo
  período.
- A prova é uma fixture com o Consolidado de A e o de B no mesmo período: a versão e os vizinhos de A ficam em A.

---

## 3. A tabela-verdade das ROTAS

Legenda das três colunas de comportamento: **(a)** o registro é de outra empresa alcançável → o aviso "Este registro é da
<B>" + o botão "Abrir na <B>", e nenhum campo do registro é renderizado nem enviado; **(b)** a empresa não é alcançável →
`notFound()`; **(c)** a URL traz `?filial=` de outra empresa.

| Rota | Como chega a um registro | (a) outra alcançável | (b) não alcançável | (c) `?filial=` de outra empresa | Prova |
|---|---|---|---|---|---|
| `/` | Consolidado (`filiaisDoConsolidado`), `getUltimasMovimentacoes(client, null, …)` (`:165`) e `listarItensAtivos()` (`:167`, §2.6) | n/a | n/a | n/a (não lê `?filial=`) | teste do Consolidado com A e B, cobrindo os cards de últimas movimentações e de reposição |
| `/ativos` | `?filial=` (id) e filtros | n/a | n/a | alcançável: aviso; não alcançável: 404 | teste de rota |
| `/ativos/[id]` | `buscarAtivoPorId(id)` (sem `ehUuid` hoje) e `generateMetadata` (`:80-89`, lê `patrimonio` sem empresa e sem `ehUuid` e o põe no `<title>`) | aviso; o `<title>` é o genérico | 404 | n/a | teste de rota (`ehUuid` + aviso + 404 + o `<title>` com um id de B e A escolhida) |
| `/ativos/novo` | `?duplicar=<ativo>` (`dadosParaDuplicarCompra`) | aviso | 404 | n/a | teste de rota |
| `/movimentacoes` | `?filial=` (id) e filtros | n/a | n/a | aviso / 404 | teste de rota |
| `/movimentacoes/nova` | `?ativos=` (vários ids), `?ativo=` (`buscarAtivoResumo`), `?duplicar=` (`buscarMovimentacaoParaDuplicar`, sem `ehUuid`) | aviso (lista mista: a regra abaixo) | 404 (o id inválido segue o caminho de hoje, MOV-14) | n/a | teste de rota, com lista mista |
| `/movimentacoes/devolucao-fornecedor` | `?ativo=` (`buscarAtivoPorId`) | aviso | 404 | n/a | teste de rota |
| `/itens` | `?filial=` (id) | n/a | n/a | aviso / 404 | teste de rota |
| `/itens/conferencia` | `?filial=` (id) | n/a | n/a | aviso / 404 | teste de rota |
| `/itens/historico` | `?filial=` (id), `?item=` | n/a | n/a | aviso / 404 | teste de rota |
| `/pendencias` | `?filial=` (slug) | n/a | n/a | aviso / 404 | teste de rota |
| `/relatorios/[filial]` | o slug (`resolverFilialPorSlug`) | o slug existe só em outra alcançável: aviso; existe em várias alcançáveis e não na escolhida: um botão por empresa, na ordem do contexto | 404 | n/a | teste de rota (slug repetido em A e B) |
| `/relatorios/gerados` | `?filial=` (slug) | n/a | n/a | aviso / 404 | teste de rota |
| `/relatorios/gerados/[id]` | o id (com `ehUuid` desde a F65); `vizinhosDoRelatorio` e `versaoMaisNova` (§2.6) pela empresa do próprio gerado | aviso | 404 | n/a | teste de rota; fixture com o Consolidado de A e o de B no mesmo período |
| `/relatorios/acesso` | a senha do visualizador | n/a (outra porta) | n/a | n/a | fora |
| `/ajuda`, `/ajuda/[slug]`, `/ajuda/manual`, `/versoes` | conteúdo do sistema | n/a | n/a | n/a | sem mudança |
| `/admin/*` (9 rotas) | listas da escolhida: as de gestão da §2.3 e os catálogos da §2.6 (itens, kits, tipos, motivos, colaboradores); `/admin/usuarios` com `?aba=`, `?acao=` | n/a (sem registro por URL) | n/a | n/a | guarda `exigirAdmin` pela escolhida; `leitores-por-empresa.test.ts` |
| `/dev`, `/dev/destrutivo` | `/dev` com `?alvo=`, `?autor=` (filtros da auditoria) | n/a | n/a | n/a | guarda `exigirDev` pela escolhida |

**Como a rota sabe de que empresa é o registro** (decisão 8): a consulta de detalhe vai com a igualdade de empresa (o helper
da decisão 10). Volta vazia → uma leitura nomeada, `empresaDoRegistro(tabela, id)`, sob a RLS, pergunta só `empresa_id`
(exceção F70 contada: `ativos`, `movimentacoes`, `relatorios_gerados`) → se o id está nas alcançáveis do contexto, o aviso
com o nome que vem do contexto (nunca da linha); senão, `notFound()`. Para `?filial=`, a mesma regra por `filiais` (a
filial é lida pelo id ou pelo slug, e a empresa dela vem de `empresaDaFilial`).

**A metadata segue a mesma regra.** `generateMetadata`, e qualquer título dinâmico, lê com a mesma igualdade de empresa e o
mesmo `ehUuid` da consulta de detalhe. Registro de outra empresa ou id inválido dá o título genérico da rota. Hoje só
`/ativos/[id]` tem metadata dinâmica de registro. `/ajuda/[slug]` é conteúdo do sistema, e a raiz é da F70B. A trava 8 (§5)
conta as `generateMetadata` que leem o acervo.

**As listas na URL** (`?ativos=` com vários ids, `?filial=` com vários valores):
- **Todos os itens da escolhida:** segue como hoje.
- **Algum item de outra empresa, e todos alcançáveis:** o aviso, sem renderizar nenhum item. Se houver mais de uma empresa
  além da escolhida, aparece um botão por empresa.
- **Algum item não alcançável, ou um id que não existe:** `notFound()`, como hoje para o inválido.
- **A prova:** teste de rota com lista mista nos dois parâmetros.

**Os pontos que montam link por id** (18 arquivos fora de teste montam `/ativos/${id}`): todos geram link para registros
que a própria tela listou, e a tela lista só a escolhida. Nenhum muda.

**`proxy.ts`** não lê o cookie de empresa e não decide rota por ele (decisão 3).

---

## 4. A tabela-verdade das LISTAS e dos ÍNDICES

### 4.1 As consultas e os índices

Planos medidos com EXPLAIN (sem ANALYZE), como `authenticated`, com as claims de uma conta admin/dev viva da WAP, numa
transação só de leitura (instrumento 5). "f70" = a mesma consulta com `where empresa_id = <a legada>`.

| Lista (arquivo:linha) | Ordem pedida | Página | Plano hoje, produção | Plano hoje, ensaio | Índice novo (depois) | Régua depois |
|---|---|---|---|---|---|---|
| `listarMovimentacoes` (`queries/movimentacoes.ts:655`) | `data desc, ordem desc` | 30 | Index Scan `movimentacoes_data_ordem_idx`, sem Sort (hoje e f70) | hoje: Index Scan, sem Sort; f70: **Sort** sobre `movimentacoes_empresa_id_uidx` | `(empresa_id, data desc, ordem desc)` | ensaio com fixture: Index Scan no novo, sem Sort; produção: não piora |
| `listarAtivos` (`queries/ativos.ts:187`; padrão) | `updated_at desc, id asc` | 25/50/100 | **Sort** sobre Seq Scan (hoje e f70) | **Sort** sobre Bitmap / Index Scan `ativos_empresa_id_uidx` | `(empresa_id, updated_at desc, id)` | idem. As outras 4 colunas ordenáveis continuam com Sort (não há índice por coluna; declarado) |
| `getHistoricoLancamentos` (`queries/itens.ts:518`; padrão) | `created_at desc, id desc` | paginado | **Incremental Sort** sobre `lanc_item_created_idx` | **Sort** sobre Seq Scan | `(empresa_id, created_at desc, id desc)` | idem. O modo `ordenarPorData` (só com um item filtrado) mantém o Sort, sobre poucas linhas |
| `listarEventosAdmin` (`queries/eventos-admin.ts:82`) | `quando desc, id desc` | 25 | **Incremental Sort** sobre `eventos_admin_quando_idx` | **Sort** sobre Seq Scan | `(empresa_id, quando desc, id desc)` | idem |
| `listarImportLogs` (`queries/import-logs.ts:698`) | `created_at desc` | limite 50 | **Sort** sobre Seq Scan (12 linhas) | **Sort** sobre Seq Scan | `(empresa_id, created_at desc)` | idem |
| Exportações (`queries/ativos.ts:569`, `dev/acoes-export.ts:100/118`) | as mesmas | todas as páginas | as mesmas | as mesmas | os mesmos | o helper de igualdade também |

O índice com a empresa na frente e a ordem da lista em seguida é a regra de `indexes-ordering` do PostgreSQL 17 (a
igualdade na primeira coluna libera a ordem das seguintes, na varredura direta). A documentação não traz o exemplo literal:
a prova é o EXPLAIN no ensaio com fixture (decisão 9).

**O método da medição** (escrito antes de medir; o censo mostra por que ele é necessário). Nas tabelas pequenas, o planner
já escolhe Sort sobre Seq Scan mesmo com um índice que casa com a ordem. São exemplos `lancamentos_item` (35 linhas),
`eventos_admin` (11) e `import_logs` (4) no ensaio, e `import_logs` (12) em produção. Uma fixture de poucas linhas não mostra o
índice novo. Por isso:
- **O volume da fixture fica declarado por tabela.** São alguns milhares de linhas por empresa nas cinco, dentro da transação
  que termina em ROLLBACK. A F66 mediu candidatos parecidos na mesa PG 17.5, com volume fictício de produção (`PLAN-F66.md` §3.2).
  Com `where empresa_id =`, quatro das cinco saíram sem Sort. A quinta, `eventos_admin`, ficou em Incremental Sort porque
  o candidato de lá não tinha `id desc`, e o índice desta fase tem.
- **`analyze` das cinco** roda dentro da transação, depois da fixture.
- **O plano é assertado pelo NOME do índice novo** em cada uma das cinco listas, e reprovado se tiver nó `Sort` ou
  `Incremental Sort`. Só "sem Sort" não basta: o índice antigo `movimentacoes_data_ordem_idx` também dá plano sem Sort e
  mascararia um índice novo com a ordem trocada (decisão 16).
- **`set local enable_seqscan = off`** só entra como prova de que o índice SERVE à ordem, nunca como a régua, e fica rotulado
  no roteiro.
- **Em produção a régua é só "não piora":** sem Seq Scan novo e sem Sort novo. Com 12 linhas em `import_logs`, o Sort é o
  plano certo, e exigir Index Scan ali seria medir o planner, não o índice.

### 4.2 Os consumidores dos índices antigos

`pg_stat_user_indexes` em produção (scans acumulados até 07/12). Nenhum índice antigo sai: todos têm consumidor, e os que o
advisor marca como sem uso (6 em produção) não são das listas.

| Tabela | Índice (scans) |
|---|---|
| `movimentacoes` | `mov_ativo_idx` 18.618.246 · `movimentacoes_estorno_de_idx` 401.234 · `movimentacoes_pkey` 275.150 · `movimentacoes_data_ordem_idx` 60.937 · `movimentacoes_colaborador_idx` 23.162 · `movimentacoes_ordem_lista_idx` 20.200 · `mov_filial_data_idx` 14.648 · `mov_created_idx` 6.958 · `movimentacoes_empresa_id_uidx` 6.391 · `movimentacoes_criado_por_idx` 1.167 · `movimentacoes_filial_destino_id_idx` 675 · `movimentacoes_motivo_idx` 27 · `movimentacoes_ordem_uidx` 12 · `movimentacoes_forcado_idx` 3 |
| `ativos` | `ativos_pkey` 4.855.015 · `ativos_empresa_id_uidx` 298.313 · `ativos_patrimonio_idx` 25.357 · `ativos_patrimonio_service_tag_uidx` 16.414 · `ativos_filial_status_idx` 13.741 · `idx_ativos_substitui_ativo_id` 9.410 · `ativos_categoria_idx` 250 · `ativos_colaborador_idx` 12 · `ativos_service_tag_sem_patrimonio_uidx` 1 |
| `lancamentos_item` | `lanc_item_chamado_idx` 63.353 · `lanc_item_colaborador_idx` 17.213 · `lanc_item_filial_data_idx` 13.013 · `lancamentos_item_empresa_id_uidx` 12.186 · `lanc_item_estorna_uidx` 2.315 · `lancamentos_item_pkey` 1.222 · `lanc_item_item_filial_idx` 945 · `lanc_item_created_idx` 866 · `lanc_item_mov_idx` 635 · `lanc_item_criado_por_idx` 453 · `lanc_item_pendencia_idx` 42 · `lancamentos_item_forcado_idx` 0 · `lancamentos_item_regularizacao_idx` 0 |
| `eventos_admin` | `eventos_admin_quando_idx` 227 · `eventos_admin_pkey` 6 · `eventos_admin_autor_idx` 3 |
| `import_logs` | `import_logs_created_idx` 187 · `import_logs_pkey` 4 · `import_logs_filial_idx` 2 · `import_logs_filial_hash_idx` 0 |

Os índices de ordem de hoje **ficam**: `movimentacoes_data_ordem_idx` (60.937 scans), `lanc_item_created_idx` (866),
`eventos_admin_quando_idx` (227) e `import_logs_created_idx` (187). As três primeiras listas os usam hoje, em Index Scan ou
Incremental Sort (§4.1). O de `import_logs` existe, mas o planner não o usa na lista, que fica em Sort sobre Seq Scan nos dois
bancos com 12 e 4 linhas. De onde vêm os 187 scans dele não foi medido: outra consulta ou um plano antigo.

As leituras que não passam pela igualdade (as `rel_*`, as `security definer` e a porta, decisão 10) continuam podendo usar
esses índices. Não foi feita a prova de que nenhuma depende deles, e sem essa prova a regra 07/12-3 manda manter.

Três índices têm 0 scans: `lancamentos_item_forcado_idx` e `lancamentos_item_regularizacao_idx` (parciais, `where forcado` /
`where regularizacao`) e `import_logs_filial_hash_idx` (`filial_id, arquivo_hash, created_at desc`, a deduplicação do
import). Não são índices de lista, e ficam fora desta fase.

### 4.3 A forma, o lock e o custo

- **Uma migration, cinco `CREATE INDEX` comuns** (não `CONCURRENTLY`), com `set lock_timeout = '2s'` / `reset lock_timeout`.
  O `apply_migration` do MCP roda numa transação só com o ledger (medido na F63), e `CONCURRENTLY` não roda em transação.
  O lock `SHARE` bloqueia escrita, não leitura, durante o build. Com 4.063 / 1.634 / 531 / 130 / 12 linhas, o build é de
  milissegundos.
- **Nomes**: `movimentacoes_empresa_data_ordem_idx`, `ativos_empresa_atualizado_idx`, `lanc_item_empresa_created_idx`,
  `eventos_admin_empresa_quando_idx`, `import_logs_empresa_created_idx`.
- **Custo de escrita**: um índice a mais por tabela. `movimentacoes` passa de 14 para 15 índices; o INSERT do lote paga uma
  entrada de B-tree a mais por linha. Medir no ensaio o tempo do roteiro de lote antes/depois (régua: +10%).
- **Advisor esperado**: `unindexed_foreign_keys` cai de 38 para 36 nos dois bancos, porque os índices novos de
  `eventos_admin` e `import_logs` cobrem as FKs `eventos_admin_empresa_id_fkey` e `import_logs_empresa_id_fkey` (uma coluna
  só, `empresa_id`, na frente). Os outros três não cobrem FK nenhuma (as FKs compostas pedem a segunda coluna).

---

## 5. A tabela-verdade das TRAVAS

| Trava | Exige hoje (medido) | Depois | Commit |
|---|---|---|---|
| `empresa-legada-catraca.test.ts` | 66 `empresaDaOperacao(` em 24 arquivos, `legada: 0` em todos; `RPCS_POR_EMPRESA` **22** entradas (medido no `8359b401`; o censo dizia 21), entre elas `papel_na_empresa`, chamada só em `acesso.ts:119`; nega `papel_atual` | **reescrita como a catraca da sessão**: 0 `empresaDaOperacao(`; 0 `EMPRESA_LEGADA_ID` no app fora de `empresa-legada.ts` e `legada-permanente.ts`. A empresa da sessão é contada por arquivo, pela fonte: `aut.empresaId` vindo da guarda, ou `empresaDaSessao(` onde não há guarda (o número sai da implementação, decisão 5), com o destino (S/F) de cada uso. `RPCS_POR_EMPRESA` vai de **22 para 21**: sai `papel_na_empresa`, porque o `it.each` exige ao menos uma chamada e a última some. `contexto_da_sessao` fica fora da lista: não decide por cargo de outra empresa, só devolve o conjunto. Saem também a forma `LEITURA_PAPEL_ATUAL` (`queries/formas/auth.ts:14`, citada em `formas/catalogo.ts`) e a chave `papel_na_empresa` dos mapas de `rpc.ts` | B (vermelha) → 5 (verde) |
| `empresa-acervo-sem-leitura.test.ts` | `EXCECOES_TS_F65` 13 entradas / 16 usos; `LEITORES_F67C` 10 / 12; `EMPRESA_ID_NO_APP` 14 arquivos | emenda **F70**: o helper de igualdade (1 trecho, `src/lib/empresa/`) + `empresaDoRegistro` (3 tabelas) + `urlBackup` (1) + `listarFiliais`/`filiaisDoConsolidado`/`recusarFilialInexistente`/`gerados.ts` (trechos novos em `EMPRESA_ID_NO_APP`); o número exato de usos do helper por arquivo (5 listas + 2 exportações + os detalhes da §3 + os leitores diretos da §2.6 + o backup "tudo"), medido na implementação e travado | B → 6 e 7 |
| `rpc-unica-porta.test.ts` + mapas de `rpc.ts` | `ISENCOES_DE_SCRIPTS` 9 chaves; `ARGUMENTOS_ANULAVEIS` 4, `COLUNAS_DE_RETORNO_ANULAVEIS` 6, `ESCALARES_ANULAVEIS` 5 | `contexto_da_sessao` chamada só por `chamarRpc`; `p_empresa` anulável entra em `ARGUMENTOS_ANULAVEIS` (5), com o motivo (nulo = "a primeira"); nenhuma coluna de retorno anulável (as cinco são `not null` na função); `ESCALARES_ANULAVEIS` 5 → 4 (sai `papel_na_empresa`); a forma Zod da linha de retorno é `strictObject` | 4 |
| Conferidor de formas (`scripts/formas/conferir.mts`) e o catálogo de formas (`queries/formas/catalogo.ts`) | `chamavel()` exige `stable`/`immutable` e sem escrita; a matriz de tipos de argumento não tem "empresa opcional" | a forma nova `LEITURA_CONTEXTO_DA_SESSAO` no catálogo e no conferidor, com um tipo de matriz para `p_empresa uuid default null` (chamada com nulo e com a escolhida); a função nasce `stable` (decisão 1) | 4 |
| `diff-tipos.test.mts` | 121 funções | 122 funções; e as colunas de relação: +1 em `v_estoque_atual`, `v_pendencias` e `v_fila_pendencias` (`filial_id`). O `database.ts` é regenerado com a função e as três colunas | 2 |
| `permissoes.test.ts` | `podeLer` = há sessão; 1 exceção (`lancar-item-campos.tsx`) | `podeLer` = há empresa escolhida e cargo nela; a mesma exceção; nenhum componente deriva autorização de lista por prop | B → 7 |
| `confinamento-viewer.test.ts` | `SUPERFICIE_MINIMA = 104` | igual ou maior (só sobe); o seletor e o aviso não são superfície da porta | 7 |
| `use-filtros-tabela.test.ts` | 4 asserções; `CampoFiltro` não conhece `empresa` | igual (a trava da ficha "nasce verde" por varredura, com caso sintético) | B |
| `legada-no-sql.test.ts` | `CHAMAM_A_LEGADA = []`, `CARREGAM_O_LITERAL` 2 | igual: a função nova não chama `empresa_legada()` | 2 |
| `fronteira-admin.test.ts` | toda função de `queries/admin.ts` com `empresaId` 1º parâmetro, sem default; sem `EMPRESA_LEGADA_ID` | igual; `listarFiliaisAdmin` troca slugs por ids | 6 |
| `superficie-admin.test.ts` | `DECLARADOS` (service role) | igual: a F70 não cria `createAdminClient()` | n/a |
| `acesso-cargo.test.ts` | grade 4 cargos × casos; fixtures pela legada | fixtures pela empresa da sessão simulada (cookie); a plataforma com e sem membership continua `dev` | 5 |
| `leitores-por-empresa.test.ts` (actions e queries) | `EMP_A = EMPRESA_LEGADA_ID` | `EMP_A` = a empresa da sessão simulada | 5 |
| `assinatura-realtime.test.ts` | trava o texto `empresaDaOperacao()` nas 3 páginas | trava `empresaDaSessao()` (a prop vem do servidor) | 6 |
| `recorte.test.ts` | PRESENÇA de `recorteDe(…)`; `RECORTE_UNIVERSAL` só no módulo | o recorte da empresa (`alcance: 'empresa'`, `todas` sem filtro, a igualdade na consulta); `recorteDaPorta()` só em `src/app/r/**` (1); `recorteDe` sem contexto não compila | B → 6 |
| `migrations.lock.json` | 229 entradas, última `0230` | 233 (`0231`–`0234`), `npm run db:lock` em cada commit | 2 |
| `classificar-migration.mjs` | `-- classe:` a partir da `0159` | as quatro `ADITIVA` | 2 |
| `migrations-f38.test.ts` (`RECRIACOES_AUTORIZADAS`, 35 chaves; a lista de cobertura `DA_F38`) | `RECRIACOES_AUTORIZADAS` cobre só FUNÇÕES: a exaustividade compara `funcoesDefinidas(sql)` com a lista liberada | `DA_F38` += `0231`–`0234` ("nenhuma migration a partir da 0116 fica de fora"). `RECRIACOES_AUTORIZADAS` **sem entrada nova**: a `0231` cria função nova, e a `0233`/`0234` recriam views, que o mecanismo não cobre. Uma entrada com nome de view derrubaria a exaustividade. Diverge da Frente C ("exceção nominal … para cada função ou view recriada"): registrado na ata | 2 |
| `catalogo_secdef.sql` (`k_secdef` 82) | 81 `security definer` em `public` nos dois bancos (+ a lista) | `k_secdef` 83 (+ `contexto_da_sessao`, ACL só `authenticated`) | 3 |
| `definer_sem_tenant.sql` (`k_escopo_ok`) | | + `contexto_da_sessao` (chama `papel_na_empresa` por empresa do conjunto) | 3 |
| `integridade_tenant.sql` L4 (`cede7290…`, 38 funções) | a lista de exclusão duplicada | **constante inalterada** (`cede7290…`, 38 funções): `contexto_da_sessao` entra nas DUAS listas de exclusão, e o conjunto medido não muda — ata (i); conferida no CI | 3 |
| `empresa_no_acervo.sql` 7b/7c | 7c: nenhuma view com `empresa_id` + uma das oito | igual: as três views ganham `filial_id`, não `empresa_id` (decisão 11) | 3 |
| `seguranca_catalogo.sql` (checagem 3: `security_invoker` nas views de `public`) | verde | **continua verde, sem mudar a contagem**: a `0233` e a `0234` repetem `with (security_invoker = true)`, porque o `create or replace view` troca as opções `WITH (…)` inteiras (doc do PG 17, `sql-createview`) | 3 |
| `colunas-de-view.ts` (`src/lib/supabase/colunas-de-view.ts`, as colunas que o SQL garante) | `v_fila_pendencias` com `id`/`ordem` | + `filial_id` não nulo em `v_fila_pendencias` e `v_estoque_atual` (a junção com `filiais` garante) | 6 |
| `guardas-de-action.test.ts` (`GUARDAS`: `exigirPapel`, `exigirAdmin`, `exigirDev`, `exigirEscrita`, `exigirEscritaEm`) | todo export de `'use server'` chama uma guarda ou tem isenção nominal | `escolherEmpresa` usa `exigirPapel` com o piso `consulta`: toda empresa do contexto tem cargo (decisão 1), então qualquer logado ativo passa. Nenhuma isenção nova | 4 |
| Os roteiros de rollback (`supabase/tests/f6*_rollback.sql`, 13 que casam `^f6\d[a-z]?_rollback\.sql$`) e `supabase/CLAUDE.md` | capturam o catálogo da cadeia no início e reaplicam até a `0230` | rodam o `F70-desfaz.sql` antes do `F69B-1` e reaplicam `0231`→`0234` depois da reaplicação que hoje vai até a `0230`. O `supabase/CLAUDE.md` passa a dizer "a reaplicação vai até a 0234". Mais o `f70_rollback.sql` novo | 3 |
| Injetor (`scripts/db/mutacoes.mjs`) | 225 + 2 em quarentena | 229 (decisão 16); o teto sobe em `mutacoes.test.mts:404` | 8 |
| Advisors de segurança | WARN `authenticated_security_definer_function_executable` 49 | 50 (cresce pelo desenho: a função nova é definer para `authenticated`); declarado antes do apply | 2 |

**As travas novas** (Frente B, cada uma vermelha antes da correção, com a saída em `docs/f70-evidencias/B-travas/`):

1. o forjado em `supabase/tests/isolamento_tenant.sql`;
2. `supabase/tests/contexto_da_sessao.sql` (a ordem, o cargo, a conta compartilhada, a membership desativada, a
   plataforma, `anon` e `service_role`);
3. a catraca da sessão;
4. a trava "sem mistura";
5. as travas da ficha, que nascem verdes, cada uma com caso sintético: `?empresa=` fora de `/r/[empresa]`; `CampoFiltro`
   sem `empresa`; autorização por lista recebida por prop;
6. os testes de componente do seletor e do aviso;
7. o roteiro dos planos (`supabase/tests/planos_listas_f70.sql`), pelo nome do índice, sem `Sort` nem `Incremental Sort`
   (§4.1);
8. **o leitor direto por empresa** (`src/lib/empresa/leitor-direto.test.ts`). Varre todo `.from('<tabela ou view do acervo e do
   catálogo>')` e toda `generateMetadata` que lê o acervo, em `src/lib/queries`, `src/lib/actions` e `src/app`. Cada leitura tem
   de passar por `daEmpresa`, por `recortarPorUnidade`, pela leitura por id com a regra da §3, ou por uma exceção nominal com
   motivo, e a lista é contada. Nasce vermelha, e a saída vermelha é o inventário da §2.6. Com caso sintético: um
   `listarItensAtivos` sem empresa plantado reprova;
9. **a empresa do render** (decisão 5): toda action de destino S que grava compara a empresa do formulário com a da sessão.
   É um teste de action com duas "abas", em que o formulário de A é enviado depois da troca para B e a gravação é recusada;
10. **a foto de "nada muda"** (§2.5): com uma empresa só, o HTML das telas tocadas e as URLs do PostgREST antes e depois.
    Difere só a condição de empresa.

---

## 6. O desenho: as vinte decisões

**1. A função do contexto.** `public.contexto_da_sessao(p_empresa uuid default null)`, que devolve `table (id uuid, slug
text, nome text, papel public.papel_usuario, escolhida boolean)`. É `language sql`, `stable`, `security definer`, com
`set search_path = ''` e nomes qualificados.

```sql
with alcancaveis as (
  select e.id, e.slug, e.nome, e.created_at, public.papel_na_empresa(e.id) as papel
    from public.empresas e
   where e.id = any (array (select public.empresas_do_membro()))
), validas as (
  select * from alcancaveis where papel is not null
), escolha as (
  select coalesce(
           (select v.id from validas v where v.id = p_empresa),
           (select v.id from validas v order by v.created_at, v.id limit 1)) as id
)
select v.id, v.slug, v.nome, v.papel, v.id = (select id from escolha)
  from validas v
 order by v.created_at, v.id
```

- **Lê `empresas` sem abri-la.** A tabela continua deny-all (fato 4). A função é `security definer`, e por isso lê como
  dona. Ela só lê as linhas cujo id está em `empresas_do_membro()`, que é a mesma fonte da RLS.
- **Nada de `razao_social`, `cnpj`, `config` nem `cor_acento`.** Isso fica para a F70B.
- **O ramo da plataforma vem de graça.** `empresas_do_membro()` já tem o ramo da plataforma, e `papel_na_empresa` dá
  `dev` para ela.
- **A ACL** é `revoke all … from public, anon, authenticated, service_role` e depois `grant execute … to authenticated`.
- **A saída não tem coluna `empresa_id`.** Isso evita confusão com as varreduras de leitura de `empresa_id`.
- **A régua de custo, escrita antes de medir.** No ensaio, com fixture de 2 empresas, o `explain (analyze)` de
  `select * from contexto_da_sessao(null)` deve dar ≤ 2 ms para o membro comum e para a plataforma. Deve também dar ≤ o
  custo de hoje de `papel_na_empresa(<A>)` + 1 ms. Com N empresas alcançáveis, o custo é N chamadas de `papel_na_empresa`.
  Hoje N = 1. Uma plataforma com dezenas de empresas é assunto da F73: aí a régua se remede.
- **`stable`, no catálogo de formas e no conferidor.** O `chamavel()` do conferidor exige `stable` ou `immutable` e sem
  escrita. A forma nova `LEITURA_CONTEXTO_DA_SESSAO` é `strictObject`, com as cinco colunas não nulas (§5). Por isso uma
  coluna a mais no retorno é uma função nova, e não uma recriação (a nota da F70B, §10).

**2. A primeira empresa.**
- **A ordem** é `empresas.created_at`, depois `id`. Hoje isso põe a WAP primeiro para todo mundo.
- **Com a membership desativada na escolhida,** a empresa sai de `empresas_do_membro()`. O contexto cai na primeira ativa,
  sem erro.
- **Sem nenhuma empresa alcançável,** a função não devolve linha. O app trata isso como hoje trata a sessão sem perfil ativo:
  `getOperador` devolve `null`, e o layout manda para `/login` com a mensagem de hoje. Nenhuma tela nova.

**3. O cookie.**

| Atributo | Valor |
|---|---|
| Nome | `empresa_escolhida` |
| Conteúdo | só o uuid; formato inválido conta como ausente |
| `httpOnly` | sim |
| `secure` | em produção |
| `sameSite` | `lax` |
| `path` | `/` |
| `maxAge` | 180 dias |

- **Quem grava:** só a action `escolherEmpresa`, e só depois de o banco confirmar (decisão 7).
- **Quem apaga:** só o logout. A trava conta os dois.
- **Quem lê:** só `src/lib/empresa/contexto.ts`.
- **Nunca autoriza.** O valor do cookie só chega ao banco como `p_empresa` de `contexto_da_sessao`, e o banco devolve a
  escolhida dentro do conjunto. Um cookie forjado com outra empresa cai na primeira.
- **No logout** o cookie é apagado, por cortesia. Na troca de conta no mesmo navegador, o banco já recusa a empresa que a
  conta nova não alcança.
- **`proxy.ts` nunca lê este cookie** (a doc do Next 16: o proxy faz só checagem "otimista").

**4. O que o contexto carrega.** A escolhida (`id`, `slug`, `nome`, `papel`) e as alcançáveis (`id`, `slug`, `nome`).
- **As unidades** saem de `unidadesDaEscolhida()` (§2.4): uma leitura de `filiais` por empresa, ativas e desativadas, com
  `{ id, slug, ativo }`. Ela substitui a leitura que `getOperador` faz hoje, que traz só os ids das ativas e só serve ao
  `escopoEscrita`. O escopo de escrita continua saindo de `membros`/`operador_filiais`, só para o operador.
- **As leituras por request, o número esperado** (escrito antes de medir):
  - o layout continua com 9 leituras para o operador e 7 para os outros;
  - a RPC do contexto substitui a de `papel_na_empresa`, e a leitura das unidades substitui a das filiais ativas;
  - o selo de pendências e o de conflitos continuam com uma contagem cada: no modo `todas` ganham uma condição (a igualdade,
    ou o `in` dos ids), e `contarGruposConflito` deixa a varredura `chavesDasFiliais`.
- **Na run, conte as leituras antes e depois, por cargo,** com o instrumento da F66 (o número de chamadas ao PostgREST por
  render). Se o número divergir do esperado, a divergência vai para a ata com o motivo.

**5. A empresa da sessão no lugar da operação.**
- **`empresaDaOperacao()` some.** `EMPRESA_LEGADA_ID` fica só como espelho testado de `empresa_legada()`
  (`empresa-legada.ts`, `legada-permanente.ts`) e na porta.
- **O contexto tem três desfechos.** `contextoDoApp()` devolve `{ ok, contexto }`, `{ semEmpresa }` (zero linhas) ou
  `{ falha }` (erro da RPC: rede, PostgREST, timeout).
  - Só `semEmpresa` manda para `/login`, com "Sua sessão não tem empresa. Entre de novo."
  - A falha vira a mensagem `MSG_FALHA_AO_CONFERIR` de `acesso.ts` ("tente de novo"), e o layout não desloga por ela. É a
    lição da F21: relogar não conserta uma falha de rede.
  - Teste com a RPC devolvendo `error`.
- **A empresa chega à action pela guarda.** `exigirPapel`, `exigirAdmin`, `exigirDev`, `exigirEscrita` e `exigirEscritaEm`
  leem o contexto uma vez e devolvem a `Autorizacao` com `{ papel, empresaId }`. A action usa `aut.empresaId` e não lê a
  sessão de novo. Assim a guarda e o corpo leem o MESMO momento, e a RPC do contexto é chamada uma vez por action.
  `empresaDaSessao(): Promise<string>` (em `src/lib/empresa/contexto.ts`) fica para os pontos sem guarda, as páginas, por
  `cache()`. O `cache()` do React não garante memoização dentro de Server Action, e a doc oficial não afirma isso; o desenho
  não depende dele.
- **`exigirEscritaEm(filiais)` lê o cargo na empresa das filiais.** Resolve a empresa de cada filial (`empresaDaFilial`) e
  exige que todas sejam da mesma. O cargo é lido NESSA empresa (o contexto com `p_empresa` = a da filial), e não na
  escolhida. Um lote com filiais de duas empresas é recusado com mensagem pt-BR. O atalho de admin, que hoje confere só
  `ids[0]`, passa a valer para o lote inteiro. É o caso P4 (§2.1). Quando a empresa das filiais é a escolhida, a guarda
  reaproveita a leitura do contexto; quando não é, faz uma leitura a mais, que o teste conta.
- **A empresa do render viaja com o formulário.** Toda action de destino S que grava recebe `empresaDoRender`: admin, motivos,
  senhas, o reset "tudo", o import, itens, kits, tipos e o colaborador sem filial.
  - O campo é oculto e vem do Server Component que desenhou o formulário.
  - A guarda compara o campo com a escolhida da sessão. Se divergir (a troca foi feita em outra aba, ou a membership caiu no
    meio), recusa com "A empresa mudou em outra aba. Recarregue a página.", e nada é gravado.
  - O destino F não precisa disso: a empresa sai da filial.
  - A confirmação das ações destrutivas (o reset, apagar usuário) também mostra o nome da empresa.
  - A trava 9 (§5) prova com duas abas.
- **`getOperador` devolve `empresaId`,** e `Operador` ganha o campo, que alimenta `Permissoes` (decisão 14).
- **A catraca** conta a empresa da sessão por arquivo, pela fonte (`aut.empresaId` ou `empresaDaSessao(`). A contagem cai:
  `dev.ts` vai de 11 usos para 3, um por action.
- **Os 66 destinos** estão em §2.3.
- **Onde a operação tem filial,** a empresa é a da filial: #28, 36, 37, 41, 64 e os ramos com filial dos ternários. A trilha
  continua com a empresa ALVO.
- **`papelAtual` e `podeEscreverFilial`** (0 consumidores) saem do código.

**6. O recorte da empresa.** Está na §2.4.
- **O tipo.** `RecorteDeLeitura` ganha `alcance: 'empresa'` com `{ empresaId, unidades }`. `RECORTE_UNIVERSAL` sai da área
  logada e fica só em `recorteDaPorta()`.
- **A vista da tela e o filtro da consulta se separam.** `efetivar` sem filtro devolve `modo: 'todas'`, a tela de hoje.
  `recortarPorUnidade` traduz `todas` para a igualdade de empresa, por família:
  - tabela: `daEmpresa`;
  - view sem `empresa_id`: o `in(filial_id)` de todas as unidades;
  - os conflitos: `eq('empresa')`.

  Com filtro, o modo é `lista`, por id.
- **A saída recusada.** Devolver `todas` sem a igualdade voltaria a misturar pendências, conflitos, gerados e saldos de itens,
  porque o `todas` de hoje não filtra nada (`recorte-consulta.ts:55-56`).
- **`alcancaSemUnidade`** quer dizer "as linhas sem filial DA ESCOLHIDA". A prova é a igualdade de `empresa_id` em
  `relatorios_gerados` (a exceção F65, recontada).
- **As 13 chamadas da área logada** são conferidas uma a uma, por teste de PRESENÇA. `recorteDe` exige o contexto.
- **Para a plataforma,** o recorte é só a escolhida. Para o membro de uma empresa, o resultado é o de hoje.
- **O visualizador por senha** mantém o recorte dele: `recorteDaPorta()`, a empresa da senha (F68).

**7. O seletor e a troca.**
- **Onde fica:** `src/components/layout/seletor-empresa.tsx`, no header do desktop e no menu do celular.
- **Quando aparece:** com 2 ou mais alcançáveis. Com 1, não renderiza nada (nem o rótulo).
- **O rótulo** é "Empresa". O botão mostra o nome da escolhida, e a lista marca a escolhida com `aria-current`.
- **A troca tem dois modos,** num campo Zod explícito: `escolherEmpresa({ empresaId, rota, modo })`.
  - **`modo: 'trocar'`** (o seletor): o destino sai da função pura `destinoDaTroca(rota)`:
    - rota com id ou slug de registro (`/ativos/[id]`, `/relatorios/gerados/[id]`) → a lista da área;
    - `/relatorios/<filial>` → `/relatorios/geral`;
    - saem os parâmetros que carregam id ou slug de registro, numa lista fechada com teste: `filial`, `ativo`, `ativos`,
      `duplicar`, `item`, `alvo`, `autor`;
    - as outras rotas ficam como estão.
  - **`modo: 'abrir-registro'`** (o botão do aviso, decisão 8): o destino é a própria rota, só validada. É "a troca e a volta
    à mesma URL" da ordem.
- **A confirmação antes do cookie.** A action chama `contexto_da_sessao(p_empresa = empresaId)` pela porta única e só grava o
  cookie se vier uma linha com `escolhida = true` e `id = empresaId`. Senão, recusa com "Você não tem acesso a essa
  empresa." e não grava. O teste de action prova que o uuid alheio não grava o cookie (critério 6 da ordem).
- **A guarda** é `exigirPapel` com o piso `consulta` (§5).
- **Sem redirecionamento aberto, pela forma canônica.**
  - `new URL(rota, 'http://x')` tem de dar a origem `http://x`.
  - O destino é reconstruído de `pathname + search`, nunca da string crua.
  - `\`, caracteres de controle e `%2F%2F` no começo são recusados.
  - Os casos `/\host`, `/%2F%2Fhost`, `/<tab>/host`, `//host` e `https:…` estão na tabela de teste de `destinoDaTroca`.
- **A gravação e o redirect.** A action grava o cookie e faz `redirect(destino)`, que leva o RSC Payload novo na mesma
  resposta. Se o destino for a própria rota, gravar o cookie já re-renderiza a página.
  - A ordem diz que a action "devolve a rota" (Frente D). O redirect cabe na margem que a decisão 7 da ordem deixa para o
    refresh, e evita mostrar um quadro da página velha com a empresa nova.
  - A divergência está na ata.
- **Depois da troca confirmada,** o foco vai ao `<main>`, e um `aria-live="polite"` anuncia "Empresa trocada para <nome>".

**8. O registro de outra empresa.** A regra está na §3.
- **O componente:** `src/components/layout/registro-de-outra-empresa.tsx`. Ele recebe só `{ nomeEmpresa, empresaId, rota }`
  e nenhum campo do registro.
- **O botão "Abrir na <nome>"** chama a mesma action com `modo: 'abrir-registro'`: o destino é a própria URL (decisão 7).
- **A metadata** segue a mesma regra (§3): o `<title>` de `/ativos/[id]` não leva o patrimônio de um registro de outra
  empresa.
- **O slug repetido em várias alcançáveis:** um botão por empresa, na ordem do contexto.
- **A prova:**
  - o teste de componente mostra que o HTML não tem nenhum campo do registro;
  - o teste de rota mostra que a consulta de detalhe e a `generateMetadata` não são feitas sem a igualdade, nem depois de
    vazias;
  - o teste do botão, em cada rota com a coluna (a), termina no registro.

**9. Os índices.** Estão na §4.
- **Cinco `CREATE INDEX` comuns numa migration só,** com `lock_timeout 2s`. Os cinco têm o mesmo motivo e o mesmo rollback.
- **A régua:**
  - no ensaio, com a fixture de volume declarado (§4.1): o nome do índice novo no plano, sem `Sort` nem `Incremental Sort`,
    nas 5 listas;
  - em produção: o plano não piora (sem Seq Scan novo, sem Sort novo).
- **Os antigos ficam** (§4.2).

**10. A igualdade nas listas.** O helper único é `daEmpresa(query, empresaId)`, em `src/lib/empresa/igualdade.ts`. É o único
trecho com o literal `empresa_id` nas listas.
- **Quem usa o helper:** as 5 listas, as 2 exportações, as consultas de detalhe da §3, os leitores diretos da §2.6, o backup
  "tudo" e o `todas` do recorte nas tabelas (decisão 6).
- **Quem não usa:** as `rel_*`, as `security definer` e a porta.
- **O `in(filial_id, …)` redundante** sai da lista quando as unidades pedidas forem TODAS as da escolhida. Com um filtro de
  filial, o filtro fica.
- **A emenda F70** na trava da F63 conta os usos do helper por arquivo.

**11. As views com `filial_id`** (a `0233` e a `0234`).
- **`v_estoque_atual` (a `0233`).** A coluna nova é `filial_id`, no fim da lista de colunas. Não é `empresa_id`, porque a 7c
  reprova (fato 12). A view passa a agrupar por `f.id, f.slug, a.categoria, a.status`.
- **`v_pendencias` e `v_fila_pendencias` (a `0234`).** As duas ganham `filial_id` no fim. `v_pendencias` expõe o
  `a.filial_id` que já junta (`0060`). A fila o repassa nos dois ramos do `union all` (`0052`), e `v_pendencias_item` já tem
  `pi.filial_id`. Todas as linhas têm filial, porque os dois ramos juntam `filiais` por `join`.
- **O `create or replace view` repete `with (security_invoker = true)`.**
  - O replace troca as opções `WITH (…)` inteiras (doc do PG 17, `sql-createview`). Sem a cláusula, a view passaria a rodar
    como dona.
  - Repetir a cláusula é a convenção do repositório (`0006`, `0021`, `0028`, …, `0144`).
  - O `relacl` é preservado.
  - Depois de cada apply no ensaio, confere-se `pg_class.reloptions` das três views.
- **Dependentes.** `v_estoque_atual` tem 0, medido nos dois bancos. Os de `v_pendencias` e `v_fila_pendencias` se medem na
  run, antes do apply. O esperado é que só a fila dependa de `v_pendencias`.
- **O rollback** não tira coluna com `create or replace`. Ele faz `drop view` (a fila antes de `v_pendencias`) e `create view`
  nas formas da `0006`, da `0060` e da `0052`, com `security_invoker`.
  - **Os grants seguem o padrão do `F69-desfaz.sql:73-81`:** o grant a um papel só entra se o `pg_default_acl` daquele banco
    conceder a ele. Em produção e no ensaio, o default ACL dá `arwdDxtm` aos quatro papéis, e o `drop`+`create` já o herda.
    No CI não há default ACL: o `relacl` de antes da `0231` é NULL, e nenhum grant entra.
  - **O critério de "igual"** é o `relacl` do MESMO banco antes da `0231`, nunca o número medido em produção. O
    `f70_rollback.sql` imprime as três views antes e depois.
- **`listarFiliaisAdmin`** passa a recortar por `.in('filial_id', ids de todas as unidades da escolhida)`.

**12. O tempo real e o backup.**
- **As 3 assinaturas** usam a escolhida. A segurança continua sendo a RLS de SELECT de cada assinante. A assinatura é só
  INSERT, e o DELETE, que o Realtime não filtra por RLS, nem é assinado.
- **`urlBackup`:** o log tem de ser da escolhida (§2.4). Um log de outra empresa alcançável é recusado com a frase "Este
  backup é de outra empresa."

**13. O `/dev`.** `getDiagnostico` conta 7 tabelas pela escolhida, e o painel mostra "Empresa: <nome>".
- `profiles` continua do sistema, com o rótulo "(do sistema)".
- O resumo de integridade (a `amostra` incluída) e o ledger continuam do sistema, com o rótulo "(do sistema)" ao lado de
  "Empresa: <nome>".
- O filtro "Quem fez" (`listarAutoresDaAuditoria`) mostra os membros da escolhida, mais as contas da plataforma com o rótulo
  "(suporte do sistema)".
- A Zona destrutiva e o backup "tudo" estão na §2.4: `daEmpresa` em cada tabela do bloco, com as contagens iguais às da
  prévia.

**14. `Permissoes` e `podeLer`.**
- O tipo vira `Permissoes = { papel, escopoEscrita, empresaId }`. `Operador` ganha `empresaId` (decisão 5), e `Permissoes`
  continua sendo um subconjunto estrutural dele (`(app)/layout.tsx:115`, `podeLer(operador)`).
- `podeLer(p)` = `p != null && p.empresaId != null && p.papel != null`.
- A paleta continua consumindo `podeLer`.
- Nenhum componente deriva autorização de lista recebida por prop (a trava da F50 continua, com 1 exceção).

**15. As provas de duas empresas e de "nada muda".**

| Camada | O que prova | O que não prova |
|---|---|---|
| CI | Fixtures A e B nos roteiros: o forjado, a conta compartilhada, a plataforma, a ordem, os planos | o app |
| Mesa | Testes de componente e de rota com duas empresas fictícias ("Empresa Alfa", "Empresa Beta"), inclusive com o MESMO slug de filial nas duas; a foto de "nada muda" com uma empresa só (§2.5) | o banco real |
| Fotos | A prévia fictícia (`scripts/design/previa-f70.tsx`): o seletor e o aviso, claro e escuro, desktop e celular | o fluxo |
| Ensaio | A segunda empresa só dentro de uma transação com ROLLBACK, conferida pelas contagens de `empresas`, `filiais` e `membros` antes e depois | a persistência |
| Produção | O contexto conta a conta (divergência 0) e o forjado sem segunda empresa | que uma segunda empresa real funciona |

**16. O injetor.** Quatro mutações, uma por classe de trava que nenhum teste de mesa derruba:

| Mutação | O que a derruba |
|---|---|
| `contexto-aceita-empresa-forjada` (troca o `coalesce` por `p_empresa` cru) | o roteiro com `p_empresa` = B forjada exige EXATAMENTE uma linha com `escolhida = true`, e que ela seja A. Só "B não aparece" não mata a mutação: as linhas vêm de `validas`, e o mutante muda só a coluna `escolhida` |
| `contexto-sem-ramo-plataforma` (troca `empresas_do_membro()` pelo ramo de membership só) | a plataforma no roteiro |
| `contexto-primeira-sem-ordem` (tira o `order by v.created_at, v.id` da CTE `escolha`; o trecho mutado inclui o `limit 1`, porque o `order by` aparece duas vezes no corpo e o `trocarNoCorpo` exige trecho único) | a ordem no roteiro. A fixture insere PRIMEIRO a empresa que não deve ser escolhida e dá `created_at` explícito e mais antigo à que deve. Com o mesmo `created_at` (o `now()` da transação), o mutante seria equivalente |
| `indice-lista-ordem-trocada` (`data asc`) | o roteiro dos planos, que verifica o NOME do índice novo. Só "sem Sort" não mata a mutação: o antigo `movimentacoes_data_ordem_idx` também dá plano sem Sort |

O teto vai de 225 para 229.

**17. O rollback e a ordem.** `supabase/rollback/F70-desfaz.sql`, idempotente:
- `drop function if exists public.contexto_da_sessao(uuid)`;
- `drop index if exists` dos cinco;
- as três views de volta às formas da `0006`, da `0060` e da `0052`, com os grants condicionais (decisão 11).

Ensaiado por `supabase/tests/f70_rollback.sql` até a impressão do catálogo de antes da `0231`, com o irmão de mesa
`rollback-f70.test.ts`.
- **A ordem:** revert do PR de código + deploy PRIMEIRO, porque o app novo chama a função. Depois, o `F70-desfaz.sql`.
- **Nos roteiros de rollback,** o `F70-desfaz.sql` roda ANTES do `F69B-1`. Cada roteiro que o roda reaplica `0231`→`0234`
  depois da reaplicação que hoje vai até a `0230`. Sem isso, a comparação com o catálogo da cadeia inteira cai. São 13
  roteiros e o novo. Os rollbacks F62 a F69B são medidos no CI com a F70 no lugar.
- **O par contíguo continua:** o `F69B-1`/`F69B-2` → `F69-desfaz` segue contíguo, e o "imediatamente precedido" de
  `rollback-f69b.test.ts:265-310` não quebra.

**18. O mapa da raiz.** Cria `src/lib/empresa/` (`contexto.ts`, `igualdade.ts`, `destino-da-troca.ts` e os testes) e acrescenta
só a palavra `empresa/` à linha do mapa do `CLAUDE.md` da raiz (a linha `colaboradores/ ajuda/ versoes/`). Fica registrado na
ata.
- **A alternativa recusada:** `src/lib/auth/`. Ela já tem `CLAUDE.md` próprio e trata de quem é a pessoa, não de qual empresa
  a tela mostra. A ficha nomeia `src/lib/empresa/contexto.ts`, e a F70B vai pendurar a marca no mesmo módulo.

**19. A ficha F70 em três.** O texto proposto está na §10. **Nesta run ela não é reescrita no `PLANO-MULTIEMPRESA.md`**: a
ordem limita a run bloqueada ao PLAN. Ela entra no primeiro commit de documentação da run seguinte.

**20. A versão e o registry.** O texto proposto está na §10. **Nesta run não há bump.** A regra 8 amarra toda versão a uma
entrada no CHANGELOG, a um registry e a uma tag. Uma run bloqueada não entrega nada ao operador, e publicar `1.80.0` sem a
fase reprovaria `registry.test.ts`/`cobertura-changelog.test.ts` ou mentiria no `/versoes`.

---

## 7. As migrations e o rollback

| Ordem | Arquivo | Classe | O que faz | Rodapé (rollback) |
|---|---|---|---|---|
| 1 | `0231_contexto_da_sessao.sql` | ADITIVA | a função (decisão 1), a ACL, o `comment` | `drop function if exists public.contexto_da_sessao(uuid);` |
| 2 | `0232_indices_de_lista_por_empresa.sql` | ADITIVA | os 5 índices, `set lock_timeout = '2s'` … `reset lock_timeout` | `drop index if exists` dos 5 |
| 3 | `0233_estoque_atual_com_filial.sql` | ADITIVA | `create or replace view public.v_estoque_atual with (security_invoker = true)` com `filial_id` no fim | a view da `0006` + `security_invoker` + os grants condicionais ao default ACL |
| 4 | `0234_fila_pendencias_com_filial.sql` | ADITIVA | `create or replace view` de `v_pendencias` e de `v_fila_pendencias`, `with (security_invoker = true)`, com `filial_id` no fim | `drop view` da fila e de `v_pendencias` + as formas da `0060` e da `0052` + os grants condicionais |

- **A ordem de apply:** ensaio, depois produção, `0231` → `0234`, ANTES do deploy. O app velho não chama a função e lê as
  views pelas colunas de hoje: a coluna no fim não o quebra.
- **A ordem de rollback:** revert do PR de código e deploy → `F70-desfaz.sql` (as views, os índices, a função).
- **O que o rollback não toca:** nenhum dado.

---

## 8. O "antes"

**O definitivo** (07/12, 13:54–13:56, depois do fecho da F69B): [`f70-evidencias/antes/antes-07-12.txt`](f70-evidencias/antes/antes-07-12.txt).
O que mudou em relação ao provisório abaixo:
- **as funções:** 134 / 82, md5 `f9e9aa2a36635638d2c299a41c069d99`, nos dois bancos (a `0230` acrescentou
  `plataforma_admins_fora_de_membros` e reescreveu `membros_guarda_dev`). Policies, índices e a view: iguais;
- **o ledger:** produção 214, ensaio 227, os dois terminando na `0230`;
- **as checagens de produção:** `conflito_entre_filiais` 54 (era 56 até as 13:39; o dado andou sozinho, a F70 não tinha
  escrito nada). **A linha travada** é backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
  detentor_em_estado_sem_dono 1 · as outras 0; no ensaio, operador_sem_filial 1;
- **a visão conta a conta e os planos:** iguais aos do provisório (produção `d3691c37…`, 14 contas; ensaio `7f842dc6…`, 5).

**O provisório** (07/12, 10:57–11:06, antes do fecho da F69B), que fica como registro:

Medido em 07/12, entre 10:57 e 11:06, com `docs/f70-evidencias/instrumentos.sql`. Só contagem, nome de objeto, texto de
esquema, plano e hash. Detalhe: [`f70-evidencias/censo-07-12.md`](f70-evidencias/censo-07-12.md).

### 8.1 Catálogo (idêntico nos dois bancos)

| Medida | Valor |
|---|---|
| Funções em `public` / `security definer` | 133 / 81 |
| md5 das funções (assinatura + `prosrc` + ACL) | `2f1748fd77574b76acd63859f6c23dd3` |
| Policies / md5 de `qual`+`with_check` | 62 / `4b47960002a1d5c030801e850a5af8e8` (igual ao "antes" da F69B) |
| Índices: `ativos` / `import_logs` / `eventos_admin` / `movimentacoes` / `lancamentos_item` | 9 / 4 / 3 / 14 / 13 (md5 `916a0af4d5e26e7330dd6cb7d75b2b4f`) |
| `v_estoque_atual`: md5 da definição / opções / colunas / dependentes | `7dfa2ed9ceae80605a6090eb1ef262c6` / `{security_invoker=true}` / `filial, categoria, status, total` / 0 |
| Funções `^contexto` | 0 |
| PostgreSQL | 17.6 (produção) · 17.11 (ensaio) |

### 8.2 As 13 checagens (`chave`, `total`)

| Banco | Diferentes de 0 | Zeradas |
|---|---|---|
| Produção | `backup_orfao` 12 · `arquivo_termo_orfao` 3 · `conflito_entre_filiais` 56 · `detentor_em_estado_sem_dono` 1 | as outras 9 |
| Ensaio | `operador_sem_filial` 1 | as outras 12 |

### 8.3 Advisors (contados por nível e nome)

| Banco | Segurança | Performance |
|---|---|---|
| Produção | INFO `rls_enabled_no_policy` 8 · WARN `anon_security_definer_function_executable` 2 · WARN `authenticated_security_definer_function_executable` 49 · WARN `auth_leaked_password_protection` 1 | INFO `unindexed_foreign_keys` 38 · INFO `no_primary_key` 1 · INFO `unused_index` 6 · WARN `multiple_permissive_policies` 1 |
| Ensaio | igual a produção (8 · 2 · 49 · 1) | INFO `unindexed_foreign_keys` 38 · INFO `no_primary_key` 1 · INFO `unused_index` 35 · WARN `multiple_permissive_policies` 1 |

Depois da F70, o esperado é:
- `authenticated_security_definer_function_executable` vai de 49 para 50 (a função nova);
- `unindexed_foreign_keys` vai de 38 para 36 (§4.3);
- o resto fica igual.

### 8.4 A visão da empresa conta a conta

Cada conta viva foi lida com as claims dela, numa transação só de leitura. O vetor de cada conta é `pne` (`papel_na_empresa`
da legada), `plat` (`e_plataforma()`), `em` (a contagem de `empresas_do_membro()`), `wap` (se a legada está no conjunto),
`fil` (as filiais visíveis), `fa` (as filiais ativas) e `ue` (a contagem de `unidades_de_escrita()`). A saída é só contagem,
histograma e md5, sem id.

| Banco | Contas | md5 do vetor | Histograma |
|---|---|---|---|
| Produção | 14 | `d3691c37a3c5df3eb4074652cf4d2c9a` | `dev`+plataforma, `ue=6`: 2 · `admin`, `ue=6`: 2 · `consulta`, `ue=0`: 5 · `operador`, `ue=1`: 3 · `operador`, `ue=2`: 2 (todas com `em=1`, `wap=true`, `fil=6`, `fa=6`) |
| Ensaio | 5 | `7f842dc68396154e5234536423902962` | `admin`, `ue=6`: 1 · `consulta`: 1 · `operador`, `ue=0`: 1 · sem cargo, `em=0`, `fil=0`: 2 |

**A linha que a função do contexto tem de reproduzir**, conta a conta:
- a escolhida = a legada;
- `papel` = `pne`;
- a quantidade de alcançáveis = `em`.

As 2 contas sem empresa do ensaio têm de receber zero linhas. A plataforma muda com a `0230` (sem membership): o `pne` dela
continua `dev`, pelo ramo da plataforma. **Refazer depois do fecho da F69B.**

### 8.5 Os planos de hoje

Os planos estão na §4.1, produção e ensaio, nas formas "hoje" e "f70".

### 8.6 O que este "antes" não tem

- **O tempo por rota (`medir.mjs`)** pede as credenciais do smoke, que ficam no `.env.local`, e esta run não abre esse
  arquivo. A régua, escrita antes de medir, é: a mediana (p50) do TTFB por rota depois ≤ 1,15 × antes, ou antes + 40 ms, o
  que for maior. O p95 só se registra, porque é ruído com N = 11 (a F66 mostrou isso).
- **O conferidor e o smoke** dependem das mesmas credenciais. Ficam para a run com a F69B fechada, pelo caminho que a F69B
  usar.

---

## 9. A ordem dos commits e as sabotagens

> **Executado em 07/12/2026.** Código CONGELADO no SHA `e02cd274ac4eb9e2ade16b812643fda81b019373` (o commit 8, o injetor): os
> commits 9 e 10 só mexem em documentação e na versão. Os commits, na ordem: 1 `4bcd4543` · 2 `f997a664` (0231), `7ede5665`
> (0232), `d9d811ed` (0233), `8749363c` (0234), cada um com a trava só até a própria migration · 3 `40167c29` · 4 `5fde9fde` ·
> 5 `ee144565` · 6 `999aed8f` · 7 `051494fd` · 8 `e02cd274`. As sabotagens A–J com saída real: `f70-evidencias/D-sabotagens/`
> (a F, variante do literal, achou um furo na catraca — ata (dd)).

| Commit | Conteúdo | Sabotagem que prova a trava (saída real em `B-travas/`) |
|---|---|---|
| 0 | este PLAN, o censo, a ordem | n/a |
| 1 | as travas vermelhas (§5, travas novas 1–10) | cada uma reprova contra o código de hoje; a saída da trava 8 é o inventário da §2.6 |
| 2 | `0231`, `0232`, `0233`, `0234`, um commit por migration, com `db:lock` | o roteiro do contexto e o forjado passam; os planos passam; `reloptions` das views com `security_invoker` |
| 3 | roteiros, catálogos (`k_secdef` 83, `k_escopo_ok`, L4), `F70-desfaz.sql` + `f70_rollback.sql` | a L4 com a constante medida no CI |
| 4 | `src/lib/empresa/contexto.ts` (os três desfechos), o cookie, `escolherEmpresa` (os dois modos, a confirmação antes do cookie) | o cookie forjado cai na primeira; o uuid alheio não grava o cookie (testes de action) |
| 5 | a empresa da sessão: a catraca, os 66 usos, a guarda que devolve a empresa, `exigirEscritaEm` por empresa da filial, a empresa do render, por área (admin, dev, destrutivo, demais) | a catraca da sessão verde; um `empresaDaOperacao(` plantado reprova; o formulário de A enviado depois da troca para B reprova (trava 9) |
| 6 | o recorte da empresa, `unidadesDaEscolhida`, `listarFiliais`, o Consolidado e a fonte do relatório, os leitores diretos da §2.6, a fila e os conflitos por id, o tempo real, o backup, as views, o `/dev`, `chaveDoEscopo` pelo slug | a trava "sem mistura" e a trava 8 verdes; um `listarItensAtivos` sem empresa plantado reprova; o snapshot do Consolidado de A com uma linha de B reprova |
| 7 | o seletor, o aviso, a metadata, a igualdade nas listas, a foto de "nada muda", a prévia e as fotos | o seletor com 1 empresa não renderiza; o aviso sem campo do registro; o `<title>` genérico; o botão termina no registro |
| 8 | o injetor (229) | as 4 mutações morrem |
| 9 | os documentos (a ficha em três, o documento de regras de acesso, o `ADR-002` §24, a `ARQUITETURA` e o RUNBOOK Anexo F70, os `CLAUDE.md` aninhados, a linha do mapa da raiz, a ata, os índices) | n/a |
| 10 | a versão `1.80.0` | `registry.test.ts`, `cobertura-changelog.test.ts` |

---

## 10. Os textos propostos (decisões 19 e 20)

**A ficha F70, reescrita em três** (para o §7 do `PLANO-MULTIEMPRESA.md`, na run seguinte; a ficha de origem fica embaixo):

- **F70 (a empresa da sessão).** A função `contexto_da_sessao`, o cookie que só seleciona, `contextoDoApp()`, a empresa da
  sessão nos 66 usos (pela guarda, com a empresa do render), o recorte da empresa, os leitores de filiais, a fonte do
  relatório, os catálogos, a busca e o Consolidado sem mistura, o tempo real, o backup, `v_estoque_atual` e a fila de
  pendências com `filial_id`, o `/dev`, `Permissoes.empresaId`, o seletor (só com 2+), o aviso de registro de outra empresa,
  os 5 índices de lista. As decisões 07/12-1, 07/12-2 e 07/12-3. As divergências: §1 deste plano.
- **F70B (a cara da empresa).** A marca por empresa, o título, o crédito, a cor e o contraste (`cor_acento`), a máscara de
  patrimônio (`patrimonio_digitos`), a UI da trava de termo, a decisão filial × unidade. O contexto já entrega `id`, `slug` e
  `nome`. Uma coluna nova no retorno de uma função `returns table` pede `drop`+`create`, porque o `create or replace` não
  muda o tipo de retorno. E a forma Zod da F70 é `strictObject`: uma coluna a mais derrubaria a leitura no app na janela entre
  a migration e o deploy. Por isso a F70B cria uma **função nova**, troca o app para ela e remove a antiga numa migration
  seguinte.
- **F70C (a governança na tela).** Os domínios e o convite, a leitura de `empresa_dominios`, "Tirar da empresa", a lista das
  contas da plataforma, o "suporte do sistema" no histórico, a corrida do ban.
- **Notas.**
  - **F71:** as frases que esta fase deixa velhas, só listadas: "Todo logado ATIVO lê tudo" no `CLAUDE.md` da raiz, e o
    recorte universal na spec.
  - **F72:** o recorte da tela já não depende do piso.
  - **F73:** a régua de custo do contexto com dezenas de empresas.

**O registry da `1.80.0`** (linguagem de operador, 2 a 6 mudanças):

> **Quem trabalha em mais de uma empresa escolhe em qual está.**
> - Se a sua conta tem acesso a mais de uma empresa, o topo da tela ganha o campo **Empresa**: escolha uma e todas as telas
>   passam a mostrar só ela.
> - Listas, relatórios e o Consolidado mostram só a empresa escolhida, sem somar filiais de outra.
> - Ao abrir um link de um registro de outra empresa sua, a tela avisa **"Este registro é da …"** e oferece **"Abrir na …"**.
> - Para quem usa uma empresa só, nada muda: o campo Empresa nem aparece.
> - As listas de movimentações, ativos, histórico de itens, auditoria e importações abrem mais rápido com muitos registros.

---

## 11. O que este plano não decide, e os riscos

- **O número final da catraca da sessão.** Depende de quantas actions recebem a empresa pela guarda e de quantos pontos
  sem guarda leem `empresaDaSessao()` (decisão 5). A run conta e trava o número medido, não um número escrito aqui.
- **O `in(filial_id)` redundante.** Tirá-lo das listas muda o plano em produção. A régua é "não piora", medida antes e
  depois.
- **O filtro do Realtime com duas condições** (`empresa_id` e outra) não é usado. Continua uma só condição, como hoje. A doc
  atual diz que vírgula vale como AND, mas isso não foi provado no servidor deste projeto.
- **`cache()` dentro de Server Action não é garantido pela doc oficial.** A decisão 5 contorna: a guarda lê o contexto uma
  vez e o devolve à action. Um teste de action confere que a RPC do contexto é chamada uma vez.
- **O inventário dos leitores diretos é da trava 8**, não desta página (§2.6). A lista da §2.6 é o que a revisão achou e o
  cético confirmou. A saída vermelha da trava no commit 1 é a lista completa, e cada leitura nova entra nela com destino.
- **A empresa do render toca uns 20 formulários** (decisão 5). O custo é um campo oculto e uma comparação na guarda. A
  alternativa recusada, mostrar só o nome da empresa na confirmação, não impede a gravação na empresa errada.
- **O `<title>` genérico e a lista mista na URL** (§3) são regras novas, e os testes de rota as fixam.
- **O risco residual da corrida do ban** (ADR-002 §22) continua, e é da F70C.

---

## 12. A revisão adversarial deste plano

Feita em 07/12, depois do commit `8359b401`, em três lentes: a empresa no app; o recorte e as rotas; o banco e as travas. Cada
lente leu o PLAN contra o código daquele SHA, e um cético tentou refutar cada achado crítico ou alto. Ninguém tocou banco:
a revisão foi só de disco. O destino de cada achado está em
[`f70-evidencias/revisao/plano.md`](f70-evidencias/revisao/plano.md).

| Lente | Achados | Crítico | Alto | Médio | Baixo | Refutados pelo cético |
|---|---|---|---|---|---|---|
| A empresa no app | 18 | 0 | 4 → 1 | 8 → 11 | 6 | 0 de 4 |
| O recorte e as rotas | 15 | 1 → 1 | 9 → 7 | 3 → 5 | 2 | 0 de 10 |
| O banco e as travas | 12 | 0 | 3 → 0 | 5 → 8 | 4 | 0 de 3 |
| **Total** | **45** | **1** | **16 → 8** | **16 → 24** | **12** | **0 de 17** |

"→" é a severidade depois do cético, que rebaixou 8 altos para médio e manteve o crítico e os outros 8 altos. Dois pares são
o mesmo achado visto por duas lentes (a fila e os conflitos por slug; a contradição entre o seletor e o botão do aviso).

**O que a revisão não cobriu** (declarado pelas lentes):
- nenhum comportamento do Next 16 foi executado;
- nenhum banco foi lido;
- não foi conferido se `v_colaboradores_textos` e `v_colaboradores_consolidacao` particionam por empresa (a trava 8 as varre);
- `loading.tsx` e `error.tsx` das rotas dinâmicas não foram lidos;
- as suítes de teste citadas não foram lidas.
