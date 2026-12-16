-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F70C (09/12/2026) — supabase/rollback/F70C-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F70C — as migrations 0242–0247):
--   rb0 antes: o que a F70C pôs existe (a coluna membros.encerrado_em, o CHECK membros_encerrado_inativo, as NOVE funções novas,
--       a menção a encerrado_em nos corpos das QUATRO recriadas e os verbos novos no comentário de eventos_admin.acao: 16);
--   rb1 depois do F70C-desfaz.sql nada da F70C sobrou (os 16: 0);
--   rb2 exigir_gestao_de e vincular_conta voltaram ao corpo da 0228, conta_por_email e contas_da_empresa ao da 0219, BYTE A BYTE,
--       medido pelo próprio banco: depois do desfaz o roteiro REAPLICA a 0228 (create or replace) e a 0219 (as três funções dela
--       derrubadas antes — ela usa `create function`) e o corpo, a ACL, o comentário e o resto da impressão não mudam;
--   rb3 a impressão do catálogo (funções com corpo/definer/EXECUTE/comentário; tabelas e views; colunas; restrições; índices;
--       gatilhos; policies) depois do desfaz difere da de antes SÓ no que a F70C pôs: funções, colunas e restrições mudam;
--       tabelas, views, índices, gatilhos e policies são os MESMOS;
--   rb4 rodar de novo é igual a rodar uma vez (idempotente);
--   rb5 a guarda de DADO do desfaz: com uma linha ENCERRADA (fixture fictícia, desfeita no próprio bloco) o predicado dela é
--       verdadeiro — o arquivo RECUSARIA (o \ir que recusa derrubaria o roteiro: o CI roda com ON_ERROR_STOP, como na F69B; o texto
--       da guarda é conferido no disco por src/lib/validators/rollback-f70c.test.ts); sem ela, falso;
--   rb5b a outra metade da guarda (PLAN-F70C §4): com um domínio FORA DO SEED da WAP em empresa_dominios (fixture fictícia
--       @rb.alfa.example, desfeita no próprio bloco) o predicado é verdadeiro; o seed sozinho, falso;
--   rb6 reaplicar 0242–0247 devolve a impressão de antes, byte a byte (o ciclo), com os 16 objetos;
--   rb7 o rollback não toca dado: membros (menos a coluna encerrado_em), empresa_dominios, profiles e a trilha não mudam em nenhum
--       passo, e o ledger não é reescrito.
--
-- ⚠ A ordem real em produção está no cabeçalho do F70C-desfaz.sql: o revert do app e o deploy ANTES, o arquivo inteiro depois.
-- Tudo dentro de begin; … rollback;. Dado: só a fixture do rb5, desfeita no próprio bloco.
-- =====================================================================================================================

begin;

-- F71 (09/12/2026): este roteiro mede o seu universo SEM a F71 (a 0248, versoes_visiveis_desde): o F71-desfaz.sql roda
-- ANTES de qualquer medida (ele é idempotente; o ensaio dele é tests/f71_rollback.sql).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql

create function pg_temp.f70c_impressao() returns text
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
           '|' || md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')) || '|' || md5(coalesce(col_description(c.oid, a.attnum), '')) as x
      from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v')),
  visoes as (
    select c.relname || '|' || coalesce(array_to_string(c.reloptions, ','), '') || '|' || coalesce(c.relacl::text, '') as x
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'),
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
      union all select 'visoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from visoes
      union all select 'restricoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from restricoes
      union all select 'indices:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from indices
      union all select 'gatilhos:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from gatilhos
      union all select 'policies:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from policies
    ) partes
$f$;

-- o que a F70C pôs (16; 0 = o estado de antes da 0242)
create function pg_temp.f70c_objetos() returns int
language sql as $f$
  select (select count(*) from pg_attribute a
           where a.attrelid = 'public.membros'::regclass and a.attname = 'encerrado_em' and not a.attisdropped)::int
       + (select count(*) from pg_constraint k
           where k.conname = 'membros_encerrado_inativo' and k.conrelid = 'public.membros'::regclass)::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('dominios_da_empresa', 'acrescentar_dominio_da_empresa', 'retirar_dominio_da_empresa',
                               'tirar_da_empresa', 'login_bloqueio_desejado', 'login_bloqueado_desejado',
                               'dev_checagem_login_divergente', 'contas_da_plataforma', 'ids_do_suporte_do_sistema'))::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('exigir_gestao_de', 'vincular_conta', 'conta_por_email', 'contas_da_empresa')
             and position('encerrado_em' in p.prosrc) > 0)::int
       + (select count(*) from pg_attribute a
           where a.attrelid = 'public.eventos_admin'::regclass and a.attname = 'acao'
             and position('dominio_acrescentado' in coalesce(col_description(a.attrelid, a.attnum), '')) > 0)::int
$f$;

-- as quatro recriadas: corpo, ACL, comentário, definer, volatilidade, search_path e retorno
create function pg_temp.f70c_pecas() returns text
language sql as $f$
  select string_agg(p.proname || ':' || md5(p.prosrc) || '|' || coalesce(p.proacl::text, '') || '|'
                    || md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) || '|' || p.prosecdef::text || '|'
                    || p.provolatile::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|'
                    || pg_get_function_result(p.oid), E'\n' order by p.proname)
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('exigir_gestao_de', 'vincular_conta', 'conta_por_email', 'contas_da_empresa')
$f$;

-- uma parte da impressão (funcoes, tabelas, colunas, visoes, restricoes, indices, gatilhos, policies)
create function pg_temp.f70c_parte(p_imp text, p_nome text) returns text
language sql as $f$
  select split_part(split_part(p_imp, p_nome || ':', 2), ' | ', 1)
$f$;

-- as linhas: o rollback não toca dado (membros sem a coluna que ele tira)
create function pg_temp.f70c_linhas() returns text
language sql as $f$
  select md5(coalesce((select string_agg(md5((to_jsonb(m) - 'encerrado_em'::text)::text), '' order by m.id) from public.membros m), '') || '#' ||
             coalesce((select string_agg(md5(d::text), '' order by d.empresa_id, d.dominio) from public.empresa_dominios d), '') || '#' ||
             coalesce((select string_agg(md5(p::text), '' order by p.id) from public.profiles p), '') || '#' ||
             (select count(*) from public.eventos_admin)::text || '#' ||
             (select count(*) from public.plataforma_admins)::text)
$f$;

-- o predicado da guarda de DADO do desfaz (o mesmo texto do arquivo)
-- o espelho da guarda do F70C-desfaz.sql: vínculo encerrado OU domínio fora do seed da WAP (0218)
create function pg_temp.f70c_guarda() returns boolean
language sql as $f$
  select exists (select 1 from public.membros m where m.encerrado_em is not null)
      or exists (select 1 from public.empresa_dominios d
                  where not (d.empresa_id = public.empresa_legada()
                             and d.dominio in ('@wap.ind.br', '@stefanini.com', '@latam.stefanini.com')))
$f$;

-- o ANTES (a cadeia inteira, com a F70C)
select set_config('f70crb.antes', pg_temp.f70c_impressao(), true),
       set_config('f70crb.n_antes', pg_temp.f70c_objetos()::text, true),
       set_config('f70crb.pecas_antes', pg_temp.f70c_pecas(), true),
       set_config('f70crb.linhas_antes', pg_temp.f70c_linhas(), true),
       set_config('f70crb.guarda_sem', pg_temp.f70c_guarda()::text, true),
       set_config('f70crb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- a guarda com uma linha ENCERRADA (fixture fictícia, desfeita no próprio bloco pelo raise capturado)
do $$
declare
  k_conta constant uuid := '00000000-f70c-4000-8000-0000000003a1';
  v_det   text;
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values (k_conta, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70c.rb.encerrada@wap.ind.br', '', now(), now(), now());
    perform pg_temp.plantar_cargo(k_conta, 'consulta', false, public.empresa_legada());
    perform set_config('estoque.gestao_usuarios', 'on', true);
    update public.membros m set encerrado_em = now() where m.profile_id = k_conta;
    perform set_config('estoque.gestao_usuarios', 'off', true);
    raise exception 'F70C_FIXTURE_DESFEITA' using detail = pg_temp.f70c_guarda()::text;
  exception when raise_exception then
    get stacked diagnostics v_det = pg_exception_detail;
    if sqlerrm <> 'F70C_FIXTURE_DESFEITA' then raise; end if;
    perform set_config('f70crb.guarda_com', v_det, true);
  end;
end $$;
select set_config('f70crb.linhas_pos_fixture', pg_temp.f70c_linhas(), true);

-- a guarda com um domínio FORA DO SEED (fixture fictícia, desfeita no próprio bloco pelo raise capturado)
do $$
declare
  v_det text;
begin
  begin
    insert into public.empresa_dominios (empresa_id, dominio) values (public.empresa_legada(), '@rb.alfa.example');
    raise exception 'F70C_FIXTURE_DESFEITA' using detail = pg_temp.f70c_guarda()::text;
  exception when raise_exception then
    get stacked diagnostics v_det = pg_exception_detail;
    if sqlerrm <> 'F70C_FIXTURE_DESFEITA' then raise; end if;
    perform set_config('f70crb.guarda_dominio', v_det, true);
  end;
end $$;
select set_config('f70crb.linhas_pos_fixture_dominio', pg_temp.f70c_linhas(), true);

-- o rollback
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
select set_config('f70crb.depois1', pg_temp.f70c_impressao(), true),
       set_config('f70crb.n_depois1', pg_temp.f70c_objetos()::text, true),
       set_config('f70crb.pecas_depois1', pg_temp.f70c_pecas(), true),
       set_config('f70crb.linhas_depois1', pg_temp.f70c_linhas(), true);

-- de novo (idempotente)
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
select set_config('f70crb.depois2', pg_temp.f70c_impressao(), true),
       set_config('f70crb.linhas_depois2', pg_temp.f70c_linhas(), true);

-- o oráculo do byte a byte: a 0228 reaplicada (create or replace) e a 0219 reaplicada (as três funções dela derrubadas antes)
\ir ../migrations/0228_cargo_dev_da_plataforma.sql
drop function public.conta_por_email(uuid, text);
drop function public.contas_da_empresa(uuid);
drop function public.senhas_acesso_da_empresa(uuid);
\ir ../migrations/0219_contas_por_empresa.sql
select set_config('f70crb.pecas_oraculo', pg_temp.f70c_pecas(), true),
       set_config('f70crb.oraculo', pg_temp.f70c_impressao(), true);

-- a reaplicação da F70C
\ir ../migrations/0242_membros_vinculo_encerrado.sql
\ir ../migrations/0243_gestao_recusa_encerrado.sql
\ir ../migrations/0244_dominios_por_tela.sql
\ir ../migrations/0245_tirar_e_reconvite.sql
\ir ../migrations/0246_login_desejado.sql
\ir ../migrations/0247_suporte_do_sistema.sql
select set_config('f70crb.reaplicado', pg_temp.f70c_impressao(), true),
       set_config('f70crb.n_reaplicado', pg_temp.f70c_objetos()::text, true),
       set_config('f70crb.pecas_reaplicado', pg_temp.f70c_pecas(), true),
       set_config('f70crb.linhas_reaplicado', pg_temp.f70c_linhas(), true),
       set_config('f70crb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f70crb.antes');
  v_d1     text := current_setting('f70crb.depois1');
begin
  if pg_temp.assert_zero_de('rb0 antes do rollback, o que a F70C pôs existe (a coluna encerrado_em, o CHECK, as nove funções novas, as quatro recriadas e os verbos novos da trilha)' ||
       case when current_setting('f70crb.n_antes')::int <> 16 then ' — contados ' || current_setting('f70crb.n_antes') else '' end,
       (current_setting('f70crb.n_antes')::int <> 16)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1 depois do F70C-desfaz nada da F70C sobrou (os 16 objetos)' ||
       case when current_setting('f70crb.n_depois1')::int <> 0 then ' — sobraram ' || current_setting('f70crb.n_depois1') else '' end,
       current_setting('f70crb.n_depois1')::int, 16) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 exigir_gestao_de e vincular_conta voltaram ao corpo da 0228, conta_por_email e contas_da_empresa ao da 0219, byte a byte (reaplicar as duas migrations não muda corpo, ACL, comentário nem o resto da impressão)' ||
       case when current_setting('f70crb.pecas_depois1') <> current_setting('f70crb.pecas_oraculo')
            then ' — desfaz: ' || replace(current_setting('f70crb.pecas_depois1'), E'\n', ' // ') || ' · migrations: ' || replace(current_setting('f70crb.pecas_oraculo'), E'\n', ' // ') else '' end,
       (current_setting('f70crb.pecas_depois1') <> current_setting('f70crb.pecas_oraculo'))::int
       + (current_setting('f70crb.oraculo') <> v_d1)::int
       + (current_setting('f70crb.pecas_depois1') = current_setting('f70crb.pecas_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 depois do desfaz o catálogo difere do de antes só no que a F70C pôs: funções, colunas e restrições mudam; tabelas, views, índices, gatilhos e policies são os MESMOS',
       (pg_temp.f70c_parte(v_d1, 'funcoes') = pg_temp.f70c_parte(v_ant, 'funcoes'))::int
       + (pg_temp.f70c_parte(v_d1, 'colunas') = pg_temp.f70c_parte(v_ant, 'colunas'))::int
       + (pg_temp.f70c_parte(v_d1, 'restricoes') = pg_temp.f70c_parte(v_ant, 'restricoes'))::int
       + (pg_temp.f70c_parte(v_d1, 'tabelas') <> pg_temp.f70c_parte(v_ant, 'tabelas'))::int
       + (pg_temp.f70c_parte(v_d1, 'visoes') <> pg_temp.f70c_parte(v_ant, 'visoes'))::int
       + (pg_temp.f70c_parte(v_d1, 'indices') <> pg_temp.f70c_parte(v_ant, 'indices'))::int
       + (pg_temp.f70c_parte(v_d1, 'gatilhos') <> pg_temp.f70c_parte(v_ant, 'gatilhos'))::int
       + (pg_temp.f70c_parte(v_d1, 'policies') <> pg_temp.f70c_parte(v_ant, 'policies'))::int, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 rodar o F70C-desfaz de novo é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f70crb.depois2') <> v_d1 then ' — depois: ' || current_setting('f70crb.depois2') || ' · uma vez: ' || v_d1 else '' end,
       (current_setting('f70crb.depois2') <> v_d1)::int
       + (current_setting('f70crb.linhas_depois2') <> current_setting('f70crb.linhas_depois1'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5b a guarda de dado do desfaz: com um domínio fora do seed da WAP o predicado é verdadeiro (o arquivo recusaria) — e a fixture se desfez',
       (current_setting('f70crb.guarda_dominio', true) is distinct from 'true')::int
       + (current_setting('f70crb.linhas_pos_fixture_dominio') <> current_setting('f70crb.linhas_antes'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1;
  end if;
  if pg_temp.assert_zero_de('rb5 a guarda de dado do desfaz: com uma linha encerrada o predicado é verdadeiro (o arquivo recusaria); sem ela, falso — e a fixture se desfez',
       (current_setting('f70crb.guarda_com', true) is distinct from 'true')::int
       + (current_setting('f70crb.guarda_sem') <> 'false')::int
       + (current_setting('f70crb.linhas_pos_fixture') <> current_setting('f70crb.linhas_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb6 reaplicar 0242–0247 devolve a impressão de antes, byte a byte (o ciclo), com os 16 objetos' ||
       case when current_setting('f70crb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f70crb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f70crb.reaplicado') <> v_ant)::int
       + (current_setting('f70crb.n_reaplicado')::int <> 16)::int
       + (current_setting('f70crb.pecas_reaplicado') <> current_setting('f70crb.pecas_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb7 o rollback não toca dado (membros menos a coluna encerrado_em, empresa_dominios, profiles, a trilha, plataforma_admins) e o ledger não é reescrito, em nenhum passo',
       (current_setting('f70crb.linhas_depois1') <> current_setting('f70crb.linhas_antes'))::int
       + (current_setting('f70crb.linhas_reaplicado') <> current_setting('f70crb.linhas_antes'))::int
       + (current_setting('f70crb.ledger_depois') <> current_setting('f70crb.ledger_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f70c_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
