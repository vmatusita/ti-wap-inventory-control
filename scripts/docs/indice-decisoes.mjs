#!/usr/bin/env node
// O ÍNDICE DE `docs/DECISOES.md` (F71 · PLAN-F71 decisão 9, 09/12/2026).
//
// A ata passou de 15 mil linhas e 580 entradas sem índice: achar "o que se decidiu sobre X na F67" era `grep`. O índice é
// GERADO daqui para `docs/DECISOES-INDICE.md` — uma linha por cabeçalho `## ` da ata (fora de bloco de código), agrupada
// pelo campo de fase do cabeçalho (`## AAAA-MM-DD · <fase> · <título>`), com o link para a âncora e a linha.
//
// POR QUE FORA DA ATA, e não no topo dela: a ata é append-only (entradas não se apagam, e o diff de uma fase nela tem de
// ser só acréscimo), e o código e os documentos citam a ata POR LINHA (`DECISOES.md:8569`) — um índice no topo empurraria
// toda linha a cada entrada nova e mataria as citações.
//
// A trava é `scripts/docs/indice-decisoes.test.ts`: regenera em memória e compara com o arquivo. Entrada nova na ata sem
// regenerar o índice reprova.
//
//   node scripts/docs/indice-decisoes.mjs            # regrava docs/DECISOES-INDICE.md
//   node scripts/docs/indice-decisoes.mjs --conferir # sai 1 se o arquivo divergir do gerado

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ATA = 'docs/DECISOES.md'
export const INDICE = 'docs/DECISOES-INDICE.md'

/**
 * A âncora que o GitHub dá a um título: minúsculas; sai tudo que não é letra, marca, número, conector, espaço ou hífen
 * (o `·`, a crase, o travessão, as aspas, os parênteses, a pontuação); cada espaço vira hífen. Repetida, ganha `-1`, `-2`…
 * (o `github-slugger`, aproximado pelas classes Unicode — sem dependência nova).
 */
export function ancora(titulo, vistas) {
  const base = titulo
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-')
  let a = base
  let n = 0
  while (vistas.has(a)) a = `${base}-${++n}`
  vistas.add(a)
  return a
}

/** Os cabeçalhos `## ` da ata, fora de bloco de código, com a linha (1-based) e a âncora. */
export function cabecalhos(texto) {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n')
  const vistas = new Set()
  const achados = []
  let cerca = false
  linhas.forEach((linha, i) => {
    if (/^\s*```/.test(linha)) {
      cerca = !cerca
      return
    }
    // a âncora conta todo título (de qualquer nível) fora de cerca, como o GitHub conta
    const t = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(linha)
    if (cerca || !t) return
    const a = ancora(t[2], vistas)
    if (t[1] === '##') achados.push({ linha: i + 1, titulo: t[2], ancora: a })
  })
  return achados
}

const FORMA = /^(\d{4}-\d{2}-\d{2})\s+·\s+(.+?)\s+·\s+(.+)$/

/** A fase do cabeçalho, sem o parêntese (`F69 (v1.78.0)` → `F69`); fora da forma, `null`. */
export function faseDe(titulo) {
  const m = FORMA.exec(titulo)
  if (!m) return null
  return m[2].replace(/\s*\(.*\)\s*$/, '').trim()
}

export function gerarIndice(texto) {
  const lista = cabecalhos(texto)
  const grupos = new Map()
  const SEM_FASE = 'Sem fase (cabeçalho fora da forma `AAAA-MM-DD · fase · título`)'
  for (const c of lista) {
    const fase = faseDe(c.titulo) ?? SEM_FASE
    if (!grupos.has(fase)) grupos.set(fase, [])
    grupos.get(fase).push(c)
  }
  const saida = [
    '# Índice de `DECISOES.md`',
    '',
    '> **Gerado** por `node scripts/docs/indice-decisoes.mjs` — não edite à mão. A trava `scripts/docs/indice-decisoes.test.ts`',
    '> regenera em memória e compara: entrada nova na ata sem regenerar este arquivo reprova. A ata continua append-only; o',
    '> índice mora fora dela para o diff da ata ser só acréscimo e para as citações por linha (`DECISOES.md:NNNN`) valerem.',
    '',
    `${lista.length} entradas em ${grupos.size} grupos, na ordem em que cada fase aparece na ata. Cada linha: a data, o título`,
    '(link para a entrada) e a linha da ata.',
    '',
  ]
  for (const [fase, itens] of grupos) {
    saida.push(`## ${fase}`, '')
    for (const c of itens) {
      const m = FORMA.exec(c.titulo)
      const rotulo = m ? `${m[1]} · ${m[2]} · ${m[3]}` : c.titulo
      saida.push(`- [${rotulo.replace(/[[\]]/g, '\\$&')}](DECISOES.md#${c.ancora}) · linha ${c.linha}`)
    }
    saida.push('')
  }
  return saida.join('\n')
}

const ehPrincipal = import.meta.url === pathToFileURL(process.argv[1] ?? '').href
if (ehPrincipal) {
  const raiz = process.cwd()
  const gerado = gerarIndice(readFileSync(join(raiz, ATA), 'utf8'))
  if (process.argv.includes('--conferir')) {
    let atual = ''
    try {
      atual = readFileSync(join(raiz, INDICE), 'utf8').replace(/\r\n/g, '\n')
    } catch {
      atual = ''
    }
    if (atual !== gerado) {
      console.error(`${INDICE} diverge do gerado da ata — rode: node scripts/docs/indice-decisoes.mjs`)
      process.exit(1)
    }
    console.log(`${INDICE} confere com a ata.`)
  } else {
    writeFileSync(join(raiz, INDICE), gerado)
    console.log(`${INDICE} regravado: ${cabecalhos(readFileSync(join(raiz, ATA), 'utf8')).length} entradas.`)
  }
}
