import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { definicoesDeFuncao } from '../../../scripts/db/corpo-vigente.mjs'

// O ROLLBACK DA F69 É COMPLETO E SÓ CATÁLOGO (F69 · identidade e governança de contas por empresa, a metade de mesa).
//
// `supabase/rollback/F69-desfaz.sql` desfaz as migrations 0218–0223 na ordem INVERSA: devolve o `handle_new_user` ao corpo
// EXATO da 0153 (os três literais, `search_path = public`, a membership legada), a policy de leitura de `profiles` à forma
// da 0187, e derruba as oito funções novas e a tabela `empresa_dominios`. Esta trava confere no DISCO que nada ficou de fora
// (uma função nova sem o drop correspondente reprova), que o corpo devolvido é o da 0153 byte a byte, que o arquivo é
// idempotente e não toca dado, e que todo roteiro de rollback das fases anteriores roda ESTE arquivo imediatamente antes do
// F68B-desfaz.sql. A metade de BANCO é `supabase/tests/f69_rollback.sql` (a impressão de depois = a da cadeia até a 0217,
// reconstruída no próprio banco; idempotência; o estado só-expansão; reaplicação byte a byte), no CI.

const RAIZ = process.cwd()
const PASTA = join(RAIZ, 'supabase', 'migrations')
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const DESFAZ = lf(readFileSync(join(RAIZ, 'supabase', 'rollback', 'F69-desfaz.sql'), 'utf8'))
const CODIGO = DESFAZ.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')
const DA_F69 = readdirSync(PASTA)
  .filter((f) => f.endsWith('.sql') && f >= '0218' && f < '0224')
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))
const ler = (arquivo: string) => lf(readFileSync(join(PASTA, arquivo), 'utf8'))
/** O comando `create or replace function public.handle_new_user()` … `$$;` de um texto. */
function gatilho(sql: string): string {
  const i = sql.indexOf('create or replace function public.handle_new_user()')
  if (i < 0) throw new Error('não achei handle_new_user')
  return sql.slice(i, sql.indexOf('$$;', i) + '$$;'.length)
}

describe('o rollback da F69 (supabase/rollback/F69-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as seis migrations 0218–0223 (a expansão e a contração)', () => {
    expect(DA_F69.map((m) => m.arquivo.slice(0, 4))).toEqual(['0218', '0219', '0220', '0221', '0222', '0223'])
  })

  it('toda função que a fase CRIA tem o drop dela, com a assinatura exata e if exists; a que ela RECRIA (handle_new_user) volta ao corpo da 0153', () => {
    const definidas = DA_F69.flatMap((m) => definicoesDeFuncao(m.sql)) as { nome: string; tipos: string[] }[]
    const novas = definidas.filter((d) => d.nome !== 'handle_new_user').map((d) => `${d.nome}(${d.tipos.join(', ')})`)
    expect(novas.sort()).toEqual([
      'conferir_troca_de_email(uuid, uuid, text)',
      'conta_por_email(uuid, text)',
      'contas_da_empresa(uuid)',
      'definir_situacao_na_empresa(uuid, uuid, boolean)',
      'email_casa_dominio(text, text)',
      'perfis_de_colegas()',
      'senhas_acesso_da_empresa(uuid)',
      'vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
    ])
    for (const d of definidas.filter((x) => x.nome !== 'handle_new_user')) {
      expect(CODIGO, `${d.nome}: sem o drop com a assinatura exata`).toContain(
        `drop function if exists public.${d.nome}(${d.tipos.join(', ')});`,
      )
    }
    // a RECRIADA: só o handle_new_user (0222 e 0223), e o desfaz a devolve ao corpo EXATO da 0153
    expect(definidas.filter((d) => d.nome === 'handle_new_user')).toHaveLength(2)
    expect(DESFAZ).toContain(gatilho(ler('0153_membros.sql')))
    expect(gatilho(DESFAZ)).toContain('new.email ilike')
    expect(gatilho(DESFAZ)).toContain('insert into public.membros')
    expect(gatilho(DESFAZ)).not.toContain('empresa_dominios')
    // a ACL da 0153/0057: revoke nos papéis da API
    expect(CODIGO).toContain('revoke all on function public.handle_new_user() from public, anon, authenticated;')
  })

  it('a tabela empresa_dominios sai (drop table if exists), e a policy de leitura de profiles volta à forma da 0187', () => {
    expect(CODIGO).toContain('drop table if exists public.empresa_dominios;')
    expect(DA_F69.find((m) => m.arquivo.startsWith('0218'))!.sql).toContain('create table public.empresa_dominios')
    // a forma da 0187 (a legada explícita), exatamente como a 0187 escreveu
    const m187 = ler('0187_policies_sem_par_por_empresa.sql')
    const alter187 = m187.slice(m187.indexOf('alter policy "leitura operador" on public.profiles'), m187.indexOf(';', m187.indexOf('alter policy "leitura operador" on public.profiles')) + 1)
    expect(alter187).toContain('papel_na_empresa(public.empresa_legada())')
    expect(CODIGO).toContain(alter187)
    // e o que a 0221 pôs sai
    expect(CODIGO).toContain('drop function if exists public.perfis_de_colegas();')
  })

  it('a ordem é a INVERSA do apply (0223/0222 → 0221 → 0220 → 0219 → 0218): o gatilho, a policy, as funções, e por último a tabela e o casamento', () => {
    const pos = (s: string) => CODIGO.indexOf(s)
    expect(pos('create or replace function public.handle_new_user()')).toBeGreaterThan(-1)
    expect(pos('create or replace function public.handle_new_user()')).toBeLessThan(pos('alter policy "leitura operador" on public.profiles'))
    expect(pos('alter policy "leitura operador" on public.profiles')).toBeLessThan(pos('drop function if exists public.perfis_de_colegas();'))
    expect(pos('drop function if exists public.perfis_de_colegas();')).toBeLessThan(pos('drop function if exists public.vincular_conta('))
    expect(pos('drop function if exists public.conferir_troca_de_email(')).toBeLessThan(pos('drop function if exists public.conta_por_email('))
    expect(pos('drop function if exists public.senhas_acesso_da_empresa(')).toBeLessThan(pos('drop table if exists public.empresa_dominios;'))
    // a tabela e o casamento são os ÚLTIMOS: o gatilho da 0222 e as funções da 0219/0220 os liam
    expect(pos('drop table if exists public.empresa_dominios;')).toBeLessThan(pos('drop function if exists public.email_casa_dominio('))
    expect(pos('drop function if exists public.conta_por_email(')).toBeLessThan(pos('drop table if exists public.empresa_dominios;'))
  })

  it('só catálogo e idempotente: nenhum DML fora do corpo do gatilho, todo drop com if exists, lock_timeout por set/reset', () => {
    const topo = CODIGO.replace(/as \$\$[\s\S]*?\$\$;/g, 'as $$ (corpo) $$;')
    expect(topo).not.toMatch(/\b(update|delete|insert|truncate|cascade|commit|rollback)\b/i)
    expect(topo).not.toMatch(/^\s*begin\s*;/im)
    for (const linha of topo.split('\n').filter((l) => /^\s*drop\s/i.test(l))) {
      expect(linha, linha).toMatch(/^drop (function|table) if exists /)
    }
    expect(topo.match(/^set lock_timeout = '2s';/gm)).toHaveLength(1)
    expect(topo.match(/^reset lock_timeout;/gm)).toHaveLength(1)
    for (const m of DA_F69) expect(m.sql, m.arquivo).toMatch(/ROLLBACK \(supabase\/rollback\/F69-desfaz\.sql/)
  })

  it('o cabeçalho escreve a ORDEM entre app e banco: o revert do PR de código e o deploy ANTES deste arquivo', () => {
    expect(DESFAZ).toMatch(/PRIMEIRO o revert do PR de código e o deploy/)
    expect(DESFAZ).toMatch(/DEPOIS este arquivo/)
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F69 primeiro (a cadeia inteira tem a F69 por cima)', () => {
  const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
  const inclusoes = (arquivo: string) => {
    const sql = lf(readFileSync(join(DIR_TESTES, arquivo), 'utf8'))
    // F70B (08/12/2026): a F70B abre toda cadeia (rollback-f70b.test.ts confere); aqui só a ordem das demais
    // F70C (09/12/2026): e a F70C por cima da F70B (rollback-f70c.test.ts confere a dela)
    // F71 (09/12/2026): e a F71 por cima da F70C (rollback-f71.test.ts confere a dela)
    return [...sql.matchAll(/^\\ir \.\.\/rollback\/(F(?!(?:72B?|73)-desfaz\.sql)\d\d[^\s]*)\.sql$/gm)]
      .map((m) => m[1]!)
      .filter((x) => x !== 'F70B-desfaz' && x !== 'F70C-desfaz' && x !== 'F71-desfaz')
  }
  const ROTEIROS = readdirSync(DIR_TESTES).filter((f) => /^f6\d[a-z]?_rollback\.sql$/.test(f) && f !== 'f69b_rollback.sql').sort()

  it('os roteiros f62…f68b e o da própria F69 são os que o disco tem (o da F69B tem a sua trava, rollback-f69b.test.ts)', () => {
    expect(ROTEIROS).toEqual([
      'f62_rollback.sql', 'f63_rollback.sql', 'f64_rollback.sql', 'f65_rollback.sql', 'f66_rollback.sql', 'f66b_rollback.sql',
      'f67_rollback.sql', 'f67b_rollback.sql', 'f67c_rollback.sql', 'f68_rollback.sql', 'f68b_rollback.sql', 'f69_rollback.sql',
    ])
  })

  it.each(ROTEIROS)('%s: todo F68B-desfaz é IMEDIATAMENTE precedido do F69-desfaz, e todo F69-desfaz das duas partes da F69B', (arquivo) => {
    const inclui = inclusoes(arquivo)
    // F69B (04/12/2026): a F69B fica por cima da F69 — as duas partes (F69B-1, F69B-2) são o primeiro rollback e vêm
    // IMEDIATAMENTE antes de cada F69-desfaz (rollback-f69b.test.ts confere o resto). A exceção é a passada "de novo"
    // (idempotência) num banco JÁ desfeito: ali o F69-desfaz roda sozinho — o F69B-2 recusa depois do F69-desfaz
    // (a guarda de ordem), e o rollback-f69b.test.ts reprova a parte da F69B nessa posição
    // F70 (07/12/2026): a F70 fica por cima da F69B — o F70-desfaz é o primeiro rollback e o F69B-1 vem logo depois
    // (rollback-f70.test.ts confere o resto)
    expect(inclui[0], `${arquivo}: o F70-desfaz não é o primeiro rollback do roteiro`).toBe('F70-desfaz')
    expect(inclui[1], `${arquivo}: o F69B-1-desfaz-contracao não vem logo depois do F70-desfaz`).toBe('F69B-1-desfaz-contracao')
    const sql = lf(readFileSync(join(DIR_TESTES, arquivo), 'utf8'))
    // migrations reaplicadas ("M:") e a volta ao savepoint também tiram o banco do estado desfeito
    const seq = [...sql.matchAll(/^(?:\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql|rollback to savepoint (\w+);)$/gm)].map((m) =>
      m[3] ? `M:savepoint ${m[3]}` : m[1] === 'rollback' ? m[2]! : `M:${m[2]}`,
    )
    // a F69 ainda desfeita: um F69-desfaz antes de qualquer migration ≥ 0218 reaplicada ou volta ao savepoint
    const reabreF69 = (x: string) => x.startsWith('M:savepoint ') || (x.startsWith('M:') && x.slice(2, 6) >= '0218')
    const jaDesfeito = (i: number) => {
      for (let j = i - 1; j >= 0; j--) {
        if (reabreF69(seq[j]!)) return false
        if (seq[j] === 'F69-desfaz') return true
      }
      return false
    }
    const f69 = seq.map((x, i) => (x === 'F69-desfaz' ? i : -1)).filter((i) => i >= 0)
    expect(f69.length, `${arquivo}: não roda o F69-desfaz`).toBeGreaterThan(0)
    expect(jaDesfeito(f69[0]!), `${arquivo}: o primeiro F69-desfaz não pode ser uma repetição`).toBe(false)
    for (const i of f69) {
      if (jaDesfeito(i)) continue
      expect(seq[i - 2], `${arquivo}: o F69B-1 não precede o F69-desfaz na posição ${i}`).toBe('F69B-1-desfaz-contracao')
      expect(seq[i - 1], `${arquivo}: o F69B-2 não precede o F69-desfaz na posição ${i}`).toBe('F69B-2-desfaz-expansao')
    }
    const b = inclui.map((x, i) => (x === 'F68B-desfaz' ? i : -1)).filter((i) => i >= 0)
    expect(b.length, `${arquivo}: não roda o F68B-desfaz`).toBeGreaterThan(0)
    for (const i of b) expect(inclui[i - 1], `${arquivo}: o F69-desfaz não precede o F68B-desfaz na posição ${i}`).toBe('F69-desfaz')
  })

  it('o ensaio f69_rollback.sql roda o arquivo quatro vezes (contraído, de novo, e duas no SÓ-EXPANSÃO), reconstrói a cadeia até a 0217, reaplica as seis (e as cinco da expansão) e emite UMA linha FIM com rb0–rb8', () => {
    const sql = lf(readFileSync(join(DIR_TESTES, 'f69_rollback.sql'), 'utf8'))
    expect(sql.match(/^\\ir \.\.\/rollback\/F69-desfaz\.sql$/gm)).toHaveLength(4)
    expect(sql.match(/^\\ir \.\.\/rollback\/F68B-desfaz\.sql$/gm)).toHaveLength(1)
    for (const n of ['0213', '0214', '0215', '0216', '0217']) expect(sql).toMatch(new RegExp(String.raw`^\\ir \.\./migrations/${n}_`, 'm'))
    // as migrations da F69: a reaplicação final (as seis) e o só-expansão (as cinco da expansão, sem a contração)
    for (const m of DA_F69.filter((x) => x.arquivo < '0223'))
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${m.arquivo}`).length, m.arquivo).toBe(2)
    expect(sql.split('\n').filter((l) => l.startsWith('\\ir ../migrations/0223_')).length).toBe(1)
    expect(sql.split('\n').filter((l) => l.includes("'FIM f69_rollback:")).length).toBe(1)
    for (const r of ['rb0', 'rb1', 'rb2', 'rb3', 'rb4', 'rb5', 'rb6', 'rb7', 'rb8']) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('${r} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
  })
})
