import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOMINIOS_OPERADOR, DOMINIOS_TEXTO } from '@/lib/auth/dominios-email'
import { emailCasaDominios, msgDominioNaoAceito, textoDosDominios } from '@/lib/auth/dominios-texto'

// F70C (09/12/2026) — O ESPELHO TS DOS DOMÍNIOS SAI DO CAMINHO DO CONVITE (PLAN-F70C §2.2, D8–D9). A lista aceita é a DA
// EMPRESA (`dominios_da_empresa`, lida no Server Component e na action para `aut.empresaId`); `dominios-email.ts` fica só
// como o retrato da WAP para a AJUDA até a F71. A trava: nenhum arquivo de `src/` fora de `src/lib/ajuda/**` e dos testes
// importa `@/lib/auth/dominios-email` — formulário, validator, action e query leem a lista da empresa.

const RAIZ = join(__dirname, '..', '..', '..')
function arquivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return arquivosDe(p)
    return /\.(ts|tsx)$/.test(n) ? [p] : []
  })
}
const IMPORTA_ESPELHO = /^\s*import[\s\S]*?from\s+['"]@\/lib\/auth\/dominios-email['"]/m

describe('o espelho TS só serve a ajuda', () => {
  it('nenhum arquivo de src/ fora da ajuda e dos testes importa @/lib/auth/dominios-email', () => {
    const fora = arquivosDe(join(RAIZ, 'src'))
      .map((p) => relative(RAIZ, p).split(sep).join('/'))
      .filter((rel) => !rel.startsWith('src/lib/ajuda/') && !/\.test\.(ts|tsx)$/.test(rel))
      .filter((rel) => IMPORTA_ESPELHO.test(readFileSync(join(RAIZ, rel), 'utf8')))
    expect(fora).toEqual([])
  })
})

describe('textoDosDominios — o texto da UI, da lista da empresa', () => {
  it('a WAP: o texto de hoje, byte a byte (o espelho deriva da mesma função)', () => {
    expect(textoDosDominios(['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'])).toBe(
      '@wap.ind.br, @stefanini.com ou @latam.stefanini.com',
    )
    expect(DOMINIOS_TEXTO).toBe(textoDosDominios(DOMINIOS_OPERADOR))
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
  it('aceita o domínio da lista, sem diferença de caixa nem espaço nas pontas', () => {
    expect(emailCasaDominios('fulano@alfa.example', ALFA)).toBe(true)
    expect(emailCasaDominios('  Fulano@ALFA.example ', ALFA)).toBe(true)
  })
  it('recusa o domínio de outra empresa, o parecido e o subdomínio fora da lista', () => {
    expect(emailCasaDominios('fulano@wap.ind.br', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@falsa-alfa.example', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@sub.alfa.example', ALFA)).toBe(false)
    expect(emailCasaDominios('fulano@alfa.example', [])).toBe(false)
  })
})
