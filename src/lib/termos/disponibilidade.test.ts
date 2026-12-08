import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

import { semComentarios } from '@/lib/layout/texto-fonte'
import { MSG_TERMO_INDISPONIVEL } from '@/lib/termos/disponibilidade'

// O TERMO NA TELA: A FONTE ÚNICA DO TEXTO E NENHUMA LISTA DE EMPRESAS EM TYPESCRIPT (F70B · PLAN-F70B decisão 11, §2.4).
//
// NASCE VERMELHA: `src/lib/termos/disponibilidade.ts` ainda não existe.
//
// Quem diz se uma empresa emite termo é o BANCO: `emite_termo` = `empresa_id = any (empresas_com_modelo_de_termo())`, uma coluna
// da função nova do contexto (a `0192` é a fonte única da lista: "liberar uma empresa = migration NOVA junto com os modelos
// `.docx` dela"). O TypeScript só recebe um booleano por prop e, quando é falso, mostra UMA frase — a mesma que o gatilho da
// `0192` levanta se alguém forçar o INSERT. Duas frases diferentes (uma na tela, outra no erro do banco) seriam a tela
// prometendo uma coisa e o banco dizendo outra: por isso o texto tem fonte única e é conferido contra o literal do gatilho.
//
// O que a trava prova:
//   · `MSG_TERMO_INDISPONIVEL` é, byte a byte, o texto que o gatilho `termo_exige_modelo_da_empresa` (0192) levanta;
//   · `erros.ts` (a tradução do erro do banco para o operador) IMPORTA a constante em vez de repetir a frase;
//   · nenhum `.ts/.tsx` de `src/**` fora de teste carrega um uuid de empresa nem um conjunto de slugs de empresas com termo
//     nas áreas do termo: a lista mora no SQL.

const RAIZ = process.cwd()
const lerArquivo = (rel: string) => readFileSync(join(RAIZ, rel), 'utf8')

function migracao0192(): string {
  const dir = join(RAIZ, 'supabase', 'migrations')
  const nome = readdirSync(dir).find((n) => n.startsWith('0192_'))
  expect(nome, 'a migration 0192 não existe').toBeDefined()
  return readFileSync(join(dir, nome!), 'utf8')
}

describe('MSG_TERMO_INDISPONIVEL', () => {
  it('é, byte a byte, a frase que o gatilho da 0192 levanta', () => {
    const sql = migracao0192()
    const gatilho = /create function public\.termo_exige_modelo_da_empresa\(\)[\s\S]*?\$\$;/.exec(sql)
    expect(gatilho, 'o gatilho termo_exige_modelo_da_empresa não foi achado na 0192').not.toBeNull()
    const frase = /raise exception '([^']+)'/.exec(gatilho![0])
    expect(frase, 'o gatilho não levanta exceção com texto literal').not.toBeNull()
    expect(MSG_TERMO_INDISPONIVEL).toBe(frase![1])
  })

  it('a frase é a do PLAN: "A emissão de termo ainda não está disponível para esta empresa."', () => {
    expect(MSG_TERMO_INDISPONIVEL).toBe('A emissão de termo ainda não está disponível para esta empresa.')
  })

  it('a tradução do erro do banco (erros.ts) importa a constante e não repete a frase', () => {
    const codigo = semComentarios(lerArquivo('src/lib/actions/erros.ts'))
    expect(codigo).toMatch(/MSG_TERMO_INDISPONIVEL/)
    expect(codigo).toMatch(/from\s*['"]@\/lib\/termos\/disponibilidade['"]/)
    expect(codigo).not.toContain('A emissão de termo ainda não está disponível para esta empresa.')
  })
})

// ---------------------------------------------------------------------------------------------------------------------
// Nenhuma lista de empresas em TypeScript
// ---------------------------------------------------------------------------------------------------------------------

function fontes(dir: string): { arquivo: string; texto: string }[] {
  const saida: { arquivo: string; texto: string }[] = []
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) saida.push(...fontes(caminho))
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) {
      saida.push({
        arquivo: relative(RAIZ, caminho).split(sep).join('/'),
        texto: semComentarios(readFileSync(caminho, 'utf8')),
      })
    }
  }
  return saida
}
const FONTES = fontes(join(RAIZ, 'src'))

/** As áreas onde o termo vive na tela. */
const AREAS_DO_TERMO = [
  'src/lib/termos/',
  'src/lib/actions/termos.ts',
  'src/lib/queries/termos.ts',
  'src/components/movimentacoes/',
  'src/components/ativos/',
  'src/components/pendencias/',
]
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

describe('nenhuma lista de empresas com termo em TypeScript (decisão 11)', () => {
  it('a função `empresas_com_modelo_de_termo` não aparece em TS fora do database.ts gerado (a leitura é do SQL do contexto)', () => {
    // `auth/legada-permanente.ts` guarda o NOME da função só para a trava de SQL que prova onde o literal da WAP mora; não a chama.
    const SO_O_NOME = new Set(['src/lib/auth/legada-permanente.ts', 'src/lib/types/database.ts'])
    const achados = FONTES.filter((f) => /empresas_com_modelo_de_termo/.test(f.texto) && !SO_O_NOME.has(f.arquivo)).map((f) => f.arquivo)
    expect(achados).toEqual([])
  })

  it('as áreas do termo não carregam uuid de empresa, nem a empresa legada, nem o slug "wap" como condição', () => {
    const achados: string[] = []
    for (const f of FONTES) {
      const dentro = AREAS_DO_TERMO.some((a) => f.arquivo.startsWith(a))
      const falaDeTermo = /\bemiteTermo\b/.test(f.texto)
      if (!dentro && !falaDeTermo) continue
      if (/fixtures?\.ts$/.test(f.arquivo)) continue
      if (UUID.test(f.texto)) achados.push(`${f.arquivo}: uuid literal`)
      if (/@\/lib\/auth\/empresa-legada/.test(f.texto)) achados.push(`${f.arquivo}: importa a empresa legada`)
      if (/['"]wap['"]/.test(f.texto)) achados.push(`${f.arquivo}: o slug 'wap' escrito`)
    }
    expect(achados).toEqual([])
  })

  it('quem recebe `emiteTermo` não o deriva de slug nem de lista: nenhum Set/array de slugs perto da prop', () => {
    const achados: string[] = []
    for (const f of FONTES) {
      if (!/\bemiteTermo\b/.test(f.texto)) continue
      if (/emiteTermo\s*=\s*\{?[^}\n]*(?:slug|includes\(|\.has\()/.test(f.texto)) achados.push(`${f.arquivo}: emiteTermo derivado de slug/lista`)
      if (/new Set\(\s*\[\s*['"][a-z-]+['"]/.test(f.texto)) achados.push(`${f.arquivo}: Set de strings ao lado de emiteTermo`)
    }
    expect(achados).toEqual([])
  })

  it('o contexto carrega emiteTermo vindo do banco: a lista de empresas não mora em src/lib/empresa/', () => {
    const contexto = FONTES.find((f) => f.arquivo === 'src/lib/empresa/contexto.ts')!.texto
    expect(contexto).toMatch(/emiteTermo/)
    expect(contexto).toMatch(/emite_termo/)
  })
})
