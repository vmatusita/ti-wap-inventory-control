# Sabotagem D, o Consolidado que soma: `filiaisDoConsolidado` lê `filiais` pela RLS, sem a empresa

Arquivo sabotado: `src/lib/queries/relatorios/recorte-filiais.ts` (md5 antes 784572b190c996e813b9119653bfa4a5; restaurado, md5 depois 784572b190c996e813b9119653bfa4a5).
Travas rodadas: `src/lib/empresa/sem-mistura.test.ts`.

## O trecho plantado

```diff
- export const filiaisDoConsolidado = cache(async function filiaisDoConsolidado(...[]: [_client?: DbClient]): Promise<number[]> {
-   return (await unidadesDaEscolhida()).map((u) => u.id)
- })
+ export const filiaisDoConsolidado = cache(async function filiaisDoConsolidado(...[client]: [_client?: DbClient]): Promise<number[]> {
+   const { data } = await client!.from('filiais').select('id')
+   return (data ?? []).map((f) => f.id)
+ })
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × o consolidado (`filiaisDoConsolidado`) usa a empresa da sessão, não a lista que a RLS mostra 6ms
     × nenhuma leitura de `filiais` fica sem a empresa (fora as exceções nomeadas) 8ms
 Test Files  1 failed (1)
      Tests  2 failed | 8 passed (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |puro| src/lib/empresa/sem-mistura.test.ts > F70 · trava 4 — sem mistura de empresas no recorte e nas listas de filiais > o consolidado (`filiaisDoConsolidado`) usa a empresa da sessão, não a lista que a RLS mostra
AssertionError: expected 'filiaisDoConsolidado = cache(async fu…' to match /unidadesDaEscolhida\(\)/
 FAIL  |puro| src/lib/empresa/sem-mistura.test.ts > F70 · trava 4 — sem mistura de empresas no recorte e nas listas de filiais > nenhuma leitura de `filiais` fica sem a empresa (fora as exceções nomeadas)
AssertionError: expected [ Array(1) ] to deeply equal []
```

## Restaurado (exit 0) — controle

```
 Test Files  1 passed (1)
      Tests  10 passed (10)
```
