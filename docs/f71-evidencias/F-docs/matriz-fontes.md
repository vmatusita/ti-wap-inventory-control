# F71 · Frente F · docs/MATRIZ-REGRAS.md — trecho → fonte e classificação das frases revogadas

Medido em 09/12/2026. Tamanho: 599.796 bytes antes → 615.273 depois (+15.477: a emenda F71, 7 linhas de tabela + notas; 3 linhas corrigidas no lugar: nota A5, R-ACC-01, R-ACC-03; a R-ACC-32 voltou ao texto de HEAD na revisão).
Ocorrências das 13 frases revogadas: 22 antes → 13 depois (3 e_dev() mantidos pela revisão) (`docs-vivos.test.ts` confirma os 11 como o total por frase abaixo).

## 1. Cada ocorrência (linha de antes da edição; as linhas anteriores à emenda não se deslocaram)

| linha | frase (× na linha) | classe | o que foi feito / motivo |
|---|---|---|---|
| 59 | nivel unico (2) | CITAÇÃO mantida | linha de baseline "vencido em 29–30/07/2026 (F21)"; a 2ª ocorrência está entre aspas dizendo que "deixou de valer". O texto fala do que valia na data. |
| 278 | nivel unico (1); using(true) (grafia sem espaço, não casa a frase) | DESCRIÇÃO corrigida | nota A5: a suspeita R-PEN-13 passou a RESOLVIDA (revisão): 0103:105-116 (operador só alcança `aberta`; reabrir é da policy de admin), recorte de empresa em 0176:70-85 (F66, não F62/F69B). A `using(true)` de 24/07 fica dita como o que valia na auditoria. |
| 286 | nivel unico (1) | CITAÇÃO mantida | R-ACC-02 emendada pela F21: o "enunciado anterior" entre aspas, dito FALSO desde a 0061→0067. |
| 311 | nivel unico (1) | CITAÇÃO mantida | nota A6 da auditoria de 24/07 ("consequência de nível único + Stefanini"), na mesma linha do aviso "DEFASAGEM CONHECIDA (30/07/2026)". Fotografia datada. |
| 467 | using (true) (1) | CITAÇÃO mantida | "migrations 0059→0107 (a substituição dos `using (true)`)": o que as migrations fizeram. |
| 308 | todo logado le tudo (1) | CITAÇÃO mantida | "EMENDA à invariante 'todo logado LÊ tudo', que estava escrita em quatro lugares" (F21, DECISOES 2026-07-30). |
| 467 | e_dev() (1) | CITAÇÃO mantida (revisão) | R-ACC-32 é da emenda F48, e a coluna Prova traz medições de CI da F48/F59 feitas com `e_dev()` (catalogo_policies.sql:439 ainda o diz). Revertida ao texto de HEAD; a verdade de hoje (`e_dev_na(empresa_legada())` desde a 0187; função sem empresa fora na F67, R-ACC-125) está no bullet da emenda F71. |
| 1326 | e_dev() (1) | CITAÇÃO mantida | decisão datada de 12/11/2026 (F66B): "na F67, `e_dev()` = …" — o futuro daquela data. |
| 1384 | e_dev() (1) | CITAÇÃO mantida | R-ACC-125: "`e_dev()` não existe mais" — a revogação explícita. |
| 287 | scrypt nativo (2), crypto.scrypt (2) | DESCRIÇÃO corrigida | R-ACC-03 reescrita: senha de visualização conferida pelo banco em bcrypt (`crypt()` do `pgcrypto`, custo 10, só hash `$2…` abre, sem lib de hash no app); o formato antigo está dito como "saiu na F68". Colunas Fonte (revisada: decisões 3, 9, 21 do PLAN-F68, 19/11-3, spec §3.8; sem a "regra de hash" do CLAUDE.md, que não existe mais)/Onde vive/Prova/Veredito trocadas: R-ACC-145 (matriz), 0208/0211/0212, `isolamento_viewer.sql` V1, V7, V10a–V10c, CONFORME (F68). `src/lib/auth/senha-sessao.ts` conferido ausente em `src/lib/auth/`. |
| 285 | dominios-email.ts (1) | DESCRIÇÃO corrigida (revisada) | R-ACC-01: o gatilho aceita o domínio de ALGUMA empresa (corpo vigente 0223:20-31, `empresa_dominios` + `email_casa_dominio`); o vínculo exige o da empresa (`vincular_conta`, 22023, R-ACC-164/165; `dominios_login.sql` D4, `identidade_por_empresa.sql` I9); "Login de operador" → conta nova (vale para qualquer cargo); 0041 marcada histórica; prova cita o job `banco-sem-docker` (ci.yml:192; o job `banco` não existe); fonte por seção (spec §3.7), não por linha. |
| 1579 | dominios-email.ts (1) | CITAÇÃO mantida | R-ACC-163 (F69): "o espelho da WAP até a F70" — com prazo na própria linha. |
| 1604 | dominios-email.ts (1) | CITAÇÃO mantida | emenda F69 sobre R-ACC-01: "o espelho … é travado contra o seed" (o que valia em 01/12/2026). |
| 1786 | dominios-email.ts (2) | CITAÇÃO mantida | R-ACC-210 (F70C): "fica como o retrato da WAP para a ajuda até a F71" — datada, e a emenda F71 (R-ACC-219) diz que saiu. |

Total por frase depois da edição (= o `n` exato do teste): nivel unico 4 · using (true) 1 · todo logado le tudo 1 · e_dev() 3 · dominios-email.ts 4 · scrypt nativo 0 · crypto.scrypt 0 · dev ⊃ admin 0 · sem papeis 0 · todo logado ativo le tudo 0 · nenhum codigo gerado 0 · 5 filiais 0 · cinco filiais 0.

## 2. A emenda F71 (fim do arquivo) — trecho → fonte

| trecho | fonte |
|---|---|
| R-ACC-216: origem = menor (created_at, id); `null` para a origem; `(created_at at time zone 'America/Sao_Paulo')::date` para as outras; inclusive | `0248_versoes_por_empresa.sql:36-48`; PLAN-F71 decisão 1; `versoes_por_empresa.sql` V1–V3, V9, V10 |
| a WAP criada em 22/09/2026 (0152), única empresa real até a F73 | fatos medidos da ordem; PLAN-F71 decisão 1 |
| `versoesVisiveis` pura, comparação como texto, data fora do formato lança; `TITULO_SEM_VERSAO_NOVA`, `DESCRICAO_SEM_VERSAO_NOVA`, `FRASE_LISTA_DESDE` | `src/lib/versoes/visiveis.ts` (lido) |
| a plataforma não chama a função; falha fecha; lista vazia → `EstadoVazio`; `ESCALARES_ANULAVEIS`; `LEITURA_VERSOES_VISIVEIS_DESDE` | fatos medidos da ordem; PLAN-F71 decisões 2 e 3 (a página em si não foi relida por mim) |
| R-ACC-217: guarda `papel_na_empresa is null` → 42501; revoke/grant; definer, stable, search_path vazio, retorna date | `0248:15-52`; `versoes_por_empresa.sql` V0, V4–V7; PLAN-F71 decisão 1 |
| 92 definers, `k_escopo_ok`, L4, teto do injetor 243→245, mutações `f71-versoes-sem-guarda`/`f71-origem-recebe-a-data` | fatos medidos da ordem; `scripts/db/mutacoes.mjs:5007-5040` |
| R-ACC-218: lista proibida e corte na 1.82.0 | PLAN-F71 decisão 4; `registry.test.ts:217-235`; `sem-sigla.test.ts:45-48` |
| R-ACC-219: ajuda sem o nome; "Tirar da empresa", aba Domínios, "Quem vê cada versão"; PERMANENTES 3→2; espelho ausente, literais contados | PLAN-F71 decisões 12 e 13; `espelho-dominios.test.ts:1-30`; `gestao.test.ts:644-654`; arquivos de `src/lib/ajuda/conteudo/` conferidos no disco |
| R-ACC-220: o que `docs-vivos.test.ts` varre, a exceção contada, o teto de bytes de `claude-md-mapa.test.ts` | `scripts/docs/docs-vivos.test.ts:1-140` (lido); PLAN-F71 decisões 10 e 11 |
| R-ACC-221: índice gerado, uma linha por `## `, `DECISOES.md` append-only | PLAN-F71 decisão 9 (`docs/DECISOES-INDICE.md` ainda não existe no disco: é de outro agente) |
| R-ACC-222: F71-desfaz antes do F70C-desfaz, 16 roteiros, f68b/f69/f70 reaplicam a 0248, o que o ensaio prova | fatos medidos da ordem; `supabase/tests/f71_rollback.sql:1-20` (rb0–rb5) |
| as emendas às regras anteriores | R-ACC-145, 163, 125, 32, 210, 215 (matriz) |

## 3. Pendências

- `docs/DECISOES-INDICE.md` não existia ao escrever: R-ACC-221 o nomeia como o gerado; confirmar que existe antes do fechamento.
- R-ACC-216 cita o comportamento da página `/versoes` pelos fatos da ordem e pelo PLAN; não li o `page.tsx` linha a linha.
- Fora das 13 frases e NÃO tocado (a emenda F71 o diz na nota de escopo): linhas de A5/A6/A7 que ainda descrevem o visualizador servido pelo client administrativo/cookie HMAC (matriz:39, 288–289, 300, 336–337, 513) e `contexto_da_sessao` (1696–1697, 1705), e a nota A6 311 que cita "scrypt hashSenha" (frase "scrypt" sozinha não é revogada). Decidir se entram numa fase de reescrita.
- Nenhum nome de empresa em documento além da WAP; dado fictício. Nada executado contra banco.

## 4. Revisão adversarial (09/12/2026)

| achado | resultado |
|---|---|
| A5/R-PEN-13: `using(true)` no presente | REAL, corrigido (suspeita resolvida; fontes 0103, 0176, F66) |
| R-ACC-01: 0041/0222, gatilho × vínculo, job `banco`, "operador" | REAL, corrigido (0223, 22023 no vínculo, `banco-sem-docker`) |
| R-ACC-32: conteúdo datado reescrito | REAL, revertido ao HEAD; `e_dev()` ×3 contado; a verdade de hoje no bullet da emenda (sem usar a frase) |
| Fonte de R-ACC-01/03 por linha de spec e regra inexistente do CLAUDE.md | REAL, trocadas por seção/decisões |
| R-ACC-220 "prova escrita" com `CITACOES` vazia | REAL, veredito virou ⟨G: a medir⟩; as 5 entradas vão no retorno (o agente principal as grava antes do SHA congelado) |
