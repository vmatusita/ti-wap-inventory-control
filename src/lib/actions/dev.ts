'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { conferirEmpresaDoRender, exigirDev } from '@/lib/auth/acesso'
import { registrarEventoAdmin } from '@/lib/auditoria-registro'
import { registrarFalha } from '@/lib/observabilidade'
import { traduzErroBanco } from '@/lib/actions/erros'
import { casa, FRASES_DO_AUTH } from '@/lib/supabase/erros-do-banco'
import { dominiosDaEmpresa, emailDoUsuario, getEstadoUsuario, idsDeAdminsAtivos } from '@/lib/queries/admin'
import { rodarChecagens, rodarChecagensDeDiagnostico, type Checagem } from '@/lib/queries/dev'
import { chamarRpc } from '@/lib/supabase/rpc'
import { BAN_INDEFINIDO } from '@/lib/auth/conta-compartilhada'
import {
  criarAlterarEmailUsuarioSchema,
  apagarUsuarioSchema,
  encerrarSessoesSchema,
  validarExclusaoDeUsuario,
} from '@/lib/validators/admin'

// Server Actions da GESTÃO AVANÇADA de usuários e da área /dev (F22) — o que o cargo
// Administrador NÃO tem. Todas começam por `exigirDev`.
//
// ⚠ ARQUIVO 'use server': só pode EXPORTAR funções async. Nada de `export const`,
// `export type { X }` ou `export *` — o incidente F13 (um `export type {}` num módulo
// 'use server') matou TODA a escrita em produção por horas. Tipo se exporta pelo alias
// INLINE (`export type X = Y`) ou, como aqui, não se exporta: o diálogo infere por
// `ReturnType`. O guarda `src/lib/use-server-exports.test.ts` derruba `npm test` se alguém
// esquecer.
//
// ⚠ A GUARDA `exigirDev` NÃO É A SEGURANÇA — é a MENSAGEM em pt-BR. A trava está nas RPCs da
// migration 0074 (`apagar_usuario`, `encerrar_sessoes_usuario`, que exigem `e_dev()` por
// dentro) e na rede `profiles_guarda_dev` da 0073. Se esta guarda sumisse por engano, o banco
// continuaria recusando — só que com SQLSTATE cru.

type DevResult = { ok: true; aviso?: string } | { ok: false; erro: string }

// ---------------------------------------------------------------------------
// 1. Alterar o e-mail de login
// ---------------------------------------------------------------------------
// DECISÃO (registrada em docs/DECISOES.md): aplica DIRETO, com `email_confirm: true`, em vez
// de disparar um link de confirmação. Motivos: (a) o projeto não tem SMTP próprio — o e-mail
// embutido do Supabase é limitado a ~2/hora e "só para testes", e foi por isso que o convite
// virou link copiável na F6; (b) exigir confirmação deixaria a conta em LIMBO (e-mail novo
// pendente, antigo já não serve) sem ninguém para resolver; (c) quem executa é o cargo dev,
// agindo sobre uma conta corporativa, e a mudança fica na trilha com o valor de antes e o de
// depois — reverter é trocar de novo.
//
// O DOMÍNIO: o schema confere a lista do TS (a conveniência), e o BANCO confere a lista DESTA empresa
// (`conferir_troca_de_email`, F69 — 0220): o gatilho `handle_new_user` só cobre INSERT em auth.users, e trocar o
// e-mail de uma conta existente é UPDATE — ele não dispara (e a F69 decidiu não pôr gatilho de UPDATE em auth.users:
// ele só saberia "alguma empresa aceita", e a recusa dele chegaria como um 500 genérico do Auth, sem a frase).
// F69 — A CONTA COMPARTILHADA: a conta que também é de OUTRA empresa só a plataforma troca (a mesma regra que apagar e
// encerrar sessões já seguem, 0189). O banco decide ANTES; o Auth só é chamado depois do "pode".
export async function alterarEmailUsuario(input: {
  usuarioId: string
  email: string
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado. */
  empresaDoRender: string
}): Promise<DevResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const empresa = aut.empresaId // F70: a escolhida, lida UMA vez pela guarda (destino S)

  // F70C: o e-mail novo confere pela lista DA EMPRESA ESCOLHIDA, lida do banco (D8) — nunca a do formulário. Falha fechada.
  let dominios: string[]
  try {
    dominios = await dominiosDaEmpresa(aut.empresaId)
  } catch (err) {
    registrarFalha({ escopo: 'dev.alterar-email-dominios', erro: err, operador: aut.uid })
    return { ok: false, erro: 'Não foi possível ler os domínios de e-mail aceitos por esta empresa agora. Recarregue a página.' }
  }
  const parsed = criarAlterarEmailUsuarioSchema(dominios).safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId, email } = parsed.data

  const antes = await emailDoUsuario(empresa, usuarioId)
  if (antes && antes.toLowerCase() === email) {
    return { ok: true }   // já é esse e-mail; não é erro nem evento
  }

  const { error: recusa } = await chamarRpc(supabase, 'conferir_troca_de_email', {
    p_empresa: empresa,
    p_alvo: usuarioId,
    p_email: email,
  })
  if (recusa) {
    // as recusas do banco já são frases pt-BR (42501 cargo/outra empresa, 22023 domínio, 23505 e-mail em uso)
    if (['42501', '22023', '23505', 'P0002'].includes(recusa.code ?? '')) return { ok: false, erro: recusa.message }
    registrarFalha({ escopo: 'dev.alterar-email-conferir', erro: recusa, operador: aut.uid })
    return { ok: false, erro: 'Não foi possível conferir a troca de e-mail agora. Tente de novo em instantes.' }
  }

  const admin = createAdminClient()
  const r = await admin.auth.admin.updateUserById(usuarioId, { email, email_confirm: true })

  if (r.error) {
    const msg = r.error.message.toLowerCase()
    // O Auth responde com variações de "already been registered" quando o endereço está em
    // uso por OUTRA conta. Sem esta tradução, o dev veria a mensagem crua em inglês.
    if (casa(msg, FRASES_DO_AUTH.contaJaExisteOuDuplicada)) {
      return { ok: false, erro: 'Já existe uma conta com esse e-mail.' }
    }
    registrarFalha({ escopo: 'dev.alterar-email', erro: r.error, operador: aut.uid })
    return { ok: false, erro: 'Não foi possível alterar o e-mail. Tente de novo em instantes.' }
  }

  await registrarEventoAdmin({
    empresa, // F67C/F70: a MESMA da RPC de conta (a escolhida)
    acao: 'email_alterado',
    autor: aut.uid,
    alvo: email,
    detalhe: { de: antes, para: email },
  })
  revalidatePath('/admin/usuarios')
  return { ok: true }
}

// ---------------------------------------------------------------------------
// 2. Apagar a conta (arquiva o perfil, remove a conta de login)
// ---------------------------------------------------------------------------
// A SEQUÊNCIA IMPORTA e é de FALHA SEGURA:
//   1º  RPC `apagar_usuario` → marca `excluido_em` + `ativo = false` e limpa os vínculos.
//       A partir daqui a pessoa fica sem cargo em empresa alguma (`papel_na_empresa` NULL, `empresas_do_membro()`
//       vazio) e não lê nem escreve mais nada, no request seguinte (0073).
//   2º  `auth.admin.deleteUser` → remove a conta, o que impede login novo e LIBERA o e-mail
//       para um convite futuro.
// Se o 2º falhar, o estado resultante NEGA acesso e a action avisa. O inverso (apagar no Auth
// primeiro) deixaria, em caso de falha no 1º, um perfil vivo sem conta — o pior dos dois.
//
// ⚠ O perfil NÃO é apagado da tabela: dez FKs de histórico apontam para ele e é dele que sai
// o "Quem fez" de toda movimentação, anotação e termo antigos. Ver o cabeçalho da 0073.
export async function apagarUsuario(input: {
  usuarioId: string
  confirmacao: string
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado (a confirmação mostra o nome dela). */
  empresaDoRender: string
}): Promise<DevResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const empresa = aut.empresaId // F70: a escolhida, lida UMA vez pela guarda (destino S)

  const parsed = apagarUsuarioSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId, confirmacao } = parsed.data

  let estado, adminsAtivosIds, email
  try {
    ;[estado, adminsAtivosIds, email] = await Promise.all([
      getEstadoUsuario(empresa, usuarioId),
      idsDeAdminsAtivos(empresa),
      emailDoUsuario(empresa, usuarioId),
    ])
  } catch (err) {
    // FALHA FECHADA, como em `carregarAlvo` de actions/admin.ts: sem saber quantas contas de
    // nível administrador sobram, recusa em vez de supor.
    registrarFalha({ escopo: 'dev.apagar-usuario-alvo', erro: err, operador: aut.uid })
    return {
      ok: false,
      erro: 'Não foi possível conferir a situação desta conta. Tente de novo em instantes.',
    }
  }
  if (!estado) {
    return { ok: false, erro: 'Usuário não encontrado. Atualize a página e tente de novo.' }
  }

  const recusa = validarExclusaoDeUsuario({
    autorId: aut.uid,
    autorPapel: aut.papel,
    alvo: { id: estado.id, papel: estado.papel, ativo: estado.ativo },
    alvoEmail: email,
    confirmacao,
    adminsAtivosIds,
  })
  if (recusa) return { ok: false, erro: recusa }

  // 1º — o banco. Aqui mora a trava de verdade (a RPC exige o dev DA EMPRESA — `e_dev_na`, F67).
  const { error: erroRpc } = await chamarRpc(supabase, 'apagar_usuario', {
    p_empresa: empresa,
    p_alvo: usuarioId,
  })
  if (erroRpc) return { ok: false, erro: traduzErroBanco(erroRpc.message, erroRpc.code) }

  // 2º — o Auth. `alvo` é o e-mail LEGÍVEL: depois desta linha ele não existe mais em lugar
  // nenhum, e a trilha é o único registro de QUEM foi apagado.
  const admin = createAdminClient()
  const del = await admin.auth.admin.deleteUser(usuarioId)
  const contaRemovida = !del.error

  await registrarEventoAdmin({
    empresa, // F67C/F70: a MESMA da RPC de conta (a escolhida)
    acao: 'usuario_apagado',
    autor: aut.uid,
    alvo: email ?? estado.nome ?? estado.id,
    detalhe: {
      papel: estado.papel,
      conta_removida_no_auth: contaRemovida ? 'ok' : 'falhou',
    },
  })

  revalidatePath('/admin/usuarios')
  revalidatePath('/dev')

  if (!contaRemovida) {
    registrarFalha({
      escopo: 'dev.apagar-usuario-auth-nao-removida',
      erro: del.error,
      operador: aut.uid,
    })

    // ⚠ ACHADO DA REVISÃO ADVERSARIAL (30/07): "tente apagar de novo" era um conselho que
    // NÃO SE PODE SEGUIR. O perfil já saiu da lista (arquivado), então não há mais linha nem
    // menu por onde repetir a ação — e a conta ficaria em auth.users VIVA e NÃO BANIDA. Como
    // o login não passa pelo cargo na empresa para autenticar (só para autorizar), a pessoa
    // continuaria conseguindo ENTRAR, ainda que sem ler nem escrever nada.
    //
    // O remédio é banir aqui, na mesma sequência: o ban é o que impede o login, e ele não
    // depende do perfil. Assim o estado degradado ainda NEGA acesso por completo, e o que
    // sobra pendente é só a liberação do e-mail — que a checagem "perfil sem conta" da /dev
    // não pega (o caso é o inverso), então o aviso precisa dizer o que fazer à mão.
    const ban = await admin.auth.admin.updateUserById(usuarioId, { ban_duration: BAN_INDEFINIDO })
    if (ban.error) {
      registrarFalha({
        escopo: 'dev.apagar-usuario-ban-emergencia',
        erro: ban.error,
        operador: aut.uid,
      })
    }

    return {
      ok: true,
      aviso: ban.error
        ? 'O acesso desta pessoa foi cortado no sistema, mas NÃO foi possível remover nem bloquear a conta de login. Bloqueie a conta pelo painel do Supabase (Authentication › Users) antes de sair desta tela.'
        : 'O acesso foi cortado e a conta de login está BLOQUEADA, mas ela não pôde ser removida — o e-mail continua preso e não pode ser convidado de novo. Remova a conta pelo painel do Supabase (Authentication › Users) para liberar o endereço.',
    }
  }
  return { ok: true }
}

// ---------------------------------------------------------------------------
// 3. Encerrar as sessões abertas
// ---------------------------------------------------------------------------
// ⚠ O LIMITE HONESTO, que a tela também diz: isto derruba a RENOVAÇÃO da sessão, não o acesso
// que já está no navegador. O token corrente continua valendo até expirar (~1h) — a mesma
// janela da desativação. Para corte imediato, o caminho é DESATIVAR o usuário, que fecha
// leitura e escrita no request seguinte.
//
// Não existe caminho pela API do Supabase para isto: `admin.signOut()` recebe um JWT (o token
// de UMA sessão), não o id de um usuário — e o servidor não tem o token de outra pessoa. Quem
// faz é a RPC `encerrar_sessoes_usuario` (0074), apagando as linhas de `auth.sessions`.
export async function encerrarSessoes(input: { usuarioId: string; empresaDoRender: string }): Promise<DevResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const empresa = aut.empresaId // F70: a escolhida, lida UMA vez pela guarda (destino S)

  const parsed = encerrarSessoesSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId } = parsed.data

  const { data, error } = await chamarRpc(supabase, 'encerrar_sessoes_usuario', {
    p_empresa: empresa,
    p_alvo: usuarioId,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }

  const quantas = typeof data === 'number' ? data : 0
  await registrarEventoAdmin({
    empresa, // F67C/F70: a MESMA da RPC de conta (a escolhida)
    acao: 'sessoes_encerradas',
    autor: aut.uid,
    alvo: (await emailDoUsuario(empresa, usuarioId)) ?? usuarioId,
    detalhe: { sessoes: quantas },
  })
  revalidatePath('/admin/usuarios')

  return {
    ok: true,
    aviso:
      quantas === 0
        ? 'Nenhuma sessão aberta foi encontrada — esta pessoa já não estava conectada.'
        : `${quantas} sessão(ões) encerrada(s). O acesso que já está aberto no navegador dela pode continuar funcionando por até cerca de 1 hora; para cortar na hora, desative o acesso.`,
  }
}

// ---------------------------------------------------------------------------
// 4. Manutenção
// ---------------------------------------------------------------------------

// Roda as checagens de integridade sob demanda (o botão da /dev). Só leitura — a lista e o
// SQL vivem em `dev_checagens_integridade()` (migration 0077); aqui só se exige o cargo.
// F70C: `diagnostico` traz as checagens FORA DO ALARME (`CHECAGENS_DE_DIAGNOSTICO`, hoje só a 14ª) — a tela as mostra à
// parte, marcadas, e elas não entram na contagem de "checagens com achados".
export async function rodarChecagensIntegridade(): Promise<
  { ok: true; checagens: Checagem[]; diagnostico: Checagem[] } | { ok: false; erro: string }
> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  try {
    const [checagens, diagnostico] = await Promise.all([rodarChecagens(), rodarChecagensDeDiagnostico()])
    return { ok: true, checagens, diagnostico }
  } catch (err) {
    registrarFalha({ escopo: 'dev.checagens-integridade', erro: err, operador: aut.uid })
    return { ok: false, erro: 'Não foi possível rodar as checagens agora.' }
  }
}

// Revalida o cache das rotas principais, por grupo. Existe para o caso em que uma tela fica
// exibindo dado velho depois de uma mexida direta no banco — o remédio que hoje só existe
// esperando o cache expirar ou fazendo um deploy novo.
//
// A lista é FECHADA: um `revalidatePath(qualquerCoisa)` vindo do cliente seria uma primitiva
// de invalidação arbitrária, e não há razão para oferecê-la.
//
// ⚠ `Object.create(null)` e não um objeto literal — achado da revisão adversarial (30/07).
// Num literal, `GRUPOS_REVALIDACAO['toString']` devolve a função herdada de Object.prototype,
// que é TRUTHY: o `if (!rotas)` não pegaria, e o `for…of` logo abaixo estouraria com
// "rotas is not iterable", trocando uma recusa limpa por um erro 500 sem tratamento. Vale para
// 'constructor', 'valueOf', '__proto__' e companhia. Sem protótipo, só existe o que se põe.
const GRUPOS_REVALIDACAO: Record<string, string[]> = Object.assign(Object.create(null), {
  acervo: ['/', '/ativos', '/movimentacoes', '/pendencias'],
  itens: ['/itens'],
  relatorios: ['/relatorios/geral', '/relatorios/gerados'],
  admin: ['/admin/usuarios', '/admin/filiais', '/admin/motivos', '/admin/itens', '/admin/kits'],
})

export async function revalidarGrupo(input: { grupo: string }): Promise<DevResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const rotas = GRUPOS_REVALIDACAO[input.grupo]
  if (!Array.isArray(rotas)) return { ok: false, erro: 'Grupo desconhecido.' }
  for (const rota of rotas) revalidatePath(rota)
  return { ok: true, aviso: `${rotas.length} rota(s) do grupo "${input.grupo}" revalidada(s).` }
}
