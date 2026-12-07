# Sabotagens A, B, C e I — pelo injetor de mutações (mesa PGlite 17.5, base com 0001–0234)

Cada mutação planta o defeito num banco novo do dump e roda o roteiro que deve acusar (`node rodar.mjs mutar --ids …`).
A autoridade é o CI (`npm run db:test:mutations`, teto 229); a mesa antecipa.

| Sabotagem | Mutação | Roteiro | Rótulo que acusa |
|---|---|---|---|
| A, o cookie que autoriza | `contexto-aceita-empresa-forjada` | `contexto_da_sessao.sql` | C5a |
| B, a primeira que muda | `contexto-primeira-sem-ordem` | `contexto_da_sessao.sql` | C1a |
| C, a plataforma presa a uma empresa | `contexto-sem-ramo-plataforma` | `contexto_da_sessao.sql` | C4a |
| I, o índice que não serve | `indice-lista-ordem-trocada` | `planos_listas_f70.sql` | L1 |

## Saída real

```
✓ contexto-aceita-empresa-forjada — DETECTADA (C5a vermelho)
✓ contexto-sem-ramo-plataforma — DETECTADA (C4a vermelho)
✓ contexto-primeira-sem-ordem — DETECTADA (C1a vermelho)
✓ indice-lista-ordem-trocada — DETECTADA (L1 vermelho)
4 mutação(ões); 0 problema(s)
```

## Controle (sem sabotagem, a mesma base)

```
✓ isolamento_tenant — 53 asserções
✓ contexto_da_sessao — 22 asserções
✓ planos_listas_f70 — 7 asserções
3 roteiro(s), 82 asserções; 0 com problema
```

## A, também pelo forjado de `isolamento_tenant.sql` (a ordem pede este roteiro)

A mutação A plantada no começo de uma cópia do `isolamento_tenant.sql` (fora do repositório), na mesma base:

```
✗ isolamento_tenant — 1 falha(s) ; 1 ✗: ✗ F70-a e F70-b o p_empresa forjado (a empresa que a sessão não alcança) devolve UMA linha escolhida, a da própria empresa, e nenhuma da empresa alheia — só-A→B
1 roteiro(s), 53 asserções; 1 com problema
```
