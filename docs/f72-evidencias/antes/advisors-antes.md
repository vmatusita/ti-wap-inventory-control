# F72 · Advisors do Supabase — o "antes" (produção e ensaio)

Fonte: chamadas `get_advisors` (MCP Supabase), quatro no total: security e performance em cada projeto.
Projetos: PRODUÇÃO = `pbtjcalbmepmrqzprusb`; ENSAIO = `sgmvldiizsrjbxzzpmhh`.
Carimbo (UTC, campo `observed_at` das findings):

| Projeto | Tipo | observed_at (UTC) |
|---|---|---|
| Produção | security | 2026-12-10T13:32:15.247Z |
| Produção | performance | 2026-12-10T13:32:15.510Z |
| Ensaio | security | 2026-12-10T13:32:16.005Z |
| Ensaio | performance | 2026-12-10T13:32:16.256Z |

Linha de base da F71: `docs/f71-evidencias/antes/antes-09-12.txt`, seção (3). Os números de referência foram transcritos do enunciado desta tarefa; o arquivo não foi reaberto.

Regra desta medição: só nível, nome e contagem. Detalhes das findings não foram copiados. Nomes de funções e de policies aparecem por serem nomes de objeto.

## 1. Security

| Nível | Nome do lint | Produção | Ensaio | Linha de base F71 (produção) |
|---|---|---|---|---|
| INFO | rls_enabled_no_policy | 8 | 8 | 8 |
| WARN | anon_security_definer_function_executable | 2 | 2 | 2 (anon) |
| WARN | authenticated_security_definer_function_executable | 59 | 59 | 58 → 59 |
| WARN | auth_leaked_password_protection | 1 | 1 | 1 |

Notas:
- `rls_enabled_no_policy` (8, produção e ensaio): tabelas com RLS ligada e sem policy: `ambiente`, `backups_migration`, `empresa_dominios`, `empresas`, `plataforma_admins`, `porta_tentativas`, `senhas_acesso`, `sessoes_visualizador`. Ficam fora do escopo da F72, que mexe só nas 19 policies de SELECT listadas no enunciado.
- `anon_security_definer_function_executable` (2, produção e ensaio): `relatorio_publico_abrir` e `relatorio_publico_dados`. Não mudam na F72 (o enunciado diz que nenhuma função muda).
- `authenticated_security_definer_function_executable`: 58 na F71 para 59 agora. O enunciado lista o número como 59 e a contagem medida bate com esse valor. O acréscimo de uma função definer para `authenticated` desde a F71 deve ser revisto na F72B.
- `auth_leaked_password_protection` (1): proteção contra senha vazada desligada. Configuração do Auth, não é objeto de banco.

### 1.1 Funções `SECURITY DEFINER` executáveis por `authenticated` (produção, 59 nomes, ordem alfabética)

acrescentar_dominio_da_empresa, apagar_ativo, apagar_ativos_conflito_filiais, apagar_item, apagar_movimentacao, apagar_usuario, checagens_integridade_resumo, conferir_troca_de_email, conta_por_email, contas_da_empresa, contas_da_plataforma, contexto_com_marca, definir_papel_usuario, definir_situacao_na_empresa, definir_status_usuario, definir_vinculos_usuario, dev_checagem_login_divergente, dev_checagens_integridade, dominios_da_empresa, e_admin, e_admin_na, e_dev_na, e_plataforma, empresas_de_admin, empresas_de_escrita, empresas_do_membro, encerrar_sessoes_usuario, estorno_item_coerente, forcar_estado_ativo, forcar_saldo_item, ids_do_suporte_do_sistema, importar_ativos_substituir, ledger_de_migracoes, login_bloqueado_desejado, papel_atual, papel_na_empresa, perfis_de_colegas, pode_escrever, pode_escrever_arquivo_termo, pode_escrever_filial, pode_escrever_na, pode_escrever_termo, pode_escrever_unidade, pode_ler_arquivo_termo, previa_reset, registrar_limpeza_termos_sem_linha, resetar_acervo, resetar_itens, retirar_dominio_da_empresa, senha_acesso_conferir, senha_acesso_criar, senha_acesso_definir_status, senhas_acesso_da_empresa, termo_ancora_coerente, tirar_da_empresa, ultima_migracao_aplicada, unidades_de_escrita, versoes_visiveis_desde, vincular_conta

Contagem: 59 nomes, igual ao `count` do lint.

Ensaio: a lista tem os mesmos 59 nomes. Comparação feita nome a nome, sem diferença.

Observação para a F72B: a lista inclui `papel_atual`, `e_admin`, `e_admin_na`, `pode_escrever`, `pode_escrever_na`, `empresas_de_admin`, `empresas_de_escrita`, `empresas_do_membro` e `unidades_de_escrita`. São as funções que o enunciado manda manter byte a byte na F72. O lint não depende do piso das policies, então a F72 não deve mudar esta contagem.

## 2. Performance

| Nível | Nome do lint | Produção | Ensaio | Linha de base F71 (produção) |
|---|---|---|---|---|
| INFO | unindexed_foreign_keys | 36 | 36 | 36 |
| INFO | no_primary_key | 1 | 1 | 1 |
| INFO | unused_index | 6 | 34 | 6 |
| WARN | multiple_permissive_policies | 1 | 1 | 1 |

Notas:
- `unused_index`: produção 6, igual à linha de base. Ensaio 34, diferença grande. Fica como observação, sem análise: no ensaio o uso dos índices depende do histórico de carga, e a F72 não cria nem remove índice.
- `no_primary_key` (1, produção e ensaio): tabela `_bkp_relatorios_gerados_f6a`, tabela de backup. Não entra na F72.
- `multiple_permissive_policies` (1, produção e ensaio): tabela `pendencias_item`, role `authenticated`, ação `UPDATE`, policies `pendencias_item admin reabre` e `pendencias_item operador resolve`. A F72 mexe no piso de SELECT, e o UPDATE dessa tabela não entra no conjunto das 19. O lint continua igual depois da F72, a menos que a migration mexa nessas policies de UPDATE.

## 3. Comparação com a linha de base da F71

- Produção, security: rls_enabled_no_policy 8, anon 2, authenticated 59 (a F71 registrou 58), leaked 1. Diferença única: authenticated 58 → 59.
- Produção, performance: unindexed_foreign_keys 36, no_primary_key 1, unused_index 6, multiple_permissive 1. Todos iguais à F71.
- Ensaio: security igual à produção. Performance igual à produção, exceto unused_index (34).

## 4. Pendências

- PENDÊNCIA: a linha de base F71 foi transcrita do enunciado desta tarefa e não foi conferida no arquivo `docs/f71-evidencias/antes/antes-09-12.txt`.
- PENDÊNCIA: a origem do acréscimo de `authenticated` de 58 para 59 desde a F71 não foi investigada. A F72B deve identificar a função nova.
