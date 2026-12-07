# Sabotagem H, a igualdade fora do caminho: `.eq('empresa_id', x)` cru na lista de kits, fora do helper

Arquivo sabotado: `src/lib/queries/kits.ts` (md5 antes af24d6d146d195ed4926466640586dc5; restaurado, md5 depois af24d6d146d195ed4926466640586dc5).
Travas rodadas: `src/lib/validators/empresa-acervo-sem-leitura.test.ts`, `src/lib/empresa/leitor-direto.test.ts`.

## O trecho plantado

```diff
-   const { data, error } = await daEmpresa(
-     supabase.from('kits_modelos').select(LEITURA_KITS_ATIVOS.select).eq('ativo', true),
-     empresaId,
-   ).order('nome', { ascending: true })
+   const { data, error } = await supabase
+     .from('kits_modelos')
+     .select(LEITURA_KITS_ATIVOS.select)
+     .eq('ativo', true)
+     .eq('empresa_id', empresaId)
+     .order('nome', { ascending: true })
```

## Com a sabotagem (exit 1) — VERMELHO

```
     × TODA leitura passa por daEmpresa, por recortarPorUnidade ou por uma exceção nominal com motivo 11ms
     × nenhuma consulta às oito (`.from` ou descritor de forma) cita empresa_id — fora das duas exceções nominais da F65 9ms
     × o literal empresa_id aparece EXATAMENTE onde a F62 o pôs, trecho a trecho, e em nenhum outro lugar 199ms
     × cada arquivo usa o helper EXATAMENTE o número de vezes que a emenda declara, e nenhum outro o usa 182ms
 Test Files  2 failed (2)
      Tests  4 failed | 94 passed (98)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |puro| src/lib/empresa/leitor-direto.test.ts > trava 8 — o leitor direto por empresa (§2.6) > TODA leitura passa por daEmpresa, por recortarPorUnidade ou por uma exceção nominal com motivo
AssertionError: leitura de tabela com empresa_id / view SEM a igualdade da empresa e SEM exceção nominal — peça a empresa (daEmpresa / recortarPorUnidade) ou declare a exceção com o motivo: expected [ Array(1) ] to deeply equal []
 FAIL  |puro| src/lib/validators/empresa-acervo-sem-leitura.test.ts > ninguém lê empresa_id do acervo antes da F66 — TS (decisão 7) > nenhuma consulta às oito (`.from` ou descritor de forma) cita empresa_id — fora das duas exceções nominais da F65
AssertionError: expected [ Array(1) ] to deeply equal []
 FAIL  |puro| src/lib/validators/empresa-acervo-sem-leitura.test.ts > ninguém lê empresa_id do acervo antes da F66 — a catraca do literal em src/** > o literal empresa_id aparece EXATAMENTE onde a F62 o pôs, trecho a trecho, e em nenhum outro lugar
AssertionError: empresa_id apareceu, sumiu ou mudou de consulta num arquivo de src/** — é leitura nova da coluna? O recorte do acervo é da F66: expected { …(19) } to deeply equal { …(18) }
 FAIL  |puro| src/lib/validators/empresa-acervo-sem-leitura.test.ts > F70 — o helper daEmpresa( contado por arquivo (decisão 10) > cada arquivo usa o helper EXATAMENTE o número de vezes que a emenda declara, e nenhum outro o usa
AssertionError: daEmpresa( apareceu, sumiu ou mudou de quantidade num arquivo — é leitura nova do acervo? Declare aqui, com o motivo: expected { …(27) } to deeply equal { …(27) }
```

## Restaurado (exit 0) — controle

```
 Test Files  2 passed (2)
      Tests  98 passed (98)
```
