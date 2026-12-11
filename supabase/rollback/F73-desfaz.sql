-- =============================================================================
-- F73-desfaz.sql — o rollback da F73 (11/12/2026): a rede do piloto sai, o resumo de integridade volta ao do SISTEMA
-- =============================================================================
-- O QUE DESFAZ: as migrations 0259–0265.
--   1. (0265) `checagens_integridade_resumo()` volta ao corpo, ao comentário e ao EXECUTE da 0229 (o resumo do sistema para
--      qualquer membro ativo) — BYTE A BYTE o texto da 0229 (`rollback-f73.test.ts` confere) —, e saem
--      `quantas_empresas()`, `idade_dos_snapshots()` e `checagens_integridade_por_empresa()`.
--   2. (0264) saem `expurgar_retidos`, `previa_do_expurgo` e `alvos_do_expurgo`.
--   3. (0263) saem `remover_empresa`, `restaurar_empresa` e `apagar_linhas_da_empresa`.
--   4. (0262) saem `empresas_da_plataforma` e `nascer_empresa`.
--   5. (0261) saem as sete do snapshot e do hash.
--   6. (0259) as linhas de `snapshots_empresa` e de `eventos_plataforma` vão para `public.backups_migration` (migration
--      '0259_censo_da_empresa.sql', tabela 'public.<nome>', coluna 'linha', uma linha por registro, a linha inteira em
--      `valor_anterior` — a forma dos CHECKs da 0159) e as duas tabelas saem; depois saem
--      `impressao_do_esquema_da_empresa`, `conferir_censo` e `censo_da_empresa`.
--   7. `notify pgrst, 'reload schema'`.
--
-- O QUE NÃO DESFAZ (e por quê):
--   · o bucket `snapshots` (0260) e os OBJETOS dele: objeto não se apaga por SQL (`storage.protect_objects_delete`), e um
--     snapshot gravado é o desfazer de alguém. Vazio, o painel do Storage remove o bucket; com objeto, ele fica — e sem a
--     0261, ninguém além do service role o alcança (o bucket não tem policy). Documentado no RUNBOOK-BANCO, Anexo F73.
--   · uma empresa NASCIDA pela ferramenta: ela é dado, não catálogo — sai pela remoção (0263) ANTES deste arquivo, se for o
--     caso. Este arquivo não apaga linha de negócio nenhuma.
--   · o que o expurgo já expurgou: expurgar é não reter (não há cópia — a divergência registrada em DECISOES.md, F73).
--
-- IDEMPOTENTE, de QUALQUER estado da fase (nada aplicado, uma parte, tudo): `drop … if exists`, a cópia para
-- backups_migration só quando a tabela existe (e sem duplicar: a chave é o id), o resumo com `create or replace` sobre o texto
-- da 0229. Nenhum `cascade`. Nenhuma DDL dinâmica.
--
-- A ORDEM DE ROLLBACK: este é o PRIMEIRO rollback de toda cadeia, IMEDIATAMENTE antes de cada `F72B-desfaz.sql`. Os roteiros
-- que reconstroem a cadeia inteira (f68b, f69, f70) reaplicam 0259–0265 logo depois da 0258 (`rollback-f73.test.ts`; o ensaio é
-- `tests/f73_rollback.sql`).
--
-- EM PRODUÇÃO: com o app de 1.86.0 no ar, ele chama as funções da F73 (o painel da Zona destrutiva, a rota agendada, o
-- canário): a ordem é revert do PR e deploy primeiro, depois este arquivo. A rota agendada, sem as funções, responde erro e
-- não grava nada (o `CRON_SECRET` pode ficar). Com o app de 1.85.0, nada chama a F73: a ordem não importa.
--
-- ⚠ PELO execute_sql O ARQUIVO INTEIRO É UMA TRANSAÇÃO SÓ: um 55P03 (lock não pego em 2 s) desfaz a chamada inteira — nada
-- fica pela metade. Repita (máximo 3 vezes em 30 min) ou rode um bloco por chamada, na ordem do arquivo.
-- =============================================================================

set lock_timeout = '2s';

-- 1. (0265) o resumo de integridade de volta ao da 0229, e as três de leitura da rede
create or replace function public.checagens_integridade_resumo()
returns table(chave text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then
    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';
  end if;

  return query
  select n.chave, n.total from public.checagens_integridade_nucleo() n;
end;
$$;

comment on function public.checagens_integridade_resumo() is
  'F69B (0229, era F55/0138): as contagens das treze checagens de integridade — (chave, total), sem a coluna amostra — para a PLATAFORMA ou qualquer membro ATIVO de alguma empresa (sem a empresa legada). É o que o smoke agendado do .github/workflows/saude.yml lê uma vez por dia com uma conta de cargo consulta. Não devolve linha de dado nenhuma: a amostra fica só na função da /dev. Nota F73: é o resumo do SISTEMA — com duas empresas, ele junta as duas.';
revoke all on function public.checagens_integridade_resumo() from public, anon, authenticated, service_role;
grant execute on function public.checagens_integridade_resumo() to authenticated;

drop function if exists public.quantas_empresas();
drop function if exists public.idade_dos_snapshots();
drop function if exists public.checagens_integridade_por_empresa();

-- 2. (0264) o expurgo
drop function if exists public.expurgar_retidos(uuid, text, timestamptz, text, text);
drop function if exists public.previa_do_expurgo(uuid, text, timestamptz, text);
drop function if exists public.alvos_do_expurgo(uuid, text, timestamptz, text);

-- 3. (0263) a restauração e a remoção
drop function if exists public.remover_empresa(uuid, uuid, text);
drop function if exists public.restaurar_empresa(uuid, jsonb, jsonb, uuid);
drop function if exists public.apagar_linhas_da_empresa(uuid);

-- 4. (0262) o nascimento
drop function if exists public.empresas_da_plataforma();
drop function if exists public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text);

-- 5. (0261) o snapshot e o hash
drop function if exists public.registrar_poda_de_snapshots(uuid, uuid[]);
drop function if exists public.snapshots_para_podar(uuid, integer);
drop function if exists public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid);
drop function if exists public.pedir_snapshot(uuid, text);
drop function if exists public.empresas_para_snapshot();
drop function if exists public.snapshot_da_empresa(uuid);
drop function if exists public.hash_da_empresa(uuid);

-- 6. (0259) os dois registros — as linhas para backups_migration antes de as tabelas saírem — e o censo
do $f73_desfaz$
begin
  if to_regclass('public.snapshots_empresa') is not null then
    insert into public.backups_migration (migration, tabela, chave, coluna, valor_anterior)
    select '0259_censo_da_empresa.sql', 'public.snapshots_empresa', s.id::text, 'linha', to_jsonb(s)
      from public.snapshots_empresa s
     where not exists (select 1 from public.backups_migration b
                        where b.migration = '0259_censo_da_empresa.sql' and b.tabela = 'public.snapshots_empresa' and b.chave = s.id::text);
  end if;
  if to_regclass('public.eventos_plataforma') is not null then
    insert into public.backups_migration (migration, tabela, chave, coluna, valor_anterior)
    select '0259_censo_da_empresa.sql', 'public.eventos_plataforma', e.id::text, 'linha', to_jsonb(e)
      from public.eventos_plataforma e
     where not exists (select 1 from public.backups_migration b
                        where b.migration = '0259_censo_da_empresa.sql' and b.tabela = 'public.eventos_plataforma' and b.chave = e.id::text);
  end if;
end
$f73_desfaz$;

drop table if exists public.snapshots_empresa;
drop table if exists public.eventos_plataforma;
drop function if exists public.impressao_do_esquema_da_empresa();
drop function if exists public.conferir_censo();
drop function if exists public.censo_da_empresa();

reset lock_timeout;

-- 7. o PostgREST volta a enxergar o catálogo de antes
notify pgrst, 'reload schema';
