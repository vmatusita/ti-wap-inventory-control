# Sabotagem F, a legada de volta: `empresaDaOperacao()` chamada num arquivo do app

Arquivo sabotado: `src/lib/queries/kits.ts` (md5 antes af24d6d146d195ed4926466640586dc5; restaurado, md5 depois af24d6d146d195ed4926466640586dc5).
Travas rodadas: `src/lib/auth/empresa-legada-catraca.test.ts`.

## O trecho plantado

```diff
- export async function listarKitsAtivos(empresaId: string): Promise<Kit[]> {
-   const supabase = await createClient()
+ export async function listarKitsAtivos(empresaId: string): Promise<Kit[]> {
+   empresaId = await empresaDaOperacao()
+   const supabase = await createClient()
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × nenhuma chamada de empresaDaOperacao() sobrou no app 100ms
 Test Files  1 failed (1)
      Tests  1 failed | 31 passed (32)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |puro| src/lib/auth/empresa-legada-catraca.test.ts > a catraca da empresa da sessão no app (F70) > nenhuma chamada de empresaDaOperacao() sobrou no app
AssertionError: a legada explícita saiu na F70: a empresa é a da sessão (aut.empresaId / empresaDaSessao) ou a da filial: expected [ 'src/lib/queries/kits.ts' ] to deeply equal []
```

## Restaurado (exit 0) — controle

```
 Test Files  1 passed (1)
      Tests  32 passed (32)
```
