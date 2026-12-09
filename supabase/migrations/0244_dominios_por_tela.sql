-- =====================================================================================================================
-- 0244_dominios_por_tela.sql — F70C: os domínios aceitos de cada empresa, pela TELA (decisão 09/12-2 do Johnny)
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas e o comentário de uma coluna; nenhuma linha muda)
--
-- `empresa_dominios` (0218) continua deny-all — RLS ligada, NENHUMA policy. A tela fala com ela só por função:
--   · dominios_da_empresa(p_empresa)               — LEITURA. Administrador DA EMPRESA (e_admin_na; a plataforma passa,
--                                                    papel_na_empresa lhe dá dev em toda empresa que existe). 42501 para o
--                                                    resto, nunca "vazio" (o vazio quer dizer "nenhum domínio aceito").
--                                                    A ORDEM é derivada, não guardada (PLAN-F70C, decisão 7): a ordem em que
--                                                    foram acrescentados; no mesmo instante, o mais curto primeiro (o
--                                                    domínio-pai antes do subdomínio); por fim, o alfabético. Para a WAP (as
--                                                    três no mesmo insert da 0218): @wap.ind.br, @stefanini.com,
--                                                    @latam.stefanini.com — o texto de hoje, byte a byte.
--   · acrescentar_dominio_da_empresa(p_empresa, p_dominio) — ESCRITA, só a PLATAFORMA (e_plataforma; 42501 para todo o
--   · retirar_dominio_da_empresa(p_empresa, p_dominio)       resto, o administrador da empresa incluído). Normalizam
--                                                    (minúsculas, sem espaço nas pontas, o @ acrescentado se faltar); a
--                                                    FORMA é o CHECK da tabela (23514, com a frase); duplicado 23505;
--                                                    retirar o que não está, P0002; o ÚLTIMO domínio não sai (22023) — sem
--                                                    domínio ninguém novo entra pelo convite, e fechar a porta de uma
--                                                    empresa é decisão maior que um clique. A trava por empresa serializa
--                                                    duas retiradas simultâneas (o "último" sem corrida). A TRILHA vai na
--                                                    MESMA transação (o molde da 0196/0204): a escrita de domínio é rara,
--                                                    da plataforma, e configuração de acesso — trilha que pode faltar se o
--                                                    app cair entre a RPC e o registro não serve.
-- Retirar um domínio NÃO tira ninguém, não mexe em conta, não muda quem já entrou: só o próximo convite/cadastro deixa de
-- casar. Nenhum domínio literal em corpo de função (as frases citam um exemplo genérico, nunca um domínio de empresa).
--
-- O vocabulário da trilha ganha os três verbos da F70C (dominio_acrescentado, dominio_retirado e usuario_tirado — este,
-- gravado pela Server Action do "Tirar da empresa", 0245): o comentário de eventos_admin.acao é reemitido.
-- =====================================================================================================================

set lock_timeout = '2s';

-- ---------------------------------------------------------------------------------------------------------- a leitura
create function public.dominios_da_empresa(p_empresa uuid)
returns table (dominio text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- a guarda, ANTES de qualquer leitura
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  return query
    select d.dominio
      from public.empresa_dominios d
     where d.empresa_id = p_empresa
     order by d.created_at, char_length(d.dominio), d.dominio;
end $$;

comment on function public.dominios_da_empresa(uuid) is
  'F70C (0244): os domínios de e-mail aceitos pela empresa informada, na ordem da tela (a de acréscimo; no mesmo instante, o mais curto primeiro; por fim o alfabético) — o primeiro é o do placeholder do convite. Guarda: e_admin_na(p_empresa) (42501, nunca vazio; a plataforma passa). empresa_dominios continua sem policy.';

revoke all on function public.dominios_da_empresa(uuid) from public, anon, authenticated, service_role;
grant execute on function public.dominios_da_empresa(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------- acrescentar
create function public.acrescentar_dominio_da_empresa(p_empresa uuid, p_dominio text)
returns table (dominio text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_dominio text := lower(btrim(coalesce(p_dominio, '')));
begin
  -- 1) a guarda, ANTES de qualquer efeito: só o suporte do sistema
  if not public.e_plataforma() then
    raise exception 'Só o suporte do sistema muda os domínios de uma empresa.' using errcode = '42501';
  end if;
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  -- 2) a forma normalizada: o @ na frente, se faltar
  if v_dominio <> '' and left(v_dominio, 1) <> '@' then
    v_dominio := '@' || v_dominio;
  end if;
  -- 3) a trava por empresa, e o duplicado lido depois dela
  perform pg_advisory_xact_lock(hashtext('empresa_dominios'), hashtext(p_empresa::text));
  if exists (select 1 from public.empresa_dominios d where d.empresa_id = p_empresa and d.dominio = v_dominio) then
    raise exception 'Este domínio já é aceito por esta empresa.' using errcode = '23505';
  end if;
  -- 4) a gravação: a FORMA é o CHECK da tabela (uma régua só), traduzido para a frase
  begin
    insert into public.empresa_dominios (empresa_id, dominio) values (p_empresa, v_dominio);
  exception when check_violation then
    raise exception 'Domínio inválido: use só letras minúsculas, números, hífen e ponto, como @empresa.com.br.'
      using errcode = '23514';
  end;
  -- 5) a trilha, na MESMA transação, na empresa ALVO
  insert into public.eventos_admin (empresa_id, autor, acao, alvo, detalhe)
  values (p_empresa, (select auth.uid()), 'dominio_acrescentado', v_dominio, jsonb_build_object('dominio', v_dominio));
  return query select v_dominio;
end $$;

comment on function public.acrescentar_dominio_da_empresa(uuid, text) is
  'F70C (0244): acrescenta um domínio de e-mail aceito pela empresa (normalizado: minúsculas, o @ na frente). Só a PLATAFORMA (e_plataforma; 42501 para o resto, o administrador da empresa incluído). 23514 forma inválida (o CHECK da tabela), 23505 duplicado, P0002 empresa inexistente. Trilha dominio_acrescentado na mesma transação.';

revoke all on function public.acrescentar_dominio_da_empresa(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.acrescentar_dominio_da_empresa(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------- retirar
create function public.retirar_dominio_da_empresa(p_empresa uuid, p_dominio text)
returns table (dominio text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_dominio text := lower(btrim(coalesce(p_dominio, '')));
begin
  -- 1) a guarda, ANTES de qualquer efeito: só o suporte do sistema
  if not public.e_plataforma() then
    raise exception 'Só o suporte do sistema muda os domínios de uma empresa.' using errcode = '42501';
  end if;
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  if v_dominio <> '' and left(v_dominio, 1) <> '@' then
    v_dominio := '@' || v_dominio;
  end if;
  -- 2) a trava por empresa: duas retiradas ao mesmo tempo não deixam a empresa sem domínio
  perform pg_advisory_xact_lock(hashtext('empresa_dominios'), hashtext(p_empresa::text));
  if not exists (select 1 from public.empresa_dominios d where d.empresa_id = p_empresa and d.dominio = v_dominio) then
    raise exception 'Este domínio não está na lista desta empresa.' using errcode = 'P0002';
  end if;
  if (select count(*) from public.empresa_dominios d where d.empresa_id = p_empresa) <= 1 then
    raise exception 'Esta empresa ficaria sem nenhum domínio aceito: acrescente outro antes de retirar este.'
      using errcode = '22023';
  end if;
  -- 3) a retirada: só a linha do domínio — ninguém sai, nenhuma conta muda
  delete from public.empresa_dominios d where d.empresa_id = p_empresa and d.dominio = v_dominio;
  -- 4) a trilha, na MESMA transação, na empresa ALVO
  insert into public.eventos_admin (empresa_id, autor, acao, alvo, detalhe)
  values (p_empresa, (select auth.uid()), 'dominio_retirado', v_dominio, jsonb_build_object('dominio', v_dominio));
  return query select v_dominio;
end $$;

comment on function public.retirar_dominio_da_empresa(uuid, text) is
  'F70C (0244): retira um domínio da lista da empresa (normalizado como no acréscimo). Só a PLATAFORMA (e_plataforma; 42501 para o resto). P0002 empresa inexistente ou domínio fora da lista; 22023 se for o ÚLTIMO (a empresa ficaria sem domínio aceito). Não tira ninguém nem mexe em conta: só o próximo convite/cadastro deixa de casar. Trilha dominio_retirado na mesma transação.';

revoke all on function public.retirar_dominio_da_empresa(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.retirar_dominio_da_empresa(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------- a trilha
comment on column public.eventos_admin.acao is
  'F70C (era F67B/F56/F54/F24/F23/F22/F21): o que aconteceu. TEXT e não enum de propósito — ação nova não deve exigir migration. Vocabulário fechado, espelhado em src/lib/auditoria.ts (ACOES_ADMIN/ACAO_ROTULO): convite_gerado, convite_reenviado, papel_alterado, vinculos_alterados, usuario_desativado, usuario_reativado, email_alterado, usuario_apagado, sessoes_encerradas, senha_criada, senha_revogada, senha_reativada, import_executado, import_falhou, ativo_apagado, movimentacao_apagada, item_apagado, acervo_resetado, itens_resetados, estado_forcado, saldo_forcado, conflito_filiais_resolvido, apelido_incluido, apelido_removido, usuario_criado, termos_sem_linha_limpos, usuario_tirado, dominio_acrescentado, dominio_retirado. Os três da F22 (email_alterado, usuario_apagado, sessoes_encerradas) e os SETE da F23 (ativo_apagado, movimentacao_apagada, item_apagado, acervo_resetado, itens_resetados, estado_forcado, saldo_forcado) são privativos do cargo dev. O da F24 (conflito_filiais_resolvido) é do NÍVEL ADMINISTRADOR (admin ou dev) — é a única exclusão de ativo fora da Zona destrutiva, e alcança exclusivamente ativo que esteja num grupo de conflito entre filiais. O da F54 (import_falhou) é gravado pela Server Action, e não por RPC: ele registra a tentativa de import que a RPC recusou e o descarte do backup que já havia subido. Os DOIS da F56 (apelido_incluido, apelido_removido) são gravados pela Server Action da tela Administração › Filiais, do NÍVEL ADMINISTRADOR, a cada apelido de unidade incluído ou removido do vocabulário do import (migration 0139) — trocar um apelido é remover e incluir, e cada metade vira sua própria linha de trilha. O TERCEIRO da F56 (usuario_criado) é gravado pelo smoke do import (scripts/smoke/), que cria a persona fictícia seed.admin@wap.ind.br fora do fluxo de convite (auth.admin.createUser direto) — sem convite_gerado que preceda o cadastro dela. O da F67B (termos_sem_linha_limpos) é da PLATAFORMA (e_plataforma), gravado por registrar_limpeza_termos_sem_linha (0196) ANTES da cópia dos .docx de termo sem registro — a 12ª checagem reconhece a cópia por ele. Os TRÊS da F70C: usuario_tirado é do NÍVEL ADMINISTRADOR, gravado pela Server Action do "Tirar da empresa" (tirar_da_empresa, 0245) depois do login; dominio_acrescentado e dominio_retirado são da PLATAFORMA, gravados DENTRO de acrescentar_dominio_da_empresa/retirar_dominio_da_empresa (0244). Os sete da F23, o da F24, o da F67B e os dois de domínio da F70C são gravados DENTRO das próprias RPCs, na mesma transação da operação — se a trilha falhar, a operação não acontece. Mexeu aqui, mexa lá — e vice-versa.';

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   +3 funções em public, as três security definer, search_path vazio, EXECUTE só para authenticated; empresa_dominios com
--   as MESMAS linhas e NENHUMA policy; o comentário de eventos_admin.acao com os três verbos novos.
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, depois do revert do app e do deploy; as LINHAS de empresa_dominios ficam —
-- domínio acrescentado pela tela é configuração válida também para o app velho):
--   drop function if exists public.retirar_dominio_da_empresa(uuid, text);
--   drop function if exists public.acrescentar_dominio_da_empresa(uuid, text);
--   drop function if exists public.dominios_da_empresa(uuid);
--   e o comentário de eventos_admin.acao da 0196 de volta.
