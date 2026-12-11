-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F72 (10/12/2026) — supabase/rollback/F72-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F72 — as migrations 0249–0253, a revogação do piso de leitura):
--   rb0 antes: as 19 policies de SELECT existem e estão na forma do recorte (o qual normalizado EXATO, sem o piso), com o mesmo
--       nome, SELECT, {authenticated}, permissive e with_check nulo; nenhuma das 19 cita papel_atual;
--   rb1 depois do F72-desfaz.sql as 19 estão na forma do piso (o qual normalizado EXATO `papel_atual() is not null AND recorte`),
--       mesmo nome, SELECT, {authenticated}, permissive, with_check nulo; e a impressão do catálogo (funções com md5 de prosrc,
--       tabelas, colunas, restrições, índices, gatilhos, e as policies FORA das 19 com qual e with_check) é IDÊNTICA à de antes;
--       só a parte "alvo" (as 19) muda;
--   rb2 rodar o F72-desfaz de novo não muda nada (idempotente): a impressão inteira e as linhas;
--   rb3 reaplicar 0249–0253 devolve a impressão inteira ao estado final, byte a byte (o ciclo), e as 19 ao recorte (rb0);
--   rb4 de um estado INTERMEDIÁRIO (desfaz; reaplica só 0249 e 0250: 8 no recorte e 11 com o piso), o MESMO F72-desfaz devolve
--       as 19 ao piso, com a mesma impressão do rb1;
--   rb5 o rollback não toca dado: nenhuma transação encerrada pelo arquivo (o txid não muda — nada de begin/commit), a contagem
--       de linhas das 19 tabelas, empresas, membros, profiles, a trilha e plataforma_admins não muda em nenhum passo, e o
--       ledger não é reescrito.
--
-- ⚠ A ordem real em produção está no cabeçalho do F72-desfaz.sql. Tudo dentro de begin; … rollback;. Nenhuma fixture: as
-- migrations 0249–0253 só trocam a expressão de policies; as contagens de linha são medidas como o dono, sem escrever nada.
-- =====================================================================================================================

begin;
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql

-- as 19 policies de leitura que a F72 troca (tabela, nome)
create function pg_temp.f72_alvo() returns table (tabela text, politica text)
language sql as $f$
  select * from (values
    ('import_prefixos_patrimonio', 'leitura operador'), ('import_termos_categoria', 'leitura operador'),
    ('import_termos_estado', 'leitura operador'), ('unidades_apelidos', 'leitura operador'),
    ('tipos_item', 'leitura operador'), ('motivos', 'leitura operador'),
    ('kits_modelos', 'leitura operador'), ('filiais', 'leitura operador'),
    ('membros', 'leitura operador'), ('operador_filiais', 'leitura operador'),
    ('relatorios_gerados', 'leitura operador'),
    ('colaboradores', 'leitura operador'), ('itens', 'leitura operador'),
    ('termos_gerados', 'leitura operador'), ('anotacoes', 'leitura operador'),
    ('ativos', 'leitura operador'), ('movimentacoes', 'leitura operador'),
    ('pendencias_item', 'pendencias_item leitura operador'), ('lancamentos_item', 'leitura operador')
  ) as v (tabela, politica)
$f$;

-- o qual normalizado do recorte (a forma de depois da F72) e do piso (a forma de antes da 0249)
create function pg_temp.f72_recorte() returns text
language sql as $f$ select $q$(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))$q$ $f$;

create function pg_temp.f72_piso() returns text
language sql as $f$
  select $q$((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro))))$q$
$f$;

-- quantas das 19 existem (por tabela + nome)
create function pg_temp.f72_n_existem() returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72_alvo())
$f$;

-- quantas das 19 estão na forma EXATA: SELECT, {authenticated}, permissive, with_check nulo e o qual dado
create function pg_temp.f72_n_forma(p_qual text) returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72_alvo())
     and pol.cmd = 'SELECT' and pol.roles = '{authenticated}'::name[] and pol.permissive = 'PERMISSIVE'
     and pol.with_check is null and pol.qual = p_qual
$f$;

-- quantas das 19 citam papel_atual (no qual ou no with_check)
create function pg_temp.f72_n_papel() returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72_alvo())
     and (coalesce(pol.qual, '') ~* 'papel_atual' or coalesce(pol.with_check, '') ~* 'papel_atual')
$f$;

create function pg_temp.f72_impressao() returns text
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
  -- as policies FORA das 19, com qual e with_check (o que a F72 não pode tocar)
  fora as (
    select pol.schemaname || '.' || pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' || pol.permissive || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname in ('public', 'storage')
       and not (pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72_alvo()))),
  -- as 19: a única parte que a F72 muda
  alvo as (
    select pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' || pol.permissive || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72_alvo()))
  select string_agg(parte, ' | ' order by parte collate "C")
    from (
      select 'funcoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) as parte from funcoes
      union all select 'tabelas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from tabelas
      union all select 'colunas:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from colunas
      union all select 'visoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from visoes
      union all select 'restricoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from restricoes
      union all select 'indices:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from indices
      union all select 'gatilhos:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from gatilhos
      union all select 'fora:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from fora
      union all select 'alvo:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from alvo
    ) partes
$f$;

-- uma parte da impressão (funcoes, tabelas, colunas, visoes, restricoes, indices, gatilhos, fora, alvo)
create function pg_temp.f72_parte(p_imp text, p_nome text) returns text
language sql as $f$
  select split_part(split_part(p_imp, p_nome || ':', 2), ' | ', 1)
$f$;

-- as linhas: o rollback não toca dado — a contagem de cada uma das 19 tabelas (como o dono) e o resumo das tabelas de base
create function pg_temp.f72_linhas() returns text
language plpgsql as $f$
declare
  r record;
  v_n bigint;
  v_acc text := '';
begin
  for r in select distinct tabela from pg_temp.f72_alvo() order by tabela loop
    execute format('select count(*) from public.%I', r.tabela) into v_n;
    v_acc := v_acc || r.tabela || '=' || v_n::text || ';';
  end loop;
  return md5(v_acc || '#' ||
             coalesce((select string_agg(md5(e::text), '' order by e.id) from public.empresas e), '') || '#' ||
             coalesce((select string_agg(md5(m::text), '' order by m.id) from public.membros m), '') || '#' ||
             coalesce((select string_agg(md5(p::text), '' order by p.id) from public.profiles p), '') || '#' ||
             (select count(*) from public.eventos_admin)::text || '#' ||
             (select count(*) from public.plataforma_admins)::text);
end $f$;

-- o ANTES (a cadeia inteira, com a F72)
select set_config('f72rb.antes', pg_temp.f72_impressao(), true),
       set_config('f72rb.n_existem_antes', pg_temp.f72_n_existem()::text, true),
       set_config('f72rb.n_recorte_antes', pg_temp.f72_n_forma(pg_temp.f72_recorte())::text, true),
       set_config('f72rb.n_papel_antes', pg_temp.f72_n_papel()::text, true),
       set_config('f72rb.linhas_antes', pg_temp.f72_linhas(), true),
       set_config('f72rb.tx_antes', txid_current()::text, true),
       set_config('f72rb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
select set_config('f72rb.depois1', pg_temp.f72_impressao(), true),
       set_config('f72rb.n_existem_depois1', pg_temp.f72_n_existem()::text, true),
       set_config('f72rb.n_piso_depois1', pg_temp.f72_n_forma(pg_temp.f72_piso())::text, true),
       set_config('f72rb.n_recorte_depois1', pg_temp.f72_n_forma(pg_temp.f72_recorte())::text, true),
       set_config('f72rb.linhas_depois1', pg_temp.f72_linhas(), true),
       set_config('f72rb.tx_depois1', txid_current()::text, true);

-- de novo (idempotente)
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
select set_config('f72rb.depois2', pg_temp.f72_impressao(), true),
       set_config('f72rb.linhas_depois2', pg_temp.f72_linhas(), true),
       set_config('f72rb.tx_depois2', txid_current()::text, true);

-- a reaplicação da F72
\ir ../migrations/0249_piso_revogado_vocabulario_do_import.sql
\ir ../migrations/0250_piso_revogado_vocabulario_do_cadastro.sql
\ir ../migrations/0251_piso_revogado_registros_e_vinculos.sql
\ir ../migrations/0252_piso_revogado_cadastros_do_acervo.sql
\ir ../migrations/0253_piso_revogado_movimento_do_acervo.sql
select set_config('f72rb.reaplicado', pg_temp.f72_impressao(), true),
       set_config('f72rb.n_existem_reaplicado', pg_temp.f72_n_existem()::text, true),
       set_config('f72rb.n_recorte_reaplicado', pg_temp.f72_n_forma(pg_temp.f72_recorte())::text, true),
       set_config('f72rb.n_papel_reaplicado', pg_temp.f72_n_papel()::text, true),
       set_config('f72rb.linhas_reaplicado', pg_temp.f72_linhas(), true),
       set_config('f72rb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o estado INTERMEDIÁRIO: do piso (desfaz), só a 0249 e a 0250 reaplicadas (8 no recorte, 11 com o piso)
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../migrations/0249_piso_revogado_vocabulario_do_import.sql
\ir ../migrations/0250_piso_revogado_vocabulario_do_cadastro.sql
select set_config('f72rb.n_recorte_meio', pg_temp.f72_n_forma(pg_temp.f72_recorte())::text, true),
       set_config('f72rb.n_piso_meio', pg_temp.f72_n_forma(pg_temp.f72_piso())::text, true),
       set_config('f72rb.imp_meio', pg_temp.f72_impressao(), true);

-- do meio, o MESMO desfaz
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
select set_config('f72rb.depois_meio', pg_temp.f72_impressao(), true),
       set_config('f72rb.n_existem_depois_meio', pg_temp.f72_n_existem()::text, true),
       set_config('f72rb.n_piso_depois_meio', pg_temp.f72_n_forma(pg_temp.f72_piso())::text, true),
       set_config('f72rb.n_recorte_depois_meio', pg_temp.f72_n_forma(pg_temp.f72_recorte())::text, true),
       set_config('f72rb.linhas_depois_meio', pg_temp.f72_linhas(), true),
       set_config('f72rb.tx_depois_meio', txid_current()::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f72rb.antes');
  v_d1     text := current_setting('f72rb.depois1');
  v_n_partes_ruins int;
begin
  -- rb0
  if pg_temp.assert_zero_de('rb0 antes do rollback as 19 policies de leitura existem e estão na forma do recorte (qual exato, mesmo nome, SELECT, {authenticated}, permissive, with_check nulo) e nenhuma cita papel_atual' ||
       case when current_setting('f72rb.n_existem_antes')::int <> 19 or current_setting('f72rb.n_recorte_antes')::int <> 19 or current_setting('f72rb.n_papel_antes')::int <> 0
            then ' — existem ' || current_setting('f72rb.n_existem_antes') || ', no recorte ' || current_setting('f72rb.n_recorte_antes') || ', citam o papel ' || current_setting('f72rb.n_papel_antes') else '' end,
       (19 - current_setting('f72rb.n_existem_antes')::int) + (19 - current_setting('f72rb.n_recorte_antes')::int) + current_setting('f72rb.n_papel_antes')::int, 57) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb1: as 19 voltam ao piso; o resto do catálogo é IDÊNTICO (só a parte "alvo" muda)
  v_n_partes_ruins := (pg_temp.f72_parte(v_d1, 'funcoes') <> pg_temp.f72_parte(v_ant, 'funcoes'))::int
       + (pg_temp.f72_parte(v_d1, 'tabelas') <> pg_temp.f72_parte(v_ant, 'tabelas'))::int
       + (pg_temp.f72_parte(v_d1, 'colunas') <> pg_temp.f72_parte(v_ant, 'colunas'))::int
       + (pg_temp.f72_parte(v_d1, 'visoes') <> pg_temp.f72_parte(v_ant, 'visoes'))::int
       + (pg_temp.f72_parte(v_d1, 'restricoes') <> pg_temp.f72_parte(v_ant, 'restricoes'))::int
       + (pg_temp.f72_parte(v_d1, 'indices') <> pg_temp.f72_parte(v_ant, 'indices'))::int
       + (pg_temp.f72_parte(v_d1, 'gatilhos') <> pg_temp.f72_parte(v_ant, 'gatilhos'))::int
       + (pg_temp.f72_parte(v_d1, 'fora') <> pg_temp.f72_parte(v_ant, 'fora'))::int;
  if pg_temp.assert_zero_de('rb1 depois do F72-desfaz as 19 estão na forma do piso (qual exato, mesmo nome, SELECT, {authenticated}, permissive, with_check nulo) e o resto do catálogo é o MESMO (funções, tabelas, colunas, views, restrições, índices, gatilhos, as policies de fora)' ||
       case when current_setting('f72rb.n_existem_depois1')::int <> 19 or current_setting('f72rb.n_piso_depois1')::int <> 19 or current_setting('f72rb.n_recorte_depois1')::int <> 0 or v_n_partes_ruins <> 0
            then ' — existem ' || current_setting('f72rb.n_existem_depois1') || ', com o piso ' || current_setting('f72rb.n_piso_depois1') || ', ainda no recorte ' || current_setting('f72rb.n_recorte_depois1') || ', partes diferentes ' || v_n_partes_ruins else '' end,
       (19 - current_setting('f72rb.n_existem_depois1')::int) + (19 - current_setting('f72rb.n_piso_depois1')::int)
       + current_setting('f72rb.n_recorte_depois1')::int + v_n_partes_ruins
       + (pg_temp.f72_parte(v_d1, 'alvo') = pg_temp.f72_parte(v_ant, 'alvo'))::int, 47) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb2
  if pg_temp.assert_zero_de('rb2 rodar o F72-desfaz de novo é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f72rb.depois2') <> v_d1 then ' — depois: ' || current_setting('f72rb.depois2') || ' · uma vez: ' || v_d1 else '' end,
       (current_setting('f72rb.depois2') <> v_d1)::int
       + (current_setting('f72rb.linhas_depois2') <> current_setting('f72rb.linhas_depois1'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb3
  if pg_temp.assert_zero_de('rb3 reaplicar 0249–0253 devolve a impressão inteira ao estado final, byte a byte (o ciclo), com as 19 no recorte e nenhuma citando papel_atual' ||
       case when current_setting('f72rb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f72rb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f72rb.reaplicado') <> v_ant)::int
       + (19 - current_setting('f72rb.n_existem_reaplicado')::int)
       + (19 - current_setting('f72rb.n_recorte_reaplicado')::int)
       + current_setting('f72rb.n_papel_reaplicado')::int, 58) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb4
  if pg_temp.assert_zero_de('rb4 de um estado intermediário (0249 e 0250 reaplicadas: 8 no recorte, 11 com o piso) o mesmo F72-desfaz devolve as 19 ao piso, com a mesma impressão do rb1' ||
       case when current_setting('f72rb.n_recorte_meio')::int <> 8 or current_setting('f72rb.n_piso_meio')::int <> 11 or current_setting('f72rb.depois_meio') <> v_d1
            then ' — no meio: recorte ' || current_setting('f72rb.n_recorte_meio') || ', piso ' || current_setting('f72rb.n_piso_meio')
                 || ' · depois do desfaz: com o piso ' || current_setting('f72rb.n_piso_depois_meio') || ', no recorte ' || current_setting('f72rb.n_recorte_depois_meio') else '' end,
       (current_setting('f72rb.n_recorte_meio')::int <> 8)::int
       + (current_setting('f72rb.n_piso_meio')::int <> 11)::int
       + (current_setting('f72rb.imp_meio') = v_d1)::int
       + (19 - current_setting('f72rb.n_existem_depois_meio')::int)
       + (19 - current_setting('f72rb.n_piso_depois_meio')::int)
       + current_setting('f72rb.n_recorte_depois_meio')::int
       + (current_setting('f72rb.depois_meio') <> v_d1)::int, 60) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb5
  if pg_temp.assert_zero_de('rb5 o rollback não toca dado (as 19 tabelas, empresas, membros, profiles, a trilha, plataforma_admins), não encerra a transação (sem begin/commit: o txid não muda) e o ledger não é reescrito, em nenhum passo',
       (current_setting('f72rb.linhas_depois1') <> current_setting('f72rb.linhas_antes'))::int
       + (current_setting('f72rb.linhas_reaplicado') <> current_setting('f72rb.linhas_antes'))::int
       + (current_setting('f72rb.linhas_depois_meio') <> current_setting('f72rb.linhas_antes'))::int
       + (current_setting('f72rb.tx_depois1') <> current_setting('f72rb.tx_antes'))::int
       + (current_setting('f72rb.tx_depois2') <> current_setting('f72rb.tx_antes'))::int
       + (current_setting('f72rb.tx_depois_meio') <> current_setting('f72rb.tx_antes'))::int
       + (current_setting('f72rb.ledger_depois') <> current_setting('f72rb.ledger_antes'))::int, 7) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f72_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
