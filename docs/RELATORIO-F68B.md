# Relatório F68B — o relatório ao vivo pela porta (a mesma montagem, sem nome de pessoa)

⟨MEDIR-F68B⟩ o cabeçalho de estado (v1.77.0 no ar, os applies, o merge, o deploy, o SHA congelado, a tag).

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
- ⟨MEDIR-F68B⟩ o resto do que estiver pendente no fechamento.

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
| o teto de 3 s | ⟨MEDIR-F68B⟩ o pior caso por pedido, ensaio e produção | §5 |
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

| pedido | ensaio | produção |
|---|---|---|
| `ler_filiais` | 1.173 | ⟨MEDIR-F68B⟩ |
| `ler_estado_atual` | 1.161 | ⟨MEDIR-F68B⟩ |
| `ler_estado_asof` | 1.147 | ⟨MEDIR-F68B⟩ |
| `ler_estornos` | 907 | ⟨MEDIR-F68B⟩ |
| `ler_lanc_estornados` | 686 | ⟨MEDIR-F68B⟩ |
| `ler_lancamentos` | 663 | ⟨MEDIR-F68B⟩ |
| `ler_resumo` | 611 | ⟨MEDIR-F68B⟩ |
| `ler_tabela` | 581 | ⟨MEDIR-F68B⟩ |
| `ler_minimos_itens` | 425 | ⟨MEDIR-F68B⟩ |
| `ler_obs_itens` | 403 | ⟨MEDIR-F68B⟩ |
| `ler_frescor_itens` | 376 | ⟨MEDIR-F68B⟩ |
| `ler_mov_itens` | 351 | ⟨MEDIR-F68B⟩ |
| `ler_saldo_itens` | 326 | ⟨MEDIR-F68B⟩ |
| `ler_por_motivo` | 299 | ⟨MEDIR-F68B⟩ |
| `ler_chamados` | 278 | ⟨MEDIR-F68B⟩ |
| `ler_serie_mensal` | 235 | ⟨MEDIR-F68B⟩ |
| `ler_tabela_total` (à parte) | 207 | ⟨MEDIR-F68B⟩ |
| `ler_ativos` | 197 | ⟨MEDIR-F68B⟩ |
| `ler_retornos_manutencao` | 193 | ⟨MEDIR-F68B⟩ |
| `ler_tipos_item` | 134 | ⟨MEDIR-F68B⟩ |
| `ler_anotacoes` | 103 | ⟨MEDIR-F68B⟩ |
| `ler_serie_curta` (à parte) | 96 | ⟨MEDIR-F68B⟩ |
| `ler_envios_manutencao` | 77 | ⟨MEDIR-F68B⟩ |
| `ler_filial` | 66 | ⟨MEDIR-F68B⟩ |
| `ler_devolucoes_fornecedor` | 64 | ⟨MEDIR-F68B⟩ |

`ler_serie_curta` e `ler_tabela_total` foram medidos à parte (n = 10, "Tudo", Consolidado): a montagem medida não os chama
(a série curta é de período curto; o total, só quando a tabela trunca). A cauda do as-of (fato 15) por `EXPLAIN (ANALYZE,
BUFFERS)` no ensaio: a reconstrução leva 8–20 ms; o tempo do pedido é a página de 1.000 linhas projetada e serializada.
"Período maior não lê linha a mais": as linhas de cada pedido de dados com "Tudo" = com a faixa inteira.

---

# 6. Os roteiros e a equivalência

⟨MEDIR-F68B⟩ os números do CI (roteiros, asserções) e a equivalência de ponta a ponta.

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

## 7.3 ⟨MEDIR-F68B⟩ o merge, o deploy, a prova com a senha de prova, a contração.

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
| J | o rollback | `f68b_rollback.sql` rb0–rb6 e os rollbacks F62–F68 com a F68B por cima | ⟨MEDIR-F68B⟩ a saída do CI |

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

⟨MEDIR-F68B⟩ §13 o CI · §14 a contagem final · §15 os 26 critérios · §16 o estado de repouso.

---

# 17. O que este relatório NÃO prova

- **Que o ao vivo caiba nos 3 s com o dobro do dado de hoje.** A medição (§5) é com o volume de 30/11/2026; o custo de cada
  leitura cresce com o dado, e a página faz uma chamada por página de 1.000 linhas.
- **Que nenhum nome passe pelo TEXTO LIVRE** (observação, texto de anotação, chamado): a lista branca deixa o texto sair —
  a decisão 7 da F68, mantida. Quem escreve "entregue ao Fulano" numa observação publica isso pela porta.
- **Que uma segunda empresa real leia pela porta.** Não há segunda empresa nos bancos vivos; a prova de duas empresas é a
  fixture do CI (V13–V18, E1–E10d).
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
⟨MEDIR-F68B⟩ o que a revisão e a Frente G deixarem.
