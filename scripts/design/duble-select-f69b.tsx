// DUBLÊ de `@/components/ui/select` — só para a prévia estática da F69B (`previa-f69b.tsx`, parte "dialogos").
//
// O Radix Select só monta a lista de opções num Portal, depois de um clique, e `renderToStaticMarkup` nunca roda efeito
// nem recebe clique: a foto estática mostraria só o gatilho fechado. Este dublê renderiza o gatilho E a lista de opções
// EM LINHA e já "aberta" (sem Portal, sem posicionamento flutuante), com as mesmas classes de `select.tsx`, e marca o
// item selecionado com o check. O que ele prova é QUAIS opções o formulário oferece — não o comportamento do popover.
// É a limitação declarada do instrumento: o popover real (posição, animação) não é fotografado.

import { Children, createContext, isValidElement, useContext } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = Record<string, unknown>
type Ctx = { value: string; rotulo: string }
const Contexto = createContext<Ctx>({ value: '', rotulo: '' })

/** Percorre os filhos (já elementos, antes de renderizar) atrás do `SelectItem` cujo `value` é o selecionado. */
function acharRotulo(filhos: ReactNode, value: string): string {
  let achado = ''
  Children.forEach(filhos, (f) => {
    if (achado || !isValidElement(f)) return
    const el = f as ReactElement<{ value?: string; children?: ReactNode }>
    if (el.type === SelectItem && el.props.value === value) {
      achado = typeof el.props.children === 'string' ? el.props.children : ''
    } else if (el.props.children) {
      achado = acharRotulo(el.props.children, value)
    }
  })
  return achado
}

function Select({ value = '', children }: Props & { value?: string; children?: ReactNode }) {
  return <Contexto.Provider value={{ value, rotulo: acharRotulo(children, value) }}><div data-slot="select">{children}</div></Contexto.Provider>
}

function SelectValue() {
  return <span data-slot="select-value">{useContext(Contexto).rotulo}</span>
}

function SelectTrigger({ className, children, id }: Props & { className?: string; children?: ReactNode; id?: string }) {
  return (
    <button
      type="button"
      id={id}
      role="combobox"
      aria-expanded={true}
      aria-controls="lista-cargo-f69b"
      data-slot="select-trigger"
      data-size="default"
      className={cn(
        'flex w-fit items-center justify-between gap-1.5 rounded-lg border border-ring bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap ring-3 ring-ring/50 outline-none select-none data-[size=default]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
        className as string,
      )}
    >
      {children}
      <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </button>
  )
}

function SelectContent({ children }: Props & { children?: ReactNode }) {
  return (
    <div
      role="listbox"
      id="lista-cargo-f69b"
      data-slot="select-content"
      className="relative z-50 mt-1 min-w-36 overflow-x-hidden rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
    >
      {children}
    </div>
  )
}

function SelectItem({ value, children }: Props & { value: string; children?: ReactNode }) {
  const selecionado = useContext(Contexto).value === value
  return (
    <div
      role="option"
      aria-selected={selecionado}
      data-slot="select-item"
      className={cn(
        'relative flex w-full cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm select-none',
        selecionado && 'bg-accent text-accent-foreground',
      )}
    >
      <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        {selecionado && <CheckIcon className="size-4" />}
      </span>
      <span>{children}</span>
    </div>
  )
}

const Passa = ({ children }: Props & { children?: ReactNode }) => <>{children}</>

export {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Passa as SelectGroup,
  Passa as SelectLabel,
  Passa as SelectSeparator,
  Passa as SelectScrollUpButton,
  Passa as SelectScrollDownButton,
}
