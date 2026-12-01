-- =====================================================================================================================
-- 0218_empresa_dominios.sql — F69 (01/12/2026): os domínios de login viram DADO, por empresa (a EXPANSÃO, 1 de 5)
-- =====================================================================================================================
-- classe: ADITIVA (uma função nova, uma tabela nova e as três linhas do seed da WAP nela; nenhuma linha existente muda)
--
-- Até aqui, os domínios aceitos no login eram três `ilike` literais no corpo do gatilho `handle_new_user` (a 0153) e um
-- array em `src/lib/auth/dominios-email.ts`, sem trava entre os dois. Com duas empresas, um `ilike` sem recorte põe o
-- funcionário do cliente A dentro do cliente B na hora do convite. Esta migration:
--
--   · `public.email_casa_dominio(p_email, p_dominio)` — O casamento, uma função só (decisão 2 do PLAN-F69): o domínio
--     começa com `@`; o e-mail, em minúsculas e sem espaço em volta, termina EXATAMENTE com ele (comparação de sufixo
--     de comprimento fixo — sem `like`/`ilike`, então `_` e `%` são texto, nunca curinga); a parte local não é vazia
--     nem tem outro `@`. Quem escolhe o CONJUNTO de domínios é o chamador, sempre explícito: o gatilho pergunta "alguma
--     empresa aceita?" (ele não sabe de qual convite veio); o vínculo, a busca e a troca de e-mail perguntam "ESTA
--     empresa aceita?". Nenhum NULL vira "todas". `immutable`, INVOKER, `search_path` vazio, sem EXECUTE para ninguém
--     (só as funções do dono a chamam).
--   · `public.empresa_dominios (empresa_id, dominio)` — PK composta (um domínio pode estar em mais de uma empresa: o
--     caso `@stefanini.com`, cuja equipe opera para a WAP e pode operar para o próximo cliente); FK para `empresas`;
--     CHECK de forma (minúsculas, começa com `@`, rótulos `[a-z0-9-]` separados por ponto) e teto de 100 caracteres
--     (F66B). RLS ligada e NENHUMA policy (deny-all, como `plataforma_admins`): hoje ninguém a lê pela API — o gatilho e
--     as funções da F69 (todas `security definer`) a leem como dono; a escrita é só migration ou SQL da plataforma. A
--     F70 (a tela de domínios) decide a leitura do administrador junto com a tela — uma policy agora teria de nascer com
--     o piso `e_admin()` em conjunção (a doutrina da F66) e seria mais uma para a F72 apagar, sem leitor nenhum.
--     Sem a `guarda_empresa` (tabela de infraestrutura sem escrita pela API, como `membros`, `operador_filiais` e
--     `sessoes_visualizador` — `k_empresa_id_sem_guarda` de `imutabilidade_tenant.sql`).
--   · O SEED: os três domínios de hoje para a empresa legada (a WAP) — as ÚNICAS linhas escritas pelas migrations da
--     F69, iguais ao `DOMINIOS_OPERADOR` do TS (trava de mesa `src/lib/validators/dominios-sql.test.ts`; no CI,
--     `supabase/tests/dominios_login.sql` D1).
--
-- Nada lê a tabela ainda: o gatilho passa a lê-la na 0222. Até lá, o login segue pelos três `ilike` da 0153.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.email_casa_dominio(p_email text, p_dominio text)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select coalesce(
           p_dominio is not null
       and left(p_dominio, 1) = '@'
       and char_length(p_dominio) > 1
       and char_length(lower(btrim(p_email))) > char_length(p_dominio)
       and right(lower(btrim(p_email)), char_length(p_dominio)) = lower(p_dominio)
       and strpos(left(lower(btrim(p_email)), char_length(lower(btrim(p_email))) - char_length(p_dominio)), '@') = 0,
         false)
$$;

comment on function public.email_casa_dominio(text, text) is
  'F69 (0218): o e-mail casa com o domínio? Sufixo EXATO com o @ (comparação de comprimento fixo, sem like/ilike: _ e % são texto), e-mail em minúsculas e sem espaço em volta, parte local não vazia e sem outro @. Nulo = não casa. A função ÚNICA do casamento: o gatilho handle_new_user (alguma empresa), o vínculo, a busca e a troca de e-mail (esta empresa) — o conjunto é sempre escolhido pelo chamador.';

revoke all on function public.email_casa_dominio(text, text) from public, anon, authenticated, service_role;

create table public.empresa_dominios (
  empresa_id uuid not null references public.empresas (id),
  dominio    text not null,
  created_at timestamptz not null default now(),
  constraint empresa_dominios_pkey primary key (empresa_id, dominio),
  constraint empresa_dominios_forma check (
    dominio ~ '^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
  ),
  constraint empresa_dominios_dominio_tamanho check (char_length(dominio) <= 100)
);

comment on table public.empresa_dominios is
  'F69 (0218): os domínios de e-mail que cada EMPRESA aceita no login e no convite. Um domínio pode estar em mais de uma empresa. Lido pelo gatilho handle_new_user (alguma empresa aceita?) e pelo vínculo/busca/troca de e-mail (esta empresa aceita?), sempre por email_casa_dominio, como dono. RLS ligada, sem policy (deny-all): escrita só por migration ou SQL da plataforma; a leitura pela tela é a F70. INFRA no catálogo.';
comment on column public.empresa_dominios.dominio is
  'O domínio com o @, em minúsculas (ex.: @exemplo.com.br). Casamento por sufixo EXATO (email_casa_dominio).';

alter table public.empresa_dominios enable row level security;

-- o SEED da WAP: os três domínios de hoje (= DOMINIOS_OPERADOR do TS)
insert into public.empresa_dominios (empresa_id, dominio)
values (public.empresa_legada(), '@wap.ind.br'),
       (public.empresa_legada(), '@stefanini.com'),
       (public.empresa_legada(), '@latam.stefanini.com');

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   email_casa_dominio existe, INVOKER, immutable, search_path='', sem EXECUTE para anon/authenticated/service_role;
--   empresa_dominios com RLS ligada, NENHUMA policy, nenhum gatilho, e 3 linhas da legada.
--
-- ROLLBACK (supabase/rollback/F69-desfaz.sql, o bloco 0218 — o ÚLTIMO, depois do 0222/0221/0220/0219, porque o
-- handle_new_user da 0222 e as funções da 0219/0220 leem a tabela e a função):
--   drop table if exists public.empresa_dominios; drop function if exists public.email_casa_dominio(text, text);
