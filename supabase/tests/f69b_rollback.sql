-- =====================================================================================================================
-- Roteiro de teste: OS ROLLBACKS DA F69B (04/12/2026) — supabase/rollback/F69B-1-desfaz-contracao.sql e F69B-2-desfaz-expansao.sql
-- =====================================================================================================================
-- A F69B tirou as 2 contas da PLATAFORMA (plataforma_admins) de public.membros: a expansão 0224–0229 (as funções passam a
-- reconhecer a plataforma sem membership) e a contração 0230 (apaga as memberships e os vínculos de filial das contas, com os
-- pares em backups_migration; gatilho novo; CHECK membros_sem_cargo_dev). O rollback tem DUAS partes, nesta ordem:
--   F69B-1 (desfaz a 0230: devolve as linhas A PARTIR DE backups_migration, tira CHECK e gatilho, guarda da 0153 de volta,
--           consome os pares) → [revert do app] → F69B-2 (desfaz 0229→0224: o corpo vigente antes da 0224) → F69-desfaz.sql.
--
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F69B), com DADO plantado — 2 contas de plataforma (com a membership dev
-- e 3 vínculos de filial cada, o estado de EXPANSÃO) e 1 operador comum:
--   rb0  antes: os seis objetos da F69B existem (gatilho, função do gatilho, CHECK, guarda de membros pela plataforma, a trava
--        sem DEFAULT, e_plataforma sem membership);
--   rb1  o plantio é o que se pensa (2 memberships dev, 6 vínculos, a sonda da plataforma em expansão);
--   rb2  a CONTRAÇÃO com dado: 8 chaves em backups_migration (2 memberships + 6 vínculos), 2×colunas(membros) + 6×colunas(
--        operador_filiais) pares, a plataforma sem membership nem vínculo, e e_plataforma()/papel_atual() ainda dão
--        true/dev (o piso sem a membership);
--   rb3  a contração não toca o operador comum (md5 das linhas);
--   rb4  SABOTAGEM I — antes do F69B-1, um valor_anterior de backups_migration é ALTERADO (o created_at de uma membership): a
--        linha restaurada tem o valor DO BACKUP (a restauração vem do par, não de literal nem de cópia), e todo o resto da
--        linha é o plantado;
--   rb5  os vínculos voltam iguais (md5), o operador segue intacto e os pares foram CONSUMIDOS (0 linhas da 0230);
--   rb6  depois do F69B-1 o catálogo é o do estado de expansão (a mesma impressão do F69B-1 rodado sem dado): CHECK e gatilho
--        saíram, a guarda de membros é a da 0153;
--   rb7  o F69B-1 de novo é igual a uma vez (idempotente: catálogo, linhas e pares);
--   rb8  depois do F69B-2 o catálogo é o de ANTES DA 0224, reconstruído no próprio banco (F69-desfaz + reaplicação da
--        0218–0223 recria perfis_de_colegas e vincular_conta pelas MIGRATIONS, não pelo rollback) e nenhum objeto da F69B
--        sobrou; o byte a byte dos 16 corpos contra os arquivos é o rollback-f69b.test.ts, no disco;
--   rb9  o F69B-2 de novo é igual a uma vez (idempotente);
--   rb10 o COMPORTAMENTO de antes: com a membership, e_plataforma()/papel_atual() dão true/dev; uma conta de plataforma SEM
--        membership dá false/nulo (a razão da guarda do topo do F69B-2, cujo predicado dispara nesse estado e não dispara
--        quando todas têm membership); existe_outro_admin_ativo volta com o DEFAULT;
--   rb11 o CICLO: aplicar → desfazer → reaplicar (0224–0230: passa porque os pares foram consumidos; senão a chave repetida
--        daria 23505) → o catálogo = o da cadeia inteira e 8 chaves de novo;
--   rb12 desfazer de novo devolve as linhas (do 2º backup) e o catálogo de antes da 0224;
--   rb13 plataforma_admins e o ledger não mudam em passo nenhum (o rollback não toca a lista da plataforma);
--   rb14 o ENCADEAMENTO F69B-1 → F69B-2 → F69-desfaz devolve a impressão de antes da 0218 (a F68B sai e volta 0213–0217).
-- A recusa do F69B-2 com a plataforma sem membership (F69B_DESFAZ_2) não se executa aqui (o CI roda com ON_ERROR_STOP: um
-- \ir que recusa derrubaria o roteiro): o predicado dela é medido no banco (rb10) e o texto do guarda, no disco.
-- Tudo dentro de begin; … rollback;. DADOS 100% FICTÍCIOS.
-- =====================================================================================================================

begin;

-- F70C (09/12/2026): este roteiro mede o seu universo SEM a F70C (a governança na tela, 0242–0247): o F70C-desfaz.sql roda
-- ANTES de qualquer medida (ele é idempotente; o ensaio dele é tests/f70c_rollback.sql).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql

-- ---------------------------------------------------------------------------------------------------------------------
-- A impressão do catálogo de public (e das policies de public e storage) — o molde do f69_rollback.sql
-- ---------------------------------------------------------------------------------------------------------------------
create function pg_temp.f69b_impressao() returns text
language sql as $f$
  with
  funcoes as (
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || md5(p.prosrc) || '|' ||
           p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
           has_function_privilege('anon', p.oid, 'EXECUTE')::text || has_function_privilege('authenticated', p.oid, 'EXECUTE')::text ||
           has_function_privilege('service_role', p.oid, 'EXECUTE')::text || '|' ||
           md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) as x
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace),
  tabelas as (
    select c.relname || '|' || c.relkind::text || '|' || c.relrowsecurity::text || '|' ||
           has_table_privilege('anon', c.oid, 'SELECT')::text || has_table_privilege('authenticated', c.oid, 'SELECT')::text ||
           has_table_privilege('service_role', c.oid, 'SELECT')::text || '|' ||
           md5(coalesce(obj_description(c.oid, 'pg_class'), '')) as x
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')),
  colunas as (
    select c.relname || '.' || a.attname || '|' || format_type(a.atttypid, a.atttypmod) || '|' || a.attnotnull::text ||
           '|' || md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')) as x
      from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')),
  restricoes as (
    select c.relname || '|' || k.conname || '|' || md5(pg_get_constraintdef(k.oid)) as x
      from pg_constraint k join pg_class c on c.oid = k.conrelid
     where c.relnamespace = 'public'::regnamespace),
  indices as (
    select c.relname || '|' || i.relname as x
      from pg_index x0 join pg_class i on i.oid = x0.indexrelid join pg_class c on c.oid = x0.indrelid
     where c.relnamespace = 'public'::regnamespace),
  gatilhos as (
    select c.relname || '|' || t.tgname || '|' || md5(pg_get_triggerdef(t.oid)) as x
      from pg_trigger t join pg_class c on c.oid = t.tgrelid
     where c.relnamespace = 'public'::regnamespace and not t.tgisinternal),
  policies as (
    select pol.schemaname || '.' || pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname in ('public', 'storage'))
  select string_agg(parte, ' | ' order by parte collate "C")
    from (
      select 'funcoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) as parte from funcoes
      union all select 'tabelas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from tabelas
      union all select 'colunas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from colunas
      union all select 'restricoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from restricoes
      union all select 'indices:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from indices
      union all select 'gatilhos:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from gatilhos
      union all select 'policies:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from policies
    ) partes
$f$;

-- o que a F69B pôs: 6 objetos (0 = o estado de antes da 0224)
create function pg_temp.f69b_objetos() returns int
language sql as $f$
  select (select count(*) from pg_trigger t where t.tgrelid = 'public.plataforma_admins'::regclass
             and t.tgname = 'plataforma_admins_fora_de_membros' and not t.tgisinternal)::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'plataforma_admins_fora_de_membros')::int
       + (select count(*) from pg_constraint k where k.conrelid = 'public.membros'::regclass
             and k.conname = 'membros_sem_cargo_dev')::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'membros_guarda_dev' and p.prosrc like '%plataforma_admins%')::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'existe_outro_admin_ativo' and p.pronargdefaults = 0)::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'e_plataforma' and p.prosrc not like '%membros%')::int
$f$;

-- a sonda de um perfil: e_plataforma() | papel_atual() (as claims do JWT, como o PostgREST)
create function pg_temp.f69b_sonda(p uuid) returns text
language plpgsql as $f$
declare
  v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  v := public.e_plataforma()::text || '|' || coalesce(public.papel_atual()::text, '∅');
  perform set_config('request.jwt.claims', '', true);
  return v;
end
$f$;

-- o predicado da guarda do topo do F69B-2 (o mesmo texto do arquivo): há conta de plataforma com perfil vivo SEM membership
-- ativa na legada? (se sim, o F69B-2 recusa com F69B_DESFAZ_2)
create function pg_temp.f69b_guarda_dispara() returns boolean
language sql as $f$
  select exists (select 1
                   from public.plataforma_admins pa
                   join public.profiles p on p.id = pa.profile_id
                  where p.excluido_em is null
                    and not exists (select 1 from public.membros m
                                     where m.profile_id = pa.profile_id
                                       and m.empresa_id = public.empresa_legada()
                                       and m.ativo))
$f$;

-- as linhas das duas contas de plataforma e do operador comum (as chaves das fixtures abaixo)
create function pg_temp.f69b_snap_m(p_sem_created_at boolean) returns text
language sql as $f$
  select md5(coalesce(string_agg((case when p_sem_created_at then to_jsonb(m) - 'created_at' else to_jsonb(m) end)::text, '|' order by m.id), ''))
    from public.membros m
   where m.profile_id in ('00000000-f69b-4000-8000-0000000000a1', '00000000-f69b-4000-8000-0000000000a2')
$f$;
create function pg_temp.f69b_snap_v() returns text
language sql as $f$
  select md5(coalesce(string_agg(to_jsonb(v)::text, '|' order by v.usuario_id, v.filial_id), ''))
    from public.operador_filiais v
   where v.usuario_id in ('00000000-f69b-4000-8000-0000000000a1', '00000000-f69b-4000-8000-0000000000a2')
$f$;
create function pg_temp.f69b_snap_o() returns text
language sql as $f$
  select md5(coalesce((select string_agg(to_jsonb(m)::text, '|' order by m.id) from public.membros m
                        where m.profile_id = '00000000-f69b-4000-8000-0000000000b1'), '') || '#' ||
             coalesce((select string_agg(to_jsonb(v)::text, '|' order by v.filial_id) from public.operador_filiais v
                        where v.usuario_id = '00000000-f69b-4000-8000-0000000000b1'), ''))
$f$;
create function pg_temp.f69b_n_m() returns int
language sql as $f$
  select count(*)::int from public.membros m
   where m.profile_id in ('00000000-f69b-4000-8000-0000000000a1', '00000000-f69b-4000-8000-0000000000a2')
$f$;
create function pg_temp.f69b_n_v() returns int
language sql as $f$
  select count(*)::int from public.operador_filiais v
   where v.usuario_id in ('00000000-f69b-4000-8000-0000000000a1', '00000000-f69b-4000-8000-0000000000a2')
$f$;
create function pg_temp.f69b_n_pares() returns int
language sql as $f$
  select count(*)::int from public.backups_migration b where b.migration = '0230_contracao_plataforma_fora_de_membros.sql'
$f$;
create function pg_temp.f69b_n_chaves() returns int
language sql as $f$
  select count(*)::int from (select distinct b.tabela, b.chave from public.backups_migration b
                              where b.migration = '0230_contracao_plataforma_fora_de_membros.sql') k
$f$;
create function pg_temp.f69b_plataforma_linhas() returns text
language sql as $f$
  select md5(coalesce(string_agg(to_jsonb(pa)::text, '|' order by pa.profile_id), '')) from public.plataforma_admins pa
   where pa.profile_id in ('00000000-f69b-4000-8000-0000000000a1', '00000000-f69b-4000-8000-0000000000a2')
$f$;

-- ---------------------------------------------------------------------------------------------------------------------
-- O ANTES: a cadeia inteira, com a F69B (sem dado de plataforma: a contração do CI não apagou nada)
-- ---------------------------------------------------------------------------------------------------------------------
select set_config('f69brb.cadeia', pg_temp.f69b_impressao(), true),
       set_config('f69brb.n_cadeia', pg_temp.f69b_objetos()::text, true),
       set_config('f69brb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o estado de EXPANSÃO sem dado: o F69B-1 sobre o CI (nada a devolver; tira CHECK e gatilho, devolve a guarda da 0153)
\ir ../rollback/F69B-1-desfaz-contracao.sql
select set_config('f69brb.exp_sem_dado', pg_temp.f69b_impressao(), true);

-- ---------------------------------------------------------------------------------------------------------------------
-- O DADO (estado de expansão, onde plantar_cargo(x, 'dev') vale): 2 contas de plataforma com a membership dev e 3 vínculos
-- cada, e 1 operador comum com 2 vínculos
-- ---------------------------------------------------------------------------------------------------------------------
do $fixture$
declare
  v_filiais smallint[];
begin
  select array_agg(f.id order by f.id) into v_filiais from public.filiais f where f.empresa_id = public.empresa_legada();
  if coalesce(array_length(v_filiais, 1), 0) < 3 then
    raise exception 'f69b_rollback: a empresa legada tem % filiais; o roteiro precisa de 3', coalesce(array_length(v_filiais, 1), 0);
  end if;

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    ('00000000-f69b-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69b.rb.suporte1@wap.ind.br', '', now(), now(), now()),
    ('00000000-f69b-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69b.rb.suporte2@wap.ind.br', '', now(), now(), now()),
    ('00000000-f69b-4000-8000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f69b.rb.operador@wap.ind.br', '', now(), now(), now());

  perform pg_temp.plantar_cargo('00000000-f69b-4000-8000-0000000000a1', 'dev');
  perform pg_temp.plantar_cargo('00000000-f69b-4000-8000-0000000000a2', 'dev');
  perform pg_temp.plantar_cargo('00000000-f69b-4000-8000-0000000000b1', 'operador');

  insert into public.operador_filiais (usuario_id, filial_id)
  select u.id::uuid, v_filiais[i]
    from (values ('00000000-f69b-4000-8000-0000000000a1'), ('00000000-f69b-4000-8000-0000000000a2')) u(id),
         generate_series(1, 3) i;
  insert into public.operador_filiais (usuario_id, filial_id)
  select '00000000-f69b-4000-8000-0000000000b1'::uuid, v_filiais[i] from generate_series(1, 2) i;

  -- a plataforma: a lista (o gatilho simétrico está fora neste estado; a ordem não importa)
  insert into public.plataforma_admins (profile_id)
  values ('00000000-f69b-4000-8000-0000000000a1'), ('00000000-f69b-4000-8000-0000000000a2');
end
$fixture$;

select set_config('f69brb.n_m_antes', pg_temp.f69b_n_m()::text, true),
       set_config('f69brb.n_v_antes', pg_temp.f69b_n_v()::text, true),
       set_config('f69brb.sonda_exp', pg_temp.f69b_sonda('00000000-f69b-4000-8000-0000000000a1'), true),
       set_config('f69brb.m_antes', pg_temp.f69b_snap_m(false), true),
       set_config('f69brb.m_antes_sem_ca', pg_temp.f69b_snap_m(true), true),
       set_config('f69brb.v_antes', pg_temp.f69b_snap_v(), true),
       set_config('f69brb.o_antes', pg_temp.f69b_snap_o(), true),
       set_config('f69brb.pa_antes', pg_temp.f69b_plataforma_linhas(), true),
       set_config('f69brb.ca_a2', (select m.created_at::text from public.membros m
                                    where m.profile_id = '00000000-f69b-4000-8000-0000000000a2'), true),
       set_config('f69brb.cols_m', (select count(*)::text from pg_catalog.pg_attribute
                                     where attrelid = 'public.membros'::regclass and attnum > 0 and not attisdropped), true),
       set_config('f69brb.cols_v', (select count(*)::text from pg_catalog.pg_attribute
                                     where attrelid = 'public.operador_filiais'::regclass and attnum > 0 and not attisdropped), true);

-- ---------------------------------------------------------------------------------------------------------------------
-- A CONTRAÇÃO com dado (a 0230 de verdade)
-- ---------------------------------------------------------------------------------------------------------------------
\ir ../migrations/0230_contracao_plataforma_fora_de_membros.sql
select set_config('f69brb.n_m_contr', pg_temp.f69b_n_m()::text, true),
       set_config('f69brb.n_v_contr', pg_temp.f69b_n_v()::text, true),
       set_config('f69brb.n_pares', pg_temp.f69b_n_pares()::text, true),
       set_config('f69brb.n_chaves', pg_temp.f69b_n_chaves()::text, true),
       set_config('f69brb.sonda_contr', pg_temp.f69b_sonda('00000000-f69b-4000-8000-0000000000a1'), true),
       set_config('f69brb.guarda_contr', pg_temp.f69b_guarda_dispara()::text, true),
       set_config('f69brb.o_contr', pg_temp.f69b_snap_o(), true),
       set_config('f69brb.pa_contr', pg_temp.f69b_plataforma_linhas(), true),
       set_config('f69brb.contr_imp', pg_temp.f69b_impressao(), true);

-- SABOTAGEM I: o valor_anterior de UMA célula muda (o created_at da membership da conta 1) — a restauração tem de vir do par
update public.backups_migration b
   set valor_anterior = '"2020-01-02T03:04:05.678+00:00"'::jsonb
 where b.migration = '0230_contracao_plataforma_fora_de_membros.sql'
   and b.tabela = 'public.membros'
   and b.coluna = 'created_at'
   and b.chave = (select b2.valor_anterior #>> '{}'
                    from public.backups_migration b2
                   where b2.migration = '0230_contracao_plataforma_fora_de_membros.sql'
                     and b2.tabela = 'public.membros' and b2.coluna = 'id'
                     and b2.valor_anterior #>> '{}' in
                         (select b3.chave from public.backups_migration b3
                           where b3.migration = '0230_contracao_plataforma_fora_de_membros.sql' and b3.tabela = 'public.membros'
                             and b3.coluna = 'profile_id' and b3.valor_anterior #>> '{}' = '00000000-f69b-4000-8000-0000000000a1'));
select set_config('f69brb.n_sabotados', (select count(*)::text from public.backups_migration b
                                          where b.migration = '0230_contracao_plataforma_fora_de_membros.sql'
                                            and b.coluna = 'created_at' and b.valor_anterior = '"2020-01-02T03:04:05.678+00:00"'::jsonb), true);

-- ---------------------------------------------------------------------------------------------------------------------
-- A PARTE 1 do rollback
-- ---------------------------------------------------------------------------------------------------------------------
\ir ../rollback/F69B-1-desfaz-contracao.sql
select set_config('f69brb.n_m_d1', pg_temp.f69b_n_m()::text, true),
       set_config('f69brb.n_v_d1', pg_temp.f69b_n_v()::text, true),
       set_config('f69brb.n_pares_d1', pg_temp.f69b_n_pares()::text, true),
       set_config('f69brb.m_d1_sem_ca', pg_temp.f69b_snap_m(true), true),
       set_config('f69brb.m_d1', pg_temp.f69b_snap_m(false), true),
       set_config('f69brb.v_d1', pg_temp.f69b_snap_v(), true),
       set_config('f69brb.o_d1', pg_temp.f69b_snap_o(), true),
       set_config('f69brb.ca_sabotado', (select (m.created_at = '2020-01-02 03:04:05.678+00'::timestamptz)::text from public.membros m
                                          where m.profile_id = '00000000-f69b-4000-8000-0000000000a1'), true),
       set_config('f69brb.ca_a2_d1', (select m.created_at::text from public.membros m
                                       where m.profile_id = '00000000-f69b-4000-8000-0000000000a2'), true),
       set_config('f69brb.sonda_d1', pg_temp.f69b_sonda('00000000-f69b-4000-8000-0000000000a1'), true),
       set_config('f69brb.guarda_d1', pg_temp.f69b_guarda_dispara()::text, true),
       set_config('f69brb.n_obj_d1', pg_temp.f69b_objetos()::text, true),
       set_config('f69brb.imp_d1', pg_temp.f69b_impressao(), true),
       set_config('f69brb.pa_d1', pg_temp.f69b_plataforma_linhas(), true);

-- de novo (idempotente)
\ir ../rollback/F69B-1-desfaz-contracao.sql
select set_config('f69brb.imp_d1b', pg_temp.f69b_impressao(), true),
       set_config('f69brb.m_d1b', pg_temp.f69b_snap_m(false), true),
       set_config('f69brb.v_d1b', pg_temp.f69b_snap_v(), true),
       set_config('f69brb.n_pares_d1b', pg_temp.f69b_n_pares()::text, true);

-- ---------------------------------------------------------------------------------------------------------------------
-- A PARTE 2 do rollback
-- ---------------------------------------------------------------------------------------------------------------------
\ir ../rollback/F69B-2-desfaz-expansao.sql
select set_config('f69brb.imp_d2', pg_temp.f69b_impressao(), true),
       set_config('f69brb.n_obj_d2', pg_temp.f69b_objetos()::text, true),
       set_config('f69brb.sonda_d2', pg_temp.f69b_sonda('00000000-f69b-4000-8000-0000000000a1'), true),
       set_config('f69brb.default_d2', (select count(*)::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                                         and p.proname = 'existe_outro_admin_ativo' and p.pronargdefaults = 1), true),
       set_config('f69brb.guarda_d2', pg_temp.f69b_guarda_dispara()::text, true);

-- a conta de plataforma SEM membership (o que a parte 2 recusa): o comportamento de antes e o predicado da guarda
do $orfa$
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values ('00000000-f69b-4000-8000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'f69b.rb.orfa@wap.ind.br', '', now(), now(), now());
  insert into public.plataforma_admins (profile_id) values ('00000000-f69b-4000-8000-0000000000c1');
end
$orfa$;
select set_config('f69brb.sonda_orfa', pg_temp.f69b_sonda('00000000-f69b-4000-8000-0000000000c1'), true),
       set_config('f69brb.guarda_orfa', pg_temp.f69b_guarda_dispara()::text, true);
delete from public.plataforma_admins where profile_id = '00000000-f69b-4000-8000-0000000000c1';

-- de novo (idempotente)
\ir ../rollback/F69B-2-desfaz-expansao.sql
select set_config('f69brb.imp_d2b', pg_temp.f69b_impressao(), true);

-- a RÉGUA do "antes da 0224": o F69-desfaz tira as oito funções da F69 e a reaplicação 0218–0223 as recria pelas MIGRATIONS
-- (perfis_de_colegas e vincular_conta vêm de lá, não do rollback). Cada F69-desfaz vem depois das duas partes da F69B.
\ir ../rollback/F69B-1-desfaz-contracao.sql
\ir ../rollback/F69B-2-desfaz-expansao.sql
\ir ../rollback/F69-desfaz.sql
\ir ../migrations/0218_empresa_dominios.sql
\ir ../migrations/0219_contas_por_empresa.sql
\ir ../migrations/0220_vinculo_por_convite.sql
\ir ../migrations/0221_leitura_de_perfis_por_colega.sql
\ir ../migrations/0222_handle_new_user_le_dominios.sql
\ir ../migrations/0223_contracao_handle_new_user.sql
select set_config('f69brb.pre_0224', pg_temp.f69b_impressao(), true);

-- O CICLO: a F69B reaplicada por cima (os pares foram consumidos: senão a chave repetida daria 23505) e desfeita de novo
\ir ../migrations/0224_plataforma_sem_membership.sql
\ir ../migrations/0225_piso_e_conjuntos_da_plataforma.sql
\ir ../migrations/0226_perfis_da_plataforma_legiveis.sql
\ir ../migrations/0227_ultimo_admin_sem_a_plataforma.sql
\ir ../migrations/0228_cargo_dev_da_plataforma.sql
\ir ../migrations/0229_observabilidade_sem_legada.sql
\ir ../migrations/0230_contracao_plataforma_fora_de_membros.sql
select set_config('f69brb.imp_ciclo', pg_temp.f69b_impressao(), true),
       set_config('f69brb.n_obj_ciclo', pg_temp.f69b_objetos()::text, true),
       set_config('f69brb.n_chaves_ciclo', pg_temp.f69b_n_chaves()::text, true),
       set_config('f69brb.n_m_ciclo', pg_temp.f69b_n_m()::text, true);

\ir ../rollback/F69B-1-desfaz-contracao.sql
\ir ../rollback/F69B-2-desfaz-expansao.sql
select set_config('f69brb.imp_ciclo_d', pg_temp.f69b_impressao(), true),
       set_config('f69brb.m_ciclo_d', pg_temp.f69b_snap_m(false), true),
       set_config('f69brb.v_ciclo_d', pg_temp.f69b_snap_v(), true),
       set_config('f69brb.o_ciclo_d', pg_temp.f69b_snap_o(), true),
       set_config('f69brb.n_pares_ciclo_d', pg_temp.f69b_n_pares()::text, true),
       set_config('f69brb.pa_fim', pg_temp.f69b_plataforma_linhas(), true),
       set_config('f69brb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- O ENCADEAMENTO: F70 → F69B-1 → F69B-2 → F69-desfaz devolve a impressão de antes da 0218 (a F68B sai e volta 0213–0217: a régua).
-- F70 (07/12/2026): a F70 é a mais nova da cadeia e sai primeiro; o ciclo acima (F69B reaplicada por cima) segue com a F70 aplicada.
-- v1.80.1 (08/12/2026): a 0235 e a 0236 por cima de tudo — o desfaz delas sai PRIMEIRO (a view da mesa volta ao corpo da 0191).
-- F70B (08/12/2026): a F70B por cima de tudo — o desfaz dela sai PRIMEIRO (a sigla, a marca da porta e as views de colaboradores por empresa).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
\ir ../rollback/v1.80.1-desfaz.sql
\ir ../rollback/F70-desfaz.sql
\ir ../rollback/F69B-1-desfaz-contracao.sql
\ir ../rollback/F69B-2-desfaz-expansao.sql
\ir ../rollback/F69-desfaz.sql
select set_config('f69brb.encadeado', pg_temp.f69b_impressao(), true);
\ir ../rollback/F68B-desfaz.sql
\ir ../migrations/0213_porta_leituras_ativos.sql
\ir ../migrations/0214_porta_leituras_movimentacoes.sql
\ir ../migrations/0215_porta_leituras_itens.sql
\ir ../migrations/0216_porta_publica_leituras.sql
\ir ../migrations/0217_contracao_tentativas_senha.sql
select set_config('f69brb.ate_0217', pg_temp.f69b_impressao(), true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_cols_m int := current_setting('f69brb.cols_m')::int;
  v_cols_v int := current_setting('f69brb.cols_v')::int;
begin
  raise notice '(medição) o catálogo de antes da 0224 (a régua de rb8): %', current_setting('f69brb.pre_0224');

  if pg_temp.assert_zero_de('rb0 antes do rollback, os seis objetos da F69B existem (gatilho, função do gatilho, CHECK, guarda de membros pela plataforma, a trava sem DEFAULT, e_plataforma sem membership)',
       (current_setting('f69brb.n_cadeia')::int <> 6)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb1 o plantio (estado de expansão) é 2 memberships dev da plataforma, 6 vínculos e a sonda da plataforma true/dev',
       (current_setting('f69brb.n_m_antes')::int <> 2)::int + (current_setting('f69brb.n_v_antes')::int <> 6)::int
       + (current_setting('f69brb.sonda_exp') <> 'true|dev')::int, 3) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb2 a contração com dado: 8 chaves e 2×colunas(membros) + 6×colunas(operador_filiais) pares em backups_migration, a plataforma sem membership nem vínculo, e e_plataforma()/papel_atual() seguem true/dev' ||
       case when current_setting('f69brb.n_pares')::int <> 2 * v_cols_m + 6 * v_cols_v
            then ' — pares ' || current_setting('f69brb.n_pares') || ', esperado ' || (2 * v_cols_m + 6 * v_cols_v) else '' end,
       (current_setting('f69brb.n_chaves')::int <> 8)::int
       + (current_setting('f69brb.n_pares')::int <> 2 * v_cols_m + 6 * v_cols_v)::int
       + (current_setting('f69brb.n_m_contr')::int <> 0)::int + (current_setting('f69brb.n_v_contr')::int <> 0)::int
       + (current_setting('f69brb.sonda_contr') <> 'true|dev')::int
       + (current_setting('f69brb.guarda_contr') <> 'true')::int, 6) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb3 a contração não toca o operador comum (md5 da membership e dos vínculos)',
       (current_setting('f69brb.o_contr') <> current_setting('f69brb.o_antes'))::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb4 SABOTAGEM I — a linha restaurada tem o valor_anterior ALTERADO do backup (created_at), o resto da linha é o plantado e a outra conta volta com o created_at de antes',
       (current_setting('f69brb.n_sabotados')::int <> 1)::int
       + (current_setting('f69brb.n_m_d1')::int <> 2)::int
       + (current_setting('f69brb.ca_sabotado') <> 'true')::int
       + (current_setting('f69brb.m_d1_sem_ca') <> current_setting('f69brb.m_antes_sem_ca'))::int
       + (current_setting('f69brb.ca_a2_d1') <> current_setting('f69brb.ca_a2'))::int
       + (current_setting('f69brb.m_d1') = current_setting('f69brb.m_antes'))::int, 6) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb5 os 6 vínculos voltam iguais, o operador segue intacto, os pares foram CONSUMIDOS e a sonda/guarda são as de antes',
       (current_setting('f69brb.n_v_d1')::int <> 6)::int
       + (current_setting('f69brb.v_d1') <> current_setting('f69brb.v_antes'))::int
       + (current_setting('f69brb.o_d1') <> current_setting('f69brb.o_antes'))::int
       + (current_setting('f69brb.n_pares_d1')::int <> 0)::int
       + (current_setting('f69brb.sonda_d1') <> 'true|dev')::int
       + (current_setting('f69brb.guarda_d1') <> 'false')::int, 6) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb6 depois do F69B-1 o catálogo é o do estado de expansão (a impressão do F69B-1 sem dado), CHECK, gatilho e função do gatilho saíram (sobram só os 2 objetos da expansão) e a guarda de membros é a da 0153' ||
       case when current_setting('f69brb.imp_d1') <> current_setting('f69brb.exp_sem_dado')
            then ' — depois: ' || current_setting('f69brb.imp_d1') || ' · expansão: ' || current_setting('f69brb.exp_sem_dado') else '' end,
       (current_setting('f69brb.imp_d1') <> current_setting('f69brb.exp_sem_dado'))::int
       + (current_setting('f69brb.n_obj_d1')::int <> 2)::int, 2) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb7 rodar o F69B-1 de novo é igual a rodar uma vez (catálogo, linhas e pares)',
       (current_setting('f69brb.imp_d1b') <> current_setting('f69brb.imp_d1'))::int
       + (current_setting('f69brb.m_d1b') <> current_setting('f69brb.m_d1'))::int
       + (current_setting('f69brb.v_d1b') <> current_setting('f69brb.v_d1'))::int
       + (current_setting('f69brb.n_pares_d1b')::int <> 0)::int, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb8 depois do F69B-2 o catálogo é o de antes da 0224, reconstruído no próprio banco (F69-desfaz + reaplicação da 0218–0223), e nenhum objeto da F69B sobrou' ||
       case when current_setting('f69brb.imp_d2') <> current_setting('f69brb.pre_0224')
            then ' — depois: ' || current_setting('f69brb.imp_d2') || ' · antes da 0224: ' || current_setting('f69brb.pre_0224') else '' end,
       (current_setting('f69brb.imp_d2') <> current_setting('f69brb.pre_0224'))::int
       + (current_setting('f69brb.n_obj_d2')::int <> 0)::int, 2) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb9 rodar o F69B-2 de novo é igual a rodar uma vez (idempotente)',
       (current_setting('f69brb.imp_d2b') <> current_setting('f69brb.imp_d2'))::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb10 o comportamento de antes: com a membership e_plataforma()/papel_atual() dão true/dev; sem membership, false/nulo (o predicado da guarda dispara só aí); existe_outro_admin_ativo volta com o DEFAULT',
       (current_setting('f69brb.sonda_d2') <> 'true|dev')::int
       + (current_setting('f69brb.sonda_orfa') <> 'false|∅')::int
       + (current_setting('f69brb.guarda_d2') <> 'false')::int
       + (current_setting('f69brb.guarda_orfa') <> 'true')::int
       + (current_setting('f69brb.default_d2')::int <> 1)::int, 5) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb11 o ciclo aplicar → desfazer → reaplicar (0224–0230) passa porque os pares foram consumidos, devolve o catálogo da cadeia inteira e grava as 8 chaves de novo' ||
       case when current_setting('f69brb.imp_ciclo') <> current_setting('f69brb.cadeia')
            then ' — reaplicado: ' || current_setting('f69brb.imp_ciclo') || ' · cadeia: ' || current_setting('f69brb.cadeia') else '' end,
       (current_setting('f69brb.imp_ciclo') <> current_setting('f69brb.cadeia'))::int
       + (current_setting('f69brb.n_obj_ciclo')::int <> 6)::int
       + (current_setting('f69brb.n_chaves_ciclo')::int <> 8)::int
       + (current_setting('f69brb.n_m_ciclo')::int <> 0)::int, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb12 desfazer de novo devolve as linhas (do segundo backup), consome os pares e o catálogo de antes da 0224',
       (current_setting('f69brb.imp_ciclo_d') <> current_setting('f69brb.pre_0224'))::int
       + (current_setting('f69brb.m_ciclo_d') <> current_setting('f69brb.m_d1'))::int
       + (current_setting('f69brb.v_ciclo_d') <> current_setting('f69brb.v_antes'))::int
       + (current_setting('f69brb.o_ciclo_d') <> current_setting('f69brb.o_antes'))::int
       + (current_setting('f69brb.n_pares_ciclo_d')::int <> 0)::int, 5) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb13 plataforma_admins (as duas contas) e o ledger não mudam em passo nenhum do rollback',
       (current_setting('f69brb.pa_contr') <> current_setting('f69brb.pa_antes'))::int
       + (current_setting('f69brb.pa_d1') <> current_setting('f69brb.pa_antes'))::int
       + (current_setting('f69brb.pa_fim') <> current_setting('f69brb.pa_antes'))::int
       + (current_setting('f69brb.ledger_depois') <> current_setting('f69brb.ledger_antes'))::int, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  if pg_temp.assert_zero_de('rb14 o encadeamento F69B-1 → F69B-2 → F69-desfaz devolve a impressão de antes da 0218 (a F68B sai e volta 0213–0217)' ||
       case when current_setting('f69brb.encadeado') <> current_setting('f69brb.ate_0217')
            then ' — encadeado: ' || current_setting('f69brb.encadeado') || ' · até a 0217: ' || current_setting('f69brb.ate_0217') else '' end,
       (current_setting('f69brb.encadeado') <> current_setting('f69brb.ate_0217'))::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f69b_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
