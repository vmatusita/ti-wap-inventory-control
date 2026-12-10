# F72 · Censo das frases vivas sobre o piso de leitura (fato 12)

Data da medição: 10/12/2026 · Branch `f72-revogacao-do-piso-de-leitura` · Só leitura: nenhum arquivo do repositório foi editado, nenhum banco foi consultado.

## 1. Universo (a lista que a trava monta)

Montada como `scripts/docs/docs-vivos.test.ts` monta: tabela "Documentos vivos" de `docs/README.md` (arquivo inteiro), ADRs só até o primeiro `## ` (cabeçalho), `CLAUDE.md` da raiz e os aninhados lidos do disco (`scripts/docs/aninhados.ts`).

| Grupo | Quantidade | Arquivos |
|---|---|---|
| Documentos vivos (inteiros) | 9 | `docs/ESPECIFICACAO.md`, `docs/PLANEJAMENTO.md`, `docs/ARQUITETURA.md`, `docs/ONBOARDING.md`, `docs/RUNBOOK-BANCO.md`, `docs/RUNBOOK-ALARME.md`, `docs/INVENTARIO-CREDENCIAIS.md`, `docs/MATRIZ-REGRAS.md`, `docs/prompts/README.md` |
| ADRs (cabeçalho) | 3 | `docs/ADR-001-rls-por-filial.md`, `docs/ADR-002-papeis-e-permissoes.md`, `docs/ADR-003-metodo-de-migration.md` |
| Raiz | 1 | `CLAUDE.md` |
| Aninhados | 15 | `scripts/db`, `scripts/import`, `scripts/termos`, `src/components/ativos`, `src/components/layout`, `src/components/relatorios`, `src/lib/ajuda`, `src/lib/auth`, `src/lib/colaboradores`, `src/lib/itens`, `src/lib/pendencias`, `src/lib/relatorios/montagem`, `src/lib/termos`, `src/lib/versoes`, `supabase` (cada um `CLAUDE.md`) |
| **Total** | **28** | (confere com `vivos()` da trava: 28 entradas) |

Os 3 ADRs e os documentos sem ocorrência (PLANEJAMENTO, ONBOARDING, RUNBOOK-ALARME, ESPECIFICACAO fora do que está listado em §2) têm zero ocorrência do piso de leitura.

## 2. Ocorrências relevantes, classificadas

Método: `grep -i` com os termos da ordem, janela de contexto por ocorrência e leitura da linha inteira nos casos de dúvida. Ignorado: o "piso" de cargo (`e_admin()`, `pode_escrever()` e `empresas_de_admin()`/`empresas_de_escrita()`), "piso de teste", "piso de cobertura", "piso AA", "piso de SOB_REGRA" e "conjunto" em sentido geral.

Legenda: **DESCRICAO-DE-HOJE** (descreve a leitura pelo piso; fica falsa na F72 e precisa ser reescrita) · **DESCRICAO-DE-HOJE (fica)** (continua verdadeira depois da F72 porque o piso do bucket `termos` não sai na F72) · **CITACAO-HISTORICA** (emenda, nota ou bloco datado, negação no passado; fica) · **NEUTRO** (cita `papel_atual()` como função ou o piso de cargo; fica).

### 2.1 DESCRICAO-DE-HOJE: reescrever na F72 (7)

| # | Arquivo:linha | Trecho (resumo) | Motivo |
|---|---|---|---|
| 1 | `docs/ARQUITETURA.md:86-89` | Bullet "Piso de leitura": "o piso é `papel_atual() is not null`"; "toda policy ... cita, em AND com o piso, o termo ..."; "o piso sai na F72" | Descreve a leitura como piso + recorte; a F72 tira o piso |
| 2 | `docs/MATRIZ-REGRAS.md:286` (R-ACC-02) | "desde a `0070` as **13** policies de SELECT de `public` ... exigem `(select public.papel_atual()) is not null`" (linha com emendas datadas) | Estado vigente, não emenda. **Fronteira**: a linha tem marcas "EMENDADA", mas a frase descreve o estado de hoje |
| 3 | `docs/MATRIZ-REGRAS.md:308` (R-ACC-25) | "**Piso de LEITURA = perfil ATIVO.**"; "as **13** policies ... exigem ... `+ 1` no SELECT do bucket `termos`" | Regra viva. **Fronteira**: a parte do bucket `termos` continua verdadeira na F72; a parte das 13 tabelas não |
| 4 | `docs/MATRIZ-REGRAS.md:467` (R-ACC-32) | "o piso `papel_atual() is not null` está exatamente nas **19** policies de SELECT de `public` congeladas" | Regra viva da trava (`k_piso_papel`). Precisa virar "nas 19 policies, o recorte" ou sair do enunciado, junto com o catálogo |
| 5 | `docs/MATRIZ-REGRAS.md:480` | "As policies de SELECT das tabelas de inventário seguem `papel_atual() is not null` ... o **piso de leitura**, que todo logado ativo atende" | Descreve o desenho de hoje ("por desenho") |
| 6 | `docs/MATRIZ-REGRAS.md:719-720` | Bloco de código da "forma-alvo, para copiar": `-- leitura (em conjunção com o piso, até a F72)` seguido de `using ((select public.papel_atual()) is not null and empresa_id = any (...empresas_do_membro()))` | Forma da leitura de hoje, dentro do enunciado vivo da R-ACC-68. Na F72 vira só o recorte |
| 7 | `docs/INVENTARIO-CREDENCIAIS.md:75` | "Ela lê — como todo logado ativo já lê (o piso da `0070`/`0073`)." | Referência ao piso como mecanismo atual de leitura |

### 2.2 DESCRICAO-DE-HOJE (fica): verdade depois da F72 (2)

| # | Arquivo:linha | Trecho (resumo) | Motivo |
|---|---|---|---|
| 8 | `docs/MATRIZ-REGRAS.md:305` (R-ACC-21) | Bucket `termos`: "o SELECT exige, desde a `0070`, perfil ATIVO (`(select papel_atual()) is not null`)" | Storage, fora das 19 tabelas. O piso do bucket sai só na F67B/F73 |
| 9 | `docs/RUNBOOK-BANCO.md:127-130` (seção "security definer", fora de anexo) | `pode_ler_arquivo_termo` ignora o parâmetro; "o corpo é só `papel_atual() is not null`. Isso é 'todo logado ativo lê todo termo', intencional até a F67" | Storage. Continua verdadeiro na F72. **Ressalva**: "até a F67" já está datado e precisa de emenda própria na F73 |

### 2.3 CITACAO-HISTORICA: fica (emenda, anexo, nota ou bloco datado) (35 linhas ou blocos: 19 em MATRIZ, 8 em RUNBOOK, 3 em prompts, 3 em auth, 1 em ESPECIFICACAO, 1 em ARQUITETURA)

| Arquivo:linha | Trecho (resumo) | Bloco datado |
|---|---|---|
| `docs/ARQUITETURA.md:57-59` | "(`papel_atual()`) é só o PISO de policy, pareado com o recorte" | Emenda F67, 13/11/2026 |
| `docs/MATRIZ-REGRAS.md:59` | "deixou de valer ... para o piso de LEITURA (perfil ativo)" | Linha C7 com baseline vencido (F21); negação no passado |
| `docs/MATRIZ-REGRAS.md:493` | "seguem o piso `papel_atual() is not null` por desenho" | Nota de escopo de emenda datada |
| `docs/MATRIZ-REGRAS.md:505` | "a `0070` §B já a apertara com `papel_atual() is not null` — conferido em produção" | Medição datada, fato passado |
| `docs/MATRIZ-REGRAS.md:549` | "segue devolvendo 'todo logado ativo lê todo termo', e isso é F67" | Nota de escopo, emenda F52 |
| `docs/MATRIZ-REGRAS.md:1014`, `1021`, `1030`, `1234` | "com o piso de sempre"; "20 policies de SELECT com o piso"; R-ACC-79 "a ponte"; "o piso até a F66/F72" | Emenda F62 (22/09/2026) |
| `docs/MATRIZ-REGRAS.md:1241`, `1245` | Cabeçalho "Emenda F66 ... em conjunção com o piso"; "em AND com o piso de hoje, que fica por extenso" | Emenda F66 (24/09/2026) |
| `docs/MATRIZ-REGRAS.md:1269`, `1271`, `1272` | R-ACC-108 ("o piso fica por extenso (tirá-lo é a F72)"); R-ACC-111 ("é justamente o piso que a F72 tira") | Emenda F66 |
| `docs/MATRIZ-REGRAS.md:1298-1300` | "Nota de escopo ... o piso continua em AND até a F72" | Emenda F66 |
| `docs/MATRIZ-REGRAS.md:1384-1385` | R-ACC-125 ("o cargo SEM empresa é só PISO de policy, e só PAREADO"); R-ACC-126 ("O piso sem argumento não conta") | Emenda F67 (13/11/2026) |
| `docs/MATRIZ-REGRAS.md:1395` | "(5) Que o piso saiu (F72)." | Nota de escopo, emenda F67B |
| `docs/MATRIZ-REGRAS.md:1618`, `1637` | "o piso e os quatro conjuntos ... ganham o ramo da plataforma" (R-ACC-181) | Emenda F69B (01/12) |
| `docs/MATRIZ-REGRAS.md:1651` | R-ACC-79 "já superada pela F67" | Emenda, afirmação superada |
| `docs/MATRIZ-REGRAS.md:1672` | "(4) Que o piso saia: a F72 o revoga" | Nota de escopo datada |
| `docs/RUNBOOK-BANCO.md:1214-1220`, `1231`, `1237-1238`, `1257` | "A correção. Um predicado só — `using ((select public.papel_atual()) is not null)` — nas **13** policies"; "EMENDA a uma invariante ('todo logado LÊ tudo')" | Anexo A (histórico de apply) |
| `docs/RUNBOOK-BANCO.md:1800-1808` | Receita "`alter policy` troca a expressão INTEIRA — escreva o piso por extenso", com exemplo `using ((select public.papel_atual()) is not null and ...)` | Anexo F66 (24/09/2026). **Atenção**: é receita datada, mas ensina a copiar o piso; ver pendência P2 |
| `docs/RUNBOOK-BANCO.md:2534`, `2561`, `2629` | "o ramo da plataforma no piso ..."; "papel_atual = dev"; "o `papel_atual` não são inertes" | Anexo F69B (04/12/2026) |
| `docs/ESPECIFICACAO.md:340` | "Todo logado ATIVO lê a mesa" (regra de leitura da mesa de conflitos) | Emenda F24 (30/07/2026). **Fronteira**: não cita o piso; cito por ser regra de leitura dependente de "todo logado ativo" |
| `docs/prompts/README.md:60`, `89`, `91` | Linha F21 (`papel_atual`); linha F66 ("em conjunção com o piso (intacto)"); linha F67 ("o piso `papel_atual()` pelo cargo mais forte") | Linhas de fase concluída (histórico da tabela) |
| `src/lib/auth/CLAUDE.md:160`, `165`, `166` | Lista de migrations "`0070` (piso de leitura por `ativo`)"; "o piso pelo cargo ..."; "o ramo da plataforma no piso" | Lista de migrations datada (F67, F69B) |

### 2.4 NEUTRO (fica): cita `papel_atual()` ou o piso de cargo como função (9)

| Arquivo:linha | Trecho (resumo) |
|---|---|
| `docs/ARQUITETURA.md:114`, `117`, `120` | Lista das funções: `papel_atual()` ("o PISO desde a F67"), `e_admin()` (piso de nível administrador), `pode_escrever()` (piso de escrita) |
| `docs/RUNBOOK-BANCO.md:92` | "`e_admin()` ... são o piso, só pareadas numa policy" (cargo) |
| `docs/RUNBOOK-BANCO.md:329`, `356` | Rollback da F62 (seção datada): `papel_atual()` voltar a ler a coluna congelada |
| `docs/MATRIZ-REGRAS.md:309` (R-ACC-26) | `pode_escrever_filial` "reconfere `papel_atual()` por dentro" (escrita, não leitura) |
| `docs/MATRIZ-REGRAS.md:488` | Referência "CLAUDE.md (modelo de acesso: o piso de leitura)". **Pendência P1**: o `CLAUDE.md` da raiz não contém a palavra "piso" |
| `docs/MATRIZ-REGRAS.md:635` | "13 policies, 7 funções" é a contagem de `policy × função` da F59, não piso |
| `docs/MATRIZ-REGRAS.md:1049` | `e_admin`, `e_dev` e `pode_escrever` "só derivam de `papel_atual()`" (emenda F62; já é CITACAO) |
| `src/lib/auth/CLAUDE.md:75`, `135` | Dois conjuntos de cargo (`PAPEIS` × `papel_atual()`, "só de policy pareada") |
| `supabase/CLAUDE.md:22`, `150-151` | Piso `papel_atual()` no `security definer`; ramo `e_plataforma()` de `papel_atual()` (a função não muda na F72) |
| `supabase/CLAUDE.md:129` | Nomes de lista do catálogo de teste (`k_piso_legada`, `k_piso_colegas`). **Pendência P3**: trocar com o catálogo na F72 |

Contagem por categoria (linhas ou blocos, como listados acima): DESCRICAO-DE-HOJE a reescrever: **7**; DESCRICAO-DE-HOJE que fica: **2**; CITACAO-HISTORICA: **35**; NEUTRO: **15** (§2.4). Os números de §2.3 e §2.4 são contagens de linhas ou blocos listados à mão, não de ocorrências brutas do script.

## 3. Frases candidatas a REVOGADAS: contagens NORMALIZADAS

Script TEMPORÁRIO: `C:\Users\victor.matusita\AppData\Local\Temp\claude\s\593677326370\scratchpad\final-counts.mjs` (reimplementa `normalizar` e `contar` da trava; saída real abaixo). Os 28 documentos foram varridos, e as colunas são as frases candidatas.

```
docs: 28
colunas: em and com o piso | em conjuncao com o piso | piso de leitura | papel_atual() is not null | 13 policies de select | 19 policies de select | 20 policies de select | + 1 no select | 13 + 1 | piso sai na f72 | ate a f72 | piso de hoje
docs/ARQUITETURA.md          | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0
docs/RUNBOOK-BANCO.md        | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1
docs/MATRIZ-REGRAS.md        | 1 | 2 | 5 | 5 | 3 | 1 | 1 | 1 | 0 | 0 | 2 | 2
docs/prompts/README.md       | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0
src/lib/auth/CLAUDE.md       | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0
TOTAL                        | 2 | 3 | 7 | 7 | 4 | 1 | 1 | 2 | 0 | 1 | 2 | 3
```

(Todas as demais linhas dos 28 documentos dão zero para as 12 frases. Por isso foram omitidas da saída filtrada.)

Leitura das contagens:

| Frase candidata | Total | Onde | Destino proposto |
|---|---|---|---|
| `em and com o piso` | 2 | ARQUITETURA 1 (DH, §2.1 #1); MATRIZ 1 (CH, 1245) | **Propor** como REVOGADA. Reescrever ARQUITETURA e pôr MATRIZ 1245 em CITACOES (n=1) |
| `em conjuncao com o piso` | 3 | MATRIZ 2 (719 DH; 1241 CH); prompts 1 (89, CH) | **Propor**. Reescrever 719; CITACOES para 1241 e prompts 89 |
| `piso de leitura` | 7 | ARQUITETURA 1 (DH); MATRIZ 5 (59 CH; 286 DH; 308 DH; 480 DH; 488 NEUTRO); auth 1 (160 CH) | **Propor só depois** de reescrever as 3 DH e de decidir 488 (ponteiro para o CLAUDE.md) |
| `papel_atual() is not null` | 7 | ARQUITETURA 1 (DH); RUNBOOK 1 (129, storage, fica); MATRIZ 5 (467 DH; 480 DH; 493 CH; 505 CH; 1021 CH) | **Não propor** como REVOGADA: a forma continua no corpo de `pode_ler_arquivo_termo` (storage) depois da F72. Revogar a leitura de 19 tabelas, não a expressão |
| `13 policies de select` | 4 | RUNBOOK 1 (1216, CH, dentro do Anexo A: a contagem de `13` aparece como "13 policies de SELECT" no texto de correção); MATRIZ 3 (59 CH; 286 DH; 308 DH) | **Propor** (ou usar `13 + 1`). Com as duas DH reescritas, fica só CITACOES |
| `+ 1 no select` | 2 | RUNBOOK 1 (1219, CH); MATRIZ 1 (308, DH mas fica no bucket) | **Não propor**: o "+ 1" é o bucket `termos`, que continua |
| `13 + 1` | 0 | — | Não aparece em nenhum vivo; pode entrar como guarda preventiva (0 ocorrências, 0 CITACOES) |
| `19 policies de select` | 1 | MATRIZ 1 (467, DH) | **Propor** depois de reescrever 467 (vira "nas 19 policies, o recorte") |
| `20 policies de select` | 1 | MATRIZ 1 (1021, CH) | Entra em CITACOES (n=1). Não propor: a contagem é de F62 |
| `piso sai na f72` | 1 | ARQUITETURA 1 (89, DH) | **Não propor**: é frase futura. Some quando a F72 chegar |
| `ate a f72` | 2 | MATRIZ 2 (719 DH; 1299 CH) | Não propor: é frase de prazo, cai com a F72 |
| `piso de hoje` | 3 | RUNBOOK 1 (1803, CH); MATRIZ 2 (1245, 1269, CH) | Entra em CITACOES se virar REVOGADA. Não propor sozinha |

Para o `docs-vivos.test.ts` (`REVOGADAS`): as frases que a F72 pode propor são **`em and com o piso`** e **`em conjuncao com o piso`** (duas expressões que só existem como texto de regra, sem uso em código). `piso de leitura` entra depois da reescrita. `papel_atual() is not null` e `+ 1 no select` ficam fora. Cada frase proposta exige o `CITACOES` exato (n) conforme a tabela acima.

## 4. Pendências e riscos

- **P1 · `docs/MATRIZ-REGRAS.md:488`** aponta para "CLAUDE.md (modelo de acesso: o piso de leitura)". O `CLAUDE.md` da raiz não tem a palavra "piso" (contagem zero). A referência já está sem alvo. Corrigir na F72.
- **P2 · `docs/RUNBOOK-BANCO.md:1800-1808`** é uma receita datada (Anexo F66) que ensina a copiar o piso no `alter policy`. Não é descrição de hoje, mas quem reusar a receita depois da F72 vai reintroduzir o piso. Sugiro uma nota datada no próprio anexo, na F72.
- **P3 · `supabase/CLAUDE.md:129`** cita as listas de teste `k_piso_legada` e `k_piso_colegas`. São nomes de catálogo, não frase de documento, mas a F72 tem de trocar as listas `k_piso_papel` (19 tabelas) no catálogo, que hoje aparecem como "piso" em `docs/MATRIZ-REGRAS.md:467`.
- **P4 · Bucket `termos` (storage)**: `docs/MATRIZ-REGRAS.md:305`, `docs/RUNBOOK-BANCO.md:127-130` e a parte "+ 1 no SELECT do bucket" de `MATRIZ:308` ficam verdadeiros na F72. Não reescrever na F72; o texto precisa de emenda própria quando a F73 tirar o piso de storage.
- **P5 · Frase da linha R-ACC-02/25 (MATRIZ 286, 308)**: as linhas têm marcas de emenda, mas a frase "exigem `papel_atual() is not null`" descreve o estado de hoje. Classifiquei como DH. Se a F72 preferir tratar a linha como emenda datada, muda 2 ocorrências de DH para CH, e o censo sai com 5 DH em vez de 7.
- **P6 · Anexos de `docs/prompts/README.md`**: a linha da F72 ainda não consta na tabela de fases (a ordem existe no branch, a linha não). Não contei como ocorrência; quando entrar, deve nascer como CH ou sem piso.

## 5. Números medidos (resumo)

- Documentos vivos varridos: **28** (9 inteiros + 3 ADRs no cabeçalho + 1 raiz + 15 aninhados).
- Ocorrências relevantes classificadas: **DESCRICAO-DE-HOJE a reescrever 7**; **DESCRICAO-DE-HOJE que fica 2**; **CITACAO-HISTORICA 35**; **NEUTRO 15**.
- Frases candidatas com contagem normalizada: `em and com o piso` **2**; `em conjuncao com o piso` **3**; `piso de leitura` **7**; `papel_atual() is not null` **7**; `13 + 1` **0**; `13 policies de select` **4**; `19 policies de select` **1**; `20 policies de select` **1**.
- Destino proposto para `REVOGADAS`: `em and com o piso`, `em conjuncao com o piso`; depois da reescrita, `piso de leitura` e `19 policies de select`; `13 + 1` como guarda preventiva.
