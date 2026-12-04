-- =====================================================================================================================
-- F69B-1-desfaz-contracao.sql — o rollback da CONTRAÇÃO da F69B (a 0230). A PRIMEIRA coisa a desfazer.
-- =====================================================================================================================
-- Devolve as memberships e os vínculos de filial das contas da plataforma A PARTIR de public.backups_migration (nunca de
-- literal), tira o CHECK membros_sem_cargo_dev, tira o gatilho simétrico de plataforma_admins e devolve a guarda de membros
-- ao corpo da 0153.
--
-- A ORDEM (PLAN-F69B.md §8, RUNBOOK-BANCO.md Anexo F69B): com a contração aplicada, ESTE arquivo vem ANTES do revert do app
-- — o app velho lê a membership da conta logada (getOperador) e expulsaria a plataforma; o app novo funciona com e sem ela.
-- Depois: o revert do PR de código e o deploy; depois o F69B-2-desfaz-expansao.sql; só então, se for o caso, o
-- F69-desfaz.sql. Se a plataforma perdeu o acesso: este arquivo PRIMEIRO, pelo SQL do painel (não depende do app).
--
-- IDEMPOTENTE nos dois estados (só a expansão; a expansão + a contração): cada comando de catálogo é create or replace /
-- drop if exists; a restauração age só se houver par da 0230 cuja linha não esteja nas tabelas, e roda num único do (a
-- trava das duas tabelas, a janela oficial, os inserts, a pós-condição e o consumo dos pares) — atômico mesmo em autocommit.
-- Os pares são CONSUMIDOS depois da pós-condição: reaplicar a 0230 gravaria a mesma chave (23505), e o F63-desfaz recusa
-- apagar a tabela enquanto houver par. Com as linhas de volta nas tabelas, o par é redundante.
-- =====================================================================================================================

set lock_timeout = '2s';

-- 1. a guarda de membros da 0153 de volta (ela recusa membership dev FORA da janela; o do abaixo abre a janela)
create or replace function public.membros_guarda_dev()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oficial boolean := coalesce(current_setting('estoque.gestao_usuarios', true), '') = 'on';
begin
  if v_oficial then
    -- Caminho oficial (as RPCs de gestão, que já checaram e_dev()/e_admin() por dentro).
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    if old.papel = 'dev' then
      raise exception 'Só um desenvolvedor pode apagar a membership de um desenvolvedor.'
        using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.papel = 'dev' then
      raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE de uma membership dev: nada que decida acesso muda por fora do caminho oficial.
  if old.papel = 'dev'
     and (new.papel      is distinct from old.papel
       or new.ativo      is distinct from old.ativo
       or new.empresa_id is distinct from old.empresa_id
       or new.profile_id is distinct from old.profile_id) then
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

comment on function public.membros_guarda_dev() is
  'F62 (0153): a REDE FINAL do cargo dev em membros — o espelho de profiles_guarda_dev (0073). Recusa, para QUALQUER caminho que não seja o oficial (inclusive o service role, que ignora RLS), apagar a membership de um dev, inserir já como dev, mudar papel/ativo/empresa_id/profile_id de uma membership dev e conceder o cargo dev. O caminho oficial são as RPCs de gestão, que abrem estoque.gestao_usuarios LOCAL à transação depois de checar e_dev().';

-- 2. o gatilho simétrico e a função dele saem
drop trigger if exists plataforma_admins_fora_de_membros on public.plataforma_admins;
drop function if exists public.plataforma_admins_fora_de_membros();

-- 3. o CHECK sai (antes de devolver as memberships dev)
alter table public.membros drop constraint if exists membros_sem_cargo_dev;

-- 4. as linhas de volta, de backups_migration, num único do
do $f69b_desfaz1$
declare
  v_faltam bigint;
begin
  if not exists (select 1 from public.backups_migration b
                  where b.migration = '0230_contracao_plataforma_fora_de_membros.sql') then
    return;  -- nada a devolver (só a expansão aplicada, ou já desfeito)
  end if;

  lock table public.membros, public.operador_filiais in share row exclusive mode;
  perform set_config('estoque.gestao_usuarios', 'on', true);

  insert into public.membros
  select (jsonb_populate_record(null::public.membros, jsonb_object_agg(b.coluna, b.valor_anterior))).*
    from public.backups_migration b
   where b.migration = '0230_contracao_plataforma_fora_de_membros.sql'
     and b.tabela = 'public.membros'
   group by b.chave
  on conflict do nothing;

  insert into public.operador_filiais
  select (jsonb_populate_record(null::public.operador_filiais, jsonb_object_agg(b.coluna, b.valor_anterior))).*
    from public.backups_migration b
   where b.migration = '0230_contracao_plataforma_fora_de_membros.sql'
     and b.tabela = 'public.operador_filiais'
   group by b.chave
  on conflict do nothing;

  perform set_config('estoque.gestao_usuarios', '', true);

  -- a pós-condição: cada chave dos pares tem a sua linha de volta
  select count(*) into v_faltam
    from (select distinct b.tabela, b.chave
            from public.backups_migration b
           where b.migration = '0230_contracao_plataforma_fora_de_membros.sql') k
   where (k.tabela = 'public.membros'
          and not exists (select 1 from public.membros m where m.id::text = k.chave))
      or (k.tabela = 'public.operador_filiais'
          and not exists (select 1 from public.operador_filiais vf
                           where vf.empresa_id::text || ':' || vf.membro_id::text || ':' || vf.filial_id::text = k.chave));
  if v_faltam > 0 then
    raise exception 'F69B_DESFAZ_1: % linha(s) da contração não voltaram de backups_migration — nada foi desfeito', v_faltam;
  end if;

  -- os pares, consumidos
  delete from public.backups_migration
   where migration = '0230_contracao_plataforma_fora_de_membros.sql';
end
$f69b_desfaz1$;

notify pgrst, 'reload schema';

reset lock_timeout;
