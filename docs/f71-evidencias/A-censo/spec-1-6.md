# Censo F71 · Frente A · docs/ESPECIFICACAO.md §1 a §6 (linhas 1-291)

Medido em 09/12/2026 sobre a branch f71-documentos-alcancam-o-sistema (spec = 486 linhas). Versao no ar: 1.82.0 (`src/lib/versoes/registry.ts:26`).
Convencao: `L<n>` = linha da spec. ERRADO = falso como descricao do sistema HOJE. ORIGEM = verdadeiro de jul/2026, mas contexto de como nasceu (planilhas, e-mails, volumes, estado de julho) e deve ser marcado como tal. Fontes abreviadas: ARQ = docs/ARQUITETURA.md; ADR = docs/ADR-002-papeis-e-permissoes.md; README = docs/README.md; AUTH = src/lib/auth/CLAUDE.md; MIG = supabase/migrations.

## Placar por secao

| Secao | Linhas | ERRADO | ORIGEM |
|---|---|---|---|
| Cabecalho + Escopo | 1-9 | 3 | 0 |
| §1 Contexto e problema | 11-30 | 0 | 8 |
| §2 Objetivos / nao-objetivos | 32-51 | 3 | 2 |
| §3 Usuarios e perfis | 53-67 | 9 | 3 |
| §3.1 Cargos e vinculo | 69-105 | 18 | 2 |
| §4 Conceito central, estados, transicoes | 107-174 | 1 | 3 |
| §5 Modelo de dados (+ vocabularios) | 176-215 | 12 | 8 |
| §6 Modulos e telas | 217-291 | 8 | 2 |
| **Total** | | **54** | **28** |

## Cabecalho de versao/status e bloco Escopo (linhas exatas)

- **L1** `# Sistema de Controle de Estoque TI — WAP`. Titulo e nome do produto; continua nome do sistema. Nao errado, mas a spec descreve um sistema de varias empresas (ver Escopo).
- **L3** `**Especificação funcional e técnica — v1.1**`. ERRADO (1): a versao do sistema no ar e 1.82.0 (registry.ts:26 "VERSOES[0] e a versao no ar"); "v1.1" e a versao do documento de 09/07/2026.
- **L4** `Data: 09/07/2026 · Autor: Victor Matusita (Johnny) + Claude`. Data e autoria de origem (nao conta como erro; a spec foi emendada ate 09/12/2026 e a data do cabecalho nao diz isso).
- **L5** `Status: decisões confirmadas · plano de execução em PLANEJAMENTO.md · perguntas em aberto na seção 13 · **nenhum código gerado ainda**`. ERRADO (1): sistema em producao desde 15/07/2026 (docs/PLANO-PRODUTO-MULTIEMPRESA.md §2: "em produção desde 15/07/2026"), v1.82.0, 247 migrations (MIG ate 0247_suporte_do_sistema.sql). "Perguntas em aberto na seção 13" fora do recorte (§13), mas a frase carrega a mesma defasagem.
- **L6** em branco.
- **L7** bloco Escopo (F59, 16/09/2026): `> **Escopo (F59, 16/09/2026):** esta spec descreve o sistema mono-empresa; as fases F62+ acrescentam a camada de empresa, e para essa camada a autoridade é o PLANO-MULTIEMPRESA.md até a spec ser emendada na F71.` ERRADO (1): F62 a F70C estao entregues e no ar (README "Antes de..." F62 a F70C; ADR §15 a §26); a autoridade da camada de empresa hoje e ARQ §2/§4 + ADR-002 §15-§26 + MATRIZ-REGRAS (emendas F62-F70C), nao o PLANO-MULTIEMPRESA (plano, nao verdade vigente). O bloco deve ser removido/reescrito quando a F71 emendar a spec.
- **L8** em branco; **L9** `---`.

## §1 Contexto e problema (L11-30) — 0 ERRADO · 8 ORIGEM

Continua verdade: o conceito de que a planilha era o problema nao e afirmado sobre o presente; a secao inteira e historica. Fonte do "porque": ARQ §1 (movimentacao como fonte da verdade).
Todos os itens abaixo sao ORIGEM e precisam de moldura "contexto de origem (jul/2026)", porque a secao esta no presente ("Hoje o controle ... e feito por uma pessoa na Matriz usando tres planilhas", L13), o que e falso desde 15/07/2026:
1. L13 "Hoje ... da WAP ... por uma pessoa na Matriz ... tres planilhas ... revisao por Gmail" (presente do indicativo sobre estado extinto).
2. L15-19 tabela de volumes: 1.179 ativos (L17), 423 registros em 2026 (L18), 291 registros em 2026 (L19). Tres numeros de julho.
3. L21 "~100 movimentacoes por mes".
4. L24 (problema 2) numeros dos dados reais: 15 formatos de patrimonio, 188 registros somados, 6 linhas duplicadas.
5. L28 (problema 6) errata do relatorio de 22-26/06 (guardados e manutencao de Eusebio).
6. L30 e-mails semanais reais de 22-26/06 e 29/06-03/07, "~10 destinatarios, incluindo o suporte terceirizado".
7-8. (narrativa) problemas 1, 3, 4, 5 (L23, L25, L26, L27) descrevem o processo de planilha; verdadeiros como motivacao, errados como estado atual. Contados como 2 blocos de origem.
Nada em §1 esta ERRADO sobre o sistema; o risco e leitor tomar o presente da WAP (uma empresa, 5 filiais) como universo.

## §2 Objetivos e nao-objetivos (L32-51) — 3 ERRADO · 2 ORIGEM

Continua verdade (com fonte):
- L36 registrar a movimentacao uma vez e derivar o resto: ARQ §1.
- L37 estoque em tempo real por filial/categoria/status: `v_estoque_atual` (ARQ §2 e spec §5 L193).
- L40 historico auditavel, nao apagavel (estorna-se): ARQ §1; `guarda_acervo` 0081 (ARQ §4.4).
- L44-49 nao-objetivos de chamados, MDM, app nativo, compras; L48 acessorios por quantidade (F3B): spec §5 `itens`/`lancamentos_item`.
- L51 sem importacao recorrente/sincronizacao: CLAUDE.md regra 2 ("O dia a dia e 100% manual (sem sync recorrente, sem modo Atualizar)").

ERRADO:
1. **L50 "Múltiplos idiomas, multi-empresa"** como nao-objetivo. Multiempresa e o que F62-F70C entregaram: `empresas` (0152), `membros` (0153), `empresa_id` nas 20 tabelas (F64), recorte por empresa nas policies (F66), cargo por empresa (F67), porta publica por empresa (F68), seletor de empresa (F70). Fonte: ARQ §2 (tabelas empresas/membros), ARQ §4; README "Antes de..." F62-F70C. (Idioma unico pt-BR segue verdade: CLAUDE.md "i18n proibido".)
2. **L41 "Operação continua centralizada na admin da Matriz"**. Hoje a operacao e por cargo e por filial vinculada (operador escreve so nas filiais vinculadas: ARQ §4.1; spec §3.1 L81) e por empresa (a admin e DA empresa: ARQ §4.1). Nao ha "admin da Matriz".
3. **L38 "Relatórios acessíveis por link com senha de acesso (sem conta)"** esta certo no efeito, imprecisa no mecanismo: o link e a porta da empresa `/r/<slug>/relatorios/**`, e a senha e conferida no banco, por empresa (ADR §20.2 itens 1, 3, 6; AUTH:98-104). Contado como erro de precisao, a reescrever junto com §3.

ORIGEM:
1. L39 "As 3 planilhas entram uma única vez... Até o go-live, desenvolvimento e demonstrações rodam com dados fictícios" (a carga global ja aconteceu; F4; CLAUDE.md regra 2 "carga de go-live"). O que continua vivo dentro de L39 e a Emenda F7 (import de startup por filial, so Substituir tudo; CLAUDE.md regra 2).
2. L51 a justificativa datada "decisão de 09/07/2026 ... tentação da planilha viva" (a regra vive; a historia e origem).

## §3 Usuarios e perfis (L53-67) — 9 ERRADO · 3 ORIGEM

Continua verdade:
- L55 duas portas (login com cargo; senha de acesso sem conta): ARQ §4 titulo "duas portas", §4.5.
- L59/L60 "escrever depende do cargo e do vinculo de filiais": ARQ §4.1.
- L66 "sem auto-cadastro; convite gerado por administrador": o app so convida (AUTH convite.ts), ressalva abaixo.
- L65 "revoga individualmente; rotulo": ADR §20.2.3 (tres funcoes de gestao por empresa).

ERRADO:
1. **L59 coluna "Como entra": "obrigatoriamente `@wap.ind.br`, `@stefanini.com` ou `@latam.stefanini.com`"**. Os dominios sao dado DA EMPRESA (`empresa_dominios`, 0218), lidos por `dominios_da_empresa`, escritos so pela plataforma (aba Dominios, 0244); o trigger `handle_new_user` le a tabela desde 0222. ARQ §4.1 (paragrafo de abertura); ADR §22.2.2; ADR §26.2.3; AUTH:`dominios-email.ts` ("RETRATO da WAP so para a ajuda").
2. **L59 "todo perfil ativo lê tudo"** (tambem L59 coluna "O que pode"). Desde a F66 le o da EMPRESA dele (toda policy cita `empresa_id = any (array (select public.<fn>()))` em AND com o piso). ARQ §4.1 "Piso de leitura"; ADR §16.
3. **L60 Visualizador: "Senha de acesso no link dos relatórios ... rotas de relatório (ao vivo, snapshots, histórico)"** omite que o acesso e por empresa e por outra rota (`/r/<slug>/relatorios/**`) e que sai por lista branca sem nome de pessoa nem pendencias. ADR §20.2.5-6, §21; README "A porta publica por empresa (F68)".
4. **L64 "Todas as senhas dão o mesmo nível de acesso (todas as filiais, sem escopo)"**. Cada senha e DA empresa (`senhas_acesso.empresa_id`, F64; a sessao vale na porta da empresa): "todas as filiais da empresa da senha". ADR §20.2 itens 2-3.
5. **L65 "cria quantas quiser"**. Teto de 5 senhas ativas por empresa (`k_max_ativas constant int := 5`, MIG 0211:39 e :121; ADR §20.2.3 "K = 5 ativas por empresa").
6. **L66 "Lista única em `src/lib/auth/dominios-email.ts`"**. O arquivo e so o retrato da WAP para a ajuda; nenhum formulario/validator/action/query o le (AUTH:`dominios-email.ts`, `espelho-dominios.test.ts`). A fonte e a tabela `empresa_dominios`.
7. **L66 "trava no banco pela migration `0041`"** como vigente. A 0041 foi substituida: o gatilho le a tabela desde a `0222` (sem dominio literal no corpo) e, depois da contracao, so cria o perfil (`0223`). ADR §22.2.3; AUTH `dominios-email.ts`.
8. **L67 "cookie httpOnly assinado após validar contra `senhas_acesso` (hash scrypt)"**. O cookie `wap_view` e o envelope HMAC foram REMOVIDOS (F68/F68B: AUTH:98-104 "view-cookie.ts REMOVIDO", "senha-sessao.ts REMOVIDO"); a sessao e uma linha de `sessoes_visualizador` com token opaco (hash sha-256 guardado), valida 24 h no banco. ADR §20.2.2.
9. **L67 "hash scrypt" / "validadas ... no servidor"**. A senha e conferida DENTRO do banco, bcrypt do pgcrypto custo 10 (`relatorio_publico_abrir`, 0212; gestao 0211:11 e :80); o app nao le mais o hash; senha scrypt antiga "formato_antigo" nao abre (0211:16 e :105). ADR §20.2.3. (Nota: a frase final de L67 "Visualizador nunca recebe credencial do banco" continua verdade: a porta usa a chave anon e funcoes `security definer`, sem service role: ADR §20.2.1.)

ORIGEM:
1. L59 "A pessoa da Matriz que controla o estoque hoje" (estado de julho).
2. L62 "Decisões atualizadas em 09/07/2026 (substituem a versão anterior 'login para todos')" (historia da spec).
3. L66 "Emenda de 22/07/2026: ... equipe terceirizada da Stefanini passou a operar" (decisao datada; vale como historico do dominio, nao como regra).

## §3.1 Os quatro cargos e o vinculo de filiais (L69-105) — 18 ERRADO · 2 ORIGEM

Continua verdade (com fonte):
- A hierarquia dev ⊃ admin ⊃ operador ⊃ consulta e o enum `papel_usuario` (ARQ §4.1 titulo; AUTH).
- L81-82/L93 operador escreve so nas filiais vinculadas; consulta nao escreve: ARQ §4.1 "Escrita, por cargo".
- L83 estornar, L84 snapshot, L85 administracao (usuarios, senhas, filiais, motivos, itens, kits): ARQ §4.1 (`/admin/**` so dev/admin).
- L94 transferencia: basta vinculo na filial de origem (a filial destino e da mesma empresa; transferencia para filial de outra empresa e recusada, README F65/`integridade_tenant.sql` D4 e MATRIZ-REGRAS R-ACC-98 evidencia). Acrescentar "da mesma empresa".
- L98 apagar conta = perfil arquivado + conta removida: ARQ §4.3.
- L99 encerrar sessoes com janela de ~1h; autoprotecao "ninguem age sobre o proprio acesso": ARQ §4.3 ("Ninguem age sobre o proprio acesso").
- L100 trilha `eventos_admin` insert-only: ARQ §4.3; README F67C R-ACC-140 (a trilha agora grava a empresa ALVO).
- As duas excecoes (colaboradores e itens: operador INSERE): ARQ §4.1 "Duas excecoes".

ERRADO:
1. **L75 "dev ⊃ admin ⊃ operador ⊃ consulta" apresentada como quatro cargos atribuiveis**. O dev e a PLATAFORMA (`plataforma_admins`), nao e membro de empresa (CHECK `membros_sem_cargo_dev`), e o cargo dev nao se concede por empresa; os cargos POR EMPRESA sao tres (`CARGOS_CONCEDIVEIS = ['admin','operador','consulta']`, `src/lib/auth/papeis.ts:45`). A hierarquia segue valendo so para NAVEGAR. ADR §23.2 itens 1, 2, 5.
2. **L79 "Ver todas as telas e todas as filiais"** (4 cargos): todas as filiais DA empresa escolhida da sessao. ARQ §4 emenda F70; ADR §24.2.
3. **L81 "todas as filiais"** (Desenvolvedor, Administrador): todas as filiais DA EMPRESA ("a empresa da filial e testada antes do cargo"). ARQ §4.1 "Escrita, por cargo"; `pode_escrever_unidade`, ARQ §4.2.
4. **L82 idem** (lancar itens, pendencias, termo): mesma correcao.
5. **L88 "Conceder ou revogar o cargo Desenvolvedor — e alterar, desligar ou apagar quem é Desenvolvedor"** na coluna Desenvolvedor. Conceder/tirar a plataforma e SO por migration (RUNBOOK Anexo F69B); nenhuma empresa gere a conta da plataforma, nem ela mesma. ADR §23.2 item 5 (R-ACC-184); README F69B.
6. **L92 "nenhum recorte de leitura foi criado (o relatório consolidado depende disso; ADR-001)"** e "A ADR-001 continua valendo no que decidiu sobre leitura" (L71). Falso desde a F66: toda policy de tabela com `empresa_id` recorta a leitura pela empresa. ARQ §4.1 "Piso de leitura"; ADR §16 (F66). O Consolidado agora e da empresa (ADR §24.2 item 5; MATRIZ-REGRAS R-ACC-100).
7. **L92 "perfil desativado, ou arquivado, não lê nem escreve (migration 0070)"** com a habilitacao em `profiles.ativo`. Desde a F62 o cargo e o `ativo` moram em `membros` (`profiles.papel/ativo` congelados); ha um terceiro estado, "encerrado" (`membros.encerrado_em`, 0242, F70C). ARQ §4.1 abertura e §4.6; ADR §15.2.
8. **L93 "Desenvolvedor e Administrador escrevem em todas as filiais sem precisar de vínculo"** e "zero vínculo fecha toda escrita": o vinculo e da MEMBERSHIP (`operador_filiais.membro_id`/`empresa_id`, FKs compostas); "todas as filiais da empresa". ARQ §4.1; ADR §15.2.3.
9. **L95 "profiles.ativo = false + ban no Supabase Auth"**. Desativar e `membros.ativo = false` NA EMPRESA; o ban do Auth so entra quando a conta fica sem vinculo ativo em empresa nenhuma (regra do login desejado, `login-desejado.ts`, 0246). ARQ §4.6; ADR §22.2.4, §26.2.4.
10. **L96 "o sistema nunca fica sem alguém de nível administrador ativo (Desenvolvedor conta nessa contagem)"**. A trava e POR EMPRESA e conta so o `admin` ativo da empresa; a plataforma NAO conta. ADR §23.2 item 3 (R-ACC-183); ARQ §4.3 ("a trava do ultimo administrador conta POR EMPRESA"). Tambem "Não existe trava de último Desenvolvedor" perde o sentido (dev nao e cargo de empresa).
11. **L97 "trigger `profiles_guarda_dev` (migration 0073)"** como a rede do dev. Desde a F62 existe tambem `membros_guarda_dev` (0153), e desde a F69B o dev sai de `membros`; a guarda de `profiles` reconhece dev pela membership tambem. ARQ §4.3; ADR §15.3, §23.2.
12. **L101 "nove checagens de integridade ... a nona é da F24"** e "só para o cargo Desenvolvedor". Hoje a lista `CHECAGENS` tem 13 chaves (`src/lib/queries/dev.ts:217-337`, contagem de `chave:`), mais a 14a `login_divergente_do_vinculo` em `CHECAGENS_DE_DIAGNOSTICO` fora do alarme (dev.ts:338; ARQ §4 emenda F70C). (ARQ §4.4 ainda diz "doze": defasagem tambem la, achado lateral.) E o acesso e da plataforma (exigirDev, `acesso.ts:351`).
13. **L102 "resetar o acervo ... de uma filial ou do sistema inteiro" e confirmacao pela frase `RESETAR TUDO`**. Desde a F67 (`0190`) o "tudo" e toda filial DESTA empresa, com a confirmacao `RESETAR TUDO — <N> ATIVOS` (ou `<N> LANÇAMENTOS`); toda ferramenta recebe `p_empresa`; "Nenhum alcance multi-empresa existe". ARQ §4.4.
14. **L103 "visualizador não tem conta e alcança apenas `/relatorios/**` por senha"**. A rota e `/r/<slug>/relatorios/**` (a antiga `/relatorios/**` sem operador responde 308 para a porta da WAP). ADR §20.2 item 6; AUTH:98-99.
15. **L103 "o caminho do visualizador não muda — nem na F21, nem na F22"**. Mudou na F68 e F68B. ADR §20, §21; README F68.
16. **L104 "funções `papel_atual()` / `e_admin()` / `e_dev()` / `pode_escrever()`"**. `e_dev()` saiu na F67 (0193: "sem consumidor"); `papel_atual()` virou so o PISO e so vale pareado com o recorte da empresa; o cargo de decisao e `papel_na_empresa(p)` e `e_admin_na`/`e_dev_na`/`pode_escrever_na`/`pode_escrever_unidade`. ARQ §4.1-4.2 (0185-0193).
17. **L104 "`profiles.papel`/`profiles.ativo`"** como onde o cargo mora. Mora em `membros(empresa_id, profile_id, papel, ativo)`; as duas colunas de `profiles` sao legado congelado. ARQ §2 (linha profiles e membros), §4.1; ADR §15.2.
18. **L104 "cargo, status e vínculos também são gravados por RPC (`definir_papel_usuario` ... `encerrar_sessoes_usuario`)"** sem a empresa. Desde a F67 (0189) as cinco RPCs recebem `p_empresa` como 1o argumento e `exigir_gestao_de(p_empresa, alvo, papel)`. ARQ §4.3.

ORIGEM:
1. L71 "com todo logado podendo tudo ... não havia como desligar um usuário" (estado anterior a F21; motivo da emenda).
2. L105 "Backfill do deploy: todos os usuários existentes viraram administrador com vínculo em todas as filiais ativas" (evento do deploy F21).
Observacao: L73 (motivo da emenda F22) e historico de decisao valido, nao contado.

Lacunas (nao contadas como erro, a acrescentar na F71): estado "encerrado" e "Tirar da empresa" (ARQ §4.6); aba Dominios (ADR §26.2.3); seletor de empresa e contexto da sessao (ADR §24); marca da empresa (ADR §25); conta da plataforma ("suporte do sistema", ADR §26.2.6); `/dev` com "lista das contas do suporte".

## §4 Conceito central, estados e transicoes (L107-174) — 1 ERRADO · 3 ORIGEM

Continua verdade (quase tudo; a maquina de estados nao mudou com a virada multiempresa):
- L109-125 conceito: ARQ §1 (movimentacao -> trigger -> ativo, estoque, relatorio).
- L127-141 os 9 estados e L129 ciclo (F34): ARQ §3 e `status_apos_movimentacao` (0109); README/CHANGELOG.
- L145-166 tabela de transicoes e "16 tipos": ARQ §3 ("16 tipos de movimentacao ... 0108/0109").
- Emendas F14 (L168), F15 (L170), F34 (L172), F36 (L174): ARQ §3; `status_tem_detentor` (0110). Nenhuma mexe com empresa. `transferencia` (L162) continua "muda a filial" (dentro da empresa: MATRIZ-REGRAS R-ACC-98).

ERRADO:
1. **L145 titulo "fonte: migration `0004_maquina_estados.sql`"**. A definicao vigente de `status_apos_movimentacao` e `aplicar_movimentacao` vem de recriacoes sucessivas (ultima 0109) e `aplicar_movimentacao` foi decomposta na 0150; "parta sempre da ultima de cada uma" (ARQ §3). A 0004 e a origem, nao a fonte.

ORIGEM:
1. L111 "Hoje as planilhas mantêm o estado ... e os eventos ... separados" (descricao do processo de planilha).
2. L131-141 coluna "Equivale hoje a" (Estoque/Guardada, Remanejo/Saida, Validar/Devolvido, RT Wap/Posse Wap/Defasada...): vocabulario das planilhas; a propria nota L143 diz que e vocabulario do import. Hoje esse De->Para e DADO por empresa (`import_termos_estado`, 17 estados, F56 0139; empresa_id pela F64): spec §5 L209. Contado como 1 bloco.
3. L174 "21 movimentações em produção" (contagem de producao do dia da F36).
Nota de exemplo: o diagrama L115-123 usa `WAP0004491` e "João/Logística"; o prefixo e a regua sao da empresa (`src/lib/patrimonio.ts:1-3`). Exemplo, nao contado.

## §5 Modelo de dados (L176-215) — 12 ERRADO · 8 ORIGEM

Continua verdade:
- L178 "Schema completo nas migrations (fonte da verdade desde a F1)": CLAUDE.md "Documentos-fonte" 3.
- L182-183, L185, L188-189, L192-193 (`movimentacoes`, `relatorios_gerados`, `lancamentos_item`, `anotacoes`, views/RPCs): corretos nas regras (imutabilidade 0081; doutrina 0027), com a ressalva geral de que ganharam `empresa_id`.
- L186 `estoque_minimo` e L187 kit como copia: sem mudanca.
- L190 modelo hibrido colaborador_id, `colaborador_chave`: sem mudanca.
- L213 service tag obrigatoria no cadastro manual (F15): sem mudanca.
- L215 unidades: ok (F56).

ERRADO:
1. **L181 `ativos` "patrimônio normalizado (único)"**. A identidade e POR FILIAL: indice unico `(filial_id, patrimonio, coalesce(service_tag,''))` (MIG 0091:71-76; comentario do indice: "identidade do ativo POR FILIAL ... Era global desde a 0003"). O mesmo par em outra filial coexiste e vira "conflito entre filiais" (CLAUDE.md regra 2). Spec precisa dizer tambem que `ativos` leva `empresa_id` (F64).
2. **L183 `profiles` "com nome, cargo (`papel`) e habilitação (`ativo`) — §3.1, migration 0061"**. Cargo e habilitacao estao em `membros` desde a F62; `profiles.papel/ativo` congelados. ARQ §2 (linha profiles); ADR §15.2.
3. **L184 `senhas_acesso` "hash (scrypt)"**. Hash bcrypt do pgcrypto, conferido no banco (0211/0212). MIG 0211:11 e :80; ADR §20.2.3.
4. **L184 "Validadas exclusivamente no servidor"**. Validadas exclusivamente NO BANCO pela funcao `relatorio_publico_abrir`, pelo `anon`, sem o app ler o hash. ADR §20.2.1 e 3.
5. **L186 `itens` "nome (único, case-insensitive)" e estoque_minimo "comparado com o estoque consolidado de todas as filiais"**. Unico POR EMPRESA (`itens_nome_chave_uidx`, R-ACC-99, MATRIZ-REGRAS:1201); o consolidado e o da empresa (a leitura e recortada pela empresa, ARQ §4.1).
6. **L187 `kits_modelos` "`nome` (único, case-insensitive)"**: `kits_modelos_nome_uidx` e por empresa (R-ACC-99).
7. **L190 `colaboradores` "índice único sobre `nome_chave`" e "duas pessoas reais com o mesmo nome normalizado não cabem no cadastro"**: `colaboradores_nome_chave_uidx` e por empresa (R-ACC-99); a colisao e dentro da empresa.
8. **L191 `tipos_item` "`slug` (único) ... Semeada com os 7 slugs"**: `tipos_item_slug_key` e por empresa (R-ACC-99), a tabela tem `empresa_id` (0162:10, :94). Como uma empresa nova recebe seus tipos: PENDENCIA (nao verificado; 0114 semeia so a empresa existente em 09/2026).
9. **L207 "formato canônico = PREFIXO + 7 dígitos com zeros à esquerda"**. A regua e DA EMPRESA: `empresas.patrimonio_digitos` (1 a 12, default 7); `formatoPatrimonio(digitos, sigla)` obrigatorio, sem padrao. `src/lib/patrimonio.ts:1-3, 20-23, 41-52`; ADR §25 (F70B).
10. **L209 Emenda F56 "um índice único garante que nome e apelido nunca colidam entre filiais"** e as contagens "7 prefixos, 5 categorias, 17 estados". O unico e a diagonal nome x apelido sao POR EMPRESA (R-ACC-102, MATRIZ-REGRAS:1204; 0173); as quatro tabelas de vocabulario tem `empresa_id` (README F64). As contagens 7/5/17 sao as linhas da WAP (PENDENCIA se valem para outra empresa).
11. **L211 "quem é único no banco é o par patrimônio + service tag"** (global). E unico por filial (MIG 0091 acima).
12. **L211 "Dois ativos com o mesmo patrimônio e ambos sem service tag não podem coexistir — a importação acusa como inconsistência"**. Dentro da MESMA filial nao coexistem (indice); em filiais diferentes coexistem e a importacao NAO bloqueia: o par vira pendencia "conflito entre filiais" em `/pendencias` (CLAUDE.md regra 2: "A linha cujo par ja existe em OUTRA filial nao bloqueia o import"). ARQ §4.4 ("o conflito e DENTRO da empresa", 0191).

Lacunas (nao contadas como erro): a lista de tabelas nao traz `empresas`, `membros`, `plataforma_admins`, `empresa_dominios`, `sessoes_visualizador`, `porta_tentativas` (ARQ §2 traz as tres primeiras; 0218, 0209/0210 as demais); nao diz que as 20 tabelas de negocio tem `empresa_id` sem default (F64/F67C, README); `filiais` (L180) nao cita `empresa_id` nem slug unico por empresa (0155, 0170).

ORIGEM:
1. L180 slugs de exemplo da WAP "(`matriz`, `cd-afonso-pena`, `linhares`, …)".
2. L180 "resolve a dúvida CE Serra/Serra Park/Eusébio sem travar o desenvolvimento".
3. L190 volumes de producao "1.420 registros ... 956 grafias ... 903 pessoas" (dia da F37).
4. L199 De->Para de motivo de saida com as grafias das planilhas ("Nova Contratação", "Toca", ...).
5. L201 De->Para de motivo de devolucao ("Deligamento", "Emprétimo", ...).
6. L205 "filial no sistema = unidade/site nas planilhas".
7. L207 casamento de variantes `WAP4491 ≡ WAP0004491 ≡ 4491` na importacao (vocabulario de planilha).
8. L215 "Ampliado em 15/07/2026 com os valores reais da planilha — pergunta 1 da §13".

## §6 Modulos e telas (L217-291) — 8 ERRADO · 2 ORIGEM

Continua verdade (os fluxos): item 3 Ativos (L221), item 4 Nova movimentacao e facilitadores/kits/troca-upgrade F12/F26 (L222-223, L277-279), item 7 Versoes (L226), F11 lista de movimentacoes (L231-233), F42 telas de item (L235-270), F37 colaboradores/tipos (L281-285 salvo o item 8 abaixo), F38 acessorios (L287-289), F7 import (L291: Substituir tudo por filial, backup, confirmacao pelo nome; CLAUDE.md regra 2). Fontes: ARQ §10 (mapa), README, CHANGELOG.

ERRADO:
1. **L219 Login "Sem cadastro aberto"**. O app so convida, mas o cadastro publico do Supabase esta LIGADO nos dois projetos (medido na F69): quem barra o dominio e o trigger do banco, nao a ausencia de cadastro. `src/lib/auth/dominios-email.ts` (comentario "O cadastro público do Supabase está LIGADO"); ADR §22.2.3.
2. **L224 Relatorios: "`/relatorios/[filial]`" como a pagina ao vivo para todos**. O operador logado usa `/relatorios/[filial]`; o visualizador usa `/r/<slug>/relatorios/**` com o ao vivo por 25 pedidos fechados (F68B). `resolverAcessoRelatorio` so devolve modo operador (`src/lib/auth/acesso.ts:522-528`). ADR §20, §21; README F68/F68B.
3. **L225 Administracao: "convidar/gerenciar usuários (só os domínios da §3)"**. Dominios sao da empresa; a aba "Domínios" de Administracao › Usuarios; "Tirar da empresa". ADR §26.2; README F70C. Alem disso "exportar backup CSV" (L225): PENDENCIA (nao localizei tela de exportacao de backup em `src/app/(app)/admin/**`; so `importar` cita backup).
4. **L227 Desenvolvedor `/dev` "visível e alcançável só pelo cargo Desenvolvedor"**. E o cargo da plataforma (`exigirDev` exige `papel === 'dev'`, `acesso.ts:351-356`), que nao e atribuivel por empresa; o `/dev` ganhou a lista de contas do suporte do sistema e a 14a checagem (ARQ §4 emenda F70C).
5. **L229 mesa de conflitos: "Todo logado ATIVO lê a mesa"**. Le o da empresa; e o conflito e dentro da empresa (agrupamento por empresa da filial, `p_empresa` na RPC). ARQ §4.4 ("Desde a F67 (0191) o conflito é DENTRO da empresa").
6. **L275 "Todo cargo continua lendo tudo (§3.1)"** (F25). Le tudo da empresa. ARQ §4.1.
7. **L275 "`/relatorios/gerados` ... o arquivo é global e contém os relatórios consolidados"**. O arquivo e DA EMPRESA: chave de versao com `empresa_id` (0171; R-ACC-100: "O Consolidado da empresa A não 'supera' o da B"; `src/lib/relatorios/versao-snapshot.ts`).
8. **L283 "Criar colaborador é a única escrita de cadastro aberta ao cargo Operador"**. Desde a F41 `itens` tambem (INSERT por `pode_escrever()`), como a propria spec diz em §5 L189 e ARQ §4.1 ("Duas exceções, e só duas"). Contradicao interna.

ORIGEM:
1. L221 "caso real nos dados: 10 celulares WAP0006026–0006035 numa única entrada".
2. L222 "como no chamado 5065 dos dados".

Lacunas de telas (nao contadas): seletor "Empresa" no topo com 2 ou mais empresas (ADR §24.2.8; F70); cara da empresa (sigla/cor/regua, aviso no lugar do botao "Gerar termo" quando a empresa nao tem modelo: ADR §25; `empresas_com_modelo_de_termo()` hoje so a WAP, MIG 0192:30-38); porta publica `/r/<slug>`; filtro de filial por slug unico so dentro da empresa (ADR §24.2.5).

## Resposta por tema da tarefa (onde cada eixo aparece em §1-§6)

- **Sistema "da WAP" como universo**: L1-L7 (escopo), L13, L41, L50, L59, L66, L180-181, L207.
- **Cinco filiais como universo**: nenhum numero "cinco" em §1-§6 (a spec fala "todas as filiais"); o problema e "todas as filiais" sem "da empresa" em L79, L81, L82, L93, L64, L186. (ARQ §2 tabela `motivos · filiais` ainda diz "5 filiais oficiais": defasagem lateral fora do recorte.)
- **Identidade do ativo sem a empresa**: L181, L211 (x2); lacuna em §5 (nenhuma tabela cita `empresa_id`).
- **Visualizador**: L38, L60, L64, L65, L67 (x2), L103 (x2), L184 (x2), L224.
- **Acesso/cargos/leitura**: L59, L75, L79, L81, L82, L88, L92 (x2), L93, L95, L96, L97, L104 (x3), L183, L227, L229, L275, L283.
- **Dominios de login**: L59, L66 (x2), L219, L225.
- **Storage**: nenhum erro em §1-§6 (a spec nao cita buckets nesse trecho; o Storage por empresa, F67B, esta em §8.1/§9, fora do recorte). Lacuna: ADR §18.
- **Termo**: nenhum erro em §1-§6 (o termo esta em §8.1/§10.3); em §5 L180 a `cidade` que assina o termo e verdade, e a lacuna e que so a WAP tem modelo (MIG 0192:30-38; ADR §25).

## Achados laterais (fora de §1-§6, para a Frente certa)

- CLAUDE.md (raiz), bloco "Modelo de acesso": diz "hash `scrypt` nativo" e que as queries do visualizador "rodam no servidor com o client administrativo (`resolverAcessoRelatorio`)". Ambos defasados: AUTH:98-104 e `acesso.ts:522-528` mostram bcrypt no banco e porta anon. A raiz nao foi lida como alvo; so registro.
- ARQ §2 (tabela, linha `motivos · filiais`) "5 filiais oficiais"; ARQ §4.4 "doze checagens" (CHECAGENS tem 13, dev.ts:217-337).
