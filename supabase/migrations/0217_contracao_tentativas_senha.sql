-- =====================================================================================================================
-- 0217_contracao_tentativas_senha.sql — F68B (30/11/2026): a CONTRAÇÃO da porta antiga do visualizador
-- =====================================================================================================================
-- classe: DESTRUTIVA (drop table — a tabela do contador antigo e as linhas dela saem)
--
-- Até a v1.75.0 a entrada por senha de visualização (a Server Action `entrarComSenha`, com o client administrativo)
-- contava as tentativas por IP numa tabela própria, por uma função `security definer` executável só por `service_role`
-- (0025). A F68 (v1.76.0, 19/11) levou a senha para DENTRO do banco (`relatorio_publico_abrir`, com o contador por empresa
-- e por origem da 0210) e o app deixou de chamar o contador antigo — mas as duas peças ficaram de pé para a janela de
-- EXPANDIR E CONTRAIR (decisão 13/11-2 do Johnny): enquanto um deploy antigo pudesse estar no ar (a Skew Protection da
-- Vercel, teto tratado como 12 h), ele ainda as chamaria. Esta migration é a contração.
--
-- QUANDO (RUNBOOK-BANCO.md, Anexo F68B): SÓ depois do deploy da v1.77.0 e com a JANELA remedida em cada banco logo
-- antes do apply — `registrar_tentativa_senha` chamada pelo `service_role` no `pg_stat_statements` ainda no T0 (16 em
-- produção, o mesmo de 19/11; 0 no ensaio desde o restore de 30/11): nenhuma chamada desde o deploy da v1.76.0.
--
-- AS LINHAS: `senha_tentativas` tinha 7 linhas em produção (30/11) — contadores de uma janela de 60 s vencida há semanas,
-- com o IP como chave. Elas NÃO vão para `public.backups_migration`: não têm valor para o sistema (nenhum código as lê
-- desde a F68) e guardar IP sem finalidade contraria a minimização; a disciplina da F63 é para valor VIVO sobrescrito
-- (PLAN-F68B, decisão 12; DECISOES.md). O rollback recria a tabela VAZIA, como a 0025.
--
-- Sem `if exists` e sem `cascade` (o molde da 0193): se uma das duas não existir, ou se algo depender dela, o apply FALHA
-- inteiro — o estado inesperado aparece, não é engolido.
-- =====================================================================================================================

set lock_timeout = '2s';

drop function public.registrar_tentativa_senha(text, integer, integer);

drop table public.senha_tentativas;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   nem registrar_tentativa_senha nem senha_tentativas existem (5c de empresa_no_vocabulario.sql); as funções de public
--   passam de 126 a 125 (definer 75 → 74) e as relações de public de 40 a 39; nada mais mudou (o md5 das policies e das
--   outras funções igual ao de antes); o advisor INFO rls_enabled_no_policy perde senha_tentativas (8 → 7).
--
-- ROLLBACK (supabase/rollback/F68B-desfaz.sql, o PRIMEIRO bloco na ordem inversa 0217 → 0213): recriar as duas como a
-- 0025 as criou (a tabela VAZIA, o comentário, a RLS ligada sem policy, a função com o mesmo corpo, o revoke de public,
-- anon e authenticated e o grant a service_role). As linhas apagadas não voltam (não foram guardadas — decisão 12).
