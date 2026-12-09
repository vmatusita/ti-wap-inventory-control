import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  decidirConvite,
  decidirLinkDeAcesso,
  respostaDeConta,
  MSG_VINCULADO_SEM_LINK,
  MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU,
  MSG_CONTA_APAGADA,
  MSG_NAO_E_DESTA_EMPRESA,
  MSG_BUSCA_FALHOU,
  MSG_CONTA_DE_OUTRA_EMPRESA,
  MSG_CONTA_DA_PLATAFORMA,
  type RespostaConta,
} from '@/lib/auth/convite'
import { msgDominioNaoAceito } from '@/lib/auth/dominios-texto'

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

// F70C: a frase da recusa por domínio cita a lista DA EMPRESA do convite, que o chamador passa (`textoDosDominios`).
const TEXTO_DOMINIOS = '@alfa.example'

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
    expect(decidirConvite(null, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_BUSCA_FALHOU })
  })
  it('cargo dev pedido → recusa SEMPRE, inclusive pela plataforma e por dev desta empresa (F69B)', () => {
    const frase = { caminho: 'recusar', mensagem: 'O cargo Desenvolvedor não se concede a usuários de uma empresa.' }
    expect(decidirConvite(nova, 'dev', TEXTO_DOMINIOS)).toEqual(frase)
    expect(decidirConvite({ ...nova, souDevAqui: true }, 'dev', TEXTO_DOMINIOS)).toEqual(frase)
    expect(decidirConvite({ ...nova, souPlataforma: true, souDevAqui: true }, 'dev', TEXTO_DOMINIOS)).toEqual(frase)
  })
  it('conta nova com domínio aceito aqui → convidar (link de convite + vínculo)', () => {
    expect(decidirConvite(nova, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'convidar' })
  })
  it('conta nova com domínio NÃO aceito aqui → recusa ANTES de criar a conta', () => {
    const d = decidirConvite({ ...nova, dominioAceitoAqui: false }, 'operador', TEXTO_DOMINIOS)
    expect(d.caminho).toBe('recusar')
  })
  it('conta da plataforma → recusa SEMPRE, nem a plataforma a gere (F69B)', () => {
    const frase = { caminho: 'recusar', mensagem: 'Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.' }
    expect(MSG_CONTA_DA_PLATAFORMA).toBe(frase.mensagem)
    expect(decidirConvite({ ...base, alvoPlataforma: true }, 'operador', TEXTO_DOMINIOS)).toEqual(frase)
    expect(decidirConvite({ ...base, alvoPlataforma: true, souPlataforma: true }, 'operador', TEXTO_DOMINIOS)).toEqual(frase)
  })
  it('conta apagada (perfil arquivado) → recusa', () => {
    expect(decidirConvite({ ...base, perfilArquivado: true }, 'operador', TEXTO_DOMINIOS).caminho).toBe('recusar')
  })
  it('conta só desta empresa → link de recuperação, cargo intocado; desativada leva aviso', () => {
    expect(decidirConvite(base, 'admin', TEXTO_DOMINIOS)).toEqual({ caminho: 'link', contaId: base.contaId })
    const d = decidirConvite({ ...base, ativoAqui: false }, 'admin', TEXTO_DOMINIOS)
    expect(d.caminho).toBe('link')
    expect(d.caminho === 'link' && d.aviso).toBeTruthy()
  })
  it('alvo com o cargo dev nesta empresa (a conta do suporte, só na janela antes da 0230) → recusa para TODOS, o dev incluído', () => {
    // F69B (app-5): a conta do suporte não é gerida por empresa (a frase da 0228). Na F22, "só um dev desta empresa gera o link".
    expect(decidirConvite({ ...base, papelAqui: 'dev' }, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DA_PLATAFORMA })
    expect(decidirConvite({ ...base, papelAqui: 'dev', souDevAqui: true }, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DA_PLATAFORMA })
  })
  it('conta desta E de outra empresa → link RECUSADO, salvo a plataforma (01/12-1)', () => {
    expect(decidirConvite({ ...base, temOutraEmpresa: true }, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DE_OUTRA_EMPRESA })
    expect(decidirConvite({ ...base, temOutraEmpresa: true, souPlataforma: true }, 'operador', TEXTO_DOMINIOS).caminho).toBe('link')
  })
  it('conta SÓ de outra empresa → vincular sem link (01/12-1)', () => {
    expect(decidirConvite({ ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: true }, 'consulta', TEXTO_DOMINIOS))
      .toEqual({ caminho: 'vincular-sem-link', contaId: base.contaId, nuncaEntrou: false })
  })
  it('conta só de outra empresa com domínio NÃO aceito aqui → recusa', () => {
    const d = decidirConvite({ ...base, membroAqui: false, papelAqui: null, temOutraEmpresa: true, dominioAceitoAqui: false }, 'consulta', TEXTO_DOMINIOS)
    expect(d.caminho).toBe('recusar')
  })
  it('conta sem vínculo nenhum → vincular e gerar o link (decisão 6)', () => {
    expect(decidirConvite({ ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: false }, 'operador', TEXTO_DOMINIOS))
      .toEqual({ caminho: 'vincular-e-link', contaId: base.contaId, nuncaEntrou: false })
  })
})

describe('a ordem das recusas — o domínio ANTES de qualquer frase sobre o estado da conta em outra empresa', () => {
  const fora = { ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: true, dominioAceitoAqui: false }
  it('convite: plataforma, arquivada ou de outra empresa, mas domínio não aceito aqui → só "domínio não aceito"', () => {
    const esperado = { caminho: 'recusar', mensagem: msgDominioNaoAceito(TEXTO_DOMINIOS) }
    expect(decidirConvite({ ...fora, alvoPlataforma: true }, 'operador', TEXTO_DOMINIOS)).toEqual(esperado)
    expect(decidirConvite({ ...fora, perfilArquivado: true }, 'operador', TEXTO_DOMINIOS)).toEqual(esperado)
    expect(decidirConvite(fora, 'operador', TEXTO_DOMINIOS)).toEqual(esperado)
  })
  it('convite: com domínio aceito, as frases de estado voltam (plataforma e arquivada)', () => {
    expect(decidirConvite({ ...fora, dominioAceitoAqui: true, alvoPlataforma: true }, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_DA_PLATAFORMA })
    expect(decidirConvite({ ...fora, dominioAceitoAqui: true, perfilArquivado: true }, 'operador', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: MSG_CONTA_APAGADA })
  })
  it('link de acesso: quem não é desta empresa só ouve "não é usuária desta empresa", sem revelar plataforma/arquivada', () => {
    const esperado = { caminho: 'recusar', mensagem: MSG_NAO_E_DESTA_EMPRESA }
    expect(decidirLinkDeAcesso({ ...fora, alvoPlataforma: true })).toEqual(esperado)
    expect(decidirLinkDeAcesso({ ...fora, perfilArquivado: true })).toEqual(esperado)
  })
})

describe('nunca_entrou — a conta de outra empresa que ainda nunca entrou', () => {
  const soOutra = { ...base, membroAqui: false, papelAqui: null, ativoAqui: null, temOutraEmpresa: true }
  it('a decisão carrega o nuncaEntrou', () => {
    expect(decidirConvite({ ...soOutra, nuncaEntrou: true }, 'consulta', TEXTO_DOMINIOS)).toEqual({ caminho: 'vincular-sem-link', contaId: base.contaId, nuncaEntrou: true })
    expect(decidirConvite({ ...soOutra, nuncaEntrou: null }, 'consulta', TEXTO_DOMINIOS)).toMatchObject({ nuncaEntrou: false })
  })
  it('a frase para quem nunca entrou NÃO diz "entra com a senha que já usa"', () => {
    expect(MSG_VINCULADO_SEM_LINK).toMatch(/senha que já usa/)
    expect(MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU).not.toMatch(/senha que já usa/)
    expect(MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU).toMatch(/nunca entrou/)
    expect(MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU).toMatch(/link de convite/)
  })
  it('a action escolhe a frase pelo nuncaEntrou da decisão (a fonte)', () => {
    const f = readFileSync(join(process.cwd(), 'src', 'lib', 'actions', 'admin.ts'), 'utf8')
    expect(f).toMatch(/decisao\.nuncaEntrou \? MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU : MSG_VINCULADO_SEM_LINK/)
  })
})

describe('respostaDeConta — a linha de conta_por_email → RespostaConta (estrita)', () => {
  const linha = {
    existe: true,
    conta_id: base.contaId,
    membro_aqui: true,
    papel_aqui: 'operador',
    ativo_aqui: true,
    perfil_arquivado: false,
    tem_outra_empresa: false,
    alvo_plataforma: false,
    nunca_entrou: false,
    dominio_aceito_aqui: true,
    sou_dev_aqui: false,
    sou_plataforma: false,
  }
  it('a linha certa vira exatamente o objeto esperado', () => {
    expect(respostaDeConta(linha)).toEqual(base)
  })
  it('conta inexistente (ids e situação nulos) é uma resposta válida', () => {
    expect(respostaDeConta({ ...linha, existe: false, conta_id: null, papel_aqui: null, ativo_aqui: null, nunca_entrou: null, membro_aqui: false })).toEqual(nova)
  })
  it('campo ausente, nulo, trocado ou de tipo errado → null (a decisão recusa)', () => {
    expect(respostaDeConta(null)).toBeNull()
    expect(respostaDeConta('x')).toBeNull()
    expect(respostaDeConta({})).toBeNull()
    for (const k of ['existe', 'membro_aqui', 'perfil_arquivado', 'tem_outra_empresa', 'alvo_plataforma', 'dominio_aceito_aqui', 'sou_dev_aqui', 'sou_plataforma']) {
      expect(respostaDeConta({ ...linha, [k]: null }), `${k} nulo`).toBeNull()
      expect(respostaDeConta({ ...linha, [k]: 'true' }), `${k} texto`).toBeNull()
      const sem: Record<string, unknown> = { ...linha }
      delete sem[k]
      expect(respostaDeConta(sem), `${k} ausente`).toBeNull()
    }
    expect(respostaDeConta({ ...linha, papel_aqui: 'chefe' })).toBeNull()
    expect(respostaDeConta({ ...linha, conta_id: 7 })).toBeNull()
    expect(respostaDeConta({ ...linha, membro_aqui: undefined })).toBeNull()
  })
  it('resposta nula → decidirConvite e decidirLinkDeAcesso recusam (falha fechada)', () => {
    expect(decidirConvite(respostaDeConta({}), 'operador', TEXTO_DOMINIOS).caminho).toBe('recusar')
    expect(decidirLinkDeAcesso(respostaDeConta({})).caminho).toBe('recusar')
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

  it('gerarLinkDeRecuperacao( tem exatamente DOIS chamadores em src/ (convidarUsuario e gerarLinkDeAcesso), além da definição', () => {
    const arquivos: string[] = []
    for (const p of arquivosDeSrc()) {
      if (/gerarLinkDeRecuperacao\(/.test(readFileSync(p, 'utf8'))) arquivos.push(p.split(/[\\/]/).slice(-3).join('/'))
    }
    expect(arquivos).toEqual(['lib/actions/admin.ts'])
    const definicao = funcao('gerarLinkDeRecuperacao').match(/gerarLinkDeRecuperacao\(/g)?.length ?? 0
    const noConvite = funcao('convidarUsuario').match(/gerarLinkDeRecuperacao\(/g)?.length ?? 0
    const noAcesso = funcao('gerarLinkDeAcesso').match(/gerarLinkDeRecuperacao\(/g)?.length ?? 0
    expect(noConvite).toBeGreaterThan(0)
    expect(noAcesso).toBe(1)
    // nenhuma chamada fora das três funções conhecidas
    expect([...fonte.matchAll(/gerarLinkDeRecuperacao\(/g)]).toHaveLength(definicao + noConvite + noAcesso)
  })

  it("generateLink( só com type 'invite' ou 'recovery' em src/ (nada de magiclink, signup, email_change…)", () => {
    const ruins: string[] = []
    let total = 0
    for (const p of arquivosDeSrc()) {
      const f = readFileSync(p, 'utf8')
      for (const m of f.matchAll(/generateLink\(\s*\{([\s\S]*?)\}\s*\)/g)) {
        total++
        const tipo = m[1]!.match(/type:\s*(['"`])([^'"`]+)\1/)
        if (!tipo || !['invite', 'recovery'].includes(tipo[2]!)) ruins.push(`${p}: ${m[0].slice(0, 80)}`)
      }
      // generateLink( com argumento que não é um literal de objeto também reprova
      if ([...f.matchAll(/generateLink\(/g)].length !== [...f.matchAll(/generateLink\(\s*\{/g)].length) {
        ruins.push(`${p}: generateLink( com argumento que não é literal`)
      }
    }
    expect(total).toBeGreaterThanOrEqual(2)
    expect(ruins).toEqual([])
  })

  it('o 1º argumento de decidirConvite( e de decidirLinkDeAcesso( é um identificador tirado de await contaPorEmail( na mesma função', () => {
    for (const [acao, decisor] of [['convidarUsuario', 'decidirConvite'], ['gerarLinkDeAcesso', 'decidirLinkDeAcesso']] as const) {
      const corpo = funcao(acao)
      const chamadas = [...corpo.matchAll(new RegExp(`${decisor}\\(([^,)]*)`, 'g'))]
      expect(chamadas, `${acao}: sem chamada única de ${decisor}`).toHaveLength(1)
      const arg = chamadas[0]![1]!.trim()
      expect(arg, `${acao}: 1º argumento de ${decisor}`).toMatch(/^[A-Za-z_]\w*$/)
      expect(corpo, `${arg} tem de vir de await contaPorEmail(`).toMatch(new RegExp(`\\b${arg}\\s*=\\s*await contaPorEmail\\(`))
    }
  })

  it('o link só sai depois de a origem estar conferida e, no vincular-e-link, com a trilha SEMPRE escrita e a leitura sob a trava', () => {
    const corpo = funcao('convidarUsuario')
    // a origem é conferida ANTES de qualquer efeito (vínculo/Auth)
    expect(corpo.indexOf('origemDaRequisicao(')).toBeGreaterThan(-1)
    expect(corpo.indexOf('origemDaRequisicao(')).toBeLessThan(corpo.indexOf('vincularNaEmpresa('))
    // o link de uma conta de OUTRA empresa só sai se o banco, sob a trava, disse que não há outra
    expect(corpo).toMatch(/temOutraEmpresa\s*!==\s*false/)
    expect(corpo).toMatch(/link_gerado:\s*r\s*!==\s*null/)
  })
})

function arquivosDeSrc(dir = join(process.cwd(), 'src'), acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) arquivosDeSrc(p, acc)
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.(ts|tsx)$/.test(e.name)) acc.push(p)
  }
  return acc
}
