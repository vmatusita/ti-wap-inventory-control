'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { QuadroDeTabela } from '@/components/layout/quadro-de-tabela'
import { acrescentarDominio, retirarDominio } from '@/lib/actions/admin'

// A aba "Domínios" de Administração › Usuários (F70C, 09/12/2026 — PLAN-F70C D10). A lista vem do Server Component
// (`dominiosDaEmpresa(empresa)`, a função do banco guardada ao administrador DA empresa). O administrador só VÊ; a
// plataforma (o suporte do sistema) vê também o campo "Novo domínio" e o "Retirar" em cada linha. A recusa de verdade é do
// banco (`acrescentar_dominio_da_empresa`/`retirar_dominio_da_empresa`, 0244: só a plataforma, trilha na mesma transação);
// `podeGerir` aqui é só ergonomia.
export function DominiosDaEmpresa({
  dominios,
  empresaId,
  podeGerir,
}: {
  dominios: readonly string[]
  /** F70 (decisão 5) — a empresa com que a tela foi desenhada; a action a confere com a da sessão. */
  empresaId: string
  /** O suporte do sistema (cargo de navegação dev, só da plataforma desde a F69B). */
  podeGerir: boolean
}) {
  const router = useRouter()
  const [novo, setNovo] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [aRetirar, setARetirar] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const cancelarRef = useRef<HTMLButtonElement>(null)

  function acrescentar() {
    const dominio = novo.trim()
    if (!dominio || pending) return
    start(async () => {
      try {
        const res = await acrescentarDominio({ dominio, empresaDoRender: empresaId })
        if (!res.ok) {
          const erro = res.erro ?? 'Não foi possível acrescentar o domínio.'
          setMensagem(erro)
          toast.error(erro, { duration: 10000 })
          return
        }
        setMensagem(`Domínio ${dominio} acrescentado.`)
        toast.success('Domínio acrescentado.')
        setNovo('')
        router.refresh()
      } catch {
        toast.error('Não foi possível acrescentar o domínio — nada foi mudado. Tente de novo.')
      }
    })
  }

  function retirar() {
    const dominio = aRetirar
    if (!dominio || pending) return
    start(async () => {
      try {
        const res = await retirarDominio({ dominio, empresaDoRender: empresaId })
        if (!res.ok) {
          const erro = res.erro ?? 'Não foi possível retirar o domínio.'
          setMensagem(erro)
          toast.error(erro, { duration: 10000 })
          return
        }
        setMensagem(`Domínio ${dominio} retirado.`)
        toast.success('Domínio retirado.')
        setARetirar(null)
        router.refresh()
      } catch {
        toast.error('Não foi possível retirar o domínio — a lista continua a mesma. Tente de novo.')
      }
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Esta é a lista de e-mails aceitos no convite desta empresa. Só o suporte do sistema acrescenta ou retira domínios.
      </p>

      {dominios.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Esta empresa ainda não tem domínio aceito.
        </p>
      ) : (
        <QuadroDeTabela>
        <ul className="divide-y" aria-label="Domínios de e-mail aceitos">
          {dominios.map((d) => (
            <li key={d} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
              <span className="font-mono text-sm break-all">{d}</span>
              {podeGerir && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 shrink-0 sm:min-h-8"
                  onClick={() => setARetirar(d)}
                  disabled={pending}
                >
                  Retirar
                </Button>
              )}
            </li>
          ))}
        </ul>
        </QuadroDeTabela>
      )}

      {podeGerir && (
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            acrescentar()
          }}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor="dominio-novo">Novo domínio</Label>
            <Input
              id="dominio-novo"
              placeholder="@empresa.com.br"
              value={novo}
              autoComplete="off"
              onChange={(e) => setNovo(e.target.value)}
              disabled={pending}
            />
          </div>
          <Button type="submit" className="min-h-11 sm:min-h-9" disabled={pending || novo.trim().length === 0}>
            {pending ? 'Gravando…' : 'Acrescentar'}
          </Button>
        </form>
      )}

      <p className="text-sm text-muted-foreground" aria-live="polite" role="status">
        {mensagem}
      </p>

      <Dialog open={aRetirar !== null} onOpenChange={(o) => !o && setARetirar(null)}>
        <DialogContent
          className="sm:max-w-md"
          // Foco inicial no Cancelar: a ação que muda a lista nunca fica sob o Enter.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            cancelarRef.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>Retirar {aRetirar} da lista?</DialogTitle>
            <DialogDescription>
              Quem já tem acesso continua entrando. Os próximos convites, e os links de acesso gerados por esta empresa, deixam de aceitar esse domínio.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button ref={cancelarRef} type="button" variant="ghost" onClick={() => setARetirar(null)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={retirar} disabled={pending}>
              {pending ? 'Retirando…' : 'Retirar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
