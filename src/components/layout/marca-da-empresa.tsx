import { derivarCoresDaMarca } from '@/lib/identidade/cor'

// A COR DA EMPRESA NA MOLDURA (F70B · PLAN-F70B decisão 7) — um Server Component, sem estado.
//
// Escreve UM `<style>` com as duas variáveis da moldura no `:root`:
//
//   :root{--marca-acento:#rrggbb;--marca-acento-texto:#rrggbb}
//
// · O TEXTO CSS É MONTADO SÓ COM A SAÍDA DA DERIVAÇÃO (`derivarCoresDaMarca` → `HexNormalizado`, produzido por conta de
//   números em `identidade/cor.ts`), nunca com `corAcento`, que vem do banco (um admin a digita). O malformado e o nulo
//   viram o padrão do produto; um `red;}body{x:y` não chega ao HTML.
// · `:root` porque os portais do Radix (menus, diálogos) vão para o `<body>` e herdam de lá; o `<style>` no corpo vem
//   DEPOIS da folha do `<head>` e vence com a mesma especificidade; os dois temas leem as mesmas variáveis.
// · Entra no `(app)/layout.tsx` e no `r/[empresa]/layout.tsx`, antes do cromo: o primeiro paint já tem a cor (sem
//   pisca). Na troca de empresa, o `router.refresh()` da action troca o texto do `<style>` junto com o chip.
// · As telas sem sessão não o renderizam e ficam no padrão do `globals.css`.
export function MarcaDaEmpresa({ corAcento }: { corAcento: string | null }) {
  const { acento, texto } = derivarCoresDaMarca(corAcento)
  const css = `:root{--marca-acento:${acento};--marca-acento-texto:${texto}}`
  return <style dangerouslySetInnerHTML={{ __html: css }} />
}
