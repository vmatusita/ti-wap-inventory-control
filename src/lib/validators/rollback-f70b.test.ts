import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// O ROLLBACK DA F70B É COMPLETO, SÓ CATÁLOGO E ENCADEADO PRIMEIRO (F70B · a cara da empresa, a metade de mesa).
//
// `supabase/rollback/F70B-desfaz.sql` desfaz as migrations 0237–0240 (e a contração 0241) na ordem INVERSA: recria a
// `contexto_da_sessao` (a 0231, caso a contração a tenha derrubado) com `create or replace` — idempotente nos dois estados —,
// devolve `v_colaboradores_textos` ao corpo da 0144, derruba a view por filial e a função invoker, devolve
// `relatorio_publico_dados` ao corpo da 0216, derruba `contexto_com_marca`, o CHECK e a coluna `sigla`. Esta trava confere
// no DISCO que os três corpos recriados são os das migrations de origem BYTE A BYTE (normalizado CRLF→LF), que o arquivo não
// tem `cascade` nem DDL dinâmica, que não toca dado, e que todo roteiro de rollback das fases anteriores roda ESTE arquivo
// ANTES de qualquer outro (e reaplica a 0237–0240 depois da 0236, onde reaplica a cadeia). A metade de BANCO é
// `supabase/tests/f70b_rollback.sql` (o oráculo do byte a byte pelo próprio banco, o estado contraído, o ciclo), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DESFAZ = ler('supabase', 'rollback', 'F70B-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)
const M0144 = ler('supabase', 'migrations', '0144_colaboradores_textos_por_nome.sql')
const M0216 = ler('supabase', 'migrations', '0216_porta_publica_leituras.sql')
const M0231 = ler('supabase', 'migrations', '0231_contexto_da_sessao.sql')

/** O texto de `ini` até o fim de `fim` (inclusive), a partir da primeira ocorrência de `ini`. */
function trecho(sql: string, ini: string, fim: string, nome: string): string {
  const i = sql.indexOf(ini)
  expect(i, `${nome}: início não achado`).toBeGreaterThan(-1)
  const f = sql.indexOf(fim, i)
  expect(f, `${nome}: fim não achado`).toBeGreaterThan(i)
  return sql.slice(i, f + fim.length)
}

describe('o rollback da F70B (supabase/rollback/F70B-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as quatro migrations 0237–0240', () => {
    const migs = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0237')
    expect(migs.slice(0, 4).map((f) => f.slice(0, 4))).toEqual(['0237', '0238', '0239', '0240'])
  })

  it('a contexto_da_sessao é recriada com o corpo, o comentário e a ACL da 0231, byte a byte', () => {
    // o corpo: entre `as $$` e `$$` (o que o prosrc guarda)
    const corpo = (sql: string) => {
      const ini = sql.indexOf('as $$\n', sql.indexOf('contexto_da_sessao(p_empresa uuid default null)'))
      const fim = sql.indexOf('\n$$;', ini)
      expect(ini).toBeGreaterThan(-1)
      expect(fim).toBeGreaterThan(ini)
      return sql.slice(ini + 'as $$\n'.length, fim)
    }
    expect(corpo(DESFAZ)).toBe(corpo(M0231))
    expect(corpo(DESFAZ).length).toBeGreaterThan(300)
    // a função inteira (cabeçalho do create, retorno, linguagem, estabilidade), o comentário, o revoke e o grant
    const a0231 = trecho(M0231, 'create function public.contexto_da_sessao(', 'to authenticated;\n', '0231')
    const doDesfaz = trecho(DESFAZ, 'create or replace function public.contexto_da_sessao(', 'to authenticated;\n', 'desfaz')
    expect(doDesfaz).toBe(a0231.replace('create function public.contexto_da_sessao(', 'create or replace function public.contexto_da_sessao('))
    expect(doDesfaz).toContain('grant execute on function public.contexto_da_sessao(uuid) to authenticated;')
    expect(doDesfaz).toContain('revoke all on function public.contexto_da_sessao(uuid) from public, anon, authenticated, service_role;')
  })

  it('relatorio_publico_dados volta ao corpo da 0216 (função, comentário, revoke e grant), byte a byte', () => {
    const fim = 'to anon;\n'
    const da0216 = trecho(M0216, 'create or replace function public.relatorio_publico_dados(', fim, '0216')
    const doDesfaz = trecho(DESFAZ, 'create or replace function public.relatorio_publico_dados(', fim, 'desfaz')
    expect(doDesfaz).toBe(da0216)
    expect(doDesfaz.length).toBeGreaterThan(10000)
    // sem o pedido novo da 0239
    expect(doDesfaz).not.toContain("p_pedido = 'marca'")
    expect(doDesfaz).not.toContain('"marca": {')
    expect(doDesfaz).toContain('comment on function public.relatorio_publico_dados(text, text, text, jsonb) is')
  })

  it('v_colaboradores_textos volta ao corpo da 0144, byte a byte', () => {
    const fim = "<> '';\n"
    const da0144 = trecho(M0144, '\ncreate or replace view public.v_colaboradores_textos\n', fim, '0144').slice(1)
    const doDesfaz = trecho(DESFAZ, '\ncreate or replace view public.v_colaboradores_textos\n', fim, 'desfaz').slice(1)
    expect(doDesfaz).toBe(da0144)
    expect(doDesfaz).toContain('with (security_invoker = true) as')
    expect(doDesfaz).not.toContain('textos_de_colaboradores_por_empresa')
  })

  it('cada objeto das quatro migrations tem o seu desfazer, na ordem inversa (a leitura antes do que ela lê)', () => {
    const ordem = [
      'create or replace function public.contexto_da_sessao(',
      'create or replace view public.v_colaboradores_textos',
      'drop view if exists public.v_colaboradores_consolidacao_por_filial;',
      'drop function if exists public.textos_de_colaboradores_por_empresa();',
      'create or replace function public.relatorio_publico_dados(',
      'drop function if exists public.contexto_com_marca(uuid);',
      'alter table public.empresas drop constraint if exists empresas_sigla_formato;',
      'alter table public.empresas drop column if exists sigla;',
    ]
    const posicoes = ordem.map((t) => CODIGO.indexOf(t))
    for (const [i, p] of posicoes.entries()) expect(p, ordem[i]).toBeGreaterThan(-1)
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes)
    // tudo o que as migrations criam: função, view, coluna e CHECK
    const criado = [
      ...[...ler('supabase', 'migrations', '0237_empresa_sigla.sql').matchAll(/constraint (\w+) check/g)].map((m) => m[1]!),
      ...[...ler('supabase', 'migrations', '0238_contexto_com_marca.sql').matchAll(/^create function public\.(\w+)\(/gm)].map((m) => m[1]!),
      ...[...ler('supabase', 'migrations', '0240_colaboradores_por_empresa.sql').matchAll(/^create (?:function|view) public\.(\w+)/gm)].map((m) => m[1]!),
    ]
    expect(criado.sort()).toEqual(['contexto_com_marca', 'empresas_sigla_formato', 'textos_de_colaboradores_por_empresa', 'v_colaboradores_consolidacao_por_filial'])
    for (const nome of criado) expect(CODIGO, nome).toContain(nome)
  })

  it('o BLOCO 1 vem primeiro e o cabeçalho diz a ordem (bloco 1, revert do app e deploy, o arquivo inteiro)', () => {
    expect(CODIGO.trim().startsWith("set lock_timeout = '2s';")).toBe(true)
    expect(CODIGO.trim().endsWith('reset lock_timeout;')).toBe(true)
    expect(CODIGO.indexOf('create or replace function public.contexto_da_sessao(')).toBeLessThan(CODIGO.indexOf('create or replace view'))
    expect(DESFAZ).toMatch(/BLOCO 1/)
    expect(DESFAZ).toMatch(/SÓ o BLOCO 1/)
    expect(DESFAZ).toMatch(/revert do PR de código e o\s+deploy/)
    expect(CODIGO).toContain("notify pgrst, 'reload schema';")
  })

  it('sem cascade, sem DDL dinâmica, sem tocar dado', () => {
    // o corpo da porta (0216) é a função de sessão da 0216, com os comandos dela: fora dele, nenhum comando de dado
    const corpoDaPorta = trecho(DESFAZ, 'create or replace function public.relatorio_publico_dados(', 'to anon;\n', 'desfaz')
    const baixo = semComentario(DESFAZ.replace(corpoDaPorta, '')).toLowerCase()
    const inteiro = CODIGO.toLowerCase()
    expect(inteiro).not.toMatch(/\bcascade\b/)
    // `execute` só como privilégio de função (grant execute on function …)
    expect(inteiro.replace(/grant execute on function/g, '')).not.toMatch(/\bexecute\b/)
    expect(baixo).not.toMatch(/\b(insert\s+into|update\s+\w|delete\s+from|truncate|alter\s+policy|create\s+policy|drop\s+policy)/)
  })

  it('os rodapés das quatro migrations apontam o desfaz', () => {
    for (const a of ['0237_empresa_sigla', '0238_contexto_com_marca', '0240_colaboradores_por_empresa'])
      expect(ler('supabase', 'migrations', `${a}.sql`), a).toMatch(/ROLLBACK \(supabase\/rollback\/F70B-desfaz\.sql/)
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F70B primeiro (a cadeia inteira tem a F70B por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f6\d[a-z]?_rollback\.sql$/.test(f))
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 13 roteiros são os que o disco tem', () => {
    expect(ROTEIROS).toHaveLength(13)
  })

  it.each(ROTEIROS)('%s: o F70B-desfaz é o primeiro rollback de toda cadeia (imediatamente antes do v1.80.1-desfaz) e nenhum rollback o antecede', (arquivo) => {
    const inclui = inclusoes(arquivo)
    // F70C (09/12/2026): a F70C fica por cima da F70B — o F70C-desfaz vem antes de todo F70B-desfaz (rollback-f70c.test.ts
    // confere a dela); aqui, a ordem das demais. F71 (09/12/2026): e a F71 por cima da F70C (rollback-f71.test.ts)
    const rollbacks = inclui
      .flatMap((x, i) => (x.startsWith('rollback/') ? [{ x, i }] : []))
      .filter((r) => r.x !== 'rollback/F70C-desfaz' && r.x !== 'rollback/F71-desfaz')
    const f70b =inclui.flatMap((x, i) => (x === 'rollback/F70B-desfaz' ? [i] : []))
    const v1801 = inclui.flatMap((x, i) => (x === 'rollback/v1.80.1-desfaz' ? [i] : []))
    expect(f70b.length, `${arquivo}: não roda o F70B-desfaz`).toBeGreaterThan(0)
    expect(f70b, `${arquivo}: todo v1.80.1-desfaz é imediatamente precedido do F70B-desfaz`).toEqual(v1801.map((i) => i - 1))
    // o primeiro rollback do roteiro é o da F70B; e depois dele, sempre o v1.80.1 e o F70, nessa ordem
    // o ensaio da F69B isola a parte 1 da F69B (a contração 0230) ANTES da cadeia final: o F70B-desfaz só abre a cadeia FINAL
    if (arquivo !== 'f69b_rollback.sql') expect(rollbacks[0]!.x, `${arquivo}: o F70B-desfaz não é o primeiro rollback`).toBe('rollback/F70B-desfaz')
    for (const i of f70b) {
      expect(inclui[i + 1], `${arquivo}: depois do F70B-desfaz (posição ${i})`).toBe('rollback/v1.80.1-desfaz')
      expect(inclui[i + 2], `${arquivo}: depois do v1.80.1-desfaz (posição ${i + 1})`).toBe('rollback/F70-desfaz')
    }
  })

  it('o f70_rollback.sql roda o F70B-desfaz antes de todo F70-desfaz e reaplica a 0237–0240 depois da 0234', () => {
    const inclui = inclusoes('f70_rollback.sql')
    const f70 = inclui.flatMap((x, i) => (x === 'rollback/F70-desfaz' ? [i] : []))
    expect(f70).toHaveLength(2)
    expect(f70.map((i) => inclui[i - 1])).toEqual(['rollback/F70B-desfaz', 'rollback/F70B-desfaz'])
    const i234 = inclui.indexOf('migrations/0234_fila_pendencias_com_filial')
    expect(inclui.slice(i234 + 1, i234 + 5).map((x) => x.slice('migrations/'.length, 'migrations/'.length + 4))).toEqual(['0237', '0238', '0239', '0240'])
  })

  it.each(ROTEIROS.filter((a) => ler('supabase', 'tests', a).includes('0236_mesa_grupos_materializados')))(
    '%s: reaplica 0237–0240 logo depois da 0236 (a cadeia inteira, contra o "antes")',
    (arquivo) => {
      const inclui = inclusoes(arquivo)
      const i236 = inclui.indexOf('migrations/0236_mesa_grupos_materializados')
      expect(i236).toBeGreaterThan(-1)
      expect(inclui.slice(i236 + 1, i236 + 5).map((x) => x.slice('migrations/'.length, 'migrations/'.length + 4))).toEqual(['0237', '0238', '0239', '0240'])
    },
  )

  it('os roteiros que reaplicam a 0236 são o f68b e o f69 (os únicos que reconstroem a cadeia inteira)', () => {
    expect(ROTEIROS.filter((a) => ler('supabase', 'tests', a).includes('0236_mesa_grupos_materializados'))).toEqual(['f68b_rollback.sql', 'f69_rollback.sql'])
  })
})

describe('o ensaio f70b_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f70b_rollback.sql')

  it('roda o desfaz três vezes (do estado contraído, de novo, e do não contraído), reaplica as quatro migrations duas vezes e a contração uma, e emite UMA linha FIM com rb0–rb7', () => {
    expect(sql.match(/^\\ir \.\.\/rollback\/F70B-desfaz\.sql$/gm)).toHaveLength(3)
    for (const m of ['0237_empresa_sigla', '0238_contexto_com_marca', '0239_porta_marca', '0240_colaboradores_por_empresa'])
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m}.sql`).length, m).toBe(2)
    expect(sql.split('\n').filter((l) => l === '\\ir ../migrations/0241_contracao_contexto_da_sessao.sql').length).toBe(1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f70b_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 7; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // o estado inicial é o contraído (a 0241 está na cadeia); o roteiro recria a antiga pela 0231, para o oráculo e para o outro caminho
    expect(sql).toContain('drop function public.contexto_da_sessao(uuid);')
    expect(sql).toContain('\\ir ../migrations/0231_contexto_da_sessao.sql')
  })
})
