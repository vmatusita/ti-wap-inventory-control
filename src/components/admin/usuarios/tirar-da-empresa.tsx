'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { tirarDaEmpresa } from '@/lib/actions/admin'

// "Tirar da empresa" (F70C, 09/12/2026 — PLAN-F70C D11), ao lado de Desativar/Reativar na linha da lista de usuários.
// O vínculo fica ENCERRADO (a linha some da lista; o nome continua no "Quem fez"), os vínculos de filial saem, e o login
// segue a regra do desativar. A recusa de verdade é do banco (`tirar_da_empresa`, 0245): o próprio acesso, a conta do
// suporte do sistema, o último administrador ativo. Quem monta este botão já tirou a própria linha e a linha bloqueada.
export function TirarDaEmpresa({
  usuarioId,
  empresaId,
  nome,
}: {
  usuarioId: string
  /** F70 (decisão 5) — a empresa com que a tela foi desenhada; a action a confere com a da sessão. */
  empresaId: string
  nome: string
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [pending, start] = useTransition()
  const cancelarRef = useRef<HTMLButtonElement>(null)

  function tirar() {
    if (pending) return
    start(async () => {
      try {
        const res = await tirarDaEmpresa({ usuarioId, empresaDoRender: empresaId })
        if (!res.ok) {
          toast.error(res.erro, { duration: 10000 })
          return
        }
        if (res.aviso) toast.warning(res.aviso, { duration: 12000 })
        else toast.success('Pessoa tirada da empresa.')
        setAberto(false)
        router.refresh()
      } catch {
        toast.error(
          'Não foi possível tirar da empresa — o acesso continua como estava. Verifique sua conexão e tente de novo.',
        )
      }
    })
  }

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="min-h-10 sm:min-h-0">
          Tirar da empresa
        </Button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-md"
        // Foco inicial no Cancelar: a ação destrutiva nunca fica sob o Enter.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelarRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Tirar {nome} da empresa?</DialogTitle>
          <DialogDescription>
            Ela sai da lista de usuários e perde o acesso a esta empresa. O nome dela continua no histórico. Se ela não
            tiver acesso ativo em outra empresa, o login fica bloqueado. Para trazê-la de volta, use &quot;Convidar
            usuário&quot;.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button ref={cancelarRef} type="button" variant="ghost" onClick={() => setAberto(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={tirar} disabled={pending}>
            {pending ? 'Tirando…' : 'Tirar da empresa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
