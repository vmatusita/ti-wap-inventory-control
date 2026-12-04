-- =====================================================================================================================
-- 0224_plataforma_sem_membership.sql — F69B (04/12/2026): a plataforma decide-se SEM membership (EXPANSÃO, 1 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (recriação de uma função por `create or replace`; nenhuma linha muda)
--
-- `e_plataforma()` (a 0154) exigia três coisas: a linha em `plataforma_admins`, o perfil vivo E a membership ATIVA na
-- empresa legada. A F69B tira as duas contas da plataforma de `membros` (a contração, `0230`), e sem a membership a função
-- devolveria false — derrubando as 7 funções que a citam (papel_na_empresa, apagar_usuario, encerrar_sessoes_usuario,
-- registrar_limpeza_termos_sem_linha, vincular_conta, conta_por_email, conferir_troca_de_email).
--
-- Agora (decisão 1 do PLAN-F69B): plataforma = linha em `plataforma_admins` + perfil NÃO arquivado. Sem `membros`, sem
-- `empresa_legada()`. Como a plataforma "sai": só por migration ou pelo SQL do painel — arquivar o perfil (`excluido_em`)
-- tira o acesso e mantém o nome legível no histórico (a linha em plataforma_admins fica); o ban do Auth impede o login e
-- não muda esta resposta. O caso "desativado" (`m.ativo`) deixa de existir para a plataforma.
--
-- Com as memberships dev ainda no lugar (o estado de expansão), a resposta é a MESMA para toda conta: as 2 contas de
-- plataforma têm membership dev ativa na legada (true antes e depois) e nenhuma outra conta está em plataforma_admins.
-- A linha `     where pa.profile_id = (select auth.uid())` fica byte a byte (a âncora da mutação
-- f62-e-plataforma-responde-por-qualquer-um).
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace function public.e_plataforma()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.plataforma_admins pa
      join public.profiles p on p.id = pa.profile_id
     where pa.profile_id = (select auth.uid())
       and p.excluido_em is null
  )
$$;

comment on function public.e_plataforma() is
  'F69B (0224, era F62/0154): o chamador opera a PLATAFORMA? Sem parâmetro — responde só sobre o próprio chamador. true só com linha em plataforma_admins e perfil não arquivado; SEM membership (a plataforma não é membro de empresa nenhuma desde a contração 0230) e sem a empresa legada. Nunca NULL. A plataforma é dev em toda empresa (papel_na_empresa) e lê e escreve em toda empresa (o ramo nos conjuntos e no piso, 0225).';

revoke all on function public.e_plataforma() from public, anon, service_role;
grant execute on function public.e_plataforma() to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   md5(prosrc) de e_plataforma = o do arquivo (docs/f69b-evidencias/md5-esperado.txt); as outras funções e as 62 policies
--   byte a byte; a visão conta a conta (instrumentos.sql (7)) igual à de antes — as 2 contas da plataforma seguem plat=true.
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0224 — o último a rodar dela): o corpo e o comentário da
-- 0154 de volta (`create or replace`; a ACL é preservada). Ele só roda depois da PARTE 1 (F69B-1-desfaz-contracao.sql),
-- que devolve as memberships: o corpo da 0154 exige a membership, e a parte 2 recusa se a plataforma estiver sem ela.
-- A ORDEM inteira: PLAN-F69B.md §8.
