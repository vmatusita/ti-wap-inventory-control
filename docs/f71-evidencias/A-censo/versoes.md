# F71 · decisão 4 — censo das versões (somente leitura)

Fontes lidas: `src/lib/versoes/registry.ts` (1519 linhas), `src/lib/versoes/CLAUDE.md`, `src/lib/versoes/registry.test.ts`, `src/lib/versoes/cobertura-changelog.test.ts`, `src/lib/versoes/tipos.ts`, `src/app/(app)/versoes/page.tsx`, `src/lib/identidade/sem-sigla.test.ts`. Nada foi editado no repositório. Os números abaixo são contagens (grep/awk) sobre o arquivo na branch `f71-documentos-alcancam-o-sistema`.

Convenção das fontes: `reg:L<n>` = linha do `registry.ts`; "entrada" = bloco `{ versao, data, … }` de `VERSOES`.

## 1. Contagem e datas

- Entradas em `VERSOES`: **124** (`reg`, 124 linhas `versao:`; 124 `titulo:`; 124 `mudancas: [`; 89 `fase:`). Fonte: `registry.ts` L24 em diante.
- Formato do campo `data`: string ISO `yyyy-MM-dd` entre aspas simples, p.ex. `'2026-12-09'` (`tipos.ts` L8-9 descreve o formato). 124/124 seguem o padrão `9999-99-99`.
- Contagem por data (referência 2026-09-22):
  - `data < 2026-09-22`: **103**
  - `data = 2026-09-22`: **3** (1.67.0 · 1.66.7 · 1.66.6)
  - `data > 2026-09-22`: **18** (de 1.82.0 até 1.69.0)
- Mais nova: **1.82.0 · 2026-12-09** (`reg:L26-27`, `VERSOES[0]`).
- Mais antiga: **0.1.0 · 2026-07-10** (`reg` última entrada, L1489-1490). Empatada em data com a 0.2.0 (2026-07-10).
- Ordem e datas não crescentes conferidas por `registry.test.ts` (L88-97 e L50-59).

## 2. Ocorrências de nomes de cliente, empresa, filial e lugar

### 2a. Sigla WAP (palavra inteira)

- Total: **20 ocorrências de `WAP` maiúsculo** (como palavra), em **15 linhas** de texto, em **12 entradas**. Contagem por `grep -o` e conferida linha a linha.
- Formas `WAP0…`, `WAP-`, `NB-WAP`: **0 ocorrências** no registry (`grep -E 'WAP[-0-9]|[A-Za-z]WAP'` só acha o item 2c).
- Campo: 19 em `mudancas`, 1 em `titulo` (1.71.0, L201).

| versão | data | campo | linha | trecho literal (recorte) | nº de WAP na linha |
|---|---|---|---|---|---|
| 1.82.0 | 2026-12-09 | mudancas | L33 | "Para quem trabalha na WAP, a lista e os textos continuam os mesmos." | 1 |
| 1.81.0 | 2026-12-08 | mudancas | L48 | "Para quem trabalha na WAP, as telas continuam as mesmas: a sigla WAP, o mesmo amarelo…" | 2 |
| 1.75.0 | 2026-11-16 | mudancas | L130 | "…em vez de cair na WAP por padrão. Para a WAP, nada muda na tela: tudo continua sendo da WAP." | 3 |
| 1.74.0 | 2026-11-16 | mudancas | L143 | "…Para a WAP, gerar, baixar e regerar termos continua igual." | 1 |
| 1.74.0 | 2026-11-16 | mudancas | L144 | "…os administradores da WAP, só para leitura." | 1 |
| 1.73.0 | 2026-11-13 | mudancas | L157 | "…Para a WAP, o dia a dia é o mesmo…" | 1 |
| 1.73.0 | 2026-11-13 | mudancas | L159 | "…Para a WAP, os termos saem como sempre." | 1 |
| 1.71.0 | 2026-09-24 | titulo | L201 | "…com a WAP como única empresa, nada muda para ninguém" | 1 |
| 1.71.0 | 2026-09-24 | mudancas | L204 | "Hoje só existe a WAP, então a conferência a mais sempre concorda com a de antes." | 1 |
| 1.70.0 | 2026-09-23 | mudancas | L216 | "Hoje só existe a WAP, e nenhum dado foi regravado…" | 1 |
| 1.69.0 | 2026-09-23 | mudancas | L230 | "Hoje todos são da WAP, e o que for cadastrado a partir de agora também…" | 1 |
| 1.68.0 | 2026-09-23 | mudancas | L243 | "Hoje todos são da WAP, e o que for cadastrado…" + "…registrado como da WAP, sem ninguém precisar escolher." | 2 |
| 1.67.0 | 2026-09-22 | mudancas | L256 | "…que hoje é só a WAP. É o primeiro passo…" | 1 |
| 1.66.0 | 2026-09-17 | mudancas | L345 | "(\"… · Estoque TI WAP\")" + "dizia \"Estoque TI · WAP\"." | 2 |
| 0.2.0 | 2026-07-10 | mudancas | L1485 | "…sem nenhum dado real da WAP." | 1 |

Soma por linha: 1+2+3+1+1+1+1+1+1+1+2+1+2+1 = 20 (por entrada: 1.82.0=1, 1.81.0=2, 1.75.0=3, 1.74.0=2, 1.73.0=2, 1.71.0=2, 1.70.0=1, 1.69.0=1, 1.68.0=2, 1.67.0=1, 1.66.0=2, 0.2.0=1).

Caso à parte (minúsculo, não é a sigla maiúscula): `reg:L1266` (1.12.1, mudancas): "O acesso é o mesmo de quem usa @wap.ind.br." — domínio de e-mail da empresa. Casa o padrão do `sem-sigla` pelo ramo `wap\.ind`.

### 2b. Filiais e lugares

| nome | ocorrências | versão · data · campo · linha | trecho literal |
|---|---|---|---|
| Matriz | 1 | 1.7.0 · 2026-07-20 · mudancas · L1352 | "Cerca de 355 datas da Matriz que se perdiam na conversão voltaram a chegar corretas." (filial) |
| Linhares | 2 (na mesma linha) | 1.49.0 · 2026-09-01 · mudancas · L595 | "…"Números de Linhares"…" e "…Falta são de Linhares…" (filial) |
| São José dos Pinhais | 1 | 1.30.0 · 2026-08-04 · mudancas · L997 | "…e não mais sempre São José dos Pinhais." (cidade do termo, não é filial) |
| Brasil | 1 | 1.38.0 · 2026-08-10 · mudancas · L891 | "…agora ele monta perto dos dados, no Brasil." (país) |
| Serra | 0 | — | — |
| Vitória | 0 | — | — |
| Eusébio | 0 | — | — |
| Afonso Pena | 0 | — | — |
| CD-… | 0 | — | — |

Filiais citadas como nome real: só Matriz e Linhares. Nenhum outro nome de filial aparece no registry.

### 2c. Empresas, marcas e produtos (outros nomes próprios)

| nome | ocorrências | versão · data · campo · linha | trecho literal |
|---|---|---|---|
| Stefanini | 1 | 1.12.1 · 2026-07-22 · **titulo** · L1263 | "Login liberado para os e-mails da Stefanini" (empresa) |
| Fresnomaq | 0 | — | — |
| HP (marca de equipamento) | 3 na mesma linha | 1.11.0 · 2026-07-20 · mudancas · L1299 | "(marca HP, modelo \"HP Pro SFF 280 G9\") deixou de virar \"HP HP…\"" — fabricante, não cliente |
| Excel (produto) | 4 | 1.40.5 · L798 (mudancas); 1.12.0 · L1273 (titulo); 1.7.0 · L1349 (titulo); 1.7.0 · L1351 (mudancas) | "O arquivo de Excel do histórico…"; "…colar do Excel…"; "Importação lê a planilha do Excel direto"; "…o arquivo do Excel original…" — produto, não cliente |
| Pulsus (campo de celular) | 1 | 1.30.0 · 2026-08-04 · mudancas · L996 | "Número, IMEI e Pulsus do celular viraram campos do ativo…" — nome de campo, não empresa (PENDENCIA se for marca de terceiro) |
| Estoque TI | 3 | 1.66.0 (L345); demais em títulos de outras entradas | nome do próprio sistema, não cliente |

### 2d. Nomes de pessoa e exemplos (mascarados — não são citados literais)

- 1.45.1 · 2026-08-31 · mudancas · L670: dois nomes de exemplo, um grafado sem acento e um com acento, em forma "[Nome] [Sobrenome]" (sobrenome aparece 2 vezes).
- 1.42.0 · 2026-08-28 · mudancas · L774: três grafias de um mesmo nome de exemplo ("[Nome] [Sobrenome]", caixa alta, minúsculas), sobrenome 1 vez na forma com inicial maiúscula.
- 1.41.0 · 2026-08-28 · mudancas · L786: "com o Fulano" — placeholder de desenvolvimento, sem pessoa real.

Ninguém citado com dado de linha real. Os três itens acima são exemplos de texto.

### 2e. Resumo numérico

- WAP palavra inteira: 20 ocorrências, 15 linhas, 12 entradas (+1 `wap.ind` em minúsculo, L1266).
- Filiais: Matriz 1, Linhares 2; Serra, Vitória, Eusébio, Afonso Pena, CD-: 0.
- Empresas: Stefanini 1; Fresnomaq 0.
- Marcas/produtos (não cliente): HP 3, Excel 4, Pulsus 1.
- Pessoas (exemplo): 3 linhas.

## 3. O que as travas de teste fazem com nomes

### 3a. `registry.test.ts` — lista literal de termos proibidos (L157-189)

Lista, na ordem do arquivo (21 termos): `Server Action`, `Server Component`, `RLS`, `row-level security`, `migration`, `trigger do banco`, `endpoint`, `payload`, `jsonb`, `PostgREST`, `Supabase`, `RPC`, `policy`, `Postgres`, `commit`, `deploy`, `enum`, `schema`, `Next.js`, `TypeScript`, `Vercel`.

Mecânica: `JSON.stringify(VERSOES)` e `texto.includes(termo)`, sensível a caixa (L183-188). Não contém WAP, filial, empresa nem nome de pessoa. Nenhum dos 21 termos casa com os nomes do censo acima.

Demais asserções do arquivo que tocam o texto: `mudancas` com 2 a 6 itens e sem quebra de linha (L106-115); `titulo` de uma linha (L99-104). Nada sobre nome próprio.

### 3b. `sem-sigla.test.ts` — réplica da `sem-wapismo` para `src/**`

- Padrão de busca da sigla (L34): `const PADRAO_SIGLA = /\bWAP\b|WAP\d|WAP-|wap\.ind/`
- Nome interno excluído (L37): `const NOME_INTERNO = /^(?:x-wap-|wap:|wap-)[\w:.-]*$/`
- `casa(texto)` (L69-72): exclui `NOME_INTERNO` e depois testa `PADRAO_SIGLA`.
- ISENTOS (L40-44), por prefixo `startsWith` (L80):
  - `'src/lib/ajuda/'` (decisão F56-12)
  - `'src/lib/versoes/registry.ts'` (L42, comentário: "o histórico: cada entrada é a fase em que o texto foi escrito")
  - `'src/lib/types/database.ts'` (gerado)
- PERMANENTES (L47-51), contados:
  - `src/lib/identidade/sistema.ts`: 1
  - `src/app/login/page.tsx`: 1
  - `src/lib/auth/dominios-email.ts`: 1
- Consequência: o `registry.ts` está FORA do censo do `sem-sigla`. Os 20 WAP do registry não são medidos por esta trava. Só o `PADRAO_SIGLA` do arquivo vale para os demais `src/**`.

Teste do regex (rodado com `node`):
- `WAP0001234` → casa: **sim** (pelo ramo `WAP\d`, "WAP0")
- `WAP0006026` → casa: sim
- `WAP-NB-1234` → casa: sim (ramo `WAP-`)
- `posse WAP` → casa: sim (`\bWAP\b`)
- `voce@wap.ind.br` → casa: sim (ramo `wap\.ind`)
- `x-wap-empresa` → não casa (nome interno)
- `SWAPPER` → não casa

### 3c. `cobertura-changelog.test.ts` (lido por completo, para o escopo)

Não olha nome. Lê `CHANGELOG.md` (L36-57), conta entradas por data (L95-113) e exige que cada entrada do changelog tenha versão própria na mesma data. Se F71 mexer nas datas ou criar versão nova, este teste é o que pega.

## 4. Tipo `EntradaVersao` e leitura da página

### 4a. Tipo (`src/lib/versoes/tipos.ts`, L5-19)

```
export type EntradaVersao = {
  versao: string        // L7  semver maior.menor.correcao
  data: string          // L9  ISO yyyy-MM-dd
  fase?: string         // L11 rótulo F*, opcional
  titulo: string        // L13 uma linha
  mudancas: string[]    // L18 de 2 a 6 itens (comentário L14-17: linguagem de operador)
}
```

Só esses cinco campos. Não há campo de autor, cliente, empresa ou filial.

### 4b. Como `/versoes` lê o registry hoje (`src/app/(app)/versoes/page.tsx`)

- L5: importa `VERSOES` e `versaoAtual` de `@/lib/versoes/registry`.
- L50: `const atual = versaoAtual()` (não `VERSOES[0]`, comentário L46-49).
- L44: `if (!operador) redirect('/login')`; sem consulta ao banco (o comentário L14 diz "nenhuma consulta ao banco").
- L65 e L87: `formatDate(atual.data)` e `formatDate(v.data)`.
- L71-122: `VERSOES.map((v) => …)` monta a lista; `eAtual = v.versao === atual.versao` (L72); `key={v.versao}` (L75); `v.fase` opcional (L94-107); `v.titulo` (L110); `v.mudancas.map` (L113-118).
- Metadata (L27-29) usa a identidade da empresa escolhida, não o registry.

### 4c. O comentário "Leitura livre"

`page.tsx` L13-16:
> "Historico de versoes do sistema (F35). Server Component que le SO o registry … nenhuma consulta ao banco, nenhum dado do acervo. Leitura livre para qualquer perfil ativo, do Consulta ao dev: e o piso de leitura do sistema, e nao ha nada aqui para escrever."

Ou seja: a página não lê o banco e aceita qualquer perfil ativo. O conteúdo da página é o próprio `VERSOES`, então qualquer nome que esteja no registry aparece para todo operador.

## Pendências

- PENDENCIA: confirmar se "Pulsus" (L996) é marca de terceiro ou nome de campo; o censo classifica como campo.
- PENDENCIA: o `package.json` não foi lido nesta tarefa; o `registry.test.ts` L129-131 é que trava a igualdade `VERSOES[0].versao` = `package.json.version`.
