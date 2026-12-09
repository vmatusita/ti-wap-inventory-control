import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ATA, INDICE, ancora, cabecalhos, faseDe, gerarIndice } from './indice-decisoes.mjs'

// A TRAVA DO ÍNDICE DA ATA (F71 · PLAN-F71 decisão 9). O índice `docs/DECISOES-INDICE.md` é GERADO da ata; regenerado em
// memória, ele tem de ser igual ao arquivo. Entrada nova em `docs/DECISOES.md` sem `node scripts/docs/indice-decisoes.mjs`
// reprova aqui.

const RAIZ = process.cwd()
const ler = (c: string) => readFileSync(join(RAIZ, c), 'utf8').replace(/\r\n/g, '\n')

describe('o índice de DECISOES.md (F71 · decisão 9)', () => {
  it('o arquivo do índice existe', () => {
    expect(existsSync(join(RAIZ, INDICE))).toBe(true)
  })

  it('o índice é o gerado da ata de hoje, byte a byte', () => {
    expect(ler(INDICE)).toBe(gerarIndice(ler(ATA)))
  })

  it('cada entrada da ata tem uma linha no índice, com a linha certa (guarda do próprio teste)', () => {
    const lista = cabecalhos(ler(ATA))
    expect(lista.length).toBeGreaterThan(580)
    const linhasDaAta = ler(ATA).split('\n')
    for (const c of lista) expect(linhasDaAta[c.linha - 1]).toBe(`## ${c.titulo}`)
  })

  describe('o gerador, em memória', () => {
    it('a âncora segue a do GitHub: sem ·, crase, travessão e parênteses; espaço vira hífen; repetida ganha -1', () => {
      const vistas = new Set<string>()
      expect(ancora('2026-07-10 · F2 · Lint: ignorar `.claude/**`', vistas)).toBe('2026-07-10--f2--lint-ignorar-claude')
      expect(ancora('2026-12-01 · F69 (v1.78.0) · a identidade — por empresa', vistas)).toBe(
        '2026-12-01--f69-v1780--a-identidade--por-empresa',
      )
      expect(ancora('2026-07-10 · F2 · Lint: ignorar `.claude/**`', vistas)).toBe('2026-07-10--f2--lint-ignorar-claude-1')
    })

    it('o cabeçalho dentro de bloco de código não entra', () => {
      const t = '# Ata\n```\n## AAAA-MM-DD · F<fase> · título curto\n```\n## 2026-07-10 · F2 · Uma\n'
      expect(cabecalhos(t).map((c) => c.titulo)).toEqual(['2026-07-10 · F2 · Uma'])
    })

    it('a fase sai do 2º campo, sem o parêntese; fora da forma, sem fase', () => {
      expect(faseDe('2026-12-01 · F69B (bloqueio) · o plano')).toBe('F69B')
      expect(faseDe('2026-12-08 · Entrega avulsa (v1.80.1) · o selo')).toBe('Entrega avulsa')
      expect(faseDe('2026-07-10 · F0+F1 · Fases concluídas')).toBe('F0+F1')
      expect(faseDe('Resumo da iniciativa de dívida técnica (21/07/2026)')).toBeNull()
    })

    it('entrada acrescentada na ata sem regenerar diverge do índice (a sabotagem H, em memória)', () => {
      const ata = ler(ATA)
      const comNova = `${ata}\n## 2099-01-01 · F99 · Uma entrada fictícia\n- Contexto: x\n`
      expect(gerarIndice(comNova)).not.toBe(ler(INDICE))
    })
  })
})
