-- =============================================================================
-- 0257_piso_de_cargo_revogado_cadastros_e_movimento.sql — F72B (10/12/2026): os pisos de cargo saem, lote 4 de 4 (o último)
-- =============================================================================
-- classe: ADITIVA (sete policies de escrita perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 4 apaga o piso de cargo dos cadastros e do movimento do acervo — o mais escrito, por isso o último —, na
-- ordem de comandos da 0175 (os cadastros) e depois da 0176 (o movimento):
--   `colaboradores` — escrita cria colaborador (`pode_escrever()` → só `empresas_de_escrita()`), admin atualiza colaborador
--                     (`e_admin()` → só `empresas_de_admin()`, no using e no with check);
--   `itens`         — escrita cria item (`pode_escrever()`), admin atualiza (`e_admin()`, using e with check), admin apaga
--                     (`e_admin()`);
--   `anotacoes`     — operador anota (`pode_escrever()` → só `empresas_de_escrita()`); a tabela está na publication do
--                     Realtime (0018), mas o Realtime autoriza pela policy de SELECT, que não muda aqui;
--   `pendencias_item` — pendencias_item admin reabre: sai SÓ o `(select public.e_admin())`. O conjunto de admin, o par
--                     `(empresa_id, filial_id) in (select … from public.unidades_de_escrita() u)` e o `status` (`'resolvida'`
--                     no using, `'aberta'` no with check) ficam, na mesma ordem.
-- Mesmo nome, mesmo comando, mesmo `to authenticated`.
--
-- POR QUE É INERTE. `empresa_id ∈ empresas_de_admin()` ⇒ `e_admin()` e `empresa_id ∈ empresas_de_escrita()` ⇒
-- `pode_escrever()`, para toda sessão (0254; PLAN-F72B.md §3). Na "admin reabre" a conjunção de hoje é A ∧ B ∧ pares ∧
-- status; como B ⇒ A, ela é B ∧ pares ∧ status.
--
-- O que NÃO muda: nenhuma função (as três do cargo sem empresa saem na 0258, a contração), nenhuma policy fora das 24,
-- nenhuma linha. Depois deste lote, NENHUMA policy de `public` ou de `storage` cita `e_admin()`, `pode_escrever()` ou
-- `papel_atual()` (a 6a de catalogo_policies.sql, invertida de novo). Cada comando é um `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- colaboradores (0112; o conjunto desde a 0175)
alter policy "escrita cria colaborador" on public.colaboradores
  with check (empresa_id = any (array (select public.empresas_de_escrita())));

alter policy "admin atualiza colaborador" on public.colaboradores
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

-- itens (0125 a criação, 0063 a edição e a exclusão; o conjunto desde a 0175)
alter policy "escrita cria item" on public.itens
  with check (empresa_id = any (array (select public.empresas_de_escrita())));

alter policy "admin atualiza" on public.itens
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga" on public.itens
  using (empresa_id = any (array (select public.empresas_de_admin())));

-- anotacoes (0017; o conjunto desde a 0175)
alter policy "operador anota" on public.anotacoes
  with check (empresa_id = any (array (select public.empresas_de_escrita())));

-- pendencias_item (0103/0107; o conjunto e o par desde a 0176): reabrir exige administrar a empresa e a filial da pendência
alter policy "pendencias_item admin reabre" on public.pendencias_item
  using (empresa_id = any (array (select public.empresas_de_admin()))
         and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)
         and status = 'resolvida')
  with check (empresa_id = any (array (select public.empresas_de_admin()))
              and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)
              and status = 'aberta');

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72b-evidencias/instrumentos.sql, bloco (4): as 24 na forma da classe e NENHUMA policy de public ou de storage
--   citando e_admin(), pode_escrever() ou papel_atual() (citam_cargo = 0); o md5 do "resto" (as 38 fora das 24) e o dos
--   corpos de função de public iguais aos de antes; a prova conta a conta REAL do lote com 0 divergência; `notify pgrst,
--   'reload schema'` depois do apply.
--
-- ROLLBACK (supabase/rollback/F72B-desfaz.sql — idempotente, de qualquer estado): cada policy de volta ao texto da 0175/0176,
-- por `alter policy` literal, com o piso por extenso. A "admin reabre" de antes:
--   using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin()))
--          and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)
--          and status = 'resolvida')
--   with check (… o mesmo, com status = 'aberta');
