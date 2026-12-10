-- =============================================================================
-- 0256_piso_de_cargo_revogado_registros_e_vinculos.sql — F72B (10/12/2026): os pisos de cargo saem, lote 3 de 4
-- =============================================================================
-- classe: ADITIVA (quatro policies — uma de escrita, uma de escrita e duas de auditoria — perdem o termo redundante por
--         alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 3 apaga o piso de cargo dos registros e vínculos, na ordem de comandos da 0178: `relatorios_gerados`
-- (operador gera — o piso `(select public.pode_escrever())`, o conjunto `empresas_de_escrita()`), `import_logs` (leitura
-- operador, a SELECT da trilha do import; operador insere — o piso `(select public.e_admin())`, o conjunto
-- `empresas_de_admin()`) e `eventos_admin` (admin le auditoria, a SELECT da auditoria — o mesmo par de admin). Mesmo nome,
-- mesmo comando, mesmo `to authenticated`; o conjunto da classe como termo único.
--
-- AS DUAS SELECT DE AUDITORIA continuam de CARGO: quem lê a trilha do import e a auditoria é quem ADMINISTRA a empresa da
-- linha (`empresas_de_admin()`), nunca o recorte de leitura de todo membro (`empresas_do_membro()`). A 16a de
-- catalogo_policies.sql reprova a auditoria reduzida ao recorte de leitura, e a asserção nova das 24 exige o conjunto de
-- admin por igualdade de texto.
--
-- POR QUE É INERTE. `empresa_id ∈ empresas_de_admin()` ⇒ `e_admin()` e `empresa_id ∈ empresas_de_escrita()` ⇒
-- `pode_escrever()`, para toda sessão (0254; PLAN-F72B.md §3: o mesmo filtro de membership nos dois corpos, com a classe
-- {dev, admin} ou {dev, admin, operador}, e o ramo da plataforma, que dá `'dev'`).
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 24, nenhuma linha. Cada comando é um `alter policy` literal
-- (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- relatorios_gerados (0010; o conjunto desde a 0178)
alter policy "operador gera" on public.relatorios_gerados
  with check (empresa_id = any (array (select public.empresas_de_escrita())));

-- import_logs (0063 a leitura; 0067 a escrita; o conjunto desde a 0178) — as duas por cargo
alter policy "leitura operador" on public.import_logs
  using (empresa_id = any (array (select public.empresas_de_admin())));

alter policy "operador insere" on public.import_logs
  with check (empresa_id = any (array (select public.empresas_de_admin())));

-- eventos_admin (0065; o conjunto desde a 0178): a auditoria, por cargo
alter policy "admin le auditoria" on public.eventos_admin
  using (empresa_id = any (array (select public.empresas_de_admin())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72b-evidencias/instrumentos.sql, bloco (4): as 17 dos lotes 1 a 3 na forma da classe, as 7 do lote 4 ainda com
--   o piso, o md5 do "resto" e o dos corpos de função de public iguais aos de antes; a prova conta a conta REAL do lote com 0
--   divergência; `notify pgrst, 'reload schema'` depois do apply.
--
-- ROLLBACK (supabase/rollback/F72B-desfaz.sql — idempotente, de qualquer estado): cada policy de volta ao texto da 0178, por
-- `alter policy` literal, com o piso por extenso:
--   relatorios_gerados / operador gera: with check ((select public.pode_escrever())
--     and empresa_id = any (array (select public.empresas_de_escrita())));
--   as três de admin: using|with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));
