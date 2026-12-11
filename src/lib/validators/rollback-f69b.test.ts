import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { definicoesDeFuncao, tipoDoArgumento } from '../../../scripts/db/corpo-vigente.mjs'
import { semComentarios } from '../../../scripts/db/classificar-migration.mjs'

// OS ROLLBACKS DA F69B SÃO COMPLETOS E FIÉIS (F69B · a plataforma fora de `membros`, a metade de mesa).
//
// A F69B (0224–0230) tem DOIS arquivos de rollback, nesta ordem (RUNBOOK-BANCO.md, Anexo F69B):
//   · `supabase/rollback/F69B-1-desfaz-contracao.sql` desfaz a 0230: devolve as memberships e os vínculos das contas da
//     plataforma A PARTIR de `backups_migration` (nunca de literal), tira o CHECK e o gatilho, devolve a guarda de membros
//     (0153) e CONSOME os pares;
//   · `supabase/rollback/F69B-2-desfaz-expansao.sql` desfaz a 0229 → 0224: devolve o corpo, o search_path e o comentário
//     vigentes ANTES da 0224 de cada uma das 16 funções que a expansão recriou.
// Esta trava confere no DISCO que o F69B-2 devolve, byte a byte, o corpo vigente antes da 0224 (calculado das migrations
// < 0224, nunca transcrito), que a trava sem DEFAULT volta com `default null` e o revoke dos quatro papéis, que o F69B-1 lê
// o backup e consome os pares, que a ordem é 0229→0224 e que todo roteiro de rollback roda as duas partes antes de cada
// F69-desfaz.sql. A metade de BANCO é `supabase/tests/f69b_rollback.sql` (dado plantado, sabotagem I, ciclo), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const PASTA = join(RAIZ, 'supabase', 'migrations')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const PARTE1 = ler('supabase', 'rollback', 'F69B-1-desfaz-contracao.sql')
const PARTE2 = ler('supabase', 'rollback', 'F69B-2-desfaz-expansao.sql')
const codigo = (s: string) => s.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')
const CODIGO1 = codigo(PARTE1)
const CODIGO2 = codigo(PARTE2)

const ANTES_DA_0224 = readdirSync(PASTA)
  .filter((f) => f.endsWith('.sql') && f < '0224')
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))
const DA_F69B = readdirSync(PASTA)
  .filter((f) => f.endsWith('.sql') && f >= '0224' && f < '0231')
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))

// as 16 funções que a expansão 0224–0229 recria, na ordem do rollback (0229 → 0224)
const ORDEM = [
  'dev_checagens_integridade', 'ultima_migracao_aplicada', 'checagens_integridade_resumo', 'ledger_de_migracoes',
  'checagens_integridade_nucleo', // 0229
  'exigir_gestao_de', 'vincular_conta', 'profiles_guarda_dev', // 0228
  'existe_outro_admin_ativo', // 0227
  'perfis_de_colegas', // 0226
  'papel_atual', 'empresas_do_membro', 'empresas_de_escrita', 'empresas_de_admin', 'unidades_de_escrita', // 0225
  'e_plataforma', // 0224
]

type Def = { esquema: string; nome: string; tipos: string[]; texto: string }
/**
 * A ÚLTIMA definição de cada assinatura nas migrations < 0224 (o corpo vigente antes da fase), sem as assinaturas que um
 * `drop function` (também < 0224) derrubou depois da definição — a sobrecarga antiga que a F67 deixou para trás não volta.
 */
function vigenteAntes(nome: string): Def[] {
  const chave = (n: string, tipos: string[]) => `${n}(${tipos.map((t) => String(tipoDoArgumento(t)).toLowerCase().replace(/^public\./, '')).join(',')})`
  const derrubadas = new Map<string, number[]>()
  ANTES_DA_0224.forEach((m, i) => {
    const cod = semComentarios(m.sql) as string
    for (const r of cod.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?(?:public\s*\.\s*)?([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi)) {
      const tipos = r[2]!.trim() === '' ? [] : r[2]!.split(',')
      const k = chave(r[1]!.toLowerCase(), tipos)
      derrubadas.set(k, [...(derrubadas.get(k) ?? []), i])
    }
  })
  const porAssinatura = new Map<string, { d: Def; i: number }>()
  ANTES_DA_0224.forEach((m, i) => {
    for (const d of definicoesDeFuncao(m.sql) as Def[])
      if (d.esquema === 'public' && d.nome === nome) porAssinatura.set(d.tipos.join(','), { d, i })
  })
  return [...porAssinatura.values()]
    .filter(({ d, i }) => !(derrubadas.get(chave(d.nome, d.tipos)) ?? []).some((j) => j > i))
    .map(({ d }) => d)
}
/** O último `comment on function public.<nome>(…) is '…';` das migrations < 0224 (o texto entre as aspas). */
function comentarioAntes(nome: string): string | undefined {
  const re = new RegExp(String.raw`comment on function public\.${nome}\([^)]*\)\s+is\s+'((?:[^']|'')*)'\s*;`, 'gi')
  let ultimo: string | undefined
  for (const m of ANTES_DA_0224) for (const r of m.sql.matchAll(re)) ultimo = r[1]
  return ultimo
}

describe('o F69B-2 (supabase/rollback/F69B-2-desfaz-expansao.sql) devolve o corpo vigente ANTES da 0224, byte a byte', () => {
  it('a expansão são as seis migrations 0224–0229 mais a contração 0230', () => {
    expect(DA_F69B.map((m) => m.arquivo.slice(0, 4))).toEqual(['0224', '0225', '0226', '0227', '0228', '0229', '0230'])
  })

  it('as 16 funções que a expansão recria são exatamente as da lista (nenhuma a mais, nenhuma a menos)', () => {
    const recriadas = new Set(
      DA_F69B.filter((m) => m.arquivo < '0230').flatMap((m) => (definicoesDeFuncao(m.sql) as Def[]).map((d) => d.nome)),
    )
    expect([...recriadas].sort()).toEqual([...ORDEM].sort())
    expect(ORDEM).toHaveLength(16)
    // e o arquivo do rollback recria as mesmas 16, cada uma uma vez
    const doArquivo = (definicoesDeFuncao(PARTE2) as Def[]).map((d) => d.nome)
    expect([...new Set(doArquivo)].sort()).toEqual([...ORDEM].sort())
    expect(doArquivo).toHaveLength(16)
  })

  it.each(ORDEM)('%s: o corpo (create or replace … $$;) é byte a byte o vigente nas migrations < 0224, e o comentário também', (nome) => {
    const vigentes = vigenteAntes(nome)
    expect(vigentes.length, `${nome}: sem definição antes da 0224`).toBeGreaterThan(0)
    // o rollback emite `create or replace` (a migration de origem pode ter escrito `create function`): só o verbo muda
    for (const d of vigentes)
      expect(PARTE2, `${nome}(${d.tipos.join(', ')}): o corpo do arquivo não é o vigente antes da 0224`).toContain(
        d.texto.replace(/^create\s+(or\s+replace\s+)?function/i, 'create or replace function'),
      )
    const c = comentarioAntes(nome)
    expect(c, `${nome}: sem comentário antes da 0224`).toBeDefined()
    expect(PARTE2, `${nome}: o comentário do arquivo não é o vigente antes da 0224`).toContain(`'${c}'`)
  })

  it('existe_outro_admin_ativo volta com DEFAULT NULL (drop + create) e o revoke dos quatro papéis', () => {
    expect(CODIGO2).toContain('drop function if exists public.existe_outro_admin_ativo(uuid, uuid);')
    expect(CODIGO2).toContain('create or replace function public.existe_outro_admin_ativo(p_excluindo uuid, p_escopo uuid default null)')
    expect(CODIGO2).toContain('revoke all on function public.existe_outro_admin_ativo(uuid, uuid) from public, anon, authenticated, service_role;')
    // a 0227 a recriou SEM default (a assinatura de dois argumentos sem `default`)
    expect(DA_F69B.find((m) => m.arquivo.startsWith('0227'))!.sql).not.toMatch(/p_escopo uuid default null/)
    // o drop vem antes do create
    expect(CODIGO2.indexOf('drop function if exists public.existe_outro_admin_ativo(uuid, uuid);')).toBeLessThan(
      CODIGO2.indexOf('create or replace function public.existe_outro_admin_ativo('),
    )
  })

  it('a ordem é a INVERSA do apply: 0229 → 0228 → 0227 → 0226 → 0225 → 0224 (a mais nova primeiro)', () => {
    const pos = (n: string) => CODIGO2.indexOf(`function public.${n}(`)
    const ordem = ORDEM.map(pos)
    expect(ordem.every((p) => p > -1)).toBe(true)
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem)
    const cabecalhos = [...PARTE2.matchAll(/^-- ---------- (\d{4}) →/gm)].map((m) => m[1])
    expect(cabecalhos).toEqual(['0229', '0228', '0227', '0226', '0225', '0224'])
  })

  it('só catálogo e idempotente: nenhum DML, todo drop com if exists, lock_timeout por set/reset, sem begin/commit', () => {
    const topo = CODIGO2.replace(/\$\$[\s\S]*?\$\$/g, '$$ (corpo) $$').replace(/\$f69b_desfaz2\$[\s\S]*?\$f69b_desfaz2\$/g, '$f69b_desfaz2$ (guarda) $f69b_desfaz2$')
    expect(topo).not.toMatch(/\b(update|delete|insert|truncate|cascade|commit|rollback)\b/i)
    expect(topo).not.toMatch(/^\s*begin\s*;/im)
    for (const linha of topo.split('\n').filter((l) => /^\s*drop\s/i.test(l))) expect(linha, linha).toMatch(/^drop function if exists /)
    expect(topo.match(/^set lock_timeout = '2s';/gm)).toHaveLength(1)
    expect(topo.match(/^reset lock_timeout;/gm)).toHaveLength(1)
    for (const m of DA_F69B.filter((x) => x.arquivo < '0230')) expect(m.sql, m.arquivo).toMatch(/ROLLBACK/)
  })

  it('a guarda do topo recusa quando uma conta de plataforma com perfil vivo está SEM membership ativa na legada (F69B_DESFAZ_2)', () => {
    expect(PARTE2).toContain('F69B_DESFAZ_2')
    const guarda = PARTE2.slice(PARTE2.indexOf('do $f69b_desfaz2$'), PARTE2.indexOf('$f69b_desfaz2$;', PARTE2.indexOf('do $f69b_desfaz2$') + 5))
    expect(guarda).toContain('from public.plataforma_admins pa')
    expect(guarda).toContain('p.excluido_em is null')
    expect(guarda).toContain('not exists (select 1 from public.membros m')
    expect(guarda).toContain('m.empresa_id = public.empresa_legada()')
    expect(guarda).toContain('and m.ativo')
    // a guarda vem ANTES de qualquer create or replace
    expect(PARTE2.indexOf('do $f69b_desfaz2$')).toBeLessThan(PARTE2.indexOf('create or replace function'))
    // e o roteiro de banco mede o MESMO predicado (a recusa em si não roda sob ON_ERROR_STOP)
    const roteiro = ler('supabase', 'tests', 'f69b_rollback.sql')
    for (const trecho of ['p.excluido_em is null', 'not exists (select 1 from public.membros m', 'm.empresa_id = public.empresa_legada()', 'and m.ativo'])
      expect(roteiro).toContain(trecho)
  })
})

describe('o F69B-1 (supabase/rollback/F69B-1-desfaz-contracao.sql) devolve as linhas DO BACKUP e consome os pares', () => {
  const MIGRACAO = "'0230_contracao_plataforma_fora_de_membros.sql'"

  it('lê de backups_migration (por migration e tabela, remontando a linha por chave) e não tem nenhum uuid literal', () => {
    expect(CODIGO1).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
    for (const tabela of ['public.membros', 'public.operador_filiais']) {
      const i = CODIGO1.indexOf(`insert into ${tabela}\n`)
      expect(i, `${tabela}: sem o insert`).toBeGreaterThan(-1)
      const insert = CODIGO1.slice(i, CODIGO1.indexOf(';', i))
      expect(insert, tabela).toContain('from public.backups_migration b')
      expect(insert, tabela).toContain(`b.migration = ${MIGRACAO}`)
      expect(insert, tabela).toContain(`b.tabela = '${tabela}'`)
      expect(insert, tabela).toContain('jsonb_populate_record(null::' + tabela)
      expect(insert, tabela).toContain('jsonb_object_agg(b.coluna, b.valor_anterior)')
      expect(insert, tabela).toContain('group by b.chave')
      expect(insert, tabela).toContain('on conflict do nothing')
      // nenhum `values` com literal
      expect(insert, tabela).not.toMatch(/\bvalues\b/i)
    }
  })

  it('a migration lida é a 0230 (o nome do arquivo que grava os pares) e o backup é por coluna (coluna + valor_anterior), com a chave que a 0230 grava', () => {
    const m0230 = DA_F69B.find((m) => m.arquivo.startsWith('0230'))!
    expect(m0230.arquivo).toBe('0230_contracao_plataforma_fora_de_membros.sql')
    expect(m0230.sql).toContain(MIGRACAO)
    expect(m0230.sql).toContain("'public.membros', c.key, a.id::text, c.value")
    expect(m0230.sql).toContain("a.empresa_id::text || ':' || a.membro_id::text || ':' || a.filial_id::text")
    // a pós-condição do F69B-1 casa as chaves na MESMA forma
    expect(CODIGO1).toContain('m.id::text = k.chave')
    expect(CODIGO1).toContain("vf.empresa_id::text || ':' || vf.membro_id::text || ':' || vf.filial_id::text = k.chave")
  })

  it('consome os pares DEPOIS da pós-condição (a reaplicação da 0230 gravaria a mesma chave, 23505) e só os da 0230', () => {
    const iPos = CODIGO1.indexOf('F69B_DESFAZ_1')
    const iDelete = CODIGO1.indexOf('delete from public.backups_migration')
    expect(iPos).toBeGreaterThan(-1)
    expect(iDelete).toBeGreaterThan(iPos)
    const delecao = CODIGO1.slice(iDelete, CODIGO1.indexOf(';', iDelete))
    expect(delecao).toContain(`migration = ${MIGRACAO}`)
    expect(CODIGO1.match(/delete from /g)).toHaveLength(1)
  })

  it('tira o CHECK e o gatilho (com a função) ANTES de devolver as linhas, e devolve a guarda de membros da 0153 byte a byte', () => {
    const iDentro = CODIGO1.indexOf('do $f69b_desfaz1$')
    for (const cmd of [
      'drop trigger if exists plataforma_admins_fora_de_membros on public.plataforma_admins;',
      'drop function if exists public.plataforma_admins_fora_de_membros();',
      'alter table public.membros drop constraint if exists membros_sem_cargo_dev;',
    ]) {
      expect(CODIGO1, cmd).toContain(cmd)
      expect(CODIGO1.indexOf(cmd), cmd).toBeLessThan(iDentro)
    }
    // o gatilho cai antes da função (a função é a dependência do gatilho)
    expect(CODIGO1.indexOf('drop trigger if exists plataforma_admins_fora_de_membros')).toBeLessThan(
      CODIGO1.indexOf('drop function if exists public.plataforma_admins_fora_de_membros()'),
    )
    // a guarda da 0153: o create or replace inteiro e o comentário
    const m153 = ler('supabase', 'migrations', '0153_membros.sql')
    const i = m153.indexOf('function public.membros_guarda_dev()')
    expect(i).toBeGreaterThan(-1)
    const guarda153 = 'create or replace ' + m153.slice(i, m153.indexOf('$$;', i) + '$$;'.length)
    expect(PARTE1).toContain(guarda153)
    expect(PARTE1).not.toContain('plataforma_admins pa')
    // e o objeto que a 0230 CRIA tem o drop correspondente (função nova do gatilho, sem sobrar)
    const novas = (definicoesDeFuncao(DA_F69B.find((m) => m.arquivo.startsWith('0230'))!.sql) as Def[])
      .filter((d) => d.nome !== 'membros_guarda_dev')
      .map((d) => `${d.nome}(${d.tipos.join(', ')})`)
    expect(novas).toEqual(['plataforma_admins_fora_de_membros()'])
  })

  it('a restauração é atômica (um único do: trava, janela, inserts, pós-condição e consumo) e só roda com par da 0230 (idempotente)', () => {
    const doBloco = CODIGO1.slice(CODIGO1.indexOf('do $f69b_desfaz1$'), CODIGO1.indexOf('$f69b_desfaz1$;', CODIGO1.indexOf('do $f69b_desfaz1$') + 5))
    expect(doBloco).toContain('lock table public.membros, public.operador_filiais in share row exclusive mode;')
    expect(doBloco).toContain("perform set_config('estoque.gestao_usuarios', 'on', true);")
    expect(doBloco).toContain("perform set_config('estoque.gestao_usuarios', '', true);")
    expect(doBloco).toMatch(/if not exists \(select 1 from public\.backups_migration b\s+where b\.migration = '0230_/)
    expect(doBloco).toMatch(/return;/)
    // a janela abre antes dos inserts e fecha antes da pós-condição
    expect(doBloco.indexOf("'on', true")).toBeLessThan(doBloco.indexOf('insert into public.membros'))
    expect(doBloco.indexOf('insert into public.operador_filiais')).toBeLessThan(doBloco.indexOf("'', true"))
    // as memberships voltam antes dos vínculos (a FK composta membro_fk)
    expect(doBloco.indexOf('insert into public.membros')).toBeLessThan(doBloco.indexOf('insert into public.operador_filiais'))
    expect(CODIGO1.match(/^set lock_timeout = '2s';/gm)).toHaveLength(1)
    expect(CODIGO1.match(/^reset lock_timeout;/gm)).toHaveLength(1)
    expect(CODIGO1).not.toMatch(/^\s*begin\s*;/im)
  })

  it('o cabeçalho escreve a ORDEM: o F69B-1 ANTES do revert do app, o F69B-2 depois, o F69-desfaz por último', () => {
    expect(PARTE1).toMatch(/A PRIMEIRA coisa a desfazer/)
    expect(PARTE1).toMatch(/ANTES do revert do app/)
    expect(PARTE2).toMatch(/DEPOIS do F69B-1-desfaz-contracao\.sql/)
    expect(PARTE2).toMatch(/ANTES do F69-desfaz\.sql/)
  })

  it('a ORDEM F69B-2 → F69-desfaz é executável: a PRIMEIRA checagem do F69B-2 recusa se o F69-desfaz já rodou (perfis_de_colegas ausente)', () => {
    // revisão adversarial contracao-3 (04/12/2026): rodar o F69B-2 depois do F69-desfaz ressuscitaria os corpos de antes da
    // 0224 num banco sem a F69 (a função perfis_de_colegas, da 0221, voltaria sozinha). A guarda é o primeiro `if` do bloco.
    const corpo = PARTE2.slice(PARTE2.indexOf('do $f69b_desfaz2$'))
    const primeiroIf = corpo.slice(corpo.indexOf('\n  if ')).split('\n')[1]
    expect(primeiroIf).toBe("  if to_regprocedure('public.perfis_de_colegas()') is null then")
    expect(corpo).toMatch(/raise exception 'F69B_DESFAZ_2: o F69-desfaz\.sql já rodou neste banco/)
  })
})

describe('os roteiros de rollback rodam as DUAS partes da F69B antes de cada F69-desfaz', () => {
  const DIR = join(RAIZ, 'supabase', 'tests')
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/rollback\/(F(?!(?:72B?|73)-desfaz\.sql)\d\d[^\s]*)\.sql$/gm)].map((m) => m[1])
  const ROTEIROS = readdirSync(DIR).filter((f) => /^f6\d[a-z]?_rollback\.sql$/.test(f)).sort()

  it('os 13 roteiros de rollback são os que o disco tem', () => {
    expect(ROTEIROS).toEqual([
      'f62_rollback.sql', 'f63_rollback.sql', 'f64_rollback.sql', 'f65_rollback.sql', 'f66_rollback.sql', 'f66b_rollback.sql',
      'f67_rollback.sql', 'f67b_rollback.sql', 'f67c_rollback.sql', 'f68_rollback.sql', 'f68b_rollback.sql', 'f69_rollback.sql',
      'f69b_rollback.sql',
    ])
  })

  // todas as inclusões, migrations também (prefixo "M:"), e o `rollback to savepoint`: a reaplicação de uma migration, ou a
  // volta ao savepoint, é o que tira o banco do estado desfeito
  const todas = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^(?:\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql|rollback to savepoint (\w+);)$/gm)].map(
      (m) => (m[3] ? `M:savepoint ${m[3]}` : m[1] === 'rollback' ? m[2]! : `M:${m[2]}`),
    )
  // a F69 ainda está desfeita na posição i: andando para trás, um F69-desfaz aparece antes de qualquer migration da F69 em
  // diante (≥ 0218) reaplicada ou de uma volta ao savepoint — é o estado em que a guarda do F69B-2 recusa (perfis_de_colegas ausente)
  const reabreF69 = (x: string) => x.startsWith('M:savepoint ') || (x.startsWith('M:') && x.slice(2, 6) >= '0218')
  const jaDesfeito = (seq: string[], i: number) => {
    for (let j = i - 1; j >= 0; j--) {
      if (reabreF69(seq[j]!)) return false
      if (seq[j] === 'F69-desfaz') return true
    }
    return false
  }

  it.each(ROTEIROS)('%s: todo F69-desfaz é IMEDIATAMENTE precedido do F69B-1 e do F69B-2 (nesta ordem) — salvo a passada "de novo" num banco já desfeito', (arquivo) => {
    const seq = todas(arquivo)
    const f69 = seq.map((x, i) => (x === 'F69-desfaz' ? i : -1)).filter((i) => i >= 0)
    expect(f69.length, `${arquivo}: não roda o F69-desfaz`).toBeGreaterThan(0)
    for (const i of f69) {
      if (jaDesfeito(seq, i)) continue // a idempotência: o F69-desfaz de novo, sem as partes da F69B (que recusariam)
      expect(seq[i - 2], `${arquivo}: o F69B-1 não precede o F69-desfaz na posição ${i}`).toBe('F69B-1-desfaz-contracao')
      expect(seq[i - 1], `${arquivo}: o F69B-2 não precede o F69-desfaz na posição ${i}`).toBe('F69B-2-desfaz-expansao')
    }
    // a guarda de ordem do F69B-2 (04/12/2026): parte nenhuma da F69B roda num banco em que o F69-desfaz já rodou sem reaplicação
    for (let i = 0; i < seq.length; i++)
      if (/^F69B-[12]-/.test(seq[i]!)) expect(jaDesfeito(seq, i), `${arquivo}: ${seq[i]} depois do F69-desfaz, sem reaplicar (o F69B-2 recusa)`).toBe(false)
    const inclui = inclusoes(arquivo)
    // a parte 1 sempre vem antes da parte 2 (o F69B-2 recusa com a plataforma sem membership)
    for (let i = 0; i < inclui.length; i++)
      if (inclui[i] === 'F69B-2-desfaz-expansao') expect(inclui.slice(0, i), `${arquivo}: o F69B-2 sem o F69B-1 antes`).toContain('F69B-1-desfaz-contracao')
  })

  it('a contagem: 18 F69-desfaz nos 12 roteiros anteriores, cada um com as suas duas partes', () => {
    const anteriores = ROTEIROS.filter((r) => r !== 'f69b_rollback.sql')
    const n = anteriores.map((r) => inclusoes(r).filter((x) => x === 'F69-desfaz').length)
    expect(n.reduce((a, b) => a + b, 0)).toBe(18)
    expect(anteriores).toHaveLength(12)
  })

  it('o ensaio f69b_rollback.sql: dado plantado, a contração de verdade, a sabotagem I, a ordem das partes, o ciclo e UMA linha FIM com rb0–rb14', () => {
    const sql = ler('supabase', 'tests', 'f69b_rollback.sql')
    expect(sql.match(/^\\ir \.\.\/migrations\/0230_/gm)).toHaveLength(2)
    for (const m of DA_F69B.filter((x) => x.arquivo < '0230'))
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m.arquivo}`).length, m.arquivo).toBe(1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f69b_rollback:")).length).toBe(1)
    for (let n = 0; n <= 14; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    // a SABOTAGEM I: o valor_anterior é alterado ANTES do F69B-1 e a restauração é conferida contra o valor alterado
    const iSabota = sql.indexOf('set valor_anterior = ')
    expect(iSabota).toBeGreaterThan(-1)
    expect(iSabota).toBeLessThan(sql.indexOf('\\ir ../rollback/F69B-1-desfaz-contracao.sql', sql.indexOf('\\ir ../migrations/0230_')))
    expect(sql).toContain("'2020-01-02 03:04:05.678+00'::timestamptz")
    // o encadeamento F69B-1 → F69B-2 → F69-desfaz → F68B-desfaz e a régua até a 0217
    expect(sql.match(/^\\ir \.\.\/rollback\/F69-desfaz\.sql$/gm)).toHaveLength(2)
    expect(sql.match(/^\\ir \.\.\/rollback\/F68B-desfaz\.sql$/gm)).toHaveLength(1)
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
  })
})
