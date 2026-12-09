// A DECISÃO DO CONVITE E DO LINK DE ACESSO, por caso (F69 · decisões 5, 6 e 01/12-1 do Johnny).
//
// Módulo PURO (sem `server-only`, sem Supabase): dado o que o BANCO respondeu sobre o e-mail (`conta_por_email`, a
// busca por empresa — migration 0219), qual caminho a action segue e com que frase. O app só executa a chamada do Auth
// que a decisão mandar; quem sabe de quem é a conta, de que empresa ela é e se o domínio é aceito AQUI é o banco.
//
// O porquê, em uma linha: quem abre um link de RECUPERAÇÃO define a senha da CONTA INTEIRA — de todas as empresas em
// que ela entra. Por isso (01/12-1): convidar quem já tem conta em outra empresa VINCULA sem link (a pessoa entra com a
// senha que já usa), e o link de acesso de conta que também é de outra empresa só a PLATAFORMA gera. A busca que falha
// RECUSA (falha fechada): supor "é de um desconhecido" é exatamente o caso que se quer impedir.
//
// A tabela-verdade completa está no PLAN-F69 §4; `convite.test.ts` a cobre caso a caso.

import { CARGOS_CONCEDIVEIS, PAPEIS, type PapelUsuario } from '@/lib/auth/papeis'
import { msgDominioNaoAceito } from '@/lib/auth/dominios-texto'
import { MSG_CONTA_DA_PLATAFORMA, MSG_DEV_NAO_SE_CONCEDE } from '@/lib/validators/admin'

/** A resposta de `conta_por_email(p_empresa, p_email)` (0219), já em camelCase. Uma linha, sempre. */
export type RespostaConta = {
  existe: boolean
  contaId: string | null
  /** É membro DESTA empresa (qualquer situação)? */
  membroAqui: boolean
  /** O cargo DESTA empresa — nunca o de outra. */
  papelAqui: PapelUsuario | null
  ativoAqui: boolean | null
  perfilArquivado: boolean
  /** Tem membership em OUTRA empresa? Só o booleano — nunca qual, nunca o cargo lá. */
  temOutraEmpresa: boolean
  alvoPlataforma: boolean
  nuncaEntrou: boolean | null
  /** O domínio do e-mail é aceito por ESTA empresa? */
  dominioAceitoAqui: boolean
  /** Quem pede é dev DESTA empresa (ou a plataforma, que o banco trata como dev em toda empresa)? */
  souDevAqui: boolean
  souPlataforma: boolean
}

/**
 * A linha de `conta_por_email` (snake_case, como o PostgREST a devolve) → `RespostaConta`, ou `null`. ESTRITO: todo
 * booleano tem de ser booleano de verdade (`nunca_entrou` e `ativo_aqui` podem ser null; `conta_id` e `papel_aqui`
 * string ou null). Campo ausente, trocado ou de outro tipo → `null`, e a decisão RECUSA (falha fechada).
 */
export function respostaDeConta(linha: unknown): RespostaConta | null {
  if (!linha || typeof linha !== 'object') return null
  const l = linha as Record<string, unknown>
  const bool = (v: unknown): v is boolean => typeof v === 'boolean'
  const boolOuNull = (v: unknown): v is boolean | null => v === null || typeof v === 'boolean'
  const strOuNull = (v: unknown): v is string | null => v === null || typeof v === 'string'
  if (
    !bool(l.existe) || !strOuNull(l.conta_id) || !bool(l.membro_aqui) ||
    !(l.papel_aqui === null || (typeof l.papel_aqui === 'string' && (PAPEIS as readonly string[]).includes(l.papel_aqui))) ||
    !boolOuNull(l.ativo_aqui) || !bool(l.perfil_arquivado) || !bool(l.tem_outra_empresa) || !bool(l.alvo_plataforma) ||
    !boolOuNull(l.nunca_entrou) || !bool(l.dominio_aceito_aqui) || !bool(l.sou_dev_aqui) || !bool(l.sou_plataforma)
  ) {
    return null
  }
  return {
    existe: l.existe,
    contaId: l.conta_id,
    membroAqui: l.membro_aqui,
    papelAqui: l.papel_aqui as PapelUsuario | null,
    ativoAqui: l.ativo_aqui,
    perfilArquivado: l.perfil_arquivado,
    temOutraEmpresa: l.tem_outra_empresa,
    alvoPlataforma: l.alvo_plataforma,
    nuncaEntrou: l.nunca_entrou,
    dominioAceitoAqui: l.dominio_aceito_aqui,
    souDevAqui: l.sou_dev_aqui,
    souPlataforma: l.sou_plataforma,
  }
}

/** A busca recusada pelo banco com uma frase pt-BR própria (P0001: duas contas com o mesmo e-mail; 22023: e-mail inválido). */
export class ErroDeBuscaDeConta extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroDeBuscaDeConta'
  }
}

export const MSG_BUSCA_FALHOU = 'Não foi possível conferir esse e-mail agora. Tente de novo em instantes.'
export const MSG_CONTA_DE_OUTRA_EMPRESA =
  'Esta conta também é usada em outra empresa: o link de acesso dela só pode ser gerado pela plataforma.'
// F69B: a conta da plataforma não é gerida por empresa nenhuma — nem por ela mesma (0228).
// a frase mora em validators/admin.ts (a guarda pura também a usa, F69B app-5); reexportada aqui para os chamadores do convite
export { MSG_CONTA_DA_PLATAFORMA }
export const MSG_CONTA_APAGADA = 'Esta conta foi apagada do sistema.'
export const MSG_SEM_CONTA = 'Esta pessoa não tem conta no sistema. Use "Convidar usuário".'
export const MSG_NAO_E_DESTA_EMPRESA = 'Esta pessoa não é usuária desta empresa.'
export const MSG_VINCULADO_SEM_LINK =
  'Esta pessoa já tem conta no sistema: o acesso a esta empresa foi liberado com o cargo escolhido. Ela entra com a senha que já usa — nenhum link foi gerado.'
export const MSG_AVISO_DESATIVADA =
  'Atenção: o acesso desta pessoa está DESATIVADO. O link abaixo deixa ela definir uma senha, mas ela só volta a entrar depois que você clicar em "Reativar" na lista de usuários.'
export const MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU =
  'O acesso a esta empresa foi liberado com o cargo escolhido, mas esta pessoa ainda nunca entrou no sistema: o primeiro acesso dela é pelo link de convite enviado pela outra empresa (ou pela plataforma). Nenhum link foi gerado aqui.'
// F70C (09/12/2026): a frase do domínio recusado cita a lista DA EMPRESA do convite — o texto chega do chamador
// (`textoDosDominios(dominiosDaEmpresa(aut.empresaId))`), nunca do espelho da WAP (`dominios-texto.ts`, D8). A recusa de
// verdade continua do banco (`email_casa_dominio`, F69).

/** As decisões que levam a um link de RECUPERAÇÃO — o tipo que `gerarLinkDeRecuperacao` exige no parâmetro. */
export type DecisaoComLink =
  | { caminho: 'link'; contaId: string; aviso?: string }
  | { caminho: 'vincular-e-link'; contaId: string; nuncaEntrou: boolean }

export type DecisaoConvite =
  | { caminho: 'recusar'; mensagem: string }
  /** Conta nova: o link de CONVITE (cria a conta) e depois o vínculo nesta empresa. */
  | { caminho: 'convidar' }
  /** Conta só de outra empresa: o vínculo nesta empresa e NENHUM link (01/12-1). */
  | { caminho: 'vincular-sem-link'; contaId: string; nuncaEntrou: boolean }
  | DecisaoComLink

export type DecisaoLink = { caminho: 'recusar'; mensagem: string } | Extract<DecisaoComLink, { caminho: 'link' }>

const recusar = (mensagem: string) => ({ caminho: 'recusar' as const, mensagem })

/**
 * O caminho do convite (Administração › Usuários › Convidar usuário) para a resposta do banco. `textoDominios` é o texto da
 * lista DA EMPRESA do convite (F70C), usado só na frase da recusa por domínio.
 *
 * F70C — o vínculo ENCERRADO ("Tirar da empresa") chega aqui como NÃO-MEMBRO (a `conta_por_email` da 0245 o ignora na
 * busca desta empresa): cai em `vincular-sem-link`/`vincular-e-link` e `vincular_conta` REABRE a mesma linha com o cargo e
 * as filiais do convite; se a empresa deixou de aceitar o domínio dele, ouve a recusa do domínio (o banco recusaria o
 * vínculo de qualquer jeito, 22023).
 */
export function decidirConvite(
  resposta: RespostaConta | null,
  papelPedido: PapelUsuario,
  textoDominios: string,
): DecisaoConvite {
  if (!resposta) return recusar(MSG_BUSCA_FALHOU)
  // F69B: só os cargos que uma empresa concede (CARGOS_CONCEDIVEIS, a fonte única — app-4); o dev não se concede a
  // ninguém, nem à plataforma (o banco recusa de novo, 0228)
  if (!(CARGOS_CONCEDIVEIS as readonly string[]).includes(papelPedido)) return recusar(MSG_DEV_NAO_SE_CONCEDE)

  if (!resposta.existe) {
    // recusar ANTES de criar a conta: o gatilho aceita o domínio de QUALQUER empresa
    return resposta.dominioAceitoAqui ? { caminho: 'convidar' } : recusar(msgDominioNaoAceito(textoDominios))
  }
  const contaId = resposta.contaId
  if (!contaId) return recusar(MSG_BUSCA_FALHOU)
  // "domínio não aceito AQUI" ANTES de qualquer frase que revele o estado da conta em outra empresa (plataforma,
  // arquivada, outra empresa): quem não é membro daqui e tem domínio que esta empresa não aceita só ouve isso.
  if (!resposta.membroAqui && !resposta.dominioAceitoAqui) return recusar(msgDominioNaoAceito(textoDominios))
  if (resposta.alvoPlataforma) return recusar(MSG_CONTA_DA_PLATAFORMA)
  if (resposta.perfilArquivado) return recusar(MSG_CONTA_APAGADA)

  if (resposta.membroAqui) {
    // o reenvio de hoje: link de recuperação, cargo intocado — com as travas da conta compartilhada
    // o cargo dev numa empresa é a conta do suporte (só na janela antes da 0230): não é gerida por empresa (0228)
    if (resposta.papelAqui === 'dev') return recusar(MSG_CONTA_DA_PLATAFORMA)
    if (resposta.temOutraEmpresa && !resposta.souPlataforma) return recusar(MSG_CONTA_DE_OUTRA_EMPRESA)
    return resposta.ativoAqui === false
      ? { caminho: 'link', contaId, aviso: MSG_AVISO_DESATIVADA }
      : { caminho: 'link', contaId }
  }

  // não é membro daqui: o domínio já foi conferido acima (e o banco recusa de novo no vínculo, 22023)
  return resposta.temOutraEmpresa
    ? { caminho: 'vincular-sem-link', contaId, nuncaEntrou: resposta.nuncaEntrou === true }
    : { caminho: 'vincular-e-link', contaId, nuncaEntrou: resposta.nuncaEntrou === true }
}

/** O caminho do "Gerar novo link de acesso" da linha da tabela de usuários. */
export function decidirLinkDeAcesso(resposta: RespostaConta | null): DecisaoLink {
  if (!resposta) return recusar(MSG_BUSCA_FALHOU)
  if (!resposta.existe || !resposta.contaId) return recusar(MSG_SEM_CONTA)
  // "não é desta empresa" é neutra: vem ANTES das frases que revelam o estado da conta em outra empresa
  if (!resposta.membroAqui) return recusar(MSG_NAO_E_DESTA_EMPRESA)
  if (resposta.alvoPlataforma) return recusar(MSG_CONTA_DA_PLATAFORMA)
  if (resposta.perfilArquivado) return recusar(MSG_CONTA_APAGADA)
  if (resposta.papelAqui === 'dev') return recusar(MSG_CONTA_DA_PLATAFORMA)
  if (resposta.temOutraEmpresa && !resposta.souPlataforma) return recusar(MSG_CONTA_DE_OUTRA_EMPRESA)
  return resposta.ativoAqui === false
    ? { caminho: 'link', contaId: resposta.contaId, aviso: MSG_AVISO_DESATIVADA }
    : { caminho: 'link', contaId: resposta.contaId }
}
