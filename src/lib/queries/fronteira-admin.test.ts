import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'

// A FRONTEIRA DE `queries/admin.ts` — ALLOW-LIST desde o nascimento (F69 · Frente B · decisão 12).
//
// `src/lib/queries/admin.ts` é o segundo módulo do sistema que lê PESSOAS por fora da RLS (o primeiro é a porta do
// visualizador). Até a F69 ele enumerava o projeto Auth inteiro para achar e-mails e lia a empresa legada fixa. O
// tripwire do viewer nasceu deny-list e por isso estava furado; este nasce ALLOW-LIST: tudo o que não está nomeado aqui,
// com motivo, reprova.
//
//   1. `.from('X')` em `queries/admin.ts` só nas relações da lista DO CLIENT que faz a leitura (o de sessão e o
//      administrativo em listas separadas — derivadas do censo do PLAN-F69 §2);
//   2. RPC (`chamarRpc(…, 'nome', …)`) em `queries/admin.ts` só as da lista;
//   3. `auth.admin.<método>` em QUALQUER arquivo de `src/` só nos arquivos e métodos da lista nominal, com motivo;
//   4. o texto `listUsers` em lugar nenhum de `src/` (fora desta trava): a enumeração do Auth saiu do sistema;
//   5. toda função exportada de `queries/admin.ts` recebe `empresaId: string` como 1º parâmetro, obrigatório, sem default;
//   6. `EMPRESA_LEGADA_ID` em lugar nenhum de `queries/admin.ts` — a empresa vem do chamador (contado na catraca da legada).

const RAIZ = process.cwd()
const ALVO = join('src', 'lib', 'queries', 'admin.ts')
const ESTE = join('src', 'lib', 'queries', 'fronteira-admin.test.ts')

/** As relações que o client de SESSÃO lê em `queries/admin.ts` (a RLS vale; o filtro de empresa é explícito também). */
const FROM_SESSAO: Record<string, string> = {
  filiais: 'as filiais DA EMPRESA para o vínculo e a tela de filiais (`.eq(empresa_id)`)',
  membros: 'o cargo e a situação das pessoas DA EMPRESA na lista de usuários (`.eq(empresa_id)`)',
  motivos: 'o vocabulário de motivos DA EMPRESA (`.eq(empresa_id)`)',
  operador_filiais: 'as filiais de escrita das pessoas DA EMPRESA (`.eq(empresa_id)`)',
  profiles: 'o nome e a data dos perfis cujos ids vieram dos membros DA EMPRESA (`.in(id)`)',
  unidades_apelidos: 'os apelidos de unidade DA EMPRESA (`.eq(empresa_id)`)',
  v_estoque_atual: 'o total de ativos por filial, restrito aos IDS das filiais DA EMPRESA (a view não tem empresa_id; filial_id desde a 0233)',
}

/** As relações que o client ADMINISTRATIVO lê em `queries/admin.ts` — só onde a decisão não pode depender de policy. */
const FROM_ADMIN: Record<string, string> = {
  membros: 'o conjunto REAL de administradores da empresa e o estado do alvo — a trava do último administrador e as de autoproteção não podem depender de policy',
  operador_filiais: 'os vínculos do alvo, o "antes" das travas de autoproteção (mesma razão)',
  profiles: 'o perfil vivo do alvo e dos administradores (mesma razão; a policy de profiles muda na F69)',
}

/** As RPCs que `queries/admin.ts` chama (todas com a sessão de quem pede; o banco recusa quem não é admin da empresa). */
const RPCS: Record<string, string> = {
  conta_por_email: 'a busca por e-mail sem enumerar o Auth: id, se é membro DESTA empresa, e só o booleano de outra',
  contas_da_empresa: 'e-mail, último acesso e bloqueio de login só dos membros da empresa',
  senhas_acesso_da_empresa: 'as senhas da empresa sem o hash, com o formato',
  // F70C (0244/0246)
  dominios_da_empresa: 'os domínios de e-mail aceitos pela empresa (o convite, o link de acesso, a troca de e-mail e a aba Domínios)',
  login_bloqueado_desejado: 'a releitura do login desejado de um membro DESTA empresa (a reconciliação com o Auth) — só o booleano',
}

/** `auth.admin.<método>`: o ÚNICO lugar onde o app fala com o Auth administrativo, sempre DEPOIS da resposta do banco. */
const AUTH_ADMIN: Record<string, Record<string, string>> = {
  [join('src', 'lib', 'queries', 'admin.ts')]: {},
  [join('src', 'lib', 'actions', 'admin.ts')]: {
    generateLink: 'o link de convite (conta nova) e o de recuperação — só com a decisão do módulo convite.ts, tirada da resposta do banco (conta_por_email)',
    updateUserById: 'o bloqueio de login — só com a decisão de conta-compartilhada.ts, tirada da resposta do banco (sem vínculo ativo)',
  },
  [join('src', 'lib', 'actions', 'rede-empresas.ts')]: {
    updateUserById: 'F73: o bloqueio de login das contas que a RPC remover_empresa devolveu como SEM vínculo ativo em empresa nenhuma (a regra da F69), depois da transação da remoção',
  },
  [join('src', 'lib', 'actions', 'dev.ts')]: {
    updateUserById: 'a troca de e-mail (depois de conferir_troca_de_email) e o bloqueio de emergência quando a remoção da conta falha (depois de apagar_usuario)',
    deleteUser: 'a remoção da conta do Auth, depois de apagar_usuario (que recusa conta de outra empresa, salvo a plataforma)',
  },
}

function arquivosDe(pasta: string): string[] {
  const out: string[] = []
  for (const e of readdirSync(join(RAIZ, pasta), { withFileTypes: true })) {
    const p = join(pasta, e.name)
    if (e.isDirectory()) out.push(...arquivosDe(p))
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p)
  }
  return out
}
const ehTeste = (p: string) => /\.(test|dom\.test)\.(ts|tsx)$/.test(p)
const fonte = (p: string) => readFileSync(join(RAIZ, p), 'utf8')
const arvore = (p: string) =>
  ts.createSourceFile(p, fonte(p), ts.ScriptTarget.Latest, true, p.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

function visitar(n: ts.Node, f: (n: ts.Node) => void) {
  f(n)
  ts.forEachChild(n, (c) => visitar(c, f))
}

/** O identificador na base de uma cadeia `x.y.z(…)`. */
function base(e: ts.Expression): string | null {
  let cur: ts.Expression = e
  while (ts.isPropertyAccessExpression(cur) || ts.isCallExpression(cur) || ts.isAwaitExpression(cur) || ts.isParenthesizedExpression(cur)) {
    cur = ts.isPropertyAccessExpression(cur) ? cur.expression : ts.isCallExpression(cur) ? cur.expression : cur.expression
  }
  return ts.isIdentifier(cur) ? cur.text : null
}

/** Variável → client, dentro de cada função: `createAdminClient()` = admin; `createClient()` (sessão) = sessao. */
function clientes(sf: ts.SourceFile): Map<ts.Node, Map<string, 'admin' | 'sessao'>> {
  const porFuncao = new Map<ts.Node, Map<string, 'admin' | 'sessao'>>()
  visitar(sf, (n) => {
    if (!ts.isVariableDeclaration(n) || !ts.isIdentifier(n.name) || !n.initializer) return
    let init: ts.Expression = n.initializer
    if (ts.isAwaitExpression(init)) init = init.expression
    if (!ts.isCallExpression(init) || !ts.isIdentifier(init.expression)) return
    const tipo = init.expression.text === 'createAdminClient' ? 'admin' : init.expression.text === 'createClient' ? 'sessao' : null
    if (!tipo) return
    let f: ts.Node = n
    while (f.parent && !ts.isFunctionLike(f)) f = f.parent
    if (!porFuncao.has(f)) porFuncao.set(f, new Map())
    porFuncao.get(f)!.set(n.name.text, tipo)
  })
  return porFuncao
}

function funcaoDe(n: ts.Node): ts.Node {
  let f: ts.Node = n
  while (f.parent && !ts.isFunctionLike(f)) f = f.parent
  return f
}

describe('fronteira de queries/admin.ts — o que ela lê', () => {
  const sf = arvore(ALVO)
  const porFuncao = clientes(sf)

  it('todo .from(X) está na allow-list DO CLIENT que lê', () => {
    const fora: string[] = []
    let total = 0
    visitar(sf, (n) => {
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'from') return
      total++
      const arg = n.arguments[0]
      const rel = arg && ts.isStringLiteral(arg) ? arg.text : '(não literal)'
      const id = base(n.expression.expression)
      const tipo = id ? porFuncao.get(funcaoDe(n))?.get(id) : undefined
      const lista = tipo === 'admin' ? FROM_ADMIN : tipo === 'sessao' ? FROM_SESSAO : null
      const linha = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
      if (!lista) fora.push(`${ALVO}:${linha} .from('${rel}') por um client que não é createClient()/createAdminClient()`)
      else if (!(rel in lista)) fora.push(`${ALVO}:${linha} .from('${rel}') pelo client ${tipo} — fora da allow-list`)
    })
    expect(total).toBeGreaterThan(0)
    expect(fora).toEqual([])
  })

  it('toda RPC chamada está na lista (e é chamada pela porta única, chamarRpc)', () => {
    const fora: string[] = []
    visitar(sf, (n) => {
      if (!ts.isCallExpression(n)) return
      if (ts.isIdentifier(n.expression) && n.expression.text === 'chamarRpc') {
        const nome = n.arguments[1]
        const rpc = nome && ts.isStringLiteral(nome) ? nome.text : '(não literal)'
        if (!(rpc in RPCS)) fora.push(`chamarRpc(…, '${rpc}')`)
      }
      if (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'rpc') fora.push('.rpc( direto')
    })
    expect(fora).toEqual([])
  })

  // As relações SEM empresa_id — o recorte delas vem de outra leitura já filtrada pela empresa, com o motivo.
  const SEM_COLUNA_DE_EMPRESA: Record<string, string> = {
    profiles: 'a conta não tem empresa: os ids vêm dos membros DA EMPRESA (.in(id, ids)) ou é o próprio alvo (getEstadoUsuario/idsDeAdminsAtivos)',
    v_estoque_atual: 'a view não tem empresa_id: a leitura se restringe aos ids das filiais DA EMPRESA (.in(filial_id, ids), F70)',
  }

  it('todo .from(X) de relação com empresa_id filtra .eq(empresa_id, empresaId) na própria cadeia (decisão 11: não depende de policy)', () => {
    const sem: string[] = []
    visitar(sf, (n) => {
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'from') return
      const arg = n.arguments[0]
      const rel = arg && ts.isStringLiteral(arg) ? arg.text : '(não literal)'
      if (rel in SEM_COLUNA_DE_EMPRESA) return
      let cur: ts.Node = n
      let filtra = false
      while (ts.isPropertyAccessExpression(cur.parent) && ts.isCallExpression(cur.parent.parent)) {
        const chamada = cur.parent.parent
        const [a0, a1] = chamada.arguments
        if (cur.parent.name.text === 'eq' && a0 && ts.isStringLiteral(a0) && a0.text === 'empresa_id' && a1 && ts.isIdentifier(a1) && a1.text === 'empresaId') {
          filtra = true
        }
        cur = chamada
      }
      if (!filtra) sem.push(`${ALVO}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} .from('${rel}') sem .eq('empresa_id', empresaId)`)
    })
    expect(sem).toEqual([])
  })

  it('toda função exportada USA o empresaId (não só o recebe)', () => {
    const naoUsa: string[] = []
    for (const st of sf.statements) {
      if (!ts.isFunctionDeclaration(st) || !st.name || !st.body) continue
      if (!ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
      let usa = false
      visitar(st.body, (n) => {
        if (ts.isIdentifier(n) && n.text === 'empresaId') usa = true
      })
      if (!usa) naoUsa.push(st.name.text)
    }
    expect(naoUsa).toEqual([])
  })

  it('EMPRESA_LEGADA_ID não aparece em queries/admin.ts — a empresa vem do chamador', () => {
    expect(fonte(ALVO)).not.toMatch(/\bEMPRESA_LEGADA_ID\b/)
  })

  it('toda função exportada recebe empresaId: string como 1º parâmetro, obrigatório e sem default', () => {
    const ruins: string[] = []
    let exportadas = 0
    for (const st of sf.statements) {
      const exportada = ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      if (!exportada) continue
      const fns: { nome: string; params: ts.NodeArray<ts.ParameterDeclaration> }[] = []
      if (ts.isFunctionDeclaration(st) && st.name) fns.push({ nome: st.name.text, params: st.parameters })
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)) && ts.isIdentifier(d.name)) {
            fns.push({ nome: d.name.text, params: d.initializer.parameters })
          }
        }
      }
      for (const { nome, params } of fns) {
        exportadas++
        const p = params[0]
        const ok =
          p && ts.isIdentifier(p.name) && p.name.text === 'empresaId' && !p.questionToken && !p.initializer &&
          p.type?.kind === ts.SyntaxKind.StringKeyword
        if (!ok) ruins.push(nome)
      }
    }
    expect(exportadas).toBeGreaterThanOrEqual(10)
    expect(ruins).toEqual([])
  })
})

describe('fronteira do Auth administrativo em src/', () => {
  const codigo = arquivosDe('src').filter((p) => !ehTeste(p))

  const terminaEmAuth = (e: ts.Expression) =>
    (ts.isPropertyAccessExpression(e) && e.name.text === 'auth') || (ts.isIdentifier(e) && e.text === 'auth')

  it('auth.admin.<método>( só nos arquivos e métodos da lista nominal (com motivo) — e SEMPRE como chamada direta', () => {
    const fora: string[] = []
    for (const p of codigo) {
      const sf = arvore(p)
      visitar(sf, (n) => {
        // `<x>.auth.admin` — o ponto de partida; o que vem depois tem de ser `.metodo(` e nada mais
        if (!ts.isPropertyAccessExpression(n) || n.name.text !== 'admin' || !terminaEmAuth(n.expression)) return
        const linha = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
        const onde = `${p.split(sep).join('/')}:${linha}`
        const uso = n.parent
        const chamada = uso && ts.isPropertyAccessExpression(uso) && uso.expression === n ? uso.parent : undefined
        if (!uso || !ts.isPropertyAccessExpression(uso) || !chamada || !ts.isCallExpression(chamada) || chamada.expression !== uso) {
          // \`const a = x.auth.admin\`, \`x.auth.admin['m']\`, \`foo(x.auth.admin)\`: o Auth administrativo escapa da lista nominal
          fora.push(`${onde} auth.admin sem ser seguido de .<método>( — não é chamada direta`)
          return
        }
        const permitidos = AUTH_ADMIN[p]
        if (!permitidos || !(uso.name.text in permitidos)) fora.push(`${onde} auth.admin.${uso.name.text}`)
      })
      visitar(sf, (n) => {
        const linha = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1
        const onde = `${p.split(sep).join('/')}:${linha}`
        // `x.auth['admin']`
        if (ts.isElementAccessExpression(n) && terminaEmAuth(n.expression) && n.argumentExpression && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'admin') {
          fora.push(`${onde} auth['admin']`)
        }
        // `const { admin } = x.auth` e `const { auth: { admin } } = x`
        if (ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent)) {
          const nome = (n.propertyName ?? n.name) as ts.Node
          const ehAdmin = (ts.isIdentifier(nome) || ts.isStringLiteralLike(nome)) && nome.text === 'admin'
          if (ehAdmin) {
            const dono = n.parent.parent
            if (ts.isVariableDeclaration(dono) && dono.initializer && terminaEmAuth(dono.initializer)) fora.push(`${onde} const { admin } = …auth`)
            if (ts.isParameter(dono)) fora.push(`${onde} parâmetro desestruturado { admin }`)
            if (ts.isBindingElement(dono) && dono.propertyName && ts.isIdentifier(dono.propertyName) && dono.propertyName.text === 'auth') {
              fora.push(`${onde} { auth: { admin } }`)
            }
          }
        }
      })
    }
    expect(fora).toEqual([])
  })

  it('createAdminClient não ganha apelido (import … as) nem namespace (import * as ns from supabase/admin) em src/', () => {
    const fora: string[] = []
    for (const p of codigo) {
      const sf = arvore(p)
      for (const st of sf.statements) {
        if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
        const modulo = st.moduleSpecifier.text
        const nb = st.importClause?.namedBindings
        if (!nb) continue
        if (ts.isNamespaceImport(nb) && modulo === '@/lib/supabase/admin') fora.push(`${p}: import * as ${nb.name.text} from '${modulo}'`)
        if (ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            if (el.propertyName?.text === 'createAdminClient') fora.push(`${p}: createAdminClient as ${el.name.text}`)
          }
        }
      }
    }
    expect(fora).toEqual([])
  })

  it('queries/admin.ts não reexporta função (export { … }) nem exporta const <x> = <chamada>( cuja função embrulhada não recebe empresaId', () => {
    const sf = arvore(ALVO)
    const ruins: string[] = []
    for (const st of sf.statements) {
      if (ts.isExportDeclaration(st) && !st.isTypeOnly) ruins.push('export { … } de valor')
      if (ts.isExportAssignment(st)) ruins.push('export default')
      if (ts.isVariableStatement(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
        for (const d of st.declarationList.declarations) {
          const ini = d.initializer
          if (!ini || ts.isArrowFunction(ini) || ts.isFunctionExpression(ini)) continue
          if (ts.isCallExpression(ini) || ts.isIdentifier(ini)) {
            const embrulhada = ts.isCallExpression(ini)
              ? ini.arguments.find((a): a is ts.ArrowFunction | ts.FunctionExpression => ts.isArrowFunction(a) || ts.isFunctionExpression(a))
              : undefined
            const p0 = embrulhada?.parameters[0]
            const ok = p0 && ts.isIdentifier(p0.name) && p0.name.text === 'empresaId' && !p0.questionToken && !p0.initializer
            if (!ok) ruins.push(`export const ${ts.isIdentifier(d.name) ? d.name.text : '?'} = <chamada/alias> sem empresaId obrigatório`)
          }
        }
      }
    }
    expect(ruins).toEqual([])
  })

  // Os módulos que queries/admin.ts pode importar. Um `.from`/`.rpc` movido para um helper fora desta lista não escapa:
  // o helper tem de entrar aqui, com motivo, e passar pela mesma allow-list.
  const IMPORTS_DE_QUERIES_ADMIN: Record<string, string> = {
    'server-only': 'marca o módulo como só de servidor',
    '@/lib/supabase/server': 'o client de SESSÃO (createClient)',
    '@/lib/supabase/admin': 'o client ADMINISTRATIVO, só onde a decisão não pode depender de policy',
    '@/lib/observabilidade': 'o registro de falha (registrarFalha)',
    '@/lib/dominio': 'só tipo: TipoMovimentacao',
    '@/lib/auth/papeis': 'só tipo: PapelUsuario',
    '@/lib/supabase/rpc': 'a porta única de RPC (chamarRpc)',
    '@/lib/supabase/linhas': 'conferência da forma das linhas (linhaOuFalha, linhasOuFalha)',
    '@/lib/auth/convite': 'RespostaConta, o mapeamento puro respostaDeConta e o erro de busca',
    '@/lib/queries/montar-lista-usuarios': 'a montagem PURA da lista (não lê nada)',
    '@/lib/queries/formas/admin': 'as formas das leituras (zod)',
    '@/lib/auth/login-desejado': 'só tipo: Releitura (a resposta da releitura do login, F70C)',
  }

  it('queries/admin.ts só importa módulos da allow-list (um .from movido para um helper é pego aqui)', () => {
    const sf = arvore(ALVO)
    const fora: string[] = []
    for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
        if (!(st.moduleSpecifier.text in IMPORTS_DE_QUERIES_ADMIN)) fora.push(st.moduleSpecifier.text)
      }
      if (ts.isExportDeclaration(st) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
        if (!(st.moduleSpecifier.text in IMPORTS_DE_QUERIES_ADMIN)) fora.push(`export … from '${st.moduleSpecifier.text}'`)
      }
    }
    expect(fora).toEqual([])
    visitar(sf, (n) => {
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) fora.push('import() dinâmico')
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require') fora.push('require(')
    })
    expect(fora).toEqual([])
    for (const m of Object.values(IMPORTS_DE_QUERIES_ADMIN)) expect(m.length).toBeGreaterThan(10)
  })

  it('cada motivo da lista nominal é uma frase de verdade', () => {
    for (const [arq, metodos] of Object.entries(AUTH_ADMIN)) {
      for (const [m, motivo] of Object.entries(metodos)) expect(motivo.length, `${arq} ${m}`).toBeGreaterThan(40)
    }
    for (const lista of [FROM_SESSAO, FROM_ADMIN, RPCS]) for (const m of Object.values(lista)) expect(m.length).toBeGreaterThan(30)
  })

  it('o texto listUsers não aparece em lugar nenhum de src/ (fora desta trava): a enumeração do Auth saiu do sistema', () => {
    const com = arquivosDe('src')
      .filter((p) => relative(RAIZ, join(RAIZ, p)) !== ESTE)
      .filter((p) => /listUsers/.test(fonte(p)))
      .map((p) => p.split(sep).join('/'))
    expect(com).toEqual([])
  })
})
