-- =====================================================================================================================
-- 0232_indices_de_lista_por_empresa.sql — F70 (07/12/2026): os cinco índices de lista liderados pela empresa (2 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (cinco índices novos; nenhum antigo cai, nenhuma linha muda)
--
-- Decisão 07/12-3 do Johnny e PLAN-F70.md §4 / decisão 9. A partir da F70 as listas paginadas das cinco tabelas pedem a
-- empresa escolhida como IGUALDADE (`daEmpresa`, src/lib/empresa/igualdade.ts) e ordenam como hoje. Cada índice põe
-- `empresa_id` na frente e a ordem da lista em seguida: com a igualdade na 1ª coluna, a varredura direta já sai na ordem
-- pedida, sem Sort (a régua: o roteiro planos_listas_f70.sql, com fixture de duas empresas, assertado pelo NOME do índice).
--   movimentacoes      listarMovimentacoes          data desc, ordem desc
--   ativos             listarAtivos (padrão)        updated_at desc, id asc
--   lancamentos_item   getHistoricoLancamentos      created_at desc, id desc
--   eventos_admin      listarEventosAdmin           quando desc, id desc
--   import_logs        listarImportLogs             created_at desc
-- Os índices de ordem de hoje FICAM (movimentacoes_data_ordem_idx, lanc_item_created_idx, eventos_admin_quando_idx,
-- import_logs_created_idx): todos têm consumidor (pg_stat_user_indexes, PLAN §4.2), e a regra 07/12-3 só tira um antigo
-- com a prova de que ninguém depende dele.
-- CREATE INDEX comum, não CONCURRENTLY: o apply roda numa transação só com o ledger, e CONCURRENTLY não roda em transação.
-- O lock SHARE bloqueia escrita, não leitura, pelo tempo do build — milissegundos com os volumes de hoje (4.063 / 1.634 /
-- 531 / 130 / 12 linhas). Os de eventos_admin e import_logs cobrem a FK de uma coluna (empresa_id) de cada tabela: o
-- advisor unindexed_foreign_keys cai de 38 para 36.
-- =====================================================================================================================

set lock_timeout = '2s';

create index movimentacoes_empresa_data_ordem_idx on public.movimentacoes (empresa_id, data desc, ordem desc);
create index ativos_empresa_atualizado_idx on public.ativos (empresa_id, updated_at desc, id);
create index lanc_item_empresa_created_idx on public.lancamentos_item (empresa_id, created_at desc, id desc);
create index eventos_admin_empresa_quando_idx on public.eventos_admin (empresa_id, quando desc, id desc);
create index import_logs_empresa_created_idx on public.import_logs (empresa_id, created_at desc);

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e plano) ----------
--   os cinco no catálogo com a definição acima; índices por tabela 9→10 · 4→5 · 3→4 · 14→15 · 13→14; os planos das cinco
--   listas (EXPLAIN como authenticated): no ensaio com fixture, Index Scan no índice novo e sem Sort; em produção, nenhum
--   plano piora (sem Seq Scan novo, sem Sort novo).
--
-- ROLLBACK (supabase/rollback/F70-desfaz.sql):
--   drop index if exists public.movimentacoes_empresa_data_ordem_idx;
--   drop index if exists public.ativos_empresa_atualizado_idx;
--   drop index if exists public.lanc_item_empresa_created_idx;
--   drop index if exists public.eventos_admin_empresa_quando_idx;
--   drop index if exists public.import_logs_empresa_created_idx;
