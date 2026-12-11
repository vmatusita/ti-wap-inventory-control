import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// O ROLLBACK DA F70C É COMPLETO, SÓ CATÁLOGO (COM UMA GUARDA DE DADO) E ENCADEADO PRIMEIRO (F70C · a governança na tela).
//
// `supabase/rollback/F70C-desfaz.sql` desfaz as migrations 0242–0247 na ordem INVERSA: derruba as nove funções novas,
// devolve `vincular_conta` e `exigir_gestao_de` ao corpo da 0228 e `conta_por_email`/`contas_da_empresa` ao da 0219, o
// comentário de `eventos_admin.acao` ao da 0196, e por último tira o CHECK e a coluna `membros.encerrado_em`. Antes de
// qualquer efeito, RECUSA se houver linha encerrada (o "Tirar da empresa" já usado): a coluna sairia com a informação.
// Esta trava confere no DISCO que os quatro corpos recriados são os das migrations de origem BYTE A BYTE (normalizado
// CRLF→LF), que o arquivo não tem `cascade` nem DDL dinâmica, que não escreve dado, que a guarda vem antes de tudo, e
// que todo roteiro de rollback das fases anteriores roda ESTE arquivo ANTES de qualquer outro. A metade de BANCO é
// `supabase/tests/f70c_rollback.sql` (o oráculo do byte a byte pelo próprio banco, a guarda, o ciclo), no CI.

const RAIZ = process.cwd()
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const ler = (...p: string[]) => lf(readFileSync(join(RAIZ, ...p), 'utf8'))
const DIR_TESTES = join(RAIZ, 'supabase', 'tests')
const DESFAZ = ler('supabase', 'rollback', 'F70C-desfaz.sql')
const semComentario = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^\s*--/.test(l))
    .join('\n')
const CODIGO = semComentario(DESFAZ)
const M0196 = ler('supabase', 'migrations', '0196_backup_orfao_duas_formas.sql')
const M0219 = ler('supabase', 'migrations', '0219_contas_por_empresa.sql')
const M0228 = ler('supabase', 'migrations', '0228_cargo_dev_da_plataforma.sql')
const MIGS = ['0242', '0243', '0244', '0245', '0246', '0247']

/** O texto de `ini` até o fim de `fim` (inclusive), a partir da primeira ocorrência de `ini`. */
function trecho(sql: string, ini: string, fim: string, nome: string): string {
  const i = sql.indexOf(ini)
  expect(i, `${nome}: início não achado`).toBeGreaterThan(-1)
  const f = sql.indexOf(fim, i)
  expect(f, `${nome}: fim não achado`).toBeGreaterThan(i)
  return sql.slice(i, f + fim.length)
}

describe('o rollback da F70C (supabase/rollback/F70C-desfaz.sql) é COMPLETO contra as migrations', () => {
  it('a fase são as seis migrations 0242–0247', () => {
    const migs = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f >= '0242')
    expect(migs.slice(0, 6).map((f) => f.slice(0, 4))).toEqual(MIGS)
  })

  it('vincular_conta volta ao corpo da 0228 (função, comentário, revoke e grant), byte a byte', () => {
    const ini = 'create or replace function public.vincular_conta('
    const fim = 'to authenticated;\n'
    const da0228 = trecho(M0228, ini, fim, '0228')
    const doDesfaz = trecho(DESFAZ, ini, fim, 'desfaz')
    expect(doDesfaz).toBe(da0228)
    expect(doDesfaz.length).toBeGreaterThan(3000)
    // sem o ramo novo da 0245
    expect(doDesfaz).not.toContain('encerrado_em')
  })

  it('exigir_gestao_de volta ao corpo da 0228 (função, comentário e revoke — sem grant, como lá), byte a byte', () => {
    const ini = 'create or replace function public.exigir_gestao_de('
    const fim = 'from public, anon, authenticated, service_role;\n'
    const da0228 = trecho(M0228, ini, fim, '0228')
    const doDesfaz = trecho(DESFAZ, ini, fim, 'desfaz')
    expect(doDesfaz).toBe(da0228)
    expect(doDesfaz).not.toContain('encerrado_em')
    expect(doDesfaz).not.toContain('Convidar usuário')
    expect(CODIGO).not.toMatch(/grant execute on function public\.exigir_gestao_de/)
  })

  it('conta_por_email e contas_da_empresa voltam ao corpo da 0219 (create OR REPLACE), com os comentários, revokes e grants de lá', () => {
    for (const [nome, assinatura] of [
      ['conta_por_email', '(p_empresa uuid, p_email text)'],
      ['contas_da_empresa', '(p_empresa uuid)'],
    ] as const) {
      const da0219 = trecho(M0219, `create function public.${nome}${assinatura}`, 'end $$;\n', `0219 ${nome}`)
      const doDesfaz = trecho(DESFAZ, `create or replace function public.${nome}${assinatura}`, 'end $$;\n', `desfaz ${nome}`)
      expect(doDesfaz, nome).toBe(da0219.replace(`create function public.${nome}`, `create or replace function public.${nome}`))
      expect(doDesfaz, nome).not.toContain('encerrado_em')
    }
    // os comentários (o texto inteiro, até o ponto e vírgula) e a ACL de origem
    for (const ini of ['comment on function public.conta_por_email(uuid, text) is', 'comment on function public.contas_da_empresa(uuid) is'])
      expect(trecho(DESFAZ, ini, "';\n", 'desfaz'), ini).toBe(trecho(M0219, ini, "';\n", '0219'))
    for (const l of [
      'revoke all on function public.conta_por_email(uuid, text) from public, anon, authenticated, service_role;',
      'revoke all on function public.contas_da_empresa(uuid) from public, anon, authenticated, service_role;',
      'grant execute on function public.conta_por_email(uuid, text) to authenticated;',
      'grant execute on function public.contas_da_empresa(uuid) to authenticated;',
    ]) {
      expect(M0219, l).toContain(l)
      expect(CODIGO, l).toContain(l)
    }
  })

  it('o comentário de eventos_admin.acao volta ao da 0196 (sem os três verbos da F70C)', () => {
    const ini = 'comment on column public.eventos_admin.acao is'
    const doDesfaz = trecho(DESFAZ, ini, "';\n", 'desfaz')
    expect(doDesfaz).toBe(trecho(M0196, ini, "';\n", '0196'))
    for (const v of ['usuario_tirado', 'dominio_acrescentado', 'dominio_retirado']) expect(doDesfaz).not.toContain(v)
  })

  it('cada objeto das seis migrations tem o seu desfazer, na ordem inversa (quem lê a coluna sai antes dela)', () => {
    const ordem = [
      'drop function if exists public.ids_do_suporte_do_sistema();',
      'drop function if exists public.contas_da_plataforma();',
      'drop function if exists public.dev_checagem_login_divergente();',
      'drop function if exists public.login_bloqueado_desejado(uuid, uuid);',
      'drop function if exists public.login_bloqueio_desejado(uuid);',
      'drop function if exists public.tirar_da_empresa(uuid, uuid);',
      'create or replace function public.vincular_conta(',
      'create or replace function public.conta_por_email(',
      'create or replace function public.contas_da_empresa(',
      'drop function if exists public.retirar_dominio_da_empresa(uuid, text);',
      'drop function if exists public.acrescentar_dominio_da_empresa(uuid, text);',
      'drop function if exists public.dominios_da_empresa(uuid);',
      'comment on column public.eventos_admin.acao is',
      'create or replace function public.exigir_gestao_de(',
      'alter table public.membros drop constraint if exists membros_encerrado_inativo;',
      'alter table public.membros drop column if exists encerrado_em;',
    ]
    const posicoes = ordem.map((t) => CODIGO.indexOf(t))
    for (const [i, p] of posicoes.entries()) expect(p, ordem[i]).toBeGreaterThan(-1)
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes)
    // tudo o que as migrations CRIAM (função nova e CHECK) tem o seu drop; as recriadas, o seu create or replace
    const novas = MIGS.flatMap((n) => {
      const arq = readdirSync(join(RAIZ, 'supabase', 'migrations')).find((f) => f.startsWith(n))!
      return [...ler('supabase', 'migrations', arq).matchAll(/^create function public\.(\w+)\(/gm)].map((m) => m[1]!)
    })
    expect(novas.sort()).toEqual(
      [
        'acrescentar_dominio_da_empresa',
        'contas_da_plataforma',
        'dev_checagem_login_divergente',
        'dominios_da_empresa',
        'ids_do_suporte_do_sistema',
        'login_bloqueado_desejado',
        'login_bloqueio_desejado',
        'retirar_dominio_da_empresa',
        'tirar_da_empresa',
      ].sort(),
    )
    for (const nome of novas) expect(CODIGO, nome).toMatch(new RegExp(String.raw`drop function if exists public\.${nome}\(`))
  })

  it('a guarda de DADO vem antes de qualquer efeito e recusa com as duas contagens e o texto que manda fazer o backup', () => {
    const guarda = CODIGO.indexOf('do $$')
    const primeiroEfeito = CODIGO.search(/^(drop|create|alter|comment|revoke|grant)\b/m)
    expect(guarda).toBeGreaterThan(-1)
    expect(guarda).toBeLessThan(primeiroEfeito)
    // F70C (ajuste declarado, PLAN-F70C §4): a recusa leva a CONTAGEM dos encerrados e dos domínios fora do seed da WAP
    expect(DESFAZ).toContain(
      "raise exception 'F70C-desfaz: % vínculo(s) encerrado(s) (\"Tirar da empresa\") em membros e % domínio(s) fora do seed da WAP em empresa_dominios — faça o backup dessas linhas (RUNBOOK-BANCO, Anexo F70C) e rode de novo.',",
    )
    const blocoGuarda = trecho(DESFAZ, 'do $$', 'end $$;', 'guarda')
    expect(blocoGuarda).toContain("d.dominio in ('@wap.ind.br', '@stefanini.com', '@latam.stefanini.com')")
    expect(blocoGuarda).toContain('d.empresa_id = public.empresa_legada()')
    expect(blocoGuarda).toContain('if v_encerrados > 0 or v_dominios > 0 then')
    // idempotente também antes da F69: a tabela de domínios só é lida se existir
    expect(blocoGuarda).toContain("if to_regclass('public.empresa_dominios') is not null then")
    // idempotente: a guarda só lê a coluna se ela existir (o arquivo roda de novo num banco já desfeito)
    expect(trecho(DESFAZ, 'do $$', 'end $$;', 'guarda')).toContain("c.column_name = 'encerrado_em'")
  })

  it('o cabeçalho diz a ordem (revert do app e deploy, depois o arquivo inteiro) e os domínios FICAM', () => {
    expect(CODIGO.trim().startsWith("set lock_timeout = '2s';")).toBe(true)
    expect(CODIGO.trim().endsWith('reset lock_timeout;')).toBe(true)
    expect(DESFAZ).toMatch(/PRIMEIRO o revert do PR de código e o deploy/)
    expect(DESFAZ).toMatch(/Os domínios acrescentados pela tela FICAM/)
    expect(CODIGO).toContain("notify pgrst, 'reload schema';")
    // nenhuma linha de empresa_dominios é tocada (a busca da 0219 LÊ a tabela — o corpo de origem; escrever, nunca)
    expect(CODIGO.toLowerCase()).not.toMatch(/(delete\s+from|truncate|update|insert\s+into)\s+(table\s+)?public\.empresa_dominios/)
  })

  it('sem cascade, sem DDL dinâmica, sem escrever dado (os corpos recriados são os de origem, com os seus comandos)', () => {
    const corpos = [
      trecho(DESFAZ, 'create or replace function public.vincular_conta(', 'end $$;\n', 'vincular'),
      trecho(DESFAZ, 'create or replace function public.conta_por_email(', 'end $$;\n', 'busca'),
      trecho(DESFAZ, 'create or replace function public.contas_da_empresa(', 'end $$;\n', 'lista'),
      trecho(DESFAZ, 'create or replace function public.exigir_gestao_de(', '$$;\n', 'guarda comum'),
    ]
    let fora = DESFAZ
    for (const c of corpos) fora = fora.replace(c, '')
    const baixo = semComentario(fora).toLowerCase()
    const inteiro = CODIGO.toLowerCase()
    expect(inteiro).not.toMatch(/\bcascade\b/)
    expect(inteiro.replace(/grant execute on function/g, '')).not.toMatch(/\bexecute\b/)
    expect(baixo).not.toMatch(/\b(insert\s+into|update\s+\w|delete\s+from|truncate|alter\s+policy|create\s+policy|drop\s+policy|drop\s+table)/)
  })

  it('os rodapés das seis migrations apontam o desfaz', () => {
    for (const n of MIGS) {
      const arq = readdirSync(join(RAIZ, 'supabase', 'migrations')).find((f) => f.startsWith(n))!
      expect(ler('supabase', 'migrations', arq), arq).toMatch(/ROLLBACK \(supabase\/rollback\/F70C-desfaz\.sql/)
    }
  })
})

describe('os roteiros de rollback das fases anteriores rodam o da F70C primeiro (a cadeia inteira tem a F70C por cima)', () => {
  const ROTEIROS = readdirSync(DIR_TESTES)
    .filter((f) => /^f[67]\d[a-z]?_rollback\.sql$/.test(f) && f !== 'f70c_rollback.sql' && f !== 'f71_rollback.sql' && f !== 'f72_rollback.sql' && f !== 'f72b_rollback.sql' && f !== 'f73_rollback.sql')
    .sort()
  const inclusoes = (arquivo: string) =>
    [...ler('supabase', 'tests', arquivo).matchAll(/^\\ir \.\.\/(rollback|migrations)\/(?!(?:F72B?|F73)-desfaz\.sql)([^\s]+)\.sql$/gm)].map((m) => `${m[1]}/${m[2]}`)

  it('os 15 roteiros são os que o disco tem (os 13 f6x, o f70 e o f70b)', () => {
    expect(ROTEIROS).toHaveLength(15)
    expect(ROTEIROS).toContain('f70_rollback.sql')
    expect(ROTEIROS).toContain('f70b_rollback.sql')
  })

  it.each(ROTEIROS)('%s: todo F70B-desfaz é IMEDIATAMENTE precedido do F70C-desfaz, e o primeiro rollback é o F70C-desfaz', (arquivo) => {
    const inclui = inclusoes(arquivo)
    // F71 (09/12/2026): a F71 fica por cima da F70C — o F71-desfaz vem antes de todo F70C-desfaz (rollback-f71.test.ts confere
    // a dela); aqui, a ordem das demais
    const rollbacks = inclui.filter((x) => x.startsWith('rollback/') && x !== 'rollback/F71-desfaz')
    const f70b = inclui.flatMap((x, i) => (x === 'rollback/F70B-desfaz' ? [i] : []))
    const f70c = inclui.flatMap((x, i) => (x === 'rollback/F70C-desfaz' ? [i] : []))
    expect(f70c.length, `${arquivo}: não roda o F70C-desfaz`).toBeGreaterThan(0)
    for (const i of f70b) expect(inclui[i - 1], `${arquivo}: antes do F70B-desfaz (posição ${i})`).toBe('rollback/F70C-desfaz')
    expect(rollbacks[0], `${arquivo}: o F70C-desfaz não é o primeiro rollback`).toBe('rollback/F70C-desfaz')
  })

  it('o f69b e o f70b medem o seu universo SEM a F70C: o F70C-desfaz roda logo depois do begin, antes de qualquer outra inclusão', () => {
    for (const arquivo of ['f69b_rollback.sql', 'f70b_rollback.sql']) {
      const sql = ler('supabase', 'tests', arquivo)
      const iBegin = sql.search(/^begin;$/m)
      const iTopo = sql.indexOf('\\ir ../rollback/F70C-desfaz.sql', iBegin)
      expect(iBegin, arquivo).toBeGreaterThan(-1)
      expect(iTopo, arquivo).toBeGreaterThan(iBegin)
      // F71 (09/12/2026): o F71-desfaz o antecede (o universo deles também é sem a F71)
      expect(inclusoes(arquivo).filter((x) => x !== 'rollback/F71-desfaz')[0], arquivo).toBe('rollback/F70C-desfaz')
    }
  })

  it('os roteiros que reconstroem a cadeia inteira (f68b, f69 e f70) reaplicam a 0242–0247 em seguida, na ordem', () => {
    const reaplica = (arquivo: string, depoisDe: string) => {
      const inclui = inclusoes(arquivo)
      const i = inclui.lastIndexOf(`migrations/${depoisDe}`)
      expect(i, `${arquivo}: ${depoisDe}`).toBeGreaterThan(-1)
      expect(
        inclui.slice(i + 1, i + 7).map((x) => x.slice('migrations/'.length, 'migrations/'.length + 4)),
        arquivo,
      ).toEqual(MIGS)
    }
    reaplica('f68b_rollback.sql', '0241_contracao_contexto_da_sessao')
    reaplica('f69_rollback.sql', '0241_contracao_contexto_da_sessao')
    reaplica('f70_rollback.sql', '0240_colaboradores_por_empresa')
    // e só eles: nenhum outro roteiro de rollback reaplica a F70C
    const quem = ROTEIROS.filter((a) => inclusoes(a).includes('migrations/0242_membros_vinculo_encerrado'))
    expect(quem).toEqual(['f68b_rollback.sql', 'f69_rollback.sql', 'f70_rollback.sql'])
  })
})

describe('o ensaio f70c_rollback.sql', () => {
  const sql = ler('supabase', 'tests', 'f70c_rollback.sql')

  it('roda o desfaz duas vezes, reaplica as seis migrations e emite UMA linha FIM com rb0–rb7', () => {
    expect(sql.match(/^\\ir \.\.\/rollback\/F70C-desfaz\.sql$/gm)).toHaveLength(2)
    for (const n of MIGS) {
      const arq = readdirSync(join(RAIZ, 'supabase', 'migrations')).find((f) => f.startsWith(n))!
      expect(sql.split('\n').filter((l) => l === `\\ir ../migrations/${arq}`).length, arq).toBe(1)
    }
    expect(sql.split('\n').filter((l) => l.includes("'FIM f70c_rollback:")).length).toBe(1)
    // rótulos LITERAIS: o injetor só reconhece `assert_zero_de('<rótulo>'`
    for (let n = 0; n <= 7; n++) expect(sql).toMatch(new RegExp(String.raw`assert_zero_de\('rb${n} `))
    expect(sql).toMatch(/^begin;$/m)
    expect(sql).toMatch(/^rollback;$/m)
    // a fixture da guarda é FICTÍCIA e desfeita dentro do próprio bloco
    expect(sql).toContain('F70C_FIXTURE_DESFEITA')
  })
})
