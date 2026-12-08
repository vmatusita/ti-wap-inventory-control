// DUBLÊ de `@/components/ui/dropdown-menu` — só para a prévia estática da F70B (`previa-f70b.tsx`, cena `menu-usuario`).
//
// O Radix só monta o conteúdo do menu num Portal, depois de um clique, e `renderToStaticMarkup` nunca roda efeito nem
// recebe clique: a foto estática mostraria só o avatar. Este dublê renderiza o gatilho E o conteúdo EM LINHA, já
// "aberto" (sem Portal, sem posicionamento flutuante), com as MESMAS classes de `dropdown-menu.tsx` (menos as de
// animação e as de `data-state`, que não existem sem o Radix). O que ele prova é o que o menu CONTÉM e como é pintado —
// não o popover (posição, animação), que fica fora da foto. É uma limitação do instrumento, igual à dos dublês da F61/F69B.
// Todos os primitivos Radix aqui são substituídos por HTML puro: um dublê "pela metade" quebraria por falta de contexto.

import { Children, cloneElement, createContext, useContext } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = Record<string, unknown> & { className?: string; children?: ReactNode; asChild?: boolean }

const Radio = createContext<{ value?: string }>({})

/** Só passa atributos HTML seguros (data-/aria-/id/role) — o resto são props do Radix (`onValueChange`, `align`...). */
function limpo(props: Record<string, unknown>): Record<string, unknown> {
  const saida: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('data-') || k.startsWith('aria-') || k === 'id' || k === 'role') saida[k] = v
  }
  return saida
}

function comoFilho(filhos: ReactNode, classes: string, extra: Record<string, unknown> = {}) {
  const unico = Children.only(filhos) as ReactElement<{ className?: string }>
  return cloneElement(unico, { ...extra, className: cn(classes, unico.props.className) } as never)
}

// Raiz: gatilho e conteúdo empilhados, o conteúdo alinhado à direita (como `align="end"` sob o avatar).
function DropdownMenu({ children }: Props) {
  return <div className="flex flex-col items-end gap-1">{children}</div>
}
function DropdownMenuPortal({ children }: Props) {
  return <>{children}</>
}
function DropdownMenuTrigger({ children }: Props) {
  return <>{children}</>
}
function DropdownMenuContent({ className, children, ...props }: Props) {
  return (
    <div
      data-slot="dropdown-menu-content"
      data-dublê="dropdown-menu-content"
      className={cn(
        'z-50 w-32 min-w-32 overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10',
        className,
      )}
      {...limpo(props)}
    >
      {children}
    </div>
  )
}
function DropdownMenuGroup({ children }: Props) {
  return <div data-slot="dropdown-menu-group">{children}</div>
}
const CLASSE_ITEM =
  'group/dropdown-menu-item relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4'
function DropdownMenuItem({ className, children, asChild, ...props }: Props & { inset?: boolean; variant?: string }) {
  const classe = cn(CLASSE_ITEM, className)
  if (asChild) return comoFilho(children, classe, { 'data-slot': 'dropdown-menu-item' })
  return (
    <div data-slot="dropdown-menu-item" className={classe} {...limpo(props)}>
      {children}
    </div>
  )
}
function DropdownMenuCheckboxItem({ className, children }: Props) {
  return (
    <div data-slot="dropdown-menu-checkbox-item" className={cn(CLASSE_ITEM, 'py-1 pr-8 pl-1.5', className)}>
      {children}
    </div>
  )
}
function DropdownMenuRadioGroup({ value, children, ...props }: Props & { value?: string }) {
  return (
    <Radio.Provider value={{ value }}>
      <div data-slot="dropdown-menu-radio-group" {...limpo(props)}>
        {children}
      </div>
    </Radio.Provider>
  )
}
function DropdownMenuRadioItem({ className, children, value }: Props & { value?: string }) {
  const marcado = useContext(Radio).value === value
  return (
    <div
      data-slot="dropdown-menu-radio-item"
      role="menuitemradio"
      aria-checked={marcado}
      className={cn(CLASSE_ITEM, 'py-1 pr-8 pl-1.5', className)}
    >
      <span className="pointer-events-none absolute right-2 flex items-center justify-center" data-slot="dropdown-menu-radio-item-indicator">
        {marcado ? <CheckIcon /> : null}
      </span>
      {children}
    </div>
  )
}
function DropdownMenuLabel({ className, children, ...props }: Props & { inset?: boolean }) {
  return (
    <div data-slot="dropdown-menu-label" className={cn('px-1.5 py-1 text-xs font-medium text-muted-foreground', className)} {...limpo(props)}>
      {children}
    </div>
  )
}
function DropdownMenuSeparator({ className }: Props) {
  return <div data-slot="dropdown-menu-separator" role="separator" className={cn('-mx-1 my-1 h-px bg-border', className)} />
}
function DropdownMenuShortcut({ className, children }: Props) {
  return (
    <span data-slot="dropdown-menu-shortcut" className={cn('ml-auto text-xs tracking-widest text-muted-foreground', className)}>
      {children}
    </span>
  )
}
function DropdownMenuSub({ children }: Props) {
  return <>{children}</>
}
function DropdownMenuSubTrigger({ className, children }: Props) {
  return (
    <div data-slot="dropdown-menu-sub-trigger" className={cn(CLASSE_ITEM, className)}>
      {children}
      <ChevronRightIcon className="ml-auto" />
    </div>
  )
}
function DropdownMenuSubContent({ className, children }: Props) {
  return (
    <div data-slot="dropdown-menu-sub-content" className={cn('z-50 min-w-[96px] overflow-hidden rounded-lg bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10', className)}>
      {children}
    </div>
  )
}


export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
