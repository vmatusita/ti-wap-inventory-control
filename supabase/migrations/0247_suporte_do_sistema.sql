-- =====================================================================================================================
-- 0247_suporte_do_sistema.sql — F70C: as contas do SUPORTE DO SISTEMA na tela (09/12-4) e o conjunto do "Quem fez"
-- =====================================================================================================================
-- classe: ADITIVA (duas funções novas; nenhuma linha muda)
--
-- O PLAN-F70C, decisões 14 e 15:
--   · contas_da_plataforma() — a lista do card "Contas do suporte do sistema" do /dev: id, nome, e-mail, último acesso,
--     bloqueio de login e desde quando é da plataforma (plataforma_admins.created_at). Só a PLATAFORMA (42501 "Esta lista é
--     só do suporte do sistema."). SÓ LEITURA: conceder ou tirar a plataforma continua sendo por migration (Anexo F69B do
--     RUNBOOK-BANCO) — nenhuma RPC, nenhuma policy nova em plataforma_admins.
--   · ids_do_suporte_do_sistema() — os profile_id de plataforma_admins, para o rótulo "(suporte do sistema)" do "Quem fez"
--     (tela, CSV, relatório gerado). A régua é a do 3º ramo de perfis_de_colegas (0226): quem é membro ATIVO de alguma
--     empresa, ou é a plataforma, recebe o conjunto; sem sessão, sem membership ou só com vínculo inativo, VAZIO — nunca
--     erro (sem rótulo é cosmético, nunca acesso). Devolve só ids: o nome já é legível a quem recebe (perfis_de_colegas).
-- =====================================================================================================================

set lock_timeout = '2s';

-- ---------------------------------------------------------------------------------------------------------- a lista
create function public.contas_da_plataforma()
returns table (id uuid, nome text, email text, ultimo_acesso timestamptz, banido boolean, desde timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- a guarda, ANTES de qualquer leitura
  if not public.e_plataforma() then
    raise exception 'Esta lista é só do suporte do sistema.' using errcode = '42501';
  end if;
  return query
    select pa.profile_id, p.nome, u.email::text, u.last_sign_in_at, coalesce(u.banned_until > now(), false), pa.created_at
      from public.plataforma_admins pa
      join public.profiles p on p.id = pa.profile_id
      left join auth.users u on u.id = pa.profile_id
     order by pa.created_at, p.nome, pa.profile_id;
end $$;

comment on function public.contas_da_plataforma() is
  'F70C (0247): as contas do SUPORTE DO SISTEMA (plataforma_admins) — nome, e-mail, último acesso, bloqueio de login e desde quando — para o card do /dev, SÓ LEITURA. Guarda: e_plataforma() (42501). Conceder ou tirar a plataforma é só por migration (RUNBOOK-BANCO, Anexo F69B).';

revoke all on function public.contas_da_plataforma() from public, anon, authenticated, service_role;
grant execute on function public.contas_da_plataforma() to authenticated;

-- ---------------------------------------------------------------------------------------------------------- o conjunto
create function public.ids_do_suporte_do_sistema()
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select pa.profile_id
    from public.plataforma_admins pa
   where exists (select 1 from public.empresas_do_membro())
$$;

comment on function public.ids_do_suporte_do_sistema() is
  'F70C (0247): os ids das contas do SUPORTE DO SISTEMA, para o rótulo "(suporte do sistema)" do "Quem fez". A régua do 3º ramo de perfis_de_colegas: membro ATIVO de alguma empresa, ou a plataforma, recebe o conjunto; o resto recebe VAZIO, sem erro. Só ids.';

revoke all on function public.ids_do_suporte_do_sistema() from public, anon, authenticated, service_role;
grant execute on function public.ids_do_suporte_do_sistema() to authenticated;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   +2 funções em public, as duas security definer, search_path vazio, EXECUTE só para authenticated; plataforma_admins com
--   as MESMAS linhas e NENHUMA policy.
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, o PRIMEIRO passo, depois do revert do app e do deploy):
--   drop function if exists public.ids_do_suporte_do_sistema();
--   drop function if exists public.contas_da_plataforma();
