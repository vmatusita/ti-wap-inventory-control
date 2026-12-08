-- =====================================================================================================================
-- colaboradores_por_empresa.sql — F70B (0240): os textos de colaborador agrupados POR EMPRESA (PLAN-F70B decisão 16).
-- =====================================================================================================================
-- Até a F70B, `v_colaboradores_textos` (0144) agrupava os textos de colaborador das movimentações e lançamentos por
-- `nome_chave` SÓ — duas empresas com a mesma pessoa no texto viravam UM grupo, com a filial da mais frequente e o cadastro
-- de qualquer empresa. A 0240 põe a empresa (a da FILIAL do texto) na chave de todo agrupamento, numa função `security
-- invoker` (a 7c de empresa_no_acervo.sql recusa view que leia `empresa_id`), e a view passa a ler dela; a view nova
-- `v_colaboradores_consolidacao_por_filial` dá o resumo por filial, que o app soma nas unidades da escolhida.
-- Fixture FICTÍCIA: a WAP (a legada) e a "Empresa Alfa", a MESMA grafia de pessoa nas duas, o cadastro só na WAP.
-- Prova:
--   K0  a fixture;
--   K1  o mesmo nome nas duas empresas vira DOIS grupos, um por empresa, cada um com a filial da própria empresa;
--   K2  o cadastro casa só na empresa dele: o grupo da WAP já cadastrado (o id do cadastro da WAP), o da Alfa não;
--   K3  as ocorrências e as grafias de cada grupo são as da empresa dele;
--   K4  para uma empresa só, o resultado é o de antes: as linhas da WAP = o corpo da 0144 calculado sobre os dados da WAP
--       (contagem e md5 do conjunto);
--   K5  o resumo por filial: a soma de grupos e registros de todas as filiais = a de v_colaboradores_textos, por
--       ja_cadastrado; a filial da Alfa tem o grupo dela;
--   K6  o catálogo: a função invoker, stable, search_path vazio, EXECUTE de authenticated e não de anon; as duas views
--       security_invoker; v_colaboradores_textos com as MESMAS sete colunas e tipos, na ordem; a por filial legível por
--       authenticated e não por anon.
-- Tudo numa transação desfeita (rollback). Rótulos literais.
-- =====================================================================================================================

begin;

-- o corpo da 0144 (a v_colaboradores_textos de antes da F70B), RESTRITO às filiais e aos cadastros de UMA empresa — o que
-- a view devolvia quando o banco tinha uma empresa só
create function pg_temp.f70b_textos_0144(p_emp uuid)
returns table (nome_chave text, grafia_exemplo text, ocorrencias bigint, grafias bigint, filial_id smallint,
               ja_cadastrado boolean, colaborador_id uuid)
language sql
as $fn$
  with t as (
    select m.colaborador as nome, m.filial_id
      from public.movimentacoes m
     where btrim(coalesce(m.colaborador, '')) <> ''
       and m.filial_id in (select f.id from public.filiais f where f.empresa_id = p_emp)
    union all
    select l.colaborador, l.filial_id
      from public.lancamentos_item l
     where btrim(coalesce(l.colaborador, '')) <> ''
       and l.filial_id in (select f.id from public.filiais f where f.empresa_id = p_emp)
  ),
  nf as (
    select nome, filial_id, count(*) as n
      from t
     group by nome, filial_id
  ),
  nk as (
    select d.nome, public.colaborador_chave(d.nome) as nome_chave
      from (select distinct nome from nf) d
  ),
  por_nome as (
    select k.nome_chave, f.nome, sum(f.n) as n
      from nf f
      join nk k on k.nome = f.nome
     group by k.nome_chave, f.nome
  ),
  por_filial as (
    select k.nome_chave, f.filial_id, sum(f.n) as n,
           row_number() over (partition by k.nome_chave order by sum(f.n) desc, f.filial_id) as pos
      from nf f
      join nk k on k.nome = f.nome
     group by k.nome_chave, f.filial_id
  ),
  g as (
    select pn.nome_chave,
           (array_agg(pn.nome order by pn.n desc, pn.nome))[1] as grafia_exemplo,
           sum(pn.n)::bigint as ocorrencias,
           count(*)::bigint as grafias
      from por_nome pn
     group by pn.nome_chave
  )
  select g.nome_chave, g.grafia_exemplo, g.ocorrencias, g.grafias, pf.filial_id,
         (c.id is not null) as ja_cadastrado,
         c.id               as colaborador_id
    from g
    join por_filial pf on pf.nome_chave = g.nome_chave and pf.pos = 1
    left join (select * from public.colaboradores where empresa_id = p_emp) c on c.nome_chave = g.nome_chave
   where btrim(
           coalesce(g.nome_chave, ''),
           ' ' || chr(9) || chr(10) || chr(11) || chr(12) || chr(13) || chr(160)
         ) <> ''
$fn$;

do $$
declare
  v_ok       int := 0;
  v_falhas   int := 0;
  k_admin    constant uuid := '00000000-f70b-4000-8000-0000000000c1';
  k_alfa     constant uuid := 'f70b0000-0000-4000-8000-0000000000c2';
  v_wap      uuid := public.empresa_legada();
  v_fw       smallint;
  v_fa       smallint;
  v_at       uuid;
  v_cad_wap  uuid;
  v_chave    text;
  v_n        bigint;
  v_t        text;
  v_esperado text;
  v_obtido   text;
begin
  -- ---------------------------------------------------------------- a fixture (como dono)
  select f.id into v_fw from public.filiais f where f.ativo and f.empresa_id = v_wap order by f.id limit 1;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f70b.colab@wap.ind.br', '', now(), now(), now());
  perform pg_temp.plantar_cargo(k_admin, 'admin');
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin, 'role', 'authenticated')::text, true);

  insert into public.empresas (id, slug, nome, sigla) values (k_alfa, 'f70b-colab-alfa', 'Empresa Alfa (F70B colaboradores)', 'ALFA');
  insert into public.filiais (nome, slug, empresa_id) values ('F70B Alfa Unidade', 'f70b-colab-alfa-un', k_alfa) returning id into v_fa;

  -- a WAP: a mesma pessoa duas vezes (duas grafias), e o cadastro dela
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id) values (v_wap, 'ZZFB0000001', 'notebook', v_fw) returning id into v_at;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
  values (v_wap, v_at, 'saida', 'Fulano F70B Homonimo', v_fw, k_admin);
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id) values (v_wap, 'ZZFB0000002', 'notebook', v_fw) returning id into v_at;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
  values (v_wap, v_at, 'saida', '  fulano   f70b HOMONIMO ', v_fw, k_admin);
  insert into public.colaboradores (empresa_id, nome, filial_id, criado_por)
  values (v_wap, 'Fulano F70B Homonimo', v_fw, k_admin) returning id into v_cad_wap;
  -- a Alfa: a MESMA pessoa (a mesma chave), uma vez, SEM cadastro
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id) values (k_alfa, 'ZZFB0000003', 'notebook', v_fa) returning id into v_at;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
  values (k_alfa, v_at, 'saida', 'Fulano F70B Homonimo', v_fa, k_admin);
  v_chave := public.colaborador_chave('Fulano F70B Homonimo');

  if v_fw is not null and v_fa is not null and v_chave = public.colaborador_chave('  fulano   f70b HOMONIMO ') then
    v_ok := v_ok + 1; raise notice '✓ K0 a fixture: a mesma pessoa na WAP (duas grafias, com cadastro) e na Alfa (sem cadastro), a mesma chave';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K0 a fixture não nasceu como o roteiro pressupõe';
  end if;

  -- ================================================================= K1 dois grupos, um por empresa
  select count(*), string_agg(case when t.filial_id = v_fw then 'wap' when t.filial_id = v_fa then 'alfa' else 'outra' end, ',' order by t.filial_id = v_fa)
    into v_n, v_t
    from public.v_colaboradores_textos t where t.nome_chave = v_chave;
  if v_n = 2 and v_t = 'wap,alfa' then
    v_ok := v_ok + 1; raise notice '✓ K1 o mesmo nome nas duas empresas vira DOIS grupos, cada um com a filial da própria empresa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K1 os grupos da pessoa homônima: % grupo(s), filiais % (esperava 2: wap,alfa)', v_n, coalesce(v_t, '∅');
  end if;

  -- ================================================================= K2 o cadastro casa só na empresa dele
  if (select t.ja_cadastrado and t.colaborador_id = v_cad_wap from public.v_colaboradores_textos t
       where t.nome_chave = v_chave and t.filial_id = v_fw)
     and (select not t.ja_cadastrado and t.colaborador_id is null from public.v_colaboradores_textos t
           where t.nome_chave = v_chave and t.filial_id = v_fa) then
    v_ok := v_ok + 1; raise notice '✓ K2 o grupo da WAP aponta o cadastro da WAP; o da Alfa continua sem cadastro (o cadastro de outra empresa não casa)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K2 o cadastro da WAP casou fora da empresa dele (ou não casou na WAP)';
  end if;

  -- ================================================================= K3 ocorrências e grafias por empresa
  if (select t.ocorrencias = 2 and t.grafias = 2 from public.v_colaboradores_textos t where t.nome_chave = v_chave and t.filial_id = v_fw)
     and (select t.ocorrencias = 1 and t.grafias = 1 and t.grafia_exemplo = 'Fulano F70B Homonimo'
            from public.v_colaboradores_textos t where t.nome_chave = v_chave and t.filial_id = v_fa) then
    v_ok := v_ok + 1; raise notice '✓ K3 as ocorrências e as grafias são as da empresa do grupo (WAP: 2 e 2; Alfa: 1 e 1)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K3 as contagens por empresa não batem';
  end if;

  -- ================================================================= K4 uma empresa só: o resultado de antes
  select count(*)::text || ':' || coalesce(md5(string_agg(r::text, '|' order by r::text)), '∅') into v_esperado
    from pg_temp.f70b_textos_0144(v_wap) r;
  select count(*)::text || ':' || coalesce(md5(string_agg(r::text, '|' order by r::text)), '∅') into v_obtido
    from (select t.nome_chave, t.grafia_exemplo, t.ocorrencias, t.grafias, t.filial_id, t.ja_cadastrado, t.colaborador_id
            from public.v_colaboradores_textos t
           where t.filial_id in (select f.id from public.filiais f where f.empresa_id = v_wap)) r;
  if v_esperado = v_obtido then
    v_ok := v_ok + 1; raise notice '✓ K4 as linhas da WAP são as do corpo da 0144 sobre os dados da WAP (contagem e md5 do conjunto iguais)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K4 as linhas da WAP divergem do corpo da 0144: % contra o esperado %', v_obtido, v_esperado;
  end if;

  -- ================================================================= K5 o resumo por filial
  select string_agg(x::text, '|' order by x::text) into v_esperado
    from (select t.ja_cadastrado, count(*)::bigint as grupos, coalesce(sum(t.ocorrencias), 0)::bigint as registros
            from public.v_colaboradores_textos t group by t.ja_cadastrado) x;
  select string_agg(x::text, '|' order by x::text) into v_obtido
    from (select p.ja_cadastrado, sum(p.grupos)::bigint as grupos, sum(p.registros)::bigint as registros
            from public.v_colaboradores_consolidacao_por_filial p group by p.ja_cadastrado) x;
  if v_esperado is not distinct from v_obtido
     and exists (select 1 from public.v_colaboradores_consolidacao_por_filial p
                  where p.filial_id = v_fa and not p.ja_cadastrado and p.grupos = 1 and p.registros = 1) then
    v_ok := v_ok + 1; raise notice '✓ K5 o resumo por filial soma o mesmo que v_colaboradores_textos por ja_cadastrado, e a filial da Alfa tem o grupo dela';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K5 o resumo por filial: % contra % (ou a filial da Alfa sem o grupo)', v_obtido, v_esperado;
  end if;

  -- ================================================================= K6 o catálogo
  select count(*) into v_n
    from pg_proc p
   where p.oid = 'public.textos_de_colaboradores_por_empresa()'::regprocedure
     and p.provolatile = 's' and not p.prosecdef and p.proretset
     and exists (select 1 from unnest(p.proconfig) c where replace(c, ' ', '') in ('search_path=""', 'search_path='))
     and has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute');
  select string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum) into v_t
    from pg_attribute a where a.attrelid = 'public.v_colaboradores_textos'::regclass and a.attnum > 0 and not a.attisdropped;
  if v_n = 1
     and v_t = 'nome_chave text,grafia_exemplo text,ocorrencias bigint,grafias bigint,filial_id smallint,ja_cadastrado boolean,colaborador_id uuid'
     and (select c.reloptions @> array['security_invoker=true'] from pg_class c where c.oid = 'public.v_colaboradores_textos'::regclass)
     and (select c.reloptions @> array['security_invoker=true'] from pg_class c where c.oid = 'public.v_colaboradores_consolidacao_por_filial'::regclass)
     and has_table_privilege('authenticated', 'public.v_colaboradores_consolidacao_por_filial', 'select')
     and not has_table_privilege('anon', 'public.v_colaboradores_consolidacao_por_filial', 'select') then
    v_ok := v_ok + 1; raise notice '✓ K6 a função invoker/stable/search_path vazio só de authenticated; as views security_invoker; v_colaboradores_textos com as sete colunas de antes; a por filial legível por authenticated e não por anon';
  else
    v_falhas := v_falhas + 1; raise warning '✗ K6 o catálogo: função % de 1, colunas %', v_n, v_t;
  end if;

  perform set_config('request.jwt.claims', '', true);
  raise notice 'FIM colaboradores_por_empresa: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
