# PLAN-F70C — A governança na tela

> Fase F70C do `docs/PLANO-MULTIEMPRESA.md` §7 (a última das três da decisão 07/12-1). Ordem:
> `docs/prompts/F70C-governanca-na-tela-ultracode.md`. Branch `f70c-governanca-na-tela`, a partir da `main` em `7a14f118`
> (`v1.81.0`). Versão **1.82.0**; migrations a partir da **0242**. Escrito em 09/12/2026, 09:45, antes do primeiro commit da
> fase que toca `supabase/`, `src/` ou `scripts/`. É o gabarito da revisão adversarial.
>
> **SHA de código congelado:** `045aeea260ba0c87de2dce81cae076661381fc35` (09/12/2026; `fix(f70c): o smoke pula a Auditoria antes do deploy — o app v1.81.0 não rotula a trilha` — o último de `scripts/**`, depois do rollback em produção do smoke reprovado; ata F70C (l), (m) e (n)). Depois dele, neste PR, só `docs/**` e `CHANGELOG.md`.

## 0. O que esta fase entrega, em uma tela

| Decisão do Johnny | O que vira |
|---|---|
| 09/12-1 tirar da empresa | `membros.encerrado_em` + `tirar_da_empresa`; o encerrado some da lista, o nome fica no "Quem fez", os vínculos de filial saem, o login segue a regra do desativar; o convite reabre a MESMA linha |
| 09/12-2 os domínios | `dominios_da_empresa` (admin DA empresa) + `acrescentar_/retirar_dominio_da_empresa` (só a plataforma, trilha na mesma transação); aba "Domínios"; convite e troca de e-mail pela lista da empresa |
| 09/12-3 a corrida | `login_bloqueado_desejado` (a releitura) + o protocolo de reconciliação em `src/lib/auth/login-desejado.ts`; a 14ª chave **`login_divergente_do_vinculo`** — **no diagnóstico do `/dev`, FORA do alarme** (bloqueio: o "antes" mediu 1 no ensaio, §2.3) |
| 09/12-4 a plataforma | `contas_da_plataforma()` + o card "Contas do suporte do sistema" no `/dev`; `ids_do_suporte_do_sistema()` para o rótulo "(suporte do sistema)" em todo "Quem fez"; a heurística sai |

Nenhuma forma de retorno muda → **não há contração** (decisão 17).

## 1. Os 16 fatos, remedidos (09/12/2026, 09:25–09:44)

Fonte: `docs/f70c-evidencias/antes/antes-09-12.txt` (bancos, pelo MCP, só leitura), `funcoes-antes.txt`, os censos de
mesa (7 frentes de leitura, haiku/sonnet, nenhuma escrita) e a releitura direta dos corpos (`corpoVigente`).

| # | Fato | Medido | Divergência |
|---|---|---|---|
| 1 | estado | `main` em `7a14f118`, árvore limpa (só a ordem, commitada em `3bc8f808`), tags `v1.80.0/1.80.1/1.81.0`; último arquivo `0241_contracao_contexto_da_sessao.sql`; ledger: produção 225 linhas, ensaio 238, o último = a 0241 nos dois | nenhuma — começa na 0242, versão 1.82.0 |
| 2 | ficha | F70C curta em `PLANO-MULTIEMPRESA.md:2212`; ficha de origem F70 a partir de `:2234`, notas F69 (1–5) e F69B (1–5); F71 `:2323`, F72 `:2405`, F73 `:2465` | nenhuma |
| 3 | domínios no banco | `empresa_dominios` 3 linhas (as da WAP) nos dois bancos; deny-all; `rls_enabled_no_policy` = 8 nos dois | nenhuma |
| 4 | espelho TS | importadores de verdade fora da ajuda: `convidar-usuario-dialog.tsx`, `alterar-email-dialog.tsx`, `validators/admin.ts`, `auth/convite.ts`; travas: `dominios-email.test.ts`, `dominios-sql.test.ts`, `sem-sigla.test.ts`; comentários em `auditoria.ts`, `papeis.ts`, `proxy.ts`. Ajuda: 6 arquivos de conteúdo + 3 testes (`comecar`, `gestao`, `referencia`), 17 ocorrências de `DOMINIOS_TEXTO`/`DOMINIOS_OPERADOR` | a ordem não citava `dominios-email.test.ts` (a trava da própria função de texto) |
| 5 | ordem da lista | as 3 linhas têm o MESMO `created_at` (1 valor distinto) — o banco não guarda a ordem; `order by dominio desc` reproduz a de hoje; `order by length(dominio), dominio` também | nenhuma; a regra escolhida está na decisão 7 |
| 6 | tela de usuários | duas abas (`abas-usuarios.tsx`, `?aba=auditoria`); `AdminNav` com 9 itens, nenhum de domínios | nenhuma |
| 7 | desativar e login | `definirStatusUsuario` → `definir_situacao_na_empresa` → `decidirLoginNoAuth` → `aplicarLoginNoAuth` (`updateUserById`, `876000h`/`none`) → trilha; o convite no evento `vinculou` | nenhuma |
| 8 | não existe tirar | confirmado; `vincular_conta` (0228) recusa 23505 qualquer linha existente fora da "membership do gatilho"; `tem_outra_empresa` (0219) e `v_outra` (0228) contam membership de outra empresa em QUALQUER situação | nenhuma |
| 9 | o nome no histórico | `perfis_de_colegas` (0226) = membros (qualquer situação) das `empresas_do_membro()` ∪ todos os perfis para a plataforma ∪ a plataforma para quem tem empresa ativa | nenhuma |
| 10 | a plataforma | produção 2 linhas em `plataforma_admins`; **ensaio 0** (o ensaio não tem conta de plataforma) | o ensaio não tem plataforma: a prova viva "lista da plataforma com as claims de uma conta da plataforma" no ensaio só existe dentro da fixture (§6.5) |
| 11 | "Quem fez" | **10** pontos de leitura (a ordem listou 9: falta `queries/import-logs.ts:708`, o "Quem" do histórico de imports) e **16** de exibição (14 de tela, 2 de CSV); a heurística em `queries/eventos-admin.ts:124-149`; perfis não arquivados, fora da plataforma, sem membership: **0 nos dois bancos** | +1 ponto (import-logs); a heurística rotula errado 0 perfis HOJE (o defeito é latente, nasce com o cadastro público) |
| 12 | a corrida | inalcançável hoje (1 empresa nos dois bancos) | nenhuma |
| 13 | integridade | 13 chaves; produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, resto 0; ensaio `operador_sem_filial 1`, resto 0. **A 14ª pelo SQL de contagem: produção 0, ENSAIO 1** (1 conta "liberada sem vínculo ativo": admin desativado sem passar pelo Auth, dado fictício de fase anterior) | **bloqueio da ordem** → a chave NÃO entra no alarme (§2.3) |
| 14 | a trilha | `ACOES_ADMIN` com 26 verbos; a coluna `acao` só com CHECK ≤ 80 (0184); `comment on column eventos_admin.acao` reemitido pela última vez na 0196 | achado de mesa: `ajuda/conteudo/gestao.test.ts:690-702` exige PROSA da ajuda para cada verbo — verbo novo sem ajuda derruba a suíte, e a ajuda é da F71 (decisão 11) |
| 15 | travas | todas existem nos caminhos citados; `mutacoes.mjs` 236 `id:` (234 ativas + 2 em quarentena), teto `mutacoes.test.mts:412` = 234 | `integridade_alarme.sql` ainda diz "doze" no cabeçalho (texto velho, 13 cenários de fato) |
| 16 | linha de base | `public` 136 funções / 83 definer nos dois (md5 agregado `d7cd993d…` igual); `anon` 2; policies 62 (md5 igual); advisors segurança `rls_enabled_no_policy 8 · anon_security_definer 2 · authenticated_security_definer 50 · auth_leaked_password 1` nos dois; performance `unindexed_foreign_keys 36 · no_primary_key 1 · multiple_permissive_policies 1 · unused_index 6 (prod) / 36 (ensaio)`; MATRIZ até R-ACC-206; ADR-002 até §25; RUNBOOK até Anexo F70B; 81 roteiros SQL | nenhuma (`unused_index` difere entre bancos por uso, não por catálogo) |

A lista de usuários conta a conta (bloco (4) do instrumento): produção, os 2 administradores ativos da WAP e as 2 contas da
plataforma veem o mesmo vetor `n=12|at=12|ban=0|out=0|h=8e1a5ad0…`; os 10 membros ativos não-admin recebem 42501. Ensaio:
1 administrador, `n=5|at=3|ban=1|out=0|h=4a6b2a30…`; 2 não-admin → 42501. Esse é o "antes" que a Frente G compara.

## 2. As decisões 1 a 20

### 2.1 A membership

**D1 — A forma do vínculo encerrado.** `membros.encerrado_em timestamptz` (nula), com `CHECK membros_encerrado_inativo
(encerrado_em is null or not ativo)`. Escrita só por RPC `security definer` dentro da janela `estoque.gestao_usuarios`
(o `membros_guarda_dev` já exige a janela para tudo que não é o caminho oficial; o CHECK `membros_sem_cargo_dev` continua).
`papel_atual`, `papel_na_empresa`, as funções de conjunto (`empresas_do_membro`, `empresas_de_admin`, `empresas_de_escrita`,
`unidades_de_escrita`) e `perfis_de_colegas` **não mudam**: encerrado já é `ativo = false` (fora de tudo que dá acesso) e a
linha continua lá (o nome continua legível pelo colega). **Não é backfill:** `add column` nula sem default não escreve linha;
o CHECK valida as linhas existentes (todas com `encerrado_em` nulo) sem mudar nenhuma. Nenhuma versão por conta (D12).

**D2 — A função de tirar.** `public.tirar_da_empresa(p_empresa uuid, p_alvo uuid) returns table (tinha_vinculo_ativo
boolean, tem_vinculo_ativo boolean)`, `security definer`, `search_path = ''`, volátil. Ordem:
1. `exigir_gestao_de(p_empresa, p_alvo, null)` — sessão (42501 "Operador não autenticado."), empresa, **a si mesmo** (42501
   "Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador."), **a plataforma não é alvo** (42501
   "Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa."), alvo inexistente (P0002), **outra empresa**
   (42501 "Este usuário não pertence a esta empresa."), cargo de quem pede (42501 "Esta ação é restrita a
   administradores."), e — recriada na 0243 — **já encerrado** (22023 "Esta pessoa foi tirada desta empresa. Para trazê-la
   de volta, use \"Convidar usuário\".").
2. A trava por conta `pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(p_alvo::text))`; o "tinha" lido depois dela.
3. **O último administrador**: alvo ativo, cargo `admin`/`dev`, e `not existe_outro_admin_ativo(p_alvo, p_empresa)` (que lê
   `membros`: a plataforma NÃO conta, 01/12-5) → 42501 "Este é o último administrador ativo desta empresa. Promova outra
   pessoa antes de tirar este acesso."
4. Os vínculos de filial saem por `definir_vinculos_usuario(p_empresa, p_alvo, '{}')` (antes de encerrar: ela passa por
   `exigir_gestao_de`, que recusaria um encerrado).
5. Na janela: `update membros set ativo = false, encerrado_em = now()` da linha (empresa, alvo). Linha nenhuma é apagada.
6. O "tem", na mesma transação; `return query select v_tinha, v_tem`.

Tirar quem já está desativado: permitido (encerra; `tinha`/`tem` dizem o que o login faz). Tirar quem nunca entrou:
permitido (o convite novo reabre). Grant: `authenticated`. Trilha pelo app (`usuario_tirado`), como o desativar.

**D3 — O reconvite.** `vincular_conta` recriada: se a linha desta empresa existe e está **encerrada**, ela REABRE na
janela (`papel = p_papel, ativo = true, encerrado_em = null`) e segue para os vínculos de filial do convite
(`definir_vinculos_usuario` — a linha já não está encerrada quando ela roda); devolve `(v_tinha, true, v_outra)` como o
caminho novo. A linha não encerrada segue o 23505 de hoje, byte a byte. `conta_por_email` recriada: a busca da membership
DESTA empresa ignora a linha encerrada — o encerrado responde **como não-membro** (`membro_aqui = false`, `papel_aqui` e
`ativo_aqui` nulos), mesma forma de retorno. Em `convite.ts`, ramo a ramo:
- `!existe` → igual;
- `!membroAqui && !dominioAceitoAqui` → o encerrado de domínio que a empresa deixou de aceitar ouve "Só e-mails … podem ser
  convidados." (antes ouviria o reenvio — e o banco recusaria o vínculo de qualquer jeito, 22023);
- `alvoPlataforma`, `perfilArquivado` → iguais;
- `membroAqui` (reenvio de link, cargo intocado) → **o encerrado não cai mais aqui**;
- não-membro → `vincular-sem-link` (tem outra empresa) ou `vincular-e-link` (não tem) → `vincular_conta` REABRE. É assim
  que o app distingue reabertura de "já tem acesso" sem coluna nova.
`decidirLinkDeAcesso` de um encerrado → "Esta pessoa não é usuária desta empresa." **"Reativar" de encerrado** →
`definir_situacao_na_empresa` → `exigir_gestao_de` (0243) → 22023 com a frase que manda convidar de novo. Editar cargo e
filiais, encerrar sessões e trocar e-mail de um encerrado (página velha) recebem a mesma frase pela mesma guarda.

**D4 — O encerrado e o link de acesso.** Mantido: `tem_outra_empresa` (e o `v_outra`) contam membership de outra empresa em
QUALQUER situação, encerrada incluída. Uma conta que é ou foi de outra empresa só recebe link de recuperação pela plataforma
(01/12-1). Custo: quem foi tirado de A sem nunca ter entrado e é convidado por B não recebe link de B — B ouve "O acesso a
esta empresa foi liberado…, mas esta pessoa ainda nunca entrou… o primeiro acesso dela é pelo link… (ou pela plataforma)".
Aceitável: o link define a senha da CONTA INTEIRA; o caso é raro, e a plataforma resolve. Mudar isso seria mudar a regra
01/12-1, que esta fase não muda.

### 2.2 Os domínios

**D5 — A leitura.** `public.dominios_da_empresa(p_empresa uuid) returns table (dominio text)`, `security definer`, estável,
guarda `e_admin_na(p_empresa)` → 42501 "Esta ação é restrita a administradores da empresa." ANTES de qualquer leitura (a
plataforma passa: `papel_na_empresa` lhe dá `dev` em toda empresa que existe). Não é policy (nasceria com o piso e seria mais
uma para a F72; `empresa_dominios` continua deny-all, 0 policy). O advisor `authenticated_security_definer` sobe +1 por ela.

**D6 — A escrita.** `acrescentar_dominio_da_empresa(p_empresa uuid, p_dominio text)` e `retirar_dominio_da_empresa(p_empresa
uuid, p_dominio text)`, ambas `returns table (dominio text)` (o domínio normalizado), `security definer`, guarda
**`e_plataforma()`** → 42501 "Só o suporte do sistema muda os domínios de uma empresa." para todo o resto (o admin da
empresa incluído). Normalização: `lower(btrim(p_dominio))`, `@` acrescentado se faltar; a FORMA é o CHECK da tabela (23514 →
"Domínio inválido: use só letras minúsculas, números, hífen e ponto, como @empresa.com.br."), conferida antes do insert pela
mesma expressão para dar a frase. Empresa inexistente → P0002 "Empresa não encontrada.". Duplicado → 23505 "Este domínio já
é aceito por esta empresa.". Retirar inexistente → P0002 "Este domínio não está na lista desta empresa.". **O último domínio
não sai** → 22023 "Esta empresa ficaria sem nenhum domínio aceito: acrescente outro antes de retirar este." (sem domínio
ninguém novo entra pelo convite; quem decide fechar a porta da empresa é decisão maior que um clique). A trava
`pg_advisory_xact_lock(hashtext('empresa_dominios'), hashtext(p_empresa::text))` serializa duas retiradas simultâneas (o
"último" sem corrida). **A trilha na MESMA transação** (`insert into eventos_admin (empresa_id, autor, acao, alvo,
detalhe)`, o molde da 0196): a escrita de domínio é rara, da plataforma, e configuração de acesso — trilha que pode faltar
se o app cair entre a RPC e o `registrarEventoAdmin` não serve. O que retirar NÃO faz: não tira ninguém, não mexe em conta,
não muda quem já entrou (só o próximo convite/cadastro deixa de casar). `empresa_dominios` continua sem policy.

**D7 — A ordem da lista.** Derivada, não guardada (guardar exigiria escrever nas linhas da WAP = BACKFILL, e a fase é toda
ADITIVA): `order by created_at, length(dominio), dominio`. A regra: **a ordem em que a plataforma acrescentou** (o primeiro
acrescentado é o principal e vira o placeholder do convite); dentro do mesmo instante, **o mais curto primeiro** (o domínio-pai
antes do subdomínio — `@stefanini.com` antes de `@latam.stefanini.com` — sempre, porque o subdomínio é mais longo), e o
alfabético por último (determinismo). Para a WAP (as três no mesmo `insert`) dá `@wap.ind.br, @stefanini.com,
@latam.stefanini.com` — o texto de hoje byte a byte. Declarado: que `@wap.ind.br` venha antes de `@stefanini.com` é porque é
mais curto, não porque é "da casa" (coincidência da regra de desempate, não a regra).

**D8 — O formulário e o Zod.** A lista chega ao `'use client'` por prop, lida no Server Component (`/admin/usuarios/page.tsx`
→ `dominiosDaEmpresa(empresaId)` em `queries/admin.ts`). Os schemas viram fábricas em `validators/admin.ts`
(`criarConviteSchema(dominios)`, `criarConvidarUsuarioSchema(dominios)`, `criarAlterarEmailUsuarioSchema(dominios)`); a
action chama a fábrica com a lista lida para `aut.empresaId` (nunca do formulário; sem a lista → recusa "Não foi possível
conferir os domínios desta empresa agora. Tente de novo em instantes."). As mensagens saem de `textoDosDominios(lista)`
(módulo puro novo `src/lib/auth/dominios-texto.ts`, a MESMA função que gera `DOMINIOS_TEXTO`); o placeholder é
`nome${lista[0]}`. Lista vazia (empresa nova da F73): o formulário recusa todo e-mail com "Esta empresa ainda não tem
domínio de e-mail aceito. Peça ao suporte do sistema para acrescentar.". O banco continua a garantia (22023 de
`vincular_conta`, `dominio_aceito_aqui`, `conferir_troca_de_email`). A troca de e-mail é da plataforma e vale para a empresa
escolhida (`aut.empresaId` em `actions/dev.ts`).

**D9 — O espelho TS.** `dominios-email.ts` fica com `DOMINIOS_OPERADOR`, `emailDeOperador` e `DOMINIOS_TEXTO` (este
derivado de `textoDosDominios`), com o comentário "retrato da WAP para a ajuda até a F71; nenhum formulário, validator, action
ou query o lê". Trava nova (`espelho-dominios.test.ts`): nenhum arquivo de `src/` fora de `src/lib/ajuda/**` e de
`*.test.*` importa `@/lib/auth/dominios-email` (comentário não conta). `sem-sigla.test.ts`: a exceção de `login/page.tsx`
fica (08/12-4); a de `dominios-email.ts` muda de destino F70C → **F71** (é a ajuda que o lê), declarado.

**D10 — A tela de domínios.** Terceira aba em Administração › Usuários: "Domínios" (`?aba=dominios`, em `abas-usuarios.tsx`).
O administrador vê a lista (na ordem da D7) e a frase "Esta é a lista de e-mails aceitos no convite desta empresa. Só o
suporte do sistema acrescenta ou retira domínios." A plataforma vê, além disso, o campo "Novo domínio" + botão "Acrescentar"
e, em cada linha, "Retirar" com confirmação (AlertDialog: "Retirar @x da lista? Quem já tem acesso continua entrando; só os
próximos convites deixam de aceitar esse domínio."). Estado vazio: "Esta empresa ainda não tem domínio aceito." Acessível no
molde da casa (rótulo no campo, foco visível, alvo de 44 px no toque, `aria-live` na mensagem). Sem cabeçalho próprio → sem
sigla nova (nota F70B).

**D11 — "Tirar da empresa" na tela.** No bloco de ações da linha (`status-usuario-acoes.tsx`), ao lado de
Desativar/Reativar, para quem gere a empresa, nunca na própria linha. Confirmação: "Tirar {nome} da empresa? Ela sai da lista
de usuários e perde o acesso a esta empresa. O nome dela continua no histórico. Se ela não tiver acesso ativo em outra
empresa, o login fica bloqueado. Para trazê-la de volta, use \"Convidar usuário\"." Os avisos de login são os de
`definirStatusUsuario`. Trilha: verbos novos em `ACOES_ADMIN` — `usuario_tirado` ("Usuário tirado da empresa"),
`dominio_acrescentado` ("Domínio acrescentado"), `dominio_retirado` ("Domínio retirado") — no filtro da Auditoria pelo mesmo
vocabulário, e o `comment on column eventos_admin.acao` reemitido. **O conflito com a ajuda** (fato 14): `gestao.test.ts`
exige prosa na ajuda para cada verbo, e a ajuda é da F71. Escolha: uma exceção NOMINAL e contada no teste
(`SEM_PROSA_ATE_A_F71`, 3 verbos, destino F71), com a catraca de que cada exceção (a) está em `ACOES_ADMIN` e (b) ainda não
aparece na ajuda — quando a F71 escrever a prosa, a exceção tem de sair. É mudança de asserção, declarada na ata e no
relatório; a ajuda não se edita.

### 2.3 O login

**D12 — A reconciliação.** O estado desejado, função pura (`src/lib/auth/login-desejado.ts`, `loginBloqueadoDesejado`), e o
mesmo em SQL (`public.login_bloqueio_desejado(p_conta uuid) returns boolean`, interna, sem EXECUTE para ninguém):
**bloqueada ⇔ perfil não arquivado, não é plataforma, tem ≥ 1 membership, e nenhuma ativa**; `null` (não se mexe) para conta
sem perfil, perfil arquivado, plataforma ou sem membership nenhuma. **Sem versão por conta** — a comparação é de VALOR:

- A decisão do evento (`decidirLoginNoAuth`, intocada) diz se o commit mudou o desejado: só escreve no Auth quem mudou
  (`banir`/`desbanir`); `nada` = o commit não mudou o desejado (desativar com outro vínculo ativo; reativar/vincular quem já
  tinha vínculo ativo) → nem escreve nem relê ("mantido").
- Quem escreveu RELÊ (`login_bloqueado_desejado(p_empresa, p_alvo)`, depois da escrita no Auth) e, se o desejado lido ≠ o
  escrito (ou a escrita deu erro), escreve o lido e relê de novo; **até 3 escritas**. Releitura sem resposta → para e avisa
  ("sem-releitura"); desejado `null` → para; 3 tentativas sem estabilizar → falha registrada e aviso ("nao-convergiu").
- Sem resposta do banco no commit (`decisao.falha`) → nada no Auth (fail closed, intocado).

**A prova** (modelo: cada escrita no Auth completa num instante; o estado final do Auth é o da escrita completada por último):
seja W* a última escrita bem-sucedida, da ação X, de valor v*, no instante w*. X releu em r* > w*. Se o lido ≠ v*, X teria
escrito de novo depois de w* (ou registrado falha) — contradição com W* ser a última, salvo falha registrada. Logo
`desejado(r*) = v*`. Se algum commit C depois de r* mudasse o desejado, a ação de C escreveria no Auth depois de C > r* > w*
(toda ação que muda o desejado escreve) — contradição de novo, salvo falha registrada. Então, **ou toda ação terminou
convergida e o Auth = o desejado depois do último commit, ou alguma ação registrou falha e avisou**. Não há ABA: o argumento
só usa a última escrita. O resíduo (uma escrita que o cliente deu por falha mas o Auth aplicou depois — timeout) e a
divergência antiga (o caso do ensaio) ficam para a 14ª checagem. A releitura não precisa da trava: lê o commitado (READ
COMMITTED); quem está no meio de uma mudança vai escrever e reler depois do próprio commit.

A releitura: `public.login_bloqueado_desejado(p_empresa uuid, p_alvo uuid) returns boolean`, `security definer`, guarda
`e_admin_na(p_empresa)` (42501) + o alvo tem linha em `membros` DESTA empresa em qualquer situação, encerrada incluída
(42501 "Este usuário não pertence a esta empresa."); devolve só o booleano (nunca qual empresa — o mesmo que
`ativo_em_outra_empresa` já revela a esse administrador). Custo: 1 RPC + 1 chamada ao Auth a mais só quando a primeira
escrita não bate com a releitura; no caso comum, 1 RPC a mais por ação que escreveu no Auth.

No app: `reconciliarLogin(dependências, decisão)` puro, com `escrever(bloquear)` e `reler()` injetados; `aplicarLoginNoAuth`
continua o ÚNICO lugar de `updateUserById` em `actions/admin.ts` (a escrita é a closure dele) e continua recebendo só a
`DecisaoLogin` tipada (a trava da F69 sobre a fonte das actions vale, agora com 3 chamadores: convite, desativar/reativar e
tirar). O resultado ganha dois valores: `sem-releitura` e `nao-convergiu`, ambos com registro de falha e aviso.

**A tabela do login** (o desejado depois de cada ação; A e B = duas empresas; "outra" = vínculo na outra empresa):

| Ação em A | A antes → depois | outra ativa? | `tinha`/`tem` | decisão | desejado depois |
|---|---|---|---|---|---|
| convidar conta nova | — → ativa | — | f/t | desbanir | liberada |
| vincular conta só de B | — → ativa | sim | t/t | nada | liberada |
| vincular conta só de B | — → ativa | não (B inativa/encerrada) | f/t | desbanir | liberada |
| desativar | ativa → inativa | sim | t/t | nada | liberada |
| desativar | ativa → inativa | não | t/f | banir | bloqueada |
| reativar | inativa → ativa | sim | t/t | nada | liberada |
| reativar | inativa → ativa | não | f/t | desbanir | liberada |
| tirar | ativa → encerrada | sim | t/t | nada | liberada |
| tirar | ativa → encerrada | não | t/f | banir | bloqueada |
| tirar | inativa → encerrada | sim | t/t | nada | liberada |
| tirar | inativa → encerrada | não | f/f | **banir** (evento desativou, `tem` = f) | bloqueada (já devia estar) |
| reconvidar (reabrir) | encerrada → ativa | sim | t/t | nada | liberada |
| reconvidar (reabrir) | encerrada → ativa | não | f/t | desbanir | liberada |
| reativar encerrado | — | — | recusa 22023 | nada | inalterado |
| qualquer, sem resposta do banco | — | — | — | nada + falha | inalterado |

**A corrida (fato 12), como linha do tempo** — conta X com vínculo ativo em A e inativo em B; T1 = admin de A desativa, T2 =
admin de B reativa. `c` = commit, `a` = escrita no Auth completada, `r` = releitura.

| # | Entrelaçamento | Sem reconciliação | Com o protocolo |
|---|---|---|---|
| E1 | cT1 aT1(ban) cT2 aT2(unban) | liberada ✓ | T1 relê depois de aT1: se rT1 < cT2 → lê bloqueada = escrito, para; T2 relê liberada, para → liberada ✓ |
| E2 | cT1 cT2 aT2(unban) aT1(ban) | **bloqueada com vínculo ativo em B ✗** | T1 relê depois de aT1 → lê liberada ≠ ban → escreve unban, relê liberada, para → liberada ✓ |
| E3 | cT2 cT1 … (B reativa antes; A desativa depois) | T2 tinha=t → nada; T1 tem=t → nada → liberada ✓ | ninguém escreve → liberada ✓ |
| E4 | cT1 aT1(ban) rT1 cT2 aT2(unban) rT2 | liberada ✓ | idem ✓ |
| E5 | cT1 cT2 aT1(ban) rT1 aT2(unban) rT2 | liberada ✓ (por acaso) | rT1 lê liberada ≠ ban → T1 escreve unban (2ª) → liberada ✓ |
| E6 | inverso: X ativa só em A; T1 = A desativa, T2 = B (inativa) reativa e logo desativa (T3) | — | a última escrita é relida contra o último commit → bloqueada ✓ |
| E7 | aT1 dá erro (timeout) e o Auth aplica depois | pode divergir | T1 conta a tentativa, relê e reescreve; se esgotar 3, `nao-convergiu` + aviso; a 14ª checagem pega o resíduo |
| E8 | releitura sem resposta | — | `sem-releitura`: nada mais no Auth, falha registrada, aviso |
| E9 | commit sem resposta do banco | nada (fail closed) | nada (fail closed), intocado |

O teste de mesa (`login-desejado.test.ts`) roda E1–E9 com um Auth falso e um banco falso, em ordem controlada, e confere que
o estado final do Auth = o desejado depois do último commit, ou que a falha foi registrada.

**D13 — A 14ª checagem.** Chave `login_divergente_do_vinculo`: contas de `auth.users` com perfil não arquivado, fora da
plataforma, com ≥ 1 membership, em que `login_bloqueio_desejado(conta) <> coalesce(banned_until > now(), false)`. **O "antes"
mediu 1 no ensaio (produção 0) → bloqueio da ordem:** a chave NÃO entra em `checagens_integridade_nucleo`, no resumo, no
alarme, na linha de base nem em `CHECAGENS` (o alarme trata chave sem base como achado, e pôr a base em 1 seria aceitar o
achado sem o Johnny). Ela entra no **diagnóstico do `/dev`**, onde não alarma: `public.dev_checagem_login_divergente()
returns table (chave text, total bigint)`, `security definer`, guarda `e_plataforma()` (42501), só `chave, total`; no app,
`CHECAGENS_DE_DIAGNOSTICO` em `queries/dev.ts` (fora de `CHECAGENS`/`TOTAL_CHECAGENS`), mostrada no card "Integridade (do
sistema)" com a marca "fora do alarme". `cobertura.test.mts` ganha a asserção contrária: a chave NÃO está no núcleo, nem na
linha de base, nem em `CHECAGENS` (a decisão é do Johnny; para entrar no alarme, o molde F64 inteiro num commit só). O topo
do relatório leva o número (ensaio 1, produção 0) e as duas opções dele.

### 2.4 A plataforma e o "Quem fez"

**D14 — A lista da plataforma.** `public.contas_da_plataforma() returns table (id uuid, nome text, email text, ultimo_acesso
timestamptz, banido boolean, desde timestamptz)`, `security definer`, guarda `e_plataforma()` → 42501 "Esta lista é só do
suporte do sistema.". Card "Contas do suporte do sistema" no `/dev`, depois de "Integridade", só leitura, sem botão, com a
frase "Conceder ou tirar o acesso do suporte do sistema é feito por migration (RUNBOOK-BANCO, Anexo F69B), nunca por esta
tela." O `/dev` já só abre para a plataforma (layout + CHECK `membros_sem_cargo_dev`); a função recusa por conta própria.

**D15 — O "(suporte do sistema)".** `public.ids_do_suporte_do_sistema() returns table (id uuid)`, `security definer`: os
`profile_id` de `plataforma_admins` para quem é membro ativo de alguma empresa ou é a plataforma (a régua do 3º ramo de
`perfis_de_colegas`); vazio para sem sessão e para perfil sem membership (nunca erro). No app: `suporteDoSistema()` em
`src/lib/queries/suporte-do-sistema.ts`, embrulhada em `cache()` (React 19: memoiza por request em Server Component; fora do
render — Server Action — não memoiza, e cada action a chama uma vez; o `cache` guarda erro também, então a função captura a
falha, registra e devolve o conjunto vazio: sem rótulo é cosmético, nunca acesso). O rótulo de fonte única
`ROTULO_SUPORTE_DO_SISTEMA` muda para o módulo puro `src/lib/autoria.ts`, com `rotularAutor(nome, autorId, conjunto)`. Os
leitores passam a trazer o id do autor (a coluna `criado_por`/`gerado_por`/`autor` da própria linha, ou `id` no embed) e
rotulam na query: os 10 pontos do fato 11 (com o `import-logs.ts`). `listarAutoresDaAuditoria` rotula pelo conjunto; a
heurística sai. A porta continua com `autor: null` (`fonte-porta.ts`, `lista-branca-porta.ts`).

**D16 — As formas e a fronteira.** Cada RPC nova na porta única (`chamarRpc`) com forma Zod estrita em `queries/formas/`
(`leituraDeRpc`/`reciboDeRpc`), no `CATALOGO`, com os mapas de anuláveis onde a coluna sai nula
(`contas_da_plataforma.nome/email/ultimo_acesso`; `login_bloqueado_desejado` escalar anulável), `fronteira-admin.test.ts`
(`RPCS` + motivo), as actions novas com guarda (`exigirAdmin`/`exigirDev`) e `empresaDoRender` conferida antes de tocar
qualquer client (`empresa-do-render-gestao.test.ts`), `empresa-legada-catraca.test.ts` (o contador de `aut.empresaId` de
`actions/admin.ts` sobe pelas actions novas, declarado), `database.ts` à mão com data (as funções e a coluna novas) e o
conferidor (`scripts/formas/conferir.mts`) com os descritores novos.

**D17 — A contração.** Nenhuma forma de retorno muda: `vincular_conta`, `contas_da_empresa`, `conta_por_email` e
`exigir_gestao_de` são recriadas com a MESMA assinatura e o MESMO `returns`; as funções novas são novas. **Sem PR de
contração.**

**D18 — O injetor.** Uma mutação por classe de trava SQL desta fase, cada uma derrubada por rótulo literal de roteiro:
(1) tirar apagando a linha; (2) tirar sem a trava do último administrador; (3) reconvite recusando o encerrado (23505 de
volta); (4) reconvite reabrindo sem o cargo do convite; (5) leitura de domínios sem a guarda; (6) escrita de domínio aceitando
`e_admin_na`; (7) lista da plataforma sem a guarda; (8) conjunto do rótulo para quem não é membro; (9) a 14ª chave sempre 0.
Teto `234 → 243` ("DE 234 PARA 243 NA F70C"), com `prova` em todas; quarentena continua 2 (< ⅓).

**D19 — A versão e o registry.** `1.82.0` (fase → MINOR). Mudanças em linguagem de operador: Tirar da empresa; a aba
Domínios; o convite e a troca de e-mail pela lista da empresa; "(suporte do sistema)" no histórico; o login de quem trabalha
em mais de uma empresa fica certo quando duas empresas mexem na conta ao mesmo tempo; no `/dev`, a lista das contas do
suporte e a conferência do login.

**D20 — A prova de "só muda o que a fase põe" para a WAP.**

| Camada | O que prova | O que NÃO prova |
|---|---|---|
| lista de usuários conta a conta (ensaio e produção, com as claims de cada admin, rollback) | `contas_da_empresa` recriada devolve o mesmo vetor `n|at|ban|out|h` de antes | o que a tela renderiza |
| leitura dos domínios com as claims de um admin da WAP | os 3, na ordem do texto de hoje | que o formulário use a lista (isso é a mesa) |
| prévia + fotos (WAP, antes × depois) | as telas que a fase não muda saem iguais; as que muda, com cada diferença declarada | dados reais (é prévia fictícia) |
| marcadores do smoke no HTML de produção | "(suporte do sistema)" e a aba Domínios existem no ar para a conta do smoke | aparência |
| as 13 checagens + o conferidor (0 recusadas) | o banco novo não mudou dado nem forma | — |
| tempo por rota (régua escrita antes) | o conjunto do rótulo e a leitura de domínios não custaram experiência | carga real de pico |
| catálogo (md5 por função, policies, `anon`) | só mudou o que a fase lista | — |

## 3. As tabelas-verdade

### 3.1 A membership (as linhas são os estados; nenhuma célula sem destino)

| Leitor/escritor ↓ · estado → | ativa | desativada | **encerrada** (nova) | conta arquivada | plataforma | perfil sem membership |
|---|---|---|---|---|---|---|
| lista de usuários (`contas_da_empresa`) | aparece | aparece ("Desativado") | **some** (recriada: `encerrado_em is null`) | some (igual) | não aparece (igual) | não aparece (igual) |
| `listarUsuarios` (leitura de `membros` pela sessão) | idem | idem | **some** (`.is('encerrado_em', null)`) | idem | idem | idem |
| `papel_atual`/`papel_na_empresa`/conjuntos | dá acesso | sem acesso | sem acesso (é inativa) — sem mudança | sem acesso | `dev` em toda empresa | sem acesso |
| `perfis_de_colegas` (o nome no "Quem fez") | legível p/ colega | legível | **legível** (a linha fica) | legível | legível p/ membro ativo | legível só p/ plataforma |
| `conta_por_email` | `membro_aqui` t | `membro_aqui` t, `ativo_aqui` f | **`membro_aqui` f** (recriada) | `perfil_arquivado` t | `alvo_plataforma` t | `membro_aqui` f |
| `vincular_conta` | 23505 | 23505 | **reabre** (cargo + filiais do convite) | P0002 | 42501 | insere |
| `definir_situacao_na_empresa` (Reativar/Desativar) | gere | gere | **22023 "foi tirada… convide"** (via `exigir_gestao_de`) | P0002 | 42501 | P0002 |
| `tirar_da_empresa` (nova) | encerra | encerra | 22023 (já tirada) | P0002 | 42501 | P0002 |
| `apagar_usuario` (dev/plataforma) | arquiva | arquiva | 22023 nesta empresa (pela guarda); pela empresa em que é ativa, arquiva | P0002 | 42501 | P0002 |
| editar cargo/filiais, encerrar sessões, trocar e-mail | gere | gere | 22023 (a guarda) | P0002 | 42501 | P0002 |
| `idsDeAdminsAtivos` / trava do último admin | conta (se admin) | não conta | não conta | não conta | não conta (01/12-5) | — |
| seletor de empresa / contexto | oferece | não oferece | não oferece | — | todas | nenhuma |
| regra do bloqueio (desejado) | liberada | bloqueada se nenhuma outra ativa | idem desativada | não se mexe | não se mexe | não se mexe |
| reconvite | — (23505/link) | — (reenvio de link) | **reabre** | recusa | recusa | vincula |
| "Reativar" | — | reativa | **recusa com a frase do convite** | — | — | — |
| `operador_sem_filial` (checagem) | conta se operador sem filial | não conta | não conta (inativa, sem filial) | — | — | — |
| `listarAutoresDaAuditoria` (filtro) | autor | autor | **autor** (nome sem rótulo) | autor | autor + "(suporte do sistema)" pelo conjunto | **sem rótulo** (a heurística sai) |

### 3.2 Os domínios

| Consumidor | Hoje | Depois | WAP (texto) | Alfa (`@alfa.example`) |
|---|---|---|---|---|
| `handle_new_user` | `empresa_dominios`, alguma empresa | igual (D0–D5 de `dominios_login.sql`) | igual | casa `@alfa.example` |
| `conta_por_email.dominio_aceito_aqui` | lista da empresa | igual (recriada só no encerrado) | igual | idem |
| `vincular_conta` 22023 | lista da empresa | igual | igual | idem |
| `conferir_troca_de_email` 22023 | lista da empresa | igual | igual | idem |
| `email_casa_dominio` | casamento | igual | — | — |
| convite: validação no cliente | espelho WAP | prop `dominios` do Server Component | `Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com podem ser convidados.` (byte a byte) | `Só e-mails @alfa.example podem ser convidados.` |
| convite: texto de ajuda do campo e placeholder | espelho WAP | `textoDosDominios(dominios)`, `nome${dominios[0]}` | `nome@wap.ind.br` | `nome@alfa.example` |
| convite: Zod da action | espelho WAP | fábrica com a lista de `aut.empresaId` | igual | aceita `@alfa.example`, recusa `@wap.ind.br` |
| `msgDominioNaoAceito` | `DOMINIOS_TEXTO` | `msgDominioNaoAceito(texto)` | igual | idem |
| troca de e-mail (diálogo e Zod) | espelho WAP | prop + fábrica (empresa escolhida) | `O e-mail precisa terminar com @wap.ind.br, @stefanini.com ou @latam.stefanini.com` | `…com @alfa.example` |
| aba Domínios (nova) | — | `dominios_da_empresa` | as 3 na ordem da D7 | a da Alfa |
| ajuda (6 arquivos) | espelho | **espelho (F71)** | igual | — (retrato da WAP até a F71) |

### 3.3 O "Quem fez" (texto para um autor de cada tipo; "Fulano" = nome fictício)

| Ponto (leitura → exibição) | plataforma | membro | ex-membro encerrado | perfil de auto-cadastro sem membership |
|---|---|---|---|---|
| movimentações (`formas/movimentacoes.ts:35`, `:179` → `linha-do-tempo.tsx:308`, `lista-movimentacoes.tsx:201`) | `Fulano (suporte do sistema)` (antes: `Fulano`) | `Fulano` | `Fulano` | `Fulano` (não é autor possível sem acesso; se for, sem rótulo) |
| anotações (`formas/ativos.ts:113` → `linha-do-tempo.tsx:131`) | idem | idem | idem | idem |
| anotações no relatório (`fonte-operador.ts:349` → `montagem/estoque.ts:410` → `manutencao-casos.tsx:132`) | idem (gerado com o rótulo) | idem | idem | idem |
| lançamentos de item (`formas/itens.ts:57` → `historico-lancamentos.tsx:159`, `:290`; CSV `exportar.ts:456`) | idem, também no CSV | idem | idem | idem |
| termos (`formas/termos.ts:51` → `termos-da-ficha.tsx:189`) | idem | idem | idem | idem |
| relatórios gerados (`formas/relatorios-gerados.ts:306`, `formas/relatorios.ts:198` → `gerados/page.tsx:220`, `gerados/[id]/page.tsx:122`, `versao-snapshot.ts:20`) | idem | idem | idem | idem |
| trilha (`formas/eventos-admin.ts:15` → `auditoria-tabela.tsx:54`; CSV `dev/acoes-export.ts:76`) | idem, também no CSV | idem | idem | idem |
| filtro "Quem fez" (`listarAutoresDaAuditoria`) | `Fulano (suporte do sistema)` pelo CONJUNTO | `Fulano` | `Fulano` | **`Fulano`** (antes: `Fulano (suporte do sistema)` — o defeito) |
| histórico de imports (`import-logs.ts:708` → `admin/importar/page.tsx:136`) | idem | idem | idem | idem |
| a porta (`/r/**`) | sem nome (`autor: null`) | sem nome | sem nome | sem nome |

Fonte do conjunto: `ids_do_suporte_do_sistema()` (plataforma_admins), lida uma vez por request.

### 3.4 As travas (fato 15) — hoje → depois

| Trava | Hoje | Depois |
|---|---|---|
| `fronteira-admin.test.ts` | `RPCS` de `queries/admin.ts` | + `dominios_da_empresa`, `login_bloqueado_desejado`; `FROM_SESSAO` de `membros` com o filtro do encerrado |
| `conta-compartilhada.test.ts` | `aplicarLoginNoAuth(` = 3 (1 def + 2 chamadas), 2 actions conhecidas | 4 (1 + 3: convite, desativar/reativar, **tirar**); `updateUserById(` 1 vez em `admin.ts`; `876000h` só em `conta-compartilhada.ts` |
| `convite.test.ts` | decisões por caso | + o encerrado como não-membro; `decidirConvite(resposta, papel, textoDominios)` |
| `guardas-de-action.test.ts` | toda action com guarda | + `tirarDaEmpresa`, `acrescentarDominio`, `retirarDominio` |
| `empresa-do-render-gestao.test.ts` | casos de gestão | + as 3 actions novas |
| `dominios-sql.test.ts` | espelho = seed | igual (o espelho fica) |
| `dominios-email.test.ts` | texto da WAP | igual + `textoDosDominios` |
| `sem-sigla.test.ts` | 2 exceções destino F70C | `login/page.tsx` fica; `dominios-email.ts` destino → F71 |
| `sem-literais.test.ts` | 12 leitores da identidade | igual |
| `gestao.test.ts` (ajuda) | prosa para cada verbo | exceção nominal `SEM_PROSA_ATE_A_F71` (3) com catraca |
| `espelho-dominios.test.ts` (nova) | — | nenhum import do espelho fora da ajuda e dos testes |
| `login-desejado.test.ts` (nova) | — | tabela do login + E1–E9 com Auth falso |
| `autoria.test.ts` (nova) | — | rótulo pelo conjunto; auto-cadastro sem rótulo |
| `dominios_login.sql` | D0–D5 | igual (o gatilho continua lendo a tabela) |
| `cargo_por_empresa.sql` | P/Q/D | Qa varre os corpos novos (nenhum chama primitiva sem empresa) |
| `plataforma_sem_membership.sql` | P1–P11 | + a plataforma não é alvo de `tirar_da_empresa` |
| `identidade_por_empresa.sql` | I1–I25, E1–E6 | o encerrado em `conta_por_email`/`contas_da_empresa` |
| `isolamento_tenant.sql` | A↔B | + domínios, tirar, releitura com a empresa de outro (42501) |
| `catalogo_secdef.sql` | 83 nomes | **91** (+8 definer: `dominios_da_empresa`, `acrescentar_dominio_da_empresa`, `retirar_dominio_da_empresa`, `tirar_da_empresa`, `login_bloqueado_desejado`, `dev_checagem_login_divergente`, `contas_da_plataforma`, `ids_do_suporte_do_sistema`) |
| `definer_sem_tenant.sql` | universo | + `dominios_da_empresa`, `tirar_da_empresa`, `login_bloqueado_desejado` em `k_escopo_ok`; `acrescentar_`/`retirar_dominio_da_empresa` em `k_escopo_excecao` (guarda `e_plataforma`, motivo) |
| `integridade_tenant.sql` L4 | `proname not in (…)` | + as 9 novas nas duas listas |
| `catalogo_policies.sql` | 62 policies | 62, texto igual |
| `seguranca_catalogo.sql` | `anon` 2 | 2 |
| `imutabilidade_tenant.sql` | 4 exceções | igual (`membros` já é exceção) |
| `integridade_alarme.sql` | 13 cenários | 13 (a 14ª fica fora do alarme) |
| `cobertura.test.mts` | 13 chaves em 3 lugares | igual + a 14ª ausente do núcleo/linha de base/`CHECAGENS` |
| `migrations-f38.test.ts` | `DA_F38` até 0241 | + 0242–0247; `RECRIACOES_AUTORIZADAS` se alguma recriada for intocável |
| `diff-tipos.test.mts` | funções 123 | **132** (+9), comentário F70C |
| `mutacoes.test.mts` | teto 234 | 243 |
| `rollback-f70b.test.ts` e irmãos | F70B-desfaz é o 1º da cadeia | F70C-desfaz antes dele |

## 4. As migrations, a ordem de apply e a de rollback

| # | Arquivo | Conteúdo | Classe |
|---|---|---|---|
| 0242 | `0242_membros_vinculo_encerrado.sql` | `membros.encerrado_em` + `membros_encerrado_inativo` | ADITIVA |
| 0243 | `0243_gestao_recusa_encerrado.sql` | `exigir_gestao_de` recriada (+ a recusa do encerrado, no fim) | ADITIVA |
| 0244 | `0244_dominios_por_tela.sql` | `dominios_da_empresa`, `acrescentar_dominio_da_empresa`, `retirar_dominio_da_empresa`; o `comment` de `eventos_admin.acao` com os 3 verbos novos | ADITIVA |
| 0245 | `0245_tirar_e_reconvite.sql` | `tirar_da_empresa`; `vincular_conta`, `contas_da_empresa`, `conta_por_email` recriadas | ADITIVA |
| 0246 | `0246_login_desejado.sql` | `login_bloqueio_desejado` (interna), `login_bloqueado_desejado`, `dev_checagem_login_divergente` | ADITIVA |
| 0247 | `0247_suporte_do_sistema.sql` | `contas_da_plataforma`, `ids_do_suporte_do_sistema` | ADITIVA |

Funções em `public`: 136 → **145** (+9); `security definer`: 83 → **91** (+8; `login_bloqueio_desejado` é invoker, sem
EXECUTE). `authenticated_security_definer`: 50 → **58** (+8, pelo desenho — declarado antes do apply). `anon`: 2 → 2.
`rls_enabled_no_policy`: 8 → 8. Policies: 62, md5 igual.

**Rollback** (`supabase/rollback/F70C-desfaz.sql`, o inverso do apply): 0) **recusa** com a contagem se houver linha de
`membros` com `encerrado_em` não nulo ou linha de `empresa_dominios` fora do seed da WAP (desfazer perderia o estado); 1)
0247: `drop function if exists` das duas; 2) 0246: as três; 3) 0245: `drop` de `tirar_da_empresa` e os corpos de
`vincular_conta`/`contas_da_empresa`/`conta_por_email` da 0228/0219 recriados byte a byte; 4) 0244: as três + o `comment` da
0196; 5) 0243: `exigir_gestao_de` da 0228; 6) 0242: `drop constraint if exists` + `drop column if exists`. **A ordem
operacional:** o revert do PR de código + o deploy (o app velho não chama nada novo) → depois o arquivo, pelo `execute_sql`
com o conteúdo exato. Sem contração, não há função antiga a recriar antes do revert. O rodapé de cada migration repete a sua
parte.

## 5. O app (Frente D), por arquivo

- `src/lib/auth/dominios-texto.ts` (novo, puro): `textoDosDominios`, `emailCasaDominios`, `msgDominioNaoAceito(texto)`.
- `src/lib/auth/dominios-email.ts`: o espelho para a ajuda, `DOMINIOS_TEXTO = textoDosDominios(DOMINIOS_OPERADOR)`.
- `src/lib/validators/admin.ts`: fábricas dos schemas.
- `src/lib/auth/convite.ts`: `decidirConvite(resposta, papel, textoDominios)`; o encerrado já chega como não-membro.
- `src/lib/auth/login-desejado.ts` (novo, puro): `loginBloqueadoDesejado`, `reconciliarLogin`.
- `src/lib/actions/admin.ts`: `aplicarLoginNoAuth` com a releitura; `tirarDaEmpresa`; `acrescentarDominio`,
  `retirarDominio` (guarda: a plataforma — a action confere e o banco decide); o convite com a lista da empresa.
- `src/lib/actions/dev.ts`: a troca de e-mail com a lista da empresa escolhida.
- `src/lib/queries/admin.ts`: `dominiosDaEmpresa`, `loginBloqueadoDesejado`; `listarUsuarios` sem o encerrado.
- `src/lib/queries/dev.ts`: `contasDaPlataforma`, `checagemLoginDivergente`, `CHECAGENS_DE_DIAGNOSTICO`.
- `src/lib/queries/suporte-do-sistema.ts` (novo) + `src/lib/autoria.ts` (novo, puro).
- Os leitores do "Quem fez" (§3.3) rotulam pelo conjunto.
- `src/lib/auditoria.ts`: 3 verbos.
- Componentes: `abas-usuarios.tsx` (+ Domínios), `dominios-da-empresa.tsx` (novo), `status-usuario-acoes.tsx` (+ Tirar),
  `convidar-usuario-dialog.tsx` e `alterar-email-dialog.tsx` (prop `dominios`), `/dev` (`contas-da-plataforma.tsx` novo,
  a 14ª no painel de integridade).
- Prévia `scripts/design/previa-f70c.tsx` (antes: as telas de hoje; depois: + WAP e Alfa nas telas novas).

## 6. As provas vivas (Frente G) — resumo do roteiro

1. CI verde sobre o SHA congelado. 2. Ensaio: o "antes" refeito; apply uma a uma com md5 = arquivo; a lista conta a conta
igual; domínios com as claims do admin (3, na ordem) e de um operador (42501); a 14ª = 1 (o "antes"); a lista da plataforma
com as claims de um admin → 42501. 3. **A fixture (ensaio, `begin … rollback`)**: empresa "Empresa Alfa", domínio
`@alfa.example`, uma filial, uma conta fictícia de perfil existente vinculada às duas (sem Auth: a conta é uma linha de
`auth.users` plantada na transação, desfeita no rollback), uma conta de plataforma plantada; a plataforma acrescenta/retira
domínio; o admin da Alfa tira a conta → a linha fica, o colega lê o nome; o reconvite reabre com o cargo/filial; a releitura
responde certo em cada passo; a 14ª conta o que a fixture montou; contagens de `empresas`, `filiais`, `membros`,
`empresa_dominios`, `profiles` iguais depois. 4. Produção (só leitura, claims com rollback): catálogo, conta a conta (as 4
contas que leem), domínios (3 na ordem), plataforma (2 com as claims de cada plataforma; 42501 com as de um admin), conjunto
do rótulo (2), a 14ª = 0, as 13 iguais, smoke, conferidor, advisors, paridade. 5. Merge, deploy, `/api/saude`, smoke com
marcadores, `medir.mjs`, Parte B, PR de documentação + tag.

## 7. O que este plano não resolve (vai para o relatório)

- A divergência do ensaio (1 conta) não é consertada (escrita de identidade em banco vivo está fora); a decisão é do Johnny.
- Conta encerrada em TODAS as empresas não aparece em lista nenhuma: apagá-la exige a plataforma numa empresa em que ela
  esteja… em nenhuma — backlog ("apagar conta sem vínculo vivo").
- A ajuda continua descrevendo a WAP (F71), e não fala do tirar nem da aba Domínios (exceção nominal no teste).
