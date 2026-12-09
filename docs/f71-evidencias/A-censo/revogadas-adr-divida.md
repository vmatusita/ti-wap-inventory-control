# F71 — Censo das frases revogadas (ADR-001/002/003, DIVIDA-TECNICA, BACKLOG-UX)

Gerado em 2026-12-09, branch f71-documentos-alcancam-o-sistema. So leitura. Busca normalizada (caixa, acento, crase) com variantes; scripts em scratchpad/f71-censo (scan.mjs, scan2.mjs, gen.mjs).

## Criterio de classe (aplicado de forma uniforme)
- DESCRICAO: presente, sem marca de tempo, descrevendo o sistema (inclui "hoje"/"atual", decisoes de emenda datada em presente sem marca de superacao e cabecalhos de status).
- CITACAO: aspas/"era"/"ate a F.."/"antes"/passado narrado, ou prazo/destino explicito ("F70"), ou emenda datada em narrativa passada. Onde o §13/§14 (F22/F23) narra em passado mas NENHUMA marca diz que a F67/F69B superou, a linha e CITACAO COM RESSALVA (anotada no motivo).
- AMBIGUA: pergunta no motivo.
- DESCARTADO: casou a regex mas nao e a frase revogada (nao entra nas contagens).
- Fontes de verdade usadas: supabase/migrations 0193 (drop e_dev()), 0208-0210 (bcrypt/porta), 0218 (empresa_dominios), 0224-0230 (F69B), 0231/0238/0241 (contexto), 0175-0179 (recorte F66); src/lib/auth/CLAUDE.md:108 (empresaDaOperacao saiu); src/lib/actions/senhas.ts (client de sessao + chamarRpc).
- Frases 8 (nenhum codigo gerado) e 9 na forma literal (dominios-email.ts / DOMINIOS_OPERADOR): ZERO ocorrencias nos 5 documentos. Frase 9 contada na variante "dominios fixos de login" (fonte do login). dominios-email.ts ainda existe no codigo (so retrato para a ajuda, ate a F71: src/lib/auth/CLAUDE.md:10).

## Cabecalhos de STATUS
| ADR | Linha literal | E verdade? |
|---|---|---|
| ADR-001 (linha 3) | "**Status:** aceito (manter o modelo atual; endurecer o caminho do visualizador) · 21/07/2026 — **sucedida em UM ponto** (papéis / policies de escrita) por ADR-002 em 29/07/2026; ver a *Nota de sucessão* ... Todo o resto — **leitura ampla** para todo logado e o caminho do visualizador — continua valendo." | NAO. Emendada pela F66 (leitura por empresa; secao no rodape, linhas 48-56) e superada em dois pontos alem do declarado: o caminho do visualizador por service_role (F68, ADR-002 §20) e "modelo atual = USING true". O cabecalho cita so a sucessao de 29/07. Status correto seria: aceito, emendado (F66), superado nos pontos papeis, escrita, visualizador. |
| ADR-002 (linha 3) | "**Status:** **aceito** · 29/07/2026 (proposto e aprovado pelo Johnny no mesmo dia; executado pela ordem de servico F21)" | Verdade historica, mas ENGANOSO: 14 emendas (§13-§26, F22 a F70C, cada uma com Status proprio) e nao ha linha dizendo "emendado ate a F70C". Partes do corpo original (§1-§12) e do §13/§14 estao superadas (3 cargos por empresa, e_dev() removida, visualizador sem service_role, leitura por empresa, scrypt). Em vigor com emendas; o cabecalho nao diz. |
| ADR-003 (linha 3) | "**Status:** aceito · 22/09/2026 — decisao do Johnny na reauditoria de divida tecnica (passo 5, item **A** / recomendacao **R3**)." | SIM, em vigor e sem frase revogada. Tem 4 emendas (F63 linha 89, F64 linha 113, F65 linha 132, F66B linha 155) que o cabecalho nao menciona (incompleto, nao falso). |

## Ocorrencias
| arquivo:linha | frase | trecho (literal, ate 160 car.) | CLASSE | motivo |
|---|---|---|---|---|
| ADR-001-rls-por-filial.md:1 | 3 using (true) | Escopo de RLS: modelo atual ("USING true") vs RLS por filial | DESCRICAO | O titulo apresenta "USING true" como "modelo atual". Hoje as policies de escrita sao por cargo/vinculo (0061-0066) e as de leitura levam o termo de empresa em AND (F66, 0175-0179). |
| ADR-001-rls-por-filial.md:3 | 4 le tudo / todo logado ativo / leitura ampla | (operador)". Todo o resto — **leitura ampla** para todo logado e o caminho do visualizador — continua valendo. | DESCRICAO | STATUS: "Todo o resto — leitura ampla para todo logado e o caminho do visualizador — continua valendo". Falso hoje: a leitura e por empresa (F66, 0175-0179; emenda no rodape do proprio arquivo, linha 48) e o caminho do visualizador por service_role acabou na F68 (ADR-002 §20, 0208+). Cabecalho nao menciona nenhuma das duas. |
| ADR-001-rls-por-filial.md:10 | 1 nivel unico | ` — trigger `0001`→`0041`), **nível único** (todo logado é admin; não há papéis). As policies RLS das tabelas de negócio são `USING (true) / WITH CHECK (true)`  | DESCRICAO | Contexto no presente: "nivel unico". Hoje sao cargos por empresa (membros, F62/F67; 3 cargos admin>operador>consulta, dev = plataforma fora de membros, 0224-0230). |
| ADR-001-rls-por-filial.md:10 | 2 sem papeis | único** (todo logado é admin; não há papéis). As policies RLS das tabelas de negócio são `USING (true) / WITH CHECK (true)` para o papel `authenticated` — ou se | DESCRICAO | "todo logado e admin; nao ha papeis" no presente; falso desde F21 (0061-0066) e F62. |
| ADR-001-rls-por-filial.md:10 | 3 using (true) | S das tabelas de negócio são `USING (true) / WITH CHECK (true)` para o papel `authenticated` — ou seja, **todo operador lê e escreve tudo** (todas as filiais).  | DESCRICAO | Diz que as policies sao USING (true)/WITH CHECK (true) para todas as tabelas de negocio; escrita e por cargo/vinculo e a leitura tem recorte de empresa (F66). |
| ADR-001-rls-por-filial.md:10 | 4 le tudo / todo logado ativo / leitura ampla |  `authenticated` — ou seja, **todo operador lê e escreve tudo** (todas as filiais). As regras de negócio críticas (máquina de estados, saldos de itens) vivem em | DESCRICAO | "todo operador le e escreve tudo (todas as filiais)": hoje o operador escreve so nas unidades de escrita (empresa, filial) e le a SUA empresa; so a plataforma le todas. |
| ADR-001-rls-por-filial.md:10 | 9 dominios-email / dominios fixos de login | 1. **Operador** — login Supabase restrito aos domínios corporativos da spec §3 (`@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com` — trigger `0001`→`0041`) | DESCRICAO | Login "restrito aos dominios corporativos" fixos (@wap.ind.br, @stefanini...; trigger 0001->0041): hoje o dominio e dado da empresa (empresa_dominios, 0218; ADR-002 §22 linha 782). |
| ADR-001-rls-por-filial.md:11 | 11 wap_view / client administrativo / service_role do visualizador | alizador são servidas pelo **`createAdminClient()` (service_role)**, que **ignora a RLS** (o visualizador não tem sessão Supabase). | DESCRICAO | Visualizador servido por createAdminClient() (service_role): removido na F68 (porta por RPC com chave anon, publico.ts; ADR-002 §20, linha 587). |
| ADR-001-rls-por-filial.md:13 | 3 using (true) | e` (WARN) aponta as policies `USING(true)`; a auditoria (item M) observa que **um bug de escopo por filial numa query de relatório superexporia dados entre fili | DESCRICAO | Advisor "aponta as policies USING(true)" no presente; mesmo modelo de acesso superado (ver linha 10). |
| ADR-001-rls-por-filial.md:13 | 11 wap_view / client administrativo / service_role do visualizador | e no caminho do visualizador (service_role). | DESCRICAO | "risco no caminho do visualizador (service_role)" no presente; o service_role saiu do visualizador na F68. |
| ADR-001-rls-por-filial.md:20 | 13 5 filiais | stema é de TI central da WAP (5 filiais, uma equipe). Não há requisito de isolar filial-por-operador — todo operador opera o acervo inteiro (transferências entr | DESCRICAO | "O sistema e de TI central da WAP (5 filiais, uma equipe)" como universo; o sistema e multiempresa (F62-F70) e a leitura e recortada por empresa. |
| ADR-001-rls-por-filial.md:21 | 2 sem papeis | um ADR novo sobre **papéis**, que a spec §3 hoje proíbe.)* | CITACAO | Dentro de emenda datada (22/07/2026) e seguida imediatamente da NOTA DE SUCESSAO de 29/07 (linhas 23-25) que diz que o ADR novo existe e a spec nao proibe mais papeis. |
| ADR-001-rls-por-filial.md:21 | 9 dominios-email / dominios fixos de login |  *(Emenda 22/07/2026 — abertura para `@stefanini.com`/`@latam.stefanini.com`: a equipe terceirizada entrou como operador pleno, e a conclusão acima **não muda* | CITACAO | Emenda datada 22/07/2026 narrando a abertura a @stefanini.com (passado); nao afirma a fonte do login hoje. |
| ADR-001-rls-por-filial.md:25 | 1 nivel unico | , aqui, é **apenas** a frase "nível único / não há papéis" e a premissa de que **as policies de ESCRITA** podem ser `USING (true)`: elas passaram a ser por carg | CITACAO | Nota de sucessao datada 29/07/2026 que cita a frase "nivel unico / nao ha papeis" justamente como a parte sucedida pela ADR-002. |
| ADR-001-rls-por-filial.md:25 | 2 sem papeis | enas** a frase "nível único / não há papéis" e a premissa de que **as policies de ESCRITA** podem ser `USING (true)`: elas passaram a ser por cargo/vínculo (mig | CITACAO | Mesma nota: cita a frase como a parte sucedida. |
| ADR-001-rls-por-filial.md:25 | 3 using (true) | icies de ESCRITA** podem ser `USING (true)`: elas passaram a ser por cargo/vínculo (migrations `0061`→`0066`). | CITACAO | Mesma nota: cita a premissa "escrita pode ser USING (true)" como sucedida (0061->0066). |
| ADR-001-rls-por-filial.md:27 | 4 le tudo / todo logado ativo / leitura ampla | dindo, sem alteração**: (1) **leitura ampla** — todo logado, em qualquer cargo, lê as cinco filiais, e não se criou recorte de leitura por filial (o relatório c | DESCRICAO | Nota datada 29/07, mas afirma no presente que a ADR-001 "continua decidindo, sem alteracao" a leitura ampla de todo logado; foi alterada pela F66 (0175-0179) e a nota nao diz isso (a emenda F66 so aparece 20 linhas depois). |
| ADR-001-rls-por-filial.md:27 | 11 wap_view / client administrativo / service_role do visualizador | o real que ele concentra — o `service_role` nas leituras do relatório — continuam exatamente como descritos abaixo, **inclusive a recomendação 1 do backlog**, q | DESCRICAO | "o caminho do visualizador por senha ... service_role nas leituras ... continuam exatamente como descritos": revogado pela F68. |
| ADR-001-rls-por-filial.md:27 | 13 5 filiais | ado, em qualquer cargo, lê as cinco filiais, e não se criou recorte de leitura por filial (o relatório consolidado e a transferência dependem disso); (2) o **WA | DESCRICAO | "todo logado, em qualquer cargo, lê as cinco filiais": hoje le a sua empresa (a plataforma le todas). |
| ADR-001-rls-por-filial.md:29 | 1 nivel unico | LS "true" reflete o modelo de nível único da spec, não um descuido. | DESCRICAO | "A RLS true reflete o modelo de nivel unico da spec" no presente; modelo superado (F21/F22 e adiante). |
| ADR-001-rls-por-filial.md:32 | 11 wap_view / client administrativo / service_role do visualizador | ncentração de confiança é o **service_role no caminho do visualizador** (`lib/auth/acesso.ts`): qualquer bug de escopo de filial numa query de relatório vaza en | DESCRICAO | Secao "Por que (visualizador)": afirma no presente que o service_role no caminho do visualizador e o ponto de concentracao de confianca (lib/auth/acesso.ts); resolvido na F68. |
| ADR-001-rls-por-filial.md:34 | 11 wap_view / client administrativo / service_role do visualizador | do cookie assinado) em vez do service_role, tirando o bypass de RLS do caminho público. | DESCRICAO | Recomendacao de backlog "servir leituras do visualizador por anon + RLS" ainda escrita como pendente; e exatamente o que a F68 executou (ADR-002 §20.2 item 1). |
| ADR-001-rls-por-filial.md:40 | 11 wap_view / client administrativo / service_role do visualizador | nça aponta para o risco real (visualizador/service_role) em vez de um refactor caro sem requisito. | DESCRICAO | Consequencias positivas: "esforco de seguranca aponta para o risco real (visualizador/service_role)" no presente. |
| ADR-001-rls-por-filial.md:41 | 1 nivel unico | ela RLS (mitigado: operador é nível único e confiável; a integridade crítica é dos triggers). O caminho do visualizador segue em service_role até o endureciment | DESCRICAO | "operador e nivel unico e confiavel" no presente; superado. |
| ADR-001-rls-por-filial.md:41 | 11 wap_view / client administrativo / service_role do visualizador | inho do visualizador segue em service_role até o endurecimento do backlog. | DESCRICAO | "O caminho do visualizador segue em service_role ate o endurecimento do backlog": executado na F68. |
| ADR-002-papeis-e-permissoes.md:4 | 2 sem papeis | res, isso é um ADR novo sobre papéis, que a spec §3 hoje proíbe"*. A necessidade surgiu (decisão do Johnny, 29/07/2026); este é o ADR novo. A ADR-001 **continua | CITACAO | Cita a emenda de 22/07 da ADR-001 ("ADR novo sobre papeis, que a spec hoje proibe") para dizer que este ADR e esse passo; citacao explicita, entre aspas. |
| ADR-002-papeis-e-permissoes.md:4 | 4 le tudo / todo logado ativo / leitura ampla | ste é o ADR novo. A ADR-001 **continua valendo** no que decidiu sobre **leitura** (operador vê todas as filiais) e sobre o caminho do visualizador por senha. | DESCRICAO | Cabecalho "Sucede": "A ADR-001 continua valendo ... sobre leitura (operador ve todas as filiais) e sobre o caminho do visualizador por senha": superado pela F66 (leitura por empresa) e F68 (visualizador sem service_role). |
| ADR-002-papeis-e-permissoes.md:11 | 4 le tudo / todo logado ativo / leitura ampla | Hoje **todo logado pode tudo**: qualquer operador convida usuários, revoga senhas de relatório, desativa filiais, estorna, e roda o import "Substituir tudo" — a | DESCRICAO | §1 Resumo executivo: "Hoje todo logado pode tudo" sem marca de data no texto (variante de "nivel unico"). E o estado de ANTES da F21 (29/07). |
| ADR-002-papeis-e-permissoes.md:17 | 1 nivel unico | com`, `@latam.stefanini.com`, nível único) e **visualizador** (senha de acesso → cookie assinado, só `/relatorios/**`). A base é sólida — trigger que barra domí | DESCRICAO | §2 "Onde estamos hoje": "O modelo atual (spec §3) ... nivel unico" no presente, sem marca de que e o estado pre-F21. |
| ADR-002-papeis-e-permissoes.md:17 | 7 scrypt | 4h, anti-prefetch de convite, scrypt + rate limit nas senhas (`0025`), RPCs endurecidas (`0040`, `0056`) — mas a autorização parou no "está logado?": | DESCRICAO | Mesma linha: "scrypt + rate limit nas senhas (0025)" como base solida atual; as senhas viraram bcrypt do pgcrypto conferido pelo banco na F68 (0208-0210). |
| ADR-002-papeis-e-permissoes.md:17 | 9 dominios-email / dominios fixos de login | em duas portas: **operador** (login Supabase restrito aos domínios `@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com`, nível único) e **visualizador** (sen | DESCRICAO | Mesma linha: login restrito aos tres dominios fixos; hoje por empresa (empresa_dominios, 0218). |
| ADR-002-papeis-e-permissoes.md:19 | 3 using (true) | odas as tabelas de negócio é `using (true)` para `authenticated` (`0005`, consolidada na `0059`). O próprio código chama isso de "item M da dívida técnica". | DESCRICAO | §2: "RLS de todas as tabelas de negocio e using (true) para authenticated (0005, 0059)" no presente; superado (0061-0066, 0175-0179). |
| ADR-002-papeis-e-permissoes.md:28 | 5 dev ⊃ admin / quatro cargos | filial *(a F22 acrescentou um quarto cargo no topo — **Dev**, coluna da esquerda; ver §13)*: | CITACAO | "a F22 acrescentou um quarto cargo no topo — Dev" e passado datado com remissao ao §13. Ressalva: nao diz que a F69B tirou o dev de membros (3 cargos por empresa). |
| ADR-002-papeis-e-permissoes.md:30 | 5 dev ⊃ admin / quatro cargos | \| Capacidade \| Dev \| Admin \| Operador \| Consulta \| | DESCRICAO | Matriz de capacidades do §3 com 4 colunas (Dev, Admin, Operador, Consulta) no presente (variante: dev como cargo). Hoje o cargo por empresa sao 3 (membros); dev = plataforma fora de membros (F69B, 0224-0230). |
| ADR-002-papeis-e-permissoes.md:51 | 4 le tudo / todo logado ativo / leitura ampla | O que **não muda**: leitura ampla para todo logado **ATIVO** (é o que a ADR-001 sustentou — o recorte que faz sentido aqui é por papel na *escrita*, não por fil | DESCRICAO | "O que nao muda: leitura ampla para todo logado ATIVO": hoje cada membro le a SUA empresa (F66); so a plataforma le todas. |
| ADR-002-papeis-e-permissoes.md:51 | 9 dominios-email / dominios fixos de login |  movimentações e lançamentos, os domínios de login e o convite como único caminho de entrada. | DESCRICAO | Mesma linha: "os dominios de login ... nao mudam" — hoje sao por empresa (0218, F69/F70C). |
| ADR-002-papeis-e-permissoes.md:53 | 5 dev ⊃ admin / quatro cargos | * A hierarquia passou a ser **dev ⊃ admin ⊃ operador ⊃ consulta**. O dev faz tudo que o admin faz (e a maior parte disso ele herda **sem policy nova**, porque ` | CITACAO | Emenda datada 30/07 (F22) em passado ("passou a ser"). Ressalva: a F69B (§23, "Emenda aos §15 a §17 e §22") nao marca o §13 como superado. |
| ADR-002-papeis-e-permissoes.md:55 | 4 le tudo / todo logado ativo / leitura ampla | nada. O texto original dizia "todo logado LÊ tudo", e isso era literalmente verdade demais: `ativo = false` fechava só a ESCRITA, e o access token de quem foi d | CITACAO | "O texto original dizia 'todo logado LE tudo'": citacao explicita da frase original dentro de emenda datada 30/07 (0070). |
| ADR-002-papeis-e-permissoes.md:55 | 13 5 filiais | app inteiro, `operador` lê as cinco filiais —, mas ganhou um **piso**: perfil desativado não lê mais nada. O texto original dizia "todo logado LÊ tudo", e isso  | DESCRICAO | Mesma emenda: "A leitura segue ampla ... operador le as cinco filiais" no presente; hoje o operador le a sua empresa (F66). |
| ADR-002-papeis-e-permissoes.md:70 | 6 e_dev() | m serem reescritas**; entram `e_dev()` (`= 'dev'`) e `pode_escrever()` ("escreve algo no acervo", espelho de `podeEscrever()` do app); e `pode_escrever_filial() | CITACAO | Emenda datada 30/07 (F22) em narrativa passada ("entram e_dev()"). Ressalva: nenhuma marca no bloco de que e_dev() saiu (0193, F67). |
| ADR-002-papeis-e-permissoes.md:97 | 3 using (true) | policies novas substituem as `using (true)` — sempre com a função embrulhada em `(select ...)`, o padrão initplan que a `0059` instituiu (avaliada uma vez por s | CITACAO | "As policies novas substituem as using (true)": transicao narrada, nao descricao do estado. |
| ADR-002-papeis-e-permissoes.md:120 | 11 wap_view / client administrativo / service_role do visualizador |  já a trata server-side com o client administrativo. **Trocar isso por `e_admin()` seria afrouxar**: abriria a coluna `hash` para o client de sessão de um admin | DESCRICAO | §4.1: "todo o app ja a trata server-side com o client administrativo" (tabela senhas_acesso) no presente; src/lib/actions/senhas.ts usa client de sessao + chamarRpc (F68), nao createAdminClient. |
| ADR-002-papeis-e-permissoes.md:180 | 11 wap_view / client administrativo / service_role do visualizador | endente desta fase: **tirar o service_role do caminho do visualizador** (servir as leituras do relatório por cliente anon + policies de SELECT derivadas do esco | DESCRICAO | §8: item de backlog "tirar o service_role do caminho do visualizador ... segue de pe": feito na F68 (§20). |
| ADR-002-papeis-e-permissoes.md:201 | 2 sem papeis | Modelo de acesso… NUNCA criar roles/papéis") reescritos para o modelo novo; este ADR-002 nasce **aceito** e a ADR-001 ganha nota de sucessão no ponto "papéis";  | CITACAO | Cita a regra antiga do CLAUDE.md ("NUNCA criar roles/papeis") para dizer que foi reescrita ("reescritos para o modelo novo"). |
| ADR-002-papeis-e-permissoes.md:211 | 6 e_dev() | /dev` continua decidindo por `e_dev()`. | DESCRICAO | Bloco de emenda F62 (22/09) dentro do §13: "a /dev continua decidindo por e_dev()" no presente, sem remissao a saida; e_dev() foi dropada na 0193 (F67). |
| ADR-002-papeis-e-permissoes.md:221 | 5 dev ⊃ admin / quatro cargos | no **topo** da hierarquia — **dev ⊃ admin ⊃ operador ⊃ consulta** — com três propriedades: | DESCRICAO | §13.2 Decisao no presente: "Um quarto cargo, dev, no topo ... dev ⊃ admin ⊃ operador ⊃ consulta". Superado pela F69B (dev = plataforma, fora de membros; cargo por empresa = 3, §23.2 item 2). §13 nao tem marca de superacao. |
| ADR-002-papeis-e-permissoes.md:229 | 6 e_dev() |  nível administrador, nascem `e_dev()` e `pode_escrever()`, e `pode_escrever_filial()` trata dev como admin. Os dois buracos que a herança **não** tapava sozinh | CITACAO | Narrativa da migration 0071/0072 ("nascem e_dev() e pode_escrever()"): historico por migration. Ressalva: sem marca de que e_dev() saiu na 0193. |
| ADR-002-papeis-e-permissoes.md:233 | 6 e_dev() | u** cargo pedido dev → exige `e_dev()`; o resto → exige `e_admin()`. As funções puras do app (`validarTrocaDePapel`, `validarStatusDeUsuario`, `validarExclusaoD | DESCRICAO | §13.3 descreve no presente a guarda exigir_gestao_de ("exige e_dev()"); as duas (e a e_dev()) foram substituidas por formas por empresa e dropadas na 0193. |
| ADR-002-papeis-e-permissoes.md:237 | 6 e_dev() | security definer` com guarda `e_dev()`: `ultima_migracao_aplicada()` e `dev_checagens_integridade()` — ambas **só-leitura**, com o SQL **fixo dentro da função** | DESCRICAO | §13.3: "A /dev le por duas RPCs ... com guarda e_dev()" no presente; a guarda hoje e por plataforma/e_dev_na (F67/F69B). |
| ADR-002-papeis-e-permissoes.md:260 | 5 dev ⊃ admin / quatro cargos | acesso não muda: continuam os quatro cargos em hierarquia estrita, e nada aqui afrouxa nada para admin, operador ou consulta. O que muda é **o que o dev alcança | DESCRICAO | §14: "continuam os quatro cargos em hierarquia estrita" no presente; superado pela F69B (3 cargos por empresa + plataforma). |
| ADR-002-papeis-e-permissoes.md:324 | 6 e_dev() | a `/dev` segue decidindo por `e_dev()`. A F67 decide a regra. | CITACAO | §15 (F62, datado): "a /dev segue decidindo por e_dev(). A F67 decide a regra": a mesma frase aponta que a regra muda na F67. |
| ADR-002-papeis-e-permissoes.md:392 | 6 e_dev() | idia por cargo (`e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_filial`, as guardas das RPCs de conta e da Zona destrutiva) herdava a ponte. A §16 deu | CITACAO | §17 em passado ("herdava a ponte"): descreve o que a F62 deixou. |
| ADR-002-papeis-e-permissoes.md:397 | 6 e_dev() | o que o recorte já delimita. `e_dev()` saiu na contração. | CITACAO | "e_dev() saiu na contracao": a propria linha registra a saida (0193). |
| ADR-002-papeis-e-permissoes.md:405 | 6 e_dev() | ). **A contração** (`0193`): `drop function` das 20 antigas e de `e_dev()`. | CITACAO | Registra a contracao 0193 ("drop function das 20 antigas e de e_dev()"). |
| ADR-002-papeis-e-permissoes.md:407 | 12 empresaDaOperacao | mpresa-da-filial.ts`); senão `empresaDaOperacao()` — a legada EXPLÍCITA, o ponto de injeção da F70 —, contada arquivo a arquivo pela catraca `src/lib/auth/empre | CITACAO | §17 datado: "a legada EXPLICITA, o ponto de injecao da F70": marca que muda na F70. Ressalva: nenhuma linha do ADR diz que a funcao saiu (saiu na F70; src/lib/auth/CLAUDE.md:108). |
| ADR-002-papeis-e-permissoes.md:467 | 11 wap_view / client administrativo / service_role do visualizador | o client administrativo só no passo dos `.docx`; `traduzirErroStorage` para as recusas do Storage (que chegam pela API, | DESCARTADO | DESCARTADO (falso positivo): "client administrativo" do import/.docx na F67B (Storage), nao do visualizador. |
| ADR-002-papeis-e-permissoes.md:468 | 12 empresaDaOperacao | time com a empresa por prop (`empresaDaOperacao()` nas três páginas, contadas pela catraca até a | CITACAO | §18 (F67B): "contadas pela catraca ate a F70": prazo explicito. |
| ADR-002-papeis-e-permissoes.md:483 | 11 wap_view / client administrativo / service_role do visualizador | cançável pelo service role (o client administrativo | DESCARTADO | DESCARTADO (falso positivo): client administrativo do import (F67B), nao do visualizador. |
| ADR-002-papeis-e-permissoes.md:518 | 12 empresaDaOperacao | do há filial; a da operação (`empresaDaOperacao()`, a legada EXPLÍCITA até | CITACAO | §19 (F67C): "a legada EXPLICITA ate a F70": prazo explicito. |
| ADR-002-papeis-e-permissoes.md:560 | 12 empresaDaOperacao |  sessão** (o seletor) — cada `empresaDaOperacao()` desta emenda é ponto de injeção da F70, contado pela | CITACAO | §19.5 "o que nao foi criado": "ponto de injecao da F70, contado pela catraca": item adiado com destino F70. |
| ADR-002-papeis-e-permissoes.md:574 | 11 wap_view / client administrativo / service_role do visualizador |  (`/relatorios/**`, o cookie `wap_view`) era a "outra porta" do §13: quem entra por senha não tem | CITACAO | §20 (F68, datado): "o cookie wap_view ERA a outra porta": passado. |
| ADR-002-papeis-e-permissoes.md:576 | 7 scrypt | senha era uma só para a WAP (`scrypt` conferido no app, o app lendo o | CITACAO | §20: "Ate a F67C ... scrypt conferido no app": passado delimitado. |
| ADR-002-papeis-e-permissoes.md:587 | 11 wap_view / client administrativo / service_role do visualizador |  nunca cria client administrativo nem de sessão no visualizador. | DESCARTADO | DESCARTADO (forma vigente): afirma que o app NAO cria client administrativo no visualizador — e a verdade pos-F68. |
| ADR-002-papeis-e-permissoes.md:621 | 7 scrypt | icha e dependeria das senhas `scrypt` que a fase aposenta. A reversão é o revert do PR de código e o | CITACAO | §20.4 alternativa descartada: "senhas scrypt que a fase aposenta". |
| ADR-002-papeis-e-permissoes.md:637 | 7 scrypt | s deny-all). (d) As 5 senhas `scrypt` de hoje deixam de abrir: o Johnny cria as novas | CITACAO | §20.5 consequencia: "As 5 senhas scrypt de hoje deixam de abrir": transicao da F68 (19/11). |
| ADR-002-papeis-e-permissoes.md:643 | 12 empresaDaOperacao | presa na gestão** — F69/F70 (`empresaDaOperacao()` segue como ponto de | CITACAO | §20.6 "o que nao foi criado": "F69/F70 (empresaDaOperacao() segue como ponto de injecao)": item adiado com destino. |
| ADR-002-papeis-e-permissoes.md:701 | 11 wap_view / client administrativo / service_role do visualizador | enha_tentativas`) e o cookie `wap_view` | CITACAO | §21 (F68B): "O cookie wap_view saem (0217 e o app)": contracao descrita como acao da fase. |
| ADR-002-papeis-e-permissoes.md:740 | 11 wap_view / client administrativo / service_role do visualizador | o contador antigo e o cookie `wap_view` | CITACAO | §21.5: "o contador antigo e o cookie wap_view morrem": consequencia da fase, passado/futuro da fase. |
| ADR-002-papeis-e-permissoes.md:828 | 12 empresaDaOperacao |  Inalcançável enquanto `empresaDaOperacao()` for sempre a WAP. **Destino: F70.** | CITACAO | §22.6: "Inalcancavel enquanto empresaDaOperacao() for sempre a WAP. Destino: F70.": item adiado com destino. |
| ADR-002-papeis-e-permissoes.md:990 | 12 empresaDaOperacao | ó conhecia a empresa legada (`empresaDaOperacao()`, a WAP explícita). | CITACAO | §24.1 (F70): "o TS so conhecia a empresa legada (empresaDaOperacao())": imperfeito, descreve o problema que a F70 resolveu. |
| ADR-002-papeis-e-permissoes.md:1004 | 10 contexto_da_sessao | esa é o banco** (R-ACC-189). `contexto_da_sessao(p_empresa)` devolve uma linha por empresa que a sessão | DESCRICAO | §24.2 no presente: "contexto_da_sessao(p_empresa) devolve uma linha por empresa". A funcao foi substituida por contexto_com_marca (0238) e dropada (0241). §25 (linha 1106) ainda diz que a contracao e "planejada". |
| ADR-002-papeis-e-permissoes.md:1039 | 10 contexto_da_sessao | - `0231` `contexto_da_sessao` (`stable`, `security definer`, `search_path = ''`; `revoke` de `public`, `anon`, `authenticated` e | AMBIGUA | §24.3 lista "0231 contexto_da_sessao (stable, security definer ...)". Pergunta: a lista "Como funciona por baixo" e lida como indice historico de migrations (CITACAO) ou como inventario vigente (DESCRICAO)? A funcao foi dropada na 0241. |
| ADR-002-papeis-e-permissoes.md:1093 | 10 contexto_da_sessao |  `contexto_da_sessao` e devolve a marca e a régua de CADA empresa alcançável. Nenhuma guarda, policy ou função de acesso as lê. | CITACAO | §25 (F70B, datado): compara a funcao nova com "a mesma escolha da contexto_da_sessao"; a linha 1106 da mesma secao diz que a antiga sai numa contracao propria. Ressalva: a 0241 ja foi aplicada e o texto ainda diz "planejada". |
| DIVIDA-TECNICA.md:696 | 3 using (true) | dada anterior ("12 políticas `using/check (true)`; todo operador escreve tudo; a defesa mora no trigger e no render") **não descreve mais o sistema**. As polici | CITACAO | Aspas: cita o item antigo ("12 politicas using/check (true)...") e diz na mesma frase que ele "nao descreve mais o sistema". |
| DIVIDA-TECNICA.md:696 | 5 dev ⊃ admin / quatro cargos | nas policies, com hierarquia `dev ⊃ admin ⊃ operador ⊃ consulta` e escrita por filial. A regra migrou para o Postgres — que era exatamente a recomendação. | DESCRICAO | "o que vale hoje sao 199 referencias ... com hierarquia dev ⊃ admin ⊃ operador ⊃ consulta": presente com "hoje"; superado pela F62/F67/F69B (cargo por empresa, 3 cargos; dev = plataforma). |
| DIVIDA-TECNICA.md:696 | 6 e_dev() | ver_filial()`, `e_admin()` e `e_dev()` nas policies, com hierarquia `dev ⊃ admin ⊃ operador ⊃ consulta` e escrita por filial. A regra migrou para o Postgres — q | DESCRICAO | "199 referencias a pode_escrever(), pode_escrever_filial(), e_admin() e e_dev() nas policies": e_dev() foi dropada na 0193 (F67). Secao pertence a reauditoria de 12/08 mas sem marca "estado de 12/08" no trecho. |
| DIVIDA-TECNICA.md:698 | 3 using (true) | Restam **34** `using (true)` vivos, e a leitura deles é outra: são o **piso de leitura declarado** (`0063`, `0050`, `0043`) — "todo logado ativo lê tudo", decis | DESCRICAO | "Restam 34 using (true) vivos ... piso de leitura declarado": numero e descricao do piso mudaram com a F66 (termo de empresa em AND, 51 policies). |
| DIVIDA-TECNICA.md:698 | 4 le tudo / todo logado ativo / leitura ampla | * (`0063`, `0050`, `0043`) — "todo logado ativo lê tudo", decisão registrada no `CLAUDE.md`, não descuido. As sessões de visualização por senha seguem em `creat | DESCRICAO | "todo logado ativo le tudo, decisao registrada no CLAUDE.md": hoje cada membro le a SUA empresa (F66-F70); o CLAUDE.md do projeto ainda traz a frase na secao de acesso (a revisar na F71). |
| DIVIDA-TECNICA.md:698 | 11 wap_view / client administrativo / service_role do visualizador | alização por senha seguem em `createAdminClient()` (service role), também por design documentado. **Rebaixo o item de 🟡 estratégico para observação**, e o que  | DESCRICAO | "As sessoes de visualizacao por senha seguem em createAdminClient() (service role), tambem por design": removido na F68. |
| BACKLOG-UX.md:5 | 1 nivel unico | a mexe no modelo de acesso de nível único e nenhuma reabre decisões registradas (modo *Atualizar* do import, roles, upload de PDF assinado) — o **dark mode** er | CITACAO | Nota "Estado (23/07/2026)": data explicita; fala do modelo de acesso daquela data. |
| BACKLOG-UX.md:96 | 13 5 filiais | **I4 · Saldos das 5 filiais lado a lado — M** | AMBIGUA | I4 "Saldos das 5 filiais lado a lado" (analise de 22/07). Pergunta: o item continua aberto? Se sim, o numero fixo vira falso quando a empresa tiver outro numero de filiais (as linhas 97 repetem "5 colunas"/"5 vezes"). |
| BACKLOG-UX.md:168 | 1 nivel unico | linha a linha); roles/papéis (nível único é decisão de spec); ~~toggle de dark mode (tema claro por design)~~ — **revogado em 24/07/2026 pela F19-UX**: o tema e | DESCRICAO | Secao de exclusoes no presente: "roles/papeis (nivel unico e decisao de spec)"; a spec §3 foi reescrita na F21 e ha 3 cargos por empresa. |
| BACKLOG-UX.md:168 | 2 sem papeis | é no sistema, linha a linha); roles/papéis (nível único é decisão de spec); ~~toggle de dark mode (tema claro por design)~~ — **revogado em 24/07/2026 pela F19- | DESCRICAO | Mesma linha: "roles/papeis" listado como fora do escopo; papeis existem desde a F21. |

## Contagem por arquivo x frase (DESCRICAO / CITACAO / AMBIGUA)
| arquivo | frase | DESCRICAO | CITACAO | AMBIGUA |
|---|---|---|---|---|
| ADR-001-rls-por-filial.md | 1 nivel unico | 3 | 1 | 0 |
| ADR-001-rls-por-filial.md | 11 wap_view / client administrativo / service_role do visualizador | 7 | 0 | 0 |
| ADR-001-rls-por-filial.md | 13 5 filiais | 2 | 0 | 0 |
| ADR-001-rls-por-filial.md | 2 sem papeis | 1 | 2 | 0 |
| ADR-001-rls-por-filial.md | 3 using (true) | 3 | 1 | 0 |
| ADR-001-rls-por-filial.md | 4 le tudo / todo logado ativo / leitura ampla | 3 | 0 | 0 |
| ADR-001-rls-por-filial.md | 9 dominios-email / dominios fixos de login | 1 | 1 | 0 |
| ADR-002-papeis-e-permissoes.md | 1 nivel unico | 1 | 0 | 0 |
| ADR-002-papeis-e-permissoes.md | 10 contexto_da_sessao | 1 | 1 | 1 |
| ADR-002-papeis-e-permissoes.md | 11 wap_view / client administrativo / service_role do visualizador | 2 | 3 | 0 |
| ADR-002-papeis-e-permissoes.md | 12 empresaDaOperacao | 0 | 7 | 0 |
| ADR-002-papeis-e-permissoes.md | 13 5 filiais | 1 | 0 | 0 |
| ADR-002-papeis-e-permissoes.md | 2 sem papeis | 0 | 2 | 0 |
| ADR-002-papeis-e-permissoes.md | 3 using (true) | 1 | 1 | 0 |
| ADR-002-papeis-e-permissoes.md | 4 le tudo / todo logado ativo / leitura ampla | 3 | 1 | 0 |
| ADR-002-papeis-e-permissoes.md | 5 dev ⊃ admin / quatro cargos | 3 | 2 | 0 |
| ADR-002-papeis-e-permissoes.md | 6 e_dev() | 3 | 6 | 0 |
| ADR-002-papeis-e-permissoes.md | 7 scrypt | 1 | 3 | 0 |
| ADR-002-papeis-e-permissoes.md | 9 dominios-email / dominios fixos de login | 2 | 0 | 0 |
| BACKLOG-UX.md | 1 nivel unico | 1 | 1 | 0 |
| BACKLOG-UX.md | 13 5 filiais | 0 | 0 | 1 |
| BACKLOG-UX.md | 2 sem papeis | 1 | 0 | 0 |
| DIVIDA-TECNICA.md | 11 wap_view / client administrativo / service_role do visualizador | 1 | 0 | 0 |
| DIVIDA-TECNICA.md | 3 using (true) | 1 | 1 | 0 |
| DIVIDA-TECNICA.md | 4 le tudo / todo logado ativo / leitura ampla | 1 | 0 | 0 |
| DIVIDA-TECNICA.md | 5 dev ⊃ admin / quatro cargos | 1 | 0 | 0 |
| DIVIDA-TECNICA.md | 6 e_dev() | 1 | 0 | 0 |

## Totais por frase
| frase | DESCRICAO | CITACAO | AMBIGUA | total |
|---|---|---|---|---|
| 1 nivel unico | 5 | 2 | 0 | 7 |
| 2 sem papeis | 2 | 4 | 0 | 6 |
| 3 using (true) | 5 | 3 | 0 | 8 |
| 4 le tudo / todo logado ativo / leitura ampla | 7 | 1 | 0 | 8 |
| 5 dev ⊃ admin / quatro cargos | 4 | 2 | 0 | 6 |
| 6 e_dev() | 4 | 6 | 0 | 10 |
| 7 scrypt | 1 | 3 | 0 | 4 |
| 8 nenhum codigo gerado | 0 | 0 | 0 | 0 |
| 9 dominios-email / dominios fixos de login | 3 | 1 | 0 | 4 |
| 10 contexto_da_sessao | 1 | 1 | 1 | 3 |
| 11 wap_view / client administrativo / service_role do visualizador | 10 | 3 | 0 | 13 |
| 12 empresaDaOperacao | 0 | 7 | 0 | 7 |
| 13 5 filiais | 3 | 0 | 1 | 4 |
| TOTAL | 45 | 33 | 2 | 80 |

## Totais por arquivo
| arquivo | DESCRICAO | CITACAO | AMBIGUA |
|---|---|---|---|
| ADR-001-rls-por-filial.md | 20 | 5 | 0 |
| ADR-002-papeis-e-permissoes.md | 18 | 26 | 1 |
| DIVIDA-TECNICA.md | 5 | 1 | 0 |
| BACKLOG-UX.md | 2 | 1 | 1 |
| ADR-003-metodo-de-migration.md | 0 | 0 | 0 |

## Linhas DESCRICAO
- ADR-001-rls-por-filial.md:1
- ADR-001-rls-por-filial.md:3
- ADR-001-rls-por-filial.md:10
- ADR-001-rls-por-filial.md:10
- ADR-001-rls-por-filial.md:10
- ADR-001-rls-por-filial.md:10
- ADR-001-rls-por-filial.md:10
- ADR-001-rls-por-filial.md:11
- ADR-001-rls-por-filial.md:13
- ADR-001-rls-por-filial.md:13
- ADR-001-rls-por-filial.md:20
- ADR-001-rls-por-filial.md:27
- ADR-001-rls-por-filial.md:27
- ADR-001-rls-por-filial.md:27
- ADR-001-rls-por-filial.md:29
- ADR-001-rls-por-filial.md:32
- ADR-001-rls-por-filial.md:34
- ADR-001-rls-por-filial.md:40
- ADR-001-rls-por-filial.md:41
- ADR-001-rls-por-filial.md:41
- ADR-002-papeis-e-permissoes.md:4
- ADR-002-papeis-e-permissoes.md:11
- ADR-002-papeis-e-permissoes.md:17
- ADR-002-papeis-e-permissoes.md:17
- ADR-002-papeis-e-permissoes.md:17
- ADR-002-papeis-e-permissoes.md:19
- ADR-002-papeis-e-permissoes.md:30
- ADR-002-papeis-e-permissoes.md:51
- ADR-002-papeis-e-permissoes.md:51
- ADR-002-papeis-e-permissoes.md:55
- ADR-002-papeis-e-permissoes.md:120
- ADR-002-papeis-e-permissoes.md:180
- ADR-002-papeis-e-permissoes.md:211
- ADR-002-papeis-e-permissoes.md:221
- ADR-002-papeis-e-permissoes.md:233
- ADR-002-papeis-e-permissoes.md:237
- ADR-002-papeis-e-permissoes.md:260
- ADR-002-papeis-e-permissoes.md:1004
- DIVIDA-TECNICA.md:696
- DIVIDA-TECNICA.md:696
- DIVIDA-TECNICA.md:698
- DIVIDA-TECNICA.md:698
- DIVIDA-TECNICA.md:698
- BACKLOG-UX.md:168
- BACKLOG-UX.md:168

Nota: ADR-001-rls-por-filial.md:53 (Emenda F66: "todo logado le todas as filiais da empresa dele") tambem casou a regex 4 mas ja esta na forma vigente (por empresa): DESCARTADO. Total de DESCARTADOS: 4 (ADR-002:467, 483, 587; ADR-001:53).
