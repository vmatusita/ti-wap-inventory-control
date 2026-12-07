import 'server-only'
import { notFound } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { selecaoFilialIds, selecaoFilialSlugs } from '@/lib/url-params'
import { SLUG_CONSOLIDADO } from '@/lib/unidades/slugs'
import { contextoDoApp, SemEmpresaDaSessao, unidadesDaEscolhida } from '@/lib/empresa/contexto'
import { decidirRegistro } from '@/lib/empresa/registro'
import { empresaDaFilial } from '@/lib/escopo/empresa-da-filial'

// A FILIAL PEDIDA NA URL EXISTE? — a recusa explícita das rotas que leem `filial` (F57 · Frente F).
//
// O DEFEITO QUE ELA FECHA. Até a F57, `/ativos?filial=9999` abria normalmente: o parser aceitava o
// número, a query recortava por ele, e a tela dizia "nada com esses filtros" — uma lista vazia
// AMBÍGUA, indistinguível de uma filial que existe e está vazia. Uma só das oito rotas recusava
// (`/relatorios/[filial]`, com `notFound()`); as outras sete abriam com qualquer id ou slug.
//
// ⚠ A RÉGUA É ESTREITA DE PROPÓSITO (decisão 2 do Johnny, 14/09/2026):
//   · filial que NÃO EXISTE em `filiais` → `notFound()`;
//   · filial DESATIVADA → continua valendo. Ela existe, e o link antigo não pode mudar de sentido
//     em silêncio (F25 §4.7) — por isso a consulta NÃO filtra `ativo`;
//   · filial de OUTRA unidade → continua abrindo para qualquer cargo. Todo cargo lê tudo
//     (ADR-001/002); esta fase não estreita leitura de ninguém;
//   · LIXO continua IGNORADO pela doutrina do parser (`url-params.ts`): o que não tem a forma de
//     um id (`abc`) ou está fora da faixa `smallint` (`99999`) nunca foi um pedido de filial — cai
//     no padrão, como sempre caiu. A recusa é para o pedido BEM FORMADO que não existe (`9999`);
//   · `/itens/conferencia` é o caso especial: lá o parâmetro governa ESCRITA, e "existe mas você
//     não escreve nela" continua caindo no seletor. Esta função só recusa o que não existe.
//
// Qualquer valor inexistente numa lista (`?filial=2,9999`) recusa a lista inteira: o sistema nunca
// gera um link desses, e abrir a tela recortada pela metade que existe seria a mesma resposta
// ambígua, só que menor.
//
// CUSTO: nenhuma consulta quando todos os valores pedidos são unidades da ESCOLHIDA (a lista vem de `unidadesDaEscolhida()`,
// memoizada por request). Só o valor que NÃO é da escolhida vai ao banco (uma leitura de `filiais`, mais a empresa de cada
// filial achada). Sem parâmetro, com `todas` ou com lixo, nenhuma.
//
// F70 (PLAN-F70 §2.4 e §3 caso (c)) — A REGRA DE EMPRESA. Antes, a régua era "a filial existe em `filiais`" — e `filiais` mostra as
// filiais de TODA empresa alcançável. Agora o pedido é resolvido DENTRO da escolhida (o slug só é único por empresa, 0170):
//   · todos os valores são da escolhida → segue (devolve `null`);
//   · algum é de OUTRA empresa e todas elas são alcançáveis → devolve o AVISO (`AvisoDeOutraEmpresa`: o nome e o id de cada
//     empresa, do contexto, nunca da linha) — a página renderiza `<RegistroDeOutraEmpresa>` e NENHUM dado da lista;
//   · algum não existe, ou é de empresa não alcançável → `notFound()`, como sempre.
// ⚠ O retorno MUDOU de `void` para `AvisoDeOutraEmpresa | null`. Quem ignora o retorno compila e continua seguro (o recorte da
// escolhida esvazia a lista — a filial de outra empresa sai na interseção de `efetivar`), mas sem o aviso: a página que quer a
// regra da §3 faz `if (aviso) return <RegistroDeOutraEmpresa … />`.

//
// `client` é o da sessão de quem pede (`resolverAcessoRelatorio` hoje só serve o operador; o visualizador por senha vive na porta
// `/r/**`, que não passa por aqui).

/** Os pedidos que não aparecem entre os que existem — a conta pura, sem banco. */
export function valoresInexistentes<T extends number | string>(
  pedidos: readonly T[],
  existentes: readonly T[],
): T[] {
  return pedidos.filter((p) => !existentes.includes(p))
}

/** O aviso da §3 (a): as empresas (id e nome, do CONTEXTO) a que o filtro pertence — para `<RegistroDeOutraEmpresa>`. */
export type AvisoDeOutraEmpresa = { readonly empresas: readonly { readonly id: string; readonly nome: string }[] }

/**
 * A rota de uma página com a querystring atual — o `rota` do `<RegistroDeOutraEmpresa>` (o botão "Abrir na <empresa>" volta
 * à MESMA URL). Valor repetido (`?a=1&a=2`) sai repetido.
 */
export function rotaComBusca(
  caminho: string,
  sp: { readonly [chave: string]: string | string[] | undefined },
): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === 'string') q.append(k, v)
    else if (Array.isArray(v)) for (const x of v) q.append(k, x)
  }
  const busca = q.toString()
  return busca ? `${caminho}?${busca}` : caminho
}

/**
 * Aplica a regra da §3 (c) ao filtro `?filial=` (por `familia`): `null` = pode seguir; o aviso = a página mostra
 * `<RegistroDeOutraEmpresa>`; `notFound()` quando a filial não existe ou é de empresa não alcançável.
 *
 * `familia` segue a do filtro da rota: `'id'` (`/ativos`, `/movimentacoes`, `/itens`, `/itens/historico`, `/itens/conferencia`) ou
 * `'slug'` (`/pendencias`, `/relatorios/gerados`, `/relatorios/[filial]`). `aceitaConsolidado` deixa passar o slug do
 * Consolidado, que não é linha de `filiais` — só nas duas rotas de relatório.
 */
export async function recusarFilialInexistente(
  client: SupabaseClient<Database>,
  param: string | null | undefined,
  familia: 'id' | 'slug',
  opcoes: { readonly aceitaConsolidado?: boolean } = {},
): Promise<AvisoDeOutraEmpresa | null> {
  const unidades = await unidadesDaEscolhida()

  let foraDaEscolhida: (number | string)[]
  if (familia === 'id') {
    const selecao = selecaoFilialIds(param)
    if (selecao.modo !== 'lista') return null
    const daEscolhida = unidades.map((u) => u.id)
    foraDaEscolhida = valoresInexistentes(selecao.valores, daEscolhida)
  } else {
    const selecao = selecaoFilialSlugs(param)
    if (selecao.modo !== 'lista') return null
    const pedidos = opcoes.aceitaConsolidado
      ? selecao.valores.filter((v) => v !== SLUG_CONSOLIDADO)
      : selecao.valores
    foraDaEscolhida = valoresInexistentes(
      pedidos,
      unidades.map((u) => u.slug),
    )
  }
  if (foraDaEscolhida.length === 0) return null

  // Há valor fora da escolhida: existe em outra empresa (e qual)? Uma leitura de `filiais` (a RLS mostra as das empresas
  // alcançáveis) e a empresa de cada filial achada (`empresaDaFilial`: `filiais` não é tabela do acervo e a coluna não vai ao TS).
  const { data, error } =
    familia === 'id'
      ? await client.from('filiais').select('id, slug').in('id', foraDaEscolhida.map(Number))
      : await client.from('filiais').select('id, slug').in('slug', foraDaEscolhida.map(String))
  if (error) throw new Error(`Falha ao conferir a filial pedida: ${error.message}`)
  const achadas = data ?? []

  const empresasDosRegistros: (string | null)[] = []
  for (const pedido of foraDaEscolhida) {
    const linhas = achadas.filter((f) => (familia === 'id' ? f.id === pedido : f.slug === pedido))
    // não existe (ou a RLS não a mostra): a lista inteira é recusada, como sempre
    if (linhas.length === 0) notFound()
    for (const f of linhas) empresasDosRegistros.push(await empresaDaFilial(client, f.id))
  }

  const desfecho = await contextoDoApp()
  if (desfecho.tipo !== 'ok') throw new SemEmpresaDaSessao(desfecho.tipo)
  const decisao = decidirRegistro(desfecho.contexto, empresasDosRegistros)
  if (decisao.tipo === 'nao-encontrado') notFound()
  // 'da-escolhida' não acontece aqui (o valor está FORA da escolhida), mas é inofensivo: segue
  if (decisao.tipo === 'da-escolhida') return null
  return { empresas: decisao.empresas.map((e) => ({ id: e.id, nome: e.nome })) }
}
