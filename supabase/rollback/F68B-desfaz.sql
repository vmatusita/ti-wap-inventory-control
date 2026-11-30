-- =====================================================================================================================
-- F68B-desfaz.sql — o ROLLBACK da F68B (30/11/2026): o relatório ao vivo pela porta (a expansão) e a contração da F68
-- =====================================================================================================================
-- Fora do ledger e da trava de hash (supabase/rollback/), ensaiado no CI por supabase/tests/f68b_rollback.sql e, com a
-- F68B no lugar, por todos os roteiros de rollback das fases anteriores (cada um roda este arquivo IMEDIATAMENTE antes do
-- F68-desfaz.sql — src/lib/validators/rollback-f68b.test.ts confere).
--
-- ⚠ A ORDEM ENTRE APP E BANCO: o app da v1.77.0 lê o relatório ao vivo pela porta pelos pedidos `ler_*`, que este arquivo
-- tira da lista fechada de relatorio_publico_dados. Por isso:
--   1) PRIMEIRO o revert do PR de código da F68B e o deploy (o app volta à v1.76.0: o ao vivo pela porta mostra o aviso, e
--      nada chama os pedidos ler_*);
--   2) DEPOIS este arquivo, inteiro, pelo `execute_sql` do conector (ou pelo SQL Editor), nesta ordem.
--
-- A ORDEM INVERSA DO APPLY: 0217 → 0216 → 0215 → 0214 → 0213.
--   · 0217 (a CONTRAÇÃO): recria as duas peças da 0025 (o contador antigo de tentativas por IP e a tabela dele), como a
--     0025 as criou — a tabela VAZIA: as 7 linhas de produção (contadores de uma janela de 60 s vencida, a chave é um IP)
--     não foram guardadas, por decisão escrita (PLAN-F68B, decisão 12). Recriá-las é o que o rollback da F68 depois deste
--     (`F68-desfaz.sql`, que volta o app à v1.75.0) pressupõe: aquele app chama `registrar_tentativa_senha`. Se a
--     contração ainda não foi aplicada (o estado "só a expansão"), estes comandos não mudam nada: `if not exists`,
--     `create or replace` com o MESMO corpo, os mesmos privilégios.
--   · 0216: relatorio_publico_dados volta ao corpo EXATO da 0212 (e ao comentário dela): os pedidos ler_* saem da lista
--     fechada; os da F68 não mudam (eram os mesmos).
--   · 0215, 0214, 0213: as três auxiliares de leitura saem.
-- Nenhuma linha de negócio é tocada.
--
-- Idempotente: rodar duas vezes é igual a rodar uma.
-- =====================================================================================================================

set lock_timeout = '2s';

-- 0217 — a contração: as duas peças da 0025, se faltarem (o corpo e os privilégios EXATOS da 0025)
create table if not exists public.senha_tentativas (
  ip          text primary key,
  tentativas  int not null default 0,
  janela_fim  timestamptz not null
);

comment on table public.senha_tentativas is
  'Rate-limit do acesso por senha aos relatorios (3.9.1). Uma linha por IP, janela fixa. Sem dado pessoal alem do IP; upsert mantem a tabela pequena (uma linha por IP distinto).';

alter table public.senha_tentativas enable row level security;

create or replace function public.registrar_tentativa_senha(
  p_ip         text,
  p_max        int default 5,
  p_janela_seg int default 60
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agora timestamptz := now();
  v_tent  int;
begin
  insert into public.senha_tentativas as t (ip, tentativas, janela_fim)
  values (p_ip, 1, v_agora + make_interval(secs => p_janela_seg))
  on conflict (ip) do update set
    tentativas = case when t.janela_fim < v_agora then 1 else t.tentativas + 1 end,
    janela_fim = case when t.janela_fim < v_agora
                      then v_agora + make_interval(secs => p_janela_seg)
                      else t.janela_fim end
  returning t.tentativas into v_tent;

  return v_tent > p_max;
end $$;

revoke all on function public.registrar_tentativa_senha(text, int, int) from public, anon, authenticated;
grant execute on function public.registrar_tentativa_senha(text, int, int) to service_role;

-- 0216 — relatorio_publico_dados volta ao corpo da 0212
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
    }}
  }'::jsonb;
  k_por_pagina constant int := 30;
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
  if p_pedido is null or p_pedido not in ('sessao', 'gerados', 'gerado', 'encerrar') then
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
  'F68 (0212): UMA DAS DUAS ÚNICAS FUNÇÕES DE public EXECUTÁVEIS POR anon (k_secdef_anon). Serve o que a SESSÃO da porta pode ver — lista fechada de pedidos (porta, sessao, gerados, gerado, encerrar); a empresa sai da sessão, por dentro; o slug da rota tem de ser o dela (a diagonal recusa); tudo por lista branca (relatorio_publico_projetar), sem nome de pessoa. Só encerrar escreve.';

revoke all on function public.relatorio_publico_dados(text, text, text, jsonb) from public, authenticated, service_role;
grant execute on function public.relatorio_publico_dados(text, text, text, jsonb) to anon;

-- 0215, 0214, 0213 — as três auxiliares de leitura
drop function if exists public.relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb);
drop function if exists public.relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb);
drop function if exists public.relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb);

notify pgrst, 'reload schema';

reset lock_timeout;
