// O md5 ESPERADO (do arquivo) do prosrc e do comentário de cada função das migrations da F69 — para provar, depois do
// apply pelo MCP, que o corpo vivo é byte a byte o do arquivo. Uso: node scripts/f69/md5-esperado.mjs 0218 0219 ... (da raiz do repo)
import fs from 'node:fs'
import crypto from 'node:crypto'
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex')
const nums = process.argv.slice(2)
const arquivos = fs.readdirSync('supabase/migrations').filter((f) => nums.some((n) => f.startsWith(n))).sort()
const saida = {}
for (const a of arquivos) {
  const sql = fs.readFileSync('supabase/migrations/' + a, 'utf8').replace(/\r\n/g, '\n')
  const re = /create (?:or replace )?function public\.([a-z_]+)\(([^)]*)\)[\s\S]*?\bas \$(\w*)\$([\s\S]*?)\$\3\$/g
  let m
  while ((m = re.exec(sql))) {
    const nome = m[1]
    saida[`${a.slice(0, 4)}:${nome}`] = { prosrc_md5: md5(m[4]) }
  }
  const rc = /comment on function public\.([a-z_]+)\(([^)]*)\) is\s*\n?\s*'((?:[^']|'')*)';/g
  while ((m = rc.exec(sql))) {
    const k = `${a.slice(0, 4)}:${m[1]}`
    saida[k] = { ...(saida[k] ?? {}), comentario_md5: md5(m[3].replace(/''/g, "'")) }
  }
}
console.log(JSON.stringify(saida, null, 1))
