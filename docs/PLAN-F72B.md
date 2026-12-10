# PLAN-F72B — os pisos de cargo saem, e o cargo sem empresa acaba

> Ordem: `docs/prompts/F72B-pisos-de-cargo-ultracode.md` (10/12/2026). Fase da `docs/PLANO-MULTIEMPRESA.md` §7 (ficha F72B).
> Branch `f72b-pisos-de-cargo`, a partir da `main` em `c7f6db53` (`v1.84.0`). Versão de chegada **`1.85.0`**.
> Migrations **`0254`–`0258`** (quatro lotes `alter policy` e a contração). Rollback **`supabase/rollback/F72B-desfaz.sql`**.
> Este PLAN foi escrito e commitado ANTES do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`.
> Evidências: `docs/f72b-evidencias/` (`antes/`, `A-censo/`, `B-travas/`, `C-mesa/`, `D-injetor/`, `G-rollback/`, depois `E-ensaio/`, `F-producao/`, `H-janela/`;
> pastas renomeadas na execução: o `D-` ficou com o injetor, e o ensaio, a produção e a janela andaram uma letra).

## 1. Os 16 fatos, remedidos (14:44–15:01 de 10/12/2026)

| # | o cabeçalho disse | medido agora | bate? |
|---|---|---|---|
| 1 | `main` `c7f6db53`, `v1.84.0`, última `0253`, ledger 243/250, 1 empresa, PG 17.6/17.11 | igual (`git`, `instrumentos.sql` bloco 1) | ✓ |
| 2 | ficha em `PLANO-MULTIEMPRESA.md:2637`, "proposta" | igual | ✓ |
| 3 | 62 policies (54+8); 24 com o piso; 0 com `papel_atual()`; SELECT 2 · INSERT 10 · UPDATE 7 · DELETE 5; `e_admin` 20, `pode_escrever` 4; 5 textos; md5 lista `1803c6b4…`, catálogo `d73bfe05…` | as contagens IGUAIS nos dois bancos; os md5, pela fórmula escrita em `instrumentos.sql` (a da F71/F72): lista `60ca5eb0…`, catálogo `5cfcce34…`, textos `9e5df4f6…`, resto (as 38) `2a1b7f4d…` — iguais nos dois bancos | ✓ contagens · **≠ fórmula** do md5 (a do cabeçalho não está escrita; vale a daqui, que se repete igual no depois) |
| 4 | corpos `29f6697f`/`16ce537b`/`2ae86edc`/… ; 146 funções, 92 definer | igual nos dois bancos; `pg_get_functiondef` dos três = os arquivos `0072` (e_admin, pode_escrever) e `0225` (papel_atual) | ✓ |
| 5 | fora de comentário, só `e_admin`/`pode_escrever` chamam `papel_atual`; 0 views; 3 guardas citam em comentário | igual (`A-censo/chamadores.md` §1) | ✓ |
| 6 | **0 chamadas** de `authenticated`/`anon`/`service_role` no `pg_stat_statements`; postgres 65/57/16 | **7.761 chamadas de `authenticated` a `papel_atual`** na forma citada do PostgREST (`"public"."papel_atual"(`), 1 forma, `stats_since` 30/07 — o contador histórico do `lerPapel()` de antes da F67 (`fca9ba25` → `37b95248`, `v1.73.0`); Δ 0 entre 14:48 e 15:00; postgres 87/84/41 pela busca de palavra (inclui formas que a do cabeçalho não pegava) | **≠** — divergência registrada (§4.2); não é chamador vivo; a janela prova |
| 7 | tipos em `:2062/:2284/:2294`; `db:types:diff` 133 funções | igual | ✓ |
| 8 | A ∧ B ≡ B, C ∧ D ≡ D (12 casos) | refeito nos corpos vivos (§3) | ✓ |
| 9 | `empresas` sem situação (10 colunas) | igual | ✓ |
| 10 | molde `0175`–`0178`/`0249`–`0253` | igual | ✓ |
| 11 | receita da contração (`0193`, janela do `drop`) | igual (`RUNBOOK-BANCO.md:154`) | ✓ |
| 12 | travas: contagens por roteiro, injetor 26+29 | remedido com classe: 391 ocorrências em 37 arquivos SQL (`A-censo/travas-roteiros.md`); 38 mutações (F 7, P 15, N 16) e 115 ocorrências em 26 arquivos de teste/script (`A-censo/travas-injetor-testes.md`) | ≈ (o cabeçalho contou por nome; o censo classifica) |
| 13 | 52 linhas de comentário em 30 arquivos | 66 linhas em 33 arquivos (H 54 · X 6 · D 2 · código 4) — `A-censo/comentarios.md` | ≈ (o censo inclui os `CLAUDE.md` aninhados) |
| 14 | o `F72B-desfaz` antes do `F72-desfaz` | é o desenho (decisão 4) | ✓ |
| 15 | linha de base (CI 357/10.813; 88/1.791; 53; 253/253; 41/379/133; advisors 8·2·59·1; REVOGADAS 17 · CITACOES 20; 13 checagens; conta a conta 14+1 / 5+1; conferidor 277/0; smoke 117/1/0; p50 394,7 ms) | 13 checagens e advisors de segurança de produção iguais (`antes/antes-10-12.txt`); o resto se mede na suíte e nos passos de banco desta fase | ✓ até aqui |
| 16 | pendências do Johnny | só lembrete | ✓ |

## 2. As 24 (decisão 2: a forma final de cada uma)

Lidas do catálogo vivo (`docs/f72b-evidencias/A-censo/as-24.md`, a tabela completa) e conferidas na mesa: a cadeia até a
`0257` no PGlite dá EXATAMENTE os textos abaixo (`C-mesa/formas-0257.txt`). Todas `PERMISSIVE`, `to authenticated`;
nome, comando e papéis não mudam.

- **20 de cargo admin** — hoje `(( SELECT e_admin() AS e_admin) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))))`;
  depois `(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))` no `qual` e/ou no `with_check`
  (o mesmo lado de hoje).
- **4 de escrita** (`operador gera`, `escrita cria colaborador`, `escrita cria item`, `operador anota` — todas INSERT,
  `with_check`) — hoje `(( SELECT pode_escrever() AS pode_escrever) AND (empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita))))`;
  depois `(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))`.
- **`pendencias_item admin reabre`** (UPDATE) — depois, por extenso:
  - `qual`: `((empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin))) AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id,\n    u.filial_id\n   FROM unidades_de_escrita() u(empresa_id, filial_id))) AND (status = 'resolvida'::text))`
  - `with_check`: o mesmo com `(status = 'aberta'::text)`.
  O par e o `status` ficam; só o `( SELECT e_admin() AS e_admin) AND ` sai.

Doutrina de predicado (`scripts/db/predicado-policies.mjs`): R1 (nenhuma função recebe dado da linha) — o conjunto não recebe
nada; R2 (função sem dado da linha só dentro de `(select …)`) — `array (select public.empresas_de_*())`; R3 (sub-select não
lê tabela/view) — o par de `admin reabre` lê a FUNÇÃO `unidades_de_escrita()`, a mesma forma de `pendencias_item operador
resolve`, já aceita. Nenhuma forma nova para a doutrina.

## 3. A prova de equivalência (refeita nos corpos vivos)

Corpos vivos = arquivos (bloco 3, md5 iguais nos dois bancos):

- `e_admin()` = `coalesce(papel_atual() in ('admin','dev'), false)` (`0072`); `pode_escrever()` = `coalesce(papel_atual() in ('dev','admin','operador'), false)`.
- `papel_atual()` (`0225`) = `'dev'` se `e_plataforma()`; senão o cargo MAIS FORTE entre as memberships ATIVAS com o perfil
  não arquivado, de QUALQUER empresa; NULL se nenhuma.
- `empresas_de_admin()` = as empresas onde há membership ATIVA `dev`/`admin` com perfil não arquivado ∪ (todas, se `e_plataforma()`);
  `empresas_de_escrita()` = idem com `dev`/`admin`/`operador`.

Com A = `e_admin()`, B = `empresa_id ∈ empresas_de_admin()`, C = `pode_escrever()`, D = `empresa_id ∈ empresas_de_escrita()`:

1. **B ⇒ A.** Se B vale, ou (i) existe membership ativa `dev`/`admin` com perfil não arquivado → o mais forte das ativas é
   `dev` ou `admin` (a ordem do `papel_atual` é dev > admin > operador > consulta) → A; ou (ii) `e_plataforma()` →
   `papel_atual() = 'dev'` → A. ∎ (D ⇒ C, idem, com {dev, admin, operador}.)
2. **Nenhum NULL.** A e C são `coalesce(…, false)`. B e D: `empresa_id = any (array (…))` com `empresa_id NOT NULL` (as 12
   tabelas) e o array nunca NULL (o `array(select …)` vazio é `{}`) → `true`/`false`, nunca NULL. Logo A ∧ B ≡ B e C ∧ D ≡ D
   como valores de verdade, não só como "deixa passar".
3. **`admin reabre`**: A ∧ B ∧ par ∧ status ≡ B ∧ par ∧ status (o mesmo B ⇒ A).
4. **Quem não passa pela policy:** `anon` (as 24 são `to authenticated`); `service_role` (`bypassrls`); o dono (sem `force
   row level security` — R-ACC-228). Nada muda para eles.
5. **A armadilha conferida:** `papel_atual()` não é por empresa (o cargo mais forte pode ser de OUTRA empresa: admin em X e
   operador em Y dá A verdadeiro em Y). Isso só tornava A FRACO, nunca mais forte que B: tirar A não abre nada, porque B já é
   por empresa. Os 12 casos do censo da F72 (`docs/f72-evidencias/A-censo/pisos-de-cargo.md` §4) fecham com os corpos vivos.
6. **A mesa:** a cadeia até a `0254`, `0255`, `0256` e `0257` no PGlite roda `isolamento_tenant`, `papeis_rls`,
   `cargo_por_empresa` e `plataforma_sem_membership` (§8); o conta a conta (decisão 7) é a prova empírica nos dois bancos.

## 4. Os censos

### 4.1 As travas (A-censo/travas-roteiros.md · travas-injetor-testes.md)

- SQL: 391 ocorrências em 37 arquivos (F 82 · P 84 · N 77 · Ch 108 · Cx 40). Os rollbacks (`F62-2`, `F66`, `F67`, `F69B-2`,
  `F72`) **ficam como estão** — o destino "muda" do censo está ERRADO: o `F72B-desfaz.sql` roda ANTES deles em toda cadeia e
  recria as três; depois dele, o piso e as funções que eles devolvem existem (decisão 4). Os roteiros que chamam as três
  DEPOIS de rodar a cadeia de rollback (o `f62_rollback`, o `f69b_rollback`) também ficam.
- Injetor: 38 mutações citam as três — F 7, P 15, N 16 (decisão 10). Vitest: 115 ocorrências em 26 arquivos (F 15, L 18, T 40, C 42).
- ⚠ **Achado do censo:** `like '%e_admin%'` casa DENTRO de `empresas_de_admin` (`de_admin` contém `e_admin`) — em
  `mutacoes.mjs:227/245/263`, `conta-a-conta.mjs:128/1056`, `conta-a-conta.test.mts:368`. Depois da F72B a prova vira
  falso positivo; toda prova reescrita usa fronteira de palavra (`~ '\me_admin\('` ou o conjunto pelo nome inteiro).
- ⚠ **Achado da mesa:** na parada `0256` o `isolamento_tenant.sql` reprova 10e/10f — a bateria classifica "tabela de cargo"
  por `p.qual ~ '\me_admin\M'` (`:1145`); sem o piso, `eventos_admin`/`import_logs` caem como "leitura pelo recorte" e o
  teste espera que o operador as leia. O BANCO está certo (o operador não lê — `empresas_de_admin()` o tira); a CLASSIFICAÇÃO
  do teste lia o piso. Troca: classificar pelo conjunto (`~ '\mempresas_de_admin\M'`), que vale nas duas formas (com e sem
  piso) — igual força (a mesma partição das tabelas antes e depois), e a parada de repouso entre lotes fica verde.

### 4.2 Os chamadores (A-censo/chamadores.md)

Nenhum chamador real fora das próprias peças. A divergência do fato 6 (7.761 chamadas históricas de `rpc/papel_atual`) é o
`lerPapel()` de antes da F67; Δ 0 com o app no ar. A janela T0→T1 tem de dar o mesmo número.

### 4.3 Comentários e frases (A-censo/comentarios.md · frases-vivas.md)

- `src/**` (fora de teste): 66 linhas em 33 arquivos; H (descreve hoje, muda) 54 · X (história datada, fica) 6 · D (dúvida) 2
  · código 4 (`rpc.ts:211` e os três de `database.ts`). Já defasados ANTES da F72B (descrevem o piso de leitura, que a F72
  tirou, ou o `e_dev()`, que a F67 tirou): `papeis.ts:10`, `queries/dev.ts:39/47`, `recorte-leitura.ts:20`,
  `recorte-filiais.ts:27` — corrigidos aqui (só comentário). `CLAUDE.md` aninhados: `src/lib/auth/CLAUDE.md` (5 linhas) e
  `supabase/CLAUDE.md` (5).
- Docs vivos: as candidatas da ordem em descrição de hoje (H): `pisos de cargo`/`24 pisos` em `ARQUITETURA.md:121`,
  `src/lib/auth/CLAUDE.md:136`, `supabase/CLAUDE.md:25` → reescritas; as citações datadas (X) contadas em `CITACOES`.

## 5. A janela e a contração (decisão 8)

A `0258` (`drop function` de `e_admin()`, `pode_escrever()`, `papel_atual()`, nessa ordem; sem `if exists`, sem `cascade`;
`lock_timeout` 2 s; `notify pgrst` dentro) roda no CI e no ensaio na ordem da cadeia. Em produção, a última coisa: merge →
deploy (`/api/saude` = `1.85.0` + o commit do merge) → prova estática no SHA do merge (`git grep` de chamada às três em
`src/**`, `scripts/**` e `.github/**` fora de teste, roteiro, rollback, citação histórica e instrumento de medição — o
`scripts/perf/conta-a-conta.mjs` e o `scripts/db/mutacoes.mjs` citam as três no SQL de prova, de propósito; o comando é o do
RUNBOOK, Anexo F72B = 0) → T0 (`instrumentos.sql`
bloco 6, só DEPOIS do deploy) → ≥ 30 min (timer em segundo plano) → T1: Δ = 0 das três em `authenticated`, `service_role` e
`anon` (o histórico de `papel_atual` igual: 7.761 se nada mudar), `dealloc` e `stats_reset` iguais → releitura imediatamente
antes do apply → apply com o texto exato do arquivo (md5) → os checks. Se a janela não fecha: identificar o chamador por papel
e forma normalizada (sem dado), repetir UMA vez; se ainda não fechar, a `0258` fica pendente em produção com o comando no
topo do relatório (as 24 sem piso são estado válido; a sonda de deriva acusa a diferença do arquivo em 24 h — registrar).

## 6. A regra de substituição (decisão 9) — escrita ANTES de qualquer reescrita

Cada troca vai para a tabela do relatório (arquivo:linha, antes, depois, por que igual ou mais forte). Nunca mais fraca:
uma asserção que provava "o cargo X faz/não faz Y" continua provando isso, agora POR EMPRESA ou pelo COMPORTAMENTO da policy.

| tipo (classe do censo) | antes | depois | por que igual ou mais forte |
|---|---|---|---|
| F — sessão de uma empresa | `select public.e_admin()` | `select public.e_admin_na(<empresa>)` — `<empresa>` = `public.empresa_legada()` no roteiro de empresa só; a variável da empresa da fixture no de duas | com uma membership por empresa, `e_admin()` = `e_admin_na(a empresa dela)`; o `_na` ainda distingue a outra empresa (mais forte) |
| F — `pode_escrever()` | `public.pode_escrever()` | `public.pode_escrever_na(<empresa>)` | idem |
| F — `papel_atual()` como "o cargo da conta" | `public.papel_atual()` | `public.papel_na_empresa(<empresa>)` | idem; a plataforma: `papel_na_empresa` dá `'dev'` em toda empresa que existe (`0185`), como `papel_atual` dava `'dev'` |
| F — "tem cargo em ALGUMA empresa" (P7 de `cargo_por_empresa.sql`) | `papel_atual() is not null` | `exists (select 1 from public.empresas e where public.papel_na_empresa(e.id) is not null)` | é a definição de "não nulo em alguma empresa" pelos corpos vivos (`papel_atual` = o mais forte das ativas, ou `'dev'` da plataforma) — a mesma partição de contas |
| F — "admin em alguma empresa" | `e_admin()` | `cardinality(array(select public.empresas_de_admin())) > 0` | B ⇒ A e, com o conjunto não vazio, A (a prova do §3 nos dois sentidos para "alguma empresa") |
| F — escrita aceita/recusada | `e_admin()` como oráculo da escrita | a ESCRITA de verdade sob as claims: `insert`/`update` aceito, ou recusado com **42501**, numa subtransação desfeita | é o comportamento da policy viva — mais forte que perguntar à função |
| P — policy de fixture com o piso | `using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))` | `using (empresa_id = any (array (select public.empresas_de_admin())))` | é a forma de produção depois da F72B |
| N — classificação por texto de policy | `qual ~ '\me_admin\M'` / `ilike '%e_admin%'` | `qual ~ '\mempresas_de_admin\M'` (classe pelo conjunto) | a mesma partição nas duas formas (com e sem piso); fronteira de palavra — sem ela `empresas_de_admin` casa com `e_admin` |
| N — lista de nomes de função esperados no catálogo | `'e_admin'`, `'pode_escrever'`, `'papel_atual'` na lista do que EXISTE | saem da lista do que existe e entram na do que NÃO existe (asserção invertida) | a ausência é afirmada, não esquecida |
| Ch — comentário que descreve hoje | "o piso `e_admin()` …" | a forma de hoje, ou "até a F72B (0254–0257) …" | só comentário |
| Cx — comentário datado | — | fica | é história |
| roteiro de ROLLBACK (depois da cadeia de desfaz) | chamadas às três | ficam | o `F72B-desfaz.sql` (primeiro da cadeia) as recria |

## 7. As treze decisões

1. **Os lotes.** `0254` vocabulário I (`unidades_apelidos`, `tipos_item`, `motivos` — 7) · `0255` vocabulário II
   (`kits_modelos`, `filiais` — 6) · `0256` registros e vínculos (`relatorios_gerados`, `import_logs`, `eventos_admin` — 4) ·
   `0257` cadastros e movimento (`colaboradores`, `itens`, `anotacoes`, `pendencias_item` — 7) · `0258` a contração. Total 24.
   Cada lote: classe ADITIVA, um par `set lock_timeout = '2s'` … `reset lock_timeout;`, só `alter policy … using|with check`,
   sem `begin`/`commit`. O repouso entre lotes é estado VÁLIDO (o piso é redundante; uma policy com e outra sem dá a mesma
   decisão) — provado na mesa (§8) com a troca do 10e/10f declarada.
2. **A forma final de cada uma:** §2, derivada do catálogo vivo, conferida por igualdade de texto normalizado na mesa.
3. **A classe.** As cinco ADITIVA — o classificador (`node scripts/db/classificar-migration.mjs --censo`) dá ADITIVA a todas
   (a `0193` também era ADITIVA: `drop function` não toca dado).
4. **O rollback.** `supabase/rollback/F72B-desfaz.sql`: `set lock_timeout = '2s'`; `create or replace function` das três na
   ordem `papel_atual` → `e_admin` → `pode_escrever` (corpo de função SQL é validado no `create`: a chamada precisa existir),
   com o corpo, os atributos e o `search_path` byte a byte do `pg_get_functiondef` vivo (= os arquivos `0225` e `0072`);
   `revoke all … from public, anon` e `grant execute … to authenticated` (o EXECUTE de `service_role` vem do privilégio
   padrão nos bancos vivos e não existe no CI — não se concede nem se revoga à mão); o `comment on function` de cada uma;
   `reset lock_timeout`; `notify pgrst, 'reload schema'`; depois o piso de volta às 24, na ordem INVERSA dos lotes
   (`0257` → `0254`) e, dentro do lote, a inversa da migration, cada lote no seu par de `lock_timeout`. Idempotente de
   qualquer estado (`create or replace` sobre a função igual é o mesmo catálogo; `alter policy` com o texto de antes também).
   Só catálogo; não toca o ledger. É o PRIMEIRO rollback de toda cadeia, imediatamente antes de cada `F72-desfaz.sql`
   (f62…f72); os roteiros que reconstroem a cadeia (`f68b`, `f69`, `f70`) reaplicam `0254`–`0258` logo depois da `0253`.
   Ensaio: `supabase/tests/f72b_rollback.sql` (do estado final; do intermediário com dois lotes e sem a `0258`; do antes;
   a impressão do catálogo e dos corpos igual à de antes da `0254`). Trava de disco: `rollback-f72b.test.ts`.
5. **A inversão dos catálogos.**
   - `catalogo_policies.sql` 6a: de `ilike '%papel_atual%'` para `~ '\m(e_admin|pode_escrever|papel_atual)\('` em `public` e
     `storage` (e as duas que sempre pertenceram ao conjunto do piso não voltam com outro nome: `e_dev`).
   - NOVA 6a-quinquies: as 24, por nome, com a classe numa LISTA ÚNICA (`k_cargo_por_conjunto`: `'tabela / policy:admin|escrita'`),
     cada uma com o texto EXATO (`qual`/`with_check` do comando) por igualdade com a forma do conjunto; `admin reabre` com o
     texto inteiro (o par e o `status`).
   - `k_recorte_classe` perde `e_admin:` e `pode_escrever:` (a 16b reprovaria entrada de função que não existe); a classe das
     24 na 16a passa a vir da lista única (`k_cargo_por_conjunto`), não da árvore; NENHUMA entrada genérica `empresas_de_admin:`
     — policy fora da lista que cite só um conjunto continua "sem classe" e reprova.
   - `k_piso_cargo` vira `k_leitura_por_cargo` (o nome diz o que ela é agora: a leitura de `eventos_admin`, `import_logs` e
     `_bkp_relatorios_gerados_f6a` decidida pelo cargo — as duas primeiras por `empresas_de_admin()`, a terceira por
     `e_dev_na(empresa_legada())`).
   - `v_f_sem := 'public.e_admin()'::regprocedure` (as árvores sintéticas das asserções da doutrina) troca para
     `'public.e_plataforma()'::regprocedure` — outra função sem argumento que existe; a asserção é sobre a FORMA da árvore.
   - 16a fica (nada se afrouxa). `catalogo_secdef.sql` e o catálogo de funções: `e_admin()`, `pode_escrever()`,
     `papel_atual()` e `e_dev()` AUSENTES (`to_regprocedure … is null`); as `security definer` de `public` em 89; as funções
     de `public` em 143.
6. **A trava de mesa.** `src/lib/validators/cargo-sem-empresa-f72b.test.ts` (molde `using-true-f72.test.ts`): em migration de
   número > `0258`, nenhum comando EXECUTADO (lexer do classificador: comentário e corpo guardado não contam; `do` conta)
   `create [or replace] function` de `e_admin`/`pode_escrever`/`papel_atual`/`e_dev` (caixa, espaços, com/sem `public.`,
   aspas) nem `alter function … rename to` um desses nomes. Passa hoje; a sabotagem C prova que reprova; comentário com o
   mesmo texto não reprova. O LIMITE declarado: `execute` dinâmico não é visto — a rede é o catálogo de funções (CI).
7. **O conta a conta f72b** (`scripts/perf/conta-a-conta.mjs`, bloco `do $f72b$`, molde F72/F67B, modelo fechado: validador
   byte a byte, sabotagem só no ensaio, só contagem, `transaction_read_only`, termina em `raise exception 'F72B_CONTA %'`).
   Universo: cada conta (todo perfil com conta no Auth, mais a sessão sem conta) × cada uma das 24 (lidas por NOME) × cada
   expressão (`qual`/`with_check` do comando: 31) × cada valor de chave (`empresa_id` ∈ as empresas ∪ uma ausente; em `admin
   reabre`, também `filial_id` ∈ as filiais ∪ uma ausente e `status` ∈ {aberta, resolvida}). Para cada avaliação, com as
   claims da conta, três valores no MESMO bloco: a policy VIVA (`pg_get_expr` de `pg_policy`), o texto COM piso e o texto
   SEM piso (os dois escritos no instrumento). Comparações: viva × sem (a prova EMULADA, enquanto a policy ainda tem o piso),
   viva × com (a prova REAL, depois do lote), com × sem (os oráculos entre si), e a viva FORA das duas formas (texto
   normalizado) — tudo tem de dar 0, e o universo tem de ser 24/31. Fases `f72b-antes` (antes de um lote) e `f72b-depois`
   (depois) — o mesmo bloco serve às duas, porque no meio da cadeia há policy com e sem piso. Só ANTES da `0258` (o texto com
   piso chama `e_admin()`); depois dela a prova é catálogo + smoke + conferidor + checagens. A SABOTAGEM D (só no ensaio): o
   valor vivo da 1ª avaliação invertido — viva × sem e viva × com TÊM de divergir. Teste de mesa em `conta-a-conta.test.mts`.
8. **A janela e a contração:** §5.
9. **A regra de substituição:** §6.
10. **O injetor.** As 38 mutações que citam as três: as 15 P reescritas para o texto de hoje mantendo a sabotagem (ex.: "a
    auditoria visível a quem escreve" = `admin le auditoria` com `empresas_de_escrita()` em vez de `empresas_de_admin()`), com a
    prova por fronteira de palavra; as 7 F reescritas contra a família por empresa ou contra o comportamento (nenhuma apagada
    por ter parado de aplicar); as 16 N ficam (comentário no corpo de outra função ou descrição). Novas: `f72b-e-admin-volta`
    (recria `e_admin()` e a põe de volta numa policy de escrita → 6a e o catálogo de funções), `f72b-admin-com-escrita`
    (uma das 20 com `empresas_de_escrita()` → 16a e 6a-quinquies), `f72b-admin-com-membro` (com `empresas_do_membro()` → 16a
    e 6a-quinquies), `f72b-reabre-sem-par` (`admin reabre` sem o par → 6a-quinquies). Teto exato: 253 → N (medido depois da
    reescrita, no `mutacoes.test.mts`).
11. **As frases revogadas** (`docs-vivos.test.ts`, `REVOGADAS`, com o porquê e `0254`–`0258`): `pisos de cargo` (os 24 saíram;
    as citações datadas — MATRIZ, prompts/README, RUNBOOK — CONTADAS em `CITACOES`), `so vive dentro de e_admin()` (a forma do
    `supabase/CLAUDE.md`), e as que o censo mostrar em descrição de hoje depois da reescrita. Nunca uma frase que descreve hoje
    em `CITACOES`.
12. **Os tipos.** As três saem de `src/lib/types/database.ts` à mão (molde F67: hand-fix datado no PR), a entrada `papel_atual`
    sai de `src/lib/supabase/rpc.ts`, `linhas-tipos.test.ts` troca a RPC de prova para uma que existe (`papel_na_empresa`, com
    argumento); `db:types:diff` 133 → 130; depois da contração em produção, `generate_typescript_types` confere o bloco
    (md5 do bloco `Functions`, sem `cp` cego — memória "tipos pelo MCP").
13. **A versão.** `1.85.0` (fase → MINOR). Registry em linguagem de operador, sem nome de cliente, duas frases honestas: as
    permissões de cadastro, edição e auditoria passam a ser conferidas só pela empresa de cada pessoa; quem administra,
    opera ou consulta continua com o mesmo acesso, e a verificação antiga, que olhava o cargo sem a empresa, sai do sistema.

## 8. A mesa (PGlite, PG 17.5) — já medido

- A cadeia `base-0253` + `0254`…`0257` aplica; a `0258` aplica limpa sobre a `0257` (o `drop` não acha policy dependente).
- Depois da `0257`: 0 policies citam as três (regex de palavra); os textos do §2 (`C-mesa/formas-0257.txt`).
- Os quatro roteiros de isolamento em cada parada (`C-mesa/paradas-lotes.txt`): `0253`, `0254`, `0255` 240/240 verdes;
  `0256`, `0257`: `isolamento_tenant` 10e/10f vermelhos pela classificação (§4.1) — refazer depois da troca; e a parada
  `0258` depois da reescrita dos roteiros (o catálogo invertido só vale no estado final — escrito aqui).

## 9. A ordem dos commits (a da ordem)

(0) este PLAN e os censos · (1) as travas vermelhas (catálogos invertidos, a trava de mesa, `docs-vivos`, `f72b_rollback`) ·
(2) o instrumento conta a conta + o censo de chamadores com teste de mesa · (3) `0254`–`0257`, um commit cada, com `npm run
db:lock` · (4) `0258` com `db:lock` · (5) `F72B-desfaz.sql` + a cadeia · (6) roteiros, um commit por roteiro grande · (7) o
injetor · (8) testes de `src/`, `rpc.ts`, `database.ts` · (9) comentários por área · (10) docs, um commit por documento
grande · (11) a versão. Pushes agrupados; PR em rascunho no primeiro push que precisa de CI.

## 10. O SHA congelado

(preenchido na Frente F, depois da revisão adversarial: o último commit de código; depois dele só `docs/**`, `CLAUDE.md`
aninhados e `CHANGELOG.md`.)

**`42f82f5b`** (10/12/2026) — o último commit que toca `supabase/`, `src/` ou `scripts/`: as correções da revisão adversarial
(a trava de mesa, a mutação `f72b-e-admin-volta-funcao`, a 1e de `catalogo_secdef.sql` e três comentários) sobre o `d5e31e15`
revisado. Depois dele, só `docs/**`. As migrations `0254`–`0258` não mudaram desde os commits delas (`ae6cfc8e` … `176fd167`).
