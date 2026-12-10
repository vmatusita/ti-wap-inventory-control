import 'server-only'
import { cache } from 'react'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { unidadesDaEscolhida } from '@/lib/empresa/contexto'
import type { DbClient } from './comum'

// O RECORTE DAS `rel_*_filiais` — onde o "todas" vira LISTA (F60 · PLAN-F60 §6.3 e §10, decisão 2).
//
// Até a F59 o consolidado era `p_filial = null`: o nulo significava "tudo", e uma função que
// recebesse NULL por engano devolvia o acervo inteiro sem erro. As `rel_*_filiais` recebem uma
// LISTA obrigatória (`p_filiais smallint[]`, ligada por `= any`), e NULL ou `'{}'` dão zero linhas.
// O consolidado passa a ser, então, a lista EXPLÍCITA de todas as filiais — e ela nasce aqui, num
// lugar só. O lote 1 a usou nos KPIs do dashboard (`queries/dashboard.ts`); o lote 2 acrescentou
// `recorteDeFiliais` ao lado, e é por ela que o relatório inteiro chega às `rel_*_filiais`.

/**
 * Os ids de TODAS as filiais DE UMA EMPRESA, INCLUSIVE as desativadas, em ordem de id — o recorte do CONSOLIDADO.
 *
 * F70 (PLAN-F70 §2.4/§2.6): a leitura leva a igualdade de empresa (`daEmpresa`). Antes lia as filiais que a RLS mostrava — A+B
 * para quem alcança as duas — e o Consolidado de A somava ativo de B (e o snapshot o gravava).
 *
 * ⚠ SEM filtro de `ativo`, e não é descuido. `listarFiliais()` (`queries/filiais.ts`) lê só as
 * ATIVAS, porque serve filtros e destinos de escrita; usá-la aqui apagaria do consolidado, em
 * silêncio, o ativo, o lançamento e a movimentação que ainda moram numa filial desativada (fato 9).
 * Como `ativos`/`movimentacoes`/`lancamentos_item` têm `filial_id` NOT NULL com FK para `filiais`,
 * esta lista cobre exatamente o conjunto que `p_filial = null` cobria — o número do consolidado
 * não muda. A RLS de `filiais` recorta só pela empresa (`using (empresa_id = any (array (select
 * empresas_do_membro())))`, 0250; até a F72 era `papel_atual() is not null`, 0070), e o client administrativo do visualizador por senha não passa por RLS: a lista é a
 * mesma para os dois.
 *
 * Ordem por `id` porque o recorte é CONJUNTO (`= any`): a ordem só existe para a lista ser
 * determinística entre renders e nos logs, nunca para mudar um resultado.
 *
 * ⚠ NUNCA TRUNCADA EM SILÊNCIO. O PostgREST corta todo `select` no `max-rows` do projeto; um
 * consolidado com uma filial a menos seria um número menor com cara de certo. A leitura pede o
 * `count` exato NA MESMA consulta e LANÇA se as linhas lidas não forem todas — sem supor quanto vale
 * o `max-rows` (a lição de `paginarTodos`: o teto é do servidor, não desta constante).
 *
 * MEMOIZADA POR REQUEST (`cache()` do React), com o CLIENT como argumento: o mesmo client desce
 * por toda leitura de um request (o snapshot inteiro recebe um só), e o `cache` compara argumento
 * por `Object.is` — client igual, uma leitura; client da sessão e client administrativo, entradas
 * separadas, como em `listarFiliais`. Fora de um render de Server Component (Server Action, script)
 * o `cache` não memoiza, e a leitura — de poucas linhas — continua correta. Uma falha também fica
 * memoizada até o fim do request (contrato do `cache`), e é o que se quer: o mesmo request não
 * deve ver dois consolidados diferentes.
 */
export const filiaisDaEmpresa = cache(async function filiaisDaEmpresa(
  client: DbClient,
  empresa: string,
): Promise<number[]> {
  const { data, error, count } = await daEmpresa(
    client.from('filiais').select('id', { count: 'exact' }),
    empresa,
  ).order('id', { ascending: true })
  if (error) throw new Error(`Falha ao ler as filiais do consolidado: ${error.message}`)
  const ids = (data ?? []).map((f) => f.id)
  if (count === null || count !== ids.length)
    throw new Error(
      `Falha ao ler as filiais do consolidado: ${ids.length} de ${count ?? '?'} filiais lidas. ` +
        'Um consolidado com filial a menos seria um número truncado com cara de certo.',
    )
  return ids
})

/**
 * F70 (PLAN-F70 §2.4) — o consolidado DA ESCOLHIDA: os ids de TODAS as filiais dela (ativas e desativadas), da fonte única
 * das unidades (`unidadesDaEscolhida()`, memoizada por request: nenhuma leitura a mais). Antes lia as da RLS — A+B para quem
 * alcança as duas. O parâmetro `client` é aceito e IGNORADO: as chamadas de antes (`filiaisDoConsolidado(client)`) seguem
 * compilando, mas a empresa sai do contexto, nunca do client. Só no render e na Server Action (lê o cookie); a fonte do
 * relatório, que já recebe a empresa e roda também em script, usa `filiaisDaEmpresa(client, empresa)`.
 */
export const filiaisDoConsolidado = cache(async function filiaisDoConsolidado(...[]: [_client?: DbClient]): Promise<number[]> {
  return (await unidadesDaEscolhida()).map((u) => u.id)
})

/**
 * O recorte de uma leitura de relatório como a LISTA que as `rel_*_filiais` exigem — o ÚNICO lugar
 * onde o `null` da camada de relatório morre (F60 · PLAN-F60 §6.3, decisão 2).
 *
 * `null` → `filiaisDaEmpresa(client, empresa)`: TODAS as filiais DA EMPRESA, inclusive as desativadas, que é o que
 * `p_filial = null` cobria. Um número → `[filialId]`, sem ler nada.
 *
 * ⚠ POR QUE A CAMADA CONTINUA `number | null` POR DENTRO: `getSnapshotRelatorioV2` e as leituras
 * que ele reparte recebem `filialId: number | null` desde a F3, e mudar a assinatura delas todas é
 * a virada de recorte da F63 (decisão escrita no PLAN). Até lá o nulo continua significando "o
 * consolidado" DENTRO da camada — mas nunca atravessa a porta: `chamarRpc` recusa `null` em
 * `p_filiais` em compilação, e toda chamada de `rel_*_filiais` do relatório passa por aqui.
 *
 * ⚠ SEM filtro de `ativo` no ramo de um número, de propósito: uma filial desativada pedida pelo id
 * recorta por ela, como `p_filial = <id>` fazia. E sem conferir se o id existe: um id que não é
 * filial dá ZERO linhas nas sete (o `= any` não casa nada; em `rel_mov_itens_filiais` e
 * `rel_saldo_itens_filiais`, a guarda de existência do recorte) — onde as velhas de itens
 * devolviam o catálogo zerado, que o relatório já escondia por não ter sinal nenhum.
 */
export async function recorteDeFiliais(
  client: DbClient,
  filialId: number | null,
  // F70: o Consolidado é o DA EMPRESA da fonte (`fonteDoOperador(client, empresa)`) — nunca as filiais de todas as empresas.
  empresa: string,
): Promise<number[]> {
  return filialId === null ? filiaisDaEmpresa(client, empresa) : [filialId]
}
