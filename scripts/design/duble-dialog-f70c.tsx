// DUBLÊ de `@/components/ui/dialog` — só para a prévia estática da F70C (`previa-f70c.tsx`).
//
// Diferença para `duble-dialog.tsx` (F61): lá o conteúdo do diálogo sai SEMPRE em linha. Aqui só sai quando o chamador passa
// `open={true}` — a F70C fotografa, na MESMA página, telas com muitos diálogos FECHADOS (a tabela de usuários tem um por
// linha) e um diálogo ABERTO (o convite). O gatilho sai sempre; o conteúdo só com `open === true`. Sem Portal, sem cortina.
// O resto (Header/Footer/Title/Description/Overlay/Portal/Close) é o do dublê da F61.

import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import {
  DialogClose,
  DialogContent as ConteudoEmLinha,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from './duble-dialog'

const Aberto = createContext(false)

function Dialog({ open, children }: { open?: boolean; children?: ReactNode } & Record<string, unknown>) {
  return <Aberto.Provider value={open === true}>{children}</Aberto.Provider>
}

function DialogContent(props: Parameters<typeof ConteudoEmLinha>[0]) {
  return useContext(Aberto) ? <ConteudoEmLinha {...props} /> : null
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
