import { describe, expect, it } from 'vitest'
import {
  CABECALHO_PADRAO20,
  SUBCOMANDOS,
  empresaDeOrigem,
  exigirNaoOrigem,
  gerarCsvAlfa,
  lerArgumentos,
  montarJsonDoSecret,
  patrimonioDaRegua,
} from './ensaio-f73'

// As partes PURAS do roteiro da rede do piloto (F73 · Frente E): o CSV fictício, o JSON do secret e a guarda de
// argumentos. Nenhuma rede — o roteiro em si só roda contra o ensaio, por quem tem a credencial.

const EMPRESAS = [
  { id: '22222222-2222-4222-8222-222222222222', slug: 'alfa-f73', created_at: '2026-12-11T10:00:00Z' },
  { id: '11111111-1111-4111-8111-111111111111', slug: 'origem', created_at: '2026-01-02T10:00:00Z' },
]

describe('o CSV fictício da prova', () => {
  const g = gerarCsvAlfa({ siteNome: 'Sede Alfa', sigla: 'ALF', digitos: 7, quantidade: 8, nonce: 'abc123', hoje: '11/12/2026' })
  const linhas = g.csv.trim().split('\n')

  it('tem o cabeçalho de 20 colunas e uma linha por ativo', () => {
    expect(linhas[0].split(';')).toEqual([...CABECALHO_PADRAO20])
    expect(linhas).toHaveLength(9)
  })

  it('patrimônio na régua da empresa (sigla + dígitos) e sem repetição', () => {
    expect(g.patrimonios).toHaveLength(8)
    expect(new Set(g.patrimonios).size).toBe(8)
    for (const p of g.patrimonios) expect(p).toMatch(/^ALF\d{7}$/)
    expect(patrimonioDaRegua('ALF', 7, 1234)).toBe('ALF0001234')
    expect(patrimonioDaRegua('AB', 5, 7)).toBe('AB00007')
    expect(() => patrimonioDaRegua('ALF', 3, 12345)).toThrow()
  })

  it('service tags ALFA-SN-NNNN e colaboradores só da lista fictícia "… Alfa"', () => {
    for (const t of g.serviceTags) expect(t).toMatch(/^ALFA-SN-\d{4}$/)
    expect(g.colaboradores.length).toBeGreaterThan(0)
    for (const c of g.colaboradores) expect(c).toMatch(/^(Fulano|Beltrana|Ciclano|Deltrana) Alfa$/)
  })

  it('nenhum patrimônio, nome ou marca de empresa real; as linhas em Saída têm colaborador, as em Estoque não', () => {
    expect(g.csv).not.toMatch(/WAP|wap\.ind|@(?!alfa)/i)
    for (const l of linhas.slice(1)) {
      const c = l.split(';')
      const situacao = c[CABECALHO_PADRAO20.indexOf('situacao')]
      const colab = c[CABECALHO_PADRAO20.indexOf('colaborador')]
      expect(c[CABECALHO_PADRAO20.indexOf('site')]).toBe('Sede Alfa')
      if (situacao === 'Saída') expect(colab).not.toBe('')
      else expect(colab).toBe('')
    }
  })

  it('recusa quantidade fora de 2–10', () => {
    expect(() => gerarCsvAlfa({ siteNome: 'S', sigla: 'ALF', digitos: 7, quantidade: 1, nonce: 'x', hoje: '11/12/2026' })).toThrow()
    expect(() => gerarCsvAlfa({ siteNome: 'S', sigla: 'ALF', digitos: 7, quantidade: 11, nonce: 'x', hoje: '11/12/2026' })).toThrow()
  })
})

describe('o JSON do secret do canário', () => {
  it('é uma lista de UMA conta com e-mail e senha, e nada além', () => {
    const v = JSON.parse(montarJsonDoSecret('canario.f73@alfa-f73.example', 'S3nh@+/='))
    expect(v).toEqual([{ email: 'canario.f73@alfa-f73.example', senha: 'S3nh@+/=' }])
  })
})

describe('a guarda de argumentos', () => {
  it('subcomando desconhecido ou ausente recusa', () => {
    expect(() => lerArgumentos(['faz-tudo', '--empresa=alfa-f73'])).toThrow(/desconhecido/)
    expect(() => lerArgumentos([])).toThrow(/desconhecido/)
  })

  it('--empresa é obrigatório e tem forma de slug', () => {
    for (const sub of SUBCOMANDOS.filter((x) => x !== 'plataforma' && x !== 'semanal')) expect(() => lerArgumentos([sub])).toThrow(/--empresa/)
    expect(() => lerArgumentos(['vincular', '--empresa=Alfa F73'])).toThrow(/--empresa/)
    expect(lerArgumentos(['vincular', '--empresa=alfa-f73']).empresa).toBe('alfa-f73')
  })

  it('cada subcomando exige o seu argumento', () => {
    expect(() => lerArgumentos(['contas', '--empresa=alfa-f73'])).toThrow(/--dominio/)
    expect(lerArgumentos(['contas', '--empresa=alfa-f73', '--dominio=@alfa-f73.example', '--gravar-secret-canario'])).toMatchObject({
      dominio: 'alfa-f73.example', gravarSecretCanario: true,
    })
    expect(() => lerArgumentos(['snapshot', '--empresa=alfa-f73'])).toThrow(/--motivo/)
    expect(() => lerArgumentos(['snapshot', '--empresa=alfa-f73', '--motivo=sob_demanda'])).toThrow(/pedido/)
    expect(() => lerArgumentos(['snapshot', '--empresa=alfa-f73', '--motivo=semanal', '--pedido-arquivo=x'])).toThrow(/semanal/)
    expect(lerArgumentos(['snapshot', '--empresa=alfa-f73', '--motivo=semanal']).motivo).toBe('semanal')
    expect(() => lerArgumentos(['pos-remocao', '--empresa=alfa-f73'])).toThrow(/--inventario/)
    expect(() => lerArgumentos(['inventario', '--empresa=alfa-f73'])).toThrow(/--inventario/)
  })

  it('argumento que não é do subcomando ou que não existe recusa', () => {
    expect(() => lerArgumentos(['operar', '--empresa=alfa-f73', '--dominio=x.example'])).toThrow(/dominio/)
    expect(() => lerArgumentos(['operar', '--empresa=alfa-f73', '--senha=x'])).toThrow(/desconhecido/)
    expect(() => lerArgumentos(['operar', '--empresa=alfa-f73', '--gravar-secret-canario'])).toThrow(/contas/)
  })
})

describe('a empresa de ORIGEM é recusada', () => {
  it('a origem é a de created_at mais antigo', () => {
    expect(empresaDeOrigem(EMPRESAS)?.slug).toBe('origem')
    expect(empresaDeOrigem([])).toBeNull()
  })

  it('recusa pelo slug e pelo id; a empresa de prova passa', () => {
    expect(() => exigirNaoOrigem(EMPRESAS, { slug: 'origem' })).toThrow(/ORIGEM/)
    expect(() => exigirNaoOrigem(EMPRESAS, { id: '11111111-1111-4111-8111-111111111111' })).toThrow(/ORIGEM/)
    expect(() => exigirNaoOrigem(EMPRESAS, { slug: 'alfa-f73' })).not.toThrow()
  })

  it.each(['operar', 'pos-remocao', 'snapshot'] as const)('%s: o roteiro chama a guarda com a empresa pedida', (sub) => {
    // a guarda de argumentos deixa passar o slug da origem (ela não conhece o banco) — quem recusa é `exigirNaoOrigem`,
    // que TODO subcomando chama depois de ler as empresas (resolverEmpresa; pos-remocao com slug e id do inventário).
    const extra = sub === 'snapshot' ? ['--motivo=semanal'] : sub === 'pos-remocao' ? ['--inventario=/tmp/x'] : []
    const a = lerArgumentos([sub, '--empresa=origem', ...extra])
    expect(() => exigirNaoOrigem(EMPRESAS, { slug: a.empresa })).toThrow(/ORIGEM/)
  })
})

describe('a fixture da plataforma (decisão exec-1)', () => {
  it('exige --acao e não opera empresa', () => {
    expect(() => lerArgumentos(['plataforma'])).toThrow(/--acao/)
    expect(() => lerArgumentos(['plataforma', '--acao=conceder'])).toThrow(/--acao/)
    expect(() => lerArgumentos(['plataforma', '--acao=apagar', '--empresa=alfa-f73'])).toThrow(/sem --empresa/)
    expect(() => lerArgumentos(['vincular', '--empresa=alfa-f73', '--acao=criar'])).toThrow(/--acao só vale/)
  })
  it('criar exige o domínio; apagar o recusa', () => {
    expect(() => lerArgumentos(['plataforma', '--acao=criar'])).toThrow(/--dominio/)
    expect(lerArgumentos(['plataforma', '--acao=criar', '--dominio=@exemplo.test'])).toMatchObject({ sub: 'plataforma', acao: 'criar', dominio: 'exemplo.test' })
    expect(() => lerArgumentos(['plataforma', '--acao=apagar', '--dominio=exemplo.test'])).toThrow(/--dominio só vale/)
    expect(lerArgumentos(['plataforma', '--acao=apagar'])).toMatchObject({ sub: 'plataforma', acao: 'apagar' })
    expect(() => lerArgumentos(['plataforma', '--acao=apagar', '--gravar-secret-canario'])).toThrow(/contas/)
  })
})

describe('o caminho semanal (passo 6)', () => {
  it('roda para todas as empresas e não aceita argumento', () => {
    expect(lerArgumentos(['semanal'])).toMatchObject({ sub: 'semanal' })
    expect(() => lerArgumentos(['semanal', '--empresa=alfa-f73'])).toThrow(/não recebe argumento/)
  })
})
