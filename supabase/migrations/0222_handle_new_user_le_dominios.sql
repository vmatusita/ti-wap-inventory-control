-- =====================================================================================================================
-- 0222_handle_new_user_le_dominios.sql — F69 (01/12/2026): o gatilho de conta nova lê os domínios da TABELA (EXPANSÃO, 5 de 5)
-- =====================================================================================================================
-- classe: ADITIVA (recria a função do gatilho; nenhuma linha muda ao aplicar)
--
-- O corpo vivo do `handle_new_user` (o da 0153) recusa e-mail fora de três `ilike` literais e põe toda conta nova na
-- empresa legada como operador. Esta é a primeira de DUAS etapas (decisão 13/11-2 do Johnny: expandir e contrair):
--
--   · AQUI (a expansão, antes do deploy): o domínio pela TABELA `empresa_dominios` — aceita se ALGUMA empresa aceita (o
--     gatilho não sabe de qual convite a conta veio; o vínculo, depois, confere o domínio DA EMPRESA do convite) —, por
--     `email_casa_dominio` (sufixo exato, sem curinga); `search_path` vazio e nomes qualificados; e a membership legada
--     AINDA criada: o app que está no ar até o deploy grava o cargo por cima dela (`definir_papel_usuario`), e o app novo
--     a aceita como a "membership do gatilho" (`vincular_conta`, 0220).
--   · NA CONTRAÇÃO (0223, só depois do deploy e da janela): o gatilho cria só o perfil.
--
-- Nenhum domínio é escrito no corpo (trava de mesa `src/lib/validators/dominios-sql.test.ts`; no CI,
-- `supabase/tests/dominios_login.sql` D0). A mensagem continua começando por "Login restrito" — o app a reconhece
-- (`MSG_SQL.dominioRestrito`).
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
  -- a membership legada, AINDA (a contração, 0223, a tira depois do deploy)
  insert into public.membros (empresa_id, profile_id)
  values (public.empresa_legada(), new.id);
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   o prosrc sem domínio literal nem ilike, citando empresa_dominios; proconfig search_path=""; md5 = o do CI; o
--   gatilho trg_on_auth_user_created intocado.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0222 — depois do 0223, antes do 0221): o corpo da 0153 de volta
-- (os três literais, `search_path = public`), reemitido pelo arquivo de rollback.
