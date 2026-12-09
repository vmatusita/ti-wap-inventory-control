# Censo das frases revogadas — docs/ESPECIFICACAO.md e docs/PLANEJAMENTO.md (F71, decisao 11)

Metodo: grep normalizado (caixa, acento, crase) por alternancia `(i|í)` etc. (colchete de acento falha em locale C: a primeira passada perdeu "nenhum código gerado" e "nível único"; refeita). Linhas lidas inteiras antes de classificar. ESPECIFICACAO.md = 486 linhas, PLANEJAMENTO.md = 180 linhas.
Fontes do "verdade hoje": a lista de frases revogadas da tarefa (F66/F67/F68/F69/F69B/F70/F70C), migrations 0224-0230, 0231/0238/0241, 0244 (supabase/migrations), docs/DECISOES.md:14299 (bcrypt do pgcrypto, F68), supabase/migrations/0209_porta_sessoes.sql (`relatorio_publico_abrir`), scripts/seed.ts:88-92 (seed ainda tem 5 filiais).
Colunas: arquivo:linha | frase (nº) | trecho literal | CLASSE | motivo.

## Ocorrencias

| arquivo:linha | frase | trecho (literal) | CLASSE | motivo |
|---|---|---|---|---|
| ESPECIFICACAO.md:5 | 8 nenhum código gerado | `perguntas em aberto na seção 13 · **nenhum código gerado ainda**` | DESCRICAO | Cabeçalho de status no presente. Falso desde a F1 (existe app, scripts/, 247 migrations). Verdade: sistema implementado; versão no ar em `src/lib/versoes/registry.ts` (VERSOES[0]). |
| ESPECIFICACAO.md:59 | 5 quatro cargos | `\| **Usuário logado** — quatro cargos \| A pessoa da Matriz que controla o estoque hoje + quem um administrador incluir` | DESCRICAO | Tabela de atores no presente, conta dev como cargo. Verdade (F69B, 0224-0230): cargo por empresa são 3 (admin ⊃ operador ⊃ consulta); dev é a plataforma, fora de membros. |
| ESPECIFICACAO.md:59 | 4 lê tudo | `**Ler, todo perfil ativo lê tudo**; **escrever** depende do cargo e do vínculo de filiais (§3.1)` | DESCRICAO | Presente, sem marca de tempo. Verdade (F66/F67/F69/F69B/F70): cada membro lê a SUA empresa; a plataforma lê todas. |
| ESPECIFICACAO.md:59 | 9 dominios (variação: lista fixa de domínios do login) | `obrigatoriamente `@wap.ind.br`, `@stefanini.com` ou `@latam.stefanini.com`` | DESCRICAO | Afirma no presente lista única e fixa de domínios. Verdade (F69/F70C, 0244): domínios por empresa em `empresa_dominios`. Variação da frase 9 (sem o nome do arquivo). |
| ESPECIFICACAO.md:66 | 9 dominios-email.ts | `Lista única em `src/lib/auth/dominios-email.ts`, trava no banco pela migration `0041`; revoga a resposta 3 da §13.` | DESCRICAO | Está dentro de "Emenda de 22/07/2026" (datada), mas diz "Lista única em" no presente e não há marca de que a fonte mudou; o leitor sai achando que o arquivo é a fonte. Verdade (F69/F70C): `empresa_dominios`, por empresa. Pergunta de fronteira: se o revisor aceitar "emenda datada" como CITACAO, passa a CITACAO; critério rigoroso pede DESCRICAO. |
| ESPECIFICACAO.md:67 | 7 scrypt | `validar contra `senhas_acesso` (hash scrypt), com queries rodando no servidor. **Visualizador nunca recebe credencial do banco.**` | DESCRICAO | Presente. Verdade (F68, DECISOES.md:14299): bcrypt do pgcrypto, conferido pelo banco em `relatorio_publico_abrir` (0209). A mesma linha descreve o desenho de cookie/queries no servidor anterior à F68/F68B (ver "Variações não contadas"). |
| ESPECIFICACAO.md:69 | 5 quatro cargos | `### 3.1 Os quatro cargos e o vínculo de filiais (Emenda F21 — 29/07/2026 · quarto cargo na F22 — 30/07/2026)` | DESCRICAO | Título da seção que descreve o modelo; as datas no título são de origem, não marcam revogação. Verdade: 3 cargos por empresa (0224-0230). |
| ESPECIFICACAO.md:71 | 1 nível único | `**Esta seção revoga o "nível único" de 09/07/2026** (a redação anterior dizia que "admin" e "operador" eram sinônimos` | CITACAO | "revoga", data explícita, "redação anterior". Quem lê entende que era assim e deixou de ser. |
| ESPECIFICACAO.md:71 | 2 sem papéis (variação) | `e que NUNCA se criariam papéis). Motivo: com todo logado podendo tudo, qualquer pessoa convidada convidava outras` | CITACAO | Passado explícito ("a redação anterior dizia"), motivo histórico da F21. |
| ESPECIFICACAO.md:71 | 4 todo logado | `Motivo: com todo logado podendo tudo, qualquer pessoa convidada convidava outras, revogava senha de relatório` | CITACAO | Descreve o estado anterior à F21 ("convidava", imperfeito); não afirma que seja hoje. (Aqui "todo logado" é sobre ESCRITA, não leitura.) |
| ESPECIFICACAO.md:73 | 5 dev como cargo (quarto cargo) | `**Emenda de 30/07/2026 (F22):** entrou um quarto cargo — **Desenvolvedor** (`dev`) — no **topo** da hierarquia.` | DESCRICAO | Narra a F22 como fato sem dizer que a F69B tirou o dev de membros; quem lê sai achando que dev é o 4º cargo de empresa. Verdade: dev é a plataforma (0228/0230). Variação de "quatro cargos". |
| ESPECIFICACAO.md:75 | 5 dev ⊃ admin | `Hierarquia estrita — **dev ⊃ admin ⊃ operador ⊃ consulta**:` | DESCRICAO | Presente, sem marca de tempo. Verdade: admin ⊃ operador ⊃ consulta por empresa; dev fora de membros (0224-0230). |
| ESPECIFICACAO.md:92 | 5 quatro cargos | `- **Leitura é ampla para os quatro cargos** — desde que o perfil esteja **ativo** (migration `0070`: perfil desativado, ou arquivado` | DESCRICAO | Presente; conta quatro cargos. Ver linha 4 abaixo. |
| ESPECIFICACAO.md:92 | 4 lê tudo (variação: leitura ampla) | `O vínculo de filiais restringe **só escrita** — nenhum recorte de leitura foi criado (o relatório consolidado depende disso; ADR-001).` | DESCRICAO | Afirma no presente que não há recorte de leitura. Verdade: leitura recortada por empresa (F66/F67/F69/F69B/F70); `src/lib/auth/recorte-leitura.ts` existe. |
| ESPECIFICACAO.md:104 | 6 e_dev() | `funções `papel_atual()` / `e_admin()` / `e_dev()` / `pode_escrever()` / `pode_escrever_filial()` e as policies de escrita` | DESCRICAO | Lista funções existentes no presente. Verdade (F67): `e_dev()` saiu (a regra de plataforma vive nas funções por empresa, ex. `e_dev_na`). |
| ESPECIFICACAO.md:184 | 7 scrypt | `- **`senhas_acesso`** — senhas de visualização dos relatórios: rótulo, hash (scrypt), ativa, criado_por, último uso.` | DESCRICAO | Dicionário de dados no presente. Verdade (F68): hash bcrypt (pgcrypto). |
| ESPECIFICACAO.md:229 | 4 todo logado ativo | `**Todo logado ATIVO lê a mesa**; só o **nível administrador** (admin ou dev) vê as caixas de seleção e os botões.` | DESCRICAO | Dentro da emenda F24 (30/07/2026) mas em presente, sem marca de revogação. Verdade: lê a mesa quem é membro da empresa (a plataforma lê todas). "admin ou dev" também desatualizado. |
| ESPECIFICACAO.md:275 | 4 lê tudo (variação: todo cargo lendo tudo) | `> ⚠ **Isto é filtro de LEITURA, não permissão.** Todo cargo continua lendo tudo (§3.1); os selects de **escrita** seguem recortados` | DESCRICAO | Presente, "continua". Verdade: leitura é recortada por empresa. |
| ESPECIFICACAO.md:383 | 3 using (true) (variação: modelo "authenticated = operador: tudo") | `RLS em todas as tabelas (`authenticated` = operador: tudo; `anon`: nada), acesso por senha 100% no servidor` | DESCRICAO | Descrição do modelo de RLS no presente, no estilo do `using (true)` / nível único. Verdade: policies por empresa/cargo (F66-F70). A frase literal `using (true)` não aparece nos dois arquivos (0 ocorrências). |
| ESPECIFICACAO.md:383 | 7 scrypt | `acesso por senha 100% no servidor (hash scrypt, cookie httpOnly assinado, revogação com efeito imediato` | DESCRICAO | Presente. Verdade (F68): bcrypt do pgcrypto conferido pelo banco. |
| ESPECIFICACAO.md:405 | 13 5 filiais | `~700 movimentações espalhadas por 7 meses, 5 filiais, nomes de colaboradores gerados, chamados e termos variados.` | AMBIGUA | Descreve o seed fictício, não o universo do sistema; o seed ainda gera 5 filiais (scripts/seed.ts:88-92 FILIAL_DIST), então é literalmente verdadeiro. Pergunta: a decisão 11 conta "5 filiais" do seed como frase a reescrever, ou só "5 filiais" como universo do sistema? |
| ESPECIFICACAO.md:463 | 1 nível único | `2. ~~Escopo do visualizador~~ — **respondida em 09/07/2026:** acesso por senha tem nível único; toda senha vê todos os relatórios` | CITACAO | Item riscado (`~~`), pergunta respondida com data. Obs.: o "nível único" aqui é da SENHA do visualizador, não dos cargos; a leitura "toda senha vê todos os relatórios de todas as filiais" também envelheceu com a F68, mas está marcada como resposta datada. |
| ESPECIFICACAO.md:475 | 4 lê tudo | `- **Cargo** — administrador, operador ou consulta (§3.1). Decide o que a pessoa **escreve**; ler, todos leem tudo.` | DESCRICAO | Glossário no presente. Verdade: leitura por empresa. Nota: aqui são 3 cargos (certo), em contradição com "quatro cargos" das linhas 59/69/92. |
| PLANEJAMENTO.md:82 | 13 5 filiais | `espalhadas por 7 meses com sazonalidade parecida, 5 filiais, nomes de pessoas **gerados** (nenhum colaborador real)` | AMBIGUA | Mesma situação da ESPECIFICACAO.md:405: descrição do seed F1-F3 (a lista começa "Dev/demonstração (F1–F3)"), verdadeira para o seed (scripts/seed.ts:88-92). Mesma pergunta. |

## Contagem por arquivo x frase (DESCRICAO / CITACAO / AMBIGUA)

| frase | ESPECIFICACAO.md | PLANEJAMENTO.md | total |
|---|---|---|---|
| 1 nível único | 0 / 2 / 0 | 0 / 0 / 0 | 2 |
| 2 sem papéis (variação "NUNCA se criariam papéis") | 0 / 1 / 0 | 0 / 0 / 0 | 1 |
| 3 using (true) (só variação "authenticated = operador: tudo") | 1 / 0 / 0 | 0 / 0 / 0 | 1 |
| 4 lê tudo / todo logado ativo | 5 / 1 / 0 | 0 / 0 / 0 | 6 |
| 5 dev ⊃ admin / quatro cargos | 5 / 0 / 0 | 0 / 0 / 0 | 5 |
| 6 e_dev() | 1 / 0 / 0 | 0 / 0 / 0 | 1 |
| 7 scrypt | 3 / 0 / 0 | 0 / 0 / 0 | 3 |
| 8 nenhum código gerado | 1 / 0 / 0 | 0 / 0 / 0 | 1 |
| 9 dominios-email.ts / lista fixa de domínios | 2 / 0 / 0 | 0 / 0 / 0 | 2 |
| 10 contexto_da_sessao | 0 | 0 | 0 |
| 11 wap_view / VIEW_SESSION_SECRET / resolverAcessoRelatorio / client administrativo | 0 | 0 | 0 |
| 12 empresaDaOperacao | 0 | 0 | 0 |
| 13 5 filiais / cinco filiais | 0 / 0 / 1 | 0 / 0 / 1 | 2 |
| **TOTAL** | **18 / 4 / 1 = 23** | **0 / 0 / 1 = 1** | **24** |

Totais por classe: DESCRICAO 18, CITACAO 4, AMBIGUA 2 (24 ocorrências). Frases com 0 ocorrência literal nos dois arquivos: 10, 11, 12 e as formas literais de 3 (`using (true)`), 13 ("cinco filiais").

## Variações não contadas (próximas das frases, mas não literais; para o revisor decidir)

- ESPECIFICACAO.md:67 e :383: "cookie httpOnly assinado" + "queries rodando no servidor" descrevem o desenho do visualizador anterior à F68/F68B (frase 11 em espírito; os nomes `wap_view`/`VIEW_SESSION_SECRET`/`resolverAcessoRelatorio`/"client administrativo" não aparecem literalmente). Já cobertas pelas linhas `scrypt` desses mesmos números de linha, que precisam ser reescritas juntas. Os arquivos `src/app/(app)/relatorios/**/page.tsx` e `src/lib/auth/acesso.ts` ainda citam `resolverAcessoRelatorio`/`wap_view` (grep em src), então a verdade da F68B deve ser conferida em `src/lib/auth/CLAUDE.md` antes de reescrever.
- ESPECIFICACAO.md:60, :103, :183, :275 falam do "visualizador por senha" sem nome de mecanismo; ok até conferir F68.
- ESPECIFICACAO.md:462 lista as cinco filiais oficiais (Matriz, CD-Afonso Pena, Linhares, Eusébio, Serra) como resposta datada de 15/07/2026 (item riscado): não é a frase, é histórico.
- ESPECIFICACAO.md:7 (aviso F59) já diz que a spec é mono-empresa até a emenda da F71: o aviso é o único ponto que reconhece a camada de empresa; nenhuma outra linha do documento a menciona (grep "empresa" só dá :7, :50 "multi-empresa" fora de escopo, :285, :385).
- ESPECIFICACAO.md:50 "Múltiplos idiomas, multi-empresa" está na lista de fora de escopo — contradiz a camada de empresas (não é uma das 13 frases).
- PLANEJAMENTO.md não tem nenhuma das frases de cargo/acesso (grep de "logad", "operador", "cargo": só linhas 92 e 94 sobre login por convite e domínio `@wap.ind.br` da F1, que é fase histórica).
