import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { semComentarios } from '../../../scripts/db/classificar-migration.mjs'
import { definicoesDeFuncao, derrubadaDepois, listarMigrations } from '../../../scripts/db/corpo-vigente.mjs'
import { CARREGAM_O_LITERAL, CHAMAM_A_LEGADA } from '../auth/legada-permanente'

// =============================================================================
// A CATRACA DA EMPRESA LEGADA NO SQL (F69B — decisão 6 do PLAN-F69B)
// =============================================================================
// Pelo CORPO VIGENTE das migrations (a última definição de cada assinatura de `public` que nenhum `drop function`
// posterior derrubou), sem banco:
//   - o conjunto das funções cujo CÓDIGO chama `empresa_legada(` (fora a declaração da própria `empresa_legada`)
//     é IGUAL a `CHAMAM_A_LEGADA` (vazio desde a 0229);
//   - o conjunto das funções que contêm o literal do uuid da WAP é IGUAL a `CARREGAM_O_LITERAL`.
// Reprova NOS DOIS SENTIDOS: função nova que chama a legada (ou carrega o literal) sem estar na lista, e função da lista
// que deixou de chamar (a lista não é cheque em branco). O espelho em SQL é `supabase/tests/definer_sem_tenant.sql` (4c).
//
// Botão de mesa: F69B_CATRACA_ATE=0223 corta a cadeia na migration indicada (copia 0001..N para uma pasta temporária) — é
// como se mostra que, SEM a 0229 (e as outras da fase), a catraca reprova. Sem a variável, lê a cadeia inteira do disco.
// =============================================================================

const LITERAL_WAP = '00000000-0000-4000-a000-000000000001'
/**
 * Tira o comentário de linha (`-- …`) de DENTRO do corpo, onde o léxico das migrations não entra (o corpo dollar-quoted é um
 * token só). O `--` dentro de literal `'…'` fica: conta de aspas simples na linha antes dele.
 */
function semComentariosDeLinha(corpo: string): string {
  return corpo
    .split(String.fromCharCode(10))
    .map((linha) => {
      let abertas = false
      for (let i = 0; i < linha.length - 1; i++) {
        if (linha[i] === "'") abertas = !abertas
        else if (!abertas && linha[i] === '-' && linha[i + 1] === '-') return linha.slice(0, i)
      }
      return linha
    })
    .join(String.fromCharCode(10))
}

const RE_CHAMA = /\bempresa_legada\s*\(/

function raizDaCadeia(): { raiz: string; limpar: () => void } {
  const ate = process.env.F69B_CATRACA_ATE
  if (!ate) return { raiz: process.cwd(), limpar: () => {} }
  const tmp = mkdtempSync(join(tmpdir(), 'catraca-legada-'))
  const pasta = join(tmp, 'supabase', 'migrations')
  mkdirSync(pasta, { recursive: true })
  for (const f of listarMigrations(process.cwd())) {
    if (f.slice(0, 4) <= ate) copyFileSync(join(process.cwd(), 'supabase', 'migrations', f), join(pasta, f))
  }
  return { raiz: tmp, limpar: () => rmSync(tmp, { recursive: true, force: true }) }
}

type Medida = { chamam: string[]; literal: string[]; vigentes: number }

function medir(raiz: string): Medida {
  const arquivos = listarMigrations(raiz) as string[]
  // assinatura → última definição (a ordem dos arquivos é a ordem de aplicação)
  const vigente = new Map<string, { nome: string; texto: string }>()
  arquivos.forEach((arq, i) => {
    const sql = readFileSync(join(raiz, 'supabase', 'migrations', arq), 'utf8')
    for (const d of definicoesDeFuncao(sql) as { esquema: string; nome: string; tipos: string[]; texto: string }[]) {
      if (d.esquema !== 'public') continue
      const chave = `${d.nome}(${d.tipos.join(',')})`
      if (derrubadaDepois(d.nome, d.tipos, i, raiz)) {
        vigente.delete(chave)
        continue
      }
      vigente.set(chave, { nome: d.nome, texto: d.texto })
    }
  })
  const chamam = new Set<string>()
  const literal = new Set<string>()
  for (const { nome, texto } of vigente.values()) {
    const codigo = semComentariosDeLinha(semComentarios(texto))
    if (nome !== 'empresa_legada' && RE_CHAMA.test(codigo)) chamam.add(nome)
    if (codigo.includes(LITERAL_WAP)) literal.add(nome)
  }
  return { chamam: [...chamam].sort(), literal: [...literal].sort(), vigentes: vigente.size }
}

describe('a catraca da empresa legada no SQL (F69B, decisão 6)', () => {
  const { raiz, limpar } = raizDaCadeia()
  const medida = medir(raiz)
  limpar()

  it('lê uma cadeia de verdade (guarda da guarda: não passa por vácuo)', () => {
    expect(medida.vigentes, 'poucas funções vigentes lidas').toBeGreaterThan(100)
    expect(medida.literal, 'o literal da WAP some até da própria empresa_legada').toContain('empresa_legada')
  })

  it('as funções que CHAMAM empresa_legada() no código são exatamente CHAMAM_A_LEGADA', () => {
    expect(medida.chamam).toEqual([...CHAMAM_A_LEGADA].sort())
  })

  it('as funções que CARREGAM o literal da WAP são exatamente CARREGAM_O_LITERAL', () => {
    expect(medida.literal).toEqual([...CARREGAM_O_LITERAL].sort())
  })

  it('o espelho em SQL (definer_sem_tenant.sql, 4c) carrega as duas listas, com o texto exato', () => {
    const sql = readFileSync(join(process.cwd(), 'supabase', 'tests', 'definer_sem_tenant.sql'), 'utf8')
    expect(sql).toContain('array[]::text[]')
    expect(sql).toContain("array['empresa_legada','empresas_com_modelo_de_termo']")
    expect(CHAMAM_A_LEGADA).toEqual([])
    expect([...CARREGAM_O_LITERAL]).toEqual(['empresa_legada', 'empresas_com_modelo_de_termo'])
  })
})
