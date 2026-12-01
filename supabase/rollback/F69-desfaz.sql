-- =====================================================================================================================
-- F69-desfaz.sql — o ROLLBACK da F69 (identidade e governança por empresa), migrations 0218–0223, na ordem INVERSA.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK (regra 10 do PLANO-MULTIEMPRESA): PRIMEIRO o revert do PR de código e o deploy (o app velho volta a
-- gravar o cargo sobre a membership do gatilho e a listar pelo Auth); DEPOIS este arquivo, inteiro, pelo `execute_sql`
-- do MCP (o conteúdo EXATO que o CI ensaia em `supabase/tests/f69_rollback.sql`).
--
-- Idempotente nos DOIS estados de produção: só a expansão (0218–0222) e expansão + contração (0218–0223). Não toca dado:
-- os únicos dados que a F69 escreve são as três linhas do seed da WAP, que saem com a tabela. Se `empresa_dominios` tiver
-- QUALQUER outra linha (um domínio cadastrado por migration ou pela plataforma depois do apply), ele RECUSA antes de mexer
-- em qualquer coisa: o backup dessas linhas vem primeiro (RUNBOOK, Anexo F69). As memberships criadas pelo convite novo
-- (`vincular_conta`) FICAM — são vínculos reais, válidos também para o app velho.
--
-- O que ele faz, do mais novo para o mais velho:
--   0223 + 0222  o `handle_new_user` volta ao corpo da 0153, byte a byte (os três literais, `search_path = public`, a
--                membership legada). A ACL: `revoke … from public, anon, authenticated` (a da 0057) e o EXECUTE de
--                `service_role` que a 0222 revogou volta SE o privilégio padrão do esquema o dá — produção e ensaio o
--                têm (medido em 01/12/2026: antes da 0218 o gatilho tinha EXECUTE para service_role, herdado do padrão);
--                o CI não tem privilégio padrão, e ali ele nunca existiu. Assim o catálogo volta à impressão de antes nos
--                três ambientes;
--   0221         a policy "leitura operador" de `profiles` volta à forma da 0187; `perfis_de_colegas()` sai;
--   0220         `vincular_conta`, `definir_situacao_na_empresa`, `conferir_troca_de_email` saem;
--   0219         `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa` saem;
--   0218         a tabela `empresa_dominios` (e o seed) e `email_casa_dominio` saem — por último: o gatilho da 0222 e as
--                funções da 0219/0220 as liam.
-- Roda ANTES do `F68B-desfaz.sql` em todos os roteiros de rollback das fases anteriores.
-- =====================================================================================================================

set lock_timeout = '2s';

-- a guarda de DADO, antes de qualquer efeito: empresa_dominios só pode ter o seed da WAP (senão, backup primeiro)
do $$
begin
  if to_regclass('public.empresa_dominios') is not null then
    if exists (select 1 from public.empresa_dominios d
                where not (d.empresa_id = public.empresa_legada()
                           and d.dominio in ('@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'))) then
      raise exception 'F69-desfaz: empresa_dominios tem linha além do seed da WAP — faça o backup dessas linhas (RUNBOOK, Anexo F69) e rode de novo.';
    end if;
  end if;
end $$;

-- 0223 + 0222 — o gatilho de conta nova, o da 0153
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null
     or not (
          new.email ilike '%@wap.ind.br'
       or new.email ilike '%@stefanini.com'
       or new.email ilike '%@latam.stefanini.com'
     )
  then
    raise exception 'Login restrito a contas @wap.ind.br, @stefanini.com ou @latam.stefanini.com';
  end if;
  insert into public.profiles (id, primeiro_nome, sobrenome)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), new.email),
    nullif(btrim(new.raw_user_meta_data ->> 'sobrenome'), '')
  );
  -- F62: a membership na empresa legada, com os defaults de sempre (operador, ativa).
  insert into public.membros (empresa_id, profile_id)
  values (public.empresa_legada(), new.id);
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
-- o EXECUTE de service_role: o que o privilégio padrão do esquema dava antes da 0222 (produção e ensaio; o CI não tem)
do $$
begin
  if exists (select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
              where d.defaclnamespace = 'public'::regnamespace and d.defaclobjtype = 'f'
                and a.grantee = 'service_role'::regrole and a.privilege_type = 'EXECUTE') then
    grant execute on function public.handle_new_user() to service_role;
  end if;
end $$;

-- 0221 — a leitura de perfis, a da 0187
alter policy "leitura operador" on public.profiles
  using ((select public.papel_na_empresa(public.empresa_legada())) is not null);
drop function if exists public.perfis_de_colegas();

-- 0220 — o vínculo, a situação e a conferência da troca de e-mail
drop function if exists public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]);
drop function if exists public.definir_situacao_na_empresa(uuid, uuid, boolean);
drop function if exists public.conferir_troca_de_email(uuid, uuid, text);

-- 0219 — as leituras de conta por empresa
drop function if exists public.conta_por_email(uuid, text);
drop function if exists public.contas_da_empresa(uuid);
drop function if exists public.senhas_acesso_da_empresa(uuid);

-- 0218 — os domínios por empresa (por último)
drop table if exists public.empresa_dominios;
drop function if exists public.email_casa_dominio(text, text);

notify pgrst, 'reload schema';

reset lock_timeout;
