-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F72B (10/12/2026) — supabase/rollback/F72B-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F72B — os lotes 0254–0257, que tiram o piso de cargo das 24
-- policies de escrita e de /admin, e a contração 0258, que derruba papel_atual(), e_admin() e pode_escrever()):
--   rb0 antes: as 24 existem e estão na forma do conjunto (USING/WITH CHECK normalizados EXATOS, sem o piso), com o mesmo
--       nome, comando, {authenticated} e permissive; nenhuma policy de public ou de storage cita as três; as três não existem;
--   rb1 depois do F72B-desfaz.sql as três existem com o corpo, a assinatura, o tipo, a volatilidade, o search_path, o
--       comentário e o EXECUTE de antes da 0258 (authenticated sim; anon e PUBLIC não), as 24 estão na forma do piso
--       (`( SELECT e_admin() AS e_admin) AND <conjunto>` / `pode_escrever`), e a impressão do catálogo FORA delas (as
--       outras funções com md5 de prosrc, tabelas, colunas, views, restrições, índices, gatilhos, e as policies FORA das 24
--       com qual e with_check) é IDÊNTICA à de antes; só as 24 e as três funções mudam (146 = 143 + 3; definer 92 = 89 + 3);
--   rb2 rodar o F72B-desfaz de novo não muda nada (idempotente — o estado "antes da F72B", o terceiro ponto de partida);
--   rb3 reaplicar 0254–0258 devolve a impressão inteira ao estado final, byte a byte (o ciclo), as 24 ao conjunto e as três
--       à ausência;
--   rb4 de um estado INTERMEDIÁRIO (desfaz; reaplica só 0254 e 0255, sem a 0258: 13 no conjunto, 11 com o piso, as três
--       vivas), o MESMO F72B-desfaz devolve as 24 ao piso, com a mesma impressão do rb1;
--   rb5 depois dele, o F72-desfaz.sql (o rollback seguinte da cadeia) roda: as 19 de leitura voltam ao piso
--       `papel_atual() is not null` — que só existe porque o F72B-desfaz o recriou ANTES (a ordem da cadeia) — e as 24 e as
--       três funções ficam como o F72B-desfaz as deixou;
--   rb6 o rollback não toca dado: nenhuma transação encerrada pelo arquivo (o txid não muda — nada de begin/commit), a
--       contagem de linhas das 12 tabelas das 24, empresas, membros, profiles, a trilha e plataforma_admins não muda em
--       nenhum passo, e o ledger não é reescrito.
--
-- ⚠ A ordem real em produção está no cabeçalho do F72B-desfaz.sql. Tudo dentro de begin; … rollback;. Nenhuma fixture:
-- as migrations 0254–0258 só trocam a expressão de policies e derrubam funções; as contagens de linha são medidas como o
-- dono, sem escrever nada. A prova byte a byte contra o banco de ANTES da 0254 (a impressão inteira, inclusive o ACL, o
-- dono e o comentário das três) é da mesa PGlite (docs/f72b-evidencias/C-mesa/desfaz-impressao.txt): aqui o CI não tem
-- esse banco, e o corpo e o comentário das três são conferidos pelo texto (espaços colapsados) e pelo md5 do comentário.
-- =====================================================================================================================

begin;
-- F73 (11/12/2026): a rede do piloto (0259–0265) fica por cima de tudo — o desfaz dela sai PRIMEIRO, antes do "antes" daqui
-- (o universo da F72B é medido sem a F73; rollback-f73.test.ts).
\ir ../rollback/F73-desfaz.sql

-- as 24 policies que a F72B troca (tabela, nome, comando, conjunto, piso de antes)
create function pg_temp.f72b_alvo()
returns table (tabela text, politica text, comando text, conjunto text, piso text)
language sql as $f$
  select * from (values
    ('unidades_apelidos', 'admin insere apelido', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('unidades_apelidos', 'admin apaga apelido', 'DELETE', 'empresas_de_admin', 'e_admin'),
    ('tipos_item', 'admin insere tipo', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('tipos_item', 'admin atualiza tipo', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('motivos', 'admin insere', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('motivos', 'admin atualiza', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('motivos', 'admin apaga', 'DELETE', 'empresas_de_admin', 'e_admin'),
    ('kits_modelos', 'admin insere', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('kits_modelos', 'admin atualiza', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('kits_modelos', 'admin apaga', 'DELETE', 'empresas_de_admin', 'e_admin'),
    ('filiais', 'admin insere', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('filiais', 'admin atualiza', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('filiais', 'admin apaga', 'DELETE', 'empresas_de_admin', 'e_admin'),
    ('relatorios_gerados', 'operador gera', 'INSERT', 'empresas_de_escrita', 'pode_escrever'),
    ('import_logs', 'leitura operador', 'SELECT', 'empresas_de_admin', 'e_admin'),
    ('import_logs', 'operador insere', 'INSERT', 'empresas_de_admin', 'e_admin'),
    ('eventos_admin', 'admin le auditoria', 'SELECT', 'empresas_de_admin', 'e_admin'),
    ('colaboradores', 'escrita cria colaborador', 'INSERT', 'empresas_de_escrita', 'pode_escrever'),
    ('colaboradores', 'admin atualiza colaborador', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('itens', 'escrita cria item', 'INSERT', 'empresas_de_escrita', 'pode_escrever'),
    ('itens', 'admin atualiza', 'UPDATE', 'empresas_de_admin', 'e_admin'),
    ('itens', 'admin apaga', 'DELETE', 'empresas_de_admin', 'e_admin'),
    ('anotacoes', 'operador anota', 'INSERT', 'empresas_de_escrita', 'pode_escrever'),
    ('pendencias_item', 'pendencias_item admin reabre', 'UPDATE', 'empresas_de_admin', 'e_admin')
  ) as v (tabela, politica, comando, conjunto, piso)
$f$;

-- a forma esperada de UMA árvore (USING quando p_using, senão WITH CHECK), com ou sem o piso, normalizada como o
-- pg_policies a devolve (espaços colapsados)
create function pg_temp.f72b_forma(p_politica text, p_conjunto text, p_piso text, p_com_piso boolean, p_using boolean)
returns text
language sql as $f$
  select case
           when p_politica = 'pendencias_item admin reabre' then
             '(' || case when p_com_piso then '( SELECT ' || p_piso || '() AS ' || p_piso || ') AND ' else '' end ||
             '(empresa_id = ANY (ARRAY( SELECT ' || p_conjunto || '() AS ' || p_conjunto || '))) AND ' ||
             '((empresa_id, filial_id) IN ( SELECT u.empresa_id, u.filial_id FROM unidades_de_escrita() u(empresa_id, filial_id))) AND ' ||
             '(status = ''' || case when p_using then 'resolvida' else 'aberta' end || '''::text))'
           when p_com_piso then
             '(( SELECT ' || p_piso || '() AS ' || p_piso || ') AND (empresa_id = ANY (ARRAY( SELECT ' || p_conjunto || '() AS ' || p_conjunto || '))))'
           else
             '(empresa_id = ANY (ARRAY( SELECT ' || p_conjunto || '() AS ' || p_conjunto || ')))'
         end
$f$;

-- quantas das 24 existem (por tabela + nome)
create function pg_temp.f72b_n_existem() returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72b_alvo())
$f$;

-- quantas das 24 estão na forma EXATA (com ou sem o piso): o comando, {authenticated}, permissive, e cada árvore do
-- comando igual à forma (USING em SELECT/UPDATE/DELETE, WITH CHECK em INSERT/UPDATE; a outra nula)
create function pg_temp.f72b_n_forma(p_com_piso boolean) returns int
language sql as $f$
  select count(*)::int
    from pg_policies pol join pg_temp.f72b_alvo() a on a.tabela = pol.tablename and a.politica = pol.policyname
   where pol.schemaname = 'public' and pol.cmd = a.comando
     and pol.roles = '{authenticated}'::name[] and pol.permissive = 'PERMISSIVE'
     and regexp_replace(coalesce(pol.qual, '∅'), '\s+', ' ', 'g')
         = case when a.comando in ('SELECT', 'UPDATE', 'DELETE')
                then pg_temp.f72b_forma(a.politica, a.conjunto, a.piso, p_com_piso, true) else '∅' end
     and regexp_replace(coalesce(pol.with_check, '∅'), '\s+', ' ', 'g')
         = case when a.comando in ('INSERT', 'UPDATE')
                then pg_temp.f72b_forma(a.politica, a.conjunto, a.piso, p_com_piso, false) else '∅' end
$f$;

-- quantas policies de public e de storage (todas, não só as 24) citam as três pelo nome de função
create function pg_temp.f72b_n_citam() returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname in ('public', 'storage')
     and (coalesce(pol.qual, '') ~ '\m(e_admin|pode_escrever|papel_atual)\(' or coalesce(pol.with_check, '') ~ '\m(e_admin|pode_escrever|papel_atual)\(')
$f$;

-- quantas policies de public citam o piso de leitura da F72 (`papel_atual() is not null`)
create function pg_temp.f72b_n_piso_leitura() returns int
language sql as $f$
  select count(*)::int from pg_policies pol
   where pol.schemaname = 'public' and pol.cmd = 'SELECT'
     and coalesce(pol.qual, '') like '%( SELECT papel_atual() AS papel_atual) IS NOT NULL%'
$f$;

-- quantas das três existem em public (qualquer assinatura)
create function pg_temp.f72b_n_tres() returns int
language sql as $f$
  select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in ('papel_atual', 'e_admin', 'pode_escrever')
$f$;

-- quantas das três existem EXATAMENTE como antes da 0258: uma assinatura só, sem argumento, o tipo de retorno, stable,
-- sql, security definer, o search_path, o corpo (espaços colapsados), o comentário (md5 do texto colapsado), e o EXECUTE:
-- authenticated sim, anon não, PUBLIC fora do ACL
create function pg_temp.f72b_n_tres_certas() returns int
language sql as $f$
  select count(*)::int
    from (values
      ('papel_atual', 'papel_usuario', 'search_path=""',
       $b$select coalesce( (select 'dev'::public.papel_usuario where public.e_plataforma()), ( select m.papel from public.membros m join public.profiles p on p.id = m.profile_id where m.profile_id = (select auth.uid()) and m.ativo and p.excluido_em is null order by case m.papel when 'dev' then 0 when 'admin' then 1 when 'operador' then 2 else 3 end limit 1 ) )$b$,
       'd394876ff05b61b5e2f97b575f190d24'),
      ('e_admin', 'boolean', 'search_path=public',
       $b$select coalesce(public.papel_atual() in ('admin', 'dev'), false)$b$,
       '7ba8da88c39420f2dfa0a974d7144627'),
      ('pode_escrever', 'boolean', 'search_path=public',
       $b$select coalesce(public.papel_atual() in ('dev', 'admin', 'operador'), false)$b$,
       'a0e7a3bd232b1e5d43c25b03ac370f14')
    ) as e (nome, retorno, config, corpo, comentario)
   where (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = e.nome) = 1
     and exists (
       select 1 from pg_proc p join pg_language l on l.oid = p.prolang
        where p.pronamespace = 'public'::regnamespace and p.proname = e.nome
          and p.pronargs = 0 and p.prokind = 'f' and p.prosecdef and p.provolatile = 's' and l.lanname = 'sql'
          and pg_get_function_result(p.oid) = e.retorno
          and array_to_string(p.proconfig, ',') = e.config
          and btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g')) = e.corpo
          and md5(btrim(regexp_replace(coalesce(obj_description(p.oid, 'pg_proc'), ''), '\s+', ' ', 'g'))) = e.comentario
          and has_function_privilege('authenticated', p.oid, 'EXECUTE')
          and not has_function_privilege('anon', p.oid, 'EXECUTE')
          and not exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0)
     )
$f$;

-- o número de funções de public, e o de security definer
create function pg_temp.f72b_n_funcoes() returns text
language sql as $f$
  select count(*)::text || '/' || count(*) filter (where p.prosecdef)::text
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
$f$;

create function pg_temp.f72b_impressao() returns text
language sql as $f$
  with
  -- as funções FORA das três (o que a F72B não pode tocar)
  funcoes as (
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || md5(p.prosrc) || '|' ||
           p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
           has_function_privilege('anon', p.oid, 'EXECUTE')::text || has_function_privilege('authenticated', p.oid, 'EXECUTE')::text ||
           has_function_privilege('service_role', p.oid, 'EXECUTE')::text || '|' ||
           md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) as x
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname not in ('papel_atual', 'e_admin', 'pode_escrever')),
  -- as três: a parte que a F72B derruba e o desfaz recria
  tres as (
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || md5(p.prosrc) || '|' ||
           p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
           has_function_privilege('anon', p.oid, 'EXECUTE')::text || has_function_privilege('authenticated', p.oid, 'EXECUTE')::text ||
           has_function_privilege('service_role', p.oid, 'EXECUTE')::text || '|' ||
           md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) as x
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname in ('papel_atual', 'e_admin', 'pode_escrever')),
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
  -- as policies FORA das 24, com qual e with_check (o que a F72B não pode tocar)
  fora as (
    select pol.schemaname || '.' || pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' || pol.permissive || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname in ('public', 'storage')
       and not (pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72b_alvo()))),
  -- as 24: a parte de policies que a F72B muda
  alvo as (
    select pol.tablename || '|' || pol.policyname || '|' || pol.cmd || '|' || pol.permissive || '|' ||
           array_to_string(pol.roles, ',') || '|' || md5(coalesce(pol.qual, '')) || '|' || md5(coalesce(pol.with_check, '')) as x
      from pg_policies pol
     where pol.schemaname = 'public' and (pol.tablename, pol.policyname) in (select tabela, politica from pg_temp.f72b_alvo()))
  select string_agg(parte, ' | ' order by parte collate "C")
    from (
      select 'funcoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) as parte from funcoes
      union all select 'tres:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from tres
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

-- uma parte da impressão (funcoes, tres, tabelas, colunas, visoes, restricoes, indices, gatilhos, fora, alvo)
create function pg_temp.f72b_parte(p_imp text, p_nome text) returns text
language sql as $f$
  select split_part(split_part(p_imp, p_nome || ':', 2), ' | ', 1)
$f$;

-- quantas partes de FORA das 24 e das três diferem entre duas impressões
create function pg_temp.f72b_partes_fora_diferentes(p_a text, p_b text) returns int
language sql as $f$
  select count(*)::int
    from unnest(array['funcoes', 'tabelas', 'colunas', 'visoes', 'restricoes', 'indices', 'gatilhos', 'fora']) as nome
   where pg_temp.f72b_parte(p_a, nome) <> pg_temp.f72b_parte(p_b, nome)
$f$;

-- as linhas: o rollback não toca dado — a contagem de cada uma das 12 tabelas das 24 (como o dono) e o resumo das
-- tabelas de base
create function pg_temp.f72b_linhas() returns text
language plpgsql as $f$
declare
  r record;
  v_n bigint;
  v_acc text := '';
begin
  for r in select distinct tabela from pg_temp.f72b_alvo() order by tabela loop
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

-- o ANTES (a cadeia inteira, com a F72B)
select set_config('f72brb.antes', pg_temp.f72b_impressao(), true),
       set_config('f72brb.n_existem_antes', pg_temp.f72b_n_existem()::text, true),
       set_config('f72brb.n_conjunto_antes', pg_temp.f72b_n_forma(false)::text, true),
       set_config('f72brb.n_citam_antes', pg_temp.f72b_n_citam()::text, true),
       set_config('f72brb.n_tres_antes', pg_temp.f72b_n_tres()::text, true),
       set_config('f72brb.funcoes_antes', pg_temp.f72b_n_funcoes(), true),
       set_config('f72brb.linhas_antes', pg_temp.f72b_linhas(), true),
       set_config('f72brb.tx_antes', txid_current()::text, true),
       set_config('f72brb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback, do estado FINAL (com a 0258)
\ir ../rollback/F72B-desfaz.sql
select set_config('f72brb.depois1', pg_temp.f72b_impressao(), true),
       set_config('f72brb.n_existem_depois1', pg_temp.f72b_n_existem()::text, true),
       set_config('f72brb.n_piso_depois1', pg_temp.f72b_n_forma(true)::text, true),
       set_config('f72brb.n_conjunto_depois1', pg_temp.f72b_n_forma(false)::text, true),
       set_config('f72brb.n_citam_depois1', pg_temp.f72b_n_citam()::text, true),
       set_config('f72brb.n_tres_certas_depois1', pg_temp.f72b_n_tres_certas()::text, true),
       set_config('f72brb.funcoes_depois1', pg_temp.f72b_n_funcoes(), true),
       set_config('f72brb.linhas_depois1', pg_temp.f72b_linhas(), true),
       set_config('f72brb.tx_depois1', txid_current()::text, true);

-- de novo, do estado de ANTES da F72B (idempotente)
\ir ../rollback/F72B-desfaz.sql
select set_config('f72brb.depois2', pg_temp.f72b_impressao(), true),
       set_config('f72brb.linhas_depois2', pg_temp.f72b_linhas(), true),
       set_config('f72brb.tx_depois2', txid_current()::text, true);

-- a reaplicação da F72B (os quatro lotes e a contração)
\ir ../migrations/0254_piso_de_cargo_revogado_vocabulario_i.sql
\ir ../migrations/0255_piso_de_cargo_revogado_vocabulario_ii.sql
\ir ../migrations/0256_piso_de_cargo_revogado_registros_e_vinculos.sql
\ir ../migrations/0257_piso_de_cargo_revogado_cadastros_e_movimento.sql
\ir ../migrations/0258_contracao_cargo_sem_empresa.sql
select set_config('f72brb.reaplicado', pg_temp.f72b_impressao(), true),
       set_config('f72brb.n_existem_reaplicado', pg_temp.f72b_n_existem()::text, true),
       set_config('f72brb.n_conjunto_reaplicado', pg_temp.f72b_n_forma(false)::text, true),
       set_config('f72brb.n_citam_reaplicado', pg_temp.f72b_n_citam()::text, true),
       set_config('f72brb.n_tres_reaplicado', pg_temp.f72b_n_tres()::text, true),
       set_config('f72brb.linhas_reaplicado', pg_temp.f72b_linhas(), true),
       set_config('f72brb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o estado INTERMEDIÁRIO: do piso (desfaz), só a 0254 e a 0255 reaplicadas, sem a 0258 (13 no conjunto, 11 com o piso)
\ir ../rollback/F72B-desfaz.sql
\ir ../migrations/0254_piso_de_cargo_revogado_vocabulario_i.sql
\ir ../migrations/0255_piso_de_cargo_revogado_vocabulario_ii.sql
select set_config('f72brb.n_conjunto_meio', pg_temp.f72b_n_forma(false)::text, true),
       set_config('f72brb.n_piso_meio', pg_temp.f72b_n_forma(true)::text, true),
       set_config('f72brb.n_tres_meio', pg_temp.f72b_n_tres()::text, true),
       set_config('f72brb.imp_meio', pg_temp.f72b_impressao(), true);

-- do meio, o MESMO desfaz
\ir ../rollback/F72B-desfaz.sql
select set_config('f72brb.depois_meio', pg_temp.f72b_impressao(), true),
       set_config('f72brb.n_existem_depois_meio', pg_temp.f72b_n_existem()::text, true),
       set_config('f72brb.n_piso_depois_meio', pg_temp.f72b_n_forma(true)::text, true),
       set_config('f72brb.n_conjunto_depois_meio', pg_temp.f72b_n_forma(false)::text, true),
       set_config('f72brb.n_tres_certas_depois_meio', pg_temp.f72b_n_tres_certas()::text, true),
       set_config('f72brb.linhas_depois_meio', pg_temp.f72b_linhas(), true),
       set_config('f72brb.tx_depois_meio', txid_current()::text, true);

-- e o rollback SEGUINTE da cadeia: o da F72 (as 19 de leitura de volta ao piso papel_atual(), que o F72B-desfaz recriou)
select set_config('f72brb.n_piso_leitura_antes_f72', pg_temp.f72b_n_piso_leitura()::text, true);
\ir ../rollback/F72-desfaz.sql
select set_config('f72brb.depois_f72', pg_temp.f72b_impressao(), true),
       set_config('f72brb.n_piso_leitura_depois_f72', pg_temp.f72b_n_piso_leitura()::text, true),
       set_config('f72brb.n_piso_depois_f72', pg_temp.f72b_n_forma(true)::text, true),
       set_config('f72brb.n_tres_certas_depois_f72', pg_temp.f72b_n_tres_certas()::text, true),
       set_config('f72brb.linhas_depois_f72', pg_temp.f72b_linhas(), true),
       set_config('f72brb.tx_depois_f72', txid_current()::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_ant    text := current_setting('f72brb.antes');
  v_d1     text := current_setting('f72brb.depois1');
  v_fa     text := current_setting('f72brb.funcoes_antes');
  v_f1     text := current_setting('f72brb.funcoes_depois1');
  v_ruins  int;
begin
  -- rb0
  if pg_temp.assert_zero_de('rb0 antes do rollback as 24 policies de escrita e de /admin existem e estão na forma do conjunto (USING e WITH CHECK exatos, mesmo nome, comando, {authenticated}, permissive), nenhuma policy de public ou de storage cita papel_atual, e_admin ou pode_escrever, e as três funções não existem' ||
       case when current_setting('f72brb.n_existem_antes')::int <> 24 or current_setting('f72brb.n_conjunto_antes')::int <> 24
                 or current_setting('f72brb.n_citam_antes')::int <> 0 or current_setting('f72brb.n_tres_antes')::int <> 0
            then ' — existem ' || current_setting('f72brb.n_existem_antes') || ', no conjunto ' || current_setting('f72brb.n_conjunto_antes')
                 || ', citam as três ' || current_setting('f72brb.n_citam_antes') || ', funções vivas ' || current_setting('f72brb.n_tres_antes') else '' end,
       (24 - current_setting('f72brb.n_existem_antes')::int) + (24 - current_setting('f72brb.n_conjunto_antes')::int)
       + current_setting('f72brb.n_citam_antes')::int + current_setting('f72brb.n_tres_antes')::int, 51) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb1: as três voltam como eram, as 24 voltam ao piso; o resto do catálogo é IDÊNTICO
  v_ruins := pg_temp.f72b_partes_fora_diferentes(v_d1, v_ant);
  if pg_temp.assert_zero_de('rb1 depois do F72B-desfaz as três funções existem como antes da 0258 (corpo, assinatura, tipo, stable, sql, definer, search_path, comentário; EXECUTE de authenticated e não de anon nem de PUBLIC), as 24 estão na forma do piso (exata), e o resto do catálogo é o MESMO (as outras funções, tabelas, colunas, views, restrições, índices, gatilhos, as policies fora das 24); funções e definer sobem em três' ||
       case when current_setting('f72brb.n_existem_depois1')::int <> 24 or current_setting('f72brb.n_piso_depois1')::int <> 24
                 or current_setting('f72brb.n_conjunto_depois1')::int <> 0 or current_setting('f72brb.n_tres_certas_depois1')::int <> 3
                 or current_setting('f72brb.n_citam_depois1')::int <> 24 or v_ruins <> 0
                 or split_part(v_f1, '/', 1)::int <> split_part(v_fa, '/', 1)::int + 3
                 or split_part(v_f1, '/', 2)::int <> split_part(v_fa, '/', 2)::int + 3
            then ' — existem ' || current_setting('f72brb.n_existem_depois1') || ', com o piso ' || current_setting('f72brb.n_piso_depois1')
                 || ', ainda no conjunto ' || current_setting('f72brb.n_conjunto_depois1') || ', funções certas ' || current_setting('f72brb.n_tres_certas_depois1')
                 || ', policies que citam as três ' || current_setting('f72brb.n_citam_depois1') || ', partes de fora diferentes ' || v_ruins
                 || ', funções/definer antes ' || v_fa || ' depois ' || v_f1 else '' end,
       (24 - current_setting('f72brb.n_existem_depois1')::int) + (24 - current_setting('f72brb.n_piso_depois1')::int)
       + current_setting('f72brb.n_conjunto_depois1')::int + (3 - current_setting('f72brb.n_tres_certas_depois1')::int)
       + abs(24 - current_setting('f72brb.n_citam_depois1')::int) + v_ruins
       + (split_part(v_f1, '/', 1)::int <> split_part(v_fa, '/', 1)::int + 3)::int
       + (split_part(v_f1, '/', 2)::int <> split_part(v_fa, '/', 2)::int + 3)::int
       + (pg_temp.f72b_parte(v_d1, 'alvo') = pg_temp.f72b_parte(v_ant, 'alvo'))::int
       + (pg_temp.f72b_parte(v_d1, 'tres') = pg_temp.f72b_parte(v_ant, 'tres'))::int, 115) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb2
  if pg_temp.assert_zero_de('rb2 rodar o F72B-desfaz de novo (do estado de antes da F72B) é igual a rodar uma vez (idempotente)' ||
       case when current_setting('f72brb.depois2') <> v_d1 then ' — depois: ' || current_setting('f72brb.depois2') || ' · uma vez: ' || v_d1 else '' end,
       (current_setting('f72brb.depois2') <> v_d1)::int
       + (current_setting('f72brb.linhas_depois2') <> current_setting('f72brb.linhas_depois1'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb3
  if pg_temp.assert_zero_de('rb3 reaplicar 0254–0258 devolve a impressão inteira ao estado final, byte a byte (o ciclo), com as 24 no conjunto, nenhuma policy citando as três e as três ausentes' ||
       case when current_setting('f72brb.reaplicado') <> v_ant
            then ' — reaplicado: ' || current_setting('f72brb.reaplicado') || ' · antes: ' || v_ant else '' end,
       (current_setting('f72brb.reaplicado') <> v_ant)::int
       + (24 - current_setting('f72brb.n_existem_reaplicado')::int)
       + (24 - current_setting('f72brb.n_conjunto_reaplicado')::int)
       + current_setting('f72brb.n_citam_reaplicado')::int
       + current_setting('f72brb.n_tres_reaplicado')::int, 52) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb4
  if pg_temp.assert_zero_de('rb4 de um estado intermediário (0254 e 0255 reaplicadas, sem a 0258: 13 no conjunto, 11 com o piso, as três vivas) o mesmo F72B-desfaz devolve as 24 ao piso e as três como eram, com a mesma impressão do rb1' ||
       case when current_setting('f72brb.n_conjunto_meio')::int <> 13 or current_setting('f72brb.n_piso_meio')::int <> 11
                 or current_setting('f72brb.n_tres_meio')::int <> 3 or current_setting('f72brb.depois_meio') <> v_d1
            then ' — no meio: conjunto ' || current_setting('f72brb.n_conjunto_meio') || ', piso ' || current_setting('f72brb.n_piso_meio')
                 || ', funções vivas ' || current_setting('f72brb.n_tres_meio')
                 || ' · depois do desfaz: com o piso ' || current_setting('f72brb.n_piso_depois_meio') || ', no conjunto '
                 || current_setting('f72brb.n_conjunto_depois_meio') || ', funções certas ' || current_setting('f72brb.n_tres_certas_depois_meio') else '' end,
       (current_setting('f72brb.n_conjunto_meio')::int <> 13)::int
       + (current_setting('f72brb.n_piso_meio')::int <> 11)::int
       + (current_setting('f72brb.n_tres_meio')::int <> 3)::int
       + (current_setting('f72brb.imp_meio') = v_d1)::int
       + (24 - current_setting('f72brb.n_existem_depois_meio')::int)
       + (24 - current_setting('f72brb.n_piso_depois_meio')::int)
       + current_setting('f72brb.n_conjunto_depois_meio')::int
       + (3 - current_setting('f72brb.n_tres_certas_depois_meio')::int)
       + (current_setting('f72brb.depois_meio') <> v_d1)::int, 76) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb5: o F72-desfaz roda depois — só porque o F72B-desfaz recriou o papel_atual() antes
  if pg_temp.assert_zero_de('rb5 depois do F72B-desfaz o F72-desfaz (o rollback seguinte da cadeia) roda: as 19 de leitura voltam ao piso papel_atual() is not null, e as 24, as três funções e as outras funções ficam como o F72B-desfaz as deixou' ||
       case when current_setting('f72brb.n_piso_leitura_antes_f72')::int <> 0 or current_setting('f72brb.n_piso_leitura_depois_f72')::int <> 19
                 or current_setting('f72brb.n_piso_depois_f72')::int <> 24 or current_setting('f72brb.n_tres_certas_depois_f72')::int <> 3
            then ' — piso de leitura antes ' || current_setting('f72brb.n_piso_leitura_antes_f72') || ', depois ' || current_setting('f72brb.n_piso_leitura_depois_f72')
                 || '; as 24 com o piso ' || current_setting('f72brb.n_piso_depois_f72') || '; funções certas ' || current_setting('f72brb.n_tres_certas_depois_f72') else '' end,
       current_setting('f72brb.n_piso_leitura_antes_f72')::int
       + (19 - current_setting('f72brb.n_piso_leitura_depois_f72')::int)
       + (24 - current_setting('f72brb.n_piso_depois_f72')::int)
       + (3 - current_setting('f72brb.n_tres_certas_depois_f72')::int)
       + (pg_temp.f72b_parte(current_setting('f72brb.depois_f72'), 'alvo') <> pg_temp.f72b_parte(v_d1, 'alvo'))::int
       + (pg_temp.f72b_parte(current_setting('f72brb.depois_f72'), 'tres') <> pg_temp.f72b_parte(v_d1, 'tres'))::int
       + (pg_temp.f72b_parte(current_setting('f72brb.depois_f72'), 'funcoes') <> pg_temp.f72b_parte(v_d1, 'funcoes'))::int, 50) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- rb6
  if pg_temp.assert_zero_de('rb6 o rollback não toca dado (as 12 tabelas das 24, empresas, membros, profiles, a trilha, plataforma_admins), não encerra a transação (sem begin/commit: o txid não muda) e o ledger não é reescrito, em nenhum passo' ||
       case when current_setting('f72brb.linhas_depois1') <> current_setting('f72brb.linhas_antes')
                 or current_setting('f72brb.tx_depois1') <> current_setting('f72brb.tx_antes')
            then ' — linhas ou txid mudaram' else '' end,
       (current_setting('f72brb.linhas_depois1') <> current_setting('f72brb.linhas_antes'))::int
       + (current_setting('f72brb.linhas_reaplicado') <> current_setting('f72brb.linhas_antes'))::int
       + (current_setting('f72brb.linhas_depois_meio') <> current_setting('f72brb.linhas_antes'))::int
       + (current_setting('f72brb.linhas_depois_f72') <> current_setting('f72brb.linhas_antes'))::int
       + (current_setting('f72brb.tx_depois1') <> current_setting('f72brb.tx_antes'))::int
       + (current_setting('f72brb.tx_depois2') <> current_setting('f72brb.tx_antes'))::int
       + (current_setting('f72brb.tx_depois_meio') <> current_setting('f72brb.tx_antes'))::int
       + (current_setting('f72brb.tx_depois_f72') <> current_setting('f72brb.tx_antes'))::int
       + (current_setting('f72brb.ledger_depois') <> current_setting('f72brb.ledger_antes'))::int, 9) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM f72b_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
