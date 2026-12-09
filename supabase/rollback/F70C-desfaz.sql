-- =====================================================================================================================
-- F70C-desfaz.sql — o ROLLBACK da F70C (a governança na tela), migrations 0242–0247, na ordem INVERSA.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK (regra 10 do PLANO-MULTIEMPRESA): PRIMEIRO o revert do PR de código e o deploy (o app velho não chama
-- nenhuma das funções novas e as recriadas mantêm a assinatura e o retorno); DEPOIS este arquivo, inteiro, pelo
-- `execute_sql` do MCP (o conteúdo EXATO que o CI ensaia em `supabase/tests/f70c_rollback.sql`).
--
-- Idempotente (`drop … if exists`, `create or replace`). Só catálogo — com UMA guarda de DADO, antes de qualquer efeito, que
-- RECUSA com as duas contagens (PLAN-F70C §4) se o estado que só a F70C sabe ler existir:
--   · alguém foi TIRADO de uma empresa depois do apply (membros.encerrado_em preenchido) — a coluna sairia com a informação,
--     e a linha voltaria a aparecer como "Desativado" no app velho;
--   · há domínio FORA DO SEED da WAP em empresa_dominios (acrescentado pela tela) — o app velho valida o convite pelo espelho
--     da WAP e não o veria, enquanto o banco o aceita: desfazer deixaria as duas camadas discordando sem ninguém decidir.
-- O backup dessas linhas (e a decisão sobre elas) vem primeiro (RUNBOOK-BANCO, Anexo F70C). Este arquivo NÃO apaga linha
-- nenhuma. Os domínios acrescentados pela tela FICAM em empresa_dominios (o arquivo nunca os toca); a trilha (eventos_admin)
-- fica.
--
-- O que ele faz, do mais novo para o mais velho:
--   0247  contas_da_plataforma e ids_do_suporte_do_sistema saem;
--   0246  dev_checagem_login_divergente, login_bloqueado_desejado e login_bloqueio_desejado saem (a interna por último);
--   0245  tirar_da_empresa sai; vincular_conta volta ao corpo da 0228, conta_por_email e contas_da_empresa ao da 0219 —
--         byte a byte, com o comentário e a ACL de origem;
--   0244  retirar_dominio_da_empresa, acrescentar_dominio_da_empresa e dominios_da_empresa saem; o comentário de
--         eventos_admin.acao volta ao da 0196;
--   0243  exigir_gestao_de volta ao corpo da 0228 (sem a recusa do encerrado) — DEPOIS das funções que a chamam com o
--         estado novo;
--   0242  o CHECK membros_encerrado_inativo e a coluna membros.encerrado_em saem — por último: todas as funções acima a liam.
-- Roda ANTES do `F70B-desfaz.sql` em todos os roteiros de rollback das fases anteriores.
-- =====================================================================================================================

set lock_timeout = '2s';

-- a guarda de DADO, antes de qualquer efeito: nenhuma linha encerrada e nenhum domínio fora do seed (senão, backup primeiro)
do $$
declare
  v_encerrados bigint := 0;
  v_dominios   bigint := 0;
begin
  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'public' and c.table_name = 'membros' and c.column_name = 'encerrado_em') then
    select count(*) into v_encerrados from public.membros m where m.encerrado_em is not null;
  end if;
  -- o seed da WAP (0218): os três domínios da empresa legada; qualquer outra linha nasceu depois (pela tela, F70C). Só lê a
  -- tabela se ela existir (o arquivo roda de novo num banco já desfeito até antes da F69)
  if to_regclass('public.empresa_dominios') is not null then
    select count(*) into v_dominios
      from public.empresa_dominios d
     where not (d.empresa_id = public.empresa_legada()
                and d.dominio in ('@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'));
  end if;
  if v_encerrados > 0 or v_dominios > 0 then
    raise exception 'F70C-desfaz: % vínculo(s) encerrado(s) ("Tirar da empresa") em membros e % domínio(s) fora do seed da WAP em empresa_dominios — faça o backup dessas linhas (RUNBOOK-BANCO, Anexo F70C) e rode de novo.',
      v_encerrados, v_dominios;
  end if;
end $$;

-- 0247 — a lista e o conjunto do suporte do sistema
drop function if exists public.ids_do_suporte_do_sistema();
drop function if exists public.contas_da_plataforma();

-- 0246 — a 14ª (fora do alarme), a releitura e a regra
drop function if exists public.dev_checagem_login_divergente();
drop function if exists public.login_bloqueado_desejado(uuid, uuid);
drop function if exists public.login_bloqueio_desejado(uuid);

-- 0245 — o "Tirar da empresa" sai; o convite, a busca e a lista voltam aos corpos de origem
drop function if exists public.tirar_da_empresa(uuid, uuid);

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

comment on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) is
  'F69B (0228, era F69/0220): cria a membership NA EMPRESA DO CONVITE (cargo + filiais), com a sessão de quem convida (e_admin_na). Recusa o cargo Desenvolvedor (42501: só a plataforma o tem) e a conta do SUPORTE DO SISTEMA como alvo (42501, sempre — nem a plataforma a vincula). Domínio desta empresa (22023), filiais desta empresa (42501), 23505 se a pessoa já tem acesso aqui. Devolve (tinha_vinculo_ativo, tem_vinculo_ativo, tem_outra_empresa) sob a trava por conta.';

revoke all on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) from public, anon, authenticated, service_role;
grant execute on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) to authenticated;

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

comment on function public.conta_por_email(uuid, text) is
  'F69 (0219): "de quem é este e-mail?" SEM enumerar o Auth — UMA linha: existe; o cargo e a situação só DESTA empresa; de outra empresa só o booleano tem_outra_empresa (nunca qual nem o cargo lá); se é a plataforma; se nunca entrou; se o domínio é aceito por ESTA empresa; se quem pede é dev desta empresa ou a plataforma. Guarda: e_admin_na(p_empresa) (42501). Duas contas com o mesmo e-mail → recusa.';
comment on function public.contas_da_empresa(uuid) is
  'F69 (0219): e-mail, último acesso e bloqueio de login (banned_until no futuro) dos MEMBROS da empresa (qualquer situação, conta não arquivada) e o booleano ativo_em_outra_empresa (nunca qual) — a lista de usuários sem enumerar o Auth. Guarda: e_admin_na(p_empresa) (42501).';

revoke all on function public.conta_por_email(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.contas_da_empresa(uuid) from public, anon, authenticated, service_role;
grant execute on function public.conta_por_email(uuid, text) to authenticated;
grant execute on function public.contas_da_empresa(uuid) to authenticated;

-- 0244 — os domínios pela tela saem (as LINHAS de empresa_dominios ficam); o vocabulário da trilha volta ao da 0196
drop function if exists public.retirar_dominio_da_empresa(uuid, text);
drop function if exists public.acrescentar_dominio_da_empresa(uuid, text);
drop function if exists public.dominios_da_empresa(uuid);

comment on column public.eventos_admin.acao is
  'F67B (era F56/F54/F24/F23/F22/F21): o que aconteceu. TEXT e não enum de propósito — ação nova não deve exigir migration. Vocabulário fechado, espelhado em src/lib/auditoria.ts (ACOES_ADMIN/ACAO_ROTULO): convite_gerado, convite_reenviado, papel_alterado, vinculos_alterados, usuario_desativado, usuario_reativado, email_alterado, usuario_apagado, sessoes_encerradas, senha_criada, senha_revogada, senha_reativada, import_executado, import_falhou, ativo_apagado, movimentacao_apagada, item_apagado, acervo_resetado, itens_resetados, estado_forcado, saldo_forcado, conflito_filiais_resolvido, apelido_incluido, apelido_removido, usuario_criado, termos_sem_linha_limpos. Os três da F22 (email_alterado, usuario_apagado, sessoes_encerradas) e os SETE da F23 (ativo_apagado, movimentacao_apagada, item_apagado, acervo_resetado, itens_resetados, estado_forcado, saldo_forcado) são privativos do cargo dev. O da F24 (conflito_filiais_resolvido) é do NÍVEL ADMINISTRADOR (admin ou dev) — é a única exclusão de ativo fora da Zona destrutiva, e alcança exclusivamente ativo que esteja num grupo de conflito entre filiais. O da F54 (import_falhou) é gravado pela Server Action, e não por RPC: ele registra a tentativa de import que a RPC recusou e o descarte do backup que já havia subido. Os DOIS da F56 (apelido_incluido, apelido_removido) são gravados pela Server Action da tela Administração › Filiais, do NÍVEL ADMINISTRADOR, a cada apelido de unidade incluído ou removido do vocabulário do import (migration 0139) — trocar um apelido é remover e incluir, e cada metade vira sua própria linha de trilha. O TERCEIRO da F56 (usuario_criado) é gravado pelo smoke do import (scripts/smoke/), que cria a persona fictícia seed.admin@wap.ind.br fora do fluxo de convite (auth.admin.createUser direto) — sem convite_gerado que preceda o cadastro dela. O da F67B (termos_sem_linha_limpos) é da PLATAFORMA (e_plataforma), gravado por registrar_limpeza_termos_sem_linha (0196) ANTES da cópia dos .docx de termo sem registro — a 12ª checagem reconhece a cópia por ele. Os sete da F23, o da F24 e o da F67B são gravados DENTRO das próprias RPCs, na mesma transação da operação — se a trilha falhar, a exclusão não acontece. Mexeu aqui, mexa lá — e vice-versa.';

-- 0243 — a guarda comum volta ao corpo da 0228 (sem a recusa do encerrado)
create or replace function public.exigir_gestao_de(p_empresa uuid, p_alvo uuid, p_papel_pedido public.papel_usuario)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_papel_alvo public.papel_usuario;
  v_toca_dev   boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Operador não autenticado.' using errcode = '42501';
  end if;

  if p_empresa is null then
    raise exception 'Informe a empresa da operação.' using errcode = '42501';
  end if;

  -- Autoproteção: vale para TODOS os cargos, dev incluído.
  if p_alvo = (select auth.uid()) then
    raise exception 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.'
      using errcode = '42501';
  end if;

  -- F69B (0228): a conta do SUPORTE DO SISTEMA (plataforma_admins) não é gerida por empresa — nem pela própria
  -- plataforma (concede-se e tira-se só por migration). Antes do 'Usuário não encontrado': depois da contração (0230)
  -- ela não tem membership e a recusa daria a mensagem errada.
  if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) then
    raise exception 'Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.' using errcode = '42501';
  end if;

  -- F69B (0228): o cargo Desenvolvedor é da PLATAFORMA, concedido só por migration — nenhuma RPC de empresa o concede.
  if p_papel_pedido = 'dev' then
    raise exception 'O cargo Desenvolvedor não se concede a usuários de uma empresa.' using errcode = '42501';
  end if;

  -- O alvo existe? (alguma membership, em qualquer empresa)
  if not exists (select 1 from public.membros m where m.profile_id = p_alvo) then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  -- PERTENCIMENTO antes da patente: o alvo é desta empresa.
  if not public.mesmo_escopo_de_gestao(p_empresa, p_alvo) then
    raise exception 'Este usuário não pertence a esta empresa.' using errcode = '42501';
  end if;

  select m.papel into v_papel_alvo
    from public.membros m
   where m.profile_id = p_alvo
     and m.empresa_id = p_empresa;

  v_toca_dev := (v_papel_alvo = 'dev') or (p_papel_pedido = 'dev');

  if v_toca_dev then
    if not public.e_dev_na(p_empresa) then
      raise exception 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.'
        using errcode = '42501';
    end if;
  else
    if not public.e_admin_na(p_empresa) then
      raise exception 'Esta ação é restrita a administradores.'
        using errcode = '42501';
    end if;
  end if;
end;
$$;

comment on function public.exigir_gestao_de(uuid, uuid, public.papel_usuario) is
  'F69B (0228, era F67/0189): guarda comum das RPCs de conta POR EMPRESA. 42501 sem sessão, sem empresa, sobre o próprio acesso, sobre a conta do SUPORTE DO SISTEMA (plataforma_admins — nem a própria plataforma a gere por empresa) e ao pedir o cargo Desenvolvedor (só a plataforma o tem, concedido por migration); P0002 alvo sem membership; 42501 alvo de outra empresa; e, por fim, exige administrador da empresa (e_admin_na — a plataforma passa por papel_na_empresa).';

revoke all on function public.exigir_gestao_de(uuid, uuid, public.papel_usuario) from public, anon, authenticated, service_role;

-- 0242 — o CHECK e a coluna, por último
alter table public.membros drop constraint if exists membros_encerrado_inativo;
alter table public.membros drop column if exists encerrado_em;

notify pgrst, 'reload schema';

reset lock_timeout;
