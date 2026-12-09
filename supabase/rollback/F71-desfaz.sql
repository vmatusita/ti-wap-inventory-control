-- =====================================================================================================================
-- F71-desfaz.sql — o ROLLBACK da F71 (os documentos alcançam o sistema), migration 0248.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK (regra 10 do PLANO-MULTIEMPRESA): PRIMEIRO o revert do PR de código e o deploy (a página Versões do app
-- novo chama versoes_visiveis_desde; o app velho não a chama); DEPOIS este arquivo, inteiro, pelo `execute_sql` do MCP (o
-- conteúdo EXATO que o CI ensaia em `supabase/tests/f71_rollback.sql`).
--
-- Idempotente (`drop … if exists`). Só catálogo: a 0248 não criou coluna, policy nem linha — não há guarda de dado, nada a
-- copiar antes. O que ele faz:
--   0248  versoes_visiveis_desde(uuid) sai.
-- Roda ANTES do `F70C-desfaz.sql` em todos os roteiros de rollback das fases anteriores.
-- =====================================================================================================================

set lock_timeout = '2s';

-- 0248 — a leitura de a partir de quando a empresa vê as versões
drop function if exists public.versoes_visiveis_desde(uuid);

notify pgrst, 'reload schema';

reset lock_timeout;
