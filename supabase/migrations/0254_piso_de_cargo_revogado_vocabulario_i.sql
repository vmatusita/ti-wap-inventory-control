-- =============================================================================
-- 0254_piso_de_cargo_revogado_vocabulario_i.sql — F72B (10/12/2026): os pisos de cargo saem, lote 1 de 4
-- =============================================================================
-- classe: ADITIVA (sete policies de escrita perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. As 24 policies de escrita e de auditoria que a F66 deixou com um PISO DE CARGO — `(select public.e_admin())`
-- ou `(select public.pode_escrever())` em AND com o conjunto da empresa (`empresas_de_admin()` ou `empresas_de_escrita()`)
-- — passam a decidir SÓ pelo conjunto da classe. Este lote é o vocabulário I, na ordem de comandos da 0177 (a família do
-- vocabulário da F66, a ordem de lock que ela já usou em produção): `unidades_apelidos` (admin insere apelido, admin apaga
-- apelido), `tipos_item` (admin insere tipo, admin atualiza tipo) e `motivos` (admin insere, admin atualiza, admin apaga).
-- Mesmo nome, mesmo comando, mesmo `to authenticated`; o `using`/`with check` que a policy tem hoje, menos o piso. É o
-- vocabulário menos escrito, por isso o primeiro.
--
-- POR QUE É INERTE (PLAN-F72B.md §3, a prova caso a caso nos corpos vivos dos dois bancos). Com A = `e_admin()` e
-- B = `empresa_id ∈ empresas_de_admin()`, a policy de hoje é A ∧ B, e tirar A é seguro porque B ⇒ A em todo estado:
-- `empresas_de_admin()` é o filtro `m.profile_id = auth.uid() ∧ m.ativo ∧ p.excluido_em is null ∧ m.papel in ('dev',
-- 'admin')` ∪ todas as empresas se `e_plataforma()`; `e_admin()` é `coalesce(papel_atual() in ('admin', 'dev'), false)`, e
-- `papel_atual()` é `'dev'` se `e_plataforma()`, senão o cargo MAIS FORTE do MESMO filtro de membership. Se B vale por uma
-- membership de admin, o cargo mais forte é admin ou dev; se vale pela plataforma, `papel_atual()` é `'dev'`. A é
-- `coalesce(…, false)` (nunca NULL) e B é `= any` de um array de uuid contra uma coluna NOT NULL (nunca NULL): A ∧ B ≡ B,
-- linha a linha, para toda sessão. A conta a conta (emulada antes e real depois deste lote, nos dois bancos) confirma.
--
-- O LOCK. `alter policy` toma ACCESS EXCLUSIVE na tabela até o fim da transação do apply; `lock_timeout` de 2 s por
-- comando (o molde da 0176 e das 0249–0253): sem o lock, o apply desiste com 55P03 e nada do lote fica. Três tabelas.
--
-- O que NÃO muda: nenhuma função (as três do cargo sem empresa só saem na 0258), nenhuma policy fora das 24, nenhuma
-- linha. Cada comando é um `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- unidades_apelidos (0139; o conjunto desde a 0177)
alter policy "admin insere apelido" on public.unidades_apelidos
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga apelido" on public.unidades_apelidos
  using (empresa_id = any (array (select public.empresas_de_admin())));

-- tipos_item (0114; o conjunto desde a 0177)
alter policy "admin insere tipo" on public.tipos_item
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza tipo" on public.tipos_item
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

-- motivos (0063; o conjunto desde a 0177)
alter policy "admin insere" on public.motivos
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.motivos
  using (empresa_id = any (array (select public.empresas_de_admin())))
  with check (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga" on public.motivos
  using (empresa_id = any (array (select public.empresas_de_admin())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72b-evidencias/instrumentos.sql, bloco (4): as 7 deste lote na forma da classe
--   (`(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))` em cada árvore que a policy tem), as 17
--   dos lotes seguintes ainda com o piso, o md5 do "resto" (as 38 fora das 24) e o dos corpos de função de public iguais aos
--   de antes; a prova conta a conta REAL do lote com 0 divergência; `notify pgrst, 'reload schema'` depois do apply (fora da
--   migration, como na F66 e na F72).
--
-- ROLLBACK (supabase/rollback/F72B-desfaz.sql — idempotente, de qualquer estado): recria as três funções que faltarem e
-- devolve o piso às 24 por `alter policy` literal, na ordem inversa dos lotes. Para este lote, o texto de antes é o da 0177:
--   alter policy "<nome>" on public.<tabela> using|with check ((select public.e_admin())
--     and empresa_id = any (array (select public.empresas_de_admin())));
