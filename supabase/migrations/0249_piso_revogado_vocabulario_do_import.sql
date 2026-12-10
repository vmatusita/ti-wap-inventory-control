-- =============================================================================
-- 0249_piso_revogado_vocabulario_do_import.sql — F72 (10/12/2026): a revogação do piso de leitura, lote 1 de 5
-- =============================================================================
-- classe: ADITIVA (quatro policies de SELECT perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. Desde a F66 (0175–0178) a leitura do acervo é a conjunção de dois termos: o piso de julho
-- (`(select public.papel_atual()) is not null`, da 0070) e o recorte por empresa
-- (`empresa_id = any (array (select public.empresas_do_membro()))`). A F72 apaga o PISO das 19 policies que ainda o
-- carregam (a lista sai do catálogo dos dois bancos, PLAN-F72.md §1) — mesmo nome, mesmo `to authenticated`, o recorte
-- como termo único. Esta migration é o LOTE 1: o vocabulário do import (as quatro tabelas do De→Para, a ordem da 0177).
--
-- POR QUE É INERTE (PLAN-F72.md §3, a prova caso a caso). Os corpos VIVOS de `papel_atual()` e `empresas_do_membro()`
-- (0225, iguais ao arquivo nos dois bancos, md5 2ae86edc… e ad30c2d1…) filtram pelo MESMO conjunto: a membership da
-- sessão (`membros.profile_id = auth.uid()`) com `membros.ativo` e `profiles.excluido_em is null`, OU `e_plataforma()`.
-- Se a empresa da linha está em `empresas_do_membro()`, ou existe uma membership ativa da sessão com o perfil não
-- arquivado — e então `papel_atual()` devolve o `papel` dela, que é NOT NULL —, ou a sessão é a plataforma — e então
-- `papel_atual()` devolve 'dev'. Logo o recorte verdadeiro implica o piso não nulo, para TODA sessão: apagar o piso não
-- muda nenhuma linha para ninguém. O desativado, o tirado ("Tirar da empresa", 0245: `ativo = false`) e o arquivado
-- continuam lendo ZERO — agora pelo recorte. Sem sessão, os dois dão vazio. `anon` não tem policy (deny-all) e o
-- `service_role` atravessa a RLS (bypassrls): os dois não mudam.
--
-- O LOCK. `alter policy` toma ACCESS EXCLUSIVE na tabela até o fim da transação (PostgreSQL 17, AlterPolicy), e o
-- `apply_migration` é uma transação só: `lock_timeout` de 2 s por `set`/`reset`, sem `begin`/`commit` (o molde da
-- 0175–0178). Sem o lock em três tentativas em 30 minutos, o apply para (decisão 10/12-2 do Johnny). Entre dois lotes o
-- banco fica num repouso válido: umas policies com o piso, outras sem — inerte pela mesma prova.
--
-- O que NÃO muda: nenhuma função (papel_atual, os conjuntos, e_admin, pode_escrever ficam byte a byte), nenhuma policy
-- fora das 19 (as de escrita, as de cargo, `profiles`, `_bkp_relatorios_gerados_f6a`, as 8 de Storage), nenhuma linha.
-- Nada de DDL de policy montado dinamicamente (R-ACC-70): cada comando é um `alter policy` literal.
-- =============================================================================

set lock_timeout = '2s';

-- import_prefixos_patrimonio (0139; o recorte desde a 0177)
alter policy "leitura operador" on public.import_prefixos_patrimonio
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- import_termos_categoria (0139; o recorte desde a 0177)
alter policy "leitura operador" on public.import_termos_categoria
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- import_termos_estado (0139; o recorte desde a 0177)
alter policy "leitura operador" on public.import_termos_estado
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- unidades_apelidos (0139; o recorte desde a 0177)
alter policy "leitura operador" on public.unidades_apelidos
  using (empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72-evidencias/instrumentos.sql, bloco (4): as 4 deste lote com `qual` exatamente
--   `(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))`, `with_check` nulo, SELECT,
--   {authenticated}, PERMISSIVE; as outras 15 das 19 ainda com o piso; o md5 do "resto" (as 43 policies fora das 19)
--   igual ao de antes (6bfbf8ab162e134c4ed65fe1578ee35f em 10/12/2026); o md5 dos corpos de função de public igual
--   (9bf73623657d015e6a6a6181b69a6c25); a prova conta a conta REAL do lote com 0 divergência.
--
-- ROLLBACK (supabase/rollback/F72-desfaz.sql — idempotente, de qualquer estado intermediário): cada policy de volta ao
-- texto de antes, por `alter policy` literal, com o piso por extenso:
--   alter policy "leitura operador" on public.<tabela>
--     using ((select public.papel_atual()) is not null
--            and empresa_id = any (array (select public.empresas_do_membro())));
