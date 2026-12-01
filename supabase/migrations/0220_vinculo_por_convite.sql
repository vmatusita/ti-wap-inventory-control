-- =====================================================================================================================
-- 0220_vinculo_por_convite.sql — F69 (01/12/2026): o VÍNCULO nasce do convite; a conta compartilhada (EXPANSÃO, 3 de 5)
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas; nenhuma linha muda ao aplicar)
--
-- Até aqui a membership de toda conta nova nascia do GATILHO, na empresa legada, como operador (a 0153); o convite só
-- gravava o cargo por cima. Com duas empresas, um convite da empresa B criaria a conta como operador da WAP. Agora:
--
--   · vincular_conta(p_empresa, p_alvo, p_papel, p_filiais) — cria a membership NA EMPRESA DO CONVITE, com a sessão de
--     quem convida: sessão; empresa existente; `e_admin_na(p_empresa)`; o alvo não é quem chama; o cargo dev só com
--     `e_dev_na(p_empresa)`; a conta existe e o perfil está vivo; o e-mail casa com um domínio DESTA empresa (22023 —
--     nunca pela união dos domínios); as filiais são da empresa (42501). Os vínculos de filial pela MESMA regra de hoje
--     (`definir_vinculos_usuario`). Se a membership nesta empresa já existe, só se aceita a "membership do gatilho" — o
--     caso da janela entre esta expansão e a contração (0223): operador, ativa, sem vínculo de filial, de uma conta que
--     NUNCA entrou e foi criada há menos de 10 minutos, e cuja membership nasceu NA MESMA TRANSAÇÃO do perfil (o
--     `created_at` dos dois é o mesmo `now()` — só o gatilho faz isso; depois da contração nenhuma membership nasce
--     assim, e o caso morre sozinho) —, que recebe o cargo por `definir_papel_usuario`; qualquer outra é recusada
--     (23505): reconvidar não reescreve cargo (as travas de autoproteção vivem em "Editar"). A conta da PLATAFORMA só a
--     plataforma vincula (42501 — a regra do convite vive no banco, não só no app).
--     Devolve (tinha_vinculo_ativo, tem_vinculo_ativo, tem_outra_empresa), lidos SOB a trava por conta: o app tira o
--     bloqueio de login do Auth SÓ quando a conta não tinha vínculo ativo em empresa nenhuma (decisão 01/12-2 do
--     Johnny), e NÃO gera link de recuperação quando a conta é também de outra empresa (01/12-1) — a resposta da busca,
--     lida antes, pode ter envelhecido entre a busca e o vínculo.
--   · definir_situacao_na_empresa(p_empresa, p_alvo, p_ativo) — desativa/reativa A MEMBERSHIP DESTA empresa pela regra
--     de hoje (`definir_status_usuario`, intocada — o app velho continua a chamá-la na janela) e devolve, na MESMA
--     transação, (tinha_vinculo_ativo, tem_vinculo_ativo): o app bane a conta no Auth SÓ quando ela ficou sem vínculo
--     ativo em empresa nenhuma, e tira o ban SÓ quando ela não tinha nenhum (01/12-2).
--   · conferir_troca_de_email(p_empresa, p_alvo, p_email) — só CONFERE (não escreve): a guarda de gestão; dev desta
--     empresa; a conta que também é de OUTRA empresa só a plataforma troca (a regra que apagar e encerrar sessões já
--     seguem, 0189); o domínio novo aceito por ESTA empresa (22023); o e-mail livre (23505). O app troca no Auth depois.
--
-- A CORRIDA: duas empresas mexendo na mesma conta ao mesmo tempo (A desativa, B desativa) leriam cada uma o vínculo da
-- outra ainda ativo e nenhuma baniria. As duas que escrevem vínculo tomam a MESMA trava por conta
-- (`pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(alvo))`) antes de ler o "tinha": a segunda espera a
-- primeira e lê o que ela gravou.
--
-- As três: `security definer`, `search_path = ''`, nomes qualificados, `revoke all … from public, anon, authenticated,
-- service_role` + `grant execute … to authenticated`. Nenhuma escreve na trilha: a trilha é do app, com a empresa ALVO.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.vincular_conta(p_empresa uuid, p_alvo uuid, p_papel public.papel_usuario, p_filiais smallint[])
returns table (tinha_vinculo_ativo boolean, tem_vinculo_ativo boolean, tem_outra_empresa boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_email   text;
  v_criada  timestamptz;
  v_ultimo  timestamptz;
  v_perfil  timestamptz;
  v_membro  uuid;
  v_papel   public.papel_usuario;
  v_ativo   boolean;
  v_nasceu  timestamptz;
  v_tinha   boolean;
  v_outra   boolean;
  v_janela  text := current_setting('estoque.gestao_usuarios', true);
begin
  -- 1) as guardas, ANTES de qualquer efeito
  if v_uid is null then
    raise exception 'Operador não autenticado.' using errcode = '42501';
  end if;
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'Informe a empresa da operação.' using errcode = '42501';
  end if;
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  if p_alvo is null or p_alvo = v_uid then
    raise exception 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.' using errcode = '42501';
  end if;
  if p_papel is null then
    raise exception 'Informe o cargo.' using errcode = '22023';
  end if;
  if p_papel = 'dev' and not public.e_dev_na(p_empresa) then
    raise exception 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.' using errcode = '42501';
  end if;

  -- 2) a trava por CONTA (a mesma de definir_situacao_na_empresa): o "tinha" lido sem corrida
  perform pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(p_alvo::text));

  -- 3) a conta e o perfil
  select u.email, u.created_at, u.last_sign_in_at into v_email, v_criada, v_ultimo
    from auth.users u where u.id = p_alvo;
  if not found then
    raise exception 'Conta não encontrada.' using errcode = 'P0002';
  end if;
  select p.created_at into v_perfil from public.profiles p where p.id = p_alvo and p.excluido_em is null;
  if not found then
    raise exception 'Usuário não encontrado (ou já apagado).' using errcode = 'P0002';
  end if;
  -- a conta da PLATAFORMA: só a plataforma a vincula (a regra do convite, no banco)
  if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) and not public.e_plataforma() then
    raise exception 'Esta conta é da plataforma: só a plataforma pode vinculá-la a uma empresa.' using errcode = '42501';
  end if;

  -- 4) o domínio DESTA empresa (nunca a união das empresas)
  if not exists (select 1 from public.empresa_dominios d
                  where d.empresa_id = p_empresa and public.email_casa_dominio(v_email, d.dominio)) then
    raise exception 'O e-mail desta conta não é de um domínio aceito por esta empresa.' using errcode = '22023';
  end if;

  -- 5) as filiais são desta empresa
  if exists (select 1 from unnest(coalesce(p_filiais, '{}'::smallint[])) as f (id)
              where not exists (select 1 from public.filiais x where x.id = f.id and x.empresa_id = p_empresa)) then
    raise exception 'Uma das filiais informadas não é desta empresa.' using errcode = '42501';
  end if;

  -- 6) o "tinha": algum vínculo ATIVO, em qualquer empresa, com o perfil vivo; e se a conta é também de OUTRA empresa
  v_tinha := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                      where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  v_outra := exists (select 1 from public.membros o where o.profile_id = p_alvo and o.empresa_id <> p_empresa);

  -- 7) a membership nesta empresa
  select m.id, m.papel, m.ativo, m.created_at into v_membro, v_papel, v_ativo, v_nasceu
    from public.membros m where m.empresa_id = p_empresa and m.profile_id = p_alvo;
  if v_membro is not null then
    -- só a "membership do gatilho" (a janela entre a expansão e a contração) recebe o cargo do convite: nasceu com o
    -- perfil (o mesmo now()), operador, ativa, sem vínculo de filial, de conta nova que nunca entrou
    if not (v_nasceu = v_perfil and v_papel = 'operador' and v_ativo and v_ultimo is null
            and v_criada > now() - interval '10 minutes'
            and not exists (select 1 from public.operador_filiais vf where vf.membro_id = v_membro)) then
      raise exception 'Esta pessoa já tem acesso a esta empresa. Para mudar o cargo ou as filiais, use "Editar" na lista de usuários.'
        using errcode = '23505';
    end if;
    perform public.definir_papel_usuario(p_empresa, p_alvo, p_papel);
  else
    perform set_config('estoque.gestao_usuarios', 'on', true);
    insert into public.membros (empresa_id, profile_id, papel, ativo) values (p_empresa, p_alvo, p_papel, true);
    perform set_config('estoque.gestao_usuarios', coalesce(v_janela, ''), true);
  end if;

  -- 8) os vínculos de filial, pela regra de hoje
  perform public.definir_vinculos_usuario(p_empresa, p_alvo, coalesce(p_filiais, '{}'::smallint[]));

  return query select v_tinha, true, v_outra;
end $$;

create function public.definir_situacao_na_empresa(p_empresa uuid, p_alvo uuid, p_ativo boolean)
returns table (tinha_vinculo_ativo boolean, tem_vinculo_ativo boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tinha boolean;
  v_tem   boolean;
begin
  if p_ativo is null then
    raise exception 'Informe se o acesso fica ativo ou desativado.' using errcode = '22023';
  end if;
  -- 1) a guarda de gestão (sessão, empresa, alvo da empresa, o cargo de quem pede), ANTES de qualquer efeito
  perform public.exigir_gestao_de(p_empresa, p_alvo, null);
  -- 2) a trava por CONTA (a mesma do vínculo), e o "tinha" lido depois dela
  perform pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(p_alvo::text));
  v_tinha := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                      where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  -- 3) a regra de hoje, intocada (o último administrador, a janela de gestão)
  perform public.definir_status_usuario(p_empresa, p_alvo, p_ativo);
  -- 4) o "tem", na mesma transação
  v_tem := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                    where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  return query select v_tinha, v_tem;
end $$;

create function public.conferir_troca_de_email(p_empresa uuid, p_alvo uuid, p_email text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform public.exigir_gestao_de(p_empresa, p_alvo, null);
  if not public.e_dev_na(p_empresa) then
    raise exception 'Só um desenvolvedor pode trocar o e-mail de uma conta.' using errcode = '42501';
  end if;
  if exists (select 1 from public.membros m where m.profile_id = p_alvo and m.empresa_id <> p_empresa)
     and not public.e_plataforma() then
    raise exception 'Esta conta também pertence a outra empresa: só a plataforma pode agir sobre ela.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.empresa_dominios d
                  where d.empresa_id = p_empresa and public.email_casa_dominio(v_email, d.dominio)) then
    raise exception 'O e-mail novo precisa ser de um domínio aceito por esta empresa.' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> p_alvo) then
    raise exception 'Já existe uma conta com esse e-mail.' using errcode = '23505';
  end if;
end $$;

comment on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) is
  'F69 (0220): cria a membership NA EMPRESA DO CONVITE (cargo + filiais), com a sessão de quem convida. Guarda: e_admin_na(p_empresa); dev só com e_dev_na; nunca o próprio; a conta da plataforma só pela plataforma (42501); o e-mail casa com um domínio DESTA empresa (22023); filiais desta empresa (42501). Membership já existente: só a do gatilho da janela (nascida com o perfil, operador, ativa, sem vínculo, conta nova que nunca entrou) recebe o cargo; qualquer outra → 23505. Devolve (tinha_vinculo_ativo, tem_vinculo_ativo, tem_outra_empresa) sob a trava por conta — o app só tira o ban do Auth quando não tinha, e não gera link quando a conta é também de outra empresa.';
comment on function public.definir_situacao_na_empresa(uuid, uuid, boolean) is
  'F69 (0220): desativa/reativa a membership DESTA empresa pela regra de definir_status_usuario e devolve, na mesma transação e sob a trava por conta, (tinha_vinculo_ativo, tem_vinculo_ativo) — o app bane no Auth só quando a conta ficou sem vínculo ativo, e desbane só quando não tinha nenhum.';
comment on function public.conferir_troca_de_email(uuid, uuid, text) is
  'F69 (0220): confere (não escreve) a troca de e-mail de uma conta: gestão; dev desta empresa; conta de outra empresa só a plataforma; domínio aceito por ESTA empresa (22023); e-mail livre (23505). O app troca no Auth depois.';

revoke all on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) from public, anon, authenticated, service_role;
revoke all on function public.definir_situacao_na_empresa(uuid, uuid, boolean) from public, anon, authenticated, service_role;
revoke all on function public.conferir_troca_de_email(uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) to authenticated;
grant execute on function public.definir_situacao_na_empresa(uuid, uuid, boolean) to authenticated;
grant execute on function public.conferir_troca_de_email(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   as três existem, security definer, search_path=''; EXECUTE só para authenticated; md5(prosrc) = o do CI.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0220 — depois do 0221, antes do 0219): derrubar as três (o app já
-- terá voltado, pelo revert, ao convite e à desativação de antes):
--   drop function if exists public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]);
--   drop function if exists public.definir_situacao_na_empresa(uuid, uuid, boolean);
--   drop function if exists public.conferir_troca_de_email(uuid, uuid, text);
