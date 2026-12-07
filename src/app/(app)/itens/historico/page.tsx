import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Boxes, ScrollText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getOperador } from '@/lib/auth/acesso'
import { podeEscrever } from '@/lib/auth/papeis'
import { listarFiliais } from '@/lib/queries/filiais'
import {
  getHistoricoLancamentos,
  getSaldosItensDeFiliais,
  listarItensAtivos,
  listarLancamentosParaSaldoApos,
} from '@/lib/queries/itens'
import { calcularSaldoApos, type LancamentoParaSaldoApos } from '@/lib/itens/saldo-apos'
import type { TipoLancamento } from '@/lib/dominio'
import { EstadoVazio } from '@/components/layout/estado-vazio'
import { CabecalhoDaPagina, Pagina } from '@/components/layout/pagina'
import { ExportarCsvButton } from '@/components/layout/exportar-csv-button'
import { exportarItensHistoricoCSV } from '@/lib/actions/exportar'
import { HistoricoFiltros } from '@/components/itens/historico-filtros'
import { HistoricoLancamentos } from '@/components/itens/historico-lancamentos'
import { AtivosPaginacao } from '@/components/ativos/ativos-paginacao'
import { dataISO, ehFiltroDeFilial, idNumerico, paginaNumerica } from '@/lib/url-params'
import { selecaoDeUnidades } from '@/lib/filtros/filial'
import { efetivar, lerUnidades } from '@/lib/auth/recorte-leitura'
import { recusarFilialInexistente, rotaComBusca } from '@/lib/unidades/pertinencia'
import { empresaDaSessao } from '@/lib/empresa/contexto'
import { recorteDaSessao } from '@/lib/empresa/recorte'
import { RegistroDeOutraEmpresa } from '@/components/layout/registro-de-outra-empresa'
import { createClient } from '@/lib/supabase/server'
import { RealtimeRefresh } from '@/components/relatorios/realtime-refresh'

// FLX-03 — título curto da aba (WCAG 2.4.2).
export const metadata = {
  title: 'Histórico de itens',
}

// F60 · fato 17 — teto de execução ESCRITO, não herdado (ata da F60 em docs/DECISOES.md). Sem
// ele a rota fica com os 300 s da Vercel, e 300 s só acontece quando a conexão com o Supabase
// PENDURA (24/07/2026; o raciocínio inteiro está em relatorios/[filial]/page.tsx): 60 s troca
// cinco minutos de spinner por um erro rápido.
// O teto vale também para as Server Actions desta página (doc do Next: o `maxDuration` da
// página muda o de todas as actions usadas nela). Cada statement delas já para nos 8 s de
// `statement_timeout` do banco (fato 18), então o que decide é o LAÇO, e aqui não há laço
// que cresça com o acervo:
// `estornarLancamento` é uma escrita e `exportarItensHistoricoCSV` para em 5.000 linhas
// (`CAP_EXPORT`).
export const maxDuration = 60

// O HISTÓRICO DE LANÇAMENTOS — rota própria (F42 · frente B).
//
// POR QUE SAIU DE `/itens`. Até a v1.46.0 ele era a SEGUNDA seção de uma tela que
// já empilhava três: saldos, um toggle que trocava as colunas, e ele. Duas
// gramáticas de filtro na mesma página, dois botões de CSV lendo a MESMA
// querystring, e a única paginação da tela paginando o histórico — enquanto os
// saldos, que é o que a tela se propõe a mostrar, não paginavam nada. Foi a dor
// D3 do `docs/PLANO-ITENS.md`.
//
// ⚠ SAIU A SEÇÃO, NÃO O RECURSO. Todo filtro, toda coluna, o export e o estorno
// continuam aqui — e o filtro de FILIAL, que antes vinha emprestado do bloco de
// saldos, virou filtro próprio de `HistoricoFiltros`: sem isso ele teria sido o
// único recurso a se perder na separação. A tabela `recurso → onde ele vive
// depois` está em `docs/PLAN-F42.md` §3.
//
// ⚠ E O LINK ANTIGO NÃO MORREU: `/itens?tipo=…&de=…` redireciona para cá com o
// recorte inteiro (`destinoHistoricoLegado`, função pura em `lib/itens/lista.ts`).
//
// O EXPORT LÊ A QUERYSTRING DESTA ROTA, e só dela. `ExportarCsvButton` manda
// `useSearchParams()` — a URL commitada que renderizou o que está na tela. Com as
// duas telas separadas, o `?page=` de uma não tem como ser lido como o da outra;
// enquanto eram uma só, era o que o achado F12-W4-03 vigiava.

type SearchParams = { [key: string]: string | string[] | undefined }

function primeiro(v: string | string[] | undefined): string | undefined {
  return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined
}

// Lista explícita (não `in TIPO_LANCAMENTO_META`, que aceitaria chaves herdadas
// do prototype — `?tipo=constructor` viraria um cast inválido de enum no banco).
const TIPOS_LANCAMENTO: readonly TipoLancamento[] = [
  'entrada',
  'saida',
  'reserva',
  'liberacao',
  'retorno',
  'ajuste',
]

function tipoValido(v: string | undefined): TipoLancamento | null {
  return v && (TIPOS_LANCAMENTO as readonly string[]).includes(v)
    ? (v as TipoLancamento)
    : null
}

export default async function HistoricoItensPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const operador = await getOperador()
  if (!operador) redirect('/login')

  const sp = await searchParams

  // Params validados em `@/lib/url-params` — fonte única desde a F12 (W6A),
  // depois de a auditoria provar que as cópias tinham divergido. Valor fora do
  // formato OU DA FAIXA é IGNORADO (nunca derruba a página nem vira filtro
  // inválido no banco).
  const itemFiltro = idNumerico(primeiro(sp.item))
  const tipoFiltro = tipoValido(primeiro(sp.tipo))
  const deFiltro = dataISO(primeiro(sp.de))
  const ateFiltro = dataISO(primeiro(sp.ate))
  // ITN-03b — busca por chamado/colaborador. O param é `busca`, e não `q`, porque
  // `q` é o filtro de SALDOS de `/itens`: mesmo agora que as telas são duas, o
  // nome fica como está — links antigos carregam `busca`, e o redirecionador de
  // `/itens` não traduz um no outro (ver `destinoHistoricoLegado`).
  const buscaFiltro = (primeiro(sp.busca) ?? '').trim() || null
  const page = paginaNumerica(primeiro(sp.page))

  // F57 — `?filial=` que pede uma filial que NÃO EXISTE responde 404, em vez de abrir uma lista
  // vazia e ambígua. Filial desativada continua valendo, e lixo continua ignorado pelo parser
  // (`unidades/pertinencia.ts`). Só consulta quando a URL traz uma lista.
  //
  // F70 (§3, caso (c)): a filial de OUTRA empresa alcançável abre o aviso "Este registro é da <empresa>", sem ler lançamento
  // nenhum; a de empresa não alcançável é 404. O `?item=` de outra empresa não vaza nada: o histórico lê só a escolhida
  // (igualdade de empresa) e o catálogo dela, então o item alheio dá lista vazia e a coluna "Saldo após" nem aparece.
  const aviso = await recusarFilialInexistente(await createClient(), primeiro(sp.filial), 'id')
  if (aviso) {
    return (
      <Pagina>
        <RegistroDeOutraEmpresa empresas={aviso.empresas} rota={rotaComBusca('/itens/historico', sp)} />
      </Pagina>
    )
  }

  // F70 — a empresa ESCOLHIDA (memoizada por request): o catálogo, a âncora do "Saldo após" e o `RealtimeRefresh` saem dela.
  const empresaId = await empresaDaSessao()

  // F25 — as filiais vêm antes do resto: o filtro tem padrão por cargo.
  const filiais = await listarFiliais()
  // F57 — o que as QUERIES recebem: a seleção (URL + padrão do cargo) ∩ o recorte de leitura.
  const unidades = efetivar(
    await recorteDaSessao(),
    selecaoDeUnidades(
      primeiro(sp.filial),
      operador,
      filiais.map((f) => f.id),
    ),
  )
  const vistaDasUnidades = lerUnidades(unidades)
  // As filiais MARCADAS no filtro da tela: as da lista, e nenhuma sem recorte (o seletor mostra
  // "Todas"). É estado de TELA — a query recebe `unidades`.
  const filiaisMarcadas: readonly number[] =
    vistaDasUnidades.modo === 'lista' ? vistaDasUnidades.valores : []

  // ITN-03a — "Saldo após" só faz sentido com EXATAMENTE 1 item + 1 filial no
  // recorte (o saldo de um item é por filial; ver `saldo-apos.ts`).
  const mostrarSaldoApos = filiaisMarcadas.length === 1 && itemFiltro != null

  const [itensAtivos, historico, saldos, lancamentosSaldoApos] = await Promise.all([
    listarItensAtivos(empresaId),
    getHistoricoLancamentos({
      unidades,
      itemId: itemFiltro,
      tipo: tipoFiltro,
      de: deFiltro,
      ate: ateFiltro,
      busca: buscaFiltro,
      // ITN-03a — quando a coluna "Saldo após" aparece, a grade passa a ser
      // ordenada pela data de NEGÓCIO, que é a ordem em que a coluna foi
      // calculada. Sem isso, um lançamento retroativo faria a coluna descer fora
      // de ordem (achado da revisão adversarial).
      ordenarPorData: mostrarSaldoApos,
      page,
      pageSize: 20,
    }),
    // A ÂNCORA do "Saldo após": o saldo ATUAL do par item×filial. Antes vinha de
    // graça da tabela de saldos que dividia a tela; com o histórico em rota
    // própria, ele passa a ser uma leitura própria — e só quando a coluna vai
    // mesmo aparecer, que é o caso raro de 1 item + 1 filial.
    mostrarSaldoApos
      ? getSaldosItensDeFiliais(unidades)
      : Promise.resolve<Awaited<ReturnType<typeof getSaldosItensDeFiliais>>>([]),
    // Histórico COMPLETO do item×filial (sem tipo/data/busca/página), só quando a
    // coluna vai aparecer.
    mostrarSaldoApos && itemFiltro != null
      ? listarLancamentosParaSaldoApos(itemFiltro, filiaisMarcadas[0], empresaId)
      : Promise.resolve<LancamentoParaSaldoApos[]>([]),
  ])

  const escreve = podeEscrever(operador.papel)

  // Sem âncora (item do `?item=` não aparece nos saldos — id inválido, item nunca
  // ativo) a coluna simplesmente não aparece, em vez de arriscar a conta sem ela.
  const saldoAtualItem = mostrarSaldoApos
    ? saldos.find((s) => s.item_id === itemFiltro)
    : undefined
  const resultadoSaldoApos =
    mostrarSaldoApos && saldoAtualItem
      ? calcularSaldoApos(lancamentosSaldoApos, saldoAtualItem)
      : null
  const saldoAposPorId = resultadoSaldoApos
    ? new Map(resultadoSaldoApos.linhas.map((l) => [l.id, l.saldoApos]))
    : undefined

  // ⚠ F25 — o `filial` conta como FILTRO só quando veio da URL, nunca quando a
  // marcação herdou o padrão do cargo: senão o estado vazio diria "nada com esses
  // filtros" onde a verdade é "não há lançamento nenhum".
  const temFiltro =
    Boolean(itemFiltro || tipoFiltro || deFiltro || ateFiltro || buscaFiltro) ||
    ehFiltroDeFilial(primeiro(sp.filial))
  const temRecorteFilial =
    vistaDasUnidades.modo !== 'todas' && filiaisMarcadas.length < filiais.length

  const total = historico.total.toLocaleString('pt-BR')
  const descricao = temFiltro
    ? `${total} ${historico.total === 1 ? 'lançamento' : 'lançamentos'} nestes filtros`
    : temRecorteFilial
      ? `${total} ${historico.total === 1 ? 'lançamento' : 'lançamentos'} nas suas filiais`
      : `${total} ${historico.total === 1 ? 'lançamento' : 'lançamentos'} no diário de itens`

  return (
    <Pagina>
      <CabecalhoDaPagina
        titulo="Histórico de lançamentos"
        ajuda="lancar-itens"
        ajudaRotulo="Ajuda sobre o histórico de lançamentos"
        descricao={descricao}
        acoes={
          <>
            <RealtimeRefresh empresaId={empresaId} />
            <ExportarCsvButton
              acao={exportarItensHistoricoCSV}
              rotulo="Exportar histórico"
              descricao="dos lançamentos filtrados"
            />
            <Button asChild variant="outline" className="gap-2">
              <Link href="/itens">
                <Boxes className="size-4" />
                Ver saldos
              </Link>
            </Button>
          </>
        }
      />

      <HistoricoFiltros
        itens={itensAtivos}
        filiais={filiais}
        filiaisSelecionadas={filiaisMarcadas.map(String)}
      />

      {historico.rows.length === 0 ? (
        <EstadoVazio
          icone={ScrollText}
          titulo={temFiltro ? 'Nenhum lançamento com esses filtros' : 'Nenhum lançamento ainda'}
          descricao={
            temFiltro
              ? 'Ajuste o item, o tipo, o período ou a filial para ver o histórico.'
              : temRecorteFilial
                ? 'Este histórico abre recortado nas filiais em que você opera — as outras podem ter lançamentos.'
                : 'Os lançamentos aparecem aqui assim que houver o primeiro movimento de item.'
          }
          acao={
            temFiltro
              ? { href: '/itens/historico', rotulo: 'Limpar filtros' }
              : temRecorteFilial
                ? { href: '/itens/historico?filial=todas', rotulo: 'Ver todas as filiais' }
                : undefined
          }
        />
      ) : (
        <>
          <HistoricoLancamentos
            rows={historico.rows}
            podeEstornar={escreve}
            saldoAposPorId={saldoAposPorId}
            motivoSaldoAposDegradado={resultadoSaldoApos?.motivoDegradado ?? null}
          />
          {historico.total > historico.pageSize && (
            <AtivosPaginacao
              page={historico.page}
              pageSize={historico.pageSize}
              total={historico.total}
            />
          )}
        </>
      )}
    </Pagina>
  )
}
