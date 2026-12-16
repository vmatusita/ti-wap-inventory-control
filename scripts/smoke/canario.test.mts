import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  CHAVES_DE_SISTEMA,
  IDADE_MAXIMA_DO_SNAPSHOT_HORAS,
  TABELAS_DO_CANARIO,
  avaliarIdadeDosSnapshots,
  avaliarSessao,
  lerSessoesDoCanario,
  vereditoDoCanario,
} from './canario.mjs'

// O CANÁRIO DE ISOLAMENTO (F73 · Frente B · PLAN-F73 D12/D13).
//
// A Parte B do smoke agendado abre UMA sessão por empresa e afirma, para cada uma, que ela só enxerga a própria empresa
// (os três conjuntos e as linhas das tabelas afirmadas) — e que enxerga ALGUMA coisa (a tabela vazia não prova nada).
// Com uma empresa e uma sessão ele dorme ("canário dormente: 1 empresa"); com mais empresas que sessões ele REPROVA:
// uma empresa nova não nasce sem o canário saber.
//
// Esta trava existe para a seção não SUMIR do smoke em silêncio (o alarme que ninguém vê faltar) e para o veredito,
// que é função pura, não mentir.

const RAIZ = process.cwd()
const fonteDaSonda = () => readFileSync(join(RAIZ, 'scripts', 'smoke', 'integridade.mjs'), 'utf8')
const fonteDoWorkflow = () => readFileSync(join(RAIZ, '.github', 'workflows', 'saude.yml'), 'utf8')

describe('1. a seção do canário está na sonda e o workflow entrega as sessões', () => {
  it('integridade.mjs importa o canário e o roda', () => {
    const f = fonteDaSonda()
    expect(f).toMatch(/from '\.\/canario\.mjs'/)
    expect(f).toMatch(/\brodarCanario\(/)
    expect(f).toMatch(/\bavaliarIdadeDosSnapshots\(/)
  })

  it('o saude.yml passa SMOKE_CANARIO_PRODUCAO e SMOKE_CANARIO_ENSAIO, por secret, à Parte B', () => {
    const y = fonteDoWorkflow()
    expect(y).toContain('SMOKE_CANARIO_PRODUCAO: ${{ secrets.SMOKE_CANARIO_PRODUCAO }}')
    expect(y).toContain('SMOKE_CANARIO_ENSAIO: ${{ secrets.SMOKE_CANARIO_ENSAIO }}')
  })

  it('o canário nunca imprime a credencial (nenhum log cita senha ou e-mail)', () => {
    const f = readFileSync(join(RAIZ, 'scripts', 'smoke', 'canario.mjs'), 'utf8')
    for (const linha of f.split('\n').filter((l) => /\blog\(/.test(l))) {
      expect(linha, linha).not.toMatch(/\.senha\b|\.email\b/)
    }
  })
})

describe('2. o veredito: dormente, ativo, reprovado por empresa a mais', () => {
  it('1 empresa e 1 sessão → dormente, com a frase do alarme', () => {
    const v = vereditoDoCanario({ empresas: 1, sessoes: 1 })
    expect(v.estado).toBe('dormente')
    expect(v.motivo).toBe('canário dormente: 1 empresa')
  })

  it('2 empresas e 1 sessão → REPROVA (a empresa nova nasceu sem o canário saber)', () => {
    const v = vereditoDoCanario({ empresas: 2, sessoes: 1 })
    expect(v.estado).toBe('reprovado')
  })

  it('2 empresas e 2 sessões → ativo', () => {
    expect(vereditoDoCanario({ empresas: 2, sessoes: 2 }).estado).toBe('ativo')
  })

  it('número de empresas desconhecido → reprova (a sonda que não olhou não passa)', () => {
    expect(vereditoDoCanario({ empresas: null, sessoes: 1 }).estado).toBe('reprovado')
  })
})

describe('3. a sessão: só a própria empresa, e alguma coisa dela', () => {
  const E = 'empresa-a'
  const leituras = Object.fromEntries(TABELAS_DO_CANARIO.map((t) => [t, { deOutra: 0, propria: 1 }]))
  const limpa = { empresaDaSessao: E, membro: [E], escrita: [], admin: [], leituras, resumoDaEmpresa: {} }

  it('a sessão limpa não acusa nada', () => {
    expect(avaliarSessao(limpa)).toEqual([])
  })

  it('a sabotagem: a conta vinculada a DUAS empresas acusa', () => {
    expect(avaliarSessao({ ...limpa, membro: [E, 'empresa-b'] }).length).toBeGreaterThan(0)
  })

  it('escrita ou admin fora da própria empresa acusa', () => {
    expect(avaliarSessao({ ...limpa, escrita: ['empresa-b'] }).length).toBeGreaterThan(0)
    expect(avaliarSessao({ ...limpa, admin: ['empresa-b'] }).length).toBeGreaterThan(0)
  })

  it('uma linha de outra empresa numa tabela afirmada acusa', () => {
    const l = { ...leituras, ativos: { deOutra: 1, propria: 1 } }
    expect(avaliarSessao({ ...limpa, leituras: l }).length).toBeGreaterThan(0)
  })

  it('a tabela afirmada VAZIA acusa (não prova nada)', () => {
    const l = { ...leituras, movimentacoes: { deOutra: 0, propria: 0 } }
    expect(avaliarSessao({ ...limpa, leituras: l }).length).toBeGreaterThan(0)
  })

  it('a peça DE EMPRESA do resumo acima de 0 acusa; a de SISTEMA não conta para a sessão de canário', () => {
    expect(avaliarSessao({ ...limpa, resumoDaEmpresa: { patrimonio_duplicado: 1 } }).length).toBeGreaterThan(0)
    expect(avaliarSessao({ ...limpa, resumoDaEmpresa: { [CHAVES_DE_SISTEMA[0]]: 3 } })).toEqual([])
  })

  it('as tabelas afirmadas são as cinco do PLAN', () => {
    expect([...TABELAS_DO_CANARIO]).toEqual(['filiais', 'motivos', 'tipos_item', 'ativos', 'movimentacoes'])
  })
})

describe('4. as credenciais das sessões entram por env e nunca saem', () => {
  it('JSON válido vira a lista de sessões', () => {
    const env = { SMOKE_CANARIO_ENSAIO: JSON.stringify([{ email: 'canario@alfa.example', senha: 'x' }]) }
    expect(lerSessoesDoCanario(env, 'ensaio').sessoes).toHaveLength(1)
  })

  it('ausente → nenhuma sessão extra, sem problema', () => {
    expect(lerSessoesDoCanario({}, 'producao')).toEqual({ sessoes: [], problema: null })
  })

  it('JSON inválido → problema SEM ecoar o conteúdo', () => {
    const r = lerSessoesDoCanario({ SMOKE_CANARIO_PRODUCAO: '{senha-secreta' }, 'producao')
    expect(r.sessoes).toEqual([])
    expect(r.problema).toBeTruthy()
    expect(r.problema).not.toContain('senha-secreta')
  })
})

describe('5. a idade do snapshot', () => {
  const agora = new Date('2026-12-20T12:00:00Z')
  it('dentro da régua → sem achado', () => {
    expect(avaliarIdadeDosSnapshots([{ ultimo: '2026-12-15T06:17:00Z' }], agora)).toEqual([])
  })
  it(`acima de ${IDADE_MAXIMA_DO_SNAPSHOT_HORAS} h → achado`, () => {
    expect(avaliarIdadeDosSnapshots([{ ultimo: '2026-12-10T06:17:00Z' }], agora)).toHaveLength(1)
  })
  it('sem snapshot nenhum → achado', () => {
    expect(avaliarIdadeDosSnapshots([{ ultimo: null }], agora)).toHaveLength(1)
  })
  it('nenhuma empresa alcançável → achado (a sonda não olhou)', () => {
    expect(avaliarIdadeDosSnapshots([], agora)).toHaveLength(1)
  })
})

describe('a coluna que o canário lê existe em cada tabela dele (o motivos.id que não existe, 11/12)', () => {
  const tipos = readFileSync(join(process.cwd(), 'src', 'lib', 'types', 'database.ts'), 'utf8')
  const fonte = readFileSync(join(process.cwd(), 'scripts', 'smoke', 'canario.mjs'), 'utf8')
  const lida = /\/rest\/v1\/\$\{tabela\}\?select=([a-z_]+)/.exec(fonte)?.[1]
  it('o select é de UMA coluna nomeada', () => {
    expect(lida).toBe('empresa_id')
  })
  for (const t of TABELAS_DO_CANARIO) {
    it(`${t}.Row tem ${lida}`, () => {
      const ini = tipos.indexOf(`\n      ${t}: {\n        Row: {`)
      expect(ini, `${t} em database.ts`).toBeGreaterThan(-1)
      const fim = tipos.indexOf('\n        }', ini + 1)
      expect(tipos.slice(ini, fim)).toMatch(new RegExp(`\\n          ${lida}: `))
    })
  }
})
