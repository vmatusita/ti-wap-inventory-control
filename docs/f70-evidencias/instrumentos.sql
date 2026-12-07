-- F70 — os instrumentos de catálogo e contagem do censo e do "antes" (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, cargo, contagem, plano e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum
-- valor de linha, id, e-mail, nome, rótulo de senha, hash de senha ou a `amostra` das checagens sai daqui.
--
-- Estado: escritos e validados em 07/12/2026, na run bloqueada pela F69B aberta (PLAN-F70.md §0). O "antes" do apply é
-- REFEITO na run de execução, depois do fecho da F69B (a contração 0230 muda memberships, vínculos e o catálogo), com
-- estes mesmos blocos. O molde é docs/f69b-evidencias/instrumentos.sql.

-- (1) o catálogo numa linha: funções (md5 do TSV nome/args/definer/md5(prosrc)/ACL), policies (md5 de qual/with_check),
--     os índices das cinco tabelas de lista, a view v_estoque_atual (definição, opções, ACL) e o ledger.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
         p.proacl, p.proowner
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
),
l as (
  select concat_ws(E'\t', f.nome, f.args, f.sd, f.m,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='authenticated')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='service_role')))::int) as linha,
    f.nome, f.args, f.sd
  from f
),
i as (
  select c.relname as tabela, ic.relname as indice, pg_get_indexdef(ix.indexrelid) as def
    from pg_index ix
    join pg_class c on c.oid = ix.indrelid
    join pg_class ic on ic.oid = ix.indexrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname in ('movimentacoes','ativos','lancamentos_item','eventos_admin','import_logs')
)
select
 (select count(*) from l) as fn_n,
 (select count(*) from l where sd) as fn_secdef,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l) as fn_md5,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select jsonb_object_agg(t, n) from (select tabela as t, count(*) as n from i group by tabela) x) as indices_por_tabela,
 (select md5(string_agg(tabela || E'\t' || indice || E'\t' || def, E'\n' order by tabela, indice)) from i) as indices_md5,
 (select md5(pg_get_viewdef('public.v_estoque_atual'::regclass)) ) as v_estoque_def_md5,
 (select c.reloptions::text from pg_class c where c.oid = 'public.v_estoque_atual'::regclass) as v_estoque_opcoes,
 (select c.relacl::text from pg_class c where c.oid = 'public.v_estoque_atual'::regclass) as v_estoque_acl,
 (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.v_estoque_atual'::regclass and a.attnum > 0 and not a.attisdropped) as v_estoque_colunas,
 (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ '^contexto') as funcoes_contexto,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (2) os índices das cinco tabelas com o uso desde o último reset de estatística (o consumidor de cada antigo, 07/12-3).
select s.relname as tabela, s.indexrelname as indice, s.idx_scan,
       regexp_replace(pg_get_indexdef(s.indexrelid), '^CREATE (UNIQUE )?INDEX \S+ ON public\.\S+ USING btree ', '') as colunas
  from pg_stat_user_indexes s
 where s.schemaname = 'public' and s.relname in ('movimentacoes','ativos','lancamentos_item','eventos_admin','import_logs')
 order by s.relname, s.indexrelname;

-- (3) as 13 checagens — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *)
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens, now() as medido_em;

-- (4) A VISÃO DA EMPRESA CONTA A CONTA (Frente A; o molde é o bloco (7) da F69B e scripts/perf/conta-a-conta.mjs): um `do`
--     que termina SEMPRE em raise exception, com transaction_read_only; o BANCO confirma o alvo (rotulo_de_ambiente():
--     'desenvolvimento' no ensaio, NULL em produção). As contas vivas (auth.users com perfil não arquivado — as da
--     plataforma inclusive) são lidas como o DONO; depois, como `authenticated`, com as claims de CADA conta, o VETOR:
--       pne  = papel_na_empresa(<a WAP>)       — o cargo que a função do contexto tem de devolver na WAP
--       plat = e_plataforma()
--       em   = count(empresas_do_membro())     — quantas empresas a conta alcança (a função do contexto lista estas)
--       wap  = a WAP está em empresas_do_membro()  — a primeira (e única) escolhida de hoje
--       fil  = count(filiais) que a RLS mostra; fa = só as ativas — o que `listarFiliais` lê hoje
--       ue   = count(unidades_de_escrita())
--     Sai: o número de contas, o md5 da lista POSICIONAL de vetores (as contas na ordem do id, que não sai) e o histograma
--     (vetor → quantas contas). Nenhum id, e-mail ou nome. Troque v_alvo por 'ensaio' ou 'producao' — o banco recusa o
--     outro. Na run de execução, o mesmo bloco ganha a coluna `ctx` (a resposta da função do contexto com nulo, com um
--     uuid que não é empresa e com a WAP) e a comparação "ctx = pne, uma alcançável, a WAP escolhida".
do $f70$
declare
  v_alvo   constant text := 'producao';
  v_rotulo text;
  v_wap    uuid;
  v_uids   uuid[];
  v_uid    uuid;
  v_vet    text;
  v_vets   text[] := '{}';
begin
  perform set_config('transaction_read_only', 'on', true);
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F70_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  select array_agg(u.id order by u.id) into v_uids
    from auth.users u join public.profiles p on p.id = u.id
   where p.excluido_em is null;

  perform set_config('role', 'authenticated', true);
  foreach v_uid in array coalesce(v_uids, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_vet := concat_ws('|',
      'pne=' || coalesce(public.papel_na_empresa(v_wap)::text, '-'),
      'plat=' || coalesce(public.e_plataforma()::text, '-'),
      'em=' || (select count(*) from public.empresas_do_membro()),
      'wap=' || (v_wap in (select public.empresas_do_membro()))::text,
      'fil=' || (select count(*) from public.filiais),
      'fa=' || (select count(*) from public.filiais f where f.ativo),
      'ue=' || (select count(*) from public.unidades_de_escrita()));
    v_vets := v_vets || v_vet;
  end loop;

  raise exception 'F70_VISAO %', jsonb_build_object(
    'alvo', v_alvo,
    'contas', coalesce(array_length(v_uids, 1), 0),
    'md5', md5(array_to_string(v_vets, E'\n')),
    'histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_vets) as v group by v) as h),
    'medido_em', now());
end $f70$;

-- (5) OS PLANOS DAS CINCO LISTAS (07/12-3), como `authenticated`, com as claims de UMA conta viva de cargo admin ou dev na
--     WAP (a primeira pela ordem do id, que não sai). EXPLAIN SEM analyze (nada executa) de cada lista na forma de hoje
--     (sem a empresa) e na forma da F70 (com a igualdade `empresa_id = <a WAP>`). Sai só o esqueleto do plano: os nós em
--     pré-ordem com o índice de cada varredura, e se há Sort. O mesmo `do` com raise exception e transaction_read_only.
--     As consultas reproduzem a ORDEM e o LIMITE das listas do app (PLAN-F70.md §4): a seleção de colunas não muda o plano
--     de ordem.
do $f70p$
declare
  v_alvo   constant text := 'producao';
  v_rotulo text;
  v_wap    uuid;
  v_uid    uuid;
  v_q      text[];
  v_nome   text[];
  v_k      int;
  v_plano  json;
  v_saida  jsonb := '{}';
begin
  perform set_config('transaction_read_only', 'on', true);
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F70_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  select u.id into v_uid
    from auth.users u
    join public.profiles p on p.id = u.id and p.excluido_em is null
    join public.membros m on m.profile_id = u.id and m.empresa_id = v_wap and m.ativo and m.papel in ('admin', 'dev')
   order by u.id limit 1;
  if v_uid is null then
    raise exception 'F70_PLANOS_SEM_CONTA';
  end if;

  v_nome := array[
    'mov_hoje', 'mov_f70',
    'ativos_hoje', 'ativos_f70',
    'lanc_hoje', 'lanc_f70',
    'eventos_hoje', 'eventos_f70',
    'import_hoje', 'import_f70'];
  v_q := array[
    'select id from public.movimentacoes order by data desc, ordem desc limit 30',
    format('select id from public.movimentacoes where empresa_id = %L order by data desc, ordem desc limit 30', v_wap),
    'select id from public.ativos order by updated_at desc, id asc limit 50',
    format('select id from public.ativos where empresa_id = %L order by updated_at desc, id asc limit 50', v_wap),
    'select id from public.lancamentos_item order by created_at desc, id desc limit 30',
    format('select id from public.lancamentos_item where empresa_id = %L order by created_at desc, id desc limit 30', v_wap),
    'select id from public.eventos_admin order by quando desc, id desc limit 25',
    format('select id from public.eventos_admin where empresa_id = %L order by quando desc, id desc limit 25', v_wap),
    'select id from public.import_logs order by created_at desc limit 50',
    format('select id from public.import_logs where empresa_id = %L order by created_at desc limit 50', v_wap)];

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  for v_k in 1 .. array_length(v_q, 1) loop
    execute 'explain (format json) ' || v_q[v_k] into v_plano;
    v_saida := v_saida || jsonb_build_object(v_nome[v_k], (
      with recursive no(n, caminho) as (
        select (v_plano::jsonb -> 0 -> 'Plan'), '0'::text
        union all
        select c.value, no.caminho || '.' || lpad(c.ordinality::text, 2, '0')
          from no, jsonb_array_elements(coalesce(no.n -> 'Plans', '[]'::jsonb)) with ordinality as c(value, ordinality)
      )
      select jsonb_build_object(
        'nos', string_agg((n ->> 'Node Type') || coalesce('[' || (n ->> 'Index Name') || ']', ''), ' > ' order by caminho),
        'sort', bool_or((n ->> 'Node Type') in ('Sort', 'Incremental Sort')))
      from no));
  end loop;

  raise exception 'F70_PLANOS %', jsonb_build_object('alvo', v_alvo, 'planos', v_saida, 'medido_em', now());
end $f70p$;
