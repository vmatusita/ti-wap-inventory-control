'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Download, FileText, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EstadoVazio } from '@/components/layout/estado-vazio'
import { GerarTermoDialog } from '@/components/movimentacoes/gerar-termo-dialog'
import {
  ConfirmarAssinaturaDialog,
  DesfazerAssinaturaDialog,
} from '@/components/ativos/confirmar-assinatura-dialog'
import { urlTermo } from '@/lib/actions/termos'
import {
  TERMO_ROTULO,
  categoriaTemTermo,
  familiaDoTipo,
  type TermoTipo,
} from '@/lib/termos/tipos'
import { formatDate, formatDateTime } from '@/lib/format'
import {
  rotuloCategoria,
  rotuloTermo,
  type CategoriaAtivo,
  type TermoStatus,
} from '@/lib/dominio'
import type { TermoGerado } from '@/lib/queries/termos'
import { baixarDeUrl } from '@/lib/download'
import { MSG_TERMO_INDISPONIVEL } from '@/lib/termos/disponibilidade'

// Seção "Termos" da ficha (F5A §5): histórico dos termos gerados (download +
// editar) e geração retroativa a partir das movimentações elegíveis do ativo.
//
// F21 — `podeEscrever` (cargo × filial do ativo, resolvido na ficha) governa
// GERAR, EDITAR (que regera o termo) e a assinatura (confirmar/desfazer). O que
// NÃO depende dele: a lista dos termos e o botão "Baixar" — baixar é leitura
// (signed URL), e o cargo Consulta existe justamente para conferir documento.
export function TermosDaFicha({
  ativoId,
  patrimonio,
  categoria,
  termoAssinado,
  termoData,
  termos,
  respMovId,
  devolMovId,
  devolTipo,
  podeEscrever,
  emiteTermo,
}: {
  ativoId: string
  // null = ativo sem patrimônio físico (F7E) — o rótulo do termo mostra "sem patrimônio".
  patrimonio: string | null
  categoria: CategoriaAtivo
  termoAssinado: TermoStatus | null
  termoData: string | null
  termos: TermoGerado[]
  respMovId: string | null
  devolMovId: string | null
  devolTipo: TermoTipo | null
  podeEscrever: boolean
  // F70B — a empresa escolhida tem modelo de termo? Falso: sem gerar/editar, a frase no lugar; baixar segue.
  emiteTermo: boolean
}) {
  const router = useRouter()
  const [baixando, setBaixando] = useState<string | null>(null)
  const refresh = () => router.refresh()
  // Rótulo do termo quando o ativo não tem plaqueta (F7E).
  const rotuloPatrimonio = patrimonio ?? 'sem patrimônio'

  // Já existe termo cobrindo ESTA movimentação? Se sim, esconde o botão de GERAR
  // (a regeração é pelo "Editar" da lista, que reabre o termo real — inclusive o
  // lote consolidado da devolução, evitando um segundo termo parcial). A checagem é
  // por movimentação (não por família) para ainda permitir gerar o termo de uma
  // NOVA saída/devolução do mesmo ativo, que é outra movimentação.
  const temTermoResp = !!respMovId && termos.some((t) => t.movimentacao_ids.includes(respMovId))
  const temTermoDevol = !!devolMovId && termos.some((t) => t.movimentacao_ids.includes(devolMovId))

  async function baixar(id: string) {
    setBaixando(id)
    try {
      const res = await urlTermo({ id })
      if (!res.ok || !res.url) {
        toast.error(res.erro ?? 'Falha ao baixar o termo.')
        return
      }
      // A signed URL vive 600s; expirada/erro devolve 4xx com corpo de erro — o
      // `baixarDeUrl` checa o status antes do .blob() (senão salvaria esse corpo
      // como um .docx corrompido) e lança para o catch abaixo.
      await baixarDeUrl(res.url, res.nomeArquivo ?? 'termo.docx')
    } catch {
      toast.error('Falha ao baixar o termo.')
    } finally {
      setBaixando(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Termos</CardTitle>
        <div className="flex flex-wrap gap-2">
          {!emiteTermo && (
            <p className="text-xs text-muted-foreground">{MSG_TERMO_INDISPONIVEL}</p>
          )}
          {emiteTermo && podeEscrever && respMovId && categoriaTemTermo(categoria) && !temTermoResp && (
            <GerarTermoDialog
              familia="responsabilidade"
              categoria={categoria}
              movimentacaoIds={[respMovId]}
              rotulo={`${rotuloPatrimonio} · ${rotuloCategoria(categoria)}`}
              onGerado={refresh}
              trigger={
                <Button variant="outline" size="sm" className="gap-2">
                  <FileText className="size-4" />
                  Responsabilidade
                </Button>
              }
            />
          )}
          {emiteTermo && podeEscrever && devolMovId && devolTipo && !temTermoDevol && (
            <GerarTermoDialog
              familia="devolucao"
              tipoDevolucao={devolTipo}
              movimentacaoIds={[devolMovId]}
              rotulo={rotuloPatrimonio}
              onGerado={refresh}
              trigger={
                <Button variant="outline" size="sm" className="gap-2">
                  <FileText className="size-4" />
                  Devolução
                </Button>
              }
            />
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Assinatura do termo de responsabilidade (B6): confirmar / desfazer.
            Só 'sim' encerra a pendência. */}
        {/* F40 — moldura à mão virou `Card`, com `ring-0 border` para o traço
            continuar o mesmo. Nenhuma cor muda. */}
        <Card className="flex flex-row flex-wrap items-center justify-between gap-3 border bg-muted/30 p-3 ring-0">
          {termoAssinado === 'sim' ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                <span className="font-medium">Termo assinado</span>
                {termoData && (
                  <span className="text-muted-foreground tabular-nums">
                    em {formatDate(termoData)}
                  </span>
                )}
              </div>
              {podeEscrever && <DesfazerAssinaturaDialog ativoId={ativoId} />}
            </>
          ) : (
            <>
              <div className="text-sm">
                <span className="text-muted-foreground">Assinatura do termo: </span>
                <span className="font-medium">{rotuloTermo(termoAssinado)}</span>
              </div>
              {podeEscrever && <ConfirmarAssinaturaDialog ativoId={ativoId} />}
            </>
          )}
        </Card>

        {/* F40 — era um `<p>` solto, um dos 8 vazios do produto sem moldura
            nenhuma. `EstadoVazio` na variante `inline` é a mesma linha compacta,
            agora com o ícone e a anatomia que as outras telas usam. O texto é o
            mesmo. */}
        {termos.length === 0 ? (
          <EstadoVazio
            variante="inline"
            icone={FileText}
            titulo="Nenhum termo gerado para este ativo ainda."
          />
        ) : (
          <ul className="divide-y">
            {termos.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{TERMO_ROTULO[t.tipo]}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.colaborador ? `${t.colaborador} · ` : ''}
                    {t.gerado_por_nome ?? '—'} · {formatDateTime(t.atualizado_em)}
                  </p>
                </div>
                <div className="flex gap-1">
                  {emiteTermo && podeEscrever && (
                    <GerarTermoDialog
                      familia={familiaDoTipo(t.tipo)}
                      categoria={categoria}
                      tipoInicial={t.tipo}
                      movimentacaoIds={t.movimentacao_ids}
                      rotulo={rotuloPatrimonio}
                      onGerado={refresh}
                      trigger={
                        <Button variant="ghost" size="sm" className="h-10 gap-1.5 sm:h-8">
                          <Pencil className="size-3.5" />
                          Editar
                        </Button>
                      }
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-10 gap-1.5 sm:h-8"
                    onClick={() => baixar(t.id)}
                    disabled={baixando === t.id}
                  >
                    <Download className="size-3.5" />
                    {baixando === t.id ? '…' : 'Baixar'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
