# Relatório F68B — o relatório ao vivo pela porta (a mesma montagem, sem nome de pessoa)

**v1.77.0 no ar** — as migrations `0213`–`0216` (a expansão) aplicadas no ENSAIO e em PRODUÇÃO em 30/11/2026 com a
exatidão migration a migration (o `md5` de cada `prosrc` e de cada comentário = o do arquivo) e a paridade do catálogo
fechada (`d09e12f6…`); a `0217` (a contração) nos dois depois do deploy, com a janela remedida (`9500b2f5…` nos dois); a
equivalência de ponta a ponta **28/28 no ensaio e em produção**; o HTML do app no ar sem UUID nem pessoa; o app novo
pelo merge do [PR #105](https://github.com/vmatusita/ti-wap-inventory-control/pull/105) (merge `3a0ef750`, deploy às 16:40
de 30/11) · SHA de código congelado **`4e3b4ce1`** · plano [`PLAN-F68B.md`](PLAN-F68B.md) · ata `DECISOES.md`
(2026-11-30 · F68B) · evidência em [`f68b-evidencias/`](f68b-evidencias/) · tag `v1.77.0` no merge do PR de documentação.

> A décima fase da virada multiempresa e a segunda da porta pública. A F68 tirou o service role do visualizador por senha e
> deixou o relatório AO VIVO de fora (as ~25 leituras não cabiam sem medição nos 3 s do `anon`). A F68B o devolve: a página
> `/r/<slug>/relatorios/<filial>` monta o relatório pela MESMA função do operador (`getSnapshotRelatorioV2`), que passou a
> receber uma FONTE DE LEITURA — a do operador são as consultas de sempre, com a sessão de quem está logado; a da porta são
> 25 pedidos de leitura fechados de `relatorio_publico_dados`, com a empresa da SESSÃO, a diagonal por linha e sem coluna
> de pessoa. O snapshot é projetado pela lista branca antes de chegar ao navegador. E a porta antiga contrai: o contador
> de tentativas por IP sai do banco, o cookie assinado e o segredo dele saem do app.
>
> Para quem entra com a sua conta, nada muda: a régua do snapshot do operador igual antes e depois, nos dois bancos.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.0 O que está pendente

- **Apagar `VIEW_SESSION_SECRET` da Vercel — o único passo que ficou com você.** O app não lê mais essa variável desde a
  v1.76.0, e a F68B a tirou do repositório; falta só o ambiente. A CLI da Vercel não está instalada nesta máquina (e
  instalar dependência está fora da ordem), e o conector da Vercel devolveria os valores (cifrados) junto com os nomes —
  por isso o agente não tocou na Vercel. Na pasta do projeto, com a CLI logada:

  ```powershell
  vercel env ls
  ```

  e, para cada ambiente em que `VIEW_SESSION_SECRET` aparecer:

  ```powershell
  vercel env rm VIEW_SESSION_SECRET production
  ```

  ```powershell
  vercel env rm VIEW_SESSION_SECRET preview
  ```

  ```powershell
  vercel env rm VIEW_SESSION_SECRET development
  ```

  Ela também pode ser apagada do seu `.env.local` (o agente não abre esse arquivo).
- **O alarme da sonda (issue #103) — pré-existente, desde a F68.** A Parte A agendada do `saude.yml` não recebe
  `SMOKE_SUPABASE_URL` e `SMOKE_SUPABASE_ANON_KEY`, e o check da porta reprova por falta delas (a F68B soma um segundo
  check do mesmo tipo). O conserto é acrescentar as duas ao `env` do job "Parte A · sonda sem sessão" (apontando para os
  secrets de produção que a Parte B já usa) — mudança de workflow, que esta ordem não permitia. Até lá, a #103 continua
  abrindo a cada 6 h; rodado à mão com as variáveis, o smoke passa inteiro.
- **A issue #84 (os 2 achados de dado da Parte B)** segue como estava — dado de produção, fora desta fase.
- **Nada mais está pendente no banco nem no app**: a expansão e a contração nos dois bancos, o merge `3a0ef750`, o deploy da
  v1.77.0, a prova com a senha de prova (revogada) e a régua do operador igual.

## 1.1 O rollback — se o ao vivo pela porta der problema

1. **Primeiro o app**: reverter o PR de código da F68B e esperar o deploy (o app de antes não chama os pedidos `ler_*`).
2. **Depois o banco**: rodar `supabase/rollback/F68B-desfaz.sql` (idempotente; recria `senha_tentativas` vazia e
   `registrar_tentativa_senha` se a contração já entrou, devolve `relatorio_publico_dados` ao corpo da `0212` e derruba as
   três auxiliares). Ensaiado no CI por `supabase/tests/f68b_rollback.sql`.
3. Nenhum dado de negócio é tocado nos dois sentidos.

---

# 2. O que mudou, por arquivo e por quê

**O banco** (`0213`–`0216` ADITIVAS, `0217` DESTRUTIVA; `db:lock` no mesmo commit de cada uma):
- `0213_porta_leituras_ativos` · `0214_porta_leituras_movimentacoes` · `0215_porta_leituras_itens` — as três auxiliares de
  leitura (`relatorio_publico_ler_*`), `security invoker`, `search_path` vazio, sem EXECUTE para ninguém; toda tabela
  filtrada por `empresa_id = <a empresa da sessão>`, inclusive as linhas pedidas por id; nenhuma coluna de pessoa; página
  `limit tam+1` → `{"linhas", "proximo"}`. A `0215` filtra o catálogo de itens nas duas `rel_*` que o percorrem inteiro (o
  achado da equivalência, §6).
- `0216_porta_publica_leituras` — `relatorio_publico_dados` recriada: os 25 pedidos na lista fechada, os argumentos
  validados antes da leitura (a recusa `argumentos`), a filial de outra empresa = a recusa da inexistente, o recorte do
  Consolidado = as filiais da empresa, a saída por `relatorio_publico_projetar` com a seção `leituras` do `k_lista`. Os 5
  pedidos da F68 byte a byte.
- `0217_contracao_tentativas_senha` — `drop function registrar_tentativa_senha`, `drop table senha_tentativas`, sem
  `if exists`/`cascade`, depois do deploy e da janela.

**O app:** a montagem em `src/lib/relatorios/montagem/` (`fonte.ts` só tipos; `snapshot`, `estoque`, `movimentacoes`,
`itens` recebendo a fonte); `queries/relatorios/fonte-operador.ts` (as consultas de sempre, movidas); `relatorios/fonte-porta.ts`
e `supabase/publico.ts` (`lerPorta`, as formas estritas por pedido); `lista-branca-porta.ts` (a seção `leituras`,
`projetarPelaLista`); a página do ao vivo da porta; `FilialTabs` com `base`; `ViewerAutoRefresh` e a memória do "Ao vivo"
na árvore pública; o ramo morto do visualizador fora de `(app)/relatorios/**`; `view-cookie.ts` fora; o proxy sem apagar o
`wap_view`; `VIEW_SESSION_SECRET` fora do `.env.example`, do `ci.yml` (linha 52) e do `README.md`.

**As travas:** a fronteira da árvore pública reescrita (a montagem sem client); a lista das leituras TS↔SQL; a trava SQL de
mesa (tabelas por auxiliar, nenhuma coluna de pessoa, invoker sem grant, `abrir` sem `exception`); V13–V18 em
`isolamento_viewer.sql`; `f68b_equivalencia.sql` (E1–E10d); `catalogo_secdef.sql` 4c/4d; `empresa_no_vocabulario.sql` 5c;
`f68b_rollback.sql` e o `F68B-desfaz.sql` antes do `F68-desfaz.sql` em todos os roteiros de rollback; oito mutações; a
trava da página projetada (sabotagem E); a contração no app (`contracao-visualizador.test.ts`).

---

# 3. Os números MEDIDOS × a ficha — e as divergências

| a ficha / a ordem | medido / feito | |
|---|---|---|
| as migrations a partir da `0213`, a versão `1.77.0` | `0213`–`0216` (a expansão) e `0217` (a contração) | igual |
| a montagem em `queries/relatorios/` | em `src/lib/relatorios/montagem/` | **divergência 1** (decisão 1: em `queries/` a fronteira exigiria ~10 exceções nominais — o explorador mediu 11 ofensores) |
| as auxiliares `security definer` | `security INVOKER`, sem EXECUTE para ninguém | **divergência 2** (decisão 3: um EXECUTE dado por engano a `anon` não abre nada; a definer abriria a empresa que o chamador escolhesse) |
| a empresa como parâmetro de `getSnapshotRelatorioV2` | sai da assinatura; vai para a fonte do operador | decisão 1 |
| "~25 leituras" | 25 pedidos `ler_*` (22 por três auxiliares, 3 em `dados` direto) | §2 do plano |
| as `rel_*_filiais` lidas pela porta como pelo operador | as duas de itens percorriam o catálogo INTEIRO — sem RLS na porta, a sessão de A via os itens de B | **o achado** (antes de qualquer apply; corrigido na própria `0215`, V18 e E6/E9 o provam) |
| o teto de 3 s | no banco: máx 402,5 ms (produção); por pedido em série: máx 364 ms (produção), 1.173 ms na montagem (ensaio); a página no ar: máx 1,46 s | §5 — a fila da montagem rodada de longe passa de 2,5 s no HTTP: **divergência 3**, declarada |
| as 7 linhas de `senha_tentativas` para `backups_migration` | não vão (IP sem finalidade; contadores de janela vencida) | decisão 12, ata |
| `VIEW_SESSION_SECRET` fora da Vercel | a CLI não está instalada; o comando no §1.0 | decisão 13 |
| o "antes" com a régua do operador | `09429438…` (ensaio) e `16c6bedd…` (produção), iguais pelo código da branch; em produção o dado da semana S andou à tarde (`f513e685…`) — a `main` e a branch dão o MESMO md5 no mesmo minuto | §0 do plano; `C-regua/main-agora-producao.json` |

---

# 4. As decisões

As do Johnny (30/11-1 uma montagem; 30/11-2 a senha de prova) e as vinte da fase estão na ata (`DECISOES.md`, 2026-11-30 ·
F68B) e no §6 do [plano](PLAN-F68B.md).

---

# 5. Os tempos — o pior caso de cada leitura como `anon` (decisão 6)

A régua, escrita antes de medir (decisão 6): o pior caso de CADA pedido, n ≥ 10, como `anon` pelo HTTP (PostgREST, a
chave `anon`, a sessão da senha de fixture no ensaio e a de prova em produção), no Consolidado e na maior filial, com
"Tudo" e com a faixa inteira (1900 → 2999), página de 1.000 — **abaixo de 2,5 s**. O máximo, em ms:

| pedido | ensaio — na montagem | produção — em série | produção — na montagem, da máquina do agente |
|---|---|---|---|
| `ler_filiais` | 1.173 | 85 | 4.996 ⚠ |
| `ler_estado_atual` | 1.161 | 276 | 4.891 ⚠ |
| `ler_estado_asof` | 1.147 | 261 | 4.922 ⚠ |
| `ler_estornos` | 907 | 46 | 3.925 ⚠ |
| `ler_lanc_estornados` | 686 | 59 | 2.509 ⚠ |
| `ler_lancamentos` | 663 | 266 | 2.423 |
| `ler_resumo` | 611 | 84 | 2.001 |
| `ler_tabela` | 581 | 364 | 1.891 |
| `ler_minimos_itens` | 425 | 47 | 1.019 |
| `ler_obs_itens` | 403 | 113 | 967 |
| `ler_frescor_itens` | 376 | 37 | 832 |
| `ler_mov_itens` | 351 | 154 | 766 |
| `ler_saldo_itens` | 326 | 76 | 727 |
| `ler_por_motivo` | 299 | 51 | 638 |
| `ler_chamados` | 278 | 65 | 184 |
| `ler_serie_mensal` | 235 | 72 | 601 |
| `ler_tabela_total` | 207 (à parte) | 109 | — (não chamado) |
| `ler_ativos` | 197 | 56 | 77 |
| `ler_retornos_manutencao` | 193 | 48 | 219 |
| `ler_tipos_item` | 134 | 86 | 257 |
| `ler_anotacoes` | 103 | 52 | 372 |
| `ler_serie_curta` | 96 (à parte) | 84 | — (não chamado) |
| `ler_envios_manutencao` | 77 | 56 | 296 |
| `ler_filial` | 66 | 66 | 56 |
| `ler_devolucoes_fornecedor` | 64 | 60 | 187 |

**Como ler a produção — três medições, uma conclusão.** (1) EM SÉRIE (uma chamada por vez, n = 10 × Consolidado e a
maior filial, "Tudo", todas as páginas, os lotes com 100 ids reais): o pior caso de TODOS os 25 pedidos é 364 ms — a régua
de 2,5 s cumprida com folga. (2) NA MONTAGEM, rodada da máquina do agente: 5 pedidos (⚠) passaram de 2,5 s no HTTP, máx
5,0 s — inclusive `ler_filiais`, uma consulta trivial (p50 107 ms): é a FILA da própria montagem, que dispara dezenas de
pedidos ao mesmo tempo, de longe; não é execução. No banco, as 2.633 chamadas da porta como `anon` (`pg_stat_statements`)
levaram em média 44,1 ms e no MÁXIMO 402,5 ms — o teto de 3 s do `anon` (o `statement_timeout`, que conta a execução)
nunca foi tocado, e nenhuma chamada falhou. (3) A PÁGINA no app no ar (a Vercel perto do banco; o que quem entra por senha
espera): o Consolidado p50 902 ms, máx 1.458 ms; uma filial p50 432 ms, máx 440 ms (n = 5). **Nenhuma ação da decisão 6
foi necessária** (nem dividir pedido, nem `statement_timeout` na função). A fila de (2) fica registrada no backlog (§18).

`ler_serie_curta` e `ler_tabela_total` foram medidos à parte no ensaio (n = 10, "Tudo", Consolidado): a montagem medida não os chama
(a série curta é de período curto; o total, só quando a tabela trunca). A cauda do as-of (fato 15) por `EXPLAIN (ANALYZE,
BUFFERS)` no ensaio: a reconstrução leva 8–20 ms; o tempo do pedido é a página de 1.000 linhas projetada e serializada.
"Período maior não lê linha a mais": as linhas de cada pedido de dados com "Tudo" = com a faixa inteira.

---

# 6. Os roteiros e a equivalência

Os roteiros da fase no CI do SHA congelado (run 46491009674, [`C-ci/ci-4e3b4ce1.txt`](f68b-evidencias/C-ci/ci-4e3b4ce1.txt)):
`isolamento_viewer.sql` **28 / 0** (V1–V12 da F68 e V13–V18), `f68b_equivalencia.sql` **15 / 0** (E1–E10e: os 25 pedidos,
como `anon`, = a consulta do operador escrita em SQL, como membro de A sob RLS, na mesma ordem e na mesma página, no
Consolidado e nas duas filiais de A, com uma filial desativada e o mesmo código de motivo nas duas empresas),
`f68b_rollback.sql` **9 / 0**, `catalogo_secdef.sql` (4c/4d), `empresa_no_vocabulario.sql` (5c), `integridade_tenant.sql`
(a constante L4 `18b536e3…` confirmada), os rollbacks F62–F68 com a F68B por cima — todos verdes; o injetor **205/205**.

**A equivalência, as três camadas:** por construção (a mesma montagem — a fronteira o prova); leitura a leitura no CI (o
`f68b_equivalencia.sql`, que achou o catálogo de itens de outra empresa antes de qualquer apply); de ponta a ponta, o md5
do snapshot da porta = o do operador projetado pela mesma lista: **28/28 no ensaio e 28/28 em produção** (as 21
combinações e o período padrão do ao vivo).

---

# 7. O apply

## 7.1 O ensaio (`sgmvldiizsrjbxzzpmhh`) — [`G-apply/1-ensaio-apply.txt`](f68b-evidencias/G-apply/1-ensaio-apply.txt), [`2-ensaio-prova.txt`](f68b-evidencias/G-apply/2-ensaio-prova.txt)

As quatro da expansão uma a uma pelo `apply_migration`, com o texto exato do SHA congelado `4e3b4ce1` (CI verde); depois de
cada uma, o `md5` do `prosrc` e do comentário = o calculado do arquivo, o desenho (INVOKER/DEFINER, `search_path`, quem
executa). As 121 funções fora da fase byte a byte (`94ec6084…`), as policies iguais (`cee318f5…`), `anon` só nas duas
portas, os advisors iguais ao "antes", as 13 checagens iguais, o conferidor com 0 recusadas. A prova viva com uma senha
de FIXTURE (criada pela função de gestão com as claims da conta admin ativa do ensaio, revogada no fim, a trilha com os
dois eventos): **equivalência de ponta a ponta 28/28** (as 21 combinações e o período padrão do ao vivo) e o **pior caso de
cada um dos 25 pedidos abaixo de 1,2 s** pelo HTTP como `anon` (n = 10; a régua é 2,5 s) — a tabela no §5.

## 7.2 Produção (`pbtjcalbmepmrqzprusb`) — [`G-apply/4-producao-apply.txt`](f68b-evidencias/G-apply/4-producao-apply.txt)

A mesma exatidão, migration a migration (19:20–19:23 UTC), a menos de 24 h do commit de cada uma. **A paridade do
catálogo fecha**: o TSV de todas as funções é `d09e12f6…` nos dois bancos. As 121 de fora, as policies, `anon`, os
advisors e as 13 checagens iguais ao "antes"; as 5 senhas e o contador antigo intocados. Com o app de antes no ar
(v1.76.0): o smoke pela branch **115 OK · 1 aviso · 0 falha** (o pedido de leitura com token inventado recusado como
"sessao", sem escrita), o conferidor **272 pontos · 114.445 linhas · 0 recusadas · 0 reprovados**. Nenhum `abrir` em
produção até a prova com a senha de prova.

## 7.3 O merge, o deploy e a prova com a senha de prova — [`G-apply/6-producao-prova.txt`](f68b-evidencias/G-apply/6-producao-prova.txt)

O [PR #105](https://github.com/vmatusita/ti-wap-inventory-control/pull/105) saiu do rascunho com o CI verde no head e foi
mesclado (merge `3a0ef750`, 16:37 -03); o deploy confirmado pela sonda (`/api/saude`: ok · **1.77.0** · commit `3a0ef75` ·
banco ok). Depois do deploy: o smoke **115 OK · 1 aviso · 0 falha**; a régua do operador **igual** nas 21 combinações
(`f513e685…`).

A **senha de prova** (decisão 30/11-2): criada pela função de gestão com as claims de uma das contas dev do Johnny, rótulo
`prova F68B (agente)`, a trilha como a tela grava; o valor (28 caracteres aleatórios) só nas chamadas da prova. Com ela,
em produção: **a equivalência de ponta a ponta 28/28**; **o HTML do app no ar sem nenhum UUID e sem chave de pessoa com
valor** (o Consolidado e uma filial, HTTP 200); os tempos do §5; e a página medida pelo navegador da máquina do agente.
No fim: as três sessões ENCERRADAS, a senha REVOGADA (trilha `senha_revogada`), as senhas por formato = as do "antes"
(5 scrypt ativas) mais a de prova revogada (1 bcrypt, 0 ativa). O valor não está em arquivo, commit nem evidência
(conferido por busca no repositório e no histórico).

## 7.4 A contração — [`G-apply/8-contracao.txt`](f68b-evidencias/G-apply/8-contracao.txt)

A janela remedida logo antes do apply em cada banco: produção, `registrar_tentativa_senha` pelo `service_role` = **16** às
16:50 — o mesmo T0 de 19/11 (nenhuma chamada desde o deploy da v1.76.0); ensaio, nenhuma. A `0217` no ensaio (16:50) e
em produção (16:51): as duas peças fora dos dois bancos; funções 126 → 125, definer 75 → 74, relações 40 → 39; **a
paridade fecha de novo** (`9500b2f5…` nos dois); as 121 de fora, as 62 policies e o `anon` intocados; o INFO
`rls_enabled_no_policy` 8 → 7; as 13 checagens iguais; o smoke **115 OK · 0 falha**. As 7 linhas do contador antigo não
foram para `backups_migration` (decisão 12).

## 7.5 A Parte B do `saude.yml`

A execução manual depois da contração (`gh workflow run saude.yml -f alvo=producao -f partes=b`, run 46500395803):
**VERMELHA pelos mesmos 2 achados de dado da issue #84** (`backup_orfao` 10 → 12, `detentor_em_estado_sem_dono` 0 → 1 —
os números travados no "antes"; releitura 2 → 2), e **a deriva de migrations 0 pendente — a mais nova no ledger é a
`0217`**. É o mesmo vermelho das agendadas desde 19/10 (a #84 é dado de produção: fora desta fase, nada consertado).

A Parte A AGENDADA (a sonda sem sessão, de 6 em 6 h) também está vermelha, por outro motivo e desde a F68 (a issue #103,
aberta em 19/11): o job dela não recebe `SMOKE_SUPABASE_URL`/`SMOKE_SUPABASE_ANON_KEY`, e o check da porta (a recusa do
token inventado, F68) reprova por falta das variáveis — "a recusa da porta não foi conferida". A F68B soma o segundo check
do mesmo tipo (o pedido de leitura). O conserto é dar as duas variáveis ao job da Parte A (os secrets de produção já existem
para a Parte B) — uma mudança de workflow, fora desta ordem: está no roteiro do Johnny (§1.0). Rodado à mão, com as
variáveis, o smoke passa inteiro (115 OK · 0 falha, §7.3/§7.4).

---

# 11. As sabotagens (A–J), com a saída real

| | o que se sabota | quem acusa | evidência |
|---|---|---|---|
| A | uma auxiliar sem o filtro de empresa sobre os ids recebidos | `isolamento_viewer.sql` V14 | `E-mutacoes/f68b-auxiliar-sem-o-filtro-de-empresa.txt` |
| B | uma coluna de pessoa: no SELECT da auxiliar; na lista do TS; na lista do SQL; e no banco | a trava SQL de mesa; a TS↔SQL (as duas pontas); V16 no banco | `F-sabotagens/B1…`, `B2…`, `B3…`; `E-mutacoes/f68b-auxiliar-com-coluna-de-pessoa.txt` |
| C | grant a `anon` numa auxiliar | `catalogo_secdef.sql` 4c (pelo nome) | `E-mutacoes/f68b-auxiliar-executavel-por-anon.txt` |
| D | a conferência da filial tirada de `dados` | V13 (por id e por slug) | `E-mutacoes/f68b-dados-sem-conferir-a-filial.txt` |
| E | a página renderizando o snapshot montado, sem a projeção | `confinamento-viewer.test.ts` | `F-sabotagens/E-pagina-sem-projecao.txt` |
| F | o client de sessão importado pela montagem; a porta alcançando a fonte do operador | `fronteira-viewer.test.ts` (3 casos cada) | `F-sabotagens/F1…`, `F2…` |
| G | uma leitura da porta em outra ordem que a do operador | `f68b_equivalencia.sql` E4 (+E9) | `E-mutacoes/f68b-leitura-com-a-ordem-trocada.txt` |
| H | a senha revogada aceita só nos pedidos de leitura | V15 (a V6a, do pedido `sessao`, fica verde) | `E-mutacoes/f68b-senha-revogada-aceita-nas-leituras.txt` |
| I | um bloco `exception` em `relatorio_publico_abrir` | a trava de mesa sobre o corpo vigente | `F-sabotagens/I-exception-engolido-em-abrir.txt` |
| J | o rollback: as peças da `0025` recriadas com um grant a mais; o `F68-desfaz.sql` rodado sozinho com a F68B de pé | `f68b_rollback.sql` rb7 (o rb1 não a via); a guarda do `F68-desfaz.sql` (`55000`) — e no CI rb0–rb8 verdes e os rollbacks F62–F68 com a F68B por cima | `F-sabotagens/J-*.txt`; `C-ci/ci-4e3b4ce1.txt` |

Mais: a validação do período tirada (V17, `E-mutacoes/f68b-dados-sem-validar-o-periodo.txt`), a contração desfeita (5c,
`E-mutacoes/f68b-contracao-desfeita.txt`) e o achado do catálogo de itens (V18 2 de 10, E6/E9 — `D-equivalencia/`).

---

# 12. A revisão adversarial

Uma rodada, em contexto limpo: cinco revisores opus, um por dimensão (a fronteira e a montagem; o SQL da porta; a página,
o RSC e a rota; as provas e as travas; a contração, o escopo e os dados), lendo o código PELO SHA `1a279c17` (nunca pela
árvore de trabalho) contra o plano e os 26 critérios; um cético opus para os críticos e altos. **Nenhum crítico.** Os
números: 2 altos, 10 médios, 15 baixos (alguns repetidos entre revisores). O cético manteve os dois altos (rebaixou um a
médio). Tudo o que procedia foi corrigido no commit `4b190965`, com prova na mesa — a lista completa, e o que ficou
declarado sem mudança, está na ata (`DECISOES.md`, 2026-11-30 · F68B, itens (e)–(g)).

As asserções que MUDARAM DE SENTIDO nesta fase (declaradas, como a ordem pede): a fronteira da árvore pública (a montagem
e a fonte da porta passam a ser EXIGIDAS no fecho; três exceções nominais de `queries/**`; a lista única de tabelas virou
uma por função; a contagem exata das chamadas de `publico.ts`); a lista branca (os ids internos saem nas leituras, por
`IDS_DAS_LEITURAS`); o confinamento (4 componentes do ao vivo entram na superfície da porta; a conferência do
`<CorpoRelatorio>` vale para toda página de `/r` que o renderize); a ajuda (o "?" das telas de relatório sem guarda,
porque `(app)` é só do operador); o catálogo de formas (a garantia 2 conferida no ramo SQL do pedido, para `publico.ts`);
5a/5b de `empresa_no_vocabulario.sql` (o universo sem o contador antigo); `k_infra`/`k_sem_select`/`k_secdef` sem as
peças contraídas; a constante L4 (`18b536e3…`, 46); o `diff-tipos` (39 relações, 113 funções); os roteiros de rollback
F62–F68 (o `F68B-desfaz.sql` primeiro); o teto do injetor (197 → 205); a contração do app sem exceção.

---

# 13. O CI

| push | head | `verificar` | `banco-sem-docker` | |
|---|---|---|---|---|
| 1 | `ccb0958f` (as travas, vermelhas) | ✗ | ✗ | de propósito: a fronteira, a lista das leituras, a contração, 4c, 5c, V13… (Frente B) |
| 2 | `015ecde2` (o código + o congelamento em `4b190965`) | ✓ | ✗ | **204/205**: `f68-gestao-sem-guarda-da-empresa` ABORTOU o `isolamento_viewer.sql` (a criação da senha da V15 lançava sob a mutação) — corrigido |
| 3 | `4e3b4ce1` (**o SHA congelado**) | ✓ | ✓ | 286 arquivos · 9.202 casos; 69 roteiros · 1.432 asserções; injetor **205/205**; `db:types:diff` verde; L4 `18b536e3…` |
| 4 | `b5f12ff6` (só documentos: o apply e o relatório parcial) | ✓ | ✓ | o head mesclado |

---

# 14. A contagem final

| | antes (v1.76.0) | depois (v1.77.0) |
|---|---|---|
| testes (Vitest) | 282 arquivos · 9.115 casos | **286 · 9.202** |
| roteiros do CI · asserções | 67 · 1.398 | **69 · 1.432** |
| mutações (teto) · quarentena | 197 · 2 | **205** (+8) · 2 (inalterada) |
| funções de `public` · definer · executáveis por `anon` | 123 · 75 · 2 | **125 · 74 · 2** (+3 auxiliares INVOKER, −1 contador antigo) |
| as 121 funções fora da fase | `94ec6084…` | **`94ec6084…`** (byte a byte, nos dois bancos) |
| o TSV de todas as funções | `0d347254…` (os dois) | **`9500b2f5…`** (os dois — a paridade) |
| policies (md5) | 62 · `cee318f5…` | **62 · `cee318f5…`** |
| relações de `public` | 40 | **39** (`senha_tentativas` saiu) |
| advisors de segurança (INFO / WARN auth / WARN anon / WARN senha vazada / ERROR) | 8 / 42 / 2 / 1 / 0 | **7 / 42 / 2 / 1 / 0** (o INFO perde `senha_tentativas`) |
| `senhas_acesso` em produção (por formato) | 5 scrypt ativas · 0 bcrypt | **5 scrypt ativas · 1 bcrypt revogada** (a de prova) |
| a régua do operador (produção) | `16c6bedd…` (13:20) | **`f513e685…`** antes e depois do deploy — o dado da semana 23–27/11 andou à tarde; a `main` dá o mesmo md5 no mesmo minuto |
| a régua do operador (ensaio) | `09429438…` | **`09429438…`** |
| a equivalência de ponta a ponta (porta = operador) | — | **28/28** no ensaio · **28/28** em produção |
| o pior caso por pedido como `anon` | — | ensaio 1.173 ms (na montagem); produção 364 ms (em série), 402 ms no banco; a página 1,46 s |
| as 13 checagens (produção) | 3 / 12 / 57 / 1 · nove 0 | **igual** |
| conferidor | ensaio 248 · 0 recusadas; produção 272 · 0 recusadas | ensaio 248 · 88.224 · 0 recusadas; produção 272 · 114.445 · 0 recusadas |
| smoke de produção | 110 OK · 0 falha (F68) | **115 OK · 1 aviso · 0 falha** (antes do deploy, depois e depois da contração) |

---

# 15. Os 26 critérios, autoverificados

| # | critério | | onde |
|---|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e verificar:actions verdes; CI verde | ✅ | §13 |
| 2 | o PLAN com os 20 fatos, as tabelas-verdade, a lista, as vinte decisões, as ordens; anterior ao código | ✅ | `PLAN-F68B.md`; commit `a71fea54` |
| 3 | o "antes" nos dois bancos com a régua do operador | ✅ | `antes/` |
| 4 | as migrations da `0213`, classe validada, rollback no rodapé, `db:lock`; a recriação em `RECRIACOES_AUTORIZADAS` | ✅ | §2; `migrations-f38.test.ts` |
| 5 | as duas exceções de `anon` continuam as únicas; as auxiliares não executáveis; o par sabe ficar vermelho | ✅ | §7; 4a/4b/4c; sabotagem C |
| 6 | a montagem é uma; não importa `@/lib/supabase/*` nem cria client; a fonte do operador só mudou de lugar | ✅ | a fronteira; a revisão (§12); a régua |
| 7 | as leituras: nominais, a empresa da sessão, a diagonal por linha (CI), nenhuma pessoa, a lista, o tamanho e o cursor validados | ✅ | V13–V18; a trava SQL; sabotagens A, B, D |
| 8 | o teto: o pior caso de cada leitura como `anon`, ensaio e produção, abaixo de 3 s | ✅ (com a divergência 3 declarada) | §5 |
| 9 | o navegador não recebe pessoa nem id: a projeção antes do render, na mesa e no HTML do app no ar | ✅ | sabotagem E; §7.3 (0 UUID, 0 pessoa) |
| 10 | a equivalência: construção, CI, ponta a ponta nos dois bancos | ✅ | §6 |
| 11 | nada mudou para o operador: régua, policies, funções de fora, smoke, conferidor, 13 checagens | ✅ | §14 |
| 12 | a rota: o ao vivo com a sessão; filial de fora → 404; sem sessão → a entrada; o refresh só na árvore pública | ✅ | o smoke; `confinamento-viewer.test.ts`; `viewer-auto-refresh.dom.test.tsx` |
| 13 | `isolamento_viewer.sql` estendido verde | ✅ | 28/0 no CI |
| 14 | a senha de prova criada, usada, revogada; as senhas por formato; o valor em lugar nenhum; a trilha | ✅ | §7.3 |
| 15 | a contração: a janela remedida; as duas peças fora; o backup decidido; o app sem as peças; a Vercel | ✅ / ⚠ Vercel | §7.4; a Vercel no §1.0 (o comando) |
| 16 | o ramo morto fora de `(app)/relatorios/**` | ✅ | §2 |
| 17 | os advisors sem novidade não declarada; a paridade | ✅ | §14 |
| 18 | o rollback escrito, ensaiado (rb0–rb8), a ordem escrita; os rollbacks F62–F68 com a F68B | ✅ | §1.1; o CI |
| 19 | a decisão do injetor na ata; as mutações detectadas; o teto exato | ✅ | 205/205 |
| 20 | `database.ts` só com o que a fase mudou; `db:types:diff` verde | ✅ | o CI |
| 21 | os documentos | ✅ | a ficha, a MATRIZ, o ADR §21, o RUNBOOK, os aninhados, a ajuda, os inventários, os índices, a ata |
| 22 | nenhuma dependência nova; workflows só a linha 52; a raiz, as policies, `queries/admin.ts` e as senhas intocados | ✅ | o diff |
| 23 | `1.77.0`, CHANGELOG, registry; a tag | ✅ | a tag `v1.77.0` no merge do PR de documentação |
| 24 | as sabotagens A a J com a saída real | ✅ | §11 |
| 25 | nenhum dado real; ninguém abriu o `.env.local` | ✅ | — |
| 26 | o relatório no padrão, com o roteiro do Johnny, a tabela de tempo, o repouso e o que não prova | ✅ | este arquivo |

---

# 16. O estado de repouso — se o projeto parar aqui por dois meses

O ao vivo pela senha funciona sem ninguém olhar: o app chama só as duas funções de `anon`, a sessão vence em 24 h, revogar
corta no próximo refresh. Nada depende de passo manual, salvo os dois do §1.0 (a variável da Vercel, que nada lê; e o
`env` do job da Parte A, para o alarme #103 parar de abrir). A porta não tem contador antigo nem cookie velho para lembrar.
Se uma fase futura acrescentar uma leitura ao relatório, a montagem única obriga a escrever a ponta da porta (o Anexo F68B
do RUNBOOK e o aninhado de `montagem/`) — esquecer reprova na mesa (a lista TS↔SQL) ou no CI (a equivalência).

---

# 16b. A tabela de tempo da fase (30/11/2026, horário de Brasília)

| hora | marco |
|---|---|
| 13:20–13:45 | o "antes" dos dois bancos (catálogo, contagens, a régua do operador) |
| ~13:45 | o plano commitado (`a71fea54`); as travas vermelhas (`ccb0958f`, o primeiro push) |
| tarde | a fonte de leitura, as migrations, o app, os roteiros, o rollback, o injetor, os documentos (mesa PGlite) |
| ~15:40 | a revisão adversarial no SHA `1a279c17` (5 revisores + o cético) |
| 15:47 | o primeiro congelamento (`4b190965`) e o push; o CI acusa 204/205 |
| ~16:00 | o conserto (`4e3b4ce1`, o SHA congelado) e o CI verde |
| 16:10–16:14 | o apply da expansão no ENSAIO; a prova viva (equivalência 28/28, os tempos) |
| 16:20–16:23 | o apply da expansão em PRODUÇÃO; o smoke e o conferidor com o app de antes |
| 16:37 | o merge do PR #105 (`3a0ef750`); ~16:40 o deploy da v1.77.0 |
| 16:41–16:49 | o smoke e a régua depois do deploy; a prova com a senha de prova (aberta, usada, revogada) |
| 16:50–16:51 | a contração (`0217`) no ensaio e em produção, com a janela remedida |
| 16:55 | a Parte B do `saude.yml` (a #84, como antes; a deriva 0) |

---

# 17. O que este relatório NÃO prova

- **Que o ao vivo caiba nos 3 s com o dobro do dado de hoje.** A medição (§5) é com o volume de 30/11/2026; o custo de cada
  leitura cresce com o dado, e a página faz uma chamada por página de 1.000 linhas.
- **Que nenhum nome passe pelo TEXTO LIVRE** (observação, texto de anotação, chamado): a lista branca deixa o texto sair —
  a decisão 7 da F68, mantida. Quem escreve "entregue ao Fulano" numa observação publica isso pela porta.
- **Que uma segunda empresa real leia pela porta.** Não há segunda empresa nos bancos vivos; a prova de duas empresas é a
  fixture do CI (V13–V18, E1–E10e).
- **Que a função as-of não calcule colaborador/setor por dentro.** `rel_estoque_asof_filiais` os calcula; a auxiliar não os
  SELECIONA (a trava de mesa e a V16 provam que não saem), mas a função não foi reescrita.
- **Que o Consolidado do OPERADOR seja de uma empresa só para quem é membro de duas.** A RLS mostra as duas (é a F70); a
  equivalência de ponta a ponta é medida com contas de uma empresa só.
- **Que toda `rel_*` usada pela porta esteja livre do mesmo defeito das duas de itens.** As cinco outras foram conferidas
  pela equivalência na fixture de duas empresas (E3, E6, E9); uma `rel_*` NOVA chamada pela porta precisa do mesmo cuidado
  (o Anexo F68B do RUNBOOK).
- **Que o `ViewerAutoRefresh` nunca pese**: cada aba aberta refaz todas as leituras por minuto; o contador da porta só
  pesa em `abrir`, então o refresh não tranca a porta, mas o custo no banco é proporcional ao número de abas.

---

# 18. Pendências e backlog nomeado

- **F69** — a lista das senhas (`listarSenhasAcesso` sem recorte por empresa) e o formato da senha na tela.
- **F70** — a empresa escolhida na sessão (o slug da sessão; a empresa ao criar a senha).
- **F71** — o `CLAUDE.md` da raiz: o mapa sem `src/app/r/**` e sem `src/lib/relatorios/montagem/`, a lista de aninhados
  sem o novo `src/lib/relatorios/montagem/CLAUDE.md`, o parágrafo do "Visualizador" (client administrativo, scrypt,
  cookie) — a lista completa está na ficha F68B do `PLANO-MULTIEMPRESA.md`. Este arquivo não foi editado aqui.
- **F73** — a senha só do smoke (a prova positiva agendada da porta) e o WAF.
- **O `env` da Parte A do `saude.yml` (issue #103)** — as duas variáveis do smoke no job da sonda sem sessão; mudança de
  workflow, fora desta ordem (§1.0). Até lá, a sonda agendada reprova os dois checks da porta.
- **A fila da montagem pela porta** (§5, divergência 3) — rodada de longe, a montagem dispara dezenas de pedidos ao mesmo
  tempo e a fila passa de 2,5 s no HTTP (no banco, máx 402 ms; a página no ar, máx 1,46 s). Se o volume crescer, limitar a
  concorrência da fonte da porta antes de mexer em SQL.
- **As três promessas do recorte na fonte do operador** (declarado pela revisão, sem efeito no banco) — unificar quando a F70
  mexer no Consolidado.
- **`rel_estoque_asof_filiais` calcula colaborador/setor por dentro** (§17) — reescrever sem eles só se uma fase futura
  tocar a função.
- **A issue #84** — os 2 achados de dado da Parte B, como antes (dado de produção).
- **`VIEW_SESSION_SECRET` na Vercel** — o comando no §1.0.
