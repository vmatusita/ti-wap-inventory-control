-- =====================================================================================================================
-- 0219_contas_por_empresa.sql — F69 (01/12/2026): as LEITURAS de conta por empresa (a EXPANSÃO, 2 de 5)
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas, só leitura; nenhuma linha muda)
--
-- Até aqui, a tela de usuários e a busca "de quem é este e-mail?" ENUMERAVAM o projeto Auth inteiro pelo client
-- administrativo (`auth.admin.listUsers`, até 10 mil contas), e a lista de senhas lia `senhas_acesso` pelo service role,
-- sem empresa. Com duas empresas, cada uma vira um caminho para o admin de B ver gente de A. As três funções novas leem
-- SÓ o que é da empresa informada, com a sessão de quem pede, e recusam (42501) quem não é administrador DELA — recusa
-- explícita, nunca "vazio" (vazio seria indistinguível de "não há ninguém", e a tela mentiria):
--
--   · conta_por_email(p_empresa, p_email) — a busca SEM enumerar: lê `auth.users` pelo e-mail (há índice) e devolve UMA
--     linha com o mínimo que o convite e o link de acesso precisam decidir: se a conta existe; se é membro DESTA empresa
--     (o cargo e a situação DESTA); se tem membership em OUTRA empresa (o booleano, nunca qual — a divulgação mínima do
--     ADR-002 §22); se é a plataforma; se nunca entrou; se o domínio do e-mail é aceito por ESTA empresa; e se quem pede
--     é dev desta empresa ou a plataforma. Mais de uma conta com o mesmo e-mail → recusa (falha fechada).
--   · contas_da_empresa(p_empresa) — o e-mail, o último acesso e o bloqueio de login (banned_until no futuro) dos
--     MEMBROS da empresa (qualquer situação; conta não arquivada): uma junção pontual com `auth.users`, sem enumerar o
--     projeto. E o booleano `ativo_em_outra_empresa` (nunca qual): pela decisão 01/12-2, quem é desativado AQUI e segue
--     ativo em outra empresa não é banido — a tela precisa distinguir esse caso (o login liberado é o esperado) da falha
--     do bloqueio (o login liberado é um erro a corrigir).
--   · senhas_acesso_da_empresa(p_empresa) — as senhas de visualização DA empresa, SEM o hash, com o FORMATO derivado do
--     hash por dentro: 'atual' (bcrypt, `$2…`, o que a porta pública confere) ou 'antigo' (as scrypt de antes da F68, que
--     não abrem mais) — a mesma régua de `senha_acesso_conferir` (0211). A plataforma lista qualquer empresa.
--
-- As três: `e_admin_na(p_empresa)` ANTES de qualquer leitura (a guarda por empresa; a plataforma passa por
-- `papel_na_empresa` → `e_plataforma()`), `security definer`, `search_path = ''`, nomes qualificados, `stable`,
-- `revoke all … from public, anon, authenticated, service_role` + `grant execute … to authenticated` (as três exigências
-- do RUNBOOK). Nenhuma escreve.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.conta_por_email(p_empresa uuid, p_email text)
returns table (
  existe              boolean,
  conta_id            uuid,
  membro_aqui         boolean,
  papel_aqui          public.papel_usuario,
  ativo_aqui          boolean,
  perfil_arquivado    boolean,
  tem_outra_empresa   boolean,
  alvo_plataforma     boolean,
  nunca_entrou        boolean,
  dominio_aceito_aqui boolean,
  sou_dev_aqui        boolean,
  sou_plataforma      boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email    text := lower(btrim(coalesce(p_email, '')));
  v_n        int;
  v_id       uuid;
  v_ultimo   timestamptz;
  v_papel    public.papel_usuario;
  v_ativo    boolean;
  v_dominio  boolean;
begin
  -- 1) a guarda, ANTES de qualquer leitura: administrador DA EMPRESA informada
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  if v_email = '' or strpos(v_email, '@') = 0 then
    raise exception 'Informe um e-mail válido.' using errcode = '22023';
  end if;
  -- 2) o domínio: aceito por ESTA empresa?
  v_dominio := exists (select 1 from public.empresa_dominios d
                        where d.empresa_id = p_empresa and public.email_casa_dominio(v_email, d.dominio));
  -- 3) a conta, pontual (sem enumerar o projeto); mais de uma com o mesmo e-mail é ambiguidade — recusa
  select count(*) into v_n from auth.users u where lower(u.email) = v_email;
  if v_n > 1 then
    raise exception 'Há mais de uma conta com este e-mail. Fale com a plataforma.' using errcode = 'P0001';
  end if;
  select u.id, u.last_sign_in_at into v_id, v_ultimo from auth.users u where lower(u.email) = v_email;
  if v_id is null then
    return query select false, null::uuid, false, null::public.papel_usuario, null::boolean, false, false, false,
                        null::boolean, v_dominio, public.e_dev_na(p_empresa), public.e_plataforma();
    return;
  end if;
  -- 4) o que é DESTA empresa (cargo e situação) e, de outra, só o booleano
  select m.papel, m.ativo into v_papel, v_ativo
    from public.membros m
   where m.empresa_id = p_empresa and m.profile_id = v_id;
  return query
    select true,
           v_id,
           v_papel is not null,
           v_papel,
           v_ativo,
           coalesce((select p.excluido_em is not null from public.profiles p where p.id = v_id), false),
           exists (select 1 from public.membros o where o.profile_id = v_id and o.empresa_id <> p_empresa),
           exists (select 1 from public.plataforma_admins pa where pa.profile_id = v_id),
           v_ultimo is null,
           v_dominio,
           public.e_dev_na(p_empresa),
           public.e_plataforma();
end $$;

create function public.contas_da_empresa(p_empresa uuid)
returns table (id uuid, email text, ultimo_acesso timestamptz, banido boolean, ativo_em_outra_empresa boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, u.last_sign_in_at, coalesce(u.banned_until > now(), false),
           exists (select 1 from public.membros o
                    where o.profile_id = p.id and o.empresa_id <> p_empresa and o.ativo)
      from public.membros m
      join public.profiles p on p.id = m.profile_id
      left join auth.users u on u.id = p.id
     where m.empresa_id = p_empresa
       and p.excluido_em is null;
end $$;

create function public.senhas_acesso_da_empresa(p_empresa uuid)
returns table (id uuid, rotulo text, ativa boolean, created_at timestamptz, ultimo_uso timestamptz, formato text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_admin_na(p_empresa) then
    raise exception 'Só o administrador da empresa gerencia as senhas de acesso dela.' using errcode = '42501';
  end if;
  return query
    select s.id, s.rotulo, s.ativa, s.created_at, s.ultimo_uso,
           case when s.hash like '$2%' then 'atual' else 'antigo' end
      from public.senhas_acesso s
     where s.empresa_id = p_empresa
     order by s.created_at desc;
end $$;

comment on function public.conta_por_email(uuid, text) is
  'F69 (0219): "de quem é este e-mail?" SEM enumerar o Auth — UMA linha: existe; o cargo e a situação só DESTA empresa; de outra empresa só o booleano tem_outra_empresa (nunca qual nem o cargo lá); se é a plataforma; se nunca entrou; se o domínio é aceito por ESTA empresa; se quem pede é dev desta empresa ou a plataforma. Guarda: e_admin_na(p_empresa) (42501). Duas contas com o mesmo e-mail → recusa.';
comment on function public.contas_da_empresa(uuid) is
  'F69 (0219): e-mail, último acesso e bloqueio de login (banned_until no futuro) dos MEMBROS da empresa (qualquer situação, conta não arquivada) e o booleano ativo_em_outra_empresa (nunca qual) — a lista de usuários sem enumerar o Auth. Guarda: e_admin_na(p_empresa) (42501).';
comment on function public.senhas_acesso_da_empresa(uuid) is
  'F69 (0219): as senhas de visualização DA empresa, sem o hash, com o formato (atual = bcrypt, que a porta confere; antigo = scrypt de antes da F68, que não abre mais). Guarda: e_admin_na(p_empresa) (42501); a plataforma lista qualquer empresa.';

revoke all on function public.conta_por_email(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.contas_da_empresa(uuid) from public, anon, authenticated, service_role;
revoke all on function public.senhas_acesso_da_empresa(uuid) from public, anon, authenticated, service_role;
grant execute on function public.conta_por_email(uuid, text) to authenticated;
grant execute on function public.contas_da_empresa(uuid) to authenticated;
grant execute on function public.senhas_acesso_da_empresa(uuid) to authenticated;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   as três existem, security definer, stable, search_path=''; EXECUTE só para authenticated; md5(prosrc) = o do CI.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0219 — depois do 0220, antes do 0218): derrubar as três (o app
-- já terá voltado, pelo revert, à leitura de antes):
--   drop function if exists public.conta_por_email(uuid, text);
--   drop function if exists public.contas_da_empresa(uuid);
--   drop function if exists public.senhas_acesso_da_empresa(uuid);
