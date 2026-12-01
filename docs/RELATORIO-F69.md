# Relatório F69 — a identidade e a governança de contas por empresa

**v1.78.0** — as migrations `0218`–`0222` (a expansão) aplicadas no ENSAIO (11:20–11:24 -03) e em PRODUÇÃO (11:29–11:32 -03)
em 01/12/2026, migration a migration, cada `prosrc` e cada comentário iguais aos do arquivo, a paridade do catálogo fechada
(funções `15aab129…`, policies `4b479600…` nos dois bancos); a leitura de perfis igual conta a conta nos dois bancos (divergência
0); a régua da lista de usuários igual pelos dois caminhos; o smoke 115 OK · 0 falha e o conferidor 0 recusadas com o app velho
no ar · SHA de código congelado **`2b5d658f`** · CI verde sobre ele (71 roteiros, 1509 asserções, o injetor 217/217) · plano
[`PLAN-F69.md`](PLAN-F69.md) · ata `DECISOES.md` (2026-12-01 · F69) · evidência em [`f69-evidencias/`](f69-evidencias/) ·
[PR #108](https://github.com/vmatusita/ti-wap-inventory-control/pull/108). O merge, o deploy, a régua pela página nova, a
contração (`0223`), a Parte B e a tag `v1.78.0` entram nas seções 7.3–7.5 e 14 (este relatório é escrito em duas etapas: esta
antes do merge, o fecho no PR de documentação).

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
  público `GET /auth/v1/settings`, 01/12): `disable_signup: false` em PRODUÇÃO e no ENSAIO. Até a contração (`0223`), um
  cadastro público com e-mail de domínio aceito nasce OPERADOR ATIVO da WAP (o gatilho ainda cria a membership) e lê o acervo.
  Depois da contração, nasce só o perfil, sem vínculo nenhum — não lê nada —, mas a conta fica no Auth sem aparecer em tela
  nenhuma. O convite não depende do cadastro público (ele usa a API administrativa). No painel da Supabase de cada projeto:
  *Authentication › Sign In / Providers › User Signups* → desligar **"Allow new users to sign up"**. É configuração do Auth,
  fora do que o agente pode mudar.
- **As senhas de acesso dos gestores.** A coluna nova "Formato" mostra o que já era verdade desde a F68: em produção, as 5
  senhas ATIVAS são do formato antigo (scrypt) — **não abrem mais** a porta pública; a única do formato atual (bcrypt) está
  revogada. Quem usa o relatório por senha precisa de uma senha nova: em *Administração › Senhas de acesso*, "Criar senha", e
  revogar as antigas.
- **Do roteiro da F68B, se ainda não foi feito:** apagar `VIEW_SESSION_SECRET` da Vercel; a issue #103 (o `env` da Parte A do
  `saude.yml`); a issue #84 (2 achados de dado de produção). Nenhum mudou nesta fase.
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

## 7.3 O merge, o deploy e a régua pela página nova

⟨fecho no PR de documentação⟩

## 7.4 A contração (`0223`)

⟨fecho no PR de documentação⟩

## 7.5 A Parte B do `saude.yml`

⟨fecho no PR de documentação⟩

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

⟨fecho no PR de documentação⟩

# 15. Os 22 critérios, autoverificados

⟨fecho no PR de documentação⟩

# 16. O estado de repouso — se o projeto parar aqui

⟨fecho no PR de documentação⟩

# 16b. A tabela de tempo da fase

[`G/tempo.txt`](f69-evidencias/G/tempo.txt) — o fecho no PR de documentação.

# 17. O que este relatório NÃO prova

- **O fluxo do convite de ponta a ponta em produção.** A ordem proíbe escrita de identidade em produção (convidar, vincular,
  banir…) — nem para provar. O convite novo é provado no CI (duas empresas fictícias), na mesa (os módulos puros e as travas do
  link e do ban) e no ensaio só pelas funções do banco numa transação desfeita; a chamada real ao Auth (`generateLink`,
  `updateUserById`) não foi exercida em banco vivo nenhum.
- **A corrida do ban entre duas empresas.** A trava por conta ordena as LEITURAS no banco; a ordem das chamadas ao Auth, depois do
  commit, não. Inalcançável enquanto a empresa da operação for sempre a WAP; destino F70.
- **A régua pela página no ensaio.** O caminho velho do ensaio (`listUsers`) está quebrado por uma conta de fixture; no ensaio a
  régua é só pelo SQL.
- ⟨o resto no fecho⟩

# 18. Pendências e backlog nomeado

- O cadastro público ligado (seção 1.0) — do Johnny.
- `listUsers` segue em `scripts/seed.ts` e `scripts/import/guard.ts` (ferramentas de seed fictício e de carga, fora do sistema):
  a fronteira e o critério 8 valem para `src/`.
- A corrida do ban (F70) · a leitura de `empresa_dominios` pela tela (F70) · a plataforma fora de `membros` e o nome das contas de
  plataforma na leitura de perfis (F69B).
