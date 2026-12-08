import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileClock } from 'lucide-react'
import { RecusaDaPorta, lerPorta } from '@/lib/supabase/publico'
import { marcaDaPorta, sessaoDaPorta, tratarRecusa } from '@/lib/relatorios/porta-sessao'
import { fonteDaPorta } from '@/lib/relatorios/fonte-porta'
import { getSnapshotRelatorioV2 } from '@/lib/relatorios/montagem/snapshot'
import { recorteDaPorta } from '@/lib/auth/recorte-leitura'
import { caminhoDaPorta, filialForaDaPorta } from '@/lib/auth/porta-rotas'
import { SLUG_CONSOLIDADO } from '@/lib/unidades/slugs'
import { resolverPeriodo } from '@/lib/relatorios/periodo'
import { FORMA_SNAPSHOT } from '@/lib/queries/formas/relatorios-gerados'
import { LISTA_DO_SNAPSHOT, cabeNaLista, completarParaRender, projetarPelaLista } from '@/lib/relatorios/lista-branca-porta'
import { mapaRotulosTipo } from '@/lib/itens/rotulo-tipo'
import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { CabecalhoDaPagina } from '@/components/layout/pagina'
import { CorpoRelatorio } from '@/components/relatorios/corpo-relatorio'
import { BotaoImprimir } from '@/components/relatorios/botao-imprimir'
import { FilialTabs } from '@/components/relatorios/filial-tabs'
import { PeriodoFiltro } from '@/components/relatorios/periodo-filtro'
import { ViewerAutoRefresh } from '@/components/relatorios/viewer-auto-refresh'
import { LembrarRelatorioVisitado } from '@/components/relatorios/lembrar-relatorio-visitado'

export const metadata = {
  title: 'Relatório ao vivo',
}

// O mesmo teto da página do operador (`(app)/relatorios/[filial]/page.tsx`): 60 s de folga sobre o pior caso medido, para
// que uma leitura pendurada vire um erro rápido em vez de 5 minutos de spinner — ainda mais para o gestor, que não tem
// como diagnosticar.
export const maxDuration = 60

type SearchParams = { [key: string]: string | string[] | undefined }

function primeiro(v: string | string[] | undefined): string | undefined {
  return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined
}

// O RELATÓRIO AO VIVO PELA PORTA PÚBLICA (F68B · decisão 30/11-1 do Johnny).
//
// É a MESMA montagem do operador (`getSnapshotRelatorioV2`, `relatorios/montagem/**`), com a FONTE DA PORTA
// (`relatorios/fonte-porta.ts`): as linhas vêm dos pedidos de leitura fechados de `relatorio_publico_dados`, como `anon`,
// pela sessão do cookie — a empresa sai da SESSÃO, por dentro do banco; nenhuma coluna de pessoa é lida; sem pendências
// (A5/F6A). Nenhum client administrativo, nenhum client de sessão: só `publico.ts` (a fronteira:
// `queries/relatorios/fronteira-viewer.test.ts`).
//
// O snapshot montado tem ids internos (é com eles que a montagem junta as linhas). Antes de QUALQUER prop chegar a
// componente, ele é PROJETADO por `LISTA_DO_SNAPSHOT` — a mesma lista dos relatórios gerados —, conferido por
// `cabeNaLista` e completado para os tipos (`completarParaRender`: as chaves de pessoa como `null`, os ids como índice
// sintético): o payload RSC não leva id interno nem chave de pessoa. A tela renderiza com `semPessoas` e sem os links do
// operador.
export default async function AoVivoDaPortaPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string; filial: string }>
  searchParams: Promise<SearchParams>
}) {
  const { empresa, filial } = await params
  const sp = await searchParams
  const sessao = await sessaoDaPorta(empresa)
  const slug = sessao.empresa.slug
  const fonte = fonteDaPorta(slug, sessao.token)

  // o período: os mesmos atalhos e o mesmo intervalo livre do operador (o banco confere de novo — decisão 7)
  const periodo = resolverPeriodo({
    preset: primeiro(sp.preset),
    de: primeiro(sp.de),
    ate: primeiro(sp.ate),
  })

  // As leituras, a montagem e a projeção num bloco só — uma recusa da porta no meio vira o destino certo (decisão 20);
  // o JSX fica FORA do try (a regra `react-hooks/error-boundaries`: o try não pega erro de render).
  const { filiais, tipos, snapshot } = await lerAoVivo()
  // F70B: a sigla da empresa do ENDEREÇO (a leitura memoizada do layout) — os tiles e o glossário.
  const marca = await marcaDaPorta(empresa)
  if (!marca) notFound()

  return (
    <div className="space-y-4">
      <CabecalhoDaPagina
        titulo={<>Relatório — {snapshot.meta.filialNome}</>}
        descricao={`${periodo.rotulo} · ${formatDate(periodo.de)} a ${formatDate(periodo.ate)}`}
        acoes={
          <>
            <ViewerAutoRefresh />
            <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 sm:h-7">
              <Link href={caminhoDaPorta(slug, 'gerados')} aria-label="Relatórios gerados">
                <FileClock className="size-4" />
                <span className="hidden sm:inline">Relatórios gerados</span>
              </Link>
            </Button>
            <BotaoImprimir />
          </>
        }
      />

      <div className="space-y-3">
        {/* só slug e nome: o id interno da filial não vai ao navegador (FilialTabs é Client Component) */}
        <FilialTabs filiais={filiais.map((f) => ({ slug: f.slug, nome: f.nome }))} atual={filial} base={caminhoDaPorta(slug)} />
        <PeriodoFiltro preset={periodo.preset} de={periodo.de} ate={periodo.ate} />
      </div>

      {/* F32/RV-17 — a memória do "Ao vivo" do cabeçalho da porta (`viewer-nav.tsx`) */}
      <LembrarRelatorioVisitado empresaSlug={slug} slug={filial} />

      <CorpoRelatorio
        snapshot={snapshot}
        ehOperador={false}
        semPessoas
        sigla={marca.sigla}
        rotulosTipo={mapaRotulosTipo(tipos)}
        aoVivo
      />
    </div>
  )

  async function lerAoVivo() {
    try {
      // As abas (as filiais ATIVAS da empresa, pela porta) — e a filial da URL conferida: o Consolidado ou uma filial da
      // empresa da sessão, INCLUSIVE a desativada (como no operador: o `resolverFilialPorSlug` dele não filtra `ativo`, e
      // as abas mostram só as ativas). `ler_filial` só acha filial DA EMPRESA DA SESSÃO; qualquer outro segmento é 404.
      const [filiais, tipos, daUrl] = await Promise.all([
        fonte.listarFiliais(),
        lerPorta('ler_tipos_item', slug, sessao.token, {}).then((r) => r.linhas),
        filial === SLUG_CONSOLIDADO ? Promise.resolve(null) : fonte.resolverFilial(filial),
      ])
      // o par da porta de `recusarFilialInexistente` (unidades/rotas.test.ts): as abas MAIS a filial resolvida da URL
      if (filialForaDaPorta([filial], daUrl ? [...filiais, daUrl] : filiais)) notFound()

      const montado = await getSnapshotRelatorioV2(
        fonte,
        // o recorte de quem pede só decide as pendências — e o visualizador não as recebe (`incluirPendencias = false`)
        recorteDaPorta(),
        filial,
        { de: periodo.de, ate: periodo.ate, rotulo: periodo.rotulo },
        false,
      )
      const projetado = projetarPelaLista(montado, LISTA_DO_SNAPSHOT)
      if (!cabeNaLista(projetado, LISTA_DO_SNAPSHOT)) {
        throw new Error('porta: o snapshot projetado tem campo fora da lista branca — a página não renderiza')
      }
      const snapshot = FORMA_SNAPSHOT.parse(completarParaRender(projetado))
      return { filiais, tipos, snapshot }
    } catch (e) {
      // Uma recusa da porta no meio da montagem (decisão 20): a sessão morreu → a entrada da MESMA empresa; a diagonal ou a
      // filial de fora → 404. Qualquer outro erro sobe para o `error.tsx` da porta — nunca meio relatório sem aviso.
      if (e instanceof RecusaDaPorta && e.recusa !== 'argumentos') tratarRecusa(slug, e.recusa === 'filial' ? 'empresa' : e.recusa)
      throw e
    }
  }
}
