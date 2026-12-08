-- =====================================================================================================================
-- empresa_sigla.sql — F70B (0237): a sigla da empresa (PLAN-F70B decisão 1).
-- =====================================================================================================================
-- `empresas.sigla text not null`, CHECK `empresas_sigla_formato` (`^[A-Z][A-Z0-9]{1,5}$`: 2 a 6, maiúsculas e dígitos,
-- começa por letra), SEM default permanente (a 0237 põe `default 'WAP'` só para a linha que existe e o derruba no mesmo
-- arquivo — a próxima empresa tem de dizer a dela).
-- Prova:
--   S1  a WAP (a empresa legada) tem a sigla `WAP`;
--   S2  a coluna é NOT NULL e não tem default: um INSERT sem sigla dá 23502;
--   S3  o CHECK recusa (23514): vazio, minúscula, acento, espaço, hífen, começar por dígito, 1 caractere, 7 caracteres;
--   S4  o CHECK aceita: 2 letras, 6 caracteres, letras com dígito depois da primeira;
--   S5  o catálogo: a constraint existe com o texto exato, e o comentário da coluna existe.
-- Tudo numa transação desfeita (rollback); cada tentativa numa subtransação. Rótulos literais.
-- =====================================================================================================================

begin;

-- Tenta inserir uma empresa fictícia com a sigla dada (nulo = sem a coluna) e devolve o SQLSTATE ('' = aceitou).
create function pg_temp.f70b_sigla(p_sigla text, p_sem_coluna boolean default false) returns text
language plpgsql
as $fn$
begin
  begin
    if p_sem_coluna then
      insert into public.empresas (slug, nome) values ('f70b-sg-' || left(md5(random()::text), 8), 'Empresa da sigla (F70B)');
    else
      insert into public.empresas (slug, nome, sigla) values ('f70b-sg-' || left(md5(random()::text), 8), 'Empresa da sigla (F70B)', p_sigla);
    end if;
    raise exception using errcode = 'P0001', message = 'f70b-desfaz';
  exception
    when sqlstate 'P0001' then return '';
    when others then return sqlstate;
  end;
end
$fn$;

do $$
declare
  v_ok     int := 0;
  v_falhas int := 0;
  v_t      text;
  v_ruins  text := '';
  v_s      text;
  v_n      int;
begin
  -- ================================================================= S1 a WAP
  select e.sigla into v_t from public.empresas e where e.id = public.empresa_legada();
  if v_t = 'WAP' then
    v_ok := v_ok + 1; raise notice '✓ S1 a empresa legada (a WAP) tem a sigla WAP';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S1 a sigla da empresa legada: % (esperava WAP)', coalesce(v_t, '∅');
  end if;

  -- ================================================================= S2 NOT NULL, sem default
  v_t := pg_temp.f70b_sigla(null, true);
  if v_t = '23502'
     and (select c.column_default is null and c.is_nullable = 'NO'
            from information_schema.columns c
           where c.table_schema = 'public' and c.table_name = 'empresas' and c.column_name = 'sigla') then
    v_ok := v_ok + 1; raise notice '✓ S2 a sigla é obrigatória e não tem default: a empresa nova sem a sigla dá 23502';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S2 inserir empresa sem a sigla: % (esperava 23502, a coluna NOT NULL sem default)', coalesce(nullif(v_t, ''), 'aceitou');
  end if;
  v_t := pg_temp.f70b_sigla(null);
  if v_t = '23502' then
    v_ok := v_ok + 1; raise notice '✓ S2b a sigla nula explícita: 23502';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S2b a sigla nula explícita: % (esperava 23502)', coalesce(nullif(v_t, ''), 'aceitou');
  end if;

  -- ================================================================= S3 o CHECK recusa
  foreach v_s in array array['', 'wap', 'Wap', 'WÃP', 'W P', 'W-P', '1WAP', 'W', 'ABCDEFG', ' WAP', 'WAP '] loop
    v_t := pg_temp.f70b_sigla(v_s);
    if v_t is distinct from '23514' then
      v_ruins := v_ruins || ' [' || v_s || ']=' || coalesce(nullif(v_t, ''), 'aceitou');
    end if;
  end loop;
  if v_ruins = '' then
    v_ok := v_ok + 1; raise notice '✓ S3 o CHECK recusa (23514) vazio, minúscula, acento, espaço, hífen, dígito no começo, 1 e 7 caracteres e espaço nas bordas (11 casos)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S3 o CHECK da sigla deixou passar ou recusou com outro código:%', v_ruins;
  end if;

  -- ================================================================= S4 o CHECK aceita
  v_ruins := '';
  foreach v_s in array array['AB', 'ABCDEF', 'A1', 'ALFA', 'B2B', 'WAP'] loop
    v_t := pg_temp.f70b_sigla(v_s);
    if v_t <> '' then
      v_ruins := v_ruins || ' [' || v_s || ']=' || v_t;
    end if;
  end loop;
  if v_ruins = '' then
    v_ok := v_ok + 1; raise notice '✓ S4 o CHECK aceita 2 e 6 caracteres, dígito depois da primeira letra e a própria WAP (6 casos)';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S4 o CHECK recusou sigla válida:%', v_ruins;
  end if;

  -- ================================================================= S5 o catálogo
  select count(*) into v_n
    from pg_constraint c
   where c.conrelid = 'public.empresas'::regclass and c.conname = 'empresas_sigla_formato' and c.contype = 'c'
     and pg_get_constraintdef(c.oid) = 'CHECK ((sigla ~ ''^[A-Z][A-Z0-9]{1,5}$''::text))';
  if v_n = 1 and col_description('public.empresas'::regclass,
                                 (select a.attnum from pg_attribute a
                                   where a.attrelid = 'public.empresas'::regclass and a.attname = 'sigla')) is not null then
    v_ok := v_ok + 1; raise notice '✓ S5 a constraint empresas_sigla_formato tem o texto exato e a coluna tem comentário';
  else
    v_falhas := v_falhas + 1; raise warning '✗ S5 o catálogo da sigla: % constraint(s) com o texto exato, comentário %', v_n,
      coalesce(col_description('public.empresas'::regclass,
                               (select a.attnum from pg_attribute a
                                 where a.attrelid = 'public.empresas'::regclass and a.attname = 'sigla')), '∅');
  end if;

  raise notice 'FIM empresa_sigla: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
