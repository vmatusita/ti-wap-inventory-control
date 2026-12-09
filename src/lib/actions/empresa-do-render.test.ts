import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// =============================================================================
// A EMPRESA DO RENDER — a trava 9 da F70 (07/12/2026 — PLAN-F70 decisão 5 e §5)
// =============================================================================
// Duas abas: a pessoa abre o formulário com a empresa A escolhida, troca para B na outra aba, e envia o formulário de A. O
// cookie agora vale B, a guarda devolve B, e uma action de destino S (sem filial) gravaria em B o que a tela de A mostrava.
// Por isso toda action de destino S que GRAVA recebe `empresaDoRender` (campo oculto que o Server Component preenche com
// `await empresaDaSessao()`) e a compara com a da guarda (`conferirEmpresaDoRender`) ANTES de qualquer escrita.
//
// Três travas:
//   1. FONTE — cada action da tabela chama `conferirEmpresaDoRender(aut, …)`, devolve a recusa, e o faz ANTES da primeira
//      escrita (insert/update/delete/upsert/rpc/auth.admin);
//   2. EXAUSTIVIDADE — toda action exportada que usa a empresa da guarda e grava está na tabela OU numa isenção nominal com o
//      motivo (um destino F, a operação por ativo/filial, uma leitura). Action nova de destino S que esqueça a conferência
//      reprova aqui;
//   3. COMPORTAMENTO — a "dupla aba": o formulário de A enviado depois da troca para B é recusado com a frase de
//      `MSG_EMPRESA_MUDOU` e NADA é gravado (o client e o client administrativo não são tocados); e o formulário certo passa
//      da conferência.
// =============================================================================

const RAIZ = process.cwd()
const DIR = join(RAIZ, 'src', 'lib', 'actions')

/** O destino S que grava: a conferência é obrigatória. `como` diz como o teste de comportamento chama a action. */
const COM_CONFERENCIA = [
  // as contas e a administração
  ['admin.ts', 'convidarUsuario'],
  ['admin.ts', 'gerarLinkDeAcesso'],
  ['admin.ts', 'editarUsuario'],
  ['admin.ts', 'definirStatusUsuario'],
  ['admin.ts', 'criarFilial'],
  ['admin.ts', 'criarMotivo'],
  ['admin.ts', 'atualizarMotivo'],
  // F70C — tirar da empresa e os domínios pela tela
  ['admin.ts', 'tirarDaEmpresa'],
  ['admin.ts', 'acrescentarDominio'],
  ['admin.ts', 'retirarDominio'],
  // as senhas de acesso
  ['senhas.ts', 'criarSenhaAcesso'],
  ['senhas.ts', 'testarSenhaAcesso'],
  ['senhas.ts', 'definirStatusSenha'],
  // a Zona e as contas do dev
  ['dev-destrutivo.ts', 'resetarBloco'],
  ['dev.ts', 'alterarEmailUsuario'],
  ['dev.ts', 'apagarUsuario'],
  ['dev.ts', 'encerrarSessoes'],
  // o import
  ['importar.ts', 'aplicarImport'],
  // o catálogo
  ['itens.ts', 'criarItem'],
  ['itens.ts', 'criarItemInline'],
  ['itens.ts', 'atualizarItem'],
  ['itens.ts', 'excluirItem'],
  ['kits.ts', 'criarKit'],
  ['kits.ts', 'atualizarKit'],
  ['tipos-item.ts', 'criarTipoItem'],
  ['tipos-item.ts', 'atualizarTipoItem'],
  ['tipos-item.ts', 'definirTipoDoItem'],
  // o colaborador (sem filial: a empresa da sessão)
  ['colaboradores.ts', 'criarColaboradorInline'],
  ['colaboradores.ts', 'criarColaborador'],
  ['colaboradores.ts', 'atualizarColaborador'],
  ['colaboradores.ts', 'consolidarColaboradores'],
  // o relatório congelado (revisão adversarial da F70, achado 5: era isento com PENDÊNCIA — o Consolidado de uma aba velha)
  ['relatorios.ts', 'gerarRelatorio'],
] as const

/**
 * As actions que usam a empresa da guarda e GRAVAM, mas NÃO conferem a empresa do render — cada uma com o motivo. A lista é
 * contada: uma isenção nova é decisão, não efeito colateral. As de destino F (a empresa vem da filial/ativo do próprio
 * formulário, não da sessão) não corrompem numa troca de aba: o alvo carrega a empresa.
 */
const ISENTAS: Record<string, string> = {
  'compras.ts::registrarCompra': 'destino F: a empresa é a das filiais do lote (`exigirEscrita`); a troca de aba não muda a filial do formulário',
  'movimentacoes.ts::registrarMovimentacoes': 'destino F/S-F: o lote tem filial/ativo (`exigirEscritaEm`) — a empresa sai DELAS, e o lote misto é recusado',
  'devolucao-fornecedor.ts::devolverAoFornecedor': 'o alvo é UM ativo pelo id: o ativo é lido na empresa da guarda, e o de outra empresa vem vazio (recusa); nenhuma criação sem pai',
  'conflitos.ts::apagarConflito': 'a RPC confere cada ativo contra `p_empresa` (42501 se for de outra, `exigir_ativos_da_empresa`, 0191): a troca de aba faz a RPC recusar',
  'dev-destrutivo.ts::apagarItem': 'a RPC `apagar_item` recebe `p_empresa` e confere o item (id numérico) nela: item de outra empresa é recusado no banco',
  'dev-destrutivo.ts::limparTermosSemLinha': 'faxina de .docx órfãos: a trilha leva a empresa da guarda; não cria nem altera cadastro de nenhuma empresa',
  'importar.ts::urlBackup': 'só LÊ: devolve a URL assinada do backup de um log do import, e recusa o log de OUTRA empresa por escopoDoImportLog; nada é gravado',
  // F70B (PLAN-F70B decisão 10): a correção passou a ler `aut.empresaId` para achar a RÉGUA do patrimônio — a da empresa da
  // filial do ativo, que a guarda de escrita autorizou. O alvo continua sendo o ativo pelo id.
  'ativos.ts::corrigirPatrimonio': 'destino F: a empresa é a da filial do ativo (`exigirEscrita`); `aut.empresaId` só escolhe a régua do patrimônio DESSA empresa (F70B), e o ativo carrega a empresa — a troca de aba não muda o alvo',
}

const TOKENS_DE_ESCRITA = /\.(?:insert|update|delete|upsert)\(|chamarRpc\(|\.auth\.admin\.|\.storage\b|generateLink\(|inviteUserByEmail\(/

function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1')
}

/** O corpo de cada `export async function` de um módulo (até o próximo export ou o fim). */
function corposDasActions(arquivo: string): Map<string, string> {
  const c = semComentarios(readFileSync(join(DIR, arquivo), 'utf8'))
  const marcas = [...c.matchAll(/export async function (\w+)/g)].map((m) => ({ nome: m[1], i: m.index! }))
  return new Map(marcas.map((m, k) => [m.nome, c.slice(m.i, marcas[k + 1]?.i ?? c.length)]))
}

const modulosUseServer = () =>
  readdirSync(DIR).filter((n) => n.endsWith('.ts') && !/\.test\.ts$/.test(n) && /^['"]use server['"]/m.test(readFileSync(join(DIR, n), 'utf8')))

describe('trava 9 (1) — a conferência está no código, ANTES da primeira escrita', () => {
  it.each(COM_CONFERENCIA)('%s::%s chama conferirEmpresaDoRender, devolve a recusa e só depois escreve', (arquivo, nome) => {
    const corpo = corposDasActions(arquivo).get(nome)
    expect(corpo, `${arquivo}::${nome} não existe (a tabela da trava 9 envelheceu)`).toBeDefined()
    const m = /\b(\w+)\s*=\s*conferirEmpresaDoRender\(\s*aut\s*,/.exec(corpo!)
    expect(m, `${arquivo}::${nome} não confere a empresa do render antes de gravar (decisão 5)`).not.toBeNull()
    // a recusa é DEVOLVIDA, não só calculada
    expect(corpo!, `${arquivo}::${nome} calcula a recusa mas não a devolve`).toMatch(
      new RegExp(String.raw`if\s*\(\s*${m![1]}\s*\)\s*return\s*\{\s*ok:\s*false\s*,\s*erro:\s*${m![1]}\s*\}`),
    )
    const antes = corpo!.slice(0, m!.index)
    expect(TOKENS_DE_ESCRITA.test(antes), `${arquivo}::${nome} escreve ANTES de conferir a empresa do render`).toBe(false)
  })
})

describe('trava 9 (2) — toda action que usa a empresa da guarda e grava confere o render, ou é isenta com motivo', () => {
  const todas: [string, string, string][] = modulosUseServer().flatMap((a) => [...corposDasActions(a)].map(([n, corpo]) => [a, n, corpo] as [string, string, string]))
  const conferem = new Set(COM_CONFERENCIA.map(([a, n]) => `${a}::${n}`))

  it('o universo não é vazio', () => {
    expect(todas.length).toBeGreaterThan(80)
  })

  it('nenhuma action de destino S que grava ficou fora da tabela e das isenções', () => {
    const fora = todas
      .filter(([, , corpo]) => /\b(?:aut|cargo|guarda)\.empresaId\b/.test(corpo) && TOKENS_DE_ESCRITA.test(corpo))
      .map(([a, n]) => `${a}::${n}`)
      .filter((k) => !conferem.has(k) && !(k in ISENTAS))
    expect(fora, 'action que grava com a empresa da sessão SEM conferir a empresa do render — confira (decisão 5) ou isente com motivo').toEqual([])
  })

  it('as isenções são contadas, têm motivo, e apontam actions que existem e NÃO conferem (sem fantasma)', () => {
    expect(Object.keys(ISENTAS)).toHaveLength(8)
    for (const [k, motivo] of Object.entries(ISENTAS)) {
      expect(motivo.length, `${k} sem motivo`).toBeGreaterThan(30)
      const [a, n] = k.split('::')
      const corpo = corposDasActions(a).get(n)
      expect(corpo, `${k} não existe`).toBeDefined()
      expect(/conferirEmpresaDoRender\(/.test(corpo!), `${k} confere — a isenção mente`).toBe(false)
    }
  })

  it('TRAVA SINTÉTICA: uma action de destino S plantada SEM a conferência seria acusada', () => {
    const plantada = `export async function criarCoisaNova(input: { nome: string }) {
      const aut = await exigirAdmin(supabase)
      if (!aut.ok) return { ok: false, erro: aut.erro }
      await supabase.from('itens').insert({ nome: input.nome, empresa_id: aut.empresaId })
    }`
    expect(/\b(?:aut|cargo|guarda)\.empresaId\b/.test(plantada) && TOKENS_DE_ESCRITA.test(plantada)).toBe(true)
    expect(/conferirEmpresaDoRender\(/.test(plantada)).toBe(false)
  })

  it('TRAVA SINTÉTICA: conferir DEPOIS de gravar também seria acusado', () => {
    const tarde = `const x = await supabase.from('kits').insert({ a: 1 })\nconst mudou = conferirEmpresaDoRender(aut, input.empresaDoRender)`
    const m = /\b(\w+)\s*=\s*conferirEmpresaDoRender\(\s*aut\s*,/.exec(tarde)!
    expect(TOKENS_DE_ESCRITA.test(tarde.slice(0, m.index))).toBe(true)
  })
})

// -----------------------------------------------------------------------------------------------------------------------
// trava 9 (3) — o COMPORTAMENTO, a dupla aba
// -----------------------------------------------------------------------------------------------------------------------

const h = vi.hoisted(() => ({
  /** A empresa que a GUARDA devolve — a escolhida de agora (depois da troca, na outra aba). */
  empresaDaGuarda: '',
  toques: [] as string[],
}))

/** Um client que registra QUALQUER uso: a recusa tem de acontecer antes de tocar o banco, o Storage ou o Auth. */
function clienteQueRegistra(nome: string): unknown {
  const alvo = () => undefined
  const proxy: unknown = new Proxy(alvo, {
    get: (_t, prop) => {
      if (prop === 'then') return undefined
      h.toques.push(`${nome}.${String(prop)}`)
      return proxy
    },
    apply: () => {
      h.toques.push(`${nome}()`)
      return proxy
    },
  })
  return proxy
}

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => undefined }) }))
vi.mock('@/lib/observabilidade', () => ({ registrarFalha: vi.fn(), registrarAviso: vi.fn() }))
vi.mock('@/lib/auditoria-registro', () => ({ registrarEventoAdmin: vi.fn(async () => undefined) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => clienteQueRegistra('supabase') }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => clienteQueRegistra('admin') }))
vi.mock('@/lib/auth/acesso', async (original) => {
  const real = await original<typeof import('@/lib/auth/acesso')>()
  const ok = (papel: string) => async () => ({ ok: true as const, uid: 'u-teste', papel, empresaId: h.empresaDaGuarda })
  return {
    ...real,
    exigirAdmin: vi.fn(ok('admin')),
    exigirDev: vi.fn(ok('dev')),
    exigirPapel: vi.fn(ok('operador')),
    exigirEscrita: vi.fn(ok('admin')),
    exigirEscritaEm: vi.fn(ok('admin')),
  }
})

const A = '00000000-f70a-4000-8000-0000000000a1'
const B = '00000000-f70a-4000-8000-0000000000b2'

/** Como o teste chama cada action: o formulário foi desenhado com `render`; entradas mínimas e VÁLIDAS onde a validação vem antes. */
const CHAMADAS: Record<string, (m: Record<string, (...a: unknown[]) => Promise<unknown>>, render: string | undefined) => Promise<unknown>> = {
  'admin.ts::convidarUsuario': (m, r) => m.convidarUsuario({ email: 'fulano@exemplo.test', papel: 'consulta', filiais: [], empresaDoRender: r }),
  'admin.ts::gerarLinkDeAcesso': (m, r) => m.gerarLinkDeAcesso({ email: 'fulano@exemplo.test', empresaDoRender: r }),
  'admin.ts::editarUsuario': (m, r) => m.editarUsuario({ usuarioId: '00000000-0000-4000-8000-000000000001', papel: 'consulta', filiais: [], empresaDoRender: r }),
  'admin.ts::definirStatusUsuario': (m, r) => m.definirStatusUsuario({ usuarioId: '00000000-0000-4000-8000-000000000001', ativo: false, empresaDoRender: r }),
  'admin.ts::criarFilial': (m, r) => m.criarFilial({ nome: 'Filial Teste', slug: 'filial-teste', cidade: 'Cidade', empresaDoRender: r }),
  'admin.ts::criarMotivo': (m, r) => m.criarMotivo({ codigo: 'motivo-teste', rotulo: 'Motivo', aplica_a: ['entrada'], empresaDoRender: r }),
  'admin.ts::atualizarMotivo': (m, r) => m.atualizarMotivo({ codigo: 'motivo-teste', rotulo: 'Motivo', aplica_a: ['entrada'], ativo: true, empresaDoRender: r }),
  'admin.ts::tirarDaEmpresa': (m, r) => m.tirarDaEmpresa({ usuarioId: '00000000-0000-4000-8000-000000000001', empresaDoRender: r }),
  'admin.ts::acrescentarDominio': (m, r) => m.acrescentarDominio({ dominio: '@alfa.example', empresaDoRender: r }),
  'admin.ts::retirarDominio': (m, r) => m.retirarDominio({ dominio: '@alfa.example', empresaDoRender: r }),
  'senhas.ts::criarSenhaAcesso': (m, r) => m.criarSenhaAcesso({ rotulo: 'Senha de teste', senha: 'senha-de-teste-123', empresaDoRender: r }),
  'senhas.ts::testarSenhaAcesso': (m, r) => m.testarSenhaAcesso({ id: '00000000-0000-4000-8000-000000000001', senha: 'x', empresaDoRender: r }),
  'senhas.ts::definirStatusSenha': (m, r) => m.definirStatusSenha('00000000-0000-4000-8000-000000000001', false, r),
  'dev-destrutivo.ts::resetarBloco': (m, r) => m.resetarBloco({ bloco: 'acervo', filialId: null, confirmacao: 'x', justificativa: 'Justificativa de teste, longa o bastante para a validação.', empresaDoRender: r }),
  'dev.ts::alterarEmailUsuario': (m, r) => m.alterarEmailUsuario({ usuarioId: '00000000-0000-4000-8000-000000000001', email: 'novo@exemplo.test', empresaDoRender: r }),
  'dev.ts::apagarUsuario': (m, r) => m.apagarUsuario({ usuarioId: '00000000-0000-4000-8000-000000000001', confirmacao: 'x', empresaDoRender: r }),
  'dev.ts::encerrarSessoes': (m, r) => m.encerrarSessoes({ usuarioId: '00000000-0000-4000-8000-000000000001', empresaDoRender: r }),
  'importar.ts::aplicarImport': (m, r) => m.aplicarImport({ plano: {}, confirmacaoTexto: 'x', custoPreview: {}, empresaDoRender: r }),
  'itens.ts::criarItem': (m, r) => m.criarItem({ nome: 'Item de teste', grupo: 'Grupo', ordem: 1, empresaDoRender: r }),
  'itens.ts::criarItemInline': (m, r) => m.criarItemInline({ nome: 'Item de teste', grupo: 'Grupo', empresaDoRender: r }),
  'itens.ts::atualizarItem': (m, r) => m.atualizarItem({ id: 1, nome: 'Item de teste', grupo: 'Grupo', ordem: 1, ativo: true, empresaDoRender: r }),
  'itens.ts::excluirItem': (m, r) => m.excluirItem({ id: 1, empresaDoRender: r }),
  'kits.ts::criarKit': (m, r) => m.criarKit({ nome: 'Kit de teste', payload: {}, empresaDoRender: r }),
  'kits.ts::atualizarKit': (m, r) => m.atualizarKit({ id: '00000000-0000-4000-8000-000000000001', nome: 'Kit', payload: {}, empresaDoRender: r }),
  'tipos-item.ts::criarTipoItem': (m, r) => m.criarTipoItem({ slug: 'tipo-teste', rotulo: 'Tipo', ordem: 1, empresaDoRender: r }),
  'tipos-item.ts::atualizarTipoItem': (m, r) => m.atualizarTipoItem({ id: 1, rotulo: 'Tipo', ordem: 1, ativo: true, empresaDoRender: r }),
  'tipos-item.ts::definirTipoDoItem': (m, r) => m.definirTipoDoItem({ item_id: 1, tipo_id: null, empresaDoRender: r }),
  'colaboradores.ts::criarColaboradorInline': (m, r) => m.criarColaboradorInline({ nome: 'Fulano de Teste', filial_id: null, empresaDoRender: r }),
  'colaboradores.ts::criarColaborador': (m, r) => m.criarColaborador({ nome: 'Fulano de Teste', filial_id: null, empresaDoRender: r }),
  'colaboradores.ts::atualizarColaborador': (m, r) => m.atualizarColaborador({ id: '00000000-0000-4000-8000-000000000001', nome: 'Fulano de Teste', ativo: true, empresaDoRender: r }),
  'colaboradores.ts::consolidarColaboradores': (m, r) => m.consolidarColaboradores({ chaves: ['fulano de teste'], destino: 'Fulano de Teste', empresaDoRender: r }),
  'relatorios.ts::gerarRelatorio': (m, r) => m.gerarRelatorio({ filialSlug: 'filial-teste', de: '2026-11-02', ate: '2026-11-06', empresaDoRender: r }),
}

const { MSG_EMPRESA_MUDOU } = await import('@/lib/auth/acesso')

describe('trava 9 (3) — a dupla aba: o formulário de A enviado depois da troca para B é recusado e NADA é gravado', () => {
  beforeEach(() => {
    h.toques = []
    h.empresaDaGuarda = B // a troca já aconteceu na outra aba
  })

  it('a tabela de chamadas cobre exatamente as actions da tabela de fonte', () => {
    expect(Object.keys(CHAMADAS).sort()).toEqual(COM_CONFERENCIA.map(([a, n]) => `${a}::${n}`).sort())
  })

  it.each(COM_CONFERENCIA)('%s::%s: render de A, guarda em B -> MSG_EMPRESA_MUDOU, sem tocar banco, Storage nem Auth', async (arquivo, nome) => {
    const m = (await import(/* @vite-ignore */ `@/lib/actions/${arquivo.replace(/\.ts$/, '')}`)) as Record<string, (...a: unknown[]) => Promise<unknown>>
    const r = (await CHAMADAS[`${arquivo}::${nome}`](m, A)) as { ok: boolean; erro?: string }
    expect(r.ok).toBe(false)
    expect(r.erro).toBe(MSG_EMPRESA_MUDOU)
    expect(h.toques, 'a recusa tem de vir ANTES de qualquer uso do banco').toEqual([])
  })

  it.each(COM_CONFERENCIA)('%s::%s: formulário SEM a empresa do render também é recusado (campo ausente = não confere)', async (arquivo, nome) => {
    const m = (await import(/* @vite-ignore */ `@/lib/actions/${arquivo.replace(/\.ts$/, '')}`)) as Record<string, (...a: unknown[]) => Promise<unknown>>
    const r = (await CHAMADAS[`${arquivo}::${nome}`](m, undefined)) as { ok: boolean; erro?: string }
    expect(r.ok).toBe(false)
    expect(r.erro).toBe(MSG_EMPRESA_MUDOU)
    expect(h.toques).toEqual([])
  })

  it.each(COM_CONFERENCIA)('%s::%s: o formulário CERTO (render = guarda) passa da conferência', async (arquivo, nome) => {
    h.empresaDaGuarda = A
    const m = (await import(/* @vite-ignore */ `@/lib/actions/${arquivo.replace(/\.ts$/, '')}`)) as Record<string, (...a: unknown[]) => Promise<unknown>>
    // o client falso responde "tudo é um Proxy": a action pode falhar adiante; o que importa é NÃO ser a recusa da troca de aba
    const r = (await CHAMADAS[`${arquivo}::${nome}`](m, A).catch(() => ({ ok: false, erro: 'seguiu adiante' }))) as { erro?: string }
    expect(r?.erro).not.toBe(MSG_EMPRESA_MUDOU)
  })
})
