import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'
import { semComentarios } from '../../../scripts/db/classificar-migration.mjs'

// =============================================================================
// AS FERRAMENTAS DA REDE DO PILOTO SÃO DA PLATAFORMA, COM SQL FIXO (F73 · Frente B · PLAN-F73 D6–D13)
// =============================================================================
// Nascer, remover, expurgar e pedir snapshot de uma empresa são as operações mais largas que o sistema tem — uma
// empresa INTEIRA de uma vez. O modelo de acesso (CLAUDE.md, "Destrutivo") vale inteiro para elas: ferramenta NOMEADA,
// SQL fixo, `security definer` com `search_path` vazio, a guarda da plataforma ANTES de qualquer leitura (42501), e
// nenhuma função com SQL, tabela ou coluna como parâmetro. As que não têm sessão nenhuma (o snapshot, o hash, a
// restauração, o registro dos snapshots) são EXECUTÁVEIS SÓ pelo service role — o servidor as chama depois de a
// Server Action conferir a plataforma pela sessão (a mensagem) e a rota agendada conferir o CRON_SECRET.
// Esta suíte lê o corpo VIGENTE (`corpo-vigente.mjs`) e os grants de toda a cadeia de migrations.
// =============================================================================

const RAIZ = process.cwd()

/** As ferramentas da plataforma: a sessão de quem clicou, `e_plataforma()` primeiro. */
const DA_PLATAFORMA = [
  'nascer_empresa',
  'remover_empresa',
  'previa_do_expurgo',
  'expurgar_retidos',
  'pedir_snapshot',
  'empresas_da_plataforma',
] as const

/** Sem sessão: só o service role executa (o servidor, depois da guarda). */
const SO_SERVICE_ROLE = [
  'hash_da_empresa',
  'snapshot_da_empresa',
  'restaurar_empresa',
  'registrar_snapshot',
  'snapshots_para_podar',
  'registrar_poda_de_snapshots',
  'empresas_para_snapshot',
] as const

/** Internas: ninguém executa por fora (só as definers acima, como o dono). */
const INTERNAS = ['apagar_linhas_da_empresa', 'checagens_integridade_por_empresa', 'conferir_censo', 'censo_da_empresa'] as const

/** Do membro ativo ou da plataforma: números, nunca linha. */
const DO_MEMBRO = ['quantas_empresas', 'idade_dos_snapshots'] as const

const TODAS = [...DA_PLATAFORMA, ...SO_SERVICE_ROLE, ...INTERNAS, ...DO_MEMBRO]

function migracoes(): string {
  const pasta = join(RAIZ, 'supabase', 'migrations')
  return readdirSync(pasta)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => semComentarios(readFileSync(join(pasta, f), 'utf8')))
    .join('\n')
}

/** Os papéis que recebem EXECUTE da função ao fim da cadeia (grant menos revoke, na ordem). */
function executores(nome: string, cadeia: string): Set<string> {
  const quem = new Set<string>(['public'])
  const re = new RegExp(
    String.raw`\b(grant|revoke)\s+(?:all|execute)\s+on\s+function\s+public\.${nome}\s*\([^)]*\)\s+(?:to|from)\s+([a-z_,\s]+?)\s*;`,
    'gi',
  )
  for (const m of cadeia.matchAll(re)) {
    const papeis = m[2].split(',').map((p) => p.trim().toLowerCase())
    for (const p of papeis) {
      if (m[1].toLowerCase() === 'grant') quem.add(p)
      else quem.delete(p)
    }
  }
  return quem
}

function corpo(nome: string): string {
  return (corpoVigente(nome) as { sql: string }).sql
}

describe('1. toda ferramenta da fase existe, é definer (ou interna) e tem search_path vazio', () => {
  it.each(TODAS)('%s', (nome) => {
    const sql = corpo(nome)
    expect(sql, `${nome}: search_path`).toMatch(/set\s+search_path\s*=\s*''/i)
    if (nome !== 'censo_da_empresa') expect(sql, `${nome}: security definer`).toMatch(/security\s+definer/i)
  })
})

describe('2. nenhuma tem SQL dinâmico nem tabela/coluna/SQL como parâmetro', () => {
  it.each(TODAS)('%s', (nome) => {
    const sql = semComentarios(corpo(nome))
    const corpoDaFuncao = sql.slice(sql.indexOf('$'))
    expect(corpoDaFuncao, `${nome}: execute dinâmico`).not.toMatch(/\bexecute\s+(format\b|'|\$|[a-z_]+\s*(\|\||;|using))/i)
    expect(corpoDaFuncao, `${nome}: format() de SQL`).not.toMatch(/\bformat\s*\(\s*'[^']*%[IL]/i)
    const cabecalho = sql.slice(0, sql.indexOf(')') + 1)
    expect(cabecalho, `${nome}: parâmetro de tabela/coluna/SQL`).not.toMatch(/\bp_(tabela|coluna|sql|consulta|comando)\b|\bregclass\b/i)
  })
})

describe('3. as da plataforma: e_plataforma() é a PRIMEIRA coisa, com 42501, e só authenticated executa', () => {
  const cadeia = migracoes()
  it.each(DA_PLATAFORMA)('%s', (nome) => {
    const sql = semComentarios(corpo(nome))
    const depoisDoBegin = sql.slice(sql.search(/\$\$\s*(declare[\s\S]*?)?\bbegin\b/i)).replace(/^[\s\S]*?\bbegin\b/i, '')
    expect(depoisDoBegin.trimStart(), `${nome}: a guarda da plataforma não é o primeiro comando`).toMatch(
      /^if\s+not\s+public\.e_plataforma\(\)\s+then\s+raise\s+exception\s+'[^']+'\s+using\s+errcode\s*=\s*'42501'\s*;/i,
    )
    expect([...executores(nome, cadeia)].sort(), `${nome}: quem executa`).toEqual(['authenticated'])
  })
})

describe('4. as sem sessão: só o service role executa', () => {
  const cadeia = migracoes()
  it.each(SO_SERVICE_ROLE)('%s', (nome) => {
    expect([...executores(nome, cadeia)].sort(), `${nome}: quem executa`).toEqual(['service_role'])
  })
})

describe('5. as internas: ninguém executa por fora', () => {
  const cadeia = migracoes()
  it.each(INTERNAS)('%s', (nome) => {
    expect([...executores(nome, cadeia)].sort(), `${nome}: quem executa`).toEqual([])
  })
})

describe('6. as do membro: membro ativo ou plataforma, e só authenticated executa', () => {
  const cadeia = migracoes()
  it.each(DO_MEMBRO)('%s', (nome) => {
    const sql = semComentarios(corpo(nome))
    expect(sql, `${nome}: a guarda do membro ativo`).toMatch(
      /if\s+not\s*\(\s*public\.e_plataforma\(\)\s+or\s+exists\s*\(\s*select\s+1\s+from\s+public\.empresas_do_membro\(\)\s*\)\s*\)\s+then\s+raise\s+exception/i,
    )
    expect([...executores(nome, cadeia)].sort(), `${nome}: quem executa`).toEqual(['authenticated'])
  })
})

describe('7. os dois registros da plataforma não têm grant nem no projeto hospedado (achado do apply no ensaio)', () => {
  // O projeto hospedado dá ALL em toda tabela nova de `public` a anon, authenticated e service_role (pg_default_acl); o CI
  // não tem esse privilégio padrão, então o roteiro (G2 de f73_rede.sql) não vê a falta do revoke. A 0259 nasceu sem ele
  // e o apply no ensaio (11/12/2026) mostrou o grant; o conserto foi para a 0260. Esta trava lê a cadeia: cada uma das
  // duas tabelas tem o revoke dos quatro papéis, e nenhum grant de tabela depois.
  const cadeia = migracoes()
  it.each(['eventos_plataforma', 'snapshots_empresa'])('%s', (tabela) => {
    expect(cadeia).toMatch(
      new RegExp(String.raw`revoke\s+all\s+on\s+table\s+public\.${tabela}\s+from\s+public,\s*anon,\s*authenticated,\s*service_role\s*;`, 'i'),
    )
    expect(cadeia).not.toMatch(new RegExp(String.raw`grant\s+[a-z, ]+\s+on\s+(table\s+)?public\.${tabela}\b`, 'i'))
  })
})
