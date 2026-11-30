# F68B — O relatório ao vivo pela porta pública (e a contração que a F68 deixou)

Ordem de serviço da fase **F68B** do `PLANO-MULTIEMPRESA.md` (§7). É a segunda das duas em que a decisão 19/11-1 do
Johnny dividiu a ficha F68 original:
- **F68** (no ar desde 19/11, v1.76.0): a porta. A senha é conferida pelo banco, a sessão do visualizador fica no banco, a
  rota é por empresa e os relatórios GERADOS saem pela lista branca, sem service role e sem nome de pessoa;
- **F68B** (esta): o relatório AO VIVO servido pela mesma porta, mais a contração das peças velhas.

Hoje, quem entra por senha e abre `/r/<slug>/relatorios/<filial>` vê um aviso ("o relatório ao vivo pela senha de acesso
volta numa próxima versão") com o link para os gerados. O ao vivo não coube na F68 porque não é uma leitura, são cerca de
25: `getSnapshotRelatorioV2` (`src/lib/queries/relatorios/snapshot.ts`) dispara 11 leituras em paralelo e mais 2 depois,
espalhadas por `estoque.ts`, `movimentacoes.ts`, `itens.ts`, `comum.ts`, `recorte-filiais.ts` e `queries/filiais.ts`, mais
as `rel_*_filiais` em SQL. Hoje todas rodam com o client do operador logado (`authenticated`, sob RLS). A porta fala como
`anon`, por duas funções, com `statement_timeout` de 3 s.

Esta fase entrega:
- **uma montagem só**: `getSnapshotRelatorioV2` passa a receber uma FONTE DE LEITURA em vez de um client. A fonte do
  operador é o código de hoje, com o client de sessão. A fonte da porta são pedidos de leitura FECHADOS de
  `relatorio_publico_dados`. A lógica do relatório (KPIs, categorias, manutenção, tabelas, grupos de itens, séries)
  continua num lugar só, e o ao vivo da porta é o mesmo cálculo do ao vivo do operador **por construção** (decisão
  30/11-1);
- **as leituras pela porta**: cada leitura que o ao vivo faz vira um pedido nominal da lista fechada. A empresa vem da
  sessão, por dentro. Todo id recebido como argumento é filtrado pela empresa da sessão. Nenhuma coluna de pessoa é
  selecionada. A saída passa pela lista branca (seção nova) e cabe nos 3 s do `anon`, medido pelo caminho real (HTTP);
- **o ao vivo na árvore `/r/**`**: as abas de filial, o filtro de período e a atualização automática de 60 s
  (`ViewerAutoRefresh`). O que chega ao navegador passa pela MESMA projeção dos gerados (`LISTA_DO_SNAPSHOT`): sem nome de
  pessoa e sem id interno;
- **a prova de equivalência**: por construção, leitura a leitura no CI, e de ponta a ponta no ensaio e em PRODUÇÃO, com
  uma senha de prova temporária criada e revogada pela própria run (decisão 30/11-2). Na evidência, só md5 e contagens;
- **a contração**: `registrar_tentativa_senha` e `senha_tentativas` saem do banco (a janela já fechou, fato 9);
  `view-cookie.ts` e o cookie `wap_view` saem do app; `VIEW_SESSION_SECRET` sai do ambiente;
- **o ramo morto** do visualizador em `(app)/relatorios/**` limpo (desde a F68 o acesso ali é sempre de operador);
- **a ficha F68B reescrita** com o escopo real, e as notas para as fases seguintes.

Três condições não se negociam:
- **A porta continua sendo do banco.** Nenhum passo do visualizador cria client administrativo nem client de sessão. A
  árvore pública fala com o banco só por `publico.ts`, só pelas duas funções, como `anon`. As funções executáveis por
  `anon` continuam sendo EXATAMENTE duas.
- **Nenhum nome de pessoa sai pela porta, e nenhum é lido por ela.** As leituras da porta não selecionam colaborador,
  setor, autor de anotação nem perfil. Essas colunas chegam à montagem como nulas e a página as omite, como nos gerados.
  Pendências continuam fora do visualizador (A5/F6A).
- **Nada muda para o operador.** O snapshot ao vivo dele sai idêntico antes e depois da refatoração (md5 para períodos
  fixos, nos dois bancos). As policies ficam byte a byte. O smoke, o conferidor e as 13 checagens ficam iguais, com os
  números do #84 travados.

**As decisões do Johnny.**

De 30/11/2026, na conversa que gerou esta ordem:
1. **(30/11-1) As leituras pela porta, a montagem no servidor.** A pergunta foi onde o ao vivo da porta é montado. A
   alternativa descartada: blocos prontos montados em SQL, no formato do gerado, pela lista branca de hoje, sem ids. Ela
   duplicaria a lógica do relatório em SQL, com uma trava de equivalência para TS e SQL não divergirem, e deixaria a fase
   bem maior. A escolha: o MESMO `getSnapshotRelatorioV2` monta os dois, e a porta ganha pedidos de leitura com as linhas
   que o relatório já lê hoje, sem coluna de pessoa e com os ids internos que a montagem precisa para juntar as linhas.
   Os ids só chegam ao servidor Next. O navegador continua recebendo a projeção sem ids.
2. **(30/11-2) A senha de prova temporária em produção.** Não existe senha bcrypt em produção (fato 8), então a prova
   positiva do ao vivo com sessão não teria como rodar lá. A escolha: o agente cria UMA senha de prova em produção pela
   função de gestão, em nome da conta dev do Johnny e com a trilha que a tela gravaria. Com ela, prova o ao vivo pela
   porta e revoga a senha na mesma run. As senhas dos gestores continuam com o Johnny, como já estava pendente.

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(19/11-1, 19/11-2, 19/11-3)** a divisão F68/F68B; sem nomes pela porta, nem dos gerados antigos; o banco confere a
  senha (bcrypt);
- **(13/11-1) "dev sou só eu"**: a plataforma é o Johnny, e a conta dev em nome de quem a senha de prova nasce é a dele;
- **(13/11-2) expandir e contrair, zero janela**: aqui a expansão (os pedidos de leitura) entra antes do deploy, e a
  contração (as peças velhas) só depois de remedida a janela;
- **(13/11-3) o #84 travado**: os números das 13 checagens são remedidos no começo e não podem subir;
- **F67, a regra da empresa**: a da OPERAÇÃO (`empresaDaOperacao()`) quando a operação não tem de onde tirá-la, até a
  F70. **F67, decisão 1**: a trilha grava a empresa ALVO (aqui, a da senha de prova).

---

## Estado de partida: os 20 fatos medidos (30/11/2026)

> O prompt cita estes fatos **pelo número**. Foram medidos hoje no disco e no git, e em PRODUÇÃO pelo conector da
> Supabase do claude.ai, só leitura: contagens, nomes e textos de esquema, configurações, estatísticas de catálogo.
> Nenhum valor de linha. O ensaio estava pausado (fato 4). Divergência da ficha está marcada com ⚠. **Remeça tudo antes
> de aceitar.**

**Onde o projeto parou**

1. `origin/main` em **`159ef412`** (merge do PR #102, o pós-deploy da F68); a tag anotada **`v1.76.0`** é a da F68.
   `package.json` em `1.76.0`; árvore limpa.
   - Última migration: **`0212_porta_publica.sql`**. O ledger de produção tem **196** linhas e termina em
     `20261119120224`. **A primeira desta fase é a `0213`.**
   - Versão: **`1.77.0`** (fase = MINOR, regra 8).
   - Checks obrigatórios da `main`: **`verificar`** e **`banco-sem-docker`**.
   - Produção `pbtjcalbmepmrqzprusb` (PG 17.6), ensaio `sgmvldiizsrjbxzzpmhh` (PG 17.11).
2. **A rede de hoje** (`RELATORIO-F68.md` §14):
   - mesa: 282 arquivos com 9.115 casos;
   - CI: 67 roteiros com 1.398 asserções; o injetor em **197**;
   - `public`: 123 funções, 75 `security definer`, **2 executáveis por `anon`** (as duas portas);
   - 62 policies, md5 `cee318f5…`. São 54 em `public` e 8 em `storage`: conte do mesmo jeito que a F68 contou;
   - advisors de segurança: 8 INFO / 42 WARN `authenticated_security_definer` / 2 WARN `anon` / 0 ERROR.
3. **As 13 checagens**, travadas desde a F67C: `arquivo_termo_orfao` **3**, `backup_orfao` **12**,
   `conflito_entre_filiais` **59**, `detentor_em_estado_sem_dono` **1**, as outras nove em 0.
   - ⚠ **`checagens_integridade_nucleo()` devolve uma coluna `amostra` com VALORES REAIS.** Selecione só `chave, total`.
     Nunca `select *`.
4. ⚠ **O ensaio está PAUSADO.** Às 12:55 de 30/11 o `list_projects` o mostra `INACTIVE` (o plano Free pausa projeto
   parado), e o `execute_sql` recusou com "Database is possibly not accessible". Produção está `ACTIVE_HEALTHY`.
   Restaurar é o pré-voo do Johnny. Se o ensaio ainda estiver pausado e o MCP da sessão tiver `restore_project`, restaure
   na primeira hora e espere ficar `ACTIVE_HEALTHY`. Sem ensaio, nada vai a produção.
5. **Produção hoje** (só contagem): 1 empresa, 6 filiais, **1.633** ativos, **4.032** movimentações, **519** lançamentos
   de item, **66** anotações, **15** relatórios gerados.

**A porta de hoje (F68)**

6. **As duas portas** (`0212`):
   - `relatorio_publico_abrir(p_slug, p_senha, p_origem)` tem `search_path=''` e `lock_timeout=500ms`;
   - `relatorio_publico_dados(p_sessao, p_slug, p_pedido, p_args)` tem `search_path=''` e a lista fechada `porta`,
     `sessao`, `gerados`, `gerado`, `encerrar`. Qualquer outro pedido devolve a recusa da sessão;
   - `relatorio_publico_projetar(valor, lista)`, sem EXECUTE para ninguém;
   - a lista branca é `k_lista` no SQL e `LISTA_BRANCA_PORTA`/`LISTA_DO_SNAPSHOT`/`CAMPOS_QUE_NAO_SAEM` em
     `src/lib/relatorios/lista-branca-porta.ts` (193 linhas), travadas por `lista-branca-porta.test.ts`.
     `cabeNaLista` e `completarParaRender` são o que a página do gerado usa antes de renderizar.
7. **A árvore pública** `src/app/r/[empresa]/relatorios/`:
   - `acesso/`; e, sob `(sessao)/`, `layout.tsx` (com o `ViewerHeader`), `gerados/`, `gerados/[id]/` e `[filial]/`;
   - **`[filial]/page.tsx` é só o aviso.** Ela confere a filial da URL pela lista do pedido `gerados`
     (`filialForaDaPorta`) e tem `maxDuration = 60`;
   - `gerados/[id]/page.tsx` projeta o snapshot por `LISTA_DO_SNAPSHOT`, completa com `completarParaRender` e renderiza
     `CorpoRelatorio`. É o molde da página nova.
   - `publico.ts` (148 linhas): o client sem sessão, `abrirPorta`/`pedirPorta`, por `chamarRpc` e Zod estrito.
8. **As senhas em produção:** 5 ativas, **todas no formato antigo (scrypt), 0 bcrypt, 0 revogadas**; **0** sessões
   abertas; **0** linhas em `porta_tentativas`. O passo do Johnny da F68 (criar as novas e revogar as antigas) não foi
   feito: hoje nenhum gestor entra por senha. O teto de 5 ativas conta **só bcrypt** (`0211:61-63`), então a senha de
   prova cabe. Se o Johnny criar senhas antes da run, remeça.
9. **A janela da contração está fechada.** No `pg_stat_statements` (desde 09/07, `track = top`):
   - `registrar_tentativa_senha` pelo `service_role` tem **16** chamadas, o mesmo T0 da F68. Zero chamadas desde o
     deploy da 1.76.0 (19/11 12:21);
   - a Skew Protection (tratada como 12 h) venceu em 20/11 00:21;
   - `relatorio_publico_dados` por `anon`: 112 chamadas, média 22,9 ms, máximo 193,5 ms (o smoke);
   - `senha_tentativas` tem **7** linhas; `backups_migration` tem **0**.
10. **As peças velhas, e onde ainda aparecem:**
    - no banco: `registrar_tentativa_senha` (`0025`, executável só por `service_role`) e `senha_tentativas`;
    - `src/lib/auth/view-cookie.ts`, usado só pelo proxy para APAGAR o cookie `wap_view`. Ele vencia em 24 h, então
      nenhum navegador tem um válido desde 20/11;
    - `VIEW_SESSION_SECRET` em `.env.example:30`, `.github/workflows/ci.yml:52` (placeholder do CI),
      `src/lib/observabilidade-linha.test.ts:295` e num comentário de `scripts/perf/medir.mjs`. Na Vercel não foi
      medido: o conector do claude.ai recebeu 403 ao listar as variáveis. Confira pela CLI;
    - fora de `supabase/migrations/`, as peças do banco aparecem em `src/lib/actions/senhas.test.ts`,
      `src/lib/types/database.ts`, `src/lib/validators/catalogos-seguranca.test.ts`, `supabase/rollback/F68-desfaz.sql`,
      `supabase/tests/{catalogo_policies,catalogo_secdef,empresa_no_vocabulario}.sql`, no `CHANGELOG.md` e em `docs/`.

**O ao vivo do operador**

11. **O censo das leituras** de `getSnapshotRelatorioV2(client, recorte, filialSlug, empresa, periodo, incluirPendencias)`.
    Cada linha tem arquivo:linha e [função]. Remeça e complete: a lista é o ponto de partida, não o inventário fechado.
    - `estoque.ts:85` [`lerEstadoAtivos`, o caminho rápido] `ativos`;
    - `estoque.ts:139` [`lerEstadoAtivos`] `rel_estoque_asof_filiais`;
    - `estoque.ts:369` [`dadosAtivos`] `ativos`;
    - `estoque.ts:406` [`chamadoAteData`] `movimentacoes`;
    - `estoque.ts:500`, `:525`, `:584` [`manutencaoDeEstado`] `movimentacoes`;
    - `estoque.ts:599` [`manutencaoDeEstado`] `anotacoes`;
    - `movimentacoes.ts:65` [`serieMensal`] `rel_mov_por_mes_filiais`;
    - `movimentacoes.ts:87` [`serieCurta`] `movimentacoes`;
    - `movimentacoes.ts:119` [`getPorMotivo`] `rel_por_motivo_filiais`;
    - `movimentacoes.ts:141` [`getResumoPeriodo`] `rel_resumo_filiais`;
    - `movimentacoes.ts:311` [`consultaDaTabela`] `movimentacoes`;
    - `movimentacoes.ts:426` [`buscarEstornosAteData`] `movimentacoes`;
    - `itens.ts:82` [`lerMinimosDoCatalogo`] `itens`;
    - `itens.ts:138` [`lerSaldoItensEmNiveis`] `rel_saldo_itens_filiais`;
    - `itens.ts:166`, `:168` [`getGruposItens`] `rel_mov_itens_filiais`, `rel_frescor_itens_filiais`;
    - `itens.ts:182` [`getGruposItens`] `lancamentos_item`;
    - `itens.ts:372` [`buscarLancEstornadosAteData`] `lancamentos_item`;
    - `itens.ts:404` [`getLancamentosItensPeriodo`] `lancamentos_item`;
    - `comum.ts:43` [`resolverFilialPorSlug`] `filiais`; `recorte-filiais.ts:46` `filiais`; `queries/filiais.ts:35`
      [`listarFiliais`] `filiais`.

    Duas notas. `getSerieEstado` chama `lerEstadoAtivos` uma vez por data de `datasDaSerieEstado` (reaproveita o fim do
    período), então o as-of roda várias vezes por página. `getPendencias`/`v_fila_pendencias` NÃO entram: o visualizador
    não recebe pendências (`incluirPendencias = false`, A5/F6A). `getUltimasMovimentacoes` (`:235`) não é do snapshot.
12. **As colunas de pessoa que as leituras de hoje trazem**:
    - `ativos.colaborador_atual`/`setor_atual` (`estoque.ts:86`, `:104`–`105`);
    - `colaborador`/`setor` da linha as-of (`estoque.ts:155`–`156`);
    - o autor da anotação por `profiles!anotacoes_criado_por_fkey(nome)` (`estoque.ts:600`);
    - `colaborador`/`setor` das movimentações (`movimentacoes.ts:194`–`195`, `:221`, `:490`, `:506`–`507`);
    - `colaborador` dos lançamentos (`itens.ts:324`, `:350`).

    As leituras da porta não as selecionam (decisão 5).
13. **A paginação**: `paginarTodos`, `paginarPorIds` e `mapComLimite` (`comum.ts:247`, `:442`, `:365`) paginam por keyset
    sobre `ativos`, `movimentacoes` e `lancamentos_item`. A porta precisa da mesma forma de página (tamanho fixo e cursor)
    para cada chamada caber no teto (decisão 6).
14. **O ramo morto em `(app)`.** `AcessoRelatorio` só tem o modo `operador` (`acesso.ts:467`–`472`), mas os ternários do
    visualizador continuam:
    - `(app)/relatorios/[filial]/page.tsx`: `:120`, `:124`, `:130`, `:141`, `:145`, `:154`, `:181`, `:190` (o
      `ViewerAutoRefresh`, seu único uso) e `:231` (o `LembrarRelatorioVisitado`, só `!ehOperador`);
    - `gerados/page.tsx`: `:78`, `:91`, `:126`;
    - `gerados/[id]/page.tsx`: `:47`, `:71`, `:134`;
    - `relatorio-visitado.ts` guarda a última filial ao vivo visitada para o botão "Ao vivo" do `ViewerHeader` (F32/RV-17).

**O teto do `anon`**

15. **`anon` tem `statement_timeout = 3s`** (`rolconfig`). Os números de `pg_stat_statements` como `authenticated`,
    acumulados desde 09/07:

    | função | chamadas | média | máximo |
    |---|---|---|---|
    | `rel_estoque_asof_filiais` | 1.785 | 125,6 ms | **3.205,8 ms** |
    | `rel_saldo_itens_filiais` | 5.042 | 21,7 ms | 1.120,0 ms |
    | `rel_contagem_status_filiais` | 1.334 | 19,4 ms | 1.066,9 ms |
    | `rel_resumo_filiais` | 1.209 | 20,7 ms | 860,7 ms |
    | `rel_frescor_itens_filiais` | 1.169 | 11,4 ms | 688,0 ms |
    | `rel_mov_itens_filiais` | 1.169 | 16,0 ms | 608,4 ms |
    | `rel_por_motivo_filiais` | 1.169 | 11,5 ms | 415,0 ms |
    | `rel_mov_por_mes_filiais` | 674 | 7,0 ms | 257,9 ms |

    O máximo do as-of é o mesmo de 19/11, com média de 126 ms: é a cauda, não a regra, mas passa do teto. A ficha cita a
    documentação do PostgREST (*Hoisted Function Settings*, `db-hoisted-tx-settings`, PostgREST ≥ 12): o
    `statement_timeout` posto na FUNÇÃO vira configuração da transação e sobrepõe o do papel. Ela não diz se isso estende
    além do teto do papel. Só o caminho HTTP aplica o `rolconfig`; um `set role anon` em SQL não aplica (F68, fato 14).

**O método**

16. **O método** (ADR-003 + `RUNBOOK-BANCO.md`):
    - `apply_migration` do MCP é UMA transação; o CI (`psql -f` sem `-1`) não é;
    - cabeçalho `-- classe:` validado por `scripts/db/classificar-migration.mjs`; `db:lock` no mesmo commit;
    - função recriada passa por `DA_F38`/`RECRIACOES_AUTORIZADAS` (`src/lib/itens/migrations-f38.test.ts`).
      **`relatorio_publico_dados` vai ser recriada**: a exceção nominal entra com motivo;
    - nome-sem-prefixo que não repete; `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`; a seção "`security
      definer` — três exigências"; o universo de `definer_sem_tenant.sql`; a disciplina de `backups_migration` (F63)
      para migration DESTRUTIVA;
    - **proibidos**: `supabase db push`, `migration repair`, `db reset --linked`, reescrever `schema_migrations`;
    - a MATRIZ vai até **R-ACC-152** (o próximo é o **R-ACC-153**); o `ADR-002` até o **§20** (o próximo é o **§21**); o
      RUNBOOK até o **Anexo F68**; os rollbacks até `supabase/rollback/F68-desfaz.sql`, ensaiado por
      `supabase/tests/f68_rollback.sql`.
17. **A Skew Protection da Vercel está ligada**, com o teto tratado como 12 h. Projeto `prj_sUTqyUqhj7ZwGv8h5CAXMnpbU3fb`,
    time `team_3IrMo5TwpVmaniEKb3B0jbcs`. Nesta fase ela pesa na ordem de expandir e contrair: o app novo chama pedidos
    novos, então os pedidos entram ANTES do deploy; o app velho continua achando os pedidos antigos.
18. **As travas que a fase toca:**
    - `src/lib/queries/relatorios/fronteira-viewer.test.ts` (237 linhas). Hoje, na mesa TS: o fecho de runtime da árvore
      pública não alcança service role, client de sessão, `acesso.ts` nem `queries/**` (salvo a forma Zod, nominal); só
      `publico.ts` chama o banco, só as duas portas, por `chamarRpc` com nome literal; o fecho é estático. Na mesa SQL: o
      corpo das duas portas só cita tabelas de uma lista branca, nunca de pessoas. **A decisão 30/11-1 muda a primeira
      metade**: a árvore pública passa a importar a MONTAGEM (decisão 2);
    - `lista-branca-porta.test.ts`, `porta.test.ts`, `porta-rotas.test.ts`, `rpc-unica-porta.test.ts`,
      `superficie-admin.test.ts`, `empresa-legada-catraca.test.ts`, `src/proxy.test.ts`, `src/lib/unidades/rotas.test.ts`;
    - `supabase/tests/isolamento_viewer.sql` (21 asserções), o par 4a/4b de `catalogo_secdef.sql` (`k_secdef_anon`) e a
      asserção 5 de `seguranca_catalogo.sql`;
    - o conferidor de formas (`scripts/formas/conferir.mts`) e o mapa de rotas do smoke (`scripts/smoke/smoke-prod.mjs`).
19. **Do backlog da F68 para cá** (`RELATORIO-F68.md` §17/§18): a trava de mesa "`relatorio_publico_abrir` não tem bloco
    `exception`" (hoje só o md5 do `prosrc` garante que o erro do contador não é engolido no SQL).
20. **⚠ A ficha F68B ficou para trás em cinco pontos:**
    - "os blocos do ao vivo viram pedidos": com a decisão 30/11-1, viram LEITURAS, e a montagem fica no TS;
    - "tudo passa por `relatorio_publico_projetar`": continua valendo para as leituras, numa seção nova da lista. E o
      snapshot montado no servidor passa por `LISTA_DO_SNAPSHOT` antes do render;
    - as leituras devolvem ids internos ao servidor Next, que a F68 manteve fora da resposta. Fica declarado; o navegador
      continua sem id;
    - a numeração é a `0213` e a versão é a `1.77.0`;
    - a janela da contração já fechou (fato 9): não há espera.

As regras do `CLAUDE.md` que pesam aqui: **1, 2, 3, 5, 6, 7 e 8**. A regra 6 pede a documentação oficial:
- **PostgREST**: *Hoisted Function Settings* (`db-hoisted-tx-settings`) e se o `statement_timeout` da função passa do
  teto do papel; como o PostgREST aplica o `rolconfig` ao assumir `anon`; o tamanho de resposta de uma RPC `jsonb`;
- **PG 17**: `statement_timeout` dentro de função `security definer`; `set` em função (`proconfig`);
- **Supabase**: o papel `anon`; o plano Free e a pausa de projeto; os advisors `anon_security_definer_function_executable`
  e `rls_enabled_no_policy`;
- **Next 16**: o que um Server Component passa a um Client Component (o payload RSC leva a prop inteira — por isso a
  projeção antes do render, decisão 4); `maxDuration`; cookies por `path`.

---

## As frentes, e por que nesta ordem

- **A, o censo e o "antes".** Os 20 fatos remedidos; o `PLAN-F68B.md`; a tabela-verdade leitura a leitura; a lista
  branca das leituras; o "antes" nos dois bancos, incluindo o md5 do snapshot do operador (a régua do "nada muda").
- **B, as travas, vermelhas.** A regra 4 da §4 do plano: trava antes da correção.
- **C, o banco: a expansão.** Os pedidos de leitura em `relatorio_publico_dados`, recriada, e as funções auxiliares sem
  EXECUTE para ninguém. A contração é uma migration SEPARADA, aplicada depois do deploy (Frente G).
- **D, o app.** Primeiro a fonte do operador (a refatoração, provada idêntica); depois a fonte da porta, a página do ao
  vivo em `/r/**`, o `ViewerAutoRefresh`, o ramo morto e a saída de `view-cookie.ts`/`VIEW_SESSION_SECRET`.
- **E, os roteiros, o rollback e o injetor.**
- **F, os documentos**, inclusive a ficha F68B reescrita.
- **G, o fechamento, com ordem rígida.** Versão → revisão adversarial → SHA congelado → CI verde → ensaio (apply, provas,
  equivalência) → produção (apply, provas) → merge → deploy → a prova com a senha de prova → a contração → conferência →
  Parte B → relatório → PR de documentação → tag.

---

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F68B do `docs/PLANO-MULTIEMPRESA.md` (§7): o relatório ao vivo pela porta pública, e a contração que a F68
deixou. Ao terminar:
- quem entra por senha abre `/r/<slug>/relatorios/<filial>` (o Consolidado e cada filial da empresa da sessão) e vê o
  relatório ao vivo igual ao do operador, menos os campos de pessoa e as pendências (que o visualizador nunca recebeu), com
  as abas de filial, o filtro de período, o botão de imprimir e a atualização automática de 60 s. Nenhum passo disso cria
  client administrativo nem client de sessão;
- a montagem é UMA (decisão 30/11-1 do Johnny): `getSnapshotRelatorioV2` recebe uma fonte de leitura. A fonte do operador
  é o código de hoje, com o client de sessão. A fonte da porta são pedidos de leitura fechados de
  `relatorio_publico_dados`. Os módulos da montagem não criam client nem importam `@/lib/supabase/*` (salvo tipos);
- cada leitura da porta é um pedido nominal da lista fechada. A empresa vem da sessão, por dentro. Todo id recebido é
  filtrado pela empresa da sessão (a diagonal por linha). Nenhuma coluna de pessoa é selecionada. A saída passa por
  `relatorio_publico_projetar` com a seção nova da lista branca (fonte única, trava TS↔SQL). E cabe nos 3 s do `anon`,
  medido pelo caminho HTTP no pior caso;
- o que chega ao navegador vindo da porta passa por `LISTA_DO_SNAPSHOT`, a mesma projeção dos gerados: sem nome de pessoa
  e sem id interno;
- as funções executáveis por `anon` continuam sendo EXATAMENTE as duas portas, e o catálogo prova as duas metades;
- a equivalência está provada por construção, leitura a leitura no CI, e de ponta a ponta no ensaio e em PRODUÇÃO, com a
  senha de prova temporária criada e revogada nesta run (decisão 30/11-2). Na evidência, só md5 e contagens;
- a contração está feita: `registrar_tentativa_senha` e `senha_tentativas` saíram dos dois bancos, com a janela remedida
  antes; `view-cookie.ts` e o tratamento do `wap_view` saíram do app; `VIEW_SESSION_SECRET` saiu do `.env.example`, do CI
  e da Vercel (ou o comando ficou no topo do relatório);
- `(app)/relatorios/**` sem o ramo morto do visualizador;
- **nada mudou para o operador**: o md5 do snapshot ao vivo dele é igual antes e depois para os períodos fixos medidos,
  nos dois bancos; as policies ficam byte a byte; o smoke, o conferidor e as 13 checagens (com o #84 travado) ficam iguais;
- a ficha F68B do plano reescrita com o escopo real, e as notas para F69 a F73.

Uma run, um PR de código e um PR de documentação com a tag. Versão `1.77.0`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §1, §3 e §4, as 10 regras comuns (em especial a 2, estado de repouso; a 4, trava antes da correção; a 8, migration
    nunca se edita; a 10, a ORDEM de rollback);
  - a ficha **F68B** inteira no §7. Ela é a fonte da verdade do objetivo e do "pronto quando", exceto onde esta ordem
    declara divergência medida (fato 20) e onde as decisões 30/11-1 e 30/11-2 do Johnny a mudam;
  - a ficha **F68** reescrita (as notas que ela mandou para cá) e as fichas **F69**, **F70**, **F71**, **F72** e **F73**,
    para saber o que NÃO antecipar.
- `docs/prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`: o cabeçalho, com os **20 fatos medidos** e as decisões
  do Johnny. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md`, e os aninhados `supabase/CLAUDE.md`, `scripts/db/CLAUDE.md`, `src/lib/auth/CLAUDE.md` e
  `src/components/relatorios/CLAUDE.md`. As regras permanentes 1, 2, 3, 5, 6, 7 e 8.
- **Os moldes:**
  - a **F68** (`docs/PLAN-F68.md`, `docs/RELATORIO-F68.md`, `docs/f68-evidencias/`, a ata de 19/11): a porta, a lista
    fechada, a lista branca TS↔SQL, a prova viva no ensaio, as sabotagens, a fronteira;
  - a **F67C** (a tabela-verdade, a contração depois da janela, a Skew Protection) e a **F60** (expandir e contrair com o
    `drop` depois do deploy; o recorte por lista obrigatória das `rel_*`);
  - a **F58** (a fronteira tipada: `chamarRpc`, `linhasDe`/`linhaDe`, as formas Zod de `queries/formas/`) e a **F66**
    (a prova em produção "conta a conta", com as claims de um usuário numa transação, saindo só contagem);
  - a **F63** (`backups_migration` e o classificador de classe), para a migration de contração.

  Depois, o `RUNBOOK-BANCO.md` (as seções "`security definer`", "Rollback", os Anexos F67C e F68), o `ADR-002` §20, o
  `ADR-003`, a `docs/MATRIZ-REGRAS.md` (R-ACC-144 a R-ACC-152), o `docs/INVENTARIO-LEITURAS.md` e o
  `docs/INVENTARIO-CREDENCIAIS.md` (o destino de `VIEW_SESSION_SECRET`; **nunca o `.env.local`**).
- O código, nesta ordem:
  - as migrations `0025`, `0141`, as `rel_*_filiais` da F60 e as `0208`–`0212`;
  - `src/lib/queries/relatorios/**` (o censo do fato 11), `src/lib/queries/filiais.ts`, `src/lib/queries/formas/`,
    `src/lib/relatorios/{tipos,lista-branca-porta,porta-sessao,serie-estado,periodo}.ts`, `src/lib/auth/{acesso,
    porta-rotas,recorte-leitura,view-cookie}.ts`, `src/lib/supabase/{publico,proxy,rpc,linhas}.ts`, `src/proxy.ts`;
  - `src/app/r/**`, `src/app/(app)/relatorios/**`, `src/components/relatorios/` (o `CorpoRelatorio`, o `semPessoas`, o
    `ViewerAutoRefresh`, o `LembrarRelatorioVisitado`), `src/components/layout/viewer-header.tsx`;
  - as travas do fato 18, `src/lib/observabilidade-linha.test.ts`, `src/lib/itens/migrations-f38.test.ts`;
  - os roteiros `supabase/tests/{isolamento_viewer,catalogo_secdef,catalogo_policies,seguranca_catalogo,
    definer_sem_tenant,empresa_no_vocabulario,f68_rollback,_asserts}.sql` e `supabase/ci/bootstrap-*.sql`;
  - `scripts/smoke/smoke-prod.mjs`, `scripts/formas/conferir.mts`, `scripts/db/{classificar-migration,mutacoes,
    run-mutation-tests,corpo-vigente,diff-tipos}.mjs` e `.github/workflows/{ci,saude}.yml` (só leitura, salvo a linha
    da decisão 13).

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 20 fatos, no cabeçalho desta ordem. Os de banco foram medidos em produção pelo conector do claude.ai, só contagem e
catálogo; o ensaio estava pausado (fato 4). Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a
sua medição contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a primeira migration é a `0213`, e a versão é `1.77.0`;
- **fato 3**: as 13 checagens hoje, nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`;
- **fato 4**: o ensaio acordou? Se não, veja "Bloqueios";
- **fato 8**: as senhas por formato (o Johnny pode ter criado senhas desde hoje cedo): o teto de 5 bcrypt tem de ter
  folga para a senha de prova;
- **fato 9**: a janela da contração, remedida (16 = o T0) antes da migration de contração e de novo logo antes do apply
  dela em produção;
- **fato 11**: o censo COMPLETO das leituras do ao vivo, inclusive as que este cabeçalho não listou;
- **fato 15**: o tempo de cada leitura nova como `anon`, pelo HTTP, no pior caso.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de Postgres e rodam no job
  `banco-sem-docker`. Na mesa, só se houver um Postgres 17 descartável que não seja nenhum dos dois bancos vivos. O CI é
  a autoridade.
- Na Frente G:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f68b-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase: `list_projects`, `restore_project` (só o ensaio, se pausado), `execute_sql` (só leitura, salvo as
  exceções escritas aqui), `apply_migration`, `list_migrations`, `get_advisors` (segurança E performance), `get_logs`,
  `generate_typescript_types` e `get_publishable_keys` (a chave `anon` é pública por desenho; pegue-a daqui, nunca do
  `.env.local`).
- A CLI da Vercel, se autenticada na máquina, só para listar e remover `VIEW_SESSION_SECRET` (decisão 13).

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair`
nem `db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: sete frentes, nesta ordem

### Frente A: o censo e o "antes"
O primeiro entregável é `docs/PLAN-F68B.md`, antes do primeiro commit que toque `supabase/`, `src/` ou `scripts/`. Ele
contém:
- **Os 20 fatos remedidos**, com cada divergência contra a ficha anotada.
- **A tabela-verdade LEITURA A LEITURA**, sem linha sem destino. Para cada leitura do ao vivo (fato 11, completado):
  - a função de hoje e a consulta (tabela ou RPC, colunas, filtros, ordem, página);
  - o método da fonte;
  - o pedido da porta (nome, argumentos, o recorte pela empresa da sessão, os ids que recebe e o filtro de empresa sobre
    eles, a página);
  - as colunas que saem, com as de pessoa marcadas "não selecionada";
  - os ids que saem, cada um com o motivo (a junção que a montagem faz com ele);
  - a forma Zod reaproveitada ou nova;
  - o pior caso medido (decisão 6) e a prova (roteiro, mesa, equivalência).
- **A tabela-verdade da MONTAGEM**: cada função de `queries/relatorios/**` classificada em "montagem pura" (não toca o
  banco), "leitura" (vira método da fonte) ou "fora do ao vivo" (`getUltimasMovimentacoes`, pendências, dashboard).
- **A lista branca das leituras** (decisão 4): por pedido, os campos que saem e os que não saem, com o motivo.
- **A tabela-verdade das TRAVAS**: o que cada uma do fato 18 exige hoje e depois.
- **O desenho**, com as decisões 1 a 20 de "Autonomia" tomadas por escrito.
- **A ordem das migrations** (a expansão antes do deploy; a contração depois), e **a ordem de rollback** (o inverso do
  apply), também no rodapé de cada migration.
- **O "antes", nos dois bancos**, pelo MCP, só leitura, em `docs/f68b-evidencias/antes/`:
  - as funções executáveis por `anon` (2, com assinatura) e as policies que citam `anon`/`public` (0);
  - o `proconfig` das três funções da porta; o `rolconfig` de `anon`, `authenticated`, `service_role` e `authenticator`;
  - `senhas_acesso` por formato (`scrypt$`/`$2`) e por status; sessões abertas; `porta_tentativas`; `senha_tentativas`
    — só contagem;
  - `registrar_tentativa_senha` por papel em `pg_stat_statements` (o T0 = 16);
  - o md5 de `qual`/`with_check` de TODAS as policies e do `prosrc` de TODAS as funções de `public`, com assinatura;
  - as 13 checagens (`chave, total`); os advisors de segurança e de performance, contados por nível e nome;
  - **a régua do "nada muda para o operador"** (decisão 11): o md5 do snapshot ao vivo do operador para os períodos e
    filiais fixos, com a conta do smoke (sessão `authenticated`), a partir do código de HOJE (`main`), antes de qualquer
    commit de código. Só o md5 e o tamanho; o JSON não vai para o disco.

  Só contagem, nome de objeto de esquema, texto de esquema, configuração e hash.

### Frente B: as travas, vermelhas
Cada uma nasce no commit anterior à correção, com a saída vermelha em `docs/f68b-evidencias/B-travas/`. Fica vermelha no
PR em rascunho e verde no commit seguinte (o molde das F64 a F68).
- **A fronteira reescrita** (`fronteira-viewer.test.ts`, decisão 2): a árvore pública pode importar a montagem e a fonte
  da porta. O fecho de runtime dela não alcança `supabase/admin`, `supabase/server`, `acesso.ts` nem a fonte do operador.
  Os módulos da montagem não importam `@/lib/supabase/*` (salvo `import type`) nem criam client. Só `publico.ts` chama o
  banco, só as duas portas. Hoje reprova (a montagem importa o client por `queries/relatorios/comum.ts`).
- **A lista branca das leituras, TS↔SQL** (decisão 4): cada pedido de leitura tem a sua lista na fonte única
  (`lista-branca-porta.ts`) e no `k_lista` do SQL. Nenhuma coluna de pessoa em lista nenhuma. A trava confere as duas
  pontas e confere que todo pedido da lista fechada tem lista. Hoje reprova (as seções não existem).
- **A fronteira SQL das leituras**: o corpo vigente de `relatorio_publico_dados` e das auxiliares (pelo
  `corpo-vigente.mjs`) só cita tabelas e RPCs de uma lista com motivo. `profiles` e `colaboradores` nunca. Nenhuma coluna
  de pessoa aparece no corpo (`colaborador_atual`, `setor_atual`, `colaborador_id`, `criado_por`, os nomes da decisão 5 —
  remeça a lista). Hoje reprova para os pedidos novos.
- **`isolamento_viewer.sql` estendido** (decisão 9): reprova hoje (os pedidos não existem).
- **"`abrir` sem bloco `exception`"** (fato 19): uma asserção de mesa sobre o corpo vigente de `relatorio_publico_abrir`.
  Hoje passa; a sabotagem prova que acusa.
- **A contração**: o catálogo passa a exigir que `registrar_tentativa_senha` e `senha_tentativas` NÃO existam, e a mesa
  reprova `view-cookie.ts`, `wap_view` e `VIEW_SESSION_SECRET` em `src/`, `scripts/`, `.env.example` e `ci.yml`. Hoje
  reprova. Esta trava só fica verde no ensaio e em produção depois do apply da contração: no CI ela fica verde com a
  migration de contração no lugar.

### Frente C: o banco — a expansão (migrations `0213`+)
Migrations pequenas, na ordem de dependência. Cada uma leva:
- o cabeçalho de classe, validado pelo classificador;
- o rollback no rodapé;
- `db:lock` no mesmo commit; um nome-sem-prefixo que não repita;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para toda `security definer`: `set search_path = ''`, nomes qualificados, `revoke all … from public, anon,
  authenticated, service_role` e o `grant` exato (as três exigências do RUNBOOK). As auxiliares não têm grant nenhum: só
  o dono as chama (o molde de `relatorio_publico_projetar`);
- a exceção nominal em `RECRIACOES_AUTORIZADAS` para a recriação de `relatorio_publico_dados`, com motivo e migration.

Sem `update`/`delete`/backfill em tabela de negócio, sem tocar policy existente, sem `cascade`, sem DDL dinâmica, sem
tocar as senhas (as dos gestores, se houver, e as 5 antigas). Sem mudar o `rolconfig` de `anon`.

A proposta (a ordem final é sua, escrita):
1. **As auxiliares de leitura** (decisões 3 a 6): uma função por leitura (ou por família), `security definer`,
   `search_path = ''`, sem EXECUTE para ninguém. Cada uma recebe a EMPRESA já derivada da sessão (nunca do chamador), as
   filiais já recortadas, os ids, o período e o cursor, e devolve as linhas da página com as colunas da lista.
2. **`relatorio_publico_dados` recriada**: a lista fechada ganha os pedidos de leitura (nomes nominais, um por leitura).
   Cada pedido confere a sessão como hoje, deriva a empresa, resolve a filial pedida contra as filiais da empresa (a
   filial de outra empresa recebe a mesma recusa da filial inexistente), valida os argumentos (período, tamanho, cursor),
   chama a auxiliar e projeta a saída pela lista. Os pedidos da F68 (`porta`, `sessao`, `gerados`, `gerado`, `encerrar`)
   ficam byte a byte no comportamento.

A CONTRAÇÃO é uma migration SEPARADA (decisão 12), aplicada só na Frente G, depois do deploy e da remedição da janela.

### Frente D: o app
- **A fonte do operador, primeiro** (decisões 1 e 2): `getSnapshotRelatorioV2` e as funções de montagem recebem a fonte em
  vez do client. A fonte do operador é o código de leitura de hoje, movido sem mudar consulta nenhuma. As páginas do
  operador, `gerarRelatorio` e quem mais chama a montagem passam a fonte do operador. Este passo é uma refatoração pura:
  prove que o snapshot sai idêntico (decisão 11) ANTES de escrever a fonte da porta.
- **A fonte da porta** (decisões 3, 6 e 8): os métodos chamam os pedidos de leitura por `publico.ts` (`pedirPorta`, ou uma
  função nova nominal no mesmo arquivo), com Zod estrito sobre cada resposta e a mesma paginação da fonte do operador. As
  colunas de pessoa chegam como `null`. A falha de um pedido segue a regra da montagem de hoje (a série do estado degrada,
  o resto derruba a página com o erro da porta).
- **A página do ao vivo** `src/app/r/[empresa]/relatorios/(sessao)/[filial]/page.tsx` (decisões 4, 7 e 14): resolve a
  sessão, confere a filial (o Consolidado ou uma filial da empresa; outra coisa é 404), lê o período (os mesmos atalhos e
  o mesmo intervalo do operador, validados), monta com a fonte da porta e `incluirPendencias = false`, projeta por
  `LISTA_DO_SNAPSHOT` + `completarParaRender` e renderiza `CorpoRelatorio` com `semPessoas` e sem links de operador. Ela
  traz as abas de filial (a lista vem da porta), o filtro de período, imprimir, o link para os gerados e o
  `ViewerAutoRefresh`. `maxDuration = 60`, como a do operador.
- **O `ViewerAutoRefresh` e a memória do "Ao vivo"** (decisão 14): o componente passa a viver na árvore `/r/**`, com o
  comportamento da F50 (pausa em aba oculta, um refresh ao voltar, coalesce de rajadas). O `LembrarRelatorioVisitado` e
  o botão "Ao vivo" do `ViewerHeader` voltam a apontar para o ao vivo da porta.
- **O ramo morto** (decisão 15): `(app)/relatorios/**` sem os ternários do visualizador (fato 14). O diff é só remoção,
  declarado linha a linha no relatório.
- **A contração no app** (decisão 13): `view-cookie.ts` e o trecho do proxy que apaga o `wap_view` saem; `VIEW_SESSION_SECRET`
  sai do `.env.example`, da linha `52` do `ci.yml` (a única mudança de workflow permitida nesta fase) e da lista de
  `observabilidade-linha.test.ts`; o comentário de `medir.mjs` vira passado; os testes que citam as peças velhas do banco
  são atualizados no mesmo commit da migration de contração.
- **A catraca da legada**, `superficie-admin.test.ts`, `rpc-unica-porta.test.ts` e os mapas de RPC atualizados no mesmo
  commit de cada mudança, com o destino escrito.

### Frente E: os roteiros, o rollback e o injetor
- **`isolamento_viewer.sql` estendido** (decisão 9) e **o catálogo das exceções de `anon`** (continua com dois nomes, e as
  auxiliares sem EXECUTE para ninguém).
- **A equivalência leitura a leitura no CI** (decisão 10): para cada pedido, sobre fixture com duas empresas e linhas com
  pessoa, a saída do pedido é igual às linhas da consulta do operador (rodada como `authenticated` com um membro da
  empresa), menos as colunas de pessoa, na mesma ordem e na mesma página.
- **O rollback**: `supabase/rollback/F68B-desfaz.sql` desfaz a EXPANSÃO (`create or replace` de `relatorio_publico_dados`
  com o corpo da `0212`, `drop` das auxiliares), ensaiado por `supabase/tests/f68b_rollback.sql` até a impressão do
  catálogo de antes da `0213`, com o irmão de mesa `rollback-f68b.test.ts`. A CONTRAÇÃO não tem rollback de catálogo
  simples (decisão 12): ele fica escrito como "recriar as duas a partir da `0025`, e as linhas de `backups_migration`", ou
  como o porquê de as linhas não voltarem. Os rollbacks F62 a F68 medidos no CI com a F68B no lugar. A ordem: revert do
  PR de código e deploy primeiro, `F68B-desfaz.sql` depois.
- **O injetor** (decisão 17).
- **O smoke** (decisão 16).

### Frente F: os documentos
- **A ficha F68B, reescrita** no `PLANO-MULTIEMPRESA.md`: o escopo real (a fonte de leitura, as leituras pela porta, a
  projeção antes do render, a equivalência, a contração), os números medidos (o pior caso de cada leitura como `anon`),
  as divergências do fato 20, a linha da tabela de fases e a entrega real. A ficha de origem fica preservada embaixo, como
  a F68 fez.
- **As notas** para a **F69** (o que mudou na tela de senhas, se mudou), a **F70** (o slug da sessão; a empresa escolhida
  ao criar a senha), a **F71** (as frases do `CLAUDE.md` da raiz que esta fase deixou velhas: o mapa sem `src/app/r/**`, o
  visualizador; só listadas — **este arquivo não é editado aqui**) e a **F73** (a senha só do smoke, agendada; o WAF).
- **MATRIZ**: a emenda F68B a partir do R-ACC-153. Ela fixa: a montagem única com a fonte de leitura; as leituras da
  porta (a empresa da sessão, a diagonal por linha, nenhuma coluna de pessoa, a lista por pedido); a projeção antes do
  render; o teto de 3 s medido; a contração.
- **ADR e RUNBOOK**: o `ADR-002` ganha o §21 (por que a montagem fica no TS e a porta serve leituras; o que a porta
  passa a devolver a quem tem uma sessão, inclusive os ids; por que o navegador não recebe id). O `RUNBOOK-BANCO.md`
  ganha o **Anexo F68B**: "acrescentar uma leitura à porta" (o pedido nominal, a auxiliar sem grant, a lista, o filtro de
  empresa sobre os ids, a medição como `anon` pelo HTTP, a equivalência) e "a contração com a janela por
  `pg_stat_statements`".
- **Os `CLAUDE.md` aninhados** cujo contrato mudou (`src/lib/auth/CLAUDE.md`, `src/components/relatorios/CLAUDE.md`,
  `supabase/CLAUDE.md`; e um aninhado novo em `src/lib/queries/relatorios/` se a montagem ganhar regra própria — se criar,
  liste-o no relatório para a F71 pôr no mapa da raiz). O da raiz, não.
- **A ajuda**: o registro e o `PLANO-AJUDA.md` com a página nova da porta isenta; o texto da ajuda sobre senhas de acesso,
  se citar o ao vivo.
- **`docs/INVENTARIO-CREDENCIAIS.md`** (`VIEW_SESSION_SECRET` saiu) e **`docs/INVENTARIO-LEITURAS.md`** (as leituras da
  porta).
- **Índices**: `docs/README.md` e `docs/prompts/README.md`.
- **Ata** em `docs/DECISOES.md`: as decisões do Johnny (30/11-1, 30/11-2 e as herdadas que esta fase aplica) e as vinte da
  fase.

### Frente G: o fechamento, nesta ordem
1. `1.77.0` no `package.json`; entrada no `CHANGELOG.md` (sem citar fase futura pelo código:
   `cobertura-changelog.test.ts`); entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em LINGUAGEM DE
   OPERADOR e o efeito real. Por exemplo:
   - pela senha de acesso, o gestor volta a ver o relatório ao vivo, com as abas de filial e o filtro de período, sem
     nomes de pessoas;
   - o relatório ao vivo pela senha se atualiza sozinho a cada minuto enquanto a aba estiver aberta;
   - para quem entra com a sua conta, o relatório continua igual.

   Nunca "nada mudou".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit que toca `src/**`, `scripts/**` ou `supabase/**`, gravado no
   `PLAN-F68B.md`. Depois dele, só `docs/**` e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo:
   - logo antes: o "antes" refeito;
   - as migrations da EXPANSÃO, uma a uma. Depois de cada uma: o md5 de cada função nova = o do CI; as outras e todas as
     policies byte a byte;
   - depois: **a prova viva** (decisão 8): as leituras como `anon` pelo HTTP, com a senha de fixture do ensaio; o pior
     caso de cada leitura medido contra os 3 s; a diagonal por linha; a equivalência de ponta a ponta (md5 do snapshot da
     porta = md5 do snapshot do operador projetado, decisão 10); o catálogo das duas exceções; o `notify pgrst`; os
     advisors; as 13 checagens iguais; o conferidor com 0 recusadas;
   - a migration de CONTRAÇÃO no ensaio vem só depois do deploy (passo 9), junto com a de produção.

   Divergiu? Rollback no ensaio, na ordem escrita, causa raiz, e o ciclo de novo, com a correção em migration NOVA.
6. **Em PRODUÇÃO**, dentro de 24 h do commit das migrations, as da EXPANSÃO com as mesmas provas de catálogo, migration a
   migration. Depois da última:
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o velho: prova que o banco novo não o
     quebra);
   - o conferidor contra PRODUÇÃO (a conta do smoke, só contagens) com 0 recusadas;
   - a chamada HTTP de um pedido de leitura com a chave `anon` e um token INVÁLIDO: a recusa, sem escrita;
   - os advisors; as 13 checagens iguais; a paridade ensaio × produção do catálogo.

   Smoke, conferidor ou checagem reprovou? Rollback imediato em produção, antes do diagnóstico, sem merge, com o registro
   no topo do relatório.
7. Ata e `docs/RELATORIO-F68B.md` com o que já dá para escrever. O PR sai do rascunho. Merge com os dois checks verdes,
   logo depois das provas.
8. **O deploy e a conferência, só leitura**:
   - `/api/saude` com `1.77.0` e o commit do merge;
   - o smoke com o mapa de rotas e 0 falha;
   - **a régua do operador**: o md5 do snapshot ao vivo do operador, com a conta do smoke, para os mesmos períodos e
     filiais do "antes" = o do "antes" (decisão 11).
9. **A prova com a senha de prova** (decisão 8 e 30/11-2), em PRODUÇÃO, logo depois do deploy: criar a senha; abrir a
   porta pelo HTTP; para cada combinação medida, o md5 do snapshot pela porta (montado pela fonte da porta, projetado) =
   o md5 do snapshot do operador projetado pela mesma lista; o pior caso de cada leitura contra os 3 s; a página
   `/r/<slug>/relatorios/<filial>` do app no ar com o cookie da sessão responde 200, e o HTML não traz nenhuma chave de
   pessoa nem id; `encerrar`; revogar a senha; conferir as contagens de senhas por formato = as do "antes".
10. **A CONTRAÇÃO** (decisão 12), nos dois bancos, ensaio primeiro: remeça a janela (`registrar_tentativa_senha` pelo
    `service_role` ainda em 16); o backup que a decisão 12 mandar; a migration; o catálogo (as duas não existem; nada mais
    mudou); as 13 checagens; o smoke de novo.
11. **A Parte B** do `saude.yml` disparada à mão:
    - a deriva sem pendente;
    - as 13 checagens iguais aos números travados;
    - qualquer número maior, ou achado novo, é bloqueio (ver "Bloqueios").

    Nenhuma captura de tela de produção.
12. Um PR SÓ de documentação com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.77.0` vai no merge dele,
    o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - a lista das senhas por empresa (`queries/admin.ts`, `listarSenhasAcesso`), o formato da senha visível na tela,
    `profiles`, `membros`, `plataforma_admins` (**F69**);
  - a empresa da sessão, o seletor, a empresa escolhida ao criar a senha (**F70**);
  - o `CLAUDE.md` da raiz (**F71**); o piso e a sua revogação (**F72**); o piloto, o WAF e a senha só do smoke (**F73**).
- **O que esta ordem acrescenta:**
  - criar, revogar ou mudar qualquer senha além da senha de prova desta run: nem as 5 antigas, nem as que o Johnny tiver
    criado para os gestores;
  - pendências pelo visualizador (A5/F6A continua valendo);
  - mudar o que o relatório do OPERADOR mostra: a refatoração da fonte é invisível para ele;
  - RLS para `anon` em tabela de negócio; grant a `anon` em qualquer função além das duas portas; mudar o `rolconfig`
    de `anon`;
  - qualquer policy existente (md5 byte a byte); as `rel_*_filiais` (as auxiliares as CHAMAM, não as recriam);
  - Storage, Realtime;
  - `update`/`delete`/backfill de negócio em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F68, R-ACC-95, ou pôr
    exceção nominal sem motivo;
  - `.github/workflows/**` além da linha `52` do `ci.yml`, e a proteção da `main`;
  - dependência nova, `.env*` (salvo o `.env.example`, decisão 13), `scratchpad/`, `Claude outputs/`, os PRs do
    dependabot, o Gerenciador de Credenciais do Windows.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos; `npm run contraste` e `npm run
   verificar:actions` verdes; no CI, `banco-sem-docker` verde com todos os roteiros, o injetor e o `db:types:diff`.
2. `docs/PLAN-F68B.md` tem: os 20 fatos remedidos; as tabelas-verdade das leituras, da montagem e das travas, sem linha sem
   destino; a lista branca das leituras; as vinte decisões; a ordem das migrations e a ordem de rollback. Ele é anterior ao
   primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
3. O "antes" existe nos dois bancos, tirado antes de qualquer apply, com a régua do operador (decisão 11). Só números,
   nomes e textos de esquema, configurações e hashes.
4. As migrations começam na `0213`, com cabeçalho de classe validado, rollback no rodapé e `db:lock` no mesmo commit. A
   recriação de `relatorio_publico_dados` está em `RECRIACOES_AUTORIZADAS` com motivo. Não há `update`/`delete`/backfill
   de negócio, policy existente tocada, `cascade`, DDL dinâmica nem nome-sem-prefixo repetido.
5. **As duas exceções de `anon`** continuam as únicas, nos dois bancos; as auxiliares não são executáveis por ninguém além
   do dono; o par do catálogo continua sabendo ficar vermelho.
6. **A montagem é uma**: `getSnapshotRelatorioV2` recebe a fonte; os módulos da montagem não importam `@/lib/supabase/*`
   (salvo tipo) nem criam client; a fonte do operador não mudou consulta nenhuma (o diff dela é só mudança de lugar).
7. **As leituras da porta**: cada uma é um pedido nominal da lista fechada; a empresa vem da sessão; todo id recebido é
   filtrado pela empresa da sessão (provado no CI com id de outra empresa → nada volta, sem erro distinguível); nenhuma
   coluna de pessoa é selecionada (trava SQL); a saída passa pela lista da seção nova (trava TS↔SQL); o tamanho e o cursor
   são validados.
8. **O teto**: o pior caso de cada leitura, como `anon` pelo HTTP, medido no ensaio e em produção, abaixo de 3 s (ou a
   decisão 6 aplicada e medida), com a régua escrita antes de medir.
9. **O navegador não recebe** nome de pessoa nem id interno da porta: a página do ao vivo projeta por
   `LISTA_DO_SNAPSHOT` antes de renderizar (provado na mesa e no HTML do app no ar).
10. **A equivalência**: por construção (critério 6), leitura a leitura no CI (decisão 10), e de ponta a ponta no ensaio e
    em produção, com o md5 igual em todas as combinações medidas.
11. **Nada mudou para o operador**: o md5 do snapshot ao vivo dele igual antes e depois, nos dois bancos (decisão 11); md5
    de todas as policies igual; as funções fora da fase byte a byte; o smoke com 0 falha; o conferidor com 0 recusadas; as
    13 checagens nos números travados.
12. **A rota**: `/r/<slug>/relatorios/geral` e `/r/<slug>/relatorios/<filial-da-empresa>` com a sessão mostram o ao vivo;
    filial de outra empresa ou inexistente dá 404; sem sessão, a entrada da mesma empresa. O `ViewerAutoRefresh` funciona
    na árvore pública (mesa) e não existe mais em `(app)`.
13. **`isolamento_viewer.sql` estendido verde**, com todos os casos da decisão 9.
14. **A senha de prova** (30/11-2): criada, usada e revogada na run; as senhas por formato no fim = as do "antes"; o valor
    dela não aparece em arquivo, commit, evidência, log nem relatório; a trilha tem os dois eventos (criada, revogada).
15. **A contração**: a janela remedida (16) antes do apply nos dois bancos; `registrar_tentativa_senha` e `senha_tentativas`
    não existem nos dois bancos; o backup da decisão 12 feito ou o porquê escrito; `view-cookie.ts`, `wap_view` e
    `VIEW_SESSION_SECRET` fora de `src/`, `scripts/`, `.env.example` e `ci.yml`; `VIEW_SESSION_SECRET` fora da Vercel, ou
    o comando exato no topo do relatório.
16. **O ramo morto**: `(app)/relatorios/**` sem ternário do visualizador; o diff declarado linha a linha.
17. Os advisors de segurança não ganharam nada que não esteja declarado. A paridade ensaio × produção do catálogo fecha.
18. O rollback da expansão está em `supabase/rollback/F68B-desfaz.sql`, foi ensaiado no Postgres do CI, e a ordem (revert do
    app primeiro) está escrita. A contração tem o seu destino escrito (decisão 12). Os rollbacks F62 a F68 foram medidos
    com a F68B no lugar.
19. A decisão sobre o injetor está na ata. As mutações entraram e são detectadas pelo cenário nomeado. O teto está no
    número exato (197 → N), com o porquê datado, e a quarentena abaixo de ⅓.
20. `database.ts` mudou SÓ no que esta fase mudou (as funções novas; a saída das peças velhas), e `db:types:diff` está
    verde.
21. Os documentos estão feitos: a ficha F68B reescrita, as notas F69/F70/F71/F73, a MATRIZ (F68B), o `ADR-002` §21, o
    `RUNBOOK-BANCO.md` (Anexo F68B), os aninhados tocados, a ajuda, os inventários, os índices e a ata.
22. Nenhuma dependência nova. Ficaram intocados `.github/workflows/**` (salvo a linha `52` do `ci.yml`), o `CLAUDE.md` da
    raiz, as policies, `queries/admin.ts` e as senhas (salvo a de prova). Nenhum número de linha de base subiu.
23. `package.json` em `1.77.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.77.0` foi publicada no merge
    do PR de documentação; se não, o motivo e o comando estão no topo do relatório.
24. As sabotagens A a J estão com saída real em `docs/f68b-evidencias/`.
25. Nenhum dado real (nome, e-mail, id, patrimônio, rótulo de senha, hash, token, senha, texto de linha, a `amostra` das
    checagens, o JSON de um snapshot de produção — nem de fixture copiada de produção) em migration, teste, roteiro,
    evidência ou log. Da produção, só números, nomes de esquema, textos de esquema e hashes. Ninguém abriu o `.env.local`.
26. `docs/RELATORIO-F68B.md` segue o padrão F45 a F68, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. A suíte completa (`npm run test`, mais de 9.100 casos) e `npm run build` rodam uma vez,
antes de congelar o SHA, e de novo só se o código mudar depois disso. Tudo o que é SQL (roteiros, injetor, `db:types:diff`)
passa pelo `banco-sem-docker` do PR, e cada push custa CI numa cota apertada: agrupe os pushes. Se algo falhar, corrija a
causa raiz.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada
disto:
- alargar exceção para caber um caso que devia reprovar (a lista de `anon` tem DOIS nomes, e só);
- trocar detecção por `skip`;
- afrouxar um catálogo, o classificador, a guarda de topo, R-ACC-95, a lista branca ou a fronteira;
- subir a linha de base;
- mudar uma asserção existente sem a declaração no relatório (as da fronteira mudam de sentido com a montagem na árvore
  pública: declare cada uma);
- pôr uma coluna de pessoa "só por enquanto" numa leitura, ou devolver o client administrativo para "fazer caber nos 3 s".

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Falha persistindo depois de umas 3
tentativas: mude de abordagem e registre a troca.

A ordem dos portões: as travas e o CI verdes liberam o apply no ensaio. O ensaio com a prova viva e a equivalência limpas
libera o apply de produção. Produção com o catálogo, o smoke e o conferidor limpos libera o merge. A régua do operador
igual e a prova com a senha de prova depois do deploy liberam a contração. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f68b-evidencias/`:
- **Sabotagem A, a diagonal por linha.** Uma auxiliar sem o filtro de empresa sobre os ids recebidos: o roteiro acusa (id
  de outra empresa passa a voltar).
- **Sabotagem B, a pessoa que entra.** Uma coluna de pessoa acrescentada a uma leitura (no SELECT da auxiliar, ou na
  lista do SQL, ou na do TS): a trava SQL, a TS↔SQL e o roteiro de minimização acusam.
- **Sabotagem C, a terceira porta.** Grant a `anon` numa auxiliar: o par do catálogo acusa pelo nome.
- **Sabotagem D, a filial de fora.** Um pedido de leitura com a filial de outra empresa (por slug e por id): a mesma
  recusa da filial inexistente; tirando a conferência, o roteiro acusa.
- **Sabotagem E, a página sem projeção.** A página do ao vivo renderizando o snapshot sem `LISTA_DO_SNAPSHOT`: a mesa
  acusa (a prop leva id ou chave de pessoa).
- **Sabotagem F, a montagem com client.** Um `import` de `@/lib/supabase/server` num módulo da montagem, ou a fonte do
  operador alcançada pela árvore pública: a fronteira acusa.
- **Sabotagem G, a equivalência que mente.** Uma leitura da porta que ordena ou pagina diferente da do operador: a
  equivalência leitura a leitura acusa.
- **Sabotagem H, a sessão.** Os pedidos de leitura com sessão vencida, encerrada ou de senha revogada: recusados; tirando
  a conferência, o roteiro acusa.
- **Sabotagem I, o `exception` engolido.** Um bloco `exception` em `relatorio_publico_abrir`: a trava de mesa nova acusa.
- **Sabotagem J, o rollback.** `F68B-desfaz.sql` devolve o catálogo à impressão de antes da `0213`. Os rollbacks F62 a F68
  com a F68B no lugar, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - funções e `security definer` em `public`; executáveis por `anon` (2 → 2); o universo de `definer_sem_tenant`;
  - policies (md5, iguais);
  - advisors por nível e nome;
  - senhas por formato (iguais ao "antes" no fim);
  - o pior caso de cada leitura como `anon`;
  - o md5 do snapshot do operador (igual) e o da porta (= o do operador projetado);
  - as 13 checagens; o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F68B no §7 do plano, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o código existente, os moldes);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. Notas de andamento são bem-vindas,
junto com a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder
andar sem mim, e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **30/11-1, as leituras pela porta**: a montagem fica no servidor, uma só para o operador e a porta. A porta serve as
  linhas que o relatório já lê, sem coluna de pessoa, com os ids que a montagem precisa. O navegador não recebe id.
- **30/11-2, a senha de prova**: o agente cria uma senha de prova em produção pela função de gestão, em nome da conta dev
  do Johnny e com a trilha da tela, prova o ao vivo e revoga a senha na mesma run. As senhas dos gestores são do Johnny.
- **Herdadas, aplicadas aqui**: 19/11-1/2/3; 13/11-1 ("dev sou só eu"); 13/11-2 (expandir e contrair); 13/11-3 (o #84
  travado, nada de consertar dado); F67 (a empresa da operação até a F70; a trilha com a empresa ALVO).

**As vinte decisões que esta fase precisa tomar por escrito:**
1. **A fonte de leitura.** A proposta: um tipo `FonteRelatorio` com um método por leitura do censo (fato 11), devolvendo as
   linhas já na forma que a montagem consome. `getSnapshotRelatorioV2(fonte, recorte, filialSlug, empresa, periodo,
   incluirPendencias)`. A fonte do operador nasce de `fonteDoOperador(client)` e guarda as consultas de hoje sem mudar
   nenhuma. A fonte da porta nasce de `fonteDaPorta(slug, sessao)`. Decida onde cada uma mora (a proposta: a montagem
   segue em `queries/relatorios/`, sem client; a fonte do operador ao lado; a da porta em `src/lib/relatorios/`, junto de
   `porta-sessao.ts`), e escreva a regra num aninhado.
2. **A fronteira nova.** A árvore pública passa a importar a montagem. A proposta: a trava passa a ser "o fecho de runtime
   da árvore pública não alcança `supabase/admin`, `supabase/server`, `acesso.ts` nem a fonte do operador; nenhum módulo do
   fecho cria client; só `publico.ts` chama o banco, só as duas portas". E, nova: "nenhum módulo da montagem importa
   `@/lib/supabase/*` em runtime". A premissa velha sai do arquivo, com a data.
3. **O nome e a forma dos pedidos.** A proposta: um pedido por leitura, com nome nominal (`ler_estado_asof`,
   `ler_ativos_atuais`, …: decida o padrão) na lista fechada, `p_args` validado por dentro (tipos, faixas, tamanho máximo
   de lista de ids, cursor). A resposta é `{"ok": true, "linhas": [...], "proximo": <cursor|null>}` e as recusas são as da
   F68. A lista fechada continua explícita: nada de pedido genérico com tabela ou coluna por parâmetro (proibido pelo
   `CLAUDE.md`).
4. **A lista branca das leituras.** A proposta: uma seção `leituras` em `LISTA_BRANCA_PORTA`/`k_lista`, uma lista por
   pedido, com os ids permitidos e o motivo de cada um. Os ids só existem do banco ao servidor Next: a página do ao vivo
   projeta o snapshot por `LISTA_DO_SNAPSHOT` (a mesma dos gerados) antes de passar qualquer prop a componente, então o
   payload RSC não leva id nem pessoa. Escreva no ADR §21 o que muda para quem tem uma sessão e chama a porta direto com a
   chave `anon` (recebe ids; não recebe pessoa).
5. **Pessoa não computada.** As auxiliares não selecionam coluna de pessoa (fato 12, completado); a fonte da porta as
   entrega como `null`; a montagem já sabe lidar com `null` nesses campos (confira cada uso: `colaborador || setor ||
   null`, o autor da anotação). A anotação sai com texto e data, sem autor. O texto livre segue a decisão 7 da F68 (sai, e
   fica declarado em "o que este relatório NÃO prova").
6. **O teto de 3 s.** Escreva a régua antes de medir (proposta: o pior caso de cada pedido, n ≥ 10, no Consolidado e na
   maior filial, com o período mais longo que a porta aceita e as datas da série do estado, abaixo de 2,5 s no ensaio e em
   produção). Meça pelo HTTP, como `anon`. Se algum passar:
   - primeiro pagine ou divida o pedido;
   - depois, se a documentação do PostgREST e uma medição no ensaio confirmarem que o `statement_timeout` posto na função
     sobe além do teto do papel, use-o com um valor escrito e só onde precisar;
   - nunca mude o `rolconfig` de `anon` nem devolva o client administrativo.

   Investigue também a cauda de 3,2 s do as-of (fato 15: `EXPLAIN` no ensaio, com o mesmo argumento), e escreva a causa se
   achar.
7. **O período na porta.** A proposta: os mesmos atalhos e o mesmo intervalo livre do operador (paridade), validados duas
   vezes. No servidor, por `resolverPeriodo`. No banco, porque quem chama a porta direto escolhe o período: `de ≤ ate`,
   datas válidas, e um teto de duração escrito a partir da medição da decisão 6.
8. **A prova viva no ensaio e a prova em produção.**
   - No ensaio: uma senha de fixture (criada e revogada no próprio ensaio), as leituras pelo HTTP como `anon`, a
     equivalência de ponta a ponta, a diagonal, a sessão revogada. Nada fica no ensaio além das contagens que o contador e
     a faxina já fazem (declare).
   - Em produção (30/11-2): a senha de prova nasce pela `senha_acesso_criar`, chamada numa transação com as claims da
     conta dev do Johnny (o molde da prova conta a conta da F66), com o rótulo "prova F68B (agente)". A trilha é gravada
     como a tela gravaria (`senha_criada` e, no fim, `senha_revogada`, só o rótulo). O valor da senha é gerado na hora,
     aleatório (≥ 24 caracteres), e não vai para arquivo, commit, evidência, log nem relatório: ele vive só nas chamadas
     da prova. Abrir a porta em produção (o contador e a sessão são escrita) fica autorizado SÓ para esta senha. No fim,
     `encerrar`, revogar e conferir as contagens.
   - Se a criação for recusada (teto de 5 cheio, classificador, guarda): não force, não mexa em outra senha. A prova
     positiva em produção vira o roteiro do Johnny no topo do relatório.
9. **`isolamento_viewer.sql` estendido.** No mínimo, para os pedidos novos:
   - a sessão de A com o slug de B é recusada;
   - a filial de B pedida com a sessão de A recebe a recusa da filial inexistente;
   - um id de B passado com a sessão de A não volta (o resultado é o mesmo de um id inexistente);
   - a sessão vencida, a encerrada e a de senha revogada são recusadas;
   - nenhuma chave de pessoa em resposta nenhuma (percorrendo o jsonb), com fixture que TEM pessoa nas linhas;
   - argumento fora da faixa (período invertido, lista de ids acima do teto, cursor inválido) é recusado;
   - um pedido fora da lista fechada continua recusado.
10. **A equivalência, em três camadas.**
    - Por construção: a mesma montagem (critério 6).
    - Leitura a leitura, no CI: para cada pedido, a saída da porta = as linhas da consulta do operador (como
      `authenticated`, membro da empresa) menos as colunas de pessoa, na mesma ordem e na mesma página.
    - De ponta a ponta, no ensaio e em produção: o md5 do snapshot montado pela fonte da porta e projetado por
      `LISTA_DO_SNAPSHOT` = o md5 do snapshot montado pela fonte do operador (a conta do smoke), com as colunas de pessoa
      anuladas e projetado pela mesma lista. As combinações: o Consolidado e cada filial, com dois períodos fechados no
      passado (a semana útil anterior e um mês fechado; decida). Rode as duas pontas no mesmo minuto. Se o dado andar entre
      elas, repita. Na evidência, só o md5 e o tamanho de cada combinação.
11. **"Nada muda para o operador".** A régua é o md5 do snapshot ao vivo do operador (decisão 10, as mesmas combinações),
    com a conta do smoke. Ela é tirada pelo código da `main` antes do primeiro commit de código, de novo pelo código da
    branch no ensaio, e de novo em produção depois do deploy. Os três precisam ser iguais (com o dado parado nos períodos
    fechados; se não estiver, explique com contagem). Mais: md5 das policies e das funções fora da fase, o smoke, o
    conferidor, as 13 checagens.
12. **A contração no banco.** Uma migration própria, `DESTRUTIVA`, depois do deploy, com a janela remedida (16) em cada
    banco logo antes do apply. Ela faz o `drop function registrar_tentativa_senha(...)` e o `drop table senha_tentativas`.
    As 7 linhas de `senha_tentativas` (fato 9) são do contador antigo (janela de 60 s, com a origem): decida pela
    disciplina da F63 se vão para `backups_migration` ou se a regra permite descartar o que não tem valor depois da janela,
    e escreva o porquê. Os catálogos (`catalogo_policies`, `catalogo_secdef`, `k_sem_select`, `empresa_no_vocabulario`) e
    `F68-desfaz.sql` passam a refletir a ausência delas: o rollback da F68, rodado depois da F68B, não pode recriar o que
    a F68B derrubou, nem quebrar por não achar. Escreva o encadeamento.
13. **A contração no app e no ambiente.** `view-cookie.ts` sai, e o proxy deixa de apagar o `wap_view` (nenhum é válido
    desde 20/11; o cookie órfão morre sozinho). `VIEW_SESSION_SECRET` sai do `.env.example`, da linha `52` do `ci.yml` e
    da lista de `observabilidade-linha.test.ts`. Na Vercel, remova pela CLI (`vercel env rm VIEW_SESSION_SECRET` em cada
    ambiente em que existir, depois de listar só os NOMES). Sem permissão ou sem CLI, o comando exato vai no topo do
    relatório. O `INVENTARIO-CREDENCIAIS.md` registra a saída.
14. **O `ViewerAutoRefresh` e a memória do "Ao vivo".** Ele sai de `(app)` e vive na árvore `/r/**`. O intervalo (60 s)
    e o comportamento da F50 ficam, com o teste de interação (`*.dom.test.tsx`). Escreva o custo: cada aba aberta refaz
    todas as leituras por minuto. Meça quantas chamadas uma página gera, e confira se o teto do contador da porta pesa
    sobre os pedidos de leitura (a F68 aplica o contador só em `abrir`: confirme).
15. **O ramo morto.** Os ternários do fato 14 saem. A proposta: `resolverAcessoRelatorio` segue devolvendo o operador e as
    páginas deixam de testar o modo; os componentes mantêm a prop `ehOperador` (a porta a usa com `false`). O diff é só
    remoção.
16. **O smoke.** O mapa de rotas ganha `/r/<slug>/relatorios/geral` sem cookie → a entrada da mesma empresa, e um pedido
    de leitura com token inválido → a recusa, sem escrita. Não há prova positiva agendada (a senha só do smoke é da F73).
17. **O injetor**: uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As candidatas: o filtro
    de empresa tirado de uma auxiliar; uma coluna de pessoa numa auxiliar; grant a `anon` numa auxiliar; a conferência da
    filial tirada de um pedido; a validação de período tirada; a sessão revogada aceita num pedido de leitura. Teto novo
    exato (197 → N), ou a ata diz por que não entrou.
18. **A forma das respostas.** Cada pedido tem a sua forma Zod estrita em `publico.ts` (ou em `queries/formas/`, nominal
    na fronteira), reaproveitando as formas `LEITURA_*` da F58 com os campos de pessoa nulos. O conferidor de formas ganha
    os pedidos novos (as leituras da porta conferidas contra o dado de PRODUÇÃO, só contagem), se o desenho dele permitir
    chamar a porta; se não, escreva por quê.
19. **"`abrir` sem `exception`"** (fato 19): a trava de mesa sobre o corpo vigente, com a sabotagem I.
20. **O que a página faz quando a porta falha.** A proposta: a mesma regra de hoje da montagem. A série do estado degrada;
    o resto mostra o erro da porta (o boundary da F68), nunca um relatório pela metade sem aviso. Recusa da sessão leva à
    entrada; a da empresa leva ao 404.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **O ensaio continua pausado, ou o MCP não alcança um dos bancos** (fato 4). Tente o `restore_project` no ensaio, se a
  ferramenta existir, e espere `ACTIVE_HEALTHY`; confira de novo algumas vezes ao longo da run. Não procure token, não
  leia o Gerenciador de Credenciais, não abra o `.env.local`.
  - Se só o ENSAIO falhar: nada vai a produção sem o ensaio antes. Entregue tudo o que não depende de banco vivo, com o
    PR ABERTO e SEM merge, e ponha no topo do relatório o caminho B: as migrations na ordem, as provas, o rollback.
  - Se os dois falharem: o mesmo.
- **Uma leitura não cabe nos 3 s** depois da decisão 6 inteira: não ponha o pedido no ar. Entregue o resto, com aquela
  leitura degradando como a série do estado degrada hoje (se for decorativa) ou com o PR sem merge (se for essencial), e a
  medição no topo do relatório.
- **A equivalência diverge** em alguma combinação: é bloqueio do merge. Ache a leitura que diverge (a equivalência leitura
  a leitura existe para isso), corrija, e refaça. Não aceite "diferença pequena".
- **A régua do operador diverge** depois do deploy: rollback (revert + deploy primeiro), e a causa no topo do relatório.
- **Os números das checagens mudaram** depois da linha travada:
  - se foi a fase: rollback e bloqueio no topo;
  - se não foi (o dado de produção andou sozinho): registre os números (só número), não conserte nada, e declare na seção
    "o que este relatório NÃO prova".
- **A janela da contração não fechou** (`registrar_tentativa_senha` com mais de 16 chamadas do `service_role`): não
  aplique a contração. Investigue quem chamou (só pelo catálogo e por contagem), e deixe a migration no PR com o comando no
  topo do relatório.
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F68B-desfaz.sql` que o CI ensaiou. Esta é a única exceção ao "`execute_sql` só leitura", além da
  senha de prova (decisão 8) e da prova viva no ensaio. Se o app novo já estiver no ar, o revert do PR de código e o deploy
  vêm ANTES. Se o classificador barrar o rollback, não reformule: o comando exato vai no topo do relatório.
- **O lock não veio** (`lock_timeout`): registre e tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout
  nem mate sessões. Depois da terceira, pare o apply daquele banco: PR aberto sem merge, com o comando no topo do
  relatório.
- **Advisor de segurança novo** depois do apply, não declarado: se cita objeto desta fase, escalada do runbook e rollback
  antes do diagnóstico. Se não cita, é lint novo da Supabase sem relação com a fase: registre e siga.
- **O smoke ou o conferidor recusam** depois de um apply de produção ou do deploy: rollback daquele estado (revert +
  deploy primeiro, se o app novo estiver no ar), PR sem merge ou correção por PR novo, e a causa no topo do relatório.
  Não tente consertar na mesma run.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (apply em produção, a senha de prova, a chamada HTTP com a
  chave `anon`, merge, push de tag, disparo de workflow, rollback, `vercel env rm`): registre, não repita, não reformule,
  siga no que não depende dela e ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Aqui já há
cinco divergências medidas de saída (fato 20), e elas vão no relatório. Declare também o que este prompt acrescenta à
ficha: a fonte de leitura e a montagem única (30/11-1); os ids até o servidor e a projeção antes do render; a senha de
prova em produção (30/11-2); a régua do operador por md5; a trava "`abrir` sem `exception`"; a linha `52` do `ci.yml`.

# Git e segurança
- **Branch** `f68b-ao-vivo-pela-porta`, com commits pequenos e frequentes: o git é o jeito de desfazer depois, porque o
  desfazer do Claude Code não cobre comandos de shell. Mensagens em pt-BR no padrão conventional (`docs(f68b): …`,
  `test(f68b): …`, `feat(f68b): …`, `refactor(f68b): …`, `fix(f68b): …`, `chore(f68b): …`).
- **Documentação primeiro.** Commite também esta ordem (`docs/prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`)
  num commit de documentação. O `PLAN-F68B.md` vem antes do primeiro commit que toca `supabase/`, `src/` ou `scripts/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas;
  2. a fonte do operador (`refactor`), com a régua do operador conferida;
  3. as migrations da expansão, um commit por migration, com `db:lock`;
  4. `isolamento_viewer.sql`, a equivalência leitura a leitura, o catálogo, o rollback;
  5. o app da porta: a fonte da porta, a página, o `ViewerAutoRefresh`, a fronteira, o ramo morto;
  6. a migration de contração e a contração no app, com os catálogos;
  7. o smoke e o injetor;
  8. os documentos;
  9. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge só acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - as migrations da expansão estão aplicadas nos dois bancos, com as provas e a equivalência;
  - o conferidor deu 0 recusadas e o smoke 0 falha em produção.

  A migration de contração vai no mesmo PR (o CI a roda), e é aplicada nos bancos depois do deploy. A evidência
  pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada em qualquer banco, `supabase db push`, `migration repair`, `db reset
  --linked`, reescrever `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica,
  `update`/`delete`/backfill, mudar o `rolconfig` de `anon`;
- **nos bancos vivos:** `db:seed`, `db:reset` ou `carga`; em PRODUÇÃO, chamar `relatorio_publico_abrir` fora da prova
  com a senha de prova, ou qualquer RPC que escreva fora do apply, do rollback autorizado e da senha de prova; tocar
  qualquer senha além da de prova; imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio, rótulo de senha,
  hash, token, senha, a `amostra` das checagens, o JSON de um snapshot ou texto de linha (nem em log, nem em evidência,
  nem na resposta);
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09);
  ler o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha. A chave
  `anon` é pública por desenho, mas também não vai para evidência: use-a, não a imprima;
- **no repositório:** mexer na proteção da `main` ou nos workflows (salvo a linha `52` do `ci.yml`), instalar dependência,
  mexer nos PRs do dependabot, subir número da linha de base, editar o `CLAUDE.md` da raiz.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao
criar um subagente, passe o modelo:
- **haiku**: mapear e ler código, o censo das leituras (fato 11), buscar referências das peças velhas, resumir logs do CI;
- **sonnet**: escrever testes e roteiros a partir de um desenho já escrito, a equivalência leitura a leitura, a
  documentação (fichas, MATRIZ, ADR, RUNBOOK, ajuda, inventários) depois do código congelado;
- **opus**: a revisão adversarial final e o cético.

O desenho da fonte, as auxiliares SQL, a recriação de `relatorio_publico_dados` e a página da porta ficam com você,
sequenciais: eles se cruzam. Em paralelo, só com conjuntos DISJUNTOS de arquivos.

O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, configurações, textos de esquema e hashes (nunca valores de linha, nunca a
  `amostra` das checagens, nunca o JSON de um snapshot, nunca o texto de um log de erro);
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver. Ele trabalha até terminar a parte dele,
  roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

As frentes de exploração:
- (a) **o censo das leituras** e a classificação da montagem (fatos 11 a 13);
- (b) **a porta de hoje e as travas** (fatos 6, 7 e 18);
- (c) **as peças velhas** (fatos 9 e 10);
- (d) **a documentação oficial** (regra 6): PostgREST (*Hoisted Function Settings*), PG 17, Supabase, Next 16;
- (e) **os bancos, só leitura**: o "antes" (Frente A).

Escreva `docs/PLAN-F68B.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente G, passo 3), uma revisão adversarial em contexto limpo, numa rodada só. Subagentes leem o
código pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F68B.md` e os 26 critérios, e listam todas as lacunas de
correção e de requisito com arquivo:linha, evidência e severidade (estilo fica de fora). Um subagente opus cético tenta
refutar só os achados críticos e altos. Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Algum caminho da árvore pública alcança `supabase/admin`, `supabase/server` ou a fonte do operador, por import direto,
  indireto ou dinâmico? Algum módulo da montagem cria client?
- Alguma auxiliar aceita id sem filtrar pela empresa da sessão? Alguma resolve a filial sem conferir a empresa? Alguma
  aceita a empresa do chamador?
- Alguma coluna de pessoa é lida, mesmo que descartada depois? A anotação sai com autor por algum caminho?
- O payload RSC da página do ao vivo leva id ou chave de pessoa? Algum componente recebe o snapshot antes da projeção?
- Alguma leitura passa de 3 s no pior caso que a porta aceita? O período e o tamanho são validados no banco, não só no
  servidor?
- A fonte do operador mudou alguma consulta (filtro, ordem, colunas, página)? O md5 do operador está igual em todas as
  combinações?
- A equivalência compara o que deve (as mesmas filiais, os mesmos períodos, a mesma projeção)? Pode passar por acaso?
- A senha de prova: o valor aparece em algum arquivo, commit, evidência, log, saída de comando ou relatório? Ela foi
  revogada? Alguma outra senha foi tocada?
- A contração: a janela foi remedida nos dois bancos logo antes? O `F68-desfaz.sql` continua coerente? Sobrou referência
  às peças velhas?
- O `ViewerAutoRefresh` multiplica chamadas de um jeito que tranque a porta?
- O rollback: o revert vem antes do `F68B-desfaz.sql`? O CI ensaiou?
- Alguma sabotagem prova só o caminho feliz? Alguma evidência tem valor real de linha?
- Algum arquivo fora do escopo foi tocado (policies existentes, `queries/admin.ts`, as senhas, workflow além da linha
  `52`, o `CLAUDE.md` da raiz, as `rel_*_filiais`)?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F68B.md`, em pt-BR, no padrão dos relatórios F45 a F68, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se o apply, a contração, o merge, a tag ou a remoção de `VIEW_SESSION_SECRET` da Vercel ficaram pendentes, os comandos
  exatos vêm PRIMEIRO (o caminho B completo, se o MCP faltou);
- **o rollback**, sempre: o revert do PR de código + o deploy, e depois o bloco de `F68B-desfaz.sql`; e o que a contração
  permite ou não desfazer;
- **as senhas dos gestores** (ainda pendente da F68, se continuar): criar em Administração › Senhas de acesso, testar numa
  janela anônima (agora o ao vivo aparece, sem nomes), revogar as 5 antigas, mandar o endereço e a senha aos gestores;
- **a conferência dele**: numa janela anônima, com uma senha nova, o ao vivo do Consolidado e de uma filial, o filtro de
  período, a atualização sozinha; e, logado, `/relatorios/geral` igual a antes, com nomes;
- conferir `/api/saude` com `1.77.0` e, no dia seguinte, a Parte B do `saude.yml`, com a deriva limpa e as 13 checagens nos
  números travados;
- o `git diff v1.76.0 v1.77.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F69**; o diagnóstico do #84 continua como entrega avulsa; o seed de duas empresas
  continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada, a começar pelas cinco já conhecidas;
- as decisões do Johnny e as vinte decisões da fase (aponte `DECISOES.md`);
- as tabelas-verdade das leituras, da montagem e das travas, e a lista branca das leituras;
- o pior caso de cada leitura como `anon` (a régua escrita antes, os números depois);
- a equivalência (as combinações, os md5 iguais) e a régua do operador (antes, branca, depois);
- a prova com a senha de prova (o que foi feito, as contagens antes e depois; nunca o valor);
- a contração (a janela, o backup ou o porquê, o catálogo depois);
- o conferidor e o smoke; as 13 checagens antes e depois; as sabotagens com saída real; a contagem final;
- os 26 critérios autoverificados;
- **uma tabela de tempo**: início e fim de cada frente e de cada passo da Frente G (o horário do comando `date`), e quantas
  vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (o ao vivo pela porta no ar; as peças velhas
  fora; nenhum gestor entra até o Johnny criar as senhas, se ainda não criou);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que um gestor de verdade usa o ao vivo em produção (a prova foi com a senha de prova, revogada);
  - que uma segunda empresa real lê pela porta (não há segunda empresa nos bancos vivos; provado no CI);
  - que nenhum nome passa pelo TEXTO LIVRE (a decisão 7 da F68);
  - que o ao vivo cabe nos 3 s com o dobro do dado de hoje (medido com o volume de hoje: fato 5);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F69**: a lista das senhas por empresa, com o formato visível; a plataforma na gestão das senhas de outra empresa;
- **F70**: a empresa escolhida ao criar a senha; a empresa da sessão;
- **F71**: as frases do `CLAUDE.md` da raiz (o visualizador, o mapa sem `src/app/r/**`, os aninhados novos);
- **F73**: a senha só do smoke (a prova positiva da porta em produção, agendada); a WAF;
- **o diagnóstico do #84** (entrega avulsa); **o seed com duas empresas** (16/11-4);
- **Backlog** (das fases anteriores, sem mudança): o conta a conta com as memberships desativadas; os caminhos sem
  `.max()` e os pares de tetos da F66B; `movimentacoes.itens_faltantes`; o `savepoint` por linha na RPC do import; a
  paginação keyset; derrubar `profiles.papel`/`ativo`; o WARN `multiple_permissive_policies` de `pendencias_item`; a
  retenção dos backups antigos; `senha_testada` no vocabulário da trilha (F29); a URL sem rota em `/r/**` cai na 404 da
  raiz; `scripts/smoke-f19.mjs` segue o 308.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas
em pt-BR.

# Idioma
- Narrativa, plano, ata, relatório e comentários em pt-BR.
- Domínio em português sem acento (`porta`, `sessao`, `leitura`, `fonte`, `montagem`); utilitários e infraestrutura em
  inglês, como o repositório já faz. Os nomes que o projeto fixou (`relatorio_publico_dados`, `isolamento_viewer.sql`,
  `fronteira-viewer.test.ts`, `ViewerAutoRefresh`) ficam como estão.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR: há teste que recusa termo de desenvolvedor.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build e npx tsc --noEmit limpos; docs/PLAN-F68B.md existe com as tabelas-verdade das leituras, da montagem e das travas; package.json em 1.77.0; docs/RELATORIO-F68B.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F68B reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR da fase e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0213+ aplicadas no ensaio e em producao, relatorio_publico_abrir e relatorio_publico_dados como as unicas funcoes executaveis por anon nos dois bancos, isolamento_viewer.sql estendido verde, o md5 do snapshot do operador igual antes e depois, o md5 da porta igual ao do operador projetado em todas as combinacoes medidas, a senha de prova revogada, registrar_tentativa_senha e senha_tentativas fora dos dois bancos, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha depois do deploy e a tag v1.77.0 publicada; (b) o apply ou a contracao de producao nao aconteceu (classificador, lock ou janela aberta): PR aberto sem merge ou contracao pendente, com o comando no topo do docs/RELATORIO-F68B.md; (c) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F68B.md; (d) uma leitura acima de 3 s, a equivalencia, a regua do operador, uma checagem, o conferidor ou o smoke reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F68B.md; ou (e) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F68B.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~20 minutos)

Esta fase **toca os dois bancos duas vezes**. A primeira só acrescenta: os pedidos de leitura da porta. A segunda, depois
do deploy, derruba as duas peças velhas que ninguém chama desde 19/11 (a contagem continua em 16, igual ao dia da F68).
Não há janela para esperar: ela já fechou.

O efeito visível, depois do deploy:
- quem entra por senha volta a ver o **relatório ao vivo**, sem nomes de pessoas, com as abas de filial, o filtro de
  período e a atualização a cada minuto;
- para você, logado, nada muda.

Este arquivo já está salvo em `docs/prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`, **sem commit**. O agente o
commita na branch da fase. O prompt cita os 20 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você
colar o bloco.

**1. Acorde o ensaio. É o passo que mais importa.** Às 12:55 de hoje ele estava **pausado** (o plano Free pausa projeto
parado). Abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em **Restore**; leva alguns minutos. Sem
ensaio, nada vai a produção, e a run termina com o PR aberto sem merge.

**2. As senhas dos gestores (pendente da F68).** Se quiser criá-las agora, crie **antes** de colar o prompt, ou deixe para
depois da run. Não crie nem revogue durante: o agente conta as senhas no começo e no fim. Deixe no máximo **4** senhas
novas ativas, para a senha de prova do agente caber no teto de 5.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Onde o projeto parou: 1.76.0, main em 159ef412 (PR #102); fora do git, só este arquivo.
type package.json | findstr version
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# Produção com a mesma versão, e o alarme #84.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE: é a conferência da fase.
node scripts/smoke/smoke-prod.mjs

# gh autenticado; e a CLI da Vercel, que o agente usa para tirar VIEW_SESSION_SECRET.
& "C:\Program Files\GitHub CLI\gh.exe" auth status
vercel whoami
```

Se `vercel whoami` falhar, tudo bem: a remoção de `VIEW_SESSION_SECRET` vira um comando no topo do relatório, para você
rodar depois.

**4. Configuração do Claude Code** (uma vez por máquina). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

O primeiro é o modelo padrão de subagente criado sem modelo (o prompt nomeia haiku, sonnet ou opus para cada um, e isso tem
prioridade). O segundo faz a sessão esperar o limite de uso resetar, em vez de falhar no meio. Em `/permissions`, nada pode
negar `git push`, `gh`, `node`, `npx tsx`, `vercel` nem as ferramentas do MCP da Supabase.

**5. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um (peça ao Claude Code). As ferramentas
  `execute_sql`, `apply_migration`, `list_migrations`, `get_advisors`, `get_logs`, `generate_typescript_types` e
  `get_publishable_keys` estão ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga (as travas nascem vermelhas, o `banco-sem-docker` roda
  algumas vezes, mais o PR de documentação e a Parte B).

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e a prova com a senha de prova leem o
   `.env.local`, que não vai para a worktree, e o prompt proíbe o agente de copiá-lo. Rode no diretório principal e não
   mexa no repositório enquanto a run durar.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M). `bypassPermissions` numa máquina com credencial de
   produção está fora de questão.
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais
   nova). Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal
   active" e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na
   tomada e de tampa aberta. Com a tampa fechada, ele dorme do mesmo jeito.

**Onde o classificador de segurança pode barrar:** no `apply_migration` em produção, na criação da senha de prova, na
chamada HTTP com a chave `anon`, no `vercel env rm`, no merge na `main`, no push da tag e no disparo da Parte B. Se barrar,
o agente registra, segue no resto e põe o comando no topo do relatório.

**Custo.** A parte cara é a refatoração da fonte (cerca de 25 leituras mudando de lugar sem mudar consulta) e a equivalência
em três camadas. A revisão adversarial é uma rodada só, com um cético opus só para os achados críticos e altos. Haiku faz o
censo e as buscas; sonnet escreve testes, roteiros e documentos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f68b
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O "antes" e o plano.** `docs/PLAN-F68B.md` com a tabela leitura a leitura, e `docs/f68b-evidencias/antes/` com as
   funções de `anon` (2), as senhas por formato, a janela (16), as 13 checagens e o md5 do snapshot do operador. Só
   números, nomes de esquema e hashes. **Se aparecer um nome, um e-mail, um patrimônio, um rótulo de senha, uma senha ou
   um pedaço de relatório ali, interrompa a sessão.**
2. **A refatoração do operador.** O commit `refactor(f68b)` com o md5 do snapshot do operador igual ao do "antes".
3. **O ensaio.** O pior caso de cada leitura como `anon` abaixo do teto, a diagonal por linha e o md5 da porta igual ao do
   operador.
4. **Produção e o merge.** O catálogo com as duas exceções e nada mais; o smoke e o conferidor limpos.
5. **Depois do deploy.** A régua do operador igual; a prova com a senha de prova (e a senha revogada); a contração.

### Ao voltar

1. **Execute o roteiro que está no topo do relatório**, a começar pelas senhas dos gestores, se ainda não criou. Numa janela
   anônima, com uma senha nova, abra o ao vivo do Consolidado e de uma filial, troque o período e espere um minuto para ver
   a atualização sozinha. **Nenhum nome de pessoa deve aparecer.**
2. Entre com a sua conta e abra `/relatorios/geral` e `/relatorios/gerados`: tudo igual a antes, com nomes.
3. Em Administração › Auditoria, confira os dois eventos da senha de prova ("prova F68B (agente)": criada e revogada), e
   que ela aparece como revogada em Senhas de acesso.
4. `git diff v1.76.0 v1.77.0 --stat`. Devem aparecer:
   - `supabase/migrations/0213_*` em diante, `supabase/migrations.lock.json`, `supabase/rollback/F68B-desfaz.sql` (e o
     `F68-desfaz.sql` ajustado à contração);
   - `supabase/tests/`: `isolamento_viewer.sql`, `f68b_rollback.sql`, a equivalência leitura a leitura e os catálogos;
   - `src/lib/queries/relatorios/**` (a montagem com a fonte), a fonte da porta, `src/lib/supabase/publico.ts`,
     `src/lib/relatorios/lista-branca-porta.ts`, `src/app/r/**`, `src/app/(app)/relatorios/**` (só remoção),
     `src/components/relatorios/viewer-auto-refresh.tsx`, `src/lib/supabase/proxy.ts`, `src/lib/types/database.ts`, as
     travas de mesa;
   - `.env.example` e a linha `52` do `.github/workflows/ci.yml` (só a saída de `VIEW_SESSION_SECRET`);
   - `scripts/smoke/smoke-prod.mjs`, `scripts/db/mutacoes.mjs`, `registry.ts`, `package.json`, `CHANGELOG.md`, `docs/**`.

   **Não** devem aparecer:
   - migration antiga alterada; policy nova ou reescrita em tabela existente; as `rel_*_filiais` recriadas;
   - `src/lib/queries/admin.ts`; o `CLAUDE.md` da raiz; outra mudança em `.github/workflows/**`;
   - `scripts/smoke/linha-de-base.json` com número que SUBIU; mudança de dependência no `package-lock.json`.
5. Abra `docs/f68b-evidencias/`: o pior caso das leituras, a equivalência, a régua do operador e a saída das sabotagens.
6. Rode você mesmo `npm run test` uma vez.
7. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o
   aprendizado e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas duas escolhas de hoje viraram as decisões 30/11-1 e 30/11-2**: a montagem fica no servidor, uma só para você e
   para o gestor, e a porta serve as leituras (sem coluna de pessoa, com os ids que a montagem usa, que não chegam ao
   navegador); e a prova em produção usa uma senha temporária que o agente cria em seu nome e revoga na mesma run.
2. **A senha de prova nasce em nome da sua conta dev** (13/11-1), com a trilha que a tela gravaria e o rótulo "prova F68B
   (agente)". O valor dela não fica escrito em lugar nenhum. Se preferir que ela nasça sem trilha, ou em nome de outra
   conta, me diga.
3. **O gestor ganha o mesmo filtro de período que você tem** (atalhos e intervalo livre), com um teto de duração que o
   agente fixa pela medição dos 3 s. Antes da F68 ele tinha o mesmo filtro.
4. **O texto livre continua aparecendo para o gestor no ao vivo** (observações, texto das anotações sem o autor, número do
   chamado), como já acontece nos gerados desde a F68.
5. **A contração vai nesta fase, sem espera.** A janela fechou em 20/11 (a contagem do contador antigo continua em 16). As
   7 linhas do contador antigo são descartáveis ou vão para o backup de migração, pela regra da F63; o agente decide e
   escreve.
6. **A única mudança de workflow permitida é tirar `VIEW_SESSION_SECRET` da linha 52 do `ci.yml`** (um placeholder). Sem
   isso, a variável não "sai do ambiente" como a ficha pede.
7. **`VIEW_SESSION_SECRET` sai da Vercel pela CLI.** Se a CLI não estiver logada na sua máquina, vira um comando no topo do
   relatório para você rodar.
8. **Os números do cabeçalho foram medidos hoje em produção pelo conector do claude.ai**, só contagens, catálogo e
   estatísticas. O ensaio estava pausado; o agente remede tudo nos dois bancos depois que você o acordar.
