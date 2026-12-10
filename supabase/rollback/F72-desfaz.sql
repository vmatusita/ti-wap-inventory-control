-- =====================================================================================================================
-- F72-desfaz.sql — o ROLLBACK da F72 (a revogação do piso de leitura), migrations 0249–0253.
-- =====================================================================================================================
-- ORDEM DE ROLLBACK: o app NÃO depende da F72 (nenhuma tela, ação ou consulta mudou; a v1.84.0 só acrescenta a entrada do
-- registro de versões). Este arquivo roda sozinho, a qualquer momento, inteiro, pelo `execute_sql` do MCP — o conteúdo
-- EXATO que o CI ensaia em `supabase/tests/f72_rollback.sql`. Se o problema apareceu DEPOIS do deploy da v1.84.0, a ordem é a
-- da ordem de serviço: o revert do PR e o deploy primeiro, depois este arquivo (o app velho lê pelas mesmas policies).
--
-- O que ele faz: devolve o piso `(select public.papel_atual()) is not null` às 19 policies de SELECT, em AND com o recorte,
-- byte a byte o texto de antes da 0249 (o das migrations 0175–0178 da F66). Mesmo nome, mesmo `to authenticated` — o
-- `alter policy … using` só troca a expressão.
--
-- Idempotente: o mesmo `alter policy` em qualquer estado — de antes (as 19 já com o piso: o comando reescreve o mesmo
-- texto), do meio (alguns lotes aplicados) ou de depois. Sem `begin`/`commit`: cada `alter policy` é atômico; o CI aplica em
-- autocommit. Ordem INVERSA dos lotes (0253 → 0249) e, dentro de cada lote, a ordem inversa da migration. O `lock_timeout`
-- de 2 s em volta de cada lote, como no apply: sem o lock, o comando desiste com 55P03 e nada daquele `alter` fica — rode o
-- arquivo de novo (idempotente).
--
-- ⚠ PELO `execute_sql`, O ARQUIVO INTEIRO É UMA TRANSAÇÃO SÓ (revisão adversarial da F72): ela segura o ACCESS EXCLUSIVE de
-- cada tabela já alterada até o fim, e toma as 19 numa ordem que não é a do app. Sob carga, um 55P03 (o lock não veio em 2 s)
-- ou um 40P01 (deadlock com uma transação do app) desfaz a chamada INTEIRA — nada fica pela metade; é só repetir. Se repetir
-- não bastar, rode UM bloco de lote por chamada (do `set lock_timeout` ao `reset lock_timeout`, na ordem do arquivo): cada
-- chamada segura só as tabelas daquele lote, como o apply fez. Nunca suba o `lock_timeout` nem derrube sessão.
--
-- Só catálogo: nenhuma tupla, nenhuma função, nenhum grant. Não toca o ledger (`supabase_migrations.schema_migrations`): as
-- linhas 0249–0253 ficam, e quem confere o banco é a sonda de efeito (o catálogo), não o ledger (ADR-003).
-- Roda ANTES do `F71-desfaz.sql` em todos os roteiros de rollback das fases anteriores (é o primeiro de todos).
-- =====================================================================================================================

-- 0253 — o movimento do acervo (ordem inversa da 0253)
set lock_timeout = '2s';

alter policy "leitura operador" on public.lancamentos_item
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "pendencias_item leitura operador" on public.pendencias_item
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.movimentacoes
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.ativos
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- 0252 — os cadastros do acervo (ordem inversa da 0252)
set lock_timeout = '2s';

alter policy "leitura operador" on public.anotacoes
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.termos_gerados
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.itens
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.colaboradores
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- 0251 — os registros e vínculos (ordem inversa da 0251)
set lock_timeout = '2s';

alter policy "leitura operador" on public.relatorios_gerados
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.operador_filiais
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.membros
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- 0250 — o vocabulário do cadastro (ordem inversa da 0250)
set lock_timeout = '2s';

alter policy "leitura operador" on public.filiais
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.kits_modelos
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.motivos
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.tipos_item
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;

-- 0249 — o vocabulário do import (ordem inversa da 0249)
set lock_timeout = '2s';

alter policy "leitura operador" on public.unidades_apelidos
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.import_termos_estado
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.import_termos_categoria
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

alter policy "leitura operador" on public.import_prefixos_patrimonio
  using ((select public.papel_atual()) is not null
         and empresa_id = any (array (select public.empresas_do_membro())));

reset lock_timeout;
