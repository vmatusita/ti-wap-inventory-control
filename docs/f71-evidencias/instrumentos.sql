-- F71 — os instrumentos de catálogo e contagem do "antes" e das provas (SÓ LEITURA; só nome de objeto, texto de esquema,
-- configuração, contagem e hash). Rodados pelo MCP da Supabase (`execute_sql`) nos dois bancos. Nenhum valor de linha, id,
-- e-mail, nome, patrimônio ou a `amostra` das checagens sai daqui. As DATAS de criação das empresas são configuração e
-- podem sair (ordem da F71). O molde é docs/f70c-evidencias/instrumentos.sql.

-- (1) O "ANTES" NUMA LINHA: o catálogo de funções (contagem, definer, md5 do TSV nome/args/definer/md5(prosrc)), as
--     policies (contagem e md5), as empresas (contagem e a DATA de criação de cada uma, na ordem da origem), as filiais
--     (total e ativas), a função da F71 (ausente antes do apply) e o ledger.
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
 (select count(*) from public.empresas) as empresas_n,
 (select string_agg(to_char(e.created_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), ',' order by e.created_at, e.id) from public.empresas e) as empresas_datas_sp,
 (select count(*) from public.filiais) as filiais_n,
 (select count(*) from public.filiais where ativo) as filiais_ativas,
 (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'versoes_visiveis_desde') as funcao_f71_n,
 (select count(*) from supabase_migrations.schema_migrations) as ledger_n,
 (select name from supabase_migrations.schema_migrations order by version desc limit 1) as ledger_ultimo_nome,
 current_setting('server_version') as pg, now() as medido_em;

-- (2) AS 13 CHECAGENS — SÓ chave e total (a coluna amostra traz VALORES REAIS: nunca select *) — e a 14ª, medida como o
--     DONO pela mesma regra do corpo de `dev_checagem_login_divergente()` (0246), que só a plataforma chama pela API.
select (select count(*) from public.checagens_integridade_nucleo()) as n_checagens,
 (select jsonb_object_agg(c.chave, c.total) from public.checagens_integridade_nucleo() c) as checagens,
 (select count(*) from auth.users u where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false)) as login_divergente_14a,
 now() as medido_em;
