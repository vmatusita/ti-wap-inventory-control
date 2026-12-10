-- =============================================================================
-- F72B-desfaz.sql — o rollback da F72B (10/12/2026): o cargo sem empresa VOLTA e o piso de cargo volta às 24
-- =============================================================================
-- O QUE DESFAZ: as migrations 0254–0258.
--   1. Recria as três funções que a 0258 derruba — `papel_atual()`, `e_admin()`, `pode_escrever()`, NESSA ordem (o corpo
--      de função SQL é validado no `create`: `e_admin` e `pode_escrever` chamam `papel_atual`) — com o corpo, os atributos
--      (`stable`, `security definer`, `search_path`) e o `comment` de antes BYTE A BYTE (o `pg_get_functiondef` dos dois
--      bancos em 10/12/2026 = os arquivos 0225 e 0072), e os grants de antes: `revoke` de public e anon, `grant` a
--      authenticated. O EXECUTE de `service_role` NÃO se concede aqui: nos bancos vivos ele vem do privilégio padrão do
--      esquema (`pg_default_acl`) na criação — o estado de antes —, e o CI não o tem (nem antes nem depois).
--   2. `notify pgrst, 'reload schema'` — o PostgREST volta a enxergar as três.
--   3. Devolve o piso `(select public.e_admin())` / `(select public.pode_escrever())` em AND com o conjunto às 24 policies
--      que as 0254–0257 trocaram, na ordem INVERSA dos lotes (0257 → 0254) e, dentro de cada lote, a inversa da migration —
--      o texto de antes, o da F66 (0175–0178), que o catálogo normaliza para a forma medida no "antes" da F72B.
--
-- IDEMPOTENTE, de QUALQUER estado da fase: o final (com a 0258), o intermediário (alguns lotes, sem a 0258) e o de antes
-- (nada aplicado). `create or replace` sobre a função igual deixa o mesmo catálogo (mesmo corpo, mesmo dono, os mesmos
-- grants — o `revoke`/`grant` repetidos não mudam a ACL) e `alter policy` com o texto de antes também.
--
-- A ORDEM DE ROLLBACK: este é o PRIMEIRO rollback de toda cadeia, IMEDIATAMENTE antes de cada `F72-desfaz.sql` — o da F72
-- recoloca `papel_atual()` nas 19 policies de leitura e falharia sem a função. Os roteiros que reconstroem a cadeia inteira
-- (f68b, f69, f70) reaplicam 0254–0258 logo depois da 0253 (`rollback-f72b.test.ts`; o ensaio é `tests/f72b_rollback.sql`).
--
-- EM PRODUÇÃO: se a 0258 JÁ rodou e o app está no ar, este arquivo é o caminho de volta inteiro (o app de 1.85.0 não chama
-- as três: nada no app depende da ordem). Se o deploy já tiver de ser revertido também, a ordem é a da ordem de serviço:
-- revert do PR e deploy primeiro, depois este arquivo.
--
-- ⚠ PELO execute_sql O ARQUIVO INTEIRO É UMA TRANSAÇÃO SÓ: um 55P03 (lock não pego em 2 s) ou 40P01 desfaz a chamada
-- inteira — nada fica pela metade. Repita a chamada (máximo 3 vezes em 30 min, decisão 10/12-2) ou rode um bloco por chamada
-- (as funções primeiro; depois um lote por vez, do 0257 ao 0254). Nunca suba o `lock_timeout` nem derrube sessões.
--
-- SÓ CATÁLOGO: nenhuma linha de tabela; não toca o ledger (`supabase_migrations.schema_migrations`).
-- =============================================================================

set lock_timeout = '2s';

-- 1. as três funções (0225 e 0072, byte a byte)
create or replace function public.papel_atual()
returns public.papel_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select 'dev'::public.papel_usuario where public.e_plataforma()),
    (
  select m.papel
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
   order by case m.papel
              when 'dev'      then 0
              when 'admin'    then 1
              when 'operador' then 2
              else 3
            end
   limit 1
    )
  )
$$;

comment on function public.papel_atual() is
  'F69B (0225, era F67/F62/F22/F21): o PISO — ''dev'' para a PLATAFORMA (e_plataforma(), sem membership, em toda empresa), ANTES de olhar membership; senão o cargo MAIS FORTE de quem chama entre as memberships ATIVAS com o perfil não arquivado (dev > admin > operador > consulta); NULL sem sessão, sem membership ativa e sem plataforma, ou arquivado. Só vale pareado numa policy com o termo de empresa (cargo_por_empresa.sql, Qa/Qb).';

revoke all on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;

create or replace function public.e_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.papel_atual() in ('admin', 'dev'), false)
$$;

comment on function public.e_admin() is
  'F22 (era F21): true se o usuário logado é de NÍVEL ADMINISTRADOR (admin OU dev) e está ativo. O nome ficou por compatibilidade — são ~20 policies e a guarda da RPC de import chamando-a, e renomear seria churn sem ganho. Para "é exatamente o cargo dev", use e_dev(). Usada nas policies de /admin (filiais, motivos, itens, kits_modelos, import_logs, eventos_admin, bucket backups-import) e na guarda interna de importar_ativos_substituir.';

revoke all on function public.e_admin() from public, anon;
grant execute on function public.e_admin() to authenticated;

create or replace function public.pode_escrever()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.papel_atual() in ('dev', 'admin', 'operador'), false)
$$;

comment on function public.pode_escrever() is
  'F22: true se o cargo do usuário logado escreve ALGO no acervo (dev, admin ou operador) e ele está ativo; false para consulta, perfil desativado, sem perfil e sem sessão. Espelha podeEscrever(papel) de src/lib/auth/papeis.ts. Existe para as policies que gateavam por LISTA LITERAL in (''admin'',''operador'') — lista que nenhuma redefinição de função alcança e que esqueceria todo cargo futuro. NÃO confere filial: onde o recorte de filial importa, use pode_escrever_filial(fid) ou pode_escrever_arquivo_termo(name).';

revoke all on function public.pode_escrever() from public, anon;
grant execute on function public.pode_escrever() to authenticated;

reset lock_timeout;

-- 2. o PostgREST volta a enxergar as três
notify pgrst, 'reload schema';

-- 3. o piso de volta às 24 — lote 0257 (cadastros e movimento), na inversa da migration
set lock_timeout = '2s';

alter policy "pendencias_item admin reabre" on public.pendencias_item
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin()))
         and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)
         and status = 'resolvida')
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin()))
              and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)
              and status = 'aberta');

alter policy "operador anota" on public.anotacoes
  with check ((select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita())));

alter policy "admin apaga" on public.itens
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.itens
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "escrita cria item" on public.itens
  with check ((select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita())));

alter policy "admin atualiza colaborador" on public.colaboradores
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "escrita cria colaborador" on public.colaboradores
  with check ((select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita())));

reset lock_timeout;

-- lote 0256 (registros e vínculos)
set lock_timeout = '2s';

alter policy "admin le auditoria" on public.eventos_admin
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "operador insere" on public.import_logs
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "leitura operador" on public.import_logs
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "operador gera" on public.relatorios_gerados
  with check ((select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita())));

reset lock_timeout;

-- lote 0255 (vocabulário II)
set lock_timeout = '2s';

alter policy "admin apaga" on public.filiais
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.filiais
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin insere" on public.filiais
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga" on public.kits_modelos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.kits_modelos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin insere" on public.kits_modelos
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

reset lock_timeout;

-- lote 0254 (vocabulário I)
set lock_timeout = '2s';

alter policy "admin apaga" on public.motivos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza" on public.motivos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin insere" on public.motivos
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin atualiza tipo" on public.tipos_item
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin insere tipo" on public.tipos_item
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin apaga apelido" on public.unidades_apelidos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

alter policy "admin insere apelido" on public.unidades_apelidos
  with check ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));

reset lock_timeout;
