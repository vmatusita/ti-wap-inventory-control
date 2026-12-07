'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmacaoDigitada } from '@/components/layout/confirmacao-digitada'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { apagarUsuario } from '@/lib/actions/dev'

// F22 — APAGAR a conta de um usuário. É a única ação IRREVERSÍVEL desta tela e é privativa
// do cargo Desenvolvedor (a lista só monta este diálogo para um dev; a action refaz a
// checagem com `exigirDev`, e a RPC `apagar_usuario` da 0074 exige `e_dev()` por dentro).
//
// Confirmação DIGITADA, no mesmo idioma do "Substituir tudo" do import: a pessoa redigita o
// e-mail da conta. Ela é ergonomia — quem autoriza é o cargo —, mas é o que separa este
// clique do "Desativar" logo ao lado, que é reversível.
//
// O projeto não tem `alert-dialog` (não instalamos componente novo na F22), então o padrão de
// confirmação destrutiva é o mesmo do `StatusUsuarioAcoes`: Dialog comum com o foco inicial
// no Cancelar, para a ação destrutiva nunca ficar sob o Enter.
export function ApagarUsuarioDialog({
  usuarioId,
  empresaId,
  empresaNome,
  nome,
  email,
  open,
  onOpenChange,
}: {
  usuarioId: string
  /** F70 (decisão 5) — a empresa com que a tela foi DESENHADA (campo oculto do Server Component); a action a confere. */
  empresaId: string
  /** F70 — o NOME da empresa: a confirmação destrutiva diz em qual empresa a conta será apagada. */
  empresaNome: string
  nome: string
  /** E-mail da conta — é ele que a pessoa redigita para confirmar. */
  email: string | null
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const router = useRouter()
  const [confirmacao, setConfirmacao] = useState('')
  const [apagando, start] = useTransition()
  const cancelarRef = useRef<HTMLButtonElement>(null)

  // Sem e-mail conhecido (o Supabase Auth não respondeu) não há o que confirmar — a action
  // recusa às cegas de propósito, e aqui o botão nem fica disponível.
  const confere =
    email !== null && confirmacao.trim().toLowerCase() === email.trim().toLowerCase()
  // ADM-07 (F27) — dica quando o texto digitado não bate com o e-mail. A régua de
  // igualdade (trim + caixa) já era a mesma de `validarExclusaoDeUsuario` (action) —
  // só a MENSAGEM estava faltando. F61 — a dica sai de `<ConfirmacaoDigitada>`.

  function mudarAberto(o: boolean) {
    if (!o) setConfirmacao('')
    onOpenChange(o)
  }

  function apagar() {
    if (!confere || apagando) return
    start(async () => {
      try {
        const res = await apagarUsuario({ usuarioId, confirmacao: confirmacao.trim(), empresaDoRender: empresaId })
        if (!res.ok) {
          toast.error(res.erro, { duration: 10000 })
          return
        }
        // O aviso aqui é grave (perfil arquivado, mas a conta do Auth não saiu): entra como
        // alerta longo, nunca como sucesso, para ninguém fechar a tela achando que acabou.
        if (res.aviso) toast.warning(res.aviso, { duration: 12000 })
        else toast.success('Conta apagada.')
        mudarAberto(false)
        router.refresh()
      } catch {
        // A mensagem diz em que estado a conta CONTINUA, para ninguém repetir "por garantia".
        toast.error(
          'Não foi possível apagar — a conta continua existindo. Verifique sua conexão e tente de novo.',
        )
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={mudarAberto}>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-md"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelarRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Apagar a conta de {nome}?</DialogTitle>
          <DialogDescription>
            Esta ação <strong>não tem volta</strong>. Empresa: <strong>{empresaNome}</strong>.
          </DialogDescription>
        </DialogHeader>

        <ul className="list-disc space-y-2 pl-6 text-sm text-muted-foreground">
          <li>
            A conta <strong>deixa de existir</strong> e esta pessoa{' '}
            <strong>não entra mais no sistema</strong> — não há &quot;reativar&quot; depois,
            como há em Desativar.
          </li>
          <li>
            O e-mail dela fica <strong>livre</strong>: dá para convidar alguém com esse
            mesmo endereço outra vez, e será uma conta nova, do zero.
          </li>
          <li>
            O <strong>histórico dela continua no sistema, com o nome dela</strong> —
            movimentações, termos e anotações que ela registrou permanecem exatamente como
            estão, porque o registro do que aconteceu não se apaga.
          </li>
        </ul>

        {/* F61 · decisão ii — a caixa única das quatro confirmações. O Enter continua
            executando (só aqui), o campo continua desabilitado sem e-mail, e o aviso
            dessa conta sem e-mail ocupa o lugar da linha do esperado. */}
        <ConfirmacaoDigitada
          id="dev-apagar-confirmacao"
          rotulo="Para confirmar, digite o e-mail da conta"
          esperado={email ?? ''}
          aviso={
            email ? undefined : (
              /* F29/UXG-05 — a irmã desta caixa (a dica da confirmação digitada) já
                 tinha `role="alert"`; esta ficou de fora e é a que EXPLICA por que o
                 diálogo não vai concluir. */
              <p role="alert" className="text-xs text-destructive">
                Não foi possível ler o e-mail desta conta agora — sem ele não dá para
                confirmar qual conta seria apagada. Atualize a página e tente de novo.
              </p>
            )
          }
          valor={confirmacao}
          confere={confere}
          onChange={setConfirmacao}
          onEnter={apagar}
          desabilitado={apagando || email === null}
        />

        <DialogFooter>
          <Button
            ref={cancelarRef}
            type="button"
            variant="ghost"
            onClick={() => mudarAberto(false)}
            disabled={apagando}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={apagar}
            disabled={apagando || !confere}
          >
            {apagando ? 'Apagando…' : 'Apagar conta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
