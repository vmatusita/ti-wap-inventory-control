import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CARGOS_CONCEDIVEIS, PAPEIS } from '@/lib/auth/papeis'
import { decidirConvite, type RespostaConta } from '@/lib/auth/convite'
import { criarConvidarUsuarioSchema, editarUsuarioSchema } from '@/lib/validators/admin'

// F69B — o cargo `dev` NÃO se concede a usuário de empresa. `CARGOS_CONCEDIVEIS` é a lista que se OFERECE (o seletor)
// e se ACEITA (os schemas e a decisão do convite); `PAPEIS` continua com `dev`, o cargo de NAVEGAÇÃO da plataforma.

// F70C: a frase da recusa por domínio cita a lista DA EMPRESA do convite, que o chamador passa (`textoDosDominios`).
const TEXTO_DOMINIOS = '@alfa.example'
const ler = (...partes: string[]) => readFileSync(join(process.cwd(), ...partes), 'utf8')
const FRASE = 'O cargo Desenvolvedor não se concede a usuários de uma empresa.'

describe('CARGOS_CONCEDIVEIS', () => {
  it('é PAPEIS sem o dev, na mesma ordem', () => {
    expect([...CARGOS_CONCEDIVEIS]).toEqual(PAPEIS.filter((p) => p !== 'dev'))
    expect([...CARGOS_CONCEDIVEIS]).toEqual(['admin', 'operador', 'consulta'])
  })
  it('PAPEIS ainda tem o dev (cargo de navegação da plataforma)', () => {
    expect(PAPEIS).toContain('dev')
  })
})

describe('quem usa a lista — e recusa dev', () => {
  const email = 'fulano.teste@wap.ind.br'
  // F70C: o schema é montado com a lista da empresa (aqui a da WAP, configuração)
  const convidarUsuarioSchema = criarConvidarUsuarioSchema(['@wap.ind.br', '@stefanini.com', '@latam.stefanini.com'])
  it('o schema do convite recusa dev com a frase do banco e aceita os concedíveis', () => {
    const r = convidarUsuarioSchema.safeParse({ email, papel: 'dev', filiais: [] })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0]?.message).toBe(FRASE)
    for (const papel of ['admin', 'consulta'] as const) {
      expect(convidarUsuarioSchema.safeParse({ email, papel, filiais: [] }).success).toBe(true)
    }
    expect(convidarUsuarioSchema.safeParse({ email, papel: 'operador', filiais: [1] }).success).toBe(true)
  })
  it('o schema da edição recusa dev com a frase do banco', () => {
    const usuarioId = '11111111-1111-4111-8111-111111111111'
    const r = editarUsuarioSchema.safeParse({ usuarioId, papel: 'dev', filiais: [] })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0]?.message).toBe(FRASE)
    expect(editarUsuarioSchema.safeParse({ usuarioId, papel: 'admin', filiais: [] }).success).toBe(true)
  })
  it('decidirConvite recusa dev sempre, até para a plataforma', () => {
    const nova: RespostaConta = {
      existe: false, contaId: null, membroAqui: false, papelAqui: null, ativoAqui: null, perfilArquivado: false,
      temOutraEmpresa: false, alvoPlataforma: false, nuncaEntrou: null, dominioAceitoAqui: true, souDevAqui: true,
      souPlataforma: true,
    }
    expect(decidirConvite(nova, 'dev', TEXTO_DOMINIOS)).toEqual({ caminho: 'recusar', mensagem: FRASE })
    expect(decidirConvite(nova, 'admin', TEXTO_DOMINIOS)).toEqual({ caminho: 'convidar' })
  })
  it('o seletor (CargoEFiliais) oferece só CARGOS_CONCEDIVEIS, sem PAPEIS nem autorEDev', () => {
    const fonte = ler('src', 'components', 'admin', 'usuarios', 'cargo-e-filiais.tsx')
    expect(fonte).toContain('CARGOS_CONCEDIVEIS')
    expect(fonte).not.toMatch(/\bPAPEIS\b/)
    expect(fonte).not.toContain('autorEDev')
  })
  it('os schemas derivam de CARGOS_CONCEDIVEIS (e não do enum cru do banco)', () => {
    const fonte = ler('src', 'lib', 'validators', 'admin.ts')
    expect(fonte).toMatch(/papelSchema = z\.enum\(CARGOS_CONCEDIVEIS/)
  })
})
