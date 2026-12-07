# RELATÓRIO F70 — A empresa da sessão (bloqueada em 07/12/2026)

*07/12/2026 · ordem: [`docs/prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) · plano:
[`PLAN-F70.md`](PLAN-F70.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-07 · F70, bloqueio) · branch `f70-empresa-da-sessao` ·
evidências: [`f70-evidencias/`](f70-evidencias/).*

> **Estado: desfecho (b) do `/goal`.** A F69B não fechou, e a run entregou só o plano.
>
> - **O que falta da F69B:**
>   - a contração `0230` não está em nenhum dos dois bancos;
>   - o PR de documentação dela não foi mergeado;
>   - a tag `v1.79.0` não existe.
> - **O que a ordem manda neste caso:** "Não comece a Frente C. Entregue só o `PLAN-F70.md` com o censo, e ponha no topo do
>   relatório o que falta da F69B. Não feche a F69B você mesmo".
> - **O que foi feito:** nenhuma migration, nenhum código e nenhuma versão. Nenhuma escrita em banco vivo. Nenhum PR.
>
> **O que muda para quem opera a WAP:** nada. Esta run não chegou a produção.

---

# 1. O ROTEIRO DO JOHNNY: o que ficou com você

## 1.1 Primeiro: feche a F69B

Medido às 10:40–10:45 de 07/12:

| O que falta | Como está | Onde se resolve |
|---|---|---|
| A simulação e a contração `0230` nos dois bancos | ausente nos dois ledgers (o último é `observabilidade_sem_legada`, a `0229`) | Frente G da F69B, a partir do passo 9 |
| A Parte B do `saude.yml` depois da contração | não rodou para a `0230` | idem |
| O PR de documentação (`f69b-pos-deploy`, `afd1ca1e`) | no `origin`, sem PR mergeado | idem |
| A tag `v1.79.0` | não publicada (a última é `v1.78.0`) | idem, no merge do PR de documentação |
| Os 22 marcadores `⟨G⟩` do `RELATORIO-F69B.md` | ainda no texto da `main` | idem |

**O passo a passo:**

1. Volte na sessão da F69B, ou abra uma sessão nova na pasta do projeto. Peça para continuar a Frente G da F69B a partir do
   passo 9, a simulação da contração (está no "Como executar" da ordem da F70). A janela de 12 h depois do deploy de 04/12
   já passou.
2. Quando ela terminar, confira no PowerShell, na pasta do projeto:

```powershell
git fetch --tags origin
```

```powershell
git tag --list v1.79.0
```

```powershell
git log origin/main --oneline -3
```

   A tag tem de aparecer, e o último commit da `main` tem de ser o merge do PR de documentação da F69B.
3. A ordem pede que você não convide, não desative, não troque cargo e não mexa em senha durante a run. Vale também para a
   F69B: a visão conta a conta é medida antes e depois.

## 1.2 Depois: cole de novo a ordem da F70

- Cole o bloco da ordem (`docs/prompts/F70-empresa-da-sessao-ultracode.md`) numa sessão nova, com o `/goal` logo depois, como
  na primeira vez.
- A branch `f70-empresa-da-sessao` já tem a ordem, o `PLAN-F70.md` e o censo. A run seguinte faz três coisas antes de tudo:
  - traz a `main` nova para a branch, por merge e sem push forçado;
  - refaz o §1 e o §8 do PLAN com a F69B fechada;
  - grava o "antes" definitivo em `docs/f70-evidencias/antes/`.
- Isso porque a `0230` muda `membros` e `operador_filiais` em produção, e o "antes" desta run é provisório.

## 1.3 O rollback

**Não há nada a desfazer.** Nenhuma migration foi aplicada, nenhum código mudou e nenhum deploy aconteceu. A branch
`f70-empresa-da-sessao` tem só documentação (`docs/**`). Se você quiser descartar este plano, basta não usá-la. Ela não
toca a `main`.

## 1.4 A sua conferência

1. Abra o [`PLAN-F70.md`](PLAN-F70.md). Os pontos para ler com atenção:
   - **§0:** por que parou;
   - **§2.3:** os 66 usos, um a um, com o destino de cada um;
   - **§3:** o que cada rota faz com um registro de outra empresa;
   - **§2.6:** os leitores que não passam pelo recorte, inclusive o único achado crítico da revisão: o Consolidado do
     relatório lia sem empresa;
   - **§6:** as vinte decisões. Quatro mudam o que a ordem pediu e estão explicadas lá:
     - a coluna nova da `v_estoque_atual` é `filial_id`, não `empresa_id`; e a fila de pendências ganha a mesma coluna, numa
       quarta migration, a `0234`;
     - a troca de empresa faz `redirect`, em vez de "devolver a rota";
     - as views recriadas não entram em `RECRIACOES_AUTORIZADAS`, porque o mecanismo só aceita função;
     - não há versão nesta run.
   - **§12:** o resultado da revisão adversarial, com o destino de cada achado em
     [`f70-evidencias/revisao/plano.md`](f70-evidencias/revisao/plano.md).
2. Confira que a branch só tem documentação:

```powershell
git diff --stat main...origin/f70-empresa-da-sessao
```

   Têm de aparecer só arquivos em `docs/`. Não podem aparecer `supabase/`, `src/`, `scripts/`, `package.json`, `CHANGELOG.md`
   nem `.github/`.

## 1.5 As pendências que continuam suas (fases anteriores)

Sem mudança desde os relatórios da F68B e da F69, onde está o passo a passo:
- desligar o cadastro público nos dois projetos (*Authentication › Sign In / Providers › User Signups*);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel;
- as issues #103 e #84.

## 1.6 Os lembretes

- O próximo prompt é **a própria F70**, de novo, depois de a F69B fechar. Depois dela vem a **F70B**.
- O diagnóstico do #84 continua como entrega avulsa.
- O seed com duas empresas continua no backlog (16/11-4).

---

# 2. Por que esta run parou

A regra de bloqueio da ordem tem quatro condições, e basta uma. Mediram-se três:

| Condição | Medido |
|---|---|
| A `0230` não está nos dois bancos | ausente em produção (ledger com 213 linhas) e no ensaio (226) |
| O PR de documentação da F69B não foi mergeado | `origin/f69b-pos-deploy` em `afd1ca1e`, sem PR; os PRs abertos são só do dependabot |
| A tag `v1.79.0` não existe | ausente local e no `origin` |
| Trabalho da F69B sem commit na árvore | não: a árvore estava limpa |

A F69B tem sessão e relatório próprios. Fechá-la daqui seria aplicar uma migration DESTRUTIVA (a `0230`) fora da sessão
que a desenhou, a simulou e é dona do rollback dela. A ordem proíbe isso.

---

# 3. O que esta run entregou

| Arquivo | O que é |
|---|---|
| [`docs/prompts/F70-empresa-da-sessao-ultracode.md`](prompts/F70-empresa-da-sessao-ultracode.md) | a ordem, commitada (`b58b4136`) |
| [`docs/PLAN-F70.md`](PLAN-F70.md) | o plano: os 19 fatos remedidos; as tabelas-verdade da empresa no app (os 66 usos um a um, os leitores de filiais, o recorte), das rotas, das listas e dos índices, e das travas; as vinte decisões; a ordem das migrations e do rollback; o "antes" provisório; os textos propostos da ficha em três e do registry |
| [`docs/f70-evidencias/censo-07-12.md`](f70-evidencias/censo-07-12.md) | o censo dos dois bancos e do disco: só contagem, nome de esquema, plano e hash |
| [`docs/f70-evidencias/instrumentos.sql`](f70-evidencias/instrumentos.sql) | os cinco instrumentos do "antes", só leitura (catálogo, índices, checagens, visão conta a conta, planos), validados uma vez em cada banco |
| [`docs/f70-evidencias/revisao/plano.md`](f70-evidencias/revisao/plano.md) | a revisão adversarial do plano: os 45 achados, o veredito do cético e onde cada um ficou no PLAN (§7) |
| `docs/DECISOES.md` | a ata do bloqueio |
| `docs/README.md`, `docs/prompts/README.md` | os índices |

---

# 4. O que esta run não fez, e por quê

- **A versão `1.80.0`.** O `/goal` lista `package.json` em `1.80.0` como condição comum aos desfechos. Mas a regra 8 do
  `CLAUDE.md` amarra toda versão a uma entrada no `CHANGELOG.md`, a uma entrada no registry e a uma tag anotada, e uma run
  bloqueada não entrega nada ao operador. Publicar `1.80.0` teria duas saídas, as duas ruins:
  - entrar no `/versoes` sem a fase, o que mente para quem lê;
  - reprovar `registry.test.ts`/`cobertura-changelog.test.ts`.

  A regra de bloqueio também diz "só o `PLAN-F70.md`". Por isso não houve bump. O texto proposto do registry está no PLAN
  §10, para a run que executar a fase.
- **A ficha F70 reescrita em três no `PLANO-MULTIEMPRESA.md`.** Também está no prefixo do `/goal`, mas a regra de bloqueio
  limita a entrega ao PLAN. O texto das três fichas (F70, F70B, F70C) e das notas está no PLAN §10. Ele entra no primeiro
  commit de documentação da run seguinte.
- **As Frentes B a G.** Ficaram de fora as travas vermelhas, as migrations, o app, os roteiros, os documentos e o
  fechamento, pela regra de bloqueio.
- **O tempo por rota, o conferidor e o smoke.** Os três pedem as credenciais do `.env.local`, que esta run não abre. A régua
  do tempo por rota está escrita no PLAN §8.6, antes de qualquer medição.
- **O PR.** Não há código para o CI rodar, e cada push de código custa cota. A branch vai ao `origin` só com documentação e
  sem PR. O PR da fase nasce na run de execução, como rascunho.

---

# 5. Os números medidos lado a lado com a ficha

A tabela completa está no PLAN §1. As divergências:

1. **A F69B não fechou** (fato 1). É o bloqueio.
2. **O literal da WAP** está em `legada-permanente.ts`, não em `porta-rotas.ts` (fato 6). Este tem o SLUG `'wap'`, não o uuid.
3. **`recorteDe()` tem 14 chamadas reais**, não 18 (fato 8): 13 na área logada e 1 na porta.
4. **Há um segundo `ESCOPO_UNICO = 'wap'`**, em `src/lib/escopo/chave.ts` (fato 11). Ele é a chave dos rascunhos no
   navegador: com duas empresas, o rascunho de uma apareceria na outra. Entrou no desenho.
5. **`v_estoque_atual` com `empresa_id` faria a 7c de `empresa_no_acervo.sql` reprovar** (fato 12). A coluna nova é
   `filial_id` (decisão 11).
6. **`getDiagnostico` conta 8 tabelas** (fato 13). As leituras da Zona destrutiva e o backup do reset "tudo" também
   misturariam empresas. Entraram no desenho.
7. **Os volumes andaram**: 4.063 movimentações e 1.634 ativos (fato 14).
8. **O documento de regras de acesso** vai até o R-ACC-188, não o 183 (fato 18).
9. **`RPCS_POR_EMPRESA` tem 22 entradas, não 21.** A 22ª é `papel_na_empresa`, que a F70 deixa sem chamada. O censo
   contou 21, e a revisão achou a diferença (PLAN §5).

Três pontos em que o plano revisado diverge do texto da ordem, cada um com o motivo no PLAN e na ata:
- **Quatro migrations, não três.** A `0234` dá `filial_id` à fila de pendências. Sem ela, um slug de filial repetido em duas
  empresas misturaria a fila. A ordem diz "`0231`+", e não fixa o número.
- **A troca faz `redirect`.** A Frente D diz que a action "devolve a rota". O redirect cabe na margem que a decisão 7 da
  ordem deixa para o refresh, e evita um quadro da página velha com a empresa nova.
- **As views recriadas não entram em `RECRIACOES_AUTORIZADAS`.** A Frente C pede exceção nominal "para cada função ou view
  recriada", mas o mecanismo só aceita função: uma entrada com nome de view derruba a trava. As migrations entram na lista
  de cobertura `DA_F38`.

---

# 6. As decisões

As vinte decisões da fase estão no PLAN §6. Esta run toma só as decisões do bloqueio, que estão na ata de `DECISOES.md`
(2026-12-07 · F70, bloqueio). A ata das vinte vai na run de execução: escrita agora, ela registraria intenção como se fosse
fato, como a ata do bloqueio da F69B já decidiu.

---

# 7. A revisão adversarial do plano

**Como foi feita.** Três lentes leram o PLAN do commit `8359b401` contra o código do mesmo SHA: a empresa no app; o recorte e
as rotas; o banco e as travas. Um cético tentou refutar cada achado crítico ou alto. Foram 20 agentes, entre 11:14 e 11:37, e
nenhum tocou banco.

**O resultado.** 45 achados: 1 crítico, 16 altos, 16 médios e 12 baixos. O cético viu os 17 críticos e altos e não refutou
nenhum. Ele manteve o crítico e 8 altos, e rebaixou 8 altos para médio. **Os 45 estão aplicados no PLAN.** O destino de cada um
está em [`f70-evidencias/revisao/plano.md`](f70-evidencias/revisao/plano.md), e o resumo no PLAN §12.

**O que mudou no desenho:**
- **O crítico: o Consolidado do relatório lia sem empresa.** Com o relatório da empresa inteira, a fonte do relatório não
  filtrava. Um relatório gerado em A levaria dado de B e ficaria aberto a quem é só de A. Agora cada leitura da fonte tem
  destino (PLAN §2.6), com duas provas: o número do Consolidado de A não conta ativo de B, e o relatório gravado não tem
  linha de B.
- **O recorte da empresa** (decisão 6). A tela continua mostrando "todas", e a consulta ganha a condição da empresa. O recorte
  por lista de filiais, como estava, mudaria a tela da WAP e somaria filiais de mesmo nome em empresas diferentes.
- **Os leitores diretos** (PLAN §2.6): os catálogos, a busca, as sugestões, o painel e o relatório gerado aberto. Uma trava nova
  conta essas leituras, e a lista do PLAN deixa de ser a autoridade.
- **A `0234`.** A fila de pendências ganha `filial_id`. Os conflitos filtram pela coluna de empresa que a view já tem.
- **O formulário e a troca.** A empresa da tela viaja com o formulário, e um envio de uma aba velha é recusado (decisão 5). A
  troca tem dois modos e só grava o cookie depois de o banco confirmar (decisão 7). O título da ficha do ativo não leva o
  patrimônio de um registro de outra empresa (PLAN §3).
- **No banco:**
  - o `security_invoker` repetido em cada `create or replace view`;
  - os grants do rollback, que só entram onde o banco os concede por padrão;
  - o método da medição dos planos;
  - os roteiros de rollback reaplicando até a `0234`.

**O que a revisão não prova:** nada foi executado, e nenhum banco foi lido. Ela é uma leitura cruzada do plano com o código.

---

# 8. Os 23 critérios, autoverificados

| # | Critério | Estado nesta run |
|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e `verificar:actions` verdes; CI verde | lint, test, typecheck e build rodados sobre a branch só de documentação (§9). CI: não rodou (sem PR) |
| 2 | o PLAN com os 19 fatos, a F69B fechada, as tabelas-verdade, as vinte decisões, a ordem das migrations | **cumprido, menos "a F69B fechada"**: o PLAN confirma que ela NÃO fechou, e é por isso que a run parou. O PLAN é anterior a qualquer commit de `supabase/`, `src/` ou `scripts/` |
| 3 | o "antes" nos dois bancos | **parcial e provisório**: catálogo, checagens, visão conta a conta, planos e advisors medidos; tempo por rota não medido (credenciais). Refeito depois da `0230` |
| 4–17 | migrations, contexto, cookie, empresa da sessão, sem mistura, seletor, aviso, índices, view, nada muda para a WAP, advisors, rollback, injetor, `database.ts` | **não se aplica**: Frentes B a G bloqueadas. O desenho de cada um está no PLAN |
| 18 | os documentos | **não se aplica** (a ficha em três, a regra de acesso, o ADR, a ARQUITETURA, o RUNBOOK e os aninhados vão na execução). Os índices e a ata desta run estão feitos |
| 19 | nenhuma dependência; intocados os workflows, a raiz, a porta, as identidades, as policies; nenhuma linha de base subiu | **cumprido**: a run tocou só `docs/` |
| 20 | `1.80.0`, CHANGELOG, registry, tag | **não se aplica**, pela regra 8 e pela regra de bloqueio (§4) |
| 21 | as sabotagens A a J | **não se aplica** (não há trava nova) |
| 22 | nenhum dado real; da produção só números, esquema, planos e hashes; ninguém abriu o `.env.local` | **cumprido**. A varredura atrás de uuid, e-mail, patrimônio e "MATRIZ" deu zero nos arquivos novos (o PLAN, o censo, os instrumentos, a revisão, este relatório) e nas 82 linhas novas da ata. O varredor do repositório (`varrer-evidencias.mts`) pede o `.env.local` e não rodou |
| 23 | o relatório no padrão, com o roteiro no topo, a tabela de tempo, o estado de repouso e o "não prova" | **cumprido** (este arquivo) |

---

# 9. A verificação desta run

Rodada sobre a branch, que só tem documentação. As duas suítes deram o mesmo número.

| Comando | Quando | Resultado |
|---|---|---|
| `npm run lint` | 11:17–11:22 | saída 0 |
| `npx tsc --noEmit` | 11:17–11:22 | saída 0 |
| `npm run test` (1ª, com o PLAN do `8359b401`) | 11:17–11:22 | saída 0: 298 arquivos, 9.509 testes, 200,92 s |
| `npm run build` | 11:17–11:22 | saída 0 |
| `npm run test` (2ª, com o PLAN revisado, a ata e o relatório) | 11:51:49–11:54:34 | saída 0: 298 arquivos, 9.509 testes, 162,78 s |

**O que muda entre a segunda suíte e o commit:** só o texto desta seção e o da tabela de tempo. `lint`, `tsc` e `build` não
leem `docs/` e não foram repetidos.

**A varredura dos dados.** uuid, e-mail, patrimônio e "MATRIZ" deram zero nos arquivos novos e nas linhas novas da ata. O
varredor do repositório (`varrer-evidencias.mts`) pede o `.env.local` e não rodou.

**A conferência do escopo.** `git status` antes do commit mostra só `docs/`.

---

# 10. A tabela de tempo

| Passo | Início | Fim |
|---|---|---|
| Ordem colada; branch `f70-empresa-da-sessao` a partir da `main` (`0d1bf942`) | 10:42:47 | 10:42:48 (commit da ordem, `b58b4136`) |
| O estado da F69B (ledgers, tag, PRs, árvore) | 10:40 | 10:45 |
| O censo do disco (8 frentes de leitura + 4 verificações, em paralelo) | 10:45 | 11:10 |
| Os instrumentos nos dois bancos (catálogo, checagens, conta a conta, planos, índices) | 10:57 | 10:58 |
| Os advisors (segurança e performance, os dois bancos) | 11:06 | 11:06 |
| O `PLAN-F70.md` e a evidência do censo (commit `8359b401`) | 11:05 | 11:13 |
| A verificação sobre a branch (lint, typecheck, suíte, build), em paralelo à revisão | 11:17:02 | 11:22:53 |
| A revisão adversarial do plano (3 lentes + cético, 20 agentes) | 11:14:31 | 11:37:02 |
| Os 45 achados aplicados ao PLAN; as conferências no código; `revisao/plano.md` | 11:37 | 11:51 |
| O relatório, a ata, os índices, a segunda suíte, o commit e o push | 11:15 | 11:56 |

A suíte completa (`npm run test`) rodou 2 vezes: antes da revisão, e depois de aplicar os achados aos documentos. O CI rodou
0 vez (nenhum PR).

---

# 11. O estado de repouso

Se o projeto parar aqui por dois meses:
- **produção** fica exatamente como a F69B a deixou;
- **a branch `f70-empresa-da-sessao`** fica no `origin` só com documentação, sem PR, e não roda CI nem agenda nada;
- **o "antes" desta run** envelhece. A run seguinte o refaz de qualquer jeito.
- **Uma ressalva** é da F69B, não desta run: a sonda de deriva não abre alarme por esta branch, porque não há migration nova
  no repositório. A `0230`, porém, está na `main` desde 04/12 sem apply, e é ela que a Parte B acusa até a F69B fechar.

---

# 12. O que este relatório NÃO prova

- **Que o desenho funciona.** Nenhuma linha dele foi implementada. O plano foi revisado contra o código (§7), não executado.
- **Que uma segunda empresa real funciona.** Nada foi provado com fixture nesta run: nem no CI, nem na mesa, nem no ensaio.
- **Que o Johnny usou o seletor.** O seletor não existe.
- **Que os índices servem.** Os planos de hoje mostram o problema (Sort em ativos, lançamentos, eventos e import), não a
  solução.
- **O "antes" definitivo.** O desta run precede a `0230`, que muda as identidades.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas: `backup_orfao` 12, `arquivo_termo_orfao` 3,
  `conflito_entre_filiais` 56 e `detentor_em_estado_sem_dono` 1, as outras 0.

---

# 13. Pendências e backlog nomeado

- **A própria F70**, depois da F69B: as Frentes A (refazer) a G.
- **F70B**:
  - a marca por empresa, o título, o crédito, a cor e o contraste;
  - a máscara de patrimônio;
  - a UI da trava de termo;
  - a decisão filial × unidade.
- **F70C**:
  - os domínios e o convite;
  - a leitura de `empresa_dominios`;
  - "Tirar da empresa";
  - as contas da plataforma;
  - o "suporte do sistema" no histórico;
  - a corrida do ban.
- **F71:** as frases da spec e do `CLAUDE.md` da raiz que a F70 deixará velhas.
- **F72:** o piso.
- **F73:** o piloto, com a régua de custo do contexto com muitas empresas.
- **Entregas avulsas e seed:** o diagnóstico do #84 (avulsa); o seed com duas empresas (16/11-4).
- **Backlog** das fases anteriores, sem mudança:
  - derrubar `profiles.papel`/`ativo`;
  - o write-skew da trava do último admin;
  - apagar admin inativo;
  - o DML do `service_role` em `plataforma_admins`;
  - o código morto do `'dev'` nas RPCs de conta;
  - `listUsers` em `scripts/seed.ts` e `scripts/import/guard.ts`;
  - os caminhos sem `.max()` e os pares de tetos da F66B;
  - `movimentacoes.itens_faltantes`;
  - o `savepoint` por linha na RPC do import;
  - a paginação keyset;
  - o WARN `multiple_permissive_policies` de `pendencias_item`;
  - a retenção dos backups antigos;
  - a fila da montagem pela porta.
