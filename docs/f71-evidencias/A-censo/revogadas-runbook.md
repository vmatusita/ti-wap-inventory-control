# Censo das frases revogadas — docs/RUNBOOK-BANCO.md (F71, decisao 11)

Metodo: busca normalizada (minuscula, sem acento, sem crase) das 13 frases, por script Node sobre as 3021 linhas do arquivo, mais greps de controle (e_dev sem parenteses, "cargo dev", "N filiais", "cargos"). Cada ocorrencia foi lida com contexto. Fontes de verdade citadas: `supabase/migrations/0193_contracao_assinaturas_antigas.sql` (e_dev saiu), `supabase/migrations/0241_contracao_contexto_da_sessao.sql` (commit 65538846; contexto_da_sessao saiu, vigente: contexto_com_marca, 0238), linhas 2233/2359/2360 do proprio runbook (F68/F68B: bcrypt, porta anon), nota do runbook linha ~2423 (F70C: dominios pela tela).

Frases SEM nenhuma ocorrencia no runbook: 1 (nivel unico), 2 (sem papeis), 5 (dev ⊃ admin / quatro cargos), 8 (nenhum codigo gerado), 12 (empresaDaOperacao), 13 (5/cinco filiais; as contagens achadas sao "6 filiais", fora do escopo). Falso positivo descartado: linha 475 ("a Parte B do saude.yml a lê todo dia" casou "le todo").

| arquivo:linha | frase | trecho (literal, ate 160) | CLASSE | motivo |
|---|---|---|---|---|
| docs/RUNBOOK-BANCO.md:90 | 6 e_dev() | `A guarda de cargo (`e_admin()`, `e_dev()`, `pode_escrever()`, `exigir_dev_para_destruir()`) vem **antes** da primeira` | DESCRICAO | Regra geral da F52 no presente, sem marca de tempo, lista `e_dev()` como guarda existente. Hoje: a funcao saiu na contracao 0193 (decisao F67); o analogo e `e_dev_na` / plataforma fora de `membros` (F69B, 0224-0230). |
| docs/RUNBOOK-BANCO.md:126 | 4 le tudo / todo logado ativo | `papel_atual() is not null`. Isso é "todo logado ativo lê todo termo", intencional até a F67 | CITACAO | Marca de tempo explicita na propria linha ("intencional até a F67 fechar por join"). Obs.: cada membro le a SUA empresa desde F66/F67; a linha nao diz que e assim hoje. |
| docs/RUNBOOK-BANCO.md:222 | 11 VIEW_SESSION_SECRET (visualizador) | `ausência de chamador.** `medir.mjs` só acrescenta as rotas do visualizador com `VIEW_SESSION_SECRET` E uma senha de` | DESCRICAO | Presente, sem marca de tempo, dentro da receita viva "A janela do drop" (F60). Afirma o visualizador por senha com `VIEW_SESSION_SECRET` e o papel `service_role`. Hoje: visualizador = porta `anon` com senha bcrypt conferida pelo banco (F68/F68B; ver linhas 2233, 2359-2360 do proprio runbook, que tratam `wap_view`/`VIEW_SESSION_SECRET` como nomes a vigiar). |
| docs/RUNBOOK-BANCO.md:233 | 11 resolverAcessoRelatorio (client do visualizador) | `client do visualizador (`resolverAcessoRelatorio`) alcança só pode citar as sete `_filiais` (a catraca `RPCS ≤ 7`).` | DESCRICAO | Presente, sem marca de tempo, na mesma receita F60. O client administrativo do visualizador saiu na F68B (porta `anon` por `relatorio_publico_*`). A nota "Acrescentado na revisao final da F60" na linha 236 so data o acrescimo, nao marca a frase como passada. |
| docs/RUNBOOK-BANCO.md:933 | 3 using (true) | `transação só: (1) recria a policy de SELECT `using (true)`, (2) dropa a FOR ALL, (3) cria` | CITACAO | Descreve o que a migration 0063 fez (Anexo A, historico migration a migration, passado). |
| docs/RUNBOOK-BANCO.md:985 | 3 using(true) | `recriar `"operador escreve" FOR ALL using(true) with check(true)` nas 6, devolver as` | CITACAO | "Rollback logico" da F21 no Anexo A (historico datado); descreve o estado ANTERIOR a que se voltaria, nao o modelo de acesso atual. |
| docs/RUNBOOK-BANCO.md:1204 | 3 using (true) | `` `using (true)`, e o `authenticated` de quem foi desligado continua sendo `authenticated` enquanto `` | CITACAO | "O furo" da 0070 em passado ("A 0061 escreveu... Toda policy de SELECT seguia `using (true)`"), Anexo A, 30/07/2026. |
| docs/RUNBOOK-BANCO.md:1228 | 4 le tudo / todo logado | `**⚠ Isto é EMENDA a uma invariante escrita em quatro lugares** ("todo logado LÊ tudo"):` | CITACAO | A linha e a propria emenda que revoga a invariante (0070), citada entre aspas como a lei antiga. |
| docs/RUNBOOK-BANCO.md:1274 | 3 using (true) | `**Rollback:** as 13 `alter policy` de volta a `using (true)` e a de storage a` | CITACAO | Receita de rollback da 0070 no Anexo A; descreve o estado a que se volta, nao o modelo vigente. |
| docs/RUNBOOK-BANCO.md:1976 | 6 e_dev | `('apagar_ativos_conflito_filiais'), ('importar_ativos_substituir'), ('e_dev')` | CITACAO | Nome dentro do SQL da janela da F67 (Anexo F67, 13/11/2026); a funcao e alvo da contracao 0193 (linha 1998), nao afirmada como existente hoje. |
| docs/RUNBOOK-BANCO.md:1998 | 6 e_dev() | `5. **A contração** (`0193`): `drop function` das antigas e de `e_dev()`, **sem** `if exists` e **sem** `cascade`;` | CITACAO | Passo da receita datada da F67 que diz que a 0193 derruba `e_dev()`; quem le entende que ela saiu. |
| docs/RUNBOOK-BANCO.md:2233 | 7 scrypt | `depois do deploy ficam na tabela e **não abrem a porta antiga** (que confere `scrypt`): o Johnny as revoga pela tela e,` | CITACAO | Explicito: "a porta antiga" no rollback da F68; o novo e bcrypt (linha 2232 "senhas bcrypt"). |
| docs/RUNBOOK-BANCO.md:2234 | 7 scrypt | `se for o caso, cria senhas pelo app antigo. Nenhuma linha de negócio é tocada; as 5 senhas `scrypt` de antes não mudam.` | CITACAO | "de antes" + "app antigo": passado/rollback da F68. |
| docs/RUNBOOK-BANCO.md:2323 | 11 client administrativo | `` `set statement_timeout` NA FUNÇÃO, com o valor escrito e só onde precisar — nunca o `rolconfig` de `anon`, nunca o `` / `client administrativo.` (linha 2323) | AMBIGUA | Aparece como proibicao ("nunca o client administrativo") na receita F68B, nao como descricao do visualizador. Pergunta: o termo aqui e o `service_role` generico (frase correta, nao revogada) ou o client antigo do visualizador? Provavel falso positivo; decidir se o texto precisa de reescrita ou so de ficar como esta. |
| docs/RUNBOOK-BANCO.md:2359 | 11 wap_view | `chamador pelo nome em `src/**` e `scripts/**`; a mesa da contração, que recusa `view-cookie`, `wap_view` e` | CITACAO | Nome citado como alvo de uma trava (mesa da contracao F68B, dado datado 30/11/2026); nao afirma que o visualizador o usa. |
| docs/RUNBOOK-BANCO.md:2360 | 11 VIEW_SESSION_SECRET | `` `VIEW_SESSION_SECRET` fora da lista de chaves sensíveis da observabilidade, verde). `authenticated` e `anon` não aparecem `` | CITACAO | Continuacao da linha 2359: nome vigiado pela trava; mesma classe. |
| docs/RUNBOOK-BANCO.md:2411 | 9 DOMINIOS_OPERADOR / dominios-email.ts | `4. **O espelho do TS vale SÓ para a WAP, até a F70.** `DOMINIOS_OPERADOR` (`src/lib/auth/dominios-email.ts`) é o espelho da lista` | AMBIGUA | Tem marca "até a F70", e a nota de superacao (linha ~2423) vem 12 linhas depois, mas a marca de fase esta errada (quem superou foi a F70C, 09/12/2026) e o texto do item e presente. Pergunta: a marca "até a F70" + nota do fim da receita bastam, ou o item 4 deve ganhar "(superado pela F70C)" na propria linha? Hoje: dominio por empresa em `empresa_dominios`, mudado pela tela (Anexo F70C, receita (b)). |
| docs/RUNBOOK-BANCO.md:2418 | 9 DOMINIOS_OPERADOR | `**Resumo (revisão adversarial): domínio novo da WAP até a F70 = migration nova + o array `DOMINIOS_OPERADOR` + o D1 de` | AMBIGUA | Mesma questao da linha 2411: marca "até a F70" imprecisa (a mudanca foi na F70C) e sem rotulo de superado na linha. |
| docs/RUNBOOK-BANCO.md:2426 | 9 DOMINIOS_OPERADOR | `> suporte do sistema, com trilha (`dominio_acrescentado`, `dominio_retirado`), e o espelho do TS (`DOMINIOS_OPERADOR`) deixou de` | CITACAO | Dentro da "Nota de 09/12/2026 (F70C) — esta receita foi SUPERADA"; diz que o espelho deixou de ser lido. |
| docs/RUNBOOK-BANCO.md:2711 | 10 contexto_da_sessao | `texto): `0231` (a função `contexto_da_sessao(p_empresa uuid default null)`, `stable`, `security definer`, `search_path = ''`, só` | CITACAO | Narrativa em passado do que a F70 entregou ("A F70 deu ao app...", Anexo F70 datado 07/12/2026). |
| docs/RUNBOOK-BANCO.md:2738 | 10 contexto_da_sessao | `- **A ordem:** (1) o revert do PR de código e o deploy — o app NOVO chama `contexto_da_sessao` em todo request, e sem a função ele` | DESCRICAO | Presente, sem marca de tempo, no rollback da F70. Hoje: o app chama `contexto_com_marca` (0238) e a `contexto_da_sessao` saiu na 0241; o Anexo F70 nao traz nota de superacao (a ordem correta esta no Anexo F70B, linha ~2822). |
| docs/RUNBOOK-BANCO.md:2741 | 10 contexto_da_sessao | `- **O que o arquivo faz** (idempotente): `drop function if exists public.contexto_da_sessao(uuid)`; `drop index if exists` dos` | CITACAO | Descreve o conteudo do `F70-desfaz.sql` (artefato de rollback datado, idempotente: `if exists`); verdadeiro como descricao do arquivo. |
| docs/RUNBOOK-BANCO.md:2751 | 10 contexto_da_sessao | `contexto_da_sessao(null)`. Uma linha por empresa alcançável, uma escolhida. Zero linhas = a conta sem empresa (o layout a manda` | DESCRICAO | Instrucao de diagnostico no presente (`select * from contexto_da_sessao(null)`). Hoje a funcao nao existe (0241); o certo e `contexto_com_marca(null)`. |
| docs/RUNBOOK-BANCO.md:2773 | 10 contexto_da_sessao | `Mais uma **contração PLANEJADA**, a `0241`, que derruba `contexto_da_sessao(uuid)` e vai` | CITACAO | Narrativa datada (Anexo F70B, 08/12/2026, "Esperado depois do apply"). Atencao: o rotulo "PLANEJADA" ficou velho, a 0241 ja foi commitada (65538846); entra na limpeza como atualizacao de status, nao como frase revogada. |
| docs/RUNBOOK-BANCO.md:2792 | 10 contexto_da_sessao | `4. **Depois do apply em produção:** a visão conta a conta pelo contexto NOVO (divergência 0 contra a `contexto_da_sessao`: para cada` | CITACAO | Passo da ordem de apply da F70B, comparando com a funcao antiga que ainda existia naquele momento ("contexto NOVO" x antiga). |
| docs/RUNBOOK-BANCO.md:2804 | 10 contexto_da_sessao | `7. **A contração `0241`** (`-- classe: DESTRUTIVA`: `drop function public.contexto_da_sessao(uuid)`), em PR próprio, SÓ depois de:` | CITACAO | Descreve a contracao como passo da receita F70B; quem le sabe que a funcao e derrubada. |
| docs/RUNBOOK-BANCO.md:2805 | 10 contexto_da_sessao | `o deploy da F70B no ar, o smoke limpo, e a prova de que nada chama a antiga — zero referência a `contexto_da_sessao` no código e` | CITACAO | Pre-condicao da contracao; chama-a de "a antiga". |
| docs/RUNBOOK-BANCO.md:2819 | 10 contexto_da_sessao | `- **A ordem, COM a contração `0241` aplicada:** (1) roda-se SÓ o **bloco 1** do arquivo (recria `contexto_da_sessao(uuid)` com o corpo` | CITACAO | Rollback que recria a funcao antiga a partir de estado explicitamente "COM a contração aplicada"; nomeia-a como o que o app VELHO chama. |

## Contagem

Por frase (so as que ocorrem):

| frase | DESCRICAO | CITACAO | AMBIGUA | total |
|---|---|---|---|---|
| 1 nivel unico | 0 | 0 | 0 | 0 |
| 2 sem papeis | 0 | 0 | 0 | 0 |
| 3 using (true) | 0 | 4 | 0 | 4 |
| 4 le tudo / todo logado | 0 | 2 | 0 | 2 |
| 5 dev ⊃ admin / quatro cargos | 0 | 0 | 0 | 0 |
| 6 e_dev() | 1 | 2 | 0 | 3 |
| 7 scrypt | 0 | 2 | 0 | 2 |
| 8 nenhum codigo gerado | 0 | 0 | 0 | 0 |
| 9 dominios-email.ts / DOMINIOS_OPERADOR | 0 | 1 | 2 | 3 |
| 10 contexto_da_sessao | 2 | 7 | 0 | 9 |
| 11 wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | 2 | 2 | 1 | 5 |
| 12 empresaDaOperacao | 0 | 0 | 0 | 0 |
| 13 5/cinco filiais | 0 | 0 | 0 | 0 |
| **total** | **5** | **20** | **3** | **28** |

Por arquivo x classe:

| arquivo | DESCRICAO | CITACAO | AMBIGUA | total |
|---|---|---|---|---|
| docs/RUNBOOK-BANCO.md | 5 | 20 | 3 | 28 |

Linhas DESCRICAO: 90, 222, 233, 2738, 2751.
Linhas AMBIGUA: 2323, 2411, 2418.
