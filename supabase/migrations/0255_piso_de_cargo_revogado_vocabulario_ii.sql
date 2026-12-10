-- =============================================================================
-- 0255_piso_de_cargo_revogado_vocabulario_ii.sql — F72B (10/12/2026): os pisos de cargo saem, lote 2 de 4
-- =============================================================================
-- classe: ADITIVA (seis policies de escrita perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 2 apaga o piso `(select public.e_admin())` da escrita do vocabulário II, na ordem de comandos da 0177:
-- `kits_modelos` (admin insere, admin atualiza, admin apaga) e `filiais` (admin insere, admin atualiza, admin apaga). Mesmo
-- nome, mesmo comando, mesmo `to authenticated`; o termo `empresa_id = any (array (select public.empresas_de_admin()))` como
-- termo único, no `using` e no `with check` que a policy tem hoje. O porquê, a prova e o lock: os da 0254 (PLAN-F72B.md §3).
--
-- POR QUE É INERTE. `empresa_id ∈ empresas_de_admin()` implica `e_admin()` para toda sessão (0254; PLAN-F72B.md §3).
-- Entre este lote e o seguinte o banco está num repouso válido: umas policies com o piso, outras sem, e as duas formas
-- liberam as mesmas linhas para a mesma sessão.
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 24, nenhuma linha. Cada comando é um `alter policy` literal
-- (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- kits_modelos (0063; o conjunto desde a 0177)
alter policy "admin insere" on public.kits_modelos
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.kits_modelos
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga" on public.kits_modelos
  using (empresa_id = any (array (select public.empresas_de_admin())));

-- filiais (0063; o conjunto desde a 0177)
alter policy "admin insere" on public.filiais
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.filiais
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga" on public.filiais
  using (empresa_id = any (array (select public.empresas_de_admin())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72b-evidencias/instrumentos.sql, bloco (4): as 13 dos lotes 1 e 2 na forma da classe, as 11 dos lotes 3 e 4
--   ainda com o piso, o md5 do "resto" e o dos corpos de função de public iguais aos de antes; a prova conta a conta REAL do
--   lote com 0 divergência; `notify pgrst, 'reload schema'` depois do apply.
--
-- ROLLBACK (supabase/rollback/F72B-desfaz.sql — idempotente, de qualquer estado): cada policy de volta ao texto da 0177, por
-- `alter policy` literal, com o piso `(select public.e_admin())` por extenso (a forma está no rodapé da 0254).
