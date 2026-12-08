-- F70B — os instrumentos do "DEPOIS" (SÓ LEITURA, ou transação que termina SEMPRE em raise exception). Rodados pelo MCP
-- da Supabase (`execute_sql`) depois de cada apply. Os blocos (1)–(4) de `instrumentos.sql` continuam valendo (o catálogo,
-- as 13 checagens, a marca da WAP, as views de colaboradores); estes acrescentam as provas da função nova, da porta e da
-- segunda empresa de FIXTURE. Nenhum valor de linha, id, e-mail ou nome sai daqui; a marca da WAP (`wap`, `WAP`,
-- `#eda100`, 7) é configuração de esquema e pode sair.

-- (6) A FUNÇÃO NOVA CONTA A CONTA — o vetor n|esc|pap|forj|wap da `contexto_da_sessao` (o do "antes") e o MESMO vetor
--     calculado pela `contexto_com_marca`, conta a conta, com as claims de cada uma (read only + raise). Mais a MARCA de
--     cada linha da nova (sigla|cor|régua|termo). Sai: o número de contas, os dois md5, as divergências e o histograma da
--     marca. Troque v_alvo por 'ensaio' ou 'producao' — o banco recusa o outro (rotulo_de_ambiente()).
do $f70b$
declare
  v_alvo   constant text := 'producao';
  v_rotulo text;
  v_wap    uuid;
  v_uids   uuid[];
  v_uid    uuid;
  v_velho  text;
  v_novo   text;
  v_marca  text;
  v_velhos text[] := '{}';
  v_novos  text[] := '{}';
  v_marcas text[] := '{}';
  v_div    int := 0;
  v_forjado constant uuid := '00000000-0000-4000-a000-0000000f70b0';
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
    v_velho := concat_ws('|',
      'n=' || (select count(*) from public.contexto_da_sessao(null)),
      'esc=' || coalesce((select c.slug from public.contexto_da_sessao(null) c where c.escolhida), '-'),
      'pap=' || coalesce((select c.papel::text from public.contexto_da_sessao(null) c where c.escolhida), '-'),
      'forj=' || coalesce((select c.slug from public.contexto_da_sessao(v_forjado) c where c.escolhida), '-'),
      'wap=' || coalesce((select c.slug from public.contexto_da_sessao(v_wap) c where c.escolhida), '-'));
    v_novo := concat_ws('|',
      'n=' || (select count(*) from public.contexto_com_marca(null)),
      'esc=' || coalesce((select c.slug from public.contexto_com_marca(null) c where c.escolhida), '-'),
      'pap=' || coalesce((select c.papel::text from public.contexto_com_marca(null) c where c.escolhida), '-'),
      'forj=' || coalesce((select c.slug from public.contexto_com_marca(v_forjado) c where c.escolhida), '-'),
      'wap=' || coalesce((select c.slug from public.contexto_com_marca(v_wap) c where c.escolhida), '-'));
    -- a marca de TODA linha devolvida (com nulo e com o forjado), na ordem da função
    v_marca := coalesce((select string_agg(concat_ws(':', c.slug, c.sigla, coalesce(c.cor_acento, '-'), c.patrimonio_digitos,
                                                     c.emite_termo), ',')
                           from public.contexto_com_marca(null) c), '-')
               || ' forj=' || coalesce((select string_agg(c.sigla, ',') from public.contexto_com_marca(v_forjado) c), '-');
    if v_velho is distinct from v_novo then v_div := v_div + 1; end if;
    v_velhos := v_velhos || v_velho;
    v_novos := v_novos || v_novo;
    v_marcas := v_marcas || v_marca;
  end loop;

  raise exception 'F70B_CONTA_A_CONTA %', jsonb_build_object(
    'alvo', v_alvo,
    'contas', coalesce(array_length(v_uids, 1), 0),
    'md5_antiga', md5(array_to_string(v_velhos, E'\n')),
    'md5_nova', md5(array_to_string(v_novos, E'\n')),
    'divergencias', v_div,
    'histograma_nova', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_novos) as v group by v) as h),
    'histograma_marca', (select jsonb_object_agg(h.v, h.n) from (select v, count(*) as n from unnest(v_marcas) as v group by v) as h),
    'medido_em', now());
end $f70b$;

-- (7) A PORTA — como `anon`, o pedido novo `marca` com o slug da WAP e com um slug inexistente, e o `porta` de sempre com
--     os dois (a forma da resposta antiga não muda). Só chaves, o `ok`, o motivo da recusa e a marca da WAP saem.
do $f70b$
declare
  v_wap  jsonb;
  v_nada jsonb;
  v_pw   jsonb;
  v_pn   jsonb;
begin
  perform set_config('transaction_read_only', 'on', true);
  perform set_config('role', 'anon', true);
  v_wap  := public.relatorio_publico_dados(null, 'wap', 'marca', '{}'::jsonb);
  v_nada := public.relatorio_publico_dados(null, 'f70b-slug-inexistente', 'marca', '{}'::jsonb);
  v_pw   := public.relatorio_publico_dados(null, 'wap', 'porta', '{}'::jsonb);
  v_pn   := public.relatorio_publico_dados(null, 'f70b-slug-inexistente', 'porta', '{}'::jsonb);
  raise exception 'F70B_PORTA %', jsonb_build_object(
    'marca_wap_chaves', (select jsonb_agg(k order by k) from jsonb_object_keys(v_wap) k),
    'marca_wap_ok', v_wap -> 'ok',
    'marca_wap_chaves_marca', (select jsonb_agg(k order by k) from jsonb_object_keys(coalesce(v_wap -> 'marca', '{}'::jsonb)) k),
    'marca_wap_sigla', v_wap #>> '{marca,sigla}',
    'marca_wap_cor', v_wap #>> '{marca,cor_acento}',
    'marca_wap_slug', v_wap #>> '{marca,slug}',
    'marca_inexistente_chaves', (select jsonb_agg(k order by k) from jsonb_object_keys(v_nada) k),
    'marca_inexistente_ok', v_nada -> 'ok',
    'marca_inexistente_recusa', v_nada -> 'recusa',
    'porta_wap_chaves', (select jsonb_agg(k order by k) from jsonb_object_keys(v_pw) k),
    'porta_inexistente_chaves', (select jsonb_agg(k order by k) from jsonb_object_keys(v_pn) k),
    'porta_inexistente_recusa', v_pn -> 'recusa',
    'medido_em', now());
end $f70b$;

-- (8) A SEGUNDA EMPRESA DE FIXTURE — SÓ NO ENSAIO, numa transação que termina SEMPRE em raise exception (nada persiste).
--     Uma empresa fictícia com outra sigla, outra cor e régua 6 (sem modelo de termo), uma filial, uma conta fictícia
--     com membership nas duas. Com as claims dela: a nova devolve a marca e a régua de CADA linha, e a escolha muda a
--     marca. Depois do raise, conferir à parte que as contagens de empresas, filiais e membros não mudaram.
do $f70b$
declare
  v_rotulo text;
  k_emp   constant uuid := '00000000-0000-4000-a000-0000000f70b1';
  k_conta constant uuid := '00000000-0000-4000-a000-0000000f70b2';
  v_fil   bigint;
  v_wap   uuid;
  v_nulo  text;
  v_beta  text;
  v_wapq  text;
begin
  v_rotulo := public.rotulo_de_ambiente();
  if v_rotulo is distinct from 'desenvolvimento' then
    raise exception 'F70B_ALVO_RECUSADO a fixture só roda no ensaio (rotulo=%)', coalesce(v_rotulo, '(null)');
  end if;
  v_wap := public.empresa_legada();

  insert into public.empresas (id, slug, nome, sigla, cor_acento, patrimonio_digitos)
  values (k_emp, 'f70b-fixture-beta', 'Empresa Beta (fixture F70B)', 'BETA', '#2a0a6b', 6);
  insert into public.filiais (nome, slug, empresa_id) values ('Beta Filial Fixture', 'f70b-fixture-beta-f1', k_emp)
  returning id into v_fil;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_conta, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'f70b.fixture.conjunta@wap.ind.br', '', now(), now(), now());
  -- o perfil nasce do gatilho de conta nova (handle_new_user, o domínio da WAP é aceito)
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (v_wap, k_conta, 'operador', true)
    on conflict (empresa_id, profile_id) do update set papel = excluded.papel, ativo = excluded.ativo;
  insert into public.membros (empresa_id, profile_id, papel, ativo) values (k_emp, k_conta, 'admin', true)
    on conflict (empresa_id, profile_id) do update set papel = excluded.papel, ativo = excluded.ativo;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', k_conta, 'role', 'authenticated')::text, true);
  select string_agg(concat_ws(':', c.slug, c.sigla, coalesce(c.cor_acento, '-'), c.patrimonio_digitos, c.emite_termo,
                              c.papel, case when c.escolhida then 'ESC' else '' end), ',')
    into v_nulo from public.contexto_com_marca(null) c;
  select string_agg(concat_ws(':', c.slug, c.sigla, coalesce(c.cor_acento, '-'), c.patrimonio_digitos, c.emite_termo,
                              c.papel, case when c.escolhida then 'ESC' else '' end), ',')
    into v_beta from public.contexto_com_marca(k_emp) c;
  select string_agg(concat_ws(':', c.slug, c.sigla, coalesce(c.cor_acento, '-'), c.patrimonio_digitos, c.emite_termo,
                              c.papel, case when c.escolhida then 'ESC' else '' end), ',')
    into v_wapq from public.contexto_com_marca(v_wap) c;

  raise exception 'F70B_FIXTURE %', jsonb_build_object(
    'com_nulo', v_nulo, 'pedindo_beta', v_beta, 'pedindo_wap', v_wapq, 'filial_criada', v_fil is not null,
    'medido_em', now());
end $f70b$;

-- (8b) DEPOIS DA FIXTURE: as contagens não mudaram (compare com a mesma consulta de ANTES da fixture).
select (select count(*) from public.empresas) as empresas, (select count(*) from public.filiais) as filiais,
       (select count(*) from public.membros) as membros, (select count(*) from auth.users) as contas, now() as medido_em;
