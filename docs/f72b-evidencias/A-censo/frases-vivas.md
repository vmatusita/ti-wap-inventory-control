# Censo das frases vivas — as três funções do cargo sem empresa (F72B · A-censo)

Gerado em 10/12/2026, leitura do repositório (sem banco, sem `.env`). Este arquivo é o censo; não altera nenhum documento.

## Antes de tudo: o que a trava varre (`scripts/docs/docs-vivos.test.ts`)

**(a) Lista de documentos vivos.** O teste monta a lista em `vivos()` (L177–188) a partir de três fontes:

- **Tabela "Documentos vivos" de `docs/README.md`** (seção L49, tabela L53–63): lida por `linksDaSecao` (L140–152), que pega só links `](…\.md)`. Entram: `ESPECIFICACAO.md`, `PLANEJAMENTO.md`, `ARQUITETURA.md`, `ONBOARDING.md`, `RUNBOOK-BANCO.md`, `RUNBOOK-ALARME.md`, `INVENTARIO-CREDENCIAIS.md`, `MATRIZ-REGRAS.md`. A linha `prompts/` (docs/README.md:63) usa `[`prompts/`](prompts/)`, sem `.md`, então **não entra por essa regex**.
- **Tabela "Decisões de arquitetura"** (seção L65): só o **cabeçalho** de cada ADR, até o primeiro `## ` (função `cabecalho`, L155–158). Entram `ADR-001-rls-por-filial.md`, `ADR-002-papeis-e-permissoes.md`, `ADR-003-metodo-de-migration.md`.
- **Mais** `CLAUDE.md` da raiz e os `CLAUDE.md` aninhados lidos do disco por `claudeAninhados()` (`scripts/docs/aninhados.ts`): 15 arquivos (`scripts/db`, `scripts/import`, `scripts/termos`, `src/components/{ativos,layout,relatorios}`, `src/lib/{ajuda,auth,colaboradores,itens,pendencias,relatorios/montagem,termos,versoes}`, `supabase`).
- Os mínimos fixos estão em `VIVOS_MINIMOS` (L163–173), que inclui `docs/prompts/README.md` (L172), e em `ADRS_MINIMOS` (L175). Esse ponto tem pendência, abaixo.

Fora da lista: `docs/DECISOES.md` (ata, append-only, L215), `docs/README.md` e `docs/PLANO-MULTIEMPRESA.md`. Pela tarefa, os três primeiros mais ADR-002 corpo e PLANO entram **à parte** neste censo.

**(b) Como REVOGADAS e CITACOES são escritas e normalizadas.**

- `REVOGADAS` (L30–86): lista de objetos `{ frase, porque, revogadaPor }`. A frase já vem normalizada (o teste `L225` exige `normalizar(frase) === frase`), com pelo menos 10 caracteres de `porque`.
- `CITACOES` (L91–112): lista de `{ arquivo, frase, n, motivo }`. `n` é a contagem **exata** de ocorrências daquela frase naquele arquivo. Uma ocorrência a mais reprova, uma a menos reprova como entrada morta (L242–252).
- Normalização `normalizar` (L118–125): NFD, remove marcas (`\p{M}`), minúsculas, remove crase e asterisco, colapsa espaços e quebras. Assim, `**Todo logado ATIVO**` e uma frase partida em duas linhas casam.
- Contagem `contar` (L130–133): regex com fronteira de palavra, `(?<![\p{L}\p{N}_])frase(?![\p{L}\p{N}_])`. Por isso `e_admin` não casa dentro de `e_admin_na` nem de `empresas_de_admin`.
- Consequência: a trava conta **todas** as ocorrências de uma frase revogada, incluindo as neutras e negativas. Uma linha N também reprova se a frase entrar em REVOGADAS, a não ser que vire CITACOES com `n` exato.

**(c) Frases que já estão lá.**

- `REVOGADAS` tem 17 frases: `nivel unico`, `sem papeis`, `using (true)`, `todo logado ativo le tudo`, `todo logado le tudo`, `dev ⊃ admin`, `e_dev()`, `scrypt nativo`, `crypto.scrypt`, `nenhum codigo gerado`, `dominios-email.ts`, `5 filiais`, `cinco filiais`, `em and com o piso`, `em conjuncao com o piso`, `13 + 1`, `19 policies de select`. As quatro últimas do grupo F72 (`em and com o piso`, `em conjuncao com o piso`, `13 + 1`, `19 policies de select`) são as da revogação do piso de leitura.
- Nenhuma das três funções (`e_admin`, `pode_escrever`, `papel_atual`) está em REVOGADAS. Só `e_dev()` está, e ela já saiu na F67 (0193).
- `CITACOES` tem 20 entradas, com soma de `n` igual a 30. Entre elas, as da F72 são `em and com o piso` (MATRIZ-REGRAS, n=1), `em conjuncao com o piso` (MATRIZ-REGRAS, n=1; prompts/README, n=1).

## Método

1. `rg -n` (fronteira `\b(e_admin|pode_escrever|papel_atual)\b`) mais as frases `piso de cargo`, `pisos de cargo`, `24 pisos`, `cargo sem empresa`, `dentro das policies de escrita`, nos vivos e à parte. Para `e_admin`, `pode_escrever` e `papel_atual` a regra de borda descarta `e_admin_na`, `empresas_de_admin` e `pode_escrever_na` etc.
2. Cada linha lida no contexto (seção ou anexo, cabeçalho de emenda, data) e classificada uma vez. As contagens da tabela-resumo são **por linha**. Uma linha pode ter mais de uma ocorrência (as contagens de ocorrências estão na tabela de candidatas).
3. Classes:
   - **H**: descreve o estado de hoje (antes da F72B) como vigente, sem marcação de data. A F72B muda isso.
   - **X**: citação histórica datada (emenda, anexo, linha de fase concluída, corpo de ADR, nota datada). Fica.
   - **N**: neutra. Nome de fase ou ficha da F72B que fala do futuro, ou negação que continua verdadeira depois da F72B.
4. Corpo de ADR-002 (44 linhas): classificado X pela regra do próprio índice ("o corpo é o contexto da data", `docs/README.md` L67). Só o cabeçalho (linha 4, "Estado em 10/12/2026") é varrido pela trava.
5. Frase-candidata: a expressão curta que aparece no trecho e que poderia entrar em REVOGADAS. Nenhuma das candidatas é só H (ver a tabela de candidatas).

## Tabela-resumo por documento

Legenda: H = descreve hoje, muda na F72B · X = citação datada, fica · N = neutra ou ficha F72B.


| Ambiente | Documento | Linhas | H | X | N |
|---|---|---:|---:|---:|---:|
| varrido pela trava | `docs/ESPECIFICACAO.md` | 1 | 0 | 1 | 0 |
| varrido pela trava | `docs/ARQUITETURA.md` | 10 | 7 | 3 | 0 |
| varrido pela trava | `docs/RUNBOOK-BANCO.md` | 27 | 2 | 24 | 1 |
| varrido pela trava | `docs/MATRIZ-REGRAS.md` | 43 | 5 | 38 | 0 |
| varrido pela trava | `docs/prompts/README.md` | 5 | 0 | 5 | 0 |
| varrido pela trava | `docs/ADR-002-papeis-e-permissoes.md` | 1 | 0 | 1 | 0 |
| varrido pela trava | `src/lib/auth/CLAUDE.md` | 5 | 2 | 3 | 0 |
| varrido pela trava | `supabase/CLAUDE.md` | 5 | 5 | 0 | 0 |
| à parte | `docs/README.md` | 8 | 5 | 1 | 2 |
| à parte | `docs/PLANO-MULTIEMPRESA.md` | 40 | 0 | 30 | 10 |
| à parte | `docs/ADR-002-papeis-e-permissoes.md` | 44 | 0 | 44 | 0 |
| **Total varrido pela trava** | | **97** | **21** | **75** | **1** |
| **Total à parte** | | **92** | **5** | **75** | **12** |

## Tabela de candidatas (ocorrências normalizadas)

Contagem de ocorrências com a mesma `contar` da trava. "Trava" = documentos varridos (`vivos()`). "À parte" = `docs/README.md`, `docs/PLANO-MULTIEMPRESA.md` e o corpo de ADR-002.

| Frase candidata (normalizada) | Trava H | Trava X | Trava N | Em quais docs (trava) | À parte (H / X / N) |
|---|---:|---:|---:|---|---|
| `e_admin() e pode_escrever() dentro das policies de escrita` | 0 | 0 | 0 | nenhum | 0 / 0 / 1 (PLANO:2621) |
| `piso de cargo` | 0 | 0 | 0 | nenhum (só "pisos de cargo", plural) | 0 / 0 / 0 |
| `papel_atual() continua como função do app` | 0 | 0 | 0 | nenhum | 0 / 0 / 0 |
| `os 24 pisos de cargo` | 0 | 2 | 0 | MATRIZ-REGRAS:1921 (X); prompts/README:102 (X) | 1 / 2 / 3 (README:307 H; ADR-002 corpo:1273 X, PLANO:2708 X; README:196 N, PLANO:2621 N, PLANO:2639 N) |
| `pisos de cargo` | 3 | 4 | 0 | H: ARQUITETURA:121, auth/CLAUDE:136, supabase/CLAUDE:25. X: MATRIZ-REGRAS:1921 e :1925, prompts/README:102, RUNBOOK-BANCO:3216 | 1 / 3 / 5 |
| `24 pisos` | 3 | 2 | 0 | H: ARQUITETURA:121, auth/CLAUDE:136, supabase/CLAUDE:25. X: MATRIZ-REGRAS:1921, prompts/README:102 | 1 / 3 / 3 |

Formas com parênteses (contagem de ocorrências, para dimensionar o que a F72B mexe). "Trava H/X/N" e "À parte H/X/N" seguem a mesma convenção.

| Termo (com parênteses) | Trava H | Trava X | Trava N | À parte H / X / N | ADR-002 corpo (X) |
|---|---:|---:|---:|---|---:|
| `e_admin()` | 12 | 25 | 0 | 1 / 9 / 9 | 25 |
| `pode_escrever()` | 6 | 10 | 0 | 1 / 4 / 9 | 12 |
| `papel_atual()` | 5 | 61 | 1 | 3 / 22 / 4 | 17 |
| `cargo sem empresa` | 0 | 1 (MATRIZ-REGRAS:1383) | 0 | 0 / 0 / 0 | 0 |

**Leitura das candidatas.**

- Nenhuma candidata aparece só em descrição de hoje. As que mais se aproximam são `pisos de cargo` e `24 pisos` (H3 contra X4 e X2 na trava).
- `os 24 pisos de cargo` não tem nenhum H na trava. Como REVOGADAS, pegaria só duas citações, que precisariam de CITACOES (MATRIZ-REGRAS n=1 em 1921; prompts/README n=1 em 102).
- `piso de cargo` e `papel_atual() continua como função do app` têm zero ocorrências. Entrar em REVOGADAS não pegaria nada.
- Se a F72B quiser que a trava reprove as descrições de hoje, a frase de melhor encaixe é `pisos de cargo`. Ela exige: reescrever as 3 linhas H antes da F72B (ARQUITETURA:121, auth/CLAUDE:136, supabase/CLAUDE:25), e colocar em CITACOES as 4 X com `n` exato: MATRIZ-REGRAS n=2 (1921, 1925), prompts/README n=1 (102), RUNBOOK-BANCO n=1 (3216). `24 pisos` exige o mesmo H, e X de MATRIZ-REGRAS n=1 e prompts/README n=1.
- `e_admin()`, `pode_escrever()` e `papel_atual()` como REVOGADAS exigiriam dezenas de CITACOES (trava X 25, 10 e 61) e reescrever 12, 6 e 5 descrições de hoje. Quem faz isso é a F72B, não este censo.

## Tabela detalhada (cada ocorrência, por linha)

Trecho: a linha do documento a partir de uma ocorrência, espaços colapsados, até 120 caracteres. Classe: H, X ou N. Frase-candidata: as formas de `pisos de cargo`, `24 pisos`, `e_admin()`, `pode_escrever()` e `papel_atual()` presentes na linha. Ordem: varridos pela trava, depois à parte.

| Documento:linha | Trecho (≤120 car.) | Classe | Frase-candidata |
|---|---|---|---|
| `docs/ESPECIFICACAO.md:277` | … acervo). A policy de **INSERT** passou de `e_admin()` para **`pode_escrever()`** — o operador cadastra o acessório inl | X | "e_admin()", "pode_escrever()" |
| `docs/ARQUITETURA.md:59` | (`papel_atual()`) é só o PISO de policy, pareado com o recorte do mesmo cargo. As subseções abaixo foram atualizadas.)* | X | "papel_atual()" |
| `docs/ARQUITETURA.md:82` | …ecidem só pelo recorte da empresa; o termo `papel_atual() is not null` saiu delas, e nenhuma policy de `public` ou de ` | X | "papel_atual()" |
| `docs/ARQUITETURA.md:92` | `papel_atual() is not null` saiu delas e é história — vigorou da `0070` (F21) à F72. Nada se perdeu, porque o recorte já | X | "papel_atual()" |
| `docs/ARQUITETURA.md:103` | em que o operador **insere** (policy por `pode_escrever()`, guarda `exigirPapel(…, | H | "pode_escrever()" |
| `docs/ARQUITETURA.md:105` | …dele. Editar, desativar e apagar continuam `e_admin()` nos | H | "e_admin()" |
| `docs/ARQUITETURA.md:106` | …erado com `tipos_item` (`0114`), que segue `e_admin()` no INSERT: tipo é | H | "e_admin()" |
| `docs/ARQUITETURA.md:119` | - `papel_atual()` (`0061`/`0062`; a ponte da `0158`; foi o PISO de policy desde a F67, `0188`, até a F72) — o cargo MAIS | H | "papel_atual()" |
| `docs/ARQUITETURA.md:121` | `storage`): ele só vive dentro de `e_admin()` e `pode_escrever()`, nos 24 pisos de CARGO das policies de escrita e de | H | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/ARQUITETURA.md:125` | - `e_admin()` (`0072`) — o piso de **nível administrador** (`admin` OU `dev`, pelo cargo mais forte); as policies de | H | "e_admin()" |
| `docs/ARQUITETURA.md:128` | - `pode_escrever()` (`0072`) — o piso de escrita, pareado com `empresas_de_escrita()`. | H | "pode_escrever()" |
| `docs/RUNBOOK-BANCO.md:92` | `e_admin()`, são o piso, só pareadas numa policy; a do dev sem empresa saiu na contração da | H | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:112` | se quem chama tem patente. `e_admin()` responde "você é administrador?"; ela **não** responde | H | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:129` | `papel_atual() is not null`. Isso era "todo logado ativo lê todo termo", intencional até a F67 | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:131` | …papel_na_empresa(t.empresa_id)` — não cita `papel_atual()` —, e um nome | N | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:332` | funções sem copiar antes faz `papel_atual()` voltar a ler a coluna congelada — e **um desligado volta a entrar**, em | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:359` | …liais` com a PK `(usuario_id, filial_id)`; `papel_atual()` lendo | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:931` | (`papel_atual`/`e_admin`/`pode_escrever_filial`); `0063` a troca das policies de escrita + | X | — |
| `docs/RUNBOOK-BANCO.md:1035` | …inguir. Corrigido para `with check ((select e_admin()))` — a RPC não é afetada. | X | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:1169` | **⚠ `e_admin()` é a PRIMEIRA condição de `pode_escrever_termo`, FORA do `and`.** A primeira | X | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:1170` | …sce(array_length(p_ativo_ids,1),0) > 0 and (e_admin() or not | X | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:1201` | `alter policy` de volta a `(select public.papel_atual()) in ('admin','operador')` (as 3 de storage | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1219` | …** Um predicado só — `using ((select public.papel_atual()) is not null)` — nas **13** | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1222` | …em`) **+ 1** no SELECT do bucket `termos`. `papel_atual()` é NULL | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1228` | …logs`/`eventos_admin` (SELECT já é `(select e_admin())`), | X | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:1230` | policies já são `e_admin()`, `0066`). O `(select …)` é obrigatório e não estético: sem argumento de | X | "e_admin()" |
| `docs/RUNBOOK-BANCO.md:1240` | SELECT de `profiles` passa a chamar `papel_atual()`, que LÊ `profiles`. Não recursa porque | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1241` | `papel_atual()` tem `prosecdef = true` com `proowner = postgres` (o `prosecdef` também impede o | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1260` | …ts da `0061` (`'operador'`, `true`), então `papel_atual()` já é | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1811` | using ((select public.papel_atual()) is not null | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1815` | …A receita acima é a da F66, datada: o piso `papel_atual() is not null` | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:1817` | …olicy de `public` ou de `storage` que cite `papel_atual`. A receita segue valendo no | X | — |
| `docs/RUNBOOK-BANCO.md:2570` | `papel_atual = dev`, `e_plataforma = true` e a classe `T` em toda tabela. O banco recusa o alvo errado (`v_alvo` ensaio  | X | — |
| `docs/RUNBOOK-BANCO.md:2638` | …dmins`). Sem ele, o ramo da plataforma e o `papel_atual` não são inertes. Não vale: bloqueio. | X | — |
| `docs/RUNBOOK-BANCO.md:3116` | …policies de leitura o termo `(select public.papel_atual()) is not null` e deixa o recorte | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:3211` | …o recorte da classe dela (a 16a); não cite `papel_atual()` (a 6a reprova) e não use o predicado | X | "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:3216` | - Que `papel_atual()` saiu do banco: ele vive em 24 policies, dentro de `e_admin()` e `pode_escrever()` (os pisos de CAR | X | "pisos de cargo", "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/RUNBOOK-BANCO.md:3218` | …licies de `storage.objects` já não citavam `papel_atual()` desde a F67B. | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:172` | …operador CRIA item de catálogo (INSERT por `pode_escrever()`), mas NÃO edita nem desativa (UPDATE/DELETE seguem `e_admi | H | "e_admin()", "pode_escrever()" |
| `docs/MATRIZ-REGRAS.md:209` | … RPC apagar_ativos_conflito_filiais (guarda e_admin interna, lock do GRUPO inteiro antes de revalidar, trilha na mesma  | H | — |
| `docs/MATRIZ-REGRAS.md:278` | … da policy 'pendencias_item admin reabre' (`e_admin()`); hoje as duas levam também o recorte da empresa e da filial (01 | H | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:286` | …vo` estão congelados (R-ACC-77, R-ACC-78). `papel_atual()` é NULL também sem membership ativa na empresa legada. O rest | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:305` | …dmin-only** desde a `0066` (4 policies com `e_admin()`); no bucket `termos`, as **3 policies de ESCRITA** exigem, desde | H | "e_admin()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:307` | … continuar podendo APAGAR linha legada — e `e_admin()` é a **PRIMEIRA** condição de `pode_escrever_termo`, FORA do `and | H | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:308` | … do bucket `termos` exigiam `(select public.papel_atual()) is not null`, que é NULL sem sessão, sem linha em `profiles` | X | "e_admin()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:309` | … é lido na hora, toda vez, e ele reconfere `papel_atual()` por dentro (`0062`) — então sessão, cargo e `ativo` seguem v | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:311` | … de objetos** de A6 não inclui os da F21 — `papel_atual`/`e_admin`/`pode_escrever_filial` (`0062`), `estorno_item_coere | X | — |
| `docs/MATRIZ-REGRAS.md:464` | …:** a policy de SELECT de `profiles` chama `papel_atual()`, que LÊ `profiles`; o ciclo só não fecha porque a função é ` | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:467` | …ma policy de `public` ou de `storage` cita `papel_atual()` — as 19 policies de leitura congeladas (`k_leitura_recorte`) | X | "e_admin()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:468` | …r ao menos uma função do modelo de acesso (`papel_atual`, `e_admin`, `e_dev`, `pode_escrever`, `pode_escrever_filial`,  | X | — |
| `docs/MATRIZ-REGRAS.md:480` | …am, na data desta emenda (07/09/2026), por `papel_atual() is not null` (R-ACC-32) — o piso de leitura, que todo logado  | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:493` | …LECT seguiam, na data desta emenda, o piso `papel_atual() is not null` por desenho (desde a F72 seguem só o recorte da  | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:505` | … a `0066`, e a `0070` §B já a apertara com `papel_atual() is not null` — conferido em produção. A `0129` portanto ENCAP | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:531` | …exatamente a sequência da `0094`. A guarda `e_admin()` com `errcode = '42501'` continua sendo a primeira coisa depois d | X | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:542` | …ÇÃO com a de cargo, nunca no lugar dela.** `e_admin()` responde "você tem patente?"; `pode_escrever_filial(v_filial)` r | X | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:661` | …da por linha do mesmo jeito: `using (public.e_admin())`, e `empresa_id = any (public.empresas_do_membro())` sem o `arra | X | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:719` | …ra (o recorte sozinho, desde a F72 — o piso papel_atual() is not null saiu das 19) | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:763` | > F62 muda o que `papel_atual()` lê. A linha de base da F66 é o INSTRUMENTO (`scripts/perf/medir-rls.mjs` + | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1020` | policies de SELECT** com o piso `papel_atual() is not null`. A ficha F62 do plano dizia "54 policies"; os números | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1029` | \| R-ACC-79 \| **A PONTE: `papel_atual()` continua SEM parâmetro e responde pela membership na empresa legada** — `membros | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1047` | …a** precisou mudar, porque a ponte manteve `papel_atual()` sem parâmetro. Das | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1048` | cinco funções que ela nomeia, três (`e_admin`, `e_dev`, `pode_escrever`) só derivam de `papel_atual()` e não foram | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1268` | …oje, na precedência de `k_recorte_classe`: `e_admin` → `empresas_de_admin`; `pode_escrever_termo`, `pode_escrever` e a  | X | — |
| `docs/MATRIZ-REGRAS.md:1274` | …) ∈ unidades_de_escrita()` em toda filial, `pode_escrever()` × `empresas_de_escrita()`, `e_admin()` × `empresas_de_admi | X | "e_admin()", "pode_escrever()" |
| `docs/MATRIZ-REGRAS.md:1299` | > **Que a escrita seja por empresa**: `e_admin()`, `pode_escrever()` e a ponte `papel_atual()` continuam globais (o | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1383` | \| R-ACC-125 \| **O cargo SEM empresa é só PISO de policy, e só PAREADO.** `papel_atual()` = o cargo mais forte entre as m | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1636` | … policies, sem mudar o texto de nenhuma.** `papel_atual()` devolve `'dev'` para a plataforma ANTES de olhar a membershi | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1649` | - **R-ACC-79 (`papel_atual()` responde pela membership na empresa legada)** — já superada pela F67 (o cargo mais forte e | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1869` | …vo e dos cadastros, o termo `(select public.papel_atual()) is not null` — o piso que a | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1893` | …public.empresas_do_membro()))`, sem o piso `papel_atual() is not null`.** As 19: `unidades_apelidos`, `import_termos_es | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1894` | …elect empresas_do_membro()))` verdadeiro ⇒ `papel_atual() is not null`: os dois corpos filtram igual — membership ativa | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1895` | …ma policy de `public` ou de `storage` cita `papel_atual()`, e as 19 são EXATAMENTE o recorte.** A asserção 6a de `catal | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1898` | … FORA da RLS por desenho, e é isso que faz `papel_atual()`, `empresas_do_membro()` e `e_plataforma()` lerem `membros` e | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1904` | `papel_atual() is not null`. Foram reescritas no lugar para o estado de hoje (o recorte sozinho, R-ACC-223; o catálogo i | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1920` | - **O comentário de `papel_atual()`** — fica como está: "só vale pareado numa policy com o termo de empresa" continua ve | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1921` | para os 24 pisos de CARGO em que a função vive (dentro de `e_admin()` e de `pode_escrever()`), e o app a chama só para m | X | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/MATRIZ-REGRAS.md:1924` | …o que a emenda F72 NÃO afirma.** (1) **Que `papel_atual()` saiu do banco:** ele vive em 24 policies, dentro de | X | "papel_atual()" |
| `docs/MATRIZ-REGRAS.md:1925` | > `e_admin()` (20) e de `pode_escrever()` (4) — dois SELECT, dez INSERT, sete UPDATE e cinco DELETE —; revogar esses pis | X | "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/MATRIZ-REGRAS.md:1926` | …var é `empresa_id ∈ empresas_de_admin()` ⇒ `e_admin()` e | X | "e_admin()" |
| `docs/MATRIZ-REGRAS.md:1927` | > `empresa_id ∈ empresas_de_escrita()` ⇒ `pode_escrever()`). (2) **Que o app mude:** o código de `src/` não é tocado, só | X | "pode_escrever()" |
| `docs/MATRIZ-REGRAS.md:1928` | …licies do `storage.objects` já não citavam `papel_atual()` desde a F67B. (4) | X | "papel_atual()" |
| `docs/prompts/README.md:60` | …l_usuario`, `operador_filiais`, as funções `papel_atual`/`e_admin`/`pode_escrever_filial`, a troca de **todas** as poli | X | "e_admin()" |
| `docs/prompts/README.md:62` | … a maior parte **sem policy nova**, porque `e_admin()` passou a significar "nível **administrador**" (`admin` ou `dev`) | X | "e_admin()", "pode_escrever()" |
| `docs/prompts/README.md:74` | …ms), 4 índices de FK em `movimentacoes`, e `e_admin()` dentro de `(select …)` numa policy (custo 164,50→89,76) —, aplic | X | "e_admin()" |
| `docs/prompts/README.md:91` | … empresa da filial antes do cargo), o piso `papel_atual()` pelo cargo mais forte e só pareado, os consumidores sem par  | X | "papel_atual()" |
| `docs/prompts/README.md:102` | …blic.empresas_do_membro()))`), sem o termo `papel_atual()`, em cinco lotes de `alter policy` (migrations ADITIVAS `0249 | X | "os 24 pisos" / "pisos de cargo", "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:4` | … a leitura é o recorte sozinho, sem o piso `papel_atual()` (§27), a plataforma fica fora de `membros` (§23), e o admin  | X | "papel_atual()" |
| `src/lib/auth/CLAUDE.md:135` | … devolve o cargo e a empresa da escolhida; `papel_atual()` (o cargo mais forte entre as memberships) não está em policy | H | "papel_atual()" |
| `src/lib/auth/CLAUDE.md:136` | …_do_membro()` —; só vive pareado dentro de `e_admin()`/`pode_escrever()`, nos 24 pisos de cargo | H | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `src/lib/auth/CLAUDE.md:160` | `0041` (domínios) · `0061`/`0062` (papéis, `papel_atual`/`pode_escrever_filial`) · `0070` | X | — |
| `src/lib/auth/CLAUDE.md:161` | (piso de leitura por `ativo`) · `0072` (`e_admin`/`e_dev`/`pode_escrever`, dev tratado como | X | — |
| `src/lib/auth/CLAUDE.md:170` | …ção do banco) · `0249`–`0253` (F72: o piso `papel_atual() is not null` sai das 19 policies de leitura, que ficam só com | X | "papel_atual()" |
| `supabase/CLAUDE.md:22` | … as derivadas, `pode_escrever_unidade`); o `papel_atual()` | H | "papel_atual()" |
| `supabase/CLAUDE.md:24` | …torage` que o cite). Ele só vive dentro de `e_admin()` e | H | "e_admin()" |
| `supabase/CLAUDE.md:25` | `pode_escrever()`, nos 24 pisos de CARGO das policies de escrita e de `/admin`, e ali só vale pareado com o recorte do m | H | "os 24 pisos" / "pisos de cargo", "pode_escrever()" |
| `supabase/CLAUDE.md:153` | - **O ramo da plataforma.** `papel_atual()`, `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()`, `un | H | "e_admin()", "papel_atual()" |
| `supabase/CLAUDE.md:154` | …presas, todas as filiais, todos os perfis; `papel_atual` dá | H | — |
| `docs/README.md:196` | …(`A-censo/`: as travas, as frases vivas, os 24 pisos de cargo, a janela), as travas vermelhas (`B-travas/`), a mesa, o  | N | "os 24 pisos" / "pisos de cargo" |
| `docs/README.md:243` | \| mexer em `papel_atual()` ou numa função de autorização \| [`ADR-002`](ADR-002-papeis-e-permissoes.md) §15.3 \| `supabase | H | "papel_atual()" |
| `docs/README.md:306` | `papel_atual()` (a 6a e a 6a-quater de `catalogo_policies.sql` recusam a volta dele); a escrita e o cargo seguem com o t | H | "papel_atual()" |
| `docs/README.md:307` | de cargo (`e_admin()`, `pode_escrever()`) em AND com o conjunto do mesmo cargo — os 24 pisos de cargo são a ficha F72B.  | H | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/README.md:342` | `papel_atual()` (o cargo mais forte) só vale pareado numa policy; toda RPC destrutiva, de conta, a mesa e o import receb | H | "papel_atual()" |
| `docs/README.md:431` | \| recriar `papel_atual`, uma função de conjunto ou `perfis_de_colegas` \| `supabase/CLAUDE.md` ("A plataforma fora de `me | H | — |
| `docs/README.md:509` | …decidem só pelo recorte da empresa; o piso `papel_atual() is not null` saiu delas (as migrations `0249`–`0253`, só `alt | X | "os 24 pisos" / "pisos de cargo", "papel_atual()" |
| `docs/README.md:513` | …ITETURA.md): só o recorte da classe, nunca `papel_atual()` \| `supabase/tests/catalogo_policies.sql` (6a, 6a-quater, 16a | N | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:33` | … não tem nome porque hoje ele é universal (`papel_atual() is not null`: todo logado ativo lê tudo). É exatamente esse q | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:206` | …e SELECT; nenhuma é `using (true)`; o piso `papel_atual() is not null` está exatamente onde deve estar hoje (comparação | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:211` | …da leitura para todo mundo ao mesmo tempo (`papel_atual()` lê `profiles`, a policy de `profiles` chama `papel_atual()`, | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:401` | …be service role naquele módulo, e a policy `e_admin()` do bucket basta. Mais evento `import_falhou` em `eventos_admin`. | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:429` | …a de dado, segura para log e smoke. Guarda `e_admin()` (não `e_dev()`), para a conta do smoke alcançar. Hoje o único de | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:711` | …ão é representável**, e migrar depois toca `papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_f | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:723` | - **`papel_atual()` continua existindo e continua sem parâmetro**, mas passa a ler de `membros`. Com uma empresa só e um | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:731` | …olve `[wap]` para todo perfil de produção; `papel_atual()` devolve para cada perfil de produção **exatamente** o que de | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:739` | **Reversão.** `create or replace` de `papel_atual()` lendo `profiles` de volta, `drop table membros cascade`, `drop tabl | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:745` | … 54, e **nenhuma** mudou — a ponte manteve `papel_atual()` sem parâmetro; das cinco funções que a | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:746` | ficha nomeia, três só derivam de `papel_atual()` e não foram reescritas — quem lê o cargo são **nove funções SQL**, as | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:820` | …quem cria a filial) e, com ele, a ponte de `papel_atual()` e `EMPRESA_LEGADA_ID` no app.)* | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:949` | …ackups jsonb do acervo apagado, é lida por `e_admin()` sem escopo, é insert-only sem policy de escrita (não existe cami | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:1104` | …a `where f.ativo`. A ficha original dizia "`papel_atual()` ganha `p_empresa`" — | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:1106` | - **O piso** (`0188`): `papel_atual()` sem argumento passa a "o cargo MAIS FORTE entre as memberships ativas" e só exist | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:1673` | `membros` — `e_plataforma()`, `papel_atual()`, as funções de conjunto que 55 policies usam, `existe_outro_admin_ativo` e | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:1845` | - **O ramo da plataforma** (`0225`). `papel_atual()` devolve `'dev'` para a plataforma ANTES de olhar a membership; | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:1914` | predicados); `e_admin()` decide 20 policies, não 24; os termos têm duas colunas de autoria; a persona dev do seed é `see | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:1971` | - **O que a plataforma vê.** `papel_atual()`, `perfis_de_colegas()` e as quatro funções de conjunto de que 55 policies | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2389` | `e_admin()` em conjunção (a doutrina da F66). (5) **A view `v_estoque_atual` agrupa por slug de filial sem `empresa_id`: | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:2506` | … a empresa da filial antes do cargo); (3) "`e_admin()` = admin OU dev; `e_dev()` = só dev; | X | "e_admin()" |
| `docs/PLANO-MULTIEMPRESA.md:2507` | `pode_escrever()` = escreve algo no acervo" — `e_dev()` não existe mais; `e_admin()`/`pode_escrever()` são o PISO (o car | X | "e_admin()", "pode_escrever()" |
| `docs/PLANO-MULTIEMPRESA.md:2603` | **Objetivo.** Remover o piso `(select public.papel_atual()) is not null` das **19 policies de SELECT** que o carregam, d | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2605` | …a das 8 policies de `storage.objects` cita `papel_atual`): a "1 em `storage.objects`" da ficha original não existe mais | X | — |
| `docs/PLANO-MULTIEMPRESA.md:2607` | …strutural (PLAN-F72 §3, MATRIZ R-ACC-224): `papel_atual()` e `empresas_do_membro()` aplicam o MESMO filtro (membership  | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2612` | …olicy de `public` ou de `storage` que cite `papel_atual`; a 6a-quater exige das 19 o `qual` IGUAL ao recorte; a 16a rec | X | — |
| `docs/PLANO-MULTIEMPRESA.md:2621` | **Não entra.** Os 24 pisos de CARGO (`e_admin()` e `pode_escrever()` dentro das policies de escrita e de `/admin`) — só  | N | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/PLANO-MULTIEMPRESA.md:2625` | …ma policy de `public` ou de `storage` cita `papel_atual`, conferido pelo catálogo e não por grep, e as 19 são exatament | X | — |
| `docs/PLANO-MULTIEMPRESA.md:2637` | ### F72B — Os pisos de cargo (proposta; só o censo e a pergunta — não é ordem) | N | "pisos de cargo" |
| `docs/PLANO-MULTIEMPRESA.md:2639` | **Objetivo.** Decidir se os **24 pisos de CARGO** que a F72 não tocou saem das policies: `e_admin()` ou `pode_escrever() | N | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/PLANO-MULTIEMPRESA.md:2641` | …5 DELETE**. Por cargo no corpo: **20** por `e_admin()` e **4** por `pode_escrever()` (`anotacoes / operador anota`, `co | N | "e_admin()", "pode_escrever()" |
| `docs/PLANO-MULTIEMPRESA.md:2643` | …rita: `empresa_id ∈ empresas_de_admin()` ⇒ `e_admin()`, e `empresa_id ∈ empresas_de_escrita()` ⇒ `pode_escrever()`. Os  | N | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2645` | … `true`; o catálogo com a 6a já reprovando `papel_atual` em policy de leitura (a F72B a estende às de escrita, ou a 6a  | N | — |
| `docs/PLANO-MULTIEMPRESA.md:2649` | 1. **Apagar `e_admin()` e `pode_escrever()`, ou só deixar de usá-las em policy?** Depois da F72B, nenhuma função nem pol | N | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2650` | 2. **`papel_atual()`:** manter, para o app mostrar o cargo, ou apagar também? Depois da F72 e da F72B o único uso no ban | N | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2651` | 3. **Os comentários** que citam as policies `e_admin()`/`pode_escrever()` (as actions de admin, colaboradores, itens, ki | N | "e_admin()", "pode_escrever()" |
| `docs/PLANO-MULTIEMPRESA.md:2708` | …so de Storage a revogar no piloto. (6) **Os 24 pisos de cargo seguem nas policies de escrita** até a F72B decidir; a se | X | "os 24 pisos" / "pisos de cargo" |
| `docs/PLANO-MULTIEMPRESA.md:2749` | …a leitura, para todo mundo ao mesmo tempo (`papel_atual()` lê `profiles`, a policy de `profiles` chama `papel_atual()`, | X | "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2761` | …files` (`0061:63`), e migrá-lo depois toca `papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_f | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/PLANO-MULTIEMPRESA.md:2883` | \| F72B \| Os pisos de cargo (os 24: `e_admin()` e `pode_escrever()` nas policies de escrita) — **proposta**, só o censo e | N | "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:54` | …isso ele herda **sem policy nova**, porque `e_admin()` passou a significar "nível administrador"), mais a gestão de con | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:56` | …ker) derivavam o mesmo vazamento. O piso é `papel_atual() is not null` nas 13 policies de SELECT de `public` e no SELEC | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:65` | public.papel_atual() -- papel do usuário logado; NULL se sem perfil OU ativo = false | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:66` | public.e_admin() -- papel_atual() = 'admin' | X | "e_admin()", "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:71` | …s funções acima passaram a ser **quatro**: `papel_atual()` também devolve NULL para perfil **arquivado** (`excluido_em  | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:75` | …**congelados** (legado, rede de reversão). `papel_atual()` continua sem parâmetro: é a **ponte**, que | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:81` | > INSERT**: a policy passou de `e_admin()` para `pode_escrever()`. Com isso são **DOIS** os cadastros | X | "e_admin()", "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:88` | > `admin apaga` seguem `e_admin()` — criar, sim; editar e desativar, não, exatamente como em | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:89` | …ador. E `tipos_item` (`0114`) **continua** `e_admin()` no INSERT, de propósito: tipo é | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:91` | > alinhadas — policy `pode_escrever()`, guarda `exigirPapel(…, 'operador')` em `criarItemInline`, e | X | "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:100` | …a" vale para função **sem dado da linha** (`papel_atual()`, `e_admin()`, `pode_escrever()`): aí o `(select …)` vira `In | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:108` | …gado ativo \| papel ∈ {admin, operador} → **`pode_escrever()`** desde a `0072` (inclui dev) \| | X | "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:110` | …do ativo \| ⚠ cargo ∈ {admin, operador} → **`pode_escrever()`** (`0072`) **E** `pode_escrever_arquivo_termo(name)` (`006 | X | "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:111` | …ts_modelos`, `tipos_item` \| logado ativo \| `e_admin()` \| | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:112` | …s` (catálogo) \| logado ativo \| ⚠ **insert: `pode_escrever()`** desde a F41 (`0125`); update/delete: `e_admin()` — ver a | X | "e_admin()", "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:114` | \| `import_logs` \| `e_admin()` (condição da ordem verificada — ver §4.2) \| como está (RPCs) \| | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:117` | \| `eventos_admin` (nova) \| `e_admin()` (passou a incluir dev) \| nenhuma policy (só service role) \| | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:121` | A proposta pedia `leitura E escrita e_admin()`. A medição (§2) mostrou que a tabela já está em **deny-all para `anon`/`a | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:127` | A ordem condicionava restringir a leitura a `e_admin()` a *"SE nenhuma view/tela fora de `/admin/importar` a consome"*.  | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:132` | Logo a leitura passa a `e_admin()`, coerente com o resto de `/admin/**`. A **escrita** continua como está (só pelas RPCs | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:137` | …_ativos_substituir`**, que recebe a guarda `e_admin()`. As demais secdef (`aplicar_movimentacao`, `handle_new_user`, `r | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:165` | …e** quem já está com sessão aberta, porque `papel_atual()` devolve NULL e toda policy fecha — mesma filosofia da revoga | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:224` | …parte disso ele **herda sem policy nova**: `e_admin()` deixou de significar "o cargo é admin" e passou a significar "o  | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:230` | …ozinha (precedente `0044`/`0045`). Depois: `e_admin()` vira nível administrador, nascem `e_dev()` e `pode_escrever()`,  | X | "e_admin()", "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:234` | …ido dev → exige `e_dev()`; o resto → exige `e_admin()`. As funções puras do app (`validarTrocaDePapel`, `validarStatusD | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:236` | …th.users` fazia `deleteUser()` **falhar**. `papel_atual()` passou a exigir `excluido_em is null`, então perfil arquivad | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:247` | …upabase/tests/cargo_dev.sql` é a rede; (c) `e_admin()` mudou de significado sem mudar de nome, o que é conveniente e pe | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:313` | 2. **`papel_atual()` continua sem parâmetro — é a PONTE.** Responde pela membership na empresa legada (`empresa_legada() | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:331` | …go em `profiles` recriadas para `membros`: `papel_atual`, `pode_escrever_filial`, `existe_outro_admin_ativo`, `exigir_g | X | — |
| `docs/ADR-002-papeis-e-permissoes.md:345` | - **`p_empresa` em `papel_atual()`.** A ponte fica sem parâmetro até as RPCs receberem a empresa (F67). | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:360` | …lo piso → `empresas_do_membro()`; escrita (`pode_escrever`, `pode_escrever_termo`, a unidade) → `empresas_de_escrita()` | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:378` | …nt, medidas pelo `medir-rls.mjs`); a ponte `papel_atual()` e as funções de cargo seguem globais (empresa legada) até a  | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:383` | …Cargo e escrita por empresa nas funções** (`e_admin`, `pode_escrever`, a ponte), Storage e Realtime. F67. | X | — |
| `docs/ADR-002-papeis-e-permissoes.md:393` | …ôs o cargo na membership e deixou a PONTE: `papel_atual()` respondia pela membership na empresa LEGADA, e todo corpo qu | X | "e_admin()", "pode_escrever()", "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:397` | …empresa é dele por desenho). A ficha pedia `papel_atual(p_empresa)`: com 60 policies citando a forma sem argumento, ou  | X | — |
| `docs/ADR-002-papeis-e-permissoes.md:863` | policy nasceria com o piso `e_admin()` em conjunção (a doutrina da F66), mais uma para a F72. A F70 decide com a tela. | X | "e_admin()" |
| `docs/ADR-002-papeis-e-permissoes.md:876` | …rma fora de `membros`**, `e_plataforma()`, `papel_atual()`, as funções de conjunto e `existe_outro_admin_ativo`: F69B. | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:932` | - `0224` `e_plataforma`; `0225` `papel_atual`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`, | X | — |
| `docs/ADR-002-papeis-e-permissoes.md:975` | … de B (só contagem; F73); (d) quem recriar `papel_atual` ou uma função de conjunto precisa manter o | X | — |
| `docs/ADR-002-papeis-e-permissoes.md:1266` | … de `public` perdem o termo `(select public.papel_atual()) is not null` | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:1270` | - **Por que pode.** `papel_atual()` e `empresas_do_membro()` filtram pela MESMA membership ativa com o perfil vivo (e a  | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:1273` | - **O que fica.** Os 24 pisos de CARGO (`e_admin()`, `pode_escrever()`) das policies de escrita e de `/admin` não mudam  | X | "os 24 pisos" / "pisos de cargo", "e_admin()", "pode_escrever()" |
| `docs/ADR-002-papeis-e-permissoes.md:1274` | …PRESA.md` §7) é só o censo e as perguntas. `papel_atual()` não está em policy nenhuma de `public` nem de | X | "papel_atual()" |
| `docs/ADR-002-papeis-e-permissoes.md:1275` | …l` reprova a volta) e segue viva dentro de `e_admin()`/`pode_escrever()` e no app. | X | "e_admin()", "pode_escrever()" |

## Pendências e ressalvas

1. **Guarda da lista de vivos pode estar vermelha (a verificar; não rodei o vitest).** `VIVOS_MINIMOS` (`scripts/docs/docs-vivos.test.ts:172`) exige `docs/prompts/README.md`, mas a linha da tabela em `docs/README.md:63` é `[`prompts/`](prompts/)`, sem `.md` no fim. A regex de `linksDaSecao` (L147, `\]\(([^)#\s]+\.md)\)`) não casa, então o `expect` de L211 deve reprovar com "saiu da lista de vivos". Fonte do fato: as linhas citadas.
2. **Classe X de linhas que afirmam "hoje" dentro de emenda datada (limítrofes).** `ARQUITETURA:59` (emenda F67), `MATRIZ-REGRAS:286`, `:308`, `:309` (linhas com emenda F62/F72 inline), `:1920`, `:1924`–`:1928` (nota de escopo F72), `RUNBOOK-BANCO:1815`–`:1817` e `:3216`. Pelo conteúdo, dizem o estado de 10/12/2026 e a F72B muda isso; pela tabela da tarefa, ficam X. Se a F72B quiser contar essas como H, o total de H sobe.
3. **Corpo de ADR-002 (44 linhas) classificado X** pela regra do índice (o corpo é contexto da data). Só o cabeçalho (linha 4) é varrido pela trava. Esse corpo tem 45 linhas com as três funções: 25 `e_admin()`, 12 `pode_escrever()`, 17 `papel_atual()`, contadas sem a linha 4.
4. **N também reprova.** A trava conta toda ocorrência. Se alguma frase desta lista entrar em REVOGADAS, as linhas N (`RUNBOOK-BANCO:131`, `docs/README.md:196`, `:513`, `PLANO:2621`, `:2639`, `:2641`–`:2651`) também contam, a não ser que sejam reescritas ou viram CITACOES.
5. **ESPECIFICACAO §3 não tem ocorrência.** Seção "## 3. A camada de empresa" (L73 até antes do L183). A única ocorrência do documento é `:277`, dentro da §5 "## 5. Modelo de dados" (L262).
6. **`docs/README.md` e `docs/PLANO-MULTIEMPRESA.md` não estão na lista da trava.** Entraram aqui à parte, como a tarefa pede. Se a F72B quiser que a trava os varra, a lista muda.
7. **Nenhuma linha está fora da contagem.** Todas as 189 linhas com as três funções ou as frases de piso foram classificadas. Na varredura de conferência, nenhuma ocorrência de `e_admin()`, `pode_escrever()` ou `papel_atual()` ficou sem classe, nos documentos varridos pela trava.

## Totais medidos

- Varridos pela trava: **97** linhas. H = 21, X = 75, N = 1. Por doc: ARQUITETURA 7/3/0; RUNBOOK-BANCO 2/24/1; MATRIZ-REGRAS 5/38/0; auth/CLAUDE.md 2/3/0; supabase/CLAUDE.md 5/0/0; ESPECIFICACAO 0/1/0; prompts/README.md 0/5/0; ADR-002 (cabeçalho) 0/1/0.
- À parte: **92** linhas. H = 5, X = 75, N = 12. Por doc: docs/README.md 5/1/2; PLANO-MULTIEMPRESA 0/30/10; ADR-002 corpo 0/44/0.
- Total: 189 linhas. H = 26, X = 150, N = 13.
