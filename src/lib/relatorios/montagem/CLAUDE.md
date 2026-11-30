# CLAUDE.md — src/lib/relatorios/montagem/

Carrega quando você lê/edita algo aqui. A montagem ÚNICA do relatório ao vivo (F68B): a mesma para o operador e para a
porta pública. Só muda de onde vêm as linhas.

## O contrato

- `snapshot.ts`, `estoque.ts`, `movimentacoes.ts`, `itens.ts` recebem uma **`FonteRelatorio`** (`fonte.ts` é só tipos e a
  constante pura `TIPOS_DA_TABELA`) e montam o snapshot: os mapas, os casos, a ordem, os cortes, as marcas de estorno.
- **Nunca** cria client, nunca importa `@/lib/supabase/*` (só tipos), nunca importa `src/lib/queries/**` em runtime. Esta
  pasta está no fecho de `/r/**`, e `queries/relatorios/fronteira-viewer.test.ts` reprova a violação.
- A pessoa é campo anulável (`colaborador || setor || null`): a montagem já trata o nulo — não presuma que ela existe.

## As duas fontes

- `fonteDoOperador(client, empresa)` — `src/lib/queries/relatorios/fonte-operador.ts`: as consultas de sempre, com a sessão de
  quem está logado (RLS); traz as pendências.
- `fonteDaPorta(slug, token)` — `src/lib/relatorios/fonte-porta.ts`: os pedidos `ler_*` de `relatorio_publico_dados` por
  `lerPorta` (`src/lib/supabase/publico.ts`), como `anon`; `pendencias = null`, campos de pessoa `null`; toda resposta passa
  pela forma Zod do pedido (linha fora da forma lança).

## Acrescentar uma leitura

Método na interface + as **DUAS** fontes + (na porta) o pedido nominal em `dados`, a auxiliar SQL, a forma Zod em
`publico.ts` e a lista em `lista-branca-porta.ts`. Passo a passo e travas: Anexo F68B do `docs/RUNBOOK-BANCO.md`. Esquecer
uma ponta reprova na mesa (lista branca TS↔SQL) ou no CI (`f68b_equivalencia.sql`).

## A régua

`scripts/perf/regua-snapshot.mts` prova o "nada muda para o operador" (md5 do snapshot nas 21 combinações antes × depois de
mexer aqui) e, com `--porta`, a equivalência porta × operador. Mexeu na montagem: rode a régua nos dois lados.
