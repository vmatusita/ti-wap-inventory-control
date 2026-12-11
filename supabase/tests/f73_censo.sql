-- =============================================================
-- Roteiro de teste: o CENSO DA EMPRESA é o catálogo (F73 · Frente B · PLAN-F73 D1/D2)
-- =============================================================
-- `public.censo_da_empresa()` é a FONTE ÚNICA das tabelas que pertencem a uma empresa: o snapshot, a restauração, a
-- remoção e o hash por empresa percorrem essa lista, e só ela. O espelho TS (`src/lib/empresa/censo.ts`) é amarrado a ela
-- por `src/lib/empresa/censo.test.ts`; este roteiro amarra a função ao CATÁLOGO do banco em que roda (o do CI, e — a
-- mesma consulta, no ensaio e em produção depois do apply — os dois bancos vivos).
--
-- O QUE ESTE ROTEIRO PROVA:
--   C1  toda tabela de `public` com a coluna `empresa_id` está no censo, e a raiz `empresas` também
--   C2  nada no censo que não seja tabela de `public` com `empresa_id` (ou a raiz)
--   C3  a ordem é 1..N, sem buraco e sem repetição
--   C4  a ordem respeita TODA FK entre duas tabelas do censo (o pai antes do filho; a auto-FK não conta)
--   C5  só `sessoes_visualizador` fica fora do snapshot (sessão efêmera da porta) — e a remoção a apaga mesmo assim
--   C6  cada função que PERCORRE o censo cita cada tabela dele (`public.<tabela>`) — nenhuma esquece uma
--   C7  em tempo de execução, uma tabela nova com `empresa_id` fora do censo faz `conferir_censo()` RECUSAR (F73_CENSO),
--       e com ela o snapshot e o hash — a divergência para a operação antes de ela gravar meia empresa
--   C8  o hash por empresa é determinístico (duas leituras iguais), muda quando UMA linha muda (só a tabela dela) e
--       volta quando a linha volta; a impressão do esquema é estável
--
-- ESCREVE (uma tabela fantasma, uma empresa fictícia e uma filial fictícia), tudo dentro de `begin; … rollback;`.
-- DADOS 100% FICTÍCIOS (regra 2 do CLAUDE.md).
-- =============================================================

begin;

do $$
declare
  v_ok      int := 0;
  v_falhas  int := 0;
  v_cnt     bigint;
  v_univ    bigint;
  v_lista   text;
  v_emp     uuid;
  v_h1      jsonb;
  v_h2      jsonb;
  v_h3      jsonb;
  v_imp1    text;
  v_imp2    text;
  v_recusou boolean;
  v_msg     text;
begin
  -- ---------------------------------------------------------------------
  -- C1 / C2 — o censo = o catálogo, nos dois sentidos
  -- ---------------------------------------------------------------------
  select count(*), string_agg(c.relname::text, ', ' order by c.relname)
    into v_cnt, v_lista
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'empresa_id' and not a.attisdropped)
     and not exists (select 1 from public.censo_da_empresa() k where k.tabela = c.relname::text);
  select count(*) into v_univ from public.censo_da_empresa();
  if pg_temp.assert_zero_de('C1 toda tabela de public com empresa_id está no censo', v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C1 fora do censo: %', v_lista;
  end if;
  if not exists (select 1 from public.censo_da_empresa() k where k.tabela = 'empresas') then
    v_falhas := v_falhas + 1;
    raise warning '✗ C1b a raiz empresas não está no censo';
  else
    v_ok := v_ok + 1;
    raise notice '✓ C1b a raiz empresas está no censo';
  end if;

  select count(*), string_agg(k.tabela, ', ')
    into v_cnt, v_lista
    from public.censo_da_empresa() k
   where k.tabela <> 'empresas'
     and not exists (
       select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname::text = k.tabela and c.relkind in ('r', 'p')
          and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'empresa_id' and not a.attisdropped));
  if pg_temp.assert_zero_de('C2 nada no censo que não seja tabela de public com empresa_id', v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C2 no censo sem ser tabela com empresa_id: %', v_lista;
  end if;

  -- ---------------------------------------------------------------------
  -- C3 — a ordem 1..N
  -- ---------------------------------------------------------------------
  select count(*) into v_cnt
    from (select k.ordem, row_number() over (order by k.ordem) as rn from public.censo_da_empresa() k) x
   where x.ordem <> x.rn;
  if pg_temp.assert_zero_de('C3 a ordem do censo é 1..N sem buraco', v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------------
  -- C4 — o pai antes do filho, em toda FK entre duas tabelas do censo
  -- ---------------------------------------------------------------------
  select count(*), string_agg(f.conname::text, ', ')
    into v_cnt, v_lista
    from pg_constraint f
    join public.censo_da_empresa() filho on filho.tabela = f.conrelid::regclass::text
    join public.censo_da_empresa() pai   on pai.tabela   = f.confrelid::regclass::text
   where f.contype = 'f' and f.conrelid <> f.confrelid and pai.ordem >= filho.ordem;
  select count(*) into v_univ
    from pg_constraint f
    join public.censo_da_empresa() filho on filho.tabela = f.conrelid::regclass::text
    join public.censo_da_empresa() pai   on pai.tabela   = f.confrelid::regclass::text
   where f.contype = 'f' and f.conrelid <> f.confrelid;
  if pg_temp.assert_zero_de('C4 toda FK entre tabelas do censo aponta para trás na ordem', v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C4 FKs fora de ordem: %', v_lista;
  end if;

  -- ---------------------------------------------------------------------
  -- C5 — só a sessão da porta fica fora do snapshot
  -- ---------------------------------------------------------------------
  select string_agg(k.tabela, ',' order by k.tabela) into v_lista from public.censo_da_empresa() k where not k.no_snapshot;
  if v_lista = 'sessoes_visualizador' then
    v_ok := v_ok + 1;
    raise notice '✓ C5 só sessoes_visualizador fica fora do snapshot';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C5 fora do snapshot esperava só sessoes_visualizador, veio %', coalesce(v_lista, '(nada)');
  end if;

  -- ---------------------------------------------------------------------
  -- C6 — quem percorre o censo cita cada tabela dele
  -- ---------------------------------------------------------------------
  -- hash_da_empresa e snapshot_da_empresa leem as do snapshot; apagar_linhas_da_empresa apaga todas menos a raiz (a
  -- linha de empresas é da remoção); restaurar_empresa insere as do snapshot.
  select count(*), string_agg(p.proname || '→' || k.tabela, ', ')
    into v_cnt, v_lista
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
    cross join public.censo_da_empresa() k
   where (   (p.proname in ('hash_da_empresa', 'snapshot_da_empresa', 'restaurar_empresa') and k.no_snapshot)
          or (p.proname = 'apagar_linhas_da_empresa' and k.tabela <> 'empresas'))
     and p.prosrc !~ ('\mpublic\.' || k.tabela || '\M');
  select count(*) into v_univ
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
    cross join public.censo_da_empresa() k
   where (p.proname in ('hash_da_empresa', 'snapshot_da_empresa', 'restaurar_empresa') and k.no_snapshot)
      or (p.proname = 'apagar_linhas_da_empresa' and k.tabela <> 'empresas');
  if v_univ < 4 * 20 then
    v_falhas := v_falhas + 1;
    raise warning '✗ C6 as quatro funções que percorrem o censo não existem todas (universo %)', v_univ;
  elsif pg_temp.assert_zero_de('C6 cada função que percorre o censo cita cada tabela dele', v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C6 esquecidas: %', v_lista;
  end if;

  -- ---------------------------------------------------------------------
  -- C8 — o hash: determinístico, sensível a uma linha, e a impressão do esquema estável
  -- ---------------------------------------------------------------------
  insert into public.empresas (slug, nome, sigla) values ('f73-censo-alfa', 'Empresa Alfa fictícia da F73', 'ALFC')
  returning id into v_emp;
  insert into public.filiais (nome, slug, empresa_id) values ('Filial Alfa F73', 'f73-censo-alfa', v_emp);
  v_h1 := public.hash_da_empresa(v_emp);
  v_h2 := public.hash_da_empresa(v_emp);
  if v_h1 = v_h2 and v_h1->>'hash_empresa' ~ '^[0-9a-f]{32}$' then
    v_ok := v_ok + 1;
    raise notice '✓ C8a duas leituras do hash da empresa são iguais';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C8a o hash da empresa não é determinístico (% × %)', v_h1->>'hash_empresa', v_h2->>'hash_empresa';
  end if;
  update public.filiais set cidade = 'Cidade Fictícia F73' where empresa_id = v_emp;
  v_h3 := public.hash_da_empresa(v_emp);
  if v_h3->>'hash_empresa' <> v_h1->>'hash_empresa'
     and v_h3->'tabelas'->'filiais'->>'hash' <> v_h1->'tabelas'->'filiais'->>'hash'
     and v_h3->'tabelas'->'empresas'->>'hash' = v_h1->'tabelas'->'empresas'->>'hash' then
    v_ok := v_ok + 1;
    raise notice '✓ C8b mudar UMA linha muda o hash da tabela dela e o da empresa, e só';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C8b o hash não reagiu à linha mudada como devia';
  end if;
  update public.filiais set cidade = '' where empresa_id = v_emp;
  v_h3 := public.hash_da_empresa(v_emp);
  if v_h3 = v_h1 then
    v_ok := v_ok + 1;
    raise notice '✓ C8c a linha de volta devolve o hash de antes';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C8c a linha voltou e o hash não';
  end if;
  v_imp1 := public.impressao_do_esquema_da_empresa();
  v_imp2 := public.impressao_do_esquema_da_empresa();
  if v_imp1 = v_imp2 and v_imp1 ~ '^[0-9a-f]{32}$' then
    v_ok := v_ok + 1;
    raise notice '✓ C8d a impressão do esquema é estável';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C8d a impressão do esquema não é estável (% × %)', v_imp1, v_imp2;
  end if;

  -- ---------------------------------------------------------------------
  -- C7 — a tabela fantasma: em tempo de execução, o censo divergente RECUSA
  -- ---------------------------------------------------------------------
  create table public.f73_tabela_fantasma (id int primary key, empresa_id uuid not null);
  v_recusou := false;
  begin
    perform public.conferir_censo();
  exception when others then
    v_recusou := sqlerrm like 'F73_CENSO%';
    v_msg := sqlerrm;
  end;
  if v_recusou then
    v_ok := v_ok + 1;
    raise notice '✓ C7a conferir_censo() recusa a tabela com empresa_id fora do censo';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C7a conferir_censo() não recusou a tabela fantasma (%)', coalesce(v_msg, 'passou');
  end if;
  v_recusou := false;
  v_msg := null;
  begin
    perform public.snapshot_da_empresa(v_emp);
  exception when others then
    v_recusou := sqlerrm like 'F73_CENSO%';
    v_msg := sqlerrm;
  end;
  if v_recusou then
    v_ok := v_ok + 1;
    raise notice '✓ C7b o snapshot recusa com o censo divergente';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C7b o snapshot não recusou com o censo divergente (%)', coalesce(v_msg, 'passou');
  end if;
  v_recusou := false;
  v_msg := null;
  begin
    perform public.hash_da_empresa(v_emp);
  exception when others then
    v_recusou := sqlerrm like 'F73_CENSO%';
    v_msg := sqlerrm;
  end;
  if v_recusou then
    v_ok := v_ok + 1;
    raise notice '✓ C7c o hash recusa com o censo divergente';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ C7c o hash não recusou com o censo divergente (%)', coalesce(v_msg, 'passou');
  end if;
  drop table public.f73_tabela_fantasma;
  begin
    perform public.conferir_censo();
    v_ok := v_ok + 1;
    raise notice '✓ C7d sem a fantasma, conferir_censo() passa';
  exception when others then
    v_falhas := v_falhas + 1;
    raise warning '✗ C7d sem a fantasma, conferir_censo() ainda recusa: %', sqlerrm;
  end;

  raise notice 'FIM f73_censo: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
