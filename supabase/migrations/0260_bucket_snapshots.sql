-- =====================================================================================================================
-- 0260_bucket_snapshots.sql — F73 (11/12/2026): o bucket PRIVADO dos snapshots por empresa, sem policy nenhuma — e os
-- dois registros da 0259 sem o grant padrão do projeto hospedado
-- =====================================================================================================================
-- classe: BACKFILL (uma linha nova em storage.buckets, `on conflict do nothing`; nenhuma linha existente muda; o revoke é
-- só catálogo)
--
-- O snapshot de uma empresa (PLAN-F73 D3/D4) leva a empresa INTEIRA: as linhas de todas as tabelas do censo — a
-- auditoria, os hashes das senhas da porta, os relatórios congelados — e os `.docx` dos termos. Ele mora num bucket
-- NOVO, `snapshots`, e não no `backups-import`, porque as policies do `backups-import` dão LEITURA ao admin da empresa
-- do caminho (F67B): um snapshot ali seria lido pelo administrador do cliente, com o hash das senhas e a trilha inteira.
--
-- Este bucket nasce PRIVADO e SEM POLICY NENHUMA em `storage.objects`. As oito policies que existem hoje nos dois bancos
-- filtram por `bucket_id = 'termos'` ou `'backups-import'` na árvore (medido em 11/12/2026, docs/f73-evidencias/A-censo/),
-- então nenhuma sessão — `authenticated` ou `anon` — alcança objeto deste bucket. Só o service role (que ignora a RLS),
-- no servidor: a rota agendada depois do `CRON_SECRET`, e a Server Action da Zona destrutiva depois de a RPC conferir a
-- plataforma pela sessão de quem clicou (o molde da limpeza de termos sem linha, F67B). Objeto não se apaga por SQL
-- (`storage.protect_objects_delete`): sai pela API do Storage, com o service role.
--
-- A forma do caminho: `empresa-<uuid>/<carimbo>-<motivo>/manifesto.json` e `dados.json.gz`; os `.docx` por CONTEÚDO em
-- `empresa-<uuid>/docx/<sha256>.docx`, com o índice `empresa-<uuid>/docx/indice.json` (PLAN-F73 D4).
--
-- `(id, name, public)` só: o `bootstrap-storage.sql` do CI é o recorte mínimo de `storage.buckets`.
--
-- ⚠ OS DOIS REGISTROS DA 0259 SEM GRANT (achado do apply no ensaio, 11/12/2026 11:0x). O projeto hospedado tem privilégio
-- padrão no esquema `public` (`pg_default_acl`): toda tabela nova nasce com ALL para `anon`, `authenticated` e
-- `service_role`. A 0259 criou `eventos_plataforma` e `snapshots_empresa` sem o `revoke` que as outras deny-all têm
-- (`backups_migration` 0159:66, `sessoes_visualizador` 0209:52, `porta_tentativas` 0210:33). A RLS ligada sem policy já
-- negava toda linha a `anon`/`authenticated`, mas o "sem grant" do comentário da 0259 era falso nos bancos vivos (no CI,
-- sem o privilégio padrão, era verdade — por isso a mesa e o CI não acusaram). A 0259 já estava no ensaio quando o achado
-- apareceu: o conserto é aqui, na migration seguinte, que ainda não tinha sido aplicada em lugar nenhum. As funções da
-- fase são `security definer` (o dono escreve): ninguém precisa de grant de tabela.
-- =====================================================================================================================

revoke all on table public.eventos_plataforma from public, anon, authenticated, service_role;
revoke all on table public.snapshots_empresa from public, anon, authenticated, service_role;

insert into storage.buckets (id, name, public)
values ('snapshots', 'snapshots', false)
on conflict (id) do nothing;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   storage.buckets tem 'snapshots' com public = false; as policies de storage.objects continuam as MESMAS oito (md5 do
--   texto igual ao de antes, docs/f73-evidencias/); nenhuma cita 'snapshots'. eventos_plataforma e snapshots_empresa com
--   relacl = {postgres=arwdDxtm/postgres} (só o dono), como backups_migration.
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql): o bucket FICA — com objeto ele não se apaga, e objeto não se apaga por SQL.
-- Vazio, o painel do Storage o remove; o rollback não o toca (documentado no RUNBOOK-BANCO, Anexo F73). Os snapshots já
-- gravados também ficam: o rollback é só de catálogo.
