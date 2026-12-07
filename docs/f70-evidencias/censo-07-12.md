# F70: o censo de 07/12/2026 (provisório, F69B aberta)

Só contagem, nome de objeto de esquema, texto de esquema, plano e hash. Nenhum id, nome, e-mail, patrimônio, rótulo ou
texto de linha. Nenhuma escrita em banco vivo. O `.env.local` não foi aberto.

**Provisório.** A F69B não fechou (a `0230` não está em nenhum banco). Depois dela, a run da F70 refaz este censo com
[`instrumentos.sql`](instrumentos.sql) e grava o "antes" definitivo em `docs/f70-evidencias/antes/`.

## Horários (America/Sao_Paulo)

| Medição | Banco | Horário |
|---|---|---|
| Estado da F69B (ledger, tag, PRs, árvore) | os dois + git | 10:40–10:45 |
| Instrumento 1 (catálogo) e 3 (checagens) | os dois | 10:57–10:58 |
| Instrumento 4 (visão conta a conta) | ensaio · produção | 10:58:14 · 10:58:24 |
| Instrumento 5 (planos) | ensaio · produção | 10:58:37 · 10:58:53 |
| Instrumento 2 (`pg_stat_user_indexes`) | produção | 10:58 |
| Advisors (segurança e performance) | os dois | 11:06 |
| Censo do disco (8 frentes de leitura + 4 verificações) | branch `f70-empresa-da-sessao` | 10:45–11:10 |

## 1. Estado da F69B

| Item | Medido |
|---|---|
| Última migration no ledger | `observabilidade_sem_legada` (a `0229`) nos dois; a `0230` ausente nos dois |
| Linhas do ledger | produção 213 · ensaio 226 |
| Tag `v1.79.0` | ausente local e no `origin` (a última é `v1.78.0`) |
| `origin/f69b-pos-deploy` | `afd1ca1e`, sem PR mergeado; PRs abertos só do dependabot |
| `RELATORIO-F69B.md` | ainda com os marcadores `⟨G⟩` |
| Árvore | limpa (fora `docs/f70-evidencias/`, desta run) |

## 2. Catálogo (instrumento 1): idêntico nos dois bancos

| Medida | Valor |
|---|---|
| `fn_n` / `fn_secdef` | 133 / 81 |
| `fn_md5` (nome, argumentos, definer, md5 do `prosrc`, EXECUTE de anon/authenticated/service_role) | `2f1748fd77574b76acd63859f6c23dd3` |
| `pol_n` / `pol_md5` | 62 / `4b47960002a1d5c030801e850a5af8e8` |
| Índices por tabela | `ativos` 9 · `import_logs` 4 · `eventos_admin` 3 · `movimentacoes` 14 · `lancamentos_item` 13 |
| `indices_md5` | `916a0af4d5e26e7330dd6cb7d75b2b4f` |
| `v_estoque_atual` | def md5 `7dfa2ed9ceae80605a6090eb1ef262c6` · `{security_invoker=true}` · ACL `arwdDxtm` para `postgres`, `anon`, `authenticated`, `service_role` · colunas `filial, categoria, status, total` · 0 views e 0 funções dependentes |
| Chaves de `filiais` | `UNIQUE (empresa_id, id)` · `PRIMARY KEY (id)` · `UNIQUE (empresa_id, slug)` |
| Funções `^contexto` | 0 |
| `server_version` | produção 17.6 · ensaio 17.11 |

## 3. Contagens

| Tabela | Produção | Ensaio |
|---|---|---|
| `empresas` | 1 | 1 |
| `profiles` | 17 | 5 |
| contas no Auth (contagem) | 14 | n/m |
| `membros` (ativas) | 17 (14) | 5 (3) |
| `operador_filiais` | 25 | 5 |
| `plataforma_admins` | 2 | 0 |
| `filiais` | 6 | 6 |
| `empresa_dominios` | 3 | n/m |
| `movimentacoes` | 4.063 | 3.245 |
| `ativos` | 1.634 | 1.606 |
| `lancamentos_item` | 531 | 35 |
| `eventos_admin` | 130 | 11 |
| `import_logs` | 12 | 4 |

n/m = não medido nesta passada.

## 4. As 13 checagens (instrumento 3, `checagens_integridade_nucleo()`, só `chave` e `total`)

| Banco | Diferentes de 0 | Zeradas |
|---|---|---|
| Produção | `backup_orfao` 12 · `arquivo_termo_orfao` 3 · `conflito_entre_filiais` 56 · `detentor_em_estado_sem_dono` 1 | 9 |
| Ensaio | `operador_sem_filial` 1 | 12 |

`checagens_integridade_resumo()` recusou como `postgres` (42501, a guarda dela). A medição usou o núcleo.

## 5. A visão conta a conta (instrumento 4)

O vetor de cada conta é `pne` (`papel_na_empresa` da legada), `plat` (`e_plataforma()`), `em` (contagem de
`empresas_do_membro()`), `wap` (se a legada está no conjunto), `fil` (filiais visíveis), `fa` (filiais ativas) e `ue`
(contagem de `unidades_de_escrita()`). Cada conta foi lida com as claims dela, numa transação só de leitura. A saída é só
contagem, md5 e histograma.

**Produção**, 14 contas, md5 `d3691c37a3c5df3eb4074652cf4d2c9a`:

| Vetor | Contas |
|---|---|
| `pne=dev\|plat=true\|em=1\|wap=true\|fil=6\|fa=6\|ue=6` | 2 |
| `pne=admin\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=6` | 2 |
| `pne=consulta\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=0` | 5 |
| `pne=operador\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=1` | 3 |
| `pne=operador\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=2` | 2 |

**Ensaio**, 5 contas, md5 `7f842dc68396154e5234536423902962`:

| Vetor | Contas |
|---|---|
| `pne=-\|plat=false\|em=0\|wap=false\|fil=0\|fa=0\|ue=0` | 2 |
| `pne=admin\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=6` | 1 |
| `pne=consulta\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=0` | 1 |
| `pne=operador\|plat=false\|em=1\|wap=true\|fil=6\|fa=6\|ue=0` | 1 |

## 6. Os planos (instrumento 5)

EXPLAIN (format json, sem ANALYZE), como `authenticated`, com as claims de uma conta admin/dev viva da legada. A saída é o
esqueleto em pré-ordem com os nomes de índice. "hoje" é a consulta de hoje. "f70" é a mesma consulta com
`where empresa_id = <a legada>`.

| Consulta | Produção | Ensaio |
|---|---|---|
| `mov_hoje` | `Limit > Result > ProjectSet > Result > Index Scan[movimentacoes_data_ordem_idx]` | idem |
| `mov_f70` | `… > Index Scan[movimentacoes_data_ordem_idx]` | `… > Sort > Index Scan[movimentacoes_empresa_id_uidx]` |
| `ativos_hoje` | `… > Sort > Seq Scan` | `… > Sort > Bitmap Heap Scan > Bitmap Index Scan[ativos_empresa_id_uidx]` |
| `ativos_f70` | `… > Sort > Seq Scan` | `… > Sort > Index Scan[ativos_empresa_id_uidx]` |
| `lanc_hoje` | `… > Incremental Sort > Index Scan[lanc_item_created_idx]` | `… > Sort > Seq Scan` |
| `lanc_f70` | `… > Incremental Sort > Index Scan[lanc_item_created_idx]` | `… > Sort > Seq Scan` |
| `eventos_hoje` | `… > Incremental Sort > Index Scan[eventos_admin_quando_idx]` | `… > Sort > Seq Scan` |
| `eventos_f70` | `… > Incremental Sort > Index Scan[eventos_admin_quando_idx]` | `… > Sort > Seq Scan` |
| `import_hoje` | `… > Sort > Seq Scan` | `… > Sort > Seq Scan` |
| `import_f70` | `… > Sort > Seq Scan` | `… > Sort > Seq Scan` |

As consultas:
- `movimentacoes order by data desc, ordem desc limit 30`;
- `ativos order by updated_at desc, id asc limit 50`;
- `lancamentos_item order by created_at desc, id desc limit 30`;
- `eventos_admin order by quando desc, id desc limit 25`;
- `import_logs order by created_at desc limit 50`.

## 7. `pg_stat_user_indexes` em produção (instrumento 2)

| Tabela | Índice: scans |
|---|---|
| `movimentacoes` | `mov_ativo_idx` 18.618.246 · `movimentacoes_estorno_de_idx` 401.234 · `movimentacoes_pkey` 275.150 · `movimentacoes_data_ordem_idx` 60.937 · `movimentacoes_colaborador_idx` 23.162 · `movimentacoes_ordem_lista_idx` 20.200 · `mov_filial_data_idx` 14.648 · `mov_created_idx` 6.958 · `movimentacoes_empresa_id_uidx` 6.391 · `movimentacoes_criado_por_idx` 1.167 · `movimentacoes_filial_destino_id_idx` 675 · `movimentacoes_motivo_idx` 27 · `movimentacoes_ordem_uidx` 12 · `movimentacoes_forcado_idx` 3 |
| `ativos` | `ativos_pkey` 4.855.015 · `ativos_empresa_id_uidx` 298.313 · `ativos_patrimonio_idx` 25.357 · `ativos_patrimonio_service_tag_uidx` 16.414 · `ativos_filial_status_idx` 13.741 · `idx_ativos_substitui_ativo_id` 9.410 · `ativos_categoria_idx` 250 · `ativos_colaborador_idx` 12 · `ativos_service_tag_sem_patrimonio_uidx` 1 |
| `lancamentos_item` | `lanc_item_chamado_idx` 63.353 · `lanc_item_colaborador_idx` 17.213 · `lanc_item_filial_data_idx` 13.013 · `lancamentos_item_empresa_id_uidx` 12.186 · `lanc_item_estorna_uidx` 2.315 · `lancamentos_item_pkey` 1.222 · `lanc_item_item_filial_idx` 945 · `lanc_item_created_idx` 866 · `lanc_item_mov_idx` 635 · `lanc_item_criado_por_idx` 453 · `lanc_item_pendencia_idx` 42 · `lancamentos_item_forcado_idx` 0 · `lancamentos_item_regularizacao_idx` 0 |
| `eventos_admin` | `eventos_admin_quando_idx` 227 · `eventos_admin_pkey` 6 · `eventos_admin_autor_idx` 3 |
| `import_logs` | `import_logs_created_idx` 187 · `import_logs_pkey` 4 · `import_logs_filial_idx` 2 · `import_logs_filial_hash_idx` 0 |

Nomes completos, como no catálogo. Os scans são acumulados desde o último reset de estatística.

## 8. Advisors (contagem por nível e nome)

| Banco | Tipo | Contagem |
|---|---|---|
| Produção | segurança | INFO `rls_enabled_no_policy` 8 · WARN `anon_security_definer_function_executable` 2 · WARN `authenticated_security_definer_function_executable` 49 · WARN `auth_leaked_password_protection` 1 |
| Produção | performance | INFO `unindexed_foreign_keys` 38 · INFO `no_primary_key` 1 · INFO `unused_index` 6 · WARN `multiple_permissive_policies` 1 |
| Ensaio | segurança | INFO `rls_enabled_no_policy` 8 · WARN `anon_security_definer_function_executable` 2 · WARN `authenticated_security_definer_function_executable` 49 · WARN `auth_leaked_password_protection` 1 |
| Ensaio | performance | INFO `unindexed_foreign_keys` 38 · INFO `no_primary_key` 1 · INFO `unused_index` 35 · WARN `multiple_permissive_policies` 1 |

## 9. O disco (branch `f70-empresa-da-sessao`, `b58b4136`)

| Medida | Valor | Como |
|---|---|---|
| `empresaDaOperacao(` fora de teste e de `empresa-legada.ts` | 66 em 24 arquivos | varredura por arquivo, sem comentário (o mapa de cada chamada está no PLAN §2.3) |
| O literal uuid da legada fora de teste | 2 arquivos: `auth/empresa-legada.ts`, `auth/legada-permanente.ts` | `grep -rln` |
| `recorteDe(` real | 14 (13 na área logada + 1 na porta) | `grep`, sem comentário e sem a declaração |
| `listarFiliais(` | 33 chamadas em 29 arquivos fora de teste | `grep` |
| `filiaisDoConsolidado` | 5 usos | `grep` |
| `.from` das 5 tabelas em `src` fora de teste | 131 ocorrências textuais; `fonte-operador.ts` 13, `movimentacoes.ts` 12, `import-logs.ts` 12, `dev-destrutivo.ts` 12, `ativos.ts` 10, `itens.ts` 8 | `grep -c` |
| `page.tsx` na área logada / dinâmicas / com `?filial=` / com a filial no caminho | 30 / 4 / 7 / 1 | `find` + `grep` |
| `'use server'` | 22 arquivos | `grep -l` no início de linha |
| `notFound()` real | 4 na área logada · 5 em `src/lib` | `grep`, sem comentário |
| Testes | 298 arquivos (`src` 277, `scripts` 21) | `git ls-files` |
| `supabase/tests/*.sql` | 74 (73 roteiros + `_asserts.sql`) | `ls` |
| Injetor | 225 + 2 em quarentena | importando `scripts/db/mutacoes.mjs` |
| `migrations.lock.json` | 229 entradas, última `0230` | leitura do JSON |
| `RECRIACOES_AUTORIZADAS` | 35 chaves | `migrations-f38.test.ts` |
| Documento de regras de acesso | até o R-ACC-188 | `grep` |
| `ADR-002` / RUNBOOK | §23 / Anexo F69B | `grep` |
| Paleta de comandos | 681 linhas | `wc -l` |
