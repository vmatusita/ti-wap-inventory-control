# RELATÓRIO F69B — A plataforma fora de `membros` · **BLOQUEADA: a F69 não fechou**

*01/12/2026 · ordem: [`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md)
· plano: [`PLAN-F69B.md`](PLAN-F69B.md) · branch `f69b-plataforma-fora-de-membros` (empurrada, **sem PR**) · versão: nenhuma
(continua `1.78.0`) · migrations: nenhuma.*

Esta run parou onde a ordem manda parar. A F69 ainda estava aberta às 13:44: a `0223` fora dos dois bancos, sem o PR de
documentação nem a tag `v1.78.0`, e com trabalho da F69 sem commit no checkout principal. A regra de bloqueio diz: *"Não comece a
Frente C. Entregue só o `PLAN-F69B.md` com o censo"*.

**O que foi entregue:**
- o plano completo: os 15 fatos remedidos, as quatro tabelas-verdade, as vinte decisões e a ordem de apply e de rollback;
- uma revisão adversarial do plano;
- os instrumentos do "antes" validados nos dois bancos.

**O que não foi feito:** nenhuma linha de código, de migration ou de teste; nenhuma escrita em banco; nenhuma versão, nenhum PR.

> **O que muda para quem opera a WAP:** nada. Nada foi aplicado.
>
> **O que esta run descobriu e que muda a fase:** o app de hoje lê a membership da conta logada (`getOperador`). Tirar a
> membership das contas da plataforma sem trocar antes o app expulsaria o Johnny para "acesso desativado". O plano põe o
> `getOperador` novo no deploy e espera 12 h antes da contração.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.0 Primeiro: fechar a F69 (na sessão dela, não aqui)

A F69B só começa com a F69 fechada. Na sessão **"Fase F69 identidade e governança multiempresa"** (ociosa, esperando a janela):

1. **Depois das 23:50 de 01/12** (as 12 h de Skew Protection depois do deploy das 11:50): a contração `0223` no ensaio e depois em
   produção, com as provas que o `RELATORIO-F69.md` §7.4 prevê.
2. A Parte B do `saude.yml` disparada à mão.
3. O PR de documentação da F69: a branch `f69-pos-deploy`, hoje local, com `docs/MATRIZ-REGRAS.md`, `docs/RELATORIO-F69.md`,
   `docs/f69-evidencias/G/tempo.txt` e as duas evidências novas de `G-apply/`. Mergeado com a tag `v1.78.0` publicada.

Nada disso foi feito por esta run (a ordem proíbe).

## 1.1 Depois: retomar a F69B

1. Cole **a mesma ordem** (`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`) numa sessão nova, com a F69 fechada.
2. A run encontra a branch `f69b-plataforma-fora-de-membros` com este plano e:
   - a rebaseia na `main` (o conflito esperado é só o fim do `docs/DECISOES.md`, se a F69 tiver acrescentado ata);
   - remede o fato 1 e refaz o "antes" ([`PLAN-F69B.md`](PLAN-F69B.md) §9);
   - confere o plano contra o código do dia e segue das Frentes B a G.
3. Na execução, o que fica com você é o de sempre: entrar com a conta do dia a dia depois da contração e conferir (o roteiro da
   ordem, a "conferência dele").
4. Uma arrumação: o checkout principal tem uma cópia **não rastreada** da ordem
   (`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`), idêntica à commitada nesta branch (md5 `aeb8fd6f…`). Ela pode ser
   apagada quando for conveniente. Se ficar, um `git checkout` ou `pull` da branch F69B no checkout principal recusa sobrescrevê-la.

## 1.2 O rollback desta run

**Não há o que desfazer.** Nenhuma migration, nenhuma escrita em banco, nenhum código. A branch tem só `docs/` e não foi mergeada.
O worktree irmão (`C:\Users\victor.matusita\ti-wap-f69b`) pode ser removido quando a execução não precisar mais dele:

```powershell
git -C C:\Users\victor.matusita\ti-wap-inventory-control worktree remove ..\ti-wap-f69b
```

O rollback da FASE, quando ela rodar, está no PLAN §8. **A ordem depende do estado**, e a revisão adversarial a corrigiu (R1,
crítico).

*Com a contração aplicada*, o app VELHO expulsaria a plataforma. Por isso:
1. o `F69B-1-desfaz-contracao.sql` pelo SQL do painel (as memberships de volta);
2. o revert do app e o deploy;
3. o `F69B-2-desfaz-expansao.sql`;
4. o `F69-desfaz.sql`, se for o caso.

*Só com a expansão aplicada:* o revert e o deploy, depois a parte 2.

## 1.3 As pendências que continuam suas (das fases anteriores; o passo a passo está nos relatórios da F68B e da F69)

- o cadastro público ligado nos dois projetos (`disable_signup: false`);
- as senhas dos gestores (as 5 ativas no formato antigo);
- `VIEW_SESSION_SECRET` na Vercel;
- a issue #103;
- a issue #84: os dados das 13 checagens, travados em `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 57 ·
  detentor_em_estado_sem_dono 1`.

## 1.4 Lembretes

- O próximo prompt depois da F69B é o da **F70**.
- O diagnóstico do #84 continua como entrega avulsa.
- O seed com duas empresas continua no backlog (16/11-4).

---

# 2. O que esta run entregou, por arquivo

| Arquivo | O quê |
|---|---|
| `docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md` | a ordem, commitada como veio (estava sem commit no checkout principal) |
| `docs/PLAN-F69B.md` | o gabarito da fase: o bloqueio (§0); os 15 fatos (§1); as tabelas-verdade das FUNÇÕES (§2: 48 do censo + 1 nova), das POLICIES (§3: as 62 por família), do APP (§4) e das TRAVAS (§5); as divergências (§6); as vinte decisões (§7); a ordem de apply e de rollback (§8); o "antes" e as réguas (§9); os portões (§10); o fora (§11); a revisão (§12) |
| `docs/f69b-evidencias/instrumentos.sql` | os blocos (1)–(7): o catálogo, o censo das funções, o censo das policies, as identidades, a autoria e os autores legíveis, as 13 checagens, a **visão conta a conta** |
| `docs/f69b-evidencias/censo/bancos-01-12.txt` | a saída dos blocos nos dois bancos (só contagem, cargo, nome e texto de esquema, hash) |
| `docs/f69b-evidencias/censo/classificador-0230-rascunho.txt` | o classificador real sobre um rascunho de mesa da forma da contração: `DESTRUTIVA`, 0 problemas |
| `docs/f69b-evidencias/censo/codigo-*.md` | as 7 leituras do código (funções de acesso, gestão, observabilidade, app, roteiros, documentos, doc oficial), como material de origem do plano |
| `docs/f69b-evidencias/revisao/plano.md` | a revisão adversarial do plano (4 lentes + o cético) |
| `docs/DECISOES.md` | a ata do bloqueio (a)–(e) |
| `docs/RELATORIO-F69B.md` | este relatório |

Ficaram de fora, para a execução, os índices: `docs/README.md` e a linha da F69B em `docs/prompts/README.md`, que ainda diz "sem
prompt". Eles ficam perto do que o PR de documentação da F69 vai mexer, e mexer agora só criaria conflito.

---

# 3. Os números MEDIDOS × o cabeçalho da ordem

A tabela completa está no [`PLAN-F69B.md`](PLAN-F69B.md) §1. As divergências:

| Fato | O cabeçalho | Medido |
|---|---|---|
| 1 | F69 aberta às 13:40 | **igual às 13:44–13:50**: é o bloqueio |
| 5 | termos 14 (uma coluna) | os termos têm **2** colunas de autoria (`gerado_por` 14/344, `atualizado_por` 1/29) |
| 6 | 9 funções com `empresa_legada()` | 9 no texto com comentários; `empresas_com_modelo_de_termo` só a **comenta** e carrega o **literal**: chamam de fato 8 hoje, 7 depois da `0223` |
| 8 | — | **48** funções citam o vocabulário da fase; `e_dev()` não existe (só em comentário) |
| 9 | `e_admin()` em 24 policies | **20** (o 24 é o de `empresas_de_admin`) |
| 12 | o app só conta com a membership na trava, nos cargos, no convite, na paleta e no seed | **o `getOperador` lê `membros`** e expulsa a plataforma sem membership; `persona.ts` não cria dev |
| — | "as 8 linhas em `backups_migration`" | 8 linhas apagadas, guardadas em **42 pares** por coluna (2 × 6 + 6 × 5), o contrato da F63 |
| — | — | `backups_migration` está vazia nos dois bancos; o classificador **reprova** o bloco canônico de backup antes de DELETE; `plantar_cargo(x,'dev')` aparece em 18 pontos de 11 roteiros |

---

# 4. As decisões

As vinte da fase estão em [`PLAN-F69B.md`](PLAN-F69B.md) §7. A ata desta run (o bloqueio e os cinco pontos que a medição mudou)
está em `DECISOES.md`, "F69B (bloqueio)". As decisões do Johnny aplicadas no desenho:
- 01/12-4: a plataforma é dev em toda empresa;
- 01/12-5: ela não conta na trava;
- 01/12-6: o nome dela é legível por todo membro ativo;
- herdadas: 13/11-1, 13/11-2, 13/11-3, F55, F63 e F67.

---

# 5. A revisão adversarial do plano

A rodada está no [`PLAN-F69B.md`](PLAN-F69B.md) §12, e o arquivo completo em [`f69b-evidencias/revisao/plano.md`](f69b-evidencias/revisao/plano.md).

**Os números.** 4 lentes (opus) mais um cético (opus), pelo SHA `c017494a`: **55 achados** (crítica 2 · alta 6 · média 24 · baixa 23, com sobreposição entre lentes). O cético **manteve os 8** críticos e altos.

**A disposição.** **53 corrigidos** no plano, 1 **parcial** (o número exato do teto do injetor, que depende do texto das migrations) e 1 **registrado sem adotar** (revogar o DML do service role em `plataforma_admins`: o seed local precisa dele).

**O achado que mais pesa (R1/F1):** a regra genérica da ordem, "reverter o app primeiro", trancaria o Johnny fora a partir do estado contraído. Agora o rollback começa pelo banco quando a contração estiver aplicada.

**O segundo (R2/F2):** o rollback agora consome os pares de backup. Sem isso, reaplicar a contração dava 23505 e o `F63-desfaz` ficava preso.

**O que a revisão mudou na contração:** a parte destrutiva e a simulação passaram a ser blocos `do` únicos, e foram medidas de novo no classificador real (0 problemas).

---

# 6. A visão conta a conta — o instrumento, validado

O bloco (7) de [`instrumentos.sql`](f69b-evidencias/instrumentos.sql) roda como `authenticated`, com as claims de cada conta viva,
numa transação `read only` que termina em `raise exception`. Ele mede, por conta, o cargo, os conjuntos, a classe do que a conta
enxerga em 23 tabelas e 2 buckets, e os autores ilegíveis. Saem só cargos, classes, contagens e hashes.

| | contas | md5 | histograma | `ileg` |
|---|---|---|---|---|
| PRODUÇÃO (13:54:57) | 14 | `1952c7cd…` | plataforma 2 (`dev`, tudo `T`) · admin 2 · operador 5 (`ue` 1 ou 2) · consulta 5 | **0 em todas** |
| ENSAIO (13:54:36) | 5 | `a12e3b48…` | inativas 2 (tudo `0`/`v`) · admin 1 · operador 1 · consulta 1 | 0 em todas |

**Isto não é o "antes" do apply.** É a validação do instrumento e a linha de comparação. O "antes" é refeito na execução, com a
`0223` já aplicada.

**O que a validação mostrou:**
- a 1ª versão classificava a tabela vazia como `T`; agora ela sai como `v`;
- `storage.termos` é parcial para todas as contas (344 legíveis; o bucket tem arquivo sem linha, a checagem `arquivo_termo_orfao`);
- `pc=17` para toda conta viva de produção: o histograma da F69 continua.

---

# 7. A tabela de tempo (01/12/2026, horário de Brasília)

| passo | quando |
|---|---|
| a ordem colada; o fato 1 medido (git, ledger dos dois bancos) → o bloqueio | 13:44 – 13:47 |
| o worktree `../ti-wap-f69b` e a branch | 13:47 |
| o censo dos bancos (catálogo, funções, policies, identidades, autoria, 13 checagens, advisors) | 13:48 – 13:51 |
| o censo do código (workflow de 7 leitores, em paralelo) | 13:52 – 14:07 |
| a visão conta a conta escrita e validada (ensaio 13:53 e 13:54; produção 13:54) | 13:52 – 13:55 |
| o `PLAN-F69B.md` | 14:01 – 14:09 |
| o commit do plano (`c017494a`) | 14:09 |
| a revisão adversarial do plano (4 lentes + o cético) | 14:10 – 14:39 |
| as correções do plano (as 55, aplicadas e anotadas), as 2 medições extras no classificador real (o bloco canônico antes de DELETE reprova; a forma `do` passa), as colunas e a coluna congelada medidas em produção | 14:12 – 14:42 |
| o relatório, a ata, o commit e o push da branch (sem PR) | 14:42 – 14:40 |

Suíte completa: **0** vezes (nenhum código mudou). CI: **0** execuções (sem PR; o CI roda em `pull_request` e em push na `main`).

---

# 8. O estado de repouso — se o projeto parar aqui

Nada muda no sistema. A F69 fica com a expansão aplicada e a contração pendente, que é o estado de repouso da própria F69, escrito
no relatório dela. A F69B fica como um plano numa branch sem PR.

Se a F69B nunca rodar:
- as 2 contas da plataforma continuam membros dev da WAP;
- a trava do último administrador continua contando-as;
- o cargo Desenvolvedor continua concedível por quem é dev.

Tudo isso é o comportamento de hoje, sem risco novo.

Se o plano envelhecer (o código andar), a execução o remede antes de seguir (PLAN §13).

---

# 9. O que este relatório NÃO prova

- **Nada da F69B no sistema:** nenhuma migration, nenhum código, nenhum teste existe. As vinte decisões são de desenho, não de
  execução. A revisão adversarial leu o plano, não código novo.
- **Que o instrumento da visão sai igual depois da expansão.** Ele foi validado no estado de hoje, não comparado entre dois estados.
- **Que a `0230` de verdade passa no classificador.** O que foi medido é um RASCUNHO de mesa da forma inteira, com o
  classificador real: `DESTRUTIVA`, 0 problemas
  ([`censo/classificador-0230-rascunho.txt`](f69b-evidencias/censo/classificador-0230-rascunho.txt)). A migration é escrita
  na execução e medida de novo.
- **Que os números da suíte e do CI no fim da F69** (292 · 9.376, 71 roteiros, 217 mutações) ainda são esses: não foram rodados.
- **A régua da lista de usuários:** não foi remedida (precisa do instrumento da página com a sessão do smoke).
- **Os advisors de desempenho:** não remedidos (os últimos são os da F69).
- **Os dados do #84:** nada.

---

# 10. Pendências e backlog nomeado

- **Da própria F69B (a execução):** as Frentes B a G inteiras, a partir do PLAN; os índices `docs/README.md` e
  `docs/prompts/README.md`; a ata das vinte decisões.
- **F70:**
  - a plataforma na tela: onde ela se vê, a escolha de empresa e a lista das contas de plataforma;
  - o Consolidado de quem vê mais de uma empresa;
  - os leitores de filiais sem `empresa_id`, que, para a plataforma, vão ler toda empresa quando houver a segunda.
- **F71:** as frases do `CLAUDE.md` da raiz que a F69B vai envelhecer (a hierarquia de cargos por empresa, "Só o dev:", `e_dev()`,
  "dev/admin escrevem em todas as filiais").
- **F72:** o piso com o ramo da plataforma (a revogação precisa preservá-lo).
- **F73:**
  - a primeira empresa nova com um admin próprio;
  - o resumo de integridade por empresa (com duas empresas, o resumo é do sistema).
- **Avulsos:** o diagnóstico do #84; o seed com duas empresas (16/11-4).
- **Backlog** (das fases anteriores, sem mudança):
  - derrubar `profiles.papel`/`ativo`;
  - a corrida do ban entre duas empresas (F70);
  - `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`;
  - os caminhos sem `.max()` e os pares de tetos da F66B;
  - `movimentacoes.itens_faltantes`;
  - o `savepoint` por linha na RPC do import;
  - a paginação keyset;
  - o WARN `multiple_permissive_policies` de `pendencias_item`;
  - a retenção dos backups antigos;
  - a fila da montagem pela porta.
- **Novos (do censo desta run):**
  - o `'dev'` morto em `apagar_usuario`, `definir_papel_usuario` e `definir_status_usuario` depois do CHECK;
  - a frase "do sistema" na mensagem da trava (melhor "da empresa");
  - uma regra do classificador que EXIJA o backup em CTE antes de DELETE em migration DESTRUTIVA (um aperto, não um afrouxamento).

---

# 11. Os 23 critérios, autoverificados

| # | Critério | Estado |
|---|---|---|
| 2 | `PLAN-F69B.md` anterior ao primeiro commit que toca `supabase/`/`src/`/`scripts/` | ✅ no sentido trivial: o plano está em `c017494a` e nenhum commit desta run toca código. As tabelas-verdade e as vinte decisões estão lá |
| 3 | o "antes" nos dois bancos | ⚠️ parcial: os instrumentos foram validados e a linha de comparação foi tirada; o "antes" do apply é refeito na execução (a `0223` muda o catálogo) |
| 22 | nenhum dado real | ✅ nas evidências só há contagem, cargo, nome e texto de esquema e hash. O único uuid é a constante da empresa legada, que está no código. O único e-mail é o da persona fictícia `seed.dev` do seed. Ninguém abriu o `.env.local` |
| 23 | este relatório no padrão, com o roteiro no topo, a tabela de tempo, o estado de repouso e o "NÃO prova" | ✅ |
| 1, 4–21 | lint/test/build/CI; migrations; a plataforma; a trava; o cargo dev; a legada; nada muda para a WAP; a simulação; os advisors; o rollback; o injetor; `database.ts`; a tela; os documentos; as dependências; a versão e a tag; as sabotagens | ⏸ **não iniciados: bloqueio** (a F69 aberta). Nenhum foi marcado como feito |
