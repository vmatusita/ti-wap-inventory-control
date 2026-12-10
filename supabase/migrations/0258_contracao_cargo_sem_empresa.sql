-- =============================================================================
-- 0258_contracao_cargo_sem_empresa.sql — F72B (10/12/2026): a CONTRAÇÃO — o cargo sem empresa sai do banco
-- =============================================================================
-- classe: ADITIVA (drop function, sem cascade e sem if exists, de três funções que nada mais chama; nenhuma tabela, policy,
--         view ou linha muda)
--
-- O QUE SAI (decisão 10/12-4 do Johnny, molde da 0193 da F67, que derrubou o `e_dev()`):
--   e_admin()        "o chamador é admin ou dev em ALGUMA empresa" — `coalesce(papel_atual() in ('admin', 'dev'), false)`;
--   pode_escrever()  "o chamador escreve em ALGUMA empresa" — `coalesce(papel_atual() in ('dev', 'admin', 'operador'), false)`;
--   papel_atual()    o cargo MAIS FORTE do chamador entre as memberships ativas, de qualquer empresa ('dev' para a plataforma).
-- Nessa ordem: as duas que chamam antes da chamada. Depois desta migration o banco não tem nenhuma noção de cargo que não
-- seja POR EMPRESA: a família `papel_na_empresa(uuid)` / `e_admin_na(uuid)` / `pode_escrever_na(uuid)` / `e_dev_na(uuid)` e os
-- conjuntos `empresas_do_membro()` / `empresas_de_escrita()` / `empresas_de_admin()` / `unidades_de_escrita()` — que ficam
-- byte a byte, como `e_plataforma()`.
--
-- POR QUE NADA QUEBRA (a prova estática e de catálogo, PLAN-F72B.md §4): depois da 0257 nenhuma policy de `public` ou de
-- `storage` cita as três; nenhum corpo de função de esquema algum as CHAMA fora de comentário (`guarda_acervo`,
-- `membros_guarda_dev` e `profiles_guarda_dev` citam `e_admin()` só em comentário de corpo — 0081, 0230, 0228 — e ficam);
-- nenhuma view, regra, default, CHECK, gatilho, job ou Edge Function; o app (`src/**`) e os scripts não as chamam desde a F67
-- (a última chamada do app, `rpc('papel_atual')` em `lerPapel()`, saiu na v1.73.0). O Postgres NÃO registra dependência de
-- corpo de função: o `drop` nunca avisa quem quebrou, e por isso a prova vem de fora.
--
-- QUANDO. No CI e no ENSAIO, na ordem da cadeia (o ensaio não tem app de produção). Em PRODUÇÃO, a ÚLTIMA coisa da fase:
-- depois do merge, do deploy (`/api/saude` com a versão nova e o commit do merge), da prova ESTÁTICA (nenhuma chamada às três
-- em `src/**`, `scripts/**` e `.github/**` fora de teste, roteiro, rollback e citação histórica) e da janela do
-- `pg_stat_statements` (T0, ≥ 30 min com o app novo no ar, T1: Δ = 0 das três em `authenticated`, `service_role` e `anon`;
-- `dealloc` e `stats_reset` iguais). `drop function` antes disso seria 404 do PostgREST (PGRST202) para quem ainda chamasse
-- `rpc/papel_atual` — e o `pg_stat_statements` de produção guarda 7.761 chamadas dela, como `authenticated`, de 30/07 até a
-- v1.73.0: é o contador histórico do `lerPapel()` de antes da F67, que a janela prova parado.
--
-- SEM `if exists` (uma função que não existe é apply fora de ordem — tem de falhar ALTO) e SEM `cascade` (uma dependência de
-- policy ou view que aparecesse tem de falhar alto, não levar junto: o `drop function` recusa com 2BP01 se alguma policy
-- ainda citar a função). `drop function` toma lock só na função.
-- =============================================================================

set lock_timeout = '2s';

drop function public.e_admin();
drop function public.pode_escrever();
drop function public.papel_atual();

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   `to_regprocedure('public.e_admin()')`, `to_regprocedure('public.pode_escrever()')` e
--   `to_regprocedure('public.papel_atual()')` NULL; as funções de `public` em 143 e as `security definer` em 89 (146 e 92
--   antes); todos os outros corpos de função de `public` byte a byte iguais (o md5 do TSV sem as três); o catálogo de
--   policies igual ao depois da 0257; os advisors com o `authenticated_security_definer_function_executable` 3 a menos e nada
--   novo; as 13 checagens iguais; o smoke e o conferidor. A conta a conta REAL não roda mais depois desta migration (o texto
--   de antes que ela compara chama `e_admin()`): a prova é o catálogo, o smoke, o conferidor e as checagens.
--
-- ROLLBACK (supabase/rollback/F72B-desfaz.sql, o PRIMEIRO de toda a cadeia): recria as três que faltarem com o corpo de
-- antes byte a byte (o `pg_get_functiondef` dos dois bancos = os arquivos 0072 e 0225), os mesmos atributos (`stable`,
-- `security definer`, `search_path`), os grants (`revoke` de public e anon, `grant` a authenticated) e o `comment`; o
-- `notify pgrst`; e o piso de volta às 24, na ordem inversa dos lotes. Nenhum dado se perde: só catálogo.
