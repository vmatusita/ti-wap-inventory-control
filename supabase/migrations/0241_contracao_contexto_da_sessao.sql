-- =====================================================================================================================
-- 0241_contracao_contexto_da_sessao.sql — F70B: a CONTRAÇÃO da função antiga da empresa da sessão
-- =====================================================================================================================
-- classe: DESTRUTIVA (drop function — a função antiga sai; não há dado, é só código no banco)
--
-- A F70 (0231) criou a `contexto_da_sessao(uuid)`, que devolve as empresas que a sessão alcança. A F70B (0238) a substituiu
-- pela `contexto_com_marca(uuid)`, com as mesmas cinco colunas e mais as quatro da marca (sigla, cor e as duas derivadas).
-- O app da v1.81.0 chama SÓ a `contexto_com_marca`; a antiga ficou de pé no banco apenas durante o deploy, para o caso de
-- um deploy anterior ainda estar no ar (expandir e contrair — PLAN-F70B, decisão 19). Esta migration é a contração.
--
-- QUANDO (RUNBOOK-BANCO.md, Anexo F70B): SÓ depois do deploy da v1.81.0 e com a janela remedida logo antes do apply —
-- nenhuma chamada à antiga pelo `pg_stat_statements` desde o deploy.
--
-- Sem `if exists` e sem `cascade` (o molde da 0217): se a função não existir, ou se algo depender dela, o apply FALHA
-- inteiro — o estado inesperado aparece, não é engolido.
-- =====================================================================================================================

set lock_timeout = '2s';

drop function public.contexto_da_sessao(uuid);

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   a contexto_da_sessao não existe mais; as funções de public caem 1 e as security definer caem 1; a contexto_com_marca
--   segue de pé, com o mesmo corpo e a mesma ACL de antes; nada mais mudou.
--
-- ROLLBACK (supabase/rollback/F70B-desfaz.sql, o BLOCO 1 — rodado ANTES de reverter o app): recria a função como a 0231
-- a criou (o mesmo corpo, o revoke de public e anon, o grant a authenticated e o comentário).
