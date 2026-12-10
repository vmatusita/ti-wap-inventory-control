-- F72 — os instrumentos de catálogo e contagem do "antes", das provas de cada lote e do "depois" (SÓ LEITURA; só nome de
-- objeto, texto de esquema, configuração, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos.
-- Nenhum valor de linha, id, e-mail, nome, patrimônio ou a `amostra` das checagens sai daqui. O molde é
-- docs/f71-evidencias/instrumentos.sql (blocos 1 e 2, a mesma fórmula de hash).

-- (1) O "ANTES" NUMA LINHA: o catálogo de funções (contagem, definer, md5 do TSV nome/args/definer/md5(prosrc)), as
--     policies (contagem, md5 do catálogo inteiro e md5 do catálogo SEM as que citam o piso — o "resto", que não pode mudar),
--     as policies com o piso (contagem, textos distintos, formas, a lista por tabela/nome e o texto), o ledger.
with f as (
  select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
)
select
 (select count(*) from f) as fn_n,
 (select count(*) from f where sd) as fn_secdef,
 (select md5(string_agg(concat_ws(E'\t', nome, args, sd, m), E'\n' order by nome, args)) from f) as fn_md5,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage')) as pol_md5,
 (select count(*) from pg_policies where schemaname='public') as pol_public,
 (select count(*) from pg_policies where schemaname='storage') as pol_storage,
 (select count(*) from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as pol_piso,
 (select count(distinct coalesce(qual,'')) from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as pol_piso_textos_distintos,
 (select string_agg(distinct cmd || '/' || roles::text || '/wc=' || (with_check is not null)::text, ';') from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as pol_piso_formas,
 (select string_agg(tablename || ' / ' || policyname, ', ' order by tablename) from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as pol_piso_lista,
 (select min(qual) from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%')) as texto_piso,
 (select md5(string_agg(concat_ws(E'\t', schemaname, tablename, policyname, cmd, roles, permissive, md5(coalesce(qual, '')), md5(coalesce(with_check, ''))), E'\n' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','storage') and not (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as pol_md5_resto,
 (select count(*) from pg_policies where schemaname='public' and cmd='SELECT') as sel_public,
 (select count(*) from public.empresas) as empresas_n,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select version || ' ' || name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo,
 current_setting('server_version') as pg, public.rotulo_de_ambiente() as rotulo, now() as medido_em;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *) — e a 14ª, medida como o
--     DONO pela mesma regra do corpo de `dev_checagem_login_divergente()` (0246).
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens,
 (select count(*) from auth.users u where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false)) as login_divergente_14a,
 now() as medido_em;

-- (3) OS CORPOS QUE NÃO PODEM MUDAR (fato 5): papel_atual, os conjuntos, e_plataforma, e_admin, pode_escrever — md5 do
--     corpo e do comentário. Comparados aos calculados dos ARQUIVOS (0224/0225/0062/0072; memória "corpo vivo diverge do
--     arquivo").
select p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef, p.provolatile, p.proconfig,
       md5(p.prosrc) m, length(p.prosrc) len, md5(coalesce(obj_description(p.oid,'pg_proc'),'')) cm
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('papel_atual','empresas_do_membro','e_plataforma','e_admin','pode_escrever',
                                             'empresas_de_admin','empresas_de_escrita','papel_na_empresa')
 order by 1;

-- (4) A PROVA DE CADA LOTE, SÓ CATÁLOGO: quantas das 19 já estão na forma do recorte, quantas ainda têm o piso, se alguma
--     está fora das duas formas, e o md5 das policies que NÃO são as 19 (o "resto" — tem de ficar igual ao do antes,
--     6bfbf8ab162e134c4ed65fe1578ee35f nos dois bancos em 10/12/2026). As 19 se reconhecem pelo NOME (tabela + policy), não
--     pelo texto, para que uma forma inesperada apareça como "fora".
with dezenove(tabela, policy) as (values
  ('anotacoes','leitura operador'), ('ativos','leitura operador'), ('colaboradores','leitura operador'),
  ('filiais','leitura operador'), ('import_prefixos_patrimonio','leitura operador'),
  ('import_termos_categoria','leitura operador'), ('import_termos_estado','leitura operador'),
  ('itens','leitura operador'), ('kits_modelos','leitura operador'), ('lancamentos_item','leitura operador'),
  ('membros','leitura operador'), ('motivos','leitura operador'), ('movimentacoes','leitura operador'),
  ('operador_filiais','leitura operador'), ('pendencias_item','pendencias_item leitura operador'),
  ('relatorios_gerados','leitura operador'), ('termos_gerados','leitura operador'), ('tipos_item','leitura operador'),
  ('unidades_apelidos','leitura operador')
), alvo as (
  select d.tabela, p.qual, p.with_check, p.cmd, p.roles, p.permissive
    from dezenove d left join pg_policies p
      on p.schemaname = 'public' and p.tablename = d.tabela and p.policyname = d.policy
)
select
 (select count(*) from alvo where qual is not null) as as_19_existem,
 (select count(*) from alvo where qual = '(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))'
                              and with_check is null and cmd = 'SELECT' and roles = '{authenticated}' and permissive = 'PERMISSIVE') as na_forma_do_recorte,
 (select count(*) from alvo where qual = '((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro))))'
                              and with_check is null and cmd = 'SELECT' and roles = '{authenticated}' and permissive = 'PERMISSIVE') as com_o_piso,
 (select coalesce(string_agg(tabela, ',' order by tabela), '') from alvo where qual = '(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))') as tabelas_sem_piso,
 (select count(*) from pg_policies where schemaname in ('public','storage') and (coalesce(qual,'') ilike '%papel_atual%' or coalesce(with_check,'') ilike '%papel_atual%')) as citam_papel_atual,
 (select count(*) from pg_policies where schemaname in ('public','storage')) as pol_n,
 (select md5(string_agg(concat_ws(E'\t', p.schemaname, p.tablename, p.policyname, p.cmd, p.roles, p.permissive, md5(coalesce(p.qual, '')), md5(coalesce(p.with_check, ''))), E'\n' order by p.schemaname, p.tablename, p.policyname))
    from pg_policies p
   where p.schemaname in ('public','storage')
     and not exists (select 1 from dezenove d where p.schemaname = 'public' and p.tablename = d.tabela and p.policyname = d.policy)) as pol_md5_resto,
 (select md5(string_agg(concat_ws(E'\t', nome, args, sd, m), E'\n' order by nome, args))
    from (select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as sd, md5(p.prosrc) as m
            from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f') f) as fn_md5,
 (select version || ' ' || name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo,
 public.rotulo_de_ambiente() as rotulo, now() as medido_em;
