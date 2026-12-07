import { describe, expect, it, vi } from 'vitest'

// F70 (decisão 12) — `urlBackup` com DOIS logs de duas empresas. O admin da empresa A (a escolhida) pede a URL do backup de
// um import: o log de A gera a URL assinada; o log de B (uma empresa que a mesma conta também alcança) é recusado com
// "Este backup é de outra empresa." e NENHUMA URL é assinada. O `select` do log traz `empresa_id` (a exceção F70 contada).

const h = vi.hoisted(() => ({
  EMPRESA_A: '11111111-1111-4111-8111-111111111111',
  EMPRESA_B: '22222222-2222-4222-8222-222222222222',
  LOG_A: '33333333-3333-4333-8333-333333333333',
  LOG_B: '44444444-4444-4444-8444-444444444444',
  assinados: [] as string[],
  selects: [] as string[],
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    let logId = ''
    const consulta = {
      select: (colunas: string) => {
        h.selects.push(colunas)
        return consulta
      },
      eq: (_c: string, v: string) => {
        logId = v
        return consulta
      },
      maybeSingle: async () => ({
        data: { id: logId, empresa_id: logId === h.LOG_A ? h.EMPRESA_A : h.EMPRESA_B, backup_path: `import/${logId}.json` },
        error: null,
      }),
    }
    return {
      from: () => consulta,
      storage: {
        from: () => ({
          createSignedUrl: async (caminho: string) => {
            h.assinados.push(caminho)
            return { data: { signedUrl: `https://exemplo.test/${caminho}` }, error: null }
          },
        }),
      },
    }
  },
}))
vi.mock('@/lib/auth/acesso', async (importarOriginal) => {
  const real = await importarOriginal<typeof import('@/lib/auth/acesso')>()
  return { ...real, exigirAdmin: async () => ({ ok: true as const, uid: 'u-ficticio', papel: 'admin' as const, empresaId: h.EMPRESA_A }) }
})

import { urlBackup } from '@/lib/actions/importar'

describe('urlBackup — o backup é da empresa escolhida', () => {
  it('o log da empresa escolhida gera a URL assinada', async () => {
    const r = await urlBackup(h.LOG_A)
    expect(r).toEqual({ ok: true, url: `https://exemplo.test/import/${h.LOG_A}.json` })
    expect(h.selects.at(-1)).toContain('empresa_id')
  })

  it('o log de OUTRA empresa é recusado com a frase própria, sem assinar nada', async () => {
    h.assinados.length = 0
    const r = await urlBackup(h.LOG_B)
    expect(r).toEqual({ ok: false, erro: 'Este backup é de outra empresa.' })
    expect(h.assinados).toEqual([])
  })
})
