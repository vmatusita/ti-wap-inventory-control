-- F70B — os instrumentos de catálogo e contagem do "antes" e das provas (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, cargo, contagem, plano e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum
-- valor de linha, id, e-mail, nome, rótulo de senha, hash de senha ou a `amostra` das checagens sai daqui. A marca da WAP
-- (`wap`, `WAP`, `#eda100`, 7) é configuração de esquema e pode sair. O molde é docs/f70-evidencias/instrumentos.sql.

-- (1) O CATÁLOGO numa linha: funções (md5 do TSV nome/args/definer/md5(prosrc)/EXECUTE de anon/authenticated/
--     service_role), policies (md5 de qual/with_check), o conjunto executável por anon, as colunas de `empresas`, as
--     funções ^contexto, as duas views de colaboradores (definição, opções, colunas), o md5 do corpo da porta e o ledger.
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
    f.nome, f.args, f.sd,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon'))) as anon
  from f
)
select
 (select count(*) from l) as fn_n,
 (select count(*) from l where sd) as fn_secdef,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l) as fn_md5,
 (select string_agg(nome || '(' || args || ')', ', ' order by nome, args) from l where anon) as anon_exec,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then '!' else '' end, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.empresas'::regclass and a.attnum > 0 and not a.attisdropped) as empresas_colunas,
 (select string_agg(c.conname, ',' order by c.conname) from pg_constraint c where c.conrelid = 'public.empresas'::regclass) as empresas_constraints,
 (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ '^contexto') as funcoes_contexto,
 (select md5(p.prosrc) from pg_proc p where p.oid = 'public.contexto_da_sessao(uuid)'::regprocedure) as contexto_md5,
 (select md5(p.prosrc) from pg_proc p where p.oid = 'public.relatorio_publico_dados(text,text,text,jsonb)'::regprocedure) as porta_md5,
 (select md5(pg_get_viewdef('public.v_colaboradores_textos'::regclass))) as v_textos_def_md5,
 (select md5(pg_get_viewdef('public.v_colaboradores_consolidacao'::regclass))) as v_consol_def_md5,
 (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.v_colaboradores_textos'::regclass and a.attnum > 0 and not a.attisdropped) as v_textos_colunas,
 (select c.reloptions::text || ' ' || coalesce(c.relacl::text, '-') from pg_class c where c.oid = 'public.v_colaboradores_textos'::regclass) as v_textos_opcoes_acl,
 (select c.reloptions::text || ' ' || coalesce(c.relacl::text, '-') from pg_class c where c.oid = 'public.v_colaboradores_consolidacao'::regclass) as v_consol_opcoes_acl,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *)
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens, now() as medido_em;

-- (3) A MARCA DA WAP (configuração de esquema; nenhuma outra empresa existe nos bancos vivos)
select count(*) as empresas,
       count(*) filter (where e.slug = 'wap' and e.nome = 'WAP' and e.cor_acento = '#eda100' and e.patrimonio_digitos = 7) as wap_marca_de_hoje,
       (select count(*) from unnest(public.empresas_com_modelo_de_termo()) x) as com_modelo_de_termo
  from public.empresas e;

-- (4) AS VIEWS DE COLABORADORES — contagem e hash do resultado ordenado, como o DONO (o conjunto inteiro; nenhuma linha
--     sai). É a sonda da 0144: o par (linhas, md5) antes e depois da partição tem de ser o mesmo.
select (select count(*) from public.v_colaboradores_textos) as textos_linhas,
       (select md5(string_agg(v::text, '|' order by v::text)) from public.v_colaboradores_textos v) as textos_md5,
       (select count(*) from public.v_colaboradores_consolidacao) as consol_linhas,
       (select md5(string_agg(v::text, '|' order by v::text)) from public.v_colaboradores_consolidacao v) as consol_md5,
       now() as medido_em;

-- (5) O CONTEXTO CONTA A CONTA (o molde do bloco (4) da F70): um `do` que termina SEMPRE em raise exception, com
--     transaction_read_only; o BANCO confirma o alvo (rotulo_de_ambiente(): 'desenvolvimento' no ensaio, NULL em
--     produção). As contas vivas (auth.users com perfil não arquivado — as da plataforma inclusive) são lidas como o
--     DONO; depois, como `authenticated`, com as claims de CADA conta, o VETOR da função do contexto:
--       n    = linhas de contexto_da_sessao(null)            (quantas empresas a conta alcança)
--       esc  = o slug da escolhida com nulo                   (a WAP: 'wap'; '-' se zero linhas)
--       pap  = o cargo na escolhida
--       forj = o slug da escolhida com um uuid que não é empresa (o forjado; tem de ser = esc)
--       wap  = o slug da escolhida pedindo a própria WAP
--     Na fase depois do apply, o MESMO bloco ganha a função nova (ctx2) e a comparação coluna a coluna.
--     Sai: o número de contas, o md5 da lista POSICIONAL de vetores (as contas na ordem do id, que não sai) e o
--     histograma. Nenhum id, e-mail ou nome. Troque v_alvo por 'ensaio' ou 'producao' — o banco recusa o outro.
do $f70b$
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
    raise exception 'F70B_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  select array_agg(u.id order by u.id) into v_uids
    from auth.users u join public.profiles p on p.id = u.id
   where p.excluido_em is null;

  perform set_config('role', 'authenticated', true);
  foreach v_uid in array coalesce(v_uids, '{}'::uuid[]) loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_vet := concat_ws('|',
      'n=' || (select count(*) from public.contexto_da_sessao(null)),
      'esc=' || coalesce((select c.slug from public.contexto_da_sessao(null) c where c.escolhida), '-'),
      'pap=' || coalesce((select c.papel::text from public.contexto_da_sessao(null) c where c.escolhida), '-'),
      'forj=' || coalesce((select c.slug from public.contexto_da_sessao('00000000-0000-4000-a000-0000000f70b0'::uuid) c where c.escolhida), '-'),
      'wap=' || coalesce((select c.slug from public.contexto_da_sessao(v_wap) c where c.escolhida), '-'));
    v_vets := v_vets || v_vet;
  end loop;

  raise exception 'F70B_CONTEXTO %', jsonb_build_object(
    'alvo', v_alvo,
    'contas', coalesce(array_length(v_uids, 1), 0),
    'md5', md5(array_to_string(v_vets, E'\n')),
    'histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_vets) as v group by v) as h),
    'medido_em', now());
end $f70b$;
