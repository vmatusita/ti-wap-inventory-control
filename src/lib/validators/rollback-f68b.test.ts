import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { definicoesDeFuncao } from '../../../scripts/db/corpo-vigente.mjs'

// O ROLLBACK DA F68B É COMPLETO E SÓ CATÁLOGO (F68B · Frente E · sabotagem J, a metade de mesa).
//
// `supabase/rollback/F68B-desfaz.sql` desfaz as migrations 0213–0217 na ordem INVERSA: recria as duas peças que a
// contração (0217) derruba, devolve `relatorio_publico_dados` ao corpo EXATO da 0212 e derruba as três auxiliares de
// leitura. Esta trava confere no DISCO que nada ficou de fora (uma auxiliar nova sem o drop correspondente reprova), que
// o corpo de `dados` devolvido é o da 0212 byte a byte, que as peças recriadas são as da 0025 byte a byte, que o arquivo
// é idempotente e não toca dado, e que todo roteiro de rollback das fases anteriores roda ESTE arquivo imediatamente antes
// do F68-desfaz.sql. A metade de BANCO é `supabase/tests/f68b_rollback.sql` (a impressão de depois = a da cadeia até a
// 0212, reconstruída no próprio banco; idempotência; reaplicação byte a byte), no CI.

const RAIZ = process.cwd()
const PASTA = join(RAIZ, 'supabase', 'migrations')
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const DESFAZ = lf(readFileSync(join(RAIZ, 'supabase', 'rollback', 'F68B-desfaz.sql'), 'utf8'))
const CODIGO = DESFAZ.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')
const DA_F68B = readdirSync(PASTA)
  .filter((f) => f.endsWith('.sql') && f >= '0213' && f < '0218')
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))
const ler = (arquivo: string) => lf(readFileSync(join(PASTA, arquivo), 'utf8'))
/** O comando `create … function <nome>(` … `end $$;` de um texto. */
function funcao(sql: string, nome: string): string {
  const i = sql.search(new RegExp(String.raw`create (or replace )?function public\.${nome}\(`))
  if (i < 0) throw new Error(`não achei ${nome}`)
  return sql.slice(i, sql.indexOf('end $$;', i) + 'end $$;'.length).replace(/^create function /, 'create or replace function ')
}

describe('o rollback da F68B (supabase/rollback/F68B-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as cinco migrations 0213–0217 (a expansão e a contração)', () => {
    expect(DA_F68B.map((m) => m.arquivo.slice(0, 4))).toEqual(['0213', '0214', '0215', '0216', '0217'])
  })

  it('toda função que a fase CRIA tem o drop dela, com a assinatura exata e if exists; a que ela RECRIA volta ao corpo de antes', () => {
    const definidas = DA_F68B.flatMap((m) => definicoesDeFuncao(m.sql)).map((d) => `${d.nome}(${d.tipos.join(', ')})`)
    expect(definidas.sort()).toEqual([
      'relatorio_publico_dados(text, text, text, jsonb)',
      'relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb)',
      'relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb)',
      'relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb)',
    ])
    for (const f of definidas.filter((x) => x.startsWith('relatorio_publico_ler_')))
      expect(CODIGO, f).toContain(`drop function if exists public.${f};`)
    // relatorio_publico_dados: o corpo EXATO da 0212 (como `create or replace`)
    expect(DESFAZ).toContain(funcao(ler('0212_porta_publica.sql'), 'relatorio_publico_dados'))
    expect(funcao(DESFAZ, 'relatorio_publico_dados')).not.toContain('k_leituras')
  })

  it('a contração (0217) é desfeita com as peças EXATAS da 0025: a tabela, o comentário, a RLS, a função e os privilégios', () => {
    const m25 = ler('0025_rate_limit_senha.sql')
    const tabela = m25.slice(m25.indexOf('create table if not exists public.senha_tentativas ('), m25.indexOf(');\n', m25.indexOf('create table if not exists public.senha_tentativas (')) + 3)
    expect(DESFAZ).toContain(tabela)
    expect(DESFAZ).toContain(funcao(m25, 'registrar_tentativa_senha'))
    expect(CODIGO).toContain('alter table public.senha_tentativas enable row level security;')
    expect(CODIGO).toContain('revoke all on function public.registrar_tentativa_senha(text, int, int) from public, anon, authenticated;')
    expect(CODIGO).toContain('grant execute on function public.registrar_tentativa_senha(text, int, int) to service_role;')
    // a 0217 derruba exatamente as duas
    const m217 = DA_F68B.find((m) => m.arquivo.startsWith('0217'))!.sql
    expect(m217).toContain('drop function public.registrar_tentativa_senha(text, integer, integer);')
    expect(m217).toContain('drop table public.senha_tentativas;')
  })

  it('a ordem é a INVERSA do apply (0217 → 0213): a contração recriada, dados de volta, as auxiliares derrubadas', () => {
    const pos = (s: string) => CODIGO.indexOf(s)
    expect(pos('create table if not exists public.senha_tentativas')).toBeLessThan(pos('function public.relatorio_publico_dados('))
    expect(pos('function public.relatorio_publico_dados(')).toBeLessThan(pos('relatorio_publico_ler_itens('))
    expect(pos('relatorio_publico_ler_itens(')).toBeLessThan(pos('relatorio_publico_ler_movimentacoes('))
    expect(pos('relatorio_publico_ler_movimentacoes(')).toBeLessThan(pos('relatorio_publico_ler_ativos('))
  })

  it('só catálogo: nada de update/delete/insert/truncate/cascade/begin/commit fora dos corpos; lock_timeout por set/reset', () => {
    // os corpos (a função recriada e dados) têm insert/update — o que se confere é o TOPO do arquivo
    const topo = CODIGO.replace(/as \$\$[\s\S]*?end \$\$;/g, 'as $$ (corpo) end $$;')
    expect(topo).not.toMatch(/\b(update|delete|insert|truncate|cascade|commit|rollback)\b/i)
    expect(topo).not.toMatch(/^\s*begin\s*;/im)
    expect(topo.match(/^set lock_timeout = '2s';/gm)).toHaveLength(1)
    expect(topo.match(/^reset lock_timeout;/gm)).toHaveLength(1)
    for (const m of DA_F68B) expect(m.sql, m.arquivo).toMatch(/ROLLBACK \(supabase\/rollback\/F68B-desfaz\.sql/)
  })

  it('o cabeçalho escreve a ORDEM entre app e banco: o revert do PR de código e o deploy ANTES deste arquivo', () => {
    expect(DESFAZ).toMatch(/PRIMEIRO o revert do PR de código da F68B e o deploy/)
    expect(DESFAZ).toMatch(/DEPOIS este arquivo/)
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F68B primeiro (a cadeia inteira tem a F68B por cima)', () => {
  const inclusoes = (fase: string) => {
    const sql = lf(readFileSync(join(RAIZ, 'supabase', 'tests', `${fase}_rollback.sql`), 'utf8'))
    return [...sql.matchAll(/^\\ir \.\.\/rollback\/(F(?!(?:72B?|73)-desfaz\.sql)\d\d[^\s]*)\.sql$/gm)].map((m) => m[1])
  }

  it.each(['f62', 'f63', 'f64', 'f65', 'f66', 'f66b', 'f67', 'f67b', 'f67c', 'f68'])(
    '%s_rollback.sql: todo F68-desfaz é IMEDIATAMENTE precedido do F68B-desfaz, e o F68B-desfaz é o primeiro rollback',
    (fase) => {
      const inclui = inclusoes(fase)
      // F69 (01/12/2026): a F69 fica por cima da F68B — o F69-desfaz é o primeiro e o F68B-desfaz vem logo depois (rollback-f69.test.ts)
      // F69B (04/12/2026): o F69B-1/F69B-2 vêm antes do F69-desfaz (rollback-f69.test.ts); o F68B-desfaz segue logo depois do F69-desfaz
      expect(inclui[inclui.indexOf('F68B-desfaz') - 1], `${fase}: o F68B-desfaz não vem logo depois do F69-desfaz`).toBe('F69-desfaz')
      const f68 = inclui.map((x, i) => (x === 'F68-desfaz' ? i : -1)).filter((i) => i >= 0)
      expect(f68.length, `${fase}: não roda o F68-desfaz`).toBeGreaterThan(0)
      // o f68_rollback roda o F68-desfaz duas vezes (a idempotência): só o PRIMEIRO precisa da F68B antes
      expect(inclui[f68[0]! - 1], `${fase}: o F68B-desfaz não precede o primeiro F68-desfaz`).toBe('F68B-desfaz')
      if (fase === 'f62') expect(inclui[f68[1]! - 1], 'f62: o segundo caminho também tira a F68B antes').toBe('F68B-desfaz')
    },
  )

  it('o ensaio f68b_rollback.sql roda o arquivo três vezes (duas no contraído, uma no SÓ-EXPANSÃO), reconstrói a cadeia até a 0212, confere as peças contra a PRÓPRIA 0025, reaplica as cinco e emite UMA linha FIM com rb0–rb8', () => {
    const sql = lf(readFileSync(join(RAIZ, 'supabase', 'tests', 'f68b_rollback.sql'), 'utf8'))
    expect(sql.match(/^\\ir \.\.\/rollback\/F68B-desfaz\.sql$/gm)).toHaveLength(3)
    expect(sql.match(/^\\ir \.\.\/rollback\/F68-desfaz\.sql$/gm)).toHaveLength(1)
    for (const m of DA_F68B) expect(sql).toContain(`\\ir ../migrations/${m.arquivo}\n`)
    for (const n of ['0208', '0209', '0210', '0211', '0212']) expect(sql).toMatch(new RegExp(String.raw`\\ir \.\./migrations/${n}_`))
    // a régua INDEPENDENTE das duas peças (rb7): a própria 0025, depois de derrubar as que o desfaz recriou
    expect(sql).toMatch(/^\\ir \.\.\/migrations\/0025_rate_limit_senha\.sql$/m)
    // o SÓ-EXPANSÃO (rb8): a 0213–0216 reaplicadas DUAS vezes (o só-expansão e a reaplicação final), a 0217 UMA
    for (const m of DA_F68B.filter((x) => x.arquivo < '0217'))
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m.arquivo}`).length, m.arquivo).toBe(2)
    expect(sql.split('\n').filter((l) => l.startsWith('\\ir ../migrations/0217_')).length).toBe(1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f68b_rollback:")).length).toBe(1)
    for (const r of ['rb0', 'rb1', 'rb2', 'rb3', 'rb4', 'rb5', 'rb6', 'rb7', 'rb8']) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('${r} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
  })
})
