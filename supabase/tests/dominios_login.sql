-- =============================================================
-- Roteiro de teste dos DOMINIOS DE LOGIN (trigger handle_new_user + a tabela empresa_dominios).
-- Escrito em 22/07/2026, quando `@stefanini.com` e `@latam.stefanini.com` entraram ao lado de
-- `@wap.ind.br` (spec §3). Reescrito na F69 (01/12/2026): os domínios saíram do corpo da função
-- para a tabela `public.empresa_dominios` (0218), o gatilho passou a ler a tabela (0222) e, na
-- contração (0223), a criar SÓ o perfil — o vínculo com a empresa nasce do convite.
--
-- Auto-verificavel:
--   NOTICE  '✓ ...'  quando o resultado bate com o esperado
--   WARNING '✗ ...'  quando NAO bate (o CI falha em ✗)
-- Os casos negativos DEVEM ser recusados — o roteiro captura a excecao e marca ✓
-- (e exige que a excecao seja A DO TRIGGER, nao um erro qualquer de insert).
--
-- Cobre:
--   D0  o corpo VIVO do gatilho (prosrc): sem `ilike`, sem domínio literal, lendo a tabela, search_path vazio;
--   D1  a tabela da empresa legada = os três domínios do seed (a lista que as migrations semeiam, conferida na mesa
--       por src/lib/validators/dominios-sql.test.ts; o retrato TS da WAP saiu do repositório na F71);
--   D2  o CHECK de forma da tabela (minúsculas, começa com @, sem curinga, com teto);
--   D3  o casamento (email_casa_dominio): sufixo EXATO com o @, sem curinga — `_` e `%` são texto;
--   os 11 casos de sempre contra o gatilho (os 3 domínios · caixa alta · nulo · de fora · sufixo parecido sem o @ ·
--   vizinho · no meio · subdomínio), e
--   D4  o domínio aceito só por OUTRA empresa entra pelo gatilho (ele não sabe de qual convite veio; quem confere o
--       domínio DA EMPRESA é o vínculo — identidade_por_empresa.sql I9);
--   D5  a contração: quem entra nasce só com o perfil, sem membership nenhuma.
--
-- Tudo roda numa transacao que termina em ROLLBACK: NADA e gravado. Sem pre-requisito de dado.
-- =============================================================

begin;

do $$
declare
  v_ok      int := 0;   -- F45: quantas asserções passaram
  v_falhas  int := 0;   -- F45: quantas falharam (a linha FIM soma as duas)
  r        record;
  v_id     uuid;
  v_aceitou boolean;
  v_err    text;
  v_nome   text;
  v_qtd    int;
  v_src    text;
  v_cfg    text;
  v_emp_b  uuid;
  v_ids    uuid[] := '{}';
  v_ids_txt text[];
begin
  -- D0 — o corpo vivo, do catálogo (o gêmeo de banco da trava de mesa dominios-sql.test.ts)
  select p.prosrc, coalesce(array_to_string(p.proconfig, ','), '')
    into v_src, v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'handle_new_user';
  -- a LISTA FECHADA de literais (a mesma de dominios-sql.test.ts): a mensagem, as duas chaves do metadado e o vazio — o
  -- domínio não volta nem partido ('%@wap' || '.ind.br') nem como regex (~* '@wap\.ind\.br$'); e nenhum casamento por
  -- padrão (like, ilike, similar to, ~) nem concatenação (||)
  select coalesce(array_agg(distinct replace(m[1], '''''', '''') order by replace(m[1], '''''', '''')), '{}')
    into v_ids_txt
    from regexp_matches(coalesce(v_src, ''), '''((?:[^'']|'''')*)''', 'g') as m;
  if v_src is not null and v_src !~* '\m(i?like|similar\s+to)\M' and strpos(v_src, '~') = 0 and strpos(v_src, '||') = 0
     and v_ids_txt = array['', 'Login restrito aos domínios de e-mail aceitos por uma empresa do sistema.', 'nome', 'sobrenome']
     and v_src ~ 'public\.empresa_dominios' and v_cfg = 'search_path=""' then
    v_ok := v_ok + 1; raise notice '✓ D0 o handle_new_user vivo tem só os literais da lista fechada, não casa por padrão nem concatena, lê empresa_dominios e tem search_path vazio';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D0 o handle_new_user vivo foge da lista fechada de literais, casa por padrão/concatena ou não lê a tabela (literais %, proconfig %)',
      array_length(v_ids_txt, 1), v_cfg;
  end if;

  -- D1 — a lista da WAP é a de hoje, exatamente
  select count(*) into v_qtd from public.empresa_dominios d where d.empresa_id = public.empresa_legada();
  if v_qtd = 3 and (select array_agg(d.dominio order by d.dominio) from public.empresa_dominios d
                     where d.empresa_id = public.empresa_legada())
                   = array['@latam.stefanini.com', '@stefanini.com', '@wap.ind.br'] then
    v_ok := v_ok + 1; raise notice '✓ D1 a empresa legada aceita exatamente os três domínios de hoje';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D1 a lista da empresa legada não é a de hoje (% linhas)', v_qtd;
  end if;

  -- D2 — o CHECK de forma (cada um em subtransação; tem de dar 23514)
  insert into public.empresas (slug, nome, sigla) values ('f69-dominios-b', 'Empresa B dos domínios (F69)', 'EMPB') returning id into v_emp_b;
  for r in select * from (values ('@WAP.IND.BR'), ('wap.ind.br'), ('@wap_ind.br'), ('@%'), ('@a'), ('@.com'), ('@x..com'),
                                 ('@' || repeat('a', 96) || '.com'), (' @x.com'), ('@x.com.')) as t(d)
  loop
    v_err := null;
    begin
      insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, r.d);
    exception when others then v_err := sqlstate;
    end;
    if v_err = '23514' then
      v_ok := v_ok + 1; raise notice '✓ D2 o CHECK recusa o domínio "%"', r.d;
    else
      v_falhas := v_falhas + 1; raise warning '✗ D2 o CHECK aceitou (ou recusou por outro motivo: %) o domínio "%"', coalesce(v_err, 'aceito'), r.d;
    end if;
  end loop;

  -- D3 — o casamento, direto na função (sem curinga, sem caixa, com o @, parte local não vazia e sem @)
  for r in select * from (values
      ('x@wap.ind.br',          '@wap.ind.br',       true,  'o caso simples'),
      ('  ANA@WAP.IND.BR ',     '@wap.ind.br',       true,  'caixa e espaços no e-mail'),
      ('a%b_c@wap.ind.br',      '@wap.ind.br',       true,  '% e _ no endereço são texto'),
      ('x@wapxind.br',          '@wap_ind.br',       false, 'o _ do domínio NÃO é curinga'),
      ('x@qualquer.com',        '@%',                false, 'o % do domínio NÃO é curinga'),
      ('x@qualquer.com',        '%',                 false, 'domínio sem @ não casa nada'),
      ('@wap.ind.br',           '@wap.ind.br',       false, 'parte local vazia'),
      ('a@b@wap.ind.br',        '@wap.ind.br',       false, 'dois @ no endereço'),
      ('x@fake-stefanini.com',  '@stefanini.com',    false, 'sufixo sem o @'),
      ('x@br.stefanini.com',    '@stefanini.com',    false, 'subdomínio não listado'),
      (null,                    '@wap.ind.br',       false, 'e-mail nulo'),
      ('x@wap.ind.br',          null,                false, 'domínio nulo')
    ) as t(email, dominio, esperado, descricao)
  loop
    if coalesce(public.email_casa_dominio(r.email, r.dominio), false) = r.esperado then
      v_ok := v_ok + 1; raise notice '✓ D3 % → % (%)', coalesce(r.email, '<null>'), r.esperado, r.descricao;
    else
      v_falhas := v_falhas + 1; raise warning '✗ D3 email_casa_dominio(%, %) deveria ser % (%)',
        coalesce(r.email, '<null>'), coalesce(r.dominio, '<null>'), r.esperado, r.descricao;
    end if;
  end loop;

  -- os 11 casos de sempre, contra o gatilho (agora pela tabela)
  for r in
    select * from (values
      ('ana@wap.ind.br',             true,  'dominio WAP (o de sempre)'),
      ('ANA.MAIUSCULA@WAP.IND.BR',   true,  'caixa alta — a checagem e case-insensitive'),
      ('bruno@stefanini.com',        true,  'Stefanini (novo em 22/07/2026)'),
      ('carla@latam.stefanini.com',  true,  'Stefanini LATAM (novo em 22/07/2026)'),
      (null,                         false, 'e-mail nulo (cadastro so por telefone)'),
      ('dora@gmail.com',             false, 'dominio de fora'),
      ('eva@fake-stefanini.com',     false, 'sufixo parecido SEM o @ — nao pode passar'),
      ('gil@stefanini.com.br',       false, 'dominio vizinho (.com.br) nao entra'),
      ('ian@latam.stefanini.com.mx', false, 'sufixo alem do dominio nao entra'),
      ('joao@wap.ind.br.exemplo.com',false, 'dominio WAP no meio do endereco nao entra'),
      ('kim@br.stefanini.com',       false, 'subdominio nao listado nao entra'),
      ('lia@empresa-b.test',         false, 'dominio que nenhuma empresa aceita (ainda)')
    ) as t(email, esperado, descricao)
  loop
    v_id := gen_random_uuid();
    v_err := null;
    begin
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at
      ) values (
        '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
        r.email, '', now(), now(), now()
      );
      v_aceitou := true;
    exception when others then
      v_aceitou := false;
      v_err := sqlerrm;
    end;

    if v_aceitou <> r.esperado then
      v_falhas := v_falhas + 1; raise warning '✗ %: esperava %, veio % (%) [erro: %]',
        coalesce(r.email, '<null>'),
        case when r.esperado then 'ACEITO' else 'RECUSADO' end,
        case when v_aceitou then 'ACEITO' else 'RECUSADO' end,
        r.descricao, coalesce(v_err, '-');
    elsif not r.esperado and v_err not like 'Login restrito%' then
      -- Recusou, mas por outro motivo (NOT NULL, unique...): o teste nao provaria
      -- a trava de dominio. Falha de proposito.
      v_falhas := v_falhas + 1; raise warning '✗ %: recusado por erro ALHEIO ao trigger de dominio: %',
        coalesce(r.email, '<null>'), v_err;
    else
      v_ok := v_ok + 1; raise notice '✓ % → % (%)',
        coalesce(r.email, '<null>'),
        case when v_aceitou then 'aceito' else 'recusado' end,
        r.descricao;
    end if;

    -- Quem entrou tem que sair com profile criado pelo trigger (nome = e-mail).
    if v_aceitou then
      v_ids := v_ids || v_id;
      select nome into v_nome from public.profiles where id = v_id;
      if v_nome = r.email then
        v_ok := v_ok + 1; raise notice '  ✓ profile criado para % (nome = e-mail)', r.email;
      else
        v_falhas := v_falhas + 1; raise warning '✗ profile de %: esperava nome = e-mail, veio %',
          r.email, coalesce(v_nome, '<sem profile>');
      end if;
    end if;
  end loop;

  -- Nenhum recusado pode ter deixado profile para tras.
  select count(*) into v_qtd from public.profiles
   where nome in ('dora@gmail.com', 'eva@fake-stefanini.com', 'gil@stefanini.com.br',
                  'ian@latam.stefanini.com.mx', 'joao@wap.ind.br.exemplo.com',
                  'kim@br.stefanini.com', 'lia@empresa-b.test');
  if v_qtd = 0 then
    v_ok := v_ok + 1; raise notice '✓ nenhum e-mail recusado deixou profile no banco';
  else
    v_falhas := v_falhas + 1; raise warning '✗ % profile(s) de e-mail recusado sobraram', v_qtd;
  end if;

  -- D4 — o domínio que só OUTRA empresa aceita entra pelo gatilho ("alguma empresa aceita")
  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp_b, '@empresa-b.test');
  v_id := gen_random_uuid();
  v_err := null;
  begin
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', 'lia@empresa-b.test', '', now(), now(), now());
    v_ids := v_ids || v_id;
  exception when others then v_err := sqlerrm;
  end;
  if v_err is null and exists (select 1 from public.profiles where id = v_id) then
    v_ok := v_ok + 1; raise notice '✓ D4 o domínio que só a empresa B aceita entra pelo gatilho (o vínculo é que confere a empresa)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D4 o domínio de B foi recusado pelo gatilho: %', coalesce(v_err, 'sem perfil');
  end if;

  -- D5 — a contração: nenhuma conta que entrou ganhou membership (nem na legada)
  select count(*) into v_qtd from public.membros m where m.profile_id = any (v_ids);
  if v_qtd = 0 and coalesce(array_length(v_ids, 1), 0) = 5 then
    v_ok := v_ok + 1; raise notice '✓ D5 as 5 contas que entraram nasceram só com o perfil — nenhuma membership';
  else
    v_falhas := v_falhas + 1; raise warning '✗ D5 % membership(s) nasceram com as % contas que entraram (o gatilho ainda vincula)',
      v_qtd, coalesce(array_length(v_ids, 1), 0);
  end if;

  raise notice 'FIM dominios_login: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
