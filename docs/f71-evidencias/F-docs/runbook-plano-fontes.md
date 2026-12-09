# Fontes — RUNBOOK-BANCO.md e PLANO-MULTIEMPRESA.md (F71, Frente F, itens 6 e 8)

Cada trecho novo ou mudado afirma algo do sistema; a fonte vem ao lado. `PLAN` = `docs/PLAN-F71.md`; `0248` =
`supabase/migrations/0248_versoes_por_empresa.sql`; `desfaz` = `supabase/rollback/F71-desfaz.sql`.

## RUNBOOK-BANCO.md

| Trecho | Fonte |
|---|---|
| Seção "security definer — três exigências", item 1: a guarda de cargo é por empresa (`e_admin_na`, `e_dev_na`, `pode_escrever_na`, `exigir_dev_para_destruir(p_empresa, p_justificativa)`) | `0185_cargo_por_empresa.sql` (as três formas por empresa); `0195`/`0199` (`perform public.exigir_dev_para_destruir(p_empresa, p_justificativa)`); ADR-002 §13–14 (L396: `e_admin_na`, `e_dev_na`, `pode_escrever_na` derivam de `papel_na_empresa`) |
| "a do dev sem empresa saiu na contração da `0193`"; `e_admin()` sobra como piso, pareado numa policy | `0193_contracao_assinaturas_antigas.sql:21` e `:59` (`drop function public.e_dev();`); PLANO-MULTIEMPRESA, nota F67 da F71 ("`e_admin()`/`pode_escrever()` são o PISO") |
| Anexo F69, receita (a), itens 4 e "Resumo": linha "Superado (F70C …)" apontando o Anexo F70C, receita (b), a aba Domínios; texto datado mantido | o próprio Anexo F70C, receita (b); a nota de 09/12/2026 (F70C) já existente na receita |
| Nota de 09/12/2026 (F70C): "Na F71 (decisão 09/12-6) o espelho saiu do repositório" | PLAN §5 decisão 13; `src/lib/auth/` sem o arquivo do espelho (ls); `src/lib/auth/espelho-dominios.test.ts` |
| Anexo F71, parágrafo de abertura: assinatura, `plpgsql`, `stable`, `security definer`, `search_path` vazio, guarda `42501`, origem NULL, demais = dia no fuso de São Paulo, revokes e grant | `0248` (corpo, `comment on function`, `revoke`/`grant`) |
| "origem = menor `created_at`, empate pelo `id`; hoje a WAP" | `0248` (`order by e.created_at, e.id limit 1`); PLAN §1 fato 11 (WAP criada pela `0152` em 22/09/2026, única empresa) |
| "a plataforma vê tudo e o app nem chama a função" | `0248` cabeçalho e `comment on function`; PLAN §5 decisão 2 (`eDev(papel)`) |
| "sem contração, coluna, policy ou linha nova"; classe ADITIVA | `0248` cabeçalho (`-- classe: ADITIVA`); PLAN §6 |
| Esperado: `security definer` 91 → 92; advisor 58 → 59; `anon` = 2 | PLAN §6 ("Os catálogos que acompanham") |
| "funções de `public` 145 → 146" | DERIVADO: 145 medido no Anexo F70C (RUNBOOK) + 1 função nova (`0248`). Não medido em banco nesta frente (ver pendências) |
| Receita (a), ordem do apply (aditiva; ensaio primeiro pelo `apply_migration`; produção ANTES do deploy; o app novo chama a função, o velho não) | PLAN §6 ("O apply"); prompt F71, Frente G itens 5 e 6; `0248` rodapé |
| Provas do ensaio (prova viva só leitura; fixture em transação com `ROLLBACK`; contagens de `empresas`, `filiais`, `membros`, `profiles`; `notify pgrst`; advisors; conferidor 0 recusadas) | prompt F71, Frente G item 5 |
| Provas de produção (claims de cada administrador da WAP e da plataforma, NULL para a WAP; 13 checagens; sem função de escrita) | prompt F71, Frente G item 6 |
| "A VERIFICAÇÃO PÓS-APPLY do rodapé da `0248`" (+1 função, definer, stable, search_path vazio, date, EXECUTE só authenticated; mesmas contagens; nenhuma policy a mais) | `0248`, bloco "VERIFICAÇÃO PÓS-APPLY (só catálogo)" |
| Deploy: `/api/saude` com `1.83.0`, marcador do smoke (entrada de julho de 2026 = origem vê tudo), `medir.mjs` em série com smoke e conferidor | prompt F71, Frente G item 8; memória do projeto "Smoke e conferidor não rodam juntos" (mesmo texto do Anexo F70C, item 5) |
| `db:lock`, catálogos (`catalogo_secdef`, `definer_sem_tenant` `k_escopo_ok`, `integridade_tenant` L4, `diff-tipos`), `ESCALARES_ANULAVEIS` | PLAN §6 |
| Rollback: revert do app e deploy primeiro (a página chama a função e falha fechada); depois o arquivo inteiro pelo `execute_sql`, conteúdo exato do CI | `desfaz` (cabeçalho "ORDEM DE ROLLBACK"); `0248` rodapé; PLAN §5 decisão 2 (falha fecha) e §6 |
| O arquivo: `drop function if exists public.versoes_visiveis_desde(uuid)` + `notify pgrst`, só catálogo, sem guarda de dado | `desfaz` (corpo e cabeçalho) |
| Posição na cadeia: imediatamente antes de cada `F70C-desfaz.sql` nos 16 roteiros `f62` … `f70c`, primeiro rollback de cada um | `src/lib/validators/rollback-f71.test.ts:72-78`; grep de `F71-desfaz` em `supabase/tests/*.sql` (17 arquivos = 16 + `f71_rollback.sql`); PLAN §6 |
| `f68b`, `f69` e `f70` reaplicam a `0248` depois da `0247` | enunciado da fase (fatos medidos); conferido em `supabase/tests/f69_rollback.sql` (`\ir ../migrations/0248_versoes_por_empresa.sql`, L237) — f68b e f70 conferidos por grep da inclusão da `0248` |
| Ensaio do rollback `supabase/tests/f71_rollback.sql` (impressão do catálogo, idempotência, ciclo de reaplicar) | cabeçalho de `supabase/tests/f71_rollback.sql` (rb0 a rb5) |
| "A primeira empresa nova é da F73"; hoje só a WAP existe | PLAN §8; PLAN §1 fato 11 |

## PLANO-MULTIEMPRESA.md

| Trecho | Fonte |
|---|---|
| Ficha F71: status "em execução", branch, versão 1.83.0, migration 0248 | PLAN cabeçalho; prompt F71 |
| "Entra": spec v2.0 com "Como ler" e a camada de empresa | PLAN §5 decisão 5; prompt F71 Frente F item 1 |
| PLANEJAMENTO vale pelo que está viva; ARQUITETURA §2, §4.5 e as duas linhas do §10 | PLAN §5 decisões 6 e 7 |
| CLAUDE.md enxuto com ponteiros, teto de bytes como constante da trava; linha 1 com a WAP como primeira empresa | PLAN §5 decisão 10; decisão 09/12-7 (enunciado) |
| README reclassificado; exploração e catálogo superados; histórico como índice | PLAN §5 decisão 8 |
| Índice gerado `docs/DECISOES-INDICE.md` por `scripts/docs/indice-decisoes.mjs`; ata append-only | PLAN §5 decisão 9 |
| Versões por empresa: função, guarda, origem NULL, dia da criação; `visiveis.ts`, `queries/versoes.ts`, `page.tsx`; plataforma vê tudo, lista vazia → estado vazio | `0248`; PLAN §5 decisões 1 a 3; enunciado (arquivos do app) |
| Registry acima da `1.82.0` em linguagem neutra, travado em `registry.test.ts` | PLAN §5 decisão 4 |
| Ajuda sem o nome da empresa, "Tirar da empresa", aba Domínios; espelho sai; `PERMANENTES` 3 → 2 | PLAN §5 decisões 12 e 13; PLAN §4.4 |
| As duas travas (`docs-vivos.test.ts`, `claude-md-mapa.test.ts`) + teste do índice | PLAN §5 decisões 9, 10 e 11 |
| Rollback nos 16 roteiros; injetor 2 mutações (`f71-versoes-sem-guarda`, `f71-origem-recebe-a-data`), teto 243 → 245; catálogos (92 definers) | enunciado (fatos medidos); PLAN §6 |
| Decisões 09/12-5, 09/12-6, 09/12-7 (texto) | enunciado da fase ("Decisões do Johnny desta fase"); a ata ainda não existe em `docs/DECISOES.md` (escrita no fecho) |
| "Troca a recomendação original desta ficha (a: só `e_plataforma()`)" | texto original da ficha (git: `HEAD:docs/PLANO-MULTIEMPRESA.md`, "Recomendação: (a) agora") e decisão 09/12-5 |
| Divergências: §2 e §4 da ARQUITETURA (§4 já reescrito em 22/09, nota na L51; §2 não; §4.5 L226–242 e L304) | PLAN §0 desvio (c); PLAN §4.3 |
| Divergência: guarda `papel_na_empresa` em vez de `empresas_do_membro()` | PLAN §0 desvio (f); PLAN §5 decisão 1 |
| 6 filiais (não 5); registry 124 entradas; `src/lib` 26 topos; rótulo da ajuda; aba Domínios é a 3ª | PLAN §0 desvios (a), (b), (h), (d), (e) |
| "Não entra" e "Dependências F70C" | PLAN §8; PLAN-F71 ordem |
| §10 item 2: resposta (ajuda única, só o que o censo apontou; exemplos e nomes de filial ficam; F73 se o cliente pedir) | PLAN §4.4 e §5 decisão 12; decisão 09/12-6 |
| §10 item 4: resposta (versões por empresa; não só do provedor) | decisão 09/12-5; PLAN §5 decisões 1 a 4 |
| §11 linha F71 ("em execução", 1 migration aditiva + docs + código) | PLAN cabeçalho; `0248` (classe ADITIVA) |
| Nota F72: `versoes_visiveis_desde` lê por `papel_na_empresa`, não pelo piso (`papel_atual`); `k_escopo_ok`; `REVOGADAS`/`CITACOES` da `docs-vivos.test.ts` | PLAN §5 decisão 1 ("lê `membros` direto, não o piso … a F72 não a toca") e decisão 11; PLAN §0 desvio (f) |
| Nota F73: primeira empresa vê desde a data dela; telas sem sessão com a marca da WAP; nomes de filial nos exemplos da ajuda se o cliente pedir | `0248`; PLANO-MULTIEMPRESA nota F70B (08/12-4); PLAN §4.4 ("Ficam") e §8 |

## Frases revogadas

| Arquivo | Frase | Antes | Depois | Tratamento |
|---|---|---|---|---|
| RUNBOOK-BANCO.md | using (true) | 3 | 3 | CITAÇÃO histórica (Anexo A: 0063, 0070 em passado) |
| RUNBOOK-BANCO.md | todo logado le tudo | 1 | 1 | CITAÇÃO (a emenda da 0070 citando a invariante) |
| RUNBOOK-BANCO.md | e_dev() | 2 | 1 | a DESCRIÇÃO (guarda geral da F52) foi reescrita; fica a da receita datada da F67 |
| RUNBOOK-BANCO.md | dominios-email.ts | 1 | 1 | CITAÇÃO (Anexo F69, com "Superado" no item e a nota F70C) |
| PLANO-MULTIEMPRESA.md | (várias) | — | — | não é vivo para a trava; contagens no retorno, caso o README o mantenha vivo |
