import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'
import { DOMINIOS_OPERADOR } from '@/lib/auth/dominios-email'

// OS DOMÍNIOS DE LOGIN: o TS × o BANCO (F69 · Frente B · decisão 3).
//
// Até a F69 os domínios moravam em dois lugares sem trava nenhuma entre eles: três `ilike` literais no corpo do gatilho
// `handle_new_user` e o array `DOMINIOS_OPERADOR` de `src/lib/auth/dominios-email.ts`, com o comentário "mexeu aqui, mexa
// lá também". A F69 tira a lista do corpo da função e a põe na tabela `empresa_dominios`, semeada por migration com os
// três de hoje para a empresa legada (a WAP). Esta trava, de MESA, prende as três pontas:
//
//   1. o array do TS = os domínios que a migration semeia para a legada (o espelho da WAP até a F70 — quando a tela e o
//      formulário de convite passam a ler a lista da empresa da sessão e o TS deixa de ser fonte);
//   2. a ÂNCORA certa: quem define o gatilho é `create or replace function public.handle_new_user`; a âncora ingênua
//      `function public.handle_new_user` casa também com os `revoke all on function public.handle_new_user()` da 0038, da
//      0041 e da 0057, que NÃO redefinem nada (a armadilha da ficha F69);
//   3. o corpo VIGENTE (a última redefinição, resolvida pelo `corpo-vigente.mjs`) não tem domínio literal nem `ilike`, e
//      lê a tabela.
//
// A metade de BANCO (no CI) é `supabase/tests/dominios_login.sql`: D0 (o `prosrc` vivo sem domínio literal, citando a
// tabela) e D1 (a tabela = os três da legada).

const RAIZ = process.cwd()
const PASTA = join(RAIZ, 'supabase', 'migrations')
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const MIGRATIONS = readdirSync(PASTA)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))

/** O texto sem os comentários de linha (`-- …` fora de aspas simples) — o bastante para corpos de função. */
function semComentario(sql: string): string {
  return sql
    .split('\n')
    .map((linha) => {
      let dentro = false
      for (let i = 0; i < linha.length; i++) {
        if (linha[i] === "'") dentro = !dentro
        else if (!dentro && linha[i] === '-' && linha[i + 1] === '-') return linha.slice(0, i)
      }
      return linha
    })
    .join('\n')
}

/** Os domínios que uma migration semeia em `empresa_dominios` para a empresa LEGADA (os literais `'@…'` do insert). */
function semeadosParaALegada(): { arquivo: string; dominios: string[] }[] {
  const achados: { arquivo: string; dominios: string[] }[] = []
  for (const { arquivo, sql } of MIGRATIONS) {
    const codigo = semComentario(sql)
    for (const m of codigo.matchAll(/insert\s+into\s+public\.empresa_dominios\b[\s\S]*?;/gi)) {
      const comando = m[0]
      if (!/public\.empresa_legada\(\)/.test(comando)) continue
      achados.push({ arquivo, dominios: [...comando.matchAll(/'(@[^']+)'/g)].map((d) => d[1]) })
    }
  }
  return achados
}

describe('os domínios de login: o TS espelha o seed da WAP', () => {
  it('existe UMA migration que semeia empresa_dominios para a legada, com os MESMOS domínios do TS', () => {
    const seeds = semeadosParaALegada()
    expect(seeds.map((s) => s.arquivo), 'nenhuma (ou mais de uma) migration semeia empresa_dominios para a legada').toHaveLength(1)
    expect([...seeds[0].dominios].sort()).toEqual([...DOMINIOS_OPERADOR].sort())
  })

  it('cada domínio do TS começa com @, é minúsculo e só tem [a-z0-9.-] depois dele (a forma do CHECK da tabela)', () => {
    for (const d of DOMINIOS_OPERADOR) {
      expect(d).toMatch(/^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/)
    }
  })
})

describe('o gatilho handle_new_user: a âncora e o corpo vigente', () => {
  const ANCORA = /create\s+or\s+replace\s+function\s+public\.handle_new_user\s*\(/i
  const INGENUA = /function\s+public\.handle_new_user\b/i

  it('a âncora ingênua casa com MAIS arquivos que a certa (os revokes da 0038/0041/0057) — por isso ela não serve', () => {
    const certa = MIGRATIONS.filter((m) => ANCORA.test(semComentario(m.sql))).map((m) => m.arquivo)
    const ingenua = MIGRATIONS.filter((m) => INGENUA.test(semComentario(m.sql))).map((m) => m.arquivo)
    expect(ingenua.length).toBeGreaterThan(certa.length)
    expect(ingenua).toEqual(expect.arrayContaining(['0038_revoke_execute_funcoes_gatilho.sql']))
    expect(certa).not.toContain('0038_revoke_execute_funcoes_gatilho.sql')
  })

  it('o corpo vigente vem da ÚLTIMA migration com a âncora certa', () => {
    const certa = MIGRATIONS.filter((m) => ANCORA.test(semComentario(m.sql))).map((m) => m.arquivo)
    const { arquivo } = corpoVigente('public.handle_new_user', RAIZ)
    expect(arquivo).toBe(certa[certa.length - 1])
  })

  it('o corpo vigente não tem domínio literal nem ilike, e lê a tabela empresa_dominios', () => {
    const { sql } = corpoVigente('public.handle_new_user', RAIZ)
    const codigo = semComentario(lf(sql))
    expect(codigo, 'ilike no corpo vigente do handle_new_user').not.toMatch(/\bilike\b/i)
    expect(codigo, 'domínio literal no corpo vigente do handle_new_user').not.toMatch(/@[a-z0-9-]+(\.[a-z0-9-]+)+/i)
    for (const d of DOMINIOS_OPERADOR) expect(codigo).not.toContain(d.slice(1))
    expect(codigo).toMatch(/\bpublic\.empresa_dominios\b/)
  })
})
