-- F72B — os instrumentos de catálogo e contagem do "antes", das provas de cada lote e do "depois" (SÓ LEITURA; só nome de
-- objeto, texto de esquema, configuração, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos.
-- Nenhum valor de linha, id, e-mail, nome, patrimônio, a `amostra` das checagens ou texto de consulta do
-- `pg_stat_statements` sai daqui. O molde é docs/f72-evidencias/instrumentos.sql (a mesma fórmula de hash de catálogo).
--
-- O reconhecimento do piso de cargo é SEMPRE pelo regex de palavra `\m(e_admin|pode_escrever|papel_atual)\(\)`: sem o `\m`,
-- `e_admin\(\)` casaria dentro de `empresas_de_admin()`.

-- (1) O "ANTES" NUMA LINHA: funções (contagem, definer, md5 do TSV nome/args/definer/md5(prosrc)), policies (contagem, o md5
--     do catálogo inteiro pela fórmula da F71/F72, o md5 do "resto" — as que NÃO citam as três), as que citam as três
--     (contagem por comando, por cargo, textos distintos, o md5 da lista ordenada tabela/policy/cmd), o ledger.
with f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
), pol as (
  select schemaname, tablename, policyname, cmd, roles, permissive, qual, with_check,
         (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '\m(e_admin|pode_escrever|papel_atual)\(\)' as piso
    from pg_policies where schemaname in ('public', 'storage')
)
select
 (select count(*) from f) as fn_n,
 (select count(*) from f where sd) as fn_secdef,
 (select md5(string_agg(concat_ws(E'\t', nome, args, sd, m), E'\n' order by nome, args)) from f) as fn_md5,
 (select count(*) from pol) as pol_n,
 (select count(*) from pol where schemaname = 'public') as pol_public,
 (select count(*) from pol where schemaname = 'storage') as pol_storage,
 (select string_agg(cmd || ' ' || n, ' · ' order by cmd) from (select cmd, count(*) n from pol where schemaname = 'public' group by cmd) x) as public_por_cmd,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pol) as pol_md5,
 (select count(*) from pol where piso) as piso_n,
 (select count(*) from pol where piso and schemaname = 'storage') as piso_storage,
 (select string_agg(cmd || ' ' || n, ' · ' order by cmd) from (select cmd, count(*) n from pol where piso group by cmd) x) as piso_por_cmd,
 (select count(*) from pol where (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '\me_admin\(\)') as piso_e_admin,
 (select count(*) from pol where (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '\mpode_escrever\(\)') as piso_pode_escrever,
 (select count(*) from pol where (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '\mpapel_atual\(\)') as piso_papel_atual,
 (select count(distinct coalesce(qual, '') || '|' || coalesce(with_check, '')) from pol where piso) as piso_textos_distintos,
 (select md5(string_agg(tablename || '/' || policyname || '/' || cmd, E'\n' order by tablename, policyname)) from pol where piso) as piso_md5_lista,
 (select md5(string_agg(concat_ws(E'\t', tablename, policyname, cmd, roles, permissive, coalesce(qual, ''), coalesce(with_check, '')), E'\n' order by tablename, policyname)) from pol where piso) as piso_md5_textos,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pol where not piso) as pol_md5_resto,
 (select count(*) from public.empresas) as empresas_n,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select version || ' ' || name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo,
 current_setting('server_version') as pg, public.rotulo_de_ambiente() as rotulo, now() as medido_em;

-- (1b) OS TEXTOS DAS 24 (texto de esquema, sem dado), com a publicação do Realtime de cada tabela.
select p.tablename, p.policyname, p.cmd, p.roles::text, p.permissive, p.qual, p.with_check,
       exists (select 1 from pg_publication_tables pt where pt.pubname = 'supabase_realtime'
                 and pt.schemaname = p.schemaname and pt.tablename = p.tablename) as realtime
  from pg_policies p
 where p.schemaname in ('public', 'storage')
   and (coalesce(p.qual, '') || ' ' || coalesce(p.with_check, '')) ~ '\m(e_admin|pode_escrever|papel_atual)\(\)'
 order by p.tablename, p.policyname;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *) — e a 14ª, como o DONO pela
--     regra de `dev_checagem_login_divergente()` (0246).
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens,
 (select count(*) from auth.users u where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false)) as login_divergente_14a,
 now() as medido_em;

-- (3) OS CORPOS: as três que saem e as que não podem mudar (a família por empresa, os conjuntos, e_plataforma,
--     unidades_de_escrita) — md5 do corpo, do comentário e do `pg_get_functiondef` (este é o que o rollback recria byte a
--     byte), volatilidade, definer, config e a ACL (papéis por NOME).
select p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef, p.provolatile, p.proconfig::text,
       md5(p.prosrc) m, length(p.prosrc) len, md5(coalesce(obj_description(p.oid, 'pg_proc'), '')) cm,
       md5(pg_get_functiondef(p.oid)) fdef, p.proacl::text acl, pg_get_userbyid(p.proowner) dono
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('papel_atual', 'e_admin', 'pode_escrever', 'e_dev',
         'empresas_do_membro', 'empresas_de_escrita', 'empresas_de_admin', 'e_plataforma', 'unidades_de_escrita',
         'papel_na_empresa', 'e_admin_na', 'pode_escrever_na', 'e_dev_na')
 order by 1, 2;

-- (4) A PROVA DE CADA LOTE, SÓ CATÁLOGO: as 24 pelo NOME (tabela + policy), quantas já na forma da classe (o texto exato
--     esperado), quantas ainda com o piso, quantas fora das duas formas, e o md5 das policies que NÃO são as 24 (o "resto").
--     O texto esperado de cada uma está em docs/f72b-evidencias/A-censo/as-24.md (derivado do catálogo vivo).
--     Gerado na mesa (gera-bloco4.mjs) com os textos COM piso da base-0253 (= os dos dois bancos vivos: pol_md5 5cfcce34…,
--     piso_md5_textos 9e5df4f6…) e SEM piso da base-0257. Só contagens e hashes. Soma na_forma_conjunto + com_piso +
--     fora_das_formas = 24; fora_das_formas = 0; resto_md5 igual ao de antes (2a1b7f4d…, 38); o esperado de cada parada da
--     mesa: C-mesa/catalogo-por-lote.txt.
with k (tabela, policy, cmd, classe, q_com, c_com, q_sem, c_sem) as (values
    ('unidades_apelidos', 'admin insere apelido', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('unidades_apelidos', 'admin apaga apelido', 'DELETE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('tipos_item', 'admin insere tipo', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('tipos_item', 'admin atualiza tipo', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('motivos', 'admin insere', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('motivos', 'admin atualiza', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('motivos', 'admin apaga', 'DELETE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('kits_modelos', 'admin insere', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('kits_modelos', 'admin atualiza', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('kits_modelos', 'admin apaga', 'DELETE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('filiais', 'admin insere', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('filiais', 'admin atualiza', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('filiais', 'admin apaga', 'DELETE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('relatorios_gerados', 'operador gera', 'INSERT', 'escrita', null, $t$(( SELECT pode_escrever() AS pode_escrever) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))$t$),
    ('import_logs', 'leitura operador', 'SELECT', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('import_logs', 'operador insere', 'INSERT', 'admin', null, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('eventos_admin', 'admin le auditoria', 'SELECT', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('colaboradores', 'escrita cria colaborador', 'INSERT', 'escrita', null, $t$(( SELECT pode_escrever() AS pode_escrever) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))$t$),
    ('colaboradores', 'admin atualiza colaborador', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('itens', 'escrita cria item', 'INSERT', 'escrita', null, $t$(( SELECT pode_escrever() AS pode_escrever) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))$t$),
    ('itens', 'admin atualiza', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$),
    ('itens', 'admin apaga', 'DELETE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))$t$, null),
    ('anotacoes', 'operador anota', 'INSERT', 'escrita', null, $t$(( SELECT pode_escrever() AS pode_escrever) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita))))$t$, null, $t$(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))$t$),
    ('pendencias_item', 'pendencias_item admin reabre', 'UPDATE', 'admin', $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))) AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id,
    u.filial_id
   FROM unidades_de_escrita() u(empresa_id, filial_id))) AND (status = 'resolvida'::text))$t$, $t$(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))) AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id,
    u.filial_id
   FROM unidades_de_escrita() u(empresa_id, filial_id))) AND (status = 'aberta'::text))$t$, $t$((empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))) AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id,
    u.filial_id
   FROM unidades_de_escrita() u(empresa_id, filial_id))) AND (status = 'resolvida'::text))$t$, $t$((empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))) AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id,
    u.filial_id
   FROM unidades_de_escrita() u(empresa_id, filial_id))) AND (status = 'aberta'::text))$t$)
), pol as (
  select schemaname, tablename, policyname, cmd, roles, permissive, qual, with_check from pg_policies where schemaname in ('public', 'storage')
), m as (
  select k.*, p.policyname is not null as existe, p.cmd as cmd_vivo, p.roles::text as roles_vivo,
         (p.qual is not distinct from k.q_sem and p.with_check is not distinct from k.c_sem) as na_sem,
         (p.qual is not distinct from k.q_com and p.with_check is not distinct from k.c_com) as na_com
    from k left join pol p on p.schemaname = 'public' and p.tablename = k.tabela and p.policyname = k.policy
), f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as mm
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'
)
select
 (select count(*) from m where existe) as as24_existem,
 (select count(*) from m where existe and cmd_vivo = cmd and roles_vivo = '{authenticated}') as as24_cmd_e_to_iguais,
 (select count(*) from m where na_sem) as na_forma_conjunto,
 (select count(*) from m where na_com) as com_piso,
 (select count(*) from m where existe and not na_sem and not na_com) as fora_das_formas,
 (select string_agg(tabela || '/' || policy, ', ' order by tabela, policy) from m where na_sem) as ja_no_conjunto,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname))
    from pol where not exists (select 1 from k where pol.schemaname = 'public' and k.tabela = pol.tablename and k.policy = pol.policyname)) as resto_md5,
 (select count(*) from pol where not exists (select 1 from k where pol.schemaname = 'public' and k.tabela = pol.tablename and k.policy = pol.policyname)) as resto_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pol) as pol_md5,
 (select count(*) from pol where (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '\m(e_admin|pode_escrever|papel_atual)\(') as citam_tres,
 (select count(*) from f) as fn_n,
 (select count(*) from f where sd) as fn_secdef,
 (select md5(string_agg(concat_ws(E'\t', nome, args, sd, mm), E'\n' order by nome, args)) from f) as fn_md5,
 (select count(*) from f where nome in ('e_admin', 'pode_escrever', 'papel_atual')) as tres_existem,
 (select version || ' ' || name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 now() as medido_em;


-- (5) QUEM CHAMA AS TRÊS, NO BANCO (fatos 5 e 6). Candidatos por regex CRU (o lexer sem comentário classifica fora do
--     banco, sobre o texto de esquema devolvido): funções de qualquer esquema que não seja de sistema, views (e matviews),
--     gatilhos (pela função), regras, defaults de coluna, `cron.job` (se existir) e os hooks de banco do Supabase.
select 'funcao' as tipo, n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as objeto,
       p.prosrc as texto
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg_toast%' and n.nspname not like 'pg_temp%'
   and p.prosrc ~ '\m(e_admin|pode_escrever|papel_atual)\M'
union all
select 'view', schemaname || '.' || viewname, definition from pg_views
 where schemaname not in ('pg_catalog', 'information_schema') and definition ~ '\m(e_admin|pode_escrever|papel_atual)\M'
union all
select 'matview', schemaname || '.' || matviewname, definition from pg_matviews where definition ~ '\m(e_admin|pode_escrever|papel_atual)\M'
union all
select 'regra', schemaname || '.' || tablename || '.' || rulename, definition from pg_rules
 where schemaname not in ('pg_catalog') and definition ~ '\m(e_admin|pode_escrever|papel_atual)\M'
union all
select 'default', c.relname || '.' || a.attname, pg_get_expr(d.adbin, d.adrelid)
  from pg_attrdef d join pg_class c on c.oid = d.adrelid join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
 where pg_get_expr(d.adbin, d.adrelid) ~ '\m(e_admin|pode_escrever|papel_atual)\M'
union all
select 'check', conrelid::regclass::text || '.' || conname, pg_get_constraintdef(oid) from pg_constraint
 where pg_get_constraintdef(oid) ~ '\m(e_admin|pode_escrever|papel_atual)\M'
order by 1, 2;

-- (5b) Contagens do universo varrido (para provar que a busca viu alguma coisa), as extensões e os gatilhos que apontam para
--      as candidatas. `cron`/`pg_net`/`supabase_functions` só se existirem.
select (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg_toast%') as funcoes_varridas,
       (select string_agg(distinct n.nspname, ',' order by n.nspname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg_toast%') as esquemas_varridos,
       (select count(*) from pg_views where schemaname not in ('pg_catalog', 'information_schema')) as views_varridas,
       (select count(*) from pg_trigger where not tgisinternal) as gatilhos,
       (select string_agg(extname, ',' order by extname) from pg_extension) as extensoes,
       (select count(*) from information_schema.tables where table_schema = 'cron' and table_name = 'job') as tem_cron_job,
       (select count(*) from information_schema.tables where table_schema = 'supabase_functions' and table_name = 'hooks') as tem_hooks;

-- (6) O `pg_stat_statements` POR PAPEL para as três (fato 6 e a janela da Frente F): só papel, chamadas e número de formas —
--     NUNCA o texto. O PostgREST cita a função entre aspas (`"public"."e_admin"(`); as policies a citam sem aspas
--     (`e_admin()`), e um `select public.e_admin()` de script também. Por isso as duas formas: `rpc` (entre aspas, a chamada
--     pela API) e `qualquer` (palavra seguida de parêntese, todo statement de topo que a cite).
select jsonb_build_object(
  'agora', now(),
  'dealloc', (select dealloc from pg_stat_statements_info),
  'stats_reset', (select stats_reset from pg_stat_statements_info),
  'track', current_setting('pg_stat_statements.track', true),
  'por_papel', coalesce((
    select jsonb_agg(x order by x.nome, x.forma, x.papel) from (
      select n.nome, 'rpc' as forma, r.rolname as papel, sum(s.calls) as chamadas, count(*) as formas_de_statement
        from pg_stat_statements s join pg_roles r on r.oid = s.userid
        cross join (values ('e_admin'), ('pode_escrever'), ('papel_atual')) as n(nome)
       where s.query ~ ('"' || n.nome || '"\s*\(')
       group by n.nome, r.rolname
      union all
      select n.nome, 'qualquer', r.rolname, sum(s.calls), count(*)
        from pg_stat_statements s join pg_roles r on r.oid = s.userid
        cross join (values ('e_admin'), ('pode_escrever'), ('papel_atual')) as n(nome)
       where s.query ~ ('\m' || n.nome || '\M"?\s*\(')
       group by n.nome, r.rolname
    ) x), '[]'::jsonb)
) as janela;
