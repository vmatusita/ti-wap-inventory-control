-- =====================================================================================================================
-- 0228_cargo_dev_da_plataforma.sql — F69B (04/12/2026): o cargo dev FORA da gestão por empresa (EXPANSÃO, 5 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (recriação de três funções por `create or replace`; nenhuma linha muda)
--
-- Decisão 5 do PLAN-F69B: dev = a PLATAFORMA, concedida só por migration. Nenhuma RPC de empresa concede o cargo dev e a
-- conta da plataforma não é gerida por empresa — nem pela própria plataforma.
--   · exigir_gestao_de (a guarda comum das RPCs de conta): depois do "próprio acesso", recusa a conta do SUPORTE DO SISTEMA
--     como alvo e o pedido do cargo dev (42501, frases novas). O ramo antigo do "toca dev" fica byte a byte — morto: o alvo
--     dev é sempre a plataforma (recusada antes) e o pedido dev já foi recusado. definir_papel_usuario herda a recusa.
--   · vincular_conta: o pedido dev recusa para TODOS (era: só quem não fosse dev); a conta da plataforma como alvo recusa
--     SEMPRE (era: menos para a própria plataforma).
--   · profiles_guarda_dev: "é dev" passa a valer também pela linha em plataforma_admins — depois da contração a plataforma
--     não tem membership, e uma conta de plataforma futura pode não ter a coluna congelada em 'dev'.
-- A recusa estrutural (o gatilho de membros, o simétrico em plataforma_admins e o CHECK sem 'dev') é da CONTRAÇÃO (0230):
-- ficando lá, o rollback a desfaz antes de devolver as memberships dev (a ordem inversa da regra 10).
-- As frases são as literais da decisão 5 do PLAN (o mapa de erros do app casa por substring).
-- exigir_gestao_de e profiles_guarda_dev mudam de `search_path = public` para `''` (os corpos já são qualificados).
-- =====================================================================================================================

set lock_timeout = '2s';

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

create or replace function public.profiles_guarda_dev()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oficial boolean := coalesce(current_setting('estoque.gestao_usuarios', true), '') = 'on';
  v_era_dev boolean;
begin
  if v_oficial then
    -- F62: a janela de gestão aberta é o caminho das RPCs — e as de HOJE gravam `membros`.
    -- Quem grava a coluna CONGELADA com ela aberta é uma RPC ANTIGA que estava em voo no
    -- apply da 0158 (bloqueada pela trava da recópia, ela retoma DEPOIS do commit). Sem esta
    -- recusa, a troca de cargo cairia na coluna que ninguém mais lê e a tela diria "feito".
    -- Escrever nela de propósito (o rollback, uma fixture de teste) pede a marca própria.
    if tg_op = 'UPDATE'
       and (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo)
       and coalesce(current_setting('estoque.cargo_congelado', true), '') <> 'on' then
      raise exception 'O cargo e o status moram em membros desde a F62: esta alteração chegou pela versão antiga do sistema e NÃO foi gravada. Atualize a página e refaça.'
        using errcode = '55000';
    end if;
    -- Caminho oficial (as RPCs de gestão, que já checaram e_dev()/e_admin() por dentro).
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'INSERT' then
    -- Nascer já `dev`. O trigger handle_new_user insere com o default 'operador', então este
    -- ramo só barra quem tenta plantar um dev direto na tabela.
    if new.papel = 'dev' then
      raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- F62: "é dev?" olha a coluna congelada E a membership (a fonte viva desde a 0158) —
  -- uma conta promovida a dev depois da F62 tem profiles.papel no cargo antigo.
  v_era_dev := old.papel = 'dev'
               or exists (select 1 from public.membros m
                           where m.profile_id = old.id and m.papel = 'dev');
  -- F69B (0228): a conta da PLATAFORMA também é "dev" — depois da contração (0230) ela não tem membership, e uma conta
  -- de plataforma futura pode não ter a coluna congelada em 'dev'. A proteção passa a valer pela plataforma_admins.
  v_era_dev := v_era_dev
               or exists (select 1 from public.plataforma_admins pa where pa.profile_id = old.id);

  if tg_op = 'DELETE' then
    -- Apagar a LINHA de um dev. (O "apagar usuário" do produto NÃO faz isto: ele arquiva.)
    if v_era_dev then
      raise exception 'Só um desenvolvedor pode apagar o perfil de um desenvolvedor.'
        using errcode = '42501';
    end if;
    return old;
  end if;

  -- UPDATE. Qualquer outra edição passa (inclusive o próprio dev corrigindo primeiro_nome/
  -- sobrenome pela policy "atualiza proprio perfil").
  if v_era_dev
     and (new.papel       is distinct from old.papel
       or new.ativo       is distinct from old.ativo
       or new.excluido_em is distinct from old.excluido_em) then
    raise exception 'Este usuário é um desenvolvedor: só outro desenvolvedor pode alterar o cargo, desativar ou apagar esta conta.'
      using errcode = '42501';
  end if;

  if new.papel = 'dev' and old.papel is distinct from new.papel then
    raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.profiles_guarda_dev() is
  'F69B (0228, era F62/F22): REDE FINAL da proteção do cargo dev em profiles — fora da janela de gestão, recusa conceder dev, apagar o perfil de um dev e mudar cargo, situação ou arquivamento de um dev. É dev = a coluna congelada, a membership dev OU a linha em plataforma_admins (a plataforma não tem membership desde a 0230). Dentro da janela: o caminho oficial (as RPCs já conferiram), salvo a escrita da coluna congelada sem estoque.cargo_congelado (55000).';

revoke all on function public.profiles_guarda_dev() from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   md5(prosrc) das três = o do arquivo; a visão conta a conta igual (nenhuma leitura muda); o roteiro
--   plataforma_sem_membership.sql: pedir dev → 42501; a conta da plataforma como alvo → 42501, também pela plataforma.
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0228 — antes do 0227): os corpos, o `search_path` e os
-- comentários da 0189 (exigir_gestao_de), da 0220 (vincular_conta) e da 0158 (profiles_guarda_dev) de volta, por
-- `create or replace`; a ACL é preservada. Ordem: PLAN-F69B.md §8.
