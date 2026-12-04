-- =====================================================================================================================
-- 0227_ultimo_admin_sem_a_plataforma.sql — F69B (04/12/2026): a trava do último administrador conta só o ADMIN da empresa
-- (EXPANSÃO, 4 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (DROP de uma assinatura sem cascade e a recriação dela, sem o default; nenhuma linha muda)
--
-- Decisão 01/12-5 do Johnny: a plataforma NÃO conta na trava do último administrador; cada empresa mantém um admin próprio.
-- A 0189 contava `m.papel in ('dev', 'admin')` em `coalesce(p_escopo, public.empresa_legada())` — as contas dev (a
-- plataforma) contavam (decisão 12/11-3, superada) e o escopo nulo caía na empresa legada.
--
-- Agora (decisão 4 do PLAN-F69B):
--   · conta só `admin` ATIVO, com o perfil não arquivado, NA empresa informada — nem 'dev' nem a plataforma (que não é membro
--     de nada depois da 0230). "Conta viva" = perfil não arquivado: o MESMO conjunto que as outras duas camadas da trava veem
--     (validators/admin.ts eAdminAtivo e queries/admin.ts idsDeAdminsAtivos, mudadas no mesmo PR);
--   · SEM o default legado: `p_escopo` é obrigatório. Escopo NULL dá **false** — nunca NULL. Um NULL faria o
--     `if … and not existe_outro_admin_ativo(…) then raise` dos chamadores falhar ABERTO; com false eles RECUSAM (falha
--     fechada). Nas três RPCs que a chamam (definir_papel_usuario, definir_status_usuario, apagar_usuario) a guarda comum
--     (exigir_gestao_de) já recusa a empresa nula antes, com 'Informe a empresa da operação.'.
--   · O `create or replace` não tira default de parâmetro ("cannot remove parameter defaults from existing function",
--     pg_proc.c REL_17): por isso o DROP (sem cascade — 0 dependentes em pg_depend; os chamadores são plpgsql e resolvem
--     pelo nome na execução) e a recriação por `create or replace` (para as mutações do injetor aplicarem por cima). Tudo
--     numa transação (o apply é uma transação com o ledger): nenhum chamador vê a função ausente. A ACL e o comentário,
--     que o DROP leva, voltam aqui.
-- WAP hoje: 2 admins ativos com conta viva — rebaixar um passa, o segundo trava.
-- =====================================================================================================================

set lock_timeout = '2s';

drop function public.existe_outro_admin_ativo(uuid, uuid);

create or replace function public.existe_outro_admin_ativo(p_excluindo uuid, p_escopo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_escopo is not null
     and exists (
    select 1
      from public.membros m
      join public.profiles p on p.id = m.profile_id
     where m.empresa_id = p_escopo
       and m.papel = 'admin'
       and m.ativo
       and p.excluido_em is null
       and m.profile_id <> p_excluindo
  )
$$;

comment on function public.existe_outro_admin_ativo(uuid, uuid) is
  'F69B (0227, era F67/F62/F52): sobra OUTRA membership de cargo admin ATIVA, com o perfil não arquivado, NA empresa p_escopo (obrigatória, sem default)? A plataforma e o cargo dev NÃO contam (decisão 01/12-5: cada empresa mantém um admin próprio). Escopo NULL → false (a trava recusa: falha fechada), nunca NULL. Uso interno das RPCs de conta; sem EXECUTE para ninguém.';

revoke all on function public.existe_outro_admin_ativo(uuid, uuid) from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   pg_get_function_arguments = 'p_excluindo uuid, p_escopo uuid' (sem DEFAULT); proacl = {postgres=X/postgres}; md5(prosrc)
--   = o do arquivo; a WAP com 2 admins ativos (a trava não recusa o primeiro rebaixamento).
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0227 — antes do 0226): DROP + CREATE com o corpo, o
-- DEFAULT NULL, o `search_path = public`, a ACL (revoke dos quatro papéis) e o comentário da 0189. Ordem: PLAN-F69B.md §8.
