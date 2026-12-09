# Censo da ajuda — F71 (fatos 12 e 13, decisoes 12 e 13)

Medido em 09/12/2026, branch f71-documentos-alcancam-o-sistema (arvore limpa). Tudo `arquivo:linha`. Raiz: `src/lib/ajuda/` abreviada `A/`.
Instrumento: varredura por script (node) linha a linha, `wap` sem caixa, so em `A/**` (content + tests + CLAUDE.md).

## RESUMO NUMERICO
- T1 dominios: 6 imports de `DOMINIOS_TEXTO` em conteudo (fora de teste); 12 interpolacoes em 10 linhas de frase; 1 comentario; 3 arquivos de teste da ajuda importam (9 referencias); +4 arquivos de teste fora da ajuda.
- T2 WAP em `A/**`: 60 ocorrencias = 37 em conteudo + 23 em testes. Conteudo: 11 NOME_EMPRESA, 3 ROTULO_TELA, 23 EXEMPLO_PATRIMONIO, 0 OUTRO.
- T3 filiais em conteudo: 7 ocorrencias (Matriz 3, Linhares 2, Afonso Pena 2) em 6 linhas; nenhuma Serra/Eusebio. Testes: 1 asserção negativa (Linhares) + fixtures de busca.
- T4: 5 asserções da ajuda que caem/mudam (sendo 1 que ja esta ERRADA hoje: comecar.test.ts:386) + 5 arquivos de teste fora da ajuda atados ao espelho.

---
## TABELA 1 — usos de `DOMINIOS_TEXTO` e de exports de `dominios-email.ts`

Exports de `src/lib/auth/dominios-email.ts`: `DOMINIOS_OPERADOR` (:36-40, array de 3), `emailDeOperador` (:45), `DOMINIOS_TEXTO` (:51 = `textoDosDominios(DOMINIOS_OPERADOR)`, de `dominios-texto.ts:13`). Valor literal hoje: "@wap.ind.br, @stefanini.com ou @latam.stefanini.com" (espelho-dominios.test.ts:34-37).

### 1a. Conteudo (fora de teste) — 6 imports, 12 interpolacoes em 10 frases, 1 comentario
| arquivo:linha | tipo | frase inteira (montada) |
|---|---|---|
| A/conteudo/acesso-e-sessoes.ts:1 | import | `import { DOMINIOS_TEXTO } from '@/lib/auth/dominios-email'` |
| A/conteudo/acesso-e-sessoes.ts:6 | comentario | cita `DOMINIOS_OPERADOR` ("os dominios aceitos vem da lista real") |
| A/conteudo/acesso-e-sessoes.ts:45 | frase | "Login — e-mail @wap.ind.br, @stefanini.com ou @latam.stefanini.com e senha própria. Quem entra por aqui LÊ o sistema inteiro, nas cinco filiais; o que varia de pessoa para pessoa é o que ela pode REGISTRAR, e isso vem do cargo (Admin, Operador ou Consulta)." (rotulos dos cargos = PAPEL_ROTULO) |
| A/conteudo/acesso-e-sessoes.ts:127 | frase | "Só os domínios corporativos entram: @wap.ind.br, @stefanini.com ou @latam.stefanini.com. Um endereço fora dessa lista é recusado no convite e no login." |
| A/conteudo/administracao.ts:1 | import | idem |
| A/conteudo/administracao.ts:42 | frase | "Usuários — as contas do sistema: convidar, definir o cargo e as filiais de escrita, desativar e reativar, e a trilha das ações administrativas. Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com podem ser convidados. Trocar o e-mail de uma conta, apagar uma conta e encerrar as sessões de alguém são ações do cargo Dev, e só aparecem para ele." |
| A/conteudo/limites-e-atalhos.ts:5 | import | idem |
| A/conteudo/limites-e-atalhos.ts:47 | frase (linha de tabela) | ['Domínios de e-mail aceitos no convite', '@wap.ind.br, @stefanini.com ou @latam.stefanini.com'] |
| A/conteudo/mensagens-de-erro.ts:5 | import | idem |
| A/conteudo/mensagens-de-erro.ts:457 | frase (mensagem citada) | "Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com podem ser convidados." |
| A/conteudo/problemas-import-e-acesso.ts:2 | import | idem |
| A/conteudo/problemas-import-e-acesso.ts:126 | frase | "Se o botão não habilitar, é o domínio: só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com são aceitos." |
| A/conteudo/usuarios-e-senhas.ts:1 | import | idem |
| A/conteudo/usuarios-e-senhas.ts:15 | comentario | "REGRA DE OURO: a lista de dominios ... vem de `DOMINIOS_TEXTO`" |
| A/conteudo/usuarios-e-senhas.ts:57 | frase | "Há duas coisas diferentes aqui. Convidar uma PESSOA dá a ela uma conta no sistema, e só vale para e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com — no convite você escolhe o CARGO dela e, se for Operador, em quais filiais ela pode registrar. Criar uma SENHA DE ACESSO dá a alguém de fora da TI a possibilidade de abrir os relatórios, e nada mais." |
| A/conteudo/usuarios-e-senhas.ts:97 (2 interpolacoes) | frase | "Digite o "E-mail" da pessoa. Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com são aceitos: fora desses domínios o botão fica desligado e aparece a mensagem "O e-mail precisa terminar com @wap.ind.br, @stefanini.com ou @latam.stefanini.com." — não há como convidar um e-mail pessoal." |
| A/conteudo/usuarios-e-senhas.ts:183 (2 interpolacoes) | frase | "O e-mail novo continua tendo de ser @wap.ind.br, @stefanini.com ou @latam.stefanini.com: fora disso a tela avisa "O e-mail precisa terminar com @wap.ind.br, @stefanini.com ou @latam.stefanini.com." e o botão não conclui. E-mail já usado por outra conta também é recusado, com o motivo escrito." |
| A/conteudo/usuarios-e-senhas.ts:313 | frase (mensagem citada) | "Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com podem ser convidados." |

O que a tela mostra de verdade (para a frase nova nao divergir): convidar-usuario-dialog.tsx:238 "Só e-mails {lista} são aceitos."; :260 `{msgEmailForaDosDominios(lista)}.` = "O e-mail precisa terminar com {lista}."; alterar-email-dialog.tsx:115 "O e-mail precisa ser de domínio corporativo — só {lista} são aceitos."; :150 igual ao :260. A lista vem do banco por empresa (dominios-texto.ts:3-6, migration 0244 citada no cabecalho de dominios-email.ts:19-25). A frase de recusa do servidor: `msgDominioNaoAceito` = "Só e-mails {lista} podem ser convidados." (dominios-texto.ts:33).

Contagem: usos de import em conteudo = 6; usos so nas frases = 12 interpolacoes (10 linhas: acesso 45,127; admin 42; limites 47; mensagens 457; problemas 126; usuarios 57,97x2,183x2,313); comentarios = 2 (acesso:6, usuarios:15).

### 1b. Testes da ajuda — 3 arquivos importam; 9 referencias
| arquivo:linha | uso |
|---|---|
| A/conteudo/comecar.test.ts:16 | import |
| A/conteudo/comecar.test.ts:306 | `cita('acesso-e-sessoes', DOMINIOS_TEXTO)` |
| A/conteudo/comecar.test.ts:308-309 | `expect(src).toContain('DOMINIOS_TEXTO')` (le o FONTE de acesso-e-sessoes.ts) e `expect(src).not.toContain('@wap.ind.br')` |
| A/conteudo/gestao.test.ts:26 | import |
| A/conteudo/gestao.test.ts:205 | `contem('usuarios-e-senhas', DOMINIOS_TEXTO)` (bloco "os tetos citados vêm das constantes reais") |
| A/conteudo/gestao.test.ts:633 | `contem('usuarios-e-senhas', DOMINIOS_TEXTO)` ("não inventa auto-cadastro: só os domínios corporativos entram") |
| A/conteudo/referencia.test.ts:33 | import |
| A/conteudo/referencia.test.ts:351 | `expect(t).toContain(normalizarBusca(DOMINIOS_TEXTO))` (limites-e-atalhos) |
| A/conteudo/referencia.test.ts:530 | `expect(c).toContain(DOMINIOS_TEXTO)` (mensagens-de-erro) |

### 1c. Outros (fora da ajuda) que tocam os exports — 4 arquivos de teste + 1 teste de regra + docs
| arquivo:linha | classe | uso |
|---|---|---|
| src/lib/auth/espelho-dominios.test.ts:4,20-30,37 | teste | importa `DOMINIOS_OPERADOR`/`DOMINIOS_TEXTO`; a trava "nenhum arquivo fora da ajuda e dos testes importa dominios-email" (:23); :37 `DOMINIOS_TEXTO == textoDosDominios(DOMINIOS_OPERADOR)` |
| src/lib/auth/dominios-email.test.ts:3-5,12-51 | teste | `emailDeOperador` (13 asserções com e-mails de dominio) e `DOMINIOS_OPERADOR` (:51) |
| src/lib/validators/dominios-sql.test.ts:5,74,106,150 | teste | `DOMINIOS_OPERADOR` comparado ao corpo SQL de `handle_new_user` e a 0218 |
| src/lib/identidade/sem-sigla.test.ts:50 | teste | `PERMANENTES['src/lib/auth/dominios-email.ts'] = 1` (lista exata: apagar o arquivo exige tirar a entrada, senao "sem entrada morta" reprova — :98-104) |
| src/lib/identidade/sem-sigla.test.ts:19 ; sem-literais.test.ts (comentario) | comentario | citam o retrato "destino F71" |
| src/lib/auth/dominios-email.ts:19-25 (cabecalho) | outro | declara: "fica como o RETRATO DA WAP PARA A AJUDA até a F71" |
| src/lib/auth/CLAUDE.md:10-20 ; docs/ARQUITETURA.md:84,240,342 | doc | descrevem o espelho como so-da-ajuda ate a F71 |
Fora de teste e fora da ajuda: NENHUM importa `dominios-email` (medido por grep em `src/`; a trava espelho-dominios.test.ts:23 prova). `emailDeOperador` e usado so no proprio teste (src/lib/auth/dominios-email.test.ts). Quem usa `dominios-texto.ts`: convidar-usuario-dialog.tsx:26, alterar-email-dialog.tsx:24, actions/admin.ts:45, auth/convite.ts:15, validators/admin.ts:9.

Proposta de frase neutra (T1), por linha: ver tabela 4 para o par com a asserção. Texto-base:
- :45 "Login — e-mail corporativo da sua empresa e senha própria." ; :127 "Só e-mails de domínio corporativo da empresa entram; o convite mostra, no campo E-mail, quais domínios a empresa aceita. Um endereço fora dessa lista é recusado no convite e no login."
- :42/:57/:97/:183/:126/:313/:457: trocar a lista por "os domínios que o convite mostra na tela" e, onde a mensagem e citada, "Só e-mails <os domínios da empresa> podem ser convidados." (mantendo o marcador, sem o valor).
- limites-e-atalhos.ts:47: a linha da tabela vira ['Domínios de e-mail aceitos no convite', 'os da sua empresa — aparecem no próprio diálogo de convite'].

---
## TABELA 2 — a palavra WAP (e wap) em `A/**`: 60 ocorrencias (37 conteudo + 23 testes)

Classes: NOME_EMPRESA (11) · EXEMPLO_PATRIMONIO (23) · ROTULO_TELA (3) · OUTRO (0). Testes: 23 (ver 2b).

### 2a. Conteudo (37)

**NOME_EMPRESA (11) — frase neutra proposta**
| # | arquivo:linha | trecho literal | frase neutra |
|---|---|---|---|
| 1 | A/conteudo/comece-aqui.ts:28 | "Este é o controle de estoque da TI da WAP." | "Este é o controle de estoque da TI da sua empresa." |
| 2 | A/conteudo/manutencao.ts:64 | "o número do atendimento aberto aqui na WAP" | "o número do atendimento aberto aqui, na TI da sua empresa" |
| 3 | A/conteudo/manutencao.ts:144 | "um equipamento que não está mais com a WAP" | "um equipamento que não está mais com a empresa" |
| 4 | A/conteudo/mapa-das-telas.ts:113 | "os que a WAP mantém em posse, fora do uso corrente" | "os que a empresa mantém em posse, fora do uso corrente" |
| 5 | A/conteudo/relatorio-ao-vivo.ts:57 | "(os defasados, que continuam em posse da WAP)" | "(os defasados, que continuam em posse da empresa)" |
| 6 | A/conteudo/status-do-ativo.ts:23 | "Continua em posse da WAP e aparece no relatório como "Reserva técnica"" | "Continua em posse da empresa e ..." |
| 7 | A/conteudo/tipos-de-movimentacao.ts:36 | "Ele continua em posse da WAP e aparece no relatório como "Reserva técnica"." | "... em posse da empresa ..." |
| 8 | A/conteudo/transferir-defasar-descartar.ts:27 | "quando o equipamento ainda está com a WAP mas não deve mais ser distribuído" | "... ainda está com a empresa ..." |
| 9 | A/conteudo/transferir-defasar-descartar.ts:71 | "o equipamento não saiu da WAP, só trocou de prateleira" | "o equipamento não saiu da empresa, só trocou de prateleira" |
| 10 | A/conteudo/transferir-defasar-descartar.ts:78 | "mas continua com a WAP: velho demais para entregar a alguém" | "mas continua com a empresa: ..." |
| 11 | A/conteudo/transferir-defasar-descartar.ts:81 | "continua sendo patrimônio da WAP" | "continua sendo patrimônio da empresa" |

Lista NOME_EMPRESA (arquivo:linha), 11: comece-aqui.ts:28 · manutencao.ts:64 · manutencao.ts:144 · mapa-das-telas.ts:113 · relatorio-ao-vivo.ts:57 · status-do-ativo.ts:23 · tipos-de-movimentacao.ts:36 · transferir-defasar-descartar.ts:27 · :71 · :78 · :81 (todos em A/conteudo/).
Nenhum teste da ajuda asserta qualquer uma dessas 11 frases (grep de "posse", "com a WAP", "da WAP", "aqui na" nos `*.test.*` de A/: 0 acertos) — trocar nao derruba nada, mas tambem nao e protegido (ver T4, proposta de trava nova).

**ROTULO_TELA (3) — o rotulo REAL de hoje**
| # | arquivo:linha | trecho literal | rotulo real da tela (arquivo:linha) | frase proposta (sem prometer rotulo que a tela nao tem) |
|---|---|---|---|---|
| 12 | A/conteudo/acesso-e-sessoes.ts:146 | 'O rodapé da tela de senha tem a saída para quem errou de porta: "É operador da WAP? Entrar com sua conta".' | A tela NAO diz isso (e nunca mais disse). Porta publica: src/app/r/[empresa]/relatorios/acesso/page.tsx:34 monta `<AcessoForm>` (src/components/relatorios/acesso-form.tsx). Rodape real: acesso-form.tsx:64-68 `Tem conta no sistema? <a href="/login">Entrar com sua conta</a>`; e logo abaixo :70-72 `Não tem a senha? Peça à TI da {empresaNome}.`. Cabecalho: :41 `Relatórios · {empresaNome} · acesso por senha`; campo :48 `Senha de acesso`; botao :61 `Entrar`/`Entrando…`; marca :40 `<Marca sigla>` (chip = sigla da empresa do endereco + "Estoque TI"). A frase da ajuda esta ERRADA hoje (divergencia pre-existente): nenhum "É operador da WAP?" existe na tela. | 'O rodapé da tela de senha tem a saída para quem errou de porta: "Tem conta no sistema? Entrar com sua conta" (o link "Entrar com sua conta" leva ao login). Logo abaixo, "Não tem a senha? Peça à TI da <nome da sua empresa>".' |
| 13 | A/conteudo/mapa-das-telas.ts:80 | 'A marca "WAP · Estoque TI", à esquerda, é um link ...' | app-header.tsx:87 (sheet mobile) e :120 (barra) `<Marca sigla={sigla} />`; marca.tsx:50-56 renderiza o chip `{sigla}` + `identidade.nome` = "Estoque TI" (sistema.ts:74). A sigla e a da EMPRESA ESCOLHIDA (marca.tsx:20-24), amarela so para a WAP; nao e a string "WAP · Estoque TI". | 'A marca à esquerda — a sigla da sua empresa num selo colorido e, ao lado, "Estoque TI" — é um link para o painel inicial. ...' |
| 14 | A/conteudo/transferir-defasar-descartar.ts:80 | '... KPI "Reserva técnica" ("defasados / posse WAP"), tanto no painel inicial quanto no relatório.' | kpi-tiles.tsx:62 `sub: 'defasados / posse {sigla}'`, substituido em :166 `t.sub.replace('{sigla}', sigla)`; o rotulo "Reserva técnica" e :62. Mostra a SIGLA da empresa, nao "WAP" fixo. | '... KPI "Reserva técnica" (com o subtítulo "defasados / posse" e a sigla da sua empresa), ...' |

Na mesma linha de leitura, ja corretos e que NAO mudam: acesso-e-sessoes.ts:140 'a marca "Estoque TI · Relatórios"' = viewer-header.tsx:59 (`${nome} · Relatórios`); a ajuda nao fala "WAP" ali.

**EXEMPLO_PATRIMONIO (23) — nao mudam por F71 (exemplo do formato, fictício, aceito pelos testes `wap0001234`/`wap0004491`); a decisao 12/13 diz se o exemplo vira outro prefixo**
cadastrar-compra.ts:46 (par `WAP0001234 · ST-ABC123`) · cadastrar-compra.ts:108 ("como WAP0001234") · colar-e-bipar-lote.ts:71 ("forma WAP0001234") · entregar-emprestar-reservar.ts:134 (`"WAP0001234 (...) não permite ..."`) · ficha-do-ativo.ts:76 ("Será gravado como WAP0001234") · ficha-do-ativo.ts:81 (`NB-WAP0001234`) · identidade-do-equipamento.ts:23 (`ex.: WAP0004491`) · :29 ("como WAP0001234") · :30 ("wap 1234" e "WAP0001234" — 2 ocorrencias) · import-de-startup.ts:189 (`NB-WAP0001234`) · :190 ("→ WAP0004491" e "ex.: WAP0004491" — 2) · lista-de-movimentacoes.ts:36 ("WAP0001234" e "wap 1234" — 2) · :53 ("Procurando pelo patrimônio WAP0001234.") · manutencao.ts:132 ("Substitui WAP0001234 ...") · :133 ("... substituído — WAP0001234") · :134 ("Substituído por WAP0004491") · mensagens-de-erro.ts:105 ("por exemplo WAP0001234") · relatorio-ao-vivo.ts:80 ("wap 1234" e "wap0001234" — 2) · tipos-de-movimentacao.ts:103 ("WAP0001234 já teve “Saída” hoje").
Contagem: 23 ocorrencias em 14 arquivos (cadastrar 2, colar 1, entregar 1, ficha 2, identidade 4, import 3, lista-mov 3, manutencao 3, mensagens 1, relatorio-ao-vivo 2, tipos 1).
Atencao a 5 delas que citam rotulos reais de tela com o exemplo dentro (os rotulos de tela sao "Substitui {patrimonio} (devolvido ao fornecedor)", "Histórico do ativo substituído — {patrimonio}", "Substituído por {patrimonio}", "Procurando pelo patrimônio {patrimonio}.", "Será gravado como {patrimonio}"): manutencao.ts:132-134, lista-de-movimentacoes.ts:53, ficha-do-ativo.ts:76. O prefixo na tela vem do dado da empresa; se o exemplo mudar de prefixo, os testes operacao.test.ts:451-456 (2b) precisam acompanhar.

**OUTRO: 0.**

### 2b. Testes (23) — separados, nao sao NOME_EMPRESA
| arquivo:linha | trecho | classe |
|---|---|---|
| A/conteudo/comecar.test.ts:137 | `matchAll(/wap\d{7}/g)` | EXEMPLO (regex do guarda "patrimonio de exemplo ficticio") |
| A/conteudo/comecar.test.ts:138 (2x) | `['wap0001234','wap0004491']` | EXEMPLO |
| A/conteudo/comecar.test.ts:309 | `expect(src).not.toContain('@wap.ind.br')` | DOMINIO (ver T4) |
| A/conteudo/comecar.test.ts:386 | `'É operador da WAP? Entrar com sua conta'` | ROTULO_TELA (ERRADO, ver T4) |
| A/conteudo/gestao.test.ts:719 | comentario "(CLAUDE.md: nenhum dado real da WAP na documentação)" | OUTRO (comentario) |
| A/conteudo/gestao.test.ts:837 ; 838 (2x) | regex e lista de exemplos | EXEMPLO |
| A/conteudo/operacao.test.ts:451 | `toContain('Substitui WAP0001234 (devolvido ao fornecedor)')` | EXEMPLO dentro de rotulo de tela |
| A/conteudo/operacao.test.ts:452 | `toContain('Substituído por WAP0004491')` | idem |
| A/conteudo/operacao.test.ts:456 | `toContain('Histórico do ativo substituído — WAP0001234')` | idem |
| A/conteudo/referencia.test.ts:724 | `'wap 1234'` (consulta de busca) | EXEMPLO |
| A/conteudo/referencia.test.ts:901 ; 902 (2x) | regex e lista | EXEMPLO |
| A/conteudo.test.ts:220 ; 221 (2x) | regex e lista | EXEMPLO |
| A/conteudo.test.ts:416 | `toContain(normalizarBusca('wap 1234'))` | EXEMPLO |
| A/registry.test.ts:398 ; 399 (2x) | regex e lista | EXEMPLO |
Soma: comecar 5 · gestao 4 · operacao 3 · referencia 4 · conteudo.test 4 · registry 3 = 23.
Arquivos `CLAUDE.md` de A/: 0 ocorrencias. Existem 5 guardas de "patrimonio ficticio" (comecar:137, gestao:837, referencia:901, conteudo.test:220, registry:398) — a ultima cobre a ajuda INTEIRA.

Observacao de guardas fora da ajuda: `src/lib/identidade/sem-sigla.test.ts:41` ISENTA `src/lib/ajuda/` ("a ajuda cita a empresa de propósito, decisão da F56, 12") e `src/lib/import/sem-wapismo.test.ts:131` isenta `src/lib/ajuda/conteudo/` dos nomes de filial — ou seja, hoje NENHUMA trava varre a ajuda por "WAP" como nome da empresa. Quem tirar as 11 NOME_EMPRESA nao tem rede se alguem reintroduzir.

---
## TABELA 3 — nomes de filial usados como exemplo na ajuda (conteudo)
| arquivo:linha | nome | trecho |
|---|---|---|
| A/conteudo/administracao.ts:65 | Linhares | "(por exemplo: Linhares, 4 de agosto de 2026)" — exemplo de cidade/data do termo |
| A/conteudo/lista-de-ativos.ts:41 | Matriz | "os notebooks em manutenção da Matriz" |
| A/conteudo/lista-de-ativos.ts:104 | Matriz | 'por exemplo, status "Em estoque" na filial Matriz, categoria Notebook.' |
| A/conteudo/mensagens-de-erro.ts:383 | Matriz | 'quando o sistema sabe o nome, ele o diz na mensagem ("na filial Matriz")' |
| A/conteudo/problemas-import-e-acesso.ts:54 | Afonso Pena (2x) | '"CD-Afonso Pena" em vez de "CD Afonso Pena"' — exemplo de grafia do arquivo de import |
| A/conteudo/saldos-e-estoque-minimo.ts:32 | Linhares | '"estoque em Linhares"' — rotulo de exemplo de filtro |
Total: 7 ocorrencias em 6 linhas e 5 arquivos (Matriz 3, Linhares 2, Afonso Pena 2; Serra 0, Eusebio 0). Outros nomes nao ha (varredura por Matriz|Afonso Pena|Linhares|Serra|Eusébio).
Testes que citam filial: gestao.test.ts:720 (`not.toContain(normalizarBusca('Linhares'))` — a ajuda de usuarios-e-senhas NAO pode citar Linhares; hoje passa, o placeholder real esta em criar-senha-dialog.tsx:209 "Filial Linhares, Stefanini…"), conteudo.test.ts:72,84,90 (fixture de `casaBusca`: 'João Silva 12345 Financeiro Matriz', 'MATRIZ', 'Serra' — texto de teste da busca, nao ajuda).
Guarda: sem-wapismo.test.ts:129-131 isenta `A/conteudo/` por decisao do plano (decisao 12 da F56). Nomes de filial sao dados da empresa (migration 0007 semeia 'Matriz' e 'CD Afonso Pena'), logo sao exemplos que uma segunda empresa nao tem. Frase neutra: "da filial" / "na filial <nome da sua filial>" (nas 3 de Matriz e na de Linhares em saldos); administracao.ts:65 "(por exemplo: <cidade>, 4 de agosto de 2026)"; problemas-import-e-acesso.ts:54 "'CD-Filial Exemplo' em vez de 'CD Filial Exemplo'".

---
## TABELA 4 — asserções que caem (ou deviam existir) com a mudança do texto

Regra lida em A/conteudo/gestao.test.ts:41-42: "Testes só crescem: nenhuma asserção daqui pode ser afrouxada em fase futura — só substituída por outra mais forte quando o COMPORTAMENTO mudar de verdade." (idem comecar.test.ts:31, operacao.test.ts:41, referencia.test.ts:43). Logo: cada asserção que sai tem de ser trocada por outra MAIS FORTE, nao apagada. O comportamento muda de verdade aqui (o texto deixa de ser derivado de uma lista fixa).

| # | arquivo:linha | asserção literal hoje | cai quando | asserção mais forte proposta |
|---|---|---|---|---|
| 1 | A/conteudo/comecar.test.ts:305-310 | `cita('acesso-e-sessoes', DOMINIOS_TEXTO)`; `expect(src).toContain('DOMINIOS_TEXTO')`; `expect(src).not.toContain('@wap.ind.br')` | o import some (falha de compilacao no teste) | Trocar por "a ajuda INTEIRA nao nomeia dominio": para todo `PAGINAS` (via `textoDaPagina`+fonte), `expect(texto).not.toMatch(/@[a-z0-9-]+(\.[a-z0-9-]+)+/)` exceto allowlist nominal de exemplos ficticios (`@alfa.example`), e `expect(src).not.toContain('dominios-email')`. Mais a frase nova: `cita('acesso-e-sessoes','e-mail corporativo da sua empresa')` e `cita('acesso-e-sessoes','o convite mostra')`. Cobre as 3 paginas e nao so uma. |
| 2 | A/conteudo/gestao.test.ts:205 e :633 | `contem('usuarios-e-senhas', DOMINIOS_TEXTO)` (x2) | import some | Substituir cada uma por frase literal nova + varredura: :205 → `contem('usuarios-e-senhas','os domínios que o convite mostra')`; :633 → `contem('usuarios-e-senhas','Só e-mails dos domínios da empresa')` E `expect(texto('usuarios-e-senhas')).not.toMatch(/@[a-z0-9-]+\.[a-z]/)` (nenhum dominio nem e-mail digitado). A frase "nao inventa auto-cadastro" fica mais forte: tambem exige "não há como convidar um e-mail pessoal". |
| 3 | A/conteudo/referencia.test.ts:351 | `expect(t).toContain(normalizarBusca(DOMINIOS_TEXTO))` (limites-e-atalhos) | import some | `expect(t).toContain(normalizarBusca('Domínios de e-mail aceitos no convite'))` (rotulo da linha, que e real: convidar-usuario-dialog) E `expect(t).toContain(normalizarBusca('os da sua empresa'))` E `not.toMatch` de `@dominio`. |
| 4 | A/conteudo/referencia.test.ts:530 | `expect(c).toContain(DOMINIOS_TEXTO)` (mensagens-de-erro) | import some | Citar a mensagem real SEM o valor: `expect(c).toContain('Só e-mails ')` + `expect(c).toContain(' podem ser convidados.')` casados contra o texto de `msgDominioNaoAceito('X')` de `src/lib/auth/dominios-texto.ts:33` (importar a funcao e derivar: `const [pre,pos]=msgDominioNaoAceito('\u0000').split('\u0000')`; `expect(c).toContain(pre)`; `expect(c).toContain(pos)`) — a ajuda continua presa a mensagem real, sem fixar o dominio. E uma linha: `msgEmailForaDosDominios` idem para "O e-mail precisa terminar com" (usuarios-e-senhas.ts:97,183). |
| 5 | A/conteudo/comecar.test.ts:386 | `'É operador da WAP? Entrar com sua conta'` dentro de `cita(..)` ("descreve o shell reduzido do visualizador com os rótulos reais") | a ajuda for corrigida (hoje a ajuda diz o que a tela NAO diz: acesso-form.tsx:64-68) | Nao so trocar a string: prender ao FONTE da tela — `const f = fonte('src','components','relatorios','acesso-form.tsx')`; `for (const rotulo of ['Tem conta no sistema?','Entrar com sua conta','Não tem a senha?','Senha de acesso']) { expect(f).toContain(rotulo); cita('acesso-e-sessoes', rotulo) }`. Assim a ajuda so passa se o rotulo existe na tela (o teste de hoje so provava que a frase estava na propria ajuda — circular). Mesmo padrao do :381-384 que ja le `viewer-header.tsx`. |

Asserções que NAO caem e devem ser mantidas (ja mais fortes ou neutras): comecar.test.ts:380 `'Estoque TI · Relatórios'` (= viewer-header.tsx:59); os 5 guardas `wap\d{7}` (so aceitam `wap0001234`/`wap0004491`; se o exemplo mudar de prefixo, os 5 + operacao.test.ts:451,452,456 mudam juntos); operacao.test.ts:565 `'Reserva técnica'` (rotulo real, kpi-tiles.tsx:62 — nao muda); gestao.test.ts:720 (`not Linhares`, so cresce se as frases de filial forem neutralizadas).

### Asserções NOVAS propostas (travam o que a F71 entrega; nao ha hoje)
| # | onde | asserção |
|---|---|---|
| N1 | novo bloco em A/registry.test.ts ou conteudo.test.ts | varredura da ajuda inteira (`PAGINAS.map(textoDaPagina)` + fontes de `A/conteudo/*.ts` fora de teste): `expect(texto).not.toMatch(/\bWAP\b(?!\d{7})/)` com allowlist NOMINAL contada (so as ocorrencias que sobrarem de proposito) — `\bWAP\b` fora de `WAP\d{7}`; hoje daria 14 (11 NOME_EMPRESA + 3 ROTULO_TELA). Depois da F71: 0. |
| N2 | idem | `expect(fonte).not.toMatch(/Matriz|Linhares|Afonso Pena|Serra|Eus[eé]bio/)` nas paginas de conteudo, com allowlist nominal se algum exemplo for mantido (hoje 7). Tira o `src/lib/ajuda/conteudo/` das isencoes de `sem-wapismo.test.ts:131`. |
| N3 | idem | nenhuma pagina importa de `@/lib/auth/dominios-email` (`expect(fonte).not.toContain('auth/dominios-email')`) — vale tambem depois de apagar o arquivo; substitui a trava `espelho-dominios.test.ts:23` (que passa a nao ter o que travar). |
| N4 | `espelho-dominios.test.ts` | o bloco "o espelho TS só serve a ajuda" (:22-30) e a igualdade :37 saem; o teste "a WAP: o texto de hoje, byte a byte" (:33-38) mantem a parte `textoDosDominios([...3 dominios...])` e perde so o `DOMINIOS_TEXTO` (a lista literal do :34 ja basta). |
| N5 | `dominios-sql.test.ts:5,74,106,150` e `dominios-email.test.ts` | `DOMINIOS_OPERADOR` e o SEED que o teste SQL compara com a migration 0218/`handle_new_user`; se `dominios-email.ts` for apagado, a lista passa a ser lida da migration 0218 (regex sobre o SQL) ou movida para um modulo de teste (`src/lib/auth/__fixtures__` ou helper de teste) — PENDENCIA: decisao 13 (apagar vs mover) nao esta neste censo; `emailDeOperador` so tem uso no proprio teste (dominios-email.test.ts:12-41). |
| N6 | `sem-sigla.test.ts:50` | tirar a entrada `'src/lib/auth/dominios-email.ts': 1` de PERMANENTES se o arquivo sair (senao :98-104 reprova "sem entrada morta"); a lista passa de 3 para 2 e continua so encolhendo. |

## PENDENCIAS (sem fonte medida neste censo)
- PENDENCIA: se a ajuda de uma EMPRESA NOVA deve mostrar os dominios REAIS dela (leitura do banco em tempo de render) ou so a frase neutra — as 12 interpolacoes assumem neutra. `A/` e so-servidor (A/CLAUDE.md "SÓ-SERVIDOR"), entao a leitura do banco seria possivel, mas a pagina e estatica no registry; nao medido.
- PENDENCIA: o rotulo exato do chip da marca no mobile/sheet (app-header.tsx:87) alem de `{sigla}` + "Estoque TI" — lido do codigo, nao visto na tela.
