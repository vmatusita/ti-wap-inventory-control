-- =====================================================================================================================
-- 0221_leitura_de_perfis_por_colega.sql — F69 (01/12/2026): a leitura de perfis ganha o RECORTE por empresa (EXPANSÃO, 4 de 5)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova e o `alter policy` da leitura de profiles; nenhuma linha muda)
--
-- A policy "leitura operador" de `profiles` (a 0187) diz "todo membro ATIVO da legada lê TODOS os perfis"
-- (`papel_na_empresa(empresa_legada()) is not null`). Com duas empresas, quem é de B leria o nome de todo mundo de A.
-- Agora (decisão 13 do PLAN-F69):
--   · QUEM LÊ é membro ATIVO de alguma empresa (com o perfil vivo) — sem isso o conjunto é vazio e nada se lê, nem o
--     próprio perfil (como hoje: o desativado não lê);
--   · QUEM É LIDO é COLEGA: tem membership, de QUALQUER situação, numa empresa em que quem lê é membro ativo — o colega
--     DESATIVADO continua legível, porque o histórico (a autoria de movimentações, termos, anotações) precisa do nome de
--     quem já saiu; e o próprio leitor está no conjunto (a membership dele).
-- A forma é a da doutrina da F59 — o conjunto IÇADO, uma vez por consulta: `id = any (array (select
-- public.perfis_de_colegas()))`, com `perfis_de_colegas()` `security definer` (lê `membros` por cima da RLS de membros)
-- sobre `empresas_do_membro()` (a função de conjunto de sempre, intocada — F69B).
--
-- Com uma empresa só, a leitura é IDÊNTICA conta a conta: todo perfil tem membership na WAP (17 de 17 em produção,
-- 5 de 5 no ensaio), então "colega" = "todos" para quem é membro ativo, e "nada" para quem não é. Provado antes do
-- apply e depois dele, nos dois bancos, por `scripts/perf/conta-a-conta.mjs` (fases f69-antes/f69-depois).
--
-- É a ÚNICA policy que a F69 toca (a "atualiza proprio perfil" e todas as outras ficam byte a byte).
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.perfis_de_colegas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.profile_id
    from public.membros m
   where m.empresa_id in (select public.empresas_do_membro())
$$;

comment on function public.perfis_de_colegas() is
  'F69 (0221): os perfis que quem pede pode LER — os COLEGAS: quem tem membership (de qualquer situação) numa empresa em que quem pede é membro ativo (empresas_do_membro()). Vazio para quem não é membro ativo de nada. O conjunto da policy "leitura operador" de profiles, içado (F59).';

revoke all on function public.perfis_de_colegas() from public, anon, authenticated, service_role;
grant execute on function public.perfis_de_colegas() to authenticated;

alter policy "leitura operador" on public.profiles
  using (id = any (array (select public.perfis_de_colegas())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   o qual de profiles/"leitura operador" = (id = ANY (ARRAY( SELECT perfis_de_colegas() AS perfis_de_colegas)));
--   as outras 61 policies com o md5 de antes; o conta a conta f69-depois com divergência 0.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0221 — depois do 0222, antes do 0220): a policy de volta à forma
-- da 0187, e a função fora:
--   alter policy "leitura operador" on public.profiles
--     using ((select public.papel_na_empresa(public.empresa_legada())) is not null);
--   drop function if exists public.perfis_de_colegas();
