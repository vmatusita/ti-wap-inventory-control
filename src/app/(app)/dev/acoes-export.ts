'use server'

import { rotularAutor } from '@/lib/autoria'
import { suporteDoSistema } from '@/lib/queries/suporte-do-sistema'
import { createClient } from '@/lib/supabase/server'
import { exigirDev, type DbClient } from '@/lib/auth/acesso'
import { diaSeguinteISO, formatDateTime, hojeISO, inicioDoDiaSP } from '@/lib/format'
import {
  BLOCO_EXPORT,
  CAP_EXPORT,
  MAX_BLOCOS_EXPORT,
  gerarCsv,
  nomeArquivoCsv,
  type ColunaCsv,
} from '@/lib/csv'
import { rotuloAcao, sanearFiltrosAuditoria } from '@/lib/auditoria'
import type { FiltrosEventos } from '@/lib/queries/eventos-admin'
import { descreverDetalhe } from '@/components/admin/usuarios/detalhe-evento'
import { listarFiliaisParaVinculo } from '@/lib/queries/admin'
import type { ResultadoExportCsv } from '@/lib/actions/exportar'
import type { Json } from '@/lib/types/database'
import { registrarFalha } from '@/lib/observabilidade'
import { linhasDe } from '@/lib/supabase/linhas'
import { LEITURA_EVENTOS_ADMIN } from '@/lib/queries/formas/eventos-admin'
import { daEmpresa } from '@/lib/empresa/igualdade'

// Export CSV da TRILHA DE AUDITORIA — só do cargo Desenvolvedor (F22).
//
// ⚠⚠ A GUARDA AQUI É `exigirDev`, e NÃO a de `src/lib/actions/exportar.ts`. Lá a guarda é
// `exigirPapel(supabase, 'consulta')` — o PISO da hierarquia — porque exportar uma LISTA
// OPERACIONAL é leitura, e leitura é ampla para todo logado (ADR-001/ADR-002). A trilha
// administrativa é outra coisa: `eventos_admin` tem uma única policy de SELECT,
// `using (empresa_id = any (array (select empresas_de_admin())))` (admin da empresa), e traz e-mails, mudanças de cargo e o que foi apagado por quem.
// Reaproveitar a guarda de lá abriria a trilha inteira para qualquer pessoa logada por
// request direto à action — o RLS ainda recusaria (a leitura é pelo client de SESSÃO), mas
// a mensagem sairia como "falha ao exportar" em vez de "sem permissão", e um refactor futuro
// que trocasse o client pelo administrativo transformaria o descuido em vazamento.
//
// ⚠ ARQUIVO 'use server': só EXPORTA função async. Nada de `export const`, `export type { X }`
// nem `export *` — o incidente F13 matou toda a escrita em produção por causa de um
// `export type {}`. Os helpers abaixo são de módulo, não exportados; o tipo do retorno vem
// por `import type` de `@/lib/actions/exportar`, que é onde `ResultadoExportCsv` já mora.
// O guarda `src/lib/use-server-exports.test.ts` derruba `npm test` se alguém esquecer.

/** Prefixo do arquivo: `auditoria-2026-07-30.csv`. */
const PREFIXO = 'auditoria'

type LinhaAuditoria = {
  quando: string
  acao: string
  alvo: string | null
  detalhe: Json | null
  autorNome: string | null
}

const VAZIO: ResultadoExportCsv = {
  nome: '',
  conteudo: '',
  total: 0,
  exportadas: 0,
  truncado: false,
}

function falha(erro: string): ResultadoExportCsv {
  return { ...VAZIO, erro }
}

// As colunas espelham a tabela da tela (`AuditoriaTabela`) — inclusive o "Detalhe" já
// traduzido para pt-BR por `descreverDetalhe`, para o arquivo não sair com jsonb cru.
function colunas(nomeFilial: (id: number) => string): ColunaCsv<LinhaAuditoria>[] {
  return [
    { titulo: 'Quando', valor: (l) => formatDateTime(l.quando) },
    { titulo: 'Ação', valor: (l) => rotuloAcao(l.acao) },
    { titulo: 'Sobre', valor: (l) => l.alvo },
    { titulo: 'Detalhe', valor: (l) => descreverDetalhe(l.acao, l.detalhe, nomeFilial) },
    // Autor nulo = o perfil foi removido DEPOIS do evento. A trilha sobrevive à exclusão da
    // conta (migration 0065) e a célula tem de dizer isso, não ficar vazia.
    { titulo: 'Quem fez', valor: (l) => l.autorNome ?? 'usuário removido' },
  ]
}

// Lê a trilha inteira (até o cap) em BLOCOS. Não usa `listarEventosAdmin` porque aquela
// função pagina para a TELA (pageSize ≤ 100): puxar 5.000 linhas por lá custaria 50 idas ao
// banco. A ordem e o filtro são os MESMOS, para o arquivo bater com a tela.
//
// O laço avança pelo que REALMENTE chegou, nunca pelo que foi pedido: o Max Rows do
// PostgREST corta o request maior EM SILÊNCIO, e um passo fixo pararia no primeiro bloco
// truncado. Mesma disciplina de `listarAtivosParaExport`.
async function lerTrilha(
  supabase: DbClient,
  empresaId: string,
  f: FiltrosEventos,
): Promise<{ linhas: LinhaAuditoria[]; total: number }> {
  const linhas: LinhaAuditoria[] = []
  let total = 0
  let offset = 0
  // F70C: o conjunto do suporte do sistema, UMA vez por arquivo (numa Server Action o `cache()` não memoiza entre blocos)
  const suporte = await suporteDoSistema()

  for (let volta = 0; volta < MAX_BLOCOS_EXPORT && offset < CAP_EXPORT; volta += 1) {
    const ate = Math.min(offset + BLOCO_EXPORT, CAP_EXPORT) - 1
    // `count: 'exact'` só no 1º bloco: o total não muda entre os blocos e a contagem exata
    // custa uma varredura a cada request.
    // F70 (decisão 10): a igualdade da empresa ESCOLHIDA pelo helper único — o arquivo é a trilha da empresa que a tela mostra.
    let q = daEmpresa(
      supabase
        .from('eventos_admin')
        .select(LEITURA_EVENTOS_ADMIN.select, volta === 0 ? { count: 'exact' } : undefined),
      empresaId,
    )
    // Os MESMOS recortes da tela — se o arquivo trouxesse outro conjunto de linhas, o
    // export deixaria de ser "o que estou vendo" e viraria uma segunda verdade.
    if (f.acao) q = q.eq('acao', f.acao)
    if (f.autor) q = q.eq('autor', f.autor)
    // `quando` é timestamptz e o filtro é por DIA de São Paulo: `< início do dia seguinte`
    // cobre o último dia inteiro. Mesmos helpers de `src/lib/queries/eventos-admin.ts`.
    if (f.de) q = q.gte('quando', inicioDoDiaSP(f.de))
    if (f.ate) q = q.lt('quando', inicioDoDiaSP(diaSeguinteISO(f.ate)))
    // `%` e `_` são curingas do LIKE: escapados para uma busca por "a_b" não virar "a<algo>b".
    if (f.alvo) q = q.ilike('alvo', `%${f.alvo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)

    // `id` desempata: dois eventos podem cair no mesmo microssegundo (convite + auditoria em
    // lote) e, sem ordem total, o bloco seguinte repetiria/pularia linhas.
    const { data, error, count } = await q
      .order('quando', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, ate)

    if (error) throw new Error(`Falha ao exportar a auditoria: ${error.message}`)
    total = count ?? total

    const bloco = linhasDe(data, LEITURA_EVENTOS_ADMIN.forma, LEITURA_EVENTOS_ADMIN.rotulo)
    for (const l of bloco) {
      linhas.push({
        quando: l.quando,
        acao: l.acao,
        alvo: l.alvo,
        detalhe: l.detalhe,
        autorNome: rotularAutor(l.autor?.nome, l.autor?.id, suporte),
      })
    }

    if (bloco.length === 0) break
    offset += bloco.length
    if (offset >= total) break
  }

  return { linhas, total }
}

// `filtros` é a query string da própria página (`?acao=…`), como nos demais exports: é o que
// garante que o arquivo traga exatamente as linhas visíveis. Reparsear aqui (em vez de
// receber um objeto pronto do cliente) mantém a validação no servidor — verbo fora do
// vocabulário de `src/lib/auditoria.ts` é IGNORADO, e não vira lista vazia sem explicação.
export async function exportarAuditoriaCSV(filtros: string): Promise<ResultadoExportCsv> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return falha(aut.erro)

  try {
    const p = new URLSearchParams(filtros)
    // ⚠ A régua é a MESMA da tela (`sanearFiltrosAuditoria`, em lib/auditoria.ts) — e é
    // compartilhada de propósito. Esta função tinha uma CÓPIA da régua, e nela a regex de
    // data havia perdido os escapes (`/^d{4}-d{2}-d{2}$/` casa o literal "dddd-dd-dd", não
    // uma data): `de`/`ate` eram sempre descartados, e o CSV baixava a trilha inteira
    // enquanto a tela mostrava o período filtrado. Duas cópias da mesma régua é como o
    // arquivo vira uma segunda verdade.
    const recorte: FiltrosEventos = sanearFiltrosAuditoria({
      acao: p.get('acao'),
      autor: p.get('autor'),
      de: p.get('de'),
      ate: p.get('ate'),
      alvo: p.get('alvo'),
    })

    const [{ linhas, total }, filiais] = await Promise.all([
      lerTrilha(supabase, aut.empresaId, recorte),
      listarFiliaisParaVinculo(aut.empresaId),
    ])
    const nomeFilial = (id: number) =>
      filiais.find((f) => f.id === id)?.nome ?? `filial ${id}`

    return {
      nome: nomeArquivoCsv(PREFIXO, hojeISO()),
      conteudo: gerarCsv(colunas(nomeFilial), linhas),
      total,
      exportadas: linhas.length,
      // Sempre derivado de `exportadas < total` — nunca de `total > cap`. É o que mantém o
      // aviso correto seja qual for o Max Rows do PostgREST.
      truncado: linhas.length < total,
    }
  } catch (err) {
    registrarFalha({ escopo: 'dev.exportar-auditoria-csv', erro: err, operador: aut.uid })
    return falha('Falha ao exportar a auditoria. Tente novamente.')
  }
}
