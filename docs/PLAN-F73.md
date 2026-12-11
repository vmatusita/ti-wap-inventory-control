# PLAN-F73 — a rede do piloto: nascer, guardar, restaurar, expurgar e apagar por empresa

> Ordem: `docs/prompts/F73-rede-do-piloto-ultracode.md` (11/12/2026). Fase da `docs/PLANO-MULTIEMPRESA.md` §7 (ficha F73), com as
> decisões do Johnny 11/12-1 a 11/12-4 (a F73 é a REDE, a R$ 0 e sem cliente; o cliente no ar é a F73B).
> Branch `f73-rede-do-piloto`, a partir da `main` em `5558b96b` (`v1.85.0`). Versão de chegada **`1.86.0`**.
> Migrations a partir da **`0259`** (todas `ADITIVA`, salvo o bucket — ver D4). Rollback **`supabase/rollback/F73-desfaz.sql`**.
> Este PLAN foi escrito e commitado ANTES do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`.
> Evidências: `docs/f73-evidencias/` (`antes/`, `A-censo/`, `B-travas/`, `C-mesa/`, `E-ensaio/`, `G-producao/`). Só números, hashes e
> contagens: nenhum nome, e-mail, id, patrimônio ou conteúdo de linha, nem de snapshot.

## 1. Os 10 fatos de partida, remedidos (11/12/2026, 09:34–10:40)

| # | a ordem disse | medido agora | bate? |
|---|---|---|---|
| 1 | `main` em `v1.85.0` (`5558b96b`), última `0258`, fase começa na `0259` | igual (`git log`, `ls supabase/migrations`) | ✓ |
| 2 | `restaurar.mjs` restaura os backups da F54 na ordem `ativos → … → termos_gerados`, quatro armadilhas, recusa produção por lista de permissão | igual (`scripts/db/restaurar.mjs`: `REFS_DE_ENSAIO`, `ORDEM_DE_INSERCAO`, `montarTransacao`); ele roda por `psql`, que esta mesa não tem (`which psql` vazio) | ✓ (o restaurador por empresa passa pelo BANCO — D6) |
| 3 | a Zona destrutiva tem 7 ferramentas, nada por empresa inteira | igual (`src/lib/actions/dev-destrutivo.ts`, 7 actions de escrita) | ✓ |
| 4 | `saude.yml`: A 4×/dia, B 09:43 UTC com a conta do smoke (consulta da WAP); B vermelha pelo #84, A pelo #103 | igual (`.github/workflows/saude.yml`) | ✓ |
| 5 | o resumo (`0229`) serve a todo membro com os totais do SISTEMA | igual (`checagens_integridade_resumo()` = o `nucleo` sem amostra, guarda `e_plataforma() or exists(empresas_do_membro())`) | ✓ |
| 6 | empresa nova nasce por migration (Anexo F70B); não há ferramenta de apagar empresa | igual | ✓ |
| 7 | `vercel.json` só tem `regions`; `src/app/api/` só `saude` | igual | ✓ |
| 8 | quarentena `conflito-serializacao-por-advisory-lock` em `mutacoes.mjs:5414`, reapontada para a F73 | linhas 5437–5454 hoje (a entrada cita a F73 três vezes) | ✓ (a posição andou) |
| 9 | tempos da F72B: suíte ~3,5 min, CI ~7 min, run ~4 h | a medir nesta run (tabela de tempos do relatório) | — |
| 10 | pendências do Johnny: cadastro público, senhas antigas dos gestores, `VIEW_SESSION_SECRET`, #103, #84 | só lembrete (topo do relatório) | ✓ |

**Os dois bancos, hoje (só números):**

| | produção `pbtj…` (PG 17.6) | ensaio `sgmv…` (PG 17.11) |
|---|---|---|
| empresas | 1 | 1 |
| última migration no ledger | `contracao_cargo_sem_empresa` | `contracao_cargo_sem_empresa` |
| funções de `public` / `security definer` | 143 / 89 | 143 / 89 |
| as 13 checagens ≠ 0 | `backup_orfao` 12 · `conflito_entre_filiais` 54 · `arquivo_termo_orfao` 3 · `detentor_em_estado_sem_dono` 1 | `operador_sem_filial` 1 |
| linha travada (`scripts/smoke/linha-de-base.json`) | `arquivo_termo_orfao` 3 · `conflito_entre_filiais` 69 · `backup_orfao` 10 · o resto 0 | `operador_sem_filial` 1 · o resto 0 |
| banco (`pg_database_size`) | 29.863.059 B | 79.771.315 B |
| bucket `termos` | 371 objetos · 29.982.655 B | 2 · 174.009 B |
| bucket `backups-import` | 29 · 23.906.610 B | 4 · 27.814 B |
| catálogo: md5 das constraints / gatilhos / colunas de `public` | `638a2f8e…` (66 FKs) / `ec2564d1…` (54) / `a44222a3…` | **iguais** |
| policies de `storage.objects` | 8, todas com `bucket_id = 'termos'` ou `'backups-import'` na árvore | iguais |

(A Parte B de produção segue vermelha pelo #84: `backup_orfao` 12 > 10 e `detentor_em_estado_sem_dono` 1 > 0 — dado, não
regressão; esta fase não mexe em dado de produção nem na linha travada.)

## 2. O censo das tabelas da empresa (derivado do catálogo dos DOIS bancos — idênticos)

Fonte: `pg_class`/`pg_attribute`/`pg_constraint`/`pg_trigger` de `public`, lidos nos dois bancos (consultas em
`docs/f73-evidencias/A-censo/`). **24 tabelas têm `empresa_id`** (todas `NOT NULL`, RLS ligada, FK `→ empresas(id)` NO ACTION);
**nenhuma tabela pertence a uma empresa só por FK** (sem coluna própria): toda filha tem a coluna e a FK composta
`(empresa_id, x) → (empresa_id, id)` do pai (F65). A raiz é a linha de `empresas`.

### 2.1 A ordem (inserção; a remoção é a inversa)

| ord | tabela | identity | gerada | gatilho em INSERT/DELETE que importa | no snapshot/hash |
|---|---|---|---|---|---|
| 1 | `empresas` (raiz) | — | — | — | sim |
| 2 | `empresa_dominios` | — | — | — | sim |
| 3 | `filiais` | `id` ALWAYS | — | `vocabulario_unidades_guarda` (I) | sim |
| 4 | `motivos` | — | — | — | sim |
| 5 | `tipos_item` | `id` ALWAYS | — | — | sim |
| 6 | `import_prefixos_patrimonio` | — | — | — | sim |
| 7 | `import_termos_categoria` | — | — | — | sim |
| 8 | `import_termos_estado` | — | — | — | sim |
| 9 | `membros` | — | — | `membros_guarda_dev` (I/U/D) | sim (vínculo sem perfil é pulado na restauração) |
| 10 | `senhas_acesso` | — | — | — | sim |
| 11 | `eventos_admin` | — | — | — | sim |
| 12 | `kits_modelos` | — | — | `kit_motivo_da_empresa` (precisa de `motivos`) | sim |
| 13 | `colaboradores` | — | `nome_chave` | — | sim |
| 14 | `itens` | `id` ALWAYS | `nome_chave` | — | sim |
| 15 | `unidades_apelidos` | `id` ALWAYS | `apelido_chave` | `vocabulario_unidades_guarda` (I) | sim |
| 16 | `operador_filiais` | — | — | `operador_filiais_deriva_membership` (I) | sim (segue o vínculo pulado) |
| 17 | `import_logs` | — | — | — | sim |
| 18 | `relatorios_gerados` | — | — | — | sim |
| 19 | `ativos` | — | — | `guarda_acervo` (D; auto-FK `substitui_ativo_id`) | sim |
| 20 | `movimentacoes` | `ordem` ALWAYS | — | `guarda_acervo` (I/U/D), `trg_aplicar_movimentacao` (I; auto-FK `estorno_de`) | sim |
| 21 | `anotacoes` | — | — | — | sim |
| 22 | `pendencias_item` | — | — | — (FK `movimentacao_id` DEFERRABLE) | sim |
| 23 | `lancamentos_item` | — | — | `guarda_acervo` (I/U/D), `trg_valida_lancamento_item` (I; auto-FK `estorna_id`) | sim |
| 24 | `termos_gerados` | — | — | `termo_exige_modelo_da_empresa` (I), `termos_gerados_ids_da_empresa` (I/U) | sim |
| — | `sessoes_visualizador` | — | — | — | **não** (`nao_incluido`: sessão efêmera da porta, `token_hash`; a restauração e a remoção APAGAM as da empresa — quem estava na porta entra de novo) |

As sequências das identities (`filiais.id`, `tipos_item.id`, `itens.id`, `unidades_apelidos.id`, `movimentacoes.ordem`) são
COMPARTILHADAS entre empresas: a restauração faz `setval(…, greatest(last_value, max(da tabela)))` — nunca para trás.

**Fora do censo (não são de empresa):** `profiles` e `plataforma_admins` (a conta é do sistema; a F69 a liga à empresa por
`membros`), `porta_tentativas` (o limite da porta, por chave), `backups_migration` (sistema; categoria do expurgo), `ambiente`,
`_bkp_relatorios_gerados_f6a` (resto ad hoc de 2 linhas), e as duas novas desta fase (`eventos_plataforma`, `snapshots_empresa`).

**Storage de cada empresa:** `termos` — o objeto `arquivo_path` de cada linha de `termos_gerados` da empresa (a policy decide pela
linha, F67B); `backups-import` — os objetos cujo caminho tem `empresa-<uuid>` (`empresa_do_caminho_backup`, F67B), e as formas
ANTIGAS (sem empresa) são da empresa de ORIGEM (a primeira criada — hoje a WAP; legíveis só pelo admin dela, `caminho_backup_legado`).

### 2.2 O que uma empresa nova precisa para operar (o padrão do PRODUTO)

| para | tabela com linha | padrão do produto (nunca cópia do vivo da WAP) |
|---|---|---|
| filial | `filiais` | UMA filial informada no nascimento (slug, nome, cidade); as outras pela tela de Filiais |
| movimentação | `motivos` | os 13 motivos do seed do produto (`0007_seeds_fixos.sql`) — os mesmos códigos, rótulos e `aplica_a` |
| acessório/item | `tipos_item` | os 7 tipos do seed do produto (`0114_tipos_item.sql`) |
| import (categoria) | `import_termos_categoria` | os 5 termos do seed do produto (`0139`: um por categoria) |
| import (estado) | `import_termos_estado` | os 15 termos do seed do produto (`0139`) **menos** os dois que nomeiam a WAP (`rt wap`, `posse wap`) |
| import (patrimônio) | `import_prefixos_patrimonio` | UM prefixo: o informado no nascimento (por padrão a sigla, quando ela cabe em `^[A-Z]{2,4}$`) |
| import (unidade) | `unidades_apelidos` | **nenhum** (os apelidos De→Para são customização da WAP; o nome próprio da filial sempre vale) |
| login | `empresa_dominios` | UM domínio informado no nascimento; os outros pela aba Domínios (a plataforma) |
| termo | — | **não emite** até uma migration com os modelos dela (`empresas_com_modelo_de_termo()`, `0192`) — o 42501 é o comportamento desenhado |
| relatório | — | nada (lê o acervo) |
| kits | `kits_modelos` | nenhum |

## 3. As decisões de forma

**D1 — A fonte única é `public.censo_da_empresa()` (SQL) com o espelho `src/lib/empresa/censo.ts` (TS).** A função (`immutable`,
INVOKER, `search_path = ''`, literal) devolve `(ordem, tabela, no_snapshot)` na ordem de 2.1. Travas: (a) `censo.test.ts` — o TS é
igual ao literal da migration; (b) `supabase/tests/f73_censo.sql` — o catálogo do CI é igual à função nos dois sentidos (toda tabela
de `public` com `empresa_id`, mais `empresas`, e nada além), e cada função que percorre o censo (snapshot, hash, apagar, restaurar)
cita cada tabela com `from public.<t> x where x.empresa_id = p_empresa`; (c) **em tempo de execução**, as funções de snapshot,
restauração e remoção RECUSAM (`F73_CENSO`) quando o catálogo do banco vivo tem uma tabela com `empresa_id` fora do censo — a
divergência para a operação antes de ela gravar meia empresa. A prova "nos dois bancos" é a mesma consulta do (b) rodada no ensaio e
em produção depois do apply (evidência `E-ensaio/` e `G-producao/`).

**D2 — O hash por empresa.** Por tabela `t` do censo com `no_snapshot`: `md5(coalesce(string_agg(to_jsonb(x)::text, E'\n' order by
to_jsonb(x)::text collate "C"), ''))` sobre as linhas da empresa; o hash da empresa é `md5(string_agg(t || ':' || hash_t, '|' order by
ordem))`. Calculado DENTRO do banco por `public.hash_da_empresa(p_empresa)` (`stable`, `set timezone = 'UTC'` — o `to_jsonb` de
`timestamptz` sai no fuso da sessão), a mesma fórmula nos dois bancos e no CI. O `jsonb` normaliza a ordem das chaves; colunas
geradas entram (são função das outras); ids e `ordem` entram (a restauração os preserva).

**D3 — O snapshot é lido pelo banco numa consulta só.** `public.snapshot_da_empresa(p_empresa)` (`stable`, definer, EXECUTE só
`service_role`) devolve um `jsonb` com `tabelas` (as linhas de cada tabela do censo, `jsonb_agg(to_jsonb(x))`), `contagens`,
`hashes`, `hash_empresa`, `impressao_esquema`, `ultima_migracao`, `nao_incluido` e os metadados dos `.docx` da empresa (caminho,
`eTag`, tamanho, de `storage.objects`). `stable` = todas as leituras no MESMO snapshot MVCC: o manifesto e os dados são coerentes
entre si sem trava. A **versão do esquema** é dupla: `impressao_esquema` = md5 das colunas (nome, tipo, nulidade) das tabelas do
censo — é ela que a restauração compara (dura); `ultima_migracao` = `max(version)` do ledger (informativa; nula no CI).

**D4 — O bucket é NOVO: `snapshots`, privado, SEM policy nenhuma em `storage.objects`.** As 8 policies de hoje filtram por
`bucket_id` = `termos`/`backups-import`, então nenhuma sessão (`authenticated`/`anon`) alcança o bucket novo; só o service role
(que ignora RLS). A plataforma alcança pelo servidor: a Server Action confere `e_plataforma()` por uma RPC com a SESSÃO (que grava a
trilha) e só então usa o client administrativo — o molde da limpeza de termos sem linha (F67B). Não usar o `backups-import`: as
policies dele dão leitura ao admin da empresa do caminho, e o snapshot leva `senhas_acesso.hash` e a auditoria inteira. Caminhos:
`empresa-<uuid>/<carimbo>-<motivo>/manifesto.json` + `dados.json.gz`, e os `.docx` por CONTEÚDO em
`empresa-<uuid>/docx/<sha256>.docx` com o índice `empresa-<uuid>/docx/indice.json` (caminho → eTag, tamanho, sha256): um `.docx` só
é baixado de novo quando o `eTag`/tamanho mudou, e só é gravado quando o sha256 é novo — o Storage cresce com os TERMOS NOVOS, nunca
com as semanas. O bucket nasce por migration própria (`insert into storage.buckets (id, name, public) … on conflict do nothing`,
como a `0021`/`0031`; o classificador a lê como `BACKFILL`).

**D5 — O registro dos snapshots é uma tabela deny-all sem `empresa_id`: `public.snapshots_empresa`** (`empresa_ref uuid` SEM FK —
o registro sobrevive à remoção da empresa, que é justamente quando ele importa; `motivo` ∈ `sob_demanda|semanal|antes_de_remover|
antes_de_restaurar`; caminho, `hash_empresa`, `impressao_esquema`, contagens, bytes, `docx`, `criado_em`, `criado_por`). Serve à
idade do snapshot (D13), à remoção (D7: o snapshot imediatamente antes) e à poda (D14). RLS ligada, sem policy, sem grant: só as
funções o tocam.

**D6 — A restauração passa pelo BANCO, numa transação.** `public.restaurar_empresa(p_empresa, p_dados, p_impressao, p_hashes)`
(definer, EXECUTE só `service_role`): (1) recusa esquema diferente (`p_impressao` ≠ a de agora), censo divergente, e qualquer linha
de `p_dados` com `empresa_id` ≠ `p_empresa`; (2) trava a empresa (`pg_advisory_xact_lock`); (3) abre a janela
`estoque.dev_destrutivo` e o caminho oficial `estoque.gestao_usuarios`; (4) apaga as linhas atuais da empresa (a função interna
`apagar_linhas_da_empresa`, a mesma da remoção, ordem inversa do censo); (5) desliga, só nesta transação, `trg_aplicar_movimentacao`,
`trg_valida_lancamento_item` e `termo_exige_modelo_da_empresa` — as linhas restauradas já passaram por eles quando nasceram (as quatro
armadilhas da F54, agora em SQL fixo: `overriding system value` nas identities, o `set constraints all immediate/deferred`, o
gatilho desligado na transação, o `setval` monotônico); (6) insere tabela a tabela, na ordem do censo, com lista EXPLÍCITA de colunas
(a 15m) a partir de `jsonb_populate_recordset(null::public.<t>, …)`, pulando o vínculo (`membros`) cujo perfil não existe mais e os
`operador_filiais` dele (devolvidos na lista `pulados`); (7) religa os gatilhos e fecha a janela; (8) **recalcula o hash de cada
tabela e compara com o manifesto: qualquer divergência (fora a contagem exata dos pulados) LANÇA e desfaz tudo.** O `.docx` volta
pelo script, depois do commit, do conteúdo guardado (byte a byte), e o script confere de novo o hash da empresa e o das OUTRAS
empresas antes × depois. `ALTER TABLE … DISABLE TRIGGER` dentro da função toma `ACCESS EXCLUSIVE` nas três tabelas até o fim da
transação: em produção, uma restauração congela a escrita de todas as empresas nessas tabelas por alguns segundos (RUNBOOK).
O script `scripts/db/restaurar-empresa.ts` (irmão de `restaurar.mjs`, reusa `REFS_DE_ENSAIO`/`REFS_DE_PRODUCAO_CONHECIDOS` e a
guarda de ref de `env-guard.ts`): CONFERE por padrão (contagens e hashes do snapshot × de agora), escreve só com `--aplicar`,
gera antes um snapshot `antes_de_restaurar` do estado atual. Produção: recusada por padrão; o desbloqueio DESENHADO exige as três
coisas juntas — a flag `--producao-eu-assumo`, `--slug=<slug da empresa>` igual ao do banco, e `--snapshot-do-estado-atual=<caminho>`
de um snapshot `antes_de_restaurar` da mesma empresa com menos de 30 min — testado na mesa (unidade), nunca exercido.

**D7 — A remoção.** `public.remover_empresa(p_empresa, p_snapshot, p_confirmacao)` (definer, só a plataforma, 42501 para o resto):
recusa (a) a empresa de ORIGEM — a de `created_at` mais antigo (sem `empresa_legada()`: a 4b/4c de `definer_sem_tenant.sql` proíbe
chamá-la); (b) a empresa com algum membro (ativo ou não) que tenha vínculo em OUTRA empresa — ele perderia o vínculo daqui sem
aviso; tira-se o vínculo antes pela ferramenta de sempre ("Tirar da empresa"); (c) sem um snapshot `antes_de_remover` desta empresa
registrado há ≤ 30 min com `hash_empresa` IGUAL ao de agora (nada mudou desde ele); (d) a confirmação digitada ≠ o slug. Apaga pela
`apagar_linhas_da_empresa` + a linha de `empresas`, na mesma transação da trilha, e devolve a lista de objetos do Storage
(`termos` das linhas e `backups-import` do prefixo) e os perfis que ficaram SEM vínculo ativo em empresa nenhuma. A Server Action
remove os objetos (service role, em lotes de 1.000) e bane no Auth só esses perfis (a regra da F69: ban só sem vínculo). Os
snapshots da empresa FICAM (o registro e os objetos); saem pelo expurgo (categoria `snapshots`).

**D8 — O nascimento.** `public.nascer_empresa(p_slug, p_nome, p_sigla, p_cor, p_digitos, p_dominio, p_prefixo, p_filial_slug,
p_filial_nome, p_filial_cidade, p_confirmacao)` (definer, só a plataforma): cria a linha de `empresas`, o domínio, a filial e o
vocabulário padrão de 2.2 numa transação, com a trilha `empresa_nascida` NA PRÓPRIA empresa (`eventos_admin`, contagens). O primeiro
administrador é o caminho que JÁ existe: a plataforma escolhe a empresa nova no campo Empresa e convida em Administração › Usuários
(o `convidarUsuario` + `vincular_conta` com cargo `admin`); o cargo `dev` é recusado pelo `vincular_conta` (`0228`). "A empresa tem
1 admin ativo" aparece no painel (`empresas_da_plataforma()`: admins ativos, membros ativos, último snapshot) com o aviso enquanto
for 0, e o roteiro do ensaio o confere antes de qualquer operação. Confirmação digitada = o slug.

**D9 — O expurgo.** `public.previa_do_expurgo(...)` e `public.expurgar_retidos(p_empresa, p_categoria, p_ate, p_titular,
p_confirmacao)` (definer, só a plataforma). Categorias: `import_correcoes` (esvazia `import_logs.correcoes`), `eventos_detalhe`
(troca `eventos_admin.detalhe` por `{expurgado_em}` MANTENDO só as chaves de id/caminho que a 12ª checagem usa — `backup_path`,
`ativo_id`, `raiz` e os `ativo_id` de `selecionados` —, senão o expurgo transformaria backups registrados em "órfãos" e subiria o
`backup_orfao`; o evento fica: quem, quando, que tipo), `relatorios_dados` (APAGA a linha de `relatorios_gerados`: o dado retido É o
relatório congelado — a porta pública deixa de mostrá-lo; a prévia diz quantos), `backups_migration` (sistema; apaga as linhas — o
rollback de fase antiga que as consome deixa de poder devolver o dado: a prévia avisa), `backups_import` (os objetos do prefixo da
empresa até o corte; o caminho registrado fica, o objeto some), `snapshots` (registro + objetos até o corte, inclusive de empresa já
removida). Corte por DATA (`< p_ate`) ou por TITULAR (`::text ilike` escapado, só nas quatro categorias de linha — objeto do Storage
não é lido por conteúdo; o titular sai dos snapshots pela poda/expurgo por data). A confirmação digitada é a contagem total de agora.
**Não guarda cópia** (diverge da regra "backup + trilha" das destrutivas DE PROPÓSITO: o ponto é não guardar — ata). A trilha leva
categoria, corte, contagens e ids — nunca conteúdo, nunca o nome do titular.

**D10 — A trilha.** Na `eventos_admin` da empresa quando ela existe e o evento é sobre o dado dela (`empresa_nascida`,
`retencao_expurgada`); numa tabela de SISTEMA nova, `public.eventos_plataforma` (deny-all, sem `empresa_id`, `empresa_ref` sem FK),
quando a empresa deixa de existir ou o evento é da plataforma: `empresa_removida`, `empresa_restaurada`, `snapshot_gerado`,
`snapshots_podados`, `retencao_expurgada` de `backups_migration`/`snapshots`. Motivo da divergência da ordem ("trilha em
`eventos_admin`"): a remoção não tem empresa onde gravar, gravar na WAP exporia a outra empresa ao admin da WAP, e a trilha da
restauração NA empresa quebraria "o hash igual ao do manifesto". Sempre na MESMA transação do que registra.

**D11 — O resumo por empresa SEM trocar a forma.** Uma função interna nova, `checagens_integridade_por_empresa()` (revogada de
todos, como o `nucleo`), devolve `(empresa_id, chave, total)` com as 13 peças atribuídas (tabela §5); `checagens_integridade_resumo()`
mantém a assinatura `(chave, total)` e a guarda: para a plataforma, o sistema (= `nucleo`); para o membro, a soma das empresas DELE +
as peças de sistema. As 13 chaves sempre presentes (zero quando nada). Com uma empresa, o número da WAP = o do sistema = a linha
travada. Como a FORMA não muda, não há expansão/contração (13/11-2 não se aplica): o app não consome o resumo; o smoke lê a mesma
forma. A invariante Σ(empresas) + sistema = `nucleo`, peça a peça, é provada no CI com duas empresas e uma ocorrência plantada em
cada peça.

**D12 — O canário.** No `scripts/smoke/integridade.mjs` (Parte B), depois das checagens: as sessões = a do smoke + as de
`SMOKE_CANARIO_<ALVO>` (um JSON `[{email,senha}]` vindo de secret; nunca impresso). `quantas_empresas()` (nova, membro ou
plataforma) dá só o número. Para cada sessão: `empresas_do_membro()` tem exatamente 1 empresa; `empresas_de_escrita()` e
`empresas_de_admin()` ⊆ ela (vazio pelo cargo é ok); em `filiais`, `motivos`, `tipos_item`, `ativos` e `movimentacoes`,
`?empresa_id=neq.<a dela>&limit=1` volta vazio E `?limit=1` volta uma linha; as empresas das sessões são distintas. Nenhuma escrita.
Veredito: 1 empresa e 1 sessão → "canário dormente: 1 empresa" (passa); empresas > sessões → reprova; sessões cobrem → passa ou
reprova pelas asserções. Com o canário ativo, cada sessão de empresa que não é a do smoke lê `checagens_integridade_por_escopo()` e
reprova se alguma peça DE EMPRESA dela passar de 0 (a cobertura do alarme, §5). O `saude.yml` ganha só as duas variáveis
`SMOKE_CANARIO_PRODUCAO`/`SMOKE_CANARIO_ENSAIO` na Parte B. Trava de texto: `canario.test.mts`.

**D13 — A idade do snapshot.** `idade_dos_snapshots()` (membro ou plataforma) devolve, por empresa ALCANÇÁVEL, o instante do último
snapshot registrado (nulo se nenhum). A Parte B reprova acima de **8 dias** (192 h — a rotina é semanal; um dia de folga para o "best
effort" do Cron) ou sem snapshot nenhum, numa linha própria ("snapshot: N dias"), FORA das 13 chaves e da linha travada do #84.

**D14 — A rotina semanal.** `vercel.json` ganha `crons: [{ path: "/api/cron/snapshots", schedule: "17 6 * * 1" }]` (segunda 06:17 UTC).
A rota (`dynamic = 'force-dynamic'`, `maxDuration = 300`, Node) confere `Authorization: Bearer <CRON_SECRET>` em tempo constante;
sem `CRON_SECRET` no ambiente ou com cabeçalho errado → 401 e nada é gravado. Para cada empresa: o snapshot `semanal` e a poda dos
`semanal` além dos **N = 8** mais recentes (dois meses; os `sob_demanda`, `antes_de_*` só saem pelo expurgo), mais a faxina dos
`.docx` que nenhum manifesto restante cita. Idempotente (o Cron pode repetir): dois semanais na mesma semana só antecipam a poda.

**D15 — O `CRON_SECRET` de produção.** Esta máquina não tem a CLI da Vercel (`which vercel` vazio) nem conta logada nela, e o valor
não pode passar por esta conversa (nem impresso, nem gravado, nem como argumento de ferramenta). Logo: a rota fica recusando (401)
até o Johnny gravar o segredo (roteiro no topo do relatório), e o snapshot da WAP em produção (G.6) é o primeiro disparo depois
disso — até lá a Parte B acusa "sem snapshot", que é exatamente o que ela deve acusar.

**D16 — O termo na empresa de prova.** A `0192` recusa termo de empresa sem modelo (42501), para QUALQUER caminho. No ensaio, a
"movimentação com termo" da prova registra a recusa como o comportamento desenhado, e o `.docx` da prova entra como FIXTURE, no
molde do `f65_plantar` do CI: numa transação só, o gatilho desligado, UMA linha fictícia de `termos_gerados`, o gatilho religado, e
o arquivo (o modelo do repositório, sem dado) no bucket `termos` pelo service role. É ela que prova o `.docx` byte a byte na
restauração (E8).

**D17 — A sessão da plataforma no ensaio.** A plataforma só nasce por migration e a conta dela no ensaio é do Johnny (credencial
que não está no ambiente). As RPCs da plataforma no ensaio (nascer, remover, expurgar, pedir snapshot) rodam pelo MCP como o
`execute_sql` da F68B: `set_config('request.jwt.claims', …)` com o `sub` resolvido DENTRO do SQL (o id nunca é impresso) e
`set local role authenticated` — a mesma função, a mesma guarda `e_plataforma()`. O admin e o canário da prova operam com SESSÃO
própria (contas fictícias criadas pelo Auth admin do ensaio, senha aleatória em memória), pelos scripts com a guarda de ensaio.

**D18 — Rollback.** `supabase/rollback/F73-desfaz.sql`: derruba as funções novas, devolve `checagens_integridade_resumo()` ao corpo
da `0229` (texto colado e conferido por `rollback-f73.test.ts`), copia as linhas de `eventos_plataforma` e `snapshots_empresa` para
`backups_migration` (uma por linha, `migration = '0259_censo_da_empresa.sql'`, tabela `public.<nome>`, coluna `linha` — a forma dos CHECKs da 0159; achado da mesa) e só então derruba as duas tabelas; o bucket e os objetos FICAM
(objeto não se apaga por SQL — `protect_objects_delete` — e o bucket com objeto não se apaga). Idempotente (`if exists`). É o
PRIMEIRO rollback de todo roteiro, imediatamente antes do `F72B-desfaz.sql`; ensaio no CI: `supabase/tests/f73_rollback.sql`.

**D19 — A quarentena** `conflito-serializacao-por-advisory-lock` sai da F73 para o BACKLOG (o canário não usa duas sessões
simultâneas), com o motivo no `mutacoes.mjs` e na ata.

**D20 — O documento de retenção** chama-se `docs/RETENCAO.md` (documento vivo, MAIÚSCULAS como `RUNBOOK-*`/`MATRIZ-REGRAS`),
indexado no `docs/README.md`.

## 4. As categorias de dado retido (só números; quem alcança, pelo catálogo)

| categoria | guarda de pessoa | quem alcança hoje (policy) | produção | ensaio | se a linha sumir |
|---|---|---|---|---|---|
| `import_logs.correcoes` | nomes digitados nas correções do import | admin da empresa (leitura de `/admin`) | 12 linhas · 8.129 B | 4 · 20 B | o histórico do import perde o "o que foi corrigido" |
| `eventos_admin.detalhe` | e-mail/nome de quem foi convidado, alvo de ação | admin da empresa (Auditoria) | 132 · 139.189 B | 11 · 2.575 B | o evento fica (quem, quando, tipo); a 12ª checagem precisa das chaves de caminho (D9) |
| `relatorios_gerados.dados` | nomes de colaborador no relatório congelado | membro da empresa; a porta pública (lista branca, sem pessoa) | 15 · 134.546 B | 1 · 4.329 B | o relatório some da lista e da porta |
| `backups_migration` | valores anteriores de backfill | ninguém por sessão (deny-all) | 42 · 1.552 B | 0 | rollback antigo que consome o par deixa de devolver |
| `backups-import` (objetos) | a planilha inteira do import, o acervo do reset | admin da empresa do caminho | 29 · 23.906.610 B | 4 · 27.814 B | a restauração da F54 daquela operação deixa de existir |
| `snapshots` (novo) | a empresa inteira | ninguém por sessão (D4) | 0 | 0 | a restauração para aquela data deixa de existir |

## 5. As 13 checagens: de quem é cada uma, e quem a leva ao alarme

| peça | escopo (D11) | antes (F55–F72B) | depois, 1 empresa | depois, canário ativo |
|---|---|---|---|---|
| `patrimonio_duplicado` | empresa (`ativos.empresa_id`) | sessão do smoke (todo o sistema) | a do smoke (WAP = sistema) | a do smoke (WAP) + cada sessão de canário (a empresa dela, base 0) |
| `ativo_filial_inativa` | empresa | idem | idem | idem |
| `termo_sem_arquivo` | empresa (`termos_gerados.empresa_id`) | idem | idem | idem |
| `perfil_sem_conta` | **sistema** (conta, não empresa) | idem | a do smoke | a do smoke |
| `conta_sem_perfil` | **sistema** | idem | idem | idem |
| `pendencia_de_estornada` | empresa | idem | idem | smoke + canário |
| `operador_sem_filial` | empresa (`membros.empresa_id`) | idem | idem | smoke + canário |
| `arquivo_termo_orfao` | **sistema** (objeto sem linha: empresa desconhecida) | idem | a do smoke | a do smoke |
| `conflito_entre_filiais` | empresa (`v_conflitos_filiais_grupos.empresa`) | idem | idem | smoke + canário |
| `detentor_em_estado_sem_dono` | empresa | idem | idem | smoke + canário |
| `reserva_aberta` | empresa (`lancamentos_item.empresa_id`) | idem | idem | smoke + canário |
| `backup_orfao` | empresa do CAMINHO; forma antiga → a de origem | idem | idem | smoke + canário |
| `kit_motivo_orfao` | empresa | idem | idem | smoke + canário |

Peça de sistema = só contagem de conta/objeto sem dono; não revela dado de empresa nenhuma. A cobertura não se perde: com o
canário ativo, toda empresa tem uma sessão (senão o canário reprova), e Σ(empresas) + sistema = `nucleo` (CI).

## 6. A projeção de um ano (WAP, contra o Free: 1 GB de Storage, 50 MB por arquivo, 5 GB de egress/mês)

Medido hoje (produção, só tamanhos): as linhas da WAP somam ~6,7 MB em `jsonb` (as 10 tabelas grandes); um `dados.json.gz` deve sair
com ~1–2 MB (a medir no primeiro snapshot do ensaio e no de produção); os `.docx` somam 29,98 MB (371) e crescem ~6 MB/mês (o ritmo
desde o go-live).

| | sem deduplicar `.docx` | com D4 + N = 8 |
|---|---|---|
| snapshots de dados | 52 × ~2 MB ≈ 104 MB/ano (sem poda) | 8 × ~2 MB ≈ 16 MB (estável) |
| `.docx` | 52 × 30 MB → **~1,56 GB/ano (estoura o Free)** | 30 MB + ~72 MB/ano ≈ 102 MB |
| egress da rotina | ~30 MB/semana baixando todos | só os `.docx` novos (~1,5 MB/semana) + o `dados` |
| total no fim do ano (com `termos` + `backups-import` de hoje) | > 1,6 GB | ≈ 16 + 102 + 30 + 24 ≈ **~170 MB** (17% do Free) |

## 7. A Frente E, passo a passo (ensaio, dados 100% fictícios)

0. **Antes:** o hash da WAP do ensaio pela fórmula D2 (consulta `A-censo/hash-wap.sql`, ad hoc, antes de a função existir; depois,
   pela função — os dois têm de bater), as 13 checagens, advisors, catálogo.
1. Aplicar `0259`… no ensaio (MCP `apply_migration`, uma a uma, `lock_timeout` 2 s), conferir catálogo (md5 de `prosrc` × arquivo),
   advisors e as checagens (= linha travada do ensaio). O hash da WAP pela função = o do passo 0.
2. Nascer "Empresa Alfa" (slug `alfa-f73`, sigla `ALF`, domínio `@alfa-f73.example`, filial `sede-alfa`) pela RPC, como a plataforma
   (D17). Criar pelo Auth admin do ensaio o primeiro admin e o canário (consulta), `@alfa-f73.example`, senhas aleatórias em memória;
   o vínculo pelo `vincular_conta` como a plataforma. Conferir: 1 admin ativo, vocabulário = 2.2, nenhum `dev`.
3. Operar como o admin da Alfa (sessão própria): o import de startup com CSV fictício (`WAP0001234`-like com o prefixo `ALF`,
   "Fulano"), uma compra, uma movimentação (o termo: 42501, D16; a fixture do `.docx`), um relatório gerado. Contagens.
4. O canário local (`integridade.mjs --alvo=ensaio` com as duas sessões: a da WAP do ensaio e a do canário da Alfa) verde; a
   sabotagem (o canário vinculado TAMBÉM à WAP) vermelha; desfeita (o hash da WAP volta); o `saude.yml` disparado com `alvo=ensaio`,
   `partes=b`, com `SMOKE_CANARIO_ENSAIO` pelo `gh secret set` (entrada padrão) — verde no canário.
5. O resumo: a sessão da Alfa vê os números dela (0) + os do sistema; a da WAP, os da WAP + sistema; Σ = `nucleo`.
6. Snapshot da Alfa sob demanda (o módulo, como a Server Action faz) e pela rotina semanal (o mesmo módulo que a rota chama); os
   dois manifestos; o hash do manifesto = `hash_da_empresa`.
7. O dano: apagar uma movimentação e um ativo da Alfa pelas RPCs destrutivas que já existem (como a plataforma).
8. Restaurar a Alfa (`restaurar-empresa.ts`): conferir → `--aplicar`; o hash = o do manifesto; o `.docx` byte a byte (sha256); uma
   movimentação nova depois funciona (a sequência de `ordem`); o hash da WAP = o do passo 0.
9. Expurgo na Alfa: por categoria + corte (`eventos_detalhe`, `import_correcoes`) e por titular ("Fulano"); a linha e o objeto somem;
   a trilha só com contagens.
10. Remover a Alfa: snapshot `antes_de_remover`; a RPC; zero linha da Alfa em toda tabela do censo e zero objeto dela em `termos`/
    `backups-import`; as duas contas sem vínculo banidas e depois apagadas (Auth admin do ensaio); `gh secret delete
    SMOKE_CANARIO_ENSAIO`.
11. O fim: 1 empresa no ensaio, o hash da WAP = o do passo 0, as checagens = a linha travada do ensaio. Os snapshots da Alfa ficam no
    bucket do ensaio até o expurgo `snapshots` (que o próprio passo 11 exercita, zerando-os).

Qualquer divergência → para antes de produção (desfecho c), conserta, refaz a partir do passo 2.

## 8. As travas (Frente B) e onde registrar o que é novo

Vermelhas antes do código: `src/lib/empresa/censo.test.ts` (TS × migration × lista do roteiro), `supabase/tests/f73_censo.sql`
(catálogo × função), `scripts/smoke/canario.test.mts` (a seção do canário e as variáveis do `saude.yml`), `backup-formato.test.ts`
estendido ao manifesto do snapshot (versão, `nao_incluido`, contagens, hashes), `scripts/db/restaurar-empresa-guarda.test.mts`
(produção recusada; o desbloqueio exige os três), `src/lib/empresa/ferramentas-plataforma.test.ts` (as RPCs novas só com
`e_plataforma()` antes de tudo, sem SQL dinâmico, sem parâmetro de tabela/coluna), e o registro de versões.

Onde cada objeto novo se registra (censo do agente de travas, conferido no PLAN): `catalogo_secdef.sql` (`k_secdef`, contagens
89/143), `definer_sem_tenant.sql` (`k_escopo_excecao` + migration + motivo), `catalogo_policies.sql` (`k_leitura_tenant` e as
três cópias; `k_infra`, `k_sem_select` com o comentário que `catalogos-seguranca.test.ts` exige), `integridade_tenant.sql` (as
duas listas `not in`), `integridade_alarme.sql` (b1b–b1d: o membro só da B vê B + sistema), `migrations-f38.test.ts`
(`DA_F38`), `superficie-admin.test.ts` (`DECLARADOS`), `rpc-unica-porta.test.ts` (scripts), `diff-tipos.test.mts` (contagens),
`src/lib/auditoria.ts` (os verbos novos), `database.ts` (os tipos novos, gerados do ensaio — só o bloco novo).

## 9. A verificação final

`npm run lint` · `npm run test` · `npx tsc --noEmit` · `npm run build` · `node scripts/contraste.mjs` · `npm run verificar:actions`
(se existir com esse nome) · na mesa PGlite a suíte de roteiros (os novos verdes; os de antes iguais à linha de base da mesa) ·
o CI (`verificar`, `banco-sem-docker`) verde · `package.json` 1.86.0, `registry.ts` e `CHANGELOG.md` · a tag `v1.86.0`.

## 10. A ordem dos commits

1. `docs(f73)`: este PLAN. 2. `test(f73)`: as travas, vermelhas. 3. `feat(f73)`: uma migration por commit, com `db:lock`
(`0259`…). 4. `feat(f73)`: o rollback e a cadeia. 5. `test(f73)`: os roteiros. 6. `test(f73)`: o injetor. 7. `feat(f73)`: o app e
os scripts, por área. 8. `docs(f73)`: um commit por documento grande. 9. `chore(f73)`: a versão.
