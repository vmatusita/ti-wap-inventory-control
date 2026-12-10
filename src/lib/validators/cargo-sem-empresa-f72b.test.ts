import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { comandosExecutados, semComentarios } from '../../../scripts/db/classificar-migration.mjs'

// =============================================================================
// A TRAVA DO CARGO SEM EMPRESA (F72B — decisão 6 do PLAN-F72B)
// =============================================================================
// A F72B tirou o piso de cargo das 24 policies que o tinham (0254–0257) e a contração 0258 derrubou `papel_atual()`,
// `e_admin()` e `pode_escrever()` — o cargo dado sem dizer a empresa (o mais forte em QUALQUER empresa). O `e_dev()` já
// tinha saído na 0193 (F67). O cargo de hoje é POR EMPRESA: `papel_na_empresa(uuid)` e as derivadas `_na`.
//
// Em migration de número MAIOR que 0258 (as futuras), nenhum comando EXECUTADO pode criar de novo uma das quatro: nem
// `create [or replace] function|procedure` com o nome (com ou sem esquema, com ou sem aspas, em qualquer caixa, dentro
// de `do` também), nem `alter function|procedure … rename to` o nome. Quem decide o que é executado é o lexer do
// classificador (`comandosExecutados`): comentário (`--`, `/* */`) e corpo de função (`$$ … $$`) não são comandos
// executados, então a migration que só CITA o nome (um comentário, a 0258 contando o que derrubou) passa.
//
// O LIMITE, declarado: esta trava lê o TEXTO executado. Ela não vê a função criada por SQL dinâmico (`execute 'create
// function …'` — o texto entre aspas é mascarado; DDL dinâmica é proibida pela ordem de serviço) nem o nome montado em
// runtime. A rede para esses casos é o CATÁLOGO, que olha o estado aplicado: a 1c de `supabase/tests/catalogo_secdef.sql`
// (as quatro não existem em `public` com nenhuma assinatura) e a 6a de `catalogo_policies.sql` (nenhuma policy as cita),
// no CI.

const LIMITE = 258
const MIGRATIONS = join(process.cwd(), 'supabase', 'migrations')
export const CARGO_SEM_EMPRESA = ['papel_atual', 'e_admin', 'pode_escrever', 'e_dev'] as const

const NOMES = CARGO_SEM_EMPRESA.join('|')
// Não ancorado no início: dentro de `do` o comando vem depois do prefixo de controle (`begin`, `then`…).
// O nome tem de ser o identificador INTEIRO: `"?<nome>"?` seguido de `(` — `e_admin_na(`, `e_dev_na(` e
// `empresas_de_admin(` não casam (o `\b` antes e o `(` logo depois do nome cuidam disso).
// O Postgres aceita o identificador entre aspas COLADO à palavra-chave (`create function"e_admin"()`,
// `rename to"e_admin"`): depois dela vem espaço OU a aspa. `aggregate` também cria um objeto de
// `pg_proc` com o nome, e `alter routine`/`alter aggregate` também renomeiam (revisão adversarial da
// F72B, trava-1). Fora da trava, declarado: o nome por `U&"…"` e o SQL dinâmico — a rede é a 1c de
// `catalogo_secdef.sql`, que pega as quatro em `public` por nome, de qualquer `prokind`, no CI.
const CRIA = new RegExp(
  String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure|aggregate)(?:\s+|(?="))(?:"?[A-Za-z_][A-Za-z0-9_]*"?\s*\.\s*)?"?(${NOMES})"?\s*\(`,
  'i',
)
const RENOMEIA = new RegExp(
  String.raw`\balter\s+(?:function|procedure|routine|aggregate)\b[\s\S]*?\brename\s+to(?:\s+|(?="))"?(${NOMES})"?\s*(?:;|$)`,
  'i',
)

export type Ocorrencia = { arquivo: string; nome: string; comando: string }

export function numeroDaMigration(nome: string): number | null {
  const m = /^(\d+)_/.exec(nome)
  return m ? Number(m[1]) : null
}

/** Os comandos EXECUTADOS que criam (ou renomeiam para) uma das quatro funções do cargo sem empresa. */
export function ocorrenciasExecutadas(arquivo: string, sql: string): Ocorrencia[] {
  return comandosExecutados(sql).flatMap((c: { mascarado: string; bruto: string }) => {
    const m = CRIA.exec(c.mascarado) ?? RENOMEIA.exec(c.mascarado)
    return m
      ? [{ arquivo, nome: m[1].toLowerCase(), comando: c.bruto.replace(/\s+/g, ' ').slice(0, 120) }]
      : []
  })
}

/** Só as migrations acima da 0258 entram no universo da trava. */
export function trava(arquivo: string, sql: string): Ocorrencia[] {
  const n = numeroDaMigration(arquivo)
  if (n === null || n <= LIMITE) return []
  return ocorrenciasExecutadas(arquivo, sql)
}

function arquivos(): string[] {
  return readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()
}

function migration(prefixo: string): { nome: string; sql: string } {
  const nome = arquivos().find((f) => f.startsWith(prefixo))!
  return { nome, sql: readFileSync(join(MIGRATIONS, nome), 'utf8') }
}

const VARIANTES: [string, string, string][] = [
  ['create function com esquema', 'papel_atual',
    "create function public.papel_atual() returns text language sql stable security definer set search_path = '' as $$ select 'admin' $$;"],
  ['create or replace maiúsculo com aspas', 'e_admin',
    'CREATE OR REPLACE FUNCTION "public"."e_admin"() RETURNS boolean LANGUAGE sql AS $$ select true $$;'],
  ['sem esquema', 'pode_escrever',
    'create function pode_escrever() returns boolean language sql as $$ select true $$;'],
  ['espaço antes do parêntese e quebra de linha', 'e_dev',
    'create or replace\n  function\n  public.e_dev ()\n  returns boolean language sql as $$ select false $$;'],
  ['dentro de do', 'papel_atual',
    "do $b$ begin create function public.papel_atual() returns text language sql as 'select null'; end $b$;"],
  ['procedure com o nome', 'e_admin',
    'create procedure public.e_admin() language sql as $$ select 1 $$;'],
  ['rename de outra função para o nome', 'pode_escrever',
    'alter function public.pode_escrever_na(uuid) rename to pode_escrever;'],
  ['rename com aspas', 'e_admin',
    'ALTER FUNCTION public.e_admin_na(uuid) RENAME TO "e_admin";'],
  ['alter routine rename (revisão adversarial)', 'e_admin',
    'alter routine public.e_admin_na(uuid) rename to e_admin;'],
  ['create aggregate com o nome (revisão adversarial)', 'pode_escrever',
    'create aggregate public.pode_escrever(boolean) (sfunc = booland_statefunc, stype = boolean);'],
  ['aspas coladas à palavra-chave (revisão adversarial)', 'papel_atual',
    'create function"papel_atual"() returns text language sql as $$ select null $$;'],
  ['rename to com aspas coladas (revisão adversarial)', 'e_dev',
    'alter function public.e_dev_na(uuid) rename to"e_dev";'],
]

describe('trava do cargo sem empresa em migration > 0258', () => {
  it('as migrations reais acima da 0258 não recriam nenhuma das quatro', () => {
    const achados = arquivos().flatMap((f) => trava(f, readFileSync(join(MIGRATIONS, f), 'utf8')))
    expect(achados.map((o) => `${o.arquivo}: ${o.comando}`)).toEqual([])
  })

  it('o detector enxerga as criações REAIS de antes da F72B (0072 e 0225), fora do universo', () => {
    const m0072 = migration('0072_')
    expect(ocorrenciasExecutadas(m0072.nome, m0072.sql).map((o) => o.nome).sort()).toEqual(
      expect.arrayContaining(['e_admin', 'pode_escrever']),
    )
    const m0225 = migration('0225_')
    expect(ocorrenciasExecutadas(m0225.nome, m0225.sql).map((o) => o.nome)).toContain('papel_atual')
    expect(trava(m0072.nome, m0072.sql)).toEqual([])
    expect(trava(m0225.nome, m0225.sql)).toEqual([])
  })

  it('a 0258 de verdade passa: ela derruba as três, e os nomes estão nos comentários dela', () => {
    const { nome, sql } = migration('0258_')
    expect(/papel_atual/.test(sql)).toBe(true)
    expect(/create\s+(or\s+replace\s+)?function/i.test(semComentarios(sql))).toBe(false)
    expect(ocorrenciasExecutadas(nome, sql)).toEqual([])
  })

  describe.each(VARIANTES)('comando executado: %s', (_rotulo, esperado, cmd) => {
    it('reprova em migration de número > 0258, com o nome certo', () => {
      const achados = trava('0999_sintetica.sql', cmd)
      expect(achados).toHaveLength(1)
      expect(achados[0].nome).toBe(esperado)
      expect(trava('0259_sintetica.sql', cmd)).toHaveLength(1)
    })
    it('passa dentro de comentário de linha', () => {
      const sql = `select 1;\n-- ${cmd.replace(/\n/g, '\n-- ')}\nselect 2;`
      expect(trava('0999_sintetica.sql', sql)).toEqual([])
    })
    it('passa dentro de comentário de bloco', () => {
      expect(trava('0999_sintetica.sql', `select 1;\n/* ${cmd} */\nselect 2;`)).toEqual([])
      expect(trava('0999_sintetica.sql', `/* a /* aninhado ${cmd} */ b */ select 2;`)).toEqual([])
    })
    it('passa dentro do corpo de outra função', () => {
      const sql = `create function public.f() returns void language plpgsql as $$ begin ${cmd.replace(/\$\$/g, "'x'").replace(/\$b\$/g, '')} end $$;`
      expect(trava('0999_sintetica.sql', sql)).toEqual([])
    })
    it('não está no universo quando o número é ≤ 0258', () => {
      expect(trava('0258_sintetica.sql', cmd)).toEqual([])
      expect(trava('0072_sintetica.sql', cmd)).toEqual([])
      expect(ocorrenciasExecutadas('0072_sintetica.sql', cmd)).toHaveLength(1)
    })
  })

  it('não reprova a família por empresa, os conjuntos, o drop, o comentário nem a chamada', () => {
    const ok = [
      'create or replace function public.e_admin_na(p_empresa uuid) returns boolean language sql as $$ select true $$;',
      'create or replace function public.e_dev_na(p_empresa uuid) returns boolean language sql as $$ select false $$;',
      'create or replace function public.pode_escrever_na(p_empresa uuid) returns boolean language sql as $$ select true $$;',
      'create or replace function public.empresas_de_admin() returns setof uuid language sql as $$ select null::uuid $$;',
      'create or replace function public.papel_na_empresa(p_empresa uuid) returns text language sql as $$ select null $$;',
      'create function public.papel_atual_da_empresa(p uuid) returns text language sql as $$ select null $$;',
      'drop function public.e_admin();',
      "comment on function public.e_admin_na(uuid) is 'substitui create function public.e_admin()';",
      'select public.e_admin_na(public.empresa_legada());',
      'alter function public.e_admin_na(uuid) rename to e_admin_na_velha;',
    ]
    for (const sql of ok) expect(trava('0999_x.sql', sql), sql).toEqual([])
  })
})
