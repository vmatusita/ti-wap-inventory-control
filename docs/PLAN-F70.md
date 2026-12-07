# PLAN-F70: a empresa da sessão

> **Estado: run bloqueada pela F69B (desfecho b do `/goal`).** Medido em 07/12/2026, entre 10:40 e 11:10. A F69B não
> fechou (§0), e a ordem manda: "Não comece a Frente C. Entregue só o `PLAN-F70.md` com o censo". Este plano tem o censo,
> as tabelas-verdade e as vinte decisões, e é o gabarito da run que vier depois da F69B. Nada aqui tocou `supabase/`,
> `src/` ou `scripts/`. Nenhum banco recebeu escrita.
>
> O "antes" desta página (§8) é **provisório**: a contração `0230` da F69B muda `membros` e `operador_filiais` em produção.
> A run seguinte refaz o §1 (fatos 1–3 e 18) e o §8 inteiro antes do primeiro commit de `supabase/`, com os instrumentos
> de `docs/f70-evidencias/instrumentos.sql`.

Ordem: [`docs/prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) · relatório:
[`RELATORIO-F70.md`](RELATORIO-F70.md) · censo: [`f70-evidencias/censo-07-12.md`](f70-evidencias/censo-07-12.md) ·
instrumentos: [`f70-evidencias/instrumentos.sql`](f70-evidencias/instrumentos.sql).

---

## 0. A F69B não fechou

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
| 13 | 3 rotas abrem registro; `getDiagnostico` conta 6+ tabelas | 30 `page.tsx` na área logada, 4 dinâmicas (`ajuda/[slug]`, `ativos/[id]`, `relatorios/gerados/[id]`, `relatorios/[filial]`); 8 rotas leem `?filial=`; 3 leituras por id sem `ehUuid`. `getDiagnostico` conta 8 tabelas | anotação: são 8 tabelas, e as leituras da Zona destrutiva (`buscarAtivosDestrutivo`, `carregarFichaDestrutiva`, `alvoDaMovimentacao`, `listarItensDestrutivo`, `montarBackupDoReset` com "tudo") também leem sem empresa |
| 14 | `.from` concentrado em 6 arquivos (13/12/12/12/10/8); índices; volumes 4.059 / 1.633 / 531 / 130 / 12 | Os 6 arquivos com os mesmos números (131 ocorrências textuais em `src` fora de teste). Índices iguais. Volumes: 4.063 / 1.634 / 531 / 130 / 12 | volumes andaram (+4 movimentações, +1 ativo) |
| 15 | Trava da F63 com emendas contadas | `EXCECOES_TS_F65`: 13 entradas, 16 usos; `LEITORES_F67C`: 10 entradas, 12 usos; `EMPRESA_ID_NO_APP`: 14 arquivos | nenhuma |
| 16 | `proxy.ts` chama `updateSession`; nenhum cookie de empresa | Igual. `proxy.ts` lê só os cookies da sessão do Supabase | nenhuma |
| 17 | O mapa da raiz manda parar se não bater | Bate hoje. `src/lib/empresa/` não existe | decisão 18 |
| 18 | 298 testes; 74 roteiros; teto 225; R-ACC-183; ADR §23; Anexo F69B | 298 arquivos de teste; 74 arquivos `.sql` em `supabase/tests/` (73 roteiros + o `_asserts.sql`); 225 mutações + 2 em quarentena; documento de regras de acesso até o **R-ACC-188**; `ADR-002` até o §23; RUNBOOK até o Anexo F69B | **diverge**: R-ACC-188 (a ordem diz 183) |
| 19 | Pendências do Johnny | Não remedidas (fora desta fase; o relatório as aponta) | não remedido |

---

## 2. A tabela-verdade da EMPRESA NO APP

### 2.1 As três pessoas e o que o banco responde

Para comparar "hoje" e "depois" num mundo com duas empresas fictícias, A e B: A é a legada (a WAP de hoje), B é outra.
"Hoje" é o código de hoje (o literal da WAP) diante desse mundo. Produção de hoje só tem A, e todas as contas são P1 de A ou
P2. Por isso, para a WAP, nada muda (§2.5).

| Pessoa | Quem é | `empresas_do_membro()` | `papel_na_empresa(A)` | `papel_na_empresa(B)` |
|---|---|---|---|---|
| **P1** | membro de uma empresa só (A, ou só B) | {a dela} | o cargo dela, ou null se for de B | o cargo dela, ou null se for de A |
| **P2** | plataforma (`plataforma_admins`, sem membership desde a `0230`) | {A, B} (o ramo `e_plataforma()`) | `dev` | `dev` |
| **P3** | conta compartilhada: admin em A, consulta em B | {A, B} | `admin` | `consulta` |

A leitura (RLS) já é por conjunto desde a F66: P2 e P3 enxergam linhas de A e de B. O que mistura empresas hoje é o
**app**: o cargo sai sempre de A, e os leitores de filiais e o recorte não pedem empresa.

### 2.2 As classes de uso (as 66 chamadas)

| Classe | O que a chamada faz | Usos | Hoje (P1 · P2 · P3) | Depois (P1 · P2 · P3) | Prova |
|---|---|---|---|---|---|
| **A · cargo** | o cargo do request (`lerPapel`, `getOperador`) | 2 | P1 de A: o cargo; P1 de B: null (fica fora do app) · P2: `dev` em A · P3: `admin` em A, e as telas leem A+B | P1: o cargo na sua empresa (de A ou de B) · P2: `dev` na escolhida · P3: `admin` com A escolhida, `consulta` com B | roteiro do contexto (cargo = `papel_na_empresa` da escolhida); `acesso-cargo.test.ts` com a empresa da sessão; o conta a conta em produção (divergência 0) |
| **B · leitura de gestão sem filial** | listas de `/admin` e `/dev` por empresa, o alvo de conta, os admins ativos | 19 | sempre A. P1 de B: não chega (sem cargo) · P2: A · P3: A | a escolhida. P3 com B: `/admin` recusa (cargo `consulta` na escolhida) | `leitores-por-empresa.test.ts` (as duas) com a sessão simulada; `fronteira-admin.test.ts` |
| **C · RPC de gestão ou destrutiva sem filial** | `p_empresa` das RPCs de conta, senha, mesa, item, reset, faxina; a empresa da trilha | 22 | `p_empresa` = A; o banco recusa quem não é admin/dev em A | `p_empresa` = a escolhida; o banco decide (`e_admin_na`, `e_dev_na`). P3 com B: 42501 | catraca (`RPCS_POR_EMPRESA`, 21 RPCs com `p_empresa:`); os roteiros por empresa da F67 |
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
| 34 | `lib/actions/conflitos.ts:208` | `apagarConflito` | a empresa da mesa (`p_empresa`) | C | S |
| 35 | `lib/actions/dev-destrutivo.ts:186` | `calcularPreviaReset` | ternário (bloco "tudo" sem filial) | C/E | S/F |
| 36 | `lib/actions/dev-destrutivo.ts:234` | `apagarAtivo` | `p_empresa` e a raiz das cópias | E | F (a filial do ativo, da ficha já carregada) |
| 37 | `lib/actions/dev-destrutivo.ts:298` | `apagarMovimentacao` | `p_empresa` | E | F (a filial da movimentação, de `alvoDaMovimentacao`) |
| 38 | `lib/actions/dev-destrutivo.ts:345` | `apagarItem` | `p_empresa` (item do catálogo, sem filial) | C | S |
| 39 | `lib/actions/dev-destrutivo.ts:390` | `resetarBloco` | ternário | C/E | S/F |
| 40 | `lib/actions/dev-destrutivo.ts:515` | `limparTermosSemLinha` | a empresa do carimbo da trilha | C | S |
| 41 | `lib/actions/dev-destrutivo.ts:552` | `forcarEstado` | `p_empresa` | E | F (a filial do ativo) |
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
| 56 | `lib/actions/movimentacoes.ts:344` | `registrarMovimentacoes` | ternário (o lote com filial usa a dela) | E | F/S |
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

### 2.4 Os leitores de filiais, os "todas", o recorte e o resto do que mistura

| Ponto | Hoje (P1 · P2 · P3) | Depois | Prova |
|---|---|---|---|
| `listarFiliais()` (`queries/filiais.ts:30`, 33 chamadas em 29 arquivos) | todas as filiais ativas que a RLS mostra. P1: as da sua · P2: **A+B, misturadas** · P3: **A+B** | as filiais ativas da escolhida (a empresa sai do contexto, dentro da função, que segue sem argumento e com `cache`) | trava "sem mistura" (§5); teste com fixture de duas empresas |
| `filiaisDoConsolidado()` (`recorte-filiais.ts:42`, 5 usos: `(app)/page.tsx:166`, `dashboard.ts:35`, `itens.ts:282` e `:452`, `recorte-filiais.ts:79`) | todas as filiais da RLS, ativas ou não. P2/P3: **o Consolidado soma A+B** | as filiais da escolhida | idem; o teste do Consolidado com A e B |
| `recorteDe(sessao)` (`recorte-leitura.ts`; 13 chamadas na área logada) | `RECORTE_UNIVERSAL` para toda sessão: cada lista mostra tudo o que a RLS deixa | `{ tipo: 'restrito', unidades: as filiais da escolhida, alcancaSemUnidade: true }`. "Sem unidade" passa a significar "linha sem filial DA ESCOLHIDA": o relatório gerado do Consolidado (`relatorios_gerados.filial_id` nulo) entra pela igualdade de `empresa_id` (a exceção F65 de `gerados.ts`, recontada) | `recorte.test.ts` (PRESENÇA e a forma nova); o teste das 13 chamadas |
| `recorteDe(null)` (`app/r/[empresa]/relatorios/[filial]/page.tsx:125`) | universal (a porta, que já recorta pela empresa da senha) | **fica** (a porta é fora). Uma trava conta: `recorteDe(null)` só ali (1) | trava "sem mistura" |
| `recusarFilialInexistente` (`unidades/pertinencia.ts:63` por id, `:76` por slug) | aceita filial de qualquer empresa alcançável | da escolhida: segue; de outra alcançável: o aviso (§3); não alcançável: 404 | teste de rota |
| `gerados.ts:82` (filial por slug) | qualquer empresa alcançável | da escolhida | idem |
| `importar.ts:378`, `termos.ts:140`, `unidades-apelidos.ts:132`, `admin.ts:806` | leitura ou `update` de UMA filial por id já validado | **ficam**: não somam nem listam | nenhuma mudança |
| `api/saude/route.ts:75` | conta filiais (saúde do sistema, service) | **fica**: não é tela | nenhuma mudança |
| `resolverFilialPorSlug` (`fonte-operador.ts:79`) | já recorta pela empresa recebida | recebe a escolhida (#13) | `leitores-por-empresa.test.ts` |
| `chaveDoEscopo()` (`escopo/chave.ts:34`, `ESCOPO_UNICO = 'wap'`, 8 consumidores no navegador) | a chave dos rascunhos e dos "visitados" no `localStorage` é a mesma para toda empresa | a chave leva o id da escolhida, recebido por **prop** de um Server Component (nenhum `'use client'` importa o contexto). Rascunho de A não aparece em B | teste de componente (dois ids, duas chaves) |
| `pertencimento.ts:48` (`ESCOPO_UNICO = { empresa: 'wap' }`) e `urlBackup` (`actions/importar.ts:908`) | a fechadura responde sempre `true` | `escopoDeGestaoAtual()` = a escolhida; `escopoDoImportLog(log)` = a empresa do log (o `select` passa a trazer `empresa_id`: exceção F70 contada, 1 uso). Log de outra empresa: recusa | teste de action com dois logs |
| `RealtimeRefresh` (3 páginas) | filtro pela WAP | filtro pela escolhida | `assinatura-realtime.test.ts` |
| `v_estoque_atual` + `listarFiliaisAdmin` (`queries/admin.ts:219`, `.in('filial', slugs)`) | dois slugs iguais em empresas diferentes somariam | a view ganha `filial_id`; `listarFiliaisAdmin` recorta por `.in('filial_id', ids da escolhida)` | roteiro da view; teste da query |
| `getDiagnostico` (`queries/dev.ts:87`, 8 tabelas) | contagens do sistema inteiro sob a RLS da plataforma | 7 contagens pela escolhida; `profiles` continua do sistema, com o rótulo "do sistema"; o nome da escolhida no painel | teste da query |
| Zona destrutiva: `buscarAtivosDestrutivo`, `carregarFichaDestrutiva`, `alvoDaMovimentacao`, `listarItensDestrutivo` | leem por RLS, sem empresa: a plataforma vê A+B na mesma busca | pela escolhida (o recorte das unidades; o item pela igualdade) | teste das queries |
| `montarBackupDoReset` com o bloco "tudo" (`filialId` nulo) | o backup do reset "tudo" junta A+B, e a RPC só apaga a empresa do `p_empresa` | as filiais da escolhida | teste com duas empresas |

### 2.5 O que muda para a WAP hoje

Nada visível. Em produção só existe A, e as 14 contas vivas são P1 de A (12) ou P2 (2). A escolhida é sempre A, o seletor não
aparece (uma empresa), `listarFiliais` devolve as mesmas 6 filiais, o recorte restrito às 6 é igual ao universal, e o cargo
de cada conta é o mesmo. A prova é a visão conta a conta (§8.4): a função do contexto tem de reproduzir, conta por conta, o
cargo e a contagem de filiais de hoje (divergência 0).

---

## 3. A tabela-verdade das ROTAS

Legenda das três colunas de comportamento: **(a)** o registro é de outra empresa alcançável → o aviso "Este registro é da
<B>" + o botão "Abrir na <B>", e nenhum campo do registro é renderizado nem enviado; **(b)** a empresa não é alcançável →
`notFound()`; **(c)** a URL traz `?filial=` de outra empresa.

| Rota | Como chega a um registro | (a) outra alcançável | (b) não alcançável | (c) `?filial=` de outra empresa | Prova |
|---|---|---|---|---|---|
| `/` | Consolidado (`filiaisDoConsolidado`) | n/a | n/a | n/a (não lê `?filial=`) | teste do Consolidado com A e B |
| `/ativos` | `?filial=` (id) e filtros | n/a | n/a | alcançável: aviso; não alcançável: 404 | teste de rota |
| `/ativos/[id]` | `buscarAtivoPorId(id)` (sem `ehUuid` hoje) | aviso | 404 | n/a | teste de rota (`ehUuid` + aviso + 404) |
| `/ativos/novo` | `?duplicar=<ativo>` (`dadosParaDuplicarCompra`) | aviso | 404 | n/a | teste de rota |
| `/movimentacoes` | `?filial=` (id) e filtros | n/a | n/a | aviso / 404 | teste de rota |
| `/movimentacoes/nova` | `?ativos=`, `?ativo=` (`buscarAtivoResumo`), `?duplicar=` (`buscarMovimentacaoParaDuplicar`, sem `ehUuid`) | aviso | 404 (o id inválido segue o caminho de hoje, MOV-14) | n/a | teste de rota |
| `/movimentacoes/devolucao-fornecedor` | `?ativo=` (`buscarAtivoPorId`) | aviso | 404 | n/a | teste de rota |
| `/itens` | `?filial=` (id) | n/a | n/a | aviso / 404 | teste de rota |
| `/itens/conferencia` | `?filial=` (id) | n/a | n/a | aviso / 404 | teste de rota |
| `/itens/historico` | `?filial=` (id), `?item=` | n/a | n/a | aviso / 404 | teste de rota |
| `/pendencias` | `?filial=` (slug) | n/a | n/a | aviso / 404 | teste de rota |
| `/relatorios/[filial]` | o slug (`resolverFilialPorSlug`) | o slug existe só em outra alcançável: aviso; existe em várias alcançáveis e não na escolhida: um botão por empresa, na ordem do contexto | 404 | n/a | teste de rota (slug repetido em A e B) |
| `/relatorios/gerados` | `?filial=` (slug) | n/a | n/a | aviso / 404 | teste de rota |
| `/relatorios/gerados/[id]` | o id (com `ehUuid` desde a F65) | aviso | 404 | n/a | teste de rota |
| `/relatorios/acesso` | a senha do visualizador | n/a (outra porta) | n/a | n/a | fora |
| `/ajuda`, `/ajuda/[slug]`, `/ajuda/manual`, `/versoes` | conteúdo do sistema | n/a | n/a | n/a | sem mudança |
| `/admin/*` (9 rotas) | listas da escolhida; `/admin/usuarios` com `?aba=`, `?acao=` | n/a (sem registro por URL) | n/a | n/a | guarda `exigirAdmin` pela escolhida |
| `/dev`, `/dev/destrutivo` | `/dev` com `?alvo=`, `?autor=` (filtros da auditoria) | n/a | n/a | n/a | guarda `exigirDev` pela escolhida |

**Como a rota sabe de que empresa é o registro** (decisão 8): a consulta de detalhe vai com a igualdade de empresa (o helper
da decisão 10). Volta vazia → uma leitura nomeada, `empresaDoRegistro(tabela, id)`, sob a RLS, pergunta só `empresa_id`
(exceção F70 contada: `ativos`, `movimentacoes`, `relatorios_gerados`) → se o id está nas alcançáveis do contexto, o aviso
com o nome que vem do contexto (nunca da linha); senão, `notFound()`. Para `?filial=`, a mesma regra por `filiais` (a
filial é lida pelo id ou pelo slug, e a empresa dela vem de `empresaDaFilial`).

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

Os índices de ordem que as listas usam hoje (`movimentacoes_data_ordem_idx`, 60.937 scans; `lanc_item_created_idx`, 866;
`eventos_admin_quando_idx`, 227; `import_logs_created_idx`, 187) **ficam**. As leituras que não passam pela igualdade (as
`rel_*`, as `security definer` e a porta, decisão 10) continuam podendo usá-los, e a prova de que nenhuma depende deles não
foi feita. Sem essa prova, a regra 07/12-3 manda manter.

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
| `empresa-legada-catraca.test.ts` | 66 `empresaDaOperacao(` em 24 arquivos, `legada: 0` em todos; `RPCS_POR_EMPRESA` 21; nega `papel_atual` | **reescrita como a catraca da sessão**: 0 `empresaDaOperacao(`; 0 `EMPRESA_LEGADA_ID` no app fora de `empresa-legada.ts` e `legada-permanente.ts`; `empresaDaSessao(` contado por arquivo (o número sai da implementação: uma constante por action, decisão 5), com o destino (S/F) de cada um; `RPCS_POR_EMPRESA` 21 + `contexto_da_sessao` fora da lista (não decide por cargo de outra empresa, só devolve o conjunto) | B (vermelha) → 5 (verde) |
| `empresa-acervo-sem-leitura.test.ts` | `EXCECOES_TS_F65` 13 entradas / 16 usos; `LEITORES_F67C` 10 / 12; `EMPRESA_ID_NO_APP` 14 arquivos | emenda **F70**: o helper de igualdade (1 trecho, `src/lib/empresa/`) + `empresaDoRegistro` (3 tabelas) + `urlBackup` (1) + `listarFiliais`/`filiaisDoConsolidado`/`recusarFilialInexistente`/`gerados.ts` (trechos novos em `EMPRESA_ID_NO_APP`); o número exato de usos do helper por arquivo (5 listas + 2 exportações + os detalhes da §3) | B → 6 e 7 |
| `rpc-unica-porta.test.ts` + mapas de `rpc.ts` | `ISENCOES_DE_SCRIPTS` 9 chaves; `ARGUMENTOS_ANULAVEIS` 4, `COLUNAS_DE_RETORNO_ANULAVEIS` 6, `ESCALARES_ANULAVEIS` 5 | `contexto_da_sessao` chamada só por `chamarRpc`; `p_empresa` anulável entra em `ARGUMENTOS_ANULAVEIS` (5), com o motivo (nulo = "a primeira"); a forma Zod da linha de retorno | 4 |
| `diff-tipos.test.mts` | 121 funções | 122 | 2 |
| `permissoes.test.ts` | `podeLer` = há sessão; 1 exceção (`lancar-item-campos.tsx`) | `podeLer` = há empresa escolhida e cargo nela; a mesma exceção; nenhum componente deriva autorização de lista por prop | B → 7 |
| `confinamento-viewer.test.ts` | `SUPERFICIE_MINIMA = 104` | igual ou maior (só sobe); o seletor e o aviso não são superfície da porta | 7 |
| `use-filtros-tabela.test.ts` | 4 asserções; `CampoFiltro` não conhece `empresa` | igual (a trava da ficha "nasce verde" por varredura, com caso sintético) | B |
| `legada-no-sql.test.ts` | `CHAMAM_A_LEGADA = []`, `CARREGAM_O_LITERAL` 2 | igual: a função nova não chama `empresa_legada()` | 2 |
| `fronteira-admin.test.ts` | toda função de `queries/admin.ts` com `empresaId` 1º parâmetro, sem default; sem `EMPRESA_LEGADA_ID` | igual; `listarFiliaisAdmin` troca slugs por ids | 6 |
| `superficie-admin.test.ts` | `DECLARADOS` (service role) | igual: a F70 não cria `createAdminClient()` | n/a |
| `acesso-cargo.test.ts` | grade 4 cargos × casos; fixtures pela legada | fixtures pela empresa da sessão simulada (cookie); a plataforma com e sem membership continua `dev` | 5 |
| `leitores-por-empresa.test.ts` (actions e queries) | `EMP_A = EMPRESA_LEGADA_ID` | `EMP_A` = a empresa da sessão simulada | 5 |
| `assinatura-realtime.test.ts` | trava o texto `empresaDaOperacao()` nas 3 páginas | trava `empresaDaSessao()` (a prop vem do servidor) | 6 |
| `recorte.test.ts` | PRESENÇA de `recorteDe(…)`; `RECORTE_UNIVERSAL` só no módulo | o recorte restrito; `recorteDe(null)` só na porta (1) | B → 6 |
| `migrations.lock.json` | 229 entradas, última `0230` | 232 (`0231`–`0233`), `npm run db:lock` em cada commit | 2 |
| `classificar-migration.mjs` | `-- classe:` a partir da `0159` | as três `ADITIVA` | 2 |
| `migrations-f38.test.ts` (`RECRIACOES_AUTORIZADAS`, 35 chaves) | | `'0233': ['v_estoque_atual']` (a view é recriada por `drop`+`create`) se a view estiver no universo da trava; conferir na implementação | 2 |
| `catalogo_secdef.sql` (`k_secdef` 82) | 81 `security definer` em `public` nos dois bancos (+ a lista) | `k_secdef` 83 (+ `contexto_da_sessao`, ACL só `authenticated`) | 3 |
| `definer_sem_tenant.sql` (`k_escopo_ok`) | | + `contexto_da_sessao` (chama `papel_na_empresa` por empresa do conjunto) | 3 |
| `integridade_tenant.sql` L4 (`cede7290…`, 38 funções) | a lista de exclusão duplicada | a constante nova medida no CI (a função entra na lista; a memória diz que constante se mede no CI) | 3 |
| `empresa_no_acervo.sql` 7b/7c | 7c: nenhuma view com `empresa_id` + uma das oito | igual: a view ganha `filial_id`, não `empresa_id` (decisão 11) | 3 |
| Injetor (`scripts/db/mutacoes.mjs`) | 225 + 2 em quarentena | 229 (decisão 16) | 8 |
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
7. o roteiro dos planos (`supabase/tests/planos_listas_f70.sql`).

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

- **Quem grava:** só a action `escolherEmpresa`.
- **Quem lê:** só `src/lib/empresa/contexto.ts`.
- **Nunca autoriza.** O valor do cookie só chega ao banco como `p_empresa` de `contexto_da_sessao`, e o banco devolve a
  escolhida dentro do conjunto. Um cookie forjado com outra empresa cai na primeira.
- **No logout** o cookie é apagado, por cortesia. Na troca de conta no mesmo navegador, o banco já recusa a empresa que a
  conta nova não alcança.
- **`proxy.ts` nunca lê este cookie** (a doc do Next 16: o proxy faz só checagem "otimista").

**4. O que o contexto carrega.** A escolhida (`id`, `slug`, `nome`, `papel`) e as alcançáveis (`id`, `slug`, `nome`).
- **Ficam de fora** as unidades e o escopo de escrita. As unidades já são lidas por `getOperador` (as filiais ativas da
  empresa), e o escopo de escrita sai de `membros`/`operador_filiais` só para o operador.
- **As leituras por request** ficam iguais: o layout continua com 9 leituras para o operador e 7 para os outros. A RPC do
  contexto substitui a RPC `papel_na_empresa`.
- **Na run, conte as leituras antes e depois** com o instrumento da F66 (o número de chamadas ao PostgREST por render).

**5. A empresa da sessão no lugar da operação.**
- **`empresaDaOperacao()` some.** `EMPRESA_LEGADA_ID` fica só como espelho testado de `empresa_legada()`
  (`empresa-legada.ts`, `legada-permanente.ts`) e na porta.
- **A função nova** é `empresaDaSessao(): Promise<string>`, em `src/lib/empresa/contexto.ts`. Ela lê `contextoDoApp()` e
  devolve o id da escolhida, ou lança `SemEmpresaNaSessao`. As actions traduzem o erro para a mensagem "Sua sessão não tem
  empresa. Entre de novo."
- **Uma leitura por action.** O `cache()` do React não garante memoização dentro de Server Action, e a doc oficial não
  afirma isso. Por isso cada action lê a empresa uma vez, numa constante no topo, e repassa. Isso também reduz a contagem
  da catraca: `dev.ts` vai de 11 chamadas para 3 (uma por action).
- **Os 66 destinos** estão em §2.3.
- **Onde a operação tem filial,** a empresa é a da filial: #28, 36, 37, 41, 64 e os ramos com filial dos ternários. A trilha
  continua com a empresa ALVO.
- **`papelAtual` e `podeEscreverFilial`** (0 consumidores) saem do código.
- **`exigirPapel`, `exigirAdmin` e `exigirDev`** leem o cargo do contexto.

**6. O recorte.** Está na §2.4.
- **`alcancaSemUnidade`** quer dizer "as linhas sem unidade DA ESCOLHIDA". A prova é pela coluna `empresa_id` de
  `relatorios_gerados` (a exceção F65, recontada).
- **As 13 chamadas da área logada** são conferidas uma a uma, por teste de PRESENÇA.
- **Para a plataforma,** o recorte é só a escolhida. Para o membro de uma empresa, é o mesmo conjunto de hoje.
- **O visualizador por senha** mantém o recorte dele (a empresa da senha, F68).

**7. O seletor e a troca.**
- **Onde fica:** `src/components/layout/seletor-empresa.tsx`, no header do desktop e no menu do celular.
- **Quando aparece:** com 2 ou mais alcançáveis. Com 1, não renderiza nada (nem o rótulo).
- **O rótulo** é "Empresa". O botão mostra o nome da escolhida, e a lista marca a escolhida com `aria-current`.
- **A troca chama `escolherEmpresa({ empresaId, rota })`.** A action valida com Zod e calcula o destino por uma função pura,
  `destinoDaTroca(rota)`:
  - rota com id ou slug de registro (`/ativos/[id]`, `/relatorios/gerados/[id]`) → a lista da área;
  - `/relatorios/<filial>` → `/relatorios/geral`;
  - a URL com `?filial=` → a mesma rota sem o parâmetro;
  - as outras rotas ficam como estão.
- **Sem redirecionamento aberto:** a rota só é aceita se começar por `/`, sem `//` nem esquema.
- **A gravação e o redirect:** a action grava o cookie e faz `redirect(destino)`, que leva o RSC Payload novo na mesma
  resposta. Se o destino for a própria rota, gravar o cookie já re-renderiza a página.
- **Depois da troca,** o foco vai ao `<main>`, e um `aria-live="polite"` anuncia "Empresa trocada para <nome>".

**8. O registro de outra empresa.** A regra está na §3.
- **O componente:** `src/components/layout/registro-de-outra-empresa.tsx`. Ele recebe só `{ nomeEmpresa, empresaId, rota }`
  e nenhum campo do registro.
- **O botão "Abrir na <nome>"** chama a mesma action, com o destino = a própria URL.
- **O slug repetido em várias alcançáveis:** um botão por empresa, na ordem do contexto.
- **A prova:** o teste de componente mostra que o HTML não tem nenhum campo do registro. O teste de rota mostra que a
  consulta de detalhe não é feita sem a igualdade, nem depois de vazia.

**9. Os índices.** Estão na §4.
- **Cinco `CREATE INDEX` comuns numa migration só,** com `lock_timeout 2s`. Os cinco têm o mesmo motivo e o mesmo rollback.
- **A régua:**
  - no ensaio, com fixture de 2 empresas: Index Scan no índice novo, sem Sort, nas 5 listas;
  - em produção: o plano não piora (sem Seq Scan novo, sem Sort novo).
- **Os antigos ficam** (§4.2).

**10. A igualdade nas listas.** O helper único é `daEmpresa(query, empresaId)`, em `src/lib/empresa/igualdade.ts`. É o único
trecho com o literal `empresa_id` nas listas.
- **Quem usa o helper:** as 5 listas, as 2 exportações e as consultas de detalhe da §3.
- **Quem não usa:** as `rel_*`, as `security definer` e a porta.
- **O `in(filial_id, …)` redundante** sai da lista quando as unidades pedidas forem TODAS as da escolhida. Com um filtro de
  filial, o filtro fica.
- **A emenda F70** na trava da F63 conta os usos do helper por arquivo.

**11. `v_estoque_atual`.** A migração da view:
- **A coluna nova** é `filial_id`, no fim da lista de colunas. Não é `empresa_id`, porque a 7c reprova (fato 12). A view
  passa a agrupar por `f.id, f.slug, a.categoria, a.status`.
- **O `create or replace view`** basta para acrescentar coluna no fim. O modo `security_invoker = true` fica, e os grants de
  hoje ficam (o `create or replace` não mexe em `relacl`).
- **O rollback** não tira coluna com `create or replace`. Ele faz `drop view` + `create view` na forma da `0006` +
  `alter view … set (security_invoker = true)`, e devolve os grants.
  - Em produção e no ensaio, o ACL de hoje é `arwdDxtm` para `postgres`, `anon`, `authenticated` e `service_role`, o
    mesmo que o default ACL dá.
  - No CI, o default ACL não existe.
  - Por isso o rollback faz `grant` explícito, igual ao `relacl` medido, e o roteiro de rollback compara o `relacl`.
- **Nenhum objeto depende da view:** 0 views e 0 funções dependentes, medido nos dois bancos.
- **`listarFiliaisAdmin`** passa a recortar por `.in('filial_id', ids da escolhida)`.

**12. O tempo real e o backup.**
- **As 3 assinaturas** usam a escolhida. A segurança continua sendo a RLS de SELECT de cada assinante. A assinatura é só
  INSERT, e o DELETE, que o Realtime não filtra por RLS, nem é assinado.
- **`urlBackup`:** o log tem de ser da escolhida (§2.4). Um log de outra empresa alcançável é recusado com a frase "Este
  backup é de outra empresa."

**13. O `/dev`.** `getDiagnostico` conta 7 tabelas pela escolhida, e o painel mostra "Empresa: <nome>".
- `profiles` continua do sistema, com o rótulo "(do sistema)".
- O resumo de integridade e o ledger continuam do sistema.

**14. `Permissoes` e `podeLer`.**
- O tipo vira `Permissoes = { papel, escopoEscrita, empresaId }`.
- `podeLer(p)` = `p != null && p.empresaId != null && p.papel != null`.
- A paleta continua consumindo `podeLer`.
- Nenhum componente deriva autorização de lista recebida por prop (a trava da F50 continua, com 1 exceção).

**15. As provas de duas empresas e de "nada muda".**

| Camada | O que prova | O que não prova |
|---|---|---|
| CI | Fixtures A e B nos roteiros: o forjado, a conta compartilhada, a plataforma, a ordem, os planos | o app |
| Mesa | Testes de componente e de rota com duas empresas fictícias ("Empresa Alfa", "Empresa Beta") | o banco real |
| Fotos | A prévia fictícia (`scripts/design/previa-f70.tsx`): o seletor e o aviso, claro e escuro, desktop e celular | o fluxo |
| Ensaio | A segunda empresa só dentro de uma transação com ROLLBACK, conferida pelas contagens de `empresas`, `filiais` e `membros` antes e depois | a persistência |
| Produção | O contexto conta a conta (divergência 0) e o forjado sem segunda empresa | que uma segunda empresa real funciona |

**16. O injetor.** Quatro mutações, uma por classe de trava que nenhum teste de mesa derruba:

| Mutação | O que a derruba |
|---|---|
| `contexto-aceita-empresa-forjada` (troca o `coalesce` por `p_empresa` cru) | o forjado e o roteiro |
| `contexto-sem-ramo-plataforma` (troca `empresas_do_membro()` pelo ramo de membership só) | a plataforma no roteiro |
| `contexto-primeira-sem-ordem` (tira o `order by created_at, id`) | a ordem no roteiro |
| `indice-lista-ordem-trocada` (`data asc`) | o roteiro dos planos |

O teto vai de 225 para 229.

**17. O rollback e a ordem.** `supabase/rollback/F70-desfaz.sql`, idempotente:
- `drop function if exists public.contexto_da_sessao(uuid)`;
- `drop index if exists` dos cinco;
- a view de volta à forma da `0006`.

Ensaiado por `supabase/tests/f70_rollback.sql` até a impressão do catálogo de antes da `0231`, com o irmão de mesa
`rollback-f70.test.ts`.
- **A ordem:** revert do PR de código + deploy PRIMEIRO, porque o app novo chama a função. Depois, o `F70-desfaz.sql`.
- **Nos roteiros de rollback,** o `F70-desfaz.sql` roda ANTES do `F69B-1`. Os rollbacks F62 a F69B são medidos no CI com a
  F70 no lugar.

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
| 3 | `0233_estoque_atual_com_filial.sql` | ADITIVA | `create or replace view public.v_estoque_atual` com `filial_id` no fim | a view da `0006` + `security_invoker` + os grants medidos |

- **A ordem de apply:** ensaio, depois produção, `0231` → `0233`, ANTES do deploy. O app velho não chama nada disso.
- **A ordem de rollback:** revert do PR de código e deploy → `F70-desfaz.sql` (view, índices, função).
- **O que o rollback não toca:** nenhum dado.

---

## 8. O "antes" (provisório)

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

| Commit | Conteúdo | Sabotagem que prova a trava (saída real em `B-travas/`) |
|---|---|---|
| 0 | este PLAN, o censo, a ordem | n/a |
| 1 | as travas vermelhas (§5, travas novas 1–7) | cada uma reprova contra o código de hoje |
| 2 | `0231`, `0232`, `0233`, um commit por migration, com `db:lock` | o roteiro do contexto e o forjado passam; os planos passam |
| 3 | roteiros, catálogos (`k_secdef` 83, `k_escopo_ok`, L4), `F70-desfaz.sql` + `f70_rollback.sql` | a L4 com a constante medida no CI |
| 4 | `src/lib/empresa/contexto.ts`, o cookie, `escolherEmpresa` | o cookie forjado cai na primeira (teste de action) |
| 5 | a empresa da sessão: a catraca, os 66 usos, o cargo, por área (admin, dev, destrutivo, demais) | a catraca da sessão verde; um `empresaDaOperacao(` plantado reprova |
| 6 | o recorte, `listarFiliais`, o Consolidado, o tempo real, o backup, a view, o `/dev`, `chaveDoEscopo` | a trava "sem mistura" verde; um `listarFiliais` sem empresa plantado reprova |
| 7 | o seletor, o aviso, a igualdade nas listas, a prévia e as fotos | o seletor com 1 empresa não renderiza; o aviso sem campo do registro |
| 8 | o injetor (229) | as 4 mutações morrem |
| 9 | os documentos (a ficha em três, o documento de regras de acesso, o `ADR-002` §24, a `ARQUITETURA` e o RUNBOOK Anexo F70, os `CLAUDE.md` aninhados, a linha do mapa da raiz, a ata, os índices) | n/a |
| 10 | a versão `1.80.0` | `registry.test.ts`, `cobertura-changelog.test.ts` |

---

## 10. Os textos propostos (decisões 19 e 20)

**A ficha F70, reescrita em três** (para o §7 do `PLANO-MULTIEMPRESA.md`, na run seguinte; a ficha de origem fica embaixo):

- **F70 (a empresa da sessão).** A função `contexto_da_sessao`, o cookie que só seleciona, `contextoDoApp()`, a empresa da
  sessão nos 66 usos, o recorte pela escolhida, os leitores de filiais e o Consolidado sem mistura, o tempo real, o backup,
  `v_estoque_atual` com `filial_id`, o `/dev`, `Permissoes.empresaId`, o seletor (só com 2+), o aviso de registro de outra
  empresa, os 5 índices de lista. As decisões 07/12-1, 07/12-2 e 07/12-3. As divergências: §1 deste plano.
- **F70B (a cara da empresa).** A marca por empresa, o título, o crédito, a cor e o contraste (`cor_acento`), a máscara de
  patrimônio (`patrimonio_digitos`), a UI da trava de termo, a decisão filial × unidade. O contexto já entrega `id`, `slug` e
  `nome`. A F70B acrescenta as colunas que a marca precisar, na mesma função (recriação autorizada).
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

- **O número final da catraca da sessão.** Depende da constante por action (decisão 5). A run conta e trava o número
  medido, não um número escrito aqui.
- **O `in(filial_id)` redundante.** Tirá-lo das listas muda o plano em produção. A régua é "não piora", medida antes e
  depois.
- **O filtro do Realtime com duas condições** (`empresa_id` e outra) não é usado. Continua uma só condição, como hoje. A doc
  atual diz que vírgula vale como AND, mas isso não foi provado no servidor deste projeto.
- **`cache()` dentro de Server Action não é garantido pela doc oficial.** A decisão 5 contorna (uma leitura por action). Um
  teste de action confere que a RPC do contexto é chamada uma vez.
- **O risco residual da corrida do ban** (ADR-002 §22) continua, e é da F70C.
