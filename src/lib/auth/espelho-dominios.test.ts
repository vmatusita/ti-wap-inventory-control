import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emailCasaDominios, msgDominioNaoAceito, textoDosDominios } from '@/lib/auth/dominios-texto'
import { coletarLiterais } from '@/lib/varredura/literais'

// F71 (09/12/2026 · PLAN-F71 decisão 13; decisão 09/12-6 do Johnny) — O ESPELHO TS DOS DOMÍNIOS SAIU DO REPOSITÓRIO.
//
// Até a F70C, `src/lib/auth/dominios-email.ts` guardava os três domínios da WAP como o "retrato para a ajuda". A lista de
// login é a DA EMPRESA (`empresa_dominios`, lida por `dominios_da_empresa`, 0244 — a aba "Domínios" de Administração ›
// Usuários); a ajuda passou a apontar para a aba em vez de repetir uma lista fixa. Esta trava segura a ausência:
//   1. o arquivo não existe;
//   2. nenhum arquivo de `src/` (teste incluído) o importa;
//   3. nenhum LITERAL de `src/` fora de teste carrega um domínio de login real, salvo a lista CONTADA abaixo (o molde de
//      `PERMANENTES` de `sem-sigla.test.ts`: número exato, só encolhe).
// A ponte seed × banco (o que as migrations semeiam para a WAP × o D1 de `dominios_login.sql`) é
// `src/lib/validators/dominios-sql.test.ts`.

const RAIZ = join(__dirname, '..', '..', '..')
const ESPELHO = 'src/lib/auth/dominios-email.ts'
const IMPORTA_ESPELHO = /^\s*import[\s\S]*?from\s+['"]@\/lib\/auth\/dominios-email['"]/m
const DOMINIO_REAL = /wap\.ind\.br|stefanini\.com/i

/** Os literais com domínio real que ficam, CONTADOS (arquivo → nº de literais), com o motivo. */
const DOMINIOS_PERMANENTES: Readonly<Record<string, number>> = {
  // o placeholder do campo "E-mail" da tela sem sessão (as telas sem sessão com a marca da WAP até a F73B: 08/12-4, 11/12-1)
  'src/app/login/page.tsx': 1,
  // o histórico: a entrada de 22/07/2026 que anunciou os domínios da Stefanini (entrada antiga não se reescreve)
  'src/lib/versoes/registry.ts': 2,
}

function arquivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return arquivosDe(p)
    return /\.(ts|tsx)$/.test(n) ? [p] : []
  })
}
const relativo = (p: string) => relative(RAIZ, p).split(sep).join('/')
const ehTeste = (rel: string) => /\.test\.(ts|tsx)$/.test(rel)

function literaisComDominioReal(): Map<string, number> {
  const porArquivo = new Map<string, number>()
  for (const abs of arquivosDe(join(RAIZ, 'src'))) {
    const rel = relativo(abs)
    if (ehTeste(rel) || rel === 'src/lib/types/database.ts') continue
    for (const { texto } of coletarLiterais(abs)) {
      if (DOMINIO_REAL.test(texto)) porArquivo.set(rel, (porArquivo.get(rel) ?? 0) + 1)
    }
  }
  return porArquivo
}

describe('o espelho TS dos domínios saiu do repositório (F71 · decisão 13)', () => {
  it(`${ESPELHO} não existe`, () => {
    expect(existsSync(join(RAIZ, ESPELHO))).toBe(false)
  })

  it('nenhum arquivo de src/ (teste incluído) importa @/lib/auth/dominios-email', () => {
    const fora = arquivosDe(join(RAIZ, 'src'))
      .map(relativo)
      .filter((rel) => IMPORTA_ESPELHO.test(readFileSync(join(RAIZ, rel), 'utf8')))
    expect(fora).toEqual([])
  })

  it('nenhum literal de src/ fora de teste carrega um domínio de login real, fora da lista contada', () => {
    const achados = literaisComDominioReal()
    const fora = [...achados.entries()].filter(([arquivo]) => !(arquivo in DOMINIOS_PERMANENTES))
    expect(fora, 'literais com domínio real fora da lista contada').toEqual([])
  }, 60_000)

  it('a lista contada é EXATA (sem entrada morta)', () => {
    const achados = literaisComDominioReal()
    for (const [arquivo, n] of Object.entries(DOMINIOS_PERMANENTES)) {
      expect(achados.get(arquivo) ?? 0, `${arquivo}: literais com domínio real`).toBe(n)
    }
  }, 60_000)
})

describe('textoDosDominios — o texto da UI, da lista da empresa', () => {
  it('a WAP: o texto de hoje, byte a byte (a lista vem do banco, na ordem da 0244)', () => {
    expect(textoDosDominios(['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'])).toBe(
      '@wap.ind.br, @stefanini.com ou @latam.stefanini.com',
    )
  })
  it('a Empresa Alfa (fictícia): um domínio só; dois; nenhum', () => {
    expect(textoDosDominios(['@alfa.example'])).toBe('@alfa.example')
    expect(textoDosDominios(['@alfa.example', '@alfa2.example'])).toBe('@alfa.example ou @alfa2.example')
    expect(textoDosDominios([])).toBe('')
  })
  it('a frase do convite recusado, nas duas empresas', () => {
    expect(msgDominioNaoAceito(textoDosDominios(['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com']))).toBe(
      'Só e-mails @wap.ind.br, @stefanini.com ou @latam.stefanini.com podem ser convidados.',
    )
    expect(msgDominioNaoAceito('@alfa.example')).toBe('Só e-mails @alfa.example podem ser convidados.')
  })
})

describe('emailCasaDominios — o mesmo casamento de email_casa_dominio (sufixo exato com o @)', () => {
  const ALFA = ['@alfa.example']
  const WAP = ['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com']
  it('aceita o domínio da lista, sem diferença de caixa nem espaço nas pontas', () => {
    expect(emailCasaDominios('fulano@alfa.example', ALFA)).toBe(true)
    expect(emailCasaDominios('  Fulano@ALFA.example ', ALFA)).toBe(true)
    expect(emailCasaDominios('  ANA@WAP.IND.BR ', WAP)).toBe(true)
    expect(emailCasaDominios('carla@latam.stefanini.com', WAP)).toBe(true)
  })
  it('recusa o domínio de outra empresa, o parecido e o subdomínio fora da lista', () => {
    expect(emailCasaDominios('fulano@wap.ind.br', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@falsa-alfa.example', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@sub.alfa.example', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@alfa.example', [])).toBe(false)
  })
  // Os casos de `dominios-email.test.ts` (apagado com o espelho na F71), agora contra a lista explícita da WAP:
  it('recusa domínio de fora, sufixo parecido, domínio vizinho, domínio no meio e subdomínio não listado', () => {
    for (const email of [
      'dora@gmail.com',
      '',
      'eva@fake-stefanini.com',
      'eva@meuwap.ind.br',
      'gil@stefanini.com.br',
      'ian@latam.stefanini.com.mx',
      'joao@wap.ind.br.exemplo.com',
      'kim@br.stefanini.com',
    ]) {
      expect(emailCasaDominios(email, WAP), email).toBe(false)
    }
  })
})
