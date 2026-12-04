# Relatório F69 — a identidade e a governança de contas por empresa

**v1.78.0** — as migrations `0218`–`0222` (a expansão) aplicadas no ENSAIO (11:20–11:24 -03) e em PRODUÇÃO (11:29–11:32 -03)
em 01/12/2026, migration a migration, cada `prosrc` e cada comentário iguais aos do arquivo, a paridade do catálogo fechada
(funções `15aab129…`, policies `4b479600…` nos dois bancos); a leitura de perfis igual conta a conta nos dois bancos (divergência
0); a régua da lista de usuários igual pelos dois caminhos; o smoke 115 OK · 0 falha e o conferidor 0 recusadas com o app velho
no ar · SHA de código congelado **`2b5d658f`** · CI verde sobre ele (71 roteiros, 1509 asserções, o injetor 217/217) · plano
[`PLAN-F69.md`](PLAN-F69.md) · ata `DECISOES.md` (2026-12-01 · F69) · evidência em [`f69-evidencias/`](f69-evidencias/) ·
[PR #108](https://github.com/vmatusita/ti-wap-inventory-control/pull/108) · merge `d4e8f8f1` e deploy pronto em 01/12 11:50
(`/api/saude` 1.78.0; a página nova da lista de usuários = o caminho velho, campo a campo) · **a contração (`0223`) em
04/12/2026** — ensaio 10:02, produção 10:04 —, o `handle_new_user` vivo só com o perfil nos dois bancos (`7ce5dfe9…` = o
arquivo), a paridade do catálogo fechada com a fase inteira (funções `b7f06929…`, policies `4b479600…`), o smoke 115 OK · 0
falha de novo e a Parte B sem deriva (só os 2 achados de dado do #84) · a tag `v1.78.0` no merge do PR de documentação.
Escrito em duas etapas: até a seção 7.3 antes do merge; o fecho (7.4, 7.5, 14–17) no PR de documentação.

> A décima primeira fase da virada multiempresa. Até aqui a identidade era da PLATAFORMA inteira: os domínios aceitos no login
> eram três `ilike` no gatilho de conta nova, toda conta nova nascia operador da WAP, a tela de usuários enumerava o projeto Auth
> inteiro (`listUsers`) e o nome de todo perfil era legível por todo membro ativo. Com duas empresas, cada um desses caminhos
> deixaria o admin de uma ver (ou gerir) gente da outra. A F69 faz da identidade uma coisa POR EMPRESA: os domínios viram dado
> (`empresa_dominios`), o vínculo nasce do convite na empresa dele, as leituras de conta passam por funções guardadas pela
> empresa informada, o nome de perfil é legível só por COLEGA, e as decisões do Johnny para a conta usada em mais de uma
> empresa (01/12-1 e 01/12-2) viram regra do banco com o app esperando a resposta dele.
>
> Para quem opera a WAP, nada muda: a mesma lista de usuários (provado por hash, caminho velho × novo), a mesma leitura de
> perfis conta a conta, as mesmas 61 policies e as mesmas funções fora da fase, byte a byte. O que se vê de novo: a coluna
> "Formato" em Senhas de acesso, e o convite de quem já tem conta em outra empresa dando acesso sem gerar link.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.0 O que está pendente

- **Desligar o cadastro público nos dois projetos — o passo mais importante que ficou com você.** O agente mediu (endpoint
  público `GET /auth/v1/settings`, 01/12 e de novo 04/12 depois da contração): `disable_signup: false` em PRODUÇÃO e no
  ENSAIO. Até a contração (`0223`, aplicada em 04/12 10:04), um cadastro público com e-mail de domínio aceito nasceria OPERADOR
  ATIVO da WAP; medido: nenhuma conta foi criada em produção desde 01/12 (`auth.users` criadas depois de 01/12 = 0). Agora,
  depois da contração, quem se cadastra por fora do convite nasce só com o perfil, sem vínculo nenhum — não lê nada —, mas a
  conta fica no Auth sem aparecer em tela nenhuma. O convite não depende do cadastro público (ele usa a API administrativa). No
  painel da Supabase de cada projeto: *Authentication › Sign In / Providers › User Signups* → desligar **"Allow new users to
  sign up"**. É configuração do Auth, fora do que o agente pode mudar.
- **As senhas de acesso dos gestores.** A coluna nova "Formato" mostra o que já era verdade desde a F68: em produção, as 5
  senhas ATIVAS são do formato antigo (scrypt) — **não abrem mais** a porta pública; a única do formato atual (bcrypt) está
  revogada. Quem usa o relatório por senha precisa de uma senha nova: em *Administração › Senhas de acesso*, "Criar senha", e
  revogar as antigas.
- **Do roteiro da F68B, se ainda não foi feito:** apagar `VIEW_SESSION_SECRET` da Vercel; a issue #103 (o `env` da Parte A do
  `saude.yml` — medido em 04/12: a Parte A agendada segue vermelha por "sem SMOKE_SUPABASE_URL/SMOKE_SUPABASE_ANON_KEY", igual
  a antes da fase); a issue #84 (2 achados de dado de produção, `backup_orfao` 12 e `detentor_em_estado_sem_dono` 1 — os únicos
  vermelhos da Parte B depois da contração). Nenhum mudou nesta fase.
- **No ensaio, a persona `seed.admin` está DESATIVADA** (e a senha do seed não confere): o conferidor do ensaio roda como
  `seed.consulta`, e as duas leituras de administrador recusam essa persona (a guarda funcionando). Se quiser o conferidor do
  ensaio exercendo as leituras de admin, reative a persona pela tela do ensaio. Opcional.

## 1.1 O rollback — se a identidade por empresa der problema

A ordem é: **primeiro o app** (revert do PR #108 e deploy — o app velho volta a gravar o cargo sobre a membership do gatilho e
a listar pelo Auth), **depois o banco**, rodando o arquivo inteiro [`supabase/rollback/F69-desfaz.sql`](../supabase/rollback/F69-desfaz.sql)
pelo SQL do painel (ou pelo `execute_sql`). Ele é idempotente nos dois estados (só a expansão; expansão + contração), devolve o
`handle_new_user` da `0153` byte a byte (com o EXECUTE de `service_role` que produção e ensaio tinham), a policy de `profiles` da
`0187`, e derruba as 8 funções e a tabela. **Ele recusa rodar** se `empresa_dominios` tiver linha além dos três domínios da
WAP — exporte essas linhas antes (RUNBOOK, Anexo F69). As memberships criadas por convite novo ficam (são vínculos reais).
Ensaiado no CI (`f69_rollback.sql`, 10/10) e em todos os rollbacks F62–F68B com a F69 no lugar (seção 11, J).

---

# 2. O que mudou, por área

- **Banco (`0218`–`0222`, expansão; `0223`, contração):** `empresa_dominios` (deny-all) + `email_casa_dominio` (sufixo exato,
  sem curinga); `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa` (as leituras por empresa, 42501 para quem não é
  admin dela); `vincular_conta`, `definir_situacao_na_empresa`, `conferir_troca_de_email` (o vínculo, a situação e a troca de
  e-mail, com o "tinha/tem vínculo ativo" sob a trava por conta); `perfis_de_colegas` + a policy de leitura de `profiles` por
  colega; o `handle_new_user` lendo a tabela (a `0222` ainda cria a membership; a `0223` não).
- **App:** `queries/admin.ts` lê só a empresa informada (toda função com `empresaId` obrigatório; nenhuma enumera o Auth; a
  lista de senhas sem o client administrativo e com o formato); o convite e o link de acesso decididos por módulos puros
  (`convite.ts`, `conta-compartilhada.ts`) a partir da resposta do banco; o ban no Auth só quando a conta fica sem vínculo ativo
  em empresa nenhuma; a troca de e-mail conferida pelo banco antes do Auth; a lista de usuários distingue "login liberado por
  outra empresa" da falha do bloqueio; a coluna "Formato" em Senhas de acesso.
- **Travas:** a fronteira de `queries/admin.ts` (allow-list), a do domínio TS↔SQL (lista fechada de literais no gatilho), a do
  link e a do ban (a decisão só da resposta do banco), os catálogos (6a-ter, `k_piso_colegas`), dois roteiros novos
  (`identidade_por_empresa.sql`, 36 asserções com duas empresas fictícias; `dominios_login.sql`, 43), o rollback
  (`f69_rollback.sql`), 13 mutações da fase no injetor (teto 205 → 217).
- **Documentos:** a ficha F69 reescrita, a F69B nova, as notas F70–F73, a MATRIZ (R-ACC-163–178), o ADR-002 §22, o Anexo F69 do
  RUNBOOK, os aninhados, a ajuda, o inventário e a ata.

# 3. Os números MEDIDOS × a ficha

O "antes" ([`antes/catalogo-e-contagens.txt`](f69-evidencias/antes/catalogo-e-contagens.txt)): produção 14 contas · 17 perfis
(3 arquivados) · 17 memberships · 2 contas de plataforma · 125 funções (74 definer) · 62 policies; ensaio 5 · 5 · 5 · 0 · 125 · 62.
O auto-cadastro LIGADO nos dois (o que a ficha não sabia). Os 15 fatos remedidos: `PLAN-F69.md` §1.

# 4. As decisões

As 20 do plano e as da revisão adversarial estão na ata (`DECISOES.md`, 2026-12-01 · F69, itens (i)–(vii) e (a)–(m)). As que
mudam o que se mede: `empresa_dominios` deny-all (não a policy do plano); a `0223` ADITIVA; a "membership do gatilho" presa ao
nascimento com o perfil; o teto 217; a régua pela página real (a mesa não tem o caminho velho com `listUsers`).

# 5. A revisão adversarial (antes do congelamento)

Quatro lentes (banco, app, travas, escopo) + um cético por achado alto, em contexto limpo, sobre `f8a8a50c`. Os confirmados
viraram correção antes do SHA congelado: o I12/I15/I21 vazios (reescritos), a autoria sem prova no CI (I25), a janela da
expansão viva para sempre (o nascimento com o perfil), a conta da plataforma vinculável por admin comum (recusada no banco), a
decisão do link lida antes da trava (`tem_outra_empresa` sob a trava), o `vincular-e-link` sem trilha, a lista acusando como erro o
estado certo, as travas do ban, do link, da fronteira e do domínio fracas, o rb1 autorreferente (rb1b), o rollback sem o
`service_role` de produção, e a régua velha nunca medida pelo caminho real. Refutados: o `conta_por_email` "dizendo demais" (a
ordem pede exatamente aquilo) e a corrida do ban como alcançável hoje (resíduo para a F70). Lista completa: `PLAN-F69.md` §13.

# 6. Os roteiros, o injetor e o CI

CI do SHA congelado `2b5d658f` (run 46663913433): `verificar` ✓ · `banco-sem-docker` ✓ — 71 roteiros, 1509 asserções
(`identidade_por_empresa` 36, `dominios_login` 43, `f69_rollback` 10), o injetor **217/217** detectadas pelo cenário nomeado
(quarentena 2), `db:types:diff` VERDE (40 relações · 370 colunas · 121 funções). Mesa: vitest 9376 casos (292 arquivos), lint,
typecheck, contraste, `verificar:actions`, build. ([`G/ci-sha-congelado.txt`](f69-evidencias/G/ci-sha-congelado.txt))

O `npm run build` do SHA congelado ([`G/build-sha-congelado.txt`](f69-evidencias/G/build-sha-congelado.txt)):

```
▲ Next.js 16.3.5 (Turbopack)
✓ Compiled successfully in 13.0s
  Running TypeScript ...
✓ Generating static pages using 7 workers (32/32) in 1927ms
Route (app)  — 39 rotas (ƒ dinâmicas; ○ /login e /_not-found estáticas) — a lista inteira no arquivo de evidência
ƒ Proxy (Middleware)
build exit 0
```

# 7. O apply

## 7.1 O ensaio (`sgmvldiizsrjbxzzpmhh`) — [`G-apply/1-ensaio-apply.txt`](f69-evidencias/G-apply/1-ensaio-apply.txt)

O "antes" refeito às 11:19 = o da manhã. As 5 migrations, cada uma `success`, cada `prosrc` e comentário = o do arquivo
([`md5-esperado.txt`](f69-evidencias/md5-esperado.txt)), as funções fora da fase `202bea95…` e as policies fora de `profiles`
`d8fb09cd…` iguais às de antes depois de CADA uma. Depois: o conta a conta (5 contas, histograma `{"0":2,"5":3}` = o de antes,
divergência 0; a sabotada acusa 1); a prova viva (`instrumentos.sql` (8), transação que termina em exceção — o domínio de fora
recusado, a conta nova com a membership da expansão, o vínculo aceitando a "membership do gatilho", desativar o único vínculo
respondendo "sem vínculo ativo"); os advisors só o declarado; as 13 checagens iguais; a régua velha = a nova (`d9ed78f0…`); o
conferidor 0 recusadas.

## 7.2 Produção (`pbtjcalbmepmrqzprusb`) — [`G-apply/2-producao-apply.txt`](f69-evidencias/G-apply/2-producao-apply.txt)

O "antes" refeito às 11:28 = o da manhã. As 5 migrations com as mesmas provas, e o catálogo inteiro IGUAL ao do ensaio (a
paridade). Depois, com o app velho (1.77.0) ainda no ar: o conta a conta das 14 contas (histograma `{"17":14}` = o de antes,
divergência 0); as leituras de conta com as claims de uma conta de plataforma ((9): 14 contas, nenhuma ativa em outra
empresa); o smoke 115 OK · 0 falha; o conferidor 273 pontos · 0 recusadas · 0 reprovados (as duas leituras de admin
exercidas); os advisors = os do ensaio; as 13 checagens na linha travada; a régua velha (4) = a nova (7) no mesmo minuto
(`7713be2c…`, n 14).

## 7.3 O merge, o deploy e a régua pela página nova — [`G-apply/3-merge-deploy.txt`](f69-evidencias/G-apply/3-merge-deploy.txt)

O PR #108 mesclado às 11:49 (merge `d4e8f8f1`, merge normal, com `verificar` e `banco-sem-docker` verdes no HEAD e no SHA
congelado); o deploy de produção pronto às **11:50:14** (o T0 da janela da contração); `/api/saude` com **`1.78.0`** e o commit
`d4e8f8f`; o smoke 115 OK · 0 falha.

**A régua da lista de usuários, caminho velho × caminho novo (o critério 11).** A página nova (`/admin/usuarios` no ar, a conta
do smoke) dá `bfa107a9…` (n 14, com vínculos `7a8e99ff…`); no mesmo minuto, o caminho velho em SQL (4t) e o novo (7t) dão
exatamente `bfa107a9…` / `7a8e99ff…`. A ponte é provada nas duas pontas: ANTES do deploy, a página velha (com `listUsers`) = o
(4t) campo a campo (pares 2 e 3, [`antes/regua-pagina-velha-producao.txt`](f69-evidencias/antes/regua-pagina-velha-producao.txt));
DEPOIS, a página nova = o (4t). E, direto página × página, o hash sem o último acesso (`id|cargo|situação|banido`, o k4) é o MESMO
na página velha das 10:58 e na nova das 11:52: `2c042470…`. O último acesso e o e-mail mudam só porque contas entraram entre os
dois momentos (a do smoke, a cada medida) — por isso se comparam pelo SQL no mesmo minuto, como a ordem pede.

> Uma armadilha medida no caminho: o instrumento (4) literal monta a tupla passando booleanas a `concat_ws`, que o Postgres
> escreve `t`/`f`; o TS escreve `true`/`false`. O primeiro par página × SQL divergiu só por isso. O (4) segue comparável com o
> (7) (os dois em SQL); a página compara com o (4t). Registrado na ata (iii).

## 7.4 A contração (`0223`) — [`G-apply/4-contracao.txt`](f69-evidencias/G-apply/4-contracao.txt)

**A janela (decisão 4).** (a) O deploy pronto às 11:50:14 de 01/12, com `/api/saude` 1.78.0. (b) A Skew Protection esgotada:
pelo molde da F67C, 12 h depois do deploy, ou seja, a partir de 23:50 de 01/12. (c) Nenhum convite em voo: o instrumento (6) deu
**0** logo antes de cada apply; o último convite de produção é de 19/11.

A contração entrou em **04/12**, não às 23:51 de 01/12. O temporizador da sessão não chegou ao fim (a sessão parou) e a fase
retomou dois dias e meio depois, muito além da janela. Nesse intervalo o banco ficou na expansão, que é o estado seguro para o
app novo: o convite cria o vínculo pelo `vincular_conta`, e a membership do gatilho só nasceria por cadastro público. Medido:
nenhuma conta nova em produção desde 01/12.

**Ensaio (10:02).** O "antes" = o estado da expansão (`15aab129…` / `4b479600…`, ledger 219). A `0223` deu `success`.
Depois dela:
- o `handle_new_user` está em **`7ce5dfe9…`** (= o arquivo, [`md5-esperado.txt`](f69-evidencias/md5-esperado.txt)): não cita
  `public.membros`, cria o perfil, lê `empresa_dominios`, definer, `search_path` vazio, EXECUTE 0/0/0/0, o gatilho `O`;
- as funções sem o `handle_new_user` estão em `94408fd9…` e as policies em `4b479600…`, iguais às de antes (nada mais mudou);
- a prova viva (uma conta de domínio aceito e uma de fora, numa transação que termina em exceção) deu `perfil_da_conta_nova: 1`,
  `membership_da_conta_nova: 0` e o domínio de fora recusado. Na expansão, a mesma prova dava membership 1;
- as 13 checagens iguais (`operador_sem_filial` 1, as outras 0);
- os advisors iguais aos da expansão.

**Produção (10:04).** O "antes" = o ensaio antes do apply (a paridade de 01/12 intacta). A `0223` deu `success`. Depois dela:
- o `handle_new_user` em `7ce5dfe9…`, com as mesmas propriedades do ensaio;
- o TSV de todas as funções em **`b7f06929…` = o do ensaio**. A paridade do catálogo fecha com a fase inteira: funções
  `b7f06929…` e policies `4b479600…` nos dois bancos;
- as funções fora do `handle_new_user` e as policies iguais às de antes;
- as identidades iguais às de 01/12: 14 contas, 17 perfis, 17 memberships, 2 de plataforma, 25 vínculos, nenhum perfil sem
  membership;
- os advisors iguais;
- o **smoke 115 OK · 1 aviso · 0 falha** com o app 1.78.0 ([`smoke-pos-contracao.txt`](f69-evidencias/G-apply/smoke-pos-contracao.txt)).

As 13 checagens deram 3 / 12 / **56** / 1 e nove 0. O `conflito_entre_filiais` caiu de 57 para 56 desde 01/12 pelo uso do
sistema, não pela fase: a trilha registra uma resolução na mesa de conflitos de `/pendencias` (`conflito_filiais_resolvido` 1,
`ativo_apagado` 1). A contração não toca linha nenhuma.

Nenhuma conta foi criada em produção para provar a contração: a prova viva é só do ensaio. Em produção a prova é o catálogo.

## 7.5 A Parte B do `saude.yml` — [`G-apply/5-parte-b.txt`](f69-evidencias/G-apply/5-parte-b.txt)

Disparada à mão depois da contração (run 47340720988, 04/12 10:07):

| | resultado |
|---|---|
| **deriva de migrations** | **0 pendente**; a mais nova no ledger é a `0223` |
| 13 chaves e releitura | OK (2 → 2 achados) |
| achados | `backup_orfao` 12 e `detentor_em_estado_sem_dono` 1, os dois do **#84**, vermelhos todo dia desde 19/10 e com os números do "antes" da fase |
| `conflito_entre_filiais` | 56, só AVISO (a linha de base pode descer) |

A execução agendada de 03/12 tinha um terceiro achado: a `0223` pendente havia 47 h. A contração fechou essa deriva. Nenhuma
linha de base foi mexida.

A Parte A agendada segue vermelha por configuração, igual a antes da fase: faltam `SMOKE_SUPABASE_URL` e
`SMOKE_SUPABASE_ANON_KEY` no workflow (issue #103, no roteiro do Johnny).

# 11. As sabotagens (A–J), com a saída real

| | o que se sabotou | quem acusou | saída |
|---|---|---|---|
| A | o domínio de volta ao gatilho, concatenado (`'%@wap' \|\| '.ind.br'`) e como regex | a trava TS↔SQL (2 testes) e o D0 no banco | [`A-sabotagem/`](f69-evidencias/A-sabotagem/A-literal-por-regex.txt) |
| B | o casamento por `like` | `dominios_login` D3 | injetor, `f69-casamento-por-like` |
| C | o vínculo pela união dos domínios | `identidade_por_empresa` I9 | injetor, `f69-vinculo-pela-uniao-dos-dominios` |
| D | a contração desfeita | I24 | injetor, `f69-contracao-desfeita` |
| E | o link sem a resposta do banco (mesa) · `tem_outra_empresa` forjado (banco) | a trava do link · I4 | [`E-sabotagem/`](f69-evidencias/E-sabotagem/E-link-resposta-forjada.txt) · injetor `f69-tem-outra-empresa-forjado` |
| F | o ternário do ban invertido · a resposta forjada | a trava do ban | [`F-sabotagem/`](f69-evidencias/F-sabotagem/) |
| G | `listUsers` de volta · função sem `empresaId` | a fronteira (4 e 2 testes) | [`G-sabotagem/`](f69-evidencias/G-sabotagem/G-fronteira.txt) |
| H | a leitura de perfis sem o recorte | I23 | injetor, `f69-perfis-sem-recorte` |
| I | a busca devolvendo o cargo de outra empresa | I4 | injetor, `f69-busca-devolve-cargo-de-outra-empresa` |
| J | o rollback: o `F69-desfaz` devolve o catálogo de antes; os rollbacks F62–F68B com a F69 no lugar | `f69_rollback` 10/10 e os 11 rollbacks verdes no CI | [`J-rollback/`](f69-evidencias/J-rollback/J-rollbacks-no-ci.txt) |

As mutações do injetor, como o CI as imprimiu: [`E-mutacoes/injetor-ci-f69.txt`](f69-evidencias/E-mutacoes/injetor-ci-f69.txt)
(13 da F69, todas `detectada`); o lote inteiro na mesa: [`injetor-mesa-f69-revisao.txt`](f69-evidencias/E-mutacoes/injetor-mesa-f69-revisao.txt).
Uma candidata ficou de fora por ser EQUIVALENTE (tirar a guarda do cargo dev do vínculo: a segunda linha, `exigir_gestao_de`,
segura o I12 — medido).

# 14. A contagem final

| | antes (v1.77.0) | depois (v1.78.0) |
|---|---|---|
| testes (Vitest) | 286 arquivos · 9.202 casos | **292 · 9.376** |
| roteiros do CI · asserções | 69 · 1.432 | **71 · 1.509** (`identidade_por_empresa` 36, `dominios_login` 43, `f69_rollback` 10) |
| mutações (teto) · quarentena | 205 · 2 | **217** (−1 + 8 + 5) · 2 (inalterada) — 217/217 detectadas |
| funções de `public` · definer · executáveis por `anon` | 125 · 74 · 2 | **133 · 81 · 2** (+8 da fase; as 2 portas de sempre) |
| as funções fora da fase (TSV com as ACL) | `202bea95…` | **`202bea95…`** (byte a byte, nos dois bancos) |
| o TSV de todas as funções | `9500b2f5…` (os dois) | `15aab129…` com a expansão · **`b7f06929…` com a contração** (os dois — a paridade) |
| policies (n · md5) | 62 · `cee318f5…` | **62 · `4b479600…`** — só a "leitura operador" de `profiles` mudou; as 61 de fora `d8fb09cd…` byte a byte |
| relações de `public` (o gate de tipos) | 39 · 113 funções | **40 · 121** (`empresa_dominios`; as funções que o PostgREST expõe) |
| advisors de segurança (INFO / WARN auth / WARN anon / WARN senha vazada / ERROR) | 7 / 42 / 2 / 1 / 0 | **8 / 49 / 2 / 1 / 0** — o INFO ganha `empresa_dominios` (deny-all declarada); o WARN ganha as 7 funções novas executáveis por `authenticated` (declaradas) |
| a leitura de perfis, conta a conta | produção 14 contas `{"17":14}` · ensaio 5 `{"0":2,"5":3}` | **igual nos dois · divergência 0** |
| a régua da lista de usuários (produção) | a página velha = (4t), campo a campo | **a página nova = (4t) = (7t)** (`bfa107a9…`, n 14); o k4 da página velha = o da nova |
| as 13 checagens (produção) | 3 / 12 / 57 / 1 · nove 0 | **igual** (depois da expansão e do deploy) · 3 / 12 / **56** / 1 depois da contração (o 57 → 56 é uma resolução na mesa de conflitos, uso do sistema — seção 7.4) |
| identidades (produção) | 14 contas · 17 perfis · 17 memberships · 2 plataforma · 25 vínculos | **igual** (depois da expansão e depois da contração, 04/12) · nenhuma conta nova desde 01/12 |
| o `handle_new_user` vivo | `6d766504…` (a `0153`, com `ilike` e a membership) | **`7ce5dfe9…`** nos dois bancos: lê `empresa_dominios`, cria só o perfil |
| a deriva da Parte B | 0 pendente | **0 pendente** (a mais nova no ledger, `0223`); só os 2 achados do #84 |
| conferidor | ensaio 248 · 0 recusadas; produção 272 · 0 recusadas | ensaio 249 · 0 recusadas (os 2 pontos de admin recusam a persona consulta, explicado); **produção 273 · 0 recusadas · 0 reprovados** |
| smoke de produção | 115 OK · 1 aviso · 0 falha | **115 OK · 1 aviso · 0 falha** (depois da expansão, depois do deploy, depois da contração) |

# 15. Os 22 critérios, autoverificados

1. ✅ lint (0 erros), test (292 arquivos · 9.376 casos, no CI e na mesa), typecheck, build (seção 6), contraste e
   `verificar:actions` verdes; `banco-sem-docker` verde no SHA congelado com os roteiros, o injetor e o `db:types:diff`.
2. ✅ `PLAN-F69.md` com os 15 fatos, o auto-cadastro, as tabelas-verdade, o censo da contração, as 20 decisões e as ordens;
   commitado (`bf93c35c`, 09:23) antes do primeiro commit que toca `supabase/`/`src/`/`scripts/` (`ca501a4d`, 09:33).
3. ✅ O "antes" dos dois bancos (09:05–09:35) com o conta a conta e a régua, só números e hashes; a régua velha pela página
   real em produção (10:58), antes de qualquer apply.
4. ✅ `0218`–`0223`, cabeçalho de classe validado pelo classificador, rollback no rodapé, `db:lock` no mesmo commit; a
   `0222`/`0223` em `RECRIACOES_AUTORIZADAS` com motivo; nenhum `update`/`delete`/backfill, `cascade`, DDL dinâmica ou policy fora
   de `profiles`; as únicas linhas escritas são as 3 do seed.
5. ✅ `empresa_dominios` (CHECK, teto, RLS, classificação), os 3 da WAP, o casamento por sufixo exato; o `handle_new_user` vivo
   nos dois bancos sem literal nem `ilike` (medido depois da `0222`); `dominios-sql.test.ts` e `dominios_login.sql` verdes.
6. ✅ (CI e app) a membership nasce do convite, numa empresa, com o domínio dela; os três estados provados no CI (E1–E6 a
   expansão com o app velho e o novo; I8–I24 o contraído com o app novo). O `handle_new_user` vivo só com o perfil nos dois
   bancos desde 04/12 (`7ce5dfe9…` = o arquivo; a prova viva do ensaio: perfil 1, membership 0 — seção 7.4).
7. ✅ CI com duas empresas: vincular sem link (I8 + `tem_outra_empresa`), a recusa do link para conta compartilhada (a decisão
   pura sobre a resposta do banco, I4/I5), desativar em A mantém B e não bane (I16), o último bane (I17), reativar/vincular tira
   (I18, I11, I11b), a troca de e-mail de outra empresa recusada salvo a plataforma (I22, I22b). Na mesa, o link e o ban só com
   a resposta do banco e falhando fechados (mapeadores estritos; sabotagens E e F).
8. ✅ Toda função exportada de `queries/admin.ts` com `empresaId` sem default; `listUsers` 0 em `src/`; a lista de senhas sem o
   client administrativo; `EMPRESA_LEGADA_ID` 0 no arquivo; `fronteira-admin.test.ts` verde (allow-list).
9. ✅ A forma nova nos dois bancos (`ab357c9b…`); divergência 0 nos dois; I23, I23b e I25 no CI; a forma da doutrina F59
   (6a-ter exata), medida pelo conta a conta.
10. ✅ I1 (o mesmo e-mail, cargos diferentes, `pode_escrever_unidade`), I3/I14/I19 (o admin de A não lista nem gere B), I4 (a
    busca de B sem o cargo de A), I20 (o último administrador por empresa).
11. ✅ a régua (seção 7.3); o conta a conta; as policies e funções de fora byte a byte; o smoke 0 falha (três vezes: depois da
    expansão, do deploy e da contração); o conferidor 0 recusadas; as 13 checagens; as identidades iguais no fim (04/12: 14
    contas · 17 perfis · 17 memberships · 2 plataforma · 25 vínculos).
12. ✅ Os advisors só com o declarado; a paridade ensaio × produção fecha na expansão (`15aab129…` / `4b479600…`) e na
    contração (`b7f06929…` / `4b479600…`).
13. ✅ `F69-desfaz.sql` ensaiado no CI (10/10), a ordem (revert do app primeiro) escrita; os rollbacks F62–F68B verdes com a F69
    no lugar (sabotagem J).
14. ✅ A ata (v) e (f): saiu 1, entraram 8 + 5; 217/217 detectadas pelo cenário nomeado; teto 217 com o porquê datado;
    quarentena 2 de 217.
15. ✅ `database.ts` só com a tabela e as 8 funções da fase; `db:types:diff` verde (40 · 370 · 121).
16. ✅ A tela mudou só no que o comportamento exige: a coluna "Formato" em Senhas de acesso (fotos fictícias antes/depois,
    claro/escuro, 1366/390 — `F-tela/`); o convite "sem link" e a nota de "login liberado por outra empresa" (estados de
    interação, provados em teste de DOM).
17. ✅ A ficha F69 reescrita, a F69B, as notas F70–F73, a MATRIZ (R-ACC-163–178), o ADR-002 §22, o Anexo F69, os aninhados, a
    ajuda, o inventário, os índices e a ata.
18. ✅ Nenhuma dependência nova (só a `version` do `package.json`); `.github/workflows/**`, o `CLAUDE.md` da raiz, a estrutura e
    as linhas de `membros`/`plataforma_admins`, as policies fora de `profiles`, a porta pública e as senhas intocados; nenhuma
    linha de base subiu.
19. ✅ `1.78.0` no `package.json`, no `CHANGELOG.md` e no `registry.ts`; a tag anotada `v1.78.0` no commit de merge do PR de
    documentação, publicada.
20. ✅ As sabotagens A–J com saída real (seção 11).
21. ✅ Nenhum dado real: das evidências, só números, nomes e textos de esquema e hashes; os e-mails que aparecem são padrões
    de domínio e o endereço fictício da prova viva; ninguém abriu o `.env.local` (as credenciais vão ao processo por
    `--env-file`); os 3 domínios do seed são os do código.
22. ✅ Este relatório, no padrão F45–F68B.

# 16. O estado de repouso — se o projeto parar aqui

O banco dos dois ambientes está com a F69 inteira (a expansão desde 01/12, a contração desde 04/12; ledger de produção 207, a
última a `0223`); o app no ar é o 1.78.0. Nada depende de passo pendente do agente. O que fica com o Johnny está na seção 1.0 — o mais importante, o cadastro público ligado. A próxima fase de identidade
é a F69B (a plataforma fora de `membros`); a F70 traz a empresa da sessão e a tela de domínios. Se for preciso voltar: seção
1.1.

# 16b. A tabela de tempo da fase (01/12/2026 e o fecho em 04/12/2026, horário de Brasília)

| passo | quando |
|---|---|
| a ordem e o plano (Frente A, o "antes") | 08:59 – 09:35 |
| as travas vermelhas (Frente B) | 09:33 |
| as migrations, o app, os roteiros, o injetor (Frentes C–E) e a versão | 10:03 – 10:06 (os commits; o trabalho entre 09:35 e 10:06) |
| os documentos (Frente F) | 10:15 – 10:19 |
| o L4 medido no CI | 10:20 |
| a revisão adversarial (4 lentes + céticos) e as correções | 10:20 – 11:06 |
| o SHA congelado `2b5d658f` · o CI verde | 11:06 · 11:14 |
| a régua velha pela página real | 10:57 – 10:59 |
| o ensaio: o antes refeito, a expansão, as provas | 11:19 – 11:30 |
| produção: o antes refeito, a expansão, as provas | 11:28 – 11:38 |
| o relatório parcial, o PR fora do rascunho, o CI do docs | 11:40 – 11:48 |
| o merge · o deploy pronto · a régua nova e o smoke | 11:49 · 11:50 · 11:53 |
| a janela da contração (12 h de Skew Protection) | até 23:50 (o temporizador da sessão não chegou ao fim; o fecho retomou em 04/12) |
| 04/12 — a contração: (6) = 0 · ensaio (apply 10:02, provas) · produção (apply 10:04, provas) · o smoke | 10:02 – 10:06 |
| 04/12 — a Parte B à mão (run 47340720988) | 10:07 – 10:10 |
| 04/12 — o PR de documentação, o CI, o merge e a tag `v1.78.0` | depois de 10:10 (seção 7, o PR) |

O registro com o `date` de cada passo: [`G/tempo.txt`](f69-evidencias/G/tempo.txt).

# 17. O que este relatório NÃO prova

- **O fluxo do convite de ponta a ponta em produção.** A ordem proíbe escrita de identidade em produção (convidar, vincular,
  banir…) — nem para provar. O convite novo é provado no CI (duas empresas fictícias), na mesa (os módulos puros e as travas do
  link e do ban) e no ensaio só pelas funções do banco numa transação desfeita; a chamada real ao Auth (`generateLink`,
  `updateUserById`) não foi exercida em banco vivo nenhum.
- **A corrida do ban entre duas empresas.** A trava por conta ordena as LEITURAS no banco; a ordem das chamadas ao Auth, depois do
  commit, não. Inalcançável enquanto a empresa da operação for sempre a WAP; destino F70.
- **A régua pela página no ensaio.** O caminho velho do ensaio (`listUsers`) está quebrado por uma conta de fixture; no ensaio a
  régua é só pelo SQL.
- **As leituras de administrador no conferidor do ensaio.** A persona admin do ensaio está desativada; lá o conferidor roda como
  consulta e as duas formas novas recusam (a guarda). Elas foram exercidas pelo conferidor de PRODUÇÃO (a conta do smoke).
- **A janela da Skew Protection por medição.** A janela da contração seguiu o molde da F67C (12 h depois do deploy); não se
  mediu, cliente a cliente, que nenhum app velho ainda servia — a espera é o que garante (e a contração acabou entrando ~58 h
  depois do deploy, não 12 h).
- **A contração em produção por uma conta nova.** A ordem proíbe criar conta em produção para provar; lá a prova é o catálogo
  (`7ce5dfe9…` = o arquivo, sem `public.membros`, nada mais mudou). O comportamento — perfil 1, membership 0 — foi provado só no
  ensaio, numa transação desfeita.
- **Um cliente real de outra empresa.** Não há segunda empresa no banco vivo: tudo o que é "duas empresas" é provado no CI, com
  fixtures fictícias, e pelos booleanos nos bancos vivos (nenhuma conta ativa em outra empresa, `tem_outra_empresa` falso).
- **O cadastro público.** O agente mediu que está ligado; não o desligou (configuração do Auth, seção 1.0).

# 18. Pendências e backlog nomeado

- O cadastro público ligado (seção 1.0) — do Johnny.
- `listUsers` segue em `scripts/seed.ts` e `scripts/import/guard.ts` (ferramentas de seed fictício e de carga, fora do sistema):
  a fronteira e o critério 8 valem para `src/`.
- A corrida do ban (F70) · a leitura de `empresa_dominios` pela tela (F70) · a plataforma fora de `membros` e o nome das contas de
  plataforma na leitura de perfis (F69B).
