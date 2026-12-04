import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { classesDeclaradas, conferirMigration, semComentarios } from '../../../scripts/db/classificar-migration.mjs'

// =============================================================================
// A FORMA DA 0230 NO DISCO (F69B — decisão 9 do PLAN-F69B)
// =============================================================================
// A 0230 apaga as memberships e os vínculos de filial das contas de `plataforma_admins`. O CI aplica cada arquivo em
// autocommit (`psql -f` sem `-1`): a janela, a trava, o backup e o apagar têm de morar NUM `do`, senão o DELETE roda sem o
// que o protege. Esta mesa prende a forma — sem banco — para que ninguém a "limpe" em silêncio:
//   - classe DESTRUTIVA, e o classificador real não acusa nada;
//   - a parte destrutiva num único `do`, e nenhum `delete` fora dele;
//   - a trava das duas tabelas; os dois CTEs com o MESMO filtro W de plataforma_admins;
//   - em cada CTE, o backup (insert em backups_migration) ANTES do delete, e o delete amarrado ao mesmo `alvo`;
//   - as pós-condições; o rodapé; e o F69B-1 consome os pares que a 0230 gravou.
// =============================================================================

const ARQ = '0230_contracao_plataforma_fora_de_membros.sql'
const bruto = readFileSync(join(process.cwd(), 'supabase', 'migrations', ARQ), 'utf8').replace(/\r\n/g, '\n')
const codigo: string = semComentarios(bruto)
const rollback1 = readFileSync(join(process.cwd(), 'supabase', 'rollback', 'F69B-1-desfaz-contracao.sql'), 'utf8').replace(/\r\n/g, '\n')

const W = 'm.profile_id in (select pa.profile_id from public.plataforma_admins pa)'
const MIGRATION = "'0230_contracao_plataforma_fora_de_membros.sql'"

/** O texto do `do $contracao$ … $contracao$;` (o único `do` da migration). */
function blocoDo(): { dentro: string; fora: string } {
  const abre = codigo.indexOf('do $contracao$')
  const fecha = codigo.indexOf('$contracao$;', abre + 1)
  expect(abre, 'não achei o `do $contracao$`').toBeGreaterThan(-1)
  expect(fecha, 'o `do $contracao$` não fecha').toBeGreaterThan(abre)
  return { dentro: codigo.slice(abre, fecha), fora: codigo.slice(0, abre) + codigo.slice(fecha + '$contracao$;'.length) }
}

describe('a forma da 0230 (F69B, decisão 9)', () => {
  it('é da classe DESTRUTIVA e o classificador real não acusa problema', () => {
    expect(classesDeclaradas(bruto)).toEqual(['DESTRUTIVA'])
    expect(conferirMigration(ARQ, bruto)).toEqual([])
  })

  it('a parte destrutiva está num ÚNICO `do`, e nenhum `delete` mora fora dele', () => {
    expect([...codigo.matchAll(/(^|\n)\s*do\s+\$/gi)]).toHaveLength(1)
    const { dentro, fora } = blocoDo()
    expect(dentro.match(/\bdelete\s+from\b/gi)).toHaveLength(2)
    expect(fora, 'delete fora do `do`').not.toMatch(/\bdelete\s+from\b/i)
    expect(fora, 'update de dado fora do `do`').not.toMatch(/\bupdate\s+public\./i)
  })

  it('trava as duas tabelas em share row exclusive, e a abre a janela oficial, dentro do `do`', () => {
    const { dentro } = blocoDo()
    expect(dentro).toContain('lock table public.membros, public.operador_filiais in share row exclusive mode')
    expect(dentro).toContain("perform set_config('estoque.gestao_usuarios', 'on', true)")
    expect(dentro.indexOf('lock table')).toBeLessThan(dentro.indexOf('delete from'))
  })

  it('os dois CTEs usam o MESMO filtro W de plataforma_admins, o backup antes do delete', () => {
    const { dentro } = blocoDo()
    const ctes = dentro.split(/\bwith\s+alvo\s+as\s*\(/i).slice(1)
    expect(ctes, 'são dois CTEs `with alvo`').toHaveLength(2)
    const [vinc, memb] = ctes
    // o W escrito igual nos dois (e nas duas conferências de sobra) — nunca uma variante
    expect(vinc).toContain(W)
    expect(memb).toContain(W)
    expect(dentro.split(W).length - 1, 'o W aparece 4 vezes: 2 CTEs e 2 conferências').toBe(4)
    for (const [tabela, parte] of [
      ['public.operador_filiais', vinc],
      ['public.membros', memb],
    ] as const) {
      const ins = parte.indexOf('insert into public.backups_migration')
      const del = parte.search(/\bdelete\s+from\b/i)
      expect(ins, `${tabela}: sem o insert em backups_migration`).toBeGreaterThan(-1)
      expect(del, `${tabela}: sem o delete`).toBeGreaterThan(-1)
      expect(ins, `${tabela}: o backup tem de vir ANTES do delete`).toBeLessThan(del)
      expect(parte).toContain(`'${tabela}'`)
      expect(parte).toContain(MIGRATION)
      expect(parte).toContain('jsonb_each(to_jsonb(a))')
      expect(parte, `${tabela}: o delete tem de casar com o MESMO alvo do backup`).toMatch(/from alvo a\)/)
    }
  })

  it('as pós-condições: nenhum vínculo e nenhuma membership sobram, e os pares batem com as linhas', () => {
    const { dentro } = blocoDo()
    expect(dentro).toContain('F69B_CONTRACAO: sobrou vínculo de filial de membership da plataforma — nada foi apagado')
    expect(dentro).toContain('F69B_CONTRACAO: sobrou membership de conta da plataforma — nada foi apagado')
    expect(dentro).toContain('F69B_CONTRACAO: os pares de backup (%) não batem com as linhas apagadas')
    expect(dentro).toContain('v_pares <> v_vinc * v_col_vinc + v_memb * v_col_memb')
    // as colunas lidas do catálogo, nunca de número escrito
    expect(dentro).toContain('pg_catalog.pg_attribute')
  })

  it('o rodapé cita `backups_migration` e a chave da migration (a receita de volta)', () => {
    // o rodapé quebra linha no meio da frase: junta os comentários numa linha só
    const rodape = bruto.slice(bruto.indexOf('VERIFICAÇÃO PÓS-APPLY')).replace(/\n--\s*/g, ' ')
    expect(rodape).toContain('backups_migration')
    expect(rodape).toContain("migration = '0230_contracao_plataforma_fora_de_membros.sql'")
    expect(rodape).toContain('ROLLBACK')
  })

  it('o gatilho, a guarda e o CHECK estão depois do `do` (a função nova, o gatilho e o membros_sem_cargo_dev)', () => {
    const { fora } = blocoDo()
    expect(fora).toContain('create or replace function public.membros_guarda_dev()')
    expect(fora).toContain('create function public.plataforma_admins_fora_de_membros()')
    expect(fora).toContain('before insert or update of profile_id on public.plataforma_admins')
    expect(fora).toContain("alter table public.membros add constraint membros_sem_cargo_dev check (papel <> 'dev')")
  })

  it('o F69B-1 CONSOME os pares da 0230 (a reaplicação gravaria a mesma chave)', () => {
    const sem = semComentarios(rollback1)
    expect(sem).toMatch(/delete\s+from\s+public\.backups_migration\s+where\s+migration\s*=\s*'0230_contracao_plataforma_fora_de_membros\.sql'/)
    // e devolve as linhas A PARTIR de backups_migration (não de número escrito)
    expect(sem).toContain('from public.backups_migration b')
  })
})
