-- =====================================================================================================================
-- 0231_contexto_da_sessao.sql — F70 (07/12/2026): a empresa da sessão — o banco diz quais empresas a sessão alcança,
-- qual delas vale e o cargo nela (1 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma tabela, policy ou linha muda)
--
-- O app passa a saber qual empresa a pessoa está vendo (PLAN-F70.md, decisões 1 a 3). O cookie `empresa_escolhida` só
-- SELECIONA: o app manda o id dele como p_empresa, e quem decide se ele vale é esta função.
--   · as alcançáveis = as empresas de empresas_do_membro() (a mesma fonte da RLS: membership ativa, mais o ramo da
--     plataforma, que alcança todas) em que papel_na_empresa() responde um cargo. Membership desativada fica de fora;
--   · a escolhida = p_empresa, SE estiver entre as alcançáveis; senão (nulo, uuid que não é empresa, empresa alheia), a
--     PRIMEIRA alcançável na ordem fixa created_at, id (hoje a WAP para todo mundo). Sem nenhuma alcançável, zero linhas;
--   · uma linha por alcançável, na mesma ordem, com id, slug, nome, o cargo nela e a marca da escolhida.
-- A tabela public.empresas continua deny-all (0152): a função é security definer e lê como dona só as linhas cujo id
-- veio de empresas_do_membro(). Nada de razao_social, cnpj, config ou cor_acento (a marca é da F70B). A saída não tem
-- coluna empresa_id. stable (o conferidor de formas exige); ACL só authenticated.
-- Custo: uma chamada de papel_na_empresa por empresa alcançável (hoje, 1). A régua é a do PLAN-F70 decisão 1.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.contexto_da_sessao(p_empresa uuid default null)
returns table (id uuid, slug text, nome text, papel public.papel_usuario, escolhida boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with alcancaveis as (
    select e.id as eid, e.slug as eslug, e.nome as enome, e.created_at as ecriada,
           public.papel_na_empresa(e.id) as epapel
      from public.empresas e
     where e.id = any (array (select public.empresas_do_membro()))
  ), validas as (
    select a.eid, a.eslug, a.enome, a.ecriada, a.epapel
      from alcancaveis a
     where a.epapel is not null
  ), escolha as (
    select coalesce(
             (select v.eid from validas v where v.eid = p_empresa),
             (select v.eid from validas v order by v.ecriada, v.eid limit 1)) as eid
  )
  select v.eid, v.eslug, v.enome, v.epapel, v.eid = (select s.eid from escolha s)
    from validas v
   order by v.ecriada, v.eid
$$;

comment on function public.contexto_da_sessao(uuid) is
  'F70 (0231): a empresa da sessão. Devolve uma linha por empresa que a sessão alcança (empresas_do_membro() com cargo em papel_na_empresa: membership ativa, ou a plataforma em todas, como dev), na ordem created_at, id, com id, slug, nome, o cargo nela e escolhida = true em UMA delas: p_empresa se for alcançável; senão a primeira. O cookie do app só seleciona — o id que não é alcançável cai na primeira. Sem empresa alcançável, zero linhas. security definer porque public.empresas é deny-all (0152): lê só as linhas do conjunto. stable; executável só por authenticated.';

revoke all on function public.contexto_da_sessao(uuid) from public, anon, authenticated, service_role;
grant execute on function public.contexto_da_sessao(uuid) to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   a função existe, stable, security definer, search_path vazio, ACL só authenticated (postgres dono); md5(prosrc) = o
--   do CI; o contexto conta a conta com divergência 0 (a WAP escolhida, uma alcançável, o cargo = papel_na_empresa da
--   WAP; zero linhas para conta sem empresa); o forjado (um uuid que não é empresa e o nulo) cai na WAP.
--
-- ROLLBACK (supabase/rollback/F70-desfaz.sql, depois do revert do app e do deploy — o app novo chama esta função):
--   drop function if exists public.contexto_da_sessao(uuid);
