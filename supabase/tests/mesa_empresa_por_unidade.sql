-- =============================================================
-- Roteiro de teste: A MESA DE CONFLITOS RESOLVE A EMPRESA UMA VEZ POR UNIDADE (v1.80.1, 08/12/2026 — migrations 0235 e 0236)
-- =============================================================
-- POR QUE ELE EXISTE
--
-- Desde a 0191 (F67) `v_conflitos_filiais` calculava a empresa POR ATIVO — `public.empresa_da_filial(a.filial_id)` no
-- CTE `ident`. A função tem `set search_path` (o Postgres não a embute), então cada linha de `ativos` rodava uma consulta
-- a `filiais` com a RLS reavaliada: o selo de conflitos do layout custava ~4,4 s em TODA rota logada de produção
-- (docs/PLAN-v1.80.1.md §1). A 0235 tira a empresa de um CTE `unidades` MATERIALIZADO (uma linha por filial) e junta
-- `ativos` a ele; a 0236 materializa também o CTE `grupos` (sob RLS o planejador o embutia do lado de dentro de um
-- nested loop e reagregava uma vez por ativo — o achado do ensaio). Este roteiro prova que o resultado é o MESMO e que o
-- custo por linha não volta:
--
--   C1 como o dono: os grupos legítimos dentro de cada empresa existem (o triplo e os pares), nenhum grupo atravessa
--      empresas (o par cruzado A×B some), e a coluna `empresa` é a da filial;
--   C2 como membro de cada empresa (RLS pela view security_invoker): o membro da A vê só os lados da A e o da B só os da B;
--   C3 a função `empresa_da_filial` roda no máximo UMA vez por filial legível numa leitura da view — como o dono e como
--      membro —, e menos vezes do que há ativos legíveis (a contagem por `track_functions`; só com superusuário, o CI);
--   C4 a forma da view: as 27 colunas de antes (nome, ordem e tipo), `security_invoker=true`, relacl e comentário iguais;
--   C5 o corpo vivo é o da 0236 (os CTEs `unidades` e `grupos` materializados) e não chama a função por ativo;
--   C6 o rollback (supabase/rollback/v1.80.1-desfaz.sql) devolve as MESMAS linhas — como o dono e como membro de cada
--      empresa: a 0235/0236 e a 0191 são equivalentes, linha a linha, todas as colunas;
--   C7 SABOTAGEM: com o corpo da 0191 de volta, a função volta a rodar por ativo — a contagem do C3 sabe acusar;
--   C8 o rollback é idempotente e não muda a forma (colunas, opções, relacl, comentário);
--   C9 reaplicar a 0235 e a 0236 devolve o corpo do começo (o mesmo pg_get_viewdef) e as mesmas linhas.
--
-- As chaves `m0235*` da tabela de medidas são "a entrega viva" (a 0235 com a 0236 por cima), não só a 0235.
--
-- Antes da 0235 este roteiro é VERMELHO (C3, C5); só com a 0235, o C5 (sem `grupos AS MATERIALIZED`). Roda em begin/rollback. Dados 100% fictícios (service tags V1801*).
-- =============================================================

begin;

-- PRIVILÉGIOS DE TABELA — o Supabase hospedado os dá a `authenticated` por privilégio padrão; o Postgres do CI não. Só o
-- que a leitura da view como membro usa (a mesma razão do bloco de conflito_filiais.sql).
grant select on
  public.ativos, public.movimentacoes, public.filiais, public.termos_gerados,
  public.v_conflitos_filiais, public.v_conflitos_filiais_grupos
  to authenticated;

create temp table _v1801 (chave text primary key, valor text not null);

-- A medida de uma leitura: os lados e os grupos das fixtures (n:md5 de todas as colunas, ordenados) — o texto da consulta,
-- executado no papel corrente pelo chamador (o membro não lê pg_temp).
create function pg_temp.v1801_sql_medida() returns text
language sql immutable as $f$
  select $q$
    select (select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(v)::text, '|' order by v.ativo_id), ''))
              from public.v_conflitos_filiais v where v.service_tag like 'V1801%')
        || '/' ||
           (select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(g)::text, '|' order by g.empresa, g.chave), ''))
              from public.v_conflitos_filiais_grupos g where g.service_tag like 'V1801%')
  $q$
$f$;

-- As chamadas de empresa_da_filial nesta transação (pg_stat_xact_user_functions; 0 sem track_functions).
create function pg_temp.v1801_chamadas() returns bigint
language sql stable as $f$
  select coalesce(sum(s.calls), 0)::bigint
    from pg_stat_xact_user_functions s
   where s.schemaname = 'public' and s.funcname = 'empresa_da_filial'
$f$;

-- A forma da view: colunas (nome:tipo, em ordem), opções, relacl e comentário.
create function pg_temp.v1801_forma() returns text
language sql stable as $f$
  select (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum)
            from pg_attribute a where a.attrelid = 'public.v_conflitos_filiais'::regclass and a.attnum > 0 and not a.attisdropped)
      || '|' || coalesce(array_to_string(c.reloptions, ','), '')
      || '|' || coalesce(c.relacl::text, '∅')
      || '|' || md5(coalesce(obj_description(c.oid, 'pg_class'), ''))
    from pg_class c where c.oid = 'public.v_conflitos_filiais'::regclass
$f$;

-- As três medidas (dono, membro A, membro B) e as chamadas por leitura, numa linha só. Chamado nos três tempos.
create function pg_temp.v1801_medir(p_tempo text) returns void
language plpgsql as $f$
declare
  v_sql      text := pg_temp.v1801_sql_medida();
  v_membro_a uuid := (select valor::uuid from _v1801 where chave = 'membro_a');
  v_membro_b uuid := (select valor::uuid from _v1801 where chave = 'membro_b');
  v_dono     text;
  v_a        text;
  v_b        text;
  v_c0       bigint;
  v_cdono    bigint;
  v_ca       bigint;
begin
  execute v_sql into v_dono;

  -- a contagem de chamadas de UMA leitura inteira da view, como o dono e como o membro da A
  v_c0 := pg_temp.v1801_chamadas();
  perform count(*) from public.v_conflitos_filiais;
  v_cdono := pg_temp.v1801_chamadas() - v_c0;

  perform set_config('request.jwt.claims', json_build_object('sub', v_membro_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute v_sql into v_a;
  reset role;
  v_c0 := pg_temp.v1801_chamadas();
  set local role authenticated;
  perform count(*) from public.v_conflitos_filiais;
  reset role;
  v_ca := pg_temp.v1801_chamadas() - v_c0;

  perform set_config('request.jwt.claims', json_build_object('sub', v_membro_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute v_sql into v_b;
  reset role;
  perform set_config('request.jwt.claims', '', true);

  insert into _v1801 values
    (p_tempo || '.dono', v_dono), (p_tempo || '.a', v_a), (p_tempo || '.b', v_b),
    (p_tempo || '.chamadas_dono', v_cdono::text), (p_tempo || '.chamadas_a', v_ca::text),
    (p_tempo || '.viewdef', md5(pg_get_viewdef('public.v_conflitos_filiais'::regclass))),
    (p_tempo || '.forma', pg_temp.v1801_forma());
end;
$f$;

-- ---------------------------------------------------------------- as fixtures e a primeira medida (a 0235)
do $$
declare
  v_emp_a uuid := public.empresa_legada();
  v_emp_b uuid;
  v_fa1 smallint; v_fa2 smallint; v_fa3 smallint; v_fb1 smallint; v_fb2 smallint;
  k_membro_a constant uuid := '00000000-1801-4000-8000-0000000000a1';
  k_membro_b constant uuid := '00000000-1801-4000-8000-0000000000b1';
  i int;
begin
  -- superusuário (o CI): liga a contagem de chamadas de função para esta transação
  if current_setting('is_superuser') = 'on' then
    perform set_config('track_functions', 'all', true);
  end if;

  insert into public.empresas (slug, nome, sigla) values ('v1801-mesa-b', 'Empresa B da mesa (v1.80.1)', 'EMPB') returning id into v_emp_b;
  insert into public.filiais (nome, slug, empresa_id) values ('V1801 Mesa A1', 'v1801-mesa-a1', v_emp_a) returning id into v_fa1;
  insert into public.filiais (nome, slug, empresa_id) values ('V1801 Mesa A2', 'v1801-mesa-a2', v_emp_a) returning id into v_fa2;
  insert into public.filiais (nome, slug, empresa_id) values ('V1801 Mesa A3', 'v1801-mesa-a3', v_emp_a) returning id into v_fa3;
  insert into public.filiais (nome, slug, empresa_id) values ('V1801 Mesa B1', 'v1801-mesa-b1', v_emp_b) returning id into v_fb1;
  insert into public.filiais (nome, slug, empresa_id) values ('V1801 Mesa B2', 'v1801-mesa-b2', v_emp_b) returning id into v_fb2;

  -- X: o par CRUZADO (A1 × B1) — não pode formar grupo; Y: par da A (A1, A2); W: triplo da A (A1, A2, A3);
  -- Z: par da B (B1, B2); P: par da A com PATRIMÔNIO e service tag (a chave com o comprimento na frente)
  insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id) values
    (null, 'V1801X', 'notebook', v_fa1, 'cadastro', v_emp_a),
    (null, 'V1801X', 'notebook', v_fb1, 'cadastro', v_emp_b),
    (null, 'V1801Y', 'notebook', v_fa1, 'cadastro', v_emp_a),
    (null, 'V1801Y', 'desktop',  v_fa2, 'cadastro', v_emp_a),
    (null, 'V1801W', 'notebook', v_fa1, 'cadastro', v_emp_a),
    (null, 'V1801W', 'notebook', v_fa2, 'cadastro', v_emp_a),
    (null, 'V1801W', 'monitor',  v_fa3, 'cadastro', v_emp_a),
    (null, 'V1801Z', 'notebook', v_fb1, 'cadastro', v_emp_b),
    (null, 'V1801Z', 'notebook', v_fb2, 'cadastro', v_emp_b),
    ('WAP0018011', 'V1801P', 'notebook', v_fa2, 'cadastro', v_emp_a),
    ('WAP0018011', 'V1801P', 'notebook', v_fa3, 'cadastro', v_emp_a);
  -- os sem conflito (uma filial só cada), para que haja mais ativos do que filiais — e a contagem do C3 distinga
  for i in 1..16 loop
    insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
    values (null, 'V1801S' || lpad(i::text, 2, '0'), 'notebook',
            (array[v_fa1, v_fa2, v_fa3, v_fb1, v_fb2])[1 + i % 5], 'cadastro',
            case when 1 + i % 5 <= 3 then v_emp_a else v_emp_b end);
  end loop;

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_membro_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v1801.mesa.a@wap.ind.br', '', now(), now(), now()),
         (k_membro_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v1801.mesa.b@wap.ind.br', '', now(), now(), now());
  perform pg_temp.plantar_cargo(k_membro_a, 'operador');
  delete from public.membros where profile_id = k_membro_b and empresa_id = v_emp_a;
  perform pg_temp.plantar_cargo(k_membro_b, 'consulta', true, v_emp_b);

  insert into _v1801 values ('membro_a', k_membro_a::text), ('membro_b', k_membro_b::text), ('emp_a', v_emp_a::text),
                            ('emp_b', v_emp_b::text);
  perform pg_temp.v1801_medir('m0235');
end $$;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  v_emp_a   uuid := (select valor::uuid from _v1801 where chave = 'emp_a');
  v_emp_b   uuid := (select valor::uuid from _v1801 where chave = 'emp_b');
  v_membro_a uuid := (select valor::uuid from _v1801 where chave = 'membro_a');
  v_membro_b uuid := (select valor::uuid from _v1801 where chave = 'membro_b');
  v_cruzado bigint; v_lados bigint; v_grupos_ok bigint; v_empresa_errada bigint;
  v_a_alheio bigint; v_a_lados bigint; v_b_alheio bigint; v_b_lados bigint;
  v_filiais_dono bigint; v_ativos_dono bigint; v_filiais_a bigint; v_ativos_a bigint;
  v_cdono bigint := (select valor::bigint from _v1801 where chave = 'm0235.chamadas_dono');
  v_ca    bigint := (select valor::bigint from _v1801 where chave = 'm0235.chamadas_a');
  v_def   text := pg_get_viewdef('public.v_conflitos_filiais'::regclass);
  v_forma text := (select valor from _v1801 where chave = 'm0235.forma');
  k_colunas constant text :=
    'chave:text,ativo_id:uuid,patrimonio:text,patrimonio_original:text,service_tag:text,filial_id:smallint,filial:text,' ||
    'filial_nome:text,status:status_ativo,categoria:categoria_ativo,marca:text,modelo:text,hostname:text,' ||
    'colaborador_atual:text,setor_atual:text,origem:text,pendencia:text,created_at:timestamp with time zone,' ||
    'updated_at:timestamp with time zone,movimentacoes:integer,movimentacoes_reais:integer,ultima_mov_data:date,' ||
    'ultima_mov_tipo:text,termos:integer,tem_historico_real:boolean,entrada_em:date,empresa:uuid';
begin
  -- ---------------------------------------------------------------- C1 — como o dono
  select count(*) filter (where service_tag = 'V1801X'), count(*) filter (where service_tag in ('V1801Y', 'V1801W', 'V1801Z', 'V1801P')),
         count(*) filter (where empresa is distinct from (case when filial_id in (select f.id from public.filiais f where f.empresa_id = v_emp_b)
                                                               then v_emp_b else v_emp_a end))
    into v_cruzado, v_lados, v_empresa_errada
    from public.v_conflitos_filiais where service_tag like 'V1801%';
  select count(*) into v_grupos_ok from public.v_conflitos_filiais_grupos g
   where (g.service_tag = 'V1801Y' and g.empresa = v_emp_a and g.ativos = 2 and g.filiais = 2)
      or (g.service_tag = 'V1801W' and g.empresa = v_emp_a and g.ativos = 3 and g.filiais = 3)
      or (g.service_tag = 'V1801Z' and g.empresa = v_emp_b and g.ativos = 2 and g.filiais = 2)
      or (g.service_tag = 'V1801P' and g.patrimonio = 'WAP0018011' and g.empresa = v_emp_a and g.ativos = 2);
  if pg_temp.assert_zero_de('C1 como o dono: os quatro grupos legítimos existem dentro de cada empresa, o par cruzado A×B não forma grupo e a coluna empresa é a da filial' ||
       case when not (v_cruzado = 0 and v_lados = 9 and v_grupos_ok = 4 and v_empresa_errada = 0)
            then ' — cruzado=' || v_cruzado || ' lados=' || v_lados || ' grupos=' || v_grupos_ok || ' empresa errada=' || v_empresa_errada else '' end,
       (v_cruzado <> 0)::int + (v_lados <> 9)::int + (v_grupos_ok <> 4)::int + (v_empresa_errada <> 0)::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- C2 — como membro de cada empresa
  perform set_config('request.jwt.claims', json_build_object('sub', v_membro_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) filter (where empresa <> v_emp_a), count(*) into v_a_alheio, v_a_lados
    from public.v_conflitos_filiais where service_tag like 'V1801%';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_membro_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) filter (where empresa <> v_emp_b), count(*) into v_b_alheio, v_b_lados
    from public.v_conflitos_filiais where service_tag like 'V1801%';
  reset role;
  perform set_config('request.jwt.claims', '', true);
  if pg_temp.assert_zero_de('C2 como membro (RLS pela view security_invoker): o da A vê só os 7 lados da A e o da B só os 2 da B' ||
       case when not (v_a_alheio = 0 and v_a_lados = 7 and v_b_alheio = 0 and v_b_lados = 2)
            then ' — A: ' || v_a_lados || ' (alheios ' || v_a_alheio || ') · B: ' || v_b_lados || ' (alheios ' || v_b_alheio || ')' else '' end,
       (v_a_alheio <> 0)::int + (v_a_lados <> 7)::int + (v_b_alheio <> 0)::int + (v_b_lados <> 2)::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- C3 — a função roda por filial, não por ativo
  select count(*) into v_filiais_dono from public.filiais;
  select count(*) into v_ativos_dono from public.ativos;
  select count(*) into v_filiais_a from public.filiais where empresa_id = v_emp_a;
  select count(*) into v_ativos_a from public.ativos where empresa_id = v_emp_a;
  raise notice '(medição) chamadas de empresa_da_filial numa leitura da view (0235): dono % (filiais %, ativos %) · membro A % (filiais %, ativos %)',
    v_cdono, v_filiais_dono, v_ativos_dono, v_ca, v_filiais_a, v_ativos_a;
  if current_setting('is_superuser') = 'on' then
    if pg_temp.assert_zero_de('C3 numa leitura da view, empresa_da_filial roda no máximo uma vez por filial legível, e menos vezes do que há ativos legíveis (o dono e o membro da A)' ||
         case when not (v_cdono between 1 and v_filiais_dono and v_cdono < v_ativos_dono and v_ca between 1 and v_filiais_a and v_ca < v_ativos_a)
              then ' — dono ' || v_cdono || ' de ' || v_filiais_dono || ' filiais / ' || v_ativos_dono || ' ativos · A ' || v_ca || ' de ' || v_filiais_a || ' / ' || v_ativos_a else '' end,
         (not (v_cdono between 1 and v_filiais_dono and v_cdono < v_ativos_dono))::int + (not (v_ca between 1 and v_filiais_a and v_ca < v_ativos_a))::int, 2) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  else
    raise notice '· C3 não medida aqui: a contagem por track_functions pede superusuário (vale no CI)';
  end if;

  -- ---------------------------------------------------------------- C4 — a forma
  if pg_temp.assert_zero_de('C4 a view tem as 27 colunas de antes (nome, ordem e tipo) e security_invoker=true' ||
       case when split_part(v_forma, '|', 1) <> k_colunas or split_part(v_forma, '|', 2) <> 'security_invoker=true'
            then ' — ' || split_part(v_forma, '|', 1) || ' | ' || split_part(v_forma, '|', 2) else '' end,
       (split_part(v_forma, '|', 1) <> k_colunas)::int + (split_part(v_forma, '|', 2) <> 'security_invoker=true')::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------- C5 — o corpo vivo é o da 0236
  if pg_temp.assert_zero_de('C5 o corpo vivo é o da 0236: unidades e grupos materializados, empresa_da_filial pela filial, e ident não a chama por ativo',
       (v_def !~ 'unidades AS MATERIALIZED')::int
       + (v_def !~ 'grupos AS MATERIALIZED')::int
       + (v_def !~ 'empresa_da_filial\(f(_[0-9]+)?\.id\)')::int
       + (v_def ~ 'empresa_da_filial\(a(_[0-9]+)?\.filial_id\)')::int, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  perform set_config('v1801.ok', v_ok::text, true);
  perform set_config('v1801.falhas', v_falhas::text, true);
end $$;

-- ---------------------------------------------------------------- o rollback (o corpo da 0191 de volta)
\ir ../rollback/v1.80.1-desfaz.sql
select pg_temp.v1801_medir('m0191');
-- de novo (idempotente)
\ir ../rollback/v1.80.1-desfaz.sql
select pg_temp.v1801_medir('m0191b');
-- e a 0235 e a 0236 de volta
\ir ../migrations/0235_mesa_empresa_por_unidade.sql
\ir ../migrations/0236_mesa_grupos_materializados.sql
select pg_temp.v1801_medir('m0235b');

do $$
declare
  v_ok     int := current_setting('v1801.ok')::int;
  v_falhas int := current_setting('v1801.falhas')::int;
  v_ativos_dono bigint;
  v_ativos_a    bigint;
  v_emp_a  uuid := (select valor::uuid from _v1801 where chave = 'emp_a');
begin
  -- C6 — a 0235 e a 0191 dão as mesmas linhas, como o dono e como membro de cada empresa
  if pg_temp.assert_zero_de('C6 o rollback (o corpo da 0191) devolve as mesmas linhas da 0235, todas as colunas, como o dono e como membro de cada empresa (lados e grupos)' ||
       case when (select count(*) from _v1801 x join _v1801 y on y.chave = replace(x.chave, 'm0235.', 'm0191.')
                   where x.chave in ('m0235.dono', 'm0235.a', 'm0235.b') and x.valor = y.valor) <> 3
            then ' — 0235: ' || (select string_agg(valor, ' ; ' order by chave) from _v1801 where chave in ('m0235.dono', 'm0235.a', 'm0235.b'))
              || ' · 0191: ' || (select string_agg(valor, ' ; ' order by chave) from _v1801 where chave in ('m0191.dono', 'm0191.a', 'm0191.b'))
            else '' end,
       3 - (select count(*) from _v1801 x join _v1801 y on y.chave = replace(x.chave, 'm0235.', 'm0191.')
             where x.chave in ('m0235.dono', 'm0235.a', 'm0235.b') and x.valor = y.valor), 3) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- C7 — a sabotagem: com o corpo da 0191 a função volta a rodar por ativo (a contagem do C3 acusaria)
  if current_setting('is_superuser') = 'on' then
    select count(*) into v_ativos_dono from public.ativos;
    select count(*) into v_ativos_a from public.ativos where empresa_id = v_emp_a;
    raise notice '(medição) chamadas com o corpo da 0191: dono % (ativos %) · membro A % (ativos da A %)',
      (select valor from _v1801 where chave = 'm0191.chamadas_dono'), v_ativos_dono,
      (select valor from _v1801 where chave = 'm0191.chamadas_a'), v_ativos_a;
    if pg_temp.assert_zero_de('C7 SABOTAGEM: com o corpo da 0191 de volta, empresa_da_filial roda uma vez por ATIVO legível (o dono e o membro da A) — a contagem do C3 sabe acusar',
         ((select valor::bigint from _v1801 where chave = 'm0191.chamadas_dono') < v_ativos_dono)::int
         + ((select valor::bigint from _v1801 where chave = 'm0191.chamadas_a') < v_ativos_a)::int, 2) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  else
    raise notice '· C7 não medida aqui: a contagem por track_functions pede superusuário (vale no CI)';
  end if;

  -- C8 — idempotente e sem mudar a forma
  if pg_temp.assert_zero_de('C8 o rollback é idempotente (o mesmo corpo rodando duas vezes) e não muda a forma: colunas, opções, relacl e comentário iguais aos da 0235',
       ((select valor from _v1801 where chave = 'm0191b.viewdef') <> (select valor from _v1801 where chave = 'm0191.viewdef'))::int
       + ((select valor from _v1801 where chave = 'm0191.viewdef') = (select valor from _v1801 where chave = 'm0235.viewdef'))::int
       + ((select valor from _v1801 where chave = 'm0191.forma') <> (select valor from _v1801 where chave = 'm0235.forma'))::int
       + ((select valor from _v1801 where chave = 'm0191b.forma') <> (select valor from _v1801 where chave = 'm0235.forma'))::int
       + ((select valor from _v1801 where chave = 'm0191b.dono') <> (select valor from _v1801 where chave = 'm0235.dono'))::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- C9 — reaplicar a 0235 e a 0236 devolve o mesmo corpo e as mesmas linhas
  if pg_temp.assert_zero_de('C9 reaplicar a 0235 e a 0236 devolve o pg_get_viewdef do começo, a mesma forma e as mesmas linhas (o dono e os dois membros)',
       ((select valor from _v1801 where chave = 'm0235b.viewdef') <> (select valor from _v1801 where chave = 'm0235.viewdef'))::int
       + ((select valor from _v1801 where chave = 'm0235b.forma') <> (select valor from _v1801 where chave = 'm0235.forma'))::int
       + ((select valor from _v1801 where chave = 'm0235b.dono') <> (select valor from _v1801 where chave = 'm0235.dono'))::int
       + ((select valor from _v1801 where chave = 'm0235b.a') <> (select valor from _v1801 where chave = 'm0235.a'))::int
       + ((select valor from _v1801 where chave = 'm0235b.b') <> (select valor from _v1801 where chave = 'm0235.b'))::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM mesa_empresa_por_unidade: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
