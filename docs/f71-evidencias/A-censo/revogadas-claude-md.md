# Censo das frases revogadas — CLAUDE.md (F71, decisao 11)

Base: branch f71-documentos-alcancam-o-sistema; arquivos: CLAUDE.md, AGENTS.md (5 linhas, sem ocorrencias) e os 15 CLAUDE.md aninhados (git ls-files). Busca normalizada (caixa, acento, crase), com checagem tambem de frases quebradas em duas linhas.

Frases sem NENHUMA ocorrencia: 1 (nivel unico), 2 (sem papeis), 3 (using (true)), 8 (nenhum codigo gerado).

| arquivo:linha | frase | trecho (literal, ate 160) | CLASSE | motivo |
|---|---|---|---|---|
| CLAUDE.md:3 | 13. 5 filiais | Sistema interno de controle de ativos de TI da WAP (5 filiais). Conceito central: **a movimentação é a fonte da verdade** — registra-se o evento uma vez e o est | DESCRICAO | Presente, sem marca de tempo, na abertura do arquivo. Hoje o sistema e multiempresa (empresa legada WAP = uma empresa entre varias; migrations 0152, 0185-0193, 0218, F62-F70C); "5 filiais" e so o universo da WAP. |
| CLAUDE.md:66 | 4. le tudo / todo logado ativo |  `dev ⊃ admin ⊃ operador ⊃ consulta`**. **Todo logado ATIVO lê tudo** (desativado/arquivado não lê nem escreve — vale no request seguinte); a escrita se restrin | DESCRICAO | Bullet "regra vigente": "Todo logado ATIVO le tudo". Hoje cada membro le a SUA empresa; a plataforma le todas (F66/F67/F69/F69B/F70; migrations 0185-0193, 0224-0230). |
| CLAUDE.md:66 | 5. dev ⊃ admin / quatro cargos | /dominios-email.ts`), **quatro cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`**. **Todo logado ATIVO lê tudo** (desativado/arquivado não lê ne | DESCRICAO | "quatro cargos em hierarquia estrita dev ⊃ admin ⊃ operador ⊃ consulta" no presente. Desde a F69B (0224-0230, CHECK membros_sem_cargo_dev) o cargo por empresa sao 3 (admin ⊃ operador ⊃ consulta); dev e a plataforma, fora de membros. |
| CLAUDE.md:66 | 6. e_dev() | ivar/apagar seguem `e_admin()`. `e_admin()` = admin OU dev; `e_dev()` = só dev; `pode_escrever()` = escreve algo no acervo. Cargo **nunca** vem de `raw_user_met | DESCRICAO | "e_dev() = so dev" como funcao existente. A funcao saiu na F67 (0193 contracao; supabase/CLAUDE.md/auth CLAUDE.md:167 "e_dev() fora"); hoje e_dev_na/e_plataforma(). |
| CLAUDE.md:66 | 7. scrypt | RA.md` §4.4. **Visualizador** = senha (`admin/senhas`, hash `scrypt` **nativo** — proibido lib de hash) → cookie httpOnly, só `/relatorios/**` — outra porta, nã | DESCRICAO | "hash scrypt nativo — proibido lib de hash" no presente. Desde a F68 a senha e conferida no banco com bcrypt do pgcrypto (relatorio_publico_abrir; src/lib/auth/CLAUDE.md:103); senha-sessao.ts com scrypt foi removido. |
| CLAUDE.md:66 | 9. dominios-email.ts / DOMINIOS_OPERADOR | as portas. **Login** = domínios corporativos (`src/lib/auth/dominios-email.ts`), **quatro cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`**. ** | DESCRICAO | "Login = dominios corporativos (src/lib/auth/dominios-email.ts)". Desde a F69/F70C a lista que vale e a da empresa (tabela empresa_dominios, 0218; dominiosDaEmpresa); o arquivo e so retrato para a ajuda (src/lib/auth/CLAUDE.md:10). |
| CLAUDE.md:66 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | o o cargo consulta. As queries dele rodam no servidor com o client administrativo (`resolverAcessoRelatorio`); esse client e a anon key nunca chegam ao navegado | DESCRICAO | "As queries dele rodam no servidor com o client administrativo (resolverAcessoRelatorio)" no presente. F68/F68B: o visualizador usa a porta publica /r/<slug> com as funcoes anon do banco; resolverAcessoRelatorio responde so ao operador com client de sessao (acesso.ts:514-529); o cookie wap_view saiu. |
| src/lib/auth/CLAUDE.md:10 | 9. dominios-email.ts / DOMINIOS_OPERADOR | - `dominios-email.ts` — o RETRATO da lista de domínios da WAP, **só para a ajuda** (até a F71). **Desde a F70C nenhum formulário, | CITACAO | Diz explicitamente que e so retrato para a ajuda "(ate a F71)" e que "Desde a F70C nenhum formulario... o le"; a fonte vigente e empresa_dominios. Correto hoje. |
| src/lib/auth/CLAUDE.md:15 | 9. dominios-email.ts / DOMINIOS_OPERADOR |   testes importa `@/lib/auth/dominios-email`; comentário não conta). `src/lib/validators/dominios-sql.test.ts` continua conferindo o | CITACAO | Continuacao do mesmo item: a trava espelho-dominios.test.ts proibe importar o arquivo; nao o descreve como fonte do login. |
| src/lib/auth/CLAUDE.md:85 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo |   `getViewerSession` nem o modo `viewer`: `resolverAcessoRelatorio` responde só ao OPERADOR (sem operador, o chamador | CITACAO | "Desde a F68 (v1.76.0) nao ha getViewerSession nem o modo viewer": negacao datada; resolverAcessoRelatorio existe e responde so ao operador (acesso.ts:524). |
| src/lib/auth/CLAUDE.md:98 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | e.ts` — **REMOVIDO na F68B (v1.77.0)**, com o cookie antigo `wap_view`. O proxy só faz o **308** dos endereços | CITACAO | "view-cookie.ts — REMOVIDO na F68B (v1.77.0), com o cookie antigo wap_view": historico explicito. |
| src/lib/auth/CLAUDE.md:100 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo |   `VIEW_SESSION_SECRET` saiu do repositório (`.env.example`, CI, a lista de exemplos da redação; da Vercel, no fechamento da | CITACAO | "VIEW_SESSION_SECRET saiu do repositorio... F68B": historico explicito. |
| src/lib/auth/CLAUDE.md:103 | 7. scrypt | - `senha-sessao.ts` — **REMOVIDO na F68** (scrypt + envelope HMAC com `VIEW_SESSION_SECRET`). A senha agora é conferida | CITACAO | "senha-sessao.ts — REMOVIDO na F68 (scrypt + envelope HMAC...)": historico; diz que a senha agora e bcrypt no banco. |
| src/lib/auth/CLAUDE.md:103 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | essao.ts` — **REMOVIDO na F68** (scrypt + envelope HMAC com `VIEW_SESSION_SECRET`). A senha agora é conferida | CITACAO | Mesma linha: VIEW_SESSION_SECRET dentro de "REMOVIDO na F68". |
| src/lib/auth/CLAUDE.md:108 | 12. empresaDaOperacao |   tem SÓ o literal**: `empresaDaOperacao()` (a legada explícita que a F67 pôs como "ponto de injeção") SAIU. A empresa de uma | CITACAO | "Desde a F70 (v1.80.0)... empresaDaOperacao() SAIU": historico datado. |
| src/lib/auth/CLAUDE.md:111 | 12. empresaDaOperacao | igirEscrita*`). `empresa-legada-catraca.test.ts` reprova se `empresaDaOperacao` voltar e conta, por | CITACAO | "empresa-legada-catraca.test.ts reprova se empresaDaOperacao voltar": cita como proibida, nao como existente. |
| src/lib/auth/CLAUDE.md:136 | 10. contexto_da_sessao |   sessão (`contexto_com_marca` desde a F70B — a `contexto_da_sessao` na F70 —, `src/lib/empresa/contexto.ts`) e devolve o cargo e a empresa da escolhida; `papel | CITACAO | "contexto_com_marca desde a F70B — a contexto_da_sessao na F70": nomeia a antiga como passado; a vigente e contexto_com_marca (0238; contracao 0241). |
| src/lib/auth/CLAUDE.md:161 | 6. e_dev() | (piso de leitura por `ativo`) · `0072` (`e_admin`/`e_dev`/`pode_escrever`, dev tratado como | CITACAO | Cronologia de migrations: "0072 (e_admin/e_dev/pode_escrever...)": item historico numerado; a mesma lista diz na linha 167 que e_dev() saiu na F67. (Forma sem parenteses: e_dev.) |
| src/lib/auth/CLAUDE.md:167 | 6. e_dev() | mais forte, as cinco RPCs de gestão com `p_empresa`, e `e_dev()` fora) · `0218`–`0223` (F69: a identidade por empresa — `empresa_dominios` e `email_casa_dominio | CITACAO | Cronologia: "0185-0193 (F67 ... e e_dev() fora)": diz que a funcao saiu. |
| src/lib/auth/CLAUDE.md:167 | 10. contexto_da_sessao | os_sem_cargo_dev` e os dois gatilhos) · `0231`–`0234` (F70: `contexto_da_sessao` — a empresa da sessão, o banco escolhe e o cookie só seleciona —, os cinco índi | CITACAO | Cronologia: "0231-0234 (F70: contexto_da_sessao ...)": item datado por fase; a contracao 0241 aparece no historico (supabase/migrations/0241). |
| src/lib/itens/CLAUDE.md:24 | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | **Nas rotas de relatório, o mapa sai do client RESOLVIDO** (`resolverAcessoRelatorio()`, em | DESCRICAO | Presente: "o visualizador por senha (que nao tem sessao Supabase) veria o slug cru" e o motivo de usar resolverAcessoRelatorio. Desde F68/F68B o visualizador nao passa por essa funcao (porta publica /r/**, funcoes anon do banco); a funcao devolve so o client de sessao do operador (acesso.ts:514-529). Motivo da frase e a funcao estao desatualizados. |
| supabase/CLAUDE.md:52 | 10. contexto_da_sessao | antes da `0191`). Desde a F70, o `F70-desfaz.sql` (a função `contexto_da_sessao`, os cinco índices `*_empresa_*_idx` e as três views `v_estoque_atual`/`v_penden | CITACAO | "Desde a F70, o F70-desfaz.sql (a funcao contexto_da_sessao...)": descreve o script de rollback datado; nao afirma que a funcao exista hoje (0241 a contraiu). |

## Contagem por arquivo x frase

| arquivo | frase | DESCRICAO | CITACAO | AMBIGUA |
|---|---|---|---|---|
| CLAUDE.md | 4. le tudo / todo logado ativo | 1 | 0 | 0 |
| CLAUDE.md | 5. dev ⊃ admin / quatro cargos | 1 | 0 | 0 |
| CLAUDE.md | 6. e_dev() | 1 | 0 | 0 |
| CLAUDE.md | 7. scrypt | 1 | 0 | 0 |
| CLAUDE.md | 9. dominios-email.ts / DOMINIOS_OPERADOR | 1 | 0 | 0 |
| CLAUDE.md | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | 1 | 0 | 0 |
| CLAUDE.md | 13. 5 filiais | 1 | 0 | 0 |
| src/lib/auth/CLAUDE.md | 6. e_dev() | 0 | 2 | 0 |
| src/lib/auth/CLAUDE.md | 7. scrypt | 0 | 1 | 0 |
| src/lib/auth/CLAUDE.md | 9. dominios-email.ts / DOMINIOS_OPERADOR | 0 | 2 | 0 |
| src/lib/auth/CLAUDE.md | 10. contexto_da_sessao | 0 | 2 | 0 |
| src/lib/auth/CLAUDE.md | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | 0 | 4 | 0 |
| src/lib/auth/CLAUDE.md | 12. empresaDaOperacao | 0 | 2 | 0 |
| src/lib/itens/CLAUDE.md | 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | 1 | 0 | 0 |
| supabase/CLAUDE.md | 10. contexto_da_sessao | 0 | 1 | 0 |
| **TOTAL** | | **8** | **14** | **0** |

## Ocorrencias por frase

- 1. nivel unico: 0
- 2. sem papeis: 0
- 3. using (true): 0
- 4. le tudo / todo logado ativo: 1
- 5. dev ⊃ admin / quatro cargos: 1
- 6. e_dev(): 3
- 7. scrypt: 2
- 8. nenhum codigo gerado: 0
- 9. dominios-email.ts / DOMINIOS_OPERADOR: 3
- 10. contexto_da_sessao: 3
- 11. wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo: 6
- 12. empresaDaOperacao: 2
- 13. 5 filiais: 1

Total de ocorrencias (linha x frase): 22.

## Observacoes (fora das 13 frases, nao contadas)

- CLAUDE.md:66 tambem afirma, no presente, "e_admin() = admin OU dev" e "dev/admin escrevem em todas as filiais", "Zona destrutiva (/dev/destrutivo, so dev)": o dev e a plataforma desde a F69B (0224-0230); revisar junto com a frase 5.
- CLAUDE.md:66 sai com tudo isso numa unica linha: as 6 DESCRICAO do arquivo raiz estao no mesmo paragrafo; uma reescrita do bullet zera todas.
- src/lib/auth/dominios-email.ts ainda existe (nota "ate a F71" em auth/CLAUDE.md:10): se a F71 o remover, as linhas 10 e 15 viram CITACAO a retirar.
- Falso positivo descartado: src/lib/auth/CLAUDE.md:137 ("nenhum codigo do app o chama") nao e a frase 8.
