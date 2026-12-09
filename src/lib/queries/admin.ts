import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { registrarFalha } from '@/lib/observabilidade'
import type { TipoMovimentacao } from '@/lib/dominio'
import type { PapelUsuario } from '@/lib/auth/papeis'
import { chamarRpc } from '@/lib/supabase/rpc'
import { linhaOuFalha, linhasOuFalha } from '@/lib/supabase/linhas'
import { ErroDeBuscaDeConta, respostaDeConta, type RespostaConta } from '@/lib/auth/convite'
import { montarListaUsuarios } from '@/lib/queries/montar-lista-usuarios'
import type { Releitura } from '@/lib/auth/login-desejado'
import {
  FORMA_CONTA_POR_EMAIL,
  FORMA_LOGIN_BLOQUEADO_DESEJADO,
  LEITURA_CONTAS_DA_EMPRESA,
  LEITURA_DOMINIOS_DA_EMPRESA,
  LEITURA_MOTIVOS_ADMIN,
  LEITURA_SENHAS_ACESSO,
} from '@/lib/queries/formas/admin'

// Leituras das telas de administração (só ADMIN — o gate está em admin/layout.tsx e, para cada escrita, na guarda
// `exigirAdmin()` da action).
//
// ⚠ O SEGUNDO MÓDULO DO SISTEMA QUE LÊ PESSOAS POR FORA DA RLS (F49, 07/09/2026; escopado na F69, 01/12/2026)
// ---------------------------------------------------------------------------------------------------------
// O primeiro é a porta do visualizador. Este lê PESSOAS: cargo, situação, e-mail, último acesso. Desde a F69:
//   · TODA função exportada recebe `empresaId` OBRIGATÓRIO, sem default — a empresa vem do chamador
//     (a ESCOLHIDA da sessão desde a F70: `aut.empresaId` nas actions, `empresaDaSessao()` nas páginas); nada aqui sabe da legada;
//   · NADA enumera o projeto Auth: e-mail, último acesso e bloqueio de login vêm das funções do banco por empresa
//     (`contas_da_empresa`, `conta_por_email` — migration 0219), chamadas com a SESSÃO de quem pede, que recusam (42501)
//     quem não é administrador da empresa. Até a F69, a enumeração do Auth administrativo percorria até 10 mil contas de TODAS as
//     empresas para achar um e-mail;
//   · as leituras pelo client de SESSÃO filtram a empresa EXPLICITAMENTE (`.eq('empresa_id', empresaId)`) mesmo onde a
//     RLS já corta — a fronteira não depende de policy;
//   · o client ADMINISTRATIVO fica só onde a decisão não pode depender de policy: o conjunto real de administradores da
//     empresa (a trava "não fique sem administrador") e o estado do alvo (o "antes" das travas de autoproteção).
// A fronteira é ALLOW-LIST: `src/lib/queries/fronteira-admin.test.ts` reprova `.from` fora da lista de cada client,
// RPC fora da lista, função exportada sem `empresaId`, e a enumeração do Auth em qualquer lugar de `src/`. O censo de
// quem usa o client administrativo, com o motivo e a guarda, é `src/lib/supabase/superficie-admin.test.ts`.

export type { UsuarioAdmin, ListaUsuarios } from '@/lib/queries/montar-lista-usuarios'
import type { ListaUsuarios } from '@/lib/queries/montar-lista-usuarios'

// Os membros DA EMPRESA (ativos e desativados; conta não arquivada), com o cargo, os vínculos e a conta. F70C: o vínculo
// ENCERRADO ("Tirar da empresa") NÃO entra — a linha de `membros` fica (o nome segue no "Quem fez"), mas some da lista; o
// filtro é no banco (`.is('encerrado_em', null)`) e a montagem corta de novo (`montarListaUsuarios`).
//
// A lista segue sem paginação, de propósito: a tela é de gestão de uma equipe de dezenas de pessoas e o admin quer ver
// todo mundo de uma vez. Se um dia passar do teto de linhas do PostgREST (1000), aqui é o lugar de paginar.
export async function listarUsuarios(empresaId: string): Promise<ListaUsuarios> {
  const client = await createClient()
  const [membrosRes, vinculosRes, contasRes] = await Promise.all([
    client.from('membros').select('profile_id, papel, ativo, encerrado_em').eq('empresa_id', empresaId).is('encerrado_em', null),
    client.from('operador_filiais').select('usuario_id, filial_id').eq('empresa_id', empresaId),
    chamarRpc(client, 'contas_da_empresa', { p_empresa: empresaId }),
  ])
  // Estes erros NÃO podem degradar em silêncio: sem cargos a tela mostraria cargo nenhum; sem vínculos, um operador
  // apareceria como se não escrevesse em filial nenhuma e o admin "corrigiria" gravando por cima.
  if (membrosRes.error) throw new Error(`Falha ao listar os cargos: ${membrosRes.error.message}`)
  if (vinculosRes.error) throw new Error(`Falha ao listar as filiais de escrita: ${vinculosRes.error.message}`)

  const ids = (membrosRes.data ?? []).map((m) => m.profile_id)
  // F22: contas APAGADAS somem da tela (o perfil continua na tabela — é dele a autoria de toda movimentação antiga).
  const perfisRes = ids.length
    ? await client.from('profiles').select('id, nome, created_at').in('id', ids).is('excluido_em', null)
    : { data: [], error: null }
  if (perfisRes.error) throw new Error(`Falha ao listar usuários: ${perfisRes.error.message}`)

  let contas: {
    id: string
    email: string | null
    ultimo_acesso: string | null
    banido: boolean
    ativo_em_outra_empresa: boolean
  }[] | null = null
  if (contasRes.error) {
    registrarFalha({ escopo: 'admin.usuarios-contas', erro: contasRes.error })
  } else {
    const r = linhasOuFalha(contasRes.data, LEITURA_CONTAS_DA_EMPRESA.forma, LEITURA_CONTAS_DA_EMPRESA.rotulo)
    if (r.ok) contas = r.linhas
  }
  return montarListaUsuarios({
    membros: membrosRes.data ?? [],
    perfis: perfisRes.data ?? [],
    vinculos: vinculosRes.data ?? [],
    contas,
  })
}

// F70C (0244) — os domínios de e-mail aceitos pela EMPRESA (`dominios_da_empresa`), na ordem do banco (a ordem em que a
// plataforma os acrescentou — o texto da tela sai dela). Com a SESSÃO de quem pede: o administrador da empresa ou a
// plataforma; o resto recebe 42501. É a lista que o convite, o "Gerar novo link de acesso" e a troca de e-mail usam
// (a action a lê para `aut.empresaId`; o formulário a recebe por prop do Server Component) — nunca a do formulário.
// FALHA FECHADA (throw): sem a lista, a action recusa e a página mostra o erro, em vez de supor "lista vazia" ou a da WAP.
export async function dominiosDaEmpresa(empresaId: string): Promise<string[]> {
  const client = await createClient()
  const { data, error } = await chamarRpc(client, 'dominios_da_empresa', { p_empresa: empresaId })
  if (error) throw new Error(`Falha ao ler os domínios da empresa: ${error.message}`)
  const r = linhasOuFalha(data, LEITURA_DOMINIOS_DA_EMPRESA.forma, LEITURA_DOMINIOS_DA_EMPRESA.rotulo)
  if (!r.ok) throw new Error('Falha ao conferir a resposta dos domínios da empresa.')
  return r.linhas.map((l) => l.dominio)
}

// F70C (0246) — a RELEITURA do login desejado de um membro DESTA empresa (qualquer situação, o encerrado incluído), que a
// reconciliação com o Auth faz depois de cada escrita (`reconciliarLogin`, `src/lib/auth/login-desejado.ts`). Com a SESSÃO
// de quem agiu (o banco confere o administrador da empresa e o alvo daqui). Lê o COMMITADO: depois de todo commit anterior
// a esta chamada. Nunca lança: a falha volta `{ ok: false }` e a reconciliação para sem escrever no escuro.
export async function loginBloqueadoDesejadoNoBanco(empresaId: string, alvo: string): Promise<Releitura> {
  try {
    const client = await createClient()
    const { data, error } = await chamarRpc(client, 'login_bloqueado_desejado', { p_empresa: empresaId, p_alvo: alvo })
    if (error) return { ok: false }
    const r = FORMA_LOGIN_BLOQUEADO_DESEJADO.safeParse(data)
    return r.success ? { ok: true, desejado: r.data } : { ok: false }
  } catch {
    return { ok: false }
  }
}

// Ids das contas com o cargo ADMINISTRADOR ativas NA EMPRESA — insumo das travas de autoproteção (validators/admin.ts).
// Lido pelo SERVICE ROLE de propósito: a contagem que decide "isto deixaria a empresa sem administrador?" não pode
// depender de policy nenhuma. E FALHA FECHADA (throw): se a leitura não vier, a action recusa a gravação.
// É o conjunto de `existe_outro_admin_ativo(p_excluindo, p_escopo)` (0227) com a MESMA empresa: SÓ o cargo 'admin'. A conta da
// plataforma não é membro (F69B) e não conta; as três camadas (esta, a trava pura e o banco) contam o mesmo {admin}.
export async function idsDeAdminsAtivos(empresaId: string): Promise<string[]> {
  const admin = createAdminClient()
  const { data: membros, error } = await admin
    .from('membros')
    .select('profile_id')
    .eq('empresa_id', empresaId)
    .eq('papel', 'admin')
    .eq('ativo', true)
  if (error) throw new Error(`Falha ao conferir os administradores ativos: ${error.message}`)
  const ids = (membros ?? []).map((m) => m.profile_id)
  if (ids.length === 0) return []
  const { data: vivos, error: erroVivos } = await admin
    .from('profiles')
    .select('id')
    .in('id', ids)
    .is('excluido_em', null)
  if (erroVivos) throw new Error(`Falha ao conferir os administradores ativos: ${erroVivos.message}`)
  return (vivos ?? []).map((p) => p.id)
}

// "De quem é este e-mail?" — pela função do banco por empresa (`conta_por_email`, 0219), SEM enumerar o Auth. Devolve
// o que o convite e o link de acesso precisam DECIDIR (`src/lib/auth/convite.ts`): se a conta existe; o cargo e a
// situação DESTA empresa; de outra empresa só o booleano; se é a plataforma; se o domínio é aceito AQUI.
//
// FALHA FECHADA (throw): se o banco não responder, o chamador recusa em vez de supor que o e-mail é de um desconhecido
// — supor seria exatamente o caso perigoso (o link de recuperação define a senha da conta inteira).
export async function contaPorEmail(empresaId: string, email: string): Promise<RespostaConta> {
  const client = await createClient()
  const { data, error } = await chamarRpc(client, 'conta_por_email', { p_empresa: empresaId, p_email: email })
  if (error) {
    // P0001 (duas contas com o mesmo e-mail) e 22023 (e-mail inválido) trazem a frase pt-BR do banco: o admin precisa
    // dela, "tente de novo" não resolve nenhum dos dois.
    if ((error.code === 'P0001' || error.code === '22023') && error.message) throw new ErroDeBuscaDeConta(error.message)
    throw new Error(`Falha ao consultar a conta: ${error.message}`)
  }
  const r = linhaOuFalha(Array.isArray(data) ? data[0] : null, FORMA_CONTA_POR_EMAIL, 'admin.conta-por-email')
  if (!r.ok || !r.linha) throw new Error('Falha ao conferir a resposta da busca por e-mail.')
  // o mapeamento snake → camel é PURO e estrito (convite.ts): campo fora do tipo → null → falha fechada
  const resposta = respostaDeConta(r.linha)
  if (!resposta) throw new Error('A resposta da busca por e-mail veio fora da forma esperada.')
  return resposta
}

// E-mail de login de um MEMBRO da empresa, ou null se a leitura falhou ou a conta não é desta empresa. Usado pela
// confirmação digitada do "apagar" (validarExclusaoDeUsuario), pela troca de e-mail e pela trilha — que precisam
// distinguir "não sei" de "é este". Pela função do banco (`contas_da_empresa`), sem o Auth administrativo.
export async function emailDoUsuario(empresaId: string, id: string): Promise<string | null> {
  const client = await createClient()
  const { data, error } = await chamarRpc(client, 'contas_da_empresa', { p_empresa: empresaId })
  if (error) return null
  const r = linhasOuFalha(data, LEITURA_CONTAS_DA_EMPRESA.forma, LEITURA_CONTAS_DA_EMPRESA.rotulo)
  if (!r.ok) return null
  return r.linhas.find((c) => c.id === id)?.email ?? null
}

// Cargo, situação e vínculos de UM usuário NESTA empresa — o estado "antes" que as travas de autoproteção comparam com
// o pedido. Service role pela mesma razão de `idsDeAdminsAtivos`.
export type EstadoUsuario = {
  id: string
  papel: PapelUsuario
  ativo: boolean
  vinculos: number[]
  nome: string | null
}

export async function getEstadoUsuario(empresaId: string, id: string): Promise<EstadoUsuario | null> {
  const admin = createAdminClient()
  const [
    { data: perfil, error: erroPerfil },
    { data: membro, error: erroMembro },
    { data: vinculos, error: erroVinculos },
  ] = await Promise.all([
    // F22: `excluido_em is null` — uma conta apagada não é alvo de nada.
    admin.from('profiles').select('id, nome').eq('id', id).is('excluido_em', null).maybeSingle(),
    admin.from('membros').select('papel, ativo').eq('profile_id', id).eq('empresa_id', empresaId).maybeSingle(),
    admin.from('operador_filiais').select('filial_id').eq('usuario_id', id).eq('empresa_id', empresaId),
  ])
  if (erroPerfil) throw new Error(`Falha ao ler o usuário: ${erroPerfil.message}`)
  if (erroMembro) throw new Error(`Falha ao ler o cargo do usuário: ${erroMembro.message}`)
  if (erroVinculos) throw new Error(`Falha ao ler as filiais do usuário: ${erroVinculos.message}`)
  if (!perfil || !membro) return null
  return {
    id: perfil.id,
    papel: membro.papel,
    ativo: membro.ativo,
    nome: perfil.nome,
    vinculos: (vinculos ?? []).map((v) => v.filial_id).sort((a, b) => a - b),
  }
}

// Filiais DA EMPRESA para a tela de usuários: TODAS (não só as ativas), porque um vínculo antigo pode apontar para
// filial desativada e a coluna "Filiais de escrita" precisa do nome. O formulário oferece apenas `ativo = true`.
export type FilialParaVinculo = { id: number; nome: string; ativo: boolean }

export async function listarFiliaisParaVinculo(empresaId: string): Promise<FilialParaVinculo[]> {
  const client = await createClient()
  const { data, error } = await client
    .from('filiais')
    .select('id, nome, ativo')
    .eq('empresa_id', empresaId)
    .order('nome', { ascending: true })
  if (error) throw new Error(`Falha ao listar filiais: ${error.message}`)
  return data ?? []
}

/** Um apelido de unidade (F56 · Frente E, migration 0139: `unidades_apelidos`). */
export type ApelidoDeFilial = { id: number; apelido: string }

export type FilialAdmin = {
  id: number
  slug: string
  nome: string
  ativo: boolean
  /** F25 — cidade que assina o termo. '' = ainda não cadastrada. */
  cidade: string
  totalAtivos: number
  /** F56 — os apelidos dela na coluna Site do import (Administração › Filiais). */
  apelidos: ApelidoDeFilial[]
}

export async function listarFiliaisAdmin(empresaId: string): Promise<FilialAdmin[]> {
  const client = await createClient()
  const [{ data: filiais }, { data: apelidos }] = await Promise.all([
    client.from('filiais').select('id, slug, nome, ativo, cidade').eq('empresa_id', empresaId).order('nome'),
    client.from('unidades_apelidos').select('id, filial_id, apelido').eq('empresa_id', empresaId).order('apelido'),
  ])
  // F70 (PLAN-F70 §2.4): a view do estoque não tem `empresa_id` (a 7c proíbe), e o slug de filial é único só DENTRO da
  // empresa (0170) — dois slugs iguais em empresas diferentes somariam. A 0233 deu `filial_id` à view: a leitura se
  // restringe aos IDS de todas as filiais DESTA empresa (ativas e desativadas), e o total sai por id.
  const ids = (filiais ?? []).map((f) => f.id)
  const { data: estoque } = ids.length
    ? await client.from('v_estoque_atual').select('filial_id, total').in('filial_id', ids)
    : { data: [] as { filial_id: number | null; total: number | null }[] }

  const totalPorFilial = new Map<number, number>()
  for (const e of estoque ?? []) {
    if (e.filial_id !== null) totalPorFilial.set(e.filial_id, (totalPorFilial.get(e.filial_id) ?? 0) + (e.total ?? 0))
  }

  const apelidosPorFilial = new Map<number, ApelidoDeFilial[]>()
  for (const a of apelidos ?? []) {
    const lista = apelidosPorFilial.get(a.filial_id) ?? []
    lista.push({ id: a.id, apelido: a.apelido })
    apelidosPorFilial.set(a.filial_id, lista)
  }

  return (filiais ?? []).map((f) => ({
    id: f.id,
    slug: f.slug,
    nome: f.nome,
    ativo: f.ativo,
    cidade: f.cidade,
    totalAtivos: totalPorFilial.get(f.id) ?? 0,
    apelidos: apelidosPorFilial.get(f.id) ?? [],
  }))
}

/**
 * TODAS as filiais (ativas e inativas — Decisão 2 do PLAN-F56: "toda filial é unidade conhecida") e TODOS os apelidos
 * DA EMPRESA (o vocabulário é por empresa desde a 0170), para a pré-conferência de colisão do vocabulário de unidades
 * (`src/lib/unidades/dono-do-termo.ts`). Usada pelas Server Actions que escrevem nome de filial ou apelido.
 */
export async function listarVocabularioDeUnidades(empresaId: string): Promise<{
  filiais: { id: number; nome: string }[]
  apelidos: { filialId: number; apelido: string }[]
}> {
  const client = await createClient()
  const [{ data: filiais, error: eFiliais }, { data: apelidos, error: eApelidos }] = await Promise.all([
    client.from('filiais').select('id, nome').eq('empresa_id', empresaId),
    client.from('unidades_apelidos').select('filial_id, apelido').eq('empresa_id', empresaId),
  ])
  if (eFiliais) throw new Error(`Falha ao ler filiais: ${eFiliais.message}`)
  if (eApelidos) throw new Error(`Falha ao ler apelidos de unidade: ${eApelidos.message}`)

  return {
    filiais: (filiais ?? []).map((f) => ({ id: f.id, nome: f.nome })),
    apelidos: (apelidos ?? []).map((a) => ({ filialId: a.filial_id, apelido: a.apelido })),
  }
}

export type MotivoAdmin = {
  codigo: string
  rotulo: string
  aplica_a: TipoMovimentacao[]
  ativo: boolean
}

export async function listarMotivosAdmin(empresaId: string): Promise<MotivoAdmin[]> {
  const client = await createClient()
  const { data } = await client
    .from('motivos')
    .select(LEITURA_MOTIVOS_ADMIN.select)
    .eq('empresa_id', empresaId)
    .order('rotulo')
  const r = linhasOuFalha(data, LEITURA_MOTIVOS_ADMIN.forma, LEITURA_MOTIVOS_ADMIN.rotulo)
  return r.ok ? r.linhas : []
}

export type SenhaAdmin = {
  id: string
  rotulo: string
  ativa: boolean
  created_at: string
  ultimo_uso: string | null
  /** 'atual' = abre os relatórios; 'antigo' = do formato de antes da F68, não abre mais. */
  formato: 'atual' | 'antigo'
}

// As senhas DA EMPRESA, pela função do banco com a SESSÃO de quem pede (`senhas_acesso_da_empresa`, 0219) — o hash não
// sai do banco; sai o formato. Até a F69 esta lista vinha do client ADMINISTRATIVO, sem empresa e sem o formato.
export async function listarSenhasAcesso(empresaId: string): Promise<SenhaAdmin[]> {
  const client = await createClient()
  const { data, error } = await chamarRpc(client, 'senhas_acesso_da_empresa', { p_empresa: empresaId })
  // Falha NÃO é lista vazia: um 42501 viraria "Nenhuma senha de acesso criada ainda." — o admin criaria outra por cima.
  if (error) {
    registrarFalha({ escopo: 'admin.senhas-acesso', erro: error })
    throw new Error(`Falha ao listar as senhas de acesso: ${error.message}`)
  }
  const r = linhasOuFalha(data, LEITURA_SENHAS_ACESSO.forma, LEITURA_SENHAS_ACESSO.rotulo)
  if (!r.ok) throw new Error('Falha ao conferir a resposta das senhas de acesso.')
  return r.linhas.map((l) => ({ ...l, formato: l.formato === 'atual' ? 'atual' : 'antigo' }))
}
