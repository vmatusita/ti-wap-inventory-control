# PLAN-F69 — Identidade e governança de contas por empresa (com as contas dev ainda em `membros`)

*01/12/2026 · ordem: `docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md` · branch
`f69-identidade-por-empresa` · versão `1.78.0` · migrations `0218`–`0223`.*

Este é o gabarito da fase: escrito ANTES do primeiro commit que toca `supabase/`, `src/` ou `scripts/`, e é contra ele
que a revisão adversarial lê o código. O "antes" dos dois bancos está em `docs/f69-evidencias/antes/` (só contagem,
nome e texto de esquema, configuração e hash).

**SHA de código congelado:** **`2b5d658f`** (`2b5d658fa9b6473d4b25786a75d24a731c3bea06`, 01/12/2026 11:06 -03 — o último
commit que toca `src/**`, `scripts/**` ou `supabase/**`, depois da revisão adversarial e das correções dela; o CI do PR roda
sobre ele). Depois dele, só `docs/**` e `CHANGELOG.md`.

---

## 1. Os 15 fatos, remedidos (01/12, 09:00–09:35)

| # | O cabeçalho dizia | Medido | Divergência |
|---|---|---|---|
| 1 | `main` em `c1a186af`, 1.77.0, última migration `0217`; F69 = `0218`+, `1.78.0`. A ficha diz `0169`–`0170` | `package.json` 1.77.0; última `0217_contracao_tentativas_senha.sql`; ledger dos dois bancos termina em `contracao_tentativas_senha` | **ficha velha** (numeração de 04/09) — esta fase é `0218`–`0223` |
| 2 | os dois `ACTIVE_HEALTHY` | os dois `ACTIVE_HEALTHY` (PG 17.6 produção, 17.11 ensaio) | — |
| 3 | produção: 1 empresa · 17 perfis (3 arquivados) · 14 contas · 0 banidas · 17 memberships · 0 em 2 empresas · dev 2, admin 2+1, operador 5+2, consulta 5 · plataforma 2 · 25 vínculos (6 dev) | idem, número a número (`antes/catalogo-e-contagens.txt`) | — |
| 4 | ensaio: 5 perfis = 5 contas = 5 memberships (admin 1+2, operador 1, consulta 1) · plataforma 0 | idem; **e 1 conta banida** (`banned_until` no futuro), que o cabeçalho não contava | +1 conta banida no ensaio (uma das 2 admins inativas — o ban global de hoje) |
| 5 | `handle_new_user` = corpo da `0153`, md5 `6d766504…` nos dois; redefinido em 0001/0041/0057/0153; 0038/0041 têm `revoke … handle_new_user()` | md5 `6d766504686456ce57926bcbd165dc7c` nos dois; `proconfig search_path=public`; redefinições em `0001:18`, `0041:25`, `0057:108`, `0153:174`; revokes em `0038:17`, `0041:47`, `0057:136`; gatilho `trg_on_auth_user_created` só na `0001` | — (e o `0057` também tem revoke) |
| 6 | 46 `insert into auth.users` em 35 roteiros + `scripts/seed.ts` | **46 em 35** (as duas buscas, literal e regex) + `scripts/db/rodar-roteiros.sh:75-79` (a conta `ci@wap.ind.br`, que os roteiros usam como "perfil ativo mais antigo") + `scripts/seed.ts:1405/1427/1451` (cria pelo Auth e ATUALIZA a membership do gatilho) + `scripts/smoke/persona.ts:146` (personas do ensaio) | **+2 lugares** que contam com a membership do gatilho: `rodar-roteiros.sh` e `persona.ts` (§7) |
| 7 | convite: conta nova → `generateLink('invite')` + RPCs; existente → `generateLink('recovery')`, sem vínculo; só "alvo não é dev" por `perfilPorEmail` | idem (`actions/admin.ts:96-221`, `236-270`, `284-324`) | — |
| 8 | o que é da CONTA: ban global (`:561`), recuperação, troca de e-mail só no Zod, apagar/encerrar já recusam conta de outra empresa (`0189`) | idem; e mais um: `alvoLegivel` (`actions/admin.ts:428-433`) chama `getUserById` só para nomear o alvo na trilha | +1 chamada ao Auth não listada (§4) |
| 9 | `queries/admin.ts`: 10 exportadas (ficha: 9), `listUsers` ×2, 5 leituras com a legada, `.from` de 8 relações, 11 importadores | **10** exportadas; `listUsers` ×2 (`:112`, `:269`); **5** usos de `EMPRESA_LEGADA_ID` (`:163`, `:164`, `:291`, `:340`, `:346`) + o import; `.from` 18 = profiles 4, membros 4, filiais 3, operador_filiais 2, unidades_apelidos 2, motivos 1, senhas_acesso 1, v_estoque_atual 1; **11** importadores | a ficha diz 9 funções e 6 relações (`unidades_apelidos` e `v_estoque_atual` de fora) |
| 10 | Auth administrativo: admin.ts generateLink×2, getUserById×1, updateUserById×1; dev.ts deleteUser×1, updateUserById×2; queries/admin.ts listUsers×2, getUserById×1; censo `superficie-admin` 6 arquivos | **10 chamadas** idem; `superficie-admin.test.ts` declara **7 arquivos** (`DECLARADOS`), o cabeçalho dele diz "8" | o censo tem 7 arquivos, não 6; fora de `src/`, `scripts/seed.ts` e `scripts/smoke/persona.ts` também usam o Auth administrativo (só ensaio) |
| 11 | `profiles`: "atualiza proprio perfil" (UPDATE) e "leitura operador" (SELECT, `papel_na_empresa(empresa_legada()) is not null`, única de `k_piso_legada`); 62 policies; 19 com piso; 55 com conjunto | qual vivo `(( SELECT papel_na_empresa(empresa_legada()) AS papel_na_empresa) IS NOT NULL)` (md5 `8c3b2187…`); 62 policies (md5 `cee318f5…`, iguais nos dois); `k_piso_legada = ['profiles']` (`catalogo_policies.sql:397`) | — |
| 12 | 9 funções com `empresa_legada()` (1 desta fase, 7 F69B, 1 permanente); 4 citam `e_plataforma()`; 125 funções, 74 secdef, 2 por anon; índice de e-mail em `auth.users` | 125 · 74 · 2 por anon (md5 do TSV `9500b2f5…`, iguais nos dois); índices `idx_users_email` e `users_email_partial_key` | **a ficha** põe as contas dev fora de `membros` nesta fase (nota F66B) — a decisão 01/12-3 manda isso para a F69B |
| 13 | senhas: 5 scrypt ativas + 1 bcrypt revogada; `listarSenhasAcesso` pelo admin sem empresa; Zod 8 chars/72 bytes; teto 5; comentário de scrypt | produção 5 scrypt (ativas) + 1 bcrypt (revogada); ensaio 1 scrypt + 1 bcrypt (as 2 revogadas); comentário velho em `testar-senha-dialog.tsx:23` | — |
| 14 | 286 arquivos de teste · 9.202 casos; 69 roteiros · 1.432 asserções; injetor 205/205, quarentena 2 | teto `mutacoes.test.mts:373` = 205; 207 `id:` no arquivo (ativas + quarentena); os números de testes/casos se medem na suíte completa da Frente G | (remedido no fim) |
| 15 | pendências: `VIEW_SESSION_SECRET`, #103, #84 | as duas issues seguem abertas (remedido na Frente G); o #84 segue nos números travados (backup_orfao 12, detentor 1) | — |

**Mais três medições que ninguém tinha feito:**
- **O auto-cadastro está LIGADO nos dois projetos** (`GET /auth/v1/settings`: `disable_signup: false`,
  `mailer_autoconfirm: false`, provedor `email`). Hoje um cadastro público com e-mail de domínio aceito, depois de
  confirmado, nasce **operador ativo da WAP** e lê o acervo inteiro. Depois da contração ele nasce só com o perfil e não
  lê nada. Desligar ("Allow new users to sign up") é do Johnny no painel — pelo código do GoTrue, o convite e o
  `generateLink` NÃO passam pela checagem de `disable_signup` (só o `/signup` passa), então desligar não quebra o
  convite. Pendência no topo do relatório.
- **O `listUsers` do ENSAIO está quebrado** (HTTP 500 — a conta de fixture com tokens NULL, memória de 14/09): a tela
  Administração › Usuários do ensaio mostra hoje o aviso "Não foi possível consultar o Supabase Auth". O caminho novo
  (a leitura de `auth.users` dentro do banco) não depende do GoTrue e mostra e-mail e último acesso de novo.
- **O CI não tem `banned_until` nem `last_sign_in_at` em `auth.users`** (`supabase/ci/bootstrap-auth.sql`: 10 colunas):
  as funções novas que leem as duas colunas precisam delas no bootstrap (§8, decisão 8).

## 2. A tabela-verdade de `src/lib/queries/admin.ts`

| Função | Lê HOJE (relação · client · filtro de empresa) | Quem chama (arquivo:linha · guarda) | Lê DEPOIS (relação/RPC · client · `empresaId`) | Prova |
|---|---|---|---|---|
| `listarUsuarios()` | profiles (sessão, sem filtro) · membros e operador_filiais (sessão, **legada**) · `listUsers` (admin, projeto inteiro) | `admin/usuarios/page.tsx:88` · `admin/layout.tsx` (`eAdmin`) | `listarUsuarios(empresaId)`: membros + operador_filiais (sessão, `.eq('empresa_id', empresaId)`), profiles (sessão, `.in(ids)`), RPC `contas_da_empresa(empresaId)` (sessão) | fronteira; régua da lista (§10); `isolamento_tenant.sql` C1–C3 |
| `lerContasAuth()` (interna) | `listUsers` 50×200 (admin) | `listarUsuarios` | **some** | fronteira (`listUsers` em `src/` = 0) |
| `idsDeAdminsAtivos(empresaId)` | membros + profiles (admin, por parâmetro) | `actions/admin.ts:411` (`carregarAlvo`) · `actions/dev.ts:129` | igual (admin) — a trava do último administrador não pode depender de policy (decisão 11) | fronteira (lista do admin) |
| `perfilPorEmail(email)` | `listUsers` (admin) + profiles/membros (admin, **legada**) | `actions/admin.ts:138` (convite), `:298` (link) · `exigirAdmin` | **substituída** por `contaPorEmail(empresaId, email)` → RPC `conta_por_email` (sessão) | fronteira; `identidade_por_empresa.sql` (busca) |
| `emailDoUsuario(id)` | `getUserById` (admin) | `actions/dev.ts:67/130/251` · `exigirDev`; (e `alvoLegivel` faz o mesmo à parte) | `emailDoUsuario(empresaId, id)` → RPC `contas_da_empresa` (sessão) filtrada pelo id; fora da empresa → `null` | fronteira (nenhum `auth.admin` em queries) |
| `getEstadoUsuario(id)` | profiles, membros, operador_filiais (admin, **legada**) | `actions/admin.ts:249/410`, `actions/dev.ts:128` | `getEstadoUsuario(empresaId, id)` (admin, a empresa do chamador) — o "antes" das travas de autoproteção não pode depender de policy | fronteira |
| `listarFiliaisParaVinculo()` | filiais (sessão, sem filtro) | `admin/usuarios/page.tsx:89,132`, `dev/page.tsx:99`, `dev/destrutivo/page.tsx:73`, `dev/acoes-export.ts:168` | `(empresaId)`: filiais `.eq('empresa_id', empresaId)` | fronteira |
| `listarFiliaisAdmin()` | filiais, v_estoque_atual, unidades_apelidos (sessão, sem filtro) | `admin/filiais/page.tsx:30` | `(empresaId)`: filiais e unidades_apelidos `.eq('empresa_id')`; v_estoque_atual `.in('filial', slugs da empresa)` (a view não tem `empresa_id` — nota F70) | fronteira |
| `listarVocabularioDeUnidades()` | filiais, unidades_apelidos (sessão, sem filtro) | `actions/admin.ts:610/652`, `actions/unidades-apelidos.ts:56` · `exigirAdmin` | `(empresaId)`: os dois `.eq('empresa_id')` — o vocabulário é por empresa desde a `0170` | fronteira |
| `listarMotivosAdmin()` | motivos (sessão, sem filtro) | `admin/motivos/page.tsx:31` | `(empresaId)`: `.eq('empresa_id')` | fronteira |
| `listarSenhasAcesso()` | senhas_acesso (**admin**, sem filtro, sem o formato) | `admin/senhas/page.tsx:34` | `(empresaId)`: RPC `senhas_acesso_da_empresa(empresaId)` (sessão) — com o `formato` | fronteira; `identidade_por_empresa.sql` (senhas) |

Depois: **0** `listUsers` em `src/`; **0** `EMPRESA_LEGADA_ID` em `queries/admin.ts`; **0** `auth.admin` em
`queries/admin.ts`; todas as 10 exportadas com `empresaId: string` como 1º parâmetro, sem default. Os chamadores passam
`empresaDaOperacao()` (catraca `empresa-legada-catraca.test.ts`, destino F70). Allow-list de `.from` (decisão 12):
**sessão** `filiais, membros, motivos, operador_filiais, profiles, unidades_apelidos, v_estoque_atual`;
**administrativo** `membros, operador_filiais, profiles`. RPCs permitidas: `conta_por_email`, `contas_da_empresa`,
`senhas_acesso_da_empresa`.

## 3. A tabela-verdade do Auth administrativo (chamada a chamada)

| Chamada (hoje) | O que faz | CONTA ou empresa | A regra depois | Quem decide | Como falha |
|---|---|---|---|---|---|
| `actions/admin.ts:161` `generateLink('invite')` | cria a conta + token de convite | conta | só para **conta nova** (a busca no banco diz "não existe") e com o domínio aceito **nesta** empresa | banco (`conta_por_email`) → módulo `convite.ts` | busca falhou → recusa (falha fechada); o Auth falhou → mensagem genérica |
| `actions/admin.ts:242` `generateLink('recovery')` | link que redefine a senha da CONTA INTEIRA | conta | só se o banco disser: membro desta empresa e de nenhuma outra (salvo a plataforma), não é plataforma (salvo a plataforma), alvo dev só por dev desta empresa; ou conta sem vínculo nenhum depois do vínculo (01/12-1) | banco → `convite.ts` | busca falhou → recusa; **nenhum** link sem a resposta |
| `actions/admin.ts:430` `getUserById` (`alvoLegivel`) | e-mail do alvo para a trilha | conta (leitura) | **some**: `emailDoUsuario(empresa, id)` pela RPC `contas_da_empresa` | banco | sem e-mail → nome → id (como hoje) |
| `actions/admin.ts:561` `updateUserById(ban_duration)` | bane/desbane o login da CONTA | conta | banir só quando o banco disser que a conta ficou **sem vínculo ativo**; desbanir só quando ela **não tinha** nenhum antes (reativar, vincular) (01/12-2) | banco (`definir_situacao_na_empresa` / `vincular_conta`) → `conta-compartilhada.ts` | resposta ausente → não bane, registra a falha e avisa |
| `actions/dev.ts:73` `updateUserById(email)` | troca o e-mail de login da CONTA | conta | só depois de `conferir_troca_de_email` (dev desta empresa; conta de outra empresa só a plataforma; domínio aceito nesta empresa; e-mail livre) | banco | a recusa do banco vira a mensagem; o Auth falhou → genérica |
| `actions/dev.ts:165` `deleteUser` | remove a conta do Auth | conta | igual (a `0189` já recusa conta de outra empresa salvo a plataforma) | banco (`apagar_usuario`) | igual (ban de emergência) |
| `actions/dev.ts:199` `updateUserById(ban)` de emergência | bane quando o `deleteUser` falhou | conta | igual (a conta já ficou sem vínculo nenhum: `apagar_usuario` desativa todas as memberships) | banco (`apagar_usuario`) | igual |
| `queries/admin.ts:112` `listUsers` | enumera o projeto Auth | projeto | **some** (`contas_da_empresa`) | banco | aviso "Auth não respondeu" passa a ser "não foi possível consultar e-mail e último acesso" |
| `queries/admin.ts:269` `listUsers` | acha o dono de um e-mail | projeto | **some** (`conta_por_email`) | banco | recusa (falha fechada) |
| `queries/admin.ts:309` `getUserById` | e-mail de uma conta | conta | **some** (`contas_da_empresa`) | banco | `null` ("não sei") |

Depois: `auth.admin` só em `actions/admin.ts` (`generateLink`, `updateUserById`) e `actions/dev.ts` (`updateUserById`,
`deleteUser`) — lista nominal com motivo em `fronteira-admin.test.ts`; **zero** em qualquer outro arquivo de `src/`.

## 4. A tabela-verdade do convite (e do "Gerar novo link de acesso")

A busca `conta_por_email(p_empresa, p_email)` devolve uma linha: `existe`, `conta_id`, `membro_aqui`, `papel_aqui`,
`ativo_aqui`, `perfil_arquivado`, `tem_outra_empresa` (booleano, nunca qual), `alvo_plataforma`, `nunca_entrou`,
`dominio_aceito_aqui`, `sou_dev_aqui`, `sou_plataforma`. O módulo puro `src/lib/auth/convite.ts` decide; o app só executa.

| Caso | O banco devolve | Convidar faz | Mensagem |
|---|---|---|---|
| a busca falhou | erro | **recusa** (falha fechada) | "Não foi possível conferir esse e-mail agora. Tente de novo em instantes." |
| cargo pedido dev, quem convida não é dev desta empresa | `sou_dev_aqui = false` | recusa | `MSG_SO_DEV_GERE_DEV` |
| conta nova, domínio aceito aqui | `existe = false`, `dominio_aceito_aqui` | `generateLink('invite')` → `vincular_conta` (cargo + filiais) → link de convite | "Convite gerado — copie o link" (como hoje) |
| conta nova, domínio NÃO aceito aqui | `existe = false`, `dominio_aceito_aqui = false` | **recusa antes de criar a conta** | "Só e-mails <domínios> podem ser convidados." |
| a conta é da plataforma e quem convida não é | `alvo_plataforma` | recusa | "Esta conta é da plataforma: só a plataforma gera acesso para ela." |
| conta apagada (perfil arquivado) | `perfil_arquivado` | recusa | "Esta conta foi apagada do sistema." |
| conta só desta empresa | `membro_aqui`, `tem_outra_empresa = false` | link de RECUPERAÇÃO, cargo intocado (o reenvio de hoje); alvo dev só por dev desta empresa | "Link de acesso gerado" (+ aviso se desativada) |
| conta desta e de outra empresa | `membro_aqui`, `tem_outra_empresa` | **recusa**, salvo a plataforma (01/12-1) | "Esta conta também é usada em outra empresa: o link de acesso dela só pode ser gerado pela plataforma. A pessoa entra com a senha que já usa." |
| conta só de outra empresa | `membro_aqui = false`, `tem_outra_empresa` | `vincular_conta` (cargo + filiais pedidos) e **nenhum link** (01/12-1); se a conta não tinha vínculo ativo, tira o ban | "Esta pessoa já tem conta no sistema: o acesso a esta empresa foi liberado com o cargo escolhido. Ela entra com a senha que já usa — nenhum link foi gerado." |
| conta sem vínculo nenhum (convite que falhou no meio; cadastro público) | `membro_aqui = false`, `tem_outra_empresa = false` | `vincular_conta` e link de RECUPERAÇÃO (decisão 6); tira o ban se houver | "Link de acesso gerado" |
| domínio da conta existente NÃO aceito aqui (casos de vínculo) | `dominio_aceito_aqui = false` | recusa (o banco recusa de novo no vínculo, 22023) | "Só e-mails <domínios> podem ser convidados." |
| quem convida é a plataforma | `sou_plataforma` | as recusas de "outra empresa" e "plataforma" não se aplicam; o resto igual | — |

"Gerar novo link de acesso" (a linha da tabela) passa pelo MESMO módulo (`decidirLinkDeAcesso`): busca falhou → recusa;
conta inexistente → "Esta pessoa não tem conta no sistema."; não é membro desta empresa → "Esta pessoa não é usuária
desta empresa."; plataforma → recusa (salvo a plataforma); dev → só dev desta empresa; outra empresa → recusa (salvo a
plataforma); senão, o link de recuperação (aviso se desativada).

## 5. A tabela-verdade das TRAVAS

| Trava | Hoje | Depois | Nasce |
|---|---|---|---|
| `src/lib/validators/dominios-sql.test.ts` (nova) | não existe; TS e SQL sem comparação | TS (`DOMINIOS_OPERADOR`) = a SOMA dos seeds de TODAS as migrations para a empresa legada (acrescentar domínio à WAP até a F70 = migration nova + o array TS + o D1 de `dominios_login.sql`) e, no CI, = a tabela; a âncora é `create or replace function public.handle_new_user`; o corpo vigente (`corpo-vigente.mjs`) é uma **LISTA FECHADA de literais** (`'Login restrito …'`, `'nome'`, `'sobrenome'`, `''`) e não tem `like`/`ilike`/`similar to`/`~`/`\|\|` | vermelha (Frente B); endurecida na revisão adversarial (a regra antiga — sem `ilike`, sem `@dominio.tld` contíguo — deixava o domínio voltar partido por `\|\|`: `A-sabotagem/A-literal-por-regex.txt`, as duas metades vermelhas) |
| asserção de catálogo do `handle_new_user` (em `dominios_login.sql`, D0) | não existe | o `prosrc` vivo é a mesma lista fechada de literais, sem `like`/`ilike`/`similar to`/`~`/`\|\|`, e cita `empresa_dominios` | vermelha |
| `src/lib/queries/fronteira-admin.test.ts` (nova) | não existe | allow-list `.from` por client (7 sessão, 3 admin), RPCs (3), `auth.admin` nominal com motivo (admin.ts: 2 métodos; dev.ts: 2; o resto de `src/`: 0) — também por desestruturação, alias e colchete —, `createAdminClient` por alias/namespace e re-exportações, allow-list de importadores de `queries/admin.ts`, a cadeia `.eq('empresa_id', empresaId)` e o `empresaId` USADO, `listUsers` em `src/` = 0, toda exportada com `empresaId: string` 1º e sem default | vermelha; endurecida na revisão (`G-sabotagem/G-fronteira.txt`) |
| trava do link (`src/lib/auth/convite.test.ts` + leitura de fonte em `actions/admin.test.ts`) | não existe | todo `generateLink({ type: 'recovery'` está em `gerarLinkDeRecuperacao`, que recebe uma `DecisaoComLink` do módulo; os chamadores de `gerarLinkDeRecuperacao` são CONTADOS; `generateLink` só `invite`/`recovery`; o 1º argumento de `decidirConvite`/`decidirLinkDeAcesso` vem de `await contaPorEmail(`; resposta ausente → recusa | vermelha; endurecida na revisão (`E-sabotagem/E-link-resposta-forjada.txt`) |
| trava do ban (`src/lib/auth/conta-compartilhada.test.ts` + fonte) | o ban é incondicional (`:561`) | `ban_duration` só dentro de `aplicarLoginNoAuth`, que só recebe uma decisão de `decidirLoginNoAuth` (banir só sem vínculo ativo; desbanir só quem não tinha nenhum; resposta ausente → nada); o mapeamento é um ternário LITERAL; o 2º argumento de `decidirLoginNoAuth` vem do mapeador estrito `respostaDeVinculos`; `'876000h'` proibido fora de `conta-compartilhada.ts` | vermelha; endurecida na revisão (`F-sabotagem/F-ban-ternario.txt`, `F-ban-resposta-forjada.txt`) |
| roteiro `supabase/tests/identidade_por_empresa.sql` (novo; decisão 15) | — | duas empresas fictícias: cargos diferentes, desativar em A não fecha B, admin de A não lista/lê/gere B, convite em B de conta de A vincula, link recusado, busca não revela o cargo em A, último admin por empresa, os três estados do gatilho. **Revisão adversarial (36 asserções verdes na mesa PGlite):** I12 reescrita numa conta SEM membership (a antiga era vácua); I13 (perfil arquivado → P0002); I13b (conta da plataforma: admin de B recusado 42501, a plataforma vincula); I15 reescrita com e-mail que B aceita (a antiga parava na checagem de domínio); I11b (só vínculo INATIVO noutra empresa → `tinha = false`, `tem_outra_empresa = true`); I21 também prova que a plataforma lista as senhas de B onde não é membro; I22b (dev só de A não confere troca de e-mail em B → 42501); I25 (critério 9: toda coluna de autor com FK para `profiles` tem o autor como colega na empresa da linha — o catálogo inteiro — e, sob RLS, o admin de A lê o nome de todo autor da trilha, inclusive colega desativado e de perfil arquivado); E4–E6 (limites da janela: membership que não nasceu com o perfil, conta que já entrou, conta de mais de 10 minutos → 23505) | vermelho (as funções não existem) |
| `dominios_login.sql` | 11 casos contra o gatilho | os 11 + domínio de outra empresa no vínculo + `_`/`%` não são curinga + a tabela (CHECK, seed) + D0 | estendido com a 0218/0222 |
| `isolamento_tenant.sql` | — | perfis de B invisíveis a quem é só de A; busca e lista de B não devolvem nada de A além do booleano | estendido |
| `catalogo_policies.sql` | `profiles` em `k_piso_legada` (6a-bis) | `profiles` sai de `k_piso_legada` para `k_piso_colegas` (6a-ter: a forma `id = any (array (select public.perfis_de_colegas()))`, sem piso, sem legada; a forma EXATA `(id = ANY (ARRAY( SELECT perfis_de_colegas() AS perfis_de_colegas)))`, sem `with_check`); `empresa_dominios` em `k_infra` e `k_sem_select`: **deny-all, sem policy e sem `guarda_empresa`** (decisão 1 — esta linha do plano dizia "policy por `empresas_de_admin`" e foi corrigida na revisão); `k_policies_public` fica em 62 | mesmo commit da migration |
| `catalogo_secdef.sql` / `definer_sem_tenant.sql` | — | +7 nomes em `k_secdef`; as 6 com parâmetro em `k_escopo_ok` (chamam `e_admin_na`/`exigir_gestao_de`) | mesmo commit |
| `integridade_tenant.sql` L4 | — | `handle_new_user` recriada entra no `not in` | mesmo commit |
| `migrations-f38.test.ts` | — | `DA_F38` + `RECRIACOES_AUTORIZADAS` com `0222` e `0223` (`handle_new_user`; já no código) + `novas` (`email_casa_dominio`, invoker) | mesmo commit |
| `superficie-admin.test.ts` | 7 arquivos, motivos | os motivos de `queries/admin.ts` e `actions/admin.ts` reescritos (sem enumeração, sem `getUserById`) | mesmo commit |
| catraca `empresa-legada-catraca.test.ts` | `queries/admin.ts` legada 5 | `queries/admin.ts` 0/0; os chamadores ganham `operacao` (destino F70) | mesmo commit |
| injetor (`mutacoes.mjs`) | 205 | + as mutações da fase (decisão 16); teto **217** (205 − 1 + 8 + 5 da revisão); 217/217 detectadas na mesa | Frente E; revisão |
| `f69_rollback.sql` | — | rb1 compara o catálogo com a cadeia até a `0217` RECONSTRUÍDA no mesmo banco (pega resíduo em objeto que a F68B recria — não é comparação com texto fixo); rb1b compara a policy "leitura operador" de `profiles` com o TEXTO FIXO da `0187`, nos dois estados | revisão |

## 6. O que fica com a ficha e o que esta ordem muda

A ficha F69 do §7 continua sendo o objetivo, menos: (a) a numeração `0169`–`0170` (fato 1); (b) as "nove funções" e as
seis relações da allow-list (fato 9); (c) **a saída das contas dev de `membros`** e o lugar da plataforma na trava do
último administrador (nota F66B/F67) — a decisão **01/12-3** manda isso para a **F69B** (fato 12). Esta ordem acrescenta:
a divisão F69/F69B; o link de acesso e o ban por CONTA (01/12-1, 01/12-2); a troca de e-mail; a lista de senhas por
empresa com o formato; a régua da lista de usuários por hash.

## 7. O censo da contração (fato 6)

Depois da `0223`, `insert into auth.users` cria só o perfil. Tudo o que hoje conta com a membership que o gatilho cria:

| Onde | Inserts | O que muda no commit da contração |
|---|---|---|
| **MEDIDO na mesa (Frente C/E):** dos 35 roteiros, só 4 dependiam de fato da membership do gatilho — `cargo_equivalencia`, `f62_rollback`, `integridade_alarme` (o helper) e `isolamento_tenant` (a 9l, que passou a afirmar o estado contraído) —, mais o operador de CI (12 roteiros acusavam "PRE-REQUISITO" só por causa dele). Os outros 31 criam a membership por `plantar_cargo` ou não precisam dela. | — | o helper só onde a suíte acusou (ata (ii)) |
| **CENSO DO HELPER, MEDIDO (revisão, 01/12):** `vinculo_de_fixture` é usado em **3 roteiros** (`cargo_equivalencia`, `f62_rollback`, `integridade_alarme`) mais o operador de CI — não nos 35 da linha seguinte, que é o censo BRUTO de `insert into auth.users`. | — | — |
| 35 roteiros de `supabase/tests/` (`cargo_dev` 4, `cargo_equivalencia` 2, `cargo_por_empresa` 1, `colaborador_estorno` 1, `colaborador_uso_efetivo` 1, `conflito_entre_empresas` 1, `conflito_filiais` 1, `dev_destrutivo` 1, `dominios_login` 1, `empresa_no_acervo` 1, `empresa_no_vocabulario` 1, `escrita_atomica_ativos_anotacao` 1, `escrita_por_empresa` 1, `f36_detentor` 1, `f37_colaboradores_tipos` 1, `f38_itens_com_ativo` 1, `f41_regularizacao` 1, `f60_recorte` 1, `f62_rollback` 1, `f68b_equivalencia` 2, `imutabilidade_tenant` 1, `integridade_alarme` 3, `integridade_tenant` 1, `isolamento_tenant` 4, `isolamento_viewer` 2, `kit_motivo_da_empresa` 1, `ledger_de_migracoes` 1, `papeis_rls` 1, `reabrir_pendencia_item` 1, `restauracao` 1, `storage_por_empresa` 1, `storage_termo` 1, `termo_bloqueado` 1, `transferencia_item` 1, `vocabulario_import` 1) | 46 | o helper `pg_temp.vinculo_de_fixture(p_conta uuid, p_empresa uuid default null)` em `_asserts.sql` cria a membership que o gatilho criava (empresa legada, operador, ativa) — chamado logo depois de cada `insert into auth.users` que espera a membership; `dominios_login.sql` não (ele testa o gatilho) |
| `scripts/db/rodar-roteiros.sh:75-79` (`ci@wap.ind.br`) | 1 | + a membership na legada (`on conflict do nothing`) |
| `scripts/seed.ts:1405-1452` | (`createUser`) | `update` da membership → `upsert` (empresa legada, cargo, situação) |
| `scripts/smoke/persona.ts:146` | (`createUser`) | idem, se contar com a membership (conferido no commit) |

O roteiro novo (`identidade_por_empresa.sql`) e o `dominios_login.sql` provam o estado CONTRAÍDO (a conta nasce sem
vínculo) e, dentro da própria transação, o estado da EXPANSÃO (o corpo da `0222` recriado, o caso da janela).

## 8. O desenho — as vinte decisões

1. **A tabela de domínios.** `public.empresa_dominios (empresa_id uuid → empresas(id), dominio text, created_at)`, PK
   `(empresa_id, dominio)`. CHECK de forma: `dominio ~ '^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'`
   e teto `char_length(dominio) <= 100` (F66B). Um domínio pode estar em mais de uma empresa (a PK é composta). RLS ligada
   e **nenhuma policy (deny-all)** — *revisado durante a Frente C (ata (i))*: a proposta era a leitura do admin da empresa,
   mas uma policy nova teria de nascer com o piso `e_admin()` em conjunção (a doutrina da F66, classe `e_admin` de
   `k_recorte_classe`) e seria mais uma para a F72 apagar, sem leitor nenhum pela API hoje (o gatilho e as funções da fase
   são `security definer` e leem como dono); a F70 decide a leitura junto com a tela. **Sem `guarda_empresa`**
   (infraestrutura sem escrita pela API, como `membros`/`operador_filiais`/`sessoes_visualizador` — `k_empresa_id_sem_guarda`).
   Classificação: `k_infra`, `k_sem_select`. Seed: os três de `DOMINIOS_OPERADOR` para a empresa legada — as ÚNICAS
   linhas escritas por migration.
2. **O casamento.** `public.email_casa_dominio(p_email text, p_dominio text) returns boolean`, `sql immutable`, INVOKER,
   `search_path = ''`: o domínio começa com `@`; o e-mail em `lower(btrim())` termina EXATAMENTE com ele (`right()` de
   comprimento fixo, sem `like`/`ilike`: `_` e `%` são texto); a parte local não é vazia nem contém `@`. Uma função só;
   quem escolhe o CONJUNTO de domínios é o chamador, explicitamente: o gatilho, "alguma empresa"
   (`exists (… empresa_dominios d where email_casa_dominio(e, d.dominio))`); o vínculo, a busca e a troca de e-mail,
   "esta empresa" (`… d.empresa_id = p_empresa …`). Nenhum NULL vira "todas".
3. **A trava TS↔SQL.** `DOMINIOS_OPERADOR` fica como o ESPELHO da lista da WAP até a F70. `dominios-sql.test.ts` confere
   o TS = o seed da `0218`; o CI (`dominios_login.sql` D1) confere a tabela = o seed (os três, na legada); o corpo vigente
   do `handle_new_user` sem domínio literal. Destino F70: a tela e o formulário de convite leem a lista da empresa da
   sessão (`empresa_dominios`), e o TS deixa de ser fonte.
4. **O `handle_new_user` em duas etapas** (13/11-2). Expansão (`0222`): o domínio pela tabela ("alguma empresa"),
   `search_path = ''`, a mensagem "Login restrito …" sem domínio, a membership legada AINDA criada (o app velho grava o
   cargo por cima dela). Contração (`0223`): só o perfil. **A janela da contração, escrita antes de medir:** (a) o
   deploy do merge pronto e `/api/saude` com `1.78.0`; (b) a Skew Protection da Vercel esgotada — o molde da F67C: 12 h
   depois do deploy, ou a conferência de que nenhum deploy anterior serve (o que der primeiro no `list_deployments`);
   (c) nenhum convite em voo: `eventos_admin` com `acao = 'convite_gerado'` nos últimos 30 minutos = 0 (só o número).
   Sem a contração, um convite da empresa B criaria a conta como operador da WAP: ela não é opcional.
5. **O vínculo.** `public.vincular_conta(p_empresa uuid, p_alvo uuid, p_papel papel_usuario, p_filiais smallint[])`,
   definer, sessão de quem convida → `table (tinha_vinculo_ativo boolean, tem_vinculo_ativo boolean, tem_outra_empresa boolean)` — os três lidos SOB a trava
   por conta (revisão 01/12: o app NÃO gera o link de recuperação quando `tem_outra_empresa`, fechando o TOCTOU entre a
   busca e o link). Confere: sessão;
   empresa existe; `e_admin_na(p_empresa)`; o alvo não é quem chama; o cargo dev só com `e_dev_na(p_empresa)`; **a conta da
   PLATAFORMA só é vinculada pela plataforma (42501 — a regra vivia só no app; revisão)**; a trava
   por conta (`pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(alvo))`); a conta existe em `auth.users` e o
   perfil existe e não está arquivado; o e-mail casa com um domínio DESTA empresa (22023); as filiais são da empresa
   (42501). Cria a membership (janela `estoque.gestao_usuarios`, como as RPCs da `0189`) e os vínculos por
   `definir_vinculos_usuario` (a mesma regra de hoje). **O caso da janela da expansão:** se já existe membership nesta
   empresa, só é aceita a "membership do gatilho" — operador, ativa, sem vínculo de filial, de uma conta que NUNCA
   entrou, criada há menos de 10 minutos **e cuja membership nasceu na MESMA transação do perfil
   (`membros.created_at = profiles.created_at`; revisão — depois da contração `0223` nenhuma membership nasce assim, e a
   exceção morre sozinha; antes ela vivia para sempre)** —, que recebe o cargo por `definir_papel_usuario`; qualquer outra
   membership existente é recusada (23505 "Esta pessoa já tem acesso a esta empresa. Para mudar o cargo ou as filiais,
   use Editar.") — sem porta para "reconvidar" quem já é membro (as travas de autoproteção vivem em `editarUsuario`).
   A trilha é gravada pelo app com a empresa ALVO (`empresaDaOperacao()`), `convite_gerado` com `detalhe.sem_link`
   (o vocabulário fechado da trilha não muda). Os três estados do critério 6 são provados no CI (§7).
6. **O link de acesso.** Os dois caminhos que chamam `generateLink('recovery')` passam pela busca no banco ANTES, e pelo
   módulo (§4). Conta de outra empresa → recusa, salvo a plataforma; a regra do dev continua; o convite de conta NOVA
   não muda; conta sem vínculo nenhum recebe o link (depois do vínculo); falha da leitura → recusa. A mensagem não
   nomeia a outra empresa.
7. **A busca por e-mail sem enumerar.** `public.conta_por_email(p_empresa uuid, p_email text)`, definer, guarda
   `e_admin_na(p_empresa)` (42501), lê `auth.users` pelo e-mail (`lower(email) = lower(btrim(p_email))`; mais de uma
   conta → recusa, falha fechada) e devolve UMA linha (§4). De outra empresa só sai o booleano `tem_outra_empresa`;
   `papel_aqui`/`ativo_aqui` são SÓ desta empresa. `alvo_plataforma` é o papel global da conta (o Johnny) — divulgação
   mínima escrita no `ADR-002` §22.
8. **A lista de usuários sem `listUsers`.** `public.contas_da_empresa(p_empresa uuid)`, definer, guarda
   `e_admin_na(p_empresa)` (42501) → `table (id, email, ultimo_acesso, banido, ativo_em_outra_empresa)` (o último é booleano, nunca QUAL empresa — revisão: a tela
   distingue "login ainda permitido porque a conta está ativa em outra empresa", esperado pela regra 01/12-2, de "o ban
   falhou", erro) dos membros (qualquer situação, perfil não
   arquivado) da empresa — uma leitura pontual de `auth.users` por junção, sem enumerar o projeto. A alternativa
   (`getUserById` por membro) custa N chamadas HTTP ao Auth por carregamento e continua dependendo do GoTrue (o do ensaio
   está quebrado); medida e descartada (§10). O aviso "Auth não respondeu" vira o aviso de a leitura das contas falhar,
   com a mesma consequência na tela (e-mail em branco, banido indeterminado). O CI ganha `banned_until` e
   `last_sign_in_at` em `auth.users` (`ci/bootstrap-auth.sql`).
9. **O ban.** `public.definir_situacao_na_empresa(p_empresa, p_alvo, p_ativo)` → `table (tinha_vinculo_ativo,
   tem_vinculo_ativo)`: a guarda de gestão, a trava por conta (a mesma chave do vínculo — duas empresas desativando a
   mesma conta ao mesmo tempo: a segunda espera e vê a primeira), o "tinha", `definir_status_usuario` (a regra de hoje,
   intocada, que o app velho continua chamando na janela), o "tem". O app: desativar → bane só se `tem = false`;
   reativar → desbane só se `tinha = false`; vínculo novo → desbane só se `tinha = false`; resposta ausente → não bane,
   registra a falha e avisa (banir sem saber trancaria a pessoa fora das outras empresas). Apagar continua (`0189`).
10. **A troca de e-mail.** `public.conferir_troca_de_email(p_empresa, p_alvo, p_email)` (definer, `stable`, só confere):
    `exigir_gestao_de`; dev desta empresa; conta de outra empresa só a plataforma (a regra de apagar/encerrar); domínio
    aceito NESTA empresa (22023); e-mail livre (23505). O app só chama o Auth depois. **Sem gatilho de UPDATE em
    `auth.users`**: ele só saberia "alguma empresa aceita o domínio" (mais fraco que a conferência por empresa), a
    exceção dele vira um 500 genérico no GoTrue ("Error updating user") sem a frase, e o painel é da plataforma — ata.
11. **`queries/admin.ts` escopado.** Toda exportada com `empresaId: string` obrigatório, sem default; os chamadores passam
    `empresaDaOperacao()` (catraca, destino F70); as leituras de sessão com `.eq('empresa_id', empresaId)` mesmo onde a
    RLS já corta. `idsDeAdminsAtivos` e `getEstadoUsuario` continuam no client administrativo: o motivo vale (a trava do
    último administrador e o "antes" das travas de autoproteção não podem depender de policy — a de `profiles` muda nesta
    fase), agora com a empresa do chamador.
12. **`fronteira-admin.test.ts`.** Allow-list desde o nascimento, derivada do censo (oito relações hoje; depois sete na
    sessão e três no administrativo — `senhas_acesso` sai para a RPC); `auth.admin` nominal com motivo para
    `queries/admin.ts` (nenhum), `actions/admin.ts` e `actions/dev.ts`; `listUsers` em lugar nenhum de `src/`; toda
    exportada de `queries/admin.ts` com `empresaId` 1º, `string`, obrigatório. `superficie-admin.test.ts` com os motivos
    novos.
13. **A leitura de perfis.** `alter policy "leitura operador" on public.profiles using (id = any (array (select
    public.perfis_de_colegas())))`, com `perfis_de_colegas()` (definer, `stable`, `search_path = ''`, `setof uuid`): os
    perfis com membership (de qualquer situação) numa empresa de `empresas_do_membro()` — quem lê é membro ATIVO (o
    conjunto é vazio senão), quem é lido é colega mesmo desativado, e o próprio leitor está no conjunto (a membership
    dele). A forma da F59 (conjunto içado, `= any (array (select …))`). Os autores: medidos por contagem (§10) — todo
    autor de linha visível é membro da empresa da linha. O catálogo: `profiles` sai de `k_piso_legada` (fica vazia e a
    6a-bis passa a afirmar que nenhuma policy de SELECT cita a legada explícita) para `k_piso_colegas` (6a-ter); a F72
    nada tem a apagar em `profiles` (não há piso nela).
14. **As senhas.** `public.senhas_acesso_da_empresa(p_empresa)` (definer, `stable`, guarda `e_admin_na`) → `id, rotulo,
    ativa, created_at, ultimo_uso, formato` (`'atual'` se `hash like '$2%'`, senão `'antigo'` — a mesma régua da
    `0211`), sem o hash. A plataforma lista qualquer empresa (`e_admin_na` = `papel_na_empresa` → `e_plataforma()`;
    provado no CI). A tela mostra o formato e diz que a antiga não abre mais; o texto de criar senha bate com o banco (8
    a 72 bytes, 5 ativas por empresa); o comentário de scrypt sai.
15. **A prova de duas empresas.** Roteiro NOVO `supabase/tests/identidade_por_empresa.sql` (o `cargo_dev.sql` já tem 4
    inserts e outra pergunta): empresas A e B fictícias; o mesmo e-mail admin em A e consulta em B
    (`papel_na_empresa`, `pode_escrever_unidade`); todos os casos de §4 e do critério 7/10; a sessão de quem é só de A
    contra cada função nova com `p_empresa` de B → **42501** (recusa explícita, a mesma das RPCs de senha: "vazio" seria
    indistinguível de "não há dado" e a tela mentiria "nenhum usuário").
16. **O injetor.** Uma mutação por classe que nenhum teste de mesa derruba: o vínculo pela UNIÃO dos domínios; o gatilho
    contraído criando a membership legada; a busca sem a guarda de empresa; a busca devolvendo o cargo de outra empresa;
    o "tem vínculo ativo" ignorando a situação; a policy de `profiles` sem o recorte (piso de volta); o casamento por
    `like`; a lista de contas sem o filtro de empresa. **Teto 205 → 212** (sai a `f62-handle-new-user-sem-membership`,
    que a contração tornou o estado certo; entram 8 — ata (v)). Todas medidas DETECTADAS na mesa
    (`docs/f69-evidencias/E-mutacoes/`). **Revisão adversarial: teto 212 → 217 (205 − 1 + 8 + 5)**, +5: conta da
    plataforma vinculada por admin comum (I13b); "tinha" ignorando a situação (I11b); `tem_outra_empresa` forjado na busca
    (I4); janela sem a regra do nascimento (E4); perfis só de colegas ATIVOS (I25). A candidata "tirar a guarda dev de
    `vincular_conta`" foi medida NÃO detectada (I12 segue verde porque `definir_vinculos_usuario` → `exigir_gestao_de` recusa
    o alvo dev a quem não é dev: segunda linha de defesa) e ficou de fora como mutação equivalente. Injetor completo na mesa:
    217/217 (`E-mutacoes/injetor-mesa-f69-revisao.txt`).
17. **A prova viva.** Ensaio: o domínio pela tabela com inserts em `auth.users` DENTRO de transação com rollback; as
    funções novas com as claims de um admin do ensaio (transação com rollback, só contagem); o conta a conta. Produção:
    só leitura, claims dentro de transação com rollback, saindo só contagem. Nenhuma conta, vínculo, link ou ban criado
    em produção.
18. **A tela.** Só o que o comportamento exige: o diálogo do convite mostra o caso "vinculado sem link"; as recusas
    novas em pt-BR; a lista de senhas com a coluna Formato. Sem seletor, sem empresa na tela, sem tela de domínios.
    Fotos fictícias antes/depois por `scripts/design/capturar.mjs` — se a captura exigir servidor com banco, as fotos
    vão pela prévia estática (`scripts/design/`), nunca contra o ensaio nem produção.
19. **A ficha F69B** (no plano): a saída das duas contas dev de `membros`; `e_plataforma()` sem membership; o que a
    plataforma vê (as funções de conjunto, `papel_atual()`, `perfis_de_colegas()`); `existe_outro_admin_ativo` sem o
    default legado e o lugar da plataforma; `membros_guarda_dev`; os 6 vínculos das contas dev → `backups_migration`; as
    7 funções de observabilidade com a legada; o nome das contas de plataforma na leitura de perfis; o seed e as personas;
    o que esta fase deixou pronto (a busca devolve `alvo_plataforma`; `conta_por_email` e `vincular_conta` já aceitam a
    plataforma sem membership).
20. **A versão e o registry.** `1.78.0` (fase → MINOR). Mudanças de operador: a coluna Formato em Senhas de acesso; o
    convite de quem já tem conta libera o acesso sem link; a lista de usuários busca e-mail e último acesso só das
    pessoas desta empresa; o bloqueio de login só quando a pessoa fica sem acesso a empresa nenhuma; o link de acesso de
    conta usada em outra empresa fica com a plataforma.

## 9. A ordem das migrations e a do rollback

EXPANSÃO (antes do deploy), nesta ordem — cada uma com `-- classe:`, `set lock_timeout = '2s'`/`reset`, rollback no
rodapé, `db:lock` no mesmo commit:

| # | Arquivo | Classe | O que faz |
|---|---|---|---|
| 0218 | `empresa_dominios.sql` | ADITIVA | `email_casa_dominio`; a tabela, CHECK, RLS ligada **sem policy (deny-all) e sem `guarda_empresa`** (decisão 1; o plano antigo dizia "policy de leitura + guarda"); o seed da WAP (3 linhas) |
| 0219 | `contas_por_empresa.sql` | ADITIVA | `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa` |
| 0220 | `vinculo_por_convite.sql` | ADITIVA | `vincular_conta`, `definir_situacao_na_empresa`, `conferir_troca_de_email` |
| 0221 | `leitura_de_perfis_por_colega.sql` | ADITIVA | `perfis_de_colegas`; `alter policy "leitura operador" on profiles` (a ÚNICA policy da fase) |
| 0222 | `handle_new_user_le_dominios.sql` | ADITIVA | o gatilho pela tabela, `search_path = ''`, AINDA com a membership legada |

CONTRAÇÃO (depois do deploy e da janela da decisão 4):

| 0223 | `contracao_handle_new_user.sql` | ADITIVA (recria a função do gatilho; nenhuma linha muda ao aplicar — é o que diz o cabeçalho da migration) | o gatilho cria só o perfil. *O plano a chamava DESTRUTIVA pelo comportamento (muda o que acontece com quem cria conta); a classe da migration mede o efeito sobre DADO, e por isso é ADITIVA — o RUNBOOK trata o comportamento pela janela da decisão 4.* |

ROLLBACK (`supabase/rollback/F69-desfaz.sql`, o INVERSO do apply; ensaiado por `supabase/tests/f69_rollback.sql`):
revert do PR de código + deploy PRIMEIRO; depois o arquivo: (1) `0223`+`0222` → o `handle_new_user` da `0153` (corpo,
`search_path = public`, ACL); (2) `0221` → a policy de `profiles` da `0187`, `drop function perfis_de_colegas`;
(3) `0220` → `drop` das três; (4) `0219` → `drop` das três; (5) `0218` → `drop table empresa_dominios`, `drop function
email_casa_dominio` — **o arquivo RECUSA se `empresa_dominios` tiver linha além do seed da WAP** (backup primeiro, RUNBOOK
Anexo F69), e **devolve o EXECUTE de `service_role` no `handle_new_user` quando o privilégio padrão do esquema o dá**
(medido em 01/12 em produção E ensaio: `service_role` tinha EXECUTE antes da `0222`, herdado do padrão; o CI não tem padrão),
de modo que o catálogo volta à impressão de antes da `0218` nos três ambientes. Idempotente nos dois estados (só a expansão; expansão + contração). O `F69-desfaz.sql` roda ANTES
do `F68B-desfaz.sql` em todos os roteiros de rollback (`f62`…`f68b_rollback.sql`).

## 10. O "antes" e as réguas

Tudo em `docs/f69-evidencias/antes/catalogo-e-contagens.txt`: as identidades; o md5 das funções e das policies (com e
sem as peças da fase); a leitura de perfis conta a conta (produção 14 contas × 17 perfis, divergência 0; ensaio 5 contas,
divergência 0; a sabotagem acusa 1); **a régua da lista de usuários** (produção `a84105d6…` n=14; ensaio `d9ed78f0…`
n=5 — instrumento SQL; o caminho velho em TS não roda no ensaio: `listUsers` 500); as 13 checagens (a linha travada); as
senhas por formato; os advisors. A régua do DEPOIS (Frente G) é o md5 da MESMA tupla montada pela RPC nova
(`contas_da_empresa`, com as claims da conta dev do Johnny em produção, numa transação com rollback — instrumentos.sql (7)) e
pelo script `scripts/f69/regua-usuarios.mts` (o caminho novo em TS, com a conta do smoke, que é ADMIN) mais a junção que o
`listarUsuarios` novo faz — igual à do antes, salvo um último acesso que andou (explicado por contagem e remedido nos
dois caminhos no mesmo minuto).

**A régua POR PÁGINA (revisão adversarial).** Além do instrumento SQL, `scripts/f69/regua-pagina-usuarios.mts` lê a página
REAL `/admin/usuarios` em produção (a 1.77.0, com `listUsers`) com a sessão do smoke e calcula a MESMA tupla. Medida igual ao
instrumento SQL (4) em todos os campos nos pares 2 e 3; o par 1 diferiu e está registrado como medido
(`docs/f69-evidencias/antes/regua-pagina-velha-producao.txt`). Depois do deploy o mesmo script mede o caminho novo — comando
no RUNBOOK, Anexo F69. O número do depois: medido na Frente G.

**Advisors esperados depois do apply (declarados ANTES):** `authenticated_security_definer_function_executable` 42 →
**49** (+7: `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa`, `vincular_conta`,
`definir_situacao_na_empresa`, `conferir_troca_de_email`, `perfis_de_colegas`); `rls_enabled_no_policy` 7 → **8** (a
tabela nova é deny-all, como `plataforma_admins`); nada mais. Policies: 62 → 62 (só o texto de `profiles` muda). Funções de `public`: 125 → **133** (+8; `email_casa_dominio` é invoker); secdef 74 → **81**;
executáveis por `anon` 2 → 2.

## 11. Portões

As travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva limpa libera produção. Produção com o
catálogo, o conta a conta, o smoke e o conferidor limpos libera o merge. A régua da lista de usuários igual depois do
deploy libera a contração. A Parte B limpa libera o fechamento.

## 12. Fora (não entra)

A plataforma fora de `membros`, `e_plataforma()`, `papel_atual()`, as funções de conjunto, `existe_outro_admin_ativo`,
`membros_guarda_dev`, os 6 vínculos das contas dev, as funções de observabilidade com a legada (F69B); a empresa da
sessão, o seletor, a tela de domínios, a validação do formulário pelos domínios da empresa, "tirar da empresa" (F70);
o `CLAUDE.md` da raiz (F71); o piso (F72); o piloto (F73); toda escrita de identidade em produção fora das migrations;
policy fora de `profiles`; Storage, Realtime, a porta pública; os dados do #84; os workflows; dependência nova.

## 13. Revisão adversarial (01/12/2026)

Quatro lentes e os céticos leram o código contra este plano. O que se confirmou virou conserto (já na árvore); o que se
refutou ficou refutado; o resto é resíduo aceito. A ata com data, contexto, escolha e motivo é a "Revisão adversarial" da ata
F69 em `DECISOES.md`; o porquê de contrato é o `ADR-002` §22.

**Confirmados → conserto**

| Achado | Conserto |
|---|---|
| TOCTOU entre a busca e o link: a conta podia virar compartilhada depois de `conta_por_email` | `vincular_conta` devolve também `tem_outra_empresa`, lido sob a trava por conta; o app não gera o link de recuperação quando é verdadeiro |
| A conta da plataforma só era recusada no app | `vincular_conta` recusa (42501) a conta da plataforma a quem não é plataforma (I13b) |
| A exceção da "membership do gatilho" vivia para sempre | a janela exige `membros.created_at = profiles.created_at`; depois da `0223` nenhuma membership nasce assim (E4–E6) |
| A lista de usuários não distinguia "login permitido por outra empresa" de "o ban falhou" | `contas_da_empresa` devolve `ativo_em_outra_empresa` (booleano, nunca qual) |
| Rollback destruía linha de domínio e deixava o catálogo sem o EXECUTE de `service_role` | `F69-desfaz.sql` recusa com linha além do seed e restaura o EXECUTE quando o privilégio padrão do esquema o dá |
| Asserções vácuas (I12, I15) e furos de prova | I12, I15 reescritas; I11b, I13, I13b, I22b, I25, E4–E6 novas (36 asserções verdes na mesa) |
| A regra "sem `ilike`/sem `@dominio.tld`" deixava o domínio voltar partido por `\|\|` | lista FECHADA de literais no corpo do gatilho; sem `like`/`ilike`/`similar to`/`~`/`\|\|` (D0 e `dominios-sql.test.ts`) |
| `f69_rollback.sql` rb1 descrita como "texto fixo" | descrita como a cadeia até a `0217` reconstruída no mesmo banco; rb1b nova compara a policy de `profiles` ao texto fixo da `0187` |
| Travas de app furadas (ban, link, fronteira) | ver §5; sabotagens em `E-sabotagem/`, `F-sabotagem/`, `G-sabotagem/` |
| Comportamento do app | `vincular-e-link` grava SEMPRE a trilha (cargo, filiais, `login_no_auth`, `link_gerado`) mesmo com o link falhando; a origem é conferida antes de qualquer efeito; mensagem `nunca_entrou`; a recusa de domínio vem ANTES de qualquer mensagem que revele estado de outra empresa; avisos de nova tentativa honestos ("reative e desative de novo" / "desative e reative de novo"); `listarSenhasAcesso` lança no erro de RPC; P0001/22023 de `conta_por_email` mostram a mensagem do banco; o censo da trilha vai de 16 para **17** chamadas a `registrarEventoAdmin` |
| Régua do caminho velho só pelo SQL | `scripts/f69/regua-pagina-usuarios.mts` (ver §10) |
| Plano divergia do código | esta revisão corrige: `empresa_dominios` deny-all sem `guarda_empresa` (decisão 1, §5, §9); `0223` ADITIVA; teto 217; censo do helper |

**Refutados:** a candidata "remover a guarda dev de `vincular_conta`" NÃO é uma mutação detectável — I12 segue verde porque
`definir_vinculos_usuario` → `exigir_gestao_de` recusa o alvo dev a quem não é dev (segunda linha de defesa); ficou fora do
injetor como mutação equivalente. Demais achados refutados pelos céticos: registrados na ata.

**Resíduos aceitos (documentados, não consertados)**
- A corrida de ban/desban entre duas empresas agindo na MESMA conta ao mesmo tempo é ordenada, nas leituras do banco, pela
  trava advisory; as chamadas ao Auth, feitas DEPOIS do commit, não. Inalcançável enquanto `empresaDaOperacao()` for sempre a
  WAP. Destino: F70.
- `conta_por_email` revela existência, "nunca entrou" e "arquivada" de conta de OUTRA empresa a um admin de empresa que não
  aceita o domínio dela — aceito pelo texto da ordem (ADR-002 §22.2.6); o app agora recusa o domínio primeiro.
- `listUsers` segue em `scripts/seed.ts` e `scripts/import/guard.ts` (ferramentas de dev/carga, não o sistema); o critério 8 e a
  fronteira cobrem `src/`.
- Números de CI, apply, deploy e régua do depois: medidos na Frente G.
