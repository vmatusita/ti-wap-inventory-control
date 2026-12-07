'use client'

import { useEffect, useRef, useTransition } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { Building2, Check, ChevronsUpDown } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { escolherEmpresa } from '@/lib/actions/empresa'

// O SELETOR DE EMPRESA (F70, 07/12/2026 — PLAN-F70 decisão 7).
//
// Só aparece com 2 OU MAIS empresas alcançáveis: com uma, não renderiza NADA (nem o rótulo) — o app de quem tem uma
// empresa só fica byte a byte como antes. O rótulo é "Empresa"; o botão mostra o nome da escolhida; a lista marca a
// escolhida com `aria-current`. Escolher chama `escolherEmpresa({ empresaId, rota, modo: 'trocar' })` com a rota ATUAL
// (pathname + search): quem decide para onde ir é a action (`destinoDaTroca`), e o sucesso dela é um `redirect`.
//
// O ANÚNCIO DEPOIS DA TROCA (decisão registrada na ata): o redirect re-renderiza o layout com a escolhida nova, e o
// header (componente de cliente) NÃO remonta. O seletor guarda a última escolhida vista em `sessionStorage` e, quando
// ela muda, move o foco para o <main> e anuncia "Empresa trocada para <nome>" numa região `aria-live="polite"`. Na
// primeira vista da sessão (nada guardado) só guarda, sem anunciar. Só a instância do TOPO anuncia (a do menu do celular
// só existe com a gaveta aberta e duplicaria o aviso).
//
// ⚠ Isto é ergonomia: quem decide a empresa é o banco (a action confirma antes de gravar o cookie).

export type EmpresaDoSeletor = { readonly id: string; readonly nome: string }

const CHAVE_ULTIMA_EMPRESA = 'wap:empresa-vista'

export function SeletorEmpresa({
  escolhida,
  alcancaveis,
  variante = 'topo',
}: {
  escolhida: EmpresaDoSeletor
  alcancaveis: readonly EmpresaDoSeletor[]
  /** 'topo' = header do desktop (anuncia a troca); 'menu' = dentro do menu do celular. */
  variante?: 'topo' | 'menu'
}) {
  const pathname = usePathname()
  const search = useSearchParams()
  const [pendente, iniciar] = useTransition()
  // A região viva é escrita direto no nó (sem estado): o anúncio é efeito de um evento externo (a troca confirmada pelo
  // servidor), e `setState` dentro de efeito só adicionaria um render por nada.
  const regiaoViva = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (variante !== 'topo') return
    let anterior: string | null = null
    try {
      anterior = window.sessionStorage.getItem(CHAVE_ULTIMA_EMPRESA)
      window.sessionStorage.setItem(CHAVE_ULTIMA_EMPRESA, escolhida.id)
    } catch {
      return // sessionStorage indisponível: sem anúncio, nada quebra
    }
    if (anterior !== null && anterior !== escolhida.id) {
      if (regiaoViva.current) regiaoViva.current.textContent = `Empresa trocada para ${escolhida.nome}`
      document.querySelector('main')?.focus()
    }
  }, [variante, escolhida.id, escolhida.nome])

  if (alcancaveis.length < 2) return null

  function trocar(empresaId: string) {
    if (empresaId === escolhida.id) return
    const query = search?.toString() ?? ''
    const rota = query ? `${pathname}?${query}` : pathname
    iniciar(async () => {
      // sucesso = redirect (a action não volta); só a recusa chega aqui
      const r = await escolherEmpresa({ empresaId, rota, modo: 'trocar' })
      if (r && !r.ok) toast.error(r.erro ?? 'Não foi possível trocar de empresa agora.')
    })
  }

  // `data-seletor-empresa`: o marcador que o smoke de produção procura no HTML de toda rota logada — com UMA empresa alcançável
  // (a WAP hoje) ele NÃO pode aparecer (scripts/smoke/smoke-prod.mjs, F70).
  const controle = (
    <div className="flex items-center gap-2" data-seletor-empresa="">
      <span className={variante === 'topo' ? 'text-xs text-brand-dark-texto/70' : 'text-xs text-muted-foreground'}>
        Empresa
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant={variante === 'topo' ? 'ghost' : 'outline'}
            size="sm"
            disabled={pendente}
            aria-label={`Empresa: ${escolhida.nome}. Trocar de empresa`}
            className={
              variante === 'topo'
                ? 'h-8 max-w-xs gap-2 border border-brand-dark-texto/20 bg-brand-dark-texto/5 px-3 font-normal text-brand-dark-texto hover:bg-brand-dark-texto/10 hover:text-brand-dark-texto'
                : 'h-10 max-w-full flex-1 justify-between gap-2 font-normal'
            }
          >
            <Building2 className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-left">{escolhida.nome}</span>
            <ChevronsUpDown className="size-3.5 shrink-0 opacity-70" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuLabel>Empresa</DropdownMenuLabel>
          {alcancaveis.map((e) => {
            const atual = e.id === escolhida.id
            return (
              <DropdownMenuItem
                key={e.id}
                aria-current={atual ? 'true' : undefined}
                onSelect={() => trocar(e.id)}
                className="cursor-pointer justify-between gap-3"
              >
                <span className="truncate">{e.nome}</span>
                {atual ? <Check className="size-4 shrink-0" aria-hidden /> : null}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )

  if (variante === 'menu') return <div className="px-1 pb-3">{controle}</div>

  return (
    <>
      <div className="hidden md:block">{controle}</div>
      <span ref={regiaoViva} className="sr-only" role="status" aria-live="polite" />
    </>
  )
}
