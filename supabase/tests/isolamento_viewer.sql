-- =============================================================
-- Roteiro de teste: O ISOLAMENTO DO VISUALIZADOR POR SENHA (F68, 19/11/2026)
-- =============================================================
-- POR QUE ESTE ROTEIRO SÓ PASSOU A SER TESTÁVEL AGORA
--
-- Até a F68, quem entrava por senha de visualização recebia o client ADMINISTRATIVO (service role, `rolbypassrls`):
-- `resolverAcessoRelatorio()` devolvia `createAdminClient()`, e as queries de relatório rodavam com ele. Um roteiro SQL
-- sobre aquele caminho seria uma coleção de `✓` VAZIOS — o service role passa por cima de RLS, FK composta e guarda, e o
-- único muro era o CÓDIGO TypeScript das queries (o tripwire `fronteira-viewer.test.ts` dizia isso com todas as letras).
-- Um `✓` aqui naquela época seria falsa segurança.
--
-- Desde a F68 o visualizador fala SÓ por duas funções, como `anon`: `relatorio_publico_abrir` (a senha conferida DENTRO
-- do banco, bcrypt) e `relatorio_publico_dados` (a sessão → a empresa, por dentro; a lista branca). A porta passou a ser
-- do BANCO — e é por isso que este roteiro pode, enfim, provar o isolamento: cada asserção abaixo chama as funções como
-- `anon` (a identidade da chave pública), exatamente como o PostgREST faria.
--
-- O QUE ELE PROVA (a decisão 16 da ordem da F68):
--   V1  duas empresas com a MESMA senha em claro coexistem, e cada uma abre só a sua;
--   V2  a senha de A no slug de B é recusada;
--   V3  as cinco recusas (sem senha, senha errada, senha revogada, slug inexistente, senha de A no slug de B) devolvem
--       EXATAMENTE a mesma resposta;
--   V4  a sessão: só o sha-256 do token no banco; a resposta de abrir só leva {ok, sessao};
--   V5  a DIAGONAL: a sessão de A em dados com o slug de B é recusada (recusa "empresa");
--   V6  a senha revogada mata a sessão na chamada seguinte (mesmo revogada por fora da função); a vencida e a encerrada
--       são recusadas; revogar pela função encerra as sessões, e reativar não as ressuscita;
--   V7  hash scrypt (as senhas de antes da F68) nunca abre;
--   V8  nenhuma chave de pessoa nem valor de pessoa em NENHUMA resposta (o jsonb percorrido), com gerados V2 e V1 que
--       TÊM as chaves;
--   V9  o contador: por (empresa, origem), e o teto por EMPRESA com origens forjadas em laço;
--   V10 a gestão por empresa: admin de A não cria, não confere, não revoga em B; quem não é admin não faz nada; o teto, os
--       72 bytes e a repetida na mesma empresa;
--   V11 um pedido fora da lista fechada é recusado;
--   V12 o pior caso de dados (um snapshot do tamanho do maior de produção) sai pela projeção bem dentro dos 3 s do anon.
--
-- F68B (30/11/2026) — AS LEITURAS DO AO VIVO PELA PORTA (a decisão 9 do PLAN-F68B), com fixture que TEM pessoa:
--   V13 a filial de B (pelo id) com a sessão de A recebe a recusa da filial inexistente; pelo slug, o nada de um slug
--       inexistente;
--   V14 um id de B passado com a sessão de A não volta (o resultado de um id inexistente) — a diagonal POR LINHA;
--   V15 a sessão vencida, a encerrada, a de senha revogada e a inventada são recusadas nos pedidos de leitura; a de A
--       com o slug de B, como "empresa";
--   V16 nenhuma chave nem valor de pessoa nos 25 pedidos de leitura (os ids internos saem até o servidor, por desenho);
--       e o que deve sair, sai;
--   V17 argumento fora da faixa é recusado ("argumentos");
--   V18 o Consolidado de A não soma linha nem filial de B.
--
-- Tudo dentro de `begin; … rollback;`. As empresas, as pessoas e as senhas são FICTÍCIAS (regra 2). As senhas de fixture
-- são criadas pela própria função de gestão (bcrypt custo 10) — o roteiro é lento de propósito: o custo é o da porta.
-- =============================================================

begin;

-- conta de autor das fixtures (o mesmo e-mail do runner; idempotente)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'ci@wap.ind.br', '',
       now(), now(), now()
 where not exists (select 1 from auth.users where email = 'ci@wap.ind.br');

-- chamar como uma pessoa (authenticated + claims) e devolver o SQLSTATE (00000 = passou)
create function pg_temp.f68_estado_como(p_uid uuid, p_sql text) returns text
language plpgsql as $f$
declare v text;
begin
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute p_sql;
    v := '00000';
  exception when others then
    v := sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $f$;

-- o valor (texto) que uma chamada devolve como uma pessoa
create function pg_temp.f68_valor_como(p_uid uuid, p_sql text) returns text
language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $f$;

-- as duas portas COMO anon (a identidade da chave pública)
create function pg_temp.f68_abrir(p_slug text, p_senha text, p_origem text) returns jsonb
language plpgsql as $f$
declare r jsonb;
begin
  execute 'set local role anon';
  r := public.relatorio_publico_abrir(p_slug, p_senha, p_origem);
  execute 'reset role';
  return r;
end $f$;

create function pg_temp.f68_dados(p_sessao text, p_slug text, p_pedido text, p_args jsonb) returns jsonb
language plpgsql as $f$
declare r jsonb;
begin
  execute 'set local role anon';
  r := public.relatorio_publico_dados(p_sessao, p_slug, p_pedido, p_args);
  execute 'reset role';
  return r;
end $f$;

-- todas as CHAVES de um jsonb, em qualquer profundidade
create function pg_temp.f68_chaves(p jsonb) returns setof text
language sql as $f$
  with recursive n(v) as (
    select p
    union all
    select x.v from n, lateral (
      select e.value from jsonb_each(case when jsonb_typeof(n.v) = 'object' then n.v else '{}'::jsonb end) e
      union all
      select a.value from jsonb_array_elements(case when jsonb_typeof(n.v) = 'array' then n.v else '[]'::jsonb end) a
    ) x(v)
  )
  select e.key from n, jsonb_each(case when jsonb_typeof(n.v) = 'object' then n.v else '{}'::jsonb end) e
$f$;

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_cnt    bigint;
  v_univ   bigint;
  v_lista  text;
  -- as chaves que NUNCA saem pela porta (pessoa, quem gerou, ids internos)
  k_proibidas constant text[] := array['colaboradorSetor', 'colaborador', 'setor', 'autor', 'colaborador_setor',
    'autorNome', 'gerado_por', 'criado_por', 'ativoId', 'empresa_id', 'filial_id', 'senha_id', 'hash', 'token_hash'];
  k_recusa constant jsonb := '{"ok": false}'::jsonb;
  v_autor   uuid;
  v_adm_a   uuid := gen_random_uuid();
  v_adm_b   uuid := gen_random_uuid();
  v_op_a    uuid := gen_random_uuid();
  v_a       uuid := public.empresa_legada();
  v_b       uuid;
  v_slug_a  text;
  v_slug_b  text := 'f68-ficticia-b';
  v_senha_a uuid;
  v_senha_b uuid;
  v_senha_a2 uuid;
  v_scrypt  uuid;
  v_r       jsonb;
  v_t_a     text;
  v_t_b     text;
  v_t_rev   text;
  v_t       text;
  v_estado  text;
  v_estado2 text;
  v_t_ctrl  text;
  v_rec     jsonb[] := '{}';
  v_respostas jsonb[] := '{}';
  v_g2      uuid;
  v_g1      uuid;
  v_n       int;
  i         int;
  v_inicio  timestamptz;
  v_ms      numeric;
  -- F68B: as leituras do ao vivo
  v_fa      jsonb;
  v_fb      jsonb;
  v_per     jsonb;
  v_idsa    jsonb;
  v_idsb    jsonb;
  v_idsx    jsonb;
  v_senha_f68b uuid;
  v_t_venc  text;
  v_t_enc   text;
  v_sai_a   uuid;
  v_sai_b   uuid;
  v_lan_a   uuid;
  v_lan_b   uuid;
  -- as chaves de PESSOA que nenhuma leitura devolve (os ids internos saem até o servidor — decisão 30/11-1)
  k_pessoa_leituras constant text[] := array['colaborador', 'setor', 'autor', 'colaborador_setor', 'colaboradorSetor',
    'colaborador_atual', 'setor_atual', 'colaborador_id', 'criado_por', 'autorNome', 'gerado_por', 'nome_pessoa'];
begin
  select id into v_autor from auth.users where email = 'ci@wap.ind.br';
  select slug into v_slug_a from public.empresas where id = v_a;

  -- ----- fixture: a empresa B fictícia, os admins de cada uma, um operador (não admin) de A -----
  insert into public.empresas (slug, nome, sigla) values (v_slug_b, 'Fictícia B (F68)', 'EMPB') returning id into v_b;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (v_adm_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f68.adm.a@wap.ind.br', '', now(), now(), now()),
         (v_adm_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f68.adm.b@wap.ind.br', '', now(), now(), now()),
         (v_op_a,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f68.op.a@wap.ind.br',  '', now(), now(), now());
  perform pg_temp.plantar_cargo(v_adm_a, 'admin');
  perform pg_temp.plantar_cargo(v_adm_b, 'consulta');               -- na A, só consulta
  perform pg_temp.plantar_cargo(v_adm_b, 'admin', true, v_b);       -- admin da B
  perform pg_temp.plantar_cargo(v_op_a, 'operador');

  -- ==========================================================================
  -- V10 — a GESTÃO por empresa (e as senhas das fixtures nascem por ela)
  -- ==========================================================================
  v_senha_a := pg_temp.f68_valor_como(v_adm_a,
    format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Gestores A (F68)', 'senha-igual-nas-duas'))::uuid;
  v_senha_b := pg_temp.f68_valor_como(v_adm_b,
    format('select public.senha_acesso_criar(%L, %L, %L)', v_b, 'Gestores B (F68)', 'senha-igual-nas-duas'))::uuid;

  select count(*) filter (where e is distinct from x), count(*) into v_cnt, v_univ
    from (values
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_criar(%L, %L, %L)', v_b, 'Intrusa', 'outra-senha-1')), '42501'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_conferir(%L, %L, %L)', v_b, v_senha_b, 'senha-igual-nas-duas')), '42501'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_definir_status(%L, %L, false)', v_b, v_senha_b)), '42501'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_definir_status(%L, %L, false)', v_a, v_senha_b)), 'P0002'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_conferir(%L, %L, %L)', v_a, v_senha_b, 'x')), 'P0002'),
      (pg_temp.f68_estado_como(v_op_a,  format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Do operador', 'outra-senha-2')), '42501'),
      (pg_temp.f68_estado_como(v_op_a,  format('select public.senha_acesso_conferir(%L, %L, %L)', v_a, v_senha_a, 'x')), '42501'),
      (pg_temp.f68_estado_como(v_op_a,  format('select public.senha_acesso_definir_status(%L, %L, false)', v_a, v_senha_a)), '42501'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Repetida', 'senha-igual-nas-duas')), '23505'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Longa', repeat('é', 37))), '22023'),
      (pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Curta', 'curta7c')), '22023'),
      -- a borda: 72 bytes EXATOS (36 letras com acento) passa — na B, pelo admin dela
      (pg_temp.f68_estado_como(v_adm_b, format('select public.senha_acesso_criar(%L, %L, %L)', v_b, 'Borda 72', repeat('é', 36))), '00000')
    ) as t(e, x);
  if pg_temp.assert_zero_de('V10a admin de A não cria, não confere, não revoga em B; não-admin não faz nada; a repetida na mesma empresa e a de mais de 72 bytes são recusadas (72 exatos passam)',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- conferir: confere / não confere / a scrypt é "formato antigo"
  insert into public.senhas_acesso (empresa_id, rotulo, hash, ativa, criado_por)
  values (v_a, 'Antiga scrypt (F68)', 'scrypt$00112233445566778899aabbccddeeff$' || repeat('ab', 64), true, v_autor)
  returning id into v_scrypt;
  select count(*) filter (where e is distinct from x), count(*) into v_cnt, v_univ
    from (values
      (pg_temp.f68_valor_como(v_adm_a, format('select public.senha_acesso_conferir(%L, %L, %L)', v_a, v_senha_a, 'senha-igual-nas-duas')), 'confere'),
      (pg_temp.f68_valor_como(v_adm_a, format('select public.senha_acesso_conferir(%L, %L, %L)', v_a, v_senha_a, 'outra')), 'nao_confere'),
      (pg_temp.f68_valor_como(v_adm_a, format('select public.senha_acesso_conferir(%L, %L, %L)', v_a, v_scrypt, 'qualquer')), 'formato_antigo')
    ) as t(e, x);
  if pg_temp.assert_zero_de('V10b conferir responde confere / nao_confere, e a senha scrypt responde formato_antigo sem conferir nada',
       v_cnt, v_univ) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- o teto: a A já tem 1 ativa bcrypt; mais 4 cabem, a 6ª não
  -- (pelo f68_estado_como: uma mutação que deixe outra senha nascer antes não pode ABORTAR o roteiro — tem de virar ✗)
  for i in 2 .. 5 loop
    perform pg_temp.f68_estado_como(v_adm_a,
      format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Teto ' || i, 'senha-do-teto-' || i));
  end loop;
  v_estado := pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Sexta', 'senha-do-teto-6'));
  select count(*) into v_n from public.senhas_acesso where empresa_id = v_a and ativa and hash like '$2%';
  if pg_temp.assert_zero_de('V10c o teto: no máximo 5 senhas ativas bcrypt por empresa (a 6ª é recusada com 54000)',
       (v_estado <> '54000')::int + (v_n <> 5)::int, 2) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- abre espaço para a revogação adiante (revoga a "Teto 5" pela própria função)
  select id into v_senha_a2 from public.senhas_acesso where empresa_id = v_a and rotulo = 'Teto 5';
  perform pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_definir_status(%L, %L, false)', v_a, v_senha_a2));

  -- ==========================================================================
  -- V1 — a mesma senha em claro nas duas empresas: cada uma abre só a sua
  -- ==========================================================================
  v_r := pg_temp.f68_abrir(v_slug_a, 'senha-igual-nas-duas', '10.0.0.1');
  v_t_a := v_r ->> 'sessao';
  v_r := pg_temp.f68_abrir(v_slug_b, 'senha-igual-nas-duas', '10.0.0.1');
  v_t_b := v_r ->> 'sessao';
  select count(*) into v_cnt from (values
      ((select count(*) from public.sessoes_visualizador s where s.token_hash = extensions.digest(coalesce(v_t_a, ''), 'sha256')
          and s.empresa_id = v_a and s.senha_id = v_senha_a) <> 1),
      ((select count(*) from public.sessoes_visualizador s where s.token_hash = extensions.digest(coalesce(v_t_b, ''), 'sha256')
          and s.empresa_id = v_b and s.senha_id = v_senha_b) <> 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V1 a mesma senha em claro nas duas empresas coexiste, e cada slug abre a sessão da senha DELE',
       v_cnt, 2) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V2 + V3 — as cinco recusas: a mesma resposta
  -- ==========================================================================
  -- a senha revogada: a "Teto 5" da A (revogada acima)
  select count(*) into v_n from public.sessoes_visualizador s where s.empresa_id = v_b;
  v_rec := array[
    pg_temp.f68_abrir(v_slug_a, '', '10.0.0.2'),                         -- sem senha
    pg_temp.f68_abrir(v_slug_a, 'senha-errada-qualquer', '10.0.0.2'),    -- senha errada
    pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-5', '10.0.0.2'),          -- senha revogada
    pg_temp.f68_abrir('f68-slug-que-nao-existe', 'senha-do-teto-2', '10.0.0.2'), -- slug inexistente
    pg_temp.f68_abrir(v_slug_b, 'senha-do-teto-2', '10.0.0.2')           -- senha de A no slug de B
  ];
  select count(*) into v_cnt from unnest(v_rec) r where r is distinct from k_recusa;
  if pg_temp.assert_zero_de('V3 as cinco recusas (sem senha, errada, revogada, slug inexistente, senha de A no slug de B) devolvem EXATAMENTE {"ok": false}',
       v_cnt, 5) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('V2 a senha de A no slug de B é recusada (e não abriu sessão nenhuma na B)',
       (v_rec[5] is distinct from k_recusa)::int
       + ((select count(*) from public.sessoes_visualizador s where s.empresa_id = v_b) <> v_n)::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V4 — a sessão: só o hash no banco; abrir só devolve {ok, sessao}
  -- ==========================================================================
  v_r := pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-3', '10.0.0.3');
  select count(*) into v_cnt from (values
      ((select array_agg(k order by k) from jsonb_object_keys(v_r) k) is distinct from array['ok', 'sessao']),
      (coalesce(length(v_r ->> 'sessao'), 0) <> 64),
      (exists (select 1 from public.sessoes_visualizador s where to_jsonb(s)::text like '%' || (v_r ->> 'sessao') || '%')),
      (not exists (select 1 from public.sessoes_visualizador s where s.token_hash = extensions.digest(v_r ->> 'sessao', 'sha256')
                     and s.vence_em = now() + interval '24 hours'))
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V4 a sessão: abrir devolve só {ok, sessao} (token de 64 hex), o banco guarda só o sha-256 (o token não aparece em linha nenhuma) e vence em 24 h',
       v_cnt, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V5 — a DIAGONAL
  -- ==========================================================================
  select count(*) into v_cnt from (values
      (pg_temp.f68_dados(v_t_a, v_slug_b, 'sessao', null) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_b, 'gerados', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb),
      (pg_temp.f68_dados(v_t_b, v_slug_a, 'gerados', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, 'f68-slug-que-nao-existe', 'sessao', null) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb),
      ((pg_temp.f68_dados(v_t_a, v_slug_a, 'sessao', null) -> 'sessao' -> 'empresa' ->> 'slug') is distinct from v_slug_a)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V5 a diagonal: a sessão de A com o slug de B (ou de slug inexistente) é recusada como "empresa"; com o slug dela, abre',
       v_cnt, 5) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V8 — a minimização: gerados V2 e V1 que TÊM as chaves de pessoa
  -- ==========================================================================
  insert into public.relatorios_gerados (empresa_id, filial_id, periodo_de, periodo_ate, versao, gerado_por, observacao, dados)
  values (v_a, null, '2001-01-01', '2001-01-07', 1, v_autor, 'Observação fictícia', jsonb_build_object(
    'meta', jsonb_build_object('filialSlug', 'geral', 'filialNome', 'Consolidado', 'ehGeral', true, 'de', '2001-01-01',
                               'ate', '2001-01-07', 'periodoRotulo', 'F68', 'schema', 2, 'observacao', 'texto livre'),
    'saidas', jsonb_build_array(jsonb_build_object('id', 'm1', 'data', '2001-01-02', 'patrimonio', 'WAP0001234',
       'colaboradorSetor', 'Fulano de Tal', 'ativoId', 'a1', 'obs', null, 'chamado', 'CH-1')),
    'entradas', jsonb_build_array(jsonb_build_object('id', 'm2', 'data', '2001-01-03', 'patrimonio', 'WAP0001235',
       'colaborador', 'Fulano de Tal', 'setor', 'Setor X', 'ativoId', 'a2', 'itensFaltantes', jsonb_build_array('mouse'))),
    'transferencias', jsonb_build_array(jsonb_build_object('id', 'm3', 'ativoId', 'a3', 'de', 'X', 'para', 'Y')),
    'movimentacoesItens', jsonb_build_array(jsonb_build_object('id', 'l1', 'colaborador', 'Fulano de Tal', 'item', 'Mouse')),
    'manutencao', jsonb_build_array(jsonb_build_object('patrimonio', 'WAP0001236', 'ativoId', 'a4',
       'anotacoes', jsonb_build_array(jsonb_build_object('texto', 'anotação', 'autor', 'Fulano de Tal', 'em', '2001-01-04')))),
    'grupos', jsonb_build_array(jsonb_build_object('grupo', 'perifericos', 'colaborador', 'intruso aninhado',
       'itens', jsonb_build_array(jsonb_build_object('item', 'Mouse', 'obs', 'x', 'autor', 'intruso'))))
  )) returning id into v_g2;
  insert into public.relatorios_gerados (empresa_id, filial_id, periodo_de, periodo_ate, versao, gerado_por, dados)
  values (v_a, null, '2001-01-08', '2001-01-14', 1, v_autor, jsonb_build_object(
    'meta', jsonb_build_object('filialSlug', 'geral', 'filialNome', 'Consolidado', 'ehGeral', true, 'de', '2001-01-08',
                               'ate', '2001-01-14', 'periodoRotulo', 'F68 v1'),
    'ultimasMovimentacoes', jsonb_build_array(jsonb_build_object('id', 'm9', 'patrimonio', 'WAP0001237',
       'colaborador_setor', 'Fulano de Tal', 'observacao', 'texto'))
  )) returning id into v_g1;
  -- um gerado da B: a sessão de A nunca o vê
  insert into public.relatorios_gerados (empresa_id, filial_id, periodo_de, periodo_ate, versao, gerado_por, dados)
  values (v_b, null, '2001-01-01', '2001-01-07', 1, v_autor, '{"meta": {"filialSlug": "geral"}}'::jsonb);

  v_respostas := array[
    pg_temp.f68_dados(null, v_slug_a, 'porta', null),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'sessao', null),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'gerados', '{"pagina": 1}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'gerados', '{"pagina": 1, "filiais": ["geral"]}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'gerado', jsonb_build_object('id', v_g2)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'gerado', jsonb_build_object('id', v_g1))
  ];
  select count(*), coalesce(string_agg(distinct k, ', '), '') into v_cnt, v_lista
    from unnest(v_respostas) r, pg_temp.f68_chaves(r) k
   where k = any (k_proibidas);
  select count(*) into v_univ from unnest(v_respostas) r, pg_temp.f68_chaves(r) k;
  -- e o VALOR: o nome fictício das fixtures (só sob chaves fora da lista) não aparece em resposta nenhuma — pega também
  -- uma chave de pessoa NOVA ou renomeada, que a lista de nomes acima não conhece
  select v_cnt + count(*) into v_cnt from unnest(v_respostas) r
   where r::text like '%Fulano de Tal%' or r::text like '%intruso%' or r::text like '%Setor X%';
  if pg_temp.assert_zero_de('V8a nenhuma chave de pessoa nem id interno, e nenhum VALOR de pessoa, em NENHUMA resposta de dados (porta, sessao, gerados, gerado V2 e V1)' ||
       case when v_cnt > 0 then ' — vazou: ' || v_lista else '' end, v_cnt, v_univ) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- e o conteúdo que DEVE sair, sai (a projeção não esvaziou tudo)
  select count(*) into v_cnt from (values
      ((v_respostas[5] -> 'gerado' -> 'dados' -> 'saidas' -> 0 ->> 'patrimonio') is distinct from 'WAP0001234'),
      ((v_respostas[5] -> 'gerado' -> 'dados' -> 'manutencao' -> 0 -> 'anotacoes' -> 0 ->> 'texto') is distinct from 'anotação'),
      ((v_respostas[5] -> 'gerado' -> 'dados' -> 'entradas' -> 0 -> 'itensFaltantes' ->> 0) is distinct from 'mouse'),
      ((v_respostas[6] -> 'gerado' -> 'dados' -> 'ultimasMovimentacoes' -> 0 ->> 'patrimonio') is distinct from 'WAP0001237'),
      ((v_respostas[3] ->> 'total')::int is distinct from (select count(*) from public.relatorios_gerados g where g.empresa_id = v_a)::int),
      ((select bool_and((l ->> 'temObservacao')::boolean is not null) from jsonb_array_elements(v_respostas[3] -> 'linhas') l) is not true)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V8b o que a lista branca deixa sair, sai: patrimônio, texto da anotação, itens faltantes, o V1, e a lista só com os gerados da empresa da sessão',
       v_cnt, 6) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- o gerado de OUTRA empresa: recusa, como inexistente
  if pg_temp.assert_zero_de('V8c o gerado de outra empresa responde como inexistente (recusa "gerado")',
       (pg_temp.f68_dados(v_t_b, v_slug_b, 'gerado', jsonb_build_object('id', v_g2))
          is distinct from '{"ok": false, "recusa": "gerado"}'::jsonb)::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V11 — a lista fechada de pedidos
  -- ==========================================================================
  select count(*) into v_cnt from (values
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'senhas', null)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ao_vivo', null)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, null, null)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'GERADOS', null))
    ) as t(r) where r is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb;
  if pg_temp.assert_zero_de('V11 pedido fora da lista fechada (porta, sessao, gerados, gerado, encerrar) é recusado',
       v_cnt, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- F68B (30/11/2026) — AS LEITURAS DO AO VIVO PELA PORTA (V13–V18, decisão 9 do PLAN-F68B)
  --
  -- O relatório ao vivo pela porta é a MESMA montagem do operador, alimentada por pedidos `ler_*` de `dados`. Cada pedido
  -- confere a sessão, deriva a empresa por dentro, confere a filial contra as filiais DESSA empresa, valida os argumentos e
  -- só então lê — sem coluna de pessoa, com toda tabela filtrada pela empresa da sessão (a diagonal POR LINHA, inclusive
  -- dos ids recebidos). A fixture TEM pessoa: cada empresa ganha um acervo pela `f65_plantar` e, em cima dele, uma SAÍDA
  -- com colaborador e setor fictícios e um lançamento de item com colaborador — os nomes não podem sair.
  -- ==========================================================================
  v_fa := pg_temp.f65_plantar(v_a, 'f68b-a', v_autor, 'ZZA');
  v_fb := pg_temp.f65_plantar(v_b, 'f68b-b', v_autor, 'ZZB');
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, colaborador, setor, criado_por, created_at, empresa_id)
  values ((v_fa ->> 'ativos')::uuid, 'saida', current_date - 2, (v_fa ->> 'filiais')::smallint, 'Fulano de Tal', 'Setor X',
          v_autor, now() - interval '2 days', v_a),
         ((v_fb ->> 'ativos')::uuid, 'saida', current_date - 2, (v_fb ->> 'filiais')::smallint, 'Fulano de Tal', 'Setor X',
          v_autor, now() - interval '2 days', v_b);
  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, colaborador, observacao, criado_por, empresa_id)
  values ((v_fa ->> 'itens')::smallint, (v_fa ->> 'filiais')::smallint, 'saida', 1, current_date - 1, 'Fulano de Tal',
          'obs fictícia A', v_autor, v_a),
         ((v_fb ->> 'itens')::smallint, (v_fb ->> 'filiais')::smallint, 'saida', 1, current_date - 1, 'Fulano de Tal',
          'obs fictícia B', v_autor, v_b);
  v_per := jsonb_build_object('de', (current_date - 30)::text, 'ate', current_date::text);

  -- V13 — a FILIAL de B (pelo id) com a sessão de A recebe a MESMA recusa da filial inexistente; pelo slug, o mesmo nada
  --       de um slug inexistente
  select count(*) into v_cnt from (values
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', jsonb_build_object('filial', (v_fb ->> 'filiais')::int))
         is distinct from '{"ok": false, "recusa": "filial"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', v_per || jsonb_build_object('filial', (v_fb ->> 'filiais')::int))
         is distinct from '{"ok": false, "recusa": "filial"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_saldo_itens', jsonb_build_object('filial', (v_fb ->> 'filiais')::int, 'ate', current_date::text))
         is distinct from '{"ok": false, "recusa": "filial"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', jsonb_build_object('filial', 32000))
         is distinct from '{"ok": false, "recusa": "filial"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', jsonb_build_object('slug', 'f65-f68b-b'))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', jsonb_build_object('slug', 'f68b-slug-que-nao-existe'))),
      (jsonb_array_length(coalesce(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', jsonb_build_object('slug', 'f65-f68b-b')) -> 'linhas', '[1]')) <> 0),
      -- o controle: a filial DA EMPRESA DA SESSÃO abre
      ((pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', jsonb_build_object('filial', (v_fa ->> 'filiais')::int)) ->> 'ok') is distinct from 'true'),
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', jsonb_build_object('slug', 'f65-f68b-a')) -> 'linhas'), 0) <> 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V13 a filial de B pedida com a sessão de A recebe a recusa da filial inexistente (por id), e pelo slug o mesmo nada de um slug inexistente; a filial de A abre',
       v_cnt, 8) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V14 — um id de B passado com a sessão de A NÃO volta (o resultado é o de um id inexistente) — a diagonal POR LINHA.
  -- A fixture TEM a linha que cada pedido por id lê, NAS DUAS empresas (achado da revisão adversarial: sem ela, chamados,
  -- envios e estornos comparavam vazio com vazio): o estorno da saída, o envio à manutenção com chamado e o estorno do
  -- lançamento de item — e o controle positivo de A em cada pedido.
  select id into v_sai_a from public.movimentacoes where ativo_id = (v_fa ->> 'ativos')::uuid and tipo = 'saida';
  select id into v_sai_b from public.movimentacoes where ativo_id = (v_fb ->> 'ativos')::uuid and tipo = 'saida';
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, estorno_de, observacao, criado_por, created_at, empresa_id)
  values ((v_fa ->> 'ativos')::uuid, 'estorno', current_date - 1, (v_fa ->> 'filiais')::smallint, v_sai_a, 'estorno fictício A',
          v_autor, now() - interval '1 day', v_a),
         ((v_fb ->> 'ativos')::uuid, 'estorno', current_date - 1, (v_fb ->> 'filiais')::smallint, v_sai_b, 'estorno fictício B',
          v_autor, now() - interval '1 day', v_b);
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, chamado, chamado_fornecedor, observacao, criado_por, created_at, empresa_id)
  values ((v_fa ->> 'ativos')::uuid, 'envio_manutencao', current_date, (v_fa ->> 'filiais')::smallint, 'CH-F68B-A', 'FOR-F68B-A',
          'envio fictício A', v_autor, now(), v_a),
         ((v_fb ->> 'ativos')::uuid, 'envio_manutencao', current_date, (v_fb ->> 'filiais')::smallint, 'CH-F68B-B', 'FOR-F68B-B',
          'envio fictício B', v_autor, now(), v_b);
  select id into v_lan_a from public.lancamentos_item where empresa_id = v_a and observacao = 'obs fictícia A';
  select id into v_lan_b from public.lancamentos_item where empresa_id = v_b and observacao = 'obs fictícia B';
  insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, estorna_id, observacao, criado_por, empresa_id)
  values ((v_fa ->> 'itens')::smallint, (v_fa ->> 'filiais')::smallint, 'entrada', 1, current_date, v_lan_a, 'estorno de item fictício A', v_autor, v_a),
         ((v_fb ->> 'itens')::smallint, (v_fb ->> 'filiais')::smallint, 'entrada', 1, current_date, v_lan_b, 'estorno de item fictício B', v_autor, v_b);
  v_idsb := jsonb_build_array(v_fb ->> 'ativos');
  v_idsx := jsonb_build_array(gen_random_uuid()::text);
  select count(*) into v_cnt from (values
      -- a fixture tem, SIM, a linha de B que cada pedido leria (sem o filtro de empresa, ela voltaria)
      ((select count(*) from public.movimentacoes m where m.empresa_id = v_b and m.ativo_id = (v_fb ->> 'ativos')::uuid and m.chamado is not null) < 1),
      ((select count(*) from public.movimentacoes m where m.empresa_id = v_b and m.estorno_de = v_sai_b) <> 1),
      ((select count(*) from public.lancamentos_item l where l.empresa_id = v_b and l.estorna_id = v_lan_b) <> 1),
      -- os estornos e os lançamentos que estornam: o id de B não volta; o estorno de lançamento de B não aparece na lista de A
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', jsonb_build_array(v_sai_b), 'ate', current_date::text))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', v_idsx, 'ate', current_date::text))),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_lanc_estornados', jsonb_build_object('ate', current_date::text)) -> 'linhas') l
         where l ->> 'estorna_id' = v_lan_b::text) <> 0),
      -- o controle: os de A voltam (chamados, envios, estornos, o lançamento que estorna)
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_chamados', jsonb_build_object('ids', jsonb_build_array(v_fa ->> 'ativos'), 'ate', current_date::text)) -> 'linhas'), 0) < 1),
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_envios_manutencao', jsonb_build_object('ids', jsonb_build_array(v_fa ->> 'ativos'), 'ate', current_date::text)) -> 'linhas'), 0) <> 1),
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', jsonb_build_array(v_sai_a), 'ate', current_date::text)) -> 'linhas'), 0) <> 1),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_lanc_estornados', jsonb_build_object('ate', current_date::text)) -> 'linhas') l
         where l ->> 'estorna_id' = v_lan_a::text) <> 1),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', v_idsb))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', v_idsx))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_chamados', jsonb_build_object('ids', v_idsb, 'ate', current_date::text))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_chamados', jsonb_build_object('ids', v_idsx, 'ate', current_date::text))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_envios_manutencao', jsonb_build_object('ids', v_idsb, 'ate', current_date::text))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_envios_manutencao', jsonb_build_object('ids', v_idsx, 'ate', current_date::text))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_anotacoes', jsonb_build_object('ids', v_idsb, 'instante', now()::text))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_anotacoes', jsonb_build_object('ids', v_idsx, 'instante', now()::text))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', jsonb_build_array(v_fb ->> 'movimentacoes'), 'ate', current_date::text))
         is distinct from pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', v_idsx, 'ate', current_date::text))),
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', v_idsb)) -> 'linhas'), -1) <> 0),
      -- o controle: o id de A volta (o filtro não esvaziou tudo)
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', jsonb_build_array(v_fa ->> 'ativos'))) -> 'linhas'), 0) <> 1),
      (coalesce(jsonb_array_length(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_anotacoes', jsonb_build_object('ids', jsonb_build_array(v_fa ->> 'ativos'), 'instante', now()::text)) -> 'linhas'), 0) <> 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V14 um id de B com a sessão de A não volta — a mesma resposta de um id inexistente (ativos, chamados, envios, anotações, estornos), e o estorno de item de B não aparece; a fixture TEM a linha de B, e a de A volta',
       v_cnt, 17) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V15 — a sessão nos pedidos de leitura: a vencida, a encerrada e a de senha revogada são recusadas; a de A com o slug de
  --       B, recusa "empresa"; o token inventado, recusa "sessao"
  -- a criação NÃO pode abortar o roteiro: uma mutação que deixe outra senha nascer antes (a gestão sem a guarda da empresa
  -- cria a "Do operador" em A, e A chega ao teto de 5) faria esta chamada lançar 54000 — e o injetor leria "abortou", não
  -- "detectou" (o molde de f68_estado_como no teto, acima). Sem a senha, a V15 cai pelo `v_estado`, e o roteiro chega ao FIM.
  begin
    v_senha_f68b := pg_temp.f68_valor_como(v_adm_a,
      format('select public.senha_acesso_criar(%L, %L, %L)', v_a, 'Leitura F68B', 'senha-leitura-f68b'))::uuid;
  exception when others then
    v_senha_f68b := null;
  end;
  v_t_rev := pg_temp.f68_abrir(v_slug_a, 'senha-leitura-f68b', '10.6.8.1') ->> 'sessao';
  -- a vencida e a encerrada são de OUTRA senha, que continua ATIVA: a recusa delas só pode vir do vencimento e do
  -- encerramento (achado da revisão adversarial: com a mesma senha revogada, a conferência da senha as recusava por cima)
  v_t_venc := pg_temp.f68_abrir(v_slug_a, 'senha-igual-nas-duas', '10.6.8.2') ->> 'sessao';
  v_t_enc := pg_temp.f68_abrir(v_slug_a, 'senha-igual-nas-duas', '10.6.8.3') ->> 'sessao';
  v_estado := pg_temp.f68_dados(v_t_rev, v_slug_a, 'ler_filiais', '{}'::jsonb) ->> 'ok';   -- viva antes
  v_estado2 := (pg_temp.f68_dados(v_t_venc, v_slug_a, 'ler_filiais', '{}'::jsonb) ->> 'ok')
            || (pg_temp.f68_dados(v_t_enc, v_slug_a, 'ler_filiais', '{}'::jsonb) ->> 'ok');   -- vivas antes
  update public.sessoes_visualizador set criada_em = now() - interval '2 days', vence_em = now() - interval '1 day'
   where token_hash = extensions.digest(v_t_venc, 'sha256');
  perform pg_temp.f68_dados(v_t_enc, v_slug_a, 'encerrar', null);
  update public.senhas_acesso set ativa = false where empresa_id = v_a and id = v_senha_f68b;
  select count(*) into v_cnt from (values
      (v_estado is distinct from 'true'),
      (v_estado2 is distinct from 'truetrue'),
      -- a senha da vencida e da encerrada segue ATIVA (a recusa não vem dela)
      ((select count(*) from public.senhas_acesso s where s.empresa_id = v_a and s.id = v_senha_a and s.ativa) <> 1),
      (pg_temp.f68_dados(v_t_rev, v_slug_a, 'ler_filiais', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb),
      (pg_temp.f68_dados(v_t_venc, v_slug_a, 'ler_estado_atual', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb),
      (pg_temp.f68_dados(v_t_enc, v_slug_a, 'ler_resumo', v_per) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb),
      (pg_temp.f68_dados('token-inventado', v_slug_a, 'ler_filiais', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb),
      (pg_temp.f68_dados(v_t_a, v_slug_b, 'ler_filiais', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb),
      (pg_temp.f68_dados(v_t_b, v_slug_a, 'ler_estado_atual', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V15 os pedidos de leitura com a sessão vencida, encerrada ou de senha revogada (ou inventada) são recusados como "sessao" (a vencida e a encerrada com a senha ATIVA, vivas antes); a de A com o slug de B, como "empresa"',
       v_cnt, 9) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V16 — a MINIMIZAÇÃO nas leituras: nenhuma chave de pessoa e nenhum VALOR de pessoa em resposta nenhuma dos pedidos
  --       `ler_*`, com a fixture que TEM pessoa (a saída e o lançamento com colaborador e setor; a anotação com autor).
  --       Os ids internos SAEM até o servidor (decisão 30/11-1): aqui só a pessoa é proibida.
  v_idsa := jsonb_build_array(v_fa ->> 'ativos');
  v_respostas := array[
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', jsonb_build_object('slug', 'f65-f68b-a')),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filiais', '{}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_tipos_item', '{}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_asof', jsonb_build_object('data', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', v_idsa)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_anotacoes', jsonb_build_object('ids', v_idsa, 'instante', now()::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_chamados', jsonb_build_object('ids', v_idsa, 'ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_retornos_manutencao', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_devolucoes_fornecedor', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_envios_manutencao', jsonb_build_object('ids', v_idsa, 'ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_serie_mensal', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_serie_curta', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_por_motivo', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_tabela', v_per || '{"familia": "saidas"}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_tabela', v_per || '{"familia": "entradas"}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_tabela_total', v_per || '{"familia": "saidas"}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estornos', jsonb_build_object('ids', jsonb_build_array(v_fa ->> 'movimentacoes'), 'ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_minimos_itens', '{}'::jsonb),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_saldo_itens', jsonb_build_object('ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_mov_itens', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_frescor_itens', jsonb_build_object('ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_obs_itens', v_per),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_lanc_estornados', jsonb_build_object('ate', current_date::text)),
    pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_lancamentos', v_per)
  ];
  select count(*), coalesce(string_agg(distinct k, ', '), '') into v_cnt, v_lista
    from unnest(v_respostas) r, pg_temp.f68_chaves(r) k
   where k = any (k_pessoa_leituras);
  select count(*) into v_univ from unnest(v_respostas) r, pg_temp.f68_chaves(r) k;
  select v_cnt + count(*) into v_cnt from unnest(v_respostas) r
   where r::text like '%Fulano de Tal%' or r::text like '%Setor X%' or r::text like '%Fulano F65%';
  -- e cada pedido RESPONDEU (nenhuma recusa escondendo a minimização atrás de um "ok": false)
  select v_cnt + count(*) into v_cnt from unnest(v_respostas) r where (r ->> 'ok') is distinct from 'true';
  if pg_temp.assert_zero_de('V16 nenhuma chave nem valor de pessoa em NENHUMA resposta dos 25 pedidos de leitura, com a fixture que tem pessoa; e todos responderam' ||
       case when v_cnt > 0 then ' — vazou/recusou: ' || v_lista else '' end, v_cnt, v_univ) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- …e o que DEVE sair, sai: a saída de A está na tabela, com o patrimônio/ativo, e o lançamento com a observação
  select count(*) into v_cnt from (values
      ((select count(*) from jsonb_array_elements(v_respostas[16] -> 'linhas') l where l -> 'ativo' ->> 'id' = v_fa ->> 'ativos') <> 1),
      ((select count(*) from jsonb_array_elements(v_respostas[26] -> 'linhas') l where l ->> 'observacao' = 'obs fictícia A') <> 1),
      ((select count(*) from jsonb_array_elements(v_respostas[7] -> 'linhas') l where l ->> 'texto' like 'anotação fictícia F65%') <> 1),
      (coalesce((v_respostas[18] -> 'linhas' -> 0 ->> 'total')::int, -1) < 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V16b o que a lista das leituras deixa sair, sai: a saída (com o ativo), o lançamento (com a observação), a anotação (com o texto) e a contagem',
       v_cnt, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V17 — argumento fora da faixa é recusado ("argumentos"), antes de qualquer leitura
  select count(*) into v_cnt from (values
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', '{"de": "2026-02-10", "ate": "2026-02-01"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', '{"de": "2026-02-31", "ate": "2026-03-01"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', '{"de": "1899-12-31", "ate": "2026-03-01"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', '{"de": "26-02-01", "ate": "2026-03-01"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', '{"ate": "2026-03-01"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', jsonb_build_object('ids', (select jsonb_agg(gen_random_uuid()::text) from generate_series(1, 101))))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', '{"ids": ["nao-e-uuid"]}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{"tamanho": 0}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{"tamanho": 1001}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{"depois_de": "abc"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_serie_curta', v_per || '{"desde": -1}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_tabela', v_per || '{"familia": "pendencias"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{"filial": "1; drop"}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_anotacoes', jsonb_build_object('ids', v_idsa, 'instante', 'ontem'))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filial', '{"slug": "Com Espaco"}'::jsonb)),
      -- (revisão adversarial da F68B) o pedido por lote SEM ids; o cursor de keyset com o tipo errado; um cursor de keyset
      -- num pedido que não é por keyset
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_ativos', '{}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{"depois_de": 7}'::jsonb)),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_minimos_itens', jsonb_build_object('depois_de', gen_random_uuid()::text))),
      (pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', v_per || jsonb_build_object('depois_de', gen_random_uuid()::text)))
    ) as t(r) where r is distinct from '{"ok": false, "recusa": "argumentos"}'::jsonb;
  if pg_temp.assert_zero_de('V17 argumento fora da faixa é recusado (período invertido, data inexistente ou fora da faixa, formato, data faltando, ids acima de 100 ou não-uuid, tamanho 0 e 1.001, cursor inválido, família desconhecida, filial não numérica, instante inválido, slug fora do formato, lote sem ids, cursor de keyset com o tipo errado ou fora do keyset)',
       v_cnt, 19) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V18 — o CONSOLIDADO de A não soma B: as leituras por recorte (estado atual, as-of, resumo, saldo) só trazem A
  select count(*) into v_cnt from (values
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{}'::jsonb) -> 'linhas') l
         where l ->> 'id' = v_fb ->> 'ativos') <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_asof', jsonb_build_object('data', current_date::text)) -> 'linhas') l
         where l ->> 'ativo_id' = v_fb ->> 'ativos') <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_resumo', v_per) -> 'linhas') l
         where l ->> 'filial_slug' = 'f65-f68b-b') <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_filiais', '{}'::jsonb) -> 'linhas') l
         where l ->> 'slug' = 'f65-f68b-b') <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_saldo_itens', jsonb_build_object('ate', current_date::text)) -> 'linhas') l
         where (l ->> 'filial_id')::int = (v_fb ->> 'filiais')::int) <> 0),
      -- o CATÁLOGO de itens de B (saldo zero) não aparece no saldo nem na movimentação de itens de A: as duas rel_* de
      -- itens percorrem `itens` inteiro, e na porta não há RLS para cortá-lo — quem corta é o filtro da auxiliar (o achado
      -- do roteiro de equivalência, antes de qualquer apply)
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_saldo_itens', jsonb_build_object('ate', current_date::text)) -> 'linhas') l
         where (l ->> 'item_id')::int = (v_fb ->> 'itens')::int) <> 0),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_mov_itens', v_per) -> 'linhas') l
         where (l ->> 'item_id')::int = (v_fb ->> 'itens')::int) <> 0),
      -- o controle: o consolidado de A traz o ativo de A, e o item de A no saldo e na movimentação
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_estado_atual', '{}'::jsonb) -> 'linhas') l
         where l ->> 'id' = v_fa ->> 'ativos') <> 1),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_saldo_itens', jsonb_build_object('ate', current_date::text)) -> 'linhas') l
         where (l ->> 'item_id')::int = (v_fa ->> 'itens')::int) < 1),
      ((select count(*) from jsonb_array_elements(pg_temp.f68_dados(v_t_a, v_slug_a, 'ler_mov_itens', v_per) -> 'linhas') l
         where (l ->> 'item_id')::int = (v_fa ->> 'itens')::int) <> 1)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V18 o Consolidado de A não soma linha nem filial de B (estado atual, as-of, resumo, filiais, saldo) nem o catálogo de itens de B (saldo, movimentação); o ativo e o item de A estão lá',
       v_cnt, 10) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V6 — revogada, vencida, encerrada
  -- ==========================================================================
  v_t_rev := pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-4', '10.0.0.4') ->> 'sessao';
  v_estado := (pg_temp.f68_dados(v_t_rev, v_slug_a, 'sessao', null) ->> 'ok');   -- viva antes
  -- revogada pelo caminho que NÃO encerra as sessões (o update direto do app anterior, que a Skew Protection mantém no ar
  -- por até 12 h depois do deploy): quem mata a sessão é a conferência da senha ativa dentro de dados
  select id into v_senha_a2 from public.senhas_acesso where empresa_id = v_a and rotulo = 'Teto 4';
  update public.senhas_acesso set ativa = false where empresa_id = v_a and id = v_senha_a2;
  if pg_temp.assert_zero_de('V6a a senha revogada mata a sessão na chamada seguinte',
       (v_estado is distinct from 'true')::int
       + (pg_temp.f68_dados(v_t_rev, v_slug_a, 'sessao', null) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb)::int,
       2) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  v_t := pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-2', '10.0.0.5') ->> 'sessao';
  update public.sessoes_visualizador
     set criada_em = now() - interval '2 days', vence_em = now() - interval '1 day'
   where token_hash = extensions.digest(v_t, 'sha256');
  v_estado := pg_temp.f68_dados(v_t, v_slug_a, 'sessao', null)::text;
  v_r := pg_temp.f68_dados(v_t_b, v_slug_b, 'encerrar', null);
  if pg_temp.assert_zero_de('V6b a sessão vencida (no banco) e a encerrada (Sair) são recusadas',
       (v_estado is distinct from '{"ok": false, "recusa": "sessao"}')::int
       + (v_r is distinct from '{"ok": true}'::jsonb)::int
       + (pg_temp.f68_dados(v_t_b, v_slug_b, 'gerados', '{}'::jsonb) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb)::int
       + (pg_temp.f68_dados('token-inventado', v_slug_a, 'sessao', null) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb)::int,
       4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- V6c — revogar pela função ENCERRA as sessões da senha; reativá-la não ressuscita o acesso de antes
  --       …e SÓ as dela: o controle é uma sessão de OUTRA senha da A, e toda sessão aberta que não é da Teto 2 (de qualquer
  --       empresa) segue aberta — um encerramento sem o filtro de senha ou de empresa vira ✗ aqui
  v_t := pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-2', '10.0.0.7') ->> 'sessao';
  v_t_ctrl := pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-3', '10.0.0.8') ->> 'sessao';
  select id into v_senha_a2 from public.senhas_acesso where empresa_id = v_a and rotulo = 'Teto 2';
  select count(*) into v_cnt from public.sessoes_visualizador s
   where s.encerrada_em is null and s.senha_id <> v_senha_a2;
  v_estado := pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_definir_status(%L, %L, false)', v_a, v_senha_a2));
  select count(*) into v_n from public.sessoes_visualizador s
   where s.empresa_id = v_a and s.senha_id = v_senha_a2 and s.encerrada_em is null;
  v_estado2 := pg_temp.f68_estado_como(v_adm_a, format('select public.senha_acesso_definir_status(%L, %L, true)', v_a, v_senha_a2));
  if pg_temp.assert_zero_de('V6c revogar pela função encerra as sessões da senha (só as dela), e reativá-la não ressuscita o acesso de antes',
       (v_t is null)::int + (v_t_ctrl is null)::int + (v_cnt = 0)::int
       + (v_estado <> '00000')::int + (v_estado2 <> '00000')::int + (v_n <> 0)::int
       + ((select count(*) from public.sessoes_visualizador s
            where s.encerrada_em is null and s.senha_id <> v_senha_a2) <> v_cnt)::int
       + (pg_temp.f68_dados(v_t, v_slug_a, 'sessao', null) is distinct from '{"ok": false, "recusa": "sessao"}'::jsonb)::int
       + ((pg_temp.f68_dados(v_t_ctrl, v_slug_a, 'sessao', null) ->> 'ok') is distinct from 'true')::int,
       9) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V7 — scrypt nunca abre (a linha scrypt da fixture "casa" com a senha digitada pelo formato antigo; a porta não a lê)
  -- ==========================================================================
  if pg_temp.assert_zero_de('V7 hash scrypt (as senhas de antes da F68) nunca abre sessão',
       (pg_temp.f68_abrir(v_slug_a, 'qualquer', '10.0.0.6') is distinct from k_recusa)::int
       + (select count(*) from public.sessoes_visualizador s where s.senha_id = v_scrypt)::int, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V9 — o contador
  -- ==========================================================================
  -- (a) por (empresa, origem): 5 por janela; a 6ª da MESMA origem recusa "tentativas" — mesmo com a senha CERTA
  for i in 1 .. 5 loop
    v_r := pg_temp.f68_abrir(v_slug_b, 'errada-' || i, '10.9.9.9');
  end loop;
  v_r := pg_temp.f68_abrir(v_slug_b, 'senha-igual-nas-duas', '10.9.9.9');
  if pg_temp.assert_zero_de('V9a o contador por (empresa, origem): a 6ª tentativa da mesma origem na janela recusa "tentativas", mesmo com a senha certa',
       (v_r is distinct from '{"ok": false, "recusa": "tentativas"}'::jsonb)::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- (b) o teto por EMPRESA com origens forjadas em laço: a janela da B já tem N; completa até 20 com origens novas
  select tentativas into v_n from public.porta_tentativas where chave = 'empresa:' || v_b::text;
  update public.porta_tentativas set tentativas = 18 where chave = 'empresa:' || v_b::text;
  select count(*) into v_univ from public.porta_tentativas where chave like 'origem:' || v_b::text || ':%';
  v_rec := '{}';
  for i in 1 .. 3 loop
    v_rec := v_rec || pg_temp.f68_abrir(v_slug_b, 'senha-igual-nas-duas', 'forjada-' || i);
  end loop;
  select count(*) into v_cnt from (values
      (v_rec[1] ->> 'ok' is distinct from 'true'),
      (v_rec[2] ->> 'ok' is distinct from 'true'),
      (v_rec[3] is distinct from '{"ok": false, "recusa": "tentativas"}'::jsonb),
      ((select count(*) from public.porta_tentativas where chave like 'origem:' || v_b::text || ':%') <> v_univ + 2)
    ) as t(ruim) where ruim;
  if pg_temp.assert_zero_de('V9b o teto por EMPRESA: origens forjadas em laço esbarram na 21ª tentativa da janela (mesmo com a senha certa), e a origem estourada nem é gravada',
       v_cnt, 4) then v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- (c) e o teto de uma empresa não tranca a outra
  if pg_temp.assert_zero_de('V9c o teto da B não tranca a porta da A',
       ((pg_temp.f68_abrir(v_slug_a, 'senha-do-teto-3', 'forjada-a') ->> 'ok') is distinct from 'true')::int, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- (d) slug inexistente: um balde só
  select count(*) into v_cnt from public.porta_tentativas p
   where p.chave like 'empresa:%' and p.chave <> 'empresa:inexistente'
     and not exists (select 1 from public.empresas e where 'empresa:' || e.id::text = p.chave);
  if pg_temp.assert_zero_de('V9d slug inexistente conta num balde único (empresa:inexistente) — a tabela não cresce com slugs inventados',
       v_cnt, (select count(*) from public.porta_tentativas where chave like 'empresa:%')) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ==========================================================================
  -- V12 — o pior caso de dados: um snapshot do tamanho do MAIOR de produção (129.293 bytes; aqui ~400 linhas de saídas
  -- e 400 de entradas) servido pela projeção da lista branca, como anon, bem dentro dos 3 s do papel. O teto não chega a
  -- este bloco por set role (o roteiro mede o tempo da chamada).
  -- ==========================================================================
  insert into public.relatorios_gerados (empresa_id, filial_id, periodo_de, periodo_ate, versao, gerado_por, dados)
  values (v_a, null, '2002-01-01', '2002-01-07', 1, v_autor, jsonb_build_object(
    'meta', jsonb_build_object('filialSlug', 'geral', 'filialNome', 'Consolidado', 'ehGeral', true, 'de', '2002-01-01',
                               'ate', '2002-01-07', 'periodoRotulo', 'F68 grande', 'schema', 2),
    'saidas', (select jsonb_agg(jsonb_build_object('id', 'm' || g, 'data', '2002-01-02', 'filial', 'Filial Fictícia',
                 'categoria', 'notebook', 'modelo', 'Modelo Fictício ' || g, 'patrimonio', 'WAP' || lpad(g::text, 7, '0'),
                 'tipo', 'entrega', 'motivo', 'Motivo', 'chamado', 'CH-' || g, 'colaboradorSetor', 'Fulano de Tal',
                 'termo', 'Termo', 'obs', 'observação da linha ' || g, 'ativoId', 'a' || g)) from generate_series(1, 400) g),
    'entradas', (select jsonb_agg(jsonb_build_object('id', 'n' || g, 'data', '2002-01-03', 'filial', 'Filial Fictícia',
                 'categoria', 'notebook', 'modelo', 'Modelo Fictício ' || g, 'patrimonio', 'WAP' || lpad((g + 500)::text, 7, '0'),
                 'tipo', 'devolucao', 'motivo', 'Motivo', 'colaborador', 'Fulano de Tal', 'setor', 'Setor X',
                 'itensFaltantes', jsonb_build_array('mouse', 'cabo'), 'obs', 'obs ' || g, 'ativoId', 'b' || g))
                 from generate_series(1, 400) g)
  )) returning id into v_g2;
  select octet_length(dados::text) into v_n from public.relatorios_gerados where id = v_g2;
  v_inicio := clock_timestamp();
  v_r := pg_temp.f68_dados(v_t_a, v_slug_a, 'gerado', jsonb_build_object('id', v_g2));
  v_ms := extract(epoch from clock_timestamp() - v_inicio) * 1000;
  raise notice '(medição) V12: snapshot de % bytes servido pela porta em % ms', v_n, round(v_ms);
  if pg_temp.assert_zero_de('V12 o pior caso de dados (um snapshot de ~130 KB) sai inteiro pela projeção, sem nomes, bem dentro dos 3 s do anon',
       (v_n < 120000)::int
       + ((v_r ->> 'ok') is distinct from 'true')::int
       -- (coalesce: uma recusa aqui é ✗, nunca a contagem NULA que aborta o roteiro e cega o injetor)
       + (coalesce(jsonb_array_length(v_r -> 'gerado' -> 'dados' -> 'saidas'), -1) <> 400)::int
       + (v_r::text like '%Fulano de Tal%')::int
       + (v_ms >= 3000)::int, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  raise notice 'FIM isolamento_viewer: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
