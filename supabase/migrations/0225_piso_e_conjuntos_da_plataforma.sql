-- =====================================================================================================================
-- 0225_piso_e_conjuntos_da_plataforma.sql — F69B (04/12/2026): o RAMO DA PLATAFORMA no piso e nos conjuntos (EXPANSÃO, 2 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (recriação de cinco funções por `create or replace`; nenhuma linha muda)
--
-- Decisão 01/12-4 do Johnny: a plataforma lê e escreve COMO DEV em TODA empresa. Hoje ela passa nas 55 policies de conjunto
-- e no piso por ser membro dev da WAP; sem a membership (a contração, 0230), o piso daria NULL e os conjuntos, vazio — a
-- plataforma ficaria trancada fora do próprio sistema. Cada função ganha um ramo `where public.e_plataforma()` (a 0224):
--   · papel_atual()          → 'dev' para a plataforma, ANTES da membership (ela é dev mesmo se tiver membership menor);
--   · empresas_do_membro()   → ∪ todas as empresas;
--   · empresas_de_escrita()  → ∪ todas as empresas;
--   · empresas_de_admin()    → ∪ todas as empresas;
--   · unidades_de_escrita()  → ∪ todas as filiais de todas as empresas (inclusive as desativadas, como o ramo dev/admin).
-- Com papel_atual() dando 'dev', e_admin() e pode_escrever() passam a valer para a plataforma sem mudar de corpo.
--
-- O RAMO DE MEMBERSHIP FICA BYTE A BYTE (decisão de execução, ata da F69B): o ramo novo é ACRESCENTADO (`union`, que
-- deduplica — na expansão a membership dev e o ramo da plataforma devolvem a mesma WAP, e as contagens da visão conta a
-- conta não mudam) e o texto de hoje, com o 'dev' nas listas, continua intacto. Depois da contração o CHECK
-- membros_sem_cargo_dev torna esse 'dev' inalcançável; as âncoras das mutações (mutacoes.mjs) continuam únicas.
--
-- A FORMA F59 (decisão 2): o ramo não tem coluna — é filtro pseudoconstante (One-Time Filter), avaliado uma vez por execução
-- da função; as funções são consumidas nas policies como InitPlan (`(select f())`, `= any(array(select f()))`,
-- `in (select … from unidades_de_escrita())`) — uma avaliação por statement. O custo novo para o membro comum é uma chamada a
-- e_plataforma() (2 PKs) por InitPlan. papel_atual muda de `search_path = public` para `''` (o corpo já é qualificado).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace function public.papel_atual()
returns public.papel_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select 'dev'::public.papel_usuario where public.e_plataforma()),
    (
  select m.papel
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
   order by case m.papel
              when 'dev'      then 0
              when 'admin'    then 1
              when 'operador' then 2
              else 3
            end
   limit 1
    )
  )
$$;

comment on function public.papel_atual() is
  'F69B (0225, era F67/F62/F22/F21): o PISO — ''dev'' para a PLATAFORMA (e_plataforma(), sem membership, em toda empresa), ANTES de olhar membership; senão o cargo MAIS FORTE de quem chama entre as memberships ATIVAS com o perfil não arquivado (dev > admin > operador > consulta); NULL sem sessão, sem membership ativa e sem plataforma, ou arquivado. Só vale pareado numa policy com o termo de empresa (cargo_por_empresa.sql, Qa/Qb).';

revoke all on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;

create or replace function public.empresas_do_membro()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
  union
  select e.id
    from public.empresas e
   where public.e_plataforma()
$$;

comment on function public.empresas_do_membro() is
  'F69B (0225, era F62/0157): o recorte de LEITURA — as empresas em que o chamador é membro ATIVO (perfil não arquivado) ∪ TODAS as empresas, se o chamador é a PLATAFORMA (e_plataforma(), sem membership; decisão 01/12-4). Vazio sem sessão. Forma-alvo da F66: empresa_id = any(array(select empresas_do_membro())).';

revoke execute on function public.empresas_do_membro() from public, anon;
grant execute on function public.empresas_do_membro() to authenticated;

create or replace function public.empresas_de_escrita()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
     and m.papel in ('dev', 'admin', 'operador')
  union
  select e.id
    from public.empresas e
   where public.e_plataforma()
$$;

comment on function public.empresas_de_escrita() is
  'F69B (0225, era F62/0157): as empresas em que o chamador ESCREVE — membership ativa de admin ou operador (o ''dev'' da lista é inalcançável depois da 0230: membros_sem_cargo_dev) ∪ TODAS as empresas, se o chamador é a PLATAFORMA (decisão 01/12-4).';

revoke execute on function public.empresas_de_escrita() from public, anon;
grant execute on function public.empresas_de_escrita() to authenticated;

create or replace function public.empresas_de_admin()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
     and m.papel in ('dev', 'admin')
  union
  select e.id
    from public.empresas e
   where public.e_plataforma()
$$;

comment on function public.empresas_de_admin() is
  'F69B (0225, era F62/0157): as empresas em que o chamador ADMINISTRA — membership ativa de admin (o ''dev'' da lista é inalcançável depois da 0230) ∪ TODAS as empresas, se o chamador é a PLATAFORMA (decisão 01/12-4).';

revoke execute on function public.empresas_de_admin() from public, anon;
grant execute on function public.empresas_de_admin() to authenticated;

create or replace function public.unidades_de_escrita()
returns table (empresa_id uuid, filial_id smallint)
language sql stable security definer
set search_path = ''
as $$
  select f.empresa_id, f.id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
    join public.filiais f on f.empresa_id = m.empresa_id
   where m.profile_id = (select auth.uid()) and m.ativo and p.excluido_em is null
     and m.papel in ('dev', 'admin')
  union
  select f.empresa_id, f.id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
    join public.operador_filiais o on o.membro_id = m.id and o.empresa_id = m.empresa_id
    join public.filiais f on f.id = o.filial_id and f.empresa_id = m.empresa_id
   where m.profile_id = (select auth.uid()) and m.ativo and p.excluido_em is null
     and m.papel = 'operador'
  union
  select f.empresa_id, f.id
    from public.filiais f
   where public.e_plataforma()
$$;

comment on function public.unidades_de_escrita() is
  'F69B (0225, era F62/0157): os PARES (empresa, filial) em que o chamador escreve — admin em toda filial da sua empresa (inclusive desativada), operador nas filiais vinculadas à sua membership, e a PLATAFORMA (e_plataforma(), sem membership) em toda filial de toda empresa (decisão 01/12-4). Forma-alvo da F66: (empresa_id, filial_id) in (select … from unidades_de_escrita()).';

revoke execute on function public.unidades_de_escrita() from public, anon;
grant execute on function public.unidades_de_escrita() to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   md5(prosrc) das cinco = o do arquivo; as 62 policies byte a byte (nenhuma muda de texto); a visão conta a conta igual:
--   na expansão a plataforma ainda é membro dev e o `union` deduplica (em=1, ee=1, ea=1, ue=6, papel=dev).
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0225 — antes do 0224): os corpos e os comentários da
-- 0188 (papel_atual, com `search_path = public`) e da 0157 (os quatro conjuntos) de volta, por `create or replace`; a ACL é
-- preservada. Só depois da parte 1 (as memberships de volta), senão a plataforma fica sem piso. Ordem: PLAN-F69B.md §8.
