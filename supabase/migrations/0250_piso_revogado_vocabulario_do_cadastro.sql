-- =============================================================================
-- 0250_piso_revogado_vocabulario_do_cadastro.sql — F72 (10/12/2026): a revogação do piso de leitura, lote 2 de 5
-- =============================================================================
-- classe: ADITIVA (quatro policies de SELECT perdem o termo redundante por alter policy; nenhuma tupla reescrita, nada derrubado)
--
-- O QUE MUDA. O lote 2 apaga o piso `(select public.papel_atual()) is not null` da leitura do vocabulário do CADASTRO:
-- os catálogos administrados (`tipos_item`, `motivos`, `kits_modelos`) e as unidades (`filiais`, por último), na ordem
-- de lock da 0177. Mesmo nome, mesmo `to authenticated`, o recorte `empresa_id = any (array (select
-- public.empresas_do_membro()))` como termo único. O porquê, a prova e o lock: os da 0249 (PLAN-F72.md §3 e §5).
--
-- POR QUE É INERTE. O recorte verdadeiro implica o piso não nulo para toda sessão (0249; PLAN-F72.md §3): a membership
-- ativa da sessão, com o perfil não arquivado, dá o `papel` NOT NULL a `papel_atual()`; a plataforma dá 'dev'. Nenhuma
-- linha muda para ninguém.
--
-- ⚠ `filiais` é lida pelas funções de conjunto e pelas de escrita por unidade — todas `security definer`, que atravessam a
-- RLS por construção: esta troca não muda o que elas enxergam. O gatilho `kits_modelos_motivo_da_empresa` (0164,
-- INVOKER) lê `motivos` com o filtro da empresa do kit: para quem é membro ativo dela, o recorte devolve as mesmas linhas
-- que o piso + recorte devolvia.
--
-- O que NÃO muda: nenhuma função, nenhuma policy fora das 19 (as de escrita de admin destas tabelas ficam com o piso de
-- CARGO, `e_admin()`, que é a F72B), nenhuma linha. Cada comando é um `alter policy` literal (R-ACC-70).
-- =============================================================================

set lock_timeout = '2s';

-- tipos_item (0114; o recorte desde a 0177)
alter policy "leitura operador" on public.tipos_item
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- motivos (0070; o recorte desde a 0177)
alter policy "leitura operador" on public.motivos
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- kits_modelos (0070; o recorte desde a 0177)
alter policy "leitura operador" on public.kits_modelos
  using (empresa_id = any (array (select public.empresas_do_membro())));

-- filiais (0070; o recorte desde a 0177)
alter policy "leitura operador" on public.filiais
  using (empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   docs/f72-evidencias/instrumentos.sql, bloco (4): as 8 dos lotes 1 e 2 na forma do recorte
--   (`(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))`, `with_check` nulo, SELECT,
--   {authenticated}, PERMISSIVE); as outras 11 das 19 ainda com o piso; o md5 do "resto" (as 43 fora das 19) e o dos
--   corpos de função de public iguais aos de antes; a prova conta a conta REAL do lote com 0 divergência.
--
-- ROLLBACK (supabase/rollback/F72-desfaz.sql — idempotente, de qualquer estado intermediário): cada policy de volta ao
-- texto de antes, por `alter policy` literal, com o piso por extenso (a forma está no rodapé da 0249).
