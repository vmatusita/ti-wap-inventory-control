-- =============================================================================
-- 0252_piso_revogado_cadastros_do_acervo.sql — F72 (10/12/2026): a revogação do piso de leitura, lote 4 de 5
-- =============================================================================
-- classe: ADITIVA (quatro policies de SELECT perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 4 apaga o piso `(select public.papel_atual()) is not null` da leitura dos CADASTROS do acervo
-- (`colaboradores`, `itens`, `termos_gerados`, `anotacoes`), na ordem de lock da 0175 (a da 0160, a ordem do app). Mesmo
-- nome, mesmo `to authenticated`, o recorte `empresa_id = any (array (select public.empresas_do_membro()))` como termo
-- único. O porquê, a prova e o lock: os da 0249 (PLAN-F72.md §3 e §5).
--
-- POR QUE É INERTE. O recorte verdadeiro implica o piso não nulo para toda sessão (0249; PLAN-F72.md §3). `anotacoes`
-- está na publication do Realtime (0018): o Realtime avalia a policy de SELECT por assinante e por evento, com a sessão do
-- assinante — o conjunto de linhas que cada assinante pode receber é o mesmo antes e depois (a ata da janela, PLAN-F72.md
-- §5). O `.docx` do termo é lido por `pode_ler_arquivo_termo()` (Storage, F67B), que não cita o piso e não muda.
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 19 (as de escrita destas tabelas ficam com o piso de cargo, que é
-- a F72B), nenhuma linha. Cada comando é um `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- colaboradores (0112; o recorte desde a 0175)
alter policy "leitura operador" on public.colaboradores
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- itens (0070; o recorte desde a 0175)
alter policy "leitura operador" on public.itens
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- termos_gerados (0070; o recorte desde a 0175)
alter policy "leitura operador" on public.termos_gerados
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- anotacoes (0070; o recorte desde a 0175)
alter policy "leitura operador" on public.anotacoes
  using (empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72-evidencias/instrumentos.sql, bloco (4): as 15 dos lotes 1 a 4 na forma do recorte; as 4 do lote 5 ainda com
--   o piso; o md5 do "resto" (as 43 fora das 19) e o dos corpos de função de public iguais aos de antes; a prova conta a
--   conta REAL do lote com 0 divergência.
--
-- ROLLBACK (supabase/rollback/F72-desfaz.sql — idempotente, de qualquer estado intermediário): cada policy de volta ao
-- texto de antes, por `alter policy` literal, com o piso por extenso (a forma está no rodapé da 0249).
