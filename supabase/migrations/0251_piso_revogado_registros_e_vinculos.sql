-- =============================================================================
-- 0251_piso_revogado_registros_e_vinculos.sql — F72 (10/12/2026): a revogação do piso de leitura, lote 3 de 5
-- =============================================================================
-- classe: ADITIVA (três policies de SELECT perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 3 apaga o piso `(select public.papel_atual()) is not null` da leitura dos VÍNCULOS de uma conta com
-- a empresa (`membros`, `operador_filiais`) e dos RELATÓRIOS gerados (`relatorios_gerados`), na ordem de lock da 0178.
-- `import_logs` e `eventos_admin` (as outras duas da 0178) leem por CARGO (`e_admin()`) e ficam — são da F72B. Mesmo
-- nome, mesmo `to authenticated`, o recorte `empresa_id = any (array (select public.empresas_do_membro()))` como termo
-- único. O porquê, a prova e o lock: os da 0249 (PLAN-F72.md §3 e §5).
--
-- POR QUE É INERTE. O recorte verdadeiro implica o piso não nulo para toda sessão (0249; PLAN-F72.md §3). Em `membros`,
-- a policy chama `empresas_do_membro()`, que lê `membros` como o DONO (`security definer`, 0225): não recursa, e nenhuma
-- destas tabelas tem `force row level security` (R-ACC-72, item 1; o 4-bis de catalogo_policies.sql confere). O app lê o
-- próprio cargo por `papel_atual()` pela RPC — função `security definer`, fora desta policy: o que ele lê não muda.
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 19 (`relatorios_gerados / operador gera` fica com o piso de
-- cargo `pode_escrever()`, que é a F72B), nenhuma linha. Cada comando é um `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- membros (0153; o recorte desde a 0178)
alter policy "leitura operador" on public.membros
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- operador_filiais (0070; o recorte desde a 0178)
alter policy "leitura operador" on public.operador_filiais
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- relatorios_gerados (0070; o recorte desde a 0178)
alter policy "leitura operador" on public.relatorios_gerados
  using (empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72-evidencias/instrumentos.sql, bloco (4): as 11 dos lotes 1 a 3 na forma do recorte; as outras 8 das 19 ainda
--   com o piso; o md5 do "resto" (as 43 fora das 19) e o dos corpos de função de public iguais aos de antes; a prova
--   conta a conta REAL do lote com 0 divergência.
--
-- ROLLBACK (supabase/rollback/F72-desfaz.sql — idempotente, de qualquer estado intermediário): cada policy de volta ao
-- texto de antes, por `alter policy` literal, com o piso por extenso (a forma está no rodapé da 0249).
