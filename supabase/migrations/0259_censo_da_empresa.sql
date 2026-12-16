-- =====================================================================================================================
-- 0259_censo_da_empresa.sql — F73 (11/12/2026): a FONTE ÚNICA das tabelas de uma empresa, e os dois registros da rede
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas e duas tabelas novas, vazias; nenhuma linha existente muda)
--
-- A F73 (a rede do piloto, docs/PLAN-F73.md) guarda, restaura, expurga e apaga UMA empresa inteira. As quatro peças —
-- o snapshot, a restauração, a remoção e o hash por empresa — percorrem a MESMA lista de tabelas, e é esta migration que
-- a declara, num lugar só (PLAN-F73 D1):
--
--   · `public.censo_da_empresa()` — `(ordem, tabela, no_snapshot)`: a raiz `empresas` e as 24 tabelas de `public` com
--     `empresa_id`, na ordem de INSERÇÃO (o pai antes do filho, derivada das 66 FKs do catálogo dos dois bancos —
--     docs/f73-evidencias/A-censo/); a remoção é a ordem inversa. Só `sessoes_visualizador` fica fora do snapshot (a
--     sessão efêmera da porta); a remoção e a restauração a apagam mesmo assim. O espelho TS é
--     `src/lib/empresa/censo.ts` (`censo.test.ts` exige os dois iguais e iguais ao `database.ts`); o catálogo do CI é
--     conferido por `supabase/tests/f73_censo.sql`, nos dois sentidos. `immutable`, INVOKER, sem EXECUTE para ninguém.
--   · `public.conferir_censo()` — em TEMPO DE EXECUÇÃO, recusa (`F73_CENSO`, 55000) quando o catálogo do banco vivo
--     tem uma tabela com `empresa_id` fora do censo (ou o censo cita uma que não existe). O snapshot, o hash, a
--     restauração e a remoção a chamam ANTES de ler ou escrever: uma tabela nova esquecida para a operação antes de ela
--     gravar meia empresa. Sem EXECUTE para ninguém (só as definers da fase, como o dono).
--   · `public.impressao_do_esquema_da_empresa()` — o md5 das colunas (nome, tipo, nulidade) das tabelas do snapshot, na
--     ordem do censo: a "versão do esquema" que a restauração compara (dura) com a do manifesto (PLAN-F73 D3).
--   · `public.eventos_plataforma` — a TRILHA da plataforma (PLAN-F73 D10): os eventos cuja empresa deixa de existir ou
--     que são do sistema (empresa removida, restaurada, snapshot gerado, podado, expurgo de categoria do sistema). Sem
--     `empresa_id` (é do sistema; `empresa_ref` sem FK sobrevive à remoção), RLS ligada e NENHUMA policy, nenhum grant:
--     só as funções da fase a escrevem, na MESMA transação do que registram. `detalhe` leva contagens e ids, nunca
--     conteúdo.
--   · `public.snapshots_empresa` — o REGISTRO dos snapshots (PLAN-F73 D5): um por arquivo gravado no bucket `snapshots`
--     (motivo, caminho, hash da empresa, impressão do esquema, contagens, bytes, `.docx`). Serve à idade do snapshot
--     (o alarme), à remoção (o snapshot imediatamente antes) e à poda dos semanais. Deny-all como a de cima.
--
-- As duas tabelas não têm `empresa_id` DE PROPÓSITO: o registro de uma empresa removida continua valendo (é quando ele
-- importa), e uma coluna `empresa_id` com FK impediria a remoção; sem FK, a coluna entraria no censo e no isolamento
-- das 20. `empresa_ref` é só a referência.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.censo_da_empresa()
returns table (ordem int, tabela text, no_snapshot boolean)
language sql
immutable
security invoker
set search_path = ''
as $$
  select k.ordem, k.tabela, k.no_snapshot
    from (values
      ( 1, 'empresas',                   true),
      ( 2, 'empresa_dominios',           true),
      ( 3, 'filiais',                    true),
      ( 4, 'motivos',                    true),
      ( 5, 'tipos_item',                 true),
      ( 6, 'import_prefixos_patrimonio', true),
      ( 7, 'import_termos_categoria',    true),
      ( 8, 'import_termos_estado',       true),
      ( 9, 'membros',                    true),
      (10, 'senhas_acesso',              true),
      (11, 'sessoes_visualizador',       false),
      (12, 'eventos_admin',              true),
      (13, 'kits_modelos',               true),
      (14, 'colaboradores',              true),
      (15, 'itens',                      true),
      (16, 'unidades_apelidos',          true),
      (17, 'operador_filiais',           true),
      (18, 'import_logs',                true),
      (19, 'relatorios_gerados',         true),
      (20, 'ativos',                     true),
      (21, 'movimentacoes',              true),
      (22, 'anotacoes',                  true),
      (23, 'pendencias_item',            true),
      (24, 'lancamentos_item',           true),
      (25, 'termos_gerados',             true)
    ) as k (ordem, tabela, no_snapshot)
   order by k.ordem
$$;

comment on function public.censo_da_empresa() is
  'F73 (0259): a FONTE ÚNICA das tabelas de uma empresa — a raiz empresas e toda tabela de public com empresa_id, na ordem de INSERÇÃO (o pai antes do filho; a remoção é a inversa). no_snapshot = false só para sessoes_visualizador (efêmera; a remoção e a restauração a apagam mesmo assim). Espelho TS: src/lib/empresa/censo.ts (censo.test.ts). Catálogo: supabase/tests/f73_censo.sql. Tabela nova com empresa_id entra aqui por migration nova, senão conferir_censo() recusa o snapshot, a restauração e a remoção.';
revoke all on function public.censo_da_empresa() from public, anon, authenticated, service_role;

create function public.conferir_censo()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fora   text;
  v_falta  text;
begin
  select string_agg(c.relname::text, ', ' order by c.relname)
    into v_fora
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and exists (select 1 from pg_catalog.pg_attribute a
                  where a.attrelid = c.oid and a.attname = 'empresa_id' and not a.attisdropped)
     and not exists (select 1 from public.censo_da_empresa() k where k.tabela = c.relname::text);
  if v_fora is not null then
    raise exception 'F73_CENSO: a(s) tabela(s) public.% tem(têm) empresa_id e está(ão) fora do censo da empresa — acrescente ao censo_da_empresa() (migration nova) antes de guardar, restaurar ou remover uma empresa.', v_fora
      using errcode = '55000';
  end if;
  select string_agg(k.tabela, ', ' order by k.ordem)
    into v_falta
    from public.censo_da_empresa() k
   where to_regclass('public.' || k.tabela) is null;
  if v_falta is not null then
    raise exception 'F73_CENSO: o censo da empresa cita tabela(s) que não existe(m): %.', v_falta
      using errcode = '55000';
  end if;
end;
$$;

comment on function public.conferir_censo() is
  'F73 (0259): recusa (F73_CENSO, 55000) quando o catálogo vivo tem tabela de public com empresa_id fora de censo_da_empresa(), ou o censo cita tabela inexistente. O snapshot, o hash, a restauração e a remoção a chamam ANTES de ler ou escrever. Sem EXECUTE para ninguém (só as definers da F73, como o dono).';
revoke all on function public.conferir_censo() from public, anon, authenticated, service_role;

create function public.impressao_do_esquema_da_empresa()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select md5(string_agg(k.tabela || '.' || a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod)
                        || ':' || (case when a.attnotnull then 'nn' else 'n' end)
                        || ':' || (case when a.attgenerated = 's' then 'g' else '' end),
                        '|' order by k.ordem, a.attnum))
    from public.censo_da_empresa() k
    join pg_catalog.pg_class c on c.relname::text = k.tabela
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
   where k.no_snapshot
$$;

comment on function public.impressao_do_esquema_da_empresa() is
  'F73 (0259): a VERSÃO DO ESQUEMA de um snapshot — md5 das colunas (nome, tipo, nulidade, gerada) das tabelas do snapshot, na ordem do censo. A restauração compara a do manifesto com a de agora e RECUSA se diferem (o arquivo tem outra forma). Sem EXECUTE para ninguém.';
revoke all on function public.impressao_do_esquema_da_empresa() from public, anon, authenticated, service_role;

create table public.eventos_plataforma (
  id          uuid primary key default gen_random_uuid(),
  quando      timestamptz not null default now(),
  autor       uuid references public.profiles (id) on delete set null,
  acao        text not null,
  empresa_ref uuid,
  detalhe     jsonb not null default '{}'::jsonb
);

comment on table public.eventos_plataforma is
  'F73 (0259): a trilha da PLATAFORMA — os eventos da rede do piloto cuja empresa deixa de existir ou que são do sistema (empresa_removida, empresa_restaurada, snapshot_gerado, snapshot_pedido, snapshots_podados, retencao_expurgada de categoria do sistema). Sem empresa_id (empresa_ref sem FK sobrevive à remoção). RLS ligada, sem policy, sem grant (deny-all): só as funções da F73 a escrevem, na mesma transação do que registram. detalhe leva contagens e ids, nunca conteúdo. INFRA no catálogo.';
alter table public.eventos_plataforma enable row level security;
create index eventos_plataforma_empresa_ref_idx on public.eventos_plataforma (empresa_ref, quando desc);

create table public.snapshots_empresa (
  id                uuid primary key default gen_random_uuid(),
  empresa_ref       uuid not null,
  motivo            text not null
                    constraint snapshots_empresa_motivo_valido
                    check (motivo in ('sob_demanda', 'semanal', 'antes_de_remover', 'antes_de_restaurar')),
  caminho           text not null unique,
  hash_empresa      text not null,
  impressao_esquema text not null,
  contagens         jsonb not null,
  bytes             bigint not null,
  docx              integer not null,
  criado_em         timestamptz not null default now(),
  criado_por        uuid references public.profiles (id) on delete set null,
  pedido            uuid unique
);

comment on table public.snapshots_empresa is
  'F73 (0259): o REGISTRO dos snapshots por empresa — um por pasta gravada no bucket snapshots (empresa-<uuid>/<carimbo>-<motivo>/manifesto.json + dados.json.gz); pedido = o evento snapshot_pedido da plataforma que o originou (usado uma vez só; nulo no semanal). Serve à idade do snapshot (o alarme), à remoção (o snapshot antes_de_remover imediatamente antes, com o hash igual ao de agora) e à poda dos semanais. empresa_ref sem FK: o registro sobrevive à remoção. RLS ligada, sem policy, sem grant (deny-all). INFRA no catálogo.';
alter table public.snapshots_empresa enable row level security;
create index snapshots_empresa_empresa_ref_idx on public.snapshots_empresa (empresa_ref, criado_em desc);

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   censo_da_empresa() devolve 25 linhas e bate com o catálogo (a consulta C1/C2 de supabase/tests/f73_censo.sql, nos
--   dois bancos); conferir_censo() passa; as três funções sem EXECUTE para anon/authenticated/service_role; as duas
--   tabelas com RLS ligada, NENHUMA policy, NENHUM grant e 0 linhas; md5(prosrc) das três = o do arquivo.
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0259 — o ÚLTIMO, porque as funções das 0261–0265 leem o censo e
-- escrevem nas tabelas): as linhas das duas tabelas copiadas para backups_migration (migration = '0259_censo_da_empresa.sql',
-- tabela public.<nome>, coluna 'linha' — a forma dos CHECKs da 0159), depois
--   drop table if exists public.snapshots_empresa; drop table if exists public.eventos_plataforma;
--   drop function if exists public.impressao_do_esquema_da_empresa(); drop function if exists public.conferir_censo();
--   drop function if exists public.censo_da_empresa();
