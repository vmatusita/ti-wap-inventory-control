import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'
import {
  MSG_CONTA_DA_PLATAFORMA,
  MSG_DEV_NAO_SE_CONCEDE,
  validarStatusDeUsuario,
  validarTrocaDePapel,
} from '@/lib/validators/admin'

// F69B — A TRAVA DO ÚLTIMO ADMINISTRADOR, NAS TRÊS CAMADAS, CONTA O MESMO CONJUNTO: {'admin'} ATIVO DA EMPRESA.
//
//  1. o banco     — `existe_outro_admin_ativo(p_excluindo, p_escopo)` (0227): `m.papel = 'admin'`, sem dev, sem plataforma;
//  2. a leitura   — `idsDeAdminsAtivos(empresaId)` (queries/admin.ts): `.eq('papel', 'admin')`;
//  3. o predicado — `eAdminAtivo` (validators/admin.ts), provado pelo comportamento das funções puras.
//
// Se uma camada voltar a contar o dev (ou a plataforma), a trava deixa de recusar o que o banco recusa — ou recusa o que
// o banco aceita. Este arquivo as mantém iguais; o corpo é o VIVO da cadeia (`corpoVigente`), não um grep.

const SQL = corpoVigente('public.existe_outro_admin_ativo').sql

describe('camada do banco — existe_outro_admin_ativo (0227)', () => {
  it("conta só o cargo 'admin' da empresa", () => {
    expect(SQL).toContain("m.papel = 'admin'")
  })
  it('não menciona o cargo dev nem a tabela da plataforma', () => {
    expect(SQL).not.toMatch(/\bdev\b/)
    expect(SQL).not.toContain('plataforma_admins')
  })
})

describe('camada da leitura — idsDeAdminsAtivos (queries/admin.ts)', () => {
  const fonte = readFileSync(join(process.cwd(), 'src', 'lib', 'queries', 'admin.ts'), 'utf8')
  const ini = fonte.indexOf('export async function idsDeAdminsAtivos')
  const corpo = fonte.slice(ini, fonte.indexOf('\n}\n', ini))
  // a cadeia normalizada (espaço e quebra de linha colapsados): é ela que se compara com o banco, predicado a predicado
  const cadeia = corpo.replace(/\s+/g, ' ')

  it('a função existe e lê pelo service role (a contagem não depende de policy)', () => {
    expect(ini).toBeGreaterThan(-1)
    expect(corpo).toContain('createAdminClient()')
  })

  // revisão adversarial provas-8 (04/12/2026): antes só se exigia o `.eq('papel', 'admin')` em algum lugar do corpo.
  // Agora a cadeia inteira de `membros` é fixada — os MESMOS predicados do banco (empresa, cargo admin, ativo), na mesma
  // consulta —, e o filtro do perfil vivo (`excluido_em is null`, o join com profiles do banco) na segunda.
  it("membros: .eq('empresa_id') + .eq('papel', 'admin') + .eq('ativo', true), na MESMA cadeia", () => {
    expect(cadeia).toContain(
      ".from('membros') .select('profile_id') .eq('empresa_id', empresaId) .eq('papel', 'admin') .eq('ativo', true)",
    )
  })
  it('o perfil arquivado não conta — o join com profiles do banco (p.excluido_em is null)', () => {
    expect(SQL).toContain('p.excluido_em is null')
    expect(cadeia).toContain(".from('profiles') .select('id') .in('id', ids) .is('excluido_em', null)")
  })
  it('um ÚNICO filtro de cargo, por igualdade — nada que alargue o conjunto', () => {
    expect(corpo.match(/'papel'/g)).toHaveLength(1)
    expect(corpo).not.toMatch(/'dev'/)
    for (const alargador of ['.in(\'papel\'', '.or(', '.neq(', '.gte(', '.lte(', '.filter(', '.not(', 'plataforma'])
      expect(corpo, alargador).not.toContain(alargador)
  })
  it('falha FECHADA: erro de leitura lança (a action recusa), nunca vira lista vazia', () => {
    expect(corpo.match(/if \(error\) throw/g)).toHaveLength(1)
    expect(corpo.match(/if \(erroVivos\) throw/g)).toHaveLength(1)
  })
})

describe('camada do predicado — eAdminAtivo (validators/admin.ts)', () => {
  const base = { autorId: 'a', autorPapel: 'dev' as const, adminsAtivosIds: [] as string[] }
  const alvoAdmin = { id: 'x', papel: 'admin' as const, ativo: true }
  const alvoDev = { id: 'x', papel: 'dev' as const, ativo: true }
  const ULTIMO = /último administrador ativo/

  it("('admin', ativo) conta: o último admin é protegido", () => {
    expect(validarStatusDeUsuario({ ...base, alvo: alvoAdmin, novoAtivo: false })).toMatch(ULTIMO)
    expect(validarTrocaDePapel({ ...base, alvo: alvoAdmin, novoPapel: 'consulta' })).toMatch(ULTIMO)
  })
  it("('admin', ativo) com OUTRO admin ativo na lista: passa — a trava não recusa à toa", () => {
    expect(validarStatusDeUsuario({ ...base, adminsAtivosIds: ['x', 'y'], alvo: alvoAdmin, novoAtivo: false })).toBeNull()
    expect(validarTrocaDePapel({ ...base, adminsAtivosIds: ['x', 'y'], alvo: alvoAdmin, novoPapel: 'consulta' })).toBeNull()
  })
  it("('dev', ativo) NUNCA chega à contagem: a conta do suporte é recusada antes, com a frase da 0228 — não é 'o último admin'", () => {
    // F69B (app-5): antes desta revisão o dev passava (null); agora nenhuma empresa gere a conta do suporte
    expect(validarStatusDeUsuario({ ...base, alvo: alvoDev, novoAtivo: false })).toBe(MSG_CONTA_DA_PLATAFORMA)
    expect(validarTrocaDePapel({ ...base, alvo: alvoDev, novoPapel: 'consulta' })).toBe(MSG_CONTA_DA_PLATAFORMA)
  })
  it('o admin desativado não conta', () => {
    expect(validarStatusDeUsuario({ ...base, alvo: { ...alvoAdmin, ativo: false }, novoAtivo: false })).toBeNull()
  })
  it('promover o último admin a dev: a recusa do cargo dev vem antes (o dev não se concede)', () => {
    expect(validarTrocaDePapel({ ...base, alvo: alvoAdmin, novoPapel: 'dev' })).toBe(MSG_DEV_NAO_SE_CONCEDE)
  })
})
