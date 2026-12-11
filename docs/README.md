# Índice da documentação

Este diretório tem 153 documentos `.md` (medido em 09/12/2026), mais as pastas de evidência, e a maior parte é **histórico**.
Esta página existe para você não abrir o arquivo errado: ela diz, para cada documento, **quanto confiar** no que está escrito.

Os documentos estão em sete categorias, **nesta ordem** (cada uma tem a sua seção abaixo):

1. **Documentos vivos** — dizem a verdade de hoje. A trava `scripts/docs/docs-vivos.test.ts` varre o arquivo **inteiro** atrás de frase revogada.
2. **Decisões de arquitetura** — os três ADRs. Vivos no **cabeçalho de status** (até o primeiro `## `); o corpo é o contexto da data e só muda por emenda ou por ADR novo.
3. **Planos** — o plano do multiempresa (a ficha da fase seguinte é a fonte do escopo) e os planos de área (razão de desenho, não descrição do comportamento).
4. **Registros datados** — a ata, a dívida técnica e o backlog de UX: cada seção tem data e descreve o sistema **daquela data**.
5. **Catálogo** — os requisitos de antes da decisão multiempresa, superados pelo plano.
6. **Exploração** — direções que não foram decididas nem construídas.
7. **Histórico** — o índice das fases: o que cada ordem entregou, com o relatório, o plano, a ordem e a pasta de evidências.

## Comece pelo que você precisa fazer

| Se você quer… | Leia |
|---|---|
| Entender o problema e o modelo de dados | [`ESPECIFICACAO.md`](ESPECIFICACAO.md) — §4 máquina de estados, §5 vocabulários De→Para, §6 telas, §7 relatórios, §8 regras |
| Entender o código que já existe | [`ARQUITETURA.md`](ARQUITETURA.md) — sobretudo §10, *"quero mudar X → mexo em Y"* |
| Trabalhar aqui pela primeira vez | [`ONBOARDING.md`](ONBOARDING.md) |
| Aplicar uma migration ou mexer no banco | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) (o como) e [`ADR-003-metodo-de-migration.md`](ADR-003-metodo-de-migration.md) (o porquê, e o que é proibido) |
| **Escrever ou mudar uma policy de RLS** | a **emenda F59** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-63 em diante) — a doutrina do predicado: `col = any (array (select public.<fn>()))` sobre função `setof`, nunca `fn(col)`, e a forma-alvo das funções de conjunto. Travada na mesa por `src/lib/validators/policies-initplan.test.ts` e no catálogo do CI pelo bloco 4 de `supabase/tests/catalogo_policies.sql`, onde mora a lista única de exceções (`k_excecoes_predicado`). Para medir o custo de uma forma: `scripts/perf/medir-rls.mjs` |
| **Escrever ou mudar uma RPC de relatório (`rel_*`), ou o as-of** | a **emenda F60** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-73 em diante) — o recorte como LISTA obrigatória: `p_filiais smallint[]` ligado por `= any`, NULL e `'{}'` → vazio, o consolidado como lista explícita com as filiais desativadas. Travada na mesa por `src/lib/validators/rpcs-recorte-sql.test.ts` e no catálogo do CI pelo bloco 7 de `supabase/tests/catalogo_secdef.sql`, onde mora a lista única de exceções (`k_excecoes_recorte`). O corpo do as-of está preso ao orçamento `docs/perf/asof-orcamento.json` (`asof-orcamento.test.ts`); para medir: `scripts/perf/medir-rel.mjs`. Para tirar uma assinatura velha do banco depois do deploy: a receita "A janela do `drop`" do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) |
| **Chegou uma issue de alarme** — a sonda ficou vermelha | [`RUNBOOK-ALARME.md`](RUNBOOK-ALARME.md) — o que cada checagem quer dizer, onde olhar e o que **não** fazer |
| Saber onde vive uma credencial (por NOME, nunca o valor) | [`INVENTARIO-CREDENCIAIS.md`](INVENTARIO-CREDENCIAIS.md) |
| Saber por que algo foi decidido assim | [`DECISOES.md`](DECISOES.md) — atas em ordem cronológica, append-only; para achar a de uma data ou de uma fase, o índice gerado [`DECISOES-INDICE.md`](DECISOES-INDICE.md) |
| Achar onde mora uma regra de negócio | [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) — cada regra com localização e prova |
| Saber quem pode fazer o quê | [`ADR-002-papeis-e-permissoes.md`](ADR-002-papeis-e-permissoes.md) e [`ADR-001-rls-por-filial.md`](ADR-001-rls-por-filial.md) |
| Mudar quem vê cada versão em `/versoes`, ou escrever na ajuda sobre a empresa | [`ARQUITETURA.md`](ARQUITETURA.md) §10 (as duas linhas da F71) e a seção "Os documentos e as versões alcançam o sistema (F71)" abaixo |
| Mexer numa policy de leitura, ou aplicar ou desfazer a F72 | a seção "A revogação do piso de leitura (F72)" abaixo, o Anexo F72 do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) e a emenda F72 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) |
| Mexer numa policy de escrita ou de cargo, numa função de autorização, ou aplicar ou desfazer a F72B | a seção "Os pisos de cargo (F72B)" abaixo, o Anexo F72B do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) e a emenda F72B da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) |
| Executar a próxima fase | [`prompts/README.md`](prompts/README.md), depois a ordem `F*` correspondente |
| Entender para onde o sistema vai (F45 → F73) | [`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md) — o plano de preparação e virada multiempresa: §1 as 8 decisões travadas, §4 as 10 regras comuns a todas as fases, §5 a ficha de cada uma |
| Saber o que está torto e ainda não foi consertado | [`DIVIDA-TECNICA.md`](DIVIDA-TECNICA.md) e [`BACKLOG-UX.md`](BACKLOG-UX.md) — registros datados: leia a data da seção antes de confiar no estado que ela descreve |

Fora deste diretório: [`../CLAUDE.md`](../CLAUDE.md) (regras permanentes do agente) e os `CLAUDE.md` **aninhados** por área (`src/lib/auth/`, `supabase/`, `scripts/db/`…, lista na raiz), que o agente só carrega ao mexer naquela pasta; [`../CHANGELOG.md`](../CHANGELOG.md) (o que mudou, fase a fase) e `src/lib/ajuda/` (a documentação do **operador**, publicada em `/ajuda`).

## Hierarquia de autoridade

Quando código, ordem de serviço e documento se contradisserem, resolva **nesta ordem** — e registre a decisão em [`DECISOES.md`](DECISOES.md):

1. [`ESPECIFICACAO.md`](ESPECIFICACAO.md) — **o quê** construir
2. [`PLANEJAMENTO.md`](PLANEJAMENTO.md) — **como**: a stack fechada e o porquê dela (§2), o que fica de fora, os custos e a definição de pronto (§6). A nº 2 **vale pelo que está vivo nela**; o que descrevia só o caminho até o go-live de julho está marcado como histórico dentro do próprio documento
3. `../supabase/migrations/` — **fonte da verdade do banco** desde a F1

Para achar a decisão de uma data sem rolar a ata inteira: o índice gerado `DECISOES-INDICE.md` (por `scripts/docs/indice-decisoes.mjs`, **nunca à mão** — o teste `scripts/docs/indice-decisoes.test.ts` reprova se o arquivo não for idêntico ao que o script gera).

## Documentos vivos

Mantidos atualizados; dizem a verdade sobre o sistema de hoje, e a trava `scripts/docs/docs-vivos.test.ts` varre cada um **inteiro** atrás de frase revogada (a lista de documentos vivos é lida **desta seção**, mais o `CLAUDE.md` da raiz e os aninhados). Frase de hoje que contradiz o sistema não entra aqui; o que foi verdade em outra data fica como citação datada.

| Documento | O que é |
|---|---|
| [`ESPECIFICACAO.md`](ESPECIFICACAO.md) | A especificação completa do produto, com a camada de empresa |
| [`PLANEJAMENTO.md`](PLANEJAMENTO.md) | A stack e o porquê dela, o que fica de fora, os custos e a definição de pronto. **Vale pelo que está vivo nela**; o resto está marcado como histórico dentro do documento |
| [`ARQUITETURA.md`](ARQUITETURA.md) | Modelo mental, camadas do código, onde mora cada regra |
| [`ONBOARDING.md`](ONBOARDING.md) | Do clone à primeira mudança em produção |
| [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) | Procedimento de migrations, o "gate", rollback, a janela do `drop` de assinatura velha, o rollback da F62 (a cópia de volta primeiro), a disciplina de backup de migração e o rollback da F63 (a classe no cabeçalho, a receita BACKFILL, o `add column` sem reescrita, a ordem de rollback entre fases), armadilhas — o anexo A é histórico |
| [`RUNBOOK-ALARME.md`](RUNBOOK-ALARME.md) | O alarme de saúde e de integridade (F55): o que cada uma das doze checagens quer dizer (a 13ª, `kit_motivo_orfao` da F64, e a 14ª, de diagnóstico, da F70C, ainda não estão nele), o que fazer quando a issue chega, e o que NUNCA fazer (subir a linha de base, plantar estado em produção, apagar achado) |
| [`INVENTARIO-CREDENCIAIS.md`](INVENTARIO-CREDENCIAIS.md) | Onde cada credencial vive, quem a lê, quem é dona e quando gira — **por NOME, nunca o valor** (F55) |
| [`RETENCAO.md`](RETENCAO.md) | O dado retido de pessoa (F73): por categoria, o que guarda, quem alcança, o prazo ("definido em contrato com cada empresa; sem contrato, até a empresa pedir"), como se apaga e o que a ferramenta não alcança |
| [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) | Matriz viva: cada regra de negócio, onde ela mora e o que a prova. A **emenda F59** é a doutrina do predicado de RLS; a **emenda F60**, o recorte obrigatório das RPCs de relatório |
| [`prompts/`](prompts/) | As ordens de serviço, uma por fase (índice em [`prompts/README.md`](prompts/README.md)) |

## Decisões de arquitetura

Os ADRs são **vivos no cabeçalho de status** (do início até o primeiro `## `, que a trava `docs-vivos.test.ts` varre); o corpo é o contexto da data em que cada seção foi escrita e **só muda por emenda datada ou por ADR novo**, nunca por reescrita.

| Documento | O que é |
|---|---|
| [`ADR-001-rls-por-filial.md`](ADR-001-rls-por-filial.md) · [`ADR-002-papeis-e-permissoes.md`](ADR-002-papeis-e-permissoes.md) | Decisões de arquitetura do modelo de acesso |
| [`ADR-003-metodo-de-migration.md`](ADR-003-metodo-de-migration.md) | O método de migration: apply por conector ou Management API, trava de hash, sonda de efeito; o ledger não é o controle e `db push` é proibido |

## Planos

Escritos **antes** de construir. Continuam úteis como **razão de desenho** — mas quem manda sobre o comportamento de hoje é a spec e o código.

| Documento | O que é |
|---|---|
| [`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md) | O plano das 28 fases F45→F73 (preparação e virada multiempresa), de 04/09/2026. **A ficha de cada fase no §5 é a fonte da verdade do escopo dela** — onde a ordem de serviço e ela divergirem, vale a ficha |

Planos de área — cada um, o desenho de um subsistema:

| Documento | Subsistema |
|---|---|
| [`PLANO-TERMOS.md`](PLANO-TERMOS.md) | Termos de responsabilidade em `.docx` (F5A) |
| [`PLANO-RELATORIOS-V2.md`](PLANO-RELATORIOS-V2.md) | Relatórios ao vivo e snapshots |
| [`PLANO-AJUDA.md`](PLANO-AJUDA.md) | A documentação do operador em `/ajuda` (F20) |
| [`PLANO-DESIGN-SYSTEM.md`](PLANO-DESIGN-SYSTEM.md) | O sistema de design e o piloto em `/ativos` (F40) |
| [`PLANO-CORRECAO-TRUNCAMENTO-1000.md`](PLANO-CORRECAO-TRUNCAMENTO-1000.md) | O corte de 1.000 linhas nas leituras de estoque |
| [`PLANO-ITENS.md`](PLANO-ITENS.md) | O item passa a falar a língua do ativo — vocabulário único, cadastro passivo e o fim do bloqueio (F41/F42) |
| [`INVENTARIO-LEITURAS.md`](INVENTARIO-LEITURAS.md) | O orçamento das F63–F68 (F57): cada call-site das cinco tabelas do acervo em `src/**`, com a classificação "precisa de `empresa_id` explícito" × "confia na RLS", o porquê e a fase de destino. É uma fotografia de 14/09/2026 por LEITURA do código — a F63 revalida antes de usar. Os módulos que a F57 criou para separar os quatro significados de filial (`auth/recorte-leitura.ts`, `filtros/filial.ts`, `queries/recorte-consulta.ts`, `unidades/slugs.ts`, `unidades/pertinencia.ts`, `ativos/identidade.ts`) estão em [`ARQUITETURA.md`](ARQUITETURA.md) §10 |

## Registros datados

Cada seção tem **data** e descreve o sistema **da data** — o próprio `BACKLOG-UX.md` o diz. Leia a data antes de confiar no estado; o que mudou depois está nos documentos vivos, na matriz de regras ou no CHANGELOG.

| Documento | O que é |
|---|---|
| [`DECISOES.md`](DECISOES.md) | Rastro de auditoria das decisões autônomas (append-only, nunca reescrito) |
| [`DECISOES-INDICE.md`](DECISOES-INDICE.md) | O índice da ata: uma linha por título de decisão, agrupada pela fase. **Gerado** por `scripts/docs/indice-decisoes.mjs` — nunca se edita à mão |
| [`DIVIDA-TECNICA.md`](DIVIDA-TECNICA.md) | Diagnóstico priorizado do que está torto (seções datadas) |
| [`BACKLOG-UX.md`](BACKLOG-UX.md) | Backlog de UX — fechado, exceto o que depende de decisão do Johnny (seções datadas) |

## Catálogo de requisitos do multiempresa — a direção está decidida

A direção multiempresa **foi decidida** em 09/2026 ([`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md) §1, decisão 1): evoluir **este** repositório por migração in-place e aditiva, nas fases F45→F73. Os dois documentos abaixo, escritos antes da decisão para um repositório novo, valem como **catálogo de requisitos, não como plano de execução** — estão **superados pelo plano** e cada um traz o cabeçalho de status dizendo isso. A doutrina do predicado de RLS que eles discutem está na emenda F59 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md).

[`SYSTEM-DESIGN-ACERVO-2026-08-31.md`](SYSTEM-DESIGN-ACERVO-2026-08-31.md) · [`PLANO-PRODUTO-MULTIEMPRESA.md`](PLANO-PRODUTO-MULTIEMPRESA.md) · `prompt-produto-f0-fundacao.md` (a ordem do repositório novo — **aposentada** pela decisão 1; não se executa)

## Exploração — ainda não é compromisso

Trabalho de projeto de sistema para uma direção que **ainda não foi decidida**: espelhar a planilha do SharePoint. Nada disso está construído (medido em 09/12/2026: não existe `src/lib/espelho/` nem migration `espelho_*`). **Medido em 09/12/2026 (F71), antes de qualquer cabeçalho novo neles:** nenhum dos dois documentos trata de multiempresa — `grep -c multiempresa` dava 0 em cada um —; descrevem a planilha do SharePoint e o app do Entra ID, e valem pelo que eram na data deles (11/08/2026, no `PLANO-ESPELHO-SHAREPOINT.md`).

[`PLANO-ESPELHO-SHAREPOINT.md`](PLANO-ESPELHO-SHAREPOINT.md) · [`ROTEIRO-ESPELHO-ENTRA.md`](ROTEIRO-ESPELHO-ENTRA.md)

## Histórico — leia para arqueologia, não para trabalhar

Estes arquivos descrevem o sistema **na data em que foram escritos**. Não os atualize: se o comportamento mudou, o lugar da verdade é a spec, a matriz de regras ou o CHANGELOG.

Este índice tem **uma linha por fase** (ou por pasta de evidência): o relatório, o plano, a ordem de serviço (`prompts/F*.md`, conferidas no disco) e a pasta de evidências, com o que cada um guarda na última coluna. As ordens anteriores à F11 estão em [`prompts/README.md`](prompts/README.md). Os relatórios vão de `RELATORIO-F11.md` a `RELATORIO-F70C.md`; a F71, em andamento, tem o plano e a pasta de evidências e terá o relatório no fechamento.

### Por fase

| Fase | Relatório | Plano | Ordem | Evidências | O que cada um guarda / nota |
|---|---|---|---|---|---|
| F11 | [`RELATORIO-F11.md`](RELATORIO-F11.md) | — | [`prompts/F11-ultracode.md`](prompts/F11-ultracode.md) | — |  |
| F12 | [`RELATORIO-F12.md`](RELATORIO-F12.md) | — | [`prompts/F12-ultracode.md`](prompts/F12-ultracode.md) | — |  |
| F13 | [`RELATORIO-F13.md`](RELATORIO-F13.md) | — | [`prompts/F13-ultracode.md`](prompts/F13-ultracode.md) | — |  |
| F14 | [`RELATORIO-F14.md`](RELATORIO-F14.md) | — | [`prompts/F14-ultracode.md`](prompts/F14-ultracode.md) | — |  |
| F15 | [`RELATORIO-F15.md`](RELATORIO-F15.md) | — | [`prompts/F15-ultracode.md`](prompts/F15-ultracode.md) | — |  |
| F16 | [`RELATORIO-F16.md`](RELATORIO-F16.md) | — | [`prompts/F16-relatorio-ux.md`](prompts/F16-relatorio-ux.md) | — |  |
| F17 | [`RELATORIO-F17.md`](RELATORIO-F17.md) | — | [`prompts/F17-ultracode.md`](prompts/F17-ultracode.md) | — |  |
| F18 | [`RELATORIO-F18.md`](RELATORIO-F18.md) | — | [`prompts/F18-ultracode.md`](prompts/F18-ultracode.md) | — |  |
| F19 | [`RELATORIO-F19.md`](RELATORIO-F19.md)<br>[`F19-RELATORIO.md`](F19-RELATORIO.md) | — | [`prompts/F19-PROMPT.txt`](prompts/F19-PROMPT.txt)<br>[`prompts/F19-correcoes-ux-dark-mode.md`](prompts/F19-correcoes-ux-dark-mode.md)<br>[`prompts/F19-ultracode.md`](prompts/F19-ultracode.md) | [`f19-evidencias/`](f19-evidencias/) | Relatório: além do `RELATORIO-F19.md`, o `F19-RELATORIO.md` (a ordem de correções de UX e modo escuro). `f19-evidencias/` (capturas de tela do modo escuro) |
| F20 | [`RELATORIO-F20.md`](RELATORIO-F20.md) | — | [`prompts/F20-ultracode.md`](prompts/F20-ultracode.md) | — |  |
| F20B | [`RELATORIO-F20B.md`](RELATORIO-F20B.md) | — | [`prompts/F20B-ultracode.md`](prompts/F20B-ultracode.md) | — |  |
| F21 | [`RELATORIO-F21.md`](RELATORIO-F21.md) | — | [`prompts/F21-papeis-ultracode.md`](prompts/F21-papeis-ultracode.md) | — |  |
| F22 | [`RELATORIO-F22.md`](RELATORIO-F22.md) | — | [`prompts/F22-cargo-dev-ultracode.md`](prompts/F22-cargo-dev-ultracode.md) | — |  |
| F23 | [`RELATORIO-F23.md`](RELATORIO-F23.md) | — | [`prompts/F23-dev-destrutivo-ultracode.md`](prompts/F23-dev-destrutivo-ultracode.md) | — |  |
| F24 | [`RELATORIO-F24.md`](RELATORIO-F24.md) | — | [`prompts/F24-import-conflito-filiais-ultracode.md`](prompts/F24-import-conflito-filiais-ultracode.md) | — |  |
| F25 | [`RELATORIO-F25.md`](RELATORIO-F25.md) | — | [`prompts/F25-celular-cidade-filtros-ultracode.md`](prompts/F25-celular-cidade-filtros-ultracode.md) | — |  |
| F26 | [`RELATORIO-F26.md`](RELATORIO-F26.md) | — | [`prompts/F26-troca-upgrade-ultracode.md`](prompts/F26-troca-upgrade-ultracode.md) | — |  |
| F27 | [`RELATORIO-F27.md`](RELATORIO-F27.md) | — | [`prompts/F27-onda-a-ux-ultracode.md`](prompts/F27-onda-a-ux-ultracode.md) | — |  |
| F28 | [`RELATORIO-F28.md`](RELATORIO-F28.md) | — | [`prompts/F28-onda-b1-operacao-ultracode.md`](prompts/F28-onda-b1-operacao-ultracode.md) | — |  |
| F29 | [`RELATORIO-F29.md`](RELATORIO-F29.md) | — | [`prompts/F29-onda-b2-relatorios-admin-ultracode.md`](prompts/F29-onda-b2-relatorios-admin-ultracode.md) | — |  |
| F30 | [`RELATORIO-F30.md`](RELATORIO-F30.md) | [`PLAN-F30.md`](PLAN-F30.md) | [`prompts/F30-onda-c1-selecao-impressao-sidebar-ultracode.md`](prompts/F30-onda-c1-selecao-impressao-sidebar-ultracode.md) | — |  |
| F31 | [`RELATORIO-F31.md`](RELATORIO-F31.md) | [`PLAN-F31.md`](PLAN-F31.md) | [`prompts/F31-onda-c2-ultracode.md`](prompts/F31-onda-c2-ultracode.md) | — |  |
| F32 | [`RELATORIO-F32.md`](RELATORIO-F32.md) | [`PLAN-F32.md`](PLAN-F32.md) | [`prompts/F32-relatorios-v3-ultracode.md`](prompts/F32-relatorios-v3-ultracode.md) | — |  |
| F33 | [`RELATORIO-F33.md`](RELATORIO-F33.md) | [`PLAN-F33.md`](PLAN-F33.md) | [`prompts/F33-performance-ultracode.md`](prompts/F33-performance-ultracode.md) | — |  |
| F34 | [`RELATORIO-F34.md`](RELATORIO-F34.md) | — | [`prompts/F34-triagem-reserva-relatorio-ultracode.md`](prompts/F34-triagem-reserva-relatorio-ultracode.md) | — |  |
| F35 | [`RELATORIO-F35.md`](RELATORIO-F35.md) | [`PLAN-F35.md`](PLAN-F35.md) | [`prompts/F35-versionamento-credito-ultracode.md`](prompts/F35-versionamento-credito-ultracode.md) | — |  |
| F36 | [`RELATORIO-F36.md`](RELATORIO-F36.md) | [`PLAN-F36-F39.md`](PLAN-F36-F39.md) | — | — |  |
| F37 | [`RELATORIO-F37.md`](RELATORIO-F37.md) | [`PLAN-F36-F39.md`](PLAN-F36-F39.md) | [`prompts/F37-fundacao-colaboradores-tipos-ultracode.md`](prompts/F37-fundacao-colaboradores-tipos-ultracode.md) | — |  |
| F38 | [`RELATORIO-F38.md`](RELATORIO-F38.md) | [`PLAN-F36-F39.md`](PLAN-F36-F39.md) | [`prompts/F38-itens-andam-com-o-ativo-ultracode.md`](prompts/F38-itens-andam-com-o-ativo-ultracode.md) | — |  |
| F39 | [`RELATORIO-F39.md`](RELATORIO-F39.md) | [`PLAN-F36-F39.md`](PLAN-F36-F39.md)<br>[`PLAN-F39.md`](PLAN-F39.md) | [`prompts/F39-termo-diz-o-que-foi-junto-ultracode.md`](prompts/F39-termo-diz-o-que-foi-junto-ultracode.md) | [`f39-evidencias/`](f39-evidencias/) | `f39-evidencias/` (os 5 modelos `.docx` renderizados para conferência visual) |
| F40 | [`RELATORIO-F40.md`](RELATORIO-F40.md) | [`PLAN-F40.md`](PLAN-F40.md) | [`prompts/F40-design-system-ultracode.md`](prompts/F40-design-system-ultracode.md) | — |  |
| F41 | [`RELATORIO-F41.md`](RELATORIO-F41.md) | [`PLAN-F41.md`](PLAN-F41.md) | [`prompts/F41-motor-itens-ultracode.md`](prompts/F41-motor-itens-ultracode.md) | — |  |
| F42 | [`RELATORIO-F42.md`](RELATORIO-F42.md) | [`PLAN-F42.md`](PLAN-F42.md) | [`prompts/F42-telas-itens-ultracode.md`](prompts/F42-telas-itens-ultracode.md) | — |  |
| F43 | [`RELATORIO-F43.md`](RELATORIO-F43.md) | [`PLAN-F43.md`](PLAN-F43.md) | [`prompts/F43-legibilidade-itens-ultracode.md`](prompts/F43-legibilidade-itens-ultracode.md) | [`f43-evidencias/`](f43-evidencias/) | `f43-evidencias/` (a tela `/itens` antes e depois, mais as três candidatas de desenho, com as respostas literais do teste dos 5 segundos em `teste-5-segundos.json`) |
| F44 | [`RELATORIO-F44.md`](RELATORIO-F44.md) | [`PLAN-F44.md`](PLAN-F44.md) | [`prompts/F44-itens-por-filial-e-ficha-ultracode.md`](prompts/F44-itens-por-filial-e-ficha-ultracode.md) | [`f44-evidencias/`](f44-evidencias/) | `f44-evidencias/` (a mesma tela nos TRÊS recortes de filial — sem filtro, uma filial, três filiais — e a ficha do ativo, mais a prova de que o número já seguia o filtro em `prova-recorte.txt` e a medição do estado expandido em `acessibilidade-ficha.txt`) |
| F45 | [`RELATORIO-F45.md`](RELATORIO-F45.md) | [`PLAN-F45.md`](PLAN-F45.md) | [`prompts/F45-portao-e-piso-de-teste-ultracode.md`](prompts/F45-portao-e-piso-de-teste-ultracode.md) | [`f45-evidencias/`](f45-evidencias/) | `f45-evidencias/` (as quatro provas da F45: o transform de JSX sem dependência, a lógica de reprovação do runner de roteiros contra um `psql` dublê, as quatro sabotagens que fazem a trava do CI ficar vermelha, e o diff da instrumentação dos roteiros que reverte exato — mais a saída dos cinco comandos e a lista de arquivos do Vitest antes/depois) |
| F46 | [`RELATORIO-F46.md`](RELATORIO-F46.md) | [`PLAN-F46.md`](PLAN-F46.md) | [`prompts/F46-trava-de-hash-e-ci-sem-docker-ultracode.md`](prompts/F46-trava-de-hash-e-ci-sem-docker-ultracode.md) | [`f46-evidencias/`](f46-evidencias/) |  |
| F47 | [`RELATORIO-F47.md`](RELATORIO-F47.md) | [`PLAN-F47.md`](PLAN-F47.md) | [`prompts/F47-injetor-de-mutacoes-e-gate-de-deriva-ultracode.md`](prompts/F47-injetor-de-mutacoes-e-gate-de-deriva-ultracode.md) | [`f47-evidencias/`](f47-evidencias/) |  |
| F48 | [`RELATORIO-F48.md`](RELATORIO-F48.md) | [`PLAN-F48.md`](PLAN-F48.md) | [`prompts/F48-catalogos-de-seguranca-ultracode.md`](prompts/F48-catalogos-de-seguranca-ultracode.md) | [`f48-evidencias/`](f48-evidencias/) |  |
| F49 | [`RELATORIO-F49.md`](RELATORIO-F49.md) | — | [`prompts/F49-fronteira-do-servidor-ultracode.md`](prompts/F49-fronteira-do-servidor-ultracode.md) | [`f49-evidencias/`](f49-evidencias/) |  |
| F50 | [`RELATORIO-F50.md`](RELATORIO-F50.md) | [`PLAN-F50.md`](PLAN-F50.md) | [`prompts/F50-fronteira-da-leitura-ultracode.md`](prompts/F50-fronteira-da-leitura-ultracode.md) | [`f50-evidencias/`](f50-evidencias/) |  |
| F51 | [`RELATORIO-F51.md`](RELATORIO-F51.md) | [`PLAN-F51.md`](PLAN-F51.md) | [`prompts/F51-decomposicao-da-rpc-de-import-ultracode.md`](prompts/F51-decomposicao-da-rpc-de-import-ultracode.md) | [`f51-evidencias/`](f51-evidencias/) |  |
| F52 | [`RELATORIO-F52.md`](RELATORIO-F52.md) | [`PLAN-F52.md`](PLAN-F52.md) | [`prompts/F52-guardas-de-escopo-ultracode.md`](prompts/F52-guardas-de-escopo-ultracode.md) | [`f52-evidencias/`](f52-evidencias/) |  |
| F53 | [`RELATORIO-F53.md`](RELATORIO-F53.md) | [`PLAN-F53.md`](PLAN-F53.md) | [`prompts/F53-ordem-das-movimentacoes-ultracode.md`](prompts/F53-ordem-das-movimentacoes-ultracode.md) | [`f53-evidencias/`](f53-evidencias/) |  |
| F54 | [`RELATORIO-F54.md`](RELATORIO-F54.md) | [`PLAN-F54.md`](PLAN-F54.md) | [`prompts/F54-backup-e-restauracao-ultracode.md`](prompts/F54-backup-e-restauracao-ultracode.md) | [`f54-evidencias/`](f54-evidencias/) |  |
| F55 | [`RELATORIO-F55.md`](RELATORIO-F55.md) | [`PLAN-F55.md`](PLAN-F55.md) | [`prompts/F55-observabilidade-sonda-e-alarme-ultracode.md`](prompts/F55-observabilidade-sonda-e-alarme-ultracode.md) | [`f55-evidencias/`](f55-evidencias/) |  |
| F56 | [`RELATORIO-F56.md`](RELATORIO-F56.md) | [`PLAN-F56.md`](PLAN-F56.md) | [`prompts/F56-import-sem-wapismo-e-sem-bomba-ultracode.md`](prompts/F56-import-sem-wapismo-e-sem-bomba-ultracode.md) | [`f56-evidencias/`](f56-evidencias/) |  |
| F57 | [`RELATORIO-F57.md`](RELATORIO-F57.md) | [`PLAN-F57.md`](PLAN-F57.md) | [`prompts/F57-quatro-significados-de-filial-ultracode.md`](prompts/F57-quatro-significados-de-filial-ultracode.md) | [`f57-evidencias/`](f57-evidencias/) | A de F57 guarda também a matriz de casos-limite do filtro de filial rodada ANTES e DEPOIS do refactor (`casos-limite-antes.md`/`casos-limite-depois.md`). |
| F58 | [`RELATORIO-F58.md`](RELATORIO-F58.md) | [`PLAN-F58.md`](PLAN-F58.md) | [`prompts/F58-fronteira-tipada-do-banco-ultracode.md`](prompts/F58-fronteira-tipada-do-banco-ultracode.md) | [`f58-evidencias/`](f58-evidencias/) | A de F58 guarda também os censos só-contagem de ensaio e produção, a equivalência da tradução de erros e as rodadas do conferidor de formas, só com contagens e caminhos normalizados. A porta de RPC, `linhas.ts`, as listas de erro do banco e o conferidor que a F58 criou estão em [`ARQUITETURA.md`](ARQUITETURA.md) §10. |
| F59 | [`RELATORIO-F59.md`](RELATORIO-F59.md) | [`PLAN-F59.md`](PLAN-F59.md) | [`prompts/F59-doutrina-do-predicado-ultracode.md`](prompts/F59-doutrina-do-predicado-ultracode.md) | [`f59-evidencias/`](f59-evidencias/) | A de F59 guarda também o censo das policies nas quatro fontes, a pergunta de planejador e a prova da forma-alvo no ensaio, e os nós do plano das formas do predicado no ensaio e em produção — só números, nomes de nó e de tabela. |
| F60 | [`RELATORIO-F60.md`](RELATORIO-F60.md) | [`PLAN-F60.md`](PLAN-F60.md) | [`prompts/F60-recorte-que-corta-scan-ultracode.md`](prompts/F60-recorte-que-corta-scan-ultracode.md) | [`f60-evidencias/`](f60-evidencias/) | A de F60 guarda a trava de recorte vermelha contra a cadeia de antes do lote 2 (mesa e catálogo, nos dois bancos), as sabotagens do teto obrigatório, do orçamento do as-of, dos dois níveis de `/itens`, da memória por request e das revisões adversariais, a grade de rótulos dos roteiros antes × depois da migração das 59 chamadas e o censo do `maxDuration`; as medições da F60 (as linhas de base, a equivalência EMULADA e o custo dos corpos novos) estão em `perf/`. Como a F60 ficou com as migrations sem apply em banco real (ata (j) de 17/09/2026 em [`DECISOES.md`](DECISOES.md)), as evidências pós-apply e da janela do `drop` ainda não existem. |
| F61 | [`RELATORIO-F61.md`](RELATORIO-F61.md) | [`PLAN-F61.md`](PLAN-F61.md) | [`prompts/F61-pontos-de-injecao-da-ui-ultracode.md`](prompts/F61-pontos-de-injecao-da-ui-ultracode.md) | [`f61-evidencias/`](f61-evidencias/) | A de **F61** é de outra natureza: além das onze sabotagens, ela guarda a **prova visual** — as fotos e o HTML normalizado das 8 vitrines da prévia estática ANTES e DEPOIS da fase (`antes/`, `depois/`), o gabarito e o relatório da comparação de PIXEL por quadro, e o portão que confere o diff de classes por arquivo contra a tabela de mudanças de propósito (`mudancas-de-proposito.json`/`.md`). Tudo com dados 100% fictícios: nenhuma captura é da tela de produção. Guarda também a medição do **relógio do runner** (`L-`) e o que a **revisão adversarial** virou conserto (`M-`) — cinco furos fechados com sabotagem própria, e cinco declarados no §12 do relatório. |
| F62 | [`RELATORIO-F62.md`](RELATORIO-F62.md) | [`PLAN-F62.md`](PLAN-F62.md) | [`prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md`](prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md) | [`f62-evidencias/`](f62-evidencias/) | A de **F62** guarda o instrumento e as fotos da **impressão do acesso por perfil** ANTES e DEPOIS da troca do cargo, nos dois bancos (só agregados e md5 — nunca id, nome ou e-mail), as travas vermelhas contra o código de antes (`B-travas/`), o CI verde com a saída de cada roteiro novo (`C-`), o que cada mutação da fase derrubou, com a mensagem real (`D-`), e as travas de mesa com as sabotagens (`E-`). |
| F63 | [`RELATORIO-F63.md`](RELATORIO-F63.md) | [`PLAN-F63.md`](PLAN-F63.md) | [`prompts/F63-empresa-no-acervo-e-backup-de-migracao-ultracode.md`](prompts/F63-empresa-no-acervo-e-backup-de-migracao-ultracode.md) | [`f63-evidencias/`](f63-evidencias/) | A de **F63** guarda os três instrumentos só-leitura da fase (a **impressão do acervo** — contagem, `relfilenode`, md5 de `(id, xmin)` e do conteúdo, a janela —, a das policies e a verificação pós-apply), o **censo da cadeia** pelo classificador, as travas vermelhas na mesa e no CI (`B-travas/`, com a impressão do esquema de antes da `0159` que o rollback ensaiado usa) e as sabotagens A a I; o "antes" dos bancos fica em `antes/` quando o conector da Supabase estiver ligado. |
| F64 | [`RELATORIO-F64.md`](RELATORIO-F64.md) | [`PLAN-F64.md`](PLAN-F64.md) | [`prompts/F64-empresa-no-vocabulario-e-na-infra-ultracode.md`](prompts/F64-empresa-no-vocabulario-e-na-infra-ultracode.md) | [`f64-evidencias/`](f64-evidencias/) | A de **F64** guarda os instrumentos só-leitura da fase — a **impressão das onze pela PK LIDA DO CATÁLOGO** (quatro delas sem `id`), a das policies, a verificação pós-apply e a **sonda de exatidão** (o texto aplicado pelo MCP é o do arquivo, byte a byte) —, o "antes" e o "depois" dos dois bancos (`antes/`, `depois/`, com o smoke, o conferidor de formas e a conferência pós-deploy), as travas vermelhas na mesa e no CI (`B-travas/`), a saída verde do CI no SHA congelado (`C-ci-verde.txt`) e a das travas de mesa (`A-D-F-G-H-I-mesa.txt`). |
| F65 | [`RELATORIO-F65.md`](RELATORIO-F65.md) | [`PLAN-F65.md`](PLAN-F65.md) | [`prompts/F65-integridade-estrutural-do-tenant-ultracode.md`](prompts/F65-integridade-estrutural-do-tenant-ultracode.md) | [`f65-evidencias/`](f65-evidencias/) | A de **F65** guarda os instrumentos só-leitura da fase — a **contagem de violações** (o portão de dado antes de qualquer constraint nova), a **impressão do tenant** das 20 pela chave do catálogo menos `empresa_id`, a **impressão do catálogo** (FKs, uniques, pais, gatilhos, funções, advisory) e a **sonda de exatidão** —, o "antes" dos dois bancos (`antes/`), o "depois" com as provas do apply, o conferidor de formas, o smoke, a `0174` e a conferência pós-deploy (`depois/`), as travas vermelhas contra o estado de antes (`B-travas/`), o CI verde (`C-ci/`) e as sabotagens A a L (`A-L-sabotagens.md`). |
| F66 | [`RELATORIO-F66.md`](RELATORIO-F66.md) | [`PLAN-F66.md`](PLAN-F66.md) | [`prompts/F66-policies-ganham-o-recorte-ultracode.md`](prompts/F66-policies-ganham-o-recorte-ultracode.md) | [`f66-evidencias/`](f66-evidencias/) | A de **F66** guarda os instrumentos só-leitura da fase — a **impressão das policies** (o md5 `vivas`, o md5 por policy, o texto das 51, as 11 que não mudam) e a **do catálogo** (`relfilenode`, índices, o `prosrc` das funções) —, o "antes" dos dois bancos (`antes/`), a **prova conta a conta** emulada e real (`conta-a-conta/`), a equivalência das duas `rel_*` (`rel/`), o EXPLAIN das cinco listas (`indices/`), a **sonda entre os lotes** (`sonda-lote.sql`) e o "depois" dos dois bancos (`depois/`: a sonda de cada lote contra o oráculo da mesa, os advisors, o conferidor de formas, o smoke, a paridade das 11 classes e os tipos do MCP), as travas vermelhas e o CI verde (`B-travas/`, `C-ci/`) e as sabotagens A a L (`A-L-sabotagens.md`). |
| F66B | [`RELATORIO-F66B.md`](RELATORIO-F66B.md) | [`PLAN-F66B.md`](PLAN-F66B.md) | [`prompts/F66B-comprimento-vira-regra-do-banco-ultracode.md`](prompts/F66B-comprimento-vira-regra-do-banco-ultracode.md) | [`f66b-evidencias/`](f66b-evidencias/) | A de **F66B** guarda o "antes" dos dois bancos (`antes/`: o universo e as 36 CHECK lidos do catálogo da cadeia numa mesa PG 17.5, o máximo vivo de 17 das 20 tabelas pela API de leitura do app — a primeira parte da run, com o conector da Supabase ligado a outra conta — e, depois de religado, a impressão e os advisors pelo MCP), o **portão** (`G-contagem/`: o bloco de contagem de violação, o MESMO texto nos dois bancos, a prova de mesa de que ele acha violação, e a contagem de cada banco antes de cada lote, com a sabotada do ensaio), o "depois" (`depois/`: a impressão depois de cada lote nos dois bancos, o ledger byte a byte, os advisors, o conferidor de formas, o smoke, a paridade das 11 classes e o passo a passo do apply e do pós-deploy em `pos-deploy.md`), a **impressão antes/depois** (`impressao-f66b.sql`), as travas vermelhas na mesa e no CI (`B-travas/`), a cobertura do import campo a campo (`E-import-pela-tela.txt`), o rollback e o encadeamento com os da F62–F66 (`H-rollback/`), o injetor na mesa e as sabotagens A, B, F e I (`A-B-F-I-sabotagens.md`). |
| F67 | [`RELATORIO-F67.md`](RELATORIO-F67.md) | [`PLAN-F67.md`](PLAN-F67.md) | [`prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md`](prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md) | [`f67-evidencias/`](f67-evidencias/) | A de **F67** guarda o "antes" dos dois bancos (`antes/`: as funções, as policies, os grants, as views, os gatilhos de termo, os advisors, o ledger, as contagens e os dois números do alarme #84 — só nomes de esquema, hashes e números), as travas vermelhas no CI contra a cadeia até a `0184` com a impressão do esquema que o rollback tem de devolver (`B-travas/`), o injetor na mesa (`E-injetor/`), o conta a conta dos dois bancos — antes, depois da expansão, depois da contração e a sabotagem I (`conta-a-conta/`) — e o apply (`G-apply/`: a prova de cada lote nos dois bancos, o conferidor de formas, o smoke, os advisors, a paridade das 11 classes e a sabotagem J ao vivo), com a janela do `drop` em produção — a leitura pré-deploy, o T0, a prova estática, o T1 e a contração com as provas — em `G-apply/janela.md` e o smoke pós-deploy e pós-contração. |
| F67B | [`RELATORIO-F67B.md`](RELATORIO-F67B.md) | [`PLAN-F67B.md`](PLAN-F67B.md) | [`prompts/F67B-storage-e-realtime-por-empresa-ultracode.md`](prompts/F67B-storage-e-realtime-por-empresa-ultracode.md) | [`f67b-evidencias/`](f67b-evidencias/) | A de **F67B** guarda o "antes" de produção (`antes/`: as funções, as policies, as contagens por bucket e por FORMA de caminho — só números, as regexes em `formas-storage.sql`, nenhum nome de objeto de Storage), o conta a conta "antes" de produção (`conta-a-conta/`), as travas vermelhas na mesa (`B-travas/`), o CI (`C-ci/`: o push que mediu as duas constantes e o push verde), a mesa PGlite com todos os roteiros na cadeia 0199 (`D-mesa/`), as doze mutações medidas e as antigas reapontadas (`E-mutacoes/`), os rollbacks com os controles (`E-rollback/`) e as sabotagens A a J (`A-J-sabotagens.md`). O ensaio recusou toda conexão (`28P01`): o apply é o caminho B no topo do relatório. |
| F67C | [`RELATORIO-F67C.md`](RELATORIO-F67C.md) | [`PLAN-F67C.md`](PLAN-F67C.md) | [`prompts/F67C-fim-do-default-ultracode.md`](prompts/F67C-fim-do-default-ultracode.md) | [`f67c-evidencias/`](f67c-evidencias/) | A de **F67C** guarda o "antes" dos dois bancos (`antes/`: os 22 defaults pelo `pg_depend`, as linhas fora da legada, as funções e as policies com md5 — iguais nos dois —, as 13 checagens, os advisors e as FORMAS de INSERT de topo em `pg_stat_statements`, só número, com o instrumento `formas-insert.sql`), as travas vermelhas na mesa (`B-travas/`: 15l/15m, a varredura de escrita, o tipo, os leitores e a trilha, os scripts e o restaurador), o rollback com as sabotagens J (`E-rollback/`), o injetor inteiro na mesa (`E-mutacoes/`), o CI (`C-ci/`) e o apply, a janela por forma e a vigília (`G-apply/`), com as sabotagens A a J em `A-J-sabotagens.md`. |
| F68 | [`RELATORIO-F68.md`](RELATORIO-F68.md) | [`PLAN-F68.md`](PLAN-F68.md) | [`prompts/F68-porta-publica-por-empresa-ultracode.md`](prompts/F68-porta-publica-por-empresa-ultracode.md) | [`f68-evidencias/`](f68-evidencias/) | A de **F68** (`f68-evidencias/`) guarda as evidências da porta pública por empresa. |
| F68B | [`RELATORIO-F68B.md`](RELATORIO-F68B.md) | [`PLAN-F68B.md`](PLAN-F68B.md) | [`prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`](prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md) | [`f68b-evidencias/`](f68b-evidencias/) | Relatório: `RELATORIO-F68B.md` no fechamento da F68B. A de **F68B** (`f68b-evidencias/`) guarda o "antes" dos dois bancos (`antes/`), as travas vermelhas (`B-travas/`), a régua do operador (`C-regua/`), a equivalência leitura a leitura (`D-equivalencia/`) e as mutações medidas (`E-mutacoes/`), com os instrumentos em `instrumentos.sql` — só md5, contagens e nomes, nunca dado de linha. |
| F69 | [`RELATORIO-F69.md`](RELATORIO-F69.md) | [`PLAN-F69.md`](PLAN-F69.md) | [`prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`](prompts/F69-identidade-e-governanca-por-empresa-ultracode.md) | [`f69-evidencias/`](f69-evidencias/) | Relatório: a F69 entregue — a expansão em 01/12/2026, a contração em 04/12/2026. Plano: a identidade e a governança por empresa: os 15 fatos remedidos, as tabelas-verdade de `queries/admin.ts`, do Auth administrativo e do convite, as 20 decisões. Evidências: `f69-evidencias/` (o antes dos dois bancos — só contagem, nome, texto de esquema, configuração e hash —, os instrumentos SQL, o conta a conta, as travas vermelhas e as mutações da fase; em `G-apply/`, o apply da expansão nos dois bancos, o merge e o deploy, a contração e a Parte B) |
| F69B | [`RELATORIO-F69B.md`](RELATORIO-F69B.md) | [`PLAN-F69B.md`](PLAN-F69B.md) | [`prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md) | [`f69b-evidencias/`](f69b-evidencias/) | Relatório: a F69B — o bloqueio de 01/12/2026, a entrega de 04/12/2026 e o fecho com a contração em 07/12/2026. Plano: a plataforma fora de `membros`: os 15 fatos remedidos, as tabelas-verdade das funções, das policies, do app e das travas, as 20 decisões e a ordem de apply e de rollback. Evidências: `f69b-evidencias/` (o "antes" de 04/12/2026 dos dois bancos — só contagem, cargo, nome de esquema e hash —, os instrumentos SQL e a visão conta a conta, o censo de 01/12, a revisão adversarial do plano, as sabotagens A–J da fase e, em `G-contracao/`, a simulação, a contração e a Parte B de 07/12/2026) |
| F70 | [`RELATORIO-F70.md`](RELATORIO-F70.md) | [`PLAN-F70.md`](PLAN-F70.md) | [`prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) | [`f70-evidencias/`](f70-evidencias/) | Relatório: a F70 — o bloqueio da manhã de 07/12/2026, com a F69B ainda aberta, e a execução depois do fecho dela. Plano: a empresa da sessão: os 19 fatos remedidos, as tabelas-verdade da empresa no app — os 66 usos um a um —, das rotas, das listas e dos índices, e das travas, as 20 decisões, a ordem de apply e de rollback e o "antes" provisório de 07/12/2026. Evidências: `f70-evidencias/` (o censo provisório de 07/12/2026 dos dois bancos e do disco — só contagem, nome de esquema, plano e hash —, os instrumentos SQL do "antes" e a revisão adversarial do plano; o "antes" definitivo em `antes/`; as travas vermelhas contra a base e verdes depois, na mesa PGlite e no Vitest, em `B-travas/`; a simulação no ensaio e o apply em `C-migrations/`; as sabotagens A–J com a saída real em `D-sabotagens/`; o apply no ensaio com a prova viva (fixture de duas empresas numa transação desfeita) e o conferidor em `E-ensaio/`; o apply em produção, o contexto conta a conta, o forjado, os planos, o conferidor e os smokes (depois do apply e depois do deploy) em `F-producao/`; o tempo por rota antes × depois em `G-tempo/`; a prévia estática do seletor e do aviso, com empresas fictícias, em `previa/`; a revisão adversarial da execução em `revisao/`; e o `npm run build` inteiro em `build-07-12.txt`) |
| F70B | [`RELATORIO-F70B.md`](RELATORIO-F70B.md) | [`PLAN-F70B.md`](PLAN-F70B.md) | [`prompts/F70B-cara-da-empresa-ultracode.md`](prompts/F70B-cara-da-empresa-ultracode.md) | [`f70b-evidencias/`](f70b-evidencias/) | Relatório: a F70B — a cara da empresa, entregue em 08/12/2026. Plano: a cara da empresa: os 19 fatos remedidos, as tabelas-verdade da identidade, da cor, da máscara, do termo e das frases, as 22 decisões, as migrations `0237`–`0240` com a contração `0241` planejada e o rollback, e a régua de tempo escrita antes de medir. Evidências: `f70b-evidencias/` (os instrumentos SQL do "antes" e o "antes" dos dois bancos, o tempo por rota e as fotos em `antes/`; as travas vermelhas e verdes em `B-travas/`; a mesa PGlite com as cinco mutações do injetor em `E-injetor/`; a prévia da WAP antes × depois — 72 comparações, 0 reprovadas —, o contraste da moldura de quatro empresas fictícias e as fotos em `depois/`) |
| F70C | [`RELATORIO-F70C.md`](RELATORIO-F70C.md) | [`PLAN-F70C.md`](PLAN-F70C.md) | [`prompts/F70C-governanca-na-tela-ultracode.md`](prompts/F70C-governanca-na-tela-ultracode.md) | [`f70c-evidencias/`](f70c-evidencias/) | Relatório: a F70C — a governança na tela (o índice anterior dizia "a escrever no fechamento"; o arquivo já existe em disco). Plano: a governança na tela: os 16 fatos remedidos, as 20 decisões, as tabelas-verdade da membership, dos domínios, do "Quem fez" e das travas, as migrations `0242`–`0247` e o rollback. Evidências: `f70c-evidencias/` (os instrumentos SQL em `instrumentos.sql`; o "antes" de 09/12/2026 dos dois bancos — só contagem, nome de função, texto de esquema e hash —, a régua de tempo e as fotos das telas em `antes/`; as travas vermelhas na mesa e no SQL em `B-travas/`; a mesa PGlite com as nove mutações do injetor em `E-injetor/`; as fotos das telas depois, com a WAP e a Empresa Alfa fictícia, em `depois/`) |
| F71 | [`RELATORIO-F71.md`](RELATORIO-F71.md) | [`PLAN-F71.md`](PLAN-F71.md) | [`prompts/F71-documentos-alcancam-o-sistema-ultracode.md`](prompts/F71-documentos-alcancam-o-sistema-ultracode.md) | [`f71-evidencias/`](f71-evidencias/) | Relatório: a F71 — v1.83.0, entregue em 09/12/2026 (a `0248` nos dois bancos, o roteiro do Johnny no topo, o pós-deploy). Os documentos vivos, o `CLAUDE.md` da raiz, o índice da ata, as versões por empresa e a ajuda. |
| F72 | [`RELATORIO-F72.md`](RELATORIO-F72.md) | [`PLAN-F72.md`](PLAN-F72.md) | [`prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`](prompts/F72-revogacao-do-piso-de-leitura-ultracode.md) | [`f72-evidencias/`](f72-evidencias/) | Relatório: a F72 — v1.84.0, entregue em 10/12/2026 (as `0249`–`0253` nos dois bancos, lote a lote, com o conta a conta real limpo a cada lote; o roteiro do Johnny no topo, o pós-deploy). As 19 policies de leitura ficam só com o recorte. A pasta de evidências guarda os censos (`A-censo/`: as travas, as frases vivas, os 24 pisos de cargo, a janela), as travas vermelhas (`B-travas/`), a mesa, o injetor, o rollback, os documentos (`F-docs/`), as provas conta a conta nos dois bancos (`G-ensaio/`, `G-producao/`) e as sabotagens (`H-sabotagens/`), o build (`depois/`) e o pós-deploy (`G-producao/pos-deploy-10-12.txt`). |
| F72B | [`RELATORIO-F72B.md`](RELATORIO-F72B.md) | [`PLAN-F72B.md`](PLAN-F72B.md) | [`prompts/F72B-pisos-de-cargo-ultracode.md`](prompts/F72B-pisos-de-cargo-ultracode.md) | [`f72b-evidencias/`](f72b-evidencias/) | Relatório: a F72B — v1.85.0, entregue em 10/12/2026 (as `0254`–`0257` nos dois bancos, lote a lote, com o conta a conta real limpo a cada lote; a contração `0258` em produção por último, depois do deploy, da prova estática e da janela do `pg_stat_statements`; o roteiro do Johnny no topo, o pós-deploy). As 24 policies de escrita e de `/admin` ficam só com o conjunto do cargo e `e_admin()`, `pode_escrever()` e `papel_atual()` saem do banco. A pasta de evidências guarda o que o plano mediu (`antes/`, os censos de `A-censo/` — as 24, as frases vivas, os chamadores, as travas e os comentários —, as travas vermelhas de `B-travas/`, a mesa PGlite de `C-mesa/`, o injetor de `D-injetor/`, o rollback de `G-rollback/`) e, depois, o ensaio (`E-ensaio/`), a produção (`F-producao/`), o build e o CI do código congelado (`depois/`) e a janela com a contração em produção e o pós-deploy (`H-janela/`). |

### Entregas avulsas, retomadas e pastas fora do padrão `F*`

| Entrega | Relatório | Plano | Ordem | Evidências | O que cada um guarda / nota |
|---|---|---|---|---|---|
| v1.71.1 e v1.71.2 (avulsas, 19/10/2026) | [`RELATORIO-v1.71.1-v1.71.2.md`](RELATORIO-v1.71.1-v1.71.2.md) — as duas entregues; a v1.71.2 depois do apply da `0180` pelo caminho escrito no topo | [`PLAN-v1.71.1-v1.71.2.md`](PLAN-v1.71.1-v1.71.2.md) | [`prompts/prompt-reservados-por-categoria-e-colaborador-sem-uso.md`](prompts/prompt-reservados-por-categoria-e-colaborador-sem-uso.md) | [`v1.71.1-evidencias/`](v1.71.1-evidencias/)<br>[`v1.71.2-evidencias/`](v1.71.2-evidencias/) | Plano: o card "Reservados" por categoria e o colaborador sem uso. Evidências da v1.71.2: `v1.71.2-evidencias/` (o colaborador sem uso: as contagens B2 de antes, só números, de produção e do ensaio, pelo instrumento só-leitura `scripts/colaboradores/medir-uso.mts`; o roteiro da regra VERMELHO no CI antes da `0180`; e a prévia estática da tabela com o selo "Sem uso", com dado fictício, claro e escuro, 1366 e 390; em `pos-deploy/`, o apply da `0180` nos dois bancos, o resumo do CI do PR #88, o `/api/saude`, o smoke, a contagem B2 de depois e a do selo na tela de produção — só números). Evidências da v1.71.1: `v1.71.1-evidencias/` (o card "Reservados" ANTES e DEPOIS da v1.71.1 pela prévia estática `scripts/design/previa-v1711.tsx`, com dado fictício: claro e escuro, 1366 e 390 com `medidas.json` provando que 390 não rola na horizontal, a captura de impressão e o PDF paginado de uma lista longa; em `pos-deploy/`, o resumo do CI do PR #86, o `/api/saude` e o smoke de produção depois do merge). |
| v1.80.1 (avulsa, 08/12/2026) | [`RELATORIO-v1.80.1.md`](RELATORIO-v1.80.1.md) — as telas logadas ~10× mais rápidas, com as migrations `0235` e `0236` | [`PLAN-v1.80.1.md`](PLAN-v1.80.1.md) | — | [`v1.80.1-evidencias/`](v1.80.1-evidencias/) | Plano: o TTFB das rotas logadas: o achado refeito em produção, a régua R1–R5 escrita antes de medir, a decomposição do layout e a 0236 revista no ensaio. Evidências: `v1.80.1-evidencias/` (o selo de conflitos: em `banco/`, o achado e a prova prévia, o ensaio, o apply em produção com a equivalência e o tempo do selo, o `pg_stat_statements`, os advisors e os scripts só-leitura — só md5 e números; em `tempo/`, o `medir.mjs` e a decomposição do layout antes × depois e a régua aplicada; em `producao/`, o smoke e o conferidor do depois) |
| Correção do truncamento de 1.000 linhas | [`RELATORIO-CORRECAO-TRUNCAMENTO-1000.md`](RELATORIO-CORRECAO-TRUNCAMENTO-1000.md) | [`PLANO-CORRECAO-TRUNCAMENTO-1000.md`](PLANO-CORRECAO-TRUNCAMENTO-1000.md) (plano de área) | [`prompts/prompt-correcao-truncamento-1000.md`](prompts/prompt-correcao-truncamento-1000.md) | — | O corte de 1.000 linhas nas leituras de estoque. |
| Reauditoria, passo 4 (v1.66.5) | — | — | — | [`ag-evidencias/`](ag-evidencias/) | `ag-evidencias/` (o passo 4 da reauditoria, v1.66.5: a grade da máquina de estados rodada ANTES e DEPOIS da decomposição de `aplicar_movimentacao`, com o mesmo md5, o diff dos demais roteiros, a tabela do injetor e as conferências do apply no ensaio e em produção) |
| Retomada da F56 (troca de máquina) | [`F56-HANDOFF.md`](F56-HANDOFF.md) | — | — | [`f56-handoff/`](f56-handoff/) | `F56-HANDOFF.md` não é plano nem relatório: é o ponto de retomada escrito no meio da F56, quando a máquina trocou antes de a fase terminar. Descreve o que já tinha ido para a `main`, o que ficou em WIP na branch e o roteiro exato para continuar. A pasta `f56-handoff/` guarda o que essa retomada precisou (medições da sessão original, scripts dos workflows, os relatórios que orientaram as decisões do plano) — histórico da troca de máquina, não documentação viva. |
| Medições de desempenho | — | — | — | [`perf/`](perf/) | `perf/` (as medições em JSON, fase a fase — TTFB, planos, `pg_stat_statements`, equivalências; o nome do arquivo diz a fase). ⚠ **Um arquivo dali NÃO é histórico:** `perf/asof-orcamento.json` é o orçamento VIVO do as-of, preso ao corpo da função por `src/lib/validators/asof-orcamento.test.ts` (F60) — mudou o corpo, mede de novo |
| Pastas de evidência sem descrição no índice anterior | — | — | — | [`aa-evidencias/`](aa-evidencias/)<br>[`eky-evidencias/`](eky-evidencias/) | As duas existem em disco (medido em 09/12/2026) e o índice anterior não as descrevia; o conteúdo não foi medido nesta reorganização. |

### Notas gerais

- **O que os relatórios e as evidências são** — os relatórios dizem o que cada ordem entregou, com as evidências. As pastas `f45-evidencias/` a `f66-evidencias/` guardam as saídas reais das sabotagens que provam que cada trava sabe ficar vermelha — leia-as junto com o relatório da fase, nunca no lugar dele.
- **Os planos de fase** (a coluna "Plano" acima) — `PLAN-F30.md`, `PLAN-F31.md`, `PLAN-F32.md`, `PLAN-F33.md`, `PLAN-F35.md`, `PLAN-F36-F39.md`, `PLAN-F39.md`, `PLAN-F40.md`, `PLAN-F41.md`, `PLAN-F42.md`, `PLAN-F43.md`, `PLAN-F44.md`, `PLAN-F45.md`, `PLAN-F46.md`, `PLAN-F47.md`, `PLAN-F48.md`, `PLAN-F50.md`, `PLAN-F51.md`, `PLAN-F52.md`, `PLAN-F53.md`, `PLAN-F54.md`, `PLAN-F55.md`, `PLAN-F56.md`, `PLAN-F57.md`, `PLAN-F58.md`, `PLAN-F59.md`, `PLAN-F60.md`, `PLAN-F61.md`, `PLAN-F62.md`, `PLAN-F63.md`: o plano medido antes de executar a fase. Desde a F69 a nota da linha traz o resumo de cada um; fora do padrão `F*`, os das duas entregas avulsas estão na segunda tabela. *(A lista pulava de `PLAN-F45.md` para `PLAN-F55.md` e não tinha `PLAN-F59.md`, que existem; não há `PLAN-F49.md`. Corrigido na F60, 17/09/2026.)*
- **`perf/`** — a linha "Medições de desempenho" acima. ⚠ **Um arquivo dali NÃO é histórico:** `perf/asof-orcamento.json` é o orçamento VIVO do as-of, preso ao corpo da função por `src/lib/validators/asof-orcamento.test.ts` (F60) — mudou o corpo, mede de novo.
- **Análises datadas** — [`ANALISE-PLANILHA-F4.md`](ANALISE-PLANILHA-F4.md), [`ANALISE-UX-2026-08-07.md`](ANALISE-UX-2026-08-07.md), [`ANALISE-RELATORIOS-2026-08-10.md`](ANALISE-RELATORIOS-2026-08-10.md), [`SYSTEM-DESIGN-2026-08-30.md`](SYSTEM-DESIGN-2026-08-30.md), [`E2E-F10.md`](E2E-F10.md).

## Antes de escrever componente, filtro, diálogo ou chave (F61)

Cinco regras que valem para código novo de tela, cada uma com a trava que a recusa. A régua inteira, com o veredito e o
comando, está na **emenda F61** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md); o censo e as doze decisões, em
[`PLAN-F61.md`](PLAN-F61.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar ou mexer em componente de `src/components/admin/` ou `src/components/relatorios/` | [`PLANO-DESIGN-SYSTEM.md`](PLANO-DESIGN-SYSTEM.md) §3.1/§3.4/§3.8 e `src/lib/layout/pendentes-da-regua.ts` | `src/lib/layout/consistencia.test.ts` — **nenhum arquivo desses dois diretórios é isento** |
| escrever "digite X para confirmar" | `src/components/layout/confirmacao-digitada.tsx` | `confirmacao-digitada-fronteira.test.ts` — a dica só é importável de `components/layout/` |
| criar um diálogo de cadastro | `src/components/dialogos/use-dialogo-semeado.ts` | `dialogo-semeado.test.ts` — semear na ABERTURA, não no fechamento |
| guardar algo no navegador | `src/lib/escopo/chave.ts` | `src/lib/escopo/chaves-de-storage.test.ts` — a chave sai de `chaveDeStorage`, calculada no uso |
| escrever o nome do sistema, a sigla ou o crédito numa tela | `src/lib/identidade/sistema.ts` | `src/lib/identidade/sem-literais.test.ts` — quem lê a fonte não escreve o literal |
| montar a próxima URL de um filtro de lista | `src/components/filtros/url.ts` | `url.test.ts` — o pendente é POR CAMINHO |
| pintar de verde, de branco sobre o cromo ou de preto sobre o amarelo | `src/app/globals.css` (os tokens) e `src/lib/layout/regra-de-tinta.ts` | `src/lib/dominio/cores.test.ts` — o par cru que virou token não volta |

## Antes de mexer no cargo de alguém, ou em quem o lê (F62)

Desde a F62 (22/09/2026) o cargo e o status de cada pessoa moram em **`membros`** — uma linha por empresa em que ela
trabalha —, e `profiles.papel`/`profiles.ativo` estão **congelados**. O porquê está no
[`ADR-002`](ADR-002-papeis-e-permissoes.md) §15; as regras, na **emenda F62** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md)
(R-ACC-77 a R-ACC-84); o plano medido, em [`PLAN-F62.md`](PLAN-F62.md).

| se você vai… | leia | a trava |
|---|---|---|
| ler ou gravar o cargo, em SQL, TypeScript ou roteiro | [`ARQUITETURA.md`](ARQUITETURA.md) §4 e §10 | `src/lib/validators/cargo-em-membros.test.ts` + `supabase/tests/cargo_em_membros.sql` — o cargo em `profiles` reprova |
| mexer numa função de autorização (o cargo por empresa e os conjuntos; o cargo sem empresa saiu na F72B) | [`ADR-002`](ADR-002-papeis-e-permissoes.md) §15.3 | `supabase/tests/cargo_equivalencia.sql` — o corpo antigo × o vivo, célula a célula |
| criar rota de topo nova em `src/app/` | a lista de reservados da `0152` | `src/lib/validators/empresas-slug.test.ts` — rota nova sem slug reservado reprova |
| desfazer a F62 | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), "O rollback da F62" (e o da F63 ANTES) | `supabase/tests/f62_rollback.sql` — sem a cópia de volta, o desligado recupera o cargo |

## Antes de escrever uma migration — sobretudo uma que muda dado (F63)

Desde a F63 (23/09/2026) toda migration a partir da `0159` declara a **classe** no cabeçalho, e um classificador a
confere contra o que o arquivo EXECUTA; quem sobrescreve dado vivo guarda antes o valor antigo em
`backups_migration`. As regras estão na **emenda F63** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-85 a R-ACC-90);
o método, no [`ADR-003`](ADR-003-metodo-de-migration.md), emenda F63; o plano medido, em [`PLAN-F63.md`](PLAN-F63.md).

| se você vai… | leia | a trava |
|---|---|---|
| escrever qualquer migration | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), "A disciplina de backup de migração" | `src/lib/validators/migrations-backfill.test.ts` — sem classe, classe menor que a calculada, ILEGÍVEL ou válvula reprova |
| alterar dado vivo numa migration (backfill) | a receita BACKFILL, no mesmo lugar | o classificador — o bloco de backup com o nome do arquivo e o `where` byte a byte; no acervo, a guarda de topo de `migrations-f38.test.ts`, sem válvula |
| pôr uma coluna nova numa tabela viva | a receita do `add column` sem reescrita | `docs/f63-evidencias/impressao-acervo.sql` antes × depois — `relfilenode` e md5 de `(id, xmin)` iguais |
| ler `empresa_id` do acervo | é da F66 — não leia antes | `src/lib/validators/empresa-acervo-sem-leitura.test.ts` + `supabase/tests/empresa_no_acervo.sql` (bloco 7) |
| desfazer a F63 | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), "O rollback da F63" (e o da F64 ANTES) | `supabase/tests/f63_rollback.sql` — o esquema das oito volta ao de antes da `0159` |

## Antes de mexer no vocabulário, nos registros de negócio, no kit ou na integridade (F64)

Desde a F64 (23/09/2026) as **20 tabelas de negócio** têm `empresa_id` (as onze do lote 2 — `tipos_item`, `motivos`,
`kits_modelos`, `senhas_acesso`, `eventos_admin`, `import_logs`, `relatorios_gerados` e as quatro do vocabulário do
import — com o default da WAP até a F67), e a tabela de negócio sem a chave reprova. O kit só aceita motivo que existe
na empresa do kit (no banco), a integridade ganhou `kit_motivo_orfao`, e o contador de tentativas da senha falha
FECHADO. As regras estão na **emenda F64** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-91 a R-ACC-97); o plano
medido, em [`PLAN-F64.md`](PLAN-F64.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar tabela de negócio nova, ou tirar a coluna de uma | [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md), R-ACC-91 | `supabase/tests/catalogo_policies.sql` bloco 5 (15d–15f) — tabela de negócio sem `empresa_id` reprova |
| pôr coluna nova numa tabela sem `id` (PK natural) | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), a receita do `add column`, passo 5 | `docs/f64-evidencias/impressao-vocabulario.sql` — a PK lida do catálogo |
| acrescentar uma checagem de integridade | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), "A migration que acrescenta uma checagem de integridade" | `scripts/smoke/cobertura.test.mts` — a chave no SQL, em `CHECAGENS` e na linha de base dos dois alvos, no mesmo commit |
| mexer no kit ou no motivo | `supabase/migrations/0164_kit_motivo_da_empresa.sql` | `supabase/tests/kit_motivo_da_empresa.sql` (C1–C9) |
| mexer na entrada por senha de visualização | [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md), R-ACC-95 | `src/lib/actions/senhas-rate-limit.test.ts` + `senhas.test.ts` — o `error` do contador descartado reprova |
| ler `empresa_id` de qualquer tabela de negócio | é da F66 — só as duas leituras de integridade do kit `k_leitura_integridade` | `src/lib/validators/empresa-acervo-sem-leitura.test.ts` + `catalogo_policies.sql` 15g–15j |
| desfazer a F64 | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), "O rollback da F64" (e o da F65 ANTES) | `supabase/tests/f64_rollback.sql` — o esquema das onze volta ao de antes da `0162` |

## Antes de mexer numa FK, num unique, num gatilho ou no termo das tabelas de negócio (F65)

Desde a F65 (23/09/2026) a chave de recorte é **estrutural**: as 23 FKs entre tabelas de negócio são compostas
`(empresa_id, x) → (empresa_id, id)` com os nomes de antes, os catorze uniques de negócio são por empresa com os nomes
contratuais, a empresa de um registro não muda (a guarda nas 20, sem exceção para a janela destrutiva), a diagonal
nome × apelido é por empresa e o termo só cita o que é da empresa dele. As regras estão na **emenda F65** de
[`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-98 a R-ACC-107); as receitas, no Anexo F65 do
[`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); o plano medido, em [`PLAN-F65.md`](PLAN-F65.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar FK entre tabelas de negócio, ou trocar a forma de uma | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), Anexo F65, "Trocar FK simples por composta" | `supabase/tests/forma_multiempresa.sql` (F1–F8) + `integridade_tenant.sql` (D1–D4, o par simétrico de cada uma) |
| criar ou recriar um unique de negócio | o Anexo F65, "Trocar unique preservando o nome" | `supabase/tests/unicidade_por_empresa.sql` (U1–U3) + `src/lib/supabase/erros-do-banco-sql.test.ts` (o nome e o tipo) |
| criar tabela de negócio nova | [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md), R-ACC-98, R-ACC-99 e R-ACC-101 | `supabase/tests/imutabilidade_tenant.sql` (I1 — tabela com `empresa_id` sem a guarda reprova) |
| escrever `ON CONFLICT`/`upsert` numa tabela de negócio | R-ACC-104 | `src/lib/actions/colaboradores-onconflict.test.ts` (o alvo casa com um unique do esquema-alvo) |
| mexer na chave do snapshot | `src/lib/relatorios/versao-snapshot.ts` | `src/lib/relatorios/chave-versao-sql.test.ts` |
| ler `empresa_id` numa função nova | é da F66 — só as exceções nominais de `k_leitura_tenant` | `catalogo_policies.sql` 15h/15k + `empresa-acervo-sem-leitura.test.ts` |
| desfazer a F65 | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), Anexo F65, "O rollback da F65" (e o da F66 ANTES) | `supabase/tests/f65_rollback.sql` — o catálogo das 20 volta ao de antes da `0165` |

## Antes de mexer numa policy de tabela de negócio (F66)

Desde a F66 (24/09/2026) toda policy de `public` cuja tabela tem `empresa_id` cita o termo de empresa da CLASSE dela —
`empresa_id = any (array (select public.<fn>()))`, com `empresas_do_membro()` na leitura, `empresas_de_escrita()` na
escrita e `empresas_de_admin()` no cargo —, e a escrita por unidade é o PAR `(empresa_id, filial_id)` sobre
`unidades_de_escrita()`. **Desde a F72 (10/12/2026, `0249`–`0253`) a leitura das 19 é o recorte SOZINHO**, sem o piso
`papel_atual()` (a 6a e a 6a-quater de `catalogo_policies.sql` recusam a volta dele); **desde a F72B (10/12/2026, `0254`–`0258`) a escrita e o cargo
também são o conjunto SOZINHO** — as 24 policies decidem por `empresas_de_admin()` ou `empresas_de_escrita()`, e `e_admin()`, `pode_escrever()` e
`papel_atual()` não existem mais (a 6a e a 6a-quinquies recusam a volta). As regras estão na **emenda F66** de
[`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-108 a R-ACC-116); as receitas, no Anexo F66 do
[`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); o plano medido, em [`PLAN-F66.md`](PLAN-F66.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar ou alterar uma policy de tabela de negócio | a tabela-verdade do [`PLAN-F66.md`](PLAN-F66.md) §2 e o Anexo F66 | `supabase/tests/catalogo_policies.sql` bloco 6 (16a–16g) — o termo da classe na ÁRVORE, na conjunção de cima |
| criar tabela de negócio nova com policy | R-ACC-108 e R-ACC-111 | 16a (sem o termo reprova) + 16f (`to authenticated`) |
| escrever por unidade numa policy | R-ACC-109 | 16c/16d (`k_recorte_unidade`; `pode_escrever_filial` numa policy reprova) |
| criar policy em tabela SEM `empresa_id` | R-ACC-112 | 16e (`k_recorte_excecoes`, com motivo e destino) |
| provar que a leitura entre empresas corta | R-ACC-110 | `supabase/tests/isolamento_tenant.sql` seções 10 e 11 (direção A, direção B, o membro das duas, a escrita cruzada) |
| medir se uma policy nova muda o acesso de alguém | o Anexo F66, "A prova conta a conta" | `scripts/perf/conta-a-conta.mjs` (0 divergência) |
| desfazer a F66 | [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), Anexo F66, "O rollback da F66" | `supabase/tests/f66_rollback.sql` — as policies e as `rel_*` voltam ao "antes" dos bancos vivos |

## Antes de acrescentar ou mudar uma coluna de texto numa tabela de negócio (F66B)

Desde a F66B (12/11/2026) toda coluna `text` das 20 tabelas de negócio tem no BANCO um `CHECK (char_length(<col>) <= <teto>)`
chamado `<tabela>_<coluna>_tamanho`, com o teto da fonte única `src/lib/validators/tetos-coluna.ts` — ≥ todo caminho que
grava na coluna e ≥ o dado vivo. As regras estão na **emenda F66B** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-118
a R-ACC-123); as receitas, no Anexo F66B do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); a tabela-verdade coluna × caminho, em
[`PLAN-F66B.md`](PLAN-F66B.md) §2.

| se você vai… | leia | a trava |
|---|---|---|
| acrescentar uma coluna `text` numa das 20 | o Anexo F66B, "O teto de uma coluna nova" | `supabase/tests/comprimento_por_coluna.sql` (C1 reprova a coluna sem CHECK) + `tetos-coluna.test.ts` (a fonte e a migration nos dois sentidos) |
| mudar o teto de uma coluna | R-ACC-119 e o Anexo F66B | migration NOVA (`drop`/`add` da constraint) + a fonte, no mesmo commit — `tetos-coluna.test.ts` e a C4 |
| subir um `.max()` de tela | R-ACC-119 | `tetos-coluna.test.ts` (a sonda do caminho; acima do banco reprova) |
| acrescentar um campo ao plano do import | R-ACC-121 | `tetos-coluna.test.ts` (os campos de `AtivoPlano` = as chaves de `LIMITES_CAMPO_PLANO`) + `src/lib/import/comprimento-coluna.test.ts` |
| traduzir um erro de comprimento | R-ACC-122 | `erros-do-banco-sql.test.ts` (nenhum `_tamanho` sem frase) |
| aplicar ou desfazer a F66B | o Anexo F66B: o portão (`contagem-violacao.mts`) e "O rollback da F66B" | `supabase/tests/f66b_rollback.sql` — as CHECK de public voltam às de antes da `0181` |

## Antes de mexer em cargo, numa `security definer` ou numa RPC destrutiva (F67)

Desde a F67 (13/11/2026) o cargo é POR EMPRESA: `papel_na_empresa(p_empresa)` e as derivadas (`e_admin_na`, `e_dev_na`,
`pode_escrever_na`), `pode_escrever_unidade(p_empresa, p_filial)` com a empresa da filial ANTES do cargo; o piso
`papel_atual()` (o cargo mais forte) valeu pareado numa policy até a F72B, que o apagou com `e_admin()` e `pode_escrever()` (`0258`) — hoje o cargo no banco é só por empresa; toda RPC destrutiva, de conta, a mesa e o import recebem
`p_empresa uuid` 1º, sem default. As regras estão na **emenda F67** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-124 a
R-ACC-130); o porquê, no [`ADR-002`](ADR-002-papeis-e-permissoes.md) §17; as receitas, no Anexo F67 do
[`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); as tabelas-verdade, em [`PLAN-F67.md`](PLAN-F67.md) §2–§4.

| se você vai… | leia | a trava |
|---|---|---|
| escrever uma `security definer` que recebe id do cliente | R-ACC-126 | `supabase/tests/definer_sem_tenant.sql` (asserção 4: a primitiva por empresa no corpo, ou a delegação) |
| usar o cargo num corpo de função ou numa policy | R-ACC-124 e R-ACC-125 | `supabase/tests/cargo_por_empresa.sql` (Qa: nenhum corpo chama o piso; Qb: o piso só pareado com o recorte do mesmo cargo) |
| criar ou mudar uma RPC destrutiva, de conta, a mesa ou o import | R-ACC-127 | `cargo_por_empresa.sql` D1–D5 + `isolamento_tenant.sql` 10k–10m + a catraca `src/lib/auth/empresa-legada-catraca.test.ts` |
| passar a empresa a uma RPC a partir do TS | ADR-002 §17.3 | a filial dá a empresa (`empresaDaFilial`); sem filial, `empresaDaOperacao()` — contada pela catraca, com o destino |
| trocar a assinatura de uma função sem trocar o nome | o Anexo F67, "expansão → deploy → a janela → contração" | a janela pelo argumento nomeado (`p_empresa`) no `pg_stat_statements`, e a prova estática |
| aplicar ou desfazer a F67 | o Anexo F67 e "O rollback da F67 — os dois estados" | `supabase/tests/f67_rollback.sql` (o contraído e o só-expansão) + `scripts/perf/conta-a-conta.mjs` fases `f67-*` |

## Antes de mexer no Storage (termos e backups) ou no tempo real (F67B)

Desde a F67B (16/11/2026) o bucket `termos` decide pela LINHA de `termos_gerados` que referencia o `.docx` (lê quem é
membro ativo da empresa dela; escreve quem pode escrever a linha; nome sem linha não é gravável), e o bucket
`backups-import` decide pela EMPRESA DO CAMINHO (`<família>/empresa-<uuid>/…`), com as formas antigas legíveis só pelo
admin da WAP. As três assinaturas de tempo real levam `filter: 'empresa_id=eq.<id>'`, com a empresa vinda do servidor.
As regras estão na **emenda F67B** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-131 a R-ACC-136); o porquê, no
[`ADR-002`](ADR-002-papeis-e-permissoes.md) §18; as receitas, no Anexo F67B do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); as
tabelas-verdade, em [`PLAN-F67B.md`](PLAN-F67B.md) §2–§4.

| se você vai… | leia | a trava |
|---|---|---|
| gravar um arquivo no bucket `backups-import` | R-ACC-132 | o caminho SÓ por `src/lib/storage/caminho.ts` — `caminho.test.ts` §4 varre quem monta por fora; `storage_por_empresa.sql` blocos B/E |
| gravar ou apagar um `.docx` de termo | R-ACC-131 e `src/lib/termos/CLAUDE.md` | a LINHA antes do arquivo (`persistir.test.ts`); `storage_por_empresa.sql` blocos T/D |
| usar o service role com um arquivo | R-ACC-133 | `src/lib/supabase/superficie-admin.test.ts` (declarar o arquivo, o motivo e a guarda) |
| limpar `.docx` sem registro | R-ACC-134 | a ferramenta nomeada da Zona destrutiva (`registrar_limpeza_termos_sem_linha`) — bloco O |
| assinar uma tabela no tempo real | R-ACC-135 | `assinatura-realtime.test.ts` (o filtro sempre, a empresa por prop) + `catalogo_policies.sql` §9 (9a–9e) |
| aplicar ou desfazer a F67B | o Anexo F67B e "O rollback da F67B" | `supabase/tests/f67b_rollback.sql` + `scripts/perf/conta-a-conta.mjs` fases `f67b-*` |

## Antes de escrever numa tabela de negócio (F67C — o fim do default)

Desde a F67C (16/11/2026) nenhuma das 20 colunas `empresa_id` tem default: TODA escrita diz a empresa, e o escritor que
esquecer leva `23502` em vez de gravar a WAP calado. As funções SQL tiram a empresa da filial da linha pela ponte
`empresa_da_filial`; o app, da filial da operação (`empresaDaFilial`) ou da operação (`empresaDaOperacao()`, até a F70); a
trilha, a empresa ALVO. As regras estão na **emenda F67C** de [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-137 a
R-ACC-143); o porquê, no [`ADR-002`](ADR-002-papeis-e-permissoes.md) §19; a receita (tirar um default com o app no ar), no
Anexo F67C do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md); as tabelas-verdade, em [`PLAN-F67C.md`](PLAN-F67C.md) §2–§4.

| se você vai… | leia | a trava |
|---|---|---|
| gravar numa das 20 pelo app | R-ACC-139 e `src/lib/auth/CLAUDE.md` | o `typecheck` (`empresa_id` obrigatório no `Insert`) + `escrita-com-empresa.test.ts` |
| escrever uma função SQL que insere numa das 20 | R-ACC-138 e `supabase/CLAUDE.md` | a 15m de `catalogo_policies.sql` + `escrita-com-empresa.test.ts` (disco) + `escrita_por_empresa.sql` |
| criar tabela com `empresa_id` | R-ACC-137 | a 15l (nenhum default em `empresa_id`, derivada do catálogo) |
| registrar na Auditoria | R-ACC-140 | `EventoAdmin.empresa` obrigatório + `auditoria-registro-empresa.test.ts` |
| ler por chave natural (slug, código, nome) | R-ACC-141 | a exceção NOMINAL em `empresa-acervo-sem-leitura.test.ts` (o recorte pela empresa de quem escreve) |
| aplicar ou desfazer a F67C | o Anexo F67C e "O rollback da F67C" | `supabase/tests/f67c_rollback.sql` + a janela por forma (`f67c-evidencias/antes/formas-insert.sql`) |

## A porta pública por empresa (F68 — o visualizador sem service role)

Desde a F68 (v1.76.0) o visualizador por senha entra pela porta pública DA EMPRESA, `/r/<slug>/relatorios/**`, e fala com o
banco só por duas funções executáveis por `anon` (`relatorio_publico_abrir` confere a senha dentro do banco;
`relatorio_publico_dados` serve os relatórios GERADOS, por lista branca, sem nome de pessoa) — sem o client de service role.
Desde a F68B (v1.77.0) o relatório AO VIVO também sai pela porta, por 25 pedidos de leitura fechados dentro de `relatorio_publico_dados` (sem pessoa, sem pendências). As tabelas-verdade e as decisões estão em [`PLAN-F68.md`](PLAN-F68.md); o relatório da fase,
em [`RELATORIO-F68.md`](RELATORIO-F68.md); as evidências, em `f68-evidencias/`; o plano da F68B, em [`PLAN-F68B.md`](PLAN-F68B.md), o relatório, em [`RELATORIO-F68B.md`](RELATORIO-F68B.md) e as evidências, em `f68b-evidencias/`; o porquê, no
[`ADR-002`](ADR-002-papeis-e-permissoes.md) §20.

| se você vai… | leia | a trava |
|---|---|---|
| mexer na porta (rotas, cookie, destino pós-senha) | `src/lib/auth/CLAUDE.md` (`porta-rotas.ts`) | `porta-rotas.test.ts` |
| acrescentar um campo ao que o visualizador vê | `src/lib/relatorios/lista-branca-porta.ts` | os testes da lista branca (nome de pessoa nunca sai) |
| criar função de `anon` | `supabase/CLAUDE.md` (A porta pública) | `k_secdef_anon` em `catalogo_secdef.sql` + a asserção 5 de `seguranca_catalogo.sql` |
| acrescentar uma leitura ao ao vivo da porta | `src/lib/relatorios/montagem/CLAUDE.md` + Anexo F68B do `RUNBOOK-BANCO.md` | `lista-branca-porta.test.ts`, `fronteira-viewer.test.ts`, `f68b_equivalencia.sql` |
| aplicar ou desfazer a F68B | `supabase/rollback/F68B-desfaz.sql` (roda antes do da F68) | `supabase/tests/f68b_rollback.sql` |
| aplicar ou desfazer a F68 | `supabase/rollback/F68-desfaz.sql` (roda antes do da F67C) | `supabase/tests/f68_rollback.sql` + `isolamento_viewer.sql` |

## A identidade por empresa (F69 — domínios, o vínculo no convite, a conta compartilhada)

Desde a F69 (v1.78.0) o domínio de login é dado da empresa (`empresa_dominios`), o convite CRIA o vínculo na empresa do convite, e a conta usada em mais de uma empresa tem regras próprias: convidar quem já tem conta em outra empresa vincula sem link; o link de acesso dessa conta só a plataforma gera; o bloqueio de login do Auth só entra quando a conta fica sem vínculo ativo em empresa nenhuma; a leitura de perfis é por colega; e `queries/admin.ts` lê só a empresa informada, sem enumerar o Auth. As contas dev continuam em `membros` (a F69B as tira). O plano, em [`PLAN-F69.md`](PLAN-F69.md); o relatório, em [`RELATORIO-F69.md`](RELATORIO-F69.md); as evidências, em `f69-evidencias/`; as regras, na emenda F69 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-163 a R-ACC-178); o porquê, no [`ADR-002`](ADR-002-papeis-e-permissoes.md) §22; a operação, no Anexo F69 do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

| se você vai… | leia | a trava |
|---|---|---|
| acrescentar um domínio a uma empresa | Anexo F69 do `RUNBOOK-BANCO.md`, receita (a) | `dominios-sql.test.ts` + `supabase/tests/dominios_login.sql` (D0–D5) |
| mexer no convite ou no "Gerar novo link de acesso" | `src/lib/auth/CLAUDE.md` (`convite.ts`) e a tabela-verdade do `PLAN-F69.md` §4 | `convite.test.ts` |
| mexer no bloqueio de login (ban) da desativação | `src/lib/auth/CLAUDE.md` (`conta-compartilhada.ts`) | `conta-compartilhada.test.ts` |
| acrescentar uma leitura em `queries/admin.ts` | `docs/INVENTARIO-LEITURAS.md` (as leituras de conta da F69) | `fronteira-admin.test.ts` (allow-list) |
| entender o que cada ação faz com uma conta de mais de uma empresa | Anexo F69 do `RUNBOOK-BANCO.md`, receita (b) | `identidade_por_empresa.sql` (I1–I24) |
| aplicar ou desfazer a F69 | Anexo F69 (a ordem de apply e a de rollback) e `supabase/rollback/F69-desfaz.sql` (roda antes do da F68B) | `supabase/tests/f69_rollback.sql` |

## A plataforma fora de `membros` (F69B — o dev em toda empresa, sem membership)

Desde a F69B (v1.79.0) as duas contas da plataforma não são membros de empresa nenhuma: `e_plataforma()` decide só por `plataforma_admins`, a plataforma lê e escreve como dev em TODA empresa pelo ramo `e_plataforma()` do piso e dos quatro conjuntos, o nome dela é legível por todo membro ativo, ela NÃO conta na trava do último administrador, o cargo Desenvolvedor não se concede por empresa e a observabilidade não depende mais da empresa legada. Conceder ou tirar a plataforma é só por migration. Porquê: ADR-002 §23; regras: emenda F69B da `MATRIZ-REGRAS.md` (R-ACC-179 a R-ACC-188).

| se você vai… | leia | a trava |
|---|---|---|
| conceder, tirar ou arquivar uma conta de plataforma | Anexo F69B do `RUNBOOK-BANCO.md`, receitas (a) e (b) | `supabase/tests/plataforma_sem_membership.sql` (P8: a plataforma nunca é membro) |
| recriar uma função de conjunto ou `perfis_de_colegas` (as de cargo sem empresa não existem mais: a trava recusa recriá-las) | `supabase/CLAUDE.md` ("A plataforma fora de `membros`") e a tabela-verdade do `PLAN-F69B.md` §2 | `plataforma_sem_membership.sql` (P2–P4, P10, P11) e `catalogo_policies.sql` (as 62 não mudam) |
| mexer na trava do último administrador | `src/lib/auth/CLAUDE.md` e a decisão 4 do `PLAN-F69B.md` | `ultimo-admin-tres-camadas.test.ts` |
| mexer nos cargos do seletor, do convite ou da edição | `src/lib/auth/CLAUDE.md` (`CARGOS_CONCEDIVEIS` × `PAPEIS`) | `cargos-concediveis.test.ts` |
| uma função nova que tenta chamar `empresa_legada()` | `src/lib/auth/legada-permanente.ts` | `legada-no-sql.test.ts` |
| aplicar ou desfazer a F69B | Anexo F69B (a ordem DEPENDE do estado) e `supabase/rollback/F69B-1-desfaz-contracao.sql` + `F69B-2-desfaz-expansao.sql` (rodam antes do `F69-desfaz.sql`) | `supabase/tests/f69b_rollback.sql` e `rollback-f69b.test.ts` |

## A empresa da sessão (F70 — quem trabalha em mais de uma empresa escolhe em qual está)

Desde a F70 (v1.80.0) a área logada lê e escreve na EMPRESA ESCOLHIDA da sessão. O banco decide qual é (`contexto_da_sessao`,
`0231`); o cookie `empresa_escolhida` só seleciona; a empresa chega à Server Action pela guarda (`aut.empresaId`); a escrita sem
filial confere a empresa com que a tela foi desenhada; a leitura traduz o "todas" pela família da fonte; o registro de outra
empresa vira aviso ou 404; o seletor "Empresa" aparece com 2 ou mais. `empresaDaOperacao()` saiu. Porquê: ADR-002 §24; regras:
emenda F70 da `MATRIZ-REGRAS.md` (R-ACC-189 a R-ACC-198); plano `PLAN-F70.md`; relatório `RELATORIO-F70.md`.

| se você vai… | leia | a trava |
|---|---|---|
| ler a empresa da sessão, ou mexer na troca | `src/lib/empresa/contexto.ts` e `src/lib/actions/empresa.ts`; `ARQUITETURA.md` §10 | `contexto.test.ts`, `empresa.test.ts`, `empresa-legada-catraca.test.ts` |
| uma leitura nova de tabela com `empresa_id` | `daEmpresa` (`src/lib/empresa/igualdade.ts`) ou `recortarPorUnidade` com a família da fonte | `src/lib/empresa/leitor-direto.test.ts` (trava 8) |
| uma escrita nova sem filial | `conferirEmpresaDoRender` (`src/lib/auth/acesso.ts`) e a decisão 5 do `PLAN-F70.md` | `empresa-do-render.test.ts` (trava 9) |
| uma rota nova que abre registro por id | `src/lib/empresa/registro.ts` e o §3 do `PLAN-F70.md` | `ficha.test.ts`, `rotas-por-empresa.test.tsx` |
| uma chave de storage ou um canal de tempo real | `src/components/layout/CLAUDE.md` ("A empresa da sessão no cromo") | `chaves-de-storage.test.ts` |
| aplicar ou desfazer a F70 | Anexo F70 do `RUNBOOK-BANCO.md` (o app primeiro) e `supabase/rollback/F70-desfaz.sql` (roda antes do `F69B-1`) | `supabase/tests/f70_rollback.sql` e `rollback-f70.test.ts` |

## A cara da empresa (F70B — a sigla, a cor, a régua e o termo da empresa escolhida)

Desde a F70B (v1.81.0) a tela mostra a cara da EMPRESA ESCOLHIDA: a sigla, o nome e a cor no topo e na aba, o exemplo de
patrimônio na régua dela, o aviso no lugar do botão "Gerar termo" quando ela não tem modelo, e a marca do endereço na porta pública.
A marca só descreve (nunca autoriza); a cor veste só a moldura e passa por uma derivação que garante o contraste; o nome do sistema e o
crédito são do produto; as telas sem sessão ficam com a WAP até a F73B. Porquê: ADR-002 §25; regras: emenda F70B da `MATRIZ-REGRAS.md`
(R-ACC-199 a R-ACC-206); plano `PLAN-F70B.md`; relatório `RELATORIO-F70B.md` (a escrever no fechamento).

| se você vai… | leia | a trava |
|---|---|---|
| mudar a sigla, a cor ou a régua de uma empresa | Anexo F70B do `RUNBOOK-BANCO.md`, receita (b) — é migration, nunca a da WAP; `ARQUITETURA.md` §10 | `empresa_sigla.sql`, `cor.test.ts`, `patrimonio-regua.test.ts` |
| usar a cor da empresa numa tela nova | só a moldura a consome (`src/components/layout/CLAUDE.md`, "A cara da empresa no cromo"); conteúdo e gráfico ficam no amarelo da casa | `src/lib/identidade/moldura.test.ts` |
| mostrar a sigla ou o nome do sistema numa frase | por prop do Server Component, a partir de `identidadeDaEmpresa`; nunca o literal | `sem-literais.test.ts`, `sem-sigla.test.ts` |
| validar ou exibir um número de patrimônio | `formatoPatrimonio` (`src/lib/patrimonio.ts`), com a régua da empresa da guarda/escolhida | `src/lib/patrimonio-regua.test.ts` |
| mostrar ou esconder o botão de termo | `emiteTermo` por prop e `MSG_TERMO_INDISPONIVEL` (`src/lib/termos/CLAUDE.md`) | `disponibilidade.test.ts`, `painel-sucesso.test.tsx` |
| uma tela sem sessão | não chama o contexto: padrão da instância (08/12-4) | `sem-sessao-sem-contexto.test.ts` |
| aplicar ou desfazer a F70B | Anexo F70B do `RUNBOOK-BANCO.md` (o app primeiro; a contração `0241` planejada) e `supabase/rollback/F70B-desfaz.sql` (roda antes do `F70-desfaz.sql`) | `supabase/tests/f70b_rollback.sql` e `rollback-f70b.test.ts` |

## A governança na tela (F70C — tirar da empresa, os domínios, o login reconciliado e as contas do suporte)

Desde a F70C (v1.82.0) a administração da empresa tem na tela o que era migration ou impossível: "Tirar da empresa" encerra o
vínculo sem apagar a linha nem o nome no histórico (e um convite novo reabre a mesma linha); a aba "Domínios" de Administração › Usuários
mostra a lista que a empresa aceita no convite e, só para o suporte do sistema, acrescenta e retira domínios, com trilha; o convite e a
troca de e-mail validam pela lista da EMPRESA (o espelho TS da WAP ficou só para a ajuda até a F71); o login do Auth é reconciliado com o
banco depois de cada escrita; o `/dev` ganha a lista das contas do suporte do sistema e a 14ª checagem (fora do alarme); e o
"(suporte do sistema)" vem de um conjunto, não de heurística. Porquê: ADR-002 §26; regras: emenda F70C da `MATRIZ-REGRAS.md`
(R-ACC-207 a R-ACC-215); plano `PLAN-F70C.md`; relatório `RELATORIO-F70C.md`.

| se você vai… | leia | a trava |
|---|---|---|
| tirar alguém de uma empresa, ou mexer nos estados do vínculo | `ARQUITETURA.md` §4.6 e `tirarDaEmpresa` em `src/lib/actions/admin.ts` | `tirar_e_reconvite.sql`, `governanca-f70c.test.ts` |
| acrescentar ou retirar um domínio de uma empresa | Anexo F70C do `RUNBOOK-BANCO.md`, receita (b) — pela aba Domínios, como suporte do sistema; **nunca migration** | `dominios_por_tela.sql`, `dominios-da-empresa.test.ts` |
| mudar o texto ou a validação da lista de domínios | `src/lib/auth/dominios-texto.ts` e as fábricas de `src/lib/validators/admin.ts`; `dominios-email.ts` é só da ajuda | `espelho-dominios.test.ts` |
| mudar a regra do login desejado ou a reconciliação | `src/lib/auth/login-desejado.ts` e `0246`; `src/lib/auth/CLAUDE.md` | `login-desejado.test.ts`, `conta-compartilhada.test.ts` |
| rotular um autor novo como "(suporte do sistema)" | `rotularAutor` (`src/lib/autoria.ts`) e `suporteDoSistema()` (`src/lib/queries/suporte-do-sistema.ts`) | `autoria.test.ts`, `suporte_do_sistema.sql` |
| a 14ª checagem acusou | Anexo F70C do `RUNBOOK-BANCO.md`, receita (c) — não corrige nada; decidir conta a conta | `scripts/smoke/cobertura.test.mts` |
| aplicar ou desfazer a F70C | Anexo F70C do `RUNBOOK-BANCO.md` (o app primeiro; recusa com as duas contagens) e `supabase/rollback/F70C-desfaz.sql` (roda antes do `F70B-desfaz.sql`) | `supabase/tests/f70c_rollback.sql` e `rollback-f70c.test.ts` |

## Os documentos e as versões alcançam o sistema (F71 — as duas travas de documento, o mapa do CLAUDE.md, o índice da ata e quem vê cada versão)

Desde a F71 (v1.83.0) os documentos vivos dizem a verdade de hoje e **uma trava recusa a frase que deixou de ser verdade**; o `CLAUDE.md` da raiz é enxuto, com ponteiros, e o mapa dele bate com o disco; a ata tem um índice gerado; e cada empresa vê em `/versoes` só o que mudou desde que começou a usar o sistema (a plataforma e a empresa de origem veem tudo; a função `versoes_visiveis_desde`, `0248`). A ajuda deixou de usar o nome da empresa. O plano, em [`PLAN-F71.md`](PLAN-F71.md); as evidências, em `f71-evidencias/`; o relatório, em [`RELATORIO-F71.md`](RELATORIO-F71.md); as decisões do Johnny desta fase, na ata de 09/12/2026 (09/12-5, 09/12-6 e 09/12-7).

| se você vai… | leia | a trava |
|---|---|---|
| escrever ou mudar um documento vivo (a spec, a arquitetura, o runbook, a matriz, o cabeçalho de um ADR, o `CLAUDE.md`) | a seção "Documentos vivos" acima; a frase revogada se reescreve com a verdade de hoje — só vira citação dentro de emenda, ata ou anexo datado, num bloco "> **Histórico (data)**" ou numa negação explícita ("saiu na F…") | `scripts/docs/docs-vivos.test.ts` (`REVOGADAS`: a busca é normalizada, sem acento, caixa, crase nem asterisco) |
| deixar de propósito uma frase revogada num documento vivo (citação histórica) | cada par (arquivo, frase) entra em `CITACOES` com o `n` **exato** que o teste conta e o motivo; descrição de hoje disfarçada de citação é proibida | `docs-vivos.test.ts` (as citações são contadas: `n` diferente do contado reprova) |
| mexer no `CLAUDE.md` da raiz, ou criar ou apagar um `CLAUDE.md` aninhado | o mapa de pastas da raiz e a decisão 10 do [`PLAN-F71.md`](PLAN-F71.md); o arquivo da raiz entra em toda sessão, então cada byte conta | `scripts/docs/claude-md-mapa.test.ts` (aninhados = o que há em disco; os diretórios de topo de `src/lib`, `src/components` e `src/app` estão no mapa; teto de bytes — subir o teto exige ata em `DECISOES.md`) |
| achar uma decisão da ata, ou escrever uma nova | [`DECISOES-INDICE.md`](DECISOES-INDICE.md); a ata continua append-only e o índice se **regera** com `node scripts/docs/indice-decisoes.mjs`, nunca à mão | `scripts/docs/indice-decisoes.test.ts` (regera em memória e reprova se o arquivo não for idêntico) |
| mudar quem vê cada versão em `/versoes` | `src/lib/versoes/visiveis.ts` (o filtro), `src/lib/queries/versoes.ts` e a função `versoes_visiveis_desde` (`0248`; a regra da empresa de origem), `src/app/(app)/versoes/page.tsx` (a página e o estado vazio); `ARQUITETURA.md` §10; a emenda F71 da `MATRIZ-REGRAS.md` | `src/lib/versoes/visiveis.test.ts`, `supabase/tests/versoes_por_empresa.sql` |
| escrever uma entrada nova em `src/lib/versoes/registry.ts` | `src/lib/versoes/CLAUDE.md`; a linguagem das entradas acima da `1.82.0` é neutra: sem a sigla da empresa e sem filial ou fornecedor nomeado | `src/lib/versoes/registry.test.ts` |
| escrever na ajuda sobre a empresa, ou sobre os domínios de login | `src/lib/ajuda/conteudo/*.ts`, sem o nome da empresa (os patrimônios de exemplo ficam); domínios de login → "a aba Domínios de Administração › Usuários", nunca a lista | `src/lib/ajuda/sem-empresa.test.ts`, `sem-sigla.test.ts`, `src/lib/auth/espelho-dominios.test.ts` (o arquivo da lista saiu do repositório) |
| aplicar ou desfazer a F71 | Anexo F71 do `RUNBOOK-BANCO.md` (o app primeiro: o revert do PR e o deploy **antes**, porque a página Versões chama a função) e `supabase/rollback/F71-desfaz.sql` (o `drop` da função; roda **imediatamente antes** do `F70C-desfaz.sql`) | `supabase/tests/f71_rollback.sql` e `src/lib/validators/rollback-f71.test.ts` |

## A revogação do piso de leitura (F72 — as 19 policies de leitura só com o recorte, o catálogo invertido e o rollback de um arquivo)

Desde a F72 (v1.84.0) as 19 policies de leitura do acervo e dos cadastros decidem só pelo recorte da empresa; o piso `papel_atual() is not null` saiu delas (as migrations `0249`–`0253`, só `alter policy`). O que cada pessoa lê é o mesmo. A regra está na emenda F72 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-223 a R-ACC-229); o plano medido, em [`PLAN-F72.md`](PLAN-F72.md); a ficha dos 24 pisos de cargo que ficaram (a F72B, proposta; *ponte F72B, 10/12/2026: executada na v1.85.0 — a seção "Os pisos de cargo" abaixo*), em [`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar ou alterar uma policy de LEITURA de tabela de negócio | a emenda F72 da `MATRIZ-REGRAS.md` e o §4 da [`ARQUITETURA.md`](ARQUITETURA.md): só o recorte da classe, nunca `papel_atual()` | `supabase/tests/catalogo_policies.sql` (6a, 6a-quater, 16a) |
| aplicar ou desfazer a F72 | Anexo F72 do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) (lote a lote, o conta a conta antes e depois, o `lock_timeout` de 2 s) e `supabase/rollback/F72-desfaz.sql` (o PRIMEIRO rollback da cadeia, antes do `F71-desfaz.sql`) | `supabase/tests/f72_rollback.sql` e `src/lib/validators/rollback-f72.test.ts` |
| escrever uma migration de policy | nenhuma pode executar `create`/`alter policy` com predicado literal `true` acima da `0070` | `src/lib/validators/using-true-f72.test.ts` |
| saber de que passo do CI vem o isolamento entre empresas | o passo "Isolamento entre empresas" do job `banco-sem-docker` (`.github/workflows/ci.yml`) | `src/lib/ci-passos.test.ts` (describe 10) |

## Os pisos de cargo (F72B — as 24 policies de escrita só com o conjunto, as três funções do cargo sem empresa que saem e o rollback que vem primeiro)

Desde a F72B (v1.85.0) as 24 policies de escrita e de `/admin` decidem só pelo conjunto do cargo — `empresas_de_admin()` nas 20 de admin, `empresas_de_escrita()` nas 4 de escrita —, sem o termo `e_admin()`/`pode_escrever()` (as migrations `0254`–`0257`, só `alter policy`); as outras 38 das 62 policies ficam como estavam. A `0258` apaga `e_admin()`, `pode_escrever()` e `papel_atual()`: o cargo no banco é só por empresa (`papel_na_empresa`, `e_admin_na`, `pode_escrever_na`, `e_dev_na` e os conjuntos). Funções de `public` 146 → 143; `security definer` 92 → 89. O espelho `eAdmin`/`podeEscrever` de `src/lib/auth/papeis.ts` fica (é do app). A regra está na emenda F72B da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md); o plano medido, em [`PLAN-F72B.md`](PLAN-F72B.md); a ficha entregue, em [`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md).

| se você vai… | leia | a trava |
|---|---|---|
| criar ou alterar uma policy de ESCRITA ou de cargo de tabela de negócio | a emenda F72B da `MATRIZ-REGRAS.md` e o §4 da [`ARQUITETURA.md`](ARQUITETURA.md): só o conjunto do cargo, nunca `e_admin()`, `pode_escrever()` ou `papel_atual()` | `supabase/tests/catalogo_policies.sql` (6a, 6a-quinquies, 6b, 16a/16b) |
| recriar ou renomear `e_admin`, `pode_escrever`, `papel_atual` ou `e_dev` | não se recria: o cargo é por empresa (`papel_na_empresa` e as derivadas) | `src/lib/validators/cargo-sem-empresa-f72b.test.ts` (mesa) e `supabase/tests/catalogo_secdef.sql` (1c, 1d) |
| conferir o COMPORTAMENTO das 24 por cargo (admin, operador, consulta, desativado, tirado, arquivado, admin de outra empresa, plataforma) | `supabase/tests/cargo_por_conjunto.sql` (M0–M8) | o próprio roteiro, no job `banco-sem-docker` |
| aplicar ou desfazer a F72B | Anexo F72B do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) (os lotes a qualquer hora, o conta a conta antes e depois; a `0258` por último, depois do deploy, da prova estática e da janela de 30 min) e `supabase/rollback/F72B-desfaz.sql` (o PRIMEIRO rollback de toda cadeia, imediatamente antes do `F72-desfaz.sql`) | `supabase/tests/f72b_rollback.sql` e `src/lib/validators/rollback-f72b.test.ts` |
| provar que o piso saiu sem mudar uma linha | o bloco `f72b-antes`/`f72b-depois` de `scripts/perf/conta-a-conta.mjs` (as 31 expressões das 24, com e sem o piso) | `scripts/perf/conta-a-conta.test.mts` |

## Regras para quem escreve documentação aqui

1. **Cada fato mora em um lugar só.** Se já está na spec, no CHANGELOG ou na matriz de regras, **link** — não copie. Cópia envelhece sem avisar.
2. **Documento datado não se atualiza.** Relatórios, análises, atas e os **registros datados** (as categorias "Registros datados" e "Histórico" acima) registram um momento. Corrigir o passado apaga a evidência; escreva a correção no documento vivo.
3. **Documento vivo não vira diário.** Se um procedimento acumulou histórico até enterrar o passo 1, o histórico vai para um anexo no fim — foi o que se fez com o `RUNBOOK-BANCO.md`.
4. **Toda entrada nova no CHANGELOG exige uma versão** (regra permanente, item 8 do `CLAUDE.md`): bump no `package.json`, entrada no `src/lib/versoes/registry.ts` em linguagem de operador, e tag anotada. Documentação interna de desenvolvedor — esta pasta, o README, o runbook — **não** entra no CHANGELOG: ela não muda nada para quem opera o sistema. O registro dela é a ata em [`DECISOES.md`](DECISOES.md).
5. **Todo documento novo entra numa categoria deste índice**, na mesma mudança que o cria: viva, decisão de arquitetura, plano, registro datado, catálogo, exploração ou histórico. Documento fora do índice é documento que ninguém acha. Se a categoria for "Documentos vivos", ele passa a ser varrido pela trava de frase revogada.
6. **Documento vivo descreve o sistema de hoje.** Uma frase revogada (`scripts/docs/docs-vivos.test.ts`) é reescrita com a verdade de hoje; só a citação histórica legítima fica, e fica contada em `CITACOES`. O conteúdo datado (ata, emenda antiga, anexo antigo, entrada de fase concluída) não se reescreve.
7. **O índice da ata é gerado** (`scripts/docs/indice-decisoes.mjs` → `DECISOES-INDICE.md`): entrada nova no fim de `DECISOES.md`, depois regerar o índice; nunca editar o índice à mão e nunca mexer no que a ata já diz.
8. **Este índice não perde informação.** Ao reclassificar ou resumir uma seção, todo arquivo e todo link que ela citava continuam citados; na F71 isso foi conferido por script (`f71-evidencias/F-docs/conferir-links.mjs`: o conjunto de antes ⊆ o de depois).
