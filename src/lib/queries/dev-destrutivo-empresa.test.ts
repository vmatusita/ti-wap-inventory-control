import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// F70 (07/12/2026, PLAN-F70 §2.4) — a Zona destrutiva trabalha na empresa ESCOLHIDA. Trava de estrutura (a prova com
// duas empresas vivas é a da mesa PGlite e do smoke): o backup "tudo" lê CADA tabela do bloco por `daEmpresa`, e nenhum
// arquivo da zona/mesa volta à empresa legada.

// Sem as linhas de comentário: os cabeçalhos citam `daEmpresa(` e não são leitura.
const ler = (p: string) =>
  readFileSync(p, 'utf8')
    .split('\n')
    .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n')
const queries = ler('src/lib/queries/dev-destrutivo.ts')
const acoes = ler('src/lib/actions/dev-destrutivo.ts')
const mesa = ler('src/lib/actions/conflitos.ts')
const pagina = ler('src/app/(app)/dev/destrutivo/page.tsx')

describe('Zona destrutiva e mesa — empresa da sessão (F70)', () => {
  it('o backup "tudo" pede a igualdade de empresa em cada uma das seis tabelas lidas por inteiro', () => {
    const backup = queries.slice(queries.indexOf('export async function montarBackupDoReset'))
    // 6 leituras do "tudo" (lancamentos_item, ativos, movimentacoes, anotacoes, pendencias_item, termos_gerados)
    expect((backup.match(/daEmpresa\(/g) ?? []).length).toBe(6)
  })

  it('as leituras de busca da zona são da escolhida (ativos, movimentação, itens)', () => {
    const antes = queries.slice(0, queries.indexOf('export async function montarBackupDoReset'))
    // buscar, ficha, alvoDaMovimentacao (2), filialDoAtivo, nomeDoItem, listarItens
    expect((antes.match(/daEmpresa\(/g) ?? []).length).toBe(7)
  })

  it('nenhum arquivo da zona ou da mesa usa a empresa legada', () => {
    for (const fonte of [queries, acoes, mesa, pagina]) {
      expect(fonte).not.toMatch(/empresaDaOperacao|EMPRESA_LEGADA_ID/)
    }
  })

  it('o reset "tudo" confere a empresa do render antes de gravar', () => {
    expect(acoes).toContain('conferirEmpresaDoRender(aut, input.empresaDoRender)')
  })
})
