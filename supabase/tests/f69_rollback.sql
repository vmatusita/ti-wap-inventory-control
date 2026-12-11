-- =====================================================================================================================
-- Roteiro de teste: O ROLLBACK DA F69 (01/12/2026) — supabase/rollback/F69-desfaz.sql
-- =====================================================================================================================
-- O QUE PROVA, no banco do CI (a cadeia inteira, COM a F69 — a expansão 0218–0222 e a contração 0223):
--   rb0 antes: o que a F69 pôs existe (as 8 funções, a tabela empresa_dominios, o handle_new_user pela tabela e a policy
--       de profiles pelos colegas);
--   rb1 depois do F69-desfaz.sql: o catálogo de public (funções com corpo, definer, search_path, EXECUTE e comentário;
--       tabelas, colunas, constraints, índices, gatilhos, grants de tabela) e as policies de public e storage são
--       EXATAMENTE os da cadeia até a 0217 — a "impressão de antes da 0218". A régua dessa impressão é o PRÓPRIO banco:
--       depois de medir, o roteiro roda o F68B-desfaz.sql (a F68B sai) e reaplica a 0213–0217 — a reconstrução da cadeia
--       até a 0217 —, e as duas impressões têm de ser iguais (sem constante medida: o md5 do prosrc difere entre a mesa
--       e o CI para a mesma cadeia — o molde do f68b_rollback.sql);
--   rb2 nada da F69 sobrou (as 8 funções, a tabela, o corpo do gatilho pela tabela, a policy pelos colegas), e o
--       handle_new_user voltou ao corpo da 0153 (os três literais, search_path = public, a membership legada, sem EXECUTE
--       para os papéis da API) — o byte a byte contra a 0153 é o rollback-f69.test.ts, no disco;
--   rb3 rodar de novo é igual a rodar uma vez (idempotente);
--   rb4 reaplicar 0218–0223 devolve o catálogo de antes, byte a byte;
--   rb5 as linhas de membros e de profiles não mudam em nenhum passo (md5 das linhas): o rollback não toca dado (as
--       memberships que o convite novo cria FICAM — são vínculos reais);
--   rb6 o ledger não é reescrito;
--   rb7 o estado SÓ A EXPANSÃO (0218–0222 sem a 0223 — o de produção entre o apply e a contração, onde um rollback é mais
--       provável): o F69-desfaz.sql devolve a MESMA impressão de depois (a da cadeia até a 0217);
--   rb8 a régua INDEPENDENTE do gatilho: depois do desfaz, uma conta @wap.ind.br NASCE com a membership operador ativa na
--       legada (o app velho conta com ela) e um domínio de fora é recusado com a mensagem da 0153 — o comportamento, não só
--       o texto.
--
-- ⚠ A ordem real em produção é outra e está no cabeçalho do F69-desfaz.sql: o revert do app e o deploy ANTES.
-- Tudo dentro de begin; … rollback;
-- =====================================================================================================================

begin;

create function pg_temp.f69_impressao() returns text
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

-- o que a F69 pôs: as 8 funções, a tabela, o gatilho pela tabela e a policy de profiles pelos colegas (11 no total)
create function pg_temp.f69_objetos() returns int
language sql as $f$
  select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('email_casa_dominio', 'conta_por_email', 'contas_da_empresa', 'senhas_acesso_da_empresa',
                               'vincular_conta', 'definir_situacao_na_empresa', 'conferir_troca_de_email', 'perfis_de_colegas'))::int
       + (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace
             and c.relname = 'empresa_dominios' and c.relkind = 'r')::int
       + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname = 'handle_new_user' and p.prosrc like '%empresa_dominios%')::int
       + (select count(*) from pg_policies pol where pol.schemaname = 'public' and pol.tablename = 'profiles'
             and pol.policyname = 'leitura operador' and pol.qual like '%perfis_de_colegas%')::int
$f$;

-- o handle_new_user da 0153: os três literais, search_path = public, a membership legada, sem EXECUTE para a API (0 = como a 0153)
create function pg_temp.f69_gatilho_da_0153() returns int
language sql as $f$
  select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'handle_new_user'
             and not (p.prosrc like '%@wap.ind.br%' and p.prosrc like '%@stefanini.com%' and p.prosrc like '%@latam.stefanini.com%'
                      and p.prosrc like '%insert into public.membros%' and p.prosrc not like '%empresa_dominios%'
                      and p.proconfig = array['search_path=public']
                      and not has_function_privilege('anon', p.oid, 'EXECUTE')
                      and not has_function_privilege('authenticated', p.oid, 'EXECUTE')))::int
       + (select (count(*) <> 1)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'handle_new_user')
$f$;

-- as linhas de identidade: membros e profiles (o rollback não toca dado)
-- F70C (09/12/2026): membros SEM a coluna encerrado_em — o F70C-desfaz (o primeiro da cadeia) tira a COLUNA (nenhuma linha
-- muda); a linha inteira como texto mudaria de forma só por isso. A régua continua sendo "nenhum valor muda".
create function pg_temp.f69_linhas() returns text
language sql as $f$
  select md5(coalesce((select string_agg(md5((to_jsonb(t) - 'encerrado_em'::text)::text), '' order by t.id) from public.membros t), '') || '#' ||
             coalesce((select string_agg(md5(t::text), '' order by t.id) from public.profiles t), ''))
$f$;

-- a forma EXATA da policy "leitura operador" de profiles (comando | papéis | permissiva | using | with check) — a régua
-- INDEPENDENTE do rb1b: o texto que o Postgres devolve para a policy da 0187 (medido na cadeia até a 0217)
create function pg_temp.f69_policy_perfis() returns text
language sql as $f$
  select coalesce((select p.polcmd::text || '|' || p.polroles::regrole[]::text || '|' || p.polpermissive::text || '|' ||
                          coalesce(pg_get_expr(p.polqual, p.polrelid), '') || '|' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '')
                     from pg_policy p
                    where p.polrelid = 'public.profiles'::regclass and p.polname = 'leitura operador'), '(sem a policy)')
$f$;

-- o ANTES (a cadeia inteira, com a F69)
select set_config('f69rb.antes', pg_temp.f69_impressao(), true),
       set_config('f69rb.n_antes', pg_temp.f69_objetos()::text, true),
       set_config('f69rb.linhas_antes', pg_temp.f69_linhas(), true),
       set_config('f69rb.ledger_antes', (select count(*) from supabase_migrations.schema_migrations)::text, true);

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
select set_config('f69rb.depois1', pg_temp.f69_impressao(), true),
       set_config('f69rb.n_depois1', pg_temp.f69_objetos()::text, true),
       set_config('f69rb.gatilho_da_0153', pg_temp.f69_gatilho_da_0153()::text, true),
       set_config('f69rb.policy1', pg_temp.f69_policy_perfis(), true),
       set_config('f69rb.linhas_depois1', pg_temp.f69_linhas(), true);

-- a régua INDEPENDENTE do gatilho (rb8): depois do desfaz, a conta nova @wap.ind.br nasce COM a membership operador ativa na
-- legada e o domínio de fora é recusado com a mensagem da 0153. O P0777 desfaz a conta de fixture dentro do próprio bloco.
do $$
declare
  v_id     uuid := gen_random_uuid();
  v_membro boolean := false;
  v_msg    text := '';
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'f69.rb.novo@wap.ind.br', '', now(), now(), now());
    v_membro := exists (select 1 from public.membros m
                         where m.profile_id = v_id and m.empresa_id = public.empresa_legada() and m.papel = 'operador' and m.ativo);
    raise exception using errcode = 'P0777', message = 'desfaz a conta de fixture';
  exception when sqlstate 'P0777' then null;
  end;
  begin
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'f69.rb.fora@exemplo.com.br', '', now(), now(), now());
    v_msg := 'ACEITOU';
  exception when raise_exception then v_msg := sqlerrm;
  end;
  perform set_config('f69rb.gatilho_novo', v_membro::text || '|' || v_msg, true);
end $$;

-- de novo (idempotente) — SÓ o F69-desfaz: o banco já está desfeito, e o F69B-2 RECUSA rodar depois do F69-desfaz
-- (a guarda de ordem, 04/12/2026: ele vem antes, nunca depois); a idempotência das duas partes é a do f69b_rollback.sql
\ir ../rollback/F69-desfaz.sql
select set_config('f69rb.depois2', pg_temp.f69_impressao(), true),
       set_config('f69rb.linhas_depois2', pg_temp.f69_linhas(), true);

-- a RÉGUA da "impressão de antes da 0218": a F68B sai e volta (0213–0217) — a cadeia até a 0217, reconstruída
\ir ../rollback/F68B-desfaz.sql
\ir ../migrations/0213_porta_leituras_ativos.sql
\ir ../migrations/0214_porta_leituras_movimentacoes.sql
\ir ../migrations/0215_porta_leituras_itens.sql
\ir ../migrations/0216_porta_publica_leituras.sql
\ir ../migrations/0217_contracao_tentativas_senha.sql
select set_config('f69rb.ate_0217', pg_temp.f69_impressao(), true);

-- a reaplicação da F69
\ir ../migrations/0218_empresa_dominios.sql
\ir ../migrations/0219_contas_por_empresa.sql
\ir ../migrations/0220_vinculo_por_convite.sql
\ir ../migrations/0221_leitura_de_perfis_por_colega.sql
\ir ../migrations/0222_handle_new_user_le_dominios.sql
\ir ../migrations/0223_contracao_handle_new_user.sql
-- F69B (04/12/2026): a cadeia inteira tem a F69B por cima — ela sai ANTES do F69-desfaz (os \ir do F69B-1/F69B-2 acima) e
-- volta aqui (expansão 0224–0229, contração 0230; sem plataforma plantada, a 0230 não apaga nem grava par algum): o "antes"
-- é o da cadeia inteira e a reaplicação o devolve byte a byte.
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
select set_config('f69rb.reaplicado', pg_temp.f69_impressao(), true),
       set_config('f69rb.n_reaplicado', pg_temp.f69_objetos()::text, true),
       set_config('f69rb.linhas_reaplicado', pg_temp.f69_linhas(), true),
       set_config('f69rb.ledger_depois', (select count(*) from supabase_migrations.schema_migrations)::text, true);

-- o estado SÓ A EXPANSÃO (rb7): 0218–0222 sem a 0223 (o handle_new_user ainda cria a membership); o desfaz devolve a mesma impressão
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
\ir ../migrations/0218_empresa_dominios.sql
\ir ../migrations/0219_contas_por_empresa.sql
\ir ../migrations/0220_vinculo_por_convite.sql
\ir ../migrations/0221_leitura_de_perfis_por_colega.sql
\ir ../migrations/0222_handle_new_user_le_dominios.sql
select set_config('f69rb.n_so_expansao', pg_temp.f69_objetos()::text, true);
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
select set_config('f69rb.depois_so_expansao', pg_temp.f69_impressao(), true),
       set_config('f69rb.n_depois_so_expansao', pg_temp.f69_objetos()::text, true),
       set_config('f69rb.policy_so_expansao', pg_temp.f69_policy_perfis(), true),
       set_config('f69rb.linhas_so_expansao', pg_temp.f69_linhas(), true);

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
begin
  raise notice '(medição) a impressão da cadeia até a 0217 (a régua de rb1): %', current_setting('f69rb.ate_0217');
  if pg_temp.assert_zero_de('rb0 antes do rollback, o que a F69 pôs existe (as 8 funções, a tabela, o gatilho pela tabela e a policy de profiles pelos colegas)',
       (current_setting('f69rb.n_antes')::int <> 11)::int, 1) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- rb1 compara com a cadeia até a 0217 RECONSTRUÍDA no mesmo banco (a F68B sai e volta): pega resíduo em todo objeto que a
  -- F68B recria; o que a F69 tocou e a F68B não recria tem régua própria — a rb2 (os 11 objetos por nome e o gatilho da
  -- 0153) e a rb1b (a forma exata da policy de profiles, um texto fixo medido na cadeia até a 0217).
  if pg_temp.assert_zero_de('rb1 depois do F69-desfaz, o catálogo de public e as policies são os da cadeia até a 0217 reconstruída (a F68B sai e volta)' ||
       case when current_setting('f69rb.depois1') <> current_setting('f69rb.ate_0217')
            then ' — depois: ' || current_setting('f69rb.depois1') || ' · até a 0217: ' || current_setting('f69rb.ate_0217') else '' end,
       (current_setting('f69rb.depois1') <> current_setting('f69rb.ate_0217'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb1b depois do F69-desfaz (nos dois estados), a policy "leitura operador" de profiles é a da 0187, texto a texto' ||
       case when current_setting('f69rb.policy1') <> 'r|{authenticated}|true|(( SELECT papel_na_empresa(empresa_legada()) AS papel_na_empresa) IS NOT NULL)|'
            then ' — veio: ' || current_setting('f69rb.policy1') else '' end,
       (current_setting('f69rb.policy1') <> 'r|{authenticated}|true|(( SELECT papel_na_empresa(empresa_legada()) AS papel_na_empresa) IS NOT NULL)|')::int
       + (current_setting('f69rb.policy_so_expansao') <> 'r|{authenticated}|true|(( SELECT papel_na_empresa(empresa_legada()) AS papel_na_empresa) IS NOT NULL)|')::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb2 nada da F69 sobrou, e o handle_new_user voltou ao da 0153 (três literais, search_path = public, a membership legada, sem EXECUTE para a API)',
       current_setting('f69rb.n_depois1')::int + current_setting('f69rb.gatilho_da_0153')::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb3 rodar o F69-desfaz de novo é igual a rodar uma vez (idempotente)',
       (current_setting('f69rb.depois2') <> current_setting('f69rb.depois1'))::int
       + (current_setting('f69rb.linhas_depois2') <> current_setting('f69rb.linhas_antes'))::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb4 reaplicar 0218–0223 devolve o catálogo de antes, byte a byte (as funções, a tabela, a policy e o gatilho)' ||
       case when current_setting('f69rb.reaplicado') <> current_setting('f69rb.antes')
            then ' — reaplicado: ' || current_setting('f69rb.reaplicado') || ' · antes: ' || current_setting('f69rb.antes') else '' end,
       (current_setting('f69rb.reaplicado') <> current_setting('f69rb.antes'))::int
       + (current_setting('f69rb.n_reaplicado')::int <> 11)::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb5 as linhas de membros e de profiles não mudam (o rollback e a reaplicação não tocam dado nenhum)',
       (current_setting('f69rb.linhas_depois1') <> current_setting('f69rb.linhas_antes'))::int
       + (current_setting('f69rb.linhas_depois2') <> current_setting('f69rb.linhas_antes'))::int
       + (current_setting('f69rb.linhas_reaplicado') <> current_setting('f69rb.linhas_antes'))::int
       + (current_setting('f69rb.linhas_so_expansao') <> current_setting('f69rb.linhas_antes'))::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb6 o ledger não é reescrito (nem pelo rollback, nem pela reaplicação)',
       (current_setting('f69rb.ledger_depois') <> current_setting('f69rb.ledger_antes'))::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb7 no estado SÓ A EXPANSÃO (0218–0222 sem a 0223), o F69-desfaz devolve a impressão da cadeia até a 0217' ||
       case when current_setting('f69rb.depois_so_expansao') <> current_setting('f69rb.ate_0217')
            then ' — depois: ' || current_setting('f69rb.depois_so_expansao') || ' · até a 0217: ' || current_setting('f69rb.ate_0217') else '' end,
       (current_setting('f69rb.n_so_expansao')::int <> 11)::int
       + (current_setting('f69rb.depois_so_expansao') <> current_setting('f69rb.ate_0217'))::int
       + (current_setting('f69rb.n_depois_so_expansao')::int <> 0)::int, 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('rb8 depois do desfaz, a conta @wap.ind.br nasce COM a membership operador ativa na legada e o domínio de fora é recusado com a mensagem da 0153 — o comportamento que o app velho espera' ||
       case when current_setting('f69rb.gatilho_novo') <> 'true|Login restrito a contas @wap.ind.br, @stefanini.com ou @latam.stefanini.com'
            then ' — veio: ' || current_setting('f69rb.gatilho_novo') else '' end,
       (current_setting('f69rb.gatilho_novo') <> 'true|Login restrito a contas @wap.ind.br, @stefanini.com ou @latam.stefanini.com')::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice 'FIM f69_rollback: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
