-- =====================================================================================================================
-- 0242_membros_vinculo_encerrado.sql — F70C: o vínculo ENCERRADO ("Tirar da empresa", decisão 09/12-1 do Johnny)
-- =====================================================================================================================
-- classe: ADITIVA (coluna nova anulável, sem default, e um CHECK que toda linha de hoje já cumpre — nenhum dado muda)
--
-- Tirar alguém da empresa NÃO apaga a linha de `membros`: o nome dela continua no "Quem fez" de tudo o que fez ali (a RLS
-- de `profiles` lê o colega pela membership, em qualquer situação — `perfis_de_colegas`, 0221/0225). A linha fica INATIVA
-- e ganha a data em que o vínculo foi encerrado. A diferença para "desativado" é de TELA e de CAMINHO DE VOLTA:
--   · desativado: aparece na lista de usuários e volta por "Reativar";
--   · encerrado:  some da lista (`contas_da_empresa`, 0245; `listarUsuarios` no app) e só volta por um CONVITE novo, que
--                 reabre a MESMA linha com o cargo e as filiais do convite (`vincular_conta`, 0245). "Reativar" recusa
--                 com a frase que manda convidar de novo (`exigir_gestao_de`, 0243).
-- Para o ACESSO, encerrado é inativo e nada mais: `papel_na_empresa`, os conjuntos e o piso não leem a coluna nova (as
-- funções de conjunto não mudam nesta fase — PLAN-F70C, decisão 1).
--
-- O CHECK `membros_encerrado_inativo` é a regra no banco: um vínculo encerrado nunca está ativo. Quem reabre (o convite)
-- limpa a data na MESMA escrita que reativa. As linhas de hoje têm `encerrado_em` nulo e passam.
--
-- Sem versão por conta: a reconciliação do login (0246, e o app) compara VALOR, não versão (PLAN-F70C, decisão 12).
-- =====================================================================================================================

set lock_timeout = '2s';

alter table public.membros
  add column encerrado_em timestamptz
    constraint membros_encerrado_inativo check (encerrado_em is null or not ativo);

comment on column public.membros.encerrado_em is
  'F70C (0242): quando a pessoa foi TIRADA desta empresa (decisão 09/12-1). Nulo = vínculo vigente (ativo ou desativado). Preenchido = encerrado: a linha FICA (o nome segue no "Quem fez"), inativa (CHECK membros_encerrado_inativo), fora da lista de usuários, e só volta por um convite novo, que reabre esta mesma linha (vincular_conta, 0245). Escrito só por tirar_da_empresa e vincular_conta, dentro da janela estoque.gestao_usuarios.';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   membros com 7 colunas (+ encerrado_em timestamptz, anulável, sem default) e a constraint membros_encerrado_inativo
--   (convalidated); count(*) filter (where encerrado_em is not null) = 0; nenhuma função, policy ou view mudou.
--
-- ROLLBACK (supabase/rollback/F70C-desfaz.sql, o ÚLTIMO passo — depois do revert do app e do deploy, e depois de a 0243 e
-- a 0245 terem sido desfeitas, porque leem a coluna; RECUSA antes, se houver linha encerrada — backup primeiro):
--   alter table public.membros drop constraint if exists membros_encerrado_inativo;
--   alter table public.membros drop column if exists encerrado_em;
