import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  decidirConvite,
  decidirLinkDeAcesso,
  MSG_BUSCA_FALHOU,
  MSG_CONTA_DE_OUTRA_EMPRESA,
  MSG_CONTA_DA_PLATAFORMA,
  type RespostaConta,
} from '@/lib/auth/convite'
import { MSG_SO_DEV_GERE_DEV } from '@/lib/validators/admin'

// A TRAVA DO LINK DE ACESSO (F69 · Frente B · decisões 5, 6 e 01/12-1 do Johnny).
//
// Quem abre um link de RECUPERAÇÃO define a senha da CONTA INTEIRA — de todas as empresas em que ela entra. Com duas
// empresas, o admin de B que gerasse esse link para uma conta que também é de A assumiria a conta de quem é de A. A
// decisão 01/12-1: convidar quem já tem conta em outra empresa VINCULA sem link; o link de acesso de conta que também é
// de outra empresa só a PLATAFORMA gera. A decisão é tirada da RESPOSTA DO BANCO (`conta_por_email`) por um módulo puro
// — e a falha da leitura RECUSA (falha fechada).
//
// Duas metades: (1) o comportamento do módulo, caso a caso (a tabela-verdade do PLAN-F69 §4); (2) a fonte das actions:
// o único `generateLink({ type: 'recovery'` mora numa função que só recebe uma decisão do módulo, e os dois caminhos que
// a chamam tiram a decisão da busca no banco ANTES.

const base: RespostaConta = {
  existe: true,
  contaId: '00000000-0000-4000-8000-00000000f691',
  membroAqui: true,
  papelAqui: 'operador',
  ativoAqui: true,
  perfilArquivado: false,
  temOutraEmpresa: false,
  alvoPlataforma: false,
  nuncaEntrou: false,
  dominioAceitoAqui: true,
  souDevAqui: false,
  souPlataforma: false,
}
const nova: RespostaConta = { ...base, existe: false, contaId: null, membroAqui: false, papelAqui: null, ativoAqui: null, nuncaEntrou: null }

describe('decidirConvite — a tabela-verdade do convite', () => {
  it('a busca falhou → recusa (falha fechada)', () => {
    expect(decidirConvite(null, 'operador')).toEqual({ caminho: 'recusar', mensagem: MSG_BUSCA_FALHOU })
  })
  it('cargo dev pedido por quem não é dev desta empresa → recusa', () => {
    expect(decidirConvite(nova, 'dev')).toEqual({ caminho: 'recusar', mensagem: MSG_SO_DEV_GERE_DEV })
    expect(decidirConvite({ ...nova, souDevAqui: true }, 'dev').caminho).toBe('convidar')
  })
  it('conta nova com domínio aceito aqui → convidar (link de convite + vínculo)', () => {
    expect(decidirConvite(nova, 'operador')).toEqual({ caminho: 'convidar' })
  })
  it('conta nova com domínio NÃO aceito aqui → recusa ANTES de criar a conta', () => {
    const d = decidirConvite({ ...nova, dominioAceitoAqui: false }, 'operador')
    expect(d.caminho).toBe('recusar')
  })
  it('conta da plataforma → recusa, salvo a plataforma', () => {
    expect(decidirConvite({ ...base, alvoPlataforma: true }, 'operador')).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DA_PLATAFORMA })
    expect(decidirConvite({ ...base, alvoPlataforma: true, souPlataforma: true }, 'operador').caminho).toBe('link')
  })
  it('conta apagada (perfil arquivado) → recusa', () => {
    expect(decidirConvite({ ...base, perfilArquivado: true }, 'operador').caminho).toBe('recusar')
  })
  it('conta só desta empresa → link de recuperação, cargo intocado; desativada leva aviso', () => {
    expect(decidirConvite(base, 'admin')).toEqual({ caminho: 'link', contaId: base.contaId })
    const d = decidirConvite({ ...base, ativoAqui: false }, 'admin')
    expect(d.caminho).toBe('link')
    expect(d.caminho === 'link' && d.aviso).toBeTruthy()
  })
  it('alvo dev desta empresa → só um dev desta empresa gera o link', () => {
    expect(decidirConvite({ ...base, papelAqui: 'dev' }, 'operador')).toEqual({ caminho: 'recusar', mensagem: MSG_SO_DEV_GERE_DEV })
    expect(decidirConvite({ ...base, papelAqui: 'dev', souDevAqui: true }, 'operador').caminho).toBe('link')
  })
  it('conta desta E de outra empresa → link RECUSADO, salvo a plataforma (01/12-1)', () => {
    expect(decidirConvite({ ...base, temOutraEmpresa: true }, 'operador')).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DE_OUTRA_EMPRESA })
    expect(decidirConvite({ ...base, temOutraEmpresa: true, souPlataforma: true }, 'operador').caminho).toBe('link')
  })
  it('conta SÓ de outra empresa → vincular sem link (01/12-1)', () => {
    expect(decidirConvite({ ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: true }, 'consulta'))
      .toEqual({ caminho: 'vincular-sem-link', contaId: base.contaId })
  })
  it('conta só de outra empresa com domínio NÃO aceito aqui → recusa', () => {
    const d = decidirConvite({ ...base, membroAqui: false, papelAqui: null, temOutraEmpresa: true, dominioAceitoAqui: false }, 'consulta')
    expect(d.caminho).toBe('recusar')
  })
  it('conta sem vínculo nenhum → vincular e gerar o link (decisão 6)', () => {
    expect(decidirConvite({ ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: false }, 'operador'))
      .toEqual({ caminho: 'vincular-e-link', contaId: base.contaId })
  })
})

describe('decidirLinkDeAcesso — o "Gerar novo link de acesso" da linha', () => {
  it('a busca falhou → recusa', () => {
    expect(decidirLinkDeAcesso(null)).toEqual({ caminho: 'recusar', mensagem: MSG_BUSCA_FALHOU })
  })
  it('sem conta, ou não é desta empresa → recusa', () => {
    expect(decidirLinkDeAcesso(nova).caminho).toBe('recusar')
    expect(decidirLinkDeAcesso({ ...base, membroAqui: false, temOutraEmpresa: true }).caminho).toBe('recusar')
  })
  it('conta de outra empresa também → recusa, salvo a plataforma', () => {
    expect(decidirLinkDeAcesso({ ...base, temOutraEmpresa: true })).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DE_OUTRA_EMPRESA })
    expect(decidirLinkDeAcesso({ ...base, temOutraEmpresa: true, souPlataforma: true }).caminho).toBe('link')
  })
  it('alvo dev → só dev desta empresa; plataforma → só a plataforma', () => {
    expect(decidirLinkDeAcesso({ ...base, papelAqui: 'dev' }).caminho).toBe('recusar')
    expect(decidirLinkDeAcesso({ ...base, alvoPlataforma: true, papelAqui: 'dev', souDevAqui: true }).caminho).toBe('recusar')
  })
  it('conta só desta empresa → link', () => {
    expect(decidirLinkDeAcesso(base)).toEqual({ caminho: 'link', contaId: base.contaId })
  })
})

describe('a fonte das actions: o link de recuperação só sai com a decisão do módulo', () => {
  const fonte = readFileSync(join(process.cwd(), 'src', 'lib', 'actions', 'admin.ts'), 'utf8')
  /** O texto da função `nome` (do `function nome(` até a próxima função de topo). */
  const funcao = (nome: string) => {
    const i = fonte.search(new RegExp(String.raw`(export )?(async )?function ${nome}\(`))
    if (i < 0) throw new Error(`não achei a função ${nome}`)
    const j = fonte.slice(i + 1).search(/\n(export )?(async )?function |\n\/\/ ----/)
    return j < 0 ? fonte.slice(i) : fonte.slice(i, i + 1 + j)
  }

  it("existe UM generateLink({ type: 'recovery' }) e ele mora em gerarLinkDeRecuperacao", () => {
    expect([...fonte.matchAll(/type:\s*'recovery'/g)]).toHaveLength(1)
    expect(funcao('gerarLinkDeRecuperacao')).toMatch(/type:\s*'recovery'/)
  })

  it('gerarLinkDeRecuperacao só aceita uma decisão COM link do módulo (o tipo no parâmetro)', () => {
    expect(funcao('gerarLinkDeRecuperacao')).toMatch(/decisao:\s*DecisaoComLink/)
  })

  it('os dois caminhos tiram a decisão da busca no banco ANTES do link', () => {
    for (const [acao, decisor] of [['convidarUsuario', 'decidirConvite'], ['gerarLinkDeAcesso', 'decidirLinkDeAcesso']] as const) {
      const corpo = funcao(acao)
      const busca = corpo.indexOf('contaPorEmail(')
      const decide = corpo.indexOf(`${decisor}(`)
      const link = corpo.indexOf('gerarLinkDeRecuperacao(')
      expect(busca, `${acao}: sem a busca no banco`).toBeGreaterThan(-1)
      expect(decide, `${acao}: sem a decisão do módulo`).toBeGreaterThan(busca)
      expect(link, `${acao}: o link vem antes da decisão`).toBeGreaterThan(decide)
    }
  })

  it('a falha da busca vira null na decisão (que recusa) — não há outro caminho até o link', () => {
    for (const acao of ['convidarUsuario', 'gerarLinkDeAcesso']) {
      expect(funcao(acao)).toMatch(/catch[\s\S]{0,400}?(resposta|busca)\s*=\s*null/)
    }
    expect(fonte).not.toMatch(/perfilPorEmail\(/)
  })
})
