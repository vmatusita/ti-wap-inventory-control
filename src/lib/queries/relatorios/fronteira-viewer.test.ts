import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { corpoVigente } from '../../../../scripts/db/corpo-vigente.mjs'

// A FRONTEIRA DO VISUALIZADOR POR SENHA — reescrita na F68 (19/11/2026) e de novo na F68B (30/11/2026).
//
// ATÉ A v1.75.0 a premissa deste arquivo era: "o visualizador roda sob service_role; o único muro é o CÓDIGO das queries de
// relatório". A F68 a trocou: o visualizador fala SÓ pela PORTA PÚBLICA — duas funções `security definer` executáveis SÓ
// por `anon` (`relatorio_publico_abrir`, `relatorio_publico_dados`), chamadas por `src/lib/supabase/publico.ts`, um client
// sem cookie. O muro passou a ser o BANCO.
//
// A PREMISSA DE 19/11 ("o fecho não alcança `queries/**`, salvo a forma Zod do snapshot") SAIU EM 30/11/2026 (F68B,
// decisão 30/11-1 do Johnny): o relatório AO VIVO pela porta é montado pela MESMA montagem do operador
// (`src/lib/relatorios/montagem/**`), que recebe uma FONTE DE LEITURA em vez de um client. A da porta
// (`src/lib/relatorios/fonte-porta.ts`) só fala por `publico.ts`; a do operador (`queries/relatorios/fonte-operador.ts`)
// fala com o client de sessão e NUNCA entra no fecho. A árvore pública passa a importar a montagem; `queries/**` continua
// proibido, com TRÊS exceções nominais e puras (abaixo), cada uma com o motivo.
//
// DUAS METADES:
//   (mesa TS)  o fecho de imports de RUNTIME da árvore pública (`src/app/r/**`) não alcança `supabase/admin`,
//              `supabase/server`, `auth/acesso` nem `queries/**` (salvo as três exceções) — logo, nem a fonte do operador;
//              nenhum módulo do fecho cria client; só `publico.ts` fala com o banco, só as duas portas, pela porta única
//              `chamarRpc`, com o nome literal; nenhum `.from(`, nenhum `.rpc(`; e nenhum módulo da MONTAGEM importa
//              `@/lib/supabase/*` em runtime.
//   (mesa SQL) o corpo VIGENTE das duas portas E das três auxiliares de leitura da F68B só cita tabelas e funções de uma
//              lista branca com motivo — `profiles`, `colaboradores`, `membros` e `auth.users` nunca — e nenhuma coluna de
//              PESSOA aparece no corpo de `dados` nem das auxiliares; e `relatorio_publico_abrir` não tem bloco
//              `exception` (o erro do contador nunca é engolido no SQL — R-ACC-95).
//
// Sabotagens: H da F68 (`createAdminClient` na árvore pública, o client de sessão em `publico.ts`); F da F68B (um import
// de `@/lib/supabase/server` num módulo da montagem, ou a fonte do operador alcançada pela árvore pública); B (uma coluna
// de pessoa numa auxiliar); I (um `exception` em `abrir`) — docs/f68b-evidencias/.

const RAIZ = process.cwd()
const SRC = join(RAIZ, 'src')
const posix = (p: string) => relative(RAIZ, p).split(sep).join('/')

const ARVORE_PUBLICA = join(SRC, 'app', 'r')
const PUBLICO = 'src/lib/supabase/publico.ts'
const PORTAS = ['relatorio_publico_abrir', 'relatorio_publico_dados'] as const

/** A MONTAGEM do relatório (F68B, decisão 1): pura — recebe a fonte, não cria client, não chama o banco. */
const MONTAGEM = [
  'src/lib/relatorios/montagem/fonte.ts',
  'src/lib/relatorios/montagem/snapshot.ts',
  'src/lib/relatorios/montagem/estoque.ts',
  'src/lib/relatorios/montagem/movimentacoes.ts',
  'src/lib/relatorios/montagem/itens.ts',
] as const
const FONTE_DA_PORTA = 'src/lib/relatorios/fonte-porta.ts'
const FONTE_DO_OPERADOR = 'src/lib/queries/relatorios/fonte-operador.ts'

/** Módulos que a árvore pública NUNCA alcança em runtime. */
const PROIBIDOS = [
  /^src\/lib\/supabase\/admin\.ts$/,
  /^src\/lib\/supabase\/server\.ts$/,
  /^src\/lib\/auth\/acesso\.ts$/,
  /^src\/lib\/queries\//,
]
/** As exceções nominais de `queries/**`, com o motivo. TODAS são puras: a regra comportamental (nenhum `.from(`, nenhum
 *  `chamarRpc` fora de `publico.ts`, nenhum client) continua valendo para elas, arquivo por arquivo. */
const EXCECOES_DE_QUERIES: Record<string, string> = {
  'src/lib/queries/formas/relatorios-gerados.ts':
    'F68: a forma Zod do snapshot congelado — o detalhe do gerado e o ao vivo validam o snapshot JÁ projetado antes de renderizar',
  'src/lib/queries/formas/relatorios.ts':
    'F68B: as formas Zod das leituras do relatório (LEITURA_*) — publico.ts as reaproveita, sem as colunas de pessoa, para conferir cada resposta da porta',
  'src/lib/queries/relatorios/comum.ts':
    'F68B: os utilitários puros da leitura em páginas (paginarTodos, mapComLimite, os tetos CAP_*, modeloDe, ultimoPorAtivo) — sem `.from`, sem client',
}

function arquivosDe(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? arquivosDe(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}

function resolver(de: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = join(dirname(de), spec)
  else return null
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    const t = base + ext
    if (existsSync(t) && statSync(t).isFile()) return t
  }
  return null
}

/** Os especificadores de import de RUNTIME (`import type …` some na compilação e não conta). */
export function importsDeRuntime(fonte: string): string[] {
  const semComentario = fonte.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/[^\n]*$/gm, ' ')
  const out: string[] = []
  // O corpo do comando não ATRAVESSA o começo de outro `import`/`export` de linha (o token temperado): sem isso, um
  // `export type X = { … }` (sem `from`) se estendia até o `from '…'` do import de RUNTIME seguinte e o levava como
  // "type" — o import sumia do fecho (achado da revisão adversarial da F68B).
  for (const m of semComentario.matchAll(
    /(^|\n)\s*(import|export)\s+(type\s+)?(?:(?!\n\s*(?:import|export)\b)[^'"])*?\bfrom\s*['"]([^'"]+)['"]/g,
  )) {
    if (!m[3]) out.push(m[4]!)
  }
  for (const m of semComentario.matchAll(/(^|\n)\s*import\s*['"]([^'"]+)['"]/g)) out.push(m[2]!)
  return out
}

/** Os imports LOCAIS (`@/`, `./`, `../`) que o fecho não conseguiu resolver — cada um é um ponto cego da varredura. */
const NAO_RESOLVIDOS: string[] = []

function fecho(raizes: string[]): string[] {
  const vistos = new Set<string>()
  const fila = [...raizes]
  while (fila.length) {
    const a = fila.pop()!
    if (vistos.has(a)) continue
    vistos.add(a)
    for (const spec of importsDeRuntime(readFileSync(a, 'utf8'))) {
      const alvo = resolver(a, spec)
      if (!alvo && /^(@\/|\.)/.test(spec)) NAO_RESOLVIDOS.push(`${posix(a)} → ${spec}`)
      if (alvo && !vistos.has(alvo)) fila.push(alvo)
    }
  }
  return [...vistos].sort()
}

/** As chamadas ao banco num fonte: `chamarRpc(x, 'nome'`, `.rpc(`, `.from('tabela')`. */
export function chamadasAoBanco(fonte: string): { rpcs: string[]; rpcDireta: boolean; tabelas: string[] } {
  const codigo = fonte.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
  return {
    rpcs: [...codigo.matchAll(/chamarRpc\(\s*[^,]+,\s*'([^']+)'/g)].map((m) => m[1]!),
    rpcDireta: /\.rpc\s*\(/.test(codigo),
    tabelas: [...codigo.matchAll(/\.from\(\s*['"`]([^'"`]+)['"`]/g)].map((m) => m[1]!),
  }
}

const RAIZES = arquivosDe(ARVORE_PUBLICA)
const SUPERFICIE = fecho(RAIZES)
const REL = SUPERFICIE.map(posix)

describe('a fronteira da porta pública (mesa TS): a árvore /r/** só fala pelas duas funções', () => {
  it('a árvore pública existe e o fecho segue os imports — e alcança a MONTAGEM e a fonte da porta (sanidade)', () => {
    expect(RAIZES.length).toBeGreaterThanOrEqual(5)
    expect(REL).toContain(PUBLICO)
    expect(REL).toContain('src/lib/actions/porta.ts')
    expect(REL).toContain('src/components/relatorios/corpo-relatorio.tsx')
    // F68B: o ao vivo pela porta é a MESMA montagem do operador, com a fonte da porta (`fonte.ts` só tem tipos e uma
    // constante que só a fonte do operador usa em runtime — ela entra por `import type`, e não conta no fecho de runtime)
    for (const m of MONTAGEM.filter((x) => !x.endsWith('/fonte.ts'))) expect(REL, `${m} fora do fecho do ao vivo`).toContain(m)
    expect(REL).toContain(FONTE_DA_PORTA)
    // e a fonte do operador EXISTE (fora do fecho — a asserção seguinte)
    expect(existsSync(join(RAIZ, FONTE_DO_OPERADOR))).toBe(true)
    expect(readFileSync(join(RAIZ, FONTE_DO_OPERADOR), 'utf8')).toMatch(/export function fonteDoOperador\(/)
  })

  it('o fecho de runtime NÃO alcança service role, client de sessão, acesso.ts nem queries/** (salvo as 3 exceções puras) — nem a fonte do operador', () => {
    const fora = REL.filter((r) => PROIBIDOS.some((p) => p.test(r)) && !Object.hasOwn(EXCECOES_DE_QUERIES, r))
    expect(fora, 'a árvore pública alcançou um módulo proibido — a porta é só publico.ts').toEqual([])
    expect(REL).not.toContain(FONTE_DO_OPERADOR)
  })

  it('toda exceção nominal de queries/** tem motivo e é alcançada de fato (a lista não envelhece)', () => {
    for (const [arquivo, motivo] of Object.entries(EXCECOES_DE_QUERIES)) {
      expect(motivo.length, arquivo).toBeGreaterThan(40)
      expect(REL, `${arquivo} saiu do fecho — tire a exceção`).toContain(arquivo)
    }
  })

  it('o fecho resolveu TODO import local (um que não resolve seria um ponto cego) — revisão adversarial da F68B', () => {
    expect(NAO_RESOLVIDOS).toEqual([])
  })

  it('a lista MONTAGEM é a pasta montagem/ inteira (um módulo novo lá entra nas regras da montagem)', () => {
    const noDisco = readdirSync(join(RAIZ, 'src', 'lib', 'relatorios', 'montagem'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => `src/lib/relatorios/montagem/${f}`)
      .sort()
    expect([...MONTAGEM].sort()).toEqual(noDisco)
  })

  it('só publico.ts cria client no fecho (o createClient do supabase-js, sem sessão) — revisão adversarial da F68B', () => {
    const achados = SUPERFICIE.flatMap((a) => {
      const f = readFileSync(a, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
      return /\bcreateClient\b/.test(f) && posix(a) !== PUBLICO ? [posix(a)] : []
    })
    expect(achados).toEqual([])
  })

  it('nenhum arquivo do fecho cria service role ou client de sessão', () => {
    const achados = SUPERFICIE.flatMap((a) => {
      const f = readFileSync(a, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
      return /createAdminClient|createServerClient|SUPABASE_SERVICE_ROLE_KEY|@supabase\/ssr/.test(f) ? [posix(a)] : []
    })
    expect(achados).toEqual([])
  })

  it('só publico.ts chama o banco, e só as duas portas, pela porta única chamarRpc — nenhum .from(, nenhum .rpc(', () => {
    const problemas: string[] = []
    for (const a of SUPERFICIE) {
      const c = chamadasAoBanco(readFileSync(a, 'utf8'))
      const r = posix(a)
      // `rpc.ts` É a porta única (`chamarRpc`): o único `.rpc(` do app mora nele (rpc-unica-porta.test.ts)
      if (c.rpcDireta && r !== 'src/lib/supabase/rpc.ts') problemas.push(`${r}: .rpc( direto`)
      for (const t of c.tabelas) problemas.push(`${r}: .from('${t}')`)
      for (const rpc of c.rpcs) {
        if (r !== PUBLICO) problemas.push(`${r}: chamarRpc('${rpc}') fora de publico.ts`)
        else if (!(PORTAS as readonly string[]).includes(rpc)) problemas.push(`${r}: chamarRpc('${rpc}') não é uma das duas portas`)
      }
    }
    expect(problemas).toEqual([])
    // os pontos de chamada de publico.ts, CONTADOS (revisão adversarial da F68B: o conjunto deduplicado deixava passar
    // qualquer número): `abrir` uma vez (`abrirPorta`); `dados` DUAS — `pedirPorta` (os pedidos da F68: porta, sessao,
    // gerados, gerado, encerrar) e `lerPorta` (os pedidos ler_* do ao vivo, F68B, com a forma estrita de cada um).
    const contagem = chamadasAoBanco(readFileSync(join(RAIZ, PUBLICO), 'utf8')).rpcs.reduce<Record<string, number>>(
      (acc, r) => ({ ...acc, [r]: (acc[r] ?? 0) + 1 }),
      {},
    )
    expect(contagem).toEqual({ relatorio_publico_abrir: 1, relatorio_publico_dados: 2 })
  })

  it('nenhum módulo da MONTAGEM importa @/lib/supabase/* em runtime (só `import type`), nem queries/** além dos utilitários puros', () => {
    const problemas: string[] = []
    for (const m of MONTAGEM) {
      const caminho = join(RAIZ, m)
      expect(existsSync(caminho), `${m} não existe`).toBe(true)
      for (const spec of importsDeRuntime(readFileSync(caminho, 'utf8'))) {
        const alvo = resolver(caminho, spec)
        const r = alvo ? posix(alvo) : spec
        if (/^@\/lib\/supabase\//.test(spec) || /^src\/lib\/supabase\//.test(r)) problemas.push(`${m}: importa ${spec} em runtime`)
        if (/^src\/lib\/queries\//.test(r) && r !== 'src/lib/queries/relatorios/comum.ts') problemas.push(`${m}: importa ${r}`)
        if (r === FONTE_DO_OPERADOR || r === FONTE_DA_PORTA) problemas.push(`${m}: importa uma FONTE (${r}) — a montagem recebe a fonte, não a escolhe`)
      }
    }
    expect(problemas).toEqual([])
  })

  it('o fecho é ESTÁTICO (nenhum import dinâmico) e todo chamarRpc tem o nome LITERAL — sem eles a varredura fica cega', () => {
    const cegos: string[] = []
    for (const a of SUPERFICIE) {
      // o fonte CRU, sem tirar comentários: tirá-los por regex morde dentro de string (`'https://x'; import('y')`) e
      // esconderia o caso — aqui um comentário que cite `import(` só deixa o teste vermelho (o lado seguro, a régua
      // de confinamento-viewer.test.ts)
      const f = readFileSync(a, 'utf8')
      // `import(…)`, `require(…)`, `next/dynamic`, `React.lazy`: o alvo não está no grafo que esta trava lê
      if (/\bimport\s*\(|\brequire\s*\(|next\/dynamic|\blazy\s*\(/.test(f)) cegos.push(`${posix(a)}: import dinâmico`)
      // um chamarRpc com o nome numa variável não é visto pelo detector de rpcs acima
      const chamadas = [...f.matchAll(/\bchamarRpc\s*\(/g)].length
      const literais = [...f.matchAll(/\bchamarRpc\s*\(\s*[^,]+,\s*'[^']+'/g)].length
      if (posix(a) !== 'src/lib/supabase/rpc.ts' && chamadas !== literais) cegos.push(`${posix(a)}: chamarRpc sem nome literal`)
    }
    expect(cegos).toEqual([])
  })

  it('publico.ts é o client SEM sessão: supabase-js puro, chave anon, nada de cookie', () => {
    const f = readFileSync(join(RAIZ, PUBLICO), 'utf8').replace(/\/\/[^\n]*/g, ' ')
    expect(f).toContain("from '@supabase/supabase-js'")
    expect(f).toContain('NEXT_PUBLIC_SUPABASE_ANON_KEY')
    expect(f).toMatch(/persistSession:\s*false/)
    expect(f).toMatch(/autoRefreshToken:\s*false/)
    expect(f).toMatch(/detectSessionInUrl:\s*false/)
    expect(f).not.toMatch(/next\/headers|cookies\(|@\/lib\/supabase\/server|@supabase\/ssr|SERVICE_ROLE/)
    expect(f).toMatch(/^import 'server-only'/m)
  })

  it('o detector reprova o que deve (guarda do próprio teste — sabotagens H e F)', () => {
    expect(importsDeRuntime("import { createAdminClient } from '@/lib/supabase/admin'")).toEqual(['@/lib/supabase/admin'])
    expect(importsDeRuntime("import type { Filial } from '@/lib/queries/filiais'")).toEqual([])
    expect(importsDeRuntime("import { createClient } from '@/lib/supabase/server'")).toEqual(['@/lib/supabase/server'])
    expect(importsDeRuntime("import type { DbClient } from '@/lib/auth/acesso'")).toEqual([])
    // um `export type` sem `from` ANTES de um import de runtime não o esconde (o achado da revisão da F68B)
    expect(
      importsDeRuntime("export type Linha = { id: string }\nimport { createClient } from '@/lib/supabase/server'"),
    ).toEqual(['@/lib/supabase/server'])
    expect(
      importsDeRuntime("export type Linha = {\n  id: string\n}\n\nimport { createAdminClient } from '@/lib/supabase/admin'"),
    ).toEqual(['@/lib/supabase/admin'])
    // e o re-export só de tipo continua fora; o de valor, dentro
    expect(importsDeRuntime("export type { Filial } from '@/lib/queries/filiais'")).toEqual([])
    expect(importsDeRuntime("export { fonteDoOperador } from './fonte-operador'")).toEqual(['./fonte-operador'])
    expect(chamadasAoBanco("await supabase.from('senhas_acesso').select('*')").tabelas).toEqual(['senhas_acesso'])
    expect(chamadasAoBanco("chamarRpc(c, 'papel_atual')").rpcs).toEqual(['papel_atual'])
    expect(chamadasAoBanco("client.rpc('x')").rpcDireta).toBe(true)
    expect(chamadasAoBanco('Array.from(x)').tabelas).toEqual([])
  })
})

describe('a fronteira da porta pública (mesa SQL): as portas e as auxiliares só citam o que a lista deixa', () => {
  /** As tabelas que cada função da porta pode tocar, com o motivo. */
  const TABELAS: Record<string, Record<string, string>> = {
    relatorio_publico_abrir: {
      'public.empresas': 'o slug da rota → a empresa',
      'public.senhas_acesso': 'as candidatas bcrypt da empresa',
      'public.sessoes_visualizador': 'a sessão nasce aqui (e a faxina)',
      'public.porta_tentativas': 'o contador, antes de qualquer senha',
    },
    relatorio_publico_dados: {
      'public.empresas': 'o nome da empresa (porta, sessao)',
      'public.senhas_acesso': 'a senha da sessão ainda ativa',
      'public.sessoes_visualizador': 'a sessão conferida e encerrada',
      'public.relatorios_gerados': 'os gerados DA EMPRESA DA SESSÃO',
      'public.filiais': 'o filtro dos gerados; a filial pedida e o recorte das leituras (F68B)',
      'public.tipos_item': 'o vocabulário dos itens faltantes (gerado e ao vivo)',
    },
    relatorio_publico_ler_ativos: {
      'public.ativos': 'o estado atual e os dados de um lote de ativos, da empresa da sessão',
      'public.anotacoes': 'as anotações dos casos de manutenção, sem autor',
    },
    relatorio_publico_ler_movimentacoes: {
      'public.movimentacoes': 'as movimentações do período, dos casos e os estornos, da empresa da sessão',
      'public.ativos': 'o ativo de cada linha das tabelas do período (o embed do operador)',
      'public.filiais': 'o nome da filial de origem e de destino (o embed do operador)',
      'public.motivos': 'o rótulo do motivo (o embed do operador)',
    },
    relatorio_publico_ler_itens: {
      'public.itens': 'o mínimo do catálogo e o item de cada lançamento',
      'public.lancamentos_item': 'os lançamentos, as observações e os estornos de itens, da empresa da sessão',
      'public.filiais': 'o nome da filial de cada lançamento (o embed do operador)',
    },
  }
  /** As funções de relatório que uma auxiliar pode chamar no FROM (as `rel_*_filiais`, recortadas pela empresa). */
  const FUNCOES: Record<string, Record<string, string>> = {
    relatorio_publico_ler_ativos: { 'public.rel_estoque_asof_filiais': 'o estado AS-OF (sem as colunas de pessoa na saída)' },
    relatorio_publico_ler_movimentacoes: {
      'public.rel_mov_por_mes_filiais': 'a série mensal',
      'public.rel_por_motivo_filiais': 'saídas/devoluções por motivo',
      'public.rel_resumo_filiais': 'o resumo do período',
    },
    relatorio_publico_ler_itens: {
      'public.rel_saldo_itens_filiais': 'o saldo de itens em dois níveis',
      'public.rel_mov_itens_filiais': 'a movimentação de itens no período',
      'public.rel_frescor_itens_filiais': 'o último lançamento por grupo',
    },
  }
  const NUNCA = ['public.profiles', 'public.colaboradores', 'public.membros', 'auth.users']
  /** As colunas (e o embed) de PESSOA que nenhuma leitura da porta seleciona (decisão 5). */
  const PESSOA = /\b(colaborador|setor|colaborador_atual|setor_atual|colaborador_id|criado_por|autor|resolvida_por|gerado_por)\b/i

  const codigoDe = (nome: string) => corpoVigente(`public.${nome}`).sql.replace(/--[^\n]*/g, ' ')

  for (const nome of Object.keys(TABELAS)) {
    it(`${nome}: só tabelas (e funções) da lista branca, e nunca pessoas`, () => {
      const codigo = codigoDe(nome)
      // uma FUNÇÃO no FROM/JOIN (`from public.rel_x(…)`) não é tabela; `insert into public.t (colunas)` é tabela
      const citadas = [...codigo.matchAll(/\b(from|join|update|into|using)\s+((?:public|auth)\.\w+)\s*(\()?/gi)]
      const ehFuncao = (m: RegExpMatchArray) => Boolean(m[3]) && /^(from|join)$/i.test(m[1]!)
      const tabelas = [...new Set(citadas.filter((m) => !ehFuncao(m)).map((m) => m[2]!.toLowerCase()))]
      const funcoes = [...new Set(citadas.filter(ehFuncao).map((m) => m[2]!.toLowerCase()))]
      expect(tabelas.length).toBeGreaterThan(0)
      expect(tabelas.filter((t) => !Object.hasOwn(TABELAS[nome]!, t)), nome).toEqual([])
      expect(funcoes.filter((f) => !Object.hasOwn(FUNCOES[nome] ?? {}, f)), `${nome}: função no FROM fora da lista`).toEqual([])
      for (const t of NUNCA) expect(codigo.toLowerCase(), `${nome} cita ${t}`).not.toContain(t)
    })
  }

  for (const nome of ['relatorio_publico_dados', 'relatorio_publico_ler_ativos', 'relatorio_publico_ler_movimentacoes', 'relatorio_publico_ler_itens']) {
    it(`${nome}: nenhuma coluna de PESSOA no corpo (decisão 5 — nem selecionada, nem lida)`, () => {
      const achado = PESSOA.exec(codigoDe(nome))
      expect(achado?.[0] ?? null, nome).toBeNull()
    })
  }

  it('as três auxiliares são security INVOKER, com search_path vazio, e nascem sem EXECUTE para ninguém', () => {
    for (const nome of ['relatorio_publico_ler_ativos', 'relatorio_publico_ler_movimentacoes', 'relatorio_publico_ler_itens']) {
      const { sql, arquivo } = corpoVigente(`public.${nome}`)
      const cabeca = sql.slice(0, sql.search(/\bas\s+\$\$/i))
      expect(cabeca, nome).not.toMatch(/security\s+definer/i)
      expect(cabeca, nome).toMatch(/set\s+search_path\s*=\s*''/i)
      const migration = readFileSync(join(RAIZ, 'supabase', 'migrations', arquivo), 'utf8')
      expect(migration, `${arquivo}: o revoke dos quatro papéis`).toMatch(
        new RegExp(`revoke all on function public\\.${nome}\\([^)]*\\) from public, anon, authenticated, service_role;`),
      )
      expect(migration, `${arquivo}: grant numa auxiliar`).not.toMatch(new RegExp(`grant [^;]*on function public\\.${nome}\\(`, 'i'))
    }
  })

  it('o mesmo trabalho tem o mesmo custo: o sal fictício de abrir tem o custo da criação, e o laço o teto da criação', () => {
    const abrir = corpoVigente('public.relatorio_publico_abrir(text, text, text)').sql
    const criar = corpoVigente('public.senha_acesso_criar(uuid, text, text)').sql
    const custo = /k_custo constant int := (\d+);/.exec(criar)?.[1]
    const sal = /k_sal_ficticio constant text := '\$2a\$(\d\d)\$[./A-Za-z0-9]{22}';/.exec(abrir)?.[1]
    expect(custo).toBeDefined()
    expect(Number(sal)).toBe(Number(custo))
    const teto = /k_max_ativas constant int := (\d+);/.exec(criar)?.[1]
    const laco = /k_max_candidatas constant int := (\d+);/.exec(abrir)?.[1]
    expect(laco).toBe(teto)
  })

  it('o laço da senha faz SEMPRE k_max_candidatas crypt(): sem saída antecipada, o resultado guardado antes de comparar', () => {
    // A medição de tempo do ensaio (n = 30 por caminho) prova a forma UMA vez; esta trava a segura no CI: um `exit`, um
    // `return` ou um `continue` dentro do laço, ou um crypt() só dentro do `if`, fariam a senha certa custar menos que a
    // errada — o oráculo de tempo que as cinco recusas iguais fecham.
    const abrir = corpoVigente('public.relatorio_publico_abrir(text, text, text)').sql.replace(/--[^\n]*/g, ' ')
    const lacos = [...abrir.matchAll(/\bfor\s+(\w+)\s+in\s+1\s*\.\.\s*k_max_candidatas\s+loop\b([\s\S]*?)\bend\s+loop\b/gi)]
    expect(lacos).toHaveLength(1)
    const corpo = lacos[0]![2]!
    expect(corpo, 'saída antecipada dentro do laço').not.toMatch(/\b(exit|return|continue|raise)\b/i)
    // o hash do passo: a candidata OU o sal fictício (nunca "pular" a que falta)
    expect(corpo).toMatch(/v_h\s*:=\s*coalesce\(\s*v_hashes\[\s*\w+\s*\]\s*,\s*k_sal_ficticio\s*\)\s*;/i)
    // o crypt() incondicional, ANTES do primeiro `if`
    const crypt = corpo.search(/\bv_r\s*:=\s*extensions\.crypt\(/i)
    const primeiroIf = corpo.search(/\bif\b/i)
    expect(crypt).toBeGreaterThanOrEqual(0)
    expect(primeiroIf).toBeGreaterThan(crypt)
    // e nenhum OUTRO crypt() fora do laço (o trabalho por chamada é o do laço, nem mais, nem menos)
    expect([...abrir.matchAll(/\bextensions\.crypt\(/gi)]).toHaveLength(1)
  })

  it('relatorio_publico_abrir NÃO tem bloco exception (F68B, fato 19): um erro do contador derruba a chamada inteira, nunca é engolido', () => {
    // R-ACC-95: erro no contador → a função falha e NADA é conferido. Um `begin … exception when others then …` em volta
    // do contador (ou de qualquer trecho) o transformaria em "segue sem contar" — o caminho que a F64 fechou no app e a F68
    // levou para o banco. Até a F68B, só o md5 do prosrc segurava isto; agora é a forma do corpo.
    const abrir = corpoVigente('public.relatorio_publico_abrir(text, text, text)').sql.replace(/--[^\n]*/g, ' ')
    expect(abrir).not.toMatch(/\bexception\b/i)
  })

  it('as constantes do SQL das leituras são as do TypeScript (os marcadores e os tipos de cada tabela do período)', async () => {
    const { OBS_CARGA_GOLIVE, OBS_IMPORT_STARTUP, OBS_SALDO_INICIAL } = await import('@/lib/dominio')
    const { TIPOS_DA_TABELA } = await import('@/lib/relatorios/montagem/fonte')
    const mov = codigoDe('relatorio_publico_ler_movimentacoes')
    const itens = codigoDe('relatorio_publico_ler_itens')
    expect(mov).toContain(`'${OBS_CARGA_GOLIVE}'`)
    expect(mov).toContain(`'${OBS_IMPORT_STARTUP}%'`)
    expect(itens).toContain(`'${OBS_SALDO_INICIAL}'`)
    for (const [familia, tipos] of Object.entries(TIPOS_DA_TABELA)) {
      const lista = tipos.map((t) => `'${t}'`).join(', ')
      expect(mov, `a família ${familia}`).toContain(`when '${familia}' then array[${lista}]::public.tipo_movimentacao[]`)
    }
  })

  it('o detector da mesa SQL distingue tabela de função e acha a coluna de pessoa (guarda do próprio teste)', () => {
    const r = [...'select * from public.ativos a join public.rel_x(p) r on true; insert into public.t (c) values (1)'.matchAll(/\b(from|join|update|into|using)\s+((?:public|auth)\.\w+)\s*(\()?/gi)]
    expect(r.map((m) => [m[2], Boolean(m[3]) && /^(from|join)$/i.test(m[1]!)])).toEqual([
      ['public.ativos', false], ['public.rel_x', true], ['public.t', false],
    ])
    expect(PESSOA.test('select a.colaborador_atual from x')).toBe(true)
    expect(PESSOA.test("select m.observacao, m.chamado from x")).toBe(false)
  })
})
