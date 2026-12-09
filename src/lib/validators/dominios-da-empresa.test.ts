import { describe, expect, it } from 'vitest'
import {
  MSG_EMPRESA_SEM_DOMINIO,
  criarAlterarEmailUsuarioSchema,
  criarConviteSchema,
  criarConvidarUsuarioSchema,
} from '@/lib/validators/admin'

// F70C (09/12/2026) — OS SCHEMAS DO CONVITE E DA TROCA DE E-MAIL VALEM PELA LISTA DA EMPRESA (PLAN-F70C §2.2, D8). A
// lista vem do banco (`dominios_da_empresa`), lida pela action para `aut.empresaId` — nunca do formulário. Duas empresas:
// a WAP (o texto de hoje, byte a byte) e a "Empresa Alfa" FICTÍCIA (`@alfa.example`).

const WAP = ['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com']
const ALFA = ['@alfa.example']
const MSG_WAP = 'O e-mail precisa terminar com @wap.ind.br, @stefanini.com ou @latam.stefanini.com'

function mensagem(r: { success: boolean; error?: { issues: { message: string }[] } }) {
  return r.success ? null : r.error!.issues.map((i) => i.message)
}

describe('criarConvidarUsuarioSchema — a lista da empresa decide', () => {
  it('Alfa: aceita @alfa.example e recusa o domínio da WAP, citando a lista da Alfa', () => {
    const s = criarConvidarUsuarioSchema(ALFA)
    expect(s.safeParse({ email: 'fulano@alfa.example', papel: 'consulta', filiais: [] }).success).toBe(true)
    const r = s.safeParse({ email: 'fulano@wap.ind.br', papel: 'consulta', filiais: [] })
    expect(mensagem(r)).toEqual(['O e-mail precisa terminar com @alfa.example'])
  })
  it('WAP: a mensagem de hoje, byte a byte; recusa o domínio da Alfa', () => {
    const s = criarConvidarUsuarioSchema(WAP)
    expect(s.safeParse({ email: 'fulano@stefanini.com', papel: 'consulta', filiais: [] }).success).toBe(true)
    expect(mensagem(s.safeParse({ email: 'fulano@alfa.example', papel: 'consulta', filiais: [] }))).toEqual([MSG_WAP])
  })
  it('empresa sem domínio nenhum: recusa todo e-mail com a frase que manda pedir ao suporte', () => {
    const r = criarConvidarUsuarioSchema([]).safeParse({ email: 'fulano@alfa.example', papel: 'consulta', filiais: [] })
    expect(mensagem(r)).toEqual([MSG_EMPRESA_SEM_DOMINIO])
    expect(MSG_EMPRESA_SEM_DOMINIO).toBe(
      'Esta empresa ainda não tem domínio de e-mail aceito. Peça ao suporte do sistema para acrescentar.',
    )
  })
  it('o resto do schema não muda: cargo dev recusado, operador exige filial', () => {
    const s = criarConvidarUsuarioSchema(ALFA)
    expect(s.safeParse({ email: 'fulano@alfa.example', papel: 'dev', filiais: [] }).success).toBe(false)
    expect(s.safeParse({ email: 'fulano@alfa.example', papel: 'operador', filiais: [] }).success).toBe(false)
    expect(s.safeParse({ email: 'fulano@alfa.example', papel: 'operador', filiais: [1] }).success).toBe(true)
  })
})

describe('criarConviteSchema (o "Gerar novo link") e criarAlterarEmailUsuarioSchema (a troca de e-mail)', () => {
  it('o link de acesso confere o e-mail pela lista da empresa', () => {
    expect(criarConviteSchema(ALFA).safeParse({ email: 'fulano@alfa.example' }).success).toBe(true)
    expect(mensagem(criarConviteSchema(WAP).safeParse({ email: 'fulano@alfa.example' }))).toEqual([MSG_WAP])
  })
  it('a troca de e-mail confere pela lista da empresa escolhida', () => {
    const id = '00000000-0000-4000-8000-0000000000a1'
    expect(criarAlterarEmailUsuarioSchema(ALFA).safeParse({ usuarioId: id, email: 'novo@alfa.example' }).success).toBe(true)
    expect(mensagem(criarAlterarEmailUsuarioSchema(ALFA).safeParse({ usuarioId: id, email: 'novo@wap.ind.br' }))).toEqual([
      'O e-mail precisa terminar com @alfa.example',
    ])
    expect(mensagem(criarAlterarEmailUsuarioSchema(WAP).safeParse({ usuarioId: id, email: 'novo@alfa.example' }))).toEqual([
      MSG_WAP,
    ])
  })
})
