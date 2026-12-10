-- =============================================================================
-- 0253_piso_revogado_movimento_do_acervo.sql — F72 (10/12/2026): a revogação do piso de leitura, lote 5 de 5 (o último)
-- =============================================================================
-- classe: ADITIVA (quatro policies de SELECT perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 5 apaga o piso `(select public.papel_atual()) is not null` da leitura do MOVIMENTO do acervo
-- (`ativos`, `movimentacoes`, `pendencias_item`, `lancamentos_item`), na ordem de lock da 0176 — a ordem em que o caminho
-- de escrita do app toma os locks (o ativo, a movimentação que o move, a pendência que ela abre, o lançamento de item).
-- É o lote mais quente, por isso o último. Mesmo nome, mesmo `to authenticated`, o recorte `empresa_id = any (array
-- (select public.empresas_do_membro()))` como termo único. O porquê, a prova e o lock: os da 0249 (PLAN-F72.md §3 e §5).
-- Depois dele, NENHUMA policy de `public` ou de `storage` cita `papel_atual()` (a 6a de catalogo_policies.sql, invertida).
--
-- POR QUE É INERTE. O recorte verdadeiro implica o piso não nulo para toda sessão (0249; PLAN-F72.md §3).
-- `movimentacoes` e `lancamentos_item` estão na publication do Realtime (0009/0018): a checagem é por assinante e por
-- evento, com a sessão do assinante — o conjunto de eventos que cada um pode receber é o mesmo antes e depois (a ata da
-- janela, PLAN-F72.md §5). O assistente de movimentação escreve por `criar_movimentacao_com_itens`, que é `security
-- invoker` (0201): as leituras dela passam por estas policies com a sessão do operador, e dão as mesmas linhas antes e depois.
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 19 (as de escrita por unidade, com os pares sobre
-- `unidades_de_escrita()`, e "pendencias_item admin reabre", com o piso de cargo, ficam), nenhuma linha. Cada comando é um
-- `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- ativos (0070; o recorte desde a 0176)
alter policy "leitura operador" on public.ativos
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- movimentacoes (0070; o recorte desde a 0176)
alter policy "leitura operador" on public.movimentacoes
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- pendencias_item (0070; o recorte desde a 0176)
alter policy "pendencias_item leitura operador" on public.pendencias_item
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- lancamentos_item (0070; o recorte desde a 0176)
alter policy "leitura operador" on public.lancamentos_item
  using (empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72-evidencias/instrumentos.sql, bloco (4): as 19 na forma do recorte e NENHUMA policy de public ou de storage
--   citando papel_atual (citam_papel_atual = 0); o md5 do "resto" (as 43 fora das 19) e o dos corpos de função de public
--   iguais aos de antes; a prova conta a conta REAL do lote com 0 divergência; `notify pgrst, 'reload schema'` depois do
--   apply (fora da migration, como na F66).
--
-- ROLLBACK (supabase/rollback/F72-desfaz.sql — idempotente, de qualquer estado intermediário): cada policy de volta ao
-- texto de antes, por `alter policy` literal, com o piso por extenso (a forma está no rodapé da 0249).
