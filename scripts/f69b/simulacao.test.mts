import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MIGRATION_0230, TAG, comandosDeTopo, gerarSimulacao, transformarComando } from './simulacao.mjs'

// A simulação da 0230 (F69B, decisão 9) é GERADA do arquivo. Esta mesa prova, sem banco, que o texto gerado carrega cada
// comando da 0230 byte a byte (salvo as duas trocas declaradas), termina em `raise exception` e não tem controle de
// transação de topo.

const RAIZ = process.cwd()
const migration = readFileSync(join(RAIZ, 'supabase', 'migrations', MIGRATION_0230), 'utf8').replace(/\r\n/g, '\n')

type T = { texto: string; troca: string | null }

describe.each(['ensaio', 'producao'] as const)('a simulação gerada para o alvo %s', (alvo) => {
  const { sql, comandos, transformados } = gerarSimulacao({ alvo, raiz: RAIZ }) as { sql: string; comandos: string[]; transformados: T[] }

  it('lê os 11 comandos de topo da 0230, na ordem do arquivo', () => {
    expect(comandos).toHaveLength(11)
    expect(comandos[0]).toBe("set lock_timeout = '2s';")
    expect(comandos[1]).toMatch(/^do \$contracao\$/)
    expect(comandos.at(-1)).toBe('reset lock_timeout;')
    // a ordem: cada comando aparece depois do anterior no próprio arquivo
    let pos = 0
    for (const c of comandos) {
      const i = migration.indexOf(c, pos)
      expect(i, `comando fora de ordem: ${c.slice(0, 50)}`).toBeGreaterThanOrEqual(pos)
      pos = i + c.length
    }
  })

  it('contém, byte a byte, cada comando da 0230 — salvo as duas trocas declaradas', () => {
    let pos = 0
    for (const [i, c] of (comandos as string[]).entries()) {
      const t = transformados[i]
      if (t.troca === null) {
        const onde = sql.indexOf(c, pos)
        expect(onde, `comando ausente ou fora de ordem: ${c.slice(0, 60)}`).toBeGreaterThanOrEqual(pos)
        pos = onde + c.length
      } else if (t.troca === 'aninhado') {
        // o corpo do `do` (declare … begin … end) byte a byte, sem o invólucro dollar-quoted
        const corpo = /^do\s+\$contracao\$([\s\S]*)\$contracao\$;$/.exec(c)![1].replace(/^\n+/, '').replace(/\n+$/, '')
        const onde = sql.indexOf(corpo, pos)
        expect(onde, 'o corpo do `do` destrutivo não está byte a byte').toBeGreaterThanOrEqual(pos)
        pos = onde + corpo.length
      } else {
        expect(['T1', 'T2']).toContain(t.troca)
      }
    }
  })

  it('as DUAS trocas: o add constraint some (vira a conferência do predicado); nenhuma outra troca existe', () => {
    expect(sql).not.toMatch(/alter\s+table[^;]*add\s+constraint/i)
    expect(sql).toContain("if exists (select 1 from public.membros where not (papel <> 'dev')) then")
    expect(sql).toContain('F69B_SIMULACAO: o CHECK membros_sem_cargo_dev falharia')
    expect(transformados.filter((t) => t.troca === 'T2')).toHaveLength(1)
    expect(transformados.filter((t) => t.troca === 'T1')).toHaveLength(0) // a 0230 de hoje não tem select de topo
    expect(transformados.filter((t) => t.troca !== null).map((t) => t.troca).sort()).toEqual(['T2', 'aninhado'])
  })

  it('é UM bloco só, termina em raise exception, sem begin;/commit;/rollback; de topo', () => {
    expect([...sql.matchAll(/^do\s+\$/gim)]).toHaveLength(1)
    expect(sql.trimEnd().endsWith(`end $${TAG}$;`)).toBe(true)
    const antesDoFim = sql.trimEnd().slice(0, -`end $${TAG}$;`.length).trimEnd()
    expect(antesDoFim).toMatch(/raise exception 'F69B_SIMULACAO %', jsonb_build_object\([\s\S]*\);$/)
    expect(sql).not.toMatch(/^\s*(begin|commit|rollback|start transaction)\s*;/im)
    expect(sql).not.toContain('transaction_read_only')
  })

  it('confere o alvo ANTES de qualquer comando da 0230, e o alvo pedido está no bloco', () => {
    expect(sql).toContain(`v_alvo   constant text := '${alvo}';`)
    expect(sql.indexOf('F69B_ALVO_RECUSADO')).toBeGreaterThan(-1)
    expect(sql.indexOf('F69B_ALVO_RECUSADO')).toBeLessThan(sql.indexOf("set lock_timeout = '2s';"))
  })

  it('mede a visão, as contagens, o invariante e as 13 checagens no payload do raise final', () => {
    const payload = sql.slice(sql.lastIndexOf("raise exception 'F69B_SIMULACAO %'"))
    for (const chave of ["'contagens', v_contagens", "'invariante', v_inv", "'checagens', v_checks", "'histograma'", "'md5'"]) {
      expect(payload, chave).toContain(chave)
    }
    for (const trecho of ['checagens_integridade_nucleo()', "'dev_fora_da_plataforma'", "'membros_de_plataforma'", "'membros_papel_dev'", "'backups_migration'", "'operador_filiais'"]) {
      expect(sql, trecho).toContain(trecho)
    }
    // a medição vem DEPOIS dos comandos da 0230 e ANTES da troca de papel da visão
    expect(sql.indexOf('into v_checks')).toBeGreaterThan(sql.indexOf('create trigger plataforma_admins_fora_de_membros'))
    expect(sql.indexOf('into v_checks')).toBeLessThan(sql.indexOf("set_config('role', 'authenticated', true)"))
  })
})

describe('as peças da geração', () => {
  it('a troca T1: um select de topo vira perform (a regra existe mesmo que a 0230 de hoje não a use)', () => {
    expect(transformarComando('select set_config(\'x\', \'y\', true);')).toEqual({ texto: "perform set_config('x', 'y', true);", troca: 'T1' })
    expect(transformarComando('SELECT 1;').texto).toBe('perform 1;')
    expect(transformarComando("comment on table public.x is 'select';").troca).toBeNull()
  })

  it('o separador de comandos respeita dollar-quote e comentário entre comandos', () => {
    const cmds = comandosDeTopo("-- c\nset a = 1;\n/* b */\ncreate function f() returns int as $$ select 1; $$ language sql;\n-- fim\n")
    expect(cmds).toEqual(['set a = 1;', 'create function f() returns int as $$ select 1; $$ language sql;'])
  })

  it('recusa um alvo que não é ensaio nem producao', () => {
    expect(() => gerarSimulacao({ alvo: 'staging' as 'ensaio', raiz: RAIZ })).toThrow(/ensaio|producao/)
  })
})
