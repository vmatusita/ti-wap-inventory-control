-- =====================================================================================================================
-- 0248_versoes_por_empresa.sql — F71: a partir de quando cada empresa vê as versões do sistema (decisão 09/12-5 do Johnny)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova; nenhuma coluna, policy ou linha muda)
--
-- A tela Versões lia o registry inteiro para todo logado. Com mais de uma empresa, a empresa que entra depois não deve ler
-- as notas do que mudou ANTES de ela usar o sistema (o histórico de outra empresa). A regra (PLAN-F71 decisão 1):
--   · a plataforma (o suporte do sistema) vê tudo — o app nem consulta esta função para ela;
--   · a empresa de ORIGEM (a primeira criada: a menor created_at, empate pelo id) vê tudo: a função devolve NULL. Ela usou o
--     sistema antes de ele ter a camada de empresa — a data de criação dela (a 0152, 22/09/2026) é posterior ao go-live de
--     julho, e filtrar pela data crua esconderia dela as versões de julho a setembro;
--   · uma empresa criada depois vê a partir do DIA em que foi criada (fuso de São Paulo), inclusive.
-- versoes_visiveis_desde(p_empresa) devolve só a data (nunca nome, sigla ou id). Guarda ANTES de qualquer leitura:
-- papel_na_empresa(p_empresa) não nulo — membro ATIVO daquela empresa com a conta não arquivada, ou a plataforma numa empresa
-- que existe. O resto (outra empresa, desativado, sem sessão, empresa nula ou inexistente) recebe 42501, nunca a data.
-- A ORIGEM é calculada a cada chamada (não um id fixo nem a empresa_legada(), que a catraca da F69B proíbe chamar): se a
-- origem um dia deixar de existir, a próxima mais antiga passa a ver tudo — aceito no PLAN-F71 (não há caminho que apague
-- empresa). Lê só public.empresas (deny-all para a API; a definer a lê como o dono).
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.versoes_visiveis_desde(p_empresa uuid)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_origem uuid;
  v_criada timestamptz;
begin
  -- a guarda, ANTES de qualquer leitura
  if public.papel_na_empresa(p_empresa) is null then
    raise exception 'Sem acesso às versões desta empresa.' using errcode = '42501';
  end if;
  select e.id into v_origem
    from public.empresas e
   order by e.created_at, e.id
   limit 1;
  if v_origem = p_empresa then
    return null;
  end if;
  select e.created_at into v_criada
    from public.empresas e
   where e.id = p_empresa;
  return (v_criada at time zone 'America/Sao_Paulo')::date;
end $$;

comment on function public.versoes_visiveis_desde(uuid) is
  'F71 (0248): a partir de que dia a empresa informada vê as versões do sistema. NULL para a empresa de origem (a primeira criada: menor created_at, empate pelo id) — ela vê a lista inteira; para as outras, o dia da criação no fuso de São Paulo, inclusive. Só a data: nunca nome, sigla ou id. Guarda: papel_na_empresa(p_empresa) não nulo (membro ativo dela, ou a plataforma), 42501 para o resto. A plataforma vê tudo pelo app, sem chamar esta função.';

revoke all on function public.versoes_visiveis_desde(uuid) from public, anon, authenticated, service_role;
grant execute on function public.versoes_visiveis_desde(uuid) to authenticated;

notify pgrst, 'reload schema';

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo) ----------
--   +1 função em public, security definer, stable, search_path vazio, devolve date, EXECUTE só para authenticated;
--   empresas, filiais, membros e profiles com as MESMAS contagens; nenhuma policy a mais.
--
-- ROLLBACK (supabase/rollback/F71-desfaz.sql; com o app novo no ar, o revert do app e o deploy ANTES — a página Versões
-- chama esta função):
--   drop function if exists public.versoes_visiveis_desde(uuid);
