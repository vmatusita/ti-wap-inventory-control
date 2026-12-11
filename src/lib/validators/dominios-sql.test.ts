import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { corpoVigente } from '../../../scripts/db/corpo-vigente.mjs'

// OS DOMÍNIOS DE LOGIN: o TS × o BANCO (F69 · Frente B · decisão 3).
//
// Até a F69 os domínios moravam em dois lugares sem trava nenhuma entre eles: três `ilike` literais no corpo do gatilho
// `handle_new_user` e o array `DOMINIOS_OPERADOR` de `src/lib/auth/dominios-email.ts`, com o comentário "mexeu aqui, mexa
// lá também". A F69 tira a lista do corpo da função e a põe na tabela `empresa_dominios`, semeada por migration com os
// três de hoje para a empresa legada (a WAP). Esta trava, de MESA, prende as três pontas:
//
//   1. os domínios que as migrations semeiam para a legada = a lista que o D1 de `supabase/tests/dominios_login.sql`
//      exige no banco do CI. Até a F71 o meio desta ponte era o array `DOMINIOS_OPERADOR` (o espelho TS da WAP); a F71
//      tirou o espelho do repositório (PLAN-F71 decisão 13) e a ponte passou a ser direta: seed × roteiro;
//   2. a ÂNCORA certa: quem define o gatilho é `create or replace function public.handle_new_user`; a âncora ingênua
//      `function public.handle_new_user` casa também com os `revoke all on function public.handle_new_user()` da 0038, da
//      0041 e da 0057, que NÃO redefinem nada (a armadilha da ficha F69);
//   3. o corpo VIGENTE (a última redefinição, resolvida pelo `corpo-vigente.mjs`) lê a tabela e tem uma LISTA FECHADA
//      de literais (a mensagem de recusa, as duas chaves do metadado e o texto vazio) — e nenhum operador de casamento
//      por padrão (`like`, `ilike`, `similar to`, `~`) nem concatenação (`||`). A revisão adversarial da F69 mostrou que
//      proibir só "`ilike` e `@dominio.tld` contíguo" deixava o domínio voltar partido (`'%@wap' || '.ind.br'`) ou como
//      regex (`~* '@wap\.ind\.br$'`): a lista fechada pega as duas formas, e qualquer outra que ainda não se imaginou.
//
// O seed da legada pode vir de MAIS de uma migration (até a F70, acrescentar um domínio é migration nova — RUNBOOK, Anexo
// F69): a trava soma o que todas semeiam para a legada.
//
// A metade de BANCO (no CI) é `supabase/tests/dominios_login.sql`: D0 (o `prosrc` vivo com a mesma lista fechada,
// citando a tabela) e D1 (a tabela = os três da legada).

/** A lista da legada que o D1 do roteiro do CI exige (`array[…]` depois do marcador `-- D1 —`). */
function listaDoD1(): string[] {
  const sql = lf(readFileSync(join(RAIZ, 'supabase', 'tests', 'dominios_login.sql'), 'utf8'))
  const i = sql.indexOf('-- D1 —')
  const m = i < 0 ? null : /array\[([^\]]*)\]/.exec(sql.slice(i))
  if (!m) throw new Error('dominios_login.sql: o D1 não tem mais a lista literal da legada')
  return [...m[1].matchAll(/'(@[^']+)'/g)].map((x) => x[1])
}

/** A soma do que as migrations semeiam para a legada (sem repetição, em ordem). */
const seedDaLegada = () => [...new Set(semeadosParaALegada().flatMap((s) => s.dominios))].sort()

const RAIZ = process.cwd()
const PASTA = join(RAIZ, 'supabase', 'migrations')
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const MIGRATIONS = readdirSync(PASTA)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((arquivo) => ({ arquivo, sql: lf(readFileSync(join(PASTA, arquivo), 'utf8')) }))

/** O texto sem os comentários de linha (`-- …` fora de aspas simples) — o bastante para corpos de função. */
function semComentario(sql: string): string {
  return sql
    .split('\n')
    .map((linha) => {
      let dentro = false
      for (let i = 0; i < linha.length; i++) {
        if (linha[i] === "'") dentro = !dentro
        else if (!dentro && linha[i] === '-' && linha[i + 1] === '-') return linha.slice(0, i)
      }
      return linha
    })
    .join('\n')
}

/** Os domínios que uma migration semeia em `empresa_dominios` para a empresa LEGADA (os literais `'@…'` do insert). */
function semeadosParaALegada(): { arquivo: string; dominios: string[] }[] {
  const achados: { arquivo: string; dominios: string[] }[] = []
  for (const { arquivo, sql } of MIGRATIONS) {
    const codigo = semComentario(sql)
    for (const m of codigo.matchAll(/insert\s+into\s+public\.empresa_dominios\b[\s\S]*?;/gi)) {
      const comando = m[0]
      if (!/public\.empresa_legada\(\)/.test(comando)) continue
      achados.push({ arquivo, dominios: [...comando.matchAll(/'(@[^']+)'/g)].map((d) => d[1]) })
    }
  }
  return achados
}

describe('os domínios de login: o seed da WAP é a lista que o roteiro do CI exige', () => {
  it('as migrations que semeiam empresa_dominios para a legada somam EXATAMENTE a lista do D1', () => {
    const seeds = semeadosParaALegada()
    expect(seeds.length, 'nenhuma migration semeia empresa_dominios para a legada').toBeGreaterThan(0)
    expect(seeds[0].arquivo).toBe('0218_empresa_dominios.sql')
    expect(listaDoD1().length, 'o D1 lista os domínios da legada').toBeGreaterThan(0)
    expect(seedDaLegada()).toEqual([...new Set(listaDoD1())].sort())
  })

  it('nenhuma migration APAGA domínio da legada por fora (a soma acima só vale se ninguém tira)', () => {
    // F70C (09/12/2026; decisão 09/12-2 do Johnny): a ÚNICA exceção é o CORPO de `retirar_dominio_da_empresa` (0244) — a
    // ferramenta nomeada do suporte do sistema, que só apaga o domínio pedido, sob a guarda `e_plataforma()`, com a trilha na
    // mesma transação. Comando de migration que apaga domínio continua reprovado; a exceção é por nome, com a guarda provada
    // ANTES do delete. A soma acima é a do SEED (o que as migrations semeiam); o que a plataforma muda pela tela é
    // configuração viva, lida pelo formulário a partir do banco (o espelho TS não decide mais o convite).
    const ini = 'create function public.retirar_dominio_da_empresa('
    let excecoes = 0
    for (const { arquivo, sql } of MIGRATIONS) {
      let texto = semComentario(sql)
      if (arquivo === '0244_dominios_por_tela.sql') {
        const i = texto.indexOf(ini)
        const f = texto.indexOf('end $$;', i)
        expect(i, 'a 0244 cria retirar_dominio_da_empresa').toBeGreaterThan(-1)
        const corpo = texto.slice(i, f)
        const guarda = corpo.indexOf('if not public.e_plataforma() then')
        const apaga = corpo.search(/delete\s+from\s+public\.empresa_dominios\b/i)
        expect(guarda, 'a guarda da plataforma no corpo').toBeGreaterThan(-1)
        expect(apaga, 'o delete do domínio pedido no corpo').toBeGreaterThan(guarda)
        expect(corpo.match(/delete\s+from/gi), 'um delete só').toHaveLength(1)
        texto = texto.slice(0, i) + texto.slice(f)
        excecoes++
      }
      // F73 (11/12/2026): a SEGUNDA exceção é o corpo de `apagar_linhas_da_empresa` (0263) — a função INTERNA (sem EXECUTE
      // para ninguém) que a restauração e a remoção de UMA empresa chamam: apaga as linhas DAQUELA empresa de toda tabela do
      // censo, os domínios dela entre elas, com o censo conferido antes. A remoção recusa a empresa de origem; a restauração
      // devolve os domínios do snapshot na mesma transação, com o hash conferido (tests/f73_rede.sql, R2 e X4).
      if (arquivo === '0263_restaurar_e_remover_empresa.sql') {
        const iniF73 = 'create function public.apagar_linhas_da_empresa('
        const i = texto.indexOf(iniF73)
        const f = texto.indexOf('$$;', texto.indexOf('as $$', i) + 5)
        expect(i, 'a 0263 cria apagar_linhas_da_empresa').toBeGreaterThan(-1)
        const corpo = texto.slice(i, f)
        expect(corpo.indexOf('perform public.conferir_censo();'), 'o censo conferido antes').toBeGreaterThan(-1)
        expect(corpo.indexOf('perform public.conferir_censo();')).toBeLessThan(corpo.search(/delete\s+from/i))
        expect(corpo.match(/delete\s+from\s+public\.empresa_dominios\s+where\s+empresa_id\s*=\s*p_empresa\s*;/gi), 'um delete só, pela empresa').toHaveLength(1)
        expect(corpo, 'nenhum update').not.toMatch(/\bupdate\s+public\./i)
        expect(texto).toContain('revoke all on function public.apagar_linhas_da_empresa(uuid) from public, anon, authenticated, service_role;')
        expect(texto).not.toMatch(/grant\s+execute\s+on\s+function\s+public\.apagar_linhas_da_empresa/i)
        texto = texto.slice(0, i) + texto.slice(f)
        excecoes++
      }
      expect(texto, `${arquivo} apaga/altera empresa_dominios`).not.toMatch(/(delete\s+from|update)\s+public\.empresa_dominios\b/i)
    }
    expect(excecoes).toBe(2)
  })

  it('cada domínio semeado começa com @, é minúsculo e só tem [a-z0-9.-] depois dele (a forma do CHECK da tabela)', () => {
    for (const d of seedDaLegada()) {
      expect(d).toMatch(/^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/)
    }
  })
})

describe('o gatilho handle_new_user: a âncora e o corpo vigente', () => {
  const ANCORA = /create\s+or\s+replace\s+function\s+public\.handle_new_user\s*\(/i
  const INGENUA = /function\s+public\.handle_new_user\b/i

  it('a âncora ingênua casa com MAIS arquivos que a certa (os revokes da 0038/0041/0057) — por isso ela não serve', () => {
    const certa = MIGRATIONS.filter((m) => ANCORA.test(semComentario(m.sql))).map((m) => m.arquivo)
    const ingenua = MIGRATIONS.filter((m) => INGENUA.test(semComentario(m.sql))).map((m) => m.arquivo)
    expect(ingenua.length).toBeGreaterThan(certa.length)
    expect(ingenua).toEqual(expect.arrayContaining(['0038_revoke_execute_funcoes_gatilho.sql']))
    expect(certa).not.toContain('0038_revoke_execute_funcoes_gatilho.sql')
  })

  it('o corpo vigente vem da ÚLTIMA migration com a âncora certa', () => {
    const certa = MIGRATIONS.filter((m) => ANCORA.test(semComentario(m.sql))).map((m) => m.arquivo)
    const { arquivo } = corpoVigente('public.handle_new_user', RAIZ)
    expect(arquivo).toBe(certa[certa.length - 1])
  })

  // A lista FECHADA de literais do corpo (entre os `$$`): a mensagem de recusa, as duas chaves do metadado e o vazio.
  // Literal novo no gatilho é decisão: entra aqui E no D0 de dominios_login.sql, com o motivo.
  const LITERAIS_PERMITIDOS = [
    'Login restrito aos domínios de e-mail aceitos por uma empresa do sistema.',
    'nome',
    'sobrenome',
    '',
  ]
  const corpo = () => {
    const { sql } = corpoVigente('public.handle_new_user', RAIZ)
    const m = /\$\$([\s\S]*)\$\$/.exec(lf(sql))
    expect(m, 'o corpo vigente do handle_new_user não está entre $$').not.toBeNull()
    return semComentario(m![1])
  }
  const literais = (codigo: string) => [...codigo.matchAll(/'((?:[^']|'')*)'/g)].map((x) => x[1].replace(/''/g, "'"))

  it('o corpo vigente lê a tabela empresa_dominios e tem SÓ os literais da lista fechada', () => {
    const codigo = corpo()
    expect(codigo).toMatch(/\bpublic\.empresa_dominios\b/)
    expect(new Set(literais(codigo))).toEqual(new Set(LITERAIS_PERMITIDOS))
    for (const d of seedDaLegada()) expect(codigo).not.toContain(d.slice(1))
  })

  it('o corpo vigente não casa por padrão (like, ilike, similar to, ~) nem concatena texto (||)', () => {
    const codigo = corpo()
    expect(codigo).not.toMatch(/\b(i?like|similar\s+to)\b/i)
    expect(codigo).not.toMatch(/~/)
    expect(codigo).not.toMatch(/\|\|/)
  })

  // a régua da lista fechada contra as formas que a revisão achou (o domínio partido, a regex, o like): cada uma reprova
  it.each([
    ["or lower(new.email) like '%@wap' || '.ind.br'"],
    ["or new.email ~* '@wap\\.ind\\.br$'"],
    ["or new.email ~ '@wap[.]ind[.]br$'"],
    ["or new.email similar to '%@(wap).ind.br'"],
  ])('a lista fechada reprova a sabotagem %s', (sabotagem) => {
    const codigo = corpo().replace('then\n    raise exception', `${sabotagem}\n  then\n    raise exception`)
    const passaria =
      [...new Set(literais(codigo))].every((l) => LITERAIS_PERMITIDOS.includes(l)) &&
      !/\b(i?like|similar\s+to)\b/i.test(codigo) &&
      !/~/.test(codigo) &&
      !/\|\|/.test(codigo)
    expect(passaria).toBe(false)
  })
})
