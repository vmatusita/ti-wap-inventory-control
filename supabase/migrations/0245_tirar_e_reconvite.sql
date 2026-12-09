-- =====================================================================================================================
-- 0245_tirar_e_reconvite.sql — F70C: "Tirar da empresa" e o convite que REABRE (decisão 09/12-1 do Johnny)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova e três recriadas por `create or replace`, com a MESMA assinatura e o MESMO retorno;
-- nenhuma linha muda)
--
-- O PLAN-F70C, decisões 2 a 4 e a tabela-verdade §3.1:
--   · tirar_da_empresa(p_empresa, p_alvo) — NOVA. A guarda comum (exigir_gestao_de: o próprio acesso, o suporte do sistema,
--     outra empresa, a patente, o já-encerrado), a trava por conta, o último administrador ativo DESTA empresa (42501; a
--     plataforma não conta), as filiais de escrita desta empresa removidas (definir_vinculos_usuario, ANTES de encerrar) e
--     a linha de membros ENCERRADA na janela de gestão: inativa, com encerrado_em (0242) — NUNCA apagada. Devolve
--     (tinha_vinculo_ativo, tem_vinculo_ativo) sob a trava, como definir_situacao_na_empresa: o login segue a regra do
--     desativar (o app bane no Auth só quando tem = false). A trilha (usuario_tirado) é do app, com a empresa ALVO.
--   · vincular_conta — RECRIADA: a linha ENCERRADA desta empresa é REABERTA pelo convite (a mesma linha, ativa, com o cargo
--     do convite, sem a data; as filiais do convite pelo passo 8). O resto byte a byte: a linha NÃO encerrada continua
--     23505 ("use Editar"), a do gatilho da expansão continua aceita.
--   · conta_por_email — RECRIADA: o encerrado desta empresa é NÃO-membro (membro_aqui = false, cargo e situação nulos) —
--     o convite segue o caminho de "vincular", que reabre. De outra empresa, o booleano de sempre (qualquer situação).
--   · contas_da_empresa — RECRIADA: o encerrado sai da lista de usuários.
-- Os corpos recriados são os VIGENTES (0228, 0219, 0219) mais as inserções marcadas "F70C (0245)" — gerados do corpo vivo da
-- cadeia, não colados. As ACLs não mudam (`create or replace` as preserva); tirar_da_empresa nasce com EXECUTE só para
-- authenticated. Os comentários das três recriadas são reemitidos com a F70C.
-- =====================================================================================================================

set lock_timeout = '2s';

-- ---------------------------------------------------------------------------------------------------------- tirar
create function public.tirar_da_empresa(p_empresa uuid, p_alvo uuid)
returns table (tinha_vinculo_ativo boolean, tem_vinculo_ativo boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tinha  boolean;
  v_tem    boolean;
  v_papel  public.papel_usuario;
  v_ativo  boolean;
  v_janela text := current_setting('estoque.gestao_usuarios', true);
begin
  -- 1) a guarda comum, ANTES de qualquer efeito: sessão, empresa, o próprio acesso, a conta do suporte do sistema, o alvo
  --    desta empresa, a patente de quem pede — e o vínculo já encerrado (22023, 0243)
  perform public.exigir_gestao_de(p_empresa, p_alvo, null);
  -- 2) a trava por CONTA (a mesma do vínculo e da situação): o "tinha" lido sem corrida
  perform pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(p_alvo::text));
  v_tinha := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                      where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  -- 3) o último administrador ATIVO desta empresa não sai (a plataforma não conta — 01/12-5)
  select m.papel, m.ativo into v_papel, v_ativo
    from public.membros m
   where m.empresa_id = p_empresa and m.profile_id = p_alvo;
  if v_papel = 'admin' and v_ativo and not public.existe_outro_admin_ativo(p_alvo, p_empresa) then
    raise exception 'Este é o último administrador ativo desta empresa. Promova outra pessoa antes de tirar este acesso.'
      using errcode = '42501';
  end if;
  -- 4) as filiais de escrita DESTA empresa saem, pela regra de hoje (antes de encerrar: depois, a guarda recusaria)
  perform public.definir_vinculos_usuario(p_empresa, p_alvo, '{}'::smallint[]);
  -- 5) o encerramento: a linha FICA (o nome segue no "Quem fez"), inativa e com a data — na janela de gestão
  perform set_config('estoque.gestao_usuarios', 'on', true);
  update public.membros m set ativo = false, encerrado_em = now()
   where m.empresa_id = p_empresa and m.profile_id = p_alvo;
  perform set_config('estoque.gestao_usuarios', coalesce(v_janela, ''), true);
  -- 6) o "tem", na mesma transação — o app bane no Auth só se a conta ficou sem vínculo ativo em empresa nenhuma
  v_tem := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                    where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  return query select v_tinha, v_tem;
end $$;

comment on function public.tirar_da_empresa(uuid, uuid) is
  'F70C (0245): TIRA a pessoa da empresa (decisão 09/12-1): a guarda comum (exigir_gestao_de — o próprio acesso, o suporte do sistema, outra empresa, a patente, o já-encerrado 22023), o último administrador ativo desta empresa (42501; a plataforma não conta), as filiais de escrita desta empresa removidas e a membership ENCERRADA — inativa, com encerrado_em; a linha fica (o nome segue no "Quem fez"). Volta só por um convite novo (vincular_conta reabre). Devolve (tinha_vinculo_ativo, tem_vinculo_ativo) sob a trava por conta; a trilha usuario_tirado é do app.';

revoke all on function public.tirar_da_empresa(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.tirar_da_empresa(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------- o convite reabre
create or replace function public.vincular_conta(p_empresa uuid, p_alvo uuid, p_papel public.papel_usuario, p_filiais smallint[])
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
  v_encerrado timestamptz;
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
  -- F69B (0228): o cargo Desenvolvedor é da PLATAFORMA, concedido só por migration — nem a plataforma o concede aqui.
  if p_papel = 'dev' then
    raise exception 'O cargo Desenvolvedor não se concede a usuários de uma empresa.' using errcode = '42501';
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
  -- F69B (0228): a conta do SUPORTE DO SISTEMA nunca é vinculada a uma empresa — nem pela própria plataforma (era: só a
  -- plataforma a vinculava). Depois da contração (0230) o gatilho de membros também a recusa.
  if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) then
    raise exception 'Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.' using errcode = '42501';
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
  select m.id, m.papel, m.ativo, m.created_at, m.encerrado_em into v_membro, v_papel, v_ativo, v_nasceu, v_encerrado
    from public.membros m where m.empresa_id = p_empresa and m.profile_id = p_alvo;
  if v_membro is not null and v_encerrado is not null then
    -- F70C (0245): o vínculo ENCERRADO ("Tirar da empresa", decisão 09/12-1) é REABERTO pelo convite — a MESMA linha (o
    -- histórico continua dela), ativa de novo, com o CARGO DO CONVITE (não o de antes) e sem a data de encerramento; as
    -- filiais do convite entram no passo 8. Direto na janela de gestão: definir_papel_usuario passaria pela guarda comum,
    -- que recusa o encerrado (0243) — a guarda deste convite já correu no passo 1.
    perform set_config('estoque.gestao_usuarios', 'on', true);
    update public.membros m set papel = p_papel, ativo = true, encerrado_em = null where m.id = v_membro;
    perform set_config('estoque.gestao_usuarios', coalesce(v_janela, ''), true);
  elsif v_membro is not null then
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

comment on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) is
  'F70C (0245, era F69B/0228): cria a membership NA EMPRESA DO CONVITE (cargo + filiais), com a sessão de quem convida (e_admin_na) — ou REABRE a linha ENCERRADA desta empresa ("Tirar da empresa", 0242): a mesma linha, ativa, com o cargo e as filiais do convite. Recusa o cargo Desenvolvedor (42501: só a plataforma o tem) e a conta do SUPORTE DO SISTEMA como alvo (42501, sempre). Domínio desta empresa (22023), filiais desta empresa (42501), 23505 se a pessoa já tem acesso aqui (linha não encerrada). Devolve (tinha_vinculo_ativo, tem_vinculo_ativo, tem_outra_empresa) sob a trava por conta.';

-- ---------------------------------------------------------------------------------------------------------- a busca
create or replace function public.conta_por_email(p_empresa uuid, p_email text)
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
  v_encerrado timestamptz;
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
  select m.papel, m.ativo, m.encerrado_em into v_papel, v_ativo, v_encerrado
    from public.membros m
   where m.empresa_id = p_empresa and m.profile_id = v_id;
  -- F70C (0245): quem foi TIRADO desta empresa (vínculo encerrado) é tratado como NÃO-membro — o convite o reabre
  if v_encerrado is not null then
    v_papel := null;
    v_ativo := null;
  end if;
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

comment on function public.conta_por_email(uuid, text) is
  'F70C (0245, era F69/0219): "de quem é este e-mail?" SEM enumerar o Auth — UMA linha: existe; o cargo e a situação só DESTA empresa (quem foi TIRADO daqui, vínculo encerrado, é não-membro: o convite o reabre); de outra empresa só o booleano tem_outra_empresa (nunca qual nem o cargo lá); se é a plataforma; se nunca entrou; se o domínio é aceito por ESTA empresa; se quem pede é dev desta empresa ou a plataforma. Guarda: e_admin_na(p_empresa) (42501). Duas contas com o mesmo e-mail → recusa.';

-- ---------------------------------------------------------------------------------------------------------- a lista
create or replace function public.contas_da_empresa(p_empresa uuid)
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
  -- F70C (0245): quem foi TIRADO desta empresa (vínculo encerrado) sai da lista — a linha fica, para o "Quem fez"
  return query
    select p.id, u.email::text, u.last_sign_in_at, coalesce(u.banned_until > now(), false),
           exists (select 1 from public.membros o
                    where o.profile_id = p.id and o.empresa_id <> p_empresa and o.ativo)
      from public.membros m
      join public.profiles p on p.id = m.profile_id
       and m.encerrado_em is null
      left join auth.users u on u.id = p.id
     where m.empresa_id = p_empresa
       and p.excluido_em is null;
end $$;

comment on function public.contas_da_empresa(uuid) is
  'F70C (0245, era F69/0219): e-mail, último acesso e bloqueio de login (banned_until no futuro) dos MEMBROS da empresa (ativos e desativados; conta não arquivada; quem foi TIRADO — vínculo encerrado — fica de fora) e o booleano ativo_em_outra_empresa (nunca qual) — a lista de usuários sem enumerar o Auth. Guarda: e_admin_na(p_empresa) (42501).';

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   +1 função em public (tirar_da_empresa: security definer, search_path vazio, EXECUTE só para authenticated); as três
--   recriadas com a MESMA assinatura, o MESMO retorno e a MESMA ACL de antes (md5 do prosrc novo = o do arquivo); nenhuma
--   linha de membros mudou (count(*) filter (where encerrado_em is not null) = 0).
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, depois do revert do app e do deploy, antes de desfazer a 0243 e a 0242;
-- RECUSA antes se houver linha encerrada — backup primeiro):
--   drop function if exists public.tirar_da_empresa(uuid, uuid);
--   e os corpos e comentários da 0228 (vincular_conta) e da 0219 (conta_por_email, contas_da_empresa) de volta, por
--   `create or replace`.
