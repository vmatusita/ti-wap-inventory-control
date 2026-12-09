-- =====================================================================================================================
-- 0246_login_desejado.sql — F70C: o login DESEJADO de cada conta (a reconciliação, decisão 09/12-3 do Johnny) e a 14ª checagem
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas; nenhuma linha muda)
--
-- O PLAN-F70C, decisões 12 e 13:
--   · login_bloqueio_desejado(p_conta) — INTERNA (security invoker, sem EXECUTE para ninguém: só as duas definer abaixo a
--     chamam, como o dono). A REGRA ÚNICA do login, o espelho de loginBloqueadoDesejado (src/lib/auth/login-desejado.ts):
--     BLOQUEADA ⇔ perfil não arquivado, não é a plataforma, tem ≥ 1 membership, e NENHUMA ativa (inativa e encerrada contam
--     igual); NULO (não se mexe) para conta sem perfil, perfil arquivado, plataforma ou sem membership nenhuma — esses o app
--     não toca no Auth por esta regra (o arquivamento e a plataforma têm os caminhos deles).
--   · login_bloqueado_desejado(p_empresa, p_alvo) — a RELEITURA que o app faz DEPOIS de escrever no Auth: guarda
--     e_admin_na(p_empresa) (42501) e o alvo com linha em membros DESTA empresa, em qualquer situação, encerrada incluída
--     (42501 "Este usuário não pertence a esta empresa."); devolve SÓ o booleano — nunca qual empresa (o mesmo que
--     ativo_em_outra_empresa já revela a esse administrador). Lê o commitado (READ COMMITTED): sem trava.
--   · dev_checagem_login_divergente() — a 14ª checagem, login_divergente_do_vinculo: contas de auth.users em que o desejado
--     NÃO NULO difere do bloqueio no Auth (banned_until no futuro). Só a PLATAFORMA (42501); devolve só (chave, total) —
--     nunca amostra. ⚠ FORA DO ALARME (bloqueio da ordem): o "antes" mediu 1 no ensaio; a chave não entra em
--     checagens_integridade_nucleo, no resumo, na linha de base nem em CHECAGENS — mora no diagnóstico do /dev
--     (CHECAGENS_DE_DIAGNOSTICO), onde não alarma. Entrar no alarme é decisão do Johnny (o molde F64 inteiro num commit só).
-- =====================================================================================================================

set lock_timeout = '2s';

-- ---------------------------------------------------------------------------------------------------------- a regra
create function public.login_bloqueio_desejado(p_conta uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case
           when p.id is null or p.excluido_em is not null then null
           when exists (select 1 from public.plataforma_admins pa where pa.profile_id = p.id) then null
           when not exists (select 1 from public.membros m where m.profile_id = p.id) then null
           else not exists (select 1 from public.membros m where m.profile_id = p.id and m.ativo)
         end
    from (select p_conta as id) as c
    left join public.profiles p on p.id = c.id
$$;

comment on function public.login_bloqueio_desejado(uuid) is
  'F70C (0246): o login DESEJADO de uma conta — true (bloqueada) ⇔ perfil não arquivado, fora da plataforma, com membership e NENHUMA ativa (inativa e encerrada contam igual); false com alguma ativa; NULO (não se mexe) sem perfil, perfil arquivado, plataforma ou sem membership. Espelho de loginBloqueadoDesejado (src/lib/auth/login-desejado.ts). INTERNA: sem EXECUTE para ninguém; chamada por login_bloqueado_desejado e dev_checagem_login_divergente.';

revoke all on function public.login_bloqueio_desejado(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------- a releitura
create function public.login_bloqueado_desejado(p_empresa uuid, p_alvo uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- a guarda, ANTES de qualquer leitura: administrador DA EMPRESA informada
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  -- o alvo tem linha AQUI, em qualquer situação (o encerrado incluído: é a releitura do "Tirar da empresa")
  if p_alvo is null or not exists (select 1 from public.membros m
                                    where m.empresa_id = p_empresa and m.profile_id = p_alvo) then
    raise exception 'Este usuário não pertence a esta empresa.' using errcode = '42501';
  end if;
  return public.login_bloqueio_desejado(p_alvo);
end $$;

comment on function public.login_bloqueado_desejado(uuid, uuid) is
  'F70C (0246): a RELEITURA do login desejado (a reconciliação com o Auth, decisão 09/12-3): o booleano de login_bloqueio_desejado para um alvo com linha em membros DESTA empresa (qualquer situação, encerrada incluída). Guarda: e_admin_na(p_empresa) (42501) e o alvo desta empresa (42501). Nunca diz qual outra empresa.';

revoke all on function public.login_bloqueado_desejado(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.login_bloqueado_desejado(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------- a 14ª
create function public.dev_checagem_login_divergente()
returns table (chave text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_plataforma() then
    raise exception 'Esta consulta é restrita ao cargo Desenvolvedor.' using errcode = '42501';
  end if;
  -- o desejado NULO (sem perfil, arquivado, plataforma, sem membership) não conta: `<>` com nulo não é verdadeiro
  return query
    select 'login_divergente_do_vinculo'::text,
           count(*)::bigint
      from auth.users u
     where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false);
end $$;

comment on function public.dev_checagem_login_divergente() is
  'F70C (0246): a 14ª checagem, login_divergente_do_vinculo — quantas contas têm o bloqueio de login no Auth diferente do desejado pela regra (login_bloqueio_desejado, quando não nulo). Só a PLATAFORMA (42501); devolve (chave, total), nunca amostra. FORA DO ALARME por decisão da ordem F70C (o "antes" mediu 1 no ensaio): não está em checagens_integridade_nucleo nem no resumo; o /dev a mostra no diagnóstico.';

revoke all on function public.dev_checagem_login_divergente() from public, anon, authenticated, service_role;
grant execute on function public.dev_checagem_login_divergente() to authenticated;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   +3 funções em public: login_bloqueio_desejado (invoker, sem EXECUTE para ninguém), login_bloqueado_desejado e
--   dev_checagem_login_divergente (definer, search_path vazio, EXECUTE só para authenticated); checagens_integridade_nucleo
--   com as MESMAS treze chaves (o md5 do prosrc dela inalterado).
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, depois do revert do app e do deploy):
--   drop function if exists public.dev_checagem_login_divergente();
--   drop function if exists public.login_bloqueado_desejado(uuid, uuid);
--   drop function if exists public.login_bloqueio_desejado(uuid);
