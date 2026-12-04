-- F69B — os instrumentos de catálogo e contagem do censo e do "antes" (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, cargo, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum valor de
-- linha, id, e-mail, nome, rótulo de senha, hash de senha ou a `amostra` das checagens sai daqui.
--
-- Estado: escritos e validados em 01/12/2026 (a run bloqueada pela F69 aberta — ver PLAN-F69B.md §0). O "antes" do apply
-- é REFEITO na run de execução, depois do fecho da F69, com estes mesmos blocos.

-- (1) o catálogo numa linha — o molde é o instrumento (1) da F69 (docs/f69-evidencias/instrumentos.sql), com os gatilhos
--     e as restrições de identidade (membros, profiles, operador_filiais, plataforma_admins) no lugar das colunas da F69.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
         left(md5(pg_get_functiondef(p.oid)), 10) as d, p.proacl, p.proowner, p.oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
),
l as (
  select concat_ws(E'\t', f.nome, f.args, f.sd, f.m, f.d,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='authenticated')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='service_role')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = 0))::int) as linha, f.nome, f.args, f.sd
  from f
)
select
 (select count(*) from l) as fn_n,
 (select count(*) from l where sd) as fn_secdef,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l) as fn_md5,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l where nome <> 'handle_new_user') as fn_md5_sem_handle,
 (select string_agg(nome||'('||args||')', '; ' order by nome) from l where split_part(linha, E'\t', 6) = '1') as anon_exec,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select md5(p.prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='handle_new_user') as handle_new_user_md5,
 (select string_agg(tgname||':'||tgenabled::text, ', ' order by tgname) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal) as gatilhos_auth_users,
 (select string_agg(t.tgrelid::regclass::text||'.'||t.tgname, ', ' order by 1) from pg_trigger t where t.tgrelid in ('public.membros'::regclass,'public.profiles'::regclass,'public.operador_filiais'::regclass,'public.plataforma_admins'::regclass) and not t.tgisinternal) as gatilhos_identidade,
 (select string_agg(conrelid::regclass::text||'.'||conname||':'||contype::text, ', ' order by 1) from pg_constraint where conrelid in ('public.membros'::regclass,'public.plataforma_admins'::regclass,'public.operador_filiais'::regclass)) as restricoes_identidade,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (1b) as funções FORA DA FASE — a mesma linha TSV do (1), sem as 17 que a fase recria e sem a nova da 0230: o md5 tem de
--      ficar o mesmo do "antes" (503480b5…, 116 funções) depois de CADA apply. Escrito na run de execução (04/12, 12:40) a
--      partir da descrição do "antes"; reproduz o 503480b5… medido às 10:41 antes de qualquer apply (a prova de que é a
--      mesma régua). E o md5(prosrc) + md5(comentário) das 17 recriadas, para comparar com md5-esperado.txt.
with r as (select rolname, oid from pg_roles where rolname in ('anon','authenticated','service_role')),
fase(nome) as (values ('e_plataforma'),('papel_atual'),('empresas_do_membro'),('empresas_de_escrita'),('empresas_de_admin'),
  ('unidades_de_escrita'),('perfis_de_colegas'),('existe_outro_admin_ativo'),('exigir_gestao_de'),('vincular_conta'),
  ('profiles_guarda_dev'),('dev_checagens_integridade'),('ultima_migracao_aplicada'),('checagens_integridade_resumo'),
  ('ledger_de_migracoes'),('checagens_integridade_nucleo'),('membros_guarda_dev'),('plataforma_admins_fora_de_membros')),
f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m,
         left(md5(pg_get_functiondef(p.oid)), 10) as d, p.proacl, p.proowner, p.oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
),
l as (
  select concat_ws(E'\t', f.nome, f.args, f.sd, f.m, f.d,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='anon')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='authenticated')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = (select oid from r where rolname='service_role')))::int,
    (exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) x where x.privilege_type = 'EXECUTE' and x.grantee = 0))::int) as linha, f.nome, f.args
  from f
)
select
 (select count(*) from l where nome not in (select nome from fase)) as fora_n,
 (select md5(string_agg(linha, E'\n' order by nome, args)) from l where nome not in (select nome from fase)) as fora_md5,
 (select jsonb_object_agg(f.nome, jsonb_build_object('prosrc', md5(p.prosrc), 'coment', md5(coalesce(obj_description(p.oid, 'pg_proc'), '')),
          'sd', p.prosecdef, 'acl', p.proacl::text))
    from fase f join pg_proc p on p.proname = f.nome join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public') as fase,
 now() as medido_em;

-- (2) o censo das FUNÇÕES (fatos 6 a 8): toda função de public cujo corpo cita o vocabulário da fase, com o que cita e os
--     gatilhos que a usam. Só nome, assinatura e rótulo. (Rodado em produção às 13:48; a forma do ensaio é a mesma — o
--     md5 do TSV de funções é o mesmo nos dois bancos, (1).)
with f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, p.prosrc s,
         (select string_agg(t.tgrelid::regclass::text||'.'||t.tgname, ',') from pg_trigger t where t.tgfoid = p.oid and not t.tgisinternal) as gatilhos
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
)
select nome, args, sd,
  concat_ws(',',
    case when s ~ '\mmembros\M' then 'membros' end,
    case when s ~ '''dev''' then 'dev' end,
    case when s ~ '\mpapel_atual\s*\(' then 'papel_atual' end,
    case when s ~ '\me_plataforma\s*\(' then 'e_plataforma' end,
    case when s ~ '\mplataforma_admins\M' then 'plataforma_admins' end,
    case when s ~ '\mempresa_legada\s*\(' then 'empresa_legada' end,
    case when s ~ '\me_admin\s*\(' then 'e_admin' end,
    case when s ~ '\mpode_escrever\s*\(' then 'pode_escrever' end,
    case when s ~ '\mempresas_do_membro\s*\(' then 'emp_membro' end,
    case when s ~ '\mempresas_de_escrita\s*\(' then 'emp_escrita' end,
    case when s ~ '\mempresas_de_admin\s*\(' then 'emp_admin' end,
    case when s ~ '\munidades_de_escrita\s*\(' then 'unid_escrita' end,
    case when s ~ '\mperfis_de_colegas\s*\(' then 'perfis_colegas' end,
    case when s ~ '\mpapel_na_empresa\s*\(' then 'papel_na_empresa' end,
    case when s ~ '\me_dev_na\s*\(' then 'e_dev_na' end,
    case when s ~ '\me_admin_na\s*\(' then 'e_admin_na' end,
    case when s ~ '\me_dev\s*\(' then 'e_dev' end,
    case when s ~ '\mexiste_outro_admin_ativo\s*\(' then 'existe_outro_admin' end,
    case when s ~ '\moperador_filiais\M' then 'operador_filiais' end
  ) as cita, gatilhos
from f
where s ~ '\mmembros\M|''dev''|\mpapel_atual\s*\(|\me_plataforma\s*\(|\mplataforma_admins\M|\mempresa_legada\s*\(|\me_admin\s*\(|\mpode_escrever\s*\(|\mempresas_do_membro\s*\(|\mempresas_de_escrita\s*\(|\mempresas_de_admin\s*\(|\munidades_de_escrita\s*\(|\mperfis_de_colegas\s*\(|\mpapel_na_empresa\s*\(|\me_dev_na\s*\(|\me_admin_na\s*\(|\me_dev\s*\(|\mexiste_outro_admin_ativo\s*\(|\moperador_filiais\M'
order by nome, args;

-- (3) o censo das POLICIES (fato 9): as 62 de public + storage, com a função que decide cada uma. Só nome e rótulo.
with p as (select schemaname, tablename, policyname, cmd, roles::text r, coalesce(qual,'')||' ¦ '||coalesce(with_check,'') s from pg_policies where schemaname in ('public','storage'))
select schemaname||'.'||tablename as tabela, policyname, cmd, r,
  concat_ws(',',
    case when s ~ '\mpapel_atual\s*\(' then 'papel_atual' end,
    case when s ~ '\me_admin\s*\(' then 'e_admin' end,
    case when s ~ '\mpode_escrever\s*\(' then 'pode_escrever' end,
    case when s ~ '\mempresas_do_membro\s*\(' then 'emp_membro' end,
    case when s ~ '\mempresas_de_escrita\s*\(' then 'emp_escrita' end,
    case when s ~ '\mempresas_de_admin\s*\(' then 'emp_admin' end,
    case when s ~ '\munidades_de_escrita\s*\(' then 'unid_escrita' end,
    case when s ~ '\mperfis_de_colegas\s*\(' then 'perfis_colegas' end,
    case when s ~ '\me_admin_na\s*\(' then 'e_admin_na' end,
    case when s ~ '\me_dev_na\s*\(' then 'e_dev_na' end,
    case when s ~ '\me_plataforma\s*\(' then 'e_plataforma' end,
    case when s ~ '\mpapel_na_empresa\s*\(' then 'papel_na_empresa' end,
    case when s ~ '\mpode_escrever_unidade\s*\(' then 'pode_escr_unid' end,
    case when s ~ '\mpode_escrever_arquivo_termo\s*\(' then 'pode_escr_arq_termo' end,
    case when s ~ '\mpode_ler_arquivo_termo\s*\(' then 'pode_ler_arq_termo' end,
    case when s ~ '\mauth\.uid\s*\(' then 'auth.uid' end,
    case when s ~ '\mmembros\M' then 'membros' end
  ) as decide
from p order by 1,2;

-- (4) as identidades (fatos 3 e 4) — só contagem
select jsonb_build_object(
 'empresas', (select count(*) from public.empresas),
 'perfis', (select count(*) from public.profiles),
 'perfis_arquivados', (select count(*) from public.profiles where excluido_em is not null),
 'contas_auth', (select count(*) from auth.users),
 'contas_banidas_agora', (select count(*) from auth.users where banned_until > now()),
 'memberships', (select count(*) from public.membros),
 'por_cargo_situacao', (select jsonb_object_agg(k, n) from (select m.papel::text || case when m.ativo then '' else '_inativo' end as k, count(*) as n from public.membros m group by 1) x),
 'perfis_sem_membership', (select count(*) from public.profiles p where not exists (select 1 from public.membros m where m.profile_id = p.id)),
 'plataforma_admins', (select count(*) from public.plataforma_admins),
 'plataforma_que_e_dev', (select count(*) from public.plataforma_admins pa where exists (select 1 from public.membros m where m.profile_id = pa.profile_id and m.papel = 'dev')),
 'plataforma_membros_total', (select count(*) from public.membros m where m.profile_id in (select profile_id from public.plataforma_admins)),
 'plataforma_perfil_arquivado', (select count(*) from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id where p.excluido_em is not null),
 'plataforma_com_conta_auth', (select count(*) from public.plataforma_admins pa join auth.users u on u.id = pa.profile_id),
 'plataforma_nunca_entrou', (select count(*) from public.plataforma_admins pa join auth.users u on u.id = pa.profile_id where u.last_sign_in_at is null),
 'plataforma_banida', (select count(*) from public.plataforma_admins pa join auth.users u on u.id = pa.profile_id where u.banned_until > now()),
 'dev_fora_da_plataforma', (select count(*) from public.membros m where m.papel = 'dev' and m.profile_id not in (select profile_id from public.plataforma_admins)),
 'vinculos_filial', (select count(*) from public.operador_filiais),
 'vinculos_filial_de_dev', (select count(*) from public.operador_filiais vf join public.membros m on m.id = vf.membro_id where m.papel = 'dev'),
 'vinculos_filial_da_plataforma', (select count(*) from public.operador_filiais vf where vf.usuario_id in (select profile_id from public.plataforma_admins)),
 'filiais', (select count(*) from public.filiais),
 'admins_ativos_wap_conta_viva', (select count(*) from public.membros m join public.profiles p on p.id=m.profile_id join auth.users u on u.id = m.profile_id where m.papel='admin' and m.ativo and p.excluido_em is null and m.empresa_id = public.empresa_legada()),
 'backups_migration', (select count(*) from public.backups_migration),
 'eventos_admin', (select count(*) from public.eventos_admin)
) as identidades, now() as medido_em;

-- (5) A AUTORIA DA PLATAFORMA, por FK (fato 5), e a LEGIBILIDADE DOS AUTORES pelas três regras — só contagem por
--     tabela.coluna. Um único statement (query_to_xml), sem SQL gerado em duas idas.
--       com_autor               linhas com a coluna preenchida
--       da_plataforma           linhas cujo autor está em plataforma_admins
--       fora_da_empresa_hoje    autor que não é membro da empresa DA LINHA (a regra da F69: 0 enquanto a plataforma é membro)
--       fora_sem_dev            o mesmo, ignorando as memberships 'dev' (= o que ficaria ilegível se a membership saísse
--                               sem a decisão 01/12-6)
--       ilegivel_com_a_regra_nova  fora_sem_dev menos os perfis de plataforma_admins, ARQUIVADOS INCLUSIVE (a decisão 01/12-6
--                               e a decisão 3 do PLAN, o ramo 3 de perfis_de_colegas) — tem de ser 0. A medição de 01/12
--                               rodou com o filtro "perfil vivo" (revisão F16 o tirou depois): com 0 perfil de plataforma
--                               arquivado, as duas formas dão o mesmo número (0).
with fk as (
  select c.conrelid::regclass::text as tabela, a.attname as coluna,
         exists (select 1 from pg_attribute e where e.attrelid = c.conrelid and e.attname = 'empresa_id' and not e.attisdropped) as tem_empresa
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
   where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and array_length(c.conkey, 1) = 1
)
select tabela, coluna, tem_empresa,
  (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s where %I is not null', tabela, coluna), false, true, '')))[1]::text::bigint as com_autor,
  (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s where %I in (select pa.profile_id from public.plataforma_admins pa)', tabela, coluna), false, true, '')))[1]::text::bigint as da_plataforma,
  case when tem_empresa then (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s t where t.%I is not null and not exists (select 1 from public.membros m where m.profile_id = t.%I and m.empresa_id = t.empresa_id)', tabela, coluna, coluna), false, true, '')))[1]::text::bigint end as fora_da_empresa_hoje,
  case when tem_empresa then (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s t where t.%I is not null and not exists (select 1 from public.membros m where m.profile_id = t.%I and m.empresa_id = t.empresa_id and m.papel <> ''dev'')', tabela, coluna, coluna), false, true, '')))[1]::text::bigint end as fora_sem_dev,
  case when tem_empresa then (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s t where t.%I is not null and not exists (select 1 from public.membros m where m.profile_id = t.%I and m.empresa_id = t.empresa_id and m.papel <> ''dev'') and not exists (select 1 from public.plataforma_admins pa where pa.profile_id = t.%I)', tabela, coluna, coluna, coluna), false, true, '')))[1]::text::bigint end as ilegivel_com_a_regra_nova
from fk order by 1, 2;

-- (6) as 13 checagens — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *)
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens, now() as medido_em;

-- (7) A VISÃO CONTA A CONTA (decisão 8) — o molde é o bloco da F66 (scripts/perf/conta-a-conta.mjs) e o da leitura de perfis
--     da F69: um `do` que termina SEMPRE em raise exception, com transaction_read_only; o BANCO confirma o alvo
--     (rotulo_de_ambiente(): 'desenvolvimento' no ensaio, NULL em produção); as contas, as tabelas e os totais lidos como
--     o DONO; depois, como `authenticated`, com as claims de CADA conta viva (auth.users com perfil não arquivado — as da
--     plataforma inclusive), o VETOR da conta:
--       papel_atual() · e_plataforma() · papel_na_empresa(<a WAP>) · e_admin() · pode_escrever() · a contagem de
--       empresas_do_membro() / empresas_de_escrita() / empresas_de_admin() / unidades_de_escrita() / perfis_de_colegas() ·
--       e, em CADA tabela de public com policy de SELECT para authenticated (mais storage.objects, bucket a bucket), a
--       CLASSE do que ela enxerga: v (a tabela está vazia), T (= o total como o dono), 0, ou o número exato (só quando
--       nem tudo nem nada) ·
--       e ileg = os AUTORES ILEGÍVEIS para quem lê a linha: nas linhas que ela enxerga, quantas têm o autor (as FKs de
--       public para profiles em tabela com empresa_id) cujo perfil ela NÃO enxerga.
--     A classe, e não o número, é o que se compara entre o antes e o depois: o acervo anda (a WAP opera o dia inteiro) e a
--     contração tira 2 linhas de membros e 6 de operador_filiais — o "T" continua "T".
--     Sai: o número de contas e de tabelas, o md5 da lista POSICIONAL de vetores (as contas na ordem do id, que não sai),
--     o md5 curto de cada posição e o histograma dos vetores (vetor → quantas contas). Nenhum id, e-mail ou nome.
--     Troque v_alvo por 'ensaio' ou 'producao' — o banco recusa o outro.
do $f69b$
declare
  v_alvo   constant text := 'producao';
  v_rotulo text;
  v_wap    uuid;
  v_tabs   text[];
  v_tot    bigint[];
  v_total  bigint;
  v_bkts   text[];
  v_btot   bigint[];
  v_fktab  text[];
  v_fkcol  text[];
  v_uids   uuid[];
  v_uid    uuid;
  v_k      int;
  v_n      bigint;
  v_ileg   bigint;
  v_vet    text;
  v_vets   text[] := '{}';
  v_parc   jsonb := '{}';
begin
  perform set_config('transaction_read_only', 'on', true);
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F69B_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  -- as tabelas: public com policy de SELECT/ALL para authenticated (ou public), do catálogo — nunca de lista
  select array_agg(x.t order by x.t) into v_tabs
    from (select distinct p.tablename::text as t from pg_policies p
           where p.schemaname = 'public' and p.cmd in ('SELECT', 'ALL')
             and (p.roles @> array['authenticated']::name[] or p.roles @> array['public']::name[])) as x;
  v_tot := '{}';
  for v_k in 1 .. coalesce(array_length(v_tabs, 1), 0) loop
    execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;
    v_tot := v_tot || v_total;
  end loop;
  -- storage.objects por bucket (do catálogo de buckets; o total de cada um como o dono)
  select array_agg(b.id::text order by b.id) into v_bkts from storage.buckets b;
  v_btot := '{}';
  for v_k in 1 .. coalesce(array_length(v_bkts, 1), 0) loop
    select count(*) into v_total from storage.objects o where o.bucket_id = v_bkts[v_k];
    v_btot := v_btot || v_total;
  end loop;

  -- as FKs de autor: public → profiles, em tabela com empresa_id
  select array_agg(c.conrelid::regclass::text order by 1, 2), array_agg(a.attname::text order by 1, 2)
    into v_fktab, v_fkcol
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
   where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and array_length(c.conkey, 1) = 1
     and exists (select 1 from pg_attribute e where e.attrelid = c.conrelid and e.attname = 'empresa_id' and not e.attisdropped);

  -- as contas vivas (lidas como o dono: sob authenticated a RLS esconderia)
  select array_agg(u.id order by u.id) into v_uids
    from auth.users u join public.profiles p on p.id = u.id
   where p.excluido_em is null;

  -- daqui em diante, como authenticated
  perform set_config('role', 'authenticated', true);
  foreach v_uid in array v_uids loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_vet := concat_ws('|',
      'papel=' || coalesce(public.papel_atual()::text, '-'),
      'plat=' || coalesce(public.e_plataforma()::text, '-'),
      'pne=' || coalesce(public.papel_na_empresa(v_wap)::text, '-'),
      'adm=' || coalesce(public.e_admin()::text, '-'),
      'esc=' || coalesce(public.pode_escrever()::text, '-'),
      'em=' || (select count(*) from public.empresas_do_membro()),
      'ee=' || (select count(*) from public.empresas_de_escrita()),
      'ea=' || (select count(*) from public.empresas_de_admin()),
      'ue=' || (select count(*) from public.unidades_de_escrita()),
      'pc=' || (select count(*) from public.perfis_de_colegas()));
    for v_k in 1 .. coalesce(array_length(v_tabs, 1), 0) loop
      execute format('select count(*) from public.%I', v_tabs[v_k]) into v_n;
      v_vet := v_vet || '|' || v_tabs[v_k] || '=' ||
               case when v_tot[v_k] = 0 then 'v' when v_n = v_tot[v_k] then 'T' when v_n = 0 then '0' else 'P' end;
      if v_tot[v_k] <> 0 and v_n <> v_tot[v_k] and v_n <> 0 then
        v_parc := jsonb_set(v_parc, array[v_tabs[v_k]],
                  (select jsonb_agg(distinct x) from jsonb_array_elements(coalesce(v_parc -> v_tabs[v_k], '[]'::jsonb) || to_jsonb(v_n)) x));
      end if;
    end loop;
    for v_k in 1 .. coalesce(array_length(v_bkts, 1), 0) loop
      select count(*) into v_n from storage.objects o where o.bucket_id = v_bkts[v_k];
      v_vet := v_vet || '|storage.' || v_bkts[v_k] || '=' ||
               case when v_btot[v_k] = 0 then 'v' when v_n = v_btot[v_k] then 'T' when v_n = 0 then '0' else 'P' end;
      if v_btot[v_k] <> 0 and v_n <> v_btot[v_k] and v_n <> 0 then
        v_parc := jsonb_set(v_parc, array['storage.' || v_bkts[v_k]],
                  (select jsonb_agg(distinct x) from jsonb_array_elements(coalesce(v_parc -> ('storage.' || v_bkts[v_k]), '[]'::jsonb) || to_jsonb(v_n)) x));
      end if;
    end loop;
    v_ileg := 0;
    for v_k in 1 .. coalesce(array_length(v_fktab, 1), 0) loop
      execute format('select count(*) from %s t where t.%I is not null and not exists (select 1 from public.profiles p where p.id = t.%I)',
                     v_fktab[v_k], v_fkcol[v_k], v_fkcol[v_k]) into v_n;
      v_ileg := v_ileg + v_n;
    end loop;
    v_vet := v_vet || '|ileg=' || v_ileg;
    v_vets := v_vets || v_vet;
  end loop;

  raise exception 'F69B_VISAO %', jsonb_build_object(
    'alvo', v_alvo,
    'contas', coalesce(array_length(v_uids, 1), 0),
    'tabelas', coalesce(array_length(v_tabs, 1), 0),
    'buckets', coalesce(array_length(v_bkts, 1), 0),
    'fks_de_autor', coalesce(array_length(v_fktab, 1), 0),
    'md5', md5(array_to_string(v_vets, E'\n')),
    'posicoes', (select jsonb_agg(left(md5(v), 8) order by o) from unnest(v_vets) with ordinality as u(v, o)),
    'histograma', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_vets) as v group by v) as h),
    'parciais', v_parc,
    'medido_em', now());
end $f69b$;
