'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useDialogoSemeado } from '@/components/dialogos/use-dialogo-semeado'
import { atualizarItem, criarItem, excluirItem } from '@/lib/actions/itens'
import { GRUPO_ITEM_META, GRUPO_ITEM_ORDEM, type GrupoItem } from '@/lib/dominio'

type ItemEdit = {
  id: number
  nome: string
  grupo: GrupoItem
  ordem: number
  ativo: boolean
  // Ponto de reposição (F12 · I5): chega de `ItemAdmin` e volta pela action.
  estoque_minimo: number
  lancamentos: number
}

// Criar/editar item do catálogo (F3B / OS 3.4 — padrão de admin/motivos). Item
// com lançamentos nunca é excluído (só desativado) — o histórico referencia.
export function ItemDialog({ item, empresaId }: { item?: ItemEdit; /** F70 (decisão 5) — a empresa com que o Server Component desenhou o formulário: viaja com a gravação (`empresaDoRender`) e a action a compara com a da sessão — a troca de empresa em outra aba recusa em vez de gravar na empresa errada. */ empresaId: string }) {
  const router = useRouter()
  const edicao = !!item
  // ADM-01 (F27) — passo de confirmação DENTRO do mesmo Dialog: "Excluir" mora no
  // rodapé do formulário (não é um trigger isolado como em `senha-acoes.tsx`, e o
  // projeto não tem `alert-dialog`), então a confirmação troca o CONTEÚDO do Dialog
  // já aberto em vez de abrir um segundo. `mudarAberto` garante que fechar por
  // qualquer caminho (Cancelar, Esc, clique fora, sucesso) sempre volta ao
  // formulário da próxima vez que o Dialog abrir.
  const [confirmando, setConfirmando] = useState(false)
  const [nome, setNome] = useState(item?.nome ?? '')
  const [grupo, setGrupo] = useState<GrupoItem>(item?.grupo ?? 'acessorio')
  const [ordem, setOrdem] = useState(String(item?.ordem ?? 0))
  const [estoqueMinimo, setEstoqueMinimo] = useState(String(item?.estoque_minimo ?? 0))
  const [ativo, setAtivo] = useState(item?.ativo ?? true)
  const [enviando, start] = useTransition()

  const podeExcluir = edicao && item.lancamentos === 0
  const valido = nome.trim().length >= 2

  // F61 — o formulário semeia NA ABERTURA, a partir do que a tabela mostra naquele
  // instante (`useDialogoSemeado`): reabrir depois de salvar mostra o valor novo, e
  // "Novo item" abre vazio em vez de herdar o cadastro anterior. Fechar continua
  // voltando ao formulário (ADM-01).
  const semeado = useDialogoSemeado(() => {
    setNome(item?.nome ?? '')
    setGrupo(item?.grupo ?? 'acessorio')
    setOrdem(String(item?.ordem ?? 0))
    setEstoqueMinimo(String(item?.estoque_minimo ?? 0))
    setAtivo(item?.ativo ?? true)
  })
  const aberto = semeado.aberto

  function mudarAberto(o: boolean) {
    semeado.mudarAberto(o)
    if (!o) setConfirmando(false)
  }

  function salvar() {
    if (!valido) return
    const ordemNum = Number(ordem) || 0
    // Mesma conversão do `ordem`: campo apagado ou lixo digitado vira 0 (= sem
    // alerta), nunca `NaN`. Negativo e acima de 9999 morrem no Zod da action.
    const minimoNum = Number(estoqueMinimo) || 0
    start(async () => {
      // F19 — sem o catch, o throw de rede some dentro do startTransition
      // (apaga a tela no error boundary) e o operador fica sem feedback.
      try {
        const res = edicao
          ? await atualizarItem({
              id: item.id,
              nome: nome.trim(),
              grupo,
              ordem: ordemNum,
              ativo,
              estoque_minimo: minimoNum,
              empresaDoRender: empresaId,
            })
          : await criarItem({
              nome: nome.trim(),
              grupo,
              ordem: ordemNum,
              estoque_minimo: minimoNum,
              empresaDoRender: empresaId,
            })
        if (!res.ok) {
          toast.error(res.erro)
          return
        }
        toast.success(edicao ? 'Item atualizado.' : 'Item criado.')
        mudarAberto(false)
        router.refresh()
      } catch {
        toast.error(
          'Não foi possível salvar o item. Verifique sua conexão e tente de novo.',
        )
      }
    })
  }

  function remover() {
    if (!edicao) return
    start(async () => {
      // F19 — sem o catch, o throw de rede some dentro do startTransition e o
      // operador fica sem saber se o item foi ou não excluído. A mensagem diz
      // explicitamente que nada foi excluído para ninguém "conferir" na dúvida.
      try {
        const res = await excluirItem({ id: item.id, empresaDoRender: empresaId })
        if (!res.ok) {
          toast.error(res.erro)
          return
        }
        toast.success('Item excluído.')
        mudarAberto(false)
        router.refresh()
      } catch {
        toast.error(
          'Não foi possível excluir o item — nada foi excluído. Verifique sua conexão e tente de novo.',
        )
      }
    })
  }

  return (
    <Dialog open={aberto} onOpenChange={mudarAberto}>
      <DialogTrigger asChild>
        {edicao ? (
          <Button variant="outline" size="sm" className="min-h-10 gap-1.5 sm:min-h-0">
            <Pencil className="size-3.5" />
            Editar
          </Button>
        ) : (
          <Button className="gap-2">
            <Plus className="size-4" />
            Novo item
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        {confirmando && item ? (
          // ADM-01 (F27) — confirmação no padrão da casa (`senha-acoes.tsx`): foco
          // inicial no Cancelar (nunca a ação destrutiva sob o Enter) e frase
          // nomeando o item. Antes, "Excluir" chamava `remover()` direto no clique.
          <>
            <DialogHeader>
              <DialogTitle>Excluir o item {item.nome}?</DialogTitle>
              <DialogDescription>
                O item <span className="font-medium text-foreground">{item.nome}</span>{' '}
                deixa de existir no catálogo. Esta ação não tem volta.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                autoFocus
                onClick={() => setConfirmando(false)}
                disabled={enviando}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={remover}
                disabled={enviando}
              >
                {enviando ? 'Excluindo…' : 'Excluir'}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{edicao ? 'Editar item' : 'Novo item'}</DialogTitle>
              <DialogDescription>
                Catálogo de acessórios, periféricos e componentes controlados por quantidade.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="item-nome">Nome</Label>
                <Input
                  id="item-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="ex.: Mouse USB, Memória notebook DDR4 8 GB"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="item-grupo">Grupo</Label>
                  <Select value={grupo} onValueChange={(v) => setGrupo(v as GrupoItem)}>
                    <SelectTrigger id="item-grupo" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {GRUPO_ITEM_ORDEM.map((g) => (
                        <SelectItem key={g} value={g}>
                          {GRUPO_ITEM_META[g].titulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="item-ordem">Ordem</Label>
                  <Input
                    id="item-ordem"
                    type="number"
                    inputMode="numeric"
                    value={ordem}
                    onChange={(e) => setOrdem(e.target.value)}
                  />
                </div>
              </div>

              {/* Ponto de reposição (F12 · I5). Fora da grade de duas colunas porque
                  o texto de apoio precisa da linha inteira — é ele que explica que a
                  comparação é com o estoque SOMADO das filiais, e não com o da
                  filial que o operador tem na cabeça. */}
              <div className="space-y-2">
                <Label htmlFor="item-estoque-minimo">Estoque mínimo</Label>
                {/* `max`/`step` espelham o Zod (`int().min(0).max(9999)`): sem eles
                    o campo aceitava `1e5` e `2.5` sem nenhum aviso até o toast de
                    erro da action. A validação de verdade continua no servidor. */}
                <Input
                  id="item-estoque-minimo"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={9999}
                  step={1}
                  value={estoqueMinimo}
                  onChange={(e) => setEstoqueMinimo(e.target.value)}
                  aria-describedby="item-estoque-minimo-ajuda"
                />
                <p id="item-estoque-minimo-ajuda" className="text-xs text-muted-foreground">
                  0 = sem alerta de reposição. Acima de 0, o item aparece com o aviso
                  “repor” em Itens por quantidade quando o estoque somado de todas as
                  filiais ficar abaixo deste número.
                </p>
              </div>

              {edicao && (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={ativo} onCheckedChange={(c) => setAtivo(c === true)} />
                    Item ativo
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {item.lancamentos > 0
                      ? `Há ${item.lancamentos.toLocaleString('pt-BR')} lançamento(s) — o item não pode ser excluído, apenas desativado.`
                      : 'Sem lançamentos — pode ser excluído.'}
                  </p>
                </>
              )}
            </div>

            <DialogFooter className="sm:justify-between">
              {podeExcluir ? (
                <Button
                  variant="ghost"
                  className="gap-1.5 text-destructive hover:text-destructive"
                  onClick={() => setConfirmando(true)}
                  disabled={enviando}
                >
                  <Trash2 className="size-4" />
                  Excluir
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => mudarAberto(false)} disabled={enviando}>
                  Cancelar
                </Button>
                <Button onClick={salvar} disabled={enviando || !valido}>
                  {enviando ? 'Salvando…' : 'Salvar'}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
