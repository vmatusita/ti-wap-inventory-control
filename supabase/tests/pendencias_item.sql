-- =============================================================
-- Roteiro de teste: PENDÊNCIA DE ITEM FALTANTE por movimentação (F18, 0050–0053).
--
-- Prova o ciclo novo no trigger aplicar_movimentacao (0051) e na tabela
-- pendencias_item (0050): a devolução com itens marcados vira UMA linha ABERTA por
-- item (atada à movimentação e ao colaborador da ÉPOCA); triagem_ok não mexe em
-- nada; a saída seguinte não cria nem limpa; o estorno remove as linhas; a
-- resolução grava desfecho/quem/quando; e o caminho de import não abre pendência.
--
-- Convenção igual aos demais roteiros: cada passo emite
--   NOTICE  '✓ ...'  quando bate com o esperado
--   WARNING '✗ ...'  quando NÃO bate (o job `banco` do CI falha em qualquer
--                     `WARNING: ✗`).
-- Tudo em transação com ROLLBACK: nada é gravado. Pré-requisito: >= 1 profile
-- (o CI cria o operador ci@wap.ind.br) e as filiais da 0007.
-- =============================================================

begin;

do $$
declare
  v_ok      int := 0;   -- F45: quantas asserções passaram
  v_falhas  int := 0;   -- F45: quantas falharam (a linha FIM soma as duas)
  v_prof uuid; v_mat smallint;
  a uuid; b uuid; c uuid; d uuid;
  v_dev uuid; v_pend text; v_n int; v_colab text; v_item text;
  v_status text; v_desf text; v_por uuid; v_em timestamptz;
  v_item9 smallint; v_pend9 uuid; v_msg9 text;   -- cenário 9 (0146)
begin
  -- F38: perfil ATIVO e escolha DETERMINÍSTICA. O `limit 1` sem `order by` e sem
  -- filtro podia cair num perfil DESATIVADO (sem membership ativa: `papel_na_empresa(<empresa>)` devolve null
  -- para ele — até a F72B (0254–0258) o `papel_atual()` também —, e a leitura das 19 — só o recorte `empresas_do_membro()`, vazio para o
  -- desativado, desde a F72 — também dá zero) — e aí toda guarda de cargo recusava com 42501, num roteiro que
  -- passava verde ontem. É a mesma classe de não-determinismo da pendência nº 5 da
  -- F37, só que em quem o roteiro escolhe como autor.
  v_prof := pg_temp.perfil_ativo_mais_antigo();
  if v_prof is null then
    raise exception 'PRE-REQUISITO: crie ao menos 1 operador (profile) antes de rodar';
  end if;
  select id into v_mat from public.filiais where slug = 'matriz';
  if v_mat is null then
    raise exception 'PRE-REQUISITO: aplique a migration 0007 (filial matriz)';
  end if;

  -- ---------------------------------------------------------------
  -- 1 — devolução com 2 itens cria 2 ABERTAS ligadas à movimentação,
  --     com o colaborador da ÉPOCA, e NÃO toca ativos.pendencia.
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018001', 'notebook', v_mat) returning id into a;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por)
    values (public.empresa_legada(), a, 'compra', v_mat, v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
    values (public.empresa_legada(), a, 'saida', 'Fulano Teste', v_mat, v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, itens_faltantes, criado_por)
    values (public.empresa_legada(), a, 'devolucao', v_mat, array['Mochila','Carregador'], v_prof) returning id into v_dev;

  select count(*), max(colaborador) into v_n, v_colab
    from public.pendencias_item where movimentacao_id = v_dev and status = 'aberta';
  if v_n = 2 then v_ok := v_ok + 1; raise notice '✓ 1a devolução com 2 itens criou 2 abertas';
  else v_falhas := v_falhas + 1; raise warning '✗ 1a esperado 2 abertas, obtido %', v_n; end if;

  if v_colab = 'Fulano Teste' then v_ok := v_ok + 1; raise notice '✓ 1b colaborador da época gravado (Fulano)';
  else v_falhas := v_falhas + 1; raise warning '✗ 1b colaborador: esperado Fulano Teste, obtido %', coalesce(v_colab,'(null)'); end if;

  select count(*) into v_n from public.pendencias_item
    where movimentacao_id = v_dev and item in ('Mochila','Carregador');
  if v_n = 2 then v_ok := v_ok + 1; raise notice '✓ 1c os dois itens do array viraram linha';
  else v_falhas := v_falhas + 1; raise warning '✗ 1c itens esperados 2, obtido %', v_n; end if;

  select pendencia into v_pend from public.ativos where id = a;
  if v_pend is null then v_ok := v_ok + 1; raise notice '✓ 1d ativos.pendencia intacto na devolução (não vira "itens faltantes")';
  else v_falhas := v_falhas + 1; raise warning '✗ 1d ativos.pendencia deveria seguir null, obtido %', v_pend; end if;

  -- ---------------------------------------------------------------
  -- 2 — devolução SEM item marcado não cria nada.
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018002', 'monitor', v_mat) returning id into b;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
    values (public.empresa_legada(), b, 'saida', 'Beltrano Teste', v_mat, v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por)
    values (public.empresa_legada(), b, 'devolucao', v_mat, v_prof) returning id into v_dev;
  select count(*) into v_n from public.pendencias_item where movimentacao_id = v_dev;
  if v_n = 0 then v_ok := v_ok + 1; raise notice '✓ 2 devolução sem item marcado não criou linha';
  else v_falhas := v_falhas + 1; raise warning '✗ 2 esperado 0 linhas, obtido %', v_n; end if;

  -- ---------------------------------------------------------------
  -- 3 — triagem_ok NÃO mexe nas abertas NEM em ativos.pendencia (plantamos
  --     'sem patrimônio físico' antes e conferimos que SOBREVIVE — o bug latente
  --     do §0.1b, que zerava o campo inteiro, está corrigido).
  --     F34 (11/08/2026): a devolução do passo 1 agora termina em_estoque (não
  --     mais em_triagem — a triagem virou OPT-IN), então precisamos de um
  --     envio_triagem manual antes do triagem_ok para a transição continuar
  --     válida. Sem isto o triagem_ok abortaria o do-block e os Cenários 4 a 8
  --     nunca rodariam.
  -- ---------------------------------------------------------------
  update public.ativos set pendencia = 'sem patrimônio físico' where id = a;  -- ativo do passo 1 (em_estoque, F34)
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por)
    values (public.empresa_legada(), a, 'envio_triagem', v_mat, v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por)
    values (public.empresa_legada(), a, 'triagem_ok', v_mat, v_prof);
  select pendencia into v_pend from public.ativos where id = a;
  if v_pend = 'sem patrimônio físico' then v_ok := v_ok + 1; raise notice '✓ 3a triagem_ok preservou o trecho alheio de pendencia';
  else v_falhas := v_falhas + 1; raise warning '✗ 3a esperado "sem patrimônio físico", obtido %', coalesce(v_pend,'(null)'); end if;
  select count(*) into v_n from public.pendencias_item where ativo_id = a and status = 'aberta';
  if v_n = 2 then v_ok := v_ok + 1; raise notice '✓ 3b triagem_ok não mexeu nas 2 abertas';
  else v_falhas := v_falhas + 1; raise warning '✗ 3b esperado 2 abertas após triagem_ok, obtido %', v_n; end if;

  -- ---------------------------------------------------------------
  -- 4 — saída SEGUINTE do mesmo ativo (agora em_estoque) para OUTRA pessoa não
  --     cria nem limpa; a pendência continua apontando a pessoa ANTIGA (Fulano).
  -- ---------------------------------------------------------------
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
    values (public.empresa_legada(), a, 'saida', 'Sicrano Novo Dono', v_mat, v_prof);
  select count(*), max(colaborador) into v_n, v_colab
    from public.pendencias_item where ativo_id = a and status = 'aberta';
  if v_n = 2 and v_colab = 'Fulano Teste' then
    v_ok := v_ok + 1; raise notice '✓ 4 saída p/ novo dono não mexe: 2 abertas ainda apontam Fulano (não Sicrano)';
  else v_falhas := v_falhas + 1; raise warning '✗ 4 esperado 2 abertas/Fulano, obtido %/%', v_n, coalesce(v_colab,'(null)'); end if;

  -- ---------------------------------------------------------------
  -- 5 — estorno da devolução REMOVE as linhas dela (inverso simétrico).
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018005', 'celular', v_mat) returning id into c;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por, created_at)
    values (public.empresa_legada(), c, 'saida', 'Ciclano Teste', v_mat, v_prof, now() - interval '2 min');
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, itens_faltantes, criado_por, created_at)
    values (public.empresa_legada(), c, 'devolucao', v_mat, array['mochila'], v_prof, now() - interval '1 min') returning id into v_dev;
  select count(*) into v_n from public.pendencias_item where movimentacao_id = v_dev;
  if v_n = 1 then v_ok := v_ok + 1; raise notice '✓ 5a devolução criou 1 linha (pré-estorno)';
  else v_falhas := v_falhas + 1; raise warning '✗ 5a esperado 1, obtido %', v_n; end if;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por, estorno_de)
    values (public.empresa_legada(), c, 'estorno', v_mat, v_prof, v_dev);
  select count(*) into v_n from public.pendencias_item where movimentacao_id = v_dev;
  if v_n = 0 then v_ok := v_ok + 1; raise notice '✓ 5b estorno removeu a linha da devolução';
  else v_falhas := v_falhas + 1; raise warning '✗ 5b esperado 0 após estorno, obtido %', v_n; end if;

  -- ---------------------------------------------------------------
  -- 6 — resolução (simula a Server Action resolverPendenciaItem): UPDATE grava
  --     status/desfecho/quem/quando e a CHECK do ciclo ACEITA (não estoura).
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018006', 'notebook', v_mat) returning id into d;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por)
    values (public.empresa_legada(), d, 'saida', 'Deltrano Teste', v_mat, v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, itens_faltantes, criado_por)
    values (public.empresa_legada(), d, 'devolucao', v_mat, array['mouse pad'], v_prof) returning id into v_dev;
  update public.pendencias_item
    set status = 'resolvida', desfecho = 'baixa', observacao = 'não vai voltar (teste)',
        resolvida_em = now(), resolvida_por = v_prof
    where movimentacao_id = v_dev and status = 'aberta';
  select status, desfecho, resolvida_por, resolvida_em
    into v_status, v_desf, v_por, v_em
    from public.pendencias_item where movimentacao_id = v_dev;
  if v_status = 'resolvida' and v_desf = 'baixa' and v_por = v_prof and v_em is not null then
    v_ok := v_ok + 1; raise notice '✓ 6 resolução gravou desfecho/quem/quando (status resolvida, baixa)';
  else v_falhas := v_falhas + 1; raise warning '✗ 6 resolução: obtido %/%/%/%', v_status, v_desf, coalesce(v_por::text,'(null)'), coalesce(v_em::text,'(null)'); end if;

  -- ---------------------------------------------------------------
  -- 7 — caminho de IMPORT não abre pendência de item. O import
  --     (importar_ativos_substituir) cria SÓ 'compra' e 'ajuste' — NUNCA
  --     'devolucao' (medido 24/07/2026) —, então nenhum caminho de import chega
  --     ao ramo que gera linha. Provamos que compra/ajuste marcados 'import
  --     startup' não criam pendencias_item.
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id, origem)
    values (public.empresa_legada(), 'TESTE0018007', 'notebook', v_mat, 'importacao') returning id into b;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, observacao, criado_por)
    values (public.empresa_legada(), b, 'compra', v_mat, 'import startup 20/07/2026', v_prof);
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, status_resultante, observacao, filial_id, criado_por)
    values (public.empresa_legada(), b, 'ajuste', 'em_uso', 'import startup 20/07/2026', v_mat, v_prof);
  select count(*) into v_n from public.pendencias_item where ativo_id = b;
  if v_n = 0 then v_ok := v_ok + 1; raise notice '✓ 7 import (compra+ajuste marcados) não abriu pendência de item';
  else v_falhas := v_falhas + 1; raise warning '✗ 7 import abriu % pendência(s) de item (deveria 0)', v_n; end if;

  -- ---------------------------------------------------------------
  -- 8 — estorno NÃO ressuscita o texto LEGADO 'itens faltantes' (F18 §A2). Uma
  --     movimentação cujo snapshot capturou o texto antigo, ao ser estornada,
  --     restaura os DEMAIS trechos mas NÃO o de itens (que virou pendencias_item).
  -- ---------------------------------------------------------------
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018008', 'notebook', v_mat) returning id into b;
  -- created_at explícito e crescente: dentro de UMA transação now() é constante, e o
  -- guard de estorno desempata por id (gen_random_uuid é aleatório, não monotônico).
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por, created_at)
    values (public.empresa_legada(), b, 'saida', 'Egidio Teste', v_mat, v_prof, timestamptz '2026-06-01 09:00:00+00');  -- em_uso
  -- simula o campo livre LEGADO (pré-F18 o trigger gravava 'itens faltantes: …')
  update public.ativos set pendencia = 'itens faltantes: mochila; sem patrimônio físico' where id = b;
  -- um ajuste captura esse texto no snapshot (e não toca pendencia)
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, status_resultante, observacao, filial_id, criado_por, created_at)
    values (public.empresa_legada(), b, 'ajuste', 'em_uso', 'teste', v_mat, v_prof, timestamptz '2026-06-01 09:01:00+00') returning id into v_dev;
  -- estorna o ajuste (última mov) → restaura SEM o trecho de itens
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por, estorno_de, created_at)
    values (public.empresa_legada(), b, 'estorno', v_mat, v_prof, v_dev, timestamptz '2026-06-01 09:02:00+00');
  select pendencia into v_pend from public.ativos where id = b;
  if v_pend = 'sem patrimônio físico' then
    v_ok := v_ok + 1; raise notice '✓ 8 estorno restaura sem ressuscitar "itens faltantes" (F18 §A2)';
  else v_falhas := v_falhas + 1; raise warning '✗ 8 pendencia: esperado "sem patrimônio físico", obtido %', coalesce(v_pend,'(null)'); end if;

  -- ---------------------------------------------------------------
  -- 9 — (0146) a pendência JÁ TEVE DESFECHO: o estorno da devolução é RECUSADO com a
  --     frase própria, e não com o 23503 da FK `lancamentos_item.pendencia_item_id`
  --     (NO ACTION). O desfecho é simulado por um lançamento que referencia a pendência
  --     (uma `entrada`, sempre válida) — é o vínculo que a resolução da F38 grava.
  --     Contraste com o cenário 5: pendência ABERTA continua sendo apagada.
  -- ---------------------------------------------------------------
  insert into public.itens (empresa_id, nome, grupo, ordem) values (public.empresa_legada(), 'Item Teste 0146', 'acessorio', 946)
    returning id into v_item9;
  insert into public.ativos (empresa_id, patrimonio, categoria, filial_id)
    values (public.empresa_legada(), 'TESTE0018009', 'notebook', v_mat) returning id into b;
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, colaborador, filial_id, criado_por, created_at)
    values (public.empresa_legada(), b, 'saida', 'Fulano Teste', v_mat, v_prof, now() - interval '2 min');
  insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, itens_faltantes, criado_por, created_at)
    values (public.empresa_legada(), b, 'devolucao', v_mat, array['carregador'], v_prof, now() - interval '1 min')
    returning id into v_dev;
  select id into v_pend9 from public.pendencias_item where movimentacao_id = v_dev;
  insert into public.lancamentos_item (empresa_id, item_id, filial_id, tipo, quantidade, pendencia_item_id, criado_por)
    values (public.empresa_legada(), v_item9, v_mat, 'entrada', 1, v_pend9, v_prof);
  v_msg9 := null;
  begin
    insert into public.movimentacoes (empresa_id, ativo_id, tipo, filial_id, criado_por, estorno_de)
      values (public.empresa_legada(), b, 'estorno', v_mat, v_prof, v_dev);
  exception when others then
    v_msg9 := sqlstate || ' ' || sqlerrm;
  end;
  if v_msg9 like 'P0001 Estorno bloqueado: a pendencia de item desta devolucao ja teve desfecho%' then
    v_ok := v_ok + 1; raise notice '✓ 9a estorno de devolução com pendência resolvida é recusado com a frase da 0146';
  else v_falhas := v_falhas + 1; raise warning '✗ 9a esperado a recusa da 0146, obtido %', coalesce(v_msg9, 'ACEITO'); end if;
  select count(*) into v_n from public.pendencias_item where id = v_pend9;
  if v_n = 1 then v_ok := v_ok + 1; raise notice '✓ 9b a pendência resolvida continua de pé (nada foi desfeito)';
  else v_falhas := v_falhas + 1; raise warning '✗ 9b esperado a pendência de pé, obtido % linha(s)', v_n; end if;

  raise notice 'FIM pendencias_item: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
