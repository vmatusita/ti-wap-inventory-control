# PLAN-F68B — O relatório ao vivo pela porta pública (e a contração que a F68 deixou)

Ordem: [`prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`](prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md) (os 20
fatos, as decisões 30/11-1 e 30/11-2 do Johnny). Ficha: `PLANO-MULTIEMPRESA.md` §7, F68B. Moldes: F68 (a porta, a lista
fechada, a lista branca TS↔SQL, a prova viva), F67C (tabela-verdade, contração depois da janela), F60 (expandir e contrair;
o recorte por lista), F58 (`chamarRpc`, Zod), F66 (a prova "conta a conta"), F63 (`backups_migration`, o classificador).
Versão **1.77.0**. Branch `f68b-ao-vivo-pela-porta`.

Este plano foi escrito ANTES do primeiro commit que toca `supabase/`, `src/` ou `scripts/` (critério 2). O censo foi feito
por cinco exploradores paralelos (travas; peças velhas; SQL das `rel_*` e RLS; componentes e páginas; documentação
oficial), resumidos aqui, e remedido por mim onde a decisão dependia do número.

---

## 0. O "antes" — 30/11/2026, 13:20–13:45 (-03), antes de qualquer commit de código e de qualquer apply

Só catálogo, contagem, configuração e hash, pelo MCP (`execute_sql` só leitura) e, para a régua do operador, pelo script
`scripts/perf/regua-snapshot.mts` com o código da `main` (`159ef412`, `src` limpo). Arquivos em
[`f68b-evidencias/antes/`](f68b-evidencias/antes/); instrumentos em
[`f68b-evidencias/instrumentos.sql`](f68b-evidencias/instrumentos.sql).

| o quê | produção | ensaio |
|---|---|---|
| status | `ACTIVE_HEALTHY` | `COMING_UP` → `ACTIVE_HEALTHY` (o Johnny restaurou antes da run; o fato 4 não se repetiu) |
| funções de `public` · definer · md5 do TSV | 123 · 75 · `0d347254…` | 123 · 75 · `0d347254…` (paridade) |
| executáveis por `anon` | as 2 portas | as 2 portas |
| policies `public`+`storage` · md5 | 62 · `cee318f5…` | 62 · `cee318f5…` |
| policies que citam `anon`/`public` | 0 | 0 |
| `proconfig` das portas | `abrir` `search_path=""`, `lock_timeout=500ms` · `dados`/`projetar` `search_path=""` | igual |
| `rolconfig` | `anon` 3 s · `authenticated` 8 s · `authenticator` 8 s (+`lock_timeout` 8 s) · `service_role` — | igual |
| ledger | 196 · `20261119120224` | 209 · `20261119115306` |
| senhas: scrypt · bcrypt · ativas · revogadas · bcrypt ativas | 5 · 0 · 5 · 0 · **0** | 1 · 0 · 0 · 1 · 0 |
| sessões · `porta_tentativas` · `senha_tentativas` · `backups_migration` | 0 · 0 · **7** · 0 | 0 · 4 · 0 · 0 |
| `registrar_tentativa_senha` por `service_role` (`pg_stat_statements`) | **16** (= o T0 da F68) | 0 — o restart do restore zerou o `pg_stat_statements` |
| as 13 checagens | `arquivo_termo_orfao` 3 · `backup_orfao` 12 · `conflito_entre_filiais` **57** · `detentor_em_estado_sem_dono` 1 · nove 0 | `operador_sem_filial` 1 · doze 0 |
| advisors de segurança | INFO `rls_enabled_no_policy` 8 · WARN anon 2 · WARN authenticated 42 · WARN `auth_leaked_password_protection` 1 · ERROR 0 | igual |
| advisors de desempenho | INFO `unindexed_foreign_keys` 38 · `no_primary_key` 1 · `unused_index` 8 · WARN `multiple_permissive_policies` 1 | — |
| acervo | 1 empresa · 6 filiais · 1.633 ativos · 4.032 movs · 519 lançamentos · 66 anotações · 15 gerados | 1 · 6 · 1.606 · 3.245 · 35 · 0 |
| **régua do operador** (21 combinações) | md5 de tudo `16c6bedd…` | md5 de tudo `09429438…` (duas rodadas iguais) |

A régua: o snapshot ao vivo do operador (`getSnapshotRelatorioV2` com a sessão de uma conta real — a do smoke em produção,
a persona fictícia `seed.consulta` no ensaio), para o Consolidado e cada filial ativa (rótulo por número de ordem) × três
períodos FECHADOS e fixos: **S** = 23–27/11/2026 (a semana útil anterior; granularidade dia), **M** = 01–31/10/2026 (semana)
e **A** = 01/01–31/10/2026 (mês; série do estado com 6 pontos). Por combinação: md5 do JSON canônico (chaves ordenadas), o
tamanho, o md5 sem pendências e o número de chips de pendência. O JSON nunca vai ao disco.

---

## 1. Os 20 fatos, remedidos

| fato | a ordem disse | medido (30/11) |
|---|---|---|
| 1 | `159ef412`, `v1.76.0`, `0212`, ledger 196, `0213`, `1.77.0` | igual; árvore limpa salvo a própria ordem |
| 2 | 282 arq./9.115 casos; 67 roteiros/1.398; injetor 197; 123/75/2; 62 `cee318f5`; advisors 8/42/2/0 | catálogo e policies iguais; injetor 197 (= o teto de `mutacoes.test.mts:367`); advisors **+1 WARN `auth_leaked_password_protection`** que o fato não contava (configuração do Auth, não de esquema — presente desde antes da F68). Os números de teste se remedem na contagem final |
| 3 | 3 / 12 / **59** / 1 / nove 0 | **⚠ 3 / 12 / 57 / 1 / nove 0** — `conflito_entre_filiais` caiu 2 desde a F68 (o dado andou para baixo, sem a fase). **A linha travada da F68B é 57**; nada sobe |
| 4 | ensaio PAUSADO | **⚠ o ensaio acordou**: `COMING_UP` às 13:14 e `ACTIVE_HEALTHY` às 13:30 — sem `restore_project` meu |
| 5 | 1/6/1.633/4.032/519/66/15 | igual |
| 6 | as duas portas; lista fechada de 5; `projetar` sem EXECUTE; `lista-branca-porta.ts` 193 linhas | igual (`0212:41`–`430`) |
| 7 | a árvore pública; `[filial]` é só o aviso | igual (7 arquivos; `[filial]/page.tsx` 41 linhas) |
| 8 | 5 ativas scrypt, 0 bcrypt, 0 revogadas, 0 sessões, 0 `porta_tentativas` | igual — **o teto de 5 bcrypt tem folga 5**; o Johnny não criou senhas desde a F68 |
| 9 | T0 16, Skew vencida 20/11, `dados` por anon 112, `senha_tentativas` 7, `backups_migration` 0 | igual em produção (`dados` anon 112, média 22,9 ms, máx. 193,5). No ensaio o restore zerou as estatísticas (janela 0) |
| 10 | as peças velhas e onde aparecem | igual; mais `README.md:26` (a tabela de variáveis) e `src/lib/auth/CLAUDE.md:31-33`; `view-cookie.ts` só é importado por `supabase/proxy.ts:4` |
| 11 | o censo (21 linhas) | **completado: 26 leituras** (§2) — faltavam a contagem da tabela do período (`movimentacoes.ts:383`), o recorte do consolidado (`recorte-filiais.ts:46`, que o censo citava só como arquivo), os tipos de item da página (`tipos-item.ts:54`) e a resolução da filial pela página |
| 12 | as colunas de pessoa | igual, mais `movimentacoes.colaborador_id`/`criado_por`, `lancamentos_item.colaborador_id`/`criado_por`, `anotacoes.criado_por` — nenhuma é selecionada hoje, e nenhuma será |
| 13 | `paginarTodos`, `paginarPorIds`, `mapComLimite` | igual (`comum.ts:247`, `:442`, `:365`) |
| 14 | o ramo morto em `(app)` | igual, mais `:202` (`acesso.modo === 'operador' && podeEscrever`) e `:236` (`ehOperador={ehOperador}`) |
| 15 | `anon` 3 s; os máximos como `authenticated` | igual no `rolconfig`; a medição como `anon` é da decisão 6 |
| 16 | o método | igual; a MATRIZ vai até R-ACC-152, o ADR-002 até o §20, o RUNBOOK até o Anexo F68 |
| 17 | Skew Protection 12 h | igual (o projeto e o time da ordem) |
| 18 | as travas | igual, e mais seis que a fase toca (§5): `k_leitura_tenant` e as 3 cópias, a L4 de `integridade_tenant.sql`, `diff-tipos.test.mts` (111 funções / 40 relações), `migrations-f38.test.ts` (`DA_F38`), `confinamento-viewer.test.ts` (`SO_O_AO_VIVO`), e as constantes de rollback F67/F67B/F67C |
| 19 | a trava "`abrir` sem `exception`" | hoje só o md5 do `prosrc` a garante — a trava nasce na Frente B |
| 20 | 5 divergências da ficha | as 5 confirmadas, e uma sexta: **as `rel_*_filiais` são `security invoker` sem guarda** (`0143`, `0179`): chamadas de dentro de uma definer correm como o DONO e pulam a RLS — o recorte da porta TEM de vir da lista de filiais da empresa da sessão, montada por dentro (é o que o desenho faz, §6 decisão 3) |

---

## 2. A tabela-verdade LEITURA A LEITURA (fato 11 completado: 26 leituras, nenhuma sem destino)

Convenções: **R** = recorte (`null` → o Consolidado: as filiais da empresa DA SESSÃO, inclusive desativadas, em ordem de
id; um id → `[id]`, que tem de ser filial da empresa da sessão — senão a recusa `filial`, a mesma da inexistente).
**E** = a empresa da sessão, por dentro (nunca do chamador). Todo pedido devolve `{"ok": true, "linhas": [...], "proximo":
<cursor|null>}`; os paginados aceitam `tamanho` 1–1.000 e o cursor (`depois_de` no keyset, `desde` no offset) e devolvem
`proximo` só quando há mais. Pessoa = **não selecionada** (não aparece no SELECT da auxiliar). O pior caso de cada pedido
é medido na Frente G (decisão 6) — a coluna "pior caso" é preenchida no RELATORIO.

| # | hoje (arquivo:linha · função) | consulta de hoje | método da fonte | pedido da porta (auxiliar) | ids recebidos → filtro | colunas que saem | ids que saem (motivo) | forma Zod | prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `comum.ts:36` `resolverFilialPorSlug` | `filiais` `id,nome,slug` · `empresa_id = E`, `slug` · `maybeSingle` | `resolverFilial(slug)` | `ler_filial` (`dados`) | — (`slug` validado) | `id, slug, nome` | `id` (o recorte dos pedidos seguintes) | nova, estrita | V13 (B não resolve), equivalência |
| 2 | `queries/filiais.ts:35` `listarFiliais` | `filiais` `id,slug,nome,cidade` · `ativo` · ordem `nome` | `listarFiliais()` | `ler_filiais` (`dados`) | — | `id, slug, nome` (`cidade` não: o relatório não a usa) | `id` (o nome da filial de cada caso de manutenção) | nova | equivalência |
| 3 | `recorte-filiais.ts:46` `filiaisDoConsolidado` | `filiais` `id` · `count exact` · ordem `id` | — (interno da fonte do operador) | **por dentro de `dados`**: as filiais de E, ordem `id` | — | nada sai (vira o R) | — | — | V13 (o Consolidado de A não soma B) |
| 4 | `estoque.ts:84` `lerEstadoAtivos` (caminho rápido) | `ativos` `id,categoria,marca,modelo,filial_id,status,`~~`colaborador_atual,setor_atual`~~ · status fora das 2 baixas · `filial_id` se filial · keyset `id` | `estadoAtual(filialId)` | `ler_estado_atual` (`_ler_ativos`) | — | `id, categoria, marca, modelo, filial_id, status` | `id` (a junção com reservados e manutenção), `filial_id` (o nome da filial na manutenção) | nova | equivalência; V8 (sem pessoa) |
| 5 | `estoque.ts:139` `lerEstadoAtivos` (as-of) | `rel_estoque_asof_filiais(R, data)` · ordem `ativo_id` · offset | `estadoAsOf(filialId, data)` | `ler_estado_asof` (`_ler_ativos`) | — | `ativo_id, categoria, marca, modelo, filial_id, status` (~~`colaborador, setor`~~ não selecionadas da função) | `ativo_id`, `filial_id` (idem 4) | `LEITURA_REL_ESTOQUE_ASOF` sem as 2 de pessoa | equivalência; decisão 6 (a cauda de 3,2 s) |
| 6 | `estoque.ts:369` `dadosAtivos` | `ativos` `id,patrimonio,marca,modelo,filial_id` · `id in lote` · keyset | `dadosAtivos(ids)` | `ler_ativos` (`_ler_ativos`) | `ids` ≤ 100 → `empresa_id = E` | `id, patrimonio, marca, modelo, filial_id` | `id` (a chave do mapa), `filial_id` (a filial atual quando o ativo saiu do estado) | nova | **V14 (id de B não volta)** |
| 7 | `estoque.ts:406` `chamadoAteData` | `movimentacoes` `ativo_id,chamado,created_at` · `ativo_id in lote`, `chamado not null`, `data ≤ ate` · ordem `created_at desc, id desc` | `chamadosAteData(ids, ate)` | `ler_chamados` (`_ler_movimentacoes`) | `ids` → `empresa_id = E` | `ativo_id, chamado, created_at` | `ativo_id` (último chamado por ativo) | nova | V14, equivalência |
| 8 | `estoque.ts:500` `manutencaoDeEstado` (retornos) | `movimentacoes` `ativo_id,data,observacao` · `tipo = retorno_manutencao`, período, filial · `created_at desc, id desc` | `desfechosManutencao('retorno_manutencao', filialId, periodo)` | `ler_retornos_manutencao` (`_ler_movimentacoes`) | — | `ativo_id, data, observacao` | `ativo_id` (o caso) | nova | equivalência |
| 9 | `estoque.ts:525` (devoluções) | idem, `tipo = devolucao_fornecedor` | `desfechosManutencao('devolucao_fornecedor', …)` | `ler_devolucoes_fornecedor` (`_ler_movimentacoes`) | — | idem | idem | nova | equivalência |
| 10 | `estoque.ts:584` (envios) | `movimentacoes` `ativo_id,data,observacao,chamado,chamado_fornecedor,created_at` · `ativo_id in lote`, `tipo = envio_manutencao`, `data ≤ ate` · `created_at desc, id desc` | `enviosManutencao(ids, ate)` | `ler_envios_manutencao` (`_ler_movimentacoes`) | `ids` → `empresa_id = E` | as 6 | `ativo_id` | nova | V14 |
| 11 | `estoque.ts:599` (anotações) | `anotacoes` `ativo_id,texto,created_at,`~~`autor:profiles(nome)`~~ · `ativo_id in lote`, `created_at ≤ fimDoDiaSP(ate)` · `created_at, id` | `anotacoesManutencao(ids, ate)` | `ler_anotacoes` (`_ler_ativos`) | `ids` → `empresa_id = E` | `ativo_id, texto, created_at` (o autor NÃO: nem o embed, nem `criado_por`) | `ativo_id` | nova | V8 (sem autor), V14 |
| 12 | `movimentacoes.ts:65` `serieMensal` | `rel_mov_por_mes_filiais(R, de, ate)` | `serieMensal(filialId, periodo)` | `ler_serie_mensal` (`_ler_movimentacoes`) | — | `mes, tipo, total` (na ordem da função) | — | `LEITURA_REL_MOV_POR_MES` | equivalência |
| 13 | `movimentacoes.ts:87` `serieCurta` | `movimentacoes` `data,tipo` · período, `tipo in (saida,devolucao)`, filial · `data, id` | `serieCurta(filialId, periodo)` | `ler_serie_curta` (`_ler_movimentacoes`) | — | `data, tipo` | — | nova | equivalência |
| 14 | `movimentacoes.ts:119` `getPorMotivo` | `rel_por_motivo_filiais(R, de, ate)` | `porMotivo(filialId, periodo)` | `ler_por_motivo` (`_ler_movimentacoes`) | — | `tipo, motivo, total` | — | `LEITURA_REL_POR_MOTIVO` | equivalência |
| 15 | `movimentacoes.ts:141` `getResumoPeriodo` | `rel_resumo_filiais(R, de, ate)` | `resumo(filialId, periodo)` | `ler_resumo` (`_ler_movimentacoes`) | — | `tipo, filial_slug, filial_nome, motivo, categoria, total` | — | `LEITURA_REL_RESUMO` | equivalência |
| 16 | `movimentacoes.ts:311` `consultaDaTabela`/`buscarLinhasPeriodo` (×3 famílias) | `movimentacoes` + embeds ativo/filial/destino/motivo · tipos da família, período, os 2 filtros de marcador, filial (origem OU destino nas transferências) · `data desc, created_at desc, id desc` · até `TETO+1` | `tabelaDoPeriodo(familia, filialId, periodo, limite)` | `ler_tabela` (`_ler_movimentacoes`) | — (`familia` ∈ {saidas, entradas, transferencias}) | `id, data, tipo, chamado, observacao, motivo, termo_assinado, itens_faltantes, ativo{id,patrimonio,marca,modelo,categoria}, filial{nome}, destino{nome}, motivoRotulo{rotulo}` (~~`colaborador, setor`~~) | `id` (a marca de estorno), `ativo.id` (o campo `ativoId` da linha — cai na projeção antes do render) | `LEITURA_TABELA_DO_PERIODO` sem as 2 de pessoa | equivalência; V8 |
| 17 | `movimentacoes.ts:383` (a contagem, só quando corta) | a mesma consulta, `count exact, head` | `contarTabelaDoPeriodo(familia, filialId, periodo)` | `ler_tabela_total` (`_ler_movimentacoes`) | — | `total` (uma linha) | — | nova | equivalência (fixture acima do teto: CI) |
| 18 | `movimentacoes.ts:426` `buscarEstornosAteData` | `movimentacoes` `id,estorno_de,data` · `estorno_de in lote`, `tipo = estorno`, `data ≤ ate` · keyset `id` · SEM filtro de filial (de propósito) | `estornosAteData(ids, ate)` | `ler_estornos` (`_ler_movimentacoes`) | `ids` (movimentações) → `empresa_id = E` | `id, estorno_de, data` | `id` (cursor), `estorno_de` (a junção com a linha estornada) | nova | V14 |
| 19 | `itens.ts:82` `lerMinimosDoCatalogo` (só no Consolidado) | `itens` `id,estoque_minimo` · keyset `id` (int) | `minimosDoCatalogo()` | `ler_minimos_itens` (`_ler_itens`) | — | `id, estoque_minimo` | `id` (a junção com o saldo) | nova | equivalência |
| 20 | `itens.ts:138` `lerSaldoItensEmNiveis` | `rel_saldo_itens_filiais(R, ate)` · ordem `filial_id nulls first, grupo, ordem, item, item_id` · offset | `saldoItensEmNiveis(filialId, ate)` | `ler_saldo_itens` (`_ler_itens`) | — | as 9 de `LEITURA_REL_SALDO_ITENS` | `filial_id` (o nível; NULL = o total), `item_id` (a junção) | `LEITURA_REL_SALDO_ITENS` | equivalência |
| 21 | `itens.ts:166` (mov. de itens) | `rel_mov_itens_filiais(R, de, ate)` | `movItens(filialId, periodo)` | `ler_mov_itens` (`_ler_itens`) | — | `item_id, item, grupo, ordem, entradas, saidas` | `item_id` | `LEITURA_REL_MOV_ITENS` | equivalência |
| 22 | `itens.ts:168` (frescor) | `rel_frescor_itens_filiais(R, ate)` | `frescorItens(filialId, ate)` | `ler_frescor_itens` (`_ler_itens`) | — | `grupo, ultima` | — | `LEITURA_REL_FRESCOR_ITENS` | equivalência |
| 23 | `itens.ts:182` (observações) | `lancamentos_item` `item_id,observacao,data,created_at` · `observacao not null`, `forcado = false`, período, filial · `created_at desc, id desc` | `observacoesItens(filialId, periodo)` | `ler_obs_itens` (`_ler_itens`) | — | as 4 | `item_id` | nova | equivalência |
| 24 | `itens.ts:372` `buscarLancEstornadosAteData` | `lancamentos_item` `id,estorna_id,data` · `estorna_id not null`, `data ≤ ate` · keyset `id` | `lancEstornadosAteData(ate)` | `ler_lanc_estornados` (`_ler_itens`) | — | `id, estorna_id, data` | `id` (cursor), `estorna_id` (a junção) | nova | equivalência |
| 25 | `itens.ts:404` `getLancamentosItensPeriodo` | `lancamentos_item` + embeds item/filial · período, marcador do saldo inicial, `forcado = false`, filial · `data desc, created_at desc, id desc` | `lancamentosDoPeriodo(filialId, periodo)` | `ler_lancamentos` (`_ler_itens`) | — | `id, data, tipo, quantidade, chamado, observacao, estorna_id, item{nome,grupo}, filial{nome}` (~~`colaborador`~~) | `id` (a marca de estorno), `estorna_id` (`ehEstorno`) | `LEITURA_MOV_ITENS_DO_PERIODO` sem `colaborador` | equivalência; V8 |
| 26 | `tipos-item.ts:54` `listarTiposItem` (a PÁGINA, não o snapshot) | `tipos_item` · ordem `ordem, rotulo` | — (a página da porta) | `ler_tipos_item` (`dados`) | — | `slug, rotulo` (o mapa slug→rótulo) | — | a do `gerado` (`{slug, rotulo}`) | — |
| — | `pendencias.ts` `getPendencias` | `v_fila_pendencias` | `pendencias` (só a do operador; a da porta é `null`) | **fora** (A5/F6A) | — | — | — | — | o snapshot da porta sai com `pendencias: []` |
| — | `movimentacoes.ts:228` `getUltimasMovimentacoes` | `movimentacoes` | — | **fora** (é do dashboard, não do snapshot) | — | — | — | — | — |

Volume hoje (produção, 30/11): 1 a 3 páginas de 1.000 por leitura no Consolidado com "Tudo"; o pior caso de lotes de ids
é a manutenção e os estornos (⌈n/100⌉ lotes, até 6 em voo — o mesmo `LIMITE_LOTES_PARALELOS` da fonte do operador).

---

## 3. A tabela-verdade da MONTAGEM (cada função de `queries/relatorios/**`)

| função (hoje) | classe | destino |
|---|---|---|
| `getSnapshotRelatorioV2` (`snapshot.ts`) | montagem | `relatorios/montagem/snapshot.ts`, recebe a FONTE |
| `lerEstadoAtivos` (a escolha do caminho rápido) · `getSerieEstado` · `kpisDeEstado` · `kpisDeContagens` · `categoriaDeEstado` · `estoqueCatStatusDeEstado` · `disponiveisPorModeloDeEstado` · `reservadosDeEstado` · `itensReservadosDeEstado` · `manutencaoDeEstado` (os mapas, os casos, a ordem) | montagem | `relatorios/montagem/estoque.ts` |
| `dadosAtivos` · `chamadoAteData` · as 4 leituras de `manutencaoDeEstado` · as 2 de `lerEstadoAtivos` | leitura | métodos da fonte (`queries/relatorios/fonte-operador.ts`) |
| `getSerieMovimentacoes` (a granularidade) · `getPorMotivo` (filtra e ordena) · `getResumoPeriodo` (`construir`) · `getTabelasFinais` (o corte, os mapas, as marcas) · `buscarLinhasPeriodo` (a decisão do corte) | montagem | `relatorios/montagem/movimentacoes.ts` |
| `serieMensal`/`serieCurta` (as leituras) · `consultaDaTabela` · a contagem · `buscarEstornosAteData` | leitura | fonte do operador |
| `getUltimasMovimentacoes` · `mapMovRows` | fora do ao vivo (dashboard) | `fonte-operador.ts` (exportada, fora da fonte) |
| `getGruposItens` (os mapas, o "sem sinal", o mínimo, a degradação do catálogo) · `getLancamentosItensPeriodo` (o filtro de reforço, as marcas) · `mapLancamentoItemRow` · `ehSaldoInicialGoLive` | montagem | `relatorios/montagem/itens.ts` |
| `lerMinimosDoCatalogo` (a leitura; o try/catch é da montagem) · `lerSaldoItensEmNiveis` · as 3 RPCs · as observações · `buscarLancEstornadosAteData` · a leitura dos lançamentos | leitura | fonte do operador (`lerSaldoItensEmNiveis` continua a ÚNICA leitura da RPC no app, agora em `fonte-operador.ts`) |
| `resolverFilialPorSlug` (`comum.ts`) | leitura | `fonte-operador.ts` (o barrel reexporta; `comum.ts` fica sem `.from`) |
| `paginarTodos` · `paginarPorIds` · `mapComLimite` · `ultimoPorAtivo` · `modeloDe` · `CAP_*` (`comum.ts`) | utilitário puro | ficam em `comum.ts` |
| `filiaisDoConsolidado` · `recorteDeFiliais` (`recorte-filiais.ts`) | leitura | ficam; só a fonte do operador e o dashboard os chamam |
| `getPendencias` (`pendencias.ts`) | fora do ao vivo da porta | fica; a fonte do operador o expõe como `pendencias` |

---

## 4. A LISTA BRANCA DAS LEITURAS (decisão 4) — a seção `leituras` de `LISTA_BRANCA_PORTA` / `k_lista`

Uma lista por pedido (a forma de UMA linha, dentro de `[ … ]`). O que NÃO sai, com o motivo:

| pedido | sai | não sai (motivo) |
|---|---|---|
| `ler_filial`, `ler_filiais` | `id, slug, nome` | `cidade` (não é do relatório); `empresa_id` (a sessão já diz) |
| `ler_tipos_item` | `slug, rotulo` | `id, ordem, ativo` (não são do mapa) |
| `ler_estado_atual` | `id, categoria, marca, modelo, filial_id, status` | `colaborador_atual`, `setor_atual` (PESSOA — não selecionadas) |
| `ler_estado_asof` | `ativo_id, categoria, marca, modelo, filial_id, status` | `colaborador`, `setor` (PESSOA — não selecionadas da função) |
| `ler_ativos` | `id, patrimonio, marca, modelo, filial_id` | — |
| `ler_anotacoes` | `ativo_id, texto, created_at` | o autor (`profiles.nome` por `criado_por`: PESSOA — nem lido) |
| `ler_chamados` | `ativo_id, chamado, created_at` | — |
| `ler_retornos_manutencao`, `ler_devolucoes_fornecedor` | `ativo_id, data, observacao` | — |
| `ler_envios_manutencao` | `ativo_id, data, observacao, chamado, chamado_fornecedor, created_at` | — |
| `ler_serie_mensal` | `mes, tipo, total` | — |
| `ler_serie_curta` | `data, tipo` | — |
| `ler_por_motivo` | `tipo, motivo, total` | — |
| `ler_resumo` | `tipo, filial_slug, filial_nome, motivo, categoria, total` | — |
| `ler_tabela` | `id, data, tipo, chamado, observacao, motivo, termo_assinado, itens_faltantes[], ativo{id, patrimonio, marca, modelo, categoria}, filial{nome}, destino{nome}, motivoRotulo{rotulo}` | `colaborador`, `setor`, `colaborador_id`, `criado_por` (PESSOA) |
| `ler_tabela_total` | `total` | — |
| `ler_estornos` | `id, estorno_de, data` | — |
| `ler_minimos_itens` | `id, estoque_minimo` | — |
| `ler_saldo_itens` | `filial_id, item_id, item, grupo, ordem, total, estoque, atrelados, falta` | — |
| `ler_mov_itens` | `item_id, item, grupo, ordem, entradas, saidas` | — |
| `ler_frescor_itens` | `grupo, ultima` | — |
| `ler_obs_itens` | `item_id, observacao, data, created_at` | — |
| `ler_lanc_estornados` | `id, estorna_id, data` | — |
| `ler_lancamentos` | `id, data, tipo, quantidade, chamado, observacao, estorna_id, item{nome, grupo}, filial{nome}` | `colaborador`, `colaborador_id`, `criado_por` (PESSOA) |

**Os ids que saem** (até o servidor Next — nunca ao navegador): `id` (ativo, movimentação, lançamento, filial, item),
`ativo_id`, `filial_id`, `item_id`, `estorno_de`, `estorna_id`, `ativo.id`. Cada um com o motivo na tabela §2. Eles ficam
na lista `IDS_DAS_LEITURAS` de `lista-branca-porta.ts`, com o motivo; o teste exige que todo nome com cara de id da seção
`leituras` esteja nela, e que NENHUMA chave de pessoa apareça em seção nenhuma.

**O texto livre sai** (`observacao`, `texto` da anotação, `chamado`, `chamado_fornecedor`): é o conteúdo operacional do
relatório, como nos gerados (decisão 7 da F68) — declarado em "o que este relatório NÃO prova".

---

## 5. A tabela-verdade das TRAVAS

| trava | exige hoje | depois da F68B |
|---|---|---|
| `fronteira-viewer.test.ts` (mesa TS) | o fecho de `/r/**` não alcança `supabase/admin`, `supabase/server`, `auth/acesso`, `queries/**` (salvo `formas/relatorios-gerados.ts`); só `publico.ts` chama o banco, só as 2 portas, por `chamarRpc` literal; fecho estático | **as mesmas metades**, mais: o fecho não alcança `queries/relatorios/fonte-operador.ts` (nem por `queries/**`); a MONTAGEM (`relatorios/montagem/**`) está no fecho (sanidade), e nenhum módulo dela importa `@/lib/supabase/*` em runtime; exceções nominais de `queries/**` passam a 3, cada uma com motivo: `formas/relatorios-gerados.ts` (F68), `formas/relatorios.ts` (Zod puro das leituras), `relatorios/comum.ts` (utilitários puros; a regra comportamental vale para ele). A premissa velha sai do cabeçalho, com a data |
| `fronteira-viewer.test.ts` (mesa SQL) | o corpo vigente de `abrir`/`dados` só cita tabelas da lista; nunca `profiles`, `colaboradores`, `membros`, `auth.users` | estendida às 3 auxiliares (lista por auxiliar); o leitor passa a reconhecer `from public.rel_x(` como FUNÇÃO (lista de RPCs com motivo); **nenhuma coluna de pessoa no corpo** de `dados` e das auxiliares (`colaborador`, `setor`, `colaborador_atual`, `setor_atual`, `colaborador_id`, `criado_por`, `autor`, `profiles`) |
| `lista-branca-porta.test.ts` | `LISTA_BRANCA_PORTA` = `k_lista` do corpo vigente; as seções capturadas = as chaves; o snapshot classificado | + a seção `leituras` nas duas pontas; todo pedido `ler_*` da lista fechada de `dados` tem a sua lista, e toda lista tem o seu pedido; as chaves das formas Zod de `publico.ts` = as da lista (pedido a pedido); `IDS_DAS_LEITURAS` |
| `confinamento-viewer.test.ts` | `SO_O_AO_VIVO` fora do fecho; `href` só `/r/…`; nada de `links=`/`recorteFilial` em `/r`; `gerados/[id]` com `ehOperador={false} semPessoas` | `filial-tabs`, `periodo-filtro`, `lembrar-relatorio-visitado`, `viewer-auto-refresh` SAEM de `SO_O_AO_VIVO` (entram no fecho); `realtime-refresh`, `gerar-relatorio-dialog` continuam fora; a conferência do `CorpoRelatorio` vale para TODA página de `/r` que o renderize |
| `catalogo_secdef.sql` 4a/4b | nenhuma definer executável por `anon` fora das 2; as 2 existem | igual (as auxiliares são `security invoker`, decisão 3) **+ 4c nova**: nenhuma `relatorio_publico_*` além das 2 portas é executável por quem quer que seja (`anon`, `authenticated`, `service_role`, PUBLIC) — a sabotagem C acusa pelo NOME |
| `isolamento_viewer.sql` | V1–V12 (21 asserções) | + V13–V18 (decisão 9) |
| `k_leitura_tenant` (`catalogo_policies.sql`) + cópias (`empresa_no_acervo.sql`, `empresa_no_vocabulario.sql`, `catalogos-seguranca.test.ts`, `empresa-acervo-sem-leitura.test.ts`) | `relatorio_publico_dados:relatorios_gerados,filiais,tipos_item` | `dados` + `filiais` já está; entram as 3 auxiliares, cada uma com as tabelas DELA (§6, decisão 3) |
| `integridade_tenant.sql` L4 | md5 das funções fora de 2 listas | as 3 auxiliares entram nas 2 listas (a constante não muda) |
| `diff-tipos.test.mts` | 111 funções / 40 relações | 114 / 40 com a expansão; 113 / 39 com a contração |
| `migrations-f38.test.ts` | `DA_F38` até a `0212` | + `0213`–`0217`; `RECRIACOES_AUTORIZADAS['0216']` = `relatorio_publico_dados` com motivo |
| `rollback-f68.test.ts` + `f68_rollback.sql` | a F68 é a primeira a desfazer; 5 migrations | o `F68B-desfaz.sql` roda ANTES do `F68-desfaz.sql` em todo roteiro de rollback; `rollback-f68b.test.ts` + `f68b_rollback.sql` novos |
| constantes de rollback F67/F67B/F67C | o catálogo depois do desfaz = constante medida | intactas: o `F68B-desfaz.sql` devolve o catálogo de antes da `0213` (inclusive as 2 peças da contração) |
| `mutacoes.test.mts` | teto 197 | + as mutações da F68B (decisão 17); as 4 de `dados` passam de `mutarFuncaoSemReplace` a `mutarFuncao` (o corpo vigente vira `create or replace`) |
| `catalogo_policies.sql` `k_infra`/`k_sem_select` · `empresa_no_vocabulario.sql` 5a/5b · `catalogos-seguranca.test.ts` `NOMEADAS` | `senha_tentativas` e `registrar_tentativa_senha` existem | saem com a contração (as listas são de mão dupla: a peça que voltar reprova); + 5c nova em `empresa_no_vocabulario.sql`: as 2 peças NÃO existem |
| nova: "`abrir` sem `exception`" | — | `fronteira-viewer.test.ts`: o corpo vigente de `relatorio_publico_abrir` não tem bloco `exception` (sabotagem I) |
| nova: a contração no app | — | mesa: `view-cookie`, `wap_view`, `VIEW_SESSION_SECRET` fora de `src/` (salvo a lista de chaves sensíveis da observabilidade, decisão 13), `scripts/`, `.env.example` e `ci.yml` |
| `superficie-admin`, `rpc-unica-porta`, `porta-rotas`, `proxy.test`, `unidades/rotas`, `empresa-legada-catraca` | — | nada reprova pelo desenho; a página nova usa `filialForaDaPorta` e NÃO usa `empresaDaOperacao()`/`EMPRESA_LEGADA_ID` |

---

## 6. O desenho — as vinte decisões

1. **A fonte de leitura.** `FonteRelatorio` (`src/lib/relatorios/montagem/fonte.ts`, só tipos e a constante pura
   `TIPOS_DA_TABELA`) tem um método por leitura do censo (§2), cada um devolvendo as LINHAS já no formato que a montagem
   consome (a pessoa como campo anulável). A montagem passa a morar em `src/lib/relatorios/montagem/` (`snapshot`,
   `estoque`, `movimentacoes`, `itens`), FORA de `queries/` — assim `queries/**` continua proibido à árvore pública, sem
   dez exceções nominais. `getSnapshotRelatorioV2(fonte, recorte, filialSlug, periodo, incluirPendencias)`: a EMPRESA sai
   da assinatura e vai para a fonte do operador (`fonteDoOperador(client, empresa)`, em
   `src/lib/queries/relatorios/fonte-operador.ts`, com as consultas de hoje movidas sem mudar nenhuma); a da porta é
   `fonteDaPorta(slug, token)` em `src/lib/relatorios/fonte-porta.ts`, ao lado de `porta-sessao.ts`, e a empresa dela é a
   da sessão, por dentro do banco. A regra vai num `CLAUDE.md` aninhado novo em `src/lib/relatorios/montagem/` (listado
   para a F71). *Divergência da proposta da ordem (a montagem em `queries/relatorios/`): ela exigiria ~10 exceções
   nominais em `queries/**` na fronteira — o explorador das travas mediu 11 ofensores — e isso é afrouxar.*
2. **A fronteira nova** (§5): o fecho não alcança `supabase/admin`, `supabase/server`, `auth/acesso`, `queries/**` (salvo 3
   exceções nominais e puras) — logo, nem a fonte do operador; nenhum módulo do fecho cria client; só `publico.ts` chama
   o banco, só as 2 portas; e nenhum módulo da montagem importa `@/lib/supabase/*` em runtime. A premissa de 19/11 ("o
   fecho não alcança `queries/**`, salvo a forma Zod") ganha as duas exceções novas e sai do cabeçalho com a data.
3. **Os pedidos.** 25 pedidos `ler_*` na lista fechada de `relatorio_publico_dados` (§2). `p_args` validado POR DENTRO
   antes de qualquer leitura: `filial` (inteiro de filial DA EMPRESA ou nulo), `de`/`ate`/`data` (datas exatas
   `aaaa-mm-dd`, faixa da decisão 7), `ids` (≤ 100 uuids), `tamanho` (1–1.000), `desde` (offset ≥ 0) ou `depois_de`
   (uuid ou inteiro, conforme o pedido), `familia` (uma das 3), `instante` (timestamptz ISO), `slug` (o formato da rota);
   fora disso, a recusa `argumentos`. As leituras moram em 3 auxiliares por FAMÍLIA DE TABELA —
   `relatorio_publico_ler_ativos` (ativos, anotações, o as-of), `relatorio_publico_ler_movimentacoes` (movimentações e as 3
   `rel_*` de movimentação), `relatorio_publico_ler_itens` (itens, lançamentos e as 3 `rel_*` de itens) — e 3 pedidos
   ficam no próprio `dados` (filial, filiais, tipos). Cada auxiliar recebe a EMPRESA já derivada da sessão, a filial e o
   recorte já conferidos, e os argumentos já validados; filtra TODA tabela por `empresa_id = <a empresa>` (a diagonal por
   linha, inclusive dos ids recebidos) e as `rel_*` pelo recorte da empresa. **As auxiliares são `security invoker`**, sem
   EXECUTE para ninguém (o molde de `relatorio_publico_projetar`), com `search_path = ''` e nomes qualificados: chamadas de
   dentro de `dados` (definer) correm como o dono; um EXECUTE dado por engano a `anon` não abre nada (como `anon`, a RLS
   devolve zero linha) — a definer que a ordem propunha abriria tudo, e por isso a trocamos (registrado na ata). A trava
   do catálogo (4c) acusa o grant pelo nome. Nenhum pedido genérico: os nomes de tabela e de coluna estão escritos em
   cada ramo.
4. **A lista branca das leituras**: a seção `leituras` (§4), uma lista por pedido, nas duas pontas (TS↔SQL). Os ids saem
   do banco para o servidor Next; a página do ao vivo projeta o snapshot montado por `LISTA_DO_SNAPSHOT` (a MESMA dos
   gerados, com `projetarPelaLista`, o espelho TS de `relatorio_publico_projetar`) antes de passar qualquer prop — o payload
   RSC não leva id nem pessoa. O ADR-002 §21 escreve o que muda para quem tem uma sessão e chama a porta direto com a chave
   `anon`: recebe ids internos da empresa dele; não recebe pessoa.
5. **Pessoa não computada.** As auxiliares não selecionam coluna de pessoa (§4); a fonte da porta as entrega como `null`.
   Os usos na montagem já tratam o nulo: `colaborador || setor || null` (`colaboradorSetor`), `colaborador`/`setor` das
   entradas e dos lançamentos (passam o nulo), o autor da anotação (`a.autor?.nome ?? null`), e `EstadoAtivo.colaborador/
   setor` (não usados por nenhum agregado). A anotação sai com texto e data, sem autor. O as-of chama
   `rel_estoque_asof_filiais` e não SELECIONA `colaborador`/`setor` da saída dela (a função os calcula por dentro — não é
   reescrita; declarado em "o que NÃO prova").
6. **O teto de 3 s.** A régua, escrita ANTES de medir: o pior caso de CADA pedido, **n ≥ 10**, como `anon` pelo HTTP
   (PostgREST, a chave `anon`, uma sessão de fixture no ensaio e a de prova em produção), no Consolidado e na maior
   filial, com o período "Tudo" (2000-01-01 → hoje), com `tamanho` 1.000 e com as datas da série do estado — **abaixo de
   2,5 s no ensaio e em produção**. Se algum passar: (1) paginar/dividir o pedido; (2) só então, com a doc do PostgREST
   (hoisted: a função sobrepõe o papel, e o exemplo da doc é um valor MAIOR que o do papel) E uma medição no ensaio,
   `set statement_timeout` NA FUNÇÃO, com o valor escrito e só onde precisar; nunca o `rolconfig` de `anon`, nunca o client
   administrativo. A cauda de 3,2 s do as-of (fato 15) se investiga por `EXPLAIN (ANALYZE, BUFFERS)` no ensaio com o mesmo
   argumento (só plano e tempos).
7. **O período na porta.** Os mesmos atalhos e o mesmo intervalo livre do operador (`resolverPeriodo`, `dataISO`: faixa
   1900-01-01 → 2999-12-31, data exata, `de ≤ ate`) — paridade —, validados duas vezes: no servidor por `resolverPeriodo`
   e no banco por `dados` (as mesmas regras). O teto de duração é o da faixa: o custo de cada leitura é limitado pelo
   VOLUME do dado (todo dado de hoje cabe em "Tudo", 2000 → hoje), e a medição da decisão 6 o prova com "Tudo" e com a
   faixa inteira (1900 → 2999): período maior não lê linha a mais.
8. **A prova viva e a prova em produção.** No ensaio: uma senha de fixture criada pela função de gestão com as claims de
   uma conta admin do ensaio (a trilha como a tela), aberta e usada pelo HTTP como `anon`, revogada no fim; a sessão
   encerrada; ficam só as linhas que o contador e a faxina já fazem (declaradas). Em produção (30/11-2): a senha de prova
   nasce por `senha_acesso_criar`, numa transação com as claims da conta dev do Johnny, rótulo `prova F68B (agente)`; a
   trilha `senha_criada`/`senha_revogada` gravada como `registrarEventoAdmin` grava (acao, autor, alvo = o rótulo,
   empresa); o valor é aleatório (≥ 24 caracteres), gerado na hora, e vive só nas chamadas da prova — nunca em arquivo,
   commit, evidência, log ou relatório. `abrir` em produção é autorizado SÓ para ela. No fim: `encerrar`, revogar, contar.
   Recusada a criação (teto, classificador, guarda): não força, não toca outra senha; vira o roteiro do Johnny.
9. **`isolamento_viewer.sql` estendido** (V13–V18), com fixture que TEM pessoa (`f65_plantar` + movimentações e lançamentos
   com colaborador e setor fictícios, nas duas empresas): V13 a filial de B (por id) com a sessão de A recebe a recusa da
   inexistente, e `ler_filial` com o slug de B não acha nada (como um slug inexistente); V14 um id de B não volta (o
   resultado é o de um id inexistente) em todos os pedidos que recebem ids; V15 a sessão vencida, a encerrada e a de senha
   revogada são recusadas em pedidos de leitura, e a sessão de A com o slug de B também; V16 nenhuma chave nem valor de
   pessoa em resposta nenhuma (o jsonb percorrido), com a fixture que tem pessoa; V17 argumento fora da faixa (período
   invertido, data inexistente, ids acima de 100, cursor inválido, tamanho 0 e 1.001, família desconhecida) é recusado;
   V18 o Consolidado de A não soma linha de B (as leituras por recorte). V11 continua: pedido fora da lista fechada.
10. **A equivalência, em três camadas.** (a) Por construção: a mesma montagem (critério 6). (b) Leitura a leitura no CI
    (`supabase/tests/f68b_equivalencia.sql`): para cada pedido, sobre a fixture de duas empresas com pessoa, a saída da
    porta (como `anon`) = as linhas da consulta do operador escrita em SQL (como `authenticated`, membro de A, sob RLS),
    menos as colunas de pessoa, na mesma ordem e na mesma página. (c) De ponta a ponta, no ensaio e em produção: o md5 do
    snapshot montado pela fonte da porta e projetado por `LISTA_DO_SNAPSHOT` = o md5 do montado pela fonte do operador
    (a conta do smoke / a persona), sem pendências, com as colunas de pessoa anuladas e projetado pela mesma lista — as
    21 combinações da régua (o Consolidado e as 6 filiais × S, M, A), as duas pontas no mesmo minuto; dado que andar,
    repete. Na evidência, só md5 e tamanho.
11. **"Nada muda para o operador".** A régua (§0) tirada pelo código da `main`, de novo pelo código da branch (no ensaio e
    em produção, antes do apply), e de novo em produção depois do deploy — os três iguais. Mais o md5 das policies e das
    funções fora da fase, o smoke, o conferidor e as 13 checagens.
12. **A contração no banco.** Uma migration própria, `0217_contracao_tentativas_senha.sql`, `-- classe: DESTRUTIVA`
    (`drop table`), aplicada só depois do deploy e da prova com a senha de prova, com a janela remedida em CADA banco logo
    antes do apply (`service_role` = 16 em produção; 0 no ensaio desde o restore): `drop function
    public.registrar_tentativa_senha(text, integer, integer)` e `drop table public.senha_tentativas`, sem `if exists`, sem
    `cascade`. **As 7 linhas NÃO vão para `backups_migration`**: são contadores de uma janela de 60 s vencida há semanas
    (conferido por contagem: todas com `janela_fim < now()`), sem valor para o sistema, e a chave é um IP — guardar IP
    sem finalidade contraria a minimização; a disciplina da F63 é para valor VIVO sobrescrito, e aqui nada que o sistema
    leia se perde. Registrado na ata. O rollback (decisão 18/`F68B-desfaz.sql`) recria as duas como a `0025` (tabela
    vazia). Os catálogos (`catalogo_policies` `k_infra`/`k_sem_select`, `catalogo_secdef` `k_secdef`,
    `empresa_no_vocabulario` 5a/5b, `catalogos-seguranca.test.ts`) passam a refletir a ausência no mesmo commit da `0217`.
    **O encadeamento dos rollbacks**: `F68B-desfaz.sql` (recria as 2 peças se faltarem, `create … if not exists`/`create
    or replace`; devolve `dados` ao corpo da `0212`; derruba as 3 auxiliares) → `F68-desfaz.sql` (inalterado: não toca as
    peças, e as encontra de pé) → os anteriores. Idempotente nos dois estados (só a expansão; expansão + contração).
13. **A contração no app e no ambiente.** `view-cookie.ts` sai; o proxy deixa de apagar o `wap_view` (nenhum é válido
    desde 20/11; o órfão morre sozinho, e nada o lê). `VIEW_SESSION_SECRET` sai do `.env.example`, da linha 52 do `ci.yml`,
    do `README.md:26`, do comentário de `medir.mjs` (vira passado) e da lista de chaves sensíveis de
    `observabilidade-linha.test.ts` (como a ordem pede). *(Corrigido na revisão adversarial, 30/11: o plano o mantinha lá
    como exemplo da redação, com um motivo falso — `MS_CLIENT_SECRET`, no mesmo caso, já exercita o mesmo ramo da regex.
    A trava de mesa da contração ficou SEM exceção.)*
    Na Vercel: `vercel env ls` (só NOMES) e `vercel env rm VIEW_SESSION_SECRET <ambiente>` onde existir; sem CLI ou sem
    permissão, o comando no topo do relatório. `INVENTARIO-CREDENCIAIS.md` registra a saída.
14. **O `ViewerAutoRefresh` e a memória do "Ao vivo".** Ele sai de `(app)` e vive em `/r/**`, com o comportamento da F50
    (60 s; pausa em aba oculta; um refresh ao voltar; coalesce pelo `isPending`); ganha o teste de interação
    `viewer-auto-refresh.dom.test.tsx`. `LembrarRelatorioVisitado` grava a filial ao vivo visitada, e o item "Ao vivo" do
    `ViewerNav` volta a ler a memória, montando o endereço da PORTA (`caminhoDaPorta(<empresa>, <filial>)`). O custo: cada
    aba aberta refaz todas as leituras por minuto — medido na Frente G (chamadas por render); o contador da porta só pesa
    em `abrir` (confirmado no corpo: `porta_tentativas` só é tocada por `relatorio_publico_abrir`), então o refresh não
    tranca a porta.
15. **O ramo morto.** Os ternários do fato 14 saem; `resolverAcessoRelatorio` segue devolvendo só o operador; as páginas
    deixam de testar o modo; os componentes mantêm a prop `ehOperador` (a porta a usa com `false`). O diff é só remoção (e
    a troca de cada `ehOperador`/`acesso.modo === 'operador'` pelo ramo do operador), declarado linha a linha no RELATORIO.
16. **O smoke.** O mapa de rotas ganha `/r/<slug>/relatorios/geral` sem cookie → a entrada da mesma empresa (307), e um
    pedido de leitura com token inválido → `{"ok": false, "recusa": "sessao"}`, sem escrita. Sem prova positiva agendada
    (a senha só do smoke é da F73).
17. **O injetor**: uma mutação por classe de trava da F68B que nenhum teste de mesa já derruba — (1) o filtro de empresa
    tirado de uma auxiliar (V14); (2) uma coluna de pessoa numa auxiliar (V16); (3) a conferência da filial tirada (V13);
    (4) a validação do período tirada (V17); (5) a sessão revogada aceita num pedido de leitura (V15); (6) a ordem de uma
    leitura trocada (a equivalência); (7) uma auxiliar executável por `anon` (4c); (8) a contração desfeita (5c). Teto
    197 → 205, com o porquê datado; a quarentena continua abaixo de ⅓.
18. **A forma das respostas.** Cada pedido tem a sua forma Zod estrita em `publico.ts`, reaproveitando as `LEITURA_*` da
    F58 sem os campos de pessoa (`.omit`) onde existem, e nova onde não existem; um teste confere que as chaves de cada
    forma = as da lista branca do pedido. O conferidor de formas NÃO ganha os pedidos da porta: ele entra como a conta do
    smoke (`authenticated`), e a porta é `anon` com uma sessão — que só existe na janela da senha de prova. A conferência
    das formas da porta contra o dado de PRODUÇÃO é a própria prova de ponta a ponta (a fonte da porta faz o `safeParse`
    de toda resposta: uma linha fora da forma LANÇA e a combinação reprova) — o script imprime, por pedido, quantas
    respostas e linhas passaram.
19. **"`abrir` sem `exception`"**: a trava de mesa sobre o corpo vigente (decisão da ordem; sabotagem I).
20. **Quando a porta falha.** A mesma regra da montagem de hoje: a série do estado degrada (o card some); o mínimo do
    catálogo degrada; o resto derruba a página para o `error.tsx` da porta (o boundary da F68) — nunca meio relatório sem
    aviso. Uma recusa no meio da montagem vira `RecusaDaPorta`: `sessao` → a entrada da mesma empresa; `empresa` e
    `filial` → 404; `argumentos` → erro (é defeito do app, não do visitante).

---

## 7. As migrations e a ORDEM DE ROLLBACK

| # | arquivo | classe | o quê | rollback (o inverso, no rodapé) |
|---|---|---|---|---|
| 1 | `0213_porta_leituras_ativos.sql` | ADITIVA | `relatorio_publico_ler_ativos` (invoker, sem EXECUTE) | `drop function` |
| 2 | `0214_porta_leituras_movimentacoes.sql` | ADITIVA | `relatorio_publico_ler_movimentacoes` | `drop function` |
| 3 | `0215_porta_leituras_itens.sql` | ADITIVA | `relatorio_publico_ler_itens` | `drop function` |
| 4 | `0216_porta_publica_leituras.sql` | ADITIVA | `create or replace` de `relatorio_publico_dados`: os 25 pedidos `ler_*`, a seção `leituras` do `k_lista`; os 5 pedidos da F68 byte a byte | `create or replace` com o corpo da `0212` |
| 5 | `0217_contracao_tentativas_senha.sql` | DESTRUTIVA | `drop function registrar_tentativa_senha`, `drop table senha_tentativas` — SÓ depois do deploy e da janela | recriar as duas como a `0025` (tabela vazia) |

A EXPANSÃO (1–4) entra antes do deploy (o app novo chama os pedidos novos; o velho segue achando os antigos — a Skew
Protection não pesa). A CONTRAÇÃO (5) entra depois do deploy, da prova com a senha de prova e da janela remedida.

**A ordem de rollback** (o inverso do apply): revert do PR de código + deploy PRIMEIRO; depois
`supabase/rollback/F68B-desfaz.sql`, que faz, nesta ordem: (5) recria as peças se faltarem; (4) `dados` volta à `0212`;
(3, 2, 1) derruba as auxiliares; `notify pgrst`. Ensaiado por `supabase/tests/f68b_rollback.sql` (até a impressão do
catálogo de antes da `0213`), com o irmão `rollback-f68b.test.ts`; e roda ANTES do `F68-desfaz.sql` em todos os roteiros
de rollback F62–F68.

---

## 8. Commits, pushes e portões

1. `docs(f68b)`: a ordem, este plano, o "antes".
2. `test(f68b)`: as travas vermelhas (Frente B) + `scripts/perf/regua-snapshot.mts`, com a saída vermelha em
   `f68b-evidencias/B-travas/`.
3. `refactor(f68b)`: a fonte do operador e a montagem em `relatorios/montagem/` — a régua conferida igual no ensaio e em
   produção pelo código da branch ANTES de escrever a fonte da porta.
4. `feat(f68b)`: uma migration por commit (`0213`–`0216`), com `db:lock`.
5. `test(f68b)`: `isolamento_viewer.sql` estendido, a equivalência leitura a leitura, o catálogo, o rollback.
6. `feat(f68b)`: a fonte da porta, `publico.ts`, a página, o `ViewerAutoRefresh`, a memória, a fronteira, o ramo morto.
7. `feat(f68b)`: a `0217` e a contração no app, com os catálogos.
8. `test(f68b)`: o smoke e o injetor.
9. `docs(f68b)`: os documentos. 10. `chore(f68b)`: a versão.

Pushes agrupados (cota de CI): (i) as travas vermelhas, PR em rascunho; (ii) tudo até o código congelado; (iii) só se o CI
pedir correção. Portões: travas + CI verdes → apply no ensaio → prova viva e equivalência limpas → apply em produção →
catálogo, smoke e conferidor limpos → merge → régua igual e prova com a senha de prova → contração → Parte B → fechamento.

---

## 9. O SHA de código congelado

**`4e3b4ce1`** (30/11/2026) — o último commit que toca `src/**`, `scripts/**` ou `supabase/**`. Congelado primeiro em
`4b190965` (a revisão adversarial); o CI desse SHA acusou UMA mutação que abortava o roteiro em vez de reprovar
(`f68-gestao-sem-guarda-da-empresa`), e o conserto (o roteiro, mais o `--html` da régua que a prova de produção pede)
moveu o congelamento para `4e3b4ce1`. Depois dele, só `docs/**` e `CHANGELOG.md` (salvo o que o CI ou o apply pedirem —
declarado no relatório).
Na mesa, nesse SHA: vitest 286 arquivos / 9.202 casos; `lint`, `typecheck`, `build`, `contraste` e `verificar:actions`
limpos; a mesa PGlite com 69 roteiros, 1.424 ✓ e só os 9 ✗ de ambiente conhecidos; as oito mutações da fase detectadas.

---

## 10. O que este plano NÃO promete

- Que o ao vivo caiba nos 3 s com o dobro do dado de hoje (a medição é com o volume de hoje).
- Que nenhum nome passe pelo TEXTO LIVRE (observação, texto de anotação, chamado) — a decisão 7 da F68.
- Que uma segunda empresa real leia pela porta (não há segunda empresa nos bancos vivos; a prova é a fixture do CI).
- Que a função as-of não calcule `colaborador`/`setor` por dentro: ela calcula; a porta não os seleciona.
- Que o Consolidado do OPERADOR seja de uma empresa só para quem é membro de duas (a RLS mostra as duas; é a F70) — a
  equivalência de ponta a ponta é medida com contas de uma empresa só.
