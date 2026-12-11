-- =====================================================================================================================
-- 0264_expurgo_de_retidos.sql — F73 (11/12/2026): o EXPURGO dos dados retidos, por categoria e corte, ou por titular
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas; nenhuma linha existente muda)
--
-- O sistema retém, por desenho, cópias que sobrevivem à operação que as gerou (PLAN-F73 §4, D9): as correções de cada
-- import (`import_logs.correcoes`), o detalhe da auditoria (`eventos_admin.detalhe`), os relatórios congelados
-- (`relatorios_gerados`), os backups das migrations (`backups_migration`), os objetos de `backups-import` e os snapshots.
-- A política de retenção (docs/RETENCAO.md, decisão 11/12-4 do Johnny) é: prazos definidos em contrato com cada empresa;
-- sem contrato, até a empresa pedir. Esta migration é a ferramenta NOMEADA do pedido — nunca automática por prazo:
--
--   · `alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular)` — INTERNA: o que uma categoria expurgaria, por DATA
--     DE CORTE (o que nasceu antes de `p_ate`) OU pelo NOME DO TITULAR (o texto do nome, sem diferença de maiúscula, dentro
--     do conteúdo retido — só nas categorias com linha: o conteúdo de um objeto não se lê pelo banco). Um e só um dos
--     dois; o titular tem no mínimo 3 caracteres. `backups_migration` é do SISTEMA (sem empresa).
--   · `previa_do_expurgo(...)` — a PLATAFORMA vê quantas linhas e quantos objetos sairiam; nenhuma escrita.
--   · `expurgar_retidos(..., p_confirmacao)` — a PLATAFORMA expurga; a confirmação digitada é o TOTAL da prévia. Linha e
--     objeto juntos: o banco apaga ou limpa as linhas e DEVOLVE os caminhos dos objetos para o servidor removê-los com o
--     service role na mesma ação. A auditoria FICA (quem, quando, o quê): o evento de `eventos_admin` perde o `alvo` e o
--     `detalhe`, que vira só o que as checagens de integridade usam para reconhecer um backup (`backup_path`,
--     `ativo_id`, `raiz`, `selecionados[].ativo_id`) mais `expurgado_em`. NÃO se guarda cópia do que sai — expurgar é
--     não reter; é a divergência registrada contra o "backup + trilha" das destrutivas (docs/DECISOES.md, F73). A trilha
--     `retencao_expurgada` (categoria, modo, corte, contagens — nunca o nome do titular) vai para `eventos_admin` da
--     empresa, ou para `eventos_plataforma` quando a categoria é do sistema ou a empresa não existe mais.
--
-- As três: `security definer`, `search_path` vazio, SQL fixo, categoria por LISTA FECHADA (nunca nome de tabela).
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.alvos_do_expurgo(p_empresa uuid, p_categoria text, p_ate timestamptz, p_titular text)
returns table (tipo text, chave text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tit    text := lower(nullif(btrim(coalesce(p_titular, '')), ''));
  v_origem uuid;
begin
  if p_categoria is null or p_categoria not in ('import_correcoes', 'eventos_detalhe', 'relatorios_dados',
                                                'backups_migration', 'backups_import', 'snapshots') then
    raise exception 'Categoria de expurgo inválida.' using errcode = '22023';
  end if;
  if (p_ate is null) = (v_tit is null) then
    raise exception 'Informe a data de corte OU o nome do titular (um dos dois).' using errcode = '22023';
  end if;
  if v_tit is not null and char_length(v_tit) < 3 then
    raise exception 'O nome do titular precisa de ao menos 3 caracteres.' using errcode = '22023';
  end if;
  if v_tit is not null and p_categoria in ('backups_import', 'snapshots') then
    raise exception 'O expurgo por titular vale só para as categorias com linha (o conteúdo de um arquivo não se lê pelo banco): use a data de corte.'
      using errcode = '22023';
  end if;
  if p_categoria = 'backups_migration' then
    if p_empresa is not null then
      raise exception 'Os backups das migrations são do sistema: expurgue sem empresa.' using errcode = '22023';
    end if;
  elsif p_empresa is null then
    raise exception 'Informe a empresa.' using errcode = '22023';
  end if;

  if p_categoria = 'import_correcoes' then
    return query
    select 'linha'::text, l.id::text
      from public.import_logs l
     where l.empresa_id = p_empresa and l.correcoes <> '[]'::jsonb
       and (l.created_at < p_ate or strpos(lower(l.correcoes::text), v_tit) > 0);
  elsif p_categoria = 'eventos_detalhe' then
    return query
    select 'linha'::text, e.id::text
      from public.eventos_admin e
     where e.empresa_id = p_empresa
       and not coalesce(e.detalhe ? 'expurgado_em', false)
       and (e.detalhe is not null or e.alvo is not null)
       and (e.quando < p_ate
            or strpos(lower(coalesce(e.detalhe::text, '') || ' ' || coalesce(e.alvo, '')), v_tit) > 0);
  elsif p_categoria = 'relatorios_dados' then
    return query
    select 'linha'::text, r.id::text
      from public.relatorios_gerados r
     where r.empresa_id = p_empresa
       and (r.gerado_em < p_ate or strpos(lower(r.dados::text), v_tit) > 0);
  elsif p_categoria = 'backups_migration' then
    return query
    select 'linha'::text, b.id::text
      from public.backups_migration b
     where b.gravado_em < p_ate or strpos(lower(coalesce(b.valor_anterior::text, '')), v_tit) > 0;
  elsif p_categoria = 'backups_import' then
    select o.id into v_origem from public.empresas o order by o.created_at, o.id limit 1;
    return query
    select 'objeto'::text, o.name
      from storage.objects o
     where o.bucket_id = 'backups-import' and o.created_at < p_ate
       and (public.empresa_do_caminho_backup(o.name) = p_empresa
            or (p_empresa = v_origem and public.caminho_backup_legado(o.name)));
  else
    return query
    select 'snapshot'::text, s.id::text
      from public.snapshots_empresa s
     where s.empresa_ref = p_empresa and s.criado_em < p_ate;
  end if;
end;
$$;

comment on function public.alvos_do_expurgo(uuid, text, timestamptz, text) is
  'F73 (0264): INTERNA — o que uma categoria de retenção expurgaria (lista fechada: import_correcoes, eventos_detalhe, relatorios_dados, backups_migration, backups_import, snapshots), por data de corte OU pelo nome do titular (só nas categorias com linha; mínimo 3 caracteres). backups_migration é do sistema (sem empresa). Sem EXECUTE para ninguém: previa_do_expurgo e expurgar_retidos a chamam como o dono.';
revoke all on function public.alvos_do_expurgo(uuid, text, timestamptz, text) from public, anon, authenticated, service_role;

create function public.previa_do_expurgo(p_empresa uuid, p_categoria text, p_ate timestamptz, p_titular text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_linhas    int;
  v_objetos   int;
  v_snapshots int;
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma expurga dados retidos.' using errcode = '42501'; end if;
  select count(*) filter (where a.tipo = 'linha'), count(*) filter (where a.tipo = 'objeto'),
         count(*) filter (where a.tipo = 'snapshot')
    into v_linhas, v_objetos, v_snapshots
    from public.alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular) a;
  return jsonb_build_object('categoria', p_categoria, 'linhas', v_linhas, 'objetos', v_objetos,
                            'snapshots', v_snapshots, 'total', v_linhas + v_objetos + v_snapshots);
end;
$$;

comment on function public.previa_do_expurgo(uuid, text, timestamptz, text) is
  'F73 (0264): a PRÉVIA do expurgo — quantas linhas, objetos e snapshots a categoria expurgaria (alvos_do_expurgo); nenhuma escrita. O total é a confirmação que expurgar_retidos pede. 42501 para quem não é a plataforma, antes de qualquer leitura.';
revoke all on function public.previa_do_expurgo(uuid, text, timestamptz, text) from public, anon, service_role;
grant execute on function public.previa_do_expurgo(uuid, text, timestamptz, text) to authenticated;

create function public.expurgar_retidos(
  p_empresa     uuid,
  p_categoria   text,
  p_ate         timestamptz,
  p_titular     text,
  p_confirmacao text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_chaves   text[];
  v_tipos    text[];
  v_n        int := 0;
  v_objetos  jsonb := '[]'::jsonb;
  v_pastas   jsonb := '[]'::jsonb;
  v_empresa  boolean;
  v_detalhe  jsonb;
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma expurga dados retidos.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('f73_expurgo'), hashtext(coalesce(p_empresa::text, 'sistema')));
  select coalesce(array_agg(a.chave order by a.chave), array[]::text[]), coalesce(array_agg(a.tipo order by a.chave), array[]::text[])
    into v_chaves, v_tipos
    from public.alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular) a;
  if p_confirmacao is distinct from cardinality(v_chaves)::text then
    raise exception 'A confirmação não confere: digite o total da prévia (%).', cardinality(v_chaves) using errcode = '22023';
  end if;

  if p_categoria = 'import_correcoes' then
    update public.import_logs l set correcoes = '[]'::jsonb
     where l.empresa_id = p_empresa and l.id::text = any (v_chaves);
    get diagnostics v_n = row_count;
  elsif p_categoria = 'eventos_detalhe' then
    update public.eventos_admin e
       set alvo = null,
           detalhe = jsonb_strip_nulls(jsonb_build_object(
             'backup_path', e.detalhe -> 'backup_path',
             'ativo_id', e.detalhe -> 'ativo_id',
             'raiz', e.detalhe -> 'raiz',
             'selecionados', case when jsonb_typeof(e.detalhe -> 'selecionados') = 'array'
                                  then (select coalesce(jsonb_agg(jsonb_build_object('ativo_id', x -> 'ativo_id')), '[]'::jsonb)
                                          from jsonb_array_elements(e.detalhe -> 'selecionados') x) end,
             'expurgado_em', to_jsonb(now())))
     where e.empresa_id = p_empresa and e.id::text = any (v_chaves);
    get diagnostics v_n = row_count;
  elsif p_categoria = 'relatorios_dados' then
    delete from public.relatorios_gerados r where r.empresa_id = p_empresa and r.id::text = any (v_chaves);
    get diagnostics v_n = row_count;
  elsif p_categoria = 'backups_migration' then
    delete from public.backups_migration b where b.id::text = any (v_chaves);
    get diagnostics v_n = row_count;
  elsif p_categoria = 'backups_import' then
    v_objetos := to_jsonb(v_chaves);
  elsif p_categoria = 'snapshots' then
    with apagados as (
      delete from public.snapshots_empresa s
       where s.empresa_ref = p_empresa and s.id::text = any (v_chaves)
      returning s.caminho
    )
    select coalesce(jsonb_agg(apagados.caminho order by apagados.caminho), '[]'::jsonb) into v_pastas from apagados;
    v_n := jsonb_array_length(v_pastas);
  end if;

  v_detalhe := jsonb_build_object('categoria', p_categoria,
                                  'modo', case when p_ate is not null then 'data' else 'titular' end,
                                  'corte', p_ate, 'linhas', v_n, 'objetos', jsonb_array_length(v_objetos));
  select exists (select 1 from public.empresas e where e.id = p_empresa) into v_empresa;
  if v_empresa and p_categoria <> 'snapshots' then
    insert into public.eventos_admin (autor, acao, alvo, detalhe, empresa_id)
    values (auth.uid(), 'retencao_expurgada', null, v_detalhe, p_empresa);
  else
    insert into public.eventos_plataforma (autor, acao, empresa_ref, detalhe)
    values (auth.uid(), 'retencao_expurgada', p_empresa, v_detalhe);
  end if;

  return jsonb_build_object('categoria', p_categoria, 'linhas', v_n, 'objetos', v_objetos, 'pastas_de_snapshot', v_pastas);
end;
$$;

comment on function public.expurgar_retidos(uuid, text, timestamptz, text, text) is
  'F73 (0264): a PLATAFORMA expurga uma categoria de retenção (por data de corte ou titular), confirmação = o total da prévia. Linhas: correcoes do import zeradas, evento da auditoria sem alvo e com o detalhe reduzido ao que as checagens usam (+ expurgado_em), relatório gerado e backup de migration apagados, registro de snapshot apagado. Objetos (backups-import, pastas de snapshot): devolvidos para o servidor remover com o service role na mesma ação. Sem cópia do que sai. Trilha retencao_expurgada (contagens; nunca o nome do titular) em eventos_admin da empresa, ou em eventos_plataforma (sistema, snapshots, empresa removida). 42501 para quem não é a plataforma.';
revoke all on function public.expurgar_retidos(uuid, text, timestamptz, text, text) from public, anon, service_role;
grant execute on function public.expurgar_retidos(uuid, text, timestamptz, text, text) to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as três funções existem, definer, search_path = ''; EXECUTE: nenhum em alvos_do_expurgo, authenticated nas duas da
--   plataforma; md5(prosrc) = o do arquivo; nenhuma linha muda no apply.
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0264):
--   drop function if exists public.expurgar_retidos(uuid, text, timestamptz, text, text);
--   drop function if exists public.previa_do_expurgo(uuid, text, timestamptz, text);
--   drop function if exists public.alvos_do_expurgo(uuid, text, timestamptz, text);
-- (O que já foi expurgado não volta: expurgar é não reter.)
