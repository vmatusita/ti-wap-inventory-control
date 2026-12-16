-- =====================================================================================================================
-- 0263_restaurar_e_remover_empresa.sql — F73 (11/12/2026): restaurar UMA empresa do snapshot dela, e removê-la
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas; nenhuma linha existente muda)
--
-- As duas operações de empresa inteira da F73 (PLAN-F73 D6/D7), ambas por ferramenta NOMEADA, SQL fixo, sem tabela nem
-- coluna como parâmetro, e sobre a MESMA lista de tabelas (`censo_da_empresa()`, conferida antes por `conferir_censo()`):
--
--   · `apagar_linhas_da_empresa(p_empresa)` — INTERNA (sem EXECUTE para ninguém): apaga as linhas da empresa de toda
--     tabela do censo, na ordem INVERSA da inserção (o filho antes do pai), menos a raiz `empresas` (quem chama decide).
--     Abre a janela `estoque.dev_destrutivo` (a imutabilidade do acervo, `guarda_acervo`) e a fecha antes de sair; no
--     erro, a transação inteira volta. Devolve as contagens por tabela.
--   · `restaurar_empresa(p_empresa, p_tabelas, p_manifesto, p_snapshot_atual)` — SÓ o service role (o script
--     `scripts/db/restaurar-empresa.ts`, que confere o ambiente e, em produção, o desbloqueio explícito). Recusa:
--     esquema diferente do manifesto (`F73_ESQUEMA`), linha de outra empresa no arquivo, tabela fora do snapshot, e —
--     se a empresa existe agora — a falta de um snapshot `antes_de_restaurar` DELA, de menos de 30 min, com o hash igual
--     ao de agora (o estado atual guardado ANTES de qualquer escrita). Apaga as linhas dela, insere as do arquivo na ordem
--     do censo e confere o hash de cada tabela contra o manifesto: tabela diferente sem motivo declarado RECUSA a
--     transação inteira (`F73_RESTAURA_HASH`). O que a restauração NÃO faz, e declara: conta (`auth.users`) não se
--     restaura — a membership de uma conta que não existe mais (ou que é da plataforma) é PULADA e contada, o vínculo de
--     escrita dela também, e o autor de um evento da trilha vira nulo (a regra `on delete set null` da própria FK); autor
--     de registro do acervo que não existe mais RECUSA (a restauração não inventa autor). Os gatilhos que DERIVAM estado
--     no INSERT (`trg_aplicar_movimentacao`, `trg_valida_lancamento_item`, `termo_exige_modelo_da_empresa`) ficam
--     desligados só dentro da transação: o arquivo já traz o estado derivado. ⚠ `alter table … disable trigger` recusa
--     tabela com evento de gatilho PENDENTE, e a FK `pendencias_item_movimentacao_id_fkey` é a única `deferrable initially
--     deferred` do acervo (0166): apagar `movimentacoes` deixa a checagem dela para o commit. Por isso a restauração a põe
--     IMEDIATA logo depois da trava (o que estiver pendente é conferido ali, e o apagar/inserir confere no fim de cada
--     comando) e a devolve a ADIADA antes de sair (achado da mesa: `tests/f73_rede.sql`, R2). Os `alter table` seguram
--     `movimentacoes`, `lancamentos_item` e `termos_gerados` de TODAS as empresas até o commit: a restauração é rara e
--     da plataforma. As sequências de identidade ficam à frente do maior id. A trilha `empresa_restaurada` vai para
--     `eventos_plataforma` na mesma transação.
--   · `remover_empresa(p_empresa, p_snapshot, p_confirmacao)` — a PLATAFORMA, pela sessão de quem clicou. Recusa: a
--     empresa de ORIGEM (a primeira criada), a empresa com membro que também é de OUTRA empresa (ele perderia só um
--     vínculo, sem aviso), a falta de um snapshot `antes_de_remover` dela de menos de 30 min com o hash igual ao de agora,
--     e a confirmação diferente do slug. Apaga todas as linhas do censo e a raiz, e DEVOLVE o que o servidor tem de
--     fazer fora do banco: os objetos dela no Storage (os `.docx` do bucket `termos` e os do `backups-import` com o
--     caminho dela) e as contas que ficaram SEM vínculo ativo (a regra da F69: bane só quem não tem vínculo). Os
--     snapshots dela FICAM (são o desfazer; saem pelo expurgo). A trilha `empresa_removida`, em `eventos_plataforma`.
--
-- As três tomam a trava `pg_advisory_xact_lock(hashtext('f73_empresa'), hashtext(<empresa>))`: duas operações de empresa
-- inteira na mesma empresa nunca se cruzam.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.apagar_linhas_da_empresa(p_empresa uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n   int;
  v_ret jsonb := '{}'::jsonb;
begin
  perform public.conferir_censo();
  perform set_config('estoque.dev_destrutivo', 'on', true);

  delete from public.termos_gerados where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('termos_gerados', v_n);
  delete from public.lancamentos_item where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('lancamentos_item', v_n);
  delete from public.pendencias_item where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('pendencias_item', v_n);
  delete from public.anotacoes where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('anotacoes', v_n);
  delete from public.movimentacoes where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('movimentacoes', v_n);
  delete from public.ativos where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('ativos', v_n);
  delete from public.relatorios_gerados where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('relatorios_gerados', v_n);
  delete from public.import_logs where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('import_logs', v_n);
  delete from public.operador_filiais where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('operador_filiais', v_n);
  delete from public.unidades_apelidos where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('unidades_apelidos', v_n);
  delete from public.itens where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('itens', v_n);
  delete from public.colaboradores where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('colaboradores', v_n);
  delete from public.kits_modelos where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('kits_modelos', v_n);
  delete from public.eventos_admin where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('eventos_admin', v_n);
  delete from public.sessoes_visualizador where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('sessoes_visualizador', v_n);
  delete from public.senhas_acesso where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('senhas_acesso', v_n);
  delete from public.membros where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('membros', v_n);
  delete from public.import_termos_estado where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('import_termos_estado', v_n);
  delete from public.import_termos_categoria where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('import_termos_categoria', v_n);
  delete from public.import_prefixos_patrimonio where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('import_prefixos_patrimonio', v_n);
  delete from public.tipos_item where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('tipos_item', v_n);
  delete from public.motivos where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('motivos', v_n);
  delete from public.filiais where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('filiais', v_n);
  delete from public.empresa_dominios where empresa_id = p_empresa;
  get diagnostics v_n = row_count; v_ret := v_ret || jsonb_build_object('empresa_dominios', v_n);

  perform set_config('estoque.dev_destrutivo', '', true);
  return v_ret;
end;
$$;

comment on function public.apagar_linhas_da_empresa(uuid) is
  'F73 (0263): INTERNA — apaga as linhas da empresa de toda tabela do censo, na ordem inversa da inserção (filho antes do pai), menos a raiz empresas. Abre e fecha a janela estoque.dev_destrutivo. Devolve as contagens por tabela. Sem EXECUTE para ninguém: só restaurar_empresa e remover_empresa a chamam, como o dono, depois das guardas delas.';
revoke all on function public.apagar_linhas_da_empresa(uuid) from public, anon, authenticated, service_role;

create function public.restaurar_empresa(
  p_empresa        uuid,
  p_tabelas        jsonb,
  p_manifesto      jsonb,
  p_snapshot_atual uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_existe      boolean;
  v_hash_agora  text;
  v_apagadas    jsonb := '{}'::jsonb;
  v_n           int;
  v_pulados     jsonb := '{}'::jsonb;
  v_sem_autor   int;
  v_depois      jsonb;
  v_tab         text;
  v_esperado    text;
  v_iguais      int := 0;
  v_diverge     jsonb := '[]'::jsonb;
begin
  perform public.conferir_censo();
  if p_empresa is null or jsonb_typeof(p_tabelas) is distinct from 'object' or jsonb_typeof(p_manifesto) is distinct from 'object' then
    raise exception 'F73_RESTAURA: a empresa, as tabelas e o manifesto são obrigatórios.' using errcode = '22023';
  end if;
  if p_manifesto->>'empresa' is distinct from p_empresa::text then
    raise exception 'F73_RESTAURA: o manifesto é de outra empresa.' using errcode = '22023';
  end if;
  if p_manifesto->>'impressao_esquema' is distinct from public.impressao_do_esquema_da_empresa() then
    raise exception 'F73_ESQUEMA: o snapshot foi gravado com outra forma das tabelas (a impressão do esquema difere); restaure com o esquema daquela versão.'
      using errcode = '55000';
  end if;
  -- as chaves do arquivo são EXATAMENTE as tabelas do snapshot
  if exists (select 1 from jsonb_object_keys(p_tabelas) k
              where not exists (select 1 from public.censo_da_empresa() c where c.tabela = k and c.no_snapshot))
     or exists (select 1 from public.censo_da_empresa() c
                 where c.no_snapshot and jsonb_typeof(p_tabelas -> c.tabela) is distinct from 'array') then
    raise exception 'F73_RESTAURA: as tabelas do arquivo não são as do snapshot (censo).' using errcode = '22023';
  end if;
  -- a raiz é UMA linha, a desta empresa; toda outra linha é desta empresa
  if jsonb_array_length(p_tabelas -> 'empresas') <> 1 or (p_tabelas -> 'empresas' -> 0 ->> 'id') is distinct from p_empresa::text then
    raise exception 'F73_RESTAURA: a linha da empresa no arquivo não é a desta empresa.' using errcode = '22023';
  end if;
  if exists (select 1
               from jsonb_each(p_tabelas) t
               cross join lateral jsonb_array_elements(t.value) r
              where t.key <> 'empresas' and (r.value ->> 'empresa_id') is distinct from p_empresa::text) then
    raise exception 'F73_RESTAURA: o arquivo tem linha de outra empresa — recusado.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('f73_empresa'), hashtext(p_empresa::text));
  -- a única FK adiada do acervo fica IMEDIATA nesta transação: sem evento pendente, o `disable trigger` abaixo é aceito
  set constraints public.pendencias_item_movimentacao_id_fkey immediate;

  -- o ESTADO ATUAL guardado antes de qualquer escrita
  select exists (select 1 from public.empresas e where e.id = p_empresa) into v_existe;
  if v_existe then
    v_hash_agora := public.hash_da_empresa(p_empresa) ->> 'hash_empresa';
    if not exists (select 1 from public.snapshots_empresa s
                    where s.id = p_snapshot_atual and s.empresa_ref = p_empresa and s.motivo = 'antes_de_restaurar'
                      and s.criado_em > now() - interval '30 minutes' and s.hash_empresa = v_hash_agora) then
      raise exception 'F73_RESTAURA: falta o snapshot do estado atual desta empresa (motivo antes_de_restaurar, menos de 30 min, hash igual ao de agora) — gere-o antes.'
        using errcode = '42501';
    end if;
  end if;

  -- autor de registro do acervo que não existe mais: a restauração não inventa autor
  select count(distinct a.autor) into v_sem_autor
    from (select (r.value ->> 'criado_por')::uuid as autor from jsonb_array_elements(p_tabelas -> 'senhas_acesso') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'kits_modelos') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'colaboradores') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'itens') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'import_logs') r
          union all select (r.value ->> 'gerado_por')::uuid from jsonb_array_elements(p_tabelas -> 'relatorios_gerados') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'movimentacoes') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'anotacoes') r
          union all select (r.value ->> 'resolvida_por')::uuid from jsonb_array_elements(p_tabelas -> 'pendencias_item') r
          union all select (r.value ->> 'criado_por')::uuid from jsonb_array_elements(p_tabelas -> 'lancamentos_item') r
          union all select (r.value ->> 'gerado_por')::uuid from jsonb_array_elements(p_tabelas -> 'termos_gerados') r
          union all select (r.value ->> 'atualizado_por')::uuid from jsonb_array_elements(p_tabelas -> 'termos_gerados') r) a
   where a.autor is not null and not exists (select 1 from public.profiles p where p.id = a.autor);
  if v_sem_autor > 0 then
    raise exception 'F73_RESTAURA: % conta(s) autora(s) de registros do snapshot não existe(m) mais neste banco — a restauração não inventa autor.', v_sem_autor
      using errcode = '23503';
  end if;

  if v_existe then
    v_apagadas := public.apagar_linhas_da_empresa(p_empresa);
    delete from public.empresas e where e.id = p_empresa;
  end if;

  perform set_config('estoque.dev_destrutivo', 'on', true);
  alter table public.movimentacoes disable trigger trg_aplicar_movimentacao;
  alter table public.lancamentos_item disable trigger trg_valida_lancamento_item;
  alter table public.termos_gerados disable trigger termo_exige_modelo_da_empresa;

  insert into public.empresas (id, slug, nome, razao_social, cnpj, patrimonio_digitos, cor_acento, config, created_at, sigla)
  select id, slug, nome, razao_social, cnpj, patrimonio_digitos, cor_acento, config, created_at, sigla
    from jsonb_populate_recordset(null::public.empresas, p_tabelas -> 'empresas');

  insert into public.empresa_dominios (empresa_id, dominio, created_at)
  select empresa_id, dominio, created_at
    from jsonb_populate_recordset(null::public.empresa_dominios, p_tabelas -> 'empresa_dominios');

  insert into public.filiais (id, slug, nome, ativo, created_at, cidade, empresa_id) overriding system value
  select id, slug, nome, ativo, created_at, cidade, empresa_id
    from jsonb_populate_recordset(null::public.filiais, p_tabelas -> 'filiais');

  insert into public.motivos (codigo, rotulo, aplica_a, ativo, empresa_id)
  select codigo, rotulo, aplica_a, ativo, empresa_id
    from jsonb_populate_recordset(null::public.motivos, p_tabelas -> 'motivos');

  insert into public.tipos_item (id, slug, rotulo, ativo, ordem, created_at, empresa_id) overriding system value
  select id, slug, rotulo, ativo, ordem, created_at, empresa_id
    from jsonb_populate_recordset(null::public.tipos_item, p_tabelas -> 'tipos_item');

  insert into public.import_prefixos_patrimonio (prefixo, empresa_id)
  select prefixo, empresa_id
    from jsonb_populate_recordset(null::public.import_prefixos_patrimonio, p_tabelas -> 'import_prefixos_patrimonio');

  insert into public.import_termos_categoria (termo, categoria, rotulo, empresa_id)
  select termo, categoria, rotulo, empresa_id
    from jsonb_populate_recordset(null::public.import_termos_categoria, p_tabelas -> 'import_termos_categoria');

  insert into public.import_termos_estado (termo, estado, rotulo, empresa_id)
  select termo, estado, rotulo, empresa_id
    from jsonb_populate_recordset(null::public.import_termos_estado, p_tabelas -> 'import_termos_estado');

  -- a membership de conta que não existe mais (ou que é da plataforma) é PULADA e contada
  insert into public.membros (id, empresa_id, profile_id, papel, ativo, created_at, encerrado_em)
  select id, empresa_id, profile_id, papel, ativo, created_at, encerrado_em
    from jsonb_populate_recordset(null::public.membros, p_tabelas -> 'membros') r
   where exists (select 1 from public.profiles p where p.id = r.profile_id)
     and not exists (select 1 from public.plataforma_admins pa where pa.profile_id = r.profile_id);
  get diagnostics v_n = row_count;
  v_pulados := v_pulados || jsonb_build_object('membros', jsonb_array_length(p_tabelas -> 'membros') - v_n);

  insert into public.senhas_acesso (id, rotulo, hash, ativa, criado_por, created_at, ultimo_uso, empresa_id)
  select id, rotulo, hash, ativa, criado_por, created_at, ultimo_uso, empresa_id
    from jsonb_populate_recordset(null::public.senhas_acesso, p_tabelas -> 'senhas_acesso');

  -- o autor de um evento da trilha que não existe mais vira nulo (a regra on delete set null da FK)
  insert into public.eventos_admin (id, quando, autor, acao, alvo, detalhe, empresa_id)
  select id, quando, case when exists (select 1 from public.profiles p where p.id = r.autor) then autor end,
         acao, alvo, detalhe, empresa_id
    from jsonb_populate_recordset(null::public.eventos_admin, p_tabelas -> 'eventos_admin') r;
  select count(*) into v_n
    from jsonb_populate_recordset(null::public.eventos_admin, p_tabelas -> 'eventos_admin') r
   where r.autor is not null and not exists (select 1 from public.profiles p where p.id = r.autor);
  v_pulados := v_pulados || jsonb_build_object('eventos_admin_autor_nulo', v_n);

  insert into public.kits_modelos (id, nome, payload, ativo, criado_por, created_at, empresa_id)
  select id, nome, payload, ativo, criado_por, created_at, empresa_id
    from jsonb_populate_recordset(null::public.kits_modelos, p_tabelas -> 'kits_modelos');

  insert into public.colaboradores (id, nome, matricula, setor, filial_id, ativo, criado_por, created_at, empresa_id)
  select id, nome, matricula, setor, filial_id, ativo, criado_por, created_at, empresa_id
    from jsonb_populate_recordset(null::public.colaboradores, p_tabelas -> 'colaboradores');

  insert into public.itens (id, nome, grupo, ativo, ordem, created_at, estoque_minimo, tipo_id, criado_por, empresa_id) overriding system value
  select id, nome, grupo, ativo, ordem, created_at, estoque_minimo, tipo_id, criado_por, empresa_id
    from jsonb_populate_recordset(null::public.itens, p_tabelas -> 'itens');

  insert into public.unidades_apelidos (id, filial_id, apelido, created_at, empresa_id) overriding system value
  select id, filial_id, apelido, created_at, empresa_id
    from jsonb_populate_recordset(null::public.unidades_apelidos, p_tabelas -> 'unidades_apelidos');

  -- o vínculo de escrita de uma membership pulada também é pulado
  insert into public.operador_filiais (usuario_id, filial_id, created_at, empresa_id, membro_id)
  select usuario_id, filial_id, created_at, empresa_id, membro_id
    from jsonb_populate_recordset(null::public.operador_filiais, p_tabelas -> 'operador_filiais') r
   where exists (select 1 from public.membros m where m.id = r.membro_id);
  get diagnostics v_n = row_count;
  v_pulados := v_pulados || jsonb_build_object('operador_filiais', jsonb_array_length(p_tabelas -> 'operador_filiais') - v_n);

  insert into public.import_logs (id, filial_id, modo, arquivo_hash, total_linhas, ativos_criados, movs_apagadas,
                                  anotacoes_apagadas, termos_apagados, backup_path, criado_por, created_at, correcoes,
                                  conflitos_abertos, empresa_id)
  select id, filial_id, modo, arquivo_hash, total_linhas, ativos_criados, movs_apagadas, anotacoes_apagadas,
         termos_apagados, backup_path, criado_por, created_at, correcoes, conflitos_abertos, empresa_id
    from jsonb_populate_recordset(null::public.import_logs, p_tabelas -> 'import_logs');

  insert into public.relatorios_gerados (id, periodo_de, periodo_ate, filial_id, versao, dados, gerado_por, gerado_em,
                                         observacao, empresa_id)
  select id, periodo_de, periodo_ate, filial_id, versao, dados, gerado_por, gerado_em, observacao, empresa_id
    from jsonb_populate_recordset(null::public.relatorios_gerados, p_tabelas -> 'relatorios_gerados');

  insert into public.ativos (id, patrimonio, patrimonio_original, categoria, marca, modelo, service_tag, hostname,
                             memoria, armazenamento, processador, fornecedor, filial_id, status, colaborador_atual,
                             setor_atual, termo_assinado, termo_data, pendencia, origem, observacoes, created_at,
                             updated_at, substitui_ativo_id, telefone, imei, pulsus, empresa_id)
  select id, patrimonio, patrimonio_original, categoria, marca, modelo, service_tag, hostname, memoria, armazenamento,
         processador, fornecedor, filial_id, status, colaborador_atual, setor_atual, termo_assinado, termo_data,
         pendencia, origem, observacoes, created_at, updated_at, substitui_ativo_id, telefone, imei, pulsus, empresa_id
    from jsonb_populate_recordset(null::public.ativos, p_tabelas -> 'ativos');

  insert into public.movimentacoes (id, ativo_id, tipo, motivo, data, filial_id, filial_destino_id, colaborador, setor,
                                    chamado, termo_assinado, termo_data, itens_faltantes, observacao, estorno_de,
                                    status_anterior, status_resultante, snapshot_anterior, criado_por, created_at,
                                    chamado_fornecedor, forcado, colaborador_id, ordem, empresa_id) overriding system value
  select id, ativo_id, tipo, motivo, data, filial_id, filial_destino_id, colaborador, setor, chamado, termo_assinado,
         termo_data, itens_faltantes, observacao, estorno_de, status_anterior, status_resultante, snapshot_anterior,
         criado_por, created_at, chamado_fornecedor, forcado, colaborador_id, ordem, empresa_id
    from jsonb_populate_recordset(null::public.movimentacoes, p_tabelas -> 'movimentacoes');

  insert into public.anotacoes (id, ativo_id, texto, criado_por, created_at, empresa_id)
  select id, ativo_id, texto, criado_por, created_at, empresa_id
    from jsonb_populate_recordset(null::public.anotacoes, p_tabelas -> 'anotacoes');

  insert into public.pendencias_item (id, ativo_id, movimentacao_id, item, colaborador, filial_id, status, desfecho,
                                      observacao, resolvida_em, resolvida_por, created_at, empresa_id)
  select id, ativo_id, movimentacao_id, item, colaborador, filial_id, status, desfecho, observacao, resolvida_em,
         resolvida_por, created_at, empresa_id
    from jsonb_populate_recordset(null::public.pendencias_item, p_tabelas -> 'pendencias_item');

  insert into public.lancamentos_item (id, item_id, filial_id, tipo, quantidade, chamado, colaborador, data, observacao,
                                       criado_por, estorna_id, created_at, forcado, colaborador_id, movimentacao_id,
                                       pendencia_item_id, regularizacao, empresa_id)
  select id, item_id, filial_id, tipo, quantidade, chamado, colaborador, data, observacao, criado_por, estorna_id,
         created_at, forcado, colaborador_id, movimentacao_id, pendencia_item_id, regularizacao, empresa_id
    from jsonb_populate_recordset(null::public.lancamentos_item, p_tabelas -> 'lancamentos_item');

  insert into public.termos_gerados (id, tipo, movimentacao_ids, ativo_ids, colaborador, dados, arquivo_path, gerado_por,
                                     created_at, atualizado_em, atualizado_por, empresa_id)
  select id, tipo, movimentacao_ids, ativo_ids, colaborador, dados, arquivo_path, gerado_por, created_at, atualizado_em,
         atualizado_por, empresa_id
    from jsonb_populate_recordset(null::public.termos_gerados, p_tabelas -> 'termos_gerados');

  alter table public.termos_gerados enable trigger termo_exige_modelo_da_empresa;
  alter table public.lancamentos_item enable trigger trg_valida_lancamento_item;
  alter table public.movimentacoes enable trigger trg_aplicar_movimentacao;
  perform set_config('estoque.dev_destrutivo', '', true);
  set constraints public.pendencias_item_movimentacao_id_fkey deferred;

  -- as sequências de identidade à frente do maior id (nunca para trás)
  perform setval('public.filiais_id_seq', greatest((select coalesce(max(f.id), 1) from public.filiais f), (select s.last_value from public.filiais_id_seq s)));
  perform setval('public.tipos_item_id_seq', greatest((select coalesce(max(t.id), 1) from public.tipos_item t), (select s.last_value from public.tipos_item_id_seq s)));
  perform setval('public.itens_id_seq', greatest((select coalesce(max(i.id), 1) from public.itens i), (select s.last_value from public.itens_id_seq s)));
  perform setval('public.unidades_apelidos_id_seq', greatest((select coalesce(max(u.id), 1) from public.unidades_apelidos u), (select s.last_value from public.unidades_apelidos_id_seq s)));
  perform setval('public.movimentacoes_ordem_seq', greatest((select coalesce(max(m.ordem), 1) from public.movimentacoes m), (select s.last_value from public.movimentacoes_ordem_seq s)));

  -- o hash de cada tabela contra o do manifesto: só a tabela com pulo declarado pode diferir
  v_depois := public.hash_da_empresa(p_empresa);
  for v_tab, v_esperado in select h.key, h.value #>> '{}' from jsonb_each(p_manifesto -> 'hashes') h loop
    if (v_depois -> 'tabelas' -> v_tab ->> 'hash') is not distinct from v_esperado then
      v_iguais := v_iguais + 1;
    elsif (v_tab = 'membros' and (v_pulados ->> 'membros')::int > 0)
       or (v_tab = 'operador_filiais' and (v_pulados ->> 'operador_filiais')::int > 0)
       or (v_tab = 'eventos_admin' and (v_pulados ->> 'eventos_admin_autor_nulo')::int > 0) then
      v_diverge := v_diverge || to_jsonb(v_tab);
    else
      raise exception 'F73_RESTAURA_HASH: a tabela % restaurada não bate com o manifesto — nada foi gravado.', v_tab
        using errcode = '55000';
    end if;
  end loop;
  if v_iguais + jsonb_array_length(v_diverge) <> (select count(*) from public.censo_da_empresa() c where c.no_snapshot) then
    raise exception 'F73_RESTAURA_HASH: o manifesto não traz o hash de toda tabela do snapshot — nada foi gravado.' using errcode = '55000';
  end if;
  if jsonb_array_length(v_diverge) = 0 and (v_depois ->> 'hash_empresa') is distinct from (p_manifesto ->> 'hash_empresa') then
    raise exception 'F73_RESTAURA_HASH: o hash da empresa restaurada não bate com o manifesto — nada foi gravado.' using errcode = '55000';
  end if;

  insert into public.eventos_plataforma (acao, empresa_ref, detalhe)
  values ('empresa_restaurada', p_empresa,
          jsonb_build_object('snapshot_atual', p_snapshot_atual, 'existia', v_existe, 'apagadas', v_apagadas,
                             'pulados', v_pulados, 'tabelas_iguais', v_iguais, 'tabelas_divergentes', v_diverge,
                             'hash_empresa', v_depois ->> 'hash_empresa'));

  return jsonb_build_object('hash_empresa', v_depois ->> 'hash_empresa', 'hash_manifesto', p_manifesto ->> 'hash_empresa',
                            'tabelas_iguais', v_iguais, 'tabelas_divergentes', v_diverge, 'pulados', v_pulados,
                            'apagadas', v_apagadas, 'existia', v_existe);
end;
$$;

comment on function public.restaurar_empresa(uuid, jsonb, jsonb, uuid) is
  'F73 (0263): RESTAURA uma empresa do snapshot dela, sem tocar em nenhuma outra. Recusa esquema diferente (F73_ESQUEMA), linha de outra empresa, tabela fora do snapshot e — se a empresa existe — a falta do snapshot antes_de_restaurar dela (< 30 min, hash = o de agora). Apaga as linhas dela, insere as do arquivo na ordem do censo (os gatilhos que derivam estado no INSERT desligados só nesta transação), e confere o hash de cada tabela contra o manifesto (F73_RESTAURA_HASH). Conta não se restaura: membership de conta ausente ou da plataforma é pulada e contada, autor de evento ausente vira nulo; autor de acervo ausente recusa. Trilha empresa_restaurada. Só o service role (scripts/db/restaurar-empresa.ts).';
revoke all on function public.restaurar_empresa(uuid, jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.restaurar_empresa(uuid, jsonb, jsonb, uuid) to service_role;

create function public.remover_empresa(p_empresa uuid, p_snapshot uuid, p_confirmacao text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_slug     text;
  v_origem   uuid;
  v_outras   int;
  v_hash     text;
  v_docx     jsonb;
  v_backups  jsonb;
  v_contas   jsonb;
  v_apagadas jsonb;
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma remove uma empresa.' using errcode = '42501'; end if;
  perform public.conferir_censo();
  select e.slug into v_slug from public.empresas e where e.id = p_empresa;
  if v_slug is null then
    raise exception 'A empresa informada não existe.' using errcode = 'P0002';
  end if;
  if p_confirmacao is distinct from v_slug then
    raise exception 'A confirmação não confere: digite o endereço (slug) da empresa.' using errcode = '22023';
  end if;
  select o.id into v_origem from public.empresas o order by o.created_at, o.id limit 1;
  if v_origem = p_empresa then
    raise exception 'A empresa de origem do sistema não se remove.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('f73_empresa'), hashtext(p_empresa::text));

  select count(distinct m.profile_id) into v_outras
    from public.membros m
   where m.empresa_id = p_empresa
     and exists (select 1 from public.membros o where o.profile_id = m.profile_id and o.empresa_id <> p_empresa);
  if v_outras > 0 then
    raise exception 'Esta empresa tem % membro(s) que também é(são) de outra empresa: ele(s) perderia(m) só este vínculo, sem aviso. Tire o vínculo dele(s) nesta empresa antes de removê-la.', v_outras
      using errcode = '42501';
  end if;

  v_hash := public.hash_da_empresa(p_empresa) ->> 'hash_empresa';
  if not exists (select 1 from public.snapshots_empresa s
                  where s.id = p_snapshot and s.empresa_ref = p_empresa and s.motivo = 'antes_de_remover'
                    and s.criado_em > now() - interval '30 minutes' and s.hash_empresa = v_hash) then
    raise exception 'Falta o snapshot desta empresa imediatamente antes da remoção (motivo antes_de_remover, menos de 30 min, hash igual ao de agora) — gere-o de novo.'
      using errcode = '42501';
  end if;

  -- o que o servidor faz FORA do banco, depois do commit: os objetos dela no Storage e as contas sem vínculo ativo
  select coalesce(jsonb_agg(distinct t.arquivo_path), '[]'::jsonb) into v_docx
    from public.termos_gerados t
   where t.empresa_id = p_empresa
     and exists (select 1 from storage.objects o where o.bucket_id = 'termos' and o.name = t.arquivo_path);
  select coalesce(jsonb_agg(o.name order by o.name), '[]'::jsonb) into v_backups
    from storage.objects o
   where o.bucket_id = 'backups-import' and public.empresa_do_caminho_backup(o.name) = p_empresa;
  select coalesce(jsonb_agg(distinct m.profile_id), '[]'::jsonb) into v_contas
    from public.membros m
   where m.empresa_id = p_empresa and m.ativo;

  v_apagadas := public.apagar_linhas_da_empresa(p_empresa);
  delete from public.empresas e where e.id = p_empresa;

  insert into public.eventos_plataforma (autor, acao, empresa_ref, detalhe)
  values (auth.uid(), 'empresa_removida', p_empresa,
          jsonb_build_object('snapshot', p_snapshot, 'apagadas', v_apagadas,
                             'objetos_termos', jsonb_array_length(v_docx), 'objetos_backups', jsonb_array_length(v_backups),
                             'contas_sem_vinculo', jsonb_array_length(v_contas)));

  return jsonb_build_object('apagadas', v_apagadas, 'objetos_termos', v_docx, 'objetos_backups', v_backups,
                            'contas_sem_vinculo', v_contas);
end;
$$;

comment on function public.remover_empresa(uuid, uuid, text) is
  'F73 (0263): a PLATAFORMA remove uma empresa inteira. Recusa a de origem (a primeira criada), a que tem membro também de outra empresa, a falta do snapshot antes_de_remover dela (< 30 min, hash = o de agora) e a confirmação diferente do slug. Apaga todas as linhas do censo e a raiz; devolve os objetos dela no Storage (termos e backups-import) e as contas que ficaram sem vínculo ativo, para o servidor remover e banir depois do commit (regra F69). Os snapshots dela ficam. Trilha empresa_removida em eventos_plataforma. 42501 para quem não é a plataforma, antes de qualquer leitura.';
revoke all on function public.remover_empresa(uuid, uuid, text) from public, anon, service_role;
grant execute on function public.remover_empresa(uuid, uuid, text) to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as três funções existem, definer, search_path = '' (restaurar com timezone = UTC); EXECUTE: nenhum em
--   apagar_linhas_da_empresa, service_role em restaurar_empresa, authenticated em remover_empresa; md5(prosrc) = o do
--   arquivo; os três gatilhos que restaurar_empresa desliga continuam HABILITADOS (pg_trigger.tgenabled = 'O').
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0263):
--   drop function if exists public.remover_empresa(uuid, uuid, text);
--   drop function if exists public.restaurar_empresa(uuid, jsonb, jsonb, uuid);
--   drop function if exists public.apagar_linhas_da_empresa(uuid);
