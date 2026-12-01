import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BAN_INDEFINIDO, decidirLoginNoAuth } from '@/lib/auth/conta-compartilhada'

// A TRAVA DO BLOQUEIO DE LOGIN (F69 · Frente B · decisão 9 e 01/12-2 do Johnny).
//
// O ban do Supabase Auth é da CONTA, não da empresa: até a F69, desativar alguém na empresa A banía a conta e trancava a
// pessoa fora da empresa B. A decisão 01/12-2: desativar vale só na empresa; o ban entra apenas quando a conta fica sem
// NENHUM vínculo ativo, em empresa nenhuma, e sai quando o primeiro volta (reativação ou vínculo novo). Quem sabe disso
// é o BANCO (as RPCs `definir_situacao_na_empresa` e `vincular_conta` devolvem o "tinha" e o "tem", na mesma transação,
// sob a trava por conta); o app só executa. Sem a resposta, NÃO bane (banir sem saber trancaria a pessoa fora das
// outras empresas).

describe('decidirLoginNoAuth — banir só sem vínculo ativo; desbanir só quem não tinha nenhum', () => {
  it('desativou e a conta ficou sem vínculo ativo → banir', () => {
    expect(decidirLoginNoAuth('desativou', { tinhaVinculoAtivo: true, temVinculoAtivo: false })).toMatchObject({ acao: 'banir', falha: false })
  })
  it('desativou mas a conta ainda entra em outra empresa → nada', () => {
    expect(decidirLoginNoAuth('desativou', { tinhaVinculoAtivo: true, temVinculoAtivo: true })).toMatchObject({ acao: 'nada', falha: false })
  })
  it('reativou uma conta que não tinha vínculo ativo nenhum → desbanir', () => {
    expect(decidirLoginNoAuth('reativou', { tinhaVinculoAtivo: false, temVinculoAtivo: true })).toMatchObject({ acao: 'desbanir' })
  })
  it('reativou uma conta que já entrava em outra empresa → nada (ela não estava banida)', () => {
    expect(decidirLoginNoAuth('reativou', { tinhaVinculoAtivo: true, temVinculoAtivo: true })).toMatchObject({ acao: 'nada' })
  })
  it('vínculo novo numa conta sem vínculo ativo → desbanir; com vínculo ativo → nada', () => {
    expect(decidirLoginNoAuth('vinculou', { tinhaVinculoAtivo: false, temVinculoAtivo: true })).toMatchObject({ acao: 'desbanir' })
    expect(decidirLoginNoAuth('vinculou', { tinhaVinculoAtivo: true, temVinculoAtivo: true })).toMatchObject({ acao: 'nada' })
  })
  it('sem a resposta do banco → nada, e marca a falha (nunca bane às cegas)', () => {
    for (const ev of ['desativou', 'reativou', 'vinculou'] as const) {
      expect(decidirLoginNoAuth(ev, null)).toMatchObject({ acao: 'nada', falha: true })
    }
  })
  it('o ban "para sempre" é 876000h (o formato do Auth não tem dias)', () => {
    expect(BAN_INDEFINIDO).toBe('876000h')
  })
})

describe('a fonte das actions: o ban só sai com a decisão do módulo', () => {
  const fonte = readFileSync(join(process.cwd(), 'src', 'lib', 'actions', 'admin.ts'), 'utf8')
  const funcao = (nome: string) => {
    const i = fonte.search(new RegExp(String.raw`(export )?(async )?function ${nome}\(`))
    if (i < 0) throw new Error(`não achei a função ${nome}`)
    const j = fonte.slice(i + 1).search(/\n(export )?(async )?function |\n\/\/ ----/)
    return j < 0 ? fonte.slice(i) : fonte.slice(i, i + 1 + j)
  }

  it('ban_duration e updateUserById aparecem UMA vez em actions/admin.ts, dentro de aplicarLoginNoAuth', () => {
    expect([...fonte.matchAll(/ban_duration/g)]).toHaveLength(1)
    expect([...fonte.matchAll(/updateUserById\(/g)]).toHaveLength(1)
    const f = funcao('aplicarLoginNoAuth')
    expect(f).toMatch(/ban_duration/)
    expect(f).toMatch(/decisao:\s*DecisaoLogin/)
    expect(f, 'aplicarLoginNoAuth tem de sair sem chamar o Auth quando a decisão é nada').toMatch(/acao\s*===\s*'nada'[\s\S]{0,80}return/)
  })

  it('todo aplicarLoginNoAuth recebe uma decisão tirada da resposta do banco, na mesma função', () => {
    const chamadores = ['definirStatusUsuario', 'convidarUsuario']
    for (const acao of chamadores) {
      const corpo = funcao(acao)
      const decide = corpo.indexOf('decidirLoginNoAuth(')
      const aplica = corpo.indexOf('aplicarLoginNoAuth(')
      expect(decide, `${acao}: sem decidirLoginNoAuth`).toBeGreaterThan(-1)
      expect(aplica, `${acao}: aplicarLoginNoAuth antes da decisão`).toBeGreaterThan(decide)
    }
    // e ninguém mais chama aplicarLoginNoAuth
    const todas = [...fonte.matchAll(/aplicarLoginNoAuth\(/g)].length
    expect(todas).toBe(1 + chamadores.length)
  })

  it('a desativação passa pela RPC que responde o tinha/tem (definir_situacao_na_empresa)', () => {
    expect(funcao('definirStatusUsuario')).toMatch(/'definir_situacao_na_empresa'/)
  })
})
