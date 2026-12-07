# Sabotagem G, o registro que vaza: a ficha lê o ativo SEM a empresa escolhida (renderiza o de outra empresa)

Arquivo sabotado: `src/app/(app)/ativos/[id]/page.tsx` (md5 antes c6d42f46e581b23e3985dd9b61c07235; restaurado, md5 depois c6d42f46e581b23e3985dd9b61c07235).
Travas rodadas: `src/app/(app)/ativos/rotas-por-empresa.test.tsx`.

## O trecho plantado

```diff
-   const ativo = await buscarAtivoPorId(id, empresa)
+   const ativo = await buscarAtivoPorId(id, undefined as unknown as string)
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × ativo de outra empresa alcançável: SÓ o aviso, com o nome do contexto e a própria rota 9ms
 Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |componentes| src/app/(app)/ativos/rotas-por-empresa.test.tsx > /ativos/[id] — a ficha > ativo de outra empresa alcançável: SÓ o aviso, com o nome do contexto e a própria rota
AssertionError: expected "vi.fn()" to be called with arguments: [ …(2) ]
```

## Restaurado (exit 0) — controle

```
 Test Files  1 passed (1)
      Tests  12 passed (12)
```
