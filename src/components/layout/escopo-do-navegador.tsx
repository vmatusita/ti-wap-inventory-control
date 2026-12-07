'use client'

import { createContext, useContext, useEffect } from 'react'
import { toast } from 'sonner'

// F70 (§2.4, decisão 18) — o ESCOPO DO NAVEGADOR: o slug da empresa escolhida, para quem
// monta chave de `localStorage`/`sessionStorage` e nome de canal de tempo real
// (`lib/escopo/chave.ts`). O Server Component do layout de `(app)` lê a empresa da sessão
// (`contextoDoApp`) e passa o SLUG por prop; este arquivo nunca importa o contexto do
// servidor (`'use client'` que importa módulo de servidor quebra o build, ou vira `undefined`).
//
// Sem provider o hook LANÇA, de propósito: um default silencioso (`'wap'`) gravaria o
// rascunho de uma empresa na chave da outra — exatamente o defeito que esta decisão fecha.
//
// A OUTRA ABA (revisão adversarial da F70, achado 7): a troca recarrega a aba em que aconteceu, mas o cookie é do navegador
// inteiro — e o layout de `(app)` NÃO é redesenhado na navegação suave. Uma segunda aba aberta com A seguiria com o cabeçalho,
// o seletor e este slug de A enquanto as páginas já leem B. Por isso cada aba ANUNCIA o slug com que montou (BroadcastChannel,
// só entre abas da mesma origem; nada sai do navegador), e a aba que ouve um slug diferente do seu avisa e oferece recarregar.
// A escrita dessa aba velha já era recusada no servidor (a conferência da empresa do render); o aviso só antecipa a recusa.

const Contexto = createContext<string | null>(null)

/** O nome do canal entre abas — uma constante, sem dado nenhum além do slug da empresa. */
export const CANAL_DA_EMPRESA = 'empresa-da-sessao'
const AVISO_DE_OUTRA_ABA = 'A empresa mudou em outra aba. Recarregue a página.'

export function EscopoDoNavegador({ escopo, children }: { escopo: string; children: React.ReactNode }) {
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const canal = new BroadcastChannel(CANAL_DA_EMPRESA)
    canal.onmessage = (e: MessageEvent) => {
      if (typeof e.data === 'string' && e.data !== escopo) {
        toast.warning(AVISO_DE_OUTRA_ABA, {
          id: 'empresa-mudou-em-outra-aba',
          duration: Infinity,
          action: { label: 'Recarregar', onClick: () => window.location.reload() },
        })
      }
    }
    canal.postMessage(escopo)
    return () => canal.close()
  }, [escopo])
  return <Contexto.Provider value={escopo}>{children}</Contexto.Provider>
}

/** O slug da empresa escolhida. Lança fora de um `EscopoDoNavegador`. */
export function useEscopoDoNavegador(): string {
  const escopo = useContext(Contexto)
  if (escopo === null) {
    throw new Error('useEscopoDoNavegador: faltou o <EscopoDoNavegador> acima deste componente (layout de (app))')
  }
  return escopo
}
