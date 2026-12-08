import 'server-only'
import { cache } from 'react'
import { getOperador } from '@/lib/auth/acesso'
import { SemEmpresaDaSessao, contextoDoApp, type EmpresaDoContexto } from '@/lib/empresa/contexto'
import { formatoPatrimonio, type FormatoPatrimonio } from '@/lib/patrimonio'

// A EMPRESA DO REQUEST PARA O QUE A TELA MOSTRA (F70B, 08/12/2026 — PLAN-F70B decisões 3 e 4).
//
// O `generateMetadata` do `(app)/layout.tsx` e o de `/ajuda` e `/versoes` montam o título e a descrição com a sigla da
// empresa ESCOLHIDA. Eles rodam no mesmo request do layout e compartilham o `cache()` do React com ele (doc do Next 16:
// "Memoizing data requests" em generate-metadata, conferida pelo Context7 em 08/12/2026, regra 6): `getOperador` e
// `contextoDoApp` são memoizados por request, então o título NÃO custa uma RPC a mais.
//
// SEM OPERADOR (sessão vencida, desativado, a entrada antiga `/relatorios/acesso`) → `null`, e quem chama cai no padrão da
// instância (`identidadeDoSistema()`). A ordem importa: o contexto só é perguntado DEPOIS de haver operador — perguntá-lo
// sem sessão seria uma RPC recusada (a função é só de `authenticated`) registrada como falha a cada request anônimo.
//
// Só o que a TELA mostra: quem decide acesso continua sendo a guarda e a RLS.

/** A empresa escolhida da sessão do request, ou `null` sem operador ou sem contexto (→ o padrão da instância). */
export const escolhidaDoRequest = cache(async (): Promise<EmpresaDoContexto | null> => {
  if (!(await getOperador())) return null
  const d = await contextoDoApp()
  return d.tipo === 'ok' ? d.contexto.escolhida : null
})

/**
 * F70B (PLAN-F70B decisão 10) — o FORMATO do patrimônio da empresa ESCOLHIDA (a régua `patrimonio_digitos` da linha dela e
 * a sigla para os exemplos), para as páginas o passarem por prop aos Client Components (os placeholders, a prévia da
 * compra, a lista colada) e para as buscas do render. Memoizado por request; sem empresa → o mesmo erro de
 * `empresaDaSessao()` (o layout de `(app)` já recusou antes: isto é o cinto). Dentro de Server Action, a régua vem da
 * empresa da GUARDA (`marcaDaEmpresaNaSessao(supabase, aut.empresaId)`), nunca daqui.
 */
export const formatoDaEscolhida = cache(async (): Promise<FormatoPatrimonio> => {
  const { patrimonioDigitos, sigla } = await escolhidaDaSessao()
  return formatoPatrimonio(patrimonioDigitos, sigla)
})

/**
 * F70B — a empresa ESCOLHIDA (com a marca: sigla, cor, régua, termo) para as páginas de `(app)`, que já passaram pelo
 * layout (com sessão e contexto). Memoizada; sem contexto → o erro de `empresaDaSessao()` (o cinto). Para o que a tela
 * mostra SEM garantia de sessão (o título), `escolhidaDoRequest()`, que devolve `null`.
 */
export const escolhidaDaSessao = cache(async (): Promise<EmpresaDoContexto> => {
  const d = await contextoDoApp()
  if (d.tipo !== 'ok') throw new SemEmpresaDaSessao(d.tipo)
  return d.contexto.escolhida
})
