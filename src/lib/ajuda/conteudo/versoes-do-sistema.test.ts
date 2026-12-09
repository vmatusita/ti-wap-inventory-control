import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
import { paginaPorSlug } from '@/lib/ajuda/registry'
import { textoDaPagina } from '@/lib/ajuda/indice'
import { normalizarBusca } from '@/lib/ajuda/busca'
import { FRASE_LISTA_DESDE, TITULO_SEM_VERSAO_NOVA } from '@/lib/versoes/visiveis'

// F71 (09/12/2026 · decisão 09/12-5 do Johnny; PLAN-F71 decisões 2 e 3) — a ajuda de Versões explica QUEM VÊ CADA VERSÃO,
// em linguagem de operador: cada empresa vê o que mudou desde que começou a usar o sistema; quem usava o sistema antes
// vê a lista inteira; a empresa que acabou de entrar vê o aviso de que ainda não há versão nova. As duas frases da tela vêm
// do MESMO módulo que a página usa (`src/lib/versoes/visiveis.ts`) — a ajuda não as redigita.

const texto = () => {
  const p = paginaPorSlug('versoes-do-sistema')
  if (!p) throw new Error('versoes-do-sistema saiu do registry')
  return textoDaPagina(p)
}
const cita = (frase: string) => expect(texto(), `deveria citar "${frase}"`).toContain(normalizarBusca(frase))

describe('versoes-do-sistema — quem vê cada versão (F71)', () => {
  it('diz que cada empresa vê o que mudou desde que começou a usar o sistema', () => {
    cita('cada empresa vê as versões publicadas desde o dia em que começou a usar o sistema')
  })

  it('diz que quem já usava o sistema antes vê a lista inteira', () => {
    cita('quem já usava o sistema antes vê a lista inteira')
  })

  it('cita as duas frases da tela pelo módulo da página', () => {
    cita(TITULO_SEM_VERSAO_NOVA)
    cita(FRASE_LISTA_DESDE.split('{data}')[0].trim())
  })

  it('não nomeia empresa nem usa vocabulário de desenvolvedor para explicar a regra', () => {
    for (const termo of ['wap', 'created_at', 'empresa de origem', 'tenant', 'migration', 'rpc']) {
      expect(texto(), termo).not.toContain(termo)
    }
  })
})
