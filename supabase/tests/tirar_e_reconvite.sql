-- =====================================================================================================================
-- tirar_e_reconvite.sql — F70C (09/12/2026): "Tirar da empresa" e o reconvite que REABRE (decisão 09/12-1 do Johnny;
-- PLAN-F70C §2.1, decisões 1 a 4). Duas empresas: A = a legada do CI; B = a "Empresa Alfa" FICTÍCIA (`@alfa.example`).
-- =====================================================================================================================
--   T1      tirar: a linha de membros FICA (a mesma, inativa, com encerrado_em) — nunca apagada; "tinha/tem" certos
--   T2      os vínculos de filial DESTA empresa saem; os da outra empresa ficam
--   T3      o nome continua legível por um colega de B (a RLS de profiles, pela perfis_de_colegas)
--   T4      o encerrado some da lista (contas_da_empresa) e a busca o trata como não-membro (conta_por_email)
--   T5      o último administrador não sai (a plataforma NÃO conta, 01/12-5)
--   T6      ninguém tira a si mesmo
--   T7      a conta da plataforma não é alvo
--   T8      outra empresa: 42501 (o admin de A pedindo em B; o admin de A pedindo em A por alguém só de B)
--   T9      tirar o único vínculo ativo: tinha = t, tem = f (o login segue a regra do desativar)
--   T10     tirar quem já foi tirado: 22023, com a frase do convite
--   T11     tirar quem está desativado: encerra (tinha = f, tem = f)
--   R1      "Reativar" (definir_situacao_na_empresa) de um encerrado: 22023 com a frase que manda convidar de novo
--   R2      editar filiais de um encerrado (página velha): a mesma recusa, nenhuma filial volta
--   R3      o reconvite REABRE a MESMA linha, com o cargo e as filiais do convite (e o "tinha/tem/outra" certos)
--   R4      o reconvite do que só tinha esta empresa: tinha = f (o app tira o bloqueio), outra = f (o link pode sair)
--   R5      depois do reconvite, a busca volta a dizer "membro aqui"
--   R6      a linha NÃO encerrada continua 23505 ("use Editar"), byte a byte como antes
-- Tudo numa transação que termina em ROLLBACK. Fixtures 100% fictícias.
-- =====================================================================================================================

begin;

-- O CI não tem grant de tabela para authenticated (os roteiros plantam o seu): a leitura do nome em T3 precisa dele.
grant select on public.profiles to authenticated;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  k_admin_a   constant uuid := '00000000-f70c-4000-8000-0000000000a1';
  k_admin_a2  constant uuid := '00000000-f70c-4000-8000-0000000000a2';  -- 2º admin de A (para A nunca ficar sem admin)
  k_so_a      constant uuid := '00000000-f70c-4000-8000-0000000000a3';  -- operador só de A, com filial (T9, R4)
  k_inativo_a constant uuid := '00000000-f70c-4000-8000-0000000000a4';  -- desativado em A, só A (T11)
  k_admin_b   constant uuid := '00000000-f70c-4000-8000-0000000000b1';  -- o ÚNICO admin de B (T5)
  k_colega_b  constant uuid := '00000000-f70c-4000-8000-0000000000b2';  -- consulta só de B: o colega que lê o nome (T3, R6)
  k_so_b      constant uuid := '00000000-f70c-4000-8000-0000000000b3';  -- consulta só de B (T8)
  k_alvo      constant uuid := '00000000-f70c-4000-8000-0000000000c1';  -- a conta fictícia NAS DUAS: operador em A e em B
  k_plat      constant uuid := '00000000-f70c-4000-8000-0000000000d1';  -- a plataforma (sem membership)
  v_emp_a  uuid := public.empresa_legada();
  v_emp_b  uuid;
  v_fa     smallint;
  v_fb     smallint;
  v_fb2    smallint;
  v_err    text;
  v_msg    text;
  v_n      bigint;
  v_id     uuid;
  v_id2    uuid;
  r        record;
  v_tinha  boolean;
  v_tem    boolean;
  v_outra  boolean;
begin
  -- ---------------------------------------------------------------- as fixtures
  insert into public.empresas (slug, nome, sigla) values ('f70c-alfa-tirar', 'Empresa Alfa (F70C, tirar)', 'ALFA') returning id into v_emp_b;
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@alfa.example');
  select id into v_fa from public.filiais where empresa_id = v_emp_a and ativo order by id limit 1;
  insert into public.filiais (nome, slug, empresa_id) values ('F70C Alfa Um', 'f70c-alfa-um', v_emp_b) returning id into v_fb;
  insert into public.filiais (nome, slug, empresa_id) values ('F70C Alfa Dois', 'f70c-alfa-dois', v_emp_b) returning id into v_fb2;

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.email, '', now(), now(), now()
    from (values
      (k_admin_a, 'f70c.admin.a@wap.ind.br'), (k_admin_a2, 'f70c.admin.a2@wap.ind.br'), (k_so_a, 'f70c.so.a@wap.ind.br'),
      (k_inativo_a, 'f70c.inativo.a@wap.ind.br'), (k_admin_b, 'f70c.admin.b@alfa.example'),
      (k_colega_b, 'f70c.colega.b@alfa.example'), (k_so_b, 'f70c.so.b@alfa.example'), (k_alvo, 'f70c.alvo@alfa.example'),
      (k_plat, 'f70c.plataforma@wap.ind.br')
    ) as x(id, email);
  perform pg_temp.plantar_cargo(k_admin_a, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_admin_a2, 'admin', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_so_a, 'operador', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_inativo_a, 'consulta', false, v_emp_a);
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_colega_b, 'consulta', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_so_b, 'consulta', true, v_emp_b);
  perform pg_temp.plantar_cargo(k_alvo, 'operador', true, v_emp_a);
  perform pg_temp.plantar_cargo(k_alvo, 'operador', true, v_emp_b);
  perform pg_temp.plantar_plataforma(k_plat);
  perform set_config('estoque.gestao_usuarios', 'on', true);
  insert into public.operador_filiais (empresa_id, membro_id, usuario_id, filial_id)
  select m.empresa_id, m.id, m.profile_id, f.f
    from public.membros m
    join (values (k_so_a, v_emp_a, v_fa), (k_alvo, v_emp_a, v_fa), (k_alvo, v_emp_b, v_fb)) as f(p, e, f)
      on f.p = m.profile_id and f.e = m.empresa_id;
  perform set_config('estoque.gestao_usuarios', 'off', true);

  -- ---------------------------------------------------------------- T1 tirar: a linha fica, encerrada e inativa
  select m.id into v_id from public.membros m where m.empresa_id = v_emp_b and m.profile_id = k_alvo;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin
    v_tinha := null; v_tem := null; v_outra := null;
    select t.tinha_vinculo_ativo, t.tem_vinculo_ativo into v_tinha, v_tem from public.tirar_da_empresa(v_emp_b, k_alvo) t;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_tinha and v_tem
     and exists (select 1 from public.membros m where m.id = v_id and m.empresa_id = v_emp_b and m.profile_id = k_alvo
                    and not m.ativo and m.encerrado_em is not null)
     and (select count(*) from public.membros m where m.profile_id = k_alvo) = 2 then
    v_ok := v_ok + 1; raise notice '✓ T1 tirar de B: a MESMA linha fica, inativa e encerrada; tinha = t, tem = t (A continua ativa)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T1 tirar não deixou a linha encerrada (erro %; tinha % tem %)',
      coalesce(v_err, 'nenhum'), v_tinha, v_tem;
  end if;

  -- ---------------------------------------------------------------- T2 os vínculos de filial
  if not exists (select 1 from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_b)
     and exists (select 1 from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_a) then
    v_ok := v_ok + 1; raise notice '✓ T2 os vínculos de filial de B saíram; os de A ficaram';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T2 os vínculos de filial não seguiram o tirar (B % · A %)',
      (select count(*) from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_b),
      (select count(*) from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_a);
  end if;

  -- ---------------------------------------------------------------- T3 o nome continua legível por um colega de B
  perform set_config('request.jwt.claims', json_build_object('sub', k_colega_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v_n from public.profiles p where p.id = k_alvo;
  perform set_config('role', 'none', true);
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ T3 o colega de B continua lendo o perfil (o nome no "Quem fez") de quem foi tirado';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T3 o colega de B perdeu o nome de quem foi tirado (% linhas)', v_n;
  end if;

  -- ---------------------------------------------------------------- T4 a lista e a busca
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  select count(*), count(*) filter (where c.id = k_alvo) into v_n, v_msg from public.contas_da_empresa(v_emp_b) c;
  select * into r from public.conta_por_email(v_emp_b, 'f70c.alvo@alfa.example');
  if v_msg = '0' and v_n = 3 and r.existe and not r.membro_aqui and r.papel_aqui is null and r.ativo_aqui is null
     and r.tem_outra_empresa and r.dominio_aceito_aqui then
    v_ok := v_ok + 1; raise notice '✓ T4 o encerrado sumiu da lista de B (3 contas) e a busca o trata como não-membro (cargo nulo)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T4 o encerrado ainda aparece (lista % linhas, % do alvo; membro_aqui %, papel_aqui %)',
      v_n, v_msg, r.membro_aqui, r.papel_aqui;
  end if;

  -- ---------------------------------------------------------------- T5 o último administrador (a plataforma não conta)
  perform set_config('request.jwt.claims', json_build_object('sub', k_plat, 'role', 'authenticated')::text, true);
  v_err := null;
  -- se o último administrador SAIR (a trava quebrada), o efeito é desfeito aqui mesmo (a sentinela derruba a subtransação):
  -- B sem administrador contaminaria R1–R6 e abortaria o roteiro antes do FIM — o injetor exige o FIM (CI de 09/12)
  begin
    perform public.tirar_da_empresa(v_emp_b, k_admin_b);
    v_err := 'nenhum';
    raise exception 'F70C_T5_DESFAZ' using errcode = 'P0001';
  exception when others then
    if v_err is null then v_err := sqlstate; end if;
  end;
  if v_err = '42501' and exists (select 1 from public.membros m where m.empresa_id = v_emp_b and m.profile_id = k_admin_b
                                     and m.ativo and m.encerrado_em is null) then
    v_ok := v_ok + 1; raise notice '✓ T5 nem a plataforma tira o último administrador ativo de B (42501; a plataforma não conta)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T5 o último administrador de B saiu (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- T6 a si mesmo
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.tirar_da_empresa(v_emp_a, k_admin_a); exception when others then v_err := sqlstate; end;
  if v_err = '42501' and exists (select 1 from public.membros m where m.empresa_id = v_emp_a and m.profile_id = k_admin_a and m.ativo) then
    v_ok := v_ok + 1; raise notice '✓ T6 ninguém tira a si mesmo (42501)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T6 o admin tirou a si mesmo (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- T7 a plataforma não é alvo
  v_err := null;
  begin perform public.tirar_da_empresa(v_emp_a, k_plat); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  if v_err = '42501' and v_msg like '%suporte do sistema%' then
    v_ok := v_ok + 1; raise notice '✓ T7 a conta da plataforma não é alvo de tirar (42501, "suporte do sistema")';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T7 a plataforma virou alvo de tirar (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- T8 outra empresa
  v_err := null;
  begin perform public.tirar_da_empresa(v_emp_b, k_so_b); exception when others then v_err := sqlstate; end;
  v_msg := null;
  begin perform public.tirar_da_empresa(v_emp_a, k_so_b); exception when others then v_msg := sqlstate; end;
  if v_err = '42501' and v_msg = '42501'
     and exists (select 1 from public.membros m where m.empresa_id = v_emp_b and m.profile_id = k_so_b and m.ativo and m.encerrado_em is null) then
    v_ok := v_ok + 1; raise notice '✓ T8 o admin só de A não tira ninguém de B, nem por A (42501 nos dois)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T8 o admin de A alcançou B (sqlstate em B %, por A %)', coalesce(v_err, 'nenhum'), coalesce(v_msg, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- T9 o único vínculo ativo
  v_err := null;
  begin
    v_tinha := null; v_tem := null; v_outra := null;
    select t.tinha_vinculo_ativo, t.tem_vinculo_ativo into v_tinha, v_tem from public.tirar_da_empresa(v_emp_a, k_so_a) t;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and v_tinha and not v_tem
     and not exists (select 1 from public.operador_filiais vf where vf.usuario_id = k_so_a) then
    v_ok := v_ok + 1; raise notice '✓ T9 tirar o único vínculo ativo: tinha = t, tem = f (o login é bloqueado pela regra do desativar)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T9 o "tinha/tem" do tirar veio errado (erro %; tinha % tem %)',
      coalesce(v_err, 'nenhum'), v_tinha, v_tem;
  end if;

  -- ---------------------------------------------------------------- T10 tirar de novo
  v_err := null;
  begin perform public.tirar_da_empresa(v_emp_a, k_so_a); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  if v_err = '22023' and v_msg like '%Convidar usuário%' then
    v_ok := v_ok + 1; raise notice '✓ T10 tirar quem já foi tirado: 22023, com a frase que manda convidar de novo';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T10 tirar de novo não recusou com a frase do convite (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- T11 tirar quem está desativado
  v_err := null;
  begin
    v_tinha := null; v_tem := null; v_outra := null;
    select t.tinha_vinculo_ativo, t.tem_vinculo_ativo into v_tinha, v_tem from public.tirar_da_empresa(v_emp_a, k_inativo_a) t;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and not v_tinha and not v_tem
     and exists (select 1 from public.membros m where m.empresa_id = v_emp_a and m.profile_id = k_inativo_a
                    and not m.ativo and m.encerrado_em is not null) then
    v_ok := v_ok + 1; raise notice '✓ T11 tirar quem estava desativado: encerra (tinha = f, tem = f)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ T11 tirar o desativado falhou (erro %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R1 "Reativar" um encerrado
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  v_err := null;
  begin perform public.definir_situacao_na_empresa(v_emp_b, k_alvo, true); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  if v_err = '22023' and v_msg like '%Convidar usuário%'
     and exists (select 1 from public.membros m where m.empresa_id = v_emp_b and m.profile_id = k_alvo and not m.ativo and m.encerrado_em is not null) then
    v_ok := v_ok + 1; raise notice '✓ R1 "Reativar" um encerrado recusa (22023) com a frase que manda convidar de novo';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R1 o encerrado voltou por "Reativar" (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R2 editar filiais de um encerrado
  v_err := null;
  begin perform public.definir_vinculos_usuario(v_emp_b, k_alvo, array[v_fb2]::smallint[]); exception when others then v_err := sqlstate; end;
  if v_err = '22023' and not exists (select 1 from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_b) then
    v_ok := v_ok + 1; raise notice '✓ R2 editar as filiais de um encerrado (página velha) recusa; nenhuma filial volta';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R2 o encerrado ganhou filial por "Editar" (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R3 o reconvite reabre a MESMA linha
  v_err := null;
  begin
    v_tinha := null; v_tem := null; v_outra := null;
    select t.tinha_vinculo_ativo, t.tem_vinculo_ativo, t.tem_outra_empresa into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_b, k_alvo, 'consulta', '{}'::smallint[]) t;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  -- o cargo do CONVITE (consulta, não o operador de antes) e as filiais do convite (nenhuma)
  if v_err is null and v_tinha and v_tem and v_outra
     and exists (select 1 from public.membros m where m.id = v_id and m.ativo and m.encerrado_em is null and m.papel = 'consulta')
     and (select count(*) from public.membros m where m.profile_id = k_alvo and m.empresa_id = v_emp_b) = 1
     and not exists (select 1 from public.operador_filiais vf where vf.usuario_id = k_alvo and vf.empresa_id = v_emp_b) then
    v_ok := v_ok + 1; raise notice '✓ R3 o reconvite reabre a MESMA linha com o cargo do convite (consulta); tinha t, tem t, outra t';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R3 o reconvite não reabriu a linha com o cargo do convite (erro %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R4 o reconvite de quem só tinha esta empresa
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  select m.id into v_id2 from public.membros m where m.empresa_id = v_emp_a and m.profile_id = k_so_a;
  v_err := null;
  begin
    v_tinha := null; v_tem := null; v_outra := null;
    select t.tinha_vinculo_ativo, t.tem_vinculo_ativo, t.tem_outra_empresa into v_tinha, v_tem, v_outra from public.vincular_conta(v_emp_a, k_so_a, 'operador', array[v_fa]::smallint[]) t;
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null and not v_tinha and v_tem and not v_outra
     and exists (select 1 from public.membros m where m.id = v_id2 and m.ativo and m.encerrado_em is null and m.papel = 'operador')
     and exists (select 1 from public.operador_filiais vf where vf.membro_id = v_id2 and vf.filial_id = v_fa) then
    v_ok := v_ok + 1; raise notice '✓ R4 o reconvite de quem só tinha A: tinha = f (sai o bloqueio), outra = f; a filial do convite gravada';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R4 o reconvite de quem só tinha A veio errado (erro %)', coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R5 a busca volta a dizer "membro aqui"
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  -- os três campos lidos em variáveis próprias: uma recusa (42501) não aborta o roteiro nem deixa o record da busca anterior
  v_tinha := null; v_tem := null; v_msg := null; v_err := null;
  begin
    select c.membro_aqui, c.ativo_aqui, c.papel_aqui::text into v_tinha, v_tem, v_msg
      from public.conta_por_email(v_emp_b, 'f70c.alvo@alfa.example') c;
  exception when others then v_err := sqlstate;
  end;
  if v_err is null and v_tinha and v_msg = 'consulta' and v_tem then
    v_ok := v_ok + 1; raise notice '✓ R5 depois do reconvite a busca volta a dizer "membro aqui" (consulta, ativo)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R5 a busca depois do reconvite: membro_aqui % papel_aqui % (sqlstate %)', v_tinha, v_msg, coalesce(v_err, 'nenhum');
  end if;

  -- ---------------------------------------------------------------- R6 a linha não encerrada continua 23505
  v_err := null;
  begin perform public.vincular_conta(v_emp_b, k_colega_b, 'consulta', '{}'::smallint[]); exception when others then v_err := sqlstate; v_msg := sqlerrm; end;
  if v_err = '23505' and v_msg like '%use "Editar"%' then
    v_ok := v_ok + 1; raise notice '✓ R6 quem já tem acesso (linha não encerrada) continua 23505 ("use Editar")';
  else
    v_falhas := v_falhas + 1; raise warning '✗ R6 o vínculo da linha não encerrada mudou (sqlstate %)', coalesce(v_err, 'nenhum');
  end if;

  raise notice 'FIM tirar_e_reconvite: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
