// O DESTINO DA TROCA DE EMPRESA (F70, 07/12/2026 — PLAN-F70 decisão 7). Módulo PURO (sem `server-only`, sem Supabase):
// a action `escolherEmpresa` o chama com a rota em que a pessoa estava, e ele devolve para onde ela vai depois que o banco
// confirmou a empresa.
//
//   · modo 'trocar' (o seletor do topo) → `destinoDaTroca(rota)`: a rota de um REGISTRO volta para a lista da área (o
//     registro é da empresa de antes); `/relatorios/<filial>` volta para o Consolidado; os parâmetros que carregam id ou slug
//     de registro saem (a lista fechada `PARAMETROS_DE_REGISTRO`); o resto fica como está.
//   · modo 'abrir-registro' (o botão do aviso "Abrir na <empresa>") → `destinoDoRegistro(rota)`: a PRÓPRIA rota, só
//     validada. É a troca e a volta à mesma URL.
//
// ⚠ SEM REDIRECIONAMENTO ABERTO, pela forma canônica: só caminho interno (`/…`); `new URL(rota, 'http://x')` tem de dar a
// origem `http://x`; o destino é REMONTADO de `pathname + search`, nunca a string crua; barra invertida, caractere de
// controle e a barra dupla codificada no começo são recusados. Rota recusada → `/` (a raiz do app logado).

import { SLUG_CONSOLIDADO } from '@/lib/unidades/slugs'

const ORIGEM_FICTICIA = 'http://x'

/** Os parâmetros de URL que carregam id ou slug de REGISTRO — saem na troca de empresa (lista FECHADA, com teste). */
export const PARAMETROS_DE_REGISTRO = ['filial', 'ativo', 'ativos', 'duplicar', 'item', 'alvo', 'autor'] as const

/** As rotas de `/relatorios/<x>` que NÃO são uma filial (o Consolidado, a lista de gerados, a senha do visualizador). */
const RELATORIOS_QUE_NAO_SAO_FILIAL = new Set<string>([SLUG_CONSOLIDADO, 'gerados', 'acesso'])

const DESTINO_RECUSADO = '/'

/** A rota interna, validada e remontada — ou `null` se não for um caminho interno seguro. */
function rotaInterna(rota: unknown): URL | null {
  if (typeof rota !== 'string' || rota.length === 0 || rota.length > 2048) return null
  if (!rota.startsWith('/') || rota.startsWith('//')) return null
  if (rota.includes('\\')) return null
  // caractere de controle (tab, quebra de linha, NUL…): o navegador os remove e `/\t/host` viraria `//host`
  if (/[\u0000-\u001f\u007f]/.test(rota)) return null
  // a barra (ou a barra invertida) codificada logo depois da primeira: `/%2F%2Fhost`, `/%5Chost`
  if (/^\/(%2f|%5c)/i.test(rota)) return null
  let url: URL
  try {
    url = new URL(rota, ORIGEM_FICTICIA)
  } catch {
    return null
  }
  if (url.origin !== ORIGEM_FICTICIA) return null
  return url
}

function montar(pathname: string, search: URLSearchParams): string {
  const s = search.toString()
  return s ? `${pathname}?${s}` : pathname
}

/** O destino do seletor (modo 'trocar'). */
export function destinoDaTroca(rota: unknown): string {
  const url = rotaInterna(rota)
  if (!url) return DESTINO_RECUSADO
  const partes = url.pathname.split('/').filter(Boolean)
  let pathname = url.pathname
  // /ativos/<id> (mas não /ativos/novo) → a lista de ativos
  if (partes[0] === 'ativos' && partes.length >= 2 && partes[1] !== 'novo') pathname = '/ativos'
  // /relatorios/gerados/<id> → a lista de relatórios gerados
  else if (partes[0] === 'relatorios' && partes[1] === 'gerados' && partes.length >= 3) pathname = '/relatorios/gerados'
  // /relatorios/<filial> → o Consolidado (o slug é da empresa de antes)
  else if (partes[0] === 'relatorios' && partes.length >= 2 && !RELATORIOS_QUE_NAO_SAO_FILIAL.has(partes[1])) {
    pathname = `/relatorios/${SLUG_CONSOLIDADO}`
  }
  const search = new URLSearchParams(url.search)
  for (const p of PARAMETROS_DE_REGISTRO) search.delete(p)
  return montar(pathname, search)
}

/** O destino do botão do aviso (modo 'abrir-registro'): a própria rota, validada e remontada. */
export function destinoDoRegistro(rota: unknown): string {
  const url = rotaInterna(rota)
  if (!url) return DESTINO_RECUSADO
  return montar(url.pathname, new URLSearchParams(url.search))
}
