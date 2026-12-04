-- =====================================================================================================================
-- 0226_perfis_da_plataforma_legiveis.sql — F69B (04/12/2026): o NOME da plataforma legível por todo membro (EXPANSÃO, 3 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (recriação de uma função por `create or replace`; nenhuma linha muda; a policy NÃO muda)
--
-- Desde a F69 (0221) a leitura de perfis é por COLEGA: `perfis_de_colegas()` = os membros das empresas em que quem lê é
-- membro ativo. As duas contas da plataforma são "colegas" de todo mundo da WAP porque são membros; sem a membership (a
-- contração, 0230), o nome delas sumiria do histórico — a conta do dia a dia do Johnny fez 872 das 4.038 movimentações de
-- produção, 105 de 128 eventos da trilha (censo de 01/12) — e a própria plataforma não leria perfil nenhum.
--
-- Agora (decisões 01/12-4 e 01/12-6 do Johnny; decisão 3 do PLAN-F69B), três ramos em `union`:
--   (1) os COLEGAS, exatamente como a 0221 (o texto byte a byte: membership de QUALQUER situação numa empresa em que quem
--       lê é membro ativo — o colega desligado continua legível);
--   (2) TODOS os perfis, se quem lê é a PLATAFORMA (e_plataforma());
--   (3) os perfis de `plataforma_admins` — ARQUIVADOS INCLUSIVE, como o colega arquivado — se quem lê é membro ativo de
--       alguma empresa (ou a plataforma: empresas_do_membro() tem o ramo dela desde a 0225).
-- Quem não é membro ativo de nada (desativado, sem membership, sem sessão) continua lendo zero. Um membro de A NÃO passa a
-- ler perfil só de B: o ramo (3) é só a plataforma.
--
-- A policy "leitura operador" de profiles fica byte a byte (`id = any (array (select public.perfis_de_colegas()))`, a forma
-- içada da F59). Com uma empresa só e as memberships dev ainda no lugar, o conjunto é IDÊNTICO para toda conta (pc=17 nas
-- 14 contas vivas de produção, censo de 01/12).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace function public.perfis_de_colegas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.profile_id
    from public.membros m
   where m.empresa_id in (select public.empresas_do_membro())
  union
  select p.id
    from public.profiles p
   where public.e_plataforma()
  union
  select pa.profile_id
    from public.plataforma_admins pa
   where exists (select 1 from public.empresas_do_membro())
$$;

comment on function public.perfis_de_colegas() is
  'F69B (0226, era F69/0221): os perfis que quem pede pode LER — os COLEGAS (membership de qualquer situação numa empresa em que quem pede é membro ativo, empresas_do_membro()); TODOS, se quem pede é a PLATAFORMA; e os perfis de plataforma_admins (arquivados inclusive) para quem é membro ativo de alguma empresa (decisão 01/12-6: o nome do suporte do sistema segue legível no histórico). Vazio para quem não é membro ativo de nada. O conjunto da policy "leitura operador" de profiles, içado (F59).';

revoke all on function public.perfis_de_colegas() from public, anon, authenticated, service_role;
grant execute on function public.perfis_de_colegas() to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   md5(prosrc) = o do arquivo; a policy de profiles e as outras 61 byte a byte; a visão conta a conta igual (pc=17, ileg=0).
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0226 — antes do 0225): o corpo e o comentário da 0221
-- de volta, por `create or replace`. Ordem: PLAN-F69B.md §8.
