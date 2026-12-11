// AS REMOÇÕES DE STORAGE DA REDE DO PILOTO (F73 · PLAN-F73 D4/D7/D9/D14).
//
// Três ferramentas da plataforma tiram objeto do Storage, e todas passam por aqui — uma função por bucket, com o bucket
// em LITERAL (a trava `src/lib/actions/backup-completude.test.ts` classifica cada `.from('<bucket>').remove(` do `src/`
// e reprova bucket em variável):
//
//   · `termos` — a REMOÇÃO de uma empresa apaga os `.docx` das linhas que o banco acabou de apagar. Não copia para o
//     `backups-import` (a remoção apaga também o prefixo da empresa ali): a cópia é o snapshot `antes_de_remover` que o
//     banco EXIGE (≤ 30 min, hash igual ao de agora — `remover_empresa`, 0263), que guarda cada `.docx` byte a byte no
//     bucket `snapshots`;
//   · `backups-import` — a remoção (o prefixo da empresa) e o expurgo da categoria `backups_import`. O expurgo não guarda
//     cópia de propósito (decisão 11/12-4, ata da F73);
//   · `snapshots` — a poda semanal dos SEUS próprios semanais, o expurgo da categoria `snapshots`, a faxina dos `.docx`
//     que nenhum manifesto cita, e a limpeza de um snapshot que subiu mas cujo registro o banco recusou.
//
// O client vem de fora (o administrativo, criado por quem chama — a Server Action depois da guarda, a rota agendada
// depois do CRON_SECRET, o script de ensaio com a guarda de ensaio). Este módulo não invoca `createAdminClient()`.
// Sem `server-only`: os scripts de ensaio o usam por `tsx`.

import type { SupabaseClient } from '@supabase/supabase-js'

type ClientStorage = Pick<SupabaseClient, 'storage'>

/** Quantos caminhos por chamada de `remove()` — o mesmo lote da porta dos `.docx` (F54). */
const LOTE = 500

export type ResultadoDaRemocao = { removidos: number; falhas: string[] }

function emLotes(caminhos: readonly string[]): string[][] {
  const lotes: string[][] = []
  for (let i = 0; i < caminhos.length; i += LOTE) lotes.push(caminhos.slice(i, i + LOTE))
  return lotes
}

/** Os `.docx` de uma empresa removida (a lista que `remover_empresa` DEVOLVEU — nunca um caminho montado aqui). */
export async function removerDocxDaEmpresaRemovida(
  admin: ClientStorage,
  caminhos: readonly string[],
): Promise<ResultadoDaRemocao> {
  const r: ResultadoDaRemocao = { removidos: 0, falhas: [] }
  for (const loteTermos of emLotes(caminhos)) {
    const { data, error } = await admin.storage.from('termos').remove(loteTermos)
    if (error) r.falhas.push(error.message)
    else r.removidos += data?.length ?? 0
  }
  return r
}

/** Objetos do `backups-import` (a lista que `remover_empresa` ou `expurgar_retidos` DEVOLVEU). */
export async function removerBackupsDaEmpresa(
  admin: ClientStorage,
  caminhos: readonly string[],
): Promise<ResultadoDaRemocao> {
  const r: ResultadoDaRemocao = { removidos: 0, falhas: [] }
  for (const loteBackups of emLotes(caminhos)) {
    const { data, error } = await admin.storage.from('backups-import').remove(loteBackups)
    if (error) r.falhas.push(error.message)
    else r.removidos += data?.length ?? 0
  }
  return r
}

/** Objetos do bucket `snapshots` (poda, expurgo, faxina dos `.docx`, limpeza do registro recusado). */
export async function removerDoBucketDeSnapshots(
  admin: ClientStorage,
  caminhos: readonly string[],
): Promise<ResultadoDaRemocao> {
  const r: ResultadoDaRemocao = { removidos: 0, falhas: [] }
  for (const loteSnapshots of emLotes(caminhos)) {
    const { data, error } = await admin.storage.from('snapshots').remove(loteSnapshots)
    if (error) r.falhas.push(error.message)
    else r.removidos += data?.length ?? 0
  }
  return r
}
