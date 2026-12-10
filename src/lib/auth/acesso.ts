import 'server-only'
import { cache } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { chamarRpc } from '@/lib/supabase/rpc'
import { registrarFalha } from '@/lib/observabilidade'
import { PAPEL_ROTULO, eAdmin, escopoDeEscrita, papelAtende } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'
import type { Database } from '@/lib/types/database'
import { linhaOuFalha } from '@/lib/supabase/linhas'
import { LEITURA_MEMBRO_OPERADOR, LEITURA_PERFIL_OPERADOR } from '@/lib/queries/formas/auth'
import {
  contextoDaSessao,
  contextoDoApp,
  lerContexto,
  unidadesDaEscolhida,
  type ContextoDaSessao,
  type EmpresaDoContexto,
} from '@/lib/empresa/contexto'
import { empresasDasFiliais } from '@/lib/escopo/empresa-da-filial'

// Fonte única de `DbClient` (reauditoria de 18/09/2026, item AJ — antes também
// declarado, duplicado, em `queries/relatorios/comum.ts`, que agora reexporta
// daqui com `export type {…} from …`, só-tipo).
export type DbClient = SupabaseClient<Database>

// F21: o operador deixou de ser só "quem está logado". `papel` é o cargo vigente e
// `escopoEscrita` são as filiais em que ele pode ESCREVER (admin → todas as ativas).
// Leitura continua ampla para todos os cargos — ADR-001 segue valendo nesse ponto.
export type Operador = {
  id: string
  nome: string
  papel: PapelUsuario
  // `readonly` porque, com `getOperador` memoizada por request, este array é COMPARTILHADO
  // por referência entre o layout do grupo, o admin/layout e a página do mesmo render: um
  // `.sort()`/`.push()` em qualquer um deles reescreveria em silêncio a lista de permissão de
  // ESCRITA que os outros leem. Alinha com `Permissoes.escopoEscrita`
  // (components/layout/permissoes.ts), que já era readonly.
  escopoEscrita: readonly number[]
  /**
   * F29/UXG-12 — e-mail da conta logada (de `auth.users`, já lido aqui). Numa máquina
   * compartilhada da TI, "com qual conta eu estou?" é a primeira pergunta, e o app não
   * respondia em tela nenhuma. `null` quando a conta não tem e-mail (não acontece hoje:
   * o login é por e-mail corporativo).
   */
  email: string | null
  /**
   * F70 — a empresa ESCOLHIDA da sessão (`contexto_da_sessao`, 0231; desde a F70B `contexto_com_marca`, 0238): a
   * empresa que todas as telas mostram. Alimenta `Permissoes.empresaId` (components/layout/permissoes.ts) e o `podeLer`.
   */
  empresaId: string
}

// Mensagem única de "sessão expirada" — antes escrita em 4 variações espalhadas
// pelas actions.
export const MSG_SESSAO_EXPIRADA = 'Sua sessão expirou. Faça login novamente.'

// F21 — as negativas por CARGO/VÍNCULO. Ficam aqui, junto da de sessão, para que nenhuma
// action reescreva o texto à mão (foi o que originou a MSG_SESSAO_EXPIRADA).
export const MSG_USUARIO_DESATIVADO =
  'Seu acesso foi desativado. Fale com um administrador.'
export const MSG_SOMENTE_LEITURA =
  'Seu cargo é de consulta (somente leitura): você pode consultar tudo, mas não registrar alterações.'
export const MSG_SO_ADMIN =
  'Esta ação é restrita a administradores.'
// F22 — a negativa do 4º cargo. Texto SEPARADO de MSG_SO_ADMIN de propósito: quem esbarra
// aqui é um administrador (que já se sabe administrador), e "restrita a administradores"
// o faria abrir chamado dizendo que o cargo dele parou de funcionar.
export const MSG_SO_DEV =
  'Esta ação é restrita ao cargo Desenvolvedor.'
// "O banco não respondeu" NÃO é "você foi desligado". Antes desta mensagem, qualquer erro
// transitório na leitura do cargo ou do vínculo (blip de rede, `statement_timeout`) caía em
// MSG_USUARIO_DESATIVADO ou em "sem permissão nesta filial" — a fase investiu em distinguir
// "sessão expirada" de "desativado" e então dizia a um admin ativo que o acesso dele tinha sido
// cortado. Além de mandar a pessoa abrir chamado errado, isso MASCARA indisponibilidade: uma
// queda do banco apareceria como revogação em massa.
export const MSG_FALHA_AO_CONFERIR =
  'Não foi possível conferir seu acesso agora. Tente de novo em instantes.'

// F70 (decisão 5) — o formulário desenhado com a empresa A e enviado depois da troca para B (em outra aba), ou com a
// membership caída no meio: a guarda compara a empresa do render com a escolhida da sessão e recusa, sem gravar nada.
export const MSG_EMPRESA_MUDOU = 'A empresa mudou em outra aba. Recarregue a página.'

// F70 (decisão 5) — o lote que toca filiais de DUAS empresas. O banco também recusaria (cada linha é conferida na empresa
// dela), mas a mensagem tem de sair antes, em pt-BR, e sem gravar a parte de uma empresa só.
export const MSG_LOTE_DE_DUAS_EMPRESAS =
  'O lote inclui filiais de empresas diferentes. Faça uma operação por empresa.'

export function msgSemEscritaNaFilial(filial?: string | null): string {
  return filial
    ? `Você não tem permissão de escrita na filial ${filial}. Fale com um administrador.`
    : 'Você não tem permissão de escrita nesta filial. Fale com um administrador.'
}

// Id do operador logado a partir de um client de sessão JÁ criado — sem o SELECT
// extra em `profiles` que `getOperador` faz (a maioria das actions só quer o id
// do autor para `criado_por`/`gerado_por`). Retorna null quando não há sessão.
//
// ⚠ F21: `idOperador` responde "existe sessão?", NÃO "pode fazer isso?". Ele NÃO enxerga
// cargo nem filial e NÃO vê a desativação. Use-o só para obter o autor; a autorização é
// das guardas `exigirPapel`/`exigirAdmin`/`exigirEscrita*` abaixo.
export async function idOperador(supabase: DbClient): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

// ---------------------------------------------------------------------------
// Cargo e vínculos
// ---------------------------------------------------------------------------

// F70 — o cargo de quem pede vem do CONTEXTO DA SESSÃO (`contexto_com_marca`, 0238 — a 0231 na F70 —, por `src/lib/empresa/contexto.ts`): a
// empresa ESCOLHIDA (o cookie só seleciona; o banco decide) e o cargo NELA. Até a F70 era `papel_na_empresa` da legada
// explícita (`empresaDaOperacao()`, que saiu). O cargo SEM empresa (`papel_atual()`) foi só piso de policy (F67); saiu das policies de leitura na F72 e das 24 de escrita e de `/admin` na F72B (0254–0257), e a 0258 derrubou a função.
// `papelAtual` e `podeEscreverFilial`, sem consumidor desde a F67, saíram na F70.
//
// Por que via RPC e não por um `select papel from membros`: assim a action e a policy consultam a MESMA fonte
// (`papel_na_empresa` por dentro da função do contexto). Se a regra do papel mudar no banco, as duas mudam juntas.

// Espelho de `pode_escrever_filial(fid)` do banco — desde a F67 a função responde pela EMPRESA DA FILIAL
// (`pode_escrever_unidade`). A divisão "falha de leitura ≠ ausência de vínculo" fica: as guardas não dizem "você não tem
// permissão nesta filial" quando a verdade é "o banco não respondeu" — a recusa continua (falha fechada), só o TEXTO muda.
// ⚠ NUNCA memoizar: é a releitura a cada chamada que faz a revogação valer no request seguinte (ADR-002 §4).
type LeituraVinculo = { ok: true; pode: boolean } | { ok: false }

async function lerVinculo(
  supabase: DbClient,
  filialId: number,
): Promise<LeituraVinculo> {
  const { data, error } = await chamarRpc(supabase, 'pode_escrever_filial', { fid: filialId })
  if (error) {
    registrarFalha({ escopo: 'acesso.pode-escrever-filial', erro: error, ctx: { filialId } })
    return { ok: false }
  }
  return { ok: true, pode: data === true }
}

// Os vínculos de escrita de quem é OPERADOR na empresa: a membership dá o id (`operador_filiais.membro_id`) e
// só ele os tem — dev/admin/consulta devolvem [] sem tocar em `membros`. 'falha' = não deu para ler a
// membership de quem o banco diz ser operador: fecha (o mesmo null de sempre). Falha só nos vínculos deixa o
// escopo vazio, com rastro (o lado seguro).
async function lerVinculosDoOperador(
  supabase: DbClient,
  userId: string,
  empresa: string,
  papel: PapelUsuario,
): Promise<number[] | 'falha'> {
  if (papel !== 'operador') return []
  const { data: membroBruto, error: erroMembro } = await supabase
    .from('membros')
    .select(LEITURA_MEMBRO_OPERADOR.select)
    .eq('profile_id', userId)
    .eq('empresa_id', empresa)
    .maybeSingle()
  if (erroMembro) {
    registrarFalha({ escopo: 'acesso.membro-operador', erro: erroMembro })
    return 'falha'
  }
  const lido = linhaOuFalha(membroBruto, LEITURA_MEMBRO_OPERADOR.forma, LEITURA_MEMBRO_OPERADOR.rotulo)
  if (!lido.ok) return 'falha'
  if (!lido.linha) return []
  const { data, error } = await supabase
    .from('operador_filiais')
    .select('filial_id')
    .eq('membro_id', lido.linha.id)
  if (error) {
    registrarFalha({ escopo: 'acesso.vinculos-operador', erro: error })
    return []
  }
  return (data ?? []).map((v) => v.filial_id)
}


// Operador logado (Supabase Auth) COM cargo e filiais de escrita. null quando não há
// sessão OU o perfil está desativado — nesse segundo caso o efeito é o mesmo de estar
// deslogado, e é intencional: o layout redireciona para o login.
//
// MEMOIZADA POR REQUISIÇÃO (`cache()` do React). A F21 acrescentou esta chamada a ~8 páginas
// que JÁ rodam sob `(app)/layout.tsx`, que também a chama; em /admin/usuarios são TRÊS no mesmo
// render (layout do grupo + admin/layout + a page) para responder à MESMA pergunta, cada uma
// custando 1 `auth.getUser()` + 3 selects. De quebra fecha uma janela de INCONSISTÊNCIA: as
// três leituras podiam discordar entre si, e agora o render decide com UM estado só.
//
// ⚠ O cache é POR REQUISIÇÃO, NÃO GLOBAL — e a diferença aqui é entre uma otimização e o pior
// bug possível, porque o que esta função devolve é a IDENTIDADE e o CARGO de quem pede. A doc
// do React é explícita: "React will invalidate the cache for all memoized functions for each
// server request". Nada é compartilhado entre requisições nem entre usuários.
// ⚠ NUNCA trocar por `"use cache"` / `unstable_cache` / `cacheComponents`: essas são cache
// PERSISTENTE entre requisições e vazariam o cargo de um usuário para outro.
// ⚠ `cache()` em escopo de MÓDULO porque tem de ser: chamá-lo dentro de componente cria um
// cache novo por render e não memoiza nada. Daí `export const` em vez de `export async
// function` — assinatura, retorno e corpo são os mesmos, e nenhum ponto de chamada muda.
export const getOperador = cache(async (): Promise<Operador | null> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  // F69B: o que é da CONTA (nome, arquivamento) vem de `profiles`. F70: o CARGO e a EMPRESA vêm do contexto da sessão
  // (`contexto_com_marca`, a escolhida e o cargo nela) — a MESMA fonte das guardas (a plataforma, as contas de
  // `plataforma_admins`, é 'dev' em toda empresa SEM membership; o membro comum, o da membership ATIVA). A membership só é
  // lida para o id dos VÍNCULOS de quem é operador NA ESCOLHIDA.
  const [{ data: perfilBruto, error: erroPerfil }, desfecho] = await Promise.all([
    supabase.from('profiles').select(LEITURA_PERFIL_OPERADOR.select).eq('id', user.id).maybeSingle(),
    contextoDoApp(),
  ])

  // O `error` era DESCARTADO aqui, e falha de leitura virava indistinguível de "desativado":
  // o layout mandava a pessoa para `/login?erro=acesso-desativado` e uma queda do banco
  // apareceria como revogação em massa, sem rastro. Continua fechando (é o lado seguro), mas
  // agora deixa rastro. O texto que o usuário vê neste caminho não dá para consertar sem mudar
  // a assinatura desta função (~17 chamadores): quem monta mensagem são as GUARDAS, que já
  // distinguem por MSG_FALHA_AO_CONFERIR. (`lerPapel` já registrou a sua própria falha.)
  if (erroPerfil) {
    registrarFalha({ escopo: 'acesso.perfil-operador', erro: erroPerfil })
    return null
  }
  // Sem empresa (zero linhas) ou falha do contexto: fecha, como fechava a falha do cargo. O layout distingue os dois
  // (`contextoDoApp`): a falha mostra "tente de novo" e NÃO desloga; o `semEmpresa` vai para o login.
  if (desfecho.tipo !== 'ok') return null

  // A forma errada fecha pelo MESMO caminho do erro de banco acima (registrarFalha já
  // aconteceu dentro da porta) — nenhum `catch` novo, e o mesmo "return null" de sempre.
  const lidoPerfil = linhaOuFalha(perfilBruto, LEITURA_PERFIL_OPERADOR.forma, LEITURA_PERFIL_OPERADOR.rotulo)
  if (!lidoPerfil.ok) return null
  const perfil = lidoPerfil.linha
  const papel = desfecho.contexto.escolhida.papel
  const empresa = desfecho.contexto.escolhida.id

  // Sem perfil ou conta APAGADA: fecha. O contexto já não devolve empresa ao arquivado (`papel_na_empresa` dá NULL e a
  // linha sai de `validas`); o segundo teste é cinto e suspensório para o estado híbrido de um UPDATE manual no painel.
  if (!perfil || perfil.excluido_em) return null

  // Filiais de escrita: admin/dev recebem todas as ATIVAS DA ESCOLHIDA (`unidadesDaEscolhida`, a fonte única das unidades,
  // decisão 4 — a plataforma alcança toda empresa, então o recorte pela escolhida é obrigatório); operador, as vinculadas;
  // consulta, nenhuma. As leituras são baratas (tabelas de dezenas de linhas) e valem por request, não por action.
  const [ativas, vinculos] = await Promise.all([
    unidadesDaEscolhida().then(
      (us) => us.filter((u) => u.ativo).map((u) => u.id),
      // Falha aqui continua FECHANDO (escopo vazio = não escreve em filial nenhuma neste request), com rastro (o
      // registro já aconteceu na leitura). As guardas das actions não dependem disto: elas releem o vínculo ao vivo.
      () => [] as number[],
    ),
    lerVinculosDoOperador(supabase, user.id, empresa, papel),
  ])
  if (vinculos === 'falha') return null

  const escopoEscrita = escopoDeEscrita(papel, vinculos, ativas)

  return {
    id: user.id,
    nome: perfil.nome?.trim() || user.email || 'Operador',
    papel,
    escopoEscrita,
    email: user.email ?? null,
    empresaId: empresa,
  }
})

// ---------------------------------------------------------------------------
// Guardas das Server Actions
// ---------------------------------------------------------------------------
// O RLS é o guarda-costas (recusa em SQLSTATE); a guarda aqui é a MENSAGEM amigável em
// pt-BR, avaliada ANTES de tentar a escrita. As duas têm de concordar — e concordam por
// construção, porque as duas chamam as mesmas funções do banco.
//
// Formato pensado para encaixar no padrão que as actions já usam:
//
//   const aut = await exigirEscrita(supabase, filialId)
//   if (!aut.ok) return { ok: false, erro: aut.erro }
//   // aut.uid é o autor (o que `idOperador` devolvia)

export type Autorizacao =
  | {
      ok: true
      uid: string
      papel: PapelUsuario
      /**
       * F70 — a empresa da operação que a guarda autorizou: nas guardas de CARGO (`exigirPapel`/`exigirAdmin`/`exigirDev`),
       * a ESCOLHIDA da sessão (o destino S da §2.3: a action usa `aut.empresaId` e não lê a sessão de novo); nas de
       * ESCRITA por filial (`exigirEscrita`/`exigirEscritaEm`), a empresa DAS FILIAIS (o destino F), onde o cargo foi lido.
       */
      empresaId: string
    }
  | { ok: false; erro: string }

type Cargo = { uid: string; papel: PapelUsuario; empresaId: string; contexto: ContextoDaSessao } | { erro: string }

// Resolve sessão + contexto de uma vez, distinguindo "sem sessão" de "sem empresa" (o desligado) e dos dois "não deu para
// conferir", para a mensagem sair certa — dizer "faça login" a quem foi desligado manda a pessoa girar em falso.
//
// MEMOIZADA POR REQUISIÇÃO, pelo mesmo mecanismo de `getOperador`: 12 actions de escrita chamam DUAS guardas
// (`exigirPapel` para o cargo, `exigirEscrita*` para o vínculo), e a segunda reaproveita a resolução da primeira.
//
// A CHAVE É O CLIENT, de propósito. `cache()` memoiza por identidade dos argumentos, e as duas guardas de uma action
// recebem a MESMA instância. Client diferente → o memo erra e a resolução acontece de novo, ao vivo: o lado SEGURO.
// (O `cache()` do React não é garantido dentro de Server Action pela doc oficial; sem ele, a guarda só relê — o desenho
// da F70 não depende do memo: a action recebe a empresa da guarda e não relê a sessão.)
//
// ⚠ O QUE ISTO NÃO MEMOIZA, e não pode: o VÍNCULO. `lerVinculo` é chamado na hora, toda vez — é ele que faz a revogação
// valer no request seguinte (ADR-002 §4), e `pode_escrever_filial()` reconfere o cargo POR DENTRO, no banco.
const cargoDoRequest = cache(async (supabase: DbClient): Promise<Cargo> => {
  const uid = await idOperador(supabase)
  if (!uid) return { erro: MSG_SESSAO_EXPIRADA }
  const d = await contextoDaSessao(supabase)
  if (d.tipo === 'falha') return { erro: MSG_FALHA_AO_CONFERIR }
  // sem empresa alcançável = sem cargo em empresa nenhuma: o mesmo estado (e a mesma frase) do desligado de antes
  if (d.tipo === 'semEmpresa') return { erro: MSG_USUARIO_DESATIVADO }
  return { uid, papel: d.contexto.escolhida.papel, empresaId: d.contexto.escolhida.id, contexto: d.contexto }
})

async function resolverCargo(supabase: DbClient): Promise<Cargo> {
  return cargoDoRequest(supabase)
}

// Exige um cargo MÍNIMO na hierarquia admin ⊃ operador ⊃ consulta — NA EMPRESA ESCOLHIDA (F70).
export async function exigirPapel(
  supabase: DbClient,
  minimo: PapelUsuario,
): Promise<Autorizacao> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return { ok: false, erro: r.erro }
  if (!papelAtende(r.papel, minimo)) {
    return {
      ok: false,
      erro:
        r.papel === 'consulta'
          ? MSG_SOMENTE_LEITURA
          : `Esta ação exige o cargo ${PAPEL_ROTULO[minimo]} ou superior.`,
    }
  }
  return { ok: true, uid: r.uid, papel: r.papel, empresaId: r.empresaId }
}

// Exige NÍVEL ADMINISTRADOR (admin ou dev) NA EMPRESA ESCOLHIDA. Usada por tudo que vive em /admin/** (usuários, senhas,
// filiais, motivos, catálogo de itens, kits) e pelo import de startup.
//
// ⚠ F22: era `r.papel !== 'admin'`. Com a igualdade, o dev seria recusado AQUI, antes de tocar o Postgres — e o banco,
// que trata dev como admin, o aceitaria. As duas camadas divergiriam, e a mais amigável seria a que nega.
export async function exigirAdmin(supabase: DbClient): Promise<Autorizacao> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return { ok: false, erro: r.erro }
  if (!papelAtende(r.papel, 'admin')) return { ok: false, erro: MSG_SO_ADMIN }
  return { ok: true, uid: r.uid, papel: r.papel, empresaId: r.empresaId }
}

// Exige EXATAMENTE o cargo dev (a plataforma) — igualdade, não hierarquia: não há cargo acima de dev. Usada pelas actions
// de src/lib/actions/dev.ts (trocar e-mail, apagar conta, encerrar sessões) e pelo layout de /dev.
export async function exigirDev(supabase: DbClient): Promise<Autorizacao> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return { ok: false, erro: r.erro }
  if (r.papel !== 'dev') return { ok: false, erro: MSG_SO_DEV }
  return { ok: true, uid: r.uid, papel: r.papel, empresaId: r.empresaId }
}

/**
 * F70 (decisão 5) — a EMPRESA DO RENDER: o formulário de destino S (admin, motivos, senhas, o reset "tudo", o import,
 * itens, kits, tipos, o colaborador sem filial) leva num campo oculto a empresa com que o Server Component o desenhou. A
 * action a compara com a da guarda; divergiu (a troca foi feita em outra aba, ou a membership caiu no meio) → a frase de
 * `MSG_EMPRESA_MUDOU`, e nada é gravado. Devolve a mensagem de recusa, ou `null` quando confere.
 */
export function conferirEmpresaDoRender(
  aut: Extract<Autorizacao, { ok: true }>,
  empresaDoRender: unknown,
): string | null {
  return typeof empresaDoRender === 'string' && empresaDoRender === aut.empresaId ? null : MSG_EMPRESA_MUDOU
}

/**
 * F70B (PLAN-F70B decisão 10) — a MARCA de uma empresa alcançável pela sessão (a sigla, a cor, a régua do patrimônio e se
 * emite termo), tirada do contexto das guardas (`cargoDoRequest`). ⚠ Leitura nova só no render: o `cache()` do React não é
 * garantido dentro de Server Action (ver o comentário de `cargoDoRequest`), e ali esta função pode refazer a chamada de
 * `contexto_com_marca` — uma ida a mais ao banco por action, sem mudar o resultado (a revisão da F70B, achado A1; levar o
 * contexto na `Autorizacao` está no backlog da fase). A action passa `aut.empresaId` (a empresa
 * que a guarda autorizou — a das filiais, nas guardas de escrita) ou a empresa da filial do import. A empresa de uma
 * escrita em outra empresa alcançável também está aqui (o contexto traz TODAS as alcançáveis). Fora delas (não acontece
 * depois de uma guarda que autorizou) → `null`, e a action recusa sem gravar.
 */
export async function marcaDaEmpresaNaSessao(supabase: DbClient, empresaId: string): Promise<EmpresaDoContexto | null> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return null
  return r.contexto.alcancaveis.find((e) => e.id === empresaId) ?? null
}

/** O cargo da sessão NA EMPRESA das filiais de uma escrita (F70, decisão 5) — ou a frase da recusa. */
type CargoNaEmpresa = { papel: PapelUsuario; empresaId: string } | { erro: string }

async function cargoNaEmpresaDasFiliais(
  supabase: DbClient,
  r: Extract<Cargo, { uid: string }>,
  ids: readonly number[],
): Promise<CargoNaEmpresa> {
  const semPermissao = ids.length > 1
    ? 'O lote inclui filial em que você não tem permissão de escrita. Fale com um administrador.'
    : msgSemEscritaNaFilial(null)
  let mapa: Map<number, string>
  try {
    mapa = await empresasDasFiliais(supabase, ids)
  } catch (erro) {
    registrarFalha({ escopo: 'acesso.empresa-das-filiais', erro })
    return { erro: MSG_FALHA_AO_CONFERIR }
  }
  // filial que não existe (ou que a RLS de quem pede não mostra) não tem empresa: recusa, como o vínculo recusaria
  if (mapa.size < ids.length) return { erro: r.papel === 'consulta' ? MSG_SOMENTE_LEITURA : semPermissao }
  const empresas = new Set(mapa.values())
  if (empresas.size > 1) return { erro: MSG_LOTE_DE_DUAS_EMPRESAS }
  const [empresa] = empresas
  // a empresa das filiais é a escolhida: reaproveita a leitura do contexto (nenhuma ida a mais)
  if (empresa === r.empresaId) return { papel: r.papel, empresaId: empresa }
  // outra empresa: o cargo NELA (o contexto com p_empresa = a das filiais) — uma leitura a mais
  const d = await lerContexto(supabase, empresa)
  if (d.tipo === 'falha') return { erro: MSG_FALHA_AO_CONFERIR }
  if (d.tipo === 'semEmpresa' || d.contexto.escolhida.id !== empresa) return { erro: semPermissao }
  return { papel: d.contexto.escolhida.papel, empresaId: empresa }
}

// Exige poder ESCREVER na filial informada: admin sempre; operador só na vinculada; consulta nunca. Desde a F70 o cargo é
// o da sessão NA EMPRESA DA FILIAL (a escrita tem filial: o destino F). `filialNome` só melhora a mensagem.
export async function exigirEscrita(
  supabase: DbClient,
  filialId: number | null | undefined,
  filialNome?: string | null,
): Promise<Autorizacao> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return { ok: false, erro: r.erro }
  if (filialId == null) {
    return { ok: false, erro: r.papel === 'consulta' ? MSG_SOMENTE_LEITURA : 'Filial não informada para esta operação.' }
  }
  const c = await cargoNaEmpresaDasFiliais(supabase, r, [filialId])
  if ('erro' in c) return { ok: false, erro: c.erro }
  if (c.papel === 'consulta') return { ok: false, erro: MSG_SOMENTE_LEITURA }
  const v = await lerVinculo(supabase, filialId)
  if (!v.ok) return { ok: false, erro: MSG_FALHA_AO_CONFERIR }
  if (!v.pode) return { ok: false, erro: msgSemEscritaNaFilial(filialNome) }
  return { ok: true, uid: r.uid, papel: c.papel, empresaId: c.empresaId }
}

// Versão de LOTE: exige escrita em TODAS as filiais tocadas pela operação. Existe porque vários fluxos são multi-filial
// por natureza — lote de movimentação (o conjunto sai do `filial_id` corrente de cada ativo), termo de lote, resolução de
// pendências em lote. Recusar o lote inteiro (em vez de gravar a parte permitida) é deliberado: uma escrita parcial
// silenciosa é pior que uma recusa clara.
//
// F70 (decisão 5): o cargo é lido NA EMPRESA DAS FILIAIS, não na escolhida — e todas têm de ser da MESMA empresa (o lote
// misto é recusado com `MSG_LOTE_DE_DUAS_EMPRESAS`). É o caso da conta compartilhada (admin em A, operador em B): o lote
// de filiais de B vale pelo cargo de operador em B.
export async function exigirEscritaEm(
  supabase: DbClient,
  filiaisIds: readonly (number | null | undefined)[],
): Promise<Autorizacao> {
  const r = await resolverCargo(supabase)
  if ('erro' in r) return { ok: false, erro: r.erro }

  const ids = [...new Set(filiaisIds.filter((f): f is number => f != null))]
  if (ids.length === 0) {
    return { ok: false, erro: r.papel === 'consulta' ? MSG_SOMENTE_LEITURA : 'Filial não informada para esta operação.' }
  }
  const c = await cargoNaEmpresaDasFiliais(supabase, r, ids)
  if ('erro' in c) return { ok: false, erro: c.erro }
  if (c.papel === 'consulta') return { ok: false, erro: MSG_SOMENTE_LEITURA }

  // Admin escreve em qualquer filial DA EMPRESA DO LOTE e não precisa das N chamadas — mas esta guarda NÃO devolve `ok`
  // sem UMA leitura viva. Nos outros ramos o `lerVinculo` abaixo é sempre executado, e ele reconfere o cargo por dentro:
  // sessão, cargo e `ativo` seguem validados no banco a cada verificação. Sem isto, com o cargo memoizado por request, o
  // atalho responderia `ok` sem tocar o banco NENHUMA vez — e o RLS não grita neste caminho (o USING de uma policy de
  // UPDATE é FILTRO DE LINHA, não erro): um admin desligado no meio do request teria falso sucesso.
  // Uma chamada basta, e vale para o LOTE INTEIRO desde a F70: todas as filiais já foram conferidas na MESMA empresa, e
  // para admin ATIVO dela `pode_escrever_filial` é true em qualquer filial dela; para admin DESATIVADO é false.
  // F22: `eAdmin` (NÍVEL) e não `=== 'admin'` — o dev (a plataforma) também escreve em toda filial.
  if (eAdmin(c.papel)) {
    const v = await lerVinculo(supabase, ids[0])
    if (!v.ok) return { ok: false, erro: MSG_FALHA_AO_CONFERIR }
    if (!v.pode) return { ok: false, erro: MSG_USUARIO_DESATIVADO }
    return { ok: true, uid: r.uid, papel: c.papel, empresaId: c.empresaId }
  }

  for (const id of ids) {
    const v = await lerVinculo(supabase, id)
    if (!v.ok) return { ok: false, erro: MSG_FALHA_AO_CONFERIR }
    if (!v.pode) {
      return {
        ok: false,
        erro:
          ids.length > 1
            ? 'O lote inclui filial em que você não tem permissão de escrita. Fale com um administrador.'
            : msgSemEscritaNaFilial(null),
      }
    }
  }
  return { ok: true, uid: r.uid, papel: c.papel, empresaId: c.empresaId }
}


// `getOperador()` devolve null em DOIS casos que, para a UI, são coisas diferentes:
//   (a) não há sessão Supabase nenhuma;
//   (b) há sessão VÁLIDA, mas o perfil está desativado (ou não pôde ser lido).
//
// Antes da F21 só (a) existia, e o shell podia tratar "sem operador" como "provavelmente é
// um visualizador por senha". Com a desativação, (b) passou a existir e a distinção importa:
// quem foi desligado tem cookie de sessão vivo e, sem esta função, cairia na porta PÚBLICA
// da senha de relatório sem nunca descobrir que o acesso foi cortado (achado da revisão
// adversarial da F21, confirmado por três lentes independentes).
//
// Só é chamada no caminho raro em que `getOperador()` já devolveu null — não custa nada no
// fluxo normal.
export async function temSessaoSupabase(): Promise<boolean> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return !!user
}

// Acesso resolvido às rotas de relatório DO OPERADOR (client de sessão, RLS).
//
// F68 (19/11/2026): o modo `viewer` SAIU. Até a v1.75.0 esta função devolvia, a quem entrava por senha de visualização,
// o client ADMINISTRATIVO (service role) — e o único muro do visualizador era o código das queries. O visualizador agora
// entra pela porta pública (`/r/<slug>/relatorios`, `src/app/r/**`) e fala SÓ pelas duas funções do banco executáveis
// por `anon` (`src/lib/supabase/publico.ts`); nada daqui o alcança. O tipo continua com `modo` para as páginas do
// operador não mudarem uma linha (o ramo morto delas sai na F68B, com o ao vivo da porta).
export type AcessoRelatorio = { modo: 'operador'; client: DbClient; operador: Operador }

export async function resolverAcessoRelatorio(): Promise<AcessoRelatorio | null> {
  const operador = await getOperador()
  if (!operador) return null
  return { modo: 'operador', client: await createClient(), operador }
}
