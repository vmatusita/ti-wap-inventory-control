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

import type { PapelUsuario } from '@/lib/auth/papeis'
import { DOMINIOS_TEXTO } from '@/lib/auth/dominios-email'
import { MSG_SO_DEV_GERE_DEV } from '@/lib/validators/admin'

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

export const MSG_BUSCA_FALHOU = 'Não foi possível conferir esse e-mail agora. Tente de novo em instantes.'
export const MSG_CONTA_DE_OUTRA_EMPRESA =
  'Esta conta também é usada em outra empresa: o link de acesso dela só pode ser gerado pela plataforma. A pessoa entra com a senha que já usa.'
export const MSG_CONTA_DA_PLATAFORMA = 'Esta conta é da plataforma: só a plataforma gera acesso para ela.'
export const MSG_CONTA_APAGADA = 'Esta conta foi apagada do sistema.'
export const MSG_SEM_CONTA = 'Esta pessoa não tem conta no sistema. Use "Convidar usuário".'
export const MSG_NAO_E_DESTA_EMPRESA = 'Esta pessoa não é usuária desta empresa.'
export const MSG_VINCULADO_SEM_LINK =
  'Esta pessoa já tem conta no sistema: o acesso a esta empresa foi liberado com o cargo escolhido. Ela entra com a senha que já usa — nenhum link foi gerado.'
export const MSG_AVISO_DESATIVADA =
  'Atenção: o acesso desta pessoa está DESATIVADO. O link abaixo deixa ela definir uma senha, mas ela só volta a entrar depois que você clicar em "Reativar" na lista de usuários.'
export const msgDominioNaoAceito = () => `Só e-mails ${DOMINIOS_TEXTO} podem ser convidados.`

/** As decisões que levam a um link de RECUPERAÇÃO — o tipo que `gerarLinkDeRecuperacao` exige no parâmetro. */
export type DecisaoComLink =
  | { caminho: 'link'; contaId: string; aviso?: string }
  | { caminho: 'vincular-e-link'; contaId: string }

export type DecisaoConvite =
  | { caminho: 'recusar'; mensagem: string }
  /** Conta nova: o link de CONVITE (cria a conta) e depois o vínculo nesta empresa. */
  | { caminho: 'convidar' }
  /** Conta só de outra empresa: o vínculo nesta empresa e NENHUM link (01/12-1). */
  | { caminho: 'vincular-sem-link'; contaId: string }
  | DecisaoComLink

export type DecisaoLink = { caminho: 'recusar'; mensagem: string } | Extract<DecisaoComLink, { caminho: 'link' }>

const recusar = (mensagem: string) => ({ caminho: 'recusar' as const, mensagem })

/** O caminho do convite (Administração › Usuários › Convidar usuário) para a resposta do banco. */
export function decidirConvite(resposta: RespostaConta | null, papelPedido: PapelUsuario): DecisaoConvite {
  if (!resposta) return recusar(MSG_BUSCA_FALHOU)
  // conceder o cargo dev é só de quem é dev nesta empresa (o banco recusa de novo no vínculo)
  if (papelPedido === 'dev' && !resposta.souDevAqui) return recusar(MSG_SO_DEV_GERE_DEV)

  if (!resposta.existe) {
    // recusar ANTES de criar a conta: o gatilho aceita o domínio de QUALQUER empresa
    return resposta.dominioAceitoAqui ? { caminho: 'convidar' } : recusar(msgDominioNaoAceito())
  }
  const contaId = resposta.contaId
  if (!contaId) return recusar(MSG_BUSCA_FALHOU)
  if (resposta.alvoPlataforma && !resposta.souPlataforma) return recusar(MSG_CONTA_DA_PLATAFORMA)
  if (resposta.perfilArquivado) return recusar(MSG_CONTA_APAGADA)

  if (resposta.membroAqui) {
    // o reenvio de hoje: link de recuperação, cargo intocado — com as travas da conta compartilhada
    if (resposta.papelAqui === 'dev' && !resposta.souDevAqui) return recusar(MSG_SO_DEV_GERE_DEV)
    if (resposta.temOutraEmpresa && !resposta.souPlataforma) return recusar(MSG_CONTA_DE_OUTRA_EMPRESA)
    return resposta.ativoAqui === false
      ? { caminho: 'link', contaId, aviso: MSG_AVISO_DESATIVADA }
      : { caminho: 'link', contaId }
  }

  // não é membro daqui: o vínculo confere o domínio DESTA empresa (o banco recusa de novo, 22023)
  if (!resposta.dominioAceitoAqui) return recusar(msgDominioNaoAceito())
  return resposta.temOutraEmpresa
    ? { caminho: 'vincular-sem-link', contaId }
    : { caminho: 'vincular-e-link', contaId }
}

/** O caminho do "Gerar novo link de acesso" da linha da tabela de usuários. */
export function decidirLinkDeAcesso(resposta: RespostaConta | null): DecisaoLink {
  if (!resposta) return recusar(MSG_BUSCA_FALHOU)
  if (!resposta.existe || !resposta.contaId) return recusar(MSG_SEM_CONTA)
  if (resposta.alvoPlataforma && !resposta.souPlataforma) return recusar(MSG_CONTA_DA_PLATAFORMA)
  if (resposta.perfilArquivado) return recusar(MSG_CONTA_APAGADA)
  if (!resposta.membroAqui) return recusar(MSG_NAO_E_DESTA_EMPRESA)
  if (resposta.papelAqui === 'dev' && !resposta.souDevAqui) return recusar(MSG_SO_DEV_GERE_DEV)
  if (resposta.temOutraEmpresa && !resposta.souPlataforma) return recusar(MSG_CONTA_DE_OUTRA_EMPRESA)
  return resposta.ativoAqui === false
    ? { caminho: 'link', contaId: resposta.contaId, aviso: MSG_AVISO_DESATIVADA }
    : { caminho: 'link', contaId: resposta.contaId }
}
