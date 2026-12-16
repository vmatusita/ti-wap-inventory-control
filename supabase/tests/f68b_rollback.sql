-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F68B (30/11/2026) — supabase/rollback/F68B-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F68B — a expansão 0213–0216 e a contração 0217):
--   rb0 antes: as três auxiliares de leitura existem, e relatorio_publico_dados tem os pedidos ler_* (k_leituras);
--   rb1 depois do F68B-desfaz.sql: o catálogo de public (funções com corpo, definer, search_path, EXECUTE e comentário;
--       tabelas, colunas, constraints, índices, gatilhos, grants de tabela) e as policies de public e storage são
--       EXATAMENTE os da cadeia até a 0212 — a "impressão de antes da 0213". A régua dessa impressão é o PRÓPRIO banco:
--       depois de medir, o roteiro roda o F68-desfaz.sql (a F68 sai) e reaplica a 0208–0212 — a reconstrução da cadeia
--       até a 0212 —, e as duas impressões têm de ser iguais (sem constante medida: o md5 do prosrc difere entre a mesa
--       e o CI para a mesma cadeia — o molde do f68_rollback.sql);
--   rb2 nenhuma das três auxiliares sobrou, e o corpo de dados não tem mais pedido ler_*; as duas peças da contração
--       (registrar_tentativa_senha, senha_tentativas) estão DE PÉ, como a 0025 as criou (o F68-desfaz.sql depois deste
--       volta o app à v1.75.0, que as chama);
--   rb3 rodar de novo é igual a rodar uma vez (idempotente);
--   rb4 reaplicar 0213–0217 devolve o catálogo de antes, byte a byte;
--   rb5 as linhas de senhas_acesso não mudam em nenhum passo (md5 das linhas);
--   rb6 o ledger não é reescrito;
--   rb7 as duas peças que o F68B-desfaz.sql RECRIA são as da PRÓPRIA 0025 — a régua independente (a do rb1 não as vê:
--       a reconstrução até a 0212 não as toca, e elas vêm do próprio desfaz): depois de medir, o roteiro derruba as duas e
--       roda a 0025, e as impressões das peças têm de ser iguais (achado da revisão adversarial da F68B);
--   rb8 o estado SÓ A EXPANSÃO (0213–0216 sem a 0217 — o de produção entre o apply e a contração, onde um rollback é mais
--       provável): o F68B-desfaz.sql devolve a impressão da cadeia até a 0212 E não toca as linhas de senha_tentativas
--       (uma linha FICTÍCIA de IP de documentação, 203.0.113.7, plantada antes; achado da revisão adversarial da F68B).
--
-- ⚠ A ordem real em produção é outra e está no cabeçalho do F68B-desfaz.sql: o revert do app e o deploy ANTES.
-- Tudo dentro de begin; … rollback;
-- =====================================================================================================================

begin;

create function pg_temp.f68b_impressao() returns text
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
           '|' || md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')) as x
      from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')),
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
      union all select 'restricoes:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from restricoes
      union all select 'indices:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from indices
      union all select 'gatilhos:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from gatilhos
      union all select 'policies:' || md5(coalesce(string_agg(x, ';' order by x collate "C"), '')) || ':' || count(*) from policies
    ) partes
$f$;

-- as três auxiliares, e os pedidos ler_* no corpo de dados
create function pg_temp.f68b_objetos() returns int
language sql as $f$
  select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('relatorio_publico_ler_ativos', 'relatorio_publico_ler_movimentacoes', 'relatorio_publico_ler_itens'))::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'relatorio_publico_dados' and p.prosrc like '%k_leituras%')::int
$f$;

-- a impressão SÓ das duas peças da contração: a função (corpo, definer, config, ACL, comentário) e a tabela (RLS, ACL,
-- comentário, colunas com default e not null, restrições)
create function pg_temp.f68b_impressao_pecas() returns text
language sql as $f$
  select md5(concat_ws(' # ',
    (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|' || md5(p.prosrc) || '|' ||
                       p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' ||
                       coalesce(p.proacl::text, 'null') || '|' || md5(coalesce(obj_description(p.oid, 'pg_proc'), '')), ';')
       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'registrar_tentativa_senha'),
    (select c.relname || '|' || c.relrowsecurity::text || '|' || coalesce(c.relacl::text, 'null') || '|' ||
            md5(coalesce(obj_description(c.oid, 'pg_class'), ''))
       from pg_class c where c.oid = to_regclass('public.senha_tentativas')),
    (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' ||
                       md5(coalesce(pg_get_expr(d.adbin, d.adrelid), '')), ';' order by a.attnum)
       from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = to_regclass('public.senha_tentativas') and a.attnum > 0 and not a.attisdropped),
    (select string_agg(k.conname || ':' || pg_get_constraintdef(k.oid), ';' order by k.conname)
       from pg_constraint k where k.conrelid = to_regclass('public.senha_tentativas'))
  ))
$f$;

-- as duas peças da contração (a 0025)
create function pg_temp.f68b_pecas() returns int
language sql as $f$
  select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'registrar_tentativa_senha')::int
       + (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace
             and c.relname = 'senha_tentativas' and c.relkind = 'r')::int
$f$;

create function pg_temp.f68b_senhas() returns text
language sql as $f$
  select md5(coalesce(string_agg(md5(t::text), '' order by t.id), '')) from public.senhas_acesso t
$f$;

-- o ANTES (a cadeia inteira, com a F68B)
select set_config('f68brb.antes', pg_temp.f68b_impressao(), true),
       set_config('f68brb.n_antes', pg_temp.f68b_objetos()::text, true),
       set_config('f68brb.senhas_antes', pg_temp.f68b_senhas(), true),
       set_config('f68brb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o rollback
-- v1.80.1 (08/12/2026): a 0235 e a 0236 por cima de tudo — o desfaz delas sai PRIMEIRO (a view da mesa volta ao corpo da 0191).
-- F70B (08/12/2026): a F70B por cima de tudo — o desfaz dela sai PRIMEIRO (a sigla, a marca da porta e as views de colaboradores por empresa).
-- F71 (09/12/2026): a 0248 por cima de tudo — o desfaz dela sai PRIMEIRO (a versoes_visiveis_desde).
-- F72 (10/12/2026): a revogação do piso (0249–0253) fica por cima de tudo — o desfaz dela sai ANTES do F71-desfaz.
\ir ../rollback/F73-desfaz.sql
\ir ../rollback/F72B-desfaz.sql
\ir ../rollback/F72-desfaz.sql
\ir ../rollback/F71-desfaz.sql
\ir ../rollback/F70C-desfaz.sql
\ir ../rollback/F70B-desfaz.sql
\ir ../rollback/v1.80.1-desfaz.sql
\ir ../rollback/F70-desfaz.sql
\ir ../rollback/F69B-1-desfaz-contracao.sql
\ir ../rollback/F69B-2-desfaz-expansao.sql
\ir ../rollback/F69-desfaz.sql
\ir ../rollback/F68B-desfaz.sql
select set_config('f68brb.depois1', pg_temp.f68b_impressao(), true),
       set_config('f68brb.n_depois1', pg_temp.f68b_objetos()::text, true),
       set_config('f68brb.pecas_depois1', pg_temp.f68b_pecas()::text, true),
       set_config('f68brb.senhas_depois1', pg_temp.f68b_senhas(), true);

-- de novo (idempotente) — sem as partes da F69B: o banco já está desfeito, e o F69B-2 RECUSA rodar depois do F69-desfaz
-- (a guarda de ordem, 04/12/2026: ele vem antes, nunca depois); a idempotência das duas partes é a do f69b_rollback.sql
\ir ../rollback/F69-desfaz.sql
\ir ../rollback/F68B-desfaz.sql
select set_config('f68brb.depois2', pg_temp.f68b_impressao(), true);

-- a RÉGUA da "impressão de antes da 0213": a F68 sai e volta (0208–0212) — a cadeia até a 0212, reconstruída
\ir ../rollback/F68-desfaz.sql
\ir ../migrations/0208_porta_base.sql
\ir ../migrations/0209_porta_sessoes.sql
\ir ../migrations/0210_porta_tentativas.sql
\ir ../migrations/0211_porta_gestao_senhas.sql
\ir ../migrations/0212_porta_publica.sql
select set_config('f68brb.ate_0212', pg_temp.f68b_impressao(), true);

-- a régua INDEPENDENTE das duas peças (rb7): as que o F68B-desfaz.sql recriou × as que a PRÓPRIA 0025 cria
select set_config('f68brb.pecas_do_desfaz', pg_temp.f68b_impressao_pecas(), true);
drop function public.registrar_tentativa_senha(text, integer, integer);
drop table public.senha_tentativas;
\ir ../migrations/0025_rate_limit_senha.sql
select set_config('f68brb.pecas_da_0025', pg_temp.f68b_impressao_pecas(), true);

-- o estado SÓ A EXPANSÃO (rb8): 0213–0216 sem a 0217, com uma linha FICTÍCIA no contador antigo; o desfaz não a toca
\ir ../migrations/0213_porta_leituras_ativos.sql
\ir ../migrations/0214_porta_leituras_movimentacoes.sql
\ir ../migrations/0215_porta_leituras_itens.sql
\ir ../migrations/0216_porta_publica_leituras.sql
insert into public.senha_tentativas (ip, tentativas, janela_fim) values ('203.0.113.7', 1, now() - interval '1 day');
select set_config('f68brb.n_so_expansao', pg_temp.f68b_objetos()::text, true),
       set_config('f68brb.pecas_so_expansao', pg_temp.f68b_pecas()::text, true);
-- sem as partes da F69B: a F69 (0218–0223) não foi reaplicada desde o F69-desfaz lá de cima, e o F69B-2 RECUSA nesse banco
-- (a guarda de ordem, 04/12/2026); o F69-desfaz é idempotente aqui
\ir ../rollback/F69-desfaz.sql
\ir ../rollback/F68B-desfaz.sql
select set_config('f68brb.depois_so_expansao', pg_temp.f68b_impressao(), true),
       set_config('f68brb.n_depois_so_expansao', pg_temp.f68b_objetos()::text, true),
       set_config('f68brb.linhas_so_expansao', (select count(*) from public.senha_tentativas where ip = '203.0.113.7')::text, true);
delete from public.senha_tentativas where ip = '203.0.113.7';

-- a reaplicação da F68B
\ir ../migrations/0213_porta_leituras_ativos.sql
\ir ../migrations/0214_porta_leituras_movimentacoes.sql
\ir ../migrations/0215_porta_leituras_itens.sql
\ir ../migrations/0216_porta_publica_leituras.sql
\ir ../migrations/0217_contracao_tentativas_senha.sql
-- F69 (01/12/2026): a cadeia do "antes" tem a F69 por cima (ela sai ANTES, em cada \ir do F69-desfaz acima); reaplicá-la
-- devolve o catálogo de antes, byte a byte (o ensaio da própria F69 é f69_rollback.sql)
\ir ../migrations/0218_empresa_dominios.sql
\ir ../migrations/0219_contas_por_empresa.sql
\ir ../migrations/0220_vinculo_por_convite.sql
\ir ../migrations/0221_leitura_de_perfis_por_colega.sql
\ir ../migrations/0222_handle_new_user_le_dominios.sql
\ir ../migrations/0223_contracao_handle_new_user.sql
-- F69B (04/12/2026): e a F69B por cima (sai ANTES, nos \ir do F69B-1/F69B-2 acima); reaplicá-la (expansão 0224–0229 e
-- contração 0230) devolve o catálogo de antes. Sem plataforma plantada a 0230 não apaga nada e não grava par algum.
\ir ../migrations/0224_plataforma_sem_membership.sql
\ir ../migrations/0225_piso_e_conjuntos_da_plataforma.sql
\ir ../migrations/0226_perfis_da_plataforma_legiveis.sql
\ir ../migrations/0227_ultimo_admin_sem_a_plataforma.sql
\ir ../migrations/0228_cargo_dev_da_plataforma.sql
\ir ../migrations/0229_observabilidade_sem_legada.sql
\ir ../migrations/0230_contracao_plataforma_fora_de_membros.sql
-- F70 (07/12/2026): e a F70 por cima (sai ANTES, nos \ir do F70-desfaz acima); reaplicá-la (0231–0234) devolve o catálogo de antes.
\ir ../migrations/0231_contexto_da_sessao.sql
\ir ../migrations/0232_indices_de_lista_por_empresa.sql
\ir ../migrations/0233_estoque_atual_com_filial.sql
\ir ../migrations/0234_fila_pendencias_com_filial.sql
-- v1.80.1 (08/12/2026): e a 0235 e a 0236 por cima (saem ANTES, no \ir do v1.80.1-desfaz acima).
\ir ../migrations/0235_mesa_empresa_por_unidade.sql
\ir ../migrations/0236_mesa_grupos_materializados.sql
-- F70B (08/12/2026): e a F70B por cima (sai ANTES, no \ir do F70B-desfaz acima); reaplicá-la (0237–0240) devolve o catálogo de antes.
\ir ../migrations/0237_empresa_sigla.sql
\ir ../migrations/0238_contexto_com_marca.sql
\ir ../migrations/0239_porta_marca.sql
\ir ../migrations/0240_colaboradores_por_empresa.sql
-- F70B (contração 0241, 08/12/2026): e a contração por último — a cadeia inteira termina SEM a contexto_da_sessao, como a do "antes".
\ir ../migrations/0241_contracao_contexto_da_sessao.sql
-- F70C (09/12/2026): a governança na tela (0242–0247) por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0242_membros_vinculo_encerrado.sql
\ir ../migrations/0243_gestao_recusa_encerrado.sql
\ir ../migrations/0244_dominios_por_tela.sql
\ir ../migrations/0245_tirar_e_reconvite.sql
\ir ../migrations/0246_login_desejado.sql
\ir ../migrations/0247_suporte_do_sistema.sql
-- F71 (09/12/2026): e a 0248 por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0248_versoes_por_empresa.sql
-- F72 (10/12/2026): e as 19 policies de leitura sem o piso por cima — a cadeia inteira, como a do "antes".
\ir ../migrations/0249_piso_revogado_vocabulario_do_import.sql
\ir ../migrations/0250_piso_revogado_vocabulario_do_cadastro.sql
\ir ../migrations/0251_piso_revogado_registros_e_vinculos.sql
\ir ../migrations/0252_piso_revogado_cadastros_do_acervo.sql
\ir ../migrations/0253_piso_revogado_movimento_do_acervo.sql
\ir ../migrations/0254_piso_de_cargo_revogado_vocabulario_i.sql
\ir ../migrations/0255_piso_de_cargo_revogado_vocabulario_ii.sql
\ir ../migrations/0256_piso_de_cargo_revogado_registros_e_vinculos.sql
\ir ../migrations/0257_piso_de_cargo_revogado_cadastros_e_movimento.sql
\ir ../migrations/0258_contracao_cargo_sem_empresa.sql
\ir ../migrations/0259_censo_da_empresa.sql
\ir ../migrations/0260_bucket_snapshots.sql
\ir ../migrations/0261_snapshot_e_hash_da_empresa.sql
\ir ../migrations/0262_nascer_empresa.sql
\ir ../migrations/0263_restaurar_e_remover_empresa.sql
\ir ../migrations/0264_expurgo_de_retidos.sql
\ir ../migrations/0265_resumo_de_integridade_por_empresa.sql
select set_config('f68brb.reaplicado', pg_temp.f68b_impressao(), true),
       set_config('f68brb.n_reaplicado', pg_temp.f68b_objetos()::text, true),
       set_config('f68brb.pecas_reaplicado', pg_temp.f68b_pecas()::text, true),
       set_config('f68brb.senhas_depois2', pg_temp.f68b_senhas(), true),
       set_config('f68brb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
begin
  raise notice '(medição) a impressão da cadeia até a 0212 (a régua de rb1): %', current_setting('f68brb.ate_0212');
  if pg_temp.assert_zero_de('rb0 antes do rollback, as três auxiliares existem e relatorio_publico_dados tem os pedidos ler_*',
       (current_setting('f68brb.n_antes')::int <> 4)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1 depois do F68B-desfaz, o catálogo de public e as policies são EXATAMENTE os da cadeia até a 0212 (a impressão de antes da 0213)' ||
       case when current_setting('f68brb.depois1') <> current_setting('f68brb.ate_0212')
            then ' — depois: ' || current_setting('f68brb.depois1') || ' · até a 0212: ' || current_setting('f68brb.ate_0212') else '' end,
       (current_setting('f68brb.depois1') <> current_setting('f68brb.ate_0212'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 nenhuma auxiliar sobrou nem pedido ler_* no corpo de dados, e as duas peças da contração estão de pé (como a 0025)',
       current_setting('f68brb.n_depois1')::int + (current_setting('f68brb.pecas_depois1')::int <> 2)::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 rodar o F68B-desfaz de novo é igual a rodar uma vez (idempotente)',
       (current_setting('f68brb.depois2') <> current_setting('f68brb.depois1'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 reaplicar 0213–0217 devolve o catálogo de antes, byte a byte (as auxiliares, os pedidos e a contração)',
       (current_setting('f68brb.reaplicado') <> current_setting('f68brb.antes'))::int
       + (current_setting('f68brb.n_reaplicado')::int <> 4)::int
       + (current_setting('f68brb.pecas_reaplicado')::int <> 0)::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5 as linhas de senhas_acesso não mudam (o rollback e a reaplicação não tocam senha nenhuma)',
       (current_setting('f68brb.senhas_depois1') <> current_setting('f68brb.senhas_antes'))::int
       + (current_setting('f68brb.senhas_depois2') <> current_setting('f68brb.senhas_antes'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb6 o ledger não é reescrito (nem pelo rollback, nem pela reaplicação)',
       (current_setting('f68brb.ledger_depois') <> current_setting('f68brb.ledger_antes'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb7 as duas peças que o F68B-desfaz recria são as da PRÓPRIA 0025 (função, tabela, RLS, ACL, comentários, colunas, restrições)' ||
       case when current_setting('f68brb.pecas_do_desfaz') <> current_setting('f68brb.pecas_da_0025')
            then ' — do desfaz: ' || current_setting('f68brb.pecas_do_desfaz') || ' · da 0025: ' || current_setting('f68brb.pecas_da_0025') else '' end,
       (current_setting('f68brb.pecas_do_desfaz') <> current_setting('f68brb.pecas_da_0025'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb8 no estado SÓ A EXPANSÃO (0213–0216 sem a 0217), o F68B-desfaz devolve a impressão da cadeia até a 0212 e não toca as linhas de senha_tentativas' ||
       case when current_setting('f68brb.depois_so_expansao') <> current_setting('f68brb.ate_0212')
            then ' — depois: ' || current_setting('f68brb.depois_so_expansao') || ' · até a 0212: ' || current_setting('f68brb.ate_0212') else '' end,
       (current_setting('f68brb.n_so_expansao')::int <> 4)::int
       + (current_setting('f68brb.pecas_so_expansao')::int <> 2)::int
       + (current_setting('f68brb.depois_so_expansao') <> current_setting('f68brb.ate_0212'))::int
       + (current_setting('f68brb.n_depois_so_expansao')::int <> 0)::int
       + (current_setting('f68brb.linhas_so_expansao')::int <> 1)::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f68b_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
