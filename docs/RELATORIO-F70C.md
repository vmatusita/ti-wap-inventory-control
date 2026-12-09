# RELATÓRIO F70C — A governança na tela (v1.82.0)

*09/12/2026 · ordem: [`docs/prompts/F70C-governanca-na-tela-ultracode.md`](prompts/F70C-governanca-na-tela-ultracode.md) · plano:
[`PLAN-F70C.md`](PLAN-F70C.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-09 · F70C (v1.82.0)) · branch
`f70c-governanca-na-tela` · PR de código [#118](https://github.com/vmatusita/ti-wap-inventory-control/pull/118) · migrations
`0242`–`0247` (todas ADITIVAS, sem contração) · evidências: [`f70c-evidencias/`](f70c-evidencias/).*

> **Estado: ENTREGUE em 09/12, v1.82.0 no ar** (`/api/saude`: `1.82.0` · `e550db6` · ok, às 12:52:18). As seis migrations
> estão aplicadas e provadas nos dois bancos. Não há contração. A tag `v1.82.0` vai no merge do PR de documentação que traz
> este relatório.
> - **O código:** congelado em `045aeea2`. CI verde em `3f5d1987` (o código congelado + docs), run 48333874624, com
>   `verificar` e `banco-sem-docker` verdes.
> - **O ensaio** (11:40–12:00): os seis applies, cada catálogo igual ao da mesa. A lista conta a conta igual ao "antes". A
>   fixture desfeita (0 chaves fictícias restantes). As 13 checagens iguais; a 14ª = 1, fora do alarme. O conferidor com 0
>   recusadas.
> - **Produção:**
>   - **1º ciclo** (12:01–12:12): o smoke reprovou num marcador do próprio instrumento. **Fiz rollback às 12:10, antes do
>     diagnóstico** (§0).
>   - **2º ciclo** (12:15–12:31): os seis applies de novo, a paridade com o ensaio e a lista conta a conta com divergência 0.
>     As leituras novas com as claims deram os números esperados; as 13 checagens ficaram iguais às travadas e a 14ª = 0.
>     O smoke deu 0 falha, o conferidor 0 recusadas, e os tipos bateram.
> - **O merge e o deploy:** o merge normal do #118 às 12:51:24 (`e550db6c`), com o CI do último commit verde
>   (run 48338963917). Depois do deploy:
>   - o smoke sem a flag deu 117 OK · 1 aviso (o do kit) · 0 falha, com os marcadores da Auditoria e da aba Domínios no HTML
>     de produção;
>   - o tempo ficou dentro da régua na primeira medida: a mediana dos p50 logados foi de 455,4 para 453,2 ms, com 0 rotas
>     acima do teto;
>   - a Parte B (run 48342504694) saiu igual à de antes do apply, linha a linha. Só a deriva anda para a `0247`, sem
>     pendente; o vermelho é pelos mesmos 2 achados do #84.

A gestão de quem entra numa empresa deixou de depender de SQL e do espelho da WAP no código:
- **Tirar da empresa** encerra o vínculo sem apagar a linha. O nome continua no histórico, e o convite reabre a mesma linha
  com o cargo e as filiais novos.
- **Os domínios aceitos** são de cada empresa. O administrador os vê numa aba nova; só a plataforma os acrescenta ou retira,
  com trilha.
- **O login no Auth** passa a ser relido depois de cada escrita, até bater com o que os vínculos dizem. A 14ª checagem conta o
  que sobrar e fica no `/dev`, fora do alarme.
- **A plataforma** aparece num card só de leitura no `/dev`, e o "(suporte do sistema)" ao lado do nome vem do conjunto do
  banco, não de uma heurística.

**Para a WAP, nada muda além do declarado:**
- as listas de usuários são iguais, conta a conta;
- o texto do convite e o da troca de e-mail são os de hoje, byte a byte;
- os três domínios aparecem na ordem do texto de hoje;
- as 13 checagens e as policies não mudaram.

---

# 0. O ROLLBACK EM PRODUÇÃO DESTA RUN (09/12, 12:10) — registrado no topo, como a ordem manda

**O que aconteceu.** No primeiro ciclo da Frente G em produção (código congelado `80cdd2dd`), os seis applies (`0242`–`0247`,
ledger 12:02:09–12:06:20) passaram em todas as provas: o catálogo igual ao do ensaio (`fn_md5 ea858af6…`, as 13 da fase
`da34da06…`), a lista conta a conta igual ao "antes" (`ce7ff136…`, divergência 0), a prova viva, as 13 checagens nos números
travados, a 14ª em 0 e os advisors. O passo seguinte, o smoke a partir da branch contra o app no ar (v1.81.0), deu
**115 OK · 1 aviso · 1 falha**: `/admin/usuarios?aba=auditoria` sem o texto "(suporte do sistema)".

**O que eu fiz, na ordem da G.6 ("Algo reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge").**
1. **Rollback** às 12:10, antes de qualquer diagnóstico: `supabase/rollback/F70C-desfaz.sql` inteiro, pelo `execute_sql`, com
   o conteúdo exato do código congelado (md5 LF `bb64b9f9…`). O app novo não tinha ido ao ar, então não havia revert de app.
2. **Conferência** às 12:11. O catálogo de produção voltou ao "antes" byte a byte: 136 funções / 83 definer, `56c31c30…`, as
   quatro recriadas nos md5 de origem, `membros` com 6 colunas, policies `4b479600…`. As seis linhas do ledger ficam: o
   RUNBOOK proíbe reescrever `schema_migrations`.
3. **Diagnóstico** às 12:12. Rodei o mesmo smoke contra a produção já desfeita e ele reprovou igual. A falha não vinha do
   banco: era o instrumento. O app v1.81.0 só escrevia "(suporte do sistema)" nas opções do filtro de autor do `/dev`, nunca
   nas linhas da aba Auditoria. Este marcador só existe no app novo, e a ata (m) tinha escrito o contrário.
4. **Conserto** `045aeea2`, só em `scripts/smoke/smoke-prod.mjs`: `--app-antes-da-f70c` passa a pular também a Auditoria. O
   smoke corrigido contra a produção desfeita deu 115 OK · 1 aviso (`kits_modelos`, o de sempre) · 0 falha. O SHA congelado
   andou, o CI rodou de novo, e a produção foi reaplicada dentro das 24 h do commit das migrations, com todas as provas
   refeitas. Detalhe: ata F70C (n) e [`G-producao/producao-09-12.txt`](f70c-evidencias/G-producao/producao-09-12.txt).

**O efeito para quem usava o sistema:** nenhum. Entre 12:02 e 12:10 o banco teve as funções novas e o app velho não as
chamava; a coluna nova é nula e ninguém escreveu nela. O rollback encontrou 0 vínculos encerrados e 0 domínios fora dos três
da WAP.

**A lição de processo:** o smoke "de antes do deploy" deve rodar contra o app no ar também ANTES do apply. Assim, uma falha do
próprio instrumento aparece sem custar um rollback.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.0 A 14ª checagem: o número e a decisão que é sua

A 14ª checagem, `login_divergente_do_vinculo` (a conta cujo login no Auth difere do que os vínculos dizem), mediu no "antes":
**1 no ensaio** (uma conta liberada sem vínculo ativo) e **0 em produção**. Pela ordem, ela NÃO entrou no alarme nesta fase:
está no card de integridade do `/dev`, marcada "fora do alarme", e não toca na Parte B do `saude.yml`. Nenhuma conta foi
corrigida (escrita de identidade em banco vivo está fora da fase).

**A decisão é sua:** (a) pôr a chave no alarme com a linha de base medida (0 em produção — o ensaio não alarma), numa entrega
avulsa; ou (b) corrigir antes a conta do ensaio (o ensaio só tem dado fictício; a receita (c) do Anexo F70C diz como achar e
decidir conta a conta) e só então pôr no alarme. Sem a sua decisão, ela fica no `/dev`, sem alarmar.

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e use o sistema como sempre.** A lista de usuários, os cargos, o login, o convite e a troca
   de e-mail são os de ontem (os textos do convite e da troca de e-mail da WAP saem byte a byte iguais).
2. **Abra Administração › Usuários, aba "Domínios".** A WAP tem os três de hoje, nesta ordem: `@wap.ind.br`, `@stefanini.com`,
   `@latam.stefanini.com`. Como suporte do sistema você vê o campo "Novo domínio" e o "Retirar" em cada linha; **não precisa
   acrescentar nada em produção para conferir** (a escrita foi provada no ensaio, numa transação desfeita, e no CI).
3. **Abra a aba "Auditoria"** e veja "(suporte do sistema)" ao lado do seu nome nas ações que você fez.
4. **Abra o `/dev`**: o card "Contas do suporte do sistema" (só leitura, sem botão) com as duas contas, e no card de
   integridade a 14ª checagem com a marca "fora do alarme" (0).
5. **Não teste "Tirar da empresa" em gente de verdade.** A prova com contas fictícias está nas fotos
   ([`f70c-evidencias/depois/fotos/`](f70c-evidencias/depois/fotos/)), nos roteiros do CI e na fixture desfeita do ensaio
   ([`G-ensaio/ensaio-09-12.txt`](f70c-evidencias/G-ensaio/ensaio-09-12.txt)).
6. **Abra `/api/saude`**: `1.82.0` e o commit do merge. **No dia seguinte**, confira a execução agendada da Parte B do
   `saude.yml`: a deriva sem pendente (a `0247` como a mais nova no ledger) e as 13 checagens nos números travados
   (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 0). A 14ª
   não está na Parte B (fora do alarme). A Parte B segue vermelha pelos 2 achados de dados do #84, como antes da fase.
7. **`git diff v1.81.0 v1.82.0 --stat`**.
   - **Devem aparecer:** `supabase/migrations/0242_*` a `0247_*` com o `migrations.lock.json`; `supabase/rollback/F70C-desfaz.sql`;
     os roteiros novos `tirar_e_reconvite.sql`, `dominios_por_tela.sql`, `suporte_do_sistema.sql`, `f70c_rollback.sql` e os
     catálogos/rollbacks com as linhas F70C; `src/lib/auth/**` (`login-desejado.ts`, `dominios-texto.ts`, `convite.ts`, o
     `CLAUDE.md`), `src/lib/actions/**`, `src/lib/queries/**`, `src/lib/validators/**`, `src/lib/autoria.ts`,
     `src/components/admin/**`, `src/components/dev/**`, `src/app/(app)/admin/usuarios/page.tsx`, `src/app/(app)/dev/**`;
     `src/lib/types/database.ts`; `scripts/db/mutacoes.mjs`, `scripts/smoke/smoke-prod.mjs`, `scripts/design/previa-f70c.tsx`;
     `package.json`, `registry.ts`, `CHANGELOG.md`; `docs/**`.
   - **Não devem aparecer:** migration antiga alterada, texto de policy, as funções de conjunto, `src/lib/ajuda/conteudo/**`,
     o `CLAUDE.md` da raiz, `.github/workflows/**`, `scripts/smoke/linha-de-base.json` com número maior, `package-lock.json`.
8. **Abra [`f70c-evidencias/`](f70c-evidencias/)**: `antes/` (o "antes" dos dois bancos, a régua e o tempo, as fotos),
   `B-travas/` (os vermelhos), `E-injetor/` (as mutações na mesa), `depois/` (as fotos), `G-ensaio/` e `G-producao/` (os
   applies, a prova viva, o smoke e o conferidor) e `H-sabotagens/` (as sabotagens A a L).

## 1.2 O rollback, se precisar

**O app PRIMEIRO** (RUNBOOK-BANCO, Anexo F70C; ensaiado no CI em `supabase/tests/f70c_rollback.sql` e nos roteiros de
rollback F62 a F70B, todos com o `F70C-desfaz.sql` abrindo a cadeia):

1. **O revert do PR de código e o deploy:** `git revert -m 1 <merge do #118>`, um PR com o revert e o merge normal. A Vercel
   publica a `1.81.0`. Confira `/api/saude`. Não há contração: o app velho não chama nenhuma função nova, e as três recriadas
   (`vincular_conta`, `conta_por_email`, `contas_da_empresa`) mantêm assinatura e retorno.
2. **Só depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F70C-desfaz.sql`](../supabase/rollback/F70C-desfaz.sql)
   pelo SQL do painel (ou o `execute_sql`), primeiro no ensaio e depois em produção. Ele derruba as funções novas, devolve as
   recriadas aos corpos de antes (com comentário e ACL), devolve o comentário de `eventos_admin.acao` e, por último, tira o
   CHECK e a coluna `membros.encerrado_em`. É idempotente e só mexe no catálogo.
   - Rodá-lo com o app novo no ar quebraria as telas de gestão (o app novo chama a releitura do login, a lista de domínios,
     o conjunto do rótulo e `tirar_da_empresa`).
   - **A recusa:** antes de qualquer efeito, o arquivo conta (a) quem foi tirado de uma empresa (`membros.encerrado_em`
     preenchido) e (b) domínios fora dos três da WAP em `empresa_dominios`. Se alguma contagem passar de 0, ele recusa com as
     duas na mensagem e não faz nada. **Nesse caso:** backup dessas linhas; decidir cada grupo (reconvidar quem foi tirado — o
     convite reabre a linha — ou migration de dado própria; retirar o domínio pela aba, com o app novo ainda no ar, ou
     migration de dado); só então rodar o arquivo de novo. O passo a passo está no RUNBOOK, Anexo F70C.
   - Se for preciso descer mais (F70B), o `F70C-desfaz.sql` vem ANTES do `F70B-desfaz.sql`, nunca depois.

## 1.3 As pendências que continuam suas (das fases anteriores)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84, não pela fase).

O passo a passo de cada uma está nos relatórios da F68B e da F69.

## 1.4 Lembretes

- O próximo prompt é o da **F71** (os documentos alcançam o sistema: o `CLAUDE.md` da raiz, a spec e a ajuda com o login
  por domínios, o tirar e a aba de domínios).
- O diagnóstico do **#84** continua como entrega avulsa.
- O **seed com duas empresas** (16/11-4) continua no backlog.
- **Acrescentar ou retirar domínio é pela tela**, com a conta do suporte do sistema e a empresa certa escolhida no campo
  "Empresa" (RUNBOOK, Anexo F70C, receita (b)). Nunca por SQL direto em produção.

---

# 2. A tabela de tempo

Horário de Brasília. Os horários com segundos são da saída do `date` ou do ledger. Os de minuto vêm do commit, do arquivo de
evidência ou do run do CI.

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada (`date` 09:25:54), a branch e o estado da `main` (`v1.81.0`, `7a14f118`); a ordem commitada (`3bc8f808`) | 09:25 | 09:26 |
| Frente A: os 16 fatos remedidos, o "antes" nos dois bancos (09:29–09:33), a régua escrita (~09:33) antes do tempo "antes" (09:31–09:33), o PLAN (`3fa896cf`) | 09:26 | 09:48 |
| A prévia estática e as fotos "antes" (`548081a1`, `0d466556`) | 09:48 | 09:53 |
| Frente B: as travas vermelhas (`195e0cf5`, [`B-travas/`](f70c-evidencias/B-travas/)) | 09:53 | 10:01 |
| Frente C: as seis migrations, os roteiros, os catálogos e o rollback na mesa PGlite (`4add8f72` … `73d3e089`) | 10:01 | 10:32 |
| Frentes D e E: o app, as formas, a porta, os tipos, a prévia do depois, as nove mutações e o injetor na mesa (`23f5b60a` … `6f19c834`; [`E-injetor/`](f70c-evidencias/E-injetor/) 11:12) | 10:32 | 11:15 |
| A 1ª suíte completa na mesa (11:14), as correções do rollback e da Auditoria (`fd048d5a`, `6c39e872`), a versão `1.82.0` (`af0a84c4`) e o push | 11:14 | 11:20 |
| O CI sobre `af0a84c4`: **vermelho** no injetor (`f70c-tirar-sem-ultimo-admin` abortava o roteiro antes do FIM; ata (l)) | 11:25 | 11:33 |
| A revisão adversarial (seis leitores em contexto limpo, pelo SHA), as correções (`611efb36`), a Frente F (`818849a4`), a 2ª suíte completa com o build (11:36) | 11:20 | 11:37 |
| O conserto do T5/R5 e da mesa (`414d8c86`, `4e4d086f`); os marcadores do smoke (`80cdd2dd`, `52b6f1ab`); dois CI cancelados pelo push seguinte (`818849a4`, `4e4d086f`) | 11:37 | 11:44 |
| O CI sobre `52b6f1ab` (= o código congelado `80cdd2dd` + docs): verde, run 48327662665 | 11:45 | 11:51 |
| As sabotagens A a L na mesa e no worktree descartável ([`H-sabotagens/`](f70c-evidencias/H-sabotagens/), 11:55–11:56, em paralelo ao ensaio) | 11:40 | 11:56 |
| O ENSAIO: o "antes" refeito (11:40–11:41), os seis applies (ledger 11:53:21–11:57:57), a lista conta a conta (11:56:59), a prova viva (11:58:35), a fixture e as contagens (11:58:42–11:59:23), as checagens, a 14ª e os advisors (11:59:24–11:59:44), o conferidor (~12:00) | 11:40 | 12:00 |
| Produção, 1º ciclo: o "antes" (12:01), os seis applies (ledger 12:02:09–12:06:20), a lista conta a conta (12:05:28), a prova viva (12:07:02), as checagens (12:07:08), o smoke (12:08: **1 falha**) | 12:01 | 12:08 |
| **O rollback em produção** (~12:10), o catálogo de volta (12:11:21), o diagnóstico (o mesmo smoke contra a produção desfeita, 12:12), o smoke corrigido (12:13: 0 falha) | 12:08 | 12:13 |
| O conserto do smoke (`045aeea2`), o SHA congelado e a ata (n) (`3f5d1987`), o push | 12:13 | 12:14 |
| O CI sobre `3f5d1987`: verde, run 48333874624 (`verificar` 12:21:06, `banco-sem-docker` 12:22:33) | 12:14 | 12:22 |
| Produção, 2º ciclo: o "antes" refeito sobre a produção desfeita (12:15–12:16) | 12:15 | 12:16 |
| Produção, 2º ciclo: os seis applies (ledger 12:23:00–12:27:46), cada um com o catálogo; a lista conta a conta (12:26:50) | 12:22 | 12:27 |
| Produção, 2º ciclo: o catálogo final e a paridade (12:28:04), a prova viva (12:28:26), as 13 checagens (12:28:32), os advisors (12:28:33) | 12:28 | 12:28 |
| Produção, 2º ciclo: o smoke (`date` 12:28:40–12:29:19) e depois o conferidor (12:29:23–12:30:07), em série; os tipos gerados (12:31) | 12:28 | 12:31 |
| A evidência de produção, a ata "O fecho" e este relatório (`5add526e`), o push e o #118 fora de rascunho | 12:31 | 12:39 |
| O CI sobre `5add526e`: verde, run 48338963917 (`verificar` 12:43:44, `banco-sem-docker` 12:47:33); o #118 CLEAN | 12:39 | 12:47 |
| O merge normal do #118 (`date` 12:51:20; `e550db6c` às 12:51:24) e o deploy (`/api/saude` `1.82.0` · `e550db6` às 12:52:18) | 12:51 | 12:52 |
| O smoke sem a flag, da `main` (`date` 12:52:30–12:53:24: 0 falha) e depois o tempo por rota (`date` 12:53:39–12:55:38: dentro da régua), em série | 12:52 | 12:55 |
| A Parte B disparada à mão (`date` 12:55:43; run 48342504694, 15:55:45Z–15:57:45Z) | 12:55 | 12:57 |
| A evidência do pós-deploy, a ficha, os índices, o fecho deste relatório e o PR de documentação | 12:57 | o horário do merge está no PR |
| O CI do PR de documentação, o merge normal e a tag anotada `v1.82.0` no commit do merge | — | no PR de documentação |

**Quantas vezes:**
- **a suíte completa na mesa:** 2 vezes. Às 11:14 (316 + 13 arquivos, typecheck e lint) e às 11:36 (o mesmo, com a `1.82.0`
  e o `next build`).
- **o CI na branch do código:** 6 runs:
  - `af0a84c4`: vermelho (o injetor);
  - `818849a4` e `4e4d086f`: cancelados pelo push seguinte;
  - `52b6f1ab`, `3f5d1987` e `5add526e`: verdes.
- **depois:** o CI do PR de documentação e a Parte B disparada uma vez.
- **a mesa PGlite:** a cadeia inteira e o injetor no recorte de identidade (59 mutações), mais uma passada por sabotagem.

---

# 3. O que mudou, por arquivo e por quê

| Arquivo(s) | O que mudou | Por quê |
|---|---|---|
| `supabase/migrations/0242_membros_vinculo_encerrado.sql` | a coluna `membros.encerrado_em` (nula) e o CHECK `membros_encerrado_inativo` (encerrado ⇒ inativo) | D1: o vínculo encerrado é estado do banco, não da tela; nenhuma linha muda (não é backfill) |
| `0243_gestao_recusa_encerrado.sql` | `exigir_gestao_de` recriada: o corpo da `0228` byte a byte + a recusa 22023 do encerrado | D3: Reativar, editar, encerrar sessões e trocar e-mail de quem foi tirado recusam com a frase que manda convidar |
| `0244_dominios_por_tela.sql` | `dominios_da_empresa` (admin da empresa, 42501 antes de ler), `acrescentar_/retirar_dominio_da_empresa` (só a plataforma, com trilha na mesma transação, o último não sai); o comentário de `eventos_admin.acao` com os verbos novos | D5–D7 (09/12-2); a ordem derivada reproduz o texto de hoje da WAP |
| `0245_tirar_e_reconvite.sql` | `tirar_da_empresa` nova; `vincular_conta` reabre o encerrado com o cargo e as filiais do convite; `conta_por_email` e `contas_da_empresa` tratam o encerrado como "não é membro aqui" — mesma assinatura e retorno | D2, D3 (09/12-1); sem contração (D17) |
| `0246_login_desejado.sql` | `login_bloqueio_desejado` (interna, invoker, sem EXECUTE), `login_bloqueado_desejado` (a releitura, admin da empresa) e `dev_checagem_login_divergente` (a 14ª, só a plataforma) | D12, D13 (09/12-3); a 14ª fora do alarme |
| `0247_suporte_do_sistema.sql` | `contas_da_plataforma` (só a plataforma) e `ids_do_suporte_do_sistema` (o conjunto do rótulo, para membro ativo e plataforma) | D14, D15 (09/12-4) |
| `supabase/migrations.lock.json` | as seis travas | `db:lock` no mesmo commit |
| `supabase/rollback/F70C-desfaz.sql` | o rollback das seis, na ordem inversa, com a guarda de dado (as duas contagens) | critério 13 |
| `supabase/tests/tirar_e_reconvite.sql`, `dominios_por_tela.sql`, `suporte_do_sistema.sql`, `f70c_rollback.sql` | os roteiros novos (fixtures fictícias); o T5 com sentinela e o R5 com handler (ata (l)) | as tabelas-verdade do PLAN §3, no Postgres do CI |
| `supabase/tests/catalogo_*.sql`, `definer_sem_tenant.sql`, `integridade_tenant.sql`, `empresa_no_*.sql`, `f62`–`f70b_rollback.sql` | as linhas F70C nos catálogos; o `F70C-desfaz.sql` abrindo cada cadeia de rollback | o censo exato de funções e a ordem de rollback |
| `scripts/db/mutacoes.mjs`, `mutacoes.test.mts` | nove mutações (D18); o teto 234 → 243 | critério 14 |
| `scripts/db/diff-tipos.test.mts` | o censo das funções novas | o gate de deriva |
| `scripts/smoke/smoke-prod.mjs`, `cobertura.test.mts` | os marcadores da Auditoria ("(suporte do sistema)") e da aba Domínios (os três da WAP na ordem, sem "Novo domínio"); `--app-antes-da-f70c` | Frente G.8, ata (m) |
| `scripts/design/previa-f70c.tsx`, `duble-dialog-f70c.tsx`, `tsconfig.previa-f70c.json` | a prévia estática das telas da fase | as fotos antes × depois, sem banco |
| `src/lib/auth/login-desejado.ts` (+ teste) | o estado desejado puro e o protocolo `reconciliarLogin` (escreve, relê, converge; os desfechos `ok`, `falhou`, `mantido`, `sem-resposta`, `sem-releitura`, `nao-convergiu`) | D12; a exploração exaustiva dos entrelaçamentos |
| `src/lib/auth/dominios-texto.ts`, `dominios-email.ts`, `convite.ts`, `espelho-dominios.test.ts` | o texto e a validação a partir da lista da empresa; o espelho TS só para a ajuda e as travas | D8, D9 |
| `src/lib/actions/admin.ts`, `erros.ts`, `dev.ts`, `relatorios.ts` | as actions de tirar, de domínios e a reconciliação no convite, desativar/reativar e tirar; as mensagens pt-BR | D2, D6, D11, D12 |
| `src/lib/validators/admin.ts` (+ testes) | o Zod do convite e da troca de e-mail como fábrica pela lista lida no servidor | D8 |
| `src/lib/autoria.ts`, `src/lib/queries/suporte-do-sistema.ts`, as queries com "Quem fez" | o rótulo pelo conjunto, lido uma vez por request (`cache()`); a heurística saiu | D15 |
| `src/lib/queries/admin.ts`, `dev.ts`, `eventos-admin.ts`, `montar-lista-usuarios.ts`, `formas/**` | as leituras novas na porta única, com forma Zod estrita; o encerrado fora da lista | D16 |
| `src/lib/supabase/rpc.ts`, `erros-do-banco.ts` | as RPCs novas na porta; os códigos novos | D16 |
| `src/lib/types/database.ts` | só os blocos das funções novas e recriadas | critério 15 |
| `src/app/(app)/admin/usuarios/page.tsx`, `src/components/admin/usuarios/*` | a aba Domínios, a ação "Tirar da empresa" com a confirmação, o convite e a troca de e-mail pela lista da empresa, o Detalhe da Auditoria | D10, D11 |
| `src/app/(app)/dev/page.tsx`, `src/components/dev/contas-da-plataforma.tsx`, `integridade-painel.tsx` | o card das contas do suporte (só leitura) e a 14ª "fora do alarme" | D13, D14 |
| `src/lib/auth/CLAUDE.md` | o módulo do login desejado, o caminho único da gestão por empresa e a exceção do ban de emergência | a área tem convenção própria |
| `package.json`, `src/lib/versoes/registry.ts`, `CHANGELOG.md` | `1.82.0` e as mudanças em linguagem de operador | regra 8 |
| `docs/**` | o PLAN, a ata, a MATRIZ (R-ACC-207..215), o ADR-002 §26, a ARQUITETURA §4.6 e §10, o RUNBOOK (Anexo F70C), os índices, as evidências | Frente F |

---

# 4. Os números MEDIDOS × a ficha

A tabela dos 16 fatos remedidos (09:25–09:44) está no PLAN §1. Estas são as divergências com a ordem, cada uma explicada lá:

1. **O espelho TS** (fato 4): a ordem não citava `dominios-email.test.ts`, a trava da própria função de texto. Ela entrou no
   censo das travas.
2. **A plataforma no ensaio** (fato 10): o ensaio tem 0 contas da plataforma. Por isso a lista da plataforma e a 14ª, lidas
   pela plataforma, só se provaram ali dentro da fixture desfeita (§7.3).
3. **O "Quem fez"** (fato 11): são **10** pontos de leitura, não 9; faltava `queries/import-logs.ts:708`. A heurística da F70
   rotulava errado **0** perfis hoje: o defeito era latente e nasceria com o cadastro público.
4. **A 14ª checagem** (fato 13): no "antes", o **ensaio mediu 1** e produção 0. É o bloqueio da ordem: a chave NÃO entrou no
   alarme e ficou no `/dev`. A decisão é do Johnny (§1.0).
5. **A trilha** (fato 14): `ajuda/conteudo/gestao.test.ts` exige PROSA da ajuda para cada verbo da trilha, e a ajuda é da F71.
   A decisão 11 resolveu sem tocar a ajuda; a ata (b) registra como.
6. **As travas** (fato 15): o cabeçalho de `integridade_alarme.sql` ainda diz "doze", mas são 13 cenários de fato. É texto
   velho; não mexi.

E os pontos em que a execução diverge do texto da ordem, cada um com o motivo na ata:
- **O rollback em produção** (§0, ata (n)). O smoke a partir da branch reprovou num marcador do próprio instrumento. A premissa
  da ata (m) estava errada: o app v1.81.0 não rotula as linhas da Auditoria. Fiz rollback antes do diagnóstico, corrigi o
  instrumento e refiz o ciclo.
- **O SHA congelado andou duas vezes depois da revisão**, sempre em `scripts/**`:
  - `80cdd2dd`, pelos marcadores do smoke (ata (m));
  - `045aeea2`, pelo conserto do marcador (ata (n)).
  - O ensaio foi aplicado com o código `80cdd2dd`. As migrations são as MESMAS em `045aeea2` (md5 LF conferido arquivo a
    arquivo), então o ensaio não foi refeito.
- **O ledger de produção tem 12 linhas da fase**, 6 por ciclo, com os mesmos nomes. O RUNBOOK proíbe reescrever
  `schema_migrations` além da linha que acabou de aplicar, e o rollback não apaga linha do ledger. A deriva compara por NOME
  (`deriva-migrations.mjs`), então nada fica pendente nem sem arquivo.
- **A 14ª "rodando todo dia"** (o estado de repouso da ordem). Fora do alarme, ela roda quando alguém abre o card de
  integridade do `/dev`, não no agendamento da Parte B. Entrar no agendamento é entrar no alarme, e essa decisão é do Johnny.

Números que a ficha previa e o banco confirmou:
- `authenticated_security_definer`: 50 → **58**, as oito definer novas com EXECUTE para `authenticated`, pelo desenho;
- funções em `public`: 136 → **145**; `security definer`: 83 → **91**;
- policies: 62, `4b479600…`, iguais;
- `anon`: as 2 portas;
- o teto do injetor: 234 → **243**.

---

# 5. As decisões

- **As do Johnny**, aplicadas: 09/12-1 (o tirar: a linha fica, encerrada; o reconvite reabre), 09/12-2 (os domínios: só a
  plataforma escreve, pela tela, com trilha; o administrador vê), 09/12-3 (a reconciliação depois do Auth e a 14ª checagem),
  09/12-4 (o card da plataforma, só leitura), e as herdadas (07/12-1; 08/12-4; 13/11-1 a 13/11-3; 01/12-1, 01/12-2, 01/12-4 a
  01/12-6; o ADR-002 §22; a F70; 16/11-4).
- **As vinte da fase**: [`PLAN-F70C.md`](PLAN-F70C.md) §2 (D1 a D20), escritas antes do primeiro commit de código.
- **As da execução**: a ata [`DECISOES.md`](DECISOES.md) (2026-12-09 · F70C (v1.82.0)), itens (a) a (n) e "O fecho", e a revisão
  adversarial. As que mudaram o caminho:
  - (l) o CI vermelho no injetor: a mutação `f70c-tirar-sem-ultimo-admin` abortava o roteiro antes do FIM; o T5 passou a
    desfazer o próprio efeito com uma sentinela, o R5 ganhou handler, e a mesa passou a exigir o FIM (a lacuna que deixou o
    vermelho escapar da mesa);
  - (m) os marcadores do smoke entraram antes do ensaio (são `scripts/**`), e o SHA congelado andou para `80cdd2dd`.
  - (n) o smoke do apply em produção reprovou num marcador do próprio instrumento (a premissa da (m) estava errada):
    rollback em produção antes do diagnóstico, o conserto em `045aeea2`, o SHA congelado andou de novo, e o ciclo de
    produção foi refeito (§0).
- **As asserções existentes que mudaram** (declaradas na ata, item "as asserções declaradas"): os catálogos (`catalogo_secdef`,
  `definer_sem_tenant`, `integridade_tenant` L4, `empresa_no_*`) pelo censo novo; os roteiros de rollback F62 a F70B com o
  `F70C-desfaz.sql` à frente; os testes do convite e do espelho pela lista da empresa; `tirar_e_reconvite.sql` T5 e R5 na
  forma (a sentinela e o handler), não no critério.

---

# 6. As tabelas-verdade

As cinco tabelas estão no [`PLAN-F70C.md`](PLAN-F70C.md) §3, sem célula sem destino: a membership (3.1, com a coluna nova
"encerrada"), os domínios, o "Quem fez", o login e as travas. Cada célula tem o seu roteiro ou teste:
- a membership e o reconvite: `supabase/tests/tirar_e_reconvite.sql` (T1–T11, R1–R6);
- os domínios: `supabase/tests/dominios_por_tela.sql` (D1–D13, com a ordem do D7 provada no D13);
- o "Quem fez" e a plataforma: `supabase/tests/suporte_do_sistema.sql` (S1–S4, K1–K3) e `src/lib/autoria.test.ts`;
- o login: `src/lib/auth/login-desejado.test.ts` (os entrelaçamentos E1–E9, com E7b, E7c e E8b, e a exploração exaustiva com a convergência
  estrita);
- as travas: o injetor (as nove do D18) e as sabotagens A a L (§10.1).

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

**O ensaio:**
- aplicado com o código `80cdd2dd`, depois do CI verde sobre `52b6f1ab` (run 48327662665, 11:51);
- primeiro apply às 11:53:21.

**Produção:**
- aplicada duas vezes;
- **1º ciclo:** com o mesmo código, de 12:02 a 12:06, desfeito às 12:10 (§0);
- **2º ciclo:** com o código `045aeea2`, depois do CI verde sobre `3f5d1987` (run 48333874624, 12:22:33), de 12:23 a 12:27;
- as migrations são idênticas nos dois códigos, com o md5 LF de cada arquivo conferido em `git show <sha>:<arquivo>`;
- a produção recebeu as migrations ~1 h 52 min depois do commit delas (10:31), dentro das 24 h.

**Como cada apply rodou:**
- pelo `apply_migration` do MCP, com o texto LF exato do arquivo e o `name` certo;
- uma migration por vez, cada uma com a prova de catálogo antes da seguinte;
- os instrumentos: [`instrumentos.sql`](f70c-evidencias/instrumentos.sql) para o "antes", a prova viva e a fixture; o bloco
  de catálogo por apply está transcrito nas evidências;
- só saem contagens, hashes, nomes de esquema e os três domínios da WAP (configuração).

## 7.2 Os applies

| Migration | Ensaio (ledger) | Produção, 2º ciclo (ledger) | O que se conferiu, igual nos dois e igual à mesa |
|---|---|---|---|
| `0242` `membros_vinculo_encerrado` | 11:53:21 | 12:23:00 | a coluna `encerrado_em` (nula), o CHECK `membros_encerrado_inativo` validado; 0 encerrados; comentário `36a4a7c4…`; as 132 fora da fase `739fcbd1…` |
| `0243` `gestao_recusa_encerrado` | 11:54:01 | 12:23:38 | `exigir_gestao_de` `4f481c92…`/`f27e56b8…`, definer interna, sem EXECUTE para `anon`, `authenticated` e `service_role` (`t000`, = a mesa) |
| `0244` `dominios_por_tela` | 11:54:58 | 12:25:11 | as três funções de domínio nos md5 da mesa; o comentário de `acao` `9dde9c7e…`; `empresa_dominios` 3, 0 policies |
| `0245` `tirar_e_reconvite` | 11:56:13 | 12:26:23 | `tirar_da_empresa` nova; as três recriadas com a assinatura de antes (`4054c20a…`); 0 encerrados |
| `0246` `login_desejado` | 11:57:26 | 12:27:16 | `login_bloqueio_desejado` invoker sem EXECUTE; `login_bloqueado_desejado` e `dev_checagem_login_divergente` definer para `authenticated` |
| `0247` `suporte_do_sistema` | 11:57:57 | 12:27:46 | `contas_da_plataforma` e `ids_do_suporte_do_sistema` definer para `authenticated` |

**A paridade ensaio × produção** (12:28:04):

| Item | Valor | Relação |
|---|---|---|
| funções | 145 / 91 definer, `fn_md5 ea858af6…` | o mesmo nos dois bancos |
| as 13 da fase | `da34da06…` | o mesmo nos dois bancos |
| as 132 fora da fase | `739fcbd1…` | igual ao "antes" |
| policies | 62, `4b479600…` | igual ao "antes" |
| `anon` | as 2 portas | igual ao "antes" |

**O 1º ciclo em produção** deu os mesmos números em cada passo (ledger 12:02:09–12:06:20). Ele está em
[`G-producao/producao-09-12.txt`](f70c-evidencias/G-producao/producao-09-12.txt), com o rollback e o catálogo de volta byte a
byte.

## 7.3 A lista conta a conta, as leituras novas e a fixture

**A lista de usuários conta a conta.** `contas_da_empresa(WAP)` com as claims de cada conta viva, numa transação só de
leitura que termina em `raise`. A única coisa que sai do banco é a contagem e o hash.

| | Ensaio | Produção |
|---|---|---|
| administradores da WAP | 1 → `n=5\|at=3\|ban=1\|out=0\|h=4a6b2a30…` | 2 → `n=12\|at=12\|ban=0\|out=0\|h=8e1a5ad0…` (os dois) |
| contas da plataforma | 0 | 2 → o mesmo vetor dos administradores |
| membros ativos não-admin | 2 → 42501 | 10 → 42501 |
| md5 posicional | `064d755a…` = o "antes" | `ce7ff136…` = o "antes" (12:15:56 e 12:26:50) |
| **divergência** | **0** | **0** |

**As leituras novas com as claims** (só leitura, termina em `raise`):

| Leitura | Ensaio | Produção |
|---|---|---|
| `dominios_da_empresa(WAP)` com o administrador da WAP | `@wap.ind.br, @stefanini.com, @latam.stefanini.com` ×1 | o mesmo ×2, a ordem do texto de hoje |
| … com membro não-admin | 42501 ×2 | 42501 ×10 |
| `contas_da_plataforma()` com a plataforma | só na fixture (`p1_lista_plataforma=1`) | **n=2** ×2 |
| … com um administrador | 42501 | 42501 ×2 |
| `ids_do_suporte_do_sistema()` com cada membro ativo | `n=0\|fora=0` ×3 | **`n=2\|fora=0`** ×12: as contas da plataforma, e só elas |
| `login_bloqueado_desejado(WAP, x)` × a regra lida como o dono | 4 lidas, 0 divergentes | 28 lidas, 0 divergentes |
| a 14ª (`dev_checagem_login_divergente`) com a plataforma | 1 (pela fixture e pelo SQL de contagem) | **0** ×2 |
| … com um administrador | 42501 | 42501 |

**A fixture desfeita**: só no ensaio, uma transação que termina SEMPRE em `raise`, 11:59:16. As chaves e a empresa Alfa
(`@alfa.example`) são fictícias. O que ela provou contra o banco vivo:
- **a plataforma** acrescenta e retira domínio; o repetido dá 23505; o último dá 22023;
- **o administrador da Alfa:**
  - acrescentar dá 42501, e ler os domínios da WAP também;
  - tirar alguém sem vínculo ativo em outro lugar bloqueia o login dele;
  - o nome continua legível para o colega, e a pessoa sai da lista;
  - tirar de novo dá 22023, e tirar a si mesmo dá 42501;
- **o reconvite:**
  - reabre a MESMA linha, com o cargo do convite e 1 filial;
  - a releitura libera o login;
  - a 14ª volta de 2 para 1.

As contagens de antes e de depois foram iguais, com 0 chaves da fixture em `auth.users`
([`G-ensaio/ensaio-09-12.txt`](f70c-evidencias/G-ensaio/ensaio-09-12.txt), bloco (6)). Em produção não rodou nenhuma função
de escrita, nem dentro de transação.

## 7.4 A prova da reconciliação

A reconciliação foi provada com um Auth falso e os entrelaçamentos escritos (`src/lib/auth/login-desejado.test.ts`, 22
casos). Notação: `c` = o commit da ação no banco, `a` = a escrita no Auth, `r` = a releitura. T1 e T2 são duas ações sobre a
mesma conta (A desativa, B reativa).

| | Ordem | Desfecho |
|---|---|---|
| E1 | cT1 aT1(ban) cT2 rT1 … | T1 relê depois do commit de T2 e desfaz o próprio ban; o Auth termina liberado |
| E2 | cT1 cT2 aT2(unban) aT1(ban) | o caso que trancava a pessoa fora de B: T1 relê, vê "liberada" e reescreve; `ok, ok`; 2 escritas de T1 |
| E3 | cT2 cT1 | ninguém escreve no Auth: `mantido, mantido`, 0 escritas e 0 releituras |
| E4 | em série | cada uma escreve uma vez e confirma: `ok, ok`, 1 + 1 escritas |
| E5 | cT1 cT2 aT1 rT1 aT2 rT2 | estava certo por acaso antes; agora T1 desfaz o próprio ban (2ª escrita) |
| E6 | três ações (A desativa; B reativa e logo desativa) | a última escrita é relida contra o último commit, em toda ordem |
| E7 | a escrita dá timeout e o Auth a aplica depois | T1 registra a falha e tenta de novo; o que sobrar fica avisado |
| E7b | toda escrita falha | para em `MAX_ESCRITAS_LOGIN` (3): `falhou`, registrada |
| E7c | o desejado não para de mudar | `nao-convergiu` depois de 3 escritas, registrado |
| E8 | a releitura não responde | `sem-releitura`: nada mais no Auth, a falha registrada |
| E8b | a escrita falha E a releitura não responde | `falhou` (nada foi escrito), as duas falhas registradas |
| E9 | o commit sem resposta do banco | `sem-resposta`: nada no Auth, nem releitura (fail closed) |

**A busca exaustiva** percorre TODA ordem dos passos de duas ações e exige a convergência ESTRITA: o Auth termina igual ao
desejado depois do último commit.

| Par de ações | Ordens |
|---|---|
| A desativa × B reativa | 27 |
| A desativa × A reativa (a mesma empresa, dois administradores) | 27 |
| A desativa × B desativa (as duas ativas: só uma escreve) | 2 |
| A reativa × B reativa (bloqueada, as duas inativas) | 6 |
| tirar de A × reconvidar em B (encerrada → ativa) | 27 |

0 divergentes em todas. **O contraste:** a mesma busca, com o app de ANTES (uma escrita, sem releitura), ACHA a divergência
(4 ordens, 1 divergente). A sabotagem G mostra a busca ficando vermelha quando a releitura sai.

## 7.5 A 14ª chave

`login_divergente_do_vinculo` conta as contas vivas cujo login no Auth difere do que a regra deriva dos vínculos
(`login_bloqueio_desejado`).

| Banco | Antes | Depois | Prova de que é o mesmo número |
|---|---|---|---|
| ensaio | 1 | 1 | pelo SQL de contagem (`i3.sql`) e pela função nova, como o dono |
| produção | 0 | 0 | pelo SQL de contagem e pela função com as claims da plataforma |

No ensaio, o número é de uma conta liberada sem vínculo ativo: um administrador desativado sem passar pelo Auth, dado
fictício de fase anterior.

Ela está no card de integridade do `/dev`, com a marca "fora do alarme". Não está em `checagens_integridade_nucleo()`, que
ficou com 13 chaves nos dois bancos, nem na Parte B. A decisão de entrar no alarme é do Johnny (§1.0).

## 7.6 As 13 checagens e os advisors

**As 13 checagens ficaram iguais ao "antes" nos dois bancos:**
- produção (12:28:32): `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`,
  as outras 0;
- ensaio: `operador_sem_filial 1`, as outras 0.

**Os advisors de segurança** ficaram iguais nos dois bancos, e iguais aos do 1º ciclo:
- `rls_enabled_no_policy` 8, igual;
- `anon_security_definer` 2, as 2 portas;
- `authenticated_security_definer` **50 → 58**: as oito definer novas, nomeadas na evidência, pelo desenho;
- a proteção de senha vazada 1, igual.

**Os advisors de desempenho:**
- `unindexed_foreign_keys` 36, `no_primary_key` 1 e `multiple_permissive_policies` 1 (`pendencias_item`, o de sempre), iguais;
- `unused_index`: 6 em produção, igual; no ensaio, 36 → 34. É estatística de uso que o rollback não desfaz; nenhum índice
  foi criado ou removido.

Nenhum advisor novo por nome.

## 7.7 Os tipos

Os tipos gerados de PRODUÇÃO pelo MCP (12:31) foram comparados com o `database.ts` escrito à mão:
- **o que bateu:** as 13 funções da fase e a tabela `membros` (Row, Insert e Update com `encerrado_em`), bloco a bloco;
- **o que a comparação normaliza:** só os dois traços do gerador do MCP que o repositório não usa
  (`Args: Record<PropertyKey, never>` e `ComputedFields: never`);
- **o arquivo inteiro** não bate desde a v1.71.2, e isso é esperado;
- **no CI:** o `db:types:diff` deu verde (41 relações, 379 colunas, 132 funções nos dois lados);
- nada foi copiado por cima.

---

# 8. O tempo por rota

A régua foi escrita ANTES de medir o "antes": [`antes/regua-de-tempo.md`](f70c-evidencias/antes/regua-de-tempo.md), às ~09:33.
O "antes" está em [`antes/tempo-antes.json`](f70c-evidencias/antes/tempo-antes.json), medido de 09:31 a 09:33 com a v1.81.0
no ar. A régua:
- a mediana dos p50 logados ≤ 1,15 × a de antes;
- nenhuma rota acima de max(1,30 × o p50 dela, o p50 dela + 150 ms);
- uma remedição antes de bloquear;
- a régua não sobe.

O "depois" foi medido com a v1.82.0 no ar, das 12:53:40 às 12:55:38, logo depois do smoke
([`G-producao/tempo-depois.json`](f70c-evidencias/G-producao/tempo-depois.json); a comparação, linha a linha, em
[`G-producao/pos-deploy-09-12.txt`](f70c-evidencias/G-producao/pos-deploy-09-12.txt)). p50 = `ttfb_mediana`, o mesmo campo
da F70B.

| Medida | Antes | Depois | Teto | |
|---|---|---|---|---|
| mediana dos p50 das 15 rotas logadas | 455,4 ms | **453,2 ms** | 523,7 ms | ✅ |
| rotas acima do teto delas: max(1,30 × o antes, o antes + 150 ms) | — | **0** | 0 | ✅ |
| a maior subida: `/relatorios/geral` | 709,4 ms | 768,8 ms | 922,2 ms | ✅ |
| `/ (dashboard)` | 487,2 ms | 526,0 ms | 637,2 ms | ✅ |
| `/ativos/[id]` | 434,2 ms | 474,2 ms | 584,2 ms | ✅ |
| `/pendencias` | 529,8 ms | 553,9 ms | 688,7 ms | ✅ |
| a porta `/r/wap/relatorios/acesso` | 152,0 ms | 149,5 ms | 302,0 ms | ✅ |
| `/login` | 41,0 ms | 42,2 ms | 191,0 ms | ✅ |
| falhas | 0 | 0 | 0 | ✅ |

Ficou dentro da régua na primeira medida, sem remedição. O custo que a fase pôs em todo request logado é o conjunto do rótulo:
uma RPC `stable`, lida uma vez por request por `cache()`, só onde há "Quem fez". Ele não aparece acima do ruído.

**O limite:** as rotas que a fase mais toca (`/admin/usuarios` com as abas e `/dev`) não estão no conjunto do
`medir.mjs`, que é o mesmo do "antes". O tempo delas não foi medido. O smoke as abriu com HTTP 200: `/admin/usuarios`
194 kB, a Auditoria 153 kB e Domínios 95 kB.

---

# 9. O conferidor e o smoke

**O conferidor de formas** (a conta do smoke, só contagens):

- **Ensaio** (~12:00, HEAD `52b6f1ab`): 252 pontos · 88.238 linhas · **0 recusadas**, e 4 reprovados, todos de ambiente:
  - `admin.senhas-acesso`, `admin.contas-da-empresa` e `admin.dominios-da-empresa` dão 42501. A conta do smoke no ensaio é
    `consulta`, e as três leituras são só de administrador: a guarda funcionando. A terceira é a forma nova da fase, por isso
    3 → 4 em relação à F70B;
  - `itens.saldo-colaborador` fica sem célula, porque o ensaio não tem colaborador com saldo.
  - `admin.ids-do-suporte-do-sistema` fica sem linha, porque o ensaio tem 0 contas da plataforma. Não reprova.
- **Produção** (12:29:23–12:30:07, HEAD `3f5d1987`): 276 pontos · 115.757 linhas · **0 recusadas · 0 reprovados**
  ([`G-producao/conferidor-producao.json`](f70c-evidencias/G-producao/conferidor-producao.json)):
  - os pontos da fase: `admin.contas-da-empresa` 12, `admin.dominios-da-empresa` 3 e `admin.ids-do-suporte-do-sistema` 2;
  - 2 descritores ficam sem linha: `kits.ativos` e `kits.admin` (produção não tem kit);
  - varri o JSON, e ele não tem UUID, e-mail nem patrimônio.

**O smoke** sai da branch com o app velho (v1.81.0) ainda no ar e `--app-antes-da-f70c`. Ele prova que o banco novo não
quebra o app velho:

| Rodada | Banco | Resultado |
|---|---|---|
| 12:08 (o marcador errado, ata (m)) | o novo, 1º ciclo | 115 OK · 1 aviso · **1 falha** (`/admin/usuarios?aba=auditoria` sem "(suporte do sistema)") → **rollback** |
| 12:12 (o mesmo instrumento) | o desfeito (= o de antes) | 115 OK · 1 aviso · **1 falha**, a mesma: prova que o defeito era o instrumento |
| 12:13 (o instrumento corrigido, `045aeea2`) | o desfeito | 115 OK · 1 aviso · 0 falha |
| **12:28:40–12:29:19** | **o novo, 2º ciclo** | **115 OK · 1 aviso · 0 falha** |

O aviso é o de sempre: produção não tem kit, então a RLS de `kits_modelos` para `anon` não se comprova.

Smoke e conferidor rodaram em série, nunca juntos: o `signOut()` do conferidor derrubaria a sessão do smoke.

**O smoke pós-deploy** rodou da `main` em `e550db6c`, sem a flag, com a v1.82.0 no ar, das 12:52:30 às 12:53:24.
Resultado: **117 OK · 1 aviso (o do kit) · 0 falha**, as 115 de antes mais as duas rotas da fase. Os marcadores da fase estão
no HTML de produção:
- `/admin/usuarios?aba=auditoria`: o "(suporte do sistema)" nas linhas do "Quem fez";
- `/admin/usuarios?aba=dominios`: a lista "Domínios de e-mail aceitos" com os três da WAP na ordem do texto de hoje, e SEM
  "Novo domínio". A conta do smoke não é da plataforma: vê, não escreve.

**A Parte B do `saude.yml`**, disparada à mão às 12:55:43 (run 48342504694), saiu linha a linha igual à de antes do apply
(run 48166451723), com uma única diferença: a deriva agora termina na `0247_suporte_do_sistema.sql`, sem pendente. Ela continua
com 13 chaves e os mesmos 2 achados do #84 (`backup_orfao` 10 → 12, `detentor_em_estado_sem_dono` 0 → 1, contra a linha de
base do alarme). A 14ª não está nela (fora do alarme). Nenhum achado novo
([`G-producao/pos-deploy-09-12.txt`](f70c-evidencias/G-producao/pos-deploy-09-12.txt)).

---

# 10. As sabotagens e a contagem final

## 10.1 As sabotagens

A sabotagem quebra o código pronto de propósito e confere se a trava acusa. É diferente dos vermelhos de antes da
implementação, que estão em [`B-travas/`](f70c-evidencias/B-travas/).

Onde cada uma rodou:
- **as de SQL:** na mesa PGlite (PG 17.5/WASM), sobre a cadeia até a `0247`, num banco descartável por execução, sem banco
  vivo e sem `.env`. Cada roteiro chegou ao FIM: o injetor exige o FIM, e a mesa passou a exigir também (ata (l));
- **as de TypeScript:** num worktree descartável, cada uma vermelha com a quebra e verde depois de desfeita.

A saída real está em [`H-sabotagens/`](f70c-evidencias/H-sabotagens/).

| | A quebra | Quem acusou |
|---|---|---|
| **A** | `tirar_da_empresa` APAGA a linha de `membros` em vez de encerrar | `tirar_e_reconvite.sql` T1 e T3 (o nome some para o colega), e de carona T10, T11, R1–R4 |
| **B** | o tirar sem a trava do último administrador (`f70c-tirar-sem-ultimo-admin`) | T5: o último administrador saiu |
| **C** | o reconvite em três formas: recusa o encerrado (23505); reabre sem o cargo; reabre sem as filiais | (1) R3, R4, R5; (2) R3, R5; (3) R4 |
| **D** | `dominios_da_empresa` sem a guarda (`f70c-dominios-sem-guarda`) | `dominios_por_tela.sql` D2: o operador, o administrador de outra empresa e quem não tem sessão leram |
| **E** | o administrador da empresa escreve domínio (`f70c-escrita-de-dominio-aceita-o-admin`) | D5, e de carona D10 e D12 |
| **F** | o convite volta ao espelho da WAP (`DOMINIOS_OPERADOR`) no diálogo e na action | 4 vermelhos: 2 do componente (a Alfa fictícia cita a WAP; o e-mail da Alfa não libera o botão), 1 da action, 1 da trava do espelho |
| **G** | a reconciliação de uma passada (escreve e sai, sem releitura) | `login-desejado.test.ts`: 13 vermelhos (E1, E2, E4–E8b e as três buscas exaustivas) |
| **H** | o bloqueio às cegas: sem resposta do banco, bane "por segurança" | (1) E9 (`ok` em vez de `sem-resposta`); (2) `conta-compartilhada.test.ts`, 2 vermelhos |
| **I** | a 14ª sempre 0 (`f70c-14a-sempre-zero`) | `suporte_do_sistema.sql` K1 ("com a troca 0") |
| **J** | a lista da plataforma sem a guarda (`f70c-lista-da-plataforma-sem-guarda`) | S2: o administrador e quem não tem sessão leram |
| **K** | o rótulo pela AUSÊNCIA de membership: no TS, a heurística da F70 de volta; no SQL, o conjunto para qualquer um | TS: o perfil de auto-cadastro fictício sai rotulado (2 vermelhos). SQL: S4 |
| **L** | o rollback | a impressão do catálogo até a `0241` = a da cadeia até a `0247` depois do `F70C-desfaz.sql` (md5 `06a24740…`), e de novo, igual; com vínculo encerrado, com domínio fora do seed ou com os dois, o arquivo RECUSA com as duas contagens e não desfaz nada |

As nove mutações da F70C (decisão 18) morreram:
- na mesa: o recorte de identidade, 59 do lote ([`E-injetor/mesa-mutacoes.txt`](f70c-evidencias/E-injetor/mesa-mutacoes.txt));
- no CI do código congelado: **243/243 detectadas pelo cenário nomeado**, run 48333874624.

**Os limites declarados:**
- **na L**, 2 dos 16 roteiros de rollback (`f67_rollback`, `f67b_rollback`) ficam vermelhos NA MESA. A causa é a diferença
  de ambiente conhecida (o hash de policies do PG 17.5/WASM). Eles falham do mesmo jeito sem a F70C, e no CI os 16 ficaram
  verdes (`f70c_rollback`: 9 asserções, 0 falhas);
- **a C(3)** é uma quebra montada na mesa, sem mutação própria no injetor;
- **as sabotagens de TypeScript** (F, G, H e K-TS) não estão no injetor, que só muta SQL. A prova delas é a saída do worktree.

## 10.2 A contagem final, antes × depois

| | Antes (v1.81.0) | Depois (v1.82.0) |
|---|---|---|
| testes (Vitest, CI) | 340 arquivos · 10.339 casos | **348 arquivos · 10.544 casos** (run 48333874624) |
| roteiros SQL do CI | 81 | **85** · 1.746 asserções · 0 falhas |
| mutações (teto) | 234/234 | **243/243** |
| funções em `public` · `security definer` | 136 · 83 | **145 · 91** (nos dois bancos) |
| executáveis por `anon` | as 2 portas | iguais |
| policies | 62 · `4b479600…` | iguais (nenhum texto de policy mudou) |
| colunas de `membros` | 6 | **7** (`+ encerrado_em`, nula; 0 encerrados) |
| advisors: `anon_security_definer` · `authenticated_security_definer` · `rls_enabled_no_policy` · senha vazada | 2 · 50 · 8 · 1 | 2 · **58** · 8 · 1 |
| a lista conta a conta | ensaio `064d755a…`; produção `ce7ff136…` | iguais (divergência 0) |
| as 13 checagens | produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`; ensaio `operador_sem_filial 1` | iguais |
| a 14ª (fora do alarme) | ensaio 1; produção 0 | iguais |
| conferidor | — | ensaio 252/88.238/0 recusadas; produção 276/115.757/0 recusadas, 0 reprovados |
| tempo por rota | mediana dos p50 logados 455,4 ms | 453,2 ms, 0 rotas acima do teto (§8) |
| smoke | 115 OK · 1 aviso · 0 falha (app velho) | 117 OK · 1 aviso · 0 falha (app novo, sem a flag) |
| Parte B | 13 chaves · 2 achados (#84) · deriva até a `0241` | 13 chaves · os mesmos 2 achados · deriva até a `0247`, 0 pendentes |

---

# 11. A revisão adversarial

Em contexto limpo, pelo SHA `af0a84c4` (nunca pela árvore de trabalho), contra o PLAN e os 21 critérios: seis leitores, um
por grupo das perguntas de "Como trabalhar" (o isolamento entre empresas, o vínculo e o reconvite, os domínios no formulário,
a reconciliação, a 14ª e o rótulo, a WAP e o escopo). **Nenhum achado crítico ou alto**, então o cético não teve o que
refutar. Quinze achados: um médio e catorze baixos (ata, "A revisão adversarial").

| Achado | Destino |
|---|---|
| *(médio)* nenhum teste distinguia a ordem do D7 da ordem só por tamanho | **corrigido** (`611efb36`): o D13 de `dominios_por_tela.sql`; na mesa, com a função ordenando só por tamanho, só o D13 fica vermelho |
| o texto da troca de e-mail da WAP tinha mudado | **corrigido**: volta byte a byte, com a lista da empresa no lugar da constante |
| "sem releitura" escondia que a escrita no Auth falhou | **corrigido**: o desfecho `falhou` quando nada foi escrito; o caso E8b |
| a busca exaustiva aceitava "alguém avisou" | **corrigido**: a convergência ESTRITA na busca; a propriedade antiga só no contraste com o app de antes |
| "Retirar" prometia mais do que entrega | **corrigido**: a confirmação diz que os links de acesso gerados pela empresa também deixam de aceitar o domínio; o RUNBOOK também |
| o `src/lib/auth/CLAUDE.md` dizia que o ban só existe em `aplicarLoginNoAuth` | **corrigido**: a exceção do ban de emergência de `apagarUsuario`, escrita |
| `login_bloqueado_desejado` revelaria acesso em outra empresa | **refutado**: o mesmo booleano já é do administrador por `conta_por_email` (F69), nunca qual empresa |
| o PLAN declara uma exceção que não existe | **refutado**: medida e registrada (ata (b)) |
| CHANGELOG e rollback citam documentos que não existem no SHA | **refutado**: são da Frente F e do fecho |
| `Dialog` no lugar de `AlertDialog` | **refutado**: o kit não tem `AlertDialog`; as confirmações da casa são `Dialog` |
| dois administradores se tirando um ao outro no mesmo instante | **backlog** (§15): a trava por empresa, nas três funções |
| P0002 × 42501 na guarda comum | **backlog**: anterior à fase, sem revelar qual empresa |
| a corrida do ban de emergência de `apagarUsuario` | **backlog**: estreita; a 14ª não a vê (perfil arquivado) |
| o injetor cobre as nove classes do D18, não toda trava SQL nova | **declarado**: os roteiros cobrem o resto; as sabotagens provam as travas de TypeScript |

**Depois da revisão, o CI reprovou** (run sobre `af0a84c4`, o injetor): a mutação `f70c-tirar-sem-ultimo-admin` deixava a
empresa fictícia B sem administrador e o roteiro abortava antes do FIM — o injetor exige o FIM, e a mesa não exigia (a lacuna
que deixou o vermelho escapar). Conserto em `414d8c86` (o T5 desfaz o próprio efeito; o R5 com handler) e na mesa (o modo
`mutar` passa a exigir o FIM), ata (l).

---

# 12. Os 21 critérios, autoverificados

| # | Critério | | Evidência |
|---|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e `verificar:actions` verdes; `banco-sem-docker` verde | ✅ | o CI sobre `3f5d1987` (= o código congelado `045aeea2` + docs), run 48333874624: `verificar` (lint, typecheck, Vitest 348 arquivos/10.544 casos, contraste, `verificar:actions`, build) e `banco-sem-docker` (85 roteiros, 1.746 asserções, 0 falhas; 243/243 mutações; `db:types:diff` verde). A suíte completa na mesa, 2 vezes (11:14 e 11:36, com o build). Um vermelho no caminho: o injetor em `af0a84c4`, consertado em `414d8c86` (ata (l)) |
| 2 | o PLAN com os 16 fatos, as tabelas-verdade, as vinte decisões, as ordens; anterior ao 1º commit de código | ✅ | `PLAN-F70C.md` em `3fa896cf` (09:48), antes de `195e0cf5` (10:01, o 1º em `src/`/`supabase/`) |
| 3 | o "antes" nos dois bancos, a 14ª e os perfis sem membership, o tempo com a régua escrita antes, as fotos | ✅ | `antes/antes-09-12.txt` (09:29–09:33); `antes/regua-de-tempo.md` gravada às 09:31:27 e o `medir.mjs` iniciado às 09:31:30 (`tempo-antes.json`, 09:31:30–09:33:42; o "~09:33" do cabeçalho da régua é aproximado); `antes/fotos/` |
| 4 | migrations desde a `0242`, cabeçalho de classe, rollback no rodapé, `db:lock`; ADITIVAS; recriações autorizadas; nenhuma policy mudou | ✅ | `0242`–`0247` (todas `classe: ADITIVA`), `migrations.lock.json` no mesmo commit; `RECRIACOES_AUTORIZADAS` em `migrations-f38.test.ts`; policies 62 / `4b479600…` iguais nos dois bancos (§7.2) |
| 5 | o tirar | ✅ | `tirar_e_reconvite.sql` T1–T11 (17 asserções no CI); a fixture do ensaio: a linha fica encerrada, o nome legível para o colega, fora da lista, o login segue a regra, tirar de novo 22023, tirar a si 42501 (§7.3); as sabotagens A e B; a confirmação na tela (`tirar-da-empresa.tsx`, fotos do depois) |
| 6 | o reconvite | ✅ | R1–R6; a fixture: a MESMA linha reaberta com o cargo e as filiais do convite, a releitura liberando o login; o Reativar de encerrado recusa 22023 (`0243`); a sabotagem C nas três formas |
| 7 | os domínios | ✅ | `dominios_por_tela.sql` D1–D13 (a ordem do D7 provada no D13); a prova viva (os três da WAP na ordem do texto de hoje com os 2 administradores, 42501 com os 10 não-admin); a escrita só da plataforma (fixture); a aba e o convite pela lista da empresa (`governanca-f70c.test.ts`, `convidar-usuario-dominios.dom.test.tsx`); as sabotagens D, E, F |
| 8 | o login | ✅ | `login-desejado.test.ts`: E1–E9 com E7b, E7c e E8b, e a busca exaustiva estrita (27 + 27 + 2 + 6 + 27 ordens, 0 divergentes; o contraste com o app de antes acha a divergência) (§7.4); a releitura em produção: 28 lidas, 0 divergentes; a 14ª = o "antes" nos dois bancos (§7.5); as sabotagens G, H, I |
| 9 | a plataforma no `/dev` | ✅ | `contas-da-plataforma.tsx` (só leitura, sem botão); S1–S2; a prova viva (n=2 com a plataforma, 42501 com o administrador); a sabotagem J |
| 10 | o "(suporte do sistema)" | ✅ | `autoria.test.ts`, `leitores-de-gestao-por-empresa.test.ts`, S3–S4; a prova viva (o conjunto = as 2 da plataforma para os 12 membros, `fora=0`); a sabotagem K; o marcador no HTML de produção depois do deploy (o smoke sem a flag, §9) |
| 11 | para a WAP, nada muda além do declarado | ✅ | a lista conta a conta com divergência 0 nos dois bancos; os textos do convite e da troca de e-mail byte a byte (testes); as 13 checagens iguais; o smoke com o app velho, 0 falha; o conferidor, 0 recusadas; as fotos; o smoke pós-deploy com os domínios da WAP na ordem de hoje (0 falha); o tempo por rota dentro da régua (§8); a Parte B igual à de antes |
| 12 | os advisors só com o declarado; a paridade | ✅ | §7.6: `authenticated_security_definer` 50 → 58 pelas oito definer novas, nomeadas; nenhum advisor novo por nome; a paridade ensaio × produção `ea858af6…` / `da34da06…` (§7.2) |
| 13 | o rollback ensaiado, com a recusa e a ordem; F62 a F70B medidos | ✅ | `f70c_rollback.sql` no CI (9 asserções, 0 falhas) e os roteiros de rollback F62 a F70B com o `F70C-desfaz.sql` à frente, verdes no CI; a sabotagem L (a impressão igual, a recusa com as duas contagens). **E o rollback EXERCIDO em produção** (§0): o catálogo de volta ao "antes" byte a byte |
| 14 | o injetor: a decisão na ata, as mutações detectadas, o teto exato, a quarentena | ✅ | D18; [`E-injetor/mesa-mutacoes.txt`](f70c-evidencias/E-injetor/mesa-mutacoes.txt); o CI: 243/243 detectadas pelo cenário nomeado; o teto 234 → 243 no número exato (`mutacoes.test.mts`); as 2 em quarentena, inalteradas |
| 15 | `database.ts` só no que a fase mudou; `db:types:diff` verde | ✅ | §7.7: os blocos da fase iguais aos gerados de produção; `db:types:diff` verde no CI |
| 16 | os documentos | ✅ | `818849a4`: a ficha, as notas, a MATRIZ (R-ACC-207..215), o ADR-002 §26, a ARQUITETURA §4.6 e §10, o RUNBOOK (Anexo F70C), o aninhado de `src/lib/auth`, os índices, a ata |
| 17 | nenhuma dependência nova; os intocáveis intocados; nenhuma linha de base subiu | ✅ | `git diff --name-only v1.81.0 HEAD` (235 arquivos): nenhum `package-lock.json`, `.github/`, `CLAUDE.md` da raiz, `src/lib/ajuda/conteudo/**`, `src/components/ui/**`, linha de base ou migration antiga; no `package.json`, só o campo `version`; as 132 funções fora da fase e as policies com o md5 de antes (as funções de conjunto intocadas) |
| 18 | `1.82.0`, CHANGELOG, registry; a tag | ✅ | `af0a84c4` (`package.json`, `registry.ts`, `CHANGELOG.md`); `/api/saude` `1.82.0`; a tag anotada `v1.82.0` no commit do merge do PR de documentação, publicada |
| 19 | as sabotagens A a L com saída real | ✅ | [`H-sabotagens/`](f70c-evidencias/H-sabotagens/), A–L (§10.1) |
| 20 | nenhum dado real | ✅ | fixtures fictícias; de produção, só números, nomes de esquema e hashes (o conferidor varrido: nenhum UUID, e-mail ou patrimônio); ninguém abriu o `.env.local` (as credenciais entram por `--env-file`) |
| 21 | o relatório no padrão | ✅ | este arquivo |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **a WAP é a única empresa.** A tela é a de antes, com três diferenças declaradas: a ação "Tirar da empresa" na linha do
  usuário, a aba "Domínios" e o "(suporte do sistema)" ao lado do nome de quem é da plataforma. Os textos do convite e da troca
  de e-mail são os de hoje, byte a byte;
- **a governança está pronta para a segunda empresa:** os domínios por empresa, a lista de usuários por empresa, o tirar e o
  reconvite, a reconciliação do login e o card da plataforma. Nada disso foi exercido com dado real em produção (de propósito);
- **a 14ª checagem roda** sempre que alguém abre o card de integridade do `/dev`, marcada "fora do alarme". Ela não entra na
  Parte B do `saude.yml` e não alarma ninguém. Mede 0 em produção;
- **nada agendado por esta fase.** Não há contração. A Parte B segue vermelha pelos 2 achados de dados do #84, como antes;
- **os tipos** batem com os gerados de produção no bloco que a fase mudou (§7.7).

---

# 14. O que este relatório NÃO prova

- **Que a governança funciona com uma segunda empresa real.** Foi provado com fixtures: no CI, na mesa, nas fotos e numa
  transação desfeita no ensaio. Nenhuma segunda empresa existe em produção.
- **Que a reconciliação funciona contra o Auth real sob corrida real.** Foi provada com um Auth falso e os entrelaçamentos
  escritos (`login-desejado.test.ts`, a exploração exaustiva). A 14ª checagem é a rede para o que sobrar.
- **Que "Tirar da empresa" foi exercido em produção.** Não foi, de propósito: nenhuma função de escrita rodou em banco vivo,
  nem dentro de transação. A prova é a fixture desfeita no ensaio, os roteiros do CI e as fotos.
- **A corrida de dois administradores se tirando um ao outro no mesmo instante.** A trava do último administrador é por CONTA
  e lê em READ COMMITTED: duas transações concorrentes em contas diferentes podem passar as duas (o mesmo padrão herdado do
  desativar). Vai para o backlog (§15).
- **O pixel da produção real.** Não há captura de tela de produção; a prova é a prévia estática e os marcadores no HTML.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas.

---

# 15. Pendências e backlog nomeado

- **F71**: o `CLAUDE.md` da raiz e a spec (o login por domínios, "só o dev", o tirar, a aba de domínios), e a ajuda (o texto
  dos domínios como retrato da WAP; a página de usuários sem o tirar).
- **F72**: o piso. **F73**: o piloto — a primeira empresa nova com domínios, administrador próprio, sigla, cor e régua; as
  telas sem sessão (08/12-4); o cadastro público.
- **O diagnóstico do #84** (entrega avulsa). **O seed com duas empresas** (16/11-4).
- **Da revisão adversarial desta fase** (ata F70C, "A revisão adversarial"):
  - o write-skew da trava do último administrador (a trava é por conta): o tirar herda a janela de
    `definir_situacao_na_empresa`/`definir_status_usuario`; o conserto é a trava por EMPRESA nas três funções, numa fase de banco;
  - a diferença P0002 × 42501 para conta de outra empresa nas RPCs de gestão (anterior à fase; divulgação mínima);
  - a corrida do banimento de emergência do `apagarUsuario` (a exceção nomeada no `src/lib/auth/CLAUDE.md`);
  - o injetor cobre as nove travas SQL da decisão 18; as travas de TypeScript são provadas pelas sabotagens F, G, H e K.
- **Backlog** (das fases anteriores, sem mudança): derrubar `profiles.papel`/`ativo`; apagar admin inativo; o DML do
  `service_role` em `plataforma_admins`; o código morto do `'dev'` nas RPCs de conta; `listUsers` em `scripts/seed.ts` e
  `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B; `movimentacoes.itens_faltantes`; o
  `savepoint` por linha na RPC do import; a paginação keyset; o WARN `multiple_permissive_policies` de `pendencias_item`; a
  retenção dos backups antigos; a fila da montagem pela porta; as `rel_*` como as rotas mais lentas; a dívida de contraste
  dos usos de conteúdo do amarelo da casa.
