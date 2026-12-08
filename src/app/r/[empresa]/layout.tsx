import type { Metadata } from 'next'
import { MarcaDaEmpresa } from '@/components/layout/marca-da-empresa'
import { identidadeDaEmpresa } from '@/lib/identidade/sistema'
import { marcaDaPorta } from '@/lib/relatorios/porta-sessao'

// A CARA DA EMPRESA DO ENDEREÇO NA PORTA PÚBLICA (F70B · decisão 8). Toda a árvore `/r/<slug>/**` — a entrada e as páginas
// com sessão — mostra a marca da empresa do SLUG: o título da aba ("… · Estoque TI <sigla>"), a descrição e a cor da
// moldura (o `<style>` de `MarcaDaEmpresa`, derivado de `cor_acento` e nunca a cor crua). A leitura é UMA por request
// (`marcaDaPorta`, memoizada): este layout, o `generateMetadata` daqui, a entrada e o layout da sessão pedem a mesma.
//
// ⚠ Este layout NÃO chama `notFound()` nem deixa o erro de banco subir: o `not-found.tsx`/`error.tsx` de um segmento não
// pegam o que o layout DO MESMO segmento lança — subiria para os da RAIZ, cujos links são do operador (a lição da F68 no
// `not-found.tsx` daqui). Slug que não é de empresa nenhuma: não há `<style>` (vale o padrão do `globals.css`) e quem decide
// o 404 é a página — a entrada pela mesma leitura, as páginas com sessão pela recusa da sessão —, dentro da 404 da porta.
// Erro de banco: a mesma leitura memoizada lança de novo na página, que cai no `error.tsx` da porta.

type Params = Promise<{ empresa: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { empresa } = await params
  const marca = await marcaDaPorta(empresa).catch(() => null)
  if (!marca) return {}
  const identidade = identidadeDaEmpresa({ sigla: marca.sigla })
  return {
    title: { default: identidade.nomeCompleto, template: `%s · ${identidade.nomeCompleto}` },
    description: identidade.descricao,
  }
}

export default async function LayoutDaPorta({ children, params }: { children: React.ReactNode; params: Params }) {
  const { empresa } = await params
  const marca = await marcaDaPorta(empresa).catch(() => null)
  return (
    <>
      {marca ? <MarcaDaEmpresa corAcento={marca.cor_acento} /> : null}
      {children}
    </>
  )
}
