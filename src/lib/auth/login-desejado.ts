// O LOGIN DESEJADO E A RECONCILIAÇÃO COM O AUTH (F70C, 09/12/2026 — decisão 09/12-3 do Johnny; PLAN-F70C §2.3, D12).
//
// Módulo PURO (sem `server-only`, sem Supabase). O problema que ele fecha: a trava por conta (`conta_vinculos`, F69)
// ordena as LEITURAS do banco, mas não a ordem das chamadas ao Auth, que acontecem DEPOIS do commit. Duas ações
// concorrentes na mesma conta (A desativa, B reativa) podiam terminar com o Auth = o de quem escreveu POR ÚLTIMO, não o
// do último commit — a pessoa trancada fora de B com o vínculo ativo lá (o caso E2 do PLAN).
//
// O protocolo (`reconciliarLogin`): escreve a decisão do commit; RELÊ do banco o desejado (`login_bloqueado_desejado`,
// 0246 — o commitado, depois de todo commit anterior à releitura); se o lido difere do escrito, ou a escrita falhou,
// escreve o lido e relê de novo — no máximo MAX_ESCRITAS_LOGIN escritas. Releitura sem resposta → para e registra
// (`sem-releitura`, falha fechada: não escreve no escuro); releitura "não se mexe" (null) → para. Esgotou → registra.
// A busca exaustiva de `login-desejado.test.ts` prova a propriedade: depois que todas as ações terminam, o Auth = o
// desejado do último commit, ou alguma ação registrou a falha (e o administrador foi avisado).
//
// A REGRA do desejado é uma só, com espelho no banco (`login_bloqueio_desejado`, 0246) e na 14ª checagem
// (`dev_checagem_login_divergente`): BLOQUEADA ⇔ tem vínculo e NENHUM ativo. O resto (sem perfil, arquivado, plataforma,
// sem vínculo nenhum) é NULO: esta regra não toca o Auth dessas contas.

import type { DecisaoLogin } from '@/lib/auth/conta-compartilhada'

/** Teto de escritas no Auth por ação: 1 (a decisão) + 2 correções. */
export const MAX_ESCRITAS_LOGIN = 3

/** Escopos da trilha de falhas (`registrarFalha` → `registrarErro` na action). */
export const ESCOPO_LOGIN_BAN = 'admin.usuarios-ban'
export const ESCOPO_LOGIN_SEM_RESPOSTA = 'admin.usuarios-vinculos-sem-resposta'
export const ESCOPO_LOGIN_SEM_RELEITURA = 'admin.usuarios-login-sem-releitura'
export const ESCOPO_LOGIN_NAO_CONVERGIU = 'admin.usuarios-login-nao-convergiu'

export type EstadoDaConta = {
  perfilArquivado: boolean
  plataforma: boolean
  /** Os vínculos da conta em TODAS as empresas — encerrado conta como inativo. */
  vinculos: readonly { ativo: boolean }[]
}

/** O desejado: `true` = bloqueada, `false` = liberada, `null` = esta regra não se mexe nesta conta. */
export function loginBloqueadoDesejado(conta: EstadoDaConta | null): boolean | null {
  if (!conta) return null
  if (conta.perfilArquivado || conta.plataforma) return null
  if (conta.vinculos.length === 0) return null
  return !conta.vinculos.some((v) => v.ativo)
}

export type Releitura = { ok: false } | { ok: true; desejado: boolean | null }

export type DependenciasReconciliacao = {
  /** Escreve no Auth (`true` = bloquear). Devolve se a chamada respondeu sem erro. */
  escrever(bloquear: boolean): Promise<boolean>
  /** Relê do banco o desejado (o commitado). `{ ok: false }` = a leitura não respondeu. */
  reler(): Promise<Releitura>
  /** Registra a falha na trilha de erros (nunca lança). */
  registrarFalha(escopo: string): void
}

export type ResultadoReconciliacao = 'ok' | 'falhou' | 'mantido' | 'sem-resposta' | 'sem-releitura' | 'nao-convergiu'

export async function reconciliarLogin(
  deps: DependenciasReconciliacao,
  decisao: DecisaoLogin,
): Promise<ResultadoReconciliacao> {
  // o commit não respondeu: não se sabe o estado — nada no Auth, nem releitura (falha fechada, F69)
  if (decisao.falha) {
    deps.registrarFalha(ESCOPO_LOGIN_SEM_RESPOSTA)
    return 'sem-resposta'
  }
  // o commit não mudou o "tem algum vínculo ativo": o Auth não é desta ação
  if (decisao.acao === 'nada') return 'mantido'

  let bloquear = decisao.acao === 'banir'
  let escreveu = false
  for (let n = 1; n <= MAX_ESCRITAS_LOGIN; n++) {
    escreveu = await deps.escrever(bloquear)
    if (!escreveu) deps.registrarFalha(ESCOPO_LOGIN_BAN)

    const lido = await deps.reler()
    if (!lido.ok) {
      deps.registrarFalha(ESCOPO_LOGIN_SEM_RELEITURA)
      // a escrita desta passada também falhou: nada foi escrito — o desfecho é "falhou", não "escrito e não conferido"
      // (revisão adversarial da F70C: a trilha e o aviso diziam "foi escrito" quando nada foi)
      return escreveu ? 'sem-releitura' : 'falhou'
    }
    // a conta saiu da regra (arquivada, plataforma, sem vínculo): para aqui
    if (lido.desejado === null) return escreveu ? 'ok' : 'falhou'
    // o escrito é o desejado do commitado — e a escrita respondeu: convergiu
    if (escreveu && lido.desejado === bloquear) return 'ok'
    bloquear = lido.desejado
  }
  if (!escreveu) return 'falhou'
  deps.registrarFalha(ESCOPO_LOGIN_NAO_CONVERGIU)
  return 'nao-convergiu'
}
