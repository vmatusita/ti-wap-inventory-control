# Sabotagem J, o rollback — `F70-desfaz.sql` e os rollbacks F62 a F69B (mesa PGlite 17.5, base 0001–0234)

## Os rollbacks, sem sabotagem

```
✓ f62_rollback — 4 asserções
✓ f63_rollback — 5 asserções
✓ f64_rollback — 5 asserções
✓ f65_rollback — 5 asserções
✓ f66_rollback — 6 asserções
✓ f66b_rollback — 5 asserções
✗ f67_rollback — 2 falha(s) ; 2 ✗: ✗ rb2 as policies de public e de storage depois do rollback são as do CI antes da 0185 — policies:48cba67f59b48cfd39c1c88f614b1bfc:62, esperado policies:df23857 | ✗ rb6 o só-expansão (0185–0192 reaplicadas, sem a contração): o rollback devolve o esquema do CI antes da 0185 — funcoes:e5a982611889d7d2a1059069e4b701bc:106|ga
✗ f67b_rollback — 2 falha(s) ; 2 ✗: ✗ rb4 as policies de public e de storage depois do rollback são as do CI na cadeia até a 0193 — policies:b8d14dfa7cc1fbebefac8af378c638e4:62, esperado policies: | ✗ rb7 o só-expansão (0194–0197 reaplicadas, sem a contração): o rollback devolve o esquema do CI na cadeia até a 0193: 1 de 1 fora da regra
✓ f67c_rollback — 11 asserções
✓ f68_rollback — 7 asserções
✓ f68b_rollback — 9 asserções
✓ f69_rollback — 10 asserções
✓ f69b_rollback — 15 asserções
✓ f70_rollback — 8 asserções
14 roteiro(s), 106 asserções; 2 com problema
```

As 4 falhas de f67/f67b (rb2/rb6, rb4/rb7) são as DIFERENÇAS DE AMBIENTE conhecidas da mesa: essas asserções comparam com
hashes de catálogo medidos no CI (o md5 de policies/funções da PGlite é outro). No CI elas passam desde a F67/F67B; o
`f70_rollback` não depende de hash medido e passa aqui (8 asserções).

## Sabotado 1 — a `v_estoque_atual` volta SEM `security_invoker`

```diff
- with (security_invoker = true) as
+ as
```

```
✗ f70_rollback — 2 falha(s) ; 2 ✗: ✗ rb2 as três views voltaram às formas da 0006, da 0060 e da 0052 (colunas, security_invoker, comentários sem a nota da 0234) — veio: filial,categoria,status,to | ✗ rb3 depois do desfaz o catálogo difere do de antes só no que a F70 pôs: a impressão muda (função, índices, colunas das views), o relacl e os grants das views 
1 roteiro(s), 8 asserções; 1 com problema
```

## Sabotado 2 — o desfaz esquece um dos cinco índices (`import_logs_empresa_created_idx`)

O roteiro reaplica a 0232 depois do desfaz (rb4/rb5) e ABORTA: `relation "import_logs_empresa_created_idx" already exists`
(saída da primeira tentativa, acima nesta sessão). No CI, com `ON_ERROR_STOP`, o roteiro reprova do mesmo jeito.
