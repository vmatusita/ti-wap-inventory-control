-- =====================================================================================================================
-- 0223_contracao_handle_new_user.sql — F69 (01/12/2026): a CONTRAÇÃO — o gatilho de conta nova cria SÓ o perfil
-- =====================================================================================================================
-- classe: ADITIVA (recria a função do gatilho; nenhuma linha muda ao aplicar)
--
-- A segunda etapa da decisão 13/11-2 (expandir e contrair). Aplicada SÓ depois do deploy do app novo e da janela escrita
-- na decisão 4 do PLAN-F69: o deploy pronto, a Skew Protection da Vercel esgotada (nenhum cliente do app velho, que
-- dependia da membership do gatilho, ainda servindo) e nenhum convite em voo.
--
-- A partir daqui o vínculo com a empresa nasce SÓ do convite (`vincular_conta`, 0220), na empresa do convite, com o
-- domínio DAQUELA empresa. Sem esta contração, um convite da empresa B criaria a conta como operador da WAP — e um
-- cadastro público (o "Allow new users to sign up" está ligado nos dois projetos, medido em 01/12) nasceria operador ativo
-- da WAP, lendo o acervo. Depois dela, a conta que nasce por fora do convite não tem vínculo nenhum e não lê nada.
--
-- O resto do corpo é o da 0222, byte a byte (o domínio pela tabela, `search_path` vazio, a mesma mensagem).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null
     or not exists (select 1 from public.empresa_dominios d
                     where public.email_casa_dominio(new.email, d.dominio))
  then
    raise exception 'Login restrito aos domínios de e-mail aceitos por uma empresa do sistema.';
  end if;
  insert into public.profiles (id, primeiro_nome, sobrenome)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), new.email),
    nullif(btrim(new.raw_user_meta_data ->> 'sobrenome'), '')
  );
  -- o vínculo com a empresa (a membership) nasce do CONVITE — vincular_conta (0220) —, nunca daqui
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   o prosrc sem `insert into public.membros`; o resto igual ao da 0222; md5 = o do CI.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0223 — o PRIMEIRO): o corpo da 0222 (com a membership legada),
-- e depois o resto do arquivo. Um rollback SÓ da contração é o bloco 0222 da própria 0222 (reaplicá-la).
