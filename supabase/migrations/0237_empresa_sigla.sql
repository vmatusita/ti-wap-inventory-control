-- =====================================================================================================================
-- 0237_empresa_sigla.sql — F70B (08/12/2026): a cara da empresa — a SIGLA da empresa (1 de 4)
-- =====================================================================================================================
-- classe: ADITIVA (uma coluna nova com default literal não-volátil, um CHECK e o drop default; nenhum update, nenhuma linha)
--
-- O chip da marca, o título da aba e a descrição passam a ser da empresa (PLAN-F70B, decisões 1 e 3). Até aqui a sigla
-- era o texto `WAP` de src/lib/identidade/sistema.ts; agora é dado da linha da empresa, ao lado de `cor_acento` e
-- `patrimonio_digitos` (0152).
--   · `sigla text not null`, CHECK de forma: 2 a 6 caracteres, maiúsculas e dígitos, começando por letra (sem acento,
--     sem espaço, sem minúscula). Não é chave de nada: trocar a sigla muda só a tela (o chip, o título, a descrição, os
--     exemplos de patrimônio);
--   · a WAP ganha `WAP` pelo DEFAULT LITERAL do `add column` (o PostgreSQL 11+ guarda o valor no catálogo: sem reescrita,
--     sem `update`), e o default sai NO MESMO ARQUIVO (`drop default`): a próxima empresa tem de dizer a dela (23502).
--     Não é backfill de negócio: nenhuma linha de negócio é tocada, e a pré-condição abaixo garante que a única linha
--     que recebe o valor é a da WAP (medido no "antes": 1 empresa em produção e no ensaio; no CI, só a WAP da 0152).
-- Nenhuma função, policy ou view muda aqui. A função nova do contexto (0238) e a porta (0239) passam a ler a coluna.
-- =====================================================================================================================

-- A pré-condição: com mais de uma empresa, o default literal cairia numa empresa que não é a WAP. Recusa sem aplicar.
do $$
begin
  if (select count(*) from public.empresas) <> 1 then
    raise exception 'F70B (0237): a sigla nasce com o default literal ''WAP'' e só pode ser aplicada com UMA empresa '
      '(a WAP). Há % empresas. Nada foi aplicado.', (select count(*) from public.empresas);
  end if;
end $$;

set lock_timeout = '2s';

alter table public.empresas
  add column sigla text not null default 'WAP'
    constraint empresas_sigla_formato check (sigla ~ '^[A-Z][A-Z0-9]{1,5}$');

alter table public.empresas alter column sigla drop default;

comment on column public.empresas.sigla is
  'F70B (0237): a SIGLA da empresa — o texto do chip da marca, do título da aba ("… · Estoque TI <sigla>") e da descrição. 2 a 6 caracteres, maiúsculas e dígitos, começando por letra (CHECK empresas_sigla_formato). Sem default: toda empresa nova diz a sua. Não é chave de nada (trocar muda só a tela). A WAP: WAP.';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   empresas com 10 colunas (sigla text not null, SEM default) e 11 constraints (+ empresas_sigla_formato);
--   count(*) filter (where sigla = 'WAP') = 1 = count(*); nenhuma função, policy ou view mudou (md5 iguais ao "antes").
--
-- ROLLBACK (supabase/rollback/F70B-desfaz.sql, o ÚLTIMO passo — depois do revert do app e do deploy, e depois de a 0238 e a
-- 0239 terem sido desfeitas, porque as duas leem a coluna):
--   alter table public.empresas drop constraint if exists empresas_sigla_formato;
--   alter table public.empresas drop column if exists sigla;
