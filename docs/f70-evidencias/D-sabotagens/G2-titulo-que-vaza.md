# Sabotagem G (variante), o título que vaza: a `generateMetadata` da ficha lê o patrimônio sem a igualdade

Arquivo sabotado: `src/app/(app)/ativos/[id]/page.tsx` (md5 antes c6d42f46e581b23e3985dd9b61c07235; restaurado, md5 depois c6d42f46e581b23e3985dd9b61c07235).
Travas rodadas: `src/app/(app)/ativos/rotas-por-empresa.test.tsx`.

## O trecho plantado

```diff
-     const { data } = await daEmpresa(
-       supabase.from('ativos').select('patrimonio').eq('id', id),
-       empresa,
-     ).maybeSingle()
+     void empresa
+     const { data } = await supabase.from('ativos').select('patrimonio').eq('id', id).maybeSingle()
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × lê com a igualdade da escolhida, e o patrimônio do ativo dela vai para o título 2980ms
 Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |componentes| src/app/(app)/ativos/rotas-por-empresa.test.tsx > /ativos/[id] — generateMetadata > lê com a igualdade da escolhida, e o patrimônio do ativo dela vai para o título
AssertionError: expected [ [ 'id', …(1) ] ] to deep equally contain [ 'empresa_id', …(1) ]
```

## Restaurado (exit 0) — controle

```
 Test Files  1 passed (1)
      Tests  12 passed (12)
```
