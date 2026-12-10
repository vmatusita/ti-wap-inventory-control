# F72 · Frente E · as frases revogadas por documento, antes e depois

Data: 10/12/2026. Método: o `normalizar` e o `contar` de `scripts/docs/docs-vivos.test.ts` reimplementados num script temporário (fora do repositório); o universo é o da trava (28 documentos: 9 vivos inteiros, 3 ADRs só no cabeçalho, o `CLAUDE.md` da raiz e os 15 aninhados). **Antes** = `git show HEAD:<doc>`; **depois** = a árvore de trabalho no fim da Frente E. Colunas, nesta ordem: `em and com o piso` | `em conjuncao com o piso` | `13 + 1` | `19 policies de select`. Os documentos que não aparecem têm 0 | 0 | 0 | 0 nos dois momentos.

## Antes (HEAD)

```
docs/ARQUITETURA.md                1 | 0 | 0 | 0
docs/MATRIZ-REGRAS.md              1 | 2 | 0 | 1
docs/prompts/README.md             0 | 1 | 0 | 0
```

## Depois

```
docs/MATRIZ-REGRAS.md              1 | 1 | 0 | 0
docs/prompts/README.md             0 | 1 | 0 | 0
```

## O que mudou, ocorrência a ocorrência

| Documento | Frase | Antes → depois | O que foi feito |
|---|---|---|---|
| `docs/ARQUITETURA.md` | `em and com o piso` | 1 → 0 | descrição de hoje (§4.1, o bullet da leitura) reescrita: a leitura pelo recorte, o piso como história |
| `docs/MATRIZ-REGRAS.md` | `em and com o piso` | 1 → 1 | citação histórica (a abertura da emenda F66): entra em `CITACOES` com n = 1 |
| `docs/MATRIZ-REGRAS.md` | `em conjuncao com o piso` | 2 → 1 | a do bloco de código da R-ACC-68 (descrição de hoje) reescrita; a outra, o título da emenda F66, entra em `CITACOES` com n = 1 |
| `docs/MATRIZ-REGRAS.md` | `19 policies de select` | 1 → 0 | a R-ACC-32 (descrição de hoje) reescrita: "nenhuma policy cita `papel_atual()`; as 19 de leitura são o recorte" |
| `docs/prompts/README.md` | `em conjuncao com o piso` | 1 → 1 | a linha da F66 (fase concluída, datada): entra em `CITACOES` com n = 1 |
| (os demais) | `13 + 1` | 0 → 0 | guarda preventiva: a frase não existe em nenhum vivo; a emenda F72 e os textos novos a evitam |

A emenda F72 da MATRIZ e o Anexo F72 do RUNBOOK foram escritos evitando as quatro frases ("o piso saiu do AND", "as 19 de leitura"): zero ocorrência nova. `piso de leitura` e `papel_atual() is not null` NÃO são revogadas (PLAN-F72 decisão 10) e seguem aparecendo em frases verdadeiras e em citações datadas.

Resultado: `npx vitest run scripts/docs/` verde (3 arquivos, 28 testes). As três entradas novas de `CITACOES` e as quatro de `REVOGADAS` estão em `scripts/docs/docs-vivos.test.ts`. A sabotagem F (a frase devolvida a `ARQUITETURA.md`) ficou vermelha apontando o arquivo: `H-sabotagens/F-frase-revogada.txt`.
