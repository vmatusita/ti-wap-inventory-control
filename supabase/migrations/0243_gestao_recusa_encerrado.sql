-- =====================================================================================================================
-- 0243_gestao_recusa_encerrado.sql — F70C: a guarda comum das RPCs de conta recusa o vínculo ENCERRADO
-- =====================================================================================================================
-- classe: ADITIVA (recriação de uma função por `create or replace`, mesma assinatura e mesmo retorno; nenhuma linha muda)
--
-- `exigir_gestao_de` é a guarda que TODA RPC de conta por empresa chama antes de qualquer efeito (definir_papel_usuario,
-- definir_status_usuario, definir_vinculos_usuario, definir_situacao_na_empresa, apagar_usuario, encerrar_sessoes_usuario,
-- conferir_troca_de_email — e, nesta fase, tirar_da_empresa, 0245). Acrescentar a recusa do encerrado AQUI cobre todos os
-- caminhos de uma vez (PLAN-F70C, decisão 2): "Reativar" quem foi tirado devolve 22023 com a frase que manda convidar de
-- novo, e o "Editar" de uma página velha também.
--
-- O corpo é o VIGENTE da 0228, byte a byte, mais o bloco novo no fim (depois da patente — quem não pode gerir ouve a recusa
-- de sempre). A frase é literal da decisão 2 (o mapa de erros do app casa por substring). O comentário da função é reemitido
-- com a F70C; a ACL não muda (interna: sem EXECUTE para ninguém).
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

  -- F70C (0243): o vínculo ENCERRADO ("Tirar da empresa", decisão 09/12-1 do Johnny) não se gere mais por esta empresa —
  -- nem "Reativar", nem editar cargo ou filiais, nem encerrar sessões, nem trocar o e-mail, nem apagar, nem tirar de novo.
  -- A volta é um CONVITE novo: vincular_conta reabre a MESMA linha com o cargo e as filiais do convite (0245). Fica DEPOIS
  -- da patente, de propósito: quem não pode gerir esta pessoa ouve a recusa de sempre, não o estado dela aqui.
  if exists (select 1 from public.membros m
              where m.profile_id = p_alvo
                and m.empresa_id = p_empresa
                and m.encerrado_em is not null) then
    raise exception 'Esta pessoa foi tirada desta empresa. Para trazê-la de volta, use "Convidar usuário".'
      using errcode = '22023';
  end if;
end;
$$;

comment on function public.exigir_gestao_de(uuid, uuid, public.papel_usuario) is
  'F70C (0243, era F69B/0228): guarda comum das RPCs de conta POR EMPRESA. 42501 sem sessão, sem empresa, sobre o próprio acesso, sobre a conta do SUPORTE DO SISTEMA (plataforma_admins — nem a própria plataforma a gere por empresa) e ao pedir o cargo Desenvolvedor (só a plataforma o tem, concedido por migration); P0002 alvo sem membership; 42501 alvo de outra empresa; exige administrador da empresa (e_admin_na — a plataforma passa por papel_na_empresa); e, por fim, 22023 se o vínculo do alvo NESTA empresa foi ENCERRADO ("Tirar da empresa", 0242): a volta é um convite novo.';

revoke all on function public.exigir_gestao_de(uuid, uuid, public.papel_usuario) from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   exigir_gestao_de com o mesmo número de funções em public, mesma assinatura, `stable`, security definer, search_path
--   vazio, sem EXECUTE para ninguém; o corpo = o da 0228 + o bloco do encerrado (o diff tem só inserções).
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, antes de desfazer a 0242): o corpo e o comentário da 0228 de volta, por
-- `create or replace` (o arquivo de rollback o traz literal, gerado do corpo da 0228).
