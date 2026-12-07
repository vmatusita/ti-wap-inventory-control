# Sabotagem E, o recorte universal de volta: `recorteDe()` devolve `RECORTE_UNIVERSAL`

Arquivo sabotado: `src/lib/auth/recorte-leitura.ts` (md5 antes 2785c11290c665b6db7dcbd382792fc7; restaurado, md5 depois 2785c11290c665b6db7dcbd382792fc7).
Travas rodadas: `src/lib/auth/recorte.test.ts`, `src/lib/empresa/sem-mistura.test.ts`, `src/lib/empresa/nada-muda.test.ts`.

## O trecho plantado

```diff
- export function recorteDe(contexto: ContextoDoRecorte): RecorteDeLeitura {
-   return Object.freeze({
+ export function recorteDe(contexto: ContextoDoRecorte): RecorteDeLeitura {
+   if (contexto) return RECORTE_UNIVERSAL
+   return Object.freeze({
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × `efetivar` sem filtro pedido continua `todas` (nunca `nenhuma`, nunca uma lista inventada) 16ms
     × as chamadas do recorte novo = as do universal + exatamente a condição de empresa da família da fonte 3ms
     × só com a SEGUNDA empresa no acervo os dois divergem — e a diferença são exatamente as linhas da outra empresa 6ms
     × lista ∩ recorte: fica só o que o recorte alcança 7ms
     × `todas` com o recorte da empresa continua `todas` (a tela de hoje) — e o escopo da empresa viaja junto 1ms
     × interseção vazia é `nenhuma` — o fail-open que a fase fecha 1ms
     × a família por slug intersecta pelo SLUG 1ms
     × o terceiro valor: as linhas sem unidade que o recorte alcança são as da escolhida (a consulta amarra a empresa) 1ms
     × a porta é o universal; `recorteDe` monta o da empresa, com as unidades congeladas 1ms
 Test Files  2 failed | 1 passed (3)
      Tests  9 failed | 22 passed (31)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 9 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |puro| src/lib/auth/recorte.test.ts > efetivar é uma INTERSEÇÃO de verdade — alimentada com um recorte restrito, ela corta > lista ∩ recorte: fica só o que o recorte alcança
AssertionError: expected { modo: 'lista', …(2) } to deeply equal { modo: 'lista', valores: [ 2 ], …(1) }
 FAIL  |puro| src/lib/auth/recorte.test.ts > efetivar é uma INTERSEÇÃO de verdade — alimentada com um recorte restrito, ela corta > `todas` com o recorte da empresa continua `todas` (a tela de hoje) — e o escopo da empresa viaja junto
AssertionError: expected null to deeply equal { …(3) }
 FAIL  |puro| src/lib/auth/recorte.test.ts > efetivar é uma INTERSEÇÃO de verdade — alimentada com um recorte restrito, ela corta > interseção vazia é `nenhuma` — o fail-open que a fase fecha
AssertionError: expected { modo: 'lista', …(2) } to deeply equal { modo: 'nenhuma' }
 FAIL  |puro| src/lib/auth/recorte.test.ts > efetivar é uma INTERSEÇÃO de verdade — alimentada com um recorte restrito, ela corta > a família por slug intersecta pelo SLUG
AssertionError: expected { modo: 'lista', …(2) } to deeply equal { modo: 'lista', …(2) }
 FAIL  |puro| src/lib/auth/recorte.test.ts > efetivar é uma INTERSEÇÃO de verdade — alimentada com um recorte restrito, ela corta > o terceiro valor: as linhas sem unidade que o recorte alcança são as da escolhida (a consulta amarra a empresa)
AssertionError: expected { modo: 'lista', …(2) } to deeply equal { modo: 'somente-sem-unidade' }
 FAIL  |puro| src/lib/auth/recorte.test.ts > a PORTA é o universal (a seleção passa inteira) e a sessão da área logada exige o contexto > a porta é o universal; `recorteDe` monta o da empresa, com as unidades congeladas
AssertionError: expected { alcance: 'universal' } to deeply equal { alcance: 'empresa', …(2) }
 FAIL  |puro| src/lib/empresa/nada-muda.test.ts > F70 · trava 10 — o mundo de uma empresa só tem a condição de empresa a mais > `efetivar` sem filtro pedido continua `todas` (nunca `nenhuma`, nunca uma lista inventada)
AssertionError: expected [] to deeply equal [ [ 'eq', 'empresa_id', …(1) ] ]
 FAIL  |puro| src/lib/empresa/nada-muda.test.ts > F70 · trava 10 — o mundo de uma empresa só tem a condição de empresa a mais > as chamadas do recorte novo = as do universal + exatamente a condição de empresa da família da fonte
AssertionError: expected [] to deeply equal [ [ 'eq', 'empresa_id', …(1) ] ]
 FAIL  |puro| src/lib/empresa/nada-muda.test.ts > F70 · trava 10 — o mundo de uma empresa só tem a condição de empresa a mais > só com a SEGUNDA empresa no acervo os dois divergem — e a diferença são exatamente as linhas da outra empresa
AssertionError: expected [ { …(2) }, { …(2) }, { …(2) }, …(5) ] to deeply equal [ { …(2) }, { …(2) }, { …(2) }, …(1) ]
```

## Restaurado (exit 0) — controle

```
 Test Files  3 passed (3)
      Tests  31 passed (31)
```
