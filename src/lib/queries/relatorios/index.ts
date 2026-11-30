import 'server-only'
// Barrel público da camada de dados dos relatórios (OS-F3 3.6), do lado do OPERADOR.
//
// F68B (30/11/2026) — a MONTAGEM do relatório saiu daqui para `src/lib/relatorios/montagem/**` e recebe uma FONTE DE
// LEITURA em vez de um client (decisão 30/11-1 do Johnny: a montagem é UMA, para o operador e para a porta pública). As
// leituras do operador moram em `fonte-operador.ts` (as consultas de sempre, movidas sem mudança); o que este barrel
// exporta é o que as páginas e as actions do operador usam: a fonte, a montagem (reexportada), a filial pelo slug, as
// últimas movimentações do dashboard e as pendências. As funções de montagem que só o snapshot usa
// (`getPorMotivo`, `getResumoPeriodo`, `getSerieMovimentacoes`) deixaram de ser exportadas daqui: nenhum consumidor
// fora do snapshot as chamava.
//
// F60 — `getKpis` SAIU daqui: o dashboard conta por `rel_contagem_status_filiais` em `queries/dashboard.ts`. A regra dos
// oito números continua uma só (`kpisDeEstado`/`kpisDeContagens`, lado a lado em `relatorios/montagem/estoque.ts`).

export type { DbClient, Filial } from './comum'
export { fonteDoOperador, getUltimasMovimentacoes, resolverFilialPorSlug } from './fonte-operador'
export { getPendencias } from './pendencias'
export { getSnapshotRelatorioV2 } from '@/lib/relatorios/montagem/snapshot'
