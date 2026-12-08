-- =====================================================================================================================
-- F70B-desfaz.sql — o ROLLBACK da F70B (a cara da empresa), migrations 0237–0240 (e a contração 0241), na ordem INVERSA.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK (PLAN-F70B §4, decisão 19):
--   · COM a contração 0241 aplicada (a `contexto_da_sessao` foi derrubada) e o app NOVO no ar: roda-se SÓ o BLOCO 1 deste
--     arquivo primeiro (a recriação da `contexto_da_sessao`, o que o app velho chama); DEPOIS o revert do PR de código e o
--     deploy; e só então o arquivo INTEIRO (o bloco 1 é idempotente: com a função já de pé, é um `create or replace` igual);
--   · SEM a contração (0241 não aplicada): primeiro o revert do PR de código e o deploy (o app novo chama
--     `contexto_com_marca`, o pedido `marca` da porta e as duas views de colaboradores; o app velho não conhece nenhum), depois
--     este arquivo inteiro, pelo `execute_sql` do MCP (o conteúdo EXATO que o CI ensaia em `supabase/tests/f70b_rollback.sql`).
-- Roda ANTES do `v1.80.1-desfaz.sql` (e de todo outro rollback) em todos os roteiros de rollback das fases anteriores: a F70B é
-- a mais nova da cadeia.
--
-- Idempotente e SEM DADO: nenhuma linha de tabela é tocada — só funções, views e uma coluna nova (a sigla, que nasceu com o
-- valor da única empresa e não guarda nada que o app velho leia). Rodar de novo sobre um banco já desfeito é igual a rodar uma
-- vez. Sem `cascade`, sem DDL dinâmica.
--
-- O que ele faz, do mais novo para o mais velho:
--   bloco 1  a função `contexto_da_sessao(uuid)` volta com o corpo EXATO da 0231, a mesma ACL (só authenticated) e o mesmo
--            comentário. `create or replace` é idempotente nos dois estados: com a função de pé (sem contração) recria igual; sem
--            ela (a 0241 rodou) a cria;
--   0240     `v_colaboradores_textos` volta ao corpo EXATO da 0144 (`create or replace view`: as sete colunas são as mesmas, o
--            oid, o relacl, o reloptions e o comentário ficam), e só então caem a view `v_colaboradores_consolidacao_por_filial`
--            (lê a anterior) e a função `textos_de_colaboradores_por_empresa()` (a view antiga a lia até aqui);
--   0239     `relatorio_publico_dados` volta ao corpo EXATO da 0216 (sem o pedido `marca`), com o comentário e o par de
--            privilégios da 0216 (revoke de public/authenticated/service_role, execute só para anon);
--   0238     a função `contexto_com_marca(uuid)` cai;
--   0237     o CHECK `empresas_sigla_formato` e a coluna `empresas.sigla` caem (as duas funções que a liam já caíram).
-- =====================================================================================================================

set lock_timeout = '2s';

-- ---------- BLOCO 1 — a contexto_da_sessao (0231) de volta, se a contração (0241) a derrubou ----------
create or replace function public.contexto_da_sessao(p_empresa uuid default null)
returns table (id uuid, slug text, nome text, papel public.papel_usuario, escolhida boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with alcancaveis as (
    select e.id as eid, e.slug as eslug, e.nome as enome, e.created_at as ecriada,
           public.papel_na_empresa(e.id) as epapel
      from public.empresas e
     where e.id = any (array (select public.empresas_do_membro()))
  ), validas as (
    select a.eid, a.eslug, a.enome, a.ecriada, a.epapel
      from alcancaveis a
     where a.epapel is not null
  ), escolha as (
    select coalesce(
             (select v.eid from validas v where v.eid = p_empresa),
             (select v.eid from validas v order by v.ecriada, v.eid limit 1)) as eid
  )
  select v.eid, v.eslug, v.enome, v.epapel, v.eid = (select s.eid from escolha s)
    from validas v
   order by v.ecriada, v.eid
$$;

comment on function public.contexto_da_sessao(uuid) is
  'F70 (0231): a empresa da sessão. Devolve uma linha por empresa que a sessão alcança (empresas_do_membro() com cargo em papel_na_empresa: membership ativa, ou a plataforma em todas, como dev), na ordem created_at, id, com id, slug, nome, o cargo nela e escolhida = true em UMA delas: p_empresa se for alcançável; senão a primeira. O cookie do app só seleciona — o id que não é alcançável cai na primeira. Sem empresa alcançável, zero linhas. security definer porque public.empresas é deny-all (0152): lê só as linhas do conjunto. stable; executável só por authenticated.';

revoke all on function public.contexto_da_sessao(uuid) from public, anon, authenticated, service_role;
grant execute on function public.contexto_da_sessao(uuid) to authenticated;

-- ---------- 0240 — v_colaboradores_textos de volta ao corpo da 0144; depois a view por filial e a função invoker ----------
create or replace view public.v_colaboradores_textos
with (security_invoker = true) as
  with t as (
    select m.colaborador as nome, m.filial_id
      from public.movimentacoes m
     where btrim(coalesce(m.colaborador, '')) <> ''
    union all
    select l.colaborador, l.filial_id
      from public.lancamentos_item l
     where btrim(coalesce(l.colaborador, '')) <> ''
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
    left join public.colaboradores c on c.nome_chave = g.nome_chave
   where btrim(
           coalesce(g.nome_chave, ''),
           ' ' || chr(9) || chr(10) || chr(11) || chr(12) || chr(13) || chr(160)
         ) <> '';

drop view if exists public.v_colaboradores_consolidacao_por_filial;
drop function if exists public.textos_de_colaboradores_por_empresa();

-- ---------- 0239 — relatorio_publico_dados de volta ao corpo da 0216 (sem o pedido 'marca') ----------
create or replace function public.relatorio_publico_dados(p_sessao text, p_slug text, p_pedido text, p_args jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- A LISTA BRANCA — a MESMA de src/lib/relatorios/lista-branca-porta.ts (trava: lista-branca-porta.test.ts)
  k_lista constant jsonb := '{
    "empresa": {"slug": true, "nome": true},
    "sessao": {"empresa": {"slug": true, "nome": true}, "rotulo": true},
    "filial": {"slug": true, "nome": true},
    "tipo": {"slug": true, "rotulo": true},
    "linha": {"id": true, "periodo_de": true, "periodo_ate": true, "versao": true, "gerado_em": true,
              "filialNome": true, "filialSlug": true, "temObservacao": true, "superada": true},
    "gerado": {"id": true, "periodo_de": true, "periodo_ate": true, "versao": true, "gerado_em": true,
               "filialNome": true, "filialSlug": true,
               "versaoMaisNova": {"id": true, "versao": true},
               "anterior": {"id": true, "periodo_de": true, "periodo_ate": true},
               "proximo": {"id": true, "periodo_de": true, "periodo_ate": true},
               "dados": {
      "meta": {"filialSlug": true, "filialNome": true, "ehGeral": true, "de": true, "ate": true,
               "periodoRotulo": true, "schema": true, "observacao": true},
      "kpis": {"total": true, "em_uso": true, "em_estoque": true, "reservado": true, "em_manutencao": true,
               "em_triagem": true, "defasado": true, "emprestado": true},
      "kpisAnterior": {"total": true, "em_uso": true, "em_estoque": true, "reservado": true, "em_manutencao": true,
                       "em_triagem": true, "defasado": true, "emprestado": true},
      "estoquePorCategoria": [{"categoria": true, "total": true}],
      "estoqueCatStatus": [{"categoria": true, "segmentos": [{"status": true, "total": true}], "total": true}],
      "disponiveisPorModelo": [{"categoria": true, "modelo": true, "modelos": [{"modelo": true, "total": true}],
                                "total": true}],
      "reservados": [{"patrimonio": true, "modelo": true, "chamado": true, "categoria": true}],
      "emManutencao": [{"patrimonio": true, "modelo": true, "observacao": true}],
      "manutencao": [{"patrimonio": true, "modelo": true, "filial": true, "chamado": true, "chamadoFornecedor": true,
                      "dataEnvio": true, "diasEmManutencao": true, "obsEnvio": true,
                      "anotacoes": [{"texto": true, "em": true}],
                      "retornoData": true, "retornoObs": true, "fechado": true, "desfecho": true}],
      "serieMovimentacoes": {"granularidade": true,
                             "pontos": [{"chave": true, "rotulo": true, "saidas": true, "devolucoes": true}]},
      "serieEstado": {"pontos": [{"chave": true, "rotulo": true, "em_estoque": true}]},
      "movimentacoesPorMes": [{"mes": true, "saidas": true, "devolucoes": true}],
      "porMotivo": {"saidas": [{"motivo": true, "total": true}], "devolucoes": [{"motivo": true, "total": true}]},
      "grupos": [{"grupo": true,
                  "itens": [{"item": true, "total": true, "estoque": true, "saldo": true, "minimo": true,
                             "atrelados": true, "falta": true, "entradas": true, "saidas": true, "delta": true,
                             "obs": true}],
                  "ultimoLancamento": true, "temAtrelados": true}],
      "pendencias": [{"chave": true, "rotulo": true, "total": true}],
      "saidas": [{"data": true, "filial": true, "categoria": true, "modelo": true, "patrimonio": true, "tipo": true,
                  "motivo": true, "chamado": true, "termo": true, "obs": true, "estornada": true,
                  "estornoData": true}],
      "entradas": [{"data": true, "filial": true, "categoria": true, "modelo": true, "patrimonio": true, "tipo": true,
                    "motivo": true, "itensFaltantes": [true], "obs": true, "estornada": true, "estornoData": true}],
      "transferencias": [{"data": true, "de": true, "para": true, "categoria": true, "modelo": true,
                          "patrimonio": true, "chamado": true, "obs": true, "estornada": true, "estornoData": true}],
      "tabelasTruncadas": {"saidas": {"mostradas": true, "total": true},
                           "entradas": {"mostradas": true, "total": true},
                           "transferencias": {"mostradas": true, "total": true}},
      "movimentacoesItens": [{"data": true, "filial": true, "item": true, "grupo": true, "tipo": true,
                              "quantidade": true, "chamado": true, "obs": true, "ehEstorno": true,
                              "estornada": true, "estornoData": true}],
      "ultimasMovimentacoes": [{"data": true, "tipo": true, "patrimonio": true, "ativo": true, "categoria": true,
                                "filial": true, "chamado": true, "observacao": true}],
      "resumo": {"de": true, "ate": true,
                 "saidas": {"total": true, "filiais": [{"filial": true, "total": true,
                            "motivos": [{"motivo": true, "total": true,
                                         "categorias": [{"categoria": true, "total": true}]}]}]},
                 "devolucoes": {"total": true, "filiais": [{"filial": true, "total": true,
                                "motivos": [{"motivo": true, "total": true,
                                             "categorias": [{"categoria": true, "total": true}]}]}]}}
    }},
    "leituras": {
      "ler_filial": [{"id": true, "slug": true, "nome": true}],
      "ler_filiais": [{"id": true, "slug": true, "nome": true}],
      "ler_tipos_item": [{"slug": true, "rotulo": true}],
      "ler_estado_atual": [{"id": true, "categoria": true, "marca": true, "modelo": true, "filial_id": true, "status": true}],
      "ler_estado_asof": [{"ativo_id": true, "categoria": true, "marca": true, "modelo": true, "filial_id": true, "status": true}],
      "ler_ativos": [{"id": true, "patrimonio": true, "marca": true, "modelo": true, "filial_id": true}],
      "ler_anotacoes": [{"ativo_id": true, "texto": true, "created_at": true}],
      "ler_chamados": [{"ativo_id": true, "chamado": true, "created_at": true}],
      "ler_retornos_manutencao": [{"ativo_id": true, "data": true, "observacao": true}],
      "ler_devolucoes_fornecedor": [{"ativo_id": true, "data": true, "observacao": true}],
      "ler_envios_manutencao": [{"ativo_id": true, "data": true, "observacao": true, "chamado": true, "chamado_fornecedor": true, "created_at": true}],
      "ler_serie_mensal": [{"mes": true, "tipo": true, "total": true}],
      "ler_serie_curta": [{"data": true, "tipo": true}],
      "ler_por_motivo": [{"tipo": true, "motivo": true, "total": true}],
      "ler_resumo": [{"tipo": true, "filial_slug": true, "filial_nome": true, "motivo": true, "categoria": true, "total": true}],
      "ler_tabela": [{"id": true, "data": true, "tipo": true, "chamado": true, "observacao": true, "motivo": true, "termo_assinado": true, "itens_faltantes": [true], "ativo": {"id": true, "patrimonio": true, "marca": true, "modelo": true, "categoria": true}, "filial": {"nome": true}, "destino": {"nome": true}, "motivoRotulo": {"rotulo": true}}],
      "ler_tabela_total": [{"total": true}],
      "ler_estornos": [{"id": true, "estorno_de": true, "data": true}],
      "ler_minimos_itens": [{"id": true, "estoque_minimo": true}],
      "ler_saldo_itens": [{"filial_id": true, "item_id": true, "item": true, "grupo": true, "ordem": true, "total": true, "estoque": true, "atrelados": true, "falta": true}],
      "ler_mov_itens": [{"item_id": true, "item": true, "grupo": true, "ordem": true, "entradas": true, "saidas": true}],
      "ler_frescor_itens": [{"grupo": true, "ultima": true}],
      "ler_obs_itens": [{"item_id": true, "observacao": true, "data": true, "created_at": true}],
      "ler_lanc_estornados": [{"id": true, "estorna_id": true, "data": true}],
      "ler_lancamentos": [{"id": true, "data": true, "tipo": true, "quantidade": true, "chamado": true, "observacao": true, "estorna_id": true, "item": {"nome": true, "grupo": true}, "filial": {"nome": true}}]
    }
  }'::jsonb;
  k_por_pagina constant int := 30;
  -- F68B: os pedidos de LEITURA do ao vivo — a lista fechada (cada um tem a sua lista em k_lista -> 'leituras')
  k_leituras constant text[] := array['ler_filial', 'ler_filiais', 'ler_tipos_item', 'ler_estado_atual', 'ler_estado_asof', 'ler_ativos', 'ler_anotacoes',
    'ler_chamados', 'ler_retornos_manutencao', 'ler_devolucoes_fornecedor', 'ler_envios_manutencao', 'ler_serie_mensal',
    'ler_serie_curta', 'ler_por_motivo', 'ler_resumo', 'ler_tabela', 'ler_tabela_total', 'ler_estornos', 'ler_minimos_itens',
    'ler_saldo_itens', 'ler_mov_itens', 'ler_frescor_itens', 'ler_obs_itens', 'ler_lanc_estornados', 'ler_lancamentos'];
  v_empresa uuid;
  v_slug text;
  v_nome text;
  v_rotulo text;
  v_sessao_id uuid;
  v_senha_id uuid;
  v_pagina int;
  v_paginas int;
  v_total int;
  v_filtro jsonb;
  v_consolidado boolean;
  v_filiais smallint[];
  v_linhas jsonb;
  v_lista_filiais jsonb;
  v_id uuid;
  v_g record;
  v_mais_nova jsonb;
  v_anterior jsonb;
  v_proximo jsonb;
  v_tipos jsonb;
  -- F68B: as leituras
  v_args jsonb;
  v_chave text;
  v_txt text;
  v_filial smallint;
  v_recorte smallint[];
  v_res jsonb;
begin
  -- 0) o pedido sem sessão: só slug → nome (o que o próprio link já diz)
  if p_pedido = 'porta' then
    select e.slug, e.nome into v_slug, v_nome from public.empresas e where e.slug = coalesce(p_slug, '');
    if not found then
      return jsonb_build_object('ok', false, 'recusa', 'empresa');
    end if;
    return jsonb_build_object('ok', true, 'empresa',
      public.relatorio_publico_projetar(jsonb_build_object('slug', v_slug, 'nome', v_nome), k_lista -> 'empresa'));
  end if;

  -- 1) a lista FECHADA: pedido fora dela é a recusa da sessão
  if p_pedido is null or not (p_pedido = any (array['sessao', 'gerados', 'gerado', 'encerrar'] || k_leituras)) then
    return jsonb_build_object('ok', false, 'recusa', 'sessao');
  end if;

  -- 2) a sessão → a empresa, POR DENTRO: o hash do token e a sessão viva (não vencida, não encerrada)…
  select s.id, s.empresa_id, s.senha_id
    into v_sessao_id, v_empresa, v_senha_id
    from public.sessoes_visualizador s
   where s.token_hash = extensions.digest(coalesce(p_sessao, ''), 'sha256')
     and s.encerrada_em is null
     and s.vence_em > now();
  if not found then
    return jsonb_build_object('ok', false, 'recusa', 'sessao');
  end if;
  -- …e a senha dela ainda ativa e bcrypt (a FK composta da 0209 garante que ela é da empresa da sessão) — a revogação
  -- mata a sessão aqui, no pedido seguinte
  select sa.rotulo into v_rotulo
    from public.senhas_acesso sa
   where sa.id = v_senha_id and sa.ativa and sa.hash like '$2%';
  if not found then
    return jsonb_build_object('ok', false, 'recusa', 'sessao');
  end if;
  select e.slug, e.nome into v_slug, v_nome from public.empresas e where e.id = v_empresa;

  -- 3) a DIAGONAL: o slug da rota tem de ser o da empresa da sessão
  if v_slug <> coalesce(p_slug, '') then
    return jsonb_build_object('ok', false, 'recusa', 'empresa');
  end if;

  -- 4) os pedidos
  if p_pedido = 'encerrar' then
    update public.sessoes_visualizador s set encerrada_em = now() where s.id = v_sessao_id;
    return jsonb_build_object('ok', true);
  end if;

  if p_pedido = 'sessao' then
    return jsonb_build_object('ok', true, 'sessao', public.relatorio_publico_projetar(
      jsonb_build_object('empresa', jsonb_build_object('slug', v_slug, 'nome', v_nome), 'rotulo', v_rotulo),
      k_lista -> 'sessao'));
  end if;

  if p_pedido = 'gerados' then
    v_pagina := case when coalesce(p_args ->> 'pagina', '') ~ '^[0-9]{1,6}$' then (p_args ->> 'pagina')::int else 1 end;
    v_pagina := greatest(v_pagina, 1);
    v_filtro := case when jsonb_typeof(p_args -> 'filiais') = 'array' then p_args -> 'filiais' end;
    v_consolidado := coalesce(v_filtro ? 'geral', false);
    select coalesce(array_agg(f.id), '{}') into v_filiais
      from public.filiais f
     where f.empresa_id = v_empresa
       and v_filtro is not null
       and f.slug in (select jsonb_array_elements_text(v_filtro));
    select count(*) into v_total
      from public.relatorios_gerados g
     where g.empresa_id = v_empresa
       and (v_filtro is null or (v_consolidado and g.filial_id is null) or g.filial_id = any (v_filiais));
    v_paginas := greatest(1, ceil(v_total / k_por_pagina::numeric)::int);
    v_pagina := least(v_pagina, v_paginas);
    select coalesce(jsonb_agg(public.relatorio_publico_projetar(jsonb_build_object(
             'id', x.id, 'periodo_de', x.periodo_de, 'periodo_ate', x.periodo_ate, 'versao', x.versao,
             'gerado_em', x.gerado_em, 'filialNome', coalesce(f.nome, 'Consolidado'), 'filialSlug', f.slug,
             'temObservacao', coalesce(btrim(x.observacao), '') <> '',
             'superada', exists (select 1 from public.relatorios_gerados o
                                  where o.empresa_id = v_empresa and o.periodo_de = x.periodo_de
                                    and o.periodo_ate = x.periodo_ate
                                    and coalesce(o.filial_id, -1) = coalesce(x.filial_id, -1)
                                    and o.versao > x.versao)),
             k_lista -> 'linha') order by x.gerado_em desc, x.id desc), '[]'::jsonb)
      into v_linhas
      from (select g.id, g.filial_id, g.periodo_de, g.periodo_ate, g.versao, g.gerado_em, g.observacao
              from public.relatorios_gerados g
             where g.empresa_id = v_empresa
               and (v_filtro is null or (v_consolidado and g.filial_id is null) or g.filial_id = any (v_filiais))
             order by g.gerado_em desc, g.id desc
             limit k_por_pagina offset (v_pagina - 1) * k_por_pagina) x
      left join public.filiais f on f.empresa_id = v_empresa and f.id = x.filial_id;
    select coalesce(jsonb_agg(public.relatorio_publico_projetar(jsonb_build_object('slug', f.slug, 'nome', f.nome),
             k_lista -> 'filial') order by f.nome, f.slug), '[]'::jsonb)
      into v_lista_filiais
      from public.filiais f
     where f.empresa_id = v_empresa;
    return jsonb_build_object('ok', true, 'total', v_total, 'pagina', v_pagina, 'porPagina', k_por_pagina,
      'linhas', v_linhas, 'filiais', v_lista_filiais);
  end if;

  -- 5) F68B — as LEITURAS do relatório ao vivo (a mesma montagem do operador, no servidor, com estas linhas): a sessão
  --    e a diagonal já foram conferidas acima; aqui os ARGUMENTOS (antes de qualquer leitura), a FILIAL (a da empresa
  --    da sessão, ou a recusa da inexistente), o RECORTE (as filiais da empresa) e a leitura, projetada pela lista.
  if p_pedido = any (k_leituras) then
    if p_args is not null and jsonb_typeof(p_args) <> 'object' then
      return jsonb_build_object('ok', false, 'recusa', 'argumentos');
    end if;
    v_args := '{}'::jsonb;
    begin
      -- as datas: aaaa-mm-dd EXATA (a data inexistente cai no cast, e no exception abaixo), na faixa de dataISO
      foreach v_chave in array array['de', 'ate', 'data'] loop
        if coalesce(jsonb_typeof(p_args -> v_chave), 'null') <> 'null' then
          v_txt := p_args ->> v_chave;
          if jsonb_typeof(p_args -> v_chave) <> 'string' or v_txt !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
             or v_txt < '1900-01-01' or v_txt > '2999-12-31' or to_char(v_txt::date, 'YYYY-MM-DD') <> v_txt then
            return jsonb_build_object('ok', false, 'recusa', 'argumentos');
          end if;
          v_args := v_args || jsonb_build_object(v_chave, v_txt);
        end if;
      end loop;
      if (v_args ->> 'de') > (v_args ->> 'ate') then
        return jsonb_build_object('ok', false, 'recusa', 'argumentos');
      end if;
      -- a página: tamanho 1–1.000; desde (offset) inteiro ≥ 0; depois_de (keyset) uuid ou inteiro
      if coalesce(jsonb_typeof(p_args -> 'tamanho'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'tamanho') <> 'number' or (p_args ->> 'tamanho') !~ '^[0-9]{1,4}$'
           or (p_args ->> 'tamanho')::int not between 1 and 1000 then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('tamanho', (p_args ->> 'tamanho')::int);
      end if;
      if coalesce(jsonb_typeof(p_args -> 'desde'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'desde') <> 'number' or (p_args ->> 'desde') !~ '^[0-9]{1,8}$' then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('desde', (p_args ->> 'desde')::int);
      end if;
      if coalesce(jsonb_typeof(p_args -> 'depois_de'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'depois_de') = 'string'
           and (p_args ->> 'depois_de') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
          v_args := v_args || jsonb_build_object('depois_de', (p_args ->> 'depois_de')::uuid);
        elsif jsonb_typeof(p_args -> 'depois_de') = 'number' and (p_args ->> 'depois_de') ~ '^[0-9]{1,5}$' then
          v_args := v_args || jsonb_build_object('depois_de', (p_args ->> 'depois_de')::int);
        else
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
      end if;
      -- os ids: no máximo 100 uuids (o lote da montagem)
      if coalesce(jsonb_typeof(p_args -> 'ids'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'ids') <> 'array' or jsonb_array_length(p_args -> 'ids') > 100
           or exists (select 1 from jsonb_array_elements(p_args -> 'ids') e
                       where jsonb_typeof(e) <> 'string'
                          or (e #>> '{}') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('ids', (select coalesce(jsonb_agg(to_jsonb((e #>> '{}')::uuid) order by o), '[]'::jsonb)
                                                         from jsonb_array_elements(p_args -> 'ids') with ordinality as x(e, o)));
      end if;
      -- nos pedidos POR LOTE os ids são obrigatórios (sem eles a resposta seria um vazio com cara de resposta)
      if p_pedido in ('ler_ativos', 'ler_anotacoes', 'ler_chamados', 'ler_envios_manutencao', 'ler_estornos')
         and v_args -> 'ids' is null then
        return jsonb_build_object('ok', false, 'recusa', 'argumentos');
      end if;
      -- o cursor de keyset tem o TIPO do pedido: inteiro no mínimo do catálogo (o id do item), uuid nos outros quatro; e
      -- só esses cinco são por keyset (um `depois_de` noutro pedido seria ignorado em silêncio)
      if v_args ? 'depois_de' and (
           p_pedido not in ('ler_minimos_itens', 'ler_estado_atual', 'ler_ativos', 'ler_estornos', 'ler_lanc_estornados')
        or (p_pedido = 'ler_minimos_itens' and jsonb_typeof(v_args -> 'depois_de') <> 'number')
        or (p_pedido <> 'ler_minimos_itens' and jsonb_typeof(v_args -> 'depois_de') <> 'string')) then
        return jsonb_build_object('ok', false, 'recusa', 'argumentos');
      end if;
      -- a família das tabelas do período
      if coalesce(jsonb_typeof(p_args -> 'familia'), 'null') <> 'null' then
        if coalesce(p_args ->> 'familia', '') not in ('saidas', 'entradas', 'transferencias') then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('familia', p_args ->> 'familia');
      end if;
      -- o instante (o fim do dia em SP das anotações): ISO com fuso
      if coalesce(jsonb_typeof(p_args -> 'instante'), 'null') <> 'null' then
        v_txt := p_args ->> 'instante';
        if jsonb_typeof(p_args -> 'instante') <> 'string'
           or v_txt !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}(:?[0-9]{2})?)$' then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('instante', v_txt::timestamptz);
      end if;
      -- o slug de uma filial (o formato da rota)
      if coalesce(jsonb_typeof(p_args -> 'slug'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'slug') <> 'string' or (p_args ->> 'slug') !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
           or length(p_args ->> 'slug') > 63 then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_args := v_args || jsonb_build_object('slug', p_args ->> 'slug');
      end if;
      -- a filial: ausente/nula é o Consolidado; um inteiro é UMA filial
      if coalesce(jsonb_typeof(p_args -> 'filial'), 'null') <> 'null' then
        if jsonb_typeof(p_args -> 'filial') <> 'number' or (p_args ->> 'filial') !~ '^[0-9]{1,5}$'
           or (p_args ->> 'filial')::int > 32767 then
          return jsonb_build_object('ok', false, 'recusa', 'argumentos');
        end if;
        v_filial := (p_args ->> 'filial')::int;
      end if;
    exception when others then
      -- um cast que não fecha (a data inexistente, o instante impossível) é argumento fora da faixa — nunca um erro
      -- que derrube a chamada
      return jsonb_build_object('ok', false, 'recusa', 'argumentos');
    end;

    -- a FILIAL pedida tem de ser DA EMPRESA DA SESSÃO — a de outra empresa recebe a MESMA recusa da inexistente
    if v_filial is not null then
      if not exists (select 1 from public.filiais f where f.empresa_id = v_empresa and f.id = v_filial) then
        return jsonb_build_object('ok', false, 'recusa', 'filial');
      end if;
      v_recorte := array[v_filial];
    else
      -- o Consolidado: TODAS as filiais da empresa, inclusive as desativadas, em ordem de id (o recorte das rel_*)
      select coalesce(array_agg(f.id order by f.id), '{}') into v_recorte
        from public.filiais f
       where f.empresa_id = v_empresa;
    end if;

    if p_pedido = 'ler_filial' then
      if v_args ->> 'slug' is null then
        return jsonb_build_object('ok', false, 'recusa', 'argumentos');
      end if;
      select jsonb_build_object('linhas', coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'slug', f.slug, 'nome', f.nome)), '[]'::jsonb),
                                'proximo', 'null'::jsonb)
        into v_res
        from public.filiais f
       where f.empresa_id = v_empresa and f.slug = v_args ->> 'slug';
    elsif p_pedido = 'ler_filiais' then
      select jsonb_build_object('linhas', coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'slug', f.slug, 'nome', f.nome)
                                                             order by f.nome), '[]'::jsonb),
                                'proximo', 'null'::jsonb)
        into v_res
        from public.filiais f
       where f.empresa_id = v_empresa and f.ativo;
    elsif p_pedido = 'ler_tipos_item' then
      -- a ordem do operador (`listarTiposItem`: ordem, rótulo), com o slug de desempate
      select jsonb_build_object('linhas', coalesce(jsonb_agg(jsonb_build_object('slug', t.slug, 'rotulo', t.rotulo)
                                                             order by t.ordem, t.rotulo, t.slug), '[]'::jsonb),
                                'proximo', 'null'::jsonb)
        into v_res
        from public.tipos_item t
       where t.empresa_id = v_empresa;
    elsif p_pedido in ('ler_estado_atual', 'ler_estado_asof', 'ler_ativos', 'ler_anotacoes') then
      v_res := public.relatorio_publico_ler_ativos(p_pedido, v_empresa, v_filial, v_recorte, v_args);
    elsif p_pedido in ('ler_minimos_itens', 'ler_saldo_itens', 'ler_mov_itens', 'ler_frescor_itens', 'ler_obs_itens',
                       'ler_lanc_estornados', 'ler_lancamentos') then
      v_res := public.relatorio_publico_ler_itens(p_pedido, v_empresa, v_filial, v_recorte, v_args);
    else
      v_res := public.relatorio_publico_ler_movimentacoes(p_pedido, v_empresa, v_filial, v_recorte, v_args);
    end if;

    -- argumento obrigatório faltando: a auxiliar devolve NULL
    if v_res is null then
      return jsonb_build_object('ok', false, 'recusa', 'argumentos');
    end if;
    -- TUDO o que sai passa pela lista branca do PEDIDO (k_lista -> 'leituras' -> o pedido): coluna fora dela não sai
    return jsonb_build_object('ok', true,
      'linhas', public.relatorio_publico_projetar(v_res -> 'linhas', k_lista -> 'leituras' -> p_pedido),
      'proximo', coalesce(v_res -> 'proximo', 'null'::jsonb));
  end if;

  -- p_pedido = 'gerado'
  if coalesce(p_args ->> 'id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return jsonb_build_object('ok', false, 'recusa', 'gerado');
  end if;
  v_id := (p_args ->> 'id')::uuid;
  select g.id, g.filial_id, g.periodo_de, g.periodo_ate, g.versao, g.gerado_em, g.dados,
         coalesce(f.nome, 'Consolidado') as filial_nome, f.slug as filial_slug
    into v_g
    from public.relatorios_gerados g
    left join public.filiais f on f.empresa_id = v_empresa and f.id = g.filial_id
   where g.empresa_id = v_empresa and g.id = v_id;
  if not found then
    return jsonb_build_object('ok', false, 'recusa', 'gerado');
  end if;
  select jsonb_build_object('id', o.id, 'versao', o.versao) into v_mais_nova
    from public.relatorios_gerados o
   where o.empresa_id = v_empresa and o.periodo_de = v_g.periodo_de and o.periodo_ate = v_g.periodo_ate
     and coalesce(o.filial_id, -1) = coalesce(v_g.filial_id, -1) and o.versao > v_g.versao
   order by o.versao desc limit 1;
  select jsonb_build_object('id', o.id, 'periodo_de', o.periodo_de, 'periodo_ate', o.periodo_ate) into v_anterior
    from public.relatorios_gerados o
   where o.empresa_id = v_empresa and coalesce(o.filial_id, -1) = coalesce(v_g.filial_id, -1)
     and o.periodo_de < v_g.periodo_de
   order by o.periodo_de desc, o.versao desc limit 1;
  select jsonb_build_object('id', o.id, 'periodo_de', o.periodo_de, 'periodo_ate', o.periodo_ate) into v_proximo
    from public.relatorios_gerados o
   where o.empresa_id = v_empresa and coalesce(o.filial_id, -1) = coalesce(v_g.filial_id, -1)
     and o.periodo_de > v_g.periodo_de
   order by o.periodo_de asc, o.versao desc limit 1;
  select coalesce(jsonb_agg(public.relatorio_publico_projetar(jsonb_build_object('slug', t.slug, 'rotulo', t.rotulo),
           k_lista -> 'tipo') order by t.slug), '[]'::jsonb)
    into v_tipos
    from public.tipos_item t
   where t.empresa_id = v_empresa;
  return jsonb_build_object('ok', true,
    'gerado', public.relatorio_publico_projetar(jsonb_build_object(
      'id', v_g.id, 'periodo_de', v_g.periodo_de, 'periodo_ate', v_g.periodo_ate, 'versao', v_g.versao,
      'gerado_em', v_g.gerado_em, 'filialNome', v_g.filial_nome, 'filialSlug', v_g.filial_slug,
      'versaoMaisNova', v_mais_nova, 'anterior', v_anterior, 'proximo', v_proximo, 'dados', v_g.dados),
      k_lista -> 'gerado'),
    'tipos', v_tipos);
end $$;

comment on function public.relatorio_publico_dados(text, text, text, jsonb) is
  'F68 (0212) e F68B (0216): UMA DAS DUAS ÚNICAS FUNÇÕES DE public EXECUTÁVEIS POR anon (k_secdef_anon). Serve o que a SESSÃO da porta pode ver — lista fechada de pedidos (porta, sessao, gerados, gerado, encerrar e, desde a F68B, as 25 leituras ler_* do relatório ao vivo); a empresa sai da sessão, por dentro; o slug da rota tem de ser o dela (a diagonal recusa); a filial pedida tem de ser da empresa (senão, a recusa da inexistente); tudo por lista branca (relatorio_publico_projetar), sem nome de pessoa. Só encerrar escreve.';

-- o create or replace preserva o dono e os privilégios; o par da 0212 é reafirmado, explícito
revoke all on function public.relatorio_publico_dados(text, text, text, jsonb) from public, authenticated, service_role;
grant execute on function public.relatorio_publico_dados(text, text, text, jsonb) to anon;

-- ---------- 0238 — a função do contexto com a marca ----------
drop function if exists public.contexto_com_marca(uuid);

-- ---------- 0237 — o CHECK e a coluna da sigla ----------
alter table public.empresas drop constraint if exists empresas_sigla_formato;
alter table public.empresas drop column if exists sigla;

notify pgrst, 'reload schema';

reset lock_timeout;
