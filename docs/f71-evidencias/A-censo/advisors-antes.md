# Advisors ANTES da F71 (leitura, get_advisors)

Data da medição: 2026-12-09 (observed_at 16:56 UTC). Producao = pbtjcalbmepmrqzprusb. Ensaio = sgmvldiizsrjbxzzpmhh.

## Tabela: lint | nivel | producao | ensaio

| lint | nivel | producao | ensaio |
|---|---|---|---|
| unindexed_foreign_keys | INFO | 36 | 36 |
| no_primary_key | INFO | 1 | 1 |
| unused_index | INFO | 6 | 34 |
| multiple_permissive_policies | WARN | 1 | 1 |
| rls_enabled_no_policy (security) | INFO | nao medido | 8 |
| anon_security_definer_function_executable (security) | WARN | nao medido | 2 |
| authenticated_security_definer_function_executable (security) | WARN | nao medido | 58 |
| auth_leaked_password_protection (security) | WARN | nao medido | 1 |

Observacao: o security de producao nao foi medido nesta tarefa (ja medido antes, conforme ordem).

## Detalhe dos lints de seguranca (ensaio) — so nomes de funcao e tabela

### rls_enabled_no_policy (INFO, 8)
Tabelas: public.ambiente, public.backups_migration, public.empresa_dominios, public.empresas, public.plataforma_admins, public.porta_tentativas, public.senhas_acesso, public.sessoes_visualizador

### anon_security_definer_function_executable (WARN, 2)
Funcoes: public.relatorio_publico_abrir, public.relatorio_publico_dados

### authenticated_security_definer_function_executable (WARN, 58)
Funcoes (public.*):
acrescentar_dominio_da_empresa, apagar_ativo, apagar_ativos_conflito_filiais, apagar_item, apagar_movimentacao, apagar_usuario, checagens_integridade_resumo, conferir_troca_de_email, conta_por_email, contas_da_empresa, contas_da_plataforma, contexto_com_marca, definir_papel_usuario, definir_situacao_na_empresa, definir_status_usuario, definir_vinculos_usuario, dev_checagem_login_divergente, dev_checagens_integridade, dominios_da_empresa, e_admin, e_admin_na, e_dev_na, e_plataforma, empresas_de_admin, empresas_de_escrita, empresas_do_membro, encerrar_sessoes_usuario, estorno_item_coerente, forcar_estado_ativo, forcar_saldo_item, ids_do_suporte_do_sistema, importar_ativos_substituir, ledger_de_migracoes, login_bloqueado_desejado, papel_atual, papel_na_empresa, perfis_de_colegas, pode_escrever, pode_escrever_arquivo_termo, pode_escrever_filial, pode_escrever_na, pode_escrever_termo, pode_escrever_unidade, pode_ler_arquivo_termo, previa_reset, registrar_limpeza_termos_sem_linha, resetar_acervo, resetar_itens, retirar_dominio_da_empresa, senha_acesso_conferir, senha_acesso_criar, senha_acesso_definir_status, senhas_acesso_da_empresa, termo_ancora_coerente, tirar_da_empresa, ultima_migracao_aplicada, unidades_de_escrita, vincular_conta

### auth_leaked_password_protection (WARN, 1)
Protecao contra senha vazada (HaveIBeenPwned) desabilitada no Auth.

## Detalhe dos lints de performance (contagem por projeto, sem linha)
- unindexed_foreign_keys: 36 em ambos os projetos (mesmo conjunto de tabelas).
- no_primary_key: 1 em ambos (public._bkp_relatorios_gerados_f6a).
- unused_index: producao 6; ensaio 34.
- multiple_permissive_policies: 1 em ambos (public.pendencias_item, role authenticated, action UPDATE).
