import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BAN_INDEFINIDO, decidirLoginNoAuth, respostaDeVinculos } from '@/lib/auth/conta-compartilhada'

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

describe('respostaDeVinculos — a linha do banco → a resposta (estrita; falta de booleano NUNCA vira ban)', () => {
  it('a linha certa vira o objeto exato', () => {
    expect(respostaDeVinculos({ tinha_vinculo_ativo: true, tem_vinculo_ativo: false })).toEqual({ tinhaVinculoAtivo: true, temVinculoAtivo: false })
    expect(respostaDeVinculos({ tinha_vinculo_ativo: false, tem_vinculo_ativo: true, tem_outra_empresa: true })).toEqual({
      tinhaVinculoAtivo: false,
      temVinculoAtivo: true,
      temOutraEmpresa: true,
    })
  })
  it('campo ausente, nulo, trocado ou de outro tipo → null', () => {
    for (const ruim of [
      null,
      undefined,
      'x',
      [],
      {},
      { tinha_vinculo_ativo: true },
      { tem_vinculo_ativo: false },
      { tinha_vinculo_ativo: null, tem_vinculo_ativo: false },
      { tinha_vinculo_ativo: 'true', tem_vinculo_ativo: false },
      { tinha_vinculo_ativo: 1, tem_vinculo_ativo: 0 },
      { tinhaVinculoAtivo: true, temVinculoAtivo: false },
      { tinha_vinculo_ativo: true, tem_vinculo_ativo: false, tem_outra_empresa: 'sim' },
      { tinha_vinculo_ativo: true, tem_vinculo_ativo: false, tem_outra_empresa: null },
    ]) {
      expect(respostaDeVinculos(ruim), JSON.stringify(ruim)).toBeNull()
    }
  })
  it('linha malformada → a decisão falha FECHADA (nada, com falha), nunca banir', () => {
    expect(decidirLoginNoAuth('desativou', respostaDeVinculos({ tem_vinculo_ativo: undefined }))).toEqual({ acao: 'nada', falha: true })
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
    // F70C: o "Tirar da empresa" é o 3º chamador (o login segue a regra do desativar — PLAN-F70C D11)
    const chamadores = ['definirStatusUsuario', 'convidarUsuario', 'tirarDaEmpresa']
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

  it('aplicarLoginNoAuth mapeia a decisão assim: banir → BAN_INDEFINIDO, qualquer outra → none (o ternário não se inverte)', () => {
    // F70C (ajuste declarado): a escrita mora no `escrever(bloquear)` da reconciliação — `bloquear` é `decisao.acao === 'banir'`
    // na 1ª escrita (`reconciliarLogin`, login-desejado.ts) e o desejado RELIDO do banco nas seguintes
    expect(funcao('aplicarLoginNoAuth')).toMatch(/ban_duration:\s*bloquear\s*\?\s*BAN_INDEFINIDO\s*:\s*'none'/)
    expect(funcao('aplicarLoginNoAuth')).toMatch(/reconciliarLogin\(/)
  })

  it('todo decidirLoginNoAuth(evento, X) recebe como X um identificador tirado de respostaDeVinculos — nunca um literal', () => {
    const chamadas = [...fonte.matchAll(/decidirLoginNoAuth\(([^,()]*(?:\([^)]*\))?[^,()]*),\s*([^)]*)\)/g)]
    expect(chamadas.length).toBeGreaterThanOrEqual(2)
    for (const c of chamadas) {
      const arg = c[2]!.trim()
      const dona = ['convidarUsuario', 'definirStatusUsuario', 'tirarDaEmpresa'].map(funcao).find((f) => f.includes(c[0]))
      expect(dona, `a chamada ${c[0]} está fora das três actions conhecidas`).toBeTruthy()
      // F70C (ajuste declarado): o "Tirar da empresa" passa a resposta INLINE — `respostaDeVinculos(<a linha da RPC>)`
      if (arg.startsWith('respostaDeVinculos(')) {
        expect(dona).toMatch(/'tirar_da_empresa'/)
        continue
      }
      expect(arg, `2º argumento de decidirLoginNoAuth: ${arg}`).toMatch(/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)?$/)
      if (arg.includes('.')) {
        // v.resposta: o v vem de vincularNaEmpresa, que monta a resposta por respostaDeVinculos
        expect(arg).toBe('v.resposta')
        expect(dona).toMatch(/vincularNaEmpresa\(/)
        expect(funcao('vincularNaEmpresa')).toMatch(/respostaDeVinculos\(/)
      } else {
        expect(dona, `${arg} não é atribuído de respostaDeVinculos( na mesma função`).toMatch(
          new RegExp(String.raw`\b${arg}\b[^\n]*=\s*respostaDeVinculos\(`),
        )
      }
    }
  })

  it('o literal do ban (876000h) só existe em conta-compartilhada.ts — o resto de src/ importa BAN_INDEFINIDO', () => {
    const achados: string[] = []
    const varrer = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name)
        if (e.isDirectory()) varrer(p)
        else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.(ts|tsx)$/.test(e.name) && e.name !== 'conta-compartilhada.ts') {
          if (readFileSync(p, 'utf8').includes('876000h')) achados.push(p)
        }
      }
    }
    varrer(join(process.cwd(), 'src'))
    expect(achados).toEqual([])
    const dev = readFileSync(join(process.cwd(), 'src', 'lib', 'actions', 'dev.ts'), 'utf8')
    expect(dev).toMatch(/ban_duration:\s*BAN_INDEFINIDO/)
  })
})

describe('os avisos de repetição — "tente de novo" não refaz a chamada ao Auth (a action sai cedo quando o estado não mudou)', () => {
  const fonte = readFileSync(join(process.cwd(), 'src', 'lib', 'actions', 'admin.ts'), 'utf8')
  const i = fonte.search(/export async function definirStatusUsuario\(/)
  const corpo = fonte.slice(i, fonte.indexOf('// ---- Filiais ----'))
  const desbloqueio = fonte.slice(fonte.indexOf('const MSG_DESBLOQUEIO_PENDENTE'), fonte.indexOf('const MSG_DESBLOQUEIO_PENDENTE') + 400)

  it('nenhum aviso manda só "tentar de novo" / "reativar de novo" / "desativar de novo"', () => {
    for (const texto of [corpo, desbloqueio]) {
      expect(texto).not.toMatch(/[Tt]ente (reativar |desativar )?de novo/)
      expect(texto).not.toMatch(/tente de novo\./)
    }
  })
  it('manda a ação que funciona: o par desativar+reativar refaz a chamada ao Auth', () => {
    expect(corpo).toMatch(/Reative e desative de novo para reaplicar o bloqueio/)
    expect(corpo).toMatch(/desative e reative de novo para refazer o desbloqueio/)
    expect(desbloqueio).toMatch(/desative e reative/)
  })
})
