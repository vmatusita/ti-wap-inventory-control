// O BLOQUEIO DE LOGIN DA CONTA COMPARTILHADA (F69 · decisão 9 e 01/12-2 do Johnny).
//
// Módulo PURO. O ban do Supabase Auth é da CONTA — vale para todas as empresas em que ela entra. Desativar é da EMPRESA
// (a membership). Até a F69, desativar banía a conta e trancava a pessoa fora das outras empresas. A regra agora:
//   · desativar → o Auth só bane quando a conta ficou SEM NENHUM vínculo ativo, em empresa nenhuma;
//   · reativar ou vincular → o Auth só tira o ban quando a conta NÃO TINHA nenhum vínculo ativo (era ela que estava
//     banida pela regra; quem já entrava em outra empresa não estava);
//   · sem a resposta do banco → nada (e a falha é registrada): banir às cegas trancaria a pessoa fora das outras
//     empresas; a membership desta empresa já fechou o acesso a ela no request seguinte.
// Quem sabe "tinha"/"tem" é o banco (`definir_situacao_na_empresa` e `vincular_conta`, 0220), na mesma transação e sob a
// trava por conta (duas empresas mexendo ao mesmo tempo: a segunda vê a primeira). O app só executa.

/** O que o banco devolve junto da desativação, da reativação e do vínculo (0220). */
export type RespostaVinculos = {
  tinhaVinculoAtivo: boolean
  temVinculoAtivo: boolean
  /**
   * Só o `vincular_conta`: a conta tem vínculo ativo em OUTRA empresa, lido sob a trava por conta (0220). É o que decide,
   * sem corrida, se o link de recuperação pode sair (ele define a senha da conta inteira).
   */
  temOutraEmpresa?: boolean
}

/**
 * A linha que `vincular_conta` / `definir_situacao_na_empresa` devolveu → a resposta tipada, ou `null`.
 * ESTRITO: só vale se `tinha_vinculo_ativo` e `tem_vinculo_ativo` forem booleanos de verdade — um campo ausente,
 * trocado ou nulo vira `null` (e a decisão falha FECHADA: nada no Auth), nunca um `undefined` lido como "sem vínculo"
 * (que baniria a conta). `tem_outra_empresa`, quando presente, também tem de ser booleano.
 */
export function respostaDeVinculos(linha: unknown): RespostaVinculos | null {
  if (!linha || typeof linha !== 'object') return null
  const l = linha as Record<string, unknown>
  if (typeof l.tinha_vinculo_ativo !== 'boolean' || typeof l.tem_vinculo_ativo !== 'boolean') return null
  const base: RespostaVinculos = { tinhaVinculoAtivo: l.tinha_vinculo_ativo, temVinculoAtivo: l.tem_vinculo_ativo }
  if (l.tem_outra_empresa === undefined) return base
  if (typeof l.tem_outra_empresa !== 'boolean') return null
  return { ...base, temOutraEmpresa: l.tem_outra_empresa }
}

export type EventoDeConta = 'desativou' | 'reativou' | 'vinculou'

export type DecisaoLogin = {
  acao: 'banir' | 'desbanir' | 'nada'
  /** A resposta do banco não veio: nada foi feito no Auth, e a action registra a falha e avisa. */
  falha: boolean
}

/** Ban "para sempre" — o Auth aceita só ns/us/ms/s/m/h; 876000h = 100 anos (o idioma da documentação do Supabase). */
export const BAN_INDEFINIDO = '876000h'

export function decidirLoginNoAuth(evento: EventoDeConta, resposta: RespostaVinculos | null): DecisaoLogin {
  if (!resposta) return { acao: 'nada', falha: true }
  if (evento === 'desativou') {
    return { acao: resposta.temVinculoAtivo ? 'nada' : 'banir', falha: false }
  }
  return { acao: resposta.tinhaVinculoAtivo ? 'nada' : 'desbanir', falha: false }
}
