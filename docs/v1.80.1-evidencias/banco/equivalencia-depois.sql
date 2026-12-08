do $eq$
declare
  v_emp uuid; v_out text := ''; r record;
  v_q text;
begin
  perform set_config('transaction_read_only', 'on', true);
  select f.empresa_id into v_emp from public.filiais f order by f.id limit 1;
  for r in
    select x.cargo, x.conta from (
      select 'dono' as cargo, null::uuid as conta, 0 as o
      union all
      select 'operador', (select m.profile_id from public.membros m join public.profiles p on p.id = m.profile_id
                       where m.ativo and m.papel = 'operador' and p.excluido_em is null and m.empresa_id = v_emp order by m.profile_id limit 1), 1
      union all
      select 'admin', (select m.profile_id from public.membros m join public.profiles p on p.id = m.profile_id
                       where m.ativo and m.papel = 'admin' and p.excluido_em is null and m.empresa_id = v_emp order by m.profile_id limit 1), 2
    ) x order by x.o
  loop
    if r.conta is not null then
      perform set_config('request.jwt.claims', json_build_object('sub', r.conta, 'role', 'authenticated')::text, true);
      set local role authenticated;
    end if;
    -- lados: a view VIVA x o corpo da 0191 inline, todas as colunas, por ativo
    execute $q$ select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(v)::text, '|' order by v.ativo_id), '')) from public.v_conflitos_filiais v $q$ into v_q;
    v_out := v_out || r.cargo || '|lados-vivo|' || v_q || ' ';
    execute $q$ select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(v)::text, '|' order by v.ativo_id), '')) from ( with ident as (
  select
    a.id,
    a.filial_id,
    public.empresa_da_filial(a.filial_id) as empresa,
    public.chave_identidade_ativo(a.patrimonio, a.service_tag) as chave
  from public.ativos a
),
grupos as (
  select i.empresa, i.chave
    from ident i
   where i.chave is not null
   group by i.empresa, i.chave
  having count(distinct i.filial_id) > 1
)
select
  i.chave,
  a.id                                   as ativo_id,
  a.patrimonio,
  a.patrimonio_original,
  a.service_tag,
  a.filial_id,
  f.slug                                 as filial,
  f.nome                                 as filial_nome,
  a.status,
  a.categoria,
  a.marca,
  a.modelo,
  a.hostname,
  a.colaborador_atual,
  a.setor_atual,
  a.origem,
  a.pendencia,
  a.created_at,
  a.updated_at,
  coalesce(h.movimentacoes, 0)           as movimentacoes,
  coalesce(h.movimentacoes_reais, 0)     as movimentacoes_reais,
  h.ultima_mov_data,
  h.ultima_mov_tipo,
  coalesce(t.termos, 0)                  as termos,
  (coalesce(h.movimentacoes_reais, 0) > 0 or coalesce(t.termos, 0) > 0) as tem_historico_real,
  h.entrada_em,
  i.empresa
from ident i
join grupos g   on g.chave = i.chave and g.empresa = i.empresa
join public.ativos a on a.id = i.id
join public.filiais f on f.id = a.filial_id
left join lateral (
  select
    count(*)::int                                                        as movimentacoes,
    count(*) filter (where not public.mov_da_carga_import(m.observacao))::int
                                                                         as movimentacoes_reais,
    max(m.data)                                                          as ultima_mov_data,
    min(m.data)                                                          as entrada_em,
    (select m2.tipo::text
       from public.movimentacoes m2
      where m2.ativo_id = a.id
      order by m2.data desc, m2.created_at desc, m2.ordem desc
      limit 1)                                                           as ultima_mov_tipo
  from public.movimentacoes m
  where m.ativo_id = a.id
) h on true
left join lateral (
  select count(*)::int as termos
    from public.termos_gerados tg
   where a.id = any (tg.ativo_ids)
) t on true ) v $q$ into v_q;
    v_out := v_out || r.cargo || '|lados-0191|' || v_q || ' ';
    -- grupos: a view VIVA x a agregação de v_conflitos_filiais_grupos sobre o corpo da 0191
    execute $q$ select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(g)::text, '|' order by g.empresa, g.chave), '')) from public.v_conflitos_filiais_grupos g $q$ into v_q;
    v_out := v_out || r.cargo || '|grupos-vivo|' || v_q || ' ';
    execute $q$ select count(*) || ':' || md5(coalesce(string_agg(to_jsonb(g)::text, '|' order by g.empresa, g.chave), '')) from (
      select c.chave, count(*)::int as ativos, count(distinct c.filial_id)::int as filiais, min(c.patrimonio) as patrimonio,
             min(c.service_tag) as service_tag, coalesce(min(c.patrimonio), min(c.service_tag), min(c.ativo_id::text)) as rotulo,
             string_agg(distinct c.filial_nome, ' · ' order by c.filial_nome) as filiais_nomes,
             bool_or(c.tem_historico_real) as algum_com_historico_real, max(c.updated_at) as visto_em, c.empresa
        from ( with ident as (
  select
    a.id,
    a.filial_id,
    public.empresa_da_filial(a.filial_id) as empresa,
    public.chave_identidade_ativo(a.patrimonio, a.service_tag) as chave
  from public.ativos a
),
grupos as (
  select i.empresa, i.chave
    from ident i
   where i.chave is not null
   group by i.empresa, i.chave
  having count(distinct i.filial_id) > 1
)
select
  i.chave,
  a.id                                   as ativo_id,
  a.patrimonio,
  a.patrimonio_original,
  a.service_tag,
  a.filial_id,
  f.slug                                 as filial,
  f.nome                                 as filial_nome,
  a.status,
  a.categoria,
  a.marca,
  a.modelo,
  a.hostname,
  a.colaborador_atual,
  a.setor_atual,
  a.origem,
  a.pendencia,
  a.created_at,
  a.updated_at,
  coalesce(h.movimentacoes, 0)           as movimentacoes,
  coalesce(h.movimentacoes_reais, 0)     as movimentacoes_reais,
  h.ultima_mov_data,
  h.ultima_mov_tipo,
  coalesce(t.termos, 0)                  as termos,
  (coalesce(h.movimentacoes_reais, 0) > 0 or coalesce(t.termos, 0) > 0) as tem_historico_real,
  h.entrada_em,
  i.empresa
from ident i
join grupos g   on g.chave = i.chave and g.empresa = i.empresa
join public.ativos a on a.id = i.id
join public.filiais f on f.id = a.filial_id
left join lateral (
  select
    count(*)::int                                                        as movimentacoes,
    count(*) filter (where not public.mov_da_carga_import(m.observacao))::int
                                                                         as movimentacoes_reais,
    max(m.data)                                                          as ultima_mov_data,
    min(m.data)                                                          as entrada_em,
    (select m2.tipo::text
       from public.movimentacoes m2
      where m2.ativo_id = a.id
      order by m2.data desc, m2.created_at desc, m2.ordem desc
      limit 1)                                                           as ultima_mov_tipo
  from public.movimentacoes m
  where m.ativo_id = a.id
) h on true
left join lateral (
  select count(*)::int as termos
    from public.termos_gerados tg
   where a.id = any (tg.ativo_ids)
) t on true ) c group by c.empresa, c.chave) g $q$ into v_q;
    v_out := v_out || r.cargo || '|grupos-0191|' || v_q || ' ';
    if r.conta is not null then reset role; end if;
  end loop;
  raise exception 'EQUIV % rotulo=% ro=%', v_out, coalesce(public.rotulo_de_ambiente(), 'producao(nulo)'), current_setting('transaction_read_only');
end
$eq$;
