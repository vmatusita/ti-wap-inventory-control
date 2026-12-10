import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { sanearFiltrosAuditoria } from '@/lib/auditoria'
import { diaSeguinteISO, inicioDoDiaSP } from '@/lib/format'
import type { Json } from '@/lib/types/database'
import { linhasDe } from '@/lib/supabase/linhas'
import { LEITURA_EVENTOS_ADMIN } from '@/lib/queries/formas/eventos-admin'
import { rotularAutor } from '@/lib/autoria'
import { suporteDoSistema } from '@/lib/queries/suporte-do-sistema'

// Leitura da TRILHA de auditoria (F21 — tabela `eventos_admin`, migration 0065). Serve a
// aba "Auditoria" de /admin/usuarios.
//
// Lê pelo client DE SESSÃO, e isto é deliberado: `eventos_admin` tem uma única policy,
// `select ... using (empresa_id = any (array (select empresas_de_admin())))`. Quem não é admin da empresa recebe ZERO linhas do próprio Postgres —
// a tela é a segunda linha de defesa, não a única. Usar o service role aqui trocaria essa
// garantia por um "confie no gate da rota", que é exatamente o que a F21 veio desfazer.
//
// A escrita não mora aqui: é `registrarEventoAdmin` (src/lib/auditoria-registro.ts), pelo
// service role, porque a tabela não tem policy de insert. Trilha que o auditado escreve não
// é trilha.

export type EventoAdminLinha = {
  id: string
  quando: string
  acao: string
  alvo: string | null
  detalhe: Json | null
  /** Nome do autor resolvido por join em `profiles`. null = perfil removido depois. */
  autorNome: string | null
}

export type ListarEventosAdminParams = {
  /** F70 — a empresa ESCOLHIDA da sessão: a trilha mostra só os eventos dela (`daEmpresa`, índice da 0232). */
  empresaId: string
  page?: number
  pageSize?: number
  /** Filtro por verbo. Valor fora do vocabulário de `src/lib/auditoria.ts` é ignorado. */
  acao?: string | null
  /** F22 — id do perfil AUTOR. Valor inválido é ignorado (não vira lista vazia). */
  autor?: string | null
  /** F22 — período por DIA, `yyyy-MM-dd`, inclusivo nas duas pontas. */
  de?: string | null
  ate?: string | null
  /** F22 — busca parcial, sem caixa, na coluna `alvo`. */
  alvo?: string | null
}

export type ListarEventosAdminResult = {
  linhas: EventoAdminLinha[]
  page: number
  pageSize: number
  total: number
}

export const EVENTOS_PAGE_SIZE = 25

// Faixa pedida além do fim do resultado: o PostgREST responde 416 com este código em vez de
// uma lista vazia. Mesmo tratamento de `listarMovimentacoes` (queries/movimentacoes.ts).
const RANGE_INVALIDO = 'PGRST103'

// F22 — os quatro recortes que a área /dev pede (ordem §4: "ação, autor, período, alvo").
// Até aqui só existia o de AÇÃO, herdado da aba de /admin/usuarios, e ele não responde as
// perguntas que se fazem a uma trilha: "o que o fulano fez?", "o que aconteceu naquela
// semana?", "quem mexeu nesta conta?". Depois que apagar usuário virou possível, a trilha é o
// ÚNICO registro de quem foi apagado — sem recorte ela é ilegível.
export type FiltrosEventos = {
  acao?: string | null
  /** id do perfil AUTOR (`eventos_admin.autor`). */
  autor?: string | null
  /** dd inicial e final, em ISO (`yyyy-MM-dd`), inclusivos nas duas pontas. */
  de?: string | null
  ate?: string | null
  /** busca parcial, sem caixa, na coluna `alvo` (texto legível: e-mail, rótulo). */
  alvo?: string | null
}

// Da mais recente para a mais antiga. `id` desempata para a paginação ser determinística
// quando dois eventos caem no mesmo microssegundo (convite + auditoria em lote).
function query(
  supabase: Awaited<ReturnType<typeof createClient>>,
  empresaId: string,
  f: FiltrosEventos,
  head = false,
) {
  // F70 (PLAN-F70 decisão 10): a igualdade de empresa pelo helper único — com duas empresas alcançáveis (a plataforma) a RLS
  // mostra as duas trilhas, e a tela mostra só a da escolhida. O índice (empresa_id, quando desc, id desc) serve a ordem.
  let q = daEmpresa(
    supabase.from('eventos_admin').select(LEITURA_EVENTOS_ADMIN.select, {
      count: 'exact',
      head,
    }),
    empresaId,
  )
  if (f.acao) q = q.eq('acao', f.acao)
  if (f.autor) q = q.eq('autor', f.autor)
  // `quando` é timestamptz e o filtro é por DIA de São Paulo: o fim precisa cobrir o dia
  // inteiro, daí `< dia seguinte` em vez de `<= dia` (que cortaria tudo depois de 00:00:00
  // do último dia). O offset vai ESCRITO (`inicioDoDiaSP`), não herdado do banco.
  if (f.de) q = q.gte('quando', inicioDoDiaSP(f.de))
  if (f.ate) q = q.lt('quando', inicioDoDiaSP(diaSeguinteISO(f.ate)))
  // `%` e `_` são curingas do LIKE: escapados para uma busca por "a_b" não virar "a<algo>b".
  if (f.alvo) q = q.ilike('alvo', `%${f.alvo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
  return q.order('quando', { ascending: false }).order('id', { ascending: false })
}

// Só o que for reconhecível vira filtro. A régua mora em `lib/auditoria.ts`
// (`sanearFiltrosAuditoria`) e é a MESMA que o export CSV da /dev usa — eram duas cópias, e
// a do export tinha a regex de data quebrada, o que fazia o arquivo trazer um recorte
// diferente do da tela.

// Os nomes que podem aparecer em "Quem fez", para o filtro de AUTOR da /dev.
//
// F70 (PLAN-F70 decisão 13): os MEMBROS DA EMPRESA ESCOLHIDA (qualquer situação) mais as contas da PLATAFORMA, com o rótulo
// "(suporte do sistema)" — a conta de suporte não é membro de empresa nenhuma (0228/0230) e é quem aparece como autora em
// toda trilha. Antes eram todos os perfis do sistema: com duas empresas, o filtro oferecia gente de outra empresa.
//
// F70C (PLAN-F70C D15): a conta da plataforma sai do CONJUNTO `suporteDoSistema()` (`ids_do_suporte_do_sistema()`, 0247) e
// o rótulo de `rotularAutor` (`src/lib/autoria.ts`). Até a F70B era a heurística "sem membership em empresa nenhuma = suporte",
// que rotularia também o perfil de auto-cadastro que nunca entrou numa empresa (0 perfis hoje nos dois bancos — o defeito era
// latente). O perfil fora da escolhida e fora do conjunto não entra.
//
// Lê `membros` e `profiles` (dezenas de linhas) e NÃO os autores distintos de `eventos_admin`: a tabela de eventos cresce
// sem teto, e o PostgREST não expressa DISTINCT.
//
// ⚠ SEM o filtro `excluido_em is null`, de propósito — ao contrário de `listarUsuarios`. Quem foi APAGADO continua sendo
// autor de eventos antigos (a trilha sobrevive à exclusão, migration 0065), e sumir do filtro seria perder de vista o que
// essa pessoa fez.
export async function listarAutoresDaAuditoria(empresaId: string): Promise<{ id: string; nome: string }[]> {
  const supabase = await createClient()
  const [{ data: membros, error: erroMembros }, { data: perfis, error: erroPerfis }, suporte] = await Promise.all([
    supabase.from('membros').select('profile_id, empresa_id'),
    supabase.from('profiles').select('id, nome').order('nome', { ascending: true }),
    suporteDoSistema(),
  ])
  if (erroMembros) throw new Error(`Falha ao listar os autores da auditoria: ${erroMembros.message}`)
  if (erroPerfis) throw new Error(`Falha ao listar os autores da auditoria: ${erroPerfis.message}`)

  const daEscolhida = new Set<string>()
  for (const m of membros ?? []) {
    if (m.empresa_id === empresaId) daEscolhida.add(m.profile_id)
  }
  const autores: { id: string; nome: string }[] = []
  for (const p of perfis ?? []) {
    const nome = p.nome?.trim() || 'sem nome'
    // membro da escolhida (qualquer situação) ou conta do suporte do sistema (pelo CONJUNTO): autores possíveis desta trilha
    if (daEscolhida.has(p.id) || suporte.has(p.id)) autores.push({ id: p.id, nome: rotularAutor(nome, p.id, suporte) ?? nome })
  }
  return autores
}

export async function listarEventosAdmin(
  params: ListarEventosAdminParams,
): Promise<ListarEventosAdminResult> {
  const supabase = await createClient()
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? EVENTOS_PAGE_SIZE))
  // Verbo desconhecido na URL não filtra nada (em vez de devolver lista vazia sem explicação
  // — o vocabulário é fechado em src/lib/auditoria.ts). Mesma regra para os demais recortes.
  const filtros = sanearFiltrosAuditoria(params)
  const { empresaId } = params

  const faixa = (p: number) =>
    query(supabase, empresaId, filtros).range((p - 1) * pageSize, (p - 1) * pageSize + pageSize - 1)

  let page = Math.max(1, params.page ?? 1)
  let { data, error, count } = await faixa(page)

  // `?page=900` (link velho, filtro que encolheu o resultado) não pode derrubar o Server
  // Component: descobre o total e mostra a ÚLTIMA página que existe. Uma tentativa, sem laço.
  if (error?.code === RANGE_INVALIDO) {
    const { count: total, error: erroTotal } = await query(supabase, empresaId, filtros, true)
    if (erroTotal) throw new Error(`Falha ao listar a auditoria: ${erroTotal.message}`)
    page = Math.max(1, Math.ceil((total ?? 0) / pageSize))
    ;({ data, error, count } = await faixa(page))
  }

  if (error) throw new Error(`Falha ao listar a auditoria: ${error.message}`)

  const suporte = await suporteDoSistema()
  const linhas = linhasDe(data, LEITURA_EVENTOS_ADMIN.forma, LEITURA_EVENTOS_ADMIN.rotulo).map((l) => ({
    id: l.id,
    quando: l.quando,
    acao: l.acao,
    alvo: l.alvo,
    detalhe: l.detalhe,
    autorNome: rotularAutor(l.autor?.nome, l.autor?.id, suporte),
  }))

  return { linhas, page, pageSize, total: count ?? 0 }
}
