-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F73 (11/12/2026) — supabase/rollback/F73-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F73 — 0259 o censo e os dois registros, 0260 o bucket, 0261 o
-- snapshot e o hash, 0262 o nascimento, 0263 a restauração e a remoção, 0264 o expurgo, 0265 o resumo por empresa):
--   rb0 antes: as vinte e uma funções da F73 e as duas tabelas existem, e o resumo de integridade é o da 0265 (lê o recorte
--       por empresa);
--   rb1 depois do F73-desfaz.sql nenhuma das vinte e uma nem das duas tabelas existe; o resumo volta ao da 0229 (o do
--       sistema: lê o núcleo, definer, search_path vazio, o comentário da 0229, EXECUTE de authenticated e não de anon nem
--       de PUBLIC); funções caem 21 e definer 20; o bucket `snapshots` FICA (objeto não se apaga por SQL);
--   rb2 as linhas que existiam nos dois registros (uma em cada, plantadas aqui) foram para public.backups_migration (migration
--       '0259_censo_da_empresa.sql', coluna 'linha', a linha inteira em valor_anterior) — e só elas: nenhuma outra linha de dado muda;
--   rb3 rodar o F73-desfaz de novo não muda nada (idempotente — o estado "antes da F73", o terceiro ponto de partida) e não
--       duplica o backup;
--   rb4 reaplicar 0259–0265 devolve a impressão do catálogo ao estado final, byte a byte (o ciclo);
--   rb5 de um estado INTERMEDIÁRIO (desfaz; reaplica só 0259–0262: doze funções e as duas tabelas, o resumo ainda o da 0229)
--       o MESMO F73-desfaz devolve a impressão do rb1;
--   rb6 depois dele, o F72B-desfaz.sql (o rollback seguinte da cadeia) roda: papel_atual(), e_admin() e pode_escrever()
--       voltam;
--   rb7 o rollback não encerra a transação (o txid não muda — nada de begin/commit), não toca dado fora dos dois registros e
--       do backup (empresas, membros, profiles, a trilha, os buckets, os objetos) e o ledger não é reescrito.
--
-- ⚠ A ordem real em produção está no cabeçalho do F73-desfaz.sql. Tudo dentro de begin; … rollback;. A prova byte a byte do
-- resumo contra o texto da 0229 é de rollback-f73.test.ts (o arquivo no disco); aqui, o corpo é conferido pelo que ele lê e
-- pela ACL.
-- =====================================================================================================================

begin;

-- as vinte e uma funções e as duas tabelas da F73 (o resumo, recriado pela 0265, fica de fora: ele volta, não sai)
create function pg_temp.f73_funcoes() returns setof text
language sql immutable as $f$
  select unnest(array[
    'censo_da_empresa', 'conferir_censo', 'impressao_do_esquema_da_empresa',
    'hash_da_empresa', 'snapshot_da_empresa', 'empresas_para_snapshot', 'pedir_snapshot', 'registrar_snapshot',
    'snapshots_para_podar', 'registrar_poda_de_snapshots',
    'nascer_empresa', 'empresas_da_plataforma',
    'apagar_linhas_da_empresa', 'restaurar_empresa', 'remover_empresa',
    'alvos_do_expurgo', 'previa_do_expurgo', 'expurgar_retidos',
    'checagens_integridade_por_empresa', 'idade_dos_snapshots', 'quantas_empresas'])
$f$;

create function pg_temp.f73_vivas() returns text
language sql stable as $f$
  select (select count(*) from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname in (select pg_temp.f73_funcoes()))::text || '/' ||
         ((to_regclass('public.eventos_plataforma') is not null)::int + (to_regclass('public.snapshots_empresa') is not null)::int)::text
$f$;

create function pg_temp.f73_n_funcoes() returns text
language sql stable as $f$
  select count(*)::text || '/' || count(*) filter (where p.prosecdef)::text
    from pg_proc p where p.pronamespace = 'public'::regnamespace
$f$;

-- o resumo: 'por_empresa' (o da 0265), 'sistema' (o da 0229, na forma conferida) ou 'outro'
create function pg_temp.f73_resumo() returns text
language sql stable as $f$
  select case
    when p.prosrc like '%checagens_integridade_por_empresa()%' then 'por_empresa'
    when p.prosrc like '%from public.checagens_integridade_nucleo() n%'
     and p.prosecdef and p.proconfig = array['search_path=""']
     and obj_description(p.oid, 'pg_proc') like 'F69B (0229, era F55/0138):%'
     and has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute')
     and p.proacl is not null
     and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')
      then 'sistema'
    else 'outro' end
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'checagens_integridade_resumo'
$f$;

-- a impressão do catálogo de public (e das policies de storage, e dos buckets), por partes
create function pg_temp.f73_impressao() returns text
language sql stable as $f$
  select 'funcoes=' || (select count(*) || ':' || md5(coalesce(string_agg(
            p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || pg_get_function_result(p.oid) || '|' ||
            p.prosecdef || '|' || p.provolatile::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
            md5(p.prosrc) || '|' || coalesce(p.proacl::text, '') || '|' || md5(coalesce(obj_description(p.oid, 'pg_proc'), '')),
            E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)), ''))
          from pg_proc p where p.pronamespace = 'public'::regnamespace)
    || ' tabelas=' || (select count(*) || ':' || md5(coalesce(string_agg(
            c.relname || '|' || c.relkind::text || '|' || c.relrowsecurity || '|' || coalesce(c.relacl::text, '') || '|' ||
            md5(coalesce(obj_description(c.oid, 'pg_class'), '')), E'\n' order by c.relname), ''))
          from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p', 'S'))
    || ' colunas=' || (select count(*) || ':' || md5(coalesce(string_agg(
            c.relname || '.' || a.attname || '|' || format_type(a.atttypid, a.atttypmod) || '|' || a.attnotnull || '|' ||
            coalesce(pg_get_expr(d.adbin, d.adrelid), ''), E'\n' order by c.relname, a.attnum), ''))
          from pg_attribute a
          join pg_class c on c.oid = a.attrelid and c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
          left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
         where a.attnum > 0 and not a.attisdropped)
    || ' restricoes=' || (select count(*) || ':' || md5(coalesce(string_agg(
            c.relname || '|' || k.conname || '|' || pg_get_constraintdef(k.oid), E'\n' order by c.relname, k.conname), ''))
          from pg_constraint k join pg_class c on c.oid = k.conrelid and c.relnamespace = 'public'::regnamespace)
    || ' indices=' || (select count(*) || ':' || md5(coalesce(string_agg(i.indexdef, E'\n' order by i.tablename, i.indexname), ''))
          from pg_indexes i where i.schemaname = 'public')
    || ' gatilhos=' || (select count(*) || ':' || md5(coalesce(string_agg(
            c.relname || '|' || t.tgname || '|' || pg_get_triggerdef(t.oid), E'\n' order by c.relname, t.tgname), ''))
          from pg_trigger t join pg_class c on c.oid = t.tgrelid and c.relnamespace = 'public'::regnamespace
         where not t.tgisinternal)
    || ' policies=' || (select count(*) || ':' || md5(coalesce(string_agg(
            p.schemaname || '.' || p.tablename || '|' || p.policyname || '|' || p.cmd || '|' || p.roles::text || '|' ||
            coalesce(p.qual, '') || '|' || coalesce(p.with_check, ''), E'\n' order by p.schemaname, p.tablename, p.policyname), ''))
          from pg_policies p where p.schemaname in ('public', 'storage'))
    || ' buckets=' || (select count(*) || ':' || coalesce(string_agg(b.id || '/' || b.public, ',' order by b.id), '')
          from storage.buckets b)
$f$;

-- as linhas de dado que o rollback não pode tocar (contadas como o dono)
create function pg_temp.f73_linhas() returns text
language sql stable as $f$
  select 'empresas=' || (select count(*) from public.empresas)
      || ' membros=' || (select count(*) from public.membros)
      || ' profiles=' || (select count(*) from public.profiles)
      || ' eventos_admin=' || (select count(*) from public.eventos_admin)
      || ' backups_fora=' || (select count(*) from public.backups_migration where not (migration = '0259_censo_da_empresa.sql' and coluna = 'linha'))
      || ' buckets=' || (select count(*) from storage.buckets)
      || ' objetos=' || (select count(*) from storage.objects)
      || ' plataforma=' || (select count(*) from public.plataforma_admins)
$f$;

-- o ANTES (a cadeia inteira, com a F73)
select set_config('f73rb.antes', pg_temp.f73_impressao(), true),
       set_config('f73rb.vivas_antes', pg_temp.f73_vivas(), true),
       set_config('f73rb.resumo_antes', pg_temp.f73_resumo(), true),
       set_config('f73rb.funcoes_antes', pg_temp.f73_n_funcoes(), true),
       set_config('f73rb.linhas_antes', pg_temp.f73_linhas(), true),
       set_config('f73rb.tx_antes', txid_current()::text, true),
       set_config('f73rb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- uma linha em cada registro (fictícia: a empresa é um uuid que não existe; o caminho é da forma da 0261)
insert into public.eventos_plataforma (acao, empresa_ref, detalhe)
values ('snapshot_pedido', '00000000-0000-4000-8000-0000000f7301', '{"motivo": "sob_demanda"}');
insert into public.snapshots_empresa (empresa_ref, motivo, caminho, hash_empresa, impressao_esquema, contagens, bytes, docx)
values ('00000000-0000-4000-8000-0000000f7301', 'sob_demanda',
        'empresa-00000000-0000-4000-8000-0000000f7301/20261211T120000Z-sob_demanda',
        repeat('a', 32), repeat('b', 32), '{"empresas": 1}', 123, 0);

-- o rollback, do estado FINAL
\ir ../rollback/F73-desfaz.sql
select set_config('f73rb.depois1', pg_temp.f73_impressao(), true),
       set_config('f73rb.vivas_depois1', pg_temp.f73_vivas(), true),
       set_config('f73rb.resumo_depois1', pg_temp.f73_resumo(), true),
       set_config('f73rb.funcoes_depois1', pg_temp.f73_n_funcoes(), true),
       set_config('f73rb.linhas_depois1', pg_temp.f73_linhas(), true),
       set_config('f73rb.backup_depois1',
         (select count(*) filter (where tabela = 'public.eventos_plataforma' and valor_anterior->>'acao' = 'snapshot_pedido')::text || '/' ||
                 count(*) filter (where tabela = 'public.snapshots_empresa'
                                    and valor_anterior->>'caminho' = 'empresa-00000000-0000-4000-8000-0000000f7301/20261211T120000Z-sob_demanda'
                                    and valor_anterior->>'bytes' = '123')::text || '/' || count(*)::text
            from public.backups_migration where migration = '0259_censo_da_empresa.sql' and coluna = 'linha'), true),
       set_config('f73rb.bucket_depois1', (select count(*) from storage.buckets where id = 'snapshots')::text, true),
       set_config('f73rb.tx_depois1', txid_current()::text, true);

-- de novo, do estado de ANTES da F73 (idempotente; o backup não duplica)
\ir ../rollback/F73-desfaz.sql
select set_config('f73rb.depois2', pg_temp.f73_impressao(), true),
       set_config('f73rb.linhas_depois2', pg_temp.f73_linhas(), true),
       set_config('f73rb.backup_depois2', (select count(*) from public.backups_migration where migration = '0259_censo_da_empresa.sql' and coluna = 'linha')::text, true),
       set_config('f73rb.tx_depois2', txid_current()::text, true);

-- a reaplicação da F73
\ir ../migrations/0259_censo_da_empresa.sql
\ir ../migrations/0260_bucket_snapshots.sql
\ir ../migrations/0261_snapshot_e_hash_da_empresa.sql
\ir ../migrations/0262_nascer_empresa.sql
\ir ../migrations/0263_restaurar_e_remover_empresa.sql
\ir ../migrations/0264_expurgo_de_retidos.sql
\ir ../migrations/0265_resumo_de_integridade_por_empresa.sql
select set_config('f73rb.reaplicado', pg_temp.f73_impressao(), true),
       set_config('f73rb.vivas_reaplicado', pg_temp.f73_vivas(), true),
       set_config('f73rb.resumo_reaplicado', pg_temp.f73_resumo(), true),
       set_config('f73rb.linhas_reaplicado', pg_temp.f73_linhas(), true),
       set_config('f73rb.registros_reaplicado',
         ((select count(*) from public.eventos_plataforma) + (select count(*) from public.snapshots_empresa))::text, true),
       set_config('f73rb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o estado INTERMEDIÁRIO: do antes da F73 (desfaz), só 0259–0262 reaplicadas
\ir ../rollback/F73-desfaz.sql
\ir ../migrations/0259_censo_da_empresa.sql
\ir ../migrations/0260_bucket_snapshots.sql
\ir ../migrations/0261_snapshot_e_hash_da_empresa.sql
\ir ../migrations/0262_nascer_empresa.sql
select set_config('f73rb.vivas_meio', pg_temp.f73_vivas(), true),
       set_config('f73rb.resumo_meio', pg_temp.f73_resumo(), true);

-- do meio, o MESMO desfaz
\ir ../rollback/F73-desfaz.sql
select set_config('f73rb.depois_meio', pg_temp.f73_impressao(), true),
       set_config('f73rb.vivas_depois_meio', pg_temp.f73_vivas(), true),
       set_config('f73rb.linhas_depois_meio', pg_temp.f73_linhas(), true),
       set_config('f73rb.tx_depois_meio', txid_current()::text, true);

-- e o rollback SEGUINTE da cadeia: o da F72B (as três funções de cargo sem empresa voltam)
\ir ../rollback/F72B-desfaz.sql
select set_config('f73rb.tres_depois_f72b',
         ((to_regprocedure('public.papel_atual()') is not null)::int + (to_regprocedure('public.e_admin()') is not null)::int
          + (to_regprocedure('public.pode_escrever()') is not null)::int)::text, true),
       set_config('f73rb.vivas_depois_f72b', pg_temp.f73_vivas(), true),
       set_config('f73rb.resumo_depois_f72b', pg_temp.f73_resumo(), true),
       set_config('f73rb.tx_depois_f72b', txid_current()::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f73rb.antes');
  v_d1     text := current_setting('f73rb.depois1');
  v_fa     text := current_setting('f73rb.funcoes_antes');
  v_f1     text := current_setting('f73rb.funcoes_depois1');
begin
  -- rb0
  if pg_temp.assert_zero_de('rb0 antes do rollback as vinte e uma funções e as duas tabelas da F73 existem e o resumo de integridade é o da 0265 (por empresa)' ||
       case when current_setting('f73rb.vivas_antes') <> '21/2' or current_setting('f73rb.resumo_antes') <> 'por_empresa'
            then ' — vivas ' || current_setting('f73rb.vivas_antes') || ', resumo ' || current_setting('f73rb.resumo_antes') else '' end,
       (current_setting('f73rb.vivas_antes') <> '21/2')::int + (current_setting('f73rb.resumo_antes') <> 'por_empresa')::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb1
  if pg_temp.assert_zero_de('rb1 depois do F73-desfaz nenhuma das vinte e uma funções nem das duas tabelas existe, o resumo volta ao da 0229 (o do sistema: lê o núcleo, definer, search_path vazio, o comentário da 0229, EXECUTE de authenticated e não de anon nem de PUBLIC), funções caem 21 e definer 20, e o bucket snapshots fica' ||
       case when current_setting('f73rb.vivas_depois1') <> '0/0' or current_setting('f73rb.resumo_depois1') <> 'sistema'
                 or split_part(v_f1, '/', 1)::int <> split_part(v_fa, '/', 1)::int - 21
                 or split_part(v_f1, '/', 2)::int <> split_part(v_fa, '/', 2)::int - 20
                 or current_setting('f73rb.bucket_depois1') <> '1'
            then ' — vivas ' || current_setting('f73rb.vivas_depois1') || ', resumo ' || current_setting('f73rb.resumo_depois1')
                 || ', funções/definer antes ' || v_fa || ' depois ' || v_f1 || ', bucket ' || current_setting('f73rb.bucket_depois1') else '' end,
       (current_setting('f73rb.vivas_depois1') <> '0/0')::int
       + (current_setting('f73rb.resumo_depois1') <> 'sistema')::int
       + (split_part(v_f1, '/', 1)::int <> split_part(v_fa, '/', 1)::int - 21)::int
       + (split_part(v_f1, '/', 2)::int <> split_part(v_fa, '/', 2)::int - 20)::int
       + (current_setting('f73rb.bucket_depois1') <> '1')::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb2
  if pg_temp.assert_zero_de('rb2 as linhas dos dois registros (uma em cada) foram para backups_migration (a migration 0259, coluna linha) com a linha inteira em valor_anterior, e nenhuma outra linha de dado mudou' ||
       case when current_setting('f73rb.backup_depois1') <> '1/1/2' or current_setting('f73rb.linhas_depois1') <> current_setting('f73rb.linhas_antes')
            then ' — backup ' || current_setting('f73rb.backup_depois1') || ' · linhas ' || current_setting('f73rb.linhas_depois1')
                 || ' (antes ' || current_setting('f73rb.linhas_antes') || ')' else '' end,
       (current_setting('f73rb.backup_depois1') <> '1/1/2')::int
       + (current_setting('f73rb.linhas_depois1') <> current_setting('f73rb.linhas_antes'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb3
  if pg_temp.assert_zero_de('rb3 rodar o F73-desfaz de novo (do estado de antes da F73) é igual a rodar uma vez (idempotente) e não duplica o backup' ||
       case when current_setting('f73rb.depois2') <> v_d1 or current_setting('f73rb.backup_depois2') <> '2'
            then ' — depois: ' || current_setting('f73rb.depois2') || ' · uma vez: ' || v_d1 || ' · backup ' || current_setting('f73rb.backup_depois2') else '' end,
       (current_setting('f73rb.depois2') <> v_d1)::int
       + (current_setting('f73rb.backup_depois2') <> '2')::int
       + (current_setting('f73rb.linhas_depois2') <> current_setting('f73rb.linhas_antes'))::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb4
  if pg_temp.assert_zero_de('rb4 reaplicar 0259–0265 devolve a impressão do catálogo ao estado final, byte a byte (o ciclo), com as vinte e uma e as duas tabelas vivas, o resumo por empresa e os registros vazios' ||
       case when current_setting('f73rb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f73rb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f73rb.reaplicado') <> v_ant)::int
       + (current_setting('f73rb.vivas_reaplicado') <> '21/2')::int
       + (current_setting('f73rb.resumo_reaplicado') <> 'por_empresa')::int
       + (current_setting('f73rb.registros_reaplicado') <> '0')::int
       + (current_setting('f73rb.linhas_reaplicado') <> current_setting('f73rb.linhas_antes'))::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb5
  if pg_temp.assert_zero_de('rb5 de um estado intermediário (só 0259–0262 reaplicadas: doze funções e as duas tabelas vivas, o resumo ainda o da 0229) o mesmo F73-desfaz devolve a impressão do rb1' ||
       case when current_setting('f73rb.vivas_meio') <> '12/2' or current_setting('f73rb.resumo_meio') <> 'sistema'
                 or current_setting('f73rb.depois_meio') <> v_d1
            then ' — no meio: vivas ' || current_setting('f73rb.vivas_meio') || ', resumo ' || current_setting('f73rb.resumo_meio')
                 || ' · depois: ' || current_setting('f73rb.depois_meio') else '' end,
       (current_setting('f73rb.vivas_meio') <> '12/2')::int
       + (current_setting('f73rb.resumo_meio') <> 'sistema')::int
       + (current_setting('f73rb.depois_meio') <> v_d1)::int
       + (current_setting('f73rb.vivas_depois_meio') <> '0/0')::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb6
  if pg_temp.assert_zero_de('rb6 depois do F73-desfaz o F72B-desfaz (o rollback seguinte da cadeia) roda: papel_atual, e_admin e pode_escrever voltam, e a F73 continua fora com o resumo do sistema' ||
       case when current_setting('f73rb.tres_depois_f72b') <> '3' or current_setting('f73rb.vivas_depois_f72b') <> '0/0'
                 or current_setting('f73rb.resumo_depois_f72b') <> 'sistema'
            then ' — três ' || current_setting('f73rb.tres_depois_f72b') || ', vivas ' || current_setting('f73rb.vivas_depois_f72b')
                 || ', resumo ' || current_setting('f73rb.resumo_depois_f72b') else '' end,
       (current_setting('f73rb.tres_depois_f72b') <> '3')::int
       + (current_setting('f73rb.vivas_depois_f72b') <> '0/0')::int
       + (current_setting('f73rb.resumo_depois_f72b') <> 'sistema')::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb7
  if pg_temp.assert_zero_de('rb7 o rollback não encerra a transação (sem begin/commit: o txid não muda), não toca dado fora dos dois registros e do backup, e o ledger não é reescrito, em nenhum passo' ||
       case when current_setting('f73rb.tx_depois1') <> current_setting('f73rb.tx_antes')
                 or current_setting('f73rb.linhas_depois_meio') <> current_setting('f73rb.linhas_antes')
            then ' — txid ou linhas mudaram' else '' end,
       (current_setting('f73rb.tx_depois1') <> current_setting('f73rb.tx_antes'))::int
       + (current_setting('f73rb.tx_depois2') <> current_setting('f73rb.tx_antes'))::int
       + (current_setting('f73rb.tx_depois_meio') <> current_setting('f73rb.tx_antes'))::int
       + (current_setting('f73rb.tx_depois_f72b') <> current_setting('f73rb.tx_antes'))::int
       + (current_setting('f73rb.linhas_depois_meio') <> current_setting('f73rb.linhas_antes'))::int
       + (current_setting('f73rb.ledger_depois') <> current_setting('f73rb.ledger_antes'))::int, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f73_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
