import 'server-only'
import { rotularAutor } from '@/lib/autoria'
import { suporteDoSistema } from '@/lib/queries/suporte-do-sistema'
import type { TipoMovimentacao } from '@/lib/dominio'
import { OBS_CARGA_GOLIVE, OBS_IMPORT_STARTUP, OBS_SALDO_INICIAL } from '@/lib/dominio'
import { fimDoDiaSP } from '@/lib/format'
import type { Periodo } from '@/lib/relatorios/periodo'
import type { MovimentacaoRelatorio } from '@/lib/relatorios/tipos'
import { paginaAteOLimite } from '@/lib/relatorios/teto-tabela'
import { listarFiliaisDaEmpresa } from '@/lib/queries/filiais'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { chamarRpc } from '@/lib/supabase/rpc'
import { linhasDe } from '@/lib/supabase/linhas'
import {
  LEITURA_MOV_ITENS_DO_PERIODO,
  LEITURA_REL_ESTOQUE_ASOF,
  LEITURA_REL_FRESCOR_ITENS,
  LEITURA_REL_MOV_ITENS,
  LEITURA_REL_MOV_POR_MES,
  LEITURA_REL_POR_MOTIVO,
  LEITURA_REL_RESUMO,
  LEITURA_REL_SALDO_ITENS,
  LEITURA_TABELA_DO_PERIODO,
  LEITURA_ULTIMAS_MOVIMENTACOES,
} from '@/lib/queries/formas/relatorios'
import { mapaDeEstornos } from '@/lib/relatorios/montagem/movimentacoes'
import {
  TIPOS_DA_TABELA,
  type FamiliaTabela,
  type FonteRelatorio,
  type LinhaEstadoAtual,
} from '@/lib/relatorios/montagem/fonte'
import {
  CAP_ATIVOS,
  CAP_ITENS,
  CAP_LANCAMENTOS_ITEM,
  CAP_LOTE,
  CAP_LOTE_MOVIMENTACOES,
  CAP_MOVIMENTACOES,
  CAP_SALDO_ITENS_EM_NIVEIS,
  modeloDe,
  paginarPorIds,
  paginarTodos,
  type DbClient,
  type Filial,
} from './comum'
import { recorteDeFiliais } from './recorte-filiais'
import { getPendencias } from './pendencias'

// A FONTE DO OPERADOR (F68B · decisão 1) — as leituras do relatório ao vivo pelo client de SESSÃO, sob a RLS de quem está
// logado. São AS CONSULTAS DE ANTES DA F68B, movidas para cá SEM MUDAR NENHUMA (mesmas tabelas, colunas, filtros, ordem,
// página e teto): até a v1.76.0 elas moravam dentro da montagem (`queries/relatorios/{estoque,movimentacoes,itens,
// comum}.ts`), que recebia o client. A F68B separou as duas coisas para que a MESMA montagem
// (`relatorios/montagem/**`) servisse também a porta pública (`relatorios/fonte-porta.ts`), sem client nenhum.
//
// A régua que prova "nada mudou para o operador" é o md5 do snapshot ao vivo, para combinações fixas, antes e depois
// (`scripts/perf/regua-snapshot.mts`, PLAN-F68B decisão 11).
//
// F70 (PLAN-F70 §2.6, CRÍTICO) — A FONTE É DA EMPRESA. `fonteDoOperador(client, empresa)` já recebia a empresa para resolver o slug;
// agora ela recorta TODA leitura: a tabela do acervo lida aqui leva a igualdade de empresa (`daEmpresa`) — com `filialId` nulo
// (o Consolidado) e também com filial (a filial é da empresa; a igualdade é o mesmo recorte, e o índice da 0232 o serve) —, e as
// `rel_*_filiais` recebem a lista de filiais DA EMPRESA (`recorteDeFiliais(client, filialId, empresa)`). Antes, o Consolidado lia o
// que a RLS mostrava: para quem alcança A e B, somava as duas, e `gerarRelatorio` GRAVAVA o dado de B num snapshot de A (que
// qualquer membro de A abre, pela policy da 0178). A prova: `fonte-operador-empresa.test.ts`.
//
// ⚠ Este módulo NUNCA entra no fecho da árvore pública (`src/app/r/**`): `fronteira-viewer.test.ts` o proíbe pelo nome e
// por `queries/**`.

// ===========================================================================
// A filial
// ===========================================================================

// ⚠ LÊ O `error` — e é uma linha que separa "quebrou" de "quebrou em silêncio".
//
// Até a F50 esta função fazia `const { data } = await …` e descartava o `error`:
// qualquer falha virava `null`, e `null` vira `notFound()` em TODA rota de relatório
// — para o operador E para o visualizador por senha —, sem uma linha de log.
//
// Hoje `filiais.slug` é `unique` GLOBAL (`0003_tabelas.sql:11`), então não havia bug
// ativo: `maybeSingle()` sobre uma coluna única devolve 0 ou 1 linha, nunca duas. O
// conserto é PREVENTIVO, e a prevenção tem data marcada: quando a unicidade do slug
// passar a ser por empresa, dois slugs iguais em empresas diferentes farão o
// PostgREST devolver PGRST116 ("mais de uma linha"), e a versão antiga transformaria
// isso num 404 mudo em todo relatório — o modo de falha mais caro de diagnosticar,
// porque a tela não mente: ela some.
//
// F68B: movida de `comum.ts` para cá sem mudança (lá ela era a única leitura de um módulo que a árvore pública passou a
// alcançar como utilitário puro).
export async function resolverFilialPorSlug(
  client: DbClient,
  slug: string,
  // F67C (leitor (a)): o slug é único POR EMPRESA desde a F65 — a empresa recorta, e `maybeSingle` deixa de lançar com duas.
  empresa: string,
): Promise<Filial | null> {
  const { data, error } = await daEmpresa(client.from('filiais').select('id, nome, slug'), empresa)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(`Falha ao resolver a filial "${slug}": ${error.message}`)
  return data ?? null
}

// ===========================================================================
// O estado dos ativos (o caminho rápido e o as-of)
// ===========================================================================

// Fast path (§7): período terminando hoje → estado derivado atual (barato). A escolha do caminho é da montagem
// (`lerEstadoAtivos`, `relatorios/montagem/estoque.ts`); aqui, só a leitura.
async function lerEstadoAtual(client: DbClient, filialId: number | null, empresa: string): Promise<LinhaEstadoAtual[]> {
  type LinhaAtivo = LinhaEstadoAtual
  // Keyset pelo `id` (F60 · PLAN §2.1, #38): a ordem já era a PK, então a lista sai igual.
  return paginarTodos<LinhaAtivo>(
    'Falha ao ler estado atual',
    {
      porChave: (depoisDe, tamanho) => {
        let q = daEmpresa(
          client
            .from('ativos')
            .select('id, categoria, marca, modelo, filial_id, status, colaborador_atual, setor_atual')
            // F14: exclui as DUAS baixas terminais (descartado e devolvido ao fornecedor).
            .not('status', 'in', '("descartado","devolvido_fornecedor")'),
          empresa,
        )
        if (filialId) q = q.eq('filial_id', filialId)
        if (depoisDe !== null) q = q.gt('id', depoisDe)
        return q.order('id', { ascending: true }).limit(tamanho)
      },
      chaveDe: (r) => r.id,
    },
    CAP_ATIVOS,
  )
}

// A RPC devolve UMA LINHA POR ATIVO — o mesmo domínio do fast path acima, e
// portanto sujeita ao mesmo corte de 1.000 linhas do PostgREST. Ficou anos sem
// paginação porque o acervo cabia embaixo do teto; os imports de go-live
// (20–31/07/2026) o levaram a ~1,6 mil e o corte passou a valer, em silêncio:
// `kpis` (fast path, paginado) contava o acervo inteiro e `kpisAnterior` (aqui)
// parava em 1.000, e o comparativo do relatório anunciava centenas de ativos
// novos que nunca existiram.
//
// A função SQL está CORRETA e devolve tudo — o defeito era só a leitura. O
// `.order('ativo_id')` NÃO é enfeite: `rel_estoque_asof_filiais` não tem `order by` no
// corpo, e paginar por OFFSET sem ordem total repete e perde linhas quando o
// plano muda entre duas páginas (ver o bloco de `paginarTodos` em comum.ts).
// `ativo_id` é uuid e há uma linha por ativo, então é ordem total.
// F58: a linha as-of passa pela forma. `colaborador`/`setor` (e `marca`/`modelo`) chegam
// anuláveis desde a porta de RPC — é o SQL vivo que o diz, não o gerador — e a forma confere
// isso em runtime; a linha fora do formato LANÇA pelo mesmo caminho de erro desta função (e
// `getSerieEstado`, que a embrulha num try/catch, continua degradando igual).
//
// OFFSET, não keyset (F60 · PLAN §2.1, #39): a fonte é RPC, e o builder que a porta devolve
// não tem filtro no TIPO (`rpc.ts`) — o `.gt('ativo_id', …)` do keyset não compila. Teto: uma
// linha por ativo.
//
// F60 · lote 2 — o recorte é a LISTA (`recorteDeFiliais`: `null` → todas as filiais, inclusive
// desativadas; um id → `[id]`), lida UMA vez antes das páginas: todas as páginas recortam pela
// MESMA lista. A filial do as-of é a CALCULADA na data (a da última movimentação efetiva), e é
// sobre ela que a função recorta — não sobre `ativos.filial_id` de hoje (`0143`).
async function lerEstadoAsOf(client: DbClient, filialId: number | null, ate: string, empresa: string) {
  const filiais = await recorteDeFiliais(client, filialId, empresa)
  const brutas = await paginarTodos(
    'Falha ao reconstruir o estoque as-of',
    (from, to) =>
      chamarRpc(client, 'rel_estoque_asof_filiais', {
        p_filiais: filiais,
        p_data: ate,
      })
        .order('ativo_id', { ascending: true })
        .range(from, to),
    CAP_ATIVOS,
  )
  return linhasDe(brutas, LEITURA_REL_ESTOQUE_ASOF.forma, LEITURA_REL_ESTOQUE_ASOF.rotulo)
}

// Dados estáticos (patrimônio/marca/modelo) de um conjunto pequeno de ativos.
// `ids` tinha um teto ACIDENTAL: vinha de leituras que elas próprias truncavam
// em 1.000 (os retornos/devoluções de `manutencaoDeEstado`). Paginar aquelas
// tirou o teto daqui junto — e uma lista grande de uuids estoura a URL antes
// mesmo do corte de linhas. Por lotes resolve os dois.
//
// Keyset pelo `id`, por lote (F60 · PLAN §2.1, P2): a ordem já era a PK.
async function lerDadosAtivos(client: DbClient, ids: readonly string[], empresa: string) {
  type Linha = { id: string; patrimonio: string | null; marca: string | null; modelo: string | null; filial_id: number }
  return paginarPorIds<Linha>(
    'Falha ao ler ativos',
    ids,
    {
      porChave: (lote, depoisDe, tamanho) => {
        const q = daEmpresa(client.from('ativos').select('id, patrimonio, marca, modelo, filial_id').in('id', lote), empresa)
          .order('id', { ascending: true })
          .limit(tamanho)
        return depoisDe === null ? q : q.gt('id', depoisDe)
      },
      chaveDe: (r) => r.id,
    },
    CAP_LOTE,
  )
}

// Último chamado (≤ ate) de cada ativo reservado. As-of correto: só considera
// movimentações até o fim do período.
//
// Já paginava; o que faltava era quebrar o `.in()` em lotes — pelo mesmo motivo
// de `dadosAtivos` (URL). A ordenação por ativo continua correta: o desempate
// de `ultimoPorAtivo` é DENTRO de cada ativo, e um ativo nunca se divide entre
// dois lotes.
//
// OFFSET, não keyset (F60 · PLAN §2.1, P3): ordem composta `created_at desc, id desc` sem
// cursor simples — é ela que `ultimoPorAtivo` lê como "o mais recente primeiro".
async function lerChamadosAteData(client: DbClient, ids: readonly string[], ate: string, empresa: string) {
  type LinhaChamado = { ativo_id: string; chamado: string | null; created_at: string }
  return paginarPorIds<LinhaChamado>(
    'Falha ao ler chamados as-of',
    ids,
    (lote, from, to) =>
      daEmpresa(
        client
          .from('movimentacoes')
          .select('ativo_id, chamado, created_at')
          .in('ativo_id', lote)
          .not('chamado', 'is', null)
          .lte('data', ate),
        empresa,
      )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
    CAP_LOTE_MOVIMENTACOES,
  )
}

// ===========================================================================
// A manutenção
// ===========================================================================
//
// As leituras desta seção LANÇAM em erro. Antes o canal `error` era descartado e um `data` nulo virava "ninguém voltou
// da manutenção": a seção saía incompleta sem nenhum sinal — e `gerarRelatorio` CONGELAVA esse resultado errado num
// snapshot imutável. Falhar alto é a única saída honesta. `paginarTodos` mantém isso: ela lança com o rótulo em qualquer
// página.
//
// Paginadas porque o filtro é só tipo + período, e o período pode ser o preset "Tudo" (2000-01-01 até hoje). Desempate
// por `id`: `created_at` empata dentro de uma mesma transação (um lote de movimentações grava tudo no mesmo instante), e
// ordenação com empate não serve para paginar.
//
// OFFSET, não keyset (F60 · PLAN §2.1, #40 e #41): ordem composta `created_at desc, id desc` sem cursor simples —
// `ultimoPorAtivo` depende dela. Teto do domínio: o preset "Tudo" lê o tipo inteiro.
type LinhaMov = { ativo_id: string; data: string; observacao: string | null }

// Quem voltou de manutenção dentro do período (fechamento do caso).
async function lerRetornosManutencao(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  return paginarTodos<LinhaMov>(
    'Falha ao ler retornos de manutenção',
    (from, to) => {
      let q = daEmpresa(
        client
          .from('movimentacoes')
          .select('ativo_id, data, observacao')
          .eq('tipo', 'retorno_manutencao')
          .gte('data', periodo.de)
          .lte('data', periodo.ate),
        empresa,
      )
      if (filialId) q = q.eq('filial_id', filialId)
      return q
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    },
    CAP_MOVIMENTACOES,
  )
}

// F14/§0 — quem foi DEVOLVIDO AO FORNECEDOR no período (outro desfecho do caso,
// com badge própria; o ativo saiu do inventário, como no descarte).
async function lerDevolucoesFornecedor(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  return paginarTodos<LinhaMov>(
    'Falha ao ler devoluções ao fornecedor',
    (from, to) => {
      let q = daEmpresa(
        client
          .from('movimentacoes')
          .select('ativo_id, data, observacao')
          .eq('tipo', 'devolucao_fornecedor')
          .gte('data', periodo.de)
          .lte('data', periodo.ate),
        empresa,
      )
      if (filialId) q = q.eq('filial_id', filialId)
      return q
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    },
    CAP_MOVIMENTACOES,
  )
}

// Estas duas herdavam de `ids` um teto que nem era delas: `ids` vinha dos
// retornos/devoluções acima, que truncavam em 1.000 e por tabela mantinham a
// lista pequena por acidente. Paginar aquelas removeu o acidente — então estas
// passam a ler por lotes de id, cada lote paginado. (Mesmo motivo do `throw`
// de antes: sem envio não há data, dias em manutenção nem chamado do
// fornecedor, e o card sairia mudo em vez de acusar a falha; `paginarPorIds`
// lança igual.)
//
// As duas por OFFSET, não keyset (F60 · PLAN §2.1, P4 e P5): ordem composta
// `created_at, id` (desc nos envios, asc nas anotações) sem cursor simples.
async function lerEnviosManutencao(client: DbClient, ids: readonly string[], ate: string, empresa: string) {
  type LinhaEnvio = {
    ativo_id: string
    data: string
    observacao: string | null
    chamado: string | null
    chamado_fornecedor: string | null
    created_at: string
  }
  return paginarPorIds<LinhaEnvio>(
    'Falha ao ler envios de manutenção',
    ids,
    (lote, from, to) =>
      daEmpresa(
        client
          .from('movimentacoes')
          .select('ativo_id, data, observacao, chamado, chamado_fornecedor, created_at')
          .in('ativo_id', lote)
          .eq('tipo', 'envio_manutencao')
          .lte('data', ate),
        empresa,
      )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
    CAP_LOTE_MOVIMENTACOES,
  )
}

async function lerAnotacoesManutencao(client: DbClient, ids: readonly string[], ate: string, empresa: string) {
  type AnotRow = {
    ativo_id: string
    texto: string
    created_at: string
    autor: { id: string; nome: string | null } | null
  }
  // F70C (D15): o relatório é gerado COM o rótulo — o snapshot congela o texto; o conjunto vem da sessão de quem gera.
  const suporte = await suporteDoSistema()
  const brutas = await paginarPorIds<AnotRow>(
    'Falha ao ler anotações da manutenção',
    ids,
    (lote, from, to) =>
      daEmpresa(
        client
          .from('anotacoes')
          .select('ativo_id, texto, created_at, autor:profiles!anotacoes_criado_por_fkey(id, nome)')
          .in('ativo_id', lote)
          // Fim do dia `ate` no fuso de São Paulo (UTC-3 fixo), não em UTC — senão as
          // anotações das últimas 3h do dia (21:00–23:59 BRT) cairiam para fora.
          .lte('created_at', fimDoDiaSP(ate)),
        empresa,
      )
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    CAP_LOTE,
  )
  return brutas.map((a) => ({
    ativo_id: a.ativo_id,
    texto: a.texto,
    created_at: a.created_at,
    autor: a.autor ? { nome: rotularAutor(a.autor.nome, a.autor.id, suporte) } : null,
  }))
}

// ===========================================================================
// As movimentações do período
// ===========================================================================

// Mensal: agregação no banco (rel_mov_por_mes_filiais) — uma linha por (mês, tipo). O recorte é a LISTA
// (`recorteDeFiliais`: `null` → todas as filiais, inclusive desativadas; um id → `[id]` — F60).
async function lerSerieMensal(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  const { data, error } = await chamarRpc(client, 'rel_mov_por_mes_filiais', {
    p_filiais: await recorteDeFiliais(client, filialId, empresa),
    p_de: periodo.de,
    p_ate: periodo.ate,
  })
  if (error) throw new Error(`Falha nas movimentações por mês: ${error.message}`)
  return linhasDe(data, LEITURA_REL_MOV_POR_MES.forma, LEITURA_REL_MOV_POR_MES.rotulo)
}

// Dia/semana: baldes calculados a partir das linhas cruas (data, tipo). A janela
// é curta (<=120 dias) → volume limitado; paginado por segurança até o teto único.
async function lerSerieCurta(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  // OFFSET, não keyset (F60 · PLAN §2.1, #46): ordem composta `data, id` sem cursor simples.
  return paginarTodos<{ data: string; tipo: TipoMovimentacao }>(
    'Falha na série de movimentações',
    (from, to) => {
      let q = daEmpresa(
        client
          .from('movimentacoes')
          .select('data, tipo')
          .gte('data', periodo.de)
          .lte('data', periodo.ate)
          .in('tipo', ['saida', 'devolucao']),
        empresa,
      )
      if (filialId) q = q.eq('filial_id', filialId)
      return q
        .order('data', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    },
    CAP_MOVIMENTACOES,
  )
}

async function lerPorMotivo(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  const { data, error } = await chamarRpc(client, 'rel_por_motivo_filiais', {
    p_filiais: await recorteDeFiliais(client, filialId, empresa),
    p_de: periodo.de,
    p_ate: periodo.ate,
  })
  if (error) throw new Error(`Falha em saídas/devoluções por motivo: ${error.message}`)
  return linhasDe(data, LEITURA_REL_POR_MOTIVO.forma, LEITURA_REL_POR_MOTIVO.rotulo)
}

async function lerResumo(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  const { data, error } = await chamarRpc(client, 'rel_resumo_filiais', {
    p_filiais: await recorteDeFiliais(client, filialId, empresa),
    p_de: periodo.de,
    p_ate: periodo.ate,
  })
  if (error) throw new Error(`Falha ao montar o resumo: ${error.message}`)
  return linhasDe(data, LEITURA_REL_RESUMO.forma, LEITURA_REL_RESUMO.rotulo)
}

// A consulta de UMA tabela do período — select, tipos, período, exclusões e filial —, SEM ordem e
// SEM faixa. É uma função só para a LEITURA e para a CONTAGEM do teto (F60, abaixo), e é isso que
// faz o total do aviso ser o do mesmo recorte que a lista mostra: filtro escrito duas vezes é filtro
// que diverge na primeira fase que mexer num dos dois (o achado F12-W4-03, tela × CSV).
//
// A contagem usa o MESMO `select`, com embeds, e não um `select('id')` mais enxuto: o precedente é
// `queryLista` de `queries/ativos.ts`, e a doc do PostgREST (Resource Embedding, "Top-level
// Filtering") é explícita — embed sem `!inner` não mexe nas linhas do nível de cima, então a conta
// é a das movimentações filtradas. Nenhum embed daqui tem `!inner`
// (`LEITURA_TABELA_DO_PERIODO`, `queries/formas/relatorios.ts`); quem acrescentar um muda a lista E
// a contagem juntos, que é o certo. `head: true` (supabase-js, `select` com `count`) faz um HEAD:
// só o total volta, nenhuma linha.
//
// Devolve uma consulta NOVA a cada chamada: o builder do postgrest-js é mutável e não se reexecuta
// com segurança (a mesma nota de `queryLista`).
//
// F68B: os tipos e o "incluir o destino" vêm da FAMÍLIA (`TIPOS_DA_TABELA`, a fonte única que o SQL da porta espelha) —
// os mesmos arrays que as três chamadas passavam por extenso até a v1.76.0.
function consultaDaTabela(
  client: DbClient,
  filialId: number | null,
  periodo: Periodo,
  familia: FamiliaTabela,
  empresa: string,
  contagem?: { count: 'exact'; head: true },
) {
  const tipos: TipoMovimentacao[] = [...TIPOS_DA_TABELA[familia]]
  // Transferência aparece nas DUAS filiais (regra 5): origem OU destino.
  const incluirDestino = familia === 'transferencias'
  // F70: a igualdade de empresa vale para a lista E para a contagem do teto (a mesma consulta, escrita uma vez)
  let q = daEmpresa(client.from('movimentacoes').select(LEITURA_TABELA_DO_PERIODO.select, contagem), empresa)
    .in('tipo', tipos)
    .gte('data', periodo.de)
    .lte('data', periodo.ate)
    // F6A-A1: exclui a carga go-live (compras sintéticas). Uniforme p/
    // Saídas/Entradas/Transferências — nenhuma mov legítima carrega esse
    // texto exato. .or null-safe preserva linhas com observacao IS NULL;
    // fica ANDado com o .or() de origem/destino da transferência abaixo.
    .or(`observacao.is.null,observacao.neq."${OBS_CARGA_GOLIVE}"`)
    // F7/F8: exclui TODAS as movimentações do import de startup — a COMPRA de
    // abertura (SEMPRE marcada, com ou sem data, desde a F8/0036) e o AJUSTE. A data
    // real da compra vale só p/ o histórico as-of e a ficha; entrada "de verdade" é a
    // lançada manualmente (sem marcador). [A F7H/0035 expunha a compra datada nas
    // Entradas; REVERTIDA pela F8.] Observação `import startup dd/MM/yyyy` → filtro por
    // PREFIXO (not.like, `*`). Cada .or() é ANDado no topo → preserva a null-safety e o
    // .or() de origem/destino.
    .or(`observacao.is.null,observacao.not.like."${OBS_IMPORT_STARTUP}*"`)
  if (filialId) {
    q = incluirDestino
      ? q.or(`filial_id.eq.${filialId},filial_destino_id.eq.${filialId}`)
      : q.eq('filial_id', filialId)
  }
  return q
}

// A leitura de uma tabela do período, até `limite` linhas, na ordem VISÍVEL (a montagem decide o corte — F60, decisão 6).
//
// OFFSET, não keyset (F60 · PLAN §2.1, #47): ordem composta tripla `data desc, created_at desc,
// id desc` — a ordem VISÍVEL das três tabelas, sem cursor simples. O `cap` do domínio continua o de
// movimentações: a janela nunca deixa a leitura passar de `limite`, então ele só
// dispararia se a janela quebrasse — e aí lançar é o certo.
async function lerTabelaDoPeriodo(
  client: DbClient,
  familia: FamiliaTabela,
  filialId: number | null,
  periodo: Periodo,
  limite: number,
  empresa: string,
) {
  const lidas = await paginarTodos(
    'Falha ao montar tabela do período',
    paginaAteOLimite(
      (from, to) =>
        consultaDaTabela(client, filialId, periodo, familia, empresa)
          .order('data', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      limite,
    ),
    CAP_MOVIMENTACOES,
  )
  return linhasDe(lidas, LEITURA_TABELA_DO_PERIODO.forma, LEITURA_TABELA_DO_PERIODO.rotulo)
}

async function contarTabelaDoPeriodo(
  client: DbClient,
  familia: FamiliaTabela,
  filialId: number | null,
  periodo: Periodo,
  empresa: string,
) {
  const { count, error } = await consultaDaTabela(client, filialId, periodo, familia, empresa, {
    count: 'exact',
    head: true,
  })
  if (error) throw new Error(`Falha ao contar a tabela do período: ${error.message}`)
  return count
}

// F16/T1 — quais movimentações do período FORAM estornadas, e quando (ver `getTabelasFinais` na montagem).
//
// ⚠ SEM FILTRO DE FILIAL, e não é esquecimento: o estorno grava a filial ATUAL do ativo
// (`aplicar_movimentacao`, 0122), e um ativo transferido depois da saída tem o estorno dela gravado
// na filial NOVA. Filtrar por filial apagaria a marca "estornada" no relatório da filial de origem.
// A interseção é por id da movimentação, que já vem recortada — é o `movimentacoes.test.ts` desta
// pasta que prova a marca com o estorno em outra filial. Ordem por `id` dentro do lote: um id
// nunca se divide entre dois lotes, então "o primeiro estorno por id" é o mesmo de antes.
//
// Teto por LOTE (`CAP_LOTE`): no máximo um estorno por movimentação, ≤ 100 por lote.
async function lerEstornosAteData(client: DbClient, ids: readonly string[], ate: string, empresa: string) {
  return paginarPorIds<{ id: string; estorno_de: string | null; data: string }>(
    'Falha ao ler estornos',
    [...new Set(ids)],
    {
      porChave: (lote, depoisDe, tamanho) => {
        const q = daEmpresa(
          client.from('movimentacoes').select('id, estorno_de, data').in('estorno_de', lote).eq('tipo', 'estorno').lte('data', ate),
          empresa,
        )
          .order('id', { ascending: true })
          .limit(tamanho)
        return depoisDe === null ? q : q.gt('id', depoisDe)
      },
      chaveDe: (r) => r.id,
    },
    CAP_LOTE,
  )
}

/** O mapa `estorno_de → data do estorno` lido pelo client do operador (o alvo de `movimentacoes.test.ts`). */
export async function buscarEstornosAteData(
  client: DbClient,
  ids: readonly string[],
  ate: string,
  // F70: a empresa da fonte (o estorno é da mesma empresa da saída que ele desfaz)
  empresa: string,
): Promise<Map<string, string>> {
  return mapaDeEstornos(await lerEstornosAteData(client, ids, ate, empresa))
}

// ===========================================================================
// Os itens
// ===========================================================================

// F32/RV-09 — o estoque MÍNIMO de cada item (o medidor da coluna Estoque, só no Consolidado — a regra e a degradação
// moram na montagem, `relatorios/montagem/itens.ts`).
//
// Keyset pelo `id` (F60 · PLAN §2.1, #42): a ordem já era a PK. O cursor aqui é INTEIRO
// (`itens.id` é serial), e é por isso que o segundo argumento de tipo diz `number` — a guarda
// da chave compara número com número; como texto, "10" viria antes de "9" e lançaria.
async function lerMinimosDoCatalogo(client: DbClient, empresa: string) {
  return paginarTodos<{ id: number; estoque_minimo: number }, number>(
    'Falha ao ler o mínimo do catálogo de itens',
    {
      porChave: (depoisDe, tamanho) => {
        // F70: o catálogo é da empresa — com duas empresas alcançáveis a RLS mostra os itens das duas (a montagem só cruza por id
        // com linhas já recortadas, mas a leitura não depende disso)
        const q = daEmpresa(client.from('itens').select('id, estoque_minimo'), empresa)
          .order('id', { ascending: true })
          .limit(tamanho)
        return depoisDe === null ? q : q.gt('id', depoisDe)
      },
      chaveDe: (r) => r.id,
    },
    CAP_ITENS,
  )
}

// ---------------------------------------------------------------------------
// O SALDO EM DOIS NÍVEIS — a ÚNICA leitura de `rel_saldo_itens_filiais` do app (F60 · revisão do lote 2)
// ---------------------------------------------------------------------------
// ⚠ PAGINADA, e é o conserto de um corte CALADO. Até a F59 cada chamada de `rel_saldo_itens` devolvia no
// máximo uma linha por item, e ler numa ida só era "seguro estruturalmente" (a premissa escrita em
// `docs/PLANO-CORRECAO-TRUNCAMENTO-1000.md` §2.2): o catálogo teria de passar de 1.000 itens para o
// `max-rows` do PostgREST cortar. A `0143` derrubou a premissa sem pôr nada no lugar — a função nova
// devolve (filiais do recorte + 1) × itens linhas NUMA resposta, ordenada `filial_id nulls first`, e o
// corte cai em silêncio nas linhas das filiais de id MAIS ALTO. Com as seis filiais de 16/09, a partir de
// 143 itens (7 × 143 = 1.001): em `/itens` a última coluna sai zerada e `estoqueForaDasColunas` acende
// "inclui N de filial fora desta lista" sem filial desativada nenhuma; na multi-seleção do histórico a
// soma sai menor; o CSV herda os dois. Nada lançava. (Achado dos três revisores da revisão adversarial do
// lote 2 — a equivalência velho × novo não o pegaria: ela emula o corpo em SQL, sem passar pelo PostgREST.)
//
// Por isso esta leitura passa por `paginarTodos` como toda leitura que pode passar do `max-rows` — o fim
// pela página curta contra o teto OBSERVADO, e o `cap` que LANÇA acima do domínio —, e é a ÚNICA do app:
// o relatório (a fonte do operador, abaixo) e `/itens` (`queries/itens.ts`: a tela, o histórico, o CSV, o dashboard, a
// conferência e as duas actions) chegam aqui, e `relatorios/itens.test.ts` reprova uma segunda chamada
// da RPC em `src/**` — a leitura sem página voltaria por ela. (A porta pública lê o MESMO saldo pelo pedido
// `ler_saldo_itens` de `relatorio_publico_dados`, que chama a função no banco — não pelo app.)
//
// ⚠ A ORDEM É A DA FUNÇÃO, IMPOSTA NA CHAMADA, E TOTAL. OFFSET sem ordem total repete e perde linha quando
// o plano muda entre duas páginas (o bloco de `paginarTodos` em `comum.ts`). O corpo da `0143` ordena por
// `filial_id nulls first, grupo, ordem, nome`; a chamada repete exatamente essas chaves — `item` é o
// `itens.nome` (text, collation padrão, a mesma da coluna) e `grupo` o enum, ordenado pela declaração do
// tipo como no corpo — e fecha com `item_id`, que é único dentro de um nível. É o que mantém a ordem de
// exibição que `combinarSaldosPorFilial` e `somarSaldosDeFiliais` herdam da leitura (grupo/ordem/nome).
//
// OFFSET, não keyset (F60 · PLAN §2.1): a fonte é RPC, e o builder que a porta devolve não tem filtro no
// TIPO (`rpc.ts`). O CUSTO do conserto é uma ida a mais por leitura — a primeira página nunca é conclusiva
// sozinha, e a segunda (vazia, no volume de hoje) é a prova de que o dado acabou; a mesma conta que o as-of
// paga desde 19/08. Continua sendo UMA leitura por recorte, e não o `1 + N` que a F60 tirou: cada página
// executa a MESMA função com os MESMOS argumentos, e nenhuma lê um recorte diferente da outra.
//
// Lista vazia não vai ao banco: a RPC daria zero linhas de qualquer jeito (a CTE `alvo` vazia).
//
// A linha passa pela forma (`LEITURA_REL_SALDO_ITENS`): a linha fora do formato LANÇA, e o conferidor de
// formas a prova contra produção na matriz de filiais.
export async function lerSaldoItensEmNiveis(client: DbClient, filiais: readonly number[], ate: string) {
  if (filiais.length === 0) return []
  const p_filiais = [...filiais]
  const brutas = await paginarTodos(
    'Falha nos saldos de itens',
    (from, to) =>
      chamarRpc(client, 'rel_saldo_itens_filiais', { p_filiais, p_ate: ate })
        .order('filial_id', { ascending: true, nullsFirst: true })
        .order('grupo', { ascending: true })
        .order('ordem', { ascending: true })
        .order('item', { ascending: true })
        .order('item_id', { ascending: true })
        .range(from, to),
    CAP_SALDO_ITENS_EM_NIVEIS,
  )
  return linhasDe(brutas, LEITURA_REL_SALDO_ITENS.forma, LEITURA_REL_SALDO_ITENS.rotulo)
}

// As outras duas `rel_*` de itens também LANÇAM: um `data` nulo silencioso faria o relatório afirmar "nenhum lançamento
// no grupo" (frescor) e apagar a última observação de cada item — e a geração de snapshot congelaria a afirmação.
async function lerMovItens(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  const p_filiais = await recorteDeFiliais(client, filialId, empresa)
  const movs = await chamarRpc(client, 'rel_mov_itens_filiais', { p_filiais, p_de: periodo.de, p_ate: periodo.ate })
  if (movs.error) throw new Error(`Falha na movimentação de itens: ${movs.error.message}`)
  return linhasDe(movs.data, LEITURA_REL_MOV_ITENS.forma, LEITURA_REL_MOV_ITENS.rotulo)
}

async function lerFrescorItens(client: DbClient, filialId: number | null, ate: string, empresa: string) {
  const p_filiais = await recorteDeFiliais(client, filialId, empresa)
  const frescor = await chamarRpc(client, 'rel_frescor_itens_filiais', { p_filiais, p_ate: ate })
  if (frescor.error)
    throw new Error(`Falha no frescor dos itens: ${frescor.error.message}`)
  return linhasDe(frescor.data, LEITURA_REL_FRESCOR_ITENS.forma, LEITURA_REL_FRESCOR_ITENS.rotulo)
}

// Paginada de verdade — a "última observação" de cada item. Desempate por `id`: `created_at` sozinho empata dentro do
// mesmo lote de lançamentos, e empate não pagina.
//
// OFFSET, não keyset (F60 · PLAN §2.1, #43): ordem composta `created_at desc, id desc` sem
// cursor simples — "a última observação" é a primeira linha de cada item.
async function lerObservacoesItens(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  return paginarTodos<{ item_id: number; observacao: string | null }>(
    'Falha nas observações dos itens',
    (from, to) => {
      let q = daEmpresa(client.from('lancamentos_item').select('item_id, observacao, data, created_at'), empresa)
        .not('observacao', 'is', null)
        // F23: a correção de saldo do dev tem `observacao` NÃO-NULA por construção (é ali que
        // mora a justificativa obrigatória), então esta leitura — que existe justamente para
        // exibir observações no relatório — publicaria o texto que o desenvolvedor escreveu
        // para si mesmo. Segundo dos dois pontos do lado dos ITENS que a revisão adversarial
        // encontrou depois que a varredura da fase parou em `movimentacoes`.
        .eq('forcado', false)
        .gte('data', periodo.de)
        .lte('data', periodo.ate)
      if (filialId) q = q.eq('filial_id', filialId)
      return q
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    },
    CAP_LANCAMENTOS_ITEM,
  )
}

// F16/T1 — quais lançamentos FORAM estornados até `ate` (a marca é da montagem).
//
// Keyset pelo `id` (F60 · PLAN §2.1, #44): a ordem já era a PK — e o "primeiro estorno visto"
// do `Map` continua sendo o mesmo. O `id` entra no `select` só como cursor.
async function lerLancEstornadosAteData(client: DbClient, ate: string, empresa: string) {
  return paginarTodos<{ id: string; estorna_id: string | null; data: string }>(
    'Falha ao ler estornos de itens',
    {
      porChave: (depoisDe, tamanho) => {
        const q = daEmpresa(client.from('lancamentos_item').select('id, estorna_id, data'), empresa)
          .not('estorna_id', 'is', null)
          .lte('data', ate)
          .order('id', { ascending: true })
          .limit(tamanho)
        return depoisDe === null ? q : q.gt('id', depoisDe)
      },
      chaveDe: (r) => r.id,
    },
    CAP_LANCAMENTOS_ITEM,
  )
}

// B5 (F6B) — a tabela de movimentações de ITENS por quantidade no período, lançamento a lançamento (PostgREST direto em
// lancamentos_item com os embeds de item e filial), o período COMPLETO, paginado como as tabelas irmãs.
//
// OFFSET, não keyset (F60 · PLAN §2.1, #45): ordem composta tripla `data desc, created_at
// desc, id desc` — é a ordem VISÍVEL da tabela, sem cursor simples.
async function lerLancamentosDoPeriodo(client: DbClient, filialId: number | null, periodo: Periodo, empresa: string) {
  const brutas = await paginarTodos(
    'Falha ao listar movimentações de itens',
    (from, to) => {
      let q = daEmpresa(client.from('lancamentos_item').select(LEITURA_MOV_ITENS_DO_PERIODO.select), empresa)
        .gte('data', periodo.de)
        .lte('data', periodo.ate)
        // F6C: exclui os lançamentos de saldo inicial da carga (não são do período).
        // `.neq` sozinho descartaria observacao IS NULL (PostgREST) — o `.or` null-safe
        // preserva as linhas sem observação. Mesmo padrão do filtro da carga em A1.
        .or(`observacao.is.null,observacao.neq."${OBS_SALDO_INICIAL}"`)
        // F23: a CORREÇÃO DE SALDO do desenvolvedor (ferramenta "Forçar saldo" da /dev) não
        // é lançamento do período.
        //
        // ⚠ Achado da revisão adversarial da F23, e vale registrar o erro: a varredura que
        // concluiu "só o card de últimas movimentações precisa de filtro" percorreu os
        // consumidores de `movimentacoes` e PAROU ALI — o lado dos ITENS tem a sua própria
        // tabela detalhada de relatório, e esta é a única leitura dela sem allow-list de
        // tipo. Sem esta linha, a correção-dev entrava na tabela do relatório do período
        // COM a justificativa escrita pelo dev impressa e exportada no CSV.
        //
        // O saldo em si CONTINUA contando com o ajuste (é o ponto de forçar o saldo): quem
        // soma é `rel_saldo_itens_filiais`, que não passa por aqui. O que se exclui é a linha do
        // relatório de MOVIMENTO do período, não o efeito no estoque.
        .eq('forcado', false)
      if (filialId) q = q.eq('filial_id', filialId)
      return q
        .order('data', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    },
    CAP_LANCAMENTOS_ITEM,
  )
  return linhasDe(brutas, LEITURA_MOV_ITENS_DO_PERIODO.forma, LEITURA_MOV_ITENS_DO_PERIODO.rotulo)
}

// ===========================================================================
// A FONTE
// ===========================================================================

/**
 * A fonte do operador: as leituras acima, pelo client de SESSÃO (`acesso.client`), da EMPRESA recebida — a que resolve o slug
 * da filial, recorta cada tabela lida (`daEmpresa`) e dá a lista de filiais do Consolidado. F70: no render é a ESCOLHIDA da
 * sessão (`await empresaDaSessao()`), na Server Action a da guarda (`aut.empresaId`) — a fonte nunca relê a sessão.
 */
export function fonteDoOperador(client: DbClient, empresa: string): FonteRelatorio {
  return {
    resolverFilial: (slug) => resolverFilialPorSlug(client, slug, empresa),
    listarFiliais: () => listarFiliaisDaEmpresa(client, empresa),
    estadoAtual: (filialId) => lerEstadoAtual(client, filialId, empresa),
    estadoAsOf: (filialId, data) => lerEstadoAsOf(client, filialId, data, empresa),
    dadosAtivos: (ids) => lerDadosAtivos(client, ids, empresa),
    chamadosAteData: (ids, ate) => lerChamadosAteData(client, ids, ate, empresa),
    desfechosManutencao: (tipo, filialId, periodo) =>
      tipo === 'retorno_manutencao'
        ? lerRetornosManutencao(client, filialId, periodo, empresa)
        : lerDevolucoesFornecedor(client, filialId, periodo, empresa),
    enviosManutencao: (ids, ate) => lerEnviosManutencao(client, ids, ate, empresa),
    anotacoesManutencao: (ids, ate) => lerAnotacoesManutencao(client, ids, ate, empresa),
    serieMensal: (filialId, periodo) => lerSerieMensal(client, filialId, periodo, empresa),
    serieCurta: (filialId, periodo) => lerSerieCurta(client, filialId, periodo, empresa),
    porMotivo: (filialId, periodo) => lerPorMotivo(client, filialId, periodo, empresa),
    resumo: (filialId, periodo) => lerResumo(client, filialId, periodo, empresa),
    tabelaDoPeriodo: (familia, filialId, periodo, limite) =>
      lerTabelaDoPeriodo(client, familia, filialId, periodo, limite, empresa),
    contarTabelaDoPeriodo: (familia, filialId, periodo) => contarTabelaDoPeriodo(client, familia, filialId, periodo, empresa),
    estornosAteData: (ids, ate) => lerEstornosAteData(client, ids, ate, empresa),
    minimosDoCatalogo: () => lerMinimosDoCatalogo(client, empresa),
    saldoItensEmNiveis: async (filialId, ate) =>
      lerSaldoItensEmNiveis(client, await recorteDeFiliais(client, filialId, empresa), ate),
    movItens: (filialId, periodo) => lerMovItens(client, filialId, periodo, empresa),
    frescorItens: (filialId, ate) => lerFrescorItens(client, filialId, ate, empresa),
    observacoesItens: (filialId, periodo) => lerObservacoesItens(client, filialId, periodo, empresa),
    lancEstornadosAteData: (ate) => lerLancEstornadosAteData(client, ate, empresa),
    lancamentosDoPeriodo: (filialId, periodo) => lerLancamentosDoPeriodo(client, filialId, periodo, empresa),
    pendencias: (unidades) => getPendencias(client, unidades),
  }
}

// ===========================================================================
// FORA DO AO VIVO — as últimas movimentações (o dashboard, não o snapshot)
// ===========================================================================

// MOV_SELECT (últimas) e TAB_SELECT (tabelas detalhadas) compartilham as colunas diretas + os
// embeds de ativo/filial; desde a F58 os dois moram em `queries/formas/relatorios.ts`, como
// LITERAIS. F16/T3: `id` do ativo entra no embed para o patrimônio da tabela virar
// link p/ a ficha (`/ativos/[id]`); as "últimas movimentações" ignoram o campo em `mapMovRows`.
type RawMovRow = {
  id: string
  data: string
  tipo: TipoMovimentacao
  chamado: string | null
  observacao: string | null
  colaborador: string | null
  setor: string | null
  ativo: {
    id: string
    // F58: `ativos.patrimonio` perdeu o `not null` na migration 0034 (ativo sem plaqueta); o
    // tipo à mão dizia `string`, e o cast de `mapMovRows` escondia isso. Os consumidores já
    // tratavam o nulo com `?? '—'`.
    patrimonio: string | null
    marca: string | null
    modelo: string | null
    categoria: MovimentacaoRelatorio['categoria']
  } | null
  filial: { nome: string } | null
}

function mapMovRows(rows: readonly RawMovRow[]): MovimentacaoRelatorio[] {
  return rows.map((r) => ({
    id: r.id,
    data: r.data,
    tipo: r.tipo,
    patrimonio: r.ativo?.patrimonio ?? '—',
    ativo: r.ativo ? modeloDe(r.ativo.marca, r.ativo.modelo) : '—',
    categoria: r.ativo?.categoria ?? 'outro',
    colaborador_setor: r.colaborador || r.setor || null,
    filial: r.filial?.nome ?? '—',
    chamado: r.chamado,
    observacao: r.observacao,
  }))
}

// F70 (PLAN-F70 §2.6, o painel `/`): o card "últimas movimentações" do Consolidado lê pela EMPRESA (`empresa` = a escolhida do
// render). Sem a igualdade, a plataforma e a conta compartilhada veriam as últimas movimentações de A+B no painel de A.
export async function getUltimasMovimentacoes(
  client: DbClient,
  filialId: number | null,
  periodo: Periodo,
  limite: number,
  empresa: string,
): Promise<MovimentacaoRelatorio[]> {
  let q = daEmpresa(client.from('movimentacoes').select(LEITURA_ULTIMAS_MOVIMENTACOES.select), empresa)
    .gte('data', periodo.de)
    .lte('data', periodo.ate)
    // F6A-A1: exclui as compras sintéticas de abertura da carga go-live. .neq
    // sozinho descartaria observacao IS NULL (PostgREST) — .or null-safe preserva.
    .or(`observacao.is.null,observacao.neq."${OBS_CARGA_GOLIVE}"`)
    // F7/F8: exclui TODAS as movimentações do import de startup — a COMPRA de abertura
    // (SEMPRE marcada, com ou sem data, desde a F8/migration 0036) e o AJUSTE de
    // reconciliação. Nenhuma é entrada real do período; a data real da compra vale só p/
    // o histórico as-of e a ficha. Entrada "de verdade" é a lançada manualmente (sem
    // marcador → aparece aqui). [A F7H/0035 abriu exceção p/ a compra datada; REVERTIDA
    // pela F8 — a planilha não distingue compra nova de saldo de abertura.] A observação é
    // `import startup dd/MM/yyyy` (data variável) → filtro por PREFIXO com not.like (`*`).
    // Segundo .or() é ANDado no topo → (null OU ≠golive) AND (null OU NÃO começa com o marcador).
    .or(`observacao.is.null,observacao.not.like."${OBS_IMPORT_STARTUP}*"`)
    // F23: a CORREÇÃO TÉCNICA do desenvolvedor (ferramenta "Forçar estado" da /dev) não é
    // operação do dia — e este é o ÚNICO ponto de relatório/dashboard onde ela apareceria.
    //
    // ⚠ Por que só AQUI, e por que isto não é uma exceção frágil. Todas as outras leituras de
    // relatório filtram por ALLOW-LIST de tipo (`saida`/`devolucao`, ou `compra`/`troca`…), e a
    // correção-dev é do tipo `ajuste` — já está fora de todas elas, sem precisar de nada. Esta
    // função é a única sem allow-list de tipo: ela mostra "as últimas movimentações",
    // quaisquer que sejam. Levantamento completo dos 20 pontos de leitura em
    // docs/RELATORIO-F23.md.
    //
    // `forcado` é NOT NULL com default false (migration 0079), então `.eq(false)` não descarta
    // linha nenhuma por nulidade — ao contrário dos dois `.or()` acima, que precisam ser
    // null-safe porque `observacao` é anulável.
    .eq('forcado', false)
  if (filialId) q = q.eq('filial_id', filialId)
  q = q
    .order('created_at', { ascending: false })
    .order('data', { ascending: false })
    .order('id', { ascending: false })
    .limit(limite)

  const { data, error } = await q
  if (error) throw new Error(`Falha ao listar movimentações: ${error.message}`)
  return mapMovRows(linhasDe(data, LEITURA_ULTIMAS_MOVIMENTACOES.forma, LEITURA_ULTIMAS_MOVIMENTACOES.rotulo))
}
