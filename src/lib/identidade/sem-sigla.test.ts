import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

import { coletarLiterais, literaisDoCodigo } from '@/lib/varredura/literais'

// A RÉPLICA DA `sem-wapismo` PARA `src/**` (F70B · PLAN-F70B decisão 9 e §2.5).
//
// NASCE VERMELHA. O censo por AST (só literal, `src/**` fora de teste, sem a ajuda, o registry e o database.ts) mede hoje
// 22 literais em 17 arquivos que casam o padrão da sigla (3 da lista permanente + 19 a migrar, em 14 arquivos) — as frases da empresa que ainda dizem "WAP" como texto (máscaras de exemplo
// `WAP0006026`, "posse WAP", `WAP-NB-1234`, o fornecedor `WAP`…). A F70B manda cada uma para a sigla da empresa (por prop, a
// partir do contexto); a trava só fica verde quando sobrar a LISTA PERMANENTE e nada mais.
//
// A LISTA PERMANENTE É CONTADA (arquivo → nº de literais), não por categoria. São os três lugares onde a sigla é de verdade
// configuração da INSTÂNCIA, e não frase de uma empresa:
//   · `src/lib/identidade/sistema.ts` — o PADRÃO da instância (`SIGLA_PADRAO`): o que as telas sem sessão mostram (08/12-4);
//   · `src/app/login/page.tsx`        — o placeholder `voce@wap.ind.br` (sem sessão; o domínio de login é da F70C);
//   · `src/lib/auth/dominios-email.ts` — o domínio corporativo `@wap.ind.br` (o retrato da WAP que só a ajuda lê; destino
//     F71 — a F70C tirou todo formulário, validator, action e query deste espelho: PLAN-F70C D9, ajuste declarado).
// Qualquer literal NOVO da sigla fora dessas três linhas reprova; uma entrada da lista que deixe de casar também reprova
// (lista que só encolhe, sem entrada morta).
//
// O QUE É IGNORADO: nomes INTERNOS de protocolo/cookie/chave, que não são texto de tela — `x-wap-*` (cabeçalhos), `wap:*`
// (chaves de storage/evento), `wap-*` (classes e ids) e a chave `wap` de `porta-rotas.ts`. O padrão é case-sensitive na sigla
// (`WAP`), então estes (minúsculos) já ficam fora; a exclusão nominal abaixo documenta e garante o caso de um deles ser escrito
// em maiúsculas.
//
// A varredura é a de `sem-wapismo`: só LITERAIS (nunca comentário, nunca identificador) pelo compilador TypeScript.

const RAIZ = process.cwd()
const DIR_SRC = join(RAIZ, 'src')

const PADRAO_SIGLA = /\bWAP\b|WAP\d|WAP-|wap\.ind/

/** Nomes internos (não são texto de tela): cabeçalho `x-wap-*`, chave `wap:*`, id/classe `wap-*`. */
const NOME_INTERNO = /^(?:x-wap-|wap:|wap-)[\w:.-]*$/

/** Arquivos/pastas fora do censo, com o motivo. */
const ISENTOS: readonly string[] = [
  'src/lib/ajuda/', // a ajuda cita a empresa de propósito (decisão da F56, 12)
  'src/lib/versoes/registry.ts', // o histórico: cada entrada é a fase em que o texto foi escrito
  'src/lib/types/database.ts', // gerado
]

/** A LISTA PERMANENTE, contada: arquivo → quantos literais da sigla ficam. */
const PERMANENTES: Readonly<Record<string, number>> = {
  'src/lib/identidade/sistema.ts': 1,
  'src/app/login/page.tsx': 1,
  'src/lib/auth/dominios-email.ts': 1,
}

const paraPosix = (c: string) => c.split('\\').join('/')

function listar(dir: string): string[] {
  const achados: string[] = []
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) {
      achados.push(...listar(caminho))
      continue
    }
    if (!/\.(ts|tsx)$/.test(nome) || /\.test\.(ts|tsx)$/.test(nome)) continue
    achados.push(caminho)
  }
  return achados
}

function casa(texto: string): boolean {
  if (NOME_INTERNO.test(texto.trim())) return false
  return PADRAO_SIGLA.test(texto)
}

type Achado = { arquivo: string; linha: number; texto: string }

function censo(): Achado[] {
  const achados: Achado[] = []
  for (const abs of listar(DIR_SRC)) {
    const arquivo = paraPosix(relative(RAIZ, abs))
    if (ISENTOS.some((p) => arquivo.startsWith(p))) continue
    for (const { linha, texto } of coletarLiterais(abs)) {
      if (casa(texto)) achados.push({ arquivo, linha, texto })
    }
  }
  return achados.sort((a, b) => (a.arquivo === b.arquivo ? a.linha - b.linha : a.arquivo < b.arquivo ? -1 : 1))
}

describe('sem-sigla: nenhuma frase de empresa com a sigla da WAP escrita em literal (F70B · decisão 9)', () => {
  it('a varredura encontra arquivos para examinar (guarda do próprio teste)', () => {
    expect(listar(DIR_SRC).length).toBeGreaterThan(300)
  })

  it('só a lista permanente contada casa o padrão da sigla — qualquer outro literal reprova', () => {
    const fora = censo().filter((a) => !(a.arquivo in PERMANENTES))
    const relatorio = fora.map((a) => `  ${a.arquivo}:${a.linha} — ${JSON.stringify(a.texto)}`).join('\n')
    expect(fora, `${fora.length} literal(is) com a sigla da WAP fora da lista permanente:\n${relatorio}`).toEqual([])
  }, 60_000)

  it('a lista permanente é EXATA: cada arquivo tem o número de literais que declara (sem entrada morta)', () => {
    const porArquivo = new Map<string, number>()
    for (const a of censo()) porArquivo.set(a.arquivo, (porArquivo.get(a.arquivo) ?? 0) + 1)
    for (const [arquivo, esperado] of Object.entries(PERMANENTES)) {
      expect(porArquivo.get(arquivo) ?? 0, `${arquivo}: literais da sigla`).toBe(esperado)
    }
  }, 60_000)

  describe('o padrão e a exclusão, em memória', () => {
    const nos = (codigo: string) =>
      literaisDoCodigo('x.tsx', codigo)
        .map((l) => l.texto)
        .filter(casa)

    it.each([
      ['a sigla como palavra', '<p>posse WAP</p>'],
      ['a máscara de exemplo', "const e = 'WAP0006026'"],
      ['o hostname de exemplo', "const h = 'WAP-NB-1234'"],
      ['o domínio da empresa', "const d = 'voce@wap.ind.br'"],
    ])('%s casa', (_nome, codigo) => {
      expect(nos(codigo)).toHaveLength(1)
    })

    it.each([
      ['o cabeçalho interno', "const h = 'x-wap-empresa'"],
      ['a chave de storage', "const k = 'wap:escopo'"],
      ['o id/classe interno', "const c = 'wap-barra-progresso'"],
      ['a palavra em comentário', '// WAP\nconst a = 1'],
      ['um identificador', 'const WAP = 1'],
      ['outra palavra que contém WAP', "const t = 'SWAPPER'"],
    ])('%s não casa', (_nome, codigo) => {
      expect(nos(codigo)).toEqual([])
    })
  })
})
