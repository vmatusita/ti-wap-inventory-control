-- =====================================================================================================================
-- 0233_estoque_atual_com_filial.sql — F70 (07/12/2026): v_estoque_atual ganha o id da filial (3 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (a view é recriada por `create or replace` com uma coluna NOVA no fim; nenhuma linha muda)
--
-- A nota 5 da F69 e PLAN-F70.md decisão 11. A view agrupava pelo SLUG da filial, e o slug é único só dentro da empresa
-- (0170): com duas empresas, `listarFiliaisAdmin` (src/lib/queries/admin.ts), que recorta por `.in('filial', slugs)`,
-- somaria dois slugs iguais de empresas diferentes. A view passa a agrupar pelo ID da filial e o expõe em `filial_id`, no
-- fim da lista; o app recorta por `.in('filial_id', ids da empresa escolhida)`.
-- A coluna nova é `filial_id`, NÃO `empresa_id`: a 7c de empresa_no_acervo.sql reprova toda view de public que leia
-- empresa_id junto de uma das oito tabelas do acervo (fato 12 do PLAN). Com uma empresa, o slug é único e as linhas são
-- as de hoje (o mesmo agrupamento), com a coluna a mais.
-- O `create or replace view` troca as opções WITH (…) inteiras: a cláusula security_invoker é REPETIDA (sem ela a view
-- passaria a rodar como dona). O relacl é preservado pelo replace. Dependentes da view: 0 (medido nos dois bancos).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace view public.v_estoque_atual
with (security_invoker = true) as
select f.slug as filial, a.categoria, a.status, count(*) as total, f.id as filial_id
from public.ativos a
join public.filiais f on f.id = a.filial_id
group by f.id, f.slug, a.categoria, a.status;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   colunas filial, categoria, status, total, filial_id (smallint); pg_class.reloptions = {security_invoker=true}; relacl
--   igual ao de antes do apply; a contagem de linhas da view igual à de antes (uma empresa: o mesmo agrupamento).
--
-- ROLLBACK (supabase/rollback/F70-desfaz.sql — o replace não tira coluna, então a view é derrubada e recriada na forma da
-- 0006; o relacl dos bancos vivos volta pelo privilégio padrão do esquema, e no CI ele já era nulo):
--   drop view if exists public.v_estoque_atual;
--   create view public.v_estoque_atual with (security_invoker = true) as
--     select f.slug as filial, a.categoria, a.status, count(*) as total
--     from public.ativos a join public.filiais f on f.id = a.filial_id
--     group by f.slug, a.categoria, a.status;
