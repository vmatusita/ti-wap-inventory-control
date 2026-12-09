import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// F70C (09/12/2026) — TRIPWIRES DE FONTE das actions da governança na tela (PLAN-F70C §2.1–2.3, D2, D6, D8, D11, D12). Não
// testam comportamento (não há banco no Vitest; a prova de runtime é supabase/tests/tirar_e_reconvite.sql,
// dominios_por_tela.sql e suporte_do_sistema.sql): travam a ORIGEM da lista de domínios (o banco, para a empresa da
// sessão — nunca o formulário), a ordem banco-antes-do-Auth do "Tirar da empresa" e a guarda das escritas de domínio.

const ler = (arq: string) =>
  readFileSync(fileURLToPath(new URL(arq, import.meta.url)), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
const ADMIN = ler('./admin.ts').replace(/\s+/g, '')
const DEV = ler('./dev.ts').replace(/\s+/g, '')

function corpo(fonte: string, nome: string): string {
  const i = fonte.indexOf(`exportasyncfunction${nome}(`)
  if (i < 0) return ''
  const j = fonte.indexOf('exportasyncfunction', i + 10)
  return fonte.slice(i, j < 0 ? fonte.length : j)
}
const antes = (c: string, a: string, b: string) => c.indexOf(a) >= 0 && c.indexOf(b) > c.indexOf(a)

describe('a lista de domínios vem do banco, para a empresa da sessão', () => {
  for (const [fonte, nome, fabrica] of [
    [ADMIN, 'convidarUsuario', 'criarConvidarUsuarioSchema('],
    [ADMIN, 'gerarLinkDeAcesso', 'criarConviteSchema('],
    [DEV, 'alterarEmailUsuario', 'criarAlterarEmailUsuarioSchema('],
  ] as const) {
    it(`${nome}: lê dominiosDaEmpresa(aut.empresaId) e monta o schema com ela, depois da guarda`, () => {
      const c = corpo(fonte, nome)
      expect(c, `${nome} não encontrada`).not.toBe('')
      expect(c).toContain('dominiosDaEmpresa(aut.empresaId)')
      expect(c).toContain(fabrica)
      expect(antes(c, 'conferirEmpresaDoRender(', 'dominiosDaEmpresa(')).toBe(true)
      expect(antes(c, 'dominiosDaEmpresa(', fabrica)).toBe(true)
      // a lista nunca vem do formulário
      expect(c).not.toMatch(/input\.dominios|parsed\.data\.dominios/)
    })
  }
  it('nenhuma action usa mais os schemas fixos da WAP', () => {
    expect(ADMIN + DEV).not.toMatch(/(?<![A-Za-z])(conviteSchema|convidarUsuarioSchema|alterarEmailUsuarioSchema)\.safeParse\(/)
  })
})

describe('tirarDaEmpresa — o banco decide, depois o Auth, depois a trilha', () => {
  const c = corpo(ADMIN, 'tirarDaEmpresa')
  it('existe, com a guarda de administrador e a empresa do render conferida antes de tocar o banco', () => {
    expect(c).not.toBe('')
    expect(antes(c, 'exigirAdmin(', 'conferirEmpresaDoRender(')).toBe(true)
    expect(antes(c, 'conferirEmpresaDoRender(', "'tirar_da_empresa'")).toBe(true)
    expect(c).toMatch(/chamarRpc\(supabase,'tirar_da_empresa',\{p_empresa:aut\.empresaId/)
  })
  it('o login segue a regra do desativar, pela resposta do banco, e reconciliado', () => {
    expect(c).toMatch(/decidirLoginNoAuth\('desativou',respostaDeVinculos\(/)
    expect(antes(c, "'tirar_da_empresa'", 'aplicarLoginNoAuth(')).toBe(true)
  })
  it('a trilha usuario_tirado, na empresa da sessão', () => {
    expect(c).toContain("acao:'usuario_tirado'")
    expect(c).toContain('empresa:aut.empresaId')
  })
})

describe('as escritas de domínio — a plataforma, com a trilha no banco', () => {
  for (const [nome, rpc] of [
    ['acrescentarDominio', 'acrescentar_dominio_da_empresa'],
    ['retirarDominio', 'retirar_dominio_da_empresa'],
  ] as const) {
    it(`${nome}: guarda da plataforma, RPC com a empresa da sessão, sem trilha duplicada no app`, () => {
      const c = corpo(ADMIN, nome)
      expect(c, `${nome} não encontrada`).not.toBe('')
      expect(antes(c, 'exigirDev(', `'${rpc}'`)).toBe(true)
      expect(c).toMatch(new RegExp(`chamarRpc\\(supabase,'${rpc}',\\{p_empresa:aut\\.empresaId`))
      expect(c).not.toContain('registrarEventoAdmin(')
    })
  }
})

describe('a reconciliação do login mora em aplicarLoginNoAuth', () => {
  it('aplicarLoginNoAuth chama reconciliarLogin, com a releitura pela função do banco', () => {
    const i = ADMIN.indexOf('asyncfunctionaplicarLoginNoAuth(')
    expect(i).toBeGreaterThanOrEqual(0)
    const c = ADMIN.slice(i, ADMIN.indexOf('asyncfunction', i + 20))
    expect(c).toContain('reconciliarLogin(')
    expect(c).toContain('loginBloqueadoDesejadoNoBanco(')
    expect(c.match(/updateUserById\(/g) ?? []).toHaveLength(1)
  })
})
