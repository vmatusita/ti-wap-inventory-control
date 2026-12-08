do $m$
declare
  v_emp uuid;
  v_plan json;
  v_out text := '';
  v_q_view text := 'select count(chave) from public.v_conflitos_filiais_grupos where empresa = $1';
  v_q_pgrst text := 'with pgrst_source as (select v.chave from public.v_conflitos_filiais_grupos v where v.empresa = $1 limit 1000 offset 0), '
                 || 'pgrst_source_count as (select 1 from public.v_conflitos_filiais_grupos v where v.empresa = $1) '
                 || 'select (select pg_catalog.count(*) from pgrst_source_count) as total_result_set, pg_catalog.count(t) as page_total from (select * from pgrst_source) t';
  r record;
begin
  perform set_config('transaction_read_only', 'on', true);
  select f.empresa_id into v_emp from public.filiais f order by f.id limit 1;

  for r in
    select x.cargo, x.conta from (
      select 'operador' as cargo, (select m.profile_id from public.membros m join public.profiles p on p.id = m.profile_id
                                    where m.ativo and m.papel = 'operador' and p.excluido_em is null and m.empresa_id = v_emp
                                    order by m.profile_id limit 1) as conta, 1 as o
      union all
      select 'admin', (select m.profile_id from public.membros m join public.profiles p on p.id = m.profile_id
                        where m.ativo and m.papel = 'admin' and p.excluido_em is null and m.empresa_id = v_emp
                        order by m.profile_id limit 1), 2
    ) x where x.conta is not null order by x.o
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.conta, 'role', 'authenticated')::text, true);
    set local role authenticated;
    execute 'explain (analyze, format json) ' || v_q_view using v_emp into v_plan;
    for i in 1..3 loop
      execute 'explain (analyze, format json) ' || v_q_view using v_emp into v_plan;
      v_out := v_out || format('%s|view-count|%s ', r.cargo, round((v_plan->0->>'Execution Time')::numeric, 1));
    end loop;
    for i in 1..2 loop
      execute 'explain (analyze, format json) ' || v_q_pgrst using v_emp into v_plan;
      v_out := v_out || format('%s|pgrst-forma|%s ', r.cargo, round((v_plan->0->>'Execution Time')::numeric, 1));
    end loop;
    reset role;
  end loop;

  for i in 1..2 loop
    execute 'explain (analyze, format json) ' || v_q_view using v_emp into v_plan;
    v_out := v_out || format('dono|view-count|%s ', round((v_plan->0->>'Execution Time')::numeric, 1));
  end loop;

  raise exception 'MEDIDA % rotulo=% ro=%', v_out, coalesce(public.rotulo_de_ambiente(), 'producao(nulo)'), current_setting('transaction_read_only');
end
$m$;
