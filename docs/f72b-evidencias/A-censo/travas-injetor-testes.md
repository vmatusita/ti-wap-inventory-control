# Censo do injetor e dos testes — as três funções do cargo sem empresa (F72B)

Funções: `e_admin()`, `pode_escrever()`, `papel_atual()`. Escopo do censo: o que vai quebrar ou ficar falso quando as migrations 0254–0257 tirarem o piso das 24 policies e a 0258 apagar as três funções. Nenhum banco foi consultado; só arquivos do repositório.

## Método

**Parte 1 — `scripts/db/mutacoes.mjs`.** O catálogo foi lido pelo próprio módulo (`import` do `MUTACOES` e do `QUARENTENA`, 253 ativas + 2 em quarentena = 255 entradas), e cada entrada foi serializada em `id`, `roteiro`, `derruba`, `porque`, `sql` e `prova.sql`. Ocorrências contadas com fronteira de palavra (`\b`, equivalente a `grep -w`, que trata `_` como caractere de palavra): `pode_escrever_filial`, `empresas_de_admin` e `e_admin_na` NÃO contam. A classe de cada mutação vem da ocorrência dentro de `sql`/`prova` (não da descrição `porque`):

- **F** — o `sql` ou a `prova` chama a função como executável (`public.e_admin()`, `create or replace function public.papel_atual()`, `grant … on function …`, `pg_get_functiondef('…'::regprocedure)`).
- **P** — o `sql` reescreve uma POLICY cujo texto carrega o piso (`alter policy … using (select public.pode_escrever())` etc.).
- **N** — só cita o nome: comentário SQL dentro do corpo de uma função que não é o alvo, texto de descrição (`porque`), ou prova que só lê texto.

**Parte 2 — testes e scripts.** Escopo: `scripts/db/mutacoes.test.mts`, `scripts/**/*.{ts,mts,mjs}` (exceto `mutacoes.mjs`) e `src/**/*.test.*` / `*.dom.test.*`. Fora do escopo: o código de aplicação em `src/` que não é teste (actions, components, queries), porque o pedido restringe a testes. Cada ocorrência de palavra foi lida no contexto (`grep -onw`, 115 ocorrências). Classes: **F** chama a função no banco; **L** lista histórica ou string esperada; **T** texto analisado (fixture, arquivo lido do disco, asserção sobre SQL); **C** comentário, título ou mensagem.

**Contagem por função em `mutacoes.mjs` (arquivo inteiro, 5321 linhas).** Ocorrências de palavra: `e_admin` 17, `pode_escrever` 12, `papel_atual` 30. Separação comentário × código × prosa é aproximada (heurística: linha `//`, `*` ou `--` = comentário; texto de `porque`/string = prosa; o resto = código SQL/JS): `e_admin` 0 / 14 / 3; `pode_escrever` 0 / 11 / 1; `papel_atual` 5 / 14 / 11.

## Parte 1 — mutações que citam as três funções

Das 255 entradas, 38 citam uma das três em `sql`, `prova` ou `porque`. A quarentena (2 entradas) não cita nenhuma.

| id | roteiro | derruba | classe | o que faz (1 linha) | destino |
|---|---|---|---|---|---|
| rls-lancamento-de-item-confere-papel-e-esquece-filial | papeis_rls.sql | 2e | P | policy "operador lanca" (lancamentos_item) com piso `pode_escrever()` em AND | reescrever para o texto pós-F72B, sem piso |
| rls-edicao-de-ativo-confere-papel-e-esquece-filial | papeis_rls.sql | 2g | P | policy "operador atualiza" (ativos) com `using`/`with check` = só `pode_escrever()` | reescrever para o texto pós-F72B |
| rls-auditoria-visivel-a-quem-escreve | papeis_rls.sql | 3f | P | policy "admin le auditoria" troca o piso `e_admin()` por `pode_escrever()`; prova TEXTO `like '%e_admin%'` | reescrever; trocar prova por fronteira de palavra (ver riscos) |
| rls-trilha-do-import-visivel-a-quem-escreve | papeis_rls.sql | 3e | P | policy "leitura operador" (import_logs) passa a `pode_escrever()`; prova TEXTO `like '%e_admin%'` | reescrever; idem prova |
| rls-bucket-de-backup-visivel-a-quem-escreve | papeis_rls.sql | 6e | P | storage.objects "backups-import leitura operador" com `pode_escrever()`; prova TEXTO `like '%e_admin%'` | reescrever; idem prova |
| dev-trigger-deixa-conceder-cargo-por-update-direto | cargo_dev.sql | 2h | N | corpo de `profiles_guarda_dev`; único hit é comentário SQL | fica (comentário não quebra o corpo) |
| destrutivo-guarda-do-acervo-aceita-update | dev_destrutivo.sql | 2i, 2k | N | corpo de `guarda_acervo`; hit só em comentário SQL | fica |
| destrutivo-guarda-do-acervo-aceita-delete | dev_destrutivo.sql | 2j, 2l, 2m, 13c | N | idem, para o DELETE | fica |
| destrutivo-marca-de-forcado-gravavel-por-qualquer-caminho | dev_destrutivo.sql | 2f, 2n | N | idem, marca de forçado | fica |
| catalogo-force-row-level-security-ligado | catalogo_policies.sql | 4-bis | N | `force row level security` em motivos; `papel_atual` só na descrição | fica |
| catalogo-storage-decide-so-por-bucket | catalogo_policies.sql | 7 | N | policy de storage decidida só por bucket; prova TEXTO `not ilike '%papel_atual%'` (continua verdadeira) | fica |
| catalogo-security-definer-com-search-path-solto | catalogo_secdef.sql | 3 | F | `alter function public.e_admin() reset search_path` e prova `pg_proc … 'public.e_admin()'::regprocedure` | sai com a função, ou trocar o alvo por `e_admin_na(uuid)` se a classe "definer sem search_path" deve seguir coberta (verificar que é security definer) |
| catalogo-security-definer-executavel-por-anon | catalogo_secdef.sql | 4a | F | `grant execute on function public.papel_atual() to anon`; prova `has_function_privilege` sobre `papel_atual()` | reescrever para `papel_na_empresa(uuid)` (definer que fica; a assinatura muda) |
| guarda-acervo-aceita-forcado-fora-da-janela | restauracao.sql | 5a | N | corpo de `guarda_acervo`; hit só em comentário SQL | fica |
| doutrina-funcao-sem-argumento-solta | catalogo_policies.sql | 12 | P | policy "admin apaga" (filiais) passa a `using (public.e_admin())` sem o `select` | reescrever: alvo vira conjunto sem argumento que fica (`empresas_de_admin()`), a doutrina continua valendo |
| doutrina-array-sobre-funcao-que-nao-devolve-conjunto | catalogo_policies.sql | 14 | P | policy "leitura operador" (profiles) com piso `papel_atual()` + `array(select auth.uid())` | reescrever para o texto pós-F72B |
| f62-ponte-esquece-arquivado | cargo_equivalencia.sql | 1, 2 | F | `create or replace function public.papel_atual()` sem a checagem de conta arquivada; prova `pg_get_functiondef('public.papel_atual()')` | sai com `papel_atual`; cobertura migra para `papel_na_empresa` (verificar que a guarda de arquivada existe lá) |
| f62-ponte-esquece-inativo | cargo_equivalencia.sql | 1, 2 | F | `papel_atual()` sem a checagem de membership ativa | sai com `papel_atual`; migrar para `papel_na_empresa` (verificar) |
| f62-ponte-responde-pela-empresa-errada | cargo_equivalencia.sql | 1, 2, 5 | N | sql e prova são de `papel_na_empresa`; `papel_atual` só na descrição | fica |
| f62-guarda-do-dev-em-membros-neutralizada | cargo_dev.sql | 2h-membros | N | corpo de `membros_guarda_dev`; hit só em comentário SQL | fica |
| f62-guarda-de-profiles-esquece-a-membership | cargo_dev.sql | 8c | N | corpo de `profiles_guarda_dev`; comentário | fica |
| f62-guarda-de-profiles-aceita-a-escrita-antiga | cargo_dev.sql | 8d | N | idem | fica |
| f62-membros-com-force-rls | catalogo_policies.sql | 4-bis | N | `force row level security` em membros; descrição cita o piso até a 0251 | fica |
| f63-lote1-sem-coluna | catalogo_policies.sql | 15b | P | policy "operador anota" (anotacoes) `with check (select pode_escrever())` | reescrever para o texto pós-F72B |
| f66-termo-sai-da-leitura | isolamento_tenant.sql | 10a | P | re-põe `(select papel_atual()) is not null` como única condição de leitura em ativos | reescrever: o piso não existe mais; a mutação vira leitura sem recorte (verificar contra 10a) |
| f66-termo-em-or | catalogo_policies.sql | 16a | P | policy de motivos com `papel_atual() is not null or …` (OR) | reescrever para o texto pós-F72B |
| f66-admin-com-empresas-do-membro | catalogo_policies.sql | 16a | P | policy de motivos com `(select e_admin()) and empresa_id = any(…)` | reescrever: piso `e_admin()` vira `empresas_de_admin()` (conjunto que fica) |
| f66-escrita-confere-papel-e-esquece-tenant | isolamento_tenant.sql | 10g, 10g-bis | P | `with check (select pode_escrever())` em operadores; sem o recorte de empresas | reescrever: o check pós-F72B usa `empresas_de_escrita()`; a mutação passa a tirar esse recorte |
| f67-piso-num-corpo | cargo_por_empresa.sql | Qa, P5 | F | corpo de `pode_escrever_filial(smallint)` ganha `if public.e_admin() then` | sai com `e_admin`: a classe (piso dentro de corpo) deixa de existir; cobertura cross-filial fica nas mutações de `empresas_de_escrita` |
| f67b-degenerado-de-qualquer-admin | storage_por_empresa.sql | D2 | F | corpo de `pode_escrever_termo(uuid, uuid[])` com ramo `then public.e_admin()` | reescrever: o ramo vira `empresas_de_admin()` não vazio (conjunto que fica) |
| f67b-backup-sem-empresa-gravavel-pela-plataforma | storage_por_empresa.sql | B6 | P | storage.objects "backups-import insere operador" `with check (… select e_admin())` | reescrever para o texto pós-F72B |
| f67b-realtime-select-sem-recorte | catalogo_policies.sql | 9d | P | policy "leitura operador" (anotacoes) com `(select papel_atual()) is not null` | reescrever: vira leitura sem recorte (`using (true)`), mesma classe do 10a |
| f69b-piso-sem-ramo-da-plataforma | plataforma_sem_membership.sql | P2d, P3c, P3d, P3e | F | corpo de `papel_atual()` perde o ramo da plataforma; prova `pg_get_functiondef('public.papel_atual()')` | sai com `papel_atual`; PENDÊNCIA: confirmar que `papel_na_empresa`/`empresas_do_membro` cobrem a plataforma sem membership |
| f69b-membros-aceita-a-conta-da-plataforma | plataforma_sem_membership.sql | P8a, P8b | N | corpo de `membros_guarda_dev`; comentário SQL | fica |
| f72-piso-volta-em-tipos-item | catalogo_policies.sql | 6a, 6a-quater | P | reinstala piso `papel_atual()` na leitura de tipos_item; prova TEXTO `like '%papel_atual%'` | reescrever: não há piso após F72B; PENDÊNCIA de desenho (reinstalar uma conjunção de conjunto, ou sair se o 6a já cobre) |
| f72-empresas-do-membro-esquece-arquivado | papeis_rls.sql | 4n-c, 4n-d | N | corpo de `empresas_do_membro` (sem hit); descrição cita o piso até a F72 | fica |
| f72-equivalencia-sem-arquivado-na-grade | cargo_por_empresa.sql | P7 | N | sem hit no sql; descrição cita `papel_atual()` | fica |
| f72-auditoria-lida-pelo-recorte | catalogo_policies.sql | 16a | N | sem hit no sql/prova; descrição cita `e_admin()` (classe da leitura da trilha) | fica |

**Contagem Parte 1 (38 mutações citando):** F = 7 · P = 15 · N = 16 · total 38. Quarentena: 0.

Lista das F: catalogo-security-definer-com-search-path-solto, catalogo-security-definer-executavel-por-anon, f62-ponte-esquece-arquivado, f62-ponte-esquece-inativo, f67-piso-num-corpo, f67b-degenerado-de-qualquer-admin, f69b-piso-sem-ramo-da-plataforma.

## Riscos encontrados no injetor

1. **Prova por substring casa `empresas_de_admin`.** `like '%e_admin%'` é verdadeiro para `empresas_de_admin` (…`de_admin`). Afeta as provas de rls-auditoria, rls-trilha-do-import e rls-bucket (linhas 227, 245, 263 de `mutacoes.mjs`), e também `conta-a-conta.mjs:128`, `:1056` e `conta-a-conta.test.mts:368`. Depois da F72B a prova pode passar a dar falso positivo. Trocar por `like '%e_admin()%'` ou por fronteira de palavra.
2. **Mutações F apontam para funções que somem.** As sete F não rodam após a 0258 (o `alter function`, o `grant`, o `create or replace` e o `pg_get_functiondef` falham).
3. **Mutações P reescrevem policies que a F72B altera.** As 15 P precisam de texto-alvo novo, senão o `alter policy` do roteiro não aplica (o catálogo é a fonte).
4. **Rollback F72 fica inviável após a 0258.** O `supabase/rollback/F72-desfaz.sql` (checado por `rollback-f72.test.ts:73,153`) restaura o piso com `papel_atual()`, função que não existirá mais.

## Parte 2 — testes e scripts (escopo: scripts/**, src/**/*.test.* e *.dom.test.*)

Ocorrências de palavra: 115, em 26 arquivos. Contagem por classe (linha da tabela): F = chama no banco; L = lista histórica ou string esperada; T = texto analisado; C = comentário ou mensagem.

| arquivo:linha | função | trecho (≤110, sem crases) | classe | destino |
|---|---|---|---|---|
| scripts/db/corpo-vigente.mjs:202 | papel_atual | * @param {string} assinatura ex. 'public.pode_escrever_filial(smallint)' ou 'papel_atual' | C | fica |
| scripts/db/corpo-vigente.mjs:253 | pode_escrever | * @param {string} assinatura 'public.pode_escrever_filial(smallint)', 'pode_escrever()' | C | fica |
| scripts/db/corpo-vigente.mjs:254 | papel_atual | *   ou só 'papel_atual'. Com os tipos, desambigua sobrecarga; sem eles, exige que a | C | fica |
| scripts/db/corpo-vigente.test.mts:104 | papel_atual | 'public.papel_atual()', | L | reescrever: assinatura que fica (papel_na_empresa) — a derrubada faz corpoVigente devolver vazio |
| scripts/db/corpo-vigente.test.mts:105 | e_admin | 'public.e_admin()', | L | reescrever: assinatura que fica |
| scripts/db/corpo-vigente.test.mts:107 | pode_escrever | 'public.pode_escrever()', | L | reescrever: assinatura que fica |
| scripts/db/corpo-vigente.test.mts:137 | e_admin | const { sql } = corpoVigente('public.e_admin()', RAIZ) | T | reescrever: corpoVigente(e_admin) lê o disco e perde a definição após o drop 0258 |
| scripts/db/corpo-vigente.test.mts:156 | pode_escrever | expect(trocarNoCorpo(corpo, 'pode_escrever_filial(fid)', 'pode_escrever()')).toContain( | T | fica (fixture de texto, nada chama o banco) |
| scripts/db/corpo-vigente.test.mts:157 | pode_escrever | 'return public.pode_escrever();', | T | fica (fixture de texto) |
| scripts/db/diff-tipos.test.mts:73 | papel_atual | papel_atual: { | T | fica (fixture de conjunto) |
| scripts/db/diff-tipos.test.mts:118 | papel_atual | expect([...c.funcoes].sort()).toEqual(['apagar_usuario', 'papel_atual', 'pode_escrever_filial']) | L | fica se for fixture; PENDÊNCIA conferir se o esperado vem do banco |
| scripts/db/diff-tipos.test.mts:166 | papel_atual | const banco = { ...vazio(), funcoes: new Set(['papel_atual', 'empresa_atual']) } | T | fica (fixture) |
| scripts/db/diff-tipos.test.mts:167 | papel_atual | const repo = { ...vazio(), funcoes: new Set(['papel_atual']) } | T | fica (fixture) |
| scripts/db/diff-tipos.test.mts:174 | papel_atual | const banco = { ...vazio(), relacoes: new Set(['ativos']), funcoes: new Set(['papel_atual']) } | T | fica (fixture) |
| scripts/db/diff-tipos.test.mts:178 | papel_atual | funcoes: new Set(['papel_atual', 'so_em_producao']), | T | fica (fixture) |
| scripts/db/mutacoes.test.mts:110 | papel_atual | // leitura numa policy de escrita (16a). As 15 mutações que citavam papel_atual dentro de policy foram lidas u | C | fica (comentário; reescrever ao mexer no injetor) |
| scripts/db/mutacoes.test.mts:164 | papel_atual | // papel_atual, as quatro de conjunto, e_plataforma, a guarda do dev em membros, as RPCs de | C | fica |
| scripts/db/mutacoes.test.mts:477 | pode_escrever | expect(m.sql).toContain('pode_escrever()') | T | reescrever junto com a mutação rls-edicao (P): a asserção confere o texto pode_escrever() |
| scripts/db/predicado-policies.test.mts:53 | papel_atual | mig('create policy "p" on public.t for select to authenticated using ((select public.papel_atual()) is not nul | T | fica (fixture de policy) |
| scripts/db/predicado-policies.test.mts:203 | e_admin | expect(r2('public.e_admin()')).toEqual(['e_admin']) | T | fica (fixture do analisador) |
| scripts/db/predicado-policies.test.mts:203 | e_admin | expect(r2('public.e_admin()')).toEqual(['e_admin']) | T | fica (fixture do analisador) |
| scripts/db/predicado-policies.test.mts:210 | e_admin | const a = analisarPredicado("bucket_id = 'termos' and (select public.e_admin())") | T | fica (fixture) |
| scripts/db/predicado-policies.test.mts:217 | e_admin | '(select public.e_admin())', | T | fica (fixture) |
| scripts/db/predicado-policies.test.mts:218 | papel_atual | '(select public.papel_atual()) is not null', | T | fica (fixture) |
| scripts/docs/docs-vivos.test.ts:65 | papel_atual | // nome da fase e continua em frases verdadeiras) nem 'papel_atual() is not null' (continua viva como guarda d | C | fica |
| scripts/perf/conta-a-conta.mjs:21 | e_admin | //      a CLASSE da leitura (a policy de SELECT por 'e_admin()' → 'empresas_de_admin()'; a do piso 'papel_atua | C | fica |
| scripts/perf/conta-a-conta.mjs:21 | papel_atual | //      a CLASSE da leitura (a policy de SELECT por 'e_admin()' → 'empresas_de_admin()'; a do piso 'papel_atua | C | fica |
| scripts/perf/conta-a-conta.mjs:26 | pode_escrever | //      e, por membership, 'pode_escrever()' = legada ∈ 'empresas_de_escrita()' e 'e_admin()' = legada ∈ | C | fica |
| scripts/perf/conta-a-conta.mjs:26 | e_admin | //      e, por membership, 'pode_escrever()' = legada ∈ 'empresas_de_escrita()' e 'e_admin()' = legada ∈ | C | fica |
| scripts/perf/conta-a-conta.mjs:128 | e_admin | case when bool_or(p.qual ilike '%e_admin%') then 'empresas_de_admin' else 'empresas_do_membro' end as fn, | T | reescrever: ilike %e_admin% casa empresas_de_admin (falso positivo); trocar por fronteira de palavra |
| scripts/perf/conta-a-conta.mjs:129 | e_admin | case when bool_or(p.qual ilike '%e_admin%') then 'e_admin' else 'papel_atual' end as piso | T | reescrever junto com a linha 128 |
| scripts/perf/conta-a-conta.mjs:129 | e_admin | case when bool_or(p.qual ilike '%e_admin%') then 'e_admin' else 'papel_atual' end as piso | T | reescrever junto com a linha 128 |
| scripts/perf/conta-a-conta.mjs:129 | papel_atual | case when bool_or(p.qual ilike '%e_admin%') then 'e_admin' else 'papel_atual' end as piso | T | reescrever junto com a linha 128 |
| scripts/perf/conta-a-conta.mjs:158 | pode_escrever | if coalesce(public.pode_escrever(), false) is distinct from (v_emp in (select public.empresas_de_escrita())) t | F | reescrever: oráculo chama pode_escrever() no banco; trocar pela família por empresa (pode_escrever_na) ou sair |
| scripts/perf/conta-a-conta.mjs:161 | e_admin | if coalesce(public.e_admin(), false) is distinct from (v_emp in (select public.empresas_de_admin())) then | F | reescrever: chama e_admin(); trocar por e_admin_na(empresa) |
| scripts/perf/conta-a-conta.mjs:173 | e_admin | v_piso := case v_pisos[v_k] when 'e_admin' then coalesce(public.e_admin(), false) | F | reescrever: piso e_admin/papel_atual sai do oráculo (F72B) |
| scripts/perf/conta-a-conta.mjs:173 | e_admin | v_piso := case v_pisos[v_k] when 'e_admin' then coalesce(public.e_admin(), false) | F | reescrever: piso e_admin/papel_atual sai do oráculo (F72B) |
| scripts/perf/conta-a-conta.mjs:174 | papel_atual | else public.papel_atual() is not null end; | F | reescrever: piso papel_atual sai do oráculo (F72B) |
| scripts/perf/conta-a-conta.mjs:229 | papel_atual | // A F67 tira o cargo da PONTE ('papel_atual()' = a membership na legada) e o põe nas formas POR EMPRESA | C | fica |
| scripts/perf/conta-a-conta.mjs:306 | papel_atual | if public.papel_atual() is distinct from v_oraculo then | F | reescrever: oráculo chama papel_atual() no banco |
| scripts/perf/conta-a-conta.mjs:309 | e_admin | if coalesce(public.e_admin(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin'), false) | F | reescrever: chama e_admin() no banco |
| scripts/perf/conta-a-conta.mjs:311 | pode_escrever | or coalesce(public.pode_escrever(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin', 'operador') | F | reescrever: chama pode_escrever() no banco |
| scripts/perf/conta-a-conta.mjs:324 | papel_atual | if public.papel_atual() is distinct from v_oraculo | F | reescrever: chama papel_atual() no banco |
| scripts/perf/conta-a-conta.mjs:325 | e_admin | or coalesce(public.e_admin(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin'), false) | F | reescrever: chama e_admin() no banco |
| scripts/perf/conta-a-conta.mjs:326 | pode_escrever | or coalesce(public.pode_escrever(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin', 'operador') | F | reescrever: chama pode_escrever() no banco |
| scripts/perf/conta-a-conta.mjs:421 | papel_atual | 'papel_atual', 'e_admin', 'e_dev', 'pode_escrever', | L | reescrever: lista de nomes a tirar após 0258 |
| scripts/perf/conta-a-conta.mjs:421 | e_admin | 'papel_atual', 'e_admin', 'e_dev', 'pode_escrever', | L | reescrever: lista de nomes a tirar após 0258 |
| scripts/perf/conta-a-conta.mjs:421 | pode_escrever | 'papel_atual', 'e_admin', 'e_dev', 'pode_escrever', | L | reescrever: lista de nomes a tirar após 0258 |
| scripts/perf/conta-a-conta.mjs:961 | papel_atual | // A F72 apaga o piso '(select public.papel_atual()) is not null' das 19 policies de SELECT que o carregam em  | C | fica |
| scripts/perf/conta-a-conta.mjs:971 | papel_atual | //      e, por conta, a IMPLICAÇÃO: o conjunto 'empresas_do_membro()' não vazio com 'papel_atual()' nulo é vio | C | fica |
| scripts/perf/conta-a-conta.mjs:1044 | e_admin | -- 1. as TABELAS, do catálogo: as de public com empresa_id e policy de SELECT que NÃO é de cargo (nenhuma cita | C | fica (comentário SQL) |
| scripts/perf/conta-a-conta.mjs:1049 | papel_atual | from (select p.tablename::text as tabela, bool_or(p.qual ilike '%papel_atual%') as piso | T | fica (ilike papel_atual no catálogo: passa a falso após F72B); ajustar |
| scripts/perf/conta-a-conta.mjs:1056 | e_admin | having not bool_or(p.qual ilike '%e_admin%' or p.qual ilike '%e_dev%')) as t; | T | reescrever: having com %e_admin% casa empresas_de_admin (falso positivo) |
| scripts/perf/conta-a-conta.mjs:1091 | papel_atual | v_papeis := v_papeis // (public.papel_atual() is not null); | F | reescrever: chama papel_atual() no banco |
| scripts/perf/conta-a-conta.mjs:1099 | papel_atual | execute format('select count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))),  | F | reescrever: SQL dinâmico chama papel_atual() |
| scripts/perf/conta-a-conta.mjs:1171 | papel_atual | 'set_config', 'current_setting', 'rotulo_de_ambiente', 'papel_atual', 'empresas_do_membro', | L | reescrever: lista de nomes |
| scripts/perf/conta-a-conta.mjs:1179 | papel_atual | "execute format('select count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))), | F | reescrever: SQL dinâmico chama papel_atual() |
| scripts/perf/conta-a-conta.mjs:1254 | pode_escrever | 'pode_escrever_filial', 'unidades_de_escrita', 'pode_escrever', 'empresas_de_escrita', 'e_admin', | L | reescrever: lista de nomes |
| scripts/perf/conta-a-conta.mjs:1254 | e_admin | 'pode_escrever_filial', 'unidades_de_escrita', 'pode_escrever', 'empresas_de_escrita', 'e_admin', | L | reescrever: lista de nomes |
| scripts/perf/conta-a-conta.mjs:1255 | papel_atual | 'empresas_de_admin', 'papel_atual', 'empresas_do_membro', | L | reescrever: lista de nomes |
| scripts/perf/conta-a-conta.mjs:1541 | papel_atual | 'recorte (a policy antes) — e a implicação (empresas_do_membro() não vazio ⇒ papel_atual() não nulo); como ' + | C | fica (texto de mensagem) |
| scripts/perf/conta-a-conta.mjs:1564 | pode_escrever | '(legada, f) ∈ unidades_de_escrita() em cada filial, pode_escrever() × empresas_de_escrita(), e_admin() × empr | C | fica (texto de mensagem) |
| scripts/perf/conta-a-conta.mjs:1564 | e_admin | '(legada, f) ∈ unidades_de_escrita() em cada filial, pode_escrever() × empresas_de_escrita(), e_admin() × empr | C | fica (texto de mensagem) |
| scripts/perf/conta-a-conta.test.mts:360 | papel_atual | "count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))), count(*) filter (where | T | reescrever junto com conta-a-conta.mjs:1099 |
| scripts/perf/conta-a-conta.test.mts:368 | e_admin | expect(DEPOIS).toContain("having not bool_or(p.qual ilike '%e_admin%' or p.qual ilike '%e_dev%')") | T | reescrever: %e_admin% casa empresas_de_admin |
| scripts/perf/medir-guarda.mjs:28 | papel_atual | //      operação, a legada explícita até a F70; antes, 'papel_atual()'). Uma chamada a /rest/v1/rpc. | C | fica |
| scripts/perf/medir-guarda.mjs:38 | papel_atual | //  - **Só leitura.** 'getUser' e 'papel_atual()' são ambos SELECT/só-leitura. | C | fica |
| scripts/perf/medir-guarda.mjs:197 | papel_atual | log('A guarda só pode ser medida com uma sessão REAL — sem sessão, 'papel_atual()'') | C | fica (mensagem) |
| scripts/perf/medir-guarda.mjs:323 | papel_atual | escrita: 'nenhuma — só getUser e papel_atual(), ambos de leitura', | C | fica (texto) |
| scripts/perf/medir-rls.mjs:19 | papel_atual | //   F0  a leitura com a RLS de hoje (o piso '(select public.papel_atual()) is not null') | C | fica |
| scripts/perf/medir-rls.mjs:58 | papel_atual | // não existe, e a F60 (o caminho quente dos relatórios) e a F62 (o que 'papel_atual()' lê) | C | fica |
| scripts/perf/medir-rls.mjs:82 | papel_atual | F0: { descricao: 'a leitura com a RLS de hoje (piso papel_atual)', where: '' }, | C | fica (rótulo F0 — baseline histórico) |
| scripts/perf/medir-rls.mjs:221 | papel_atual | 'piso_rls_no_plano', jsonb_path_exists(v_p, 'strict $.**."Output"[*] ? (@ like_regex "papel_atual")'))); | T | fica (busca de texto no plano) |
| scripts/smoke/checagens.ts:9 | papel_atual | // 'papel_atual() is not null' — qualquer logado ATIVO, inclusive a persona. | C | fica |
| src/lib/actions/admin.test.ts:117 | e_admin | // continuar gravando (filial não tem RPC, a policy 'e_admin()' da 0063 basta). Se o | C | fica |
| src/lib/actions/guardas-de-action.test.ts:68 | papel_atual | // uma conta, e 'papel_atual()' devolve NULL para ela. | C | fica |
| src/lib/auth/empresa-legada-catraca.test.ts:238 | papel_atual | it('o cargo de navegação NÃO é mais papel_na_empresa nem papel_atual: vem do contexto da sessão', () => { | C | fica (título de teste) |
| src/lib/auth/empresa-legada-catraca.test.ts:239 | papel_atual | expect(todas.filter((c) => c.nome === 'papel_atual' // c.nome === 'papel_na_empresa').map((c) => c.arquivo)).t | T | fica (varredura de nomes) |
| src/lib/auth/papeis.test.ts:27 | e_admin | // seria recusado no app enquanto o banco o aceitaria (e_admin() = papel_atual() in | C | fica |
| src/lib/auth/papeis.test.ts:27 | papel_atual | // seria recusado no app enquanto o banco o aceitaria (e_admin() = papel_atual() in | C | fica |
| src/lib/auth/papeis.test.ts:67 | papel_atual | // É o caso do perfil DESATIVADO ou APAGADO: papel_atual() devolve NULL e tudo tem de | C | fica |
| src/lib/auth/papeis.test.ts:134 | pode_escrever | it('podeEscrever espelha 'pode_escrever()' do banco (0072): dev, admin e operador', () => { | C | fica (título) |
| src/lib/ci-passos.test.ts:740 | papel_atual | // A F72 revoga o piso de leitura ('papel_atual() is not null') das 19 policies de SELECT | C | fica |
| src/lib/itens/migrations-f38.test.ts:268 | papel_atual | // só faz 'alter policy'; a '0188' RECRIA 'papel_atual' (o piso: o cargo mais forte); a '0189' cria as formas  | C | fica |
| src/lib/itens/migrations-f38.test.ts:391 | papel_atual | // policies "leitura operador" de SELECT (o piso 'papel_atual()' sai; fica o recorte de empresa). ADITIVAS; ne | C | fica |
| src/lib/itens/migrations-f38.test.ts:796 | papel_atual | '0188': ['papel_atual'], | L | fica (mapa histórico migração→funções); PENDÊNCIA: ver se confere existência no head |
| src/lib/itens/migrations-f38.test.ts:892 | papel_atual | '0225': ['papel_atual', 'empresas_do_membro', 'empresas_de_escrita', 'empresas_de_admin', 'unidades_de_escrita | L | fica (mapa histórico); PENDÊNCIA idem |
| src/lib/queries/relatorios/fronteira-viewer.test.ts:279 | papel_atual | expect(chamadasAoBanco("chamarRpc(c, 'papel_atual')").rpcs).toEqual(['papel_atual']) | T | fica (string para o parser; sem banco) |
| src/lib/queries/relatorios/fronteira-viewer.test.ts:279 | papel_atual | expect(chamadasAoBanco("chamarRpc(c, 'papel_atual')").rpcs).toEqual(['papel_atual']) | T | fica (string para o parser; sem banco) |
| src/lib/supabase/linhas-tipos.test.ts:137 | papel_atual | // (17) escalar alargado: 'papel_atual' pode ser 'null', e o schema que o admite compila | C | fica |
| src/lib/supabase/linhas-tipos.test.ts:138 | papel_atual | const papel = await chamarRpc(client, 'papel_atual') | F | reescrever: chamarRpc(papel_atual) no banco; trocar por RPC que fica (papel_na_empresa, com uuid) |
| src/lib/supabase/rpc-unica-porta.test.ts:110 | papel_atual | 'JavaScript puro (.mjs) que mede o custo de papel_atual() direto contra o Supabase; não importa TypeScript e n | C | fica (texto de descrição) |
| src/lib/supabase/superficie-admin.test.ts:10 | papel_atual | // — nem 'papel_atual()', nem 'e_admin()', nem o piso de leitura — alcança uma consulta | C | fica |
| src/lib/supabase/superficie-admin.test.ts:10 | e_admin | // — nem 'papel_atual()', nem 'e_admin()', nem o piso de leitura — alcança uma consulta | C | fica |
| src/lib/validators/cargo-em-membros.test.ts:289 | papel_atual | ['papel_atual', 0], | L | fica (compara com o corpo ANTES da F62) |
| src/lib/validators/cargo-em-membros.test.ts:299 | papel_atual | .replace(/pg_temp\.papel_atual_f61\(\)/g, 'public.papel_atual()') | T | fica (substituição de texto) |
| src/lib/validators/catalogos-seguranca.test.ts:260 | papel_atual | 'papel_atual', // o piso revogado — a 6a, invertida na F72, reprova a policy que o cite | L | reescrever: lista de funções proibidas no storage |
| src/lib/validators/catalogos-seguranca.test.ts:1128 | e_admin | 'e_admin:empresas_de_admin', | L | reescrever: par da tabela-verdade k_recorte_classe (e_admin sai) |
| src/lib/validators/catalogos-seguranca.test.ts:1130 | pode_escrever | 'pode_escrever:empresas_de_escrita', | L | reescrever: par da tabela-verdade (pode_escrever sai) |
| src/lib/validators/catalogos-seguranca.test.ts:1134 | papel_atual | // F72: o piso saiu da tabela-verdade — a classe da leitura não é mais reconhecida por 'papel_atual' | C | fica |
| src/lib/validators/catalogos-seguranca.test.ts:1135 | papel_atual | expect(lista('k_recorte_classe').some((e) => e.startsWith('papel_atual:'))).toBe(false) | T | fica (asserção de ausência) |
| src/lib/validators/catalogos-seguranca.test.ts:1148 | papel_atual | // 'papel_atual' saiu das funções de acesso do Storage (a asserção 7): a 6a reprova a policy de storage que o  | C | fica |
| src/lib/validators/catalogos-seguranca.test.ts:1149 | papel_atual | expect(lista('k_funcoes_acesso')).not.toContain('papel_atual') | T | fica (asserção de ausência) |
| src/lib/validators/policies-initplan.test.ts:123 | e_admin | ['R2 · sem argumento, solta', policyEmAtivos('f59 sintetica', 'using (public.e_admin())'), 'R2', 'e_admin'], | T | fica (policy sintética) |
| src/lib/validators/policies-initplan.test.ts:123 | e_admin | ['R2 · sem argumento, solta', policyEmAtivos('f59 sintetica', 'using (public.e_admin())'), 'R2', 'e_admin'], | T | fica (policy sintética) |
| src/lib/validators/policies-initplan.test.ts:179 | papel_atual | const j = comSintetica(policyEmAtivos('f59 sintetica', 'using ((select public.papel_atual()) is not null)')) | T | fica (policy sintética) |
| src/lib/validators/policies-initplan.test.ts:187 | pode_escrever | 'alter policy "operador apaga" on public.termos_gerados using ((select public.pode_escrever()));', | T | fica (policy sintética) |
| src/lib/validators/policies-initplan.test.ts:197 | papel_atual | ['a conjunção da F66', 'using ((select public.papel_atual()) is not null and empresa_id = any (array (select p | T | fica (fixture) |
| src/lib/validators/policies-initplan.test.ts:198 | papel_atual | ['o piso', 'using ((select public.papel_atual()) is not null)'], | T | fica (fixture) |
| src/lib/validators/rollback-f69b.test.ts:46 | papel_atual | 'papel_atual', 'empresas_do_membro', 'empresas_de_escrita', 'empresas_de_admin', 'unidades_de_escrita', // 022 | L | reescrever: ORDEM de funções do rollback F69B |
| src/lib/validators/rollback-f72.test.ts:7 | papel_atual | // 'supabase/rollback/F72-desfaz.sql' devolve o piso 'papel_atual() is not null' às 19 policies de SELECT que  | C | fica |
| src/lib/validators/rollback-f72.test.ts:73 | papel_atual | expect(b).toBe('using ((select public.papel_atual()) is not null and empresa_id = any (array (select public.em | T | reescrever: rollback F72 restaura o piso com papel_atual; inviável após 0258 |
| src/lib/validators/rollback-f72.test.ts:153 | papel_atual | expect(sql).toContain('((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SEL | T | reescrever: idem |
| src/lib/validators/rollback-f72.test.ts:153 | papel_atual | expect(sql).toContain('((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SEL | T | reescrever: idem |
| src/lib/validators/rollback-f72.test.ts:182 | papel_atual | expect(codigo).not.toMatch(/papel_atual/i) | T | fica (asserção de ausência) |

**Contagem Parte 2:** F = 15 · L = 18 · T = 40 · C = 42 · total 115. Os 15 F são 14 ocorrências em `scripts/perf/conta-a-conta.mjs` (13 linhas) e 1 em `src/lib/supabase/linhas-tipos.test.ts:138`. Ambos têm destino de reescrita.

## Pendências

- Confirmar, em `papel_na_empresa` e `empresas_do_membro`, as guardas de conta arquivada, membership inativa e plataforma sem membership antes de dar as F por cobertas.
- Definir o alvo das P que hoje reinstalam o piso (`6a`, `6a-quater`, `f66-termo-sai-da-leitura`, `f67b-realtime`): sair ou reescrever como conjunto que fica.
- Confirmar que `diff-tipos.test.mts:118` e `rollback-f69b.test.ts:46` não leem o banco real.
- Confirmar que `migrations-f38.test.ts:796` e `:892` (mapa migração → funções) não conferem existência no head.
