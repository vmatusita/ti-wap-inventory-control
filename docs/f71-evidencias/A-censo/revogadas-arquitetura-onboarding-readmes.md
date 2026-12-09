# Censo das frases revogadas — ARQUITETURA, ONBOARDING, README (raiz), docs/README, INVENTARIO-CREDENCIAIS, RUNBOOK-ALARME

Medido em 09/12/2026, branch f71-documentos-alcancam-o-sistema, com grep -n (caixa/acento/crase ignorados, mais variantes). Total: 35 ocorrencias (linha x frase). DESCRICAO 15, CITACAO 16, AMBIGUA 4. RUNBOOK-ALARME: 0 ocorrencias das 13 frases. Frases 2 ("sem papeis") e 8 ("nenhum codigo gerado"): 0 ocorrencias em todos os seis documentos.

Verdade de hoje usada como referencia (fontes): cargo por empresa = admin ⊃ operador ⊃ consulta; dev = plataforma, fora de `membros` (docs/README.md:299, F69B, migrations 0228 e 0230); cada membro le a SUA empresa, a plataforma le todas (docs/ARQUITETURA.md:92-93 F66; docs/README.md:299); `e_dev()` saiu na F67 (migration 0193; ARQUITETURA:125); senha do visualizador = bcrypt conferido pelo banco (migration 0219:23; porta publica por empresa, docs/README.md:266-268); `resolverAcessoRelatorio` hoje so devolve modo operador com client de sessao (src/lib/auth/acesso.ts:516-526); `contexto_da_sessao` foi dropada (migration 0241_contracao_contexto_da_sessao.sql:20), a vigente e `contexto_com_marca` (0238); `empresaDaOperacao()` saiu na F70 (docs/README.md:315); dominios do login = tabela `empresa_dominios` (ARQUITETURA:84, F70C).

## Tabela de ocorrencias

| arquivo:linha | frase | trecho (literal, ate 160) | CLASSE | motivo |
|---|---|---|---|---|
| docs/ARQUITETURA.md:31 | 13 | `Cadastros de referência (De→Para de vocabulário; 5 filiais oficiais).` | DESCRICAO | Tabela do modelo de dados, presente, sem marca de tempo. Hoje as filiais pertencem a empresas (`empresa_id` em todo o acervo, ARQUITETURA:92-93); "5" e o universo da WAP, nao do sistema. Numero atual: PENDENCIA (nao medido, sem banco). |
| docs/ARQUITETURA.md:34 | 7 | `Senhas de visualização dos relatórios (hash scrypt; rótulo; revogáveis).` | DESCRICAO | Presente. Hoje o hash e bcrypt do pgcrypto, conferido pelo banco (migration 0219:23; F68). |
| docs/ARQUITETURA.md:51 | 1 | `Até aqui esta seção descrevia o modelo ANTERIOR à F21: nível único, "todo logado é admin", policies USING (true).` | CITACAO | Nota datada (22/09/2026) que diz explicitamente "modelo ANTERIOR à F21". |
| docs/ARQUITETURA.md:51 | 3 | idem (`policies USING (true)`) | CITACAO | Mesma nota: citada como modelo anterior. |
| docs/ARQUITETURA.md:51 | 4 (variante "todo logado é admin") | idem (`"todo logado é admin"`) | CITACAO | Mesma nota: citada como modelo anterior. |
| docs/ARQUITETURA.md:62 | 10 | `O banco decide qual é (`contexto_da_sessao`, `0231`); o cookie `empresa_escolhida` só seleciona.` | DESCRICAO | Dentro de "Emenda F70" datada, mas em presente e sem dizer que a funcao foi trocada; quem le acha que existe. A funcao foi dropada (0241:20); hoje e `contexto_com_marca` (0238). |
| docs/ARQUITETURA.md:68 | 10 | `…`contexto_com_marca` (`0238`), que faz a mesma escolha da `contexto_da_sessao` e devolve…` | AMBIGUA | Emenda F70B datada que compara com a antiga em presente. Pergunta: o leitor entende que `contexto_da_sessao` ainda existe ao lado da nova? (Ela foi dropada em 0241, contracao da propria F70B, que a emenda nao menciona.) Inclinacao: reescrever. |
| docs/ARQUITETURA.md:80 | 5 | `### 4.1 Login — quatro cargos em hierarquia estrita` | DESCRICAO | Titulo de secao vigente. Hoje sao 3 cargos por empresa (admin ⊃ operador ⊃ consulta); dev e a plataforma, fora de `membros` (F69B, 0224-0230; docs/README.md:299). |
| docs/ARQUITETURA.md:84 | 9 | ``src/lib/auth/dominios-email.ts` é só o retrato da WAP para a ajuda` | CITACAO | Nega expressamente que seja a fonte do login (a fonte e `empresa_dominios`, F70C). Nao afirma a frase revogada; nao esta errada. |
| docs/ARQUITETURA.md:85 | 5 | `**`dev ⊃ admin ⊃ operador ⊃ consulta`** (enum `papel_usuario`, migrations `0061`/`0071`) — `dev` é o 4º cargo, acrescentado na F22` | DESCRICAO | Hierarquia afirmada no presente como a do login. A F22 e historia, mas a linha segue descrevendo dev como cargo de empresa; F69B tirou o dev de `membros` (0228/0230). |
| docs/ARQUITETURA.md:92 | 4 | `- **Piso de leitura:** todo logado ATIVO lê tudo — o piso é `papel_atual() is not null`. **Desde a F66` | DESCRICAO | Frase no presente, sem marca de tempo; a correcao ("Desde a F66, 'tudo' é o da EMPRESA dele") vem DEPOIS, na mesma bullet. Pela regra de rigor, e DESCRICAO (sugestao: inverter a ordem). |
| docs/ARQUITETURA.md:125 | 6 | `- `e_dev()` — **saiu na F67** (`0193`): sem consumidor depois da conversão; o dev por empresa é `e_dev_na(p)`.` | CITACAO | Diz explicitamente que saiu na F67. |
| docs/ARQUITETURA.md:179 | 4 | ``papel_na_empresa(empresa_legada()) is not null` desde a F67 — todo logado ativo DA WAP, sem a coluna `amostra`` | AMBIGUA | "Todo logado ativo" esta delimitado a WAP e e verdade do predicado. Pergunta: a conta de plataforma (nao e membro, F69B) tambem passa por esse predicado? Se sim, a frase e curta; se nao, e exata. |
| docs/ARQUITETURA.md:228 | 7 | `Sem conta: **senha de acesso**, gerida em `admin/senhas` (hash `crypto.scrypt` **nativo** —` | DESCRICAO | Presente. Hoje bcrypt do pgcrypto, conferido pelo banco (0219:23). Mesma linha-contexto 229: "cookie httpOnly assinado (HMAC)" tambem caiu (F68: token opaco guardado no banco; INVENTARIO-CREDENCIAIS:36). |
| docs/ARQUITETURA.md:231 | 11 | `` `resolverAcessoRelatorio()` (`src/lib/auth/acesso.ts`) resolve o acesso das rotas de relatório:`` | DESCRICAO | A funcao existe, mas a descricao (linhas 231-234, dois modos, visualizador recebe service_role) e a anterior a F68. Hoje so devolve `modo: 'operador'` com client de sessao (acesso.ts:516-526). |
| docs/ARQUITETURA.md:233 | 11 | `client **administrativo** (`service_role`) — nunca o inverso, e nunca a anon key para sessão de` | DESCRICAO | Hoje o visualizador entra pela porta publica `/r/<slug>/relatorios` e fala so por funcoes do banco executaveis por `anon`, sem service role (acesso.ts:516-522; docs/README.md:266-268). |
| docs/ARQUITETURA.md:240 | 9 | `- `auth/dominios-email.ts`, `auth/papeis.ts`, `auth/acesso.ts`, `auth/otp.ts`,` | AMBIGUA | Lista de pecas de `src/lib/auth/` sem papel declarado; o arquivo existe (ls). Pergunta: o leitor le "vocabulario" como fonte do login? Extra (fora das 13, familia wap_view): a linha 241 lista `auth/senha-sessao.ts` e `auth/view-cookie.ts`, que NAO existem mais (ls src/lib/auth; removidos F68/F68B) = DESCRICAO errada. |
| docs/ARQUITETURA.md:342 | 9 | `**`src/lib/auth/dominios-email.ts` é só o retrato da WAP para a ajuda até a F71:**` | CITACAO | Nega ser a fonte e marca a F71; leitor nao sai achando que e a fonte do login. |
| README.md:7 | 13 | `O sistema está **em produção desde o go-live de 15/07/2026** (1.596 ativos, 5 filiais).` | AMBIGUA | Pergunta: o parentetico e lido como o retrato do go-live (verdade, datado pela mesma frase) ou como o tamanho atual do sistema? Contagens atuais: PENDENCIA. |
| README.md:65 | 5 | `com quatro cargos em hierarquia estrita — **Desenvolvedor ⊃ Administrador ⊃ Operador ⊃ Consulta**.` | DESCRICAO | Presente, sem marca. Hoje 3 cargos por empresa; Desenvolvedor e a plataforma (F69B, 0224-0230). |
| README.md:65 | 4 | `Todo perfil ativo **lê** tudo; o que se restringe é a **escrita**` | DESCRICAO | Presente, sem a ressalva F66/F67: cada membro le a SUA empresa, a plataforma le todas (ARQUITETURA:92-93; docs/README.md:299). |
| docs/ONBOARDING.md:45 | 4 (variante) | `- **Leitura é para todo perfil ativo; o que se restringe é a escrita.** Operador escreve só nas filiais vinculadas.` | DESCRICAO | Mesma ideia de "le tudo", no presente e sem recorte por empresa. O ONBOARDING nao tem nenhuma das outras frases (so esta variante, achada por busca semantica de "todo perfil ativo"). |
| docs/README.md:225 | 12 | `sem filial, `empresaDaOperacao()` — contada pela catraca, com o destino` | DESCRICAO | Linha de tabela de "como fazer" no presente, sem marca. A funcao saiu na F70 (docs/README.md:315). |
| docs/README.md:252 | 12 | `da filial da operação (`empresaDaFilial`) ou da operação (`empresaDaOperacao()`, até a F70)` | CITACAO | Marca explicita "até a F70". |
| docs/README.md:312 | 10 | `O banco decide qual é (`contexto_da_sessao`, `0231`); o cookie `empresa_escolhida` só seleciona;` | DESCRICAO | Seccao "A empresa da sessão (F70)" em presente, sem dizer que a funcao foi trocada; foi dropada em 0241, hoje `contexto_com_marca` (0238). |
| docs/README.md:315 | 12 | `empresa vira aviso ou 404; o seletor "Empresa" aparece com 2 ou mais. `empresaDaOperacao()` saiu.` | CITACAO | Diz "saiu". |
| docs/README.md:359 | 9 | `…`dominios-email.ts` é só da ajuda` | CITACAO | Nega ser a fonte da validacao; a fonte e `dominios-texto.ts` e as fabricas. |
| docs/INVENTARIO-CREDENCIAIS.md:36 | 11 | `~~`VIEW_SESSION_SECRET`~~ … **SAIU** (F68B, v1.77.0, 30/11/2026) … apagamento do cookie `wap_view`` | CITACAO | Linha riscada, marcada SAIU com data e versao. |
| docs/INVENTARIO-CREDENCIAIS.md:75 | 4 | `Ela lê — como todo logado ativo já lê (o piso da `0070`/`0073`).` | DESCRICAO | Presente, sem recorte por empresa (F66: cada um le a SUA empresa; piso 0188 na F67). Pequeno, mas e a frase revogada. |
| docs/INVENTARIO-CREDENCIAIS.md:107 | 11 | `(`VIEW_SESSION_SECRET` deixou de ser lida na v1.76.0 e saiu do código na F68B — v1.77.0)` | CITACAO | Passado explicito com versao. |
| docs/INVENTARIO-CREDENCIAIS.md:110 | 11 | `**F68B (30/11/2026) — `VIEW_SESSION_SECRET` sai da Vercel.** Nenhum código a lê mais, então a variável é lixo no painel.` | CITACAO | Entrada datada de fase. |
| docs/INVENTARIO-CREDENCIAIS.md:111 | 11 | `vercel env rm VIEW_SESSION_SECRET <ambiente>` onde existir) e é` | CITACAO | Comando de remocao dentro da entrada F68B datada; tambem diz que o estado pendente e do Johnny. |
| docs/INVENTARIO-CREDENCIAIS.md:115 | 11 | `valor ainda assinava o cookie `wap_view` da v1.75.0, hoje sem leitor);` | CITACAO | "ainda assinava … da v1.75.0, hoje sem leitor". |
| docs/INVENTARIO-CREDENCIAIS.md:118 | 11 | `⚠ **Pendência para o Johnny (histórica, F55; vale só se a variável ainda existir na Vercel):** o `VIEW_SESSION_SECRET` do `.env.local`…` | CITACAO | Marcada "histórica, F55" e condicionada a existir. |
| docs/INVENTARIO-CREDENCIAIS.md:204 | 11 | `assinava o cookie de visualização por senha dos relatórios (sem uso no código desde a v1.76.0; **removida do repositório na F68B**` | CITACAO | Passado explicito. |

## Contagem por arquivo x frase (DESCRICAO / CITACAO / AMBIGUA)

| arquivo | f1 | f3 | f4 | f5 | f6 | f7 | f9 | f10 | f11 | f12 | f13 | total D / C / A |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| docs/ARQUITETURA.md | 0/1/0 | 0/1/0 | 1/1/1 | 2/0/0 | 0/1/0 | 2/0/0 | 0/2/1 | 1/0/1 | 2/0/0 | - | 1/0/0 | 9 / 6 / 3 (= 18) |
| docs/ONBOARDING.md | - | - | 1/0/0 | - | - | - | - | - | - | - | - | 1 / 0 / 0 (= 1) |
| README.md | - | - | 1/0/0 | 1/0/0 | - | - | - | - | - | - | 0/0/1 | 2 / 0 / 1 (= 3) |
| docs/README.md | - | - | - | - | - | - | 0/1/0 | 1/0/0 | - | 1/2/0 | - | 2 / 3 / 0 (= 5) |
| docs/INVENTARIO-CREDENCIAIS.md | - | - | 1/0/0 | - | - | - | - | - | 0/7/0 | - | - | 1 / 7 / 0 (= 8) |
| docs/RUNBOOK-ALARME.md | - | - | - | - | - | - | - | - | - | - | - | 0 / 0 / 0 (= 0) |
| **TOTAL** | 0/1/0 | 0/1/0 | 4/1/1 | 3/0/0 | 0/1/0 | 2/0/0 | 0/3/1 | 2/0/1 | 2/7/0 | 1/2/0 | 1/0/1 | **15 / 16 / 4 (= 35)** |

Frases 2 e 8: 0 em todos. (Obs.: f4 conta a variante "todo logado e admin" em ARQUITETURA:51 como CITACAO e "todo perfil ativo le" como DESCRICAO.)

## Achados extras (fora das 13 frases, mas na mesma familia)
- docs/ARQUITETURA.md:241 — `auth/senha-sessao.ts`, `auth/view-cookie.ts` listados como pecas atuais; os dois arquivos nao existem (ls src/lib/auth). DESCRICAO errada (familia f11).
- docs/ARQUITETURA.md:229 — "cookie httpOnly assinado (HMAC)" para a sessao do visualizador: caiu na F68 (INVENTARIO-CREDENCIAIS:36).
- README.md:65 — lista os tres dominios `@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com` como o login do sistema; hoje o dominio e por empresa (`empresa_dominios`, ARQUITETURA:84). Nao e literal da frase 9, mas e a mesma ideia.
