-- =====================================================================================================================
-- 0261_snapshot_e_hash_da_empresa.sql — F73 (11/12/2026): o hash, a leitura do snapshot e o registro, por empresa
-- =====================================================================================================================
-- classe: ADITIVA (sete funções novas; nenhuma linha existente muda)
--
-- O snapshot de UMA empresa (PLAN-F73 D2/D3/D5/D14) é lido pelo BANCO, numa consulta só, e gravado no bucket
-- `snapshots` pelo servidor (o módulo `src/lib/empresa/snapshot.ts`, com o service role). Esta migration dá ao módulo:
--
--   · `hash_da_empresa(p_empresa)` — o hash por tabela (md5 das linhas da empresa em `to_jsonb`, ordenadas pelo texto em
--     colação "C", uma por linha) e o hash da EMPRESA (md5 de `tabela:hash` na ordem do censo, separados por `|`). A
--     MESMA fórmula nos dois bancos e no CI: o `jsonb` normaliza a ordem das chaves, e `set timezone = 'UTC'` fixa o
--     texto dos `timestamptz` (o `to_jsonb` os escreve no fuso da sessão). É ele que a restauração confere contra o
--     manifesto e que a remoção confere contra o snapshot imediatamente anterior.
--   · `snapshot_da_empresa(p_empresa)` — as linhas de TODA tabela do snapshot (o censo, `no_snapshot`), as contagens,
--     os hashes, a impressão do esquema, a última migration do ledger (informativa), o `nao_incluido` e os caminhos dos
--     `.docx` da empresa que existem no bucket `termos` — num `jsonb`. `stable`: todas as leituras no MESMO snapshot MVCC
--     da chamada, então o manifesto e os dados são coerentes entre si sem trava nenhuma.
--   · `empresas_para_snapshot()` — as empresas que a rotina semanal guarda (todas).
--   · `pedir_snapshot(p_empresa, p_motivo)` — a PLATAFORMA, pela sessão de quem clicou, pede o snapshot (sob demanda ou
--     antes de remover): grava `snapshot_pedido` em `eventos_plataforma` e devolve o id do pedido. O servidor só gera e
--     registra com esse pedido (a guarda da Server Action dá a mensagem; a segurança é a RPC).
--   · `registrar_snapshot(...)` — o service role registra o arquivo gravado (`snapshots_empresa`) e a trilha
--     (`snapshot_gerado`), na mesma transação; o pedido é usado UMA vez, é da mesma empresa e tem menos de 15 min.
--   · `snapshots_para_podar(p_empresa, p_manter)` e `registrar_poda_de_snapshots(p_empresa, p_ids)` — a rotina semanal
--     guarda os `p_manter` SEMANAIS mais recentes; os outros motivos só saem pelo expurgo.
--
-- Quem executa: o hash, a leitura e o registro, SÓ o service role (o servidor, depois da guarda); o pedido, `authenticated`
-- com a guarda da plataforma ANTES de qualquer leitura (42501). Nenhuma recebe tabela, coluna ou SQL. Todas chamam
-- `conferir_censo()` antes de ler (uma tabela com `empresa_id` fora do censo RECUSA).
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.hash_da_empresa(p_empresa uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_tabelas jsonb;
  v_empresa text;
begin
  perform public.conferir_censo();
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'A empresa informada não existe.' using errcode = 'P0002';
  end if;

  with h (tabela, linhas, hash) as (
    select 'empresas', count(*), md5(coalesce(string_agg(to_jsonb(t01)::text, E'\n' order by to_jsonb(t01)::text collate "C"), ''))
      from public.empresas t01 where t01.id = p_empresa
    union all
    select 'empresa_dominios', count(*), md5(coalesce(string_agg(to_jsonb(t02)::text, E'\n' order by to_jsonb(t02)::text collate "C"), ''))
      from public.empresa_dominios t02 where t02.empresa_id = p_empresa
    union all
    select 'filiais', count(*), md5(coalesce(string_agg(to_jsonb(t03)::text, E'\n' order by to_jsonb(t03)::text collate "C"), ''))
      from public.filiais t03 where t03.empresa_id = p_empresa
    union all
    select 'motivos', count(*), md5(coalesce(string_agg(to_jsonb(t04)::text, E'\n' order by to_jsonb(t04)::text collate "C"), ''))
      from public.motivos t04 where t04.empresa_id = p_empresa
    union all
    select 'tipos_item', count(*), md5(coalesce(string_agg(to_jsonb(t05)::text, E'\n' order by to_jsonb(t05)::text collate "C"), ''))
      from public.tipos_item t05 where t05.empresa_id = p_empresa
    union all
    select 'import_prefixos_patrimonio', count(*), md5(coalesce(string_agg(to_jsonb(t06)::text, E'\n' order by to_jsonb(t06)::text collate "C"), ''))
      from public.import_prefixos_patrimonio t06 where t06.empresa_id = p_empresa
    union all
    select 'import_termos_categoria', count(*), md5(coalesce(string_agg(to_jsonb(t07)::text, E'\n' order by to_jsonb(t07)::text collate "C"), ''))
      from public.import_termos_categoria t07 where t07.empresa_id = p_empresa
    union all
    select 'import_termos_estado', count(*), md5(coalesce(string_agg(to_jsonb(t08)::text, E'\n' order by to_jsonb(t08)::text collate "C"), ''))
      from public.import_termos_estado t08 where t08.empresa_id = p_empresa
    union all
    select 'membros', count(*), md5(coalesce(string_agg(to_jsonb(t09)::text, E'\n' order by to_jsonb(t09)::text collate "C"), ''))
      from public.membros t09 where t09.empresa_id = p_empresa
    union all
    select 'senhas_acesso', count(*), md5(coalesce(string_agg(to_jsonb(t10)::text, E'\n' order by to_jsonb(t10)::text collate "C"), ''))
      from public.senhas_acesso t10 where t10.empresa_id = p_empresa
    union all
    select 'eventos_admin', count(*), md5(coalesce(string_agg(to_jsonb(t12)::text, E'\n' order by to_jsonb(t12)::text collate "C"), ''))
      from public.eventos_admin t12 where t12.empresa_id = p_empresa
    union all
    select 'kits_modelos', count(*), md5(coalesce(string_agg(to_jsonb(t13)::text, E'\n' order by to_jsonb(t13)::text collate "C"), ''))
      from public.kits_modelos t13 where t13.empresa_id = p_empresa
    union all
    select 'colaboradores', count(*), md5(coalesce(string_agg(to_jsonb(t14)::text, E'\n' order by to_jsonb(t14)::text collate "C"), ''))
      from public.colaboradores t14 where t14.empresa_id = p_empresa
    union all
    select 'itens', count(*), md5(coalesce(string_agg(to_jsonb(t15)::text, E'\n' order by to_jsonb(t15)::text collate "C"), ''))
      from public.itens t15 where t15.empresa_id = p_empresa
    union all
    select 'unidades_apelidos', count(*), md5(coalesce(string_agg(to_jsonb(t16)::text, E'\n' order by to_jsonb(t16)::text collate "C"), ''))
      from public.unidades_apelidos t16 where t16.empresa_id = p_empresa
    union all
    select 'operador_filiais', count(*), md5(coalesce(string_agg(to_jsonb(t17)::text, E'\n' order by to_jsonb(t17)::text collate "C"), ''))
      from public.operador_filiais t17 where t17.empresa_id = p_empresa
    union all
    select 'import_logs', count(*), md5(coalesce(string_agg(to_jsonb(t18)::text, E'\n' order by to_jsonb(t18)::text collate "C"), ''))
      from public.import_logs t18 where t18.empresa_id = p_empresa
    union all
    select 'relatorios_gerados', count(*), md5(coalesce(string_agg(to_jsonb(t19)::text, E'\n' order by to_jsonb(t19)::text collate "C"), ''))
      from public.relatorios_gerados t19 where t19.empresa_id = p_empresa
    union all
    select 'ativos', count(*), md5(coalesce(string_agg(to_jsonb(t20)::text, E'\n' order by to_jsonb(t20)::text collate "C"), ''))
      from public.ativos t20 where t20.empresa_id = p_empresa
    union all
    select 'movimentacoes', count(*), md5(coalesce(string_agg(to_jsonb(t21)::text, E'\n' order by to_jsonb(t21)::text collate "C"), ''))
      from public.movimentacoes t21 where t21.empresa_id = p_empresa
    union all
    select 'anotacoes', count(*), md5(coalesce(string_agg(to_jsonb(t22)::text, E'\n' order by to_jsonb(t22)::text collate "C"), ''))
      from public.anotacoes t22 where t22.empresa_id = p_empresa
    union all
    select 'pendencias_item', count(*), md5(coalesce(string_agg(to_jsonb(t23)::text, E'\n' order by to_jsonb(t23)::text collate "C"), ''))
      from public.pendencias_item t23 where t23.empresa_id = p_empresa
    union all
    select 'lancamentos_item', count(*), md5(coalesce(string_agg(to_jsonb(t24)::text, E'\n' order by to_jsonb(t24)::text collate "C"), ''))
      from public.lancamentos_item t24 where t24.empresa_id = p_empresa
    union all
    select 'termos_gerados', count(*), md5(coalesce(string_agg(to_jsonb(t25)::text, E'\n' order by to_jsonb(t25)::text collate "C"), ''))
      from public.termos_gerados t25 where t25.empresa_id = p_empresa
  )
  select jsonb_object_agg(h.tabela, jsonb_build_object('linhas', h.linhas, 'hash', h.hash)),
         md5(string_agg(h.tabela || ':' || h.hash, '|' order by k.ordem))
    into v_tabelas, v_empresa
    from h
    join public.censo_da_empresa() k on k.tabela = h.tabela;

  return jsonb_build_object('tabelas', v_tabelas, 'hash_empresa', v_empresa);
end;
$$;

comment on function public.hash_da_empresa(uuid) is
  'F73 (0261): o hash por tabela (md5 das linhas da empresa em to_jsonb, ordenadas pelo texto em colação C, uma por linha) e o hash da EMPRESA (md5 de tabela:hash na ordem do censo, separados por |), para as tabelas do snapshot. set timezone = UTC fixa o texto dos timestamptz. A restauração o confere contra o manifesto; a remoção, contra o snapshot antes_de_remover. Só o service role executa. Recusa censo divergente (F73_CENSO).';
revoke all on function public.hash_da_empresa(uuid) from public, anon, authenticated;
grant execute on function public.hash_da_empresa(uuid) to service_role;

create function public.snapshot_da_empresa(p_empresa uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_hash     jsonb;
  v_tabelas  jsonb;
  v_docx     jsonb;
  v_ultima   text;
begin
  perform public.conferir_censo();
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'A empresa informada não existe.' using errcode = 'P0002';
  end if;

  v_hash := public.hash_da_empresa(p_empresa);

  select jsonb_build_object(
    'empresas',                   (select coalesce(jsonb_agg(to_jsonb(t01) order by to_jsonb(t01)::text collate "C"), '[]'::jsonb) from public.empresas t01 where t01.id = p_empresa),
    'empresa_dominios',           (select coalesce(jsonb_agg(to_jsonb(t02) order by to_jsonb(t02)::text collate "C"), '[]'::jsonb) from public.empresa_dominios t02 where t02.empresa_id = p_empresa),
    'filiais',                    (select coalesce(jsonb_agg(to_jsonb(t03) order by to_jsonb(t03)::text collate "C"), '[]'::jsonb) from public.filiais t03 where t03.empresa_id = p_empresa),
    'motivos',                    (select coalesce(jsonb_agg(to_jsonb(t04) order by to_jsonb(t04)::text collate "C"), '[]'::jsonb) from public.motivos t04 where t04.empresa_id = p_empresa),
    'tipos_item',                 (select coalesce(jsonb_agg(to_jsonb(t05) order by to_jsonb(t05)::text collate "C"), '[]'::jsonb) from public.tipos_item t05 where t05.empresa_id = p_empresa),
    'import_prefixos_patrimonio', (select coalesce(jsonb_agg(to_jsonb(t06) order by to_jsonb(t06)::text collate "C"), '[]'::jsonb) from public.import_prefixos_patrimonio t06 where t06.empresa_id = p_empresa),
    'import_termos_categoria',    (select coalesce(jsonb_agg(to_jsonb(t07) order by to_jsonb(t07)::text collate "C"), '[]'::jsonb) from public.import_termos_categoria t07 where t07.empresa_id = p_empresa),
    'import_termos_estado',       (select coalesce(jsonb_agg(to_jsonb(t08) order by to_jsonb(t08)::text collate "C"), '[]'::jsonb) from public.import_termos_estado t08 where t08.empresa_id = p_empresa),
    'membros',                    (select coalesce(jsonb_agg(to_jsonb(t09) order by to_jsonb(t09)::text collate "C"), '[]'::jsonb) from public.membros t09 where t09.empresa_id = p_empresa),
    'senhas_acesso',              (select coalesce(jsonb_agg(to_jsonb(t10) order by to_jsonb(t10)::text collate "C"), '[]'::jsonb) from public.senhas_acesso t10 where t10.empresa_id = p_empresa),
    'eventos_admin',              (select coalesce(jsonb_agg(to_jsonb(t12) order by to_jsonb(t12)::text collate "C"), '[]'::jsonb) from public.eventos_admin t12 where t12.empresa_id = p_empresa),
    'kits_modelos',               (select coalesce(jsonb_agg(to_jsonb(t13) order by to_jsonb(t13)::text collate "C"), '[]'::jsonb) from public.kits_modelos t13 where t13.empresa_id = p_empresa),
    'colaboradores',              (select coalesce(jsonb_agg(to_jsonb(t14) order by to_jsonb(t14)::text collate "C"), '[]'::jsonb) from public.colaboradores t14 where t14.empresa_id = p_empresa),
    'itens',                      (select coalesce(jsonb_agg(to_jsonb(t15) order by to_jsonb(t15)::text collate "C"), '[]'::jsonb) from public.itens t15 where t15.empresa_id = p_empresa),
    'unidades_apelidos',          (select coalesce(jsonb_agg(to_jsonb(t16) order by to_jsonb(t16)::text collate "C"), '[]'::jsonb) from public.unidades_apelidos t16 where t16.empresa_id = p_empresa),
    'operador_filiais',           (select coalesce(jsonb_agg(to_jsonb(t17) order by to_jsonb(t17)::text collate "C"), '[]'::jsonb) from public.operador_filiais t17 where t17.empresa_id = p_empresa),
    'import_logs',                (select coalesce(jsonb_agg(to_jsonb(t18) order by to_jsonb(t18)::text collate "C"), '[]'::jsonb) from public.import_logs t18 where t18.empresa_id = p_empresa),
    'relatorios_gerados',         (select coalesce(jsonb_agg(to_jsonb(t19) order by to_jsonb(t19)::text collate "C"), '[]'::jsonb) from public.relatorios_gerados t19 where t19.empresa_id = p_empresa),
    'ativos',                     (select coalesce(jsonb_agg(to_jsonb(t20) order by to_jsonb(t20)::text collate "C"), '[]'::jsonb) from public.ativos t20 where t20.empresa_id = p_empresa),
    'movimentacoes',              (select coalesce(jsonb_agg(to_jsonb(t21) order by to_jsonb(t21)::text collate "C"), '[]'::jsonb) from public.movimentacoes t21 where t21.empresa_id = p_empresa),
    'anotacoes',                  (select coalesce(jsonb_agg(to_jsonb(t22) order by to_jsonb(t22)::text collate "C"), '[]'::jsonb) from public.anotacoes t22 where t22.empresa_id = p_empresa),
    'pendencias_item',            (select coalesce(jsonb_agg(to_jsonb(t23) order by to_jsonb(t23)::text collate "C"), '[]'::jsonb) from public.pendencias_item t23 where t23.empresa_id = p_empresa),
    'lancamentos_item',           (select coalesce(jsonb_agg(to_jsonb(t24) order by to_jsonb(t24)::text collate "C"), '[]'::jsonb) from public.lancamentos_item t24 where t24.empresa_id = p_empresa),
    'termos_gerados',             (select coalesce(jsonb_agg(to_jsonb(t25) order by to_jsonb(t25)::text collate "C"), '[]'::jsonb) from public.termos_gerados t25 where t25.empresa_id = p_empresa)
  ) into v_tabelas;

  -- os .docx da empresa que EXISTEM no bucket termos (só o caminho: o eTag e o tamanho vêm da API do Storage, no
  -- servidor — o bootstrap-storage do CI não tem a coluna metadata)
  select coalesce(jsonb_agg(d.arquivo_path order by d.arquivo_path), '[]'::jsonb)
    into v_docx
    from (select distinct t26.arquivo_path
            from public.termos_gerados t26
           where t26.empresa_id = p_empresa
             and exists (select 1 from storage.objects o where o.bucket_id = 'termos' and o.name = t26.arquivo_path)) d;

  begin
    select max(m.version)::text into v_ultima from supabase_migrations.schema_migrations m;
  exception when undefined_table or invalid_schema_name then
    v_ultima := null;
  end;

  return jsonb_build_object(
    'empresa', p_empresa,
    'impressao_esquema', public.impressao_do_esquema_da_empresa(),
    'ultima_migracao', v_ultima,
    'censo', (select jsonb_agg(jsonb_build_object('ordem', k.ordem, 'tabela', k.tabela, 'no_snapshot', k.no_snapshot) order by k.ordem)
                from public.censo_da_empresa() k),
    'contagens', (select jsonb_object_agg(x.key, (x.value->>'linhas')::bigint) from jsonb_each(v_hash->'tabelas') x),
    'hashes', (select jsonb_object_agg(x.key, x.value->>'hash') from jsonb_each(v_hash->'tabelas') x),
    'hash_empresa', v_hash->>'hash_empresa',
    'nao_incluido', jsonb_build_array(
      jsonb_build_object('tabela', 'sessoes_visualizador', 'motivo', 'sessão efêmera da porta pública; a restauração e a remoção a apagam'),
      jsonb_build_object('tabela', 'auth.users', 'motivo', 'as contas são do sistema: um vínculo de conta que não existe mais é pulado e listado'),
      jsonb_build_object('tabela', 'profiles', 'motivo', 'o perfil é da conta, não da empresa')),
    'docx', v_docx,
    'tabelas', v_tabelas);
end;
$$;

comment on function public.snapshot_da_empresa(uuid) is
  'F73 (0261): o SNAPSHOT de uma empresa, lido numa consulta só (stable: um snapshot MVCC) — as linhas de toda tabela do snapshot (censo), as contagens, os hashes (hash_da_empresa), a impressão do esquema, a última migration do ledger (informativa), o nao_incluido e os caminhos dos .docx que existem no bucket termos. Só o service role executa (o módulo src/lib/empresa/snapshot.ts grava o arquivo no bucket snapshots). Recusa censo divergente.';
revoke all on function public.snapshot_da_empresa(uuid) from public, anon, authenticated;
grant execute on function public.snapshot_da_empresa(uuid) to service_role;

create function public.empresas_para_snapshot()
returns table (empresa_id uuid, slug text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.slug from public.empresas e order by e.created_at, e.id
$$;

comment on function public.empresas_para_snapshot() is
  'F73 (0261): as empresas que a rotina semanal guarda — todas, da mais antiga para a mais nova. Só o service role executa (a rota agendada, depois do CRON_SECRET).';
revoke all on function public.empresas_para_snapshot() from public, anon, authenticated;
grant execute on function public.empresas_para_snapshot() to service_role;

create function public.pedir_snapshot(p_empresa uuid, p_motivo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma pede o snapshot de uma empresa.' using errcode = '42501'; end if;
  if p_motivo is null or p_motivo not in ('sob_demanda', 'antes_de_remover') then
    raise exception 'Motivo de snapshot inválido.' using errcode = '22023';
  end if;
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'A empresa informada não existe.' using errcode = 'P0002';
  end if;
  insert into public.eventos_plataforma (autor, acao, empresa_ref, detalhe)
  values (auth.uid(), 'snapshot_pedido', p_empresa, jsonb_build_object('motivo', p_motivo))
  returning id into v_id;
  return v_id;
end;
$$;

comment on function public.pedir_snapshot(uuid, text) is
  'F73 (0261): a PLATAFORMA pede o snapshot de uma empresa (sob_demanda ou antes_de_remover), pela sessão de quem clicou — grava snapshot_pedido em eventos_plataforma e devolve o id do pedido, que registrar_snapshot usa UMA vez em até 15 min. 42501 para quem não é a plataforma, ANTES de qualquer leitura.';
revoke all on function public.pedir_snapshot(uuid, text) from public, anon, service_role;
grant execute on function public.pedir_snapshot(uuid, text) to authenticated;

create function public.registrar_snapshot(
  p_empresa   uuid,
  p_motivo    text,
  p_caminho   text,
  p_hash      text,
  p_impressao text,
  p_contagens jsonb,
  p_bytes     bigint,
  p_docx      integer,
  p_pedido    uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_autor uuid;
  v_id    uuid;
begin
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'A empresa informada não existe.' using errcode = 'P0002';
  end if;
  if p_caminho is null or p_caminho !~ ('^empresa-' || p_empresa::text || '/[0-9TZ]+-' || coalesce(p_motivo, '') || '$') then
    raise exception 'Caminho de snapshot fora da forma empresa-<uuid>/<carimbo>-<motivo>.' using errcode = '22023';
  end if;
  if p_hash !~ '^[0-9a-f]{32}$' or p_impressao !~ '^[0-9a-f]{32}$' or jsonb_typeof(p_contagens) <> 'object'
     or p_bytes is null or p_bytes < 0 or p_docx is null or p_docx < 0 then
    raise exception 'Manifesto de snapshot incompleto.' using errcode = '22023';
  end if;
  if p_motivo in ('sob_demanda', 'antes_de_remover') then
    select ev.autor into v_autor
      from public.eventos_plataforma ev
     where ev.id = p_pedido and ev.acao = 'snapshot_pedido' and ev.empresa_ref = p_empresa
       and ev.detalhe->>'motivo' = p_motivo and ev.quando > now() - interval '15 minutes'
       and not exists (select 1 from public.snapshots_empresa s where s.pedido = p_pedido);
    if not found then
      raise exception 'O pedido de snapshot não existe, é de outra empresa ou outro motivo, venceu ou já foi usado.' using errcode = '42501';
    end if;
  elsif p_motivo = 'semanal' then
    if p_pedido is not null then
      raise exception 'O snapshot semanal não tem pedido.' using errcode = '22023';
    end if;
  elsif p_motivo = 'antes_de_restaurar' then
    if p_pedido is not null then
      raise exception 'O snapshot antes de restaurar não tem pedido (é do restaurador).' using errcode = '22023';
    end if;
  else
    raise exception 'Motivo de snapshot inválido.' using errcode = '22023';
  end if;

  insert into public.snapshots_empresa (empresa_ref, motivo, caminho, hash_empresa, impressao_esquema, contagens, bytes, docx,
                                        criado_por, pedido)
  values (p_empresa, p_motivo, p_caminho, p_hash, p_impressao, p_contagens, p_bytes, p_docx, v_autor, p_pedido)
  returning id into v_id;

  insert into public.eventos_plataforma (autor, acao, empresa_ref, detalhe)
  values (v_autor, 'snapshot_gerado', p_empresa,
          jsonb_build_object('snapshot', v_id, 'motivo', p_motivo, 'bytes', p_bytes, 'docx', p_docx,
                             'linhas', (select coalesce(sum((x.value)::bigint), 0) from jsonb_each_text(p_contagens) x)));
  return v_id;
end;
$$;

comment on function public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid) is
  'F73 (0261): registra o snapshot GRAVADO no bucket (snapshots_empresa) e a trilha snapshot_gerado (eventos_plataforma), na mesma transação. sob_demanda e antes_de_remover exigem o pedido da plataforma (pedir_snapshot: mesma empresa, mesmo motivo, < 15 min, uma vez só — o autor vem dele); semanal e antes_de_restaurar não têm pedido. Só o service role executa.';
revoke all on function public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid) from public, anon, authenticated;
grant execute on function public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid) to service_role;

create function public.snapshots_para_podar(p_empresa uuid, p_manter integer)
returns table (snapshot_id uuid, caminho text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_manter is null or p_manter < 1 or p_manter > 52 then
    raise exception 'Quantos semanais guardar: de 1 a 52.' using errcode = '22023';
  end if;
  return query
  select s.id, s.caminho
    from public.snapshots_empresa s
   where s.empresa_ref = p_empresa and s.motivo = 'semanal'
   order by s.criado_em desc, s.id desc
  offset p_manter;
end;
$$;

comment on function public.snapshots_para_podar(uuid, integer) is
  'F73 (0261): os snapshots SEMANAIS da empresa além dos p_manter mais recentes (a poda da rotina semanal). Os outros motivos só saem pelo expurgo. Só o service role executa.';
revoke all on function public.snapshots_para_podar(uuid, integer) from public, anon, authenticated;
grant execute on function public.snapshots_para_podar(uuid, integer) to service_role;

create function public.registrar_poda_de_snapshots(p_empresa uuid, p_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  delete from public.snapshots_empresa s
   where s.empresa_ref = p_empresa and s.motivo = 'semanal' and s.id = any (coalesce(p_ids, array[]::uuid[]));
  get diagnostics v_n = row_count;
  if v_n > 0 then
    insert into public.eventos_plataforma (acao, empresa_ref, detalhe)
    values ('snapshots_podados', p_empresa, jsonb_build_object('quantos', v_n, 'ids', to_jsonb(p_ids)));
  end if;
  return v_n;
end;
$$;

comment on function public.registrar_poda_de_snapshots(uuid, uuid[]) is
  'F73 (0261): apaga do registro os snapshots SEMANAIS podados (depois de o servidor remover os objetos do bucket) e grava snapshots_podados com a contagem e os ids. Só o service role executa.';
revoke all on function public.registrar_poda_de_snapshots(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.registrar_poda_de_snapshots(uuid, uuid[]) to service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as sete funções existem, definer, search_path = '' (hash e snapshot com timezone = UTC); EXECUTE: service_role nas
--   seis sem sessão, authenticated em pedir_snapshot; md5(prosrc) = o do arquivo; o hash da WAP pela função = o hash
--   medido no "antes" pela mesma fórmula (docs/f73-evidencias/E-ensaio/).
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0261):
--   drop function if exists public.registrar_poda_de_snapshots(uuid, uuid[]);
--   drop function if exists public.snapshots_para_podar(uuid, integer);
--   drop function if exists public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid);
--   drop function if exists public.pedir_snapshot(uuid, text); drop function if exists public.empresas_para_snapshot();
--   drop function if exists public.snapshot_da_empresa(uuid); drop function if exists public.hash_da_empresa(uuid);
