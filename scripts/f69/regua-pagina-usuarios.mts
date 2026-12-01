#!/usr/bin/env -S npx tsx
// F69 — A RÉGUA DA LISTA DE USUÁRIOS PELA PÁGINA REAL (Administração › Usuários), em PRODUÇÃO, SÓ LEITURA.
//
// Por que existe: a revisão adversarial da F69 apontou que a régua "caminho velho × caminho novo" nunca tinha medido o
// caminho velho DE VERDADE — o "antes" era um instrumento SQL (instrumentos.sql (4)) que imita o `listarUsuarios` de
// 1.77.0, e o script do caminho velho (`listUsers`) não roda na mesa (no ensaio o `listUsers` dá 500 por uma conta de
// fixture com tokens NULL; a mesa não tem a chave administrativa de produção). Esta régua mede O QUE A TELA RECEBE: ela
// abre a página `/admin/usuarios` do app NO AR com a sessão da conta do smoke (ADMIN), lê do payload do React Server
// Components a lista de usuários que o servidor entregou à tabela e calcula a MESMA tupla das outras réguas:
// (id, cargo, situação, banido, último acesso em ms, md5 do e-mail), ordenada por id — e a "com vínculos".
//
//   · ANTES do deploy, o app no ar é o 1.77.0: a página roda o `listarUsuarios` VELHO (com `listUsers`). Medida junto
//     com o instrumento SQL (4), prova que o SQL é o caminho velho — no ambiente real, pelo código real.
//   · DEPOIS do deploy, a mesma página roda o caminho NOVO (`contas_da_empresa`): a mesma régua, a mesma tupla.
//
// Nada é escrito: um login (o mesmo do smoke de produção, que atualiza o último acesso DA CONTA DO SMOKE — por isso o
// SQL (4) se mede logo DEPOIS desta régua, no mesmo minuto) e GETs. Sai SÓ o tamanho, os md5 e a versão que serviu.
// Nenhum id, e-mail ou nome sai do processo.
//
// USO (a credencial vai do arquivo direto para o process.env; ninguém abre o .env.local):
//   npx tsx --env-file=.env.local scripts/f69/regua-pagina-usuarios.mts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const recusar = (m: string): never => {
  console.error(`[regua-pagina] RECUSADO: ${m}`)
  process.exit(2)
}
const refDe = (u: string) => {
  try {
    return new URL(u).hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

const url = process.env.SMOKE_SUPABASE_URL ?? ''
const anon = process.env.SMOKE_SUPABASE_ANON_KEY ?? ''
const email = process.env.SMOKE_EMAIL ?? ''
const senha = process.env.SMOKE_SENHA ?? ''
const app = (process.env.SMOKE_URL_APP || 'https://ti-wap-inventory-control.vercel.app').replace(/\/+$/, '')
const refEnsaio = process.env.SEED_PROJECT_REF ?? ''
const envGuard = readFileSync('scripts/env-guard.ts', 'utf8')
const refsProducao = [...(/REFS_DE_PRODUCAO_CONHECIDOS\s*=\s*\[([^\]]*)\]/.exec(envGuard)?.[1] ?? '').matchAll(/'([a-z0-9]+)'/g)].map(
  (m) => m[1],
)
if (!url || !anon || !email || !senha) recusar('faltam SMOKE_SUPABASE_URL / SMOKE_SUPABASE_ANON_KEY / SMOKE_EMAIL / SMOKE_SENHA (rode com --env-file=.env.local).')
if (refsProducao.length === 0) recusar('não li REFS_DE_PRODUCAO_CONHECIDOS.')
if (refDe(url) === refEnsaio) recusar('SMOKE_SUPABASE_URL aponta para o ENSAIO — esta régua é de produção.')
if (!refsProducao.includes(refDe(url))) recusar('o ref de SMOKE_SUPABASE_URL não é um ref de produção conhecido.')

// a versão que está servindo (1.77.0 = o caminho velho; 1.78.0 = o novo)
let versao = '?'
try {
  const r = await fetch(`${app}/api/saude`, { signal: AbortSignal.timeout(30_000) })
  versao = String(((await r.json()) as { versao?: string }).versao ?? '?')
} catch {
  versao = '(sem /api/saude)'
}

const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
const { data: login, error: erroLogin } = await db.auth.signInWithPassword({ email, password: senha })
if (erroLogin || !login?.session) recusar(`login recusado (${erroLogin?.status ?? '?'} ${erroLogin?.code ?? ''}).`)
// o @supabase/ssr guarda a sessão no cookie `sb-<ref>-auth-token` como `base64-` + base64url do JSON (o mesmo do smoke)
const cookie = `sb-${refDe(url)}-auth-token=base64-${Buffer.from(JSON.stringify(login!.session), 'utf8').toString('base64url')}`

const resposta = await fetch(`${app}/admin/usuarios`, {
  redirect: 'manual',
  headers: { cookie, 'user-agent': 'regua-f69-estoque-ti-wap' },
  signal: AbortSignal.timeout(60_000),
})
if (resposta.status !== 200) recusar(`/admin/usuarios devolveu HTTP ${resposta.status}.`)
const html = await resposta.text()

// o payload do React Server Components: os pedaços `self.__next_f.push([1,"…"])`, concatenados
const flight = [...html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)]
  .map((m) => JSON.parse(m[1]) as unknown[])
  .filter((a) => a[0] === 1 && typeof a[1] === 'string')
  .map((a) => a[1] as string)
  .join('')
if (!flight) recusar('a página não trouxe o payload do React Server Components.')

function arrayEm(txt: string, inicio: number): string {
  let prof = 0
  let emTexto = false
  let escape = false
  for (let i = inicio; i < txt.length; i++) {
    const c = txt[i]
    if (emTexto) {
      if (escape) escape = false
      else if (c === '\\') escape = true
      else if (c === '"') emTexto = false
      continue
    }
    if (c === '"') emTexto = true
    else if (c === '[' || c === '{') prof++
    else if (c === ']' || c === '}') {
      prof--
      if (prof === 0) return txt.slice(inicio, i + 1)
    }
  }
  return recusar('a lista de usuários do payload não fecha.')
}
const CHAVE = '"usuarios":['
const ocorrencias: string[] = []
for (let i = flight.indexOf(CHAVE); i >= 0; i = flight.indexOf(CHAVE, i + 1)) ocorrencias.push(arrayEm(flight, i + CHAVE.length - 1))
if (ocorrencias.length === 0) recusar('a página não entregou a lista de usuários à tabela (aviso do Auth? sessão sem cargo?).')
if (new Set(ocorrencias).size !== 1) recusar(`a página entregou ${new Set(ocorrencias).size} listas de usuários diferentes.`)
if (html.includes('Não foi possível consultar o Supabase Auth')) recusar('a página mostra o aviso do Auth — a lista não está completa.')

type Linha = { id: string; papel: string; ativo: boolean; banido: boolean | null; ultimoAcesso: string | null; email: string | null; vinculos: number[] }
const usuarios = JSON.parse(ocorrencias[0]) as Linha[]
for (const u of usuarios) {
  if (typeof u.id !== 'string' || typeof u.papel !== 'string' || typeof u.ativo !== 'boolean' || !Array.isArray(u.vinculos))
    recusar('a forma de um usuário do payload não é a esperada (id, papel, ativo, vínculos).')
}

const md5 = (s: string) => createHash('md5').update(s).digest('hex')
/** O último acesso em ms desde a época, TRUNCADO (o floor(extract(epoch)*1000) do instrumento SQL). O RSC serializa Date como "$D…". */
function ms(valor: string | null): string {
  if (!valor) return ''
  const iso = valor.startsWith('$D') ? valor.slice(2) : valor
  const m = /^(.*T\d\d:\d\d:\d\d)(?:\.(\d+))?(.*)$/.exec(iso)
  if (!m) return String(Date.parse(iso))
  const base = Date.parse(`${m[1]}${m[3] || 'Z'}`)
  const frac = (m[2] ?? '').padEnd(3, '0').slice(0, 3)
  return String(base + Number(frac))
}
const linhas = usuarios
  .map((u) => {
    const b = [u.id, u.papel, u.ativo ? 'true' : 'false', u.banido ? 'true' : 'false', ms(u.ultimoAcesso), u.email ? md5(u.email) : ''].join('|')
    // as filiais em ordem numérica (o `order by filial_id` do SQL): o caminho velho as entrega na ordem da consulta
    return { id: u.id, base: b, comVinculos: `${b}|${[...u.vinculos].sort((x, y) => x - y).join(',')}` }
  })
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

// --parcial: os md5 CUMULATIVOS por campo (k = 1..6: id; +cargo; +situação; +banido; +último acesso; +e-mail) — o
// diagnóstico de QUAL campo diverge de uma outra régua, sem sair valor nenhum
const parciais = process.argv.includes('--parcial')
  ? Object.fromEntries(
      [1, 2, 3, 4, 5, 6].map((k) => [
        `k${k}`,
        md5(linhas.map((l) => l.base.split('|').slice(0, k).join('|')).join('\n')),
      ]),
    )
  : undefined

console.log(
  JSON.stringify({
    ...(parciais ? { parciais } : {}),
    alvo: 'producao',
    ref: refDe(url),
    pagina: '/admin/usuarios',
    versao_no_ar: versao,
    caminho: versao.startsWith('1.77') ? 'VELHO (listarUsuarios de 1.77.0, com listUsers)' : 'o do app no ar',
    n: linhas.length,
    regua: md5(linhas.map((l) => l.base).join('\n')),
    regua_com_vinculos: md5(linhas.map((l) => l.comVinculos).join('\n')),
    medido_em: new Date().toISOString(),
  }),
)
