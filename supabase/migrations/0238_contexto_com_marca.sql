-- =====================================================================================================================
-- 0238_contexto_com_marca.sql — F70B (08/12/2026): a cara da empresa — o contexto da sessão COM a marca, a régua e o
-- termo de cada empresa alcançável (2 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma tabela, policy ou linha muda)
--
-- A função NOVA ao lado da contexto_da_sessao (0231), nunca recriação: `create or replace` não muda o tipo de retorno de
-- `returns table`, e a forma estrita do app velho (`strictObject` de 5 colunas) derrubaria a sessão na janela entre a
-- migration e o deploy (13/11-2, expandir/contrair). O app novo lê só esta; a antiga sai na contração (0241), depois do
-- deploy, num PR próprio.
--   · as MESMAS linhas, na mesma ordem, com a MESMA escolha que a 0231 (as CTEs alcancaveis/validas/escolha copiadas byte
--     a byte): as alcançáveis = empresas_do_membro() com cargo em papel_na_empresa(); a escolhida = p_empresa se estiver
--     entre elas, senão a primeira (created_at, id) — o parâmetro forjado nunca autoriza nada;
--   · mais quatro colunas DA MESMA LINHA de empresas, em TODA linha alcançável (a action e o import precisam da régua da
--     empresa DELES, que pode não ser a escolhida): `sigla` (0237), `cor_acento` (0152, anulável; o app deriva a cor da
--     moldura dela e nunca a põe crua no CSS), `patrimonio_digitos` (0152, a régua do patrimônio — o formato fica no
--     TypeScript, decisão 5 da F56) e `emite_termo`, lido de empresas_com_modelo_de_termo() (0192), NUNCA copiado.
-- security definer porque public.empresas é deny-all (0152): a função lê como dona SÓ as linhas cujo id veio de
-- empresas_do_membro(). Nada de razao_social, cnpj ou config. stable; ACL só authenticated.
-- Custo: o da 0231 + a leitura das quatro colunas na mesma linha e um `= any` sobre um array imutável de 1 elemento. A
-- régua (PLAN-F70B, decisão 2): novo ≤ antigo × 1,25 + 0,5 ms, medido no ensaio como authenticated com claims.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.contexto_com_marca(p_empresa uuid default null)
returns table (
  id uuid,
  slug text,
  nome text,
  papel public.papel_usuario,
  escolhida boolean,
  sigla text,
  cor_acento text,
  patrimonio_digitos smallint,
  emite_termo boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with alcancaveis as (
    select e.id as eid, e.slug as eslug, e.nome as enome, e.created_at as ecriada,
           public.papel_na_empresa(e.id) as epapel
      from public.empresas e
     where e.id = any (array (select public.empresas_do_membro()))
  ), validas as (
    select a.eid, a.eslug, a.enome, a.ecriada, a.epapel
      from alcancaveis a
     where a.epapel is not null
  ), escolha as (
    select coalesce(
             (select v.eid from validas v where v.eid = p_empresa),
             (select v.eid from validas v order by v.ecriada, v.eid limit 1)) as eid
  )
  select v.eid, v.eslug, v.enome, v.epapel, v.eid = (select s.eid from escolha s),
         m.sigla, m.cor_acento, m.patrimonio_digitos,
         v.eid = any (public.empresas_com_modelo_de_termo())
    from validas v
    join public.empresas m on m.id = v.eid
   order by v.ecriada, v.eid
$$;

comment on function public.contexto_com_marca(uuid) is
  'F70B (0238): o contexto da sessão com a marca. As MESMAS linhas, ordem e escolha da contexto_da_sessao (0231) — uma por empresa que a sessão alcança (empresas_do_membro() com cargo em papel_na_empresa), escolhida = p_empresa se alcançável, senão a primeira (created_at, id) — mais, em TODA linha: sigla (0237), cor_acento (anulável; o app deriva a cor da moldura e nunca a usa crua), patrimonio_digitos (a régua do patrimônio, só no TypeScript) e emite_termo (lido de empresas_com_modelo_de_termo(), 0192). Sem empresa alcançável, zero linhas. security definer porque public.empresas é deny-all (0152). stable; executável só por authenticated.';

revoke all on function public.contexto_com_marca(uuid) from public, anon, authenticated, service_role;
grant execute on function public.contexto_com_marca(uuid) to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   a função existe, stable, security definer, search_path vazio, ACL só authenticated (postgres dono); md5(prosrc) = o do
--   CI; o conta a conta: para cada conta viva, com as claims dela numa transação com rollback, contexto_com_marca(null)
--   devolve as mesmas (id, slug, nome, papel, escolhida) que contexto_da_sessao(null) — divergência 0 — e a WAP com
--   (WAP, #eda100, 7, true); o forjado (um uuid que não é empresa e o nulo) cai na WAP; anon e service_role sem EXECUTE.
--
-- ROLLBACK (supabase/rollback/F70B-desfaz.sql, DEPOIS do revert do app e do deploy — o app novo chama esta função; se a
-- contração 0241 já rodou, a contexto_da_sessao é recriada ANTES do revert):
--   drop function if exists public.contexto_com_marca(uuid);
