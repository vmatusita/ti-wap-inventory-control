-- =====================================================================================================================
-- 0230_contracao_plataforma_fora_de_membros.sql — F69B: as contas da PLATAFORMA saem de `membros` (CONTRAÇÃO)
-- =====================================================================================================================
-- classe: DESTRUTIVA (apaga as memberships e os vínculos de filial das contas de plataforma_admins, com os pares de backup
-- antes, na mesma transação; reescreve a guarda de membros; um gatilho novo; um CHECK)
--
-- SÓ DEPOIS: da expansão 0224–0229 nos dois bancos, do deploy do app novo (o getOperador que lê o cargo por
-- papel_na_empresa — o app VELHO lê a membership e expulsaria a plataforma), das 12 h de Skew Protection e da SIMULAÇÃO
-- desta migration em produção numa transação desfeita, com a visão conta a conta igual (decisões 7 e 9 do PLAN-F69B).
--
-- O que faz, nesta ordem:
--   1. A PARTE DESTRUTIVA NUM ÚNICO `do` — o CI aplica em autocommit (`psql -f` sem `-1`), e uma janela num comando de topo
--      separado não chegaria ao DELETE. Dentro do `do`: a trava das duas tabelas (share row exclusive: bloqueia escrita, não
--      leitura); a janela oficial estoque.gestao_usuarios (o membros_guarda_dev de hoje recusa apagar membership dev fora
--      dela); o BACKUP e o APAGAR dos vínculos num comando só (o CTE: o conjunto copiado é o conjunto apagado); a
--      pós-condição de que não sobrou vínculo de membership da plataforma (a FK membro_fk é on delete cascade: sem isto,
--      um vínculo fora do backup sumiria calado); o backup e o apagar das memberships; a pós-condição de que os pares
--      batem com as linhas apagadas (as colunas lidas do catálogo, nunca de número escrito).
--      O backup é o par POR COLUNA da F63 (coluna + valor_anterior, jsonb_each(to_jsonb(linha))), chave = o id da
--      membership; nos vínculos, empresa_id:membro_id:filial_id (a PK composta). O bloco canônico da F63 antes de um DELETE
--      reprova no classificador ("bloco de backup sem o comando que ele protege"); a forma CTE dentro do do passa — medido
--      em docs/f69b-evidencias/censo/classificador-0230-rascunho.txt.
--   2. A guarda de membros reescrita: recusa membership (INSERT e UPDATE) para conta de plataforma_admins, antes da janela.
--   3. O gatilho simétrico em plataforma_admins: recusa tornar plataforma quem é membro de empresa. Os dois com a mesma
--      trava por conta (pg_advisory_xact_lock) contra a corrida entre as duas tabelas.
--   4. O CHECK membros_sem_cargo_dev: `membros` não tem mais o cargo dev (validado sobre a tabela já limpa; se existir
--      membership dev de conta FORA da plataforma, a migration inteira falha — o portão dev_fora_da_plataforma = 0).
-- Esperado em produção: 2 memberships e 6 vínculos apagados (17 → 15, 25 → 19) e 42 pares em backups_migration (2 × 6 + 6
-- × 5). No ensaio e no CI: 0 e 0 (não há plataforma).
-- A trilha: nenhuma linha em eventos_admin (a migration não tem sessão nem autor); a trilha é backups_migration e a ata.
-- =====================================================================================================================

set lock_timeout = '2s';

do $contracao$
declare
  v_vinc      bigint;
  v_memb      bigint;
  v_col_vinc  bigint;
  v_col_memb  bigint;
  v_pares     bigint;
begin
  lock table public.membros, public.operador_filiais in share row exclusive mode;
  perform set_config('estoque.gestao_usuarios', 'on', true);

  with alvo as (
    select vf.*
      from public.operador_filiais vf
     where vf.membro_id in (select m.id from public.membros m
                             where m.profile_id in (select pa.profile_id from public.plataforma_admins pa))
  ), copia as (
    insert into public.backups_migration (migration, tabela, coluna, chave, valor_anterior)
    select '0230_contracao_plataforma_fora_de_membros.sql', 'public.operador_filiais', c.key,
           a.empresa_id::text || ':' || a.membro_id::text || ':' || a.filial_id::text, c.value
      from alvo a, jsonb_each(to_jsonb(a)) c
    returning 1
  )
  delete from public.operador_filiais vf
   where (vf.empresa_id, vf.membro_id, vf.filial_id) in (select a.empresa_id, a.membro_id, a.filial_id from alvo a);
  get diagnostics v_vinc = row_count;

  if exists (select 1 from public.operador_filiais vf
              where vf.membro_id in (select m.id from public.membros m
                                      where m.profile_id in (select pa.profile_id from public.plataforma_admins pa))) then
    raise exception 'F69B_CONTRACAO: sobrou vínculo de filial de membership da plataforma — nada foi apagado';
  end if;

  with alvo as (
    select m.*
      from public.membros m
     where m.profile_id in (select pa.profile_id from public.plataforma_admins pa)
  ), copia as (
    insert into public.backups_migration (migration, tabela, coluna, chave, valor_anterior)
    select '0230_contracao_plataforma_fora_de_membros.sql', 'public.membros', c.key, a.id::text, c.value
      from alvo a, jsonb_each(to_jsonb(a)) c
    returning 1
  )
  delete from public.membros m
   where m.id in (select a.id from alvo a);
  get diagnostics v_memb = row_count;

  perform set_config('estoque.gestao_usuarios', '', true);

  select count(*) into v_col_vinc from pg_catalog.pg_attribute
   where attrelid = 'public.operador_filiais'::regclass and attnum > 0 and not attisdropped;
  select count(*) into v_col_memb from pg_catalog.pg_attribute
   where attrelid = 'public.membros'::regclass and attnum > 0 and not attisdropped;
  select count(*) into v_pares from public.backups_migration
   where migration = '0230_contracao_plataforma_fora_de_membros.sql';
  if v_pares <> v_vinc * v_col_vinc + v_memb * v_col_memb then
    raise exception 'F69B_CONTRACAO: os pares de backup (%) não batem com as linhas apagadas (% vínculos, % memberships) — nada foi apagado',
      v_pares, v_vinc, v_memb;
  end if;
  if exists (select 1 from public.membros m
              where m.profile_id in (select pa.profile_id from public.plataforma_admins pa)) then
    raise exception 'F69B_CONTRACAO: sobrou membership de conta da plataforma — nada foi apagado';
  end if;
end
$contracao$;

create or replace function public.membros_guarda_dev()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oficial boolean := coalesce(current_setting('estoque.gestao_usuarios', true), '') = 'on';
begin
  -- F69B (0230): a conta do SUPORTE DO SISTEMA (plataforma_admins) não é membro de empresa nenhuma — nem pelo caminho
  -- oficial, nem pelo service role. A trava por conta fecha a corrida com o gatilho simétrico de plataforma_admins (cada
  -- um olha a outra tabela sem ver o que a outra transação ainda não commitou). O cargo dev é recusado pelo CHECK
  -- membros_sem_cargo_dev; os ramos de dev abaixo ficam byte a byte, inalcançáveis.
  if tg_op in ('INSERT', 'UPDATE') then
    perform pg_advisory_xact_lock(hashtext('plataforma_membership'), hashtext(new.profile_id::text));
    if exists (select 1 from public.plataforma_admins pa where pa.profile_id = new.profile_id) then
      raise exception 'A conta do suporte do sistema não pode ser membro de uma empresa.' using errcode = '42501';
    end if;
  end if;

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
  'F69B (0230, era F62/0153): a REDE FINAL de membros. Recusa, para QUALQUER caminho (o oficial e o service role inclusive), membership (INSERT ou UPDATE) para conta do SUPORTE DO SISTEMA (plataforma_admins), sob a trava por conta compartilhada com plataforma_admins_fora_de_membros. Fora do caminho oficial, os ramos antigos do cargo dev seguem — inalcançáveis: o CHECK membros_sem_cargo_dev recusa o cargo dev.';

revoke all on function public.membros_guarda_dev() from public, anon, authenticated, service_role;

create function public.plataforma_admins_fora_de_membros()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- F69B (0230): a conta do suporte do sistema não é membro de empresa nenhuma — o lado de plataforma_admins do invariante
  -- (o outro é o membros_guarda_dev). A mesma trava por conta fecha a corrida entre as duas tabelas.
  perform pg_advisory_xact_lock(hashtext('plataforma_membership'), hashtext(new.profile_id::text));
  if exists (select 1 from public.membros m where m.profile_id = new.profile_id) then
    raise exception 'Esta conta é membro de uma empresa: tire a membership antes de torná-la do suporte do sistema.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function public.plataforma_admins_fora_de_membros() is
  'F69B (0230): gatilho BEFORE INSERT OR UPDATE OF profile_id em plataforma_admins — recusa tornar do suporte do sistema (a plataforma) uma conta que é membro de alguma empresa. Conceder ou tirar a plataforma é só por migration (RUNBOOK, Anexo F69B). Sem EXECUTE para ninguém.';

revoke all on function public.plataforma_admins_fora_de_membros() from public, anon, authenticated, service_role;

create trigger plataforma_admins_fora_de_membros
  before insert or update of profile_id on public.plataforma_admins
  for each row execute function public.plataforma_admins_fora_de_membros();

alter table public.membros add constraint membros_sem_cargo_dev check (papel <> 'dev');

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   membros 17 → 15 e operador_filiais 25 → 19 em produção (0 e 0 no ensaio); backups_migration: 42 pares desta migration,
--   8 chaves distintas (2 em public.membros, 6 em public.operador_filiais); o CHECK membros_sem_cargo_dev e o gatilho
--   plataforma_admins_fora_de_membros no catálogo; a visão conta a conta igual à de antes; as 13 checagens iguais.
--
-- ROLLBACK (supabase/rollback/F69B-1-desfaz-contracao.sql — a PRIMEIRA coisa a desfazer, ANTES do revert do app: o app
-- velho lê a membership e expulsaria a plataforma): num único do, a guarda de membros da 0153 de volta, o gatilho e a
-- função novos fora, o CHECK fora, a janela, e as linhas de volta A PARTIR DE public.backups_migration where migration =
-- '0230_contracao_plataforma_fora_de_membros.sql' (a linha remontada por chave, o mesmo id); depois a pós-condição e os
-- pares consumidos (a reaplicação gravaria a mesma chave). Depois, o revert e o deploy; depois o F69B-2-desfaz-expansao.sql.
-- A ORDEM inteira: PLAN-F69B.md §8 e RUNBOOK-BANCO.md, Anexo F69B.
