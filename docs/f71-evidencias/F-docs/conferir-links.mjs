// Confere que o docs/README.md novo NÃO perdeu nenhum link, arquivo ou pasta que o de antes citava (F71, decisão 8).
// Uso: node docs/f71-evidencias/F-docs/conferir-links.mjs   (a partir da raiz do repositório)
// Antes = `git show v1.82.0:docs/README.md` (o README da main antes da F71); depois = o arquivo no disco. Sai com código 1 se algo foi perdido.
import { execSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const antes = execSync('git show v1.82.0:docs/README.md', { encoding: 'utf8', maxBuffer: 1 << 26 })
const depois = readFileSync('docs/README.md', 'utf8')

const EXT = /\.(md|json|txt|sql|mjs|mts|ts|tsx|ps1|html|png|pdf|docx|yml)$/

function limpa(t) {
  return t
    .trim()
    .replace(/^[("'`[]+|[)"'`\],.;:]+$/g, '')
    .replace(/^(\.\.\/|\.\/)+/, '')
}

function extrai(texto) {
  const links = new Set()
  const nomes = new Set()
  for (const m of texto.matchAll(/\]\(([^)\s]+)\)/g)) links.add(limpa(m[1]))
  for (const m of texto.matchAll(/`([^`]+)`/g)) {
    for (const bruto of m[1].split(/[\s,]+/)) {
      const t = limpa(bruto)
      if (t && (EXT.test(t) || t.endsWith('/')) && !/[<>*{}]/.test(t)) nomes.add(t)
    }
  }
  // nomes soltos (fora de crase) com os padrões do índice
  for (const m of texto.matchAll(/(?<![\w/.-])([\w.-]+(?:\/[\w.-]+)*\.md)\b/g)) nomes.add(limpa(m[1]))
  for (const m of texto.matchAll(/(?<![\w/.-])([\w.-]+-evidencias\/|[\w.-]+-handoff\/|perf\/)/g)) nomes.add(limpa(m[1]))
  return { links, nomes }
}

const a = extrai(antes)
const d = extrai(depois)
const perdidos = []
for (const k of ['links', 'nomes']) for (const x of a[k]) if (!d[k].has(x)) perdidos.push(`${k}: ${x}`)

// os alvos de link relativos do depois têm de existir em disco
const quebrados = []
for (const m of depois.matchAll(/\]\(([^)\s]+)\)/g)) {
  const l = m[1] // bruto: "../CLAUDE.md" resolve a partir de docs/
  if (/^(https?:|#|mailto:)/.test(l)) continue
  const alvo = l.replace(/#.*$/, '')
  if (alvo && !existsSync(resolve('docs', alvo))) quebrados.push(l)
}

console.log(`antes : ${a.links.size} links, ${a.nomes.size} nomes de arquivo/pasta`)
console.log(`depois: ${d.links.size} links, ${d.nomes.size} nomes de arquivo/pasta`)
console.log(`antes ⊆ depois: ${perdidos.length === 0 ? 'sim' : 'NÃO'}`)
for (const p of perdidos) console.log(`  perdido -> ${p}`)
console.log(`${perdidos.length} perdidos`)
console.log(`alvos de link do depois que não existem em disco: ${quebrados.length}`)
for (const q of quebrados) console.log(`  inexistente -> ${q}`)
process.exit(perdidos.length === 0 ? 0 : 1)
