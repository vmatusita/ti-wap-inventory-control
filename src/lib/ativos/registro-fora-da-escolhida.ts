import 'server-only'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { contextoDoApp, SemEmpresaDaSessao } from '@/lib/empresa/contexto'
import { decidirRegistro, empresaDoRegistro, type TabelaDeRegistro } from '@/lib/empresa/registro'

// O QUE A ROTA FAZ COM O REGISTRO (OU A LISTA DE REGISTROS) QUE A CONSULTA DA ESCOLHIDA NÃO TROUXE
// (F70, 07/12/2026 — PLAN-F70 §3 e decisão 8).
//
// A consulta de detalhe vai com a igualdade da empresa escolhida (`daEmpresa`). O que ela não trouxe — um id de OUTRA
// empresa, um id que não existe, ou (sob a RLS) um de empresa que a sessão não alcança — passa por aqui:
//
//   · algum ausente é de outra empresa ALCANÇÁVEL (e nenhum é inalcançável) → `{ tipo: 'aviso', empresas }`: a rota
//     renderiza SÓ `<RegistroDeOutraEmpresa>` (nenhum campo do registro; o nome da empresa vem do CONTEXTO, nunca da linha);
//   · mistura com id inalcançável/inexistente (lista) → `notFound()`, como o PLAN manda (§3, "as listas na URL");
//   · nenhum ausente é de outra empresa → depende de `inexistente`:
//       'nao-encontrado' (a ficha, a devolução): `notFound()`;
//       'segue' (o `?ativo=`, `?duplicar=` e `?ativos=` da movimentação nova): `{ tipo: 'segue' }` — o caminho de HOJE
//       (MOV-14 e o banner "ficaram de fora" do ATV-03): o id apagado ou quebrado não é erro 404 para quem montou o link,
//       e sob a RLS ele é indistinguível do inalcançável.
//
// UMA leitura por ausente (`empresaDoRegistro`, a exceção F70 contada de `src/lib/empresa/registro.ts`), nunca uma por
// registro lido; sem ausente nenhum não há leitura nenhuma. O teto abaixo impede que uma URL forjada vire N leituras.

/** O mais que a rota pergunta numa lista: acima disso a lista não é uma que o sistema monte, e a resposta é o 404. */
const MAX_AUSENTES = 200

export type DesfechoDoRegistro =
  | { readonly tipo: 'segue' }
  | { readonly tipo: 'aviso'; readonly empresas: readonly { id: string; nome: string }[] }

export async function conferirRegistrosForaDaEscolhida(opcoes: {
  tabela: TabelaDeRegistro
  /** Os ids pedidos que a consulta com a igualdade da escolhida NÃO trouxe. */
  ausentes: readonly string[]
  /** Quantos registros VIERAM da escolhida (a lista na URL): contam como "da escolhida" na regra da §3. */
  daEscolhida?: number
  /** O que fazer quando nenhum ausente é de outra empresa: 404, ou seguir como hoje. */
  inexistente: 'nao-encontrado' | 'segue'
}): Promise<DesfechoDoRegistro> {
  const { tabela, ausentes, daEscolhida = 0, inexistente } = opcoes
  if (ausentes.length === 0) return { tipo: 'segue' }
  if (ausentes.length > MAX_AUSENTES) notFound()

  const desfecho = await contextoDoApp()
  if (desfecho.tipo !== 'ok') throw new SemEmpresaDaSessao(desfecho.tipo)
  const contexto = desfecho.contexto

  const client = await createClient()
  const empresas = await Promise.all(ausentes.map((id) => empresaDoRegistro(client, tabela, id)))
  const deOutra = empresas.some((e) => e !== null && e !== contexto.escolhida.id)
  if (!deOutra) {
    if (inexistente === 'segue') return { tipo: 'segue' }
    notFound()
  }

  const decisao = decidirRegistro(contexto, [
    ...Array.from({ length: daEscolhida }, () => contexto.escolhida.id),
    ...empresas,
  ])
  if (decisao.tipo !== 'outra-empresa') notFound()
  return { tipo: 'aviso', empresas: decisao.empresas.map((e) => ({ id: e.id, nome: e.nome })) }
}

/** A rota atual com a query, para o botão "Abrir na <empresa>" (a própria URL, `modo: 'abrir-registro'`). */
export function rotaComBusca(
  caminho: string,
  sp: { readonly [chave: string]: string | string[] | undefined },
): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    if (Array.isArray(v)) for (const x of v) qs.append(k, x)
    else if (typeof v === 'string') qs.append(k, v)
  }
  const s = qs.toString()
  return s ? `${caminho}?${s}` : caminho
}
