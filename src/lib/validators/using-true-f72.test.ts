import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { comandosExecutados, semComentarios } from '../../../scripts/db/classificar-migration.mjs'

// =============================================================================
// A TRAVA DE `using (true)` (F72 — decisão 6 do PLAN-F72)
// =============================================================================
// Em migration de número MAIOR que 0070 (inclusive as futuras), nenhum comando EXECUTADO `create policy` /
// `alter policy` pode trazer `using (true)` ou `with check (true)` — em qualquer caixa, com espaços ou
// parênteses a mais. O que decide é o lexer do classificador (`comandosExecutados`): comentário (`--`, `/* */`)
// e corpo de função (`$$ … $$`) não são comandos executados, então a 0070 (15 linhas cruas em comentário) passa.
// Sem exceção nominal: a medida dá 0 acima da 0070.
//
// O LIMITE, declarado (revisão adversarial da F72, achado baixo): esta trava lê o TEXTO literal `true`. Ela não vê um
// predicado equivalente a verdadeiro escrito de outro jeito (`using (1 = 1)`, `using (true or …)`, `using ((select true))`)
// nem uma policy criada por SQL dinâmico (`execute 'create policy …'`). A rede para esses casos é o CATÁLOGO, que olha o
// estado aplicado e não o texto: a 5 e a 16a de `supabase/tests/catalogo_policies.sql` (policy sem o termo de empresa, ou com
// ele dentro de OR) e a 6a-quater (as 19 de leitura com o texto EXATO do recorte), no CI.

const LIMITE = 70
const MIGRATIONS = join(process.cwd(), 'supabase', 'migrations')

// Não ancorado no início: dentro de `do` o comando vem depois do prefixo de controle (`begin`, `then`…); o texto é o mascarado (prosa entre aspas já virou `_`).
const E_POLICY = /\b(create|alter)\s+policy\b/i
const TEM_TRUE = /\b(using|with\s+check)\s*\(\s*(?:\(\s*)*true\s*(?:\)\s*)*\)/i

export type Ocorrencia = { arquivo: string; comando: string }

export function numeroDaMigration(nome: string): number | null {
  const m = /^(\d+)_/.exec(nome)
  return m ? Number(m[1]) : null
}

/** Os comandos EXECUTADOS `create/alter policy` com `using (true)`/`with check (true)` de um texto. */
export function ocorrenciasExecutadas(nome: string, sql: string): Ocorrencia[] {
  return comandosExecutados(sql)
    .filter((c: { mascarado: string }) => E_POLICY.test(c.mascarado) && TEM_TRUE.test(c.mascarado))
    .map((c: { bruto: string }) => ({ arquivo: nome, comando: c.bruto.replace(/\s+/g, ' ').slice(0, 120) }))
}

/** Só as migrations acima da 0070 entram no universo da trava. */
export function trava(nome: string, sql: string): Ocorrencia[] {
  const n = numeroDaMigration(nome)
  if (n === null || n <= LIMITE) return []
  return ocorrenciasExecutadas(nome, sql)
}

function arquivos(): string[] {
  return readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()
}

const VARIANTES: [string, string][] = [
  ['using minúsculo', 'create policy "p" on public.t for select to authenticated using (true);'],
  ['USING(TRUE) maiúsculo colado', 'CREATE POLICY p ON public.t FOR SELECT USING(TRUE);'],
  ['parênteses duplos e espaços', 'create policy p on public.t for select using ( ( true ) );'],
  ['with check(true)', 'create policy p on public.t for insert with check(true);'],
  ['with check com quebra de linha', 'create policy p on public.t for insert\n  with\n  check ( true );'],
  ['alter policy', 'alter policy "leitura operador" on public.tipos_item using (true);'],
  ['alter policy with check', 'ALTER POLICY p ON public.t WITH CHECK ((TRUE));'],
  ['dentro de do', 'do $$ begin create policy p on public.t for select using (true); end $$;'],
]

describe('trava de using (true) em migration > 0070', () => {
  it('as migrations reais acima da 0070 não têm nenhum comando executado com using (true)', () => {
    const achados = arquivos().flatMap((f) => trava(f, readFileSync(join(MIGRATIONS, f), 'utf8')))
    expect(achados.map((o) => `${o.arquivo}: ${o.comando}`)).toEqual([])
  })

  it('a 0070 de verdade passa: os comentários dela não contam, e eles existem', () => {
    const nome = arquivos().find((f) => f.startsWith('0070_'))!
    const sql = readFileSync(join(MIGRATIONS, nome), 'utf8')
    expect(/using\s*\(\s*true\s*\)/i.test(sql)).toBe(true) // o texto cru tem (falso positivo evitado)
    expect(/using\s*\(\s*true\s*\)/i.test(semComentarios(sql))).toBe(false)
    expect(ocorrenciasExecutadas(nome, sql)).toEqual([])
    expect(trava(nome, sql)).toEqual([])
  })

  describe.each(VARIANTES)('comando executado: %s', (_rotulo, cmd) => {
    it('reprova em migration de número > 0070', () => {
      expect(trava('0999_sintetica.sql', cmd)).toHaveLength(1)
      expect(trava('0071_sintetica.sql', cmd)).toHaveLength(1)
    })
    it('passa dentro de comentário de linha', () => {
      const sql = `select 1;\n-- ${cmd.replace(/\n/g, '\n-- ')}\nselect 2;`
      expect(trava('0999_sintetica.sql', sql)).toEqual([])
    })
    it('passa dentro de comentário de bloco', () => {
      expect(trava('0999_sintetica.sql', `select 1;\n/* ${cmd} */\nselect 2;`)).toEqual([])
      expect(trava('0999_sintetica.sql', `/* a /* aninhado ${cmd} */ b */ select 2;`)).toEqual([])
    })
    it('passa dentro do corpo de uma função', () => {
      const sql = `create function public.f() returns void language plpgsql as $$ begin ${cmd.replace(/\$\$/g, '')} end $$;`
      expect(trava('0999_sintetica.sql', sql)).toEqual([])
    })
    it('não está no universo quando o número é ≤ 0070', () => {
      expect(trava('0070_sintetica.sql', cmd)).toEqual([])
      expect(trava('0063_sintetica.sql', cmd)).toEqual([])
      expect(ocorrenciasExecutadas('0063_sintetica.sql', cmd)).toHaveLength(1)
    })
  })

  it('não reprova policy com predicado de empresa nem o texto "true" fora do predicado', () => {
    const ok = 'create policy p on public.t for select using (empresa_id = any (array (select public.empresas_do_membro())));'
    expect(trava('0999_x.sql', ok)).toEqual([])
    expect(trava('0999_x.sql', "comment on policy p on public.t is 'não use using (true)';")).toEqual([])
    expect(trava('0999_x.sql', 'create policy p on public.t for select using (ativo = true);')).toEqual([])
  })
})
