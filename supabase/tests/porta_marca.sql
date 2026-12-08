-- =====================================================================================================================
-- porta_marca.sql — F70B (0239): a MARCA da empresa do endereço pela porta pública (PLAN-F70B decisão 8).
-- =====================================================================================================================
-- `relatorio_publico_dados(p_sessao, p_slug, 'marca', p_args)`, como `anon`, sem sessão: slug → {slug, nome, sigla,
-- cor_acento} pela lista branca `k_lista -> 'marca'`; slug inexistente (ou nulo) → a MESMA recusa do 'porta'
-- (`{"ok": false, "recusa": "empresa"}`). Nenhuma função `anon` nova; os pedidos 'porta' e 'sessao' sem mudança de forma.
-- Fixture: a WAP (a legada, a marca dela é configuração e pode aparecer) e uma empresa FICTÍCIA "Alfa" com marca própria.
-- Prova:
--   M0  a fixture;
--   M1  a marca da WAP pelo slug dela: sigla WAP e a cor dela, as quatro chaves exatas;
--   M2  a marca da Alfa pelo slug dela: ALFA e #1e3a8a — a marca é a DO ENDEREÇO, nunca a da legada;
--   M3  slug inexistente, vazio e nulo → a recusa 'empresa', sem chave 'marca';
--   M4  a marca ignora a sessão: um token qualquer (inexistente) não muda a resposta, e nenhuma sessão nem tentativa é gravada;
--   M5  o 'porta' continua com a forma de antes (ok + empresa{slug,nome}), sem sigla nem cor;
--   M6  as security definer executáveis por anon continuam as DUAS portas, na assinatura exata de antes;
--   M7  a lista branca: a chave 'marca' de k_lista tem exatamente slug, nome, sigla, cor_acento (lida do corpo vivo).
-- Tudo numa transação desfeita (rollback). Rótulos literais.
-- =====================================================================================================================

begin;

create function pg_temp.f70b_dados(p_sessao text, p_slug text, p_pedido text, p_args jsonb) returns jsonb
language plpgsql as $f$
declare r jsonb;
begin
  execute 'set local role anon';
  r := public.relatorio_publico_dados(p_sessao, p_slug, p_pedido, p_args);
  execute 'reset role';
  return r;
end $f$;

do $$
declare
  v_ok       int := 0;
  v_falhas   int := 0;
  k_alfa     constant uuid := 'f70b0000-0000-4000-8000-0000000000b1';
  v_slug_wap text;
  v_cor_wap  text;
  v_r        jsonb;
  v_t        text;
  v_n        bigint;
  v_sess0    bigint;
  v_tent0    bigint;
  v_arr      text[];
begin
  -- ---------------------------------------------------------------- a fixture (como dono)
  insert into public.empresas (id, slug, nome, sigla, cor_acento, patrimonio_digitos)
  values (k_alfa, 'f70b-porta-alfa', 'Empresa Alfa (F70B)', 'ALFA', '#1e3a8a', 6);
  select e.slug, e.cor_acento into v_slug_wap, v_cor_wap from public.empresas e where e.id = public.empresa_legada();
  select count(*) into v_sess0 from public.sessoes_visualizador;
  select count(*) into v_tent0 from public.porta_tentativas;
  if v_slug_wap is not null and (select count(*) from public.empresas e where e.id = k_alfa) = 1 then
    v_ok := v_ok + 1; raise notice '✓ M0 a fixture: a WAP (a legada) e a Alfa fictícia com sigla, cor e régua próprias';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M0 a fixture não nasceu como o roteiro pressupõe';
  end if;

  -- ================================================================= M1 a marca da WAP
  v_r := pg_temp.f70b_dados(null, v_slug_wap, 'marca', null);
  if v_r -> 'ok' = 'true'::jsonb
     and v_r -> 'marca' ->> 'sigla' = 'WAP'
     and v_r -> 'marca' ->> 'slug' = v_slug_wap
     and (v_r -> 'marca' -> 'cor_acento') = coalesce(to_jsonb(v_cor_wap), 'null'::jsonb)
     and (select array_agg(k order by k) from jsonb_object_keys(v_r -> 'marca') k) = array['cor_acento', 'nome', 'sigla', 'slug']
     and (select array_agg(k order by k) from jsonb_object_keys(v_r) k) = array['marca', 'ok'] then
    v_ok := v_ok + 1; raise notice '✓ M1 a marca da WAP pelo slug dela: sigla WAP, a cor da linha dela, as quatro chaves exatas (slug, nome, sigla, cor_acento)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M1 a marca da WAP pela porta: %', v_r;
  end if;

  -- ================================================================= M2 a marca da Alfa
  v_r := pg_temp.f70b_dados(null, 'f70b-porta-alfa', 'marca', null);
  if v_r -> 'ok' = 'true'::jsonb
     and v_r -> 'marca' ->> 'sigla' = 'ALFA'
     and v_r -> 'marca' ->> 'cor_acento' = '#1e3a8a'
     and v_r -> 'marca' ->> 'nome' = 'Empresa Alfa (F70B)'
     and v_r -> 'marca' ->> 'slug' = 'f70b-porta-alfa' then
    v_ok := v_ok + 1; raise notice '✓ M2 a marca da Alfa pelo slug dela: ALFA e #1e3a8a — a marca é a DO ENDEREÇO';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M2 a marca da Alfa pela porta: %', v_r;
  end if;

  -- ================================================================= M3 slug inexistente, vazio, nulo
  v_n := 0;
  foreach v_t in array array['f70b-porta-nao-existe', '', null] loop
    v_r := pg_temp.f70b_dados(null, v_t, 'marca', null);
    if v_r is distinct from '{"ok": false, "recusa": "empresa"}'::jsonb then
      v_n := v_n + 1;
    end if;
  end loop;
  if v_n = 0 then
    v_ok := v_ok + 1; raise notice '✓ M3 slug inexistente, vazio e nulo: exatamente {"ok": false, "recusa": "empresa"} (a recusa do porta), nenhuma marca';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M3 a marca para slug que não é empresa: % de 3 respostas fora da recusa (a última: %)', v_n, v_r;
  end if;

  -- ================================================================= M4 a marca ignora a sessão e não grava nada
  v_r := pg_temp.f70b_dados('f70b-token-que-nao-existe', 'f70b-porta-alfa', 'marca', '{"x": 1}'::jsonb);
  if v_r -> 'marca' ->> 'sigla' = 'ALFA'
     and (select count(*) from public.sessoes_visualizador) = v_sess0
     and (select count(*) from public.porta_tentativas) = v_tent0 then
    v_ok := v_ok + 1; raise notice '✓ M4 a marca não lê a sessão (um token inexistente não muda a resposta) e não grava sessão nem tentativa';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M4 a marca com token: % (sessões %→%, tentativas %→%)', v_r, v_sess0,
      (select count(*) from public.sessoes_visualizador), v_tent0, (select count(*) from public.porta_tentativas);
  end if;

  -- ================================================================= M5 o 'porta' sem mudança de forma
  v_r := pg_temp.f70b_dados(null, 'f70b-porta-alfa', 'porta', null);
  if (select array_agg(k order by k) from jsonb_object_keys(v_r) k) = array['empresa', 'ok']
     and (select array_agg(k order by k) from jsonb_object_keys(v_r -> 'empresa') k) = array['nome', 'slug'] then
    v_ok := v_ok + 1; raise notice '✓ M5 o pedido porta continua com a forma de antes: ok + empresa{slug, nome}, sem sigla nem cor';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M5 a forma do pedido porta mudou: %', v_r;
  end if;

  -- ================================================================= M6 as definer de anon: as duas portas, a assinatura de antes
  select coalesce(array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '{}') into v_arr
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute');
  if v_arr = array['relatorio_publico_abrir(text,text,text)', 'relatorio_publico_dados(text,text,text,jsonb)'] then
    v_ok := v_ok + 1; raise notice '✓ M6 as security definer executáveis por anon continuam as duas portas, na assinatura de antes (nenhuma função anon nova)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M6 as security definer executáveis por anon: %', v_arr;
  end if;

  -- ================================================================= M7 a lista branca 'marca' no corpo vivo
  select count(*) into v_n
    from pg_proc p
   where p.oid = 'public.relatorio_publico_dados(text,text,text,jsonb)'::regprocedure
     and p.prosrc like '%"marca": {"slug": true, "nome": true, "sigla": true, "cor_acento": true}%';
  if v_n = 1 then
    v_ok := v_ok + 1; raise notice '✓ M7 a lista branca do corpo vivo tem a seção marca com exatamente slug, nome, sigla e cor_acento';
  else
    v_falhas := v_falhas + 1; raise warning '✗ M7 a seção marca de k_lista não está no corpo vivo de relatorio_publico_dados com as quatro chaves';
  end if;

  raise notice 'FIM porta_marca: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
