# F73 · A — o censo, lido do catálogo dos DOIS bancos (11/12/2026, 09:50–10:30)

Só estrutura do catálogo (nomes de tabela e coluna do esquema, contagens e md5) — nenhum valor de linha.

## A consulta das tabelas (rodada em `pbtjcalbmepmrqzprusb` e em `sgmvldiizsrjbxzzpmhh`)

```sql
select c.relname,
  bool_or(a.attname='empresa_id') as tem_empresa,
  string_agg(case when a.attidentity::text<>'' then a.attname||':'||a.attidentity::text end, ',') as identidade,
  string_agg(case when a.attgenerated::text<>'' then a.attname end, ',') as geradas,
  c.relrowsecurity as rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
where n.nspname='public' and c.relkind='r'
group by c.relname, c.relrowsecurity order by 1;
```

Resultado IGUAL nos dois bancos: 31 tabelas em `public`; **23 com `empresa_id`** (anotacoes, ativos, colaboradores, empresa_dominios,
eventos_admin, filiais, import_logs, import_prefixos_patrimonio, import_termos_categoria, import_termos_estado, itens, kits_modelos,
lancamentos_item, membros, motivos, movimentacoes, operador_filiais, pendencias_item, relatorios_gerados, senhas_acesso,
sessoes_visualizador, termos_gerados, tipos_item, unidades_apelidos); 8 sem (`_bkp_relatorios_gerados_f6a`, ambiente,
backups_migration, empresas, plataforma_admins, porta_tentativas, profiles). Identity ALWAYS: `filiais.id`, `itens.id`,
`movimentacoes.ordem`, `tipos_item.id`, `unidades_apelidos.id`, `backups_migration.id`. Geradas: `colaboradores.nome_chave`,
`itens.nome_chave`, `unidades_apelidos.apelido_chave`, `profiles.nome`. RLS ligada em todas.

## A impressão do catálogo (a mesma consulta nos dois)

```sql
select
 (select md5(string_agg(conrelid::regclass::text||':'||conname||':'||pg_get_constraintdef(oid), '|' order by conrelid::regclass::text, conname)) from pg_constraint where connamespace='public'::regnamespace and contype in ('f','p','u','c')) as md5_constraints,
 (select count(*) from pg_constraint where connamespace='public'::regnamespace and contype='f') as n_fk,
 (select md5(string_agg(tgrelid::regclass::text||':'||tgname||':'||pg_get_triggerdef(oid), '|' order by tgrelid::regclass::text, tgname)) from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace)) as md5_triggers,
 (select count(*) from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace)) as n_trg,
 (select md5(string_agg(table_name||'.'||column_name||':'||data_type||':'||is_nullable||':'||coalesce(column_default,''), '|' order by table_name, ordinal_position)) from information_schema.columns where table_schema='public' and table_name in (select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname<>'_bkp_relatorios_gerados_f6a')) as md5_colunas;
```

| | produção | ensaio |
|---|---|---|
| md5 constraints (FK, PK, UNIQUE, CHECK) | `638a2f8e5977049961879c3ca954f47d` | `638a2f8e5977049961879c3ca954f47d` |
| FKs | 66 | 66 |
| md5 gatilhos | `ec2564d11e4514fb63183f33a0535956` | `ec2564d11e4514fb63183f33a0535956` |
| gatilhos | 54 | 54 |
| md5 colunas | `a44222a3db404656195abf89063b9578` | `a44222a3db404656195abf89063b9578` |
| policies de `storage.objects` | 8 (4 `termos`, 4 `backups-import`; todas com `bucket_id = '<bucket>'` na árvore) | iguais |
| buckets | `backups-import` (privado), `termos` (privado) | iguais |

## As FKs que decidem a ordem (do catálogo do ensaio; a impressão acima prova que produção é igual)

Toda FK de filha é COMPOSTA `(empresa_id, x) → (empresa_id, id)` do pai (F65); toda `empresa_id → empresas(id)` NO ACTION.
Auto-FKs: `ativos.substitui_ativo_id`, `movimentacoes.estorno_de`, `lancamentos_item.estorna_id`. Deferrável:
`pendencias_item.movimentacao_id` (INITIALLY DEFERRED). `operador_filiais → membros` ON DELETE CASCADE, `→ filiais(id)` ON DELETE
RESTRICT; `membros → profiles` CASCADE; `eventos_admin.autor → profiles` ON DELETE SET NULL. `termos_gerados` não tem FK para
`ativos` (os arrays são conferidos pelo gatilho `termos_gerados_ids_da_empresa`). A ordem resultante está no PLAN §2.1.
