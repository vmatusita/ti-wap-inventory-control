import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cabecalhoAutorizado } from './cron-segredo'

// A ROTA AGENDADA DOS SNAPSHOTS (F73 · PLAN-F73 D14): o segredo, o agendamento e a forma da rota.

const RAIZ = process.cwd()
const SEGREDO = 'segredo-de-teste-ficticio-0123456789'

describe('1. o cabeçalho do Vercel', () => {
  it('o cabeçalho certo passa', () => {
    expect(cabecalhoAutorizado(`Bearer ${SEGREDO}`, SEGREDO)).toBe(true)
  })
  it.each([
    ['sem cabeçalho', null, SEGREDO],
    ['sem segredo no ambiente', `Bearer ${SEGREDO}`, undefined],
    ['segredo vazio', 'Bearer ', ''],
    ['segredo curto demais (< 16)', 'Bearer curto', 'curto'],
    ['sem o Bearer', SEGREDO, SEGREDO],
    ['segredo errado', `Bearer ${SEGREDO}x`, SEGREDO],
    ['prefixo do segredo', `Bearer ${SEGREDO.slice(0, 20)}`, SEGREDO],
  ])('%s → recusa', (_n, cabecalho, segredo) => {
    expect(cabecalhoAutorizado(cabecalho, segredo)).toBe(false)
  })
})

describe('2. o agendamento e a rota', () => {
  const vercel = JSON.parse(readFileSync(join(RAIZ, 'vercel.json'), 'utf8')) as {
    crons?: { path: string; schedule: string }[]
  }
  const rota = readFileSync(join(RAIZ, 'src', 'app', 'api', 'cron', 'snapshots', 'route.ts'), 'utf8')

  it('vercel.json agenda /api/cron/snapshots toda segunda às 06:17 UTC, uma vez só', () => {
    expect(vercel.crons).toEqual([{ path: '/api/cron/snapshots', schedule: '17 6 * * 1' }])
  })

  it('a rota confere o segredo ANTES de criar o client administrativo, e recusa com 401', () => {
    const guarda = rota.indexOf('cabecalhoAutorizado(')
    const admin = rota.indexOf('createAdminClient()')
    expect(guarda).toBeGreaterThan(-1)
    expect(admin).toBeGreaterThan(guarda)
    expect(rota).toMatch(/status:\s*401/)
  })

  it('a rota é dinâmica, Node e com 300 s', () => {
    expect(rota).toMatch(/export const dynamic = 'force-dynamic'/)
    expect(rota).toMatch(/export const runtime = 'nodejs'/)
    expect(rota).toMatch(/export const maxDuration = 300/)
  })

  it('a rota só gera o SEMANAL e poda os semanais além dos guardados', () => {
    expect(rota).toMatch(/motivo: 'semanal'/)
    expect(rota).not.toMatch(/motivo: '(sob_demanda|antes_de_remover|antes_de_restaurar)'/)
    expect(rota).toMatch(/podarSemanais\(/)
  })
})
