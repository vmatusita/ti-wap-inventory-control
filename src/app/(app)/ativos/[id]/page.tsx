import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Copy, Eye, PackageX, Plus, TriangleAlert } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { empresaDaSessao } from '@/lib/empresa/contexto'
import { daEmpresa } from '@/lib/empresa/igualdade'
import { ehUuid } from '@/lib/url-params'
import { conferirRegistrosForaDaEscolhida } from '@/lib/ativos/registro-fora-da-escolhida'
import { RegistroDeOutraEmpresa } from '@/components/layout/registro-de-outra-empresa'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/ativos/status-badge'
import { EditarAtivoDialog } from '@/components/ativos/editar-ativo-dialog'
import { AcoesExcecaoFicha } from '@/components/ativos/acoes-excecao-ficha'
import { VoltarParaAtivos } from '@/components/ativos/voltar-para-ativos'
import { LembrarAtivoRecente } from '@/components/ativos/lembrar-ativo-recente'
import { CopiarPatrimonio } from '@/components/ativos/copiar-patrimonio'
import { AnotarDialog } from '@/components/ativos/anotar-dialog'
import { LinhaDoTempo } from '@/components/ativos/linha-do-tempo'
import { TermosDaFicha } from '@/components/ativos/termos-da-ficha'
import { PendenciasItemFicha } from '@/components/ativos/pendencias-item-ficha'
import { ItensQueForamJunto } from '@/components/ativos/itens-que-foram-junto'
import { itensQueForamJunto } from '@/lib/queries/itens'
import {
  buscarAtivoPorId,
  buscarSubstitutoDe,
  buscarVinculoAtivo,
  listarAnotacoesDoAtivo,
} from '@/lib/queries/ativos'
import { listarMovimentacoesDoAtivo } from '@/lib/queries/movimentacoes'
import { listarMotivos } from '@/lib/queries/motivos'
import { listarTiposItem, type TipoItem } from '@/lib/queries/tipos-item'
import { mapaRotulosTipo } from '@/lib/itens/rotulo-tipo'
import { listarTermosDoAtivo } from '@/lib/queries/termos'
import { listarPendenciasItemDoAtivo } from '@/lib/queries/pendencias-item'
import type { TermoTipo } from '@/lib/termos/tipos'
import { rotuloCategoria, rotuloTermo } from '@/lib/dominio'
import { formatDate, ouTraco } from '@/lib/format'
import {
  CabecalhoDaPagina,
  Pagina,
  SecaoDaPagina,
} from '@/components/layout/pagina'
import {
  getOperador,
  MSG_SOMENTE_LEITURA,
  msgSemEscritaNaFilial,
} from '@/lib/auth/acesso'
import { podeEscreverNoEscopo } from '@/components/layout/permissoes'
import { eAdmin } from '@/lib/auth/papeis'
import { registrarFalha } from '@/lib/observabilidade'
import { escolhidaDaSessao, formatoDaEscolhida } from '@/lib/empresa/identidade'

function Dado({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

// F60 · fato 17 — teto de execução ESCRITO, não herdado (ata da F60 em docs/DECISOES.md). Sem
// ele a rota fica com os 300 s da Vercel, e 300 s só acontece quando a conexão com o Supabase
// PENDURA (24/07/2026; o raciocínio inteiro está em relatorios/[filial]/page.tsx): 60 s troca
// cinco minutos de spinner por um erro rápido.
// O teto vale também para as Server Actions desta página (doc do Next: o `maxDuration` da
// página muda o de todas as actions usadas nela). Cada statement delas já para nos 8 s de
// `statement_timeout` do banco (fato 18), então o que decide é o LAÇO, e aqui não há laço
// que cresça com o acervo:
// `gerarTermo` monta UM `.docx` por chamada (render, upload, URL assinada), e as demais
// (estorno, anotação, cadastro, assinatura, pendência de item) são uma RPC ou uma escrita.
export const maxDuration = 60

// FLX-03 — título da aba com o patrimônio (WCAG 2.4.2). Consulta PRÓPRIA, e não
// `buscarAtivoPorId` (que a página já chama, embaixo): aquela traz a ficha
// inteira com o embed de filial só para preencher um `<title>`. `data` vem
// `null` tanto para "não achou" quanto para erro de leitura — os dois caem no
// mesmo fallback, sem lançar (generateMetadata não pode derrubar a página).
//
// F70 (§3, decisão 8) — a METADATA SEGUE A REGRA DA ROTA: lê com a MESMA igualdade de empresa (a escolhida) e o MESMO
// `ehUuid` da consulta de detalhe. Ativo de outra empresa ou id inválido dá o título GENÉRICO — o patrimônio de um registro
// de outra empresa nunca vai para o `<title>`. Sem empresa na sessão (o layout já redireciona) o título também é o genérico.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!ehUuid(id)) return { title: 'Ativo' }
  try {
    const empresa = await empresaDaSessao()
    const supabase = await createClient()
    const { data } = await daEmpresa(
      supabase.from('ativos').select('patrimonio').eq('id', id),
      empresa,
    ).maybeSingle()
    if (!data) return { title: 'Ativo' }
    return { title: data.patrimonio ?? 'Ativo sem patrimônio' }
  } catch {
    return { title: 'Ativo' }
  }
}

export default async function AtivoFichaPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // F70 (§3): a ficha é lida com a igualdade da empresa ESCOLHIDA. Vazio → de que empresa é o registro? Outra alcançável: SÓ
  // o aviso (nenhum campo da ficha); inexistente, id inválido ou inalcançável: 404.
  const empresa = await empresaDaSessao()
  const ativo = await buscarAtivoPorId(id, empresa)
  if (!ativo) {
    const d = await conferirRegistrosForaDaEscolhida({ tabela: 'ativos', ausentes: [id], inexistente: 'nao-encontrado' })
    if (d.tipo !== 'aviso') notFound()
    return (
      <Pagina>
        <RegistroDeOutraEmpresa empresas={d.empresas} rota={`/ativos/${encodeURIComponent(id)}`} />
      </Pagina>
    )
  }

  // F33 — UMA rodada de leitura, não três. Estas nove leituras dependem só de `id`
  // e de `ativo` (já resolvido acima): nenhuma delas usa o resultado de outra.
  // Antes eram três esperas em sequência (seis, depois duas, depois uma solta), e
  // cada espera custa uma ida ao banco de ponta a ponta. Os três últimos itens
  // guardam o vínculo de sucessão e são exatamente os mesmos de antes — inclusive
  // os ramos que não leem nada quando não há ativo antigo.
  const [
    movimentacoes,
    anotacoes,
    motivosLista,
    termos,
    pendenciasItem,
    operador,
    // F14/MN4 — vínculo de sucessão (devolução ao fornecedor). `ativoAntigo` = o
    // que ESTE substitui (quando é um substituto); `substitutoDeste` = quem
    // substituiu ESTE. `timelineAntigo` é a linha do tempo do ativo antigo,
    // renderizada SOMENTE-LEITURA na ficha do substituto (histórico por VÍNCULO,
    // sem copiar movimentações).
    substitutoDeste,
    ativoAntigo,
    timelineAntigo,
    // F38 — "o que foi junto com este notebook", pelo JOIN de movimentacao_id.
    itensJunto,
    // F39 — o vocabulário dos itens faltantes (linha do tempo e bloco de
    // pendências). TODOS os tipos, inclusive desativados: os dois exibem PASSADO.
    tiposItem,
  ] = await Promise.all([
    listarMovimentacoesDoAtivo(id),
    listarAnotacoesDoAtivo(id),
    listarMotivos(empresa),
    listarTermosDoAtivo(id),
    listarPendenciasItemDoAtivo(id),
    getOperador(),
    buscarSubstitutoDe(ativo.id),
    ativo.substitui_ativo_id
      ? buscarVinculoAtivo(ativo.substitui_ativo_id)
      : Promise.resolve(null),
    ativo.substitui_ativo_id
      ? listarMovimentacoesDoAtivo(ativo.substitui_ativo_id)
      : Promise.resolve([]),
    itensQueForamJunto(id),
    listarTiposItem(empresa).catch((err): TipoItem[] => {
      // Degrada, nunca derruba: o mapa serve só ao RÓTULO, e sem ele
      // `rotuloTipoItem` cai no slug cru — o fallback desenhado. Derrubar ativos/[id]
      // inteira por causa de um vocabulário de exibição seria trocar o essencial
      // pelo acessório.
      registrarFalha({ escopo: 'ativos.ficha-tipos-item', erro: err })
      return []
    }),
  ])
  const motivos = Object.fromEntries(motivosLista.map((m) => [m.codigo, m.rotulo]))
  const rotulosTipo = mapaRotulosTipo(tiposItem)

  // F21 — esta ficha é de UM ativo, que mora em UMA filial: dá para responder
  // exatamente se quem abriu pode agir sobre ele. Toda a escrita da tela
  // (movimentar, devolver ao fornecedor, anotar, editar, corrigir patrimônio,
  // definir service tag, gerar/editar termo, confirmar assinatura, estornar,
  // resolver pendência de item) é da filial DESTE ativo, então uma decisão só
  // governa a página inteira. Quando fecha, a ficha diz POR QUÊ — com a mesma
  // frase que a action devolveria, para não haver duas versões da regra.
  const podeEscreverNesta = podeEscreverNoEscopo(operador, ativo.filial_id)
  const motivoSemEscrita = podeEscreverNesta
    ? null
    : operador?.papel === 'consulta'
      ? MSG_SOMENTE_LEITURA
      : msgSemEscritaNaFilial(ativo.filial_nome)

  // Movimentações elegíveis a termo (mais recentes; a linha do tempo vem desc):
  // responsabilidade (saída/empréstimo) e devolução — para geração retroativa.
  const respMov = movimentacoes.find(
    (m) => m.tipo === 'saida' || m.tipo === 'emprestimo',
  )
  const devolMov = movimentacoes.find((m) => m.tipo === 'devolucao')
  const devolTipo: TermoTipo | null = devolMov
    ? devolMov.motivo === 'desligamento'
      ? 'devolucao_desligamento'
      : 'devolucao_equipamento'
    : null

  const specs = [ativo.memoria, ativo.armazenamento, ativo.processador]
    .filter(Boolean)
    .join(' · ')
  // ATV-07b — pivô: marca+modelo vira busca por texto em /ativos. Calculado uma
  // vez (mesmo padrão de `specs`) porque alimenta tanto o texto exibido quanto o
  // valor codificado na URL.
  const marcaModelo = [ativo.marca, ativo.modelo].filter(Boolean).join(' ')

  // F70B — a régua do patrimônio e o termo da empresa escolhida descem por prop aos Client Components.
  const formato = await formatoDaEscolhida()
  const emiteTermo = (await escolhidaDaSessao()).emiteTermo

  return (
    <Pagina>
      {/* F29/UXG-10b — grava na SESSÃO deste navegador que este ativo foi aberto, e é
          o que alimenta o grupo "Recentes" da paleta (Ctrl+K). Zero servidor. Sem
          patrimônio, guarda o rótulo que a própria ficha mostra no lugar dele. */}
      <LembrarAtivoRecente
        id={ativo.id}
        patrimonio={ativo.patrimonio ?? 'sem patrimônio'}
        descricao={marcaModelo || rotuloCategoria(ativo.categoria)}
      />
      <VoltarParaAtivos />

      {/* Cabecalho — F40: o `<h1>` sai do `CabecalhoDaPagina`, e o `tabular-nums`
          do patrimônio sobrevive porque a prop `titulo` aceita `ReactNode`. O
          botão de copiar e o crachá de status vão em `aoLado`, que é a porta para
          o que fica NA LINHA do título sem ser o "?". */}
      <CabecalhoDaPagina
        ajuda="ficha-do-ativo"
        ajudaRotulo="Ajuda sobre a ficha do ativo"
        titulo={
          <span className="tabular-nums">
            {ativo.patrimonio ?? (
              <span className="text-muted-foreground italic">Sem patrimônio</span>
            )}
          </span>
        }
        aoLado={
          <>
            {ativo.patrimonio && <CopiarPatrimonio valor={ativo.patrimonio} />}
            <StatusBadge status={ativo.status} />
          </>
        }
        descricao={
          <span className="flex flex-wrap items-center gap-x-1">
            {rotuloCategoria(ativo.categoria)}
            {ativo.service_tag && (
              <>
                <span>·</span>
                <span className="tabular-nums">
                  Service Tag {ativo.service_tag}
                </span>
                <CopiarPatrimonio
                  valor={ativo.service_tag}
                  rotulo="Service tag"
                />
              </>
            )}
            {/* ATV-07c — quem está com o ativo, direto no cabeçalho. Só aparece
                com detentor; o setor só entra entre parênteses quando existe
                (nem toda movimentação de saída grava setor). */}
            {ativo.colaborador_atual && (
              <>
                <span>·</span>
                <span>
                  com {ativo.colaborador_atual}
                  {ativo.setor_atual && ` (${ativo.setor_atual})`}
                </span>
              </>
            )}
          </span>
        }
        acoes={
          podeEscreverNesta ? (
            <>
              <Button asChild size="sm" className="h-10 gap-2 sm:h-8">
                <Link href={`/movimentacoes/nova?ativo=${ativo.id}`}>
                  <Plus className="size-4" />
                  Nova movimentação
                </Link>
              </Button>
              {/* F14/MN3 — atalho para o fluxo dedicado (só em manutenção) */}
              {ativo.status === 'em_manutencao' && (
                <Button asChild size="sm" variant="outline" className="h-10 gap-2 sm:h-8">
                  <Link href={`/movimentacoes/devolucao-fornecedor?ativo=${ativo.id}`}>
                    <PackageX className="size-4" />
                    Devolver ao fornecedor
                  </Link>
                </Button>
              )}
              {/* A6 (F10) — comprar outra unidade do mesmo modelo sem redigitar os
                  dados cadastrais. Patrimônio e service tag NUNCA vão junto. */}
              <Button asChild size="sm" variant="outline" className="h-10 gap-2 sm:h-8">
                <Link href={`/ativos/novo?duplicar=${ativo.id}`}>
                  <Copy className="size-4" />
                  Comprar outro igual
                </Link>
              </Button>
              <AnotarDialog ativoId={ativo.id} />
              <EditarAtivoDialog ativo={ativo} formato={formato} />
              {/* F19 — as ações de EXCEÇÃO (corrigir/definir patrimônio, definir service
                  tag) saem da barra para o menu "⋯": eram 6 controles lado a lado
                  disputando atenção com o CTA "Nova movimentação". */}
              <AcoesExcecaoFicha
                ativoId={ativo.id}
                patrimonio={ativo.patrimonio}
                serviceTag={ativo.service_tag}
                formato={formato}
              />
            </>
          ) : (
            // F40 — a caixa "você só lê nesta filial" era um `rounded-lg border`
            // desenhado à mão, com `p-2.5` (passo fora da escala). A moldura passa a
            // ser o `Card`, a única do produto; `ring-0 border` mantém o traço no
            // MESMO tom de hoje (o anel do Card é `foreground/10`, a borda é
            // `border-border` — parecidos, não iguais), e `p-3` põe o respiro na
            // escala. Nenhuma cor muda; o que muda é o raio, de 8px para 12px.
            <Card className="flex max-w-sm flex-row items-start gap-2 border bg-muted/40 p-3 text-xs text-muted-foreground ring-0">
              <Eye className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{motivoSemEscrita}</span>
            </Card>
          )
        }
      />

      {/* F14/MN4 — vínculo de sucessão (nos dois sentidos) */}
      {(ativoAntigo || substitutoDeste) && (
        // F40 — era `rounded-lg border bg-muted/30` à mão, com `gap-x-5` (passo
        // fora da escala, agora `gap-x-6`). A moldura vem do `Card`, com
        // `ring-0 border` para o traço continuar exatamente o de hoje.
        <Card className="flex flex-row flex-wrap items-center gap-x-6 gap-y-1.5 border bg-muted/30 p-3 text-sm ring-0">
          {ativoAntigo && (
            <span className="inline-flex items-center gap-1.5">
              <PackageX className="size-4 text-muted-foreground" />
              Substitui{' '}
              <Link
                href={`/ativos/${ativoAntigo.id}`}
                className="font-medium tabular-nums underline-offset-2 hover:underline"
              >
                {ativoAntigo.patrimonio ?? 'sem patrimônio'}
              </Link>{' '}
              <span className="text-muted-foreground">(devolvido ao fornecedor)</span>
            </span>
          )}
          {substitutoDeste && (
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">Substituído por</span>{' '}
              <Link
                href={`/ativos/${substitutoDeste.id}`}
                className="font-medium tabular-nums underline-offset-2 hover:underline"
              >
                {substitutoDeste.patrimonio ?? 'sem patrimônio'}
              </Link>
            </span>
          )}
        </Card>
      )}

      {/* Pendencia em destaque.
          F40 — a moldura à mão virou `Card`. A TINTA ÂMBAR NÃO MUDA: continua
          `amber-300/amber-50/amber-900` (8,77:1) no claro e o par `dark:` no
          escuro. O `<Aviso intencao="atencao">` existe e pinta com o token
          `--warning` (4,92:1) — trocar aqui seria REPINTAR uma tela, e esta ordem
          proíbe. A migração do âmbar para o token é decisão própria, registrada em
          `docs/DIVIDA-TECNICA.md`. */}
      {ativo.pendencia && (
        <Card className="flex flex-row items-start gap-2 border border-callout-atencao-borda bg-callout-atencao p-3 text-sm text-callout-atencao-texto ring-0">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-medium">Pendência:</span> {ativo.pendencia}
          </span>
        </Card>
      )}

      {/* F44 — era AQUI que os dois blocos de item eram renderizados; eles
          desceram para o fim da página. O porquê está no bloco que os recebeu,
          logo depois da linha do tempo. */}

      {/* Grid de dados */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do ativo</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
            <Dado label="Categoria">{rotuloCategoria(ativo.categoria)}</Dado>
            <Dado label="Marca / Modelo">
              {/* ATV-07b — pivô: leva à lista de ativos filtrada por esta
                  marca+modelo. `filial=todas` é a sentinela obrigatória: sem
                  ela, o filtro cairia no recorte padrão do cargo (F25) e o
                  operador veria só as filiais dele. É uma BUSCA por texto
                  (`ilike`), não um filtro exato — por isso o `title` promete
                  só isso. */}
              {marcaModelo ? (
                <Link
                  href={`/ativos?q=${encodeURIComponent(marcaModelo)}&filial=todas`}
                  className="underline-offset-2 hover:underline"
                  title="Buscar outros ativos desta marca e modelo"
                >
                  {marcaModelo}
                </Link>
              ) : (
                ouTraco(marcaModelo)
              )}
            </Dado>
            <Dado label="Specs">{ouTraco(specs)}</Dado>
            <Dado label="Hostname">{ouTraco(ativo.hostname)}</Dado>
            {/* F25 — só o CELULAR (a categoria é imutável na vida do ativo). Fora
                de "Specs", que é a linha de hardware. */}
            {ativo.categoria === 'celular' && (
              <>
                <Dado label="Nº do telefone">{ouTraco(ativo.telefone)}</Dado>
                <Dado label="IMEI">{ouTraco(ativo.imei)}</Dado>
                <Dado label="Pulsus">{ouTraco(ativo.pulsus)}</Dado>
              </>
            )}
            <Dado label="Fornecedor">{ouTraco(ativo.fornecedor)}</Dado>
            <Dado label="Filial">{ativo.filial_nome}</Dado>
            <Dado label="Colaborador">
              {/* ATV-07b — mesmo pivô, agora por nome do colaborador. */}
              {ativo.colaborador_atual ? (
                <Link
                  href={`/ativos?q=${encodeURIComponent(ativo.colaborador_atual)}&filial=todas`}
                  className="underline-offset-2 hover:underline"
                  title="Buscar outros ativos deste colaborador"
                >
                  {ativo.colaborador_atual}
                </Link>
              ) : (
                ouTraco(ativo.colaborador_atual)
              )}
            </Dado>
            <Dado label="Setor">{ouTraco(ativo.setor_atual)}</Dado>
            <Dado label="Termo">
              {rotuloTermo(ativo.termo_assinado)}
              {ativo.termo_data && (
                <span className="text-muted-foreground">
                  {' '}
                  ({formatDate(ativo.termo_data)})
                </span>
              )}
            </Dado>
            <Dado label="Patrimônio original">
              {ouTraco(ativo.patrimonio_original)}
            </Dado>
            <Dado label="Origem">{ouTraco(ativo.origem)}</Dado>
          </dl>
          {ativo.observacoes && (
            <div className="mt-4 border-t pt-4">
              <p className="text-xs text-muted-foreground">Observações</p>
              <p className="mt-1 text-sm whitespace-pre-wrap">
                {ativo.observacoes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Termos gerados + geração retroativa (F5A) + confirmar assinatura (B6) */}
      <TermosDaFicha
        ativoId={ativo.id}
        patrimonio={ativo.patrimonio}
        categoria={ativo.categoria}
        termoAssinado={ativo.termo_assinado}
        termoData={ativo.termo_data}
        termos={termos}
        respMovId={respMov?.id ?? null}
        devolMovId={devolMov?.id ?? null}
        devolTipo={devolTipo}
        podeEscrever={podeEscreverNesta}
        emiteTermo={emiteTermo}
      />

      {/* Linha do tempo — F40: o `<h2>` de 18px escrito à mão virou o degrau de
          TÍTULO DE SEÇÃO da hierarquia (16px, `font-medium`), o mesmo que o
          `CardTitle` do kit já usa. São quatro degraus no produto: 24 / 16 / 14 / 12. */}
      <SecaoDaPagina titulo="Linha do tempo">
        {/* `somenteLeitura` já existia para o histórico do ativo substituído
            (F14/MN4); a F21 passa a usá-lo também quando o CARGO não escreve
            nesta filial — Estornar e Duplicar levam a escrita. */}
        <LinhaDoTempo
          movimentacoes={movimentacoes}
          anotacoes={anotacoes}
          motivos={motivos}
          rotulosTipo={rotulosTipo}
          somenteLeitura={!podeEscreverNesta}
        />
      </SecaoDaPagina>

      {/* F14/MN4 — histórico do ativo SUBSTITUÍDO (por vínculo, sem copiar movs) */}
      {ativo.substitui_ativo_id && ativoAntigo && (
        <SecaoDaPagina
          titulo={
            <>
              Histórico do ativo substituído —{' '}
              <span className="tabular-nums">
                {ativoAntigo.patrimonio ?? 'sem patrimônio'}
              </span>
            </>
          }
          descricao={
            <>
              As movimentações abaixo pertencem ao ativo devolvido ao fornecedor (
              <Link
                href={`/ativos/${ativoAntigo.id}`}
                className="underline-offset-2 hover:underline"
              >
                ver ficha
              </Link>
              ) — mostradas aqui só para consulta.
            </>
          }
        >
          <LinhaDoTempo
            movimentacoes={timelineAntigo}
            motivos={motivos}
            rotulosTipo={rotulosTipo}
            somenteLeitura
          />
        </SecaoDaPagina>
      )}

      {/* ============================================================
          OS BLOCOS DE ITEM — o secundário, depois do principal (F44)
          ============================================================
          O EQUIPAMENTO VEM PRIMEIRO: dados, termos, linha do tempo. Só depois o
          que saiu JUNTO com ele. Os dois abrem recolhidos, com a contagem no
          título, e cada um sabe se some quando não há nada (`return null`).

          ⚠ A ORDEM ENTRE OS DOIS É DELIBERADA: pendência ABERTA é alarme e vem
          por último de propósito — é o bloco mais próximo do fim da rolagem, e o
          único dos dois que abre SOZINHO quando tem o que avisar (ver o cabeçalho
          de `pendencias-item-ficha.tsx`). Pôr o informativo antes do alarme faria
          o alarme ficar atrás de uma lista que ninguém precisa ler.

          F38 — "o que foi junto" sai do JOIN por `movimentacao_id`.
          F18 — as pendências de item têm ciclo próprio; não grudam no campo livre.
          F28/PND-05 — reabrir uma RESOLVIDA é do nível administrador (admin ou
          dev), não de quem apenas escreve nesta filial: desfazer um desfecho é
          correção de registro, não operação do dia. A action recusa de novo no
          servidor (`exigirAdmin` + `exigirEscritaEm`). */}
      <ItensQueForamJunto itens={itensJunto} />

      <PendenciasItemFicha
        patrimonio={ativo.patrimonio}
        pendencias={pendenciasItem}
        rotulosTipo={rotulosTipo}
        podeResolver={podeEscreverNesta}
        podeReabrir={eAdmin(operador?.papel)}
      />
    </Pagina>
  )
}
