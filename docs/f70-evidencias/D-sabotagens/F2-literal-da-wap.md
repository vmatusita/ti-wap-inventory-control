# Sabotagem F (variante), o literal da WAP num arquivo do app

> **A primeira passada desta sabotagem saiu VERDE** (exit 0): a catraca só procurava o NOME `EMPRESA_LEGADA_ID`, e o UUID escrito
> à mão passava. Furo real, achado pela sabotagem: a catraca ganhou o caso "o UUID da WAP escrito à mão também não aparece
> no app fora de empresa-legada.ts" (`src/lib/auth/empresa-legada-catraca.test.ts`). A saída abaixo é a da segunda passada.

Arquivo sabotado: `src/lib/queries/kits.ts` (md5 antes af24d6d146d195ed4926466640586dc5; restaurado, md5 depois af24d6d146d195ed4926466640586dc5).
Travas rodadas: `src/lib/auth/empresa-legada-catraca.test.ts`.

## O trecho plantado

```diff
- export async function listarKitsAtivos(empresaId: string): Promise<Kit[]> {
-   const supabase = await createClient()
+ export async function listarKitsAtivos(empresaId: string): Promise<Kit[]> {
+   empresaId = empresaId || '00000000-0000-4000-a000-000000000001'
+   const supabase = await createClient()
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × o UUID da WAP escrito à mão também não aparece no app fora de empresa-legada.ts 73ms
 Test Files  1 failed (1)
      Tests  1 failed | 32 passed (33)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |puro| src/lib/auth/empresa-legada-catraca.test.ts > a catraca da empresa da sessão no app (F70) > o UUID da WAP escrito à mão também não aparece no app fora de empresa-legada.ts
AssertionError: o UUID da WAP voltou ao app à mão: a empresa é a da sessão ou a da filial: expected [ 'src/lib/queries/kits.ts' ] to deeply equal []
```

## Restaurado (exit 0) — controle

```
 Test Files  1 passed (1)
      Tests  33 passed (33)
```
