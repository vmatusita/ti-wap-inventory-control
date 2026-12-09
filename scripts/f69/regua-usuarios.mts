// =============================================================================
// regua-usuarios.mts — A RÉGUA DA LISTA DE USUÁRIOS pelo caminho NOVO (F69 · Frente G · "nada mudou para a WAP")
// =============================================================================
// A F69 tirou a enumeração do Auth da tela Administração › Usuários: e-mail, último acesso e bloqueio de login passaram a
// vir de `contas_da_empresa` (0219), com a SESSÃO de quem pede. A prova de que a tela mostra o MESMO é esta régua: o md5
// do conjunto ordenado por id das tuplas (id | cargo | situação | banido | último acesso em ms | md5 do e-mail) — e da
// régua "com vínculos" — montado pelo caminho NOVO (as leituras do `listarUsuarios` novo + a montagem pura
// `montarListaUsuarios`), comparado com o md5 do "antes" (docs/f69-evidencias/instrumentos.sql (4), o caminho velho).
//
// SÓ LEITURA: loga com a conta do alvo (no ensaio, uma persona FICTÍCIA de admin; em produção, a conta do smoke, que é
// ADMIN — o mesmo login que o conferidor e o smoke fazem) e lê a própria empresa. Sai SÓ o tamanho e os dois md5 —
// nenhum id, e-mail ou nome. A credencial vai do arquivo para o process.env por --env-file; ninguém abre o .env.local.
//
// USO
//   NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/f69/regua-usuarios.mts --alvo=ensaio|producao
// =============================================================================
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/lib/types/database'
import { chamarRpc } from '../../src/lib/supabase/rpc'
import { montarListaUsuarios } from '../../src/lib/queries/montar-lista-usuarios'
import { EMPRESA_LEGADA_ID } from '../../src/lib/auth/empresa-legada'

const RAIZ = process.cwd()
const opcao = (nome: string) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
function recusar(motivo: string): never {
  console.error(`[regua-usuarios] RECUSADO: ${motivo}`)
  process.exit(2)
}
const refDe = (url: string) => {
  try {
    return new URL(url).hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

const alvo = opcao('alvo')
if (alvo !== 'ensaio' && alvo !== 'producao') recusar('informe --alvo=ensaio ou --alvo=producao.')
const refEnsaio = process.env.SEED_PROJECT_REF ?? ''
if (!refEnsaio) recusar('SEED_PROJECT_REF ausente (rode com --env-file=.env.local).')
const envGuard = readFileSync(join(RAIZ, 'scripts', 'env-guard.ts'), 'utf8')
const refsProducao = [...(/REFS_DE_PRODUCAO_CONHECIDOS\s*=\s*\[([^\]]*)\]/.exec(envGuard)?.[1] ?? '').matchAll(/'([a-z0-9]+)'/g)].map((m) => m[1])
if (refsProducao.length === 0) recusar('não li REFS_DE_PRODUCAO_CONHECIDOS de scripts/env-guard.ts.')

let url = ''
let anon = ''
let email = ''
let senha = ''
if (alvo === 'ensaio') {
  url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  email = opcao('persona') || 'seed.admin@wap.ind.br'
  if (!/^seed\.[a-z]+@wap\.ind\.br$/.test(email)) recusar('no ensaio a persona tem de ser FICTÍCIA (seed.<x>@wap.ind.br).')
  senha = /const\s+SENHA_PERFIS_SEED\s*=\s*['"]([^'"]+)['"]/.exec(readFileSync(join(RAIZ, 'scripts', 'seed.ts'), 'utf8'))?.[1] ?? ''
  if (refDe(url) !== refEnsaio) recusar('o ref de NEXT_PUBLIC_SUPABASE_URL não é o SEED_PROJECT_REF.')
  if (refsProducao.includes(refDe(url))) recusar('o ref do "ensaio" é um ref de produção conhecido.')
} else {
  url = process.env.SMOKE_SUPABASE_URL ?? ''
  anon = process.env.SMOKE_SUPABASE_ANON_KEY ?? ''
  email = process.env.SMOKE_EMAIL ?? ''
  senha = process.env.SMOKE_SENHA ?? ''
  if (refDe(url) === refEnsaio) recusar('SMOKE_SUPABASE_URL aponta para o ENSAIO — não é produção.')
  if (!refsProducao.includes(refDe(url))) recusar('o ref de SMOKE_SUPABASE_URL não é um ref de produção conhecido.')
}
if (!url || !anon || !email || !senha) recusar('credencial incompleta para o alvo.')

const db = createClient<Database>(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
{
  const { data, error } = await db.auth.signInWithPassword({ email, password: senha })
  if (error || !data?.session) recusar(`login recusado (${error?.status ?? '?'} ${error?.code ?? ''}).`)
}

// AS LEITURAS DO `listarUsuarios` NOVO, com a sessão (a mesma ordem e os mesmos filtros)
const empresa = EMPRESA_LEGADA_ID
const [membrosRes, vinculosRes, contasRes] = await Promise.all([
  db.from('membros').select('profile_id, papel, ativo, encerrado_em').eq('empresa_id', empresa).is('encerrado_em', null),
  db.from('operador_filiais').select('usuario_id, filial_id').eq('empresa_id', empresa),
  chamarRpc(db, 'contas_da_empresa', { p_empresa: empresa }),
])
if (membrosRes.error || vinculosRes.error || contasRes.error) recusar('leitura falhou (membros, vínculos ou contas_da_empresa).')
const ids = (membrosRes.data ?? []).map((m) => m.profile_id as string)
const perfisRes = await db.from('profiles').select('id, nome, created_at').in('id', ids).is('excluido_em', null)
if (perfisRes.error) recusar('leitura de perfis falhou.')

const lista = montarListaUsuarios({
  membros: (membrosRes.data ?? []) as never,
  perfis: (perfisRes.data ?? []) as never,
  vinculos: (vinculosRes.data ?? []) as never,
  contas: (contasRes.data ?? []) as never,
})
if (lista.avisoAuth) recusar('a montagem marcou aviso de contas — a régua exige a leitura completa.')

const md5 = (s: string) => createHash('md5').update(s).digest('hex')
/** O último acesso em ms desde a época, TRUNCADO (o floor(extract(epoch)*1000) do instrumento SQL). */
function ms(iso: string | null): string {
  if (!iso) return ''
  const m = /^(.*T\d\d:\d\d:\d\d)(?:\.(\d+))?(.*)$/.exec(iso)
  if (!m) return String(Date.parse(iso))
  const base = Date.parse(`${m[1]}${m[3] || 'Z'}`)
  const frac = (m[2] ?? '').padEnd(3, '0').slice(0, 3)
  return String(base + Number(frac))
}
const linhas = lista.usuarios
  .map((u) => {
    const b = [u.id, u.papel, u.ativo ? 'true' : 'false', u.banido ? 'true' : 'false', ms(u.ultimoAcesso), u.email ? md5(u.email) : ''].join('|')
    return { id: u.id, base: b, comVinculos: `${b}|${u.vinculos.join(',')}` }
  })
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

console.log(
  JSON.stringify({
    alvo,
    ref: refDe(url),
    caminho: 'novo (membros/operador_filiais/profiles pela sessão + contas_da_empresa + montarListaUsuarios)',
    n: linhas.length,
    regua: md5(linhas.map((l) => l.base).join('\n')),
    regua_com_vinculos: md5(linhas.map((l) => l.comVinculos).join('\n')),
    medido_em: new Date().toISOString(),
  }),
)
