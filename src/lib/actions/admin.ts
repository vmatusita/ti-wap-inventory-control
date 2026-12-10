'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { conferirEmpresaDoRender, exigirAdmin, exigirDev } from '@/lib/auth/acesso'
import { empresaDaFilial } from '@/lib/escopo/empresa-da-filial'
import type { Autorizacao, DbClient } from '@/lib/auth/acesso'
import { PAPEL_ROTULO } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'
import { registrarEventoAdmin } from '@/lib/auditoria-registro'
import { registrarFalha } from '@/lib/observabilidade'
import { traduzErroBanco, type ActionResult } from '@/lib/actions/erros'
import { casa, casaConstraint, FRASES_DO_AUTH, FRASES_DO_MOTOR, MSG_SQL } from '@/lib/supabase/erros-do-banco'
import { chamarRpc } from '@/lib/supabase/rpc'
import { getSaldosItens } from '@/lib/queries/itens'
import {
  contaPorEmail,
  dominiosDaEmpresa,
  emailDoUsuario,
  getEstadoUsuario,
  idsDeAdminsAtivos,
  listarVocabularioDeUnidades,
  loginBloqueadoDesejadoNoBanco,
} from '@/lib/queries/admin'
import type { EstadoUsuario } from '@/lib/queries/admin'
import {
  decidirConvite,
  decidirLinkDeAcesso,
  MSG_VINCULADO_SEM_LINK,
  MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU,
  ErroDeBuscaDeConta,
  type DecisaoComLink,
  type RespostaConta,
} from '@/lib/auth/convite'
import {
  BAN_INDEFINIDO,
  decidirLoginNoAuth,
  respostaDeVinculos,
  type DecisaoLogin,
  type RespostaVinculos,
} from '@/lib/auth/conta-compartilhada'
import { reconciliarLogin, type ResultadoReconciliacao } from '@/lib/auth/login-desejado'
import { msgDominioNaoAceito, textoDosDominios } from '@/lib/auth/dominios-texto'
import { encontrarDonoDoTermo, mensagemColisaoNomeFilial } from '@/lib/unidades/dono-do-termo'
import {
  criarConviteSchema,
  criarConvidarUsuarioSchema,
  definirStatusUsuarioSchema,
  dominioSchema,
  tirarDaEmpresaSchema,
  editarUsuarioSchema,
  filialSchema,
  atualizarFilialSchema,
  motivoSchema,
  atualizarMotivoSchema,
  validarStatusDeUsuario,
  validarTrocaDePapel,
} from '@/lib/validators/admin'

// F21 — TODA action deste arquivo exige ADMIN. Antes havia uma guarda local
// `exigirOperador()` que só perguntava "existe sessão?": qualquer logado convidava usuário,
// criava filial e editava o vocabulário de motivos. A guarda agora é `exigirAdmin`
// (src/lib/auth/acesso.ts), que lê o cargo NA EMPRESA ESCOLHIDA pela mesma fonte que a RLS usa
// (`papel_na_empresa`, por dentro do contexto da sessão), então a mensagem amigável e a recusa do
// Postgres nunca divergem.
//
// ⚠ A trava de verdade são as policies por conjunto `empresas_de_admin()` (filiais: 0255; motivos:
// 0254) e o service role (usuários). Se esta guarda for removida por engano, o banco continua
// recusando — mas com SQLSTATE cru em vez de frase em pt-BR.

// Origin da requisição para montar o link de convite. Em produção (Vercel) o
// header `origin` costuma vir vazio na Server Action same-origin — caímos no
// `host`. localhost/127.* usam http (dev); o resto, https.
function origemDaRequisicao(h: Headers): string | null {
  const origin = h.get('origin')
  if (origin) return origin
  const host = h.get('host')
  if (!host) return null
  const proto = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https'
  return `${proto}://${host}`
}

// Monta o link que o admin envia manualmente. Aponta para a página /auth/confirm
// (intersticial: só faz verifyOtp no CLIQUE do usuário, nunca no GET — protege o
// token de uso único contra prefetch de link do WhatsApp/Teams/Outlook). NÃO usa o
// action_link do Supabase, então independe da allowlist de Redirect URLs. `type`
// invite/recovery cai em /auth/definir-senha (ver src/app/auth/confirm/page.tsx).
function linkConfirmacao(
  origem: string,
  hashedToken: string,
  tipo: 'invite' | 'recovery',
): string {
  const url = new URL('/auth/confirm', origem)
  url.searchParams.set('token_hash', hashedToken)
  url.searchParams.set('type', tipo)
  return url.toString()
}

// ---- Convite (F69: o VÍNCULO nasce do convite, na empresa da operação) ----
// Gera um LINK em vez de mandar e-mail pelo Supabase. O e-mail embutido do Supabase é limitado a ~2/hora e "só para
// testes"; subir esse teto exigiria SMTP próprio (⇒ domínio verificado, que não temos). `generateLink` cria o usuário e
// devolve o token SEM disparar e-mail — o admin copia o link e envia por WhatsApp/Teams/e-mail (custo R$ 0).
//
// F69 (01/12/2026) — QUEM DECIDE O CAMINHO É O BANCO. Antes de qualquer chamada ao Auth, a busca por empresa
// (`contaPorEmail` → `conta_por_email`, migration 0219) responde de quem é o e-mail; o módulo puro
// `src/lib/auth/convite.ts` decide (a tabela-verdade do PLAN-F69 §4):
//   · conta nova, domínio aceito AQUI → o link de CONVITE (cria a conta) e o vínculo nesta empresa (`vincular_conta`);
//   · conta só de OUTRA empresa → o vínculo nesta empresa e NENHUM link — a pessoa entra com a senha que já usa
//     (decisão 01/12-1 do Johnny: o link de recuperação define a senha da conta INTEIRA, de todas as empresas);
//   · conta sem vínculo nenhum (convite que falhou no meio) → o vínculo e o link de recuperação;
//   · conta desta empresa → o link de recuperação (o reenvio de sempre, cargo intocado) — RECUSADO se a conta também é
//     de outra empresa, salvo a plataforma (01/12-1), e para alvo dev, salvo dev desta empresa (F22);
//   · a busca falhou → RECUSA (falha fechada).
//
// `type` NÃO exportado de propósito: arquivo 'use server' só pode EXPORTAR funções async (regra do Next). O dialog
// infere o retorno via ReturnType — não importa o tipo.
//
// `aviso`: o convite deu certo mas algo secundário não — a conta existe e o link vale, só o vínculo não foi gravado.
// `semLink` (F69): o acesso foi liberado SEM link — a pessoa já tinha conta (em outra empresa); `linkPendente`: o acesso foi
// gravado, mas o Auth não produziu o link (use "Gerar novo link de acesso").
// `vinculado` (F69): a conta já existia e o cargo e as filiais pedidos foram gravados AGORA neste convite.
type ConviteResult =
  | { ok: true; link: string; reenvio: boolean; aviso?: string; vinculado?: boolean }
  | { ok: true; semLink: true; mensagem: string; aviso?: string; linkPendente?: boolean }
  | { ok: false; erro: string }
type LinkResult = { ok: true; link: string; reenvio: boolean; aviso?: string } | { ok: false; erro: string }

export async function convidarUsuario(input: {
  email: string
  papel: PapelUsuario
  filiais: number[]
  /** F70 (decisão 5) — a empresa com que o formulário foi DESENHADO; a guarda a compara com a da sessão. */
  empresaDoRender: string
}): Promise<ConviteResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }

  // F70C: a lista de domínios DA EMPRESA DA SESSÃO, lida do banco — nunca a do formulário (D8). Falha fechada.
  let dominios: string[]
  try {
    dominios = await dominiosDaEmpresa(aut.empresaId)
  } catch (err) {
    return falhaAoLerDominios(aut, err)
  }
  const textoDominios = textoDosDominios(dominios)

  // Mesmo schema do formulário (mínimo 1 filial para Operador vem de `validarVinculosDoPapel`), montado com a lista da
  // empresa: a validação do cliente é conveniência, esta é a que vale.
  const parsed = criarConvidarUsuarioSchema(dominios).safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { email, papel, filiais } = parsed.data

  // F69B: pedir o cargo dev já não chega aqui (o `papelSchema` só aceita `CARGOS_CONCEDIVEIS`) e `decidirConvite`
  // recusa de novo; o banco também (0228).

  const empresa = aut.empresaId // F70: a ESCOLHIDA da sessão, lida UMA vez pela guarda (destino S)

  // A busca NO BANCO, antes de qualquer link. Falha FECHADA: sem resposta, a decisão recusa.
  let resposta: RespostaConta | null
  try {
    resposta = await contaPorEmail(empresa, email)
  } catch (err) {
    // a frase do próprio banco (duas contas com o e-mail; e-mail inválido) chega ao admin
    if (err instanceof ErroDeBuscaDeConta) return { ok: false, erro: err.message }
    registrarFalha({ escopo: 'admin.usuarios-email-convite', erro: err, operador: aut.uid })
    resposta = null
  }
  const decisao = decidirConvite(resposta, papel, textoDominios)
  if (decisao.caminho === 'recusar') return { ok: false, erro: decisao.mensagem }

  // A origem do link ANTES de qualquer efeito (vínculo, Auth): sem ela nada seria entregável, e o vínculo não deve
  // ficar gravado por uma chamada que vai falhar por isso. O vínculo sem link não precisa dela.
  const origem = origemDaRequisicao(await headers())
  if (!origem && decisao.caminho !== 'vincular-sem-link') {
    return { ok: false, erro: 'Não foi possível montar o link (endereço do site ausente).' }
  }

  const admin = createAdminClient()

  // Conta que já existe e ainda não é DESTA empresa: o vínculo primeiro (cargo + filiais pedidos) e, se a conta não
  // tinha vínculo ativo em empresa nenhuma, o bloqueio de login sai (decisão 01/12-2).
  if (decisao.caminho === 'vincular-sem-link' || decisao.caminho === 'vincular-e-link') {
    const v = await vincularNaEmpresa(supabase, empresa, decisao.contaId, papel, filiais, textoDominios)
    if (!v.ok) return { ok: false, erro: v.erro }
    const decisaoLogin = decidirLoginNoAuth('vinculou', v.resposta)
    const login = await aplicarLoginNoAuth(admin, empresa, decisao.contaId, decisaoLogin, aut.uid)
    const avisoLogin = loginPendente(login) ? MSG_DESBLOQUEIO_PENDENTE : undefined

    // O link de recuperação define a senha da conta INTEIRA: só sai se o banco, SOB A TRAVA da conta, disse que ela NÃO
    // tem vínculo ativo em outra empresa (a leitura da busca pode ter envelhecido). Sem a resposta, não sai.
    const semLinkPorOutraEmpresa = decisao.caminho === 'vincular-e-link' && v.resposta?.temOutraEmpresa !== false
    if (decisao.caminho === 'vincular-sem-link' || semLinkPorOutraEmpresa) {
      await registrarEventoAdmin({
        empresa, // F67C/F70: a empresa ALVO (a escolhida, lida pela guarda)
        acao: 'convite_gerado',
        autor: aut.uid,
        alvo: email,
        detalhe: { papel, filiais, sem_link: true, conta_existente: true, login_no_auth: login, link_gerado: false },
      })
      revalidatePath('/admin/usuarios')
      return {
        ok: true,
        semLink: true,
        mensagem: decisao.nuncaEntrou ? MSG_VINCULADO_SEM_LINK_NUNCA_ENTROU : MSG_VINCULADO_SEM_LINK,
        ...(avisoLogin ? { aviso: avisoLogin } : {}),
      }
    }

    // vincular-e-link: o acesso JÁ foi gravado. O link é o que falta — e a trilha sai de qualquer jeito.
    const r = await gerarLinkDeRecuperacao(admin, origem!, email, aut, decisao)
    await registrarEventoAdmin({
      empresa,
      acao: 'convite_gerado',
      autor: aut.uid,
      alvo: email,
      detalhe: { papel, filiais, conta_existente: true, vinculada_agora: true, login_no_auth: login, link_gerado: r !== null },
    })
    revalidatePath('/admin/usuarios')
    if (r) {
      return { ...r, vinculado: true, ...(avisoLogin || r.aviso ? { aviso: [r.aviso, avisoLogin].filter(Boolean).join(' ') } : {}) }
    }
    return {
      ok: true,
      semLink: true,
      linkPendente: true,
      mensagem:
        'O acesso a esta empresa foi liberado com o cargo e as filiais escolhidos, mas não foi possível gerar o link agora. Use "Gerar novo link de acesso" na lista de usuários.',
      ...(avisoLogin ? { aviso: avisoLogin } : {}),
    }
  }

  // Conta desta empresa: o link de RECUPERAÇÃO (reenvio, cargo intocado).
  if (decisao.caminho === 'link') {
    const r = await gerarLinkDeRecuperacao(admin, origem!, email, aut, decisao)
    if (r) return r
    return { ok: false, erro: 'Não foi possível gerar o link de acesso agora. Tente de novo em instantes.' }
  }

  // Conta NOVA: o convite cria a conta em auth.users (o gatilho handle_new_user cria o perfil e barra, no banco, o
  // e-mail de domínio que nenhuma empresa aceita); o VÍNCULO nesta empresa vem logo depois, pela RPC.
  const convite = await admin.auth.admin.generateLink({
    type: 'invite',
    email,
    options: { redirectTo: `${origem}/auth/confirm` },
  })
  if (convite.error || !convite.data.properties) {
    const msg = (convite.error?.message ?? '').toLowerCase()
    if (casa(msg, MSG_SQL.dominioRestrito)) return { ok: false, erro: msgDominioNaoAceito(textoDominios) }
    // a conta nasceu entre a busca e o convite (outra aba, outro admin): de novo, a busca cai no caminho certo
    if (casa(msg, FRASES_DO_AUTH.contaJaExiste)) {
      return { ok: false, erro: 'Esta conta acabou de ser criada no sistema. Convide de novo para liberar o acesso.' }
    }
    return { ok: false, erro: 'Não foi possível gerar o link de convite. Tente de novo.' }
  }

  // O cargo NUNCA vem de `raw_user_meta_data` (o próprio usuário edita o metadata dele — ADR-002 §5): o vínculo grava
  // o cargo e as filiais pela RPC, com a sessão de quem convida.
  const v = await vincularNaEmpresa(supabase, empresa, convite.data.user.id, papel, filiais, textoDominios)
  await registrarEventoAdmin({
    empresa, // F67C/F70: a empresa ALVO (a escolhida, lida pela guarda)
    acao: 'convite_gerado',
    autor: aut.uid,
    alvo: email,
    // A trilha guarda o que foi PEDIDO e se a gravação pegou — assim um usuário que aparecer depois com cargo diferente
    // do convite tem explicação na própria trilha.
    detalhe: { papel, filiais, cargo_gravado: v.ok, vinculos_gravados: v.ok },
  })
  revalidatePath('/admin/usuarios')
  return {
    ok: true,
    reenvio: false,
    link: linkConfirmacao(origem!, convite.data.properties.hashed_token, 'invite'),
    ...(v.ok
      ? {}
      : {
          // Verdadeiro nos dois estados do banco (o gatilho pode já ter criado um vínculo padrão, ou nenhum): o que se
          // pediu NÃO foi gravado, e o que a pessoa tem até lá é o padrão ou nada.
          aviso: `A conta foi criada e o link abaixo vale, mas o cargo e as filiais pedidos NÃO foram gravados: ${v.erro} Abra "Editar" na lista de usuários para definir (se a pessoa aparecer lá) ou convide de novo o mesmo e-mail. Até lá ela pode ter só o acesso padrão ou nenhum.`,
        }),
  }
}

// F70C — a lista de domínios da empresa da sessão não veio (convite, link de acesso). FALHA FECHADA: recusa — supor
// "vazia" recusaria todo e-mail com a frase errada; supor a da WAP seria o espelho que a F70C tirou do caminho.
function falhaAoLerDominios(aut: Extract<Autorizacao, { ok: true }>, err: unknown): { ok: false; erro: string } {
  registrarFalha({ escopo: 'admin.usuarios-dominios', erro: err, operador: aut.uid })
  return { ok: false, erro: 'Não foi possível ler os domínios de e-mail aceitos por esta empresa agora. Recarregue a página.' }
}

const MSG_DESBLOQUEIO_PENDENTE =
  'O acesso foi liberado, mas o bloqueio de login da conta pode não ter sido removido. Se a pessoa não conseguir entrar, desative e reative o acesso dela na lista de usuários para refazer o desbloqueio.'

// O VÍNCULO nesta empresa (F69, `vincular_conta` — 0220), com a SESSÃO de quem convida: o banco confere a empresa, o
// cargo de quem pede, o domínio DESTA empresa, as filiais e se a pessoa já é membro; e responde, sob a trava por conta,
// se ela tinha vínculo ativo em alguma empresa (o insumo do desbloqueio de login).
async function vincularNaEmpresa(
  supabase: DbClient,
  empresa: string,
  contaId: string,
  papel: PapelUsuario,
  filiais: readonly number[],
  textoDominios: string,
): Promise<{ ok: true; resposta: RespostaVinculos | null } | { ok: false; erro: string }> {
  const { data, error } = await chamarRpc(supabase, 'vincular_conta', {
    p_empresa: empresa,
    p_alvo: contaId,
    p_papel: papel,
    p_filiais: [...filiais],
  })
  if (error) {
    // 22023 (domínio que esta empresa não aceita) e 23505 (já é membro) trazem a frase pt-BR do banco
    if (error.code === '22023' && casa(error.message, ['domínio', 'dominio'])) return { ok: false, erro: msgDominioNaoAceito(textoDominios) }
    if (error.code === '23505') return { ok: false, erro: error.message }
    return { ok: false, erro: traduzErroDeGestao(error.message, error.code) }
  }
  // estrito: campo ausente/não booleano → null (a decisão falha fechada); nunca um undefined lido como "sem vínculo"
  return { ok: true, resposta: respostaDeVinculos(Array.isArray(data) ? data[0] : null) }
}

// O BLOQUEIO DE LOGIN no Supabase Auth — o ÚNICO lugar deste arquivo que o altera, e só com a decisão do módulo
// `conta-compartilhada.ts` (tirada da resposta do banco). O ban é da CONTA (todas as empresas): entra só quando ela fica
// sem vínculo ativo em empresa nenhuma, e sai só quando ela não tinha nenhum (01/12-2). Sem resposta, nada.
//
// F70C (decisão 09/12-3, PLAN-F70C D12) — RECONCILIADO: a trava por conta ordena as leituras do banco, não as chamadas ao
// Auth (que vêm depois do commit). Duas ações concorrentes na mesma conta podiam deixar o Auth com a escrita de quem chegou
// por último, não com o desejado do último commit. Agora cada escrita é seguida da RELEITURA do desejado no banco
// (`login_bloqueado_desejado`, com a sessão de quem agiu); divergiu, escreve o lido — até MAX_ESCRITAS_LOGIN. A releitura
// que não responde PARA (nada no escuro) e fica registrada. A prova é a busca exaustiva de `login-desejado.test.ts`.
type ResultadoLogin = ResultadoReconciliacao

const MENSAGEM_DA_FALHA: Readonly<Record<string, string>> = {
  'admin.usuarios-vinculos-sem-resposta':
    'o banco não respondeu se a conta ainda tem vínculo ativo — o bloqueio de login não foi alterado',
  'admin.usuarios-login-sem-releitura':
    'o bloqueio de login foi escrito, mas a releitura do desejado não respondeu — a reconciliação parou sem confirmar',
  'admin.usuarios-login-nao-convergiu':
    'o desejado do login mudou a cada releitura até o teto de escritas — a reconciliação parou sem convergir',
}

async function aplicarLoginNoAuth(
  admin: ReturnType<typeof createAdminClient>,
  empresa: string,
  usuarioId: string,
  decisao: DecisaoLogin,
  autorUid: string,
): Promise<ResultadoLogin> {
  // o commit não mudou o "tem algum vínculo ativo": nem escreve, nem relê
  if (!decisao.falha && decisao.acao === 'nada') return 'mantido'
  let ultimoErro: unknown = null
  return reconciliarLogin(
    {
      async escrever(bloquear) {
        const r = await admin.auth.admin.updateUserById(usuarioId, {
          ban_duration: bloquear ? BAN_INDEFINIDO : 'none',
        })
        ultimoErro = r.error ?? null
        return !r.error
      },
      reler: () => loginBloqueadoDesejadoNoBanco(empresa, usuarioId),
      registrarFalha(escopo) {
        const erro =
          escopo === 'admin.usuarios-ban' && ultimoErro ? ultimoErro : new Error(MENSAGEM_DA_FALHA[escopo] ?? escopo)
        registrarFalha({ escopo, erro, operador: autorUid })
      },
    },
    decisao,
  )
}

/** O login ficou por confirmar (o aviso ao administrador): a escrita falhou, o banco não respondeu ou não convergiu. */
function loginPendente(login: ResultadoLogin): boolean {
  return login === 'falhou' || login === 'sem-resposta' || login === 'sem-releitura' || login === 'nao-convergiu'
}

// Link de RECUPERAÇÃO para uma conta que já existe (a mesma tela de definir senha). Dois chamadores: o convite (conta
// desta empresa, ou sem vínculo nenhum) e o "Gerar novo link de acesso" da linha. Só aceita uma DECISÃO do módulo
// `convite.ts` que leve a link (o tipo `DecisaoComLink`): ninguém chega aqui sem a resposta do banco. Devolve `null`
// quando o Auth não produziu o link — quem chama decide a mensagem.
//
// REENVIO NÃO MEXE EM CARGO. Deliberado: sobrescrever o cargo por esse caminho burlaria as travas de autoproteção
// (bastaria "reconvidar" o último admin como consulta). Trocar cargo é `editarUsuario`, que confere as travas.
async function gerarLinkDeRecuperacao(
  admin: ReturnType<typeof createAdminClient>,
  origem: string,
  email: string,
  aut: Extract<Autorizacao, { ok: true }>,
  decisao: DecisaoComLink,
): Promise<{ ok: true; link: string; reenvio: true; aviso?: string } | null> {
  const recovery = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${origem}/auth/confirm` },
  })
  if (recovery.error || !recovery.data.properties) return null
  // a conta DESATIVADA é a armadilha: o link é gerado e a pessoa até define a senha, mas não entra nesta empresa
  const aviso = decisao.caminho === 'link' ? decisao.aviso : undefined
  await registrarEventoAdmin({
    empresa: aut.empresaId, // F67C/F70: a MESMA da RPC de conta (a escolhida)
    acao: 'convite_reenviado',
    autor: aut.uid,
    alvo: email,
    detalhe: aviso ? { conta_desativada: true } : decisao.caminho === 'vincular-e-link' ? { vinculada_agora: true } : null,
  })
  revalidatePath('/admin/usuarios')
  return {
    ok: true,
    reenvio: true,
    link: linkConfirmacao(origem, recovery.data.properties.hashed_token, 'recovery'),
    ...(aviso ? { aviso } : {}),
  }
}

// F29/ADM-02b — "Gerar novo link de acesso" na PRÓPRIA LINHA do usuário. O caminho é o mesmo do reenvio (link de
// recuperação, cargo intocado), com o e-mail da linha — e a MESMA decisão por banco: quem abre um link de recuperação
// DEFINE A SENHA daquela conta, então a conta de outra empresa só a plataforma, e a dev só um dev desta empresa
// (`decidirLinkDeAcesso`). Falha FECHADA: sem a resposta do banco, recusa.
export async function gerarLinkDeAcesso(input: { email: string; empresaDoRender: string }): Promise<LinkResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }

  // F70C: o e-mail confere pela lista DA EMPRESA DA SESSÃO, lida do banco (D8)
  let dominios: string[]
  try {
    dominios = await dominiosDaEmpresa(aut.empresaId)
  } catch (err) {
    return falhaAoLerDominios(aut, err)
  }
  const parsed = criarConviteSchema(dominios).safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'E-mail inválido.' }
  }
  const { email } = parsed.data

  let resposta: RespostaConta | null
  try {
    resposta = await contaPorEmail(aut.empresaId, email)
  } catch (err) {
    if (err instanceof ErroDeBuscaDeConta) return { ok: false, erro: err.message }
    registrarFalha({ escopo: 'admin.usuarios-email-acesso', erro: err, operador: aut.uid })
    resposta = null
  }
  const decisao = decidirLinkDeAcesso(resposta)
  if (decisao.caminho === 'recusar') return { ok: false, erro: decisao.mensagem }

  const origem = origemDaRequisicao(await headers())
  if (!origem) {
    return { ok: false, erro: 'Não foi possível montar o link (endereço do site ausente).' }
  }

  const r = await gerarLinkDeRecuperacao(createAdminClient(), origem, email, aut, decisao)
  if (!r) {
    return {
      ok: false,
      erro: 'Não foi possível gerar o link de acesso agora. Tente de novo em instantes.',
    }
  }
  return r
}

// ---- Cargo e vínculos: a gravação (RPC, com o client de SESSÃO) ----
//
// ⚠ F22 — MUDANÇA DE FUNDO. Até a F21 estas duas gravações eram feitas com o SERVICE ROLE
// (`createAdminClient`), que passa por fora de toda policy: a única coisa entre um admin e a
// escrita era o `if` desta action. Isso é aceitável enquanto ninguém precisa ser protegido de
// um admin — e deixou de ser quando nasceu o cargo `dev`, que por definição não pode ser
// alterado por quem está abaixo dele.
//
// Agora quem grava são as RPCs `security definer` da migration 0074, chamadas com o client de
// SESSÃO: a decisão "quem pode?" roda no Postgres, com `auth.uid()` real, e vale para
// qualquer chamador — esta action, um script, ou um curl com o token de um admin. A rede
// `profiles_guarda_dev` (0073) recusa qualquer caminho que não passe por elas, service role
// incluído.
//
// As guardas puras (`validarTrocaDePapel`/`validarStatusDeUsuario`) continuam existindo e
// rodando ANTES — elas dão a frase em pt-BR. As duas camadas concordam por construção porque
// decidem pelos mesmos predicados; `supabase/tests/cargo_dev.sql` é a rede que denuncia
// divergência.
type GravacaoCargo = {
  erro: string | null
  papelGravado: boolean
  vinculosGravados: boolean
}

// A RPC levanta P0002 com "Usuário não encontrado" quando o perfil ainda não existe. A
// tradução genérica não diria o que o admin precisa ouvir nesse caso específico.
function traduzErroDeGestao(mensagem: string, codigo?: string): string {
  if (casa(mensagem, MSG_SQL.naoEncontrado)) {
    return 'Este usuário ainda não tem perfil no sistema (ele aparece depois do primeiro acesso).'
  }
  return traduzErroBanco(mensagem, codigo)
}

async function aplicarCargoEVinculos(
  supabase: DbClient,
  empresa: string,
  usuarioId: string,
  papel: PapelUsuario,
  filiais: readonly number[],
): Promise<GravacaoCargo> {
  const { error: erroPapel } = await chamarRpc(supabase, 'definir_papel_usuario', {
    p_empresa: empresa,
    p_alvo: usuarioId,
    p_papel: papel,
  })
  if (erroPapel) {
    return {
      erro: traduzErroDeGestao(erroPapel.message, erroPapel.code),
      papelGravado: false,
      vinculosGravados: false,
    }
  }

  // Apaga e regrava em vez de calcular diferença (a RPC faz isso por dentro): a tabela é
  // minúscula e o estado final é o que a tela mostra, sem meio-caminho possível.
  //
  // Para dev, admin e consulta `filiais` é sempre vazio (o schema recusa o contrário), então
  // a RPC LIMPA os vínculos de quem foi promovido/rebaixado. Deixá-los seria inofensivo no
  // banco (`pode_escrever_filial` ignora vínculo de nível admin e fecha para consulta), mas a
  // coluna "Filiais de escrita" passaria a exibir vínculo que não vale nada — e um dia
  // alguém acreditaria nela.
  const { error: erroVinculos } = await chamarRpc(supabase, 'definir_vinculos_usuario', {
    p_empresa: empresa,
    p_alvo: usuarioId,
    p_filiais: [...filiais],
  })
  if (erroVinculos) {
    return {
      erro: traduzErroDeGestao(erroVinculos.message, erroVinculos.code),
      papelGravado: true,
      vinculosGravados: false,
    }
  }

  return { erro: null, papelGravado: true, vinculosGravados: true }
}

// Estado ATUAL do alvo + a lista de admins ativos: os dois insumos das travas de
// autoproteção (validators/admin.ts). Lidos juntos e sempre na hora — a decisão "isto
// deixaria o sistema sem administrador?" não pode sair de cache nem do cliente.
async function carregarAlvo(
  empresa: string,
  usuarioId: string,
): Promise<{ estado: EstadoUsuario; adminsAtivosIds: string[] } | { erro: string }> {
  try {
    const [estado, adminsAtivosIds] = await Promise.all([
      getEstadoUsuario(empresa, usuarioId),
      idsDeAdminsAtivos(empresa),
    ])
    if (!estado) return { erro: 'Usuário não encontrado. Atualize a página e tente de novo.' }
    return { estado, adminsAtivosIds }
  } catch (err) {
    // FALHA FECHADA: sem conseguir contar os admins ativos, recusa a gravação. O contrário
    // (seguir e supor que sobra alguém) é justamente como se perde o último administrador.
    registrarFalha({ escopo: 'admin.usuarios-carregar-estado', erro: err })
    return {
      erro: 'Não foi possível conferir a situação atual deste usuário. Tente de novo em instantes.',
    }
  }
}

// Nome do alvo para a trilha de auditoria: o e-mail (do membro DESTA empresa, pela função do banco — F69, sem o Auth
// administrativo), senão o nome do perfil, senão o id. `alvo` é texto LEGÍVEL (comment da coluna, migration 0065) —
// quem for ler a trilha seis meses depois precisa reconhecer a pessoa.
async function alvoLegivel(empresa: string, estado: EstadoUsuario): Promise<string> {
  const email = await emailDoUsuario(empresa, estado.id).catch(() => null)
  return email ?? estado.nome?.trim() ?? estado.id
}

function mesmasFiliais(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

// ---- Editar cargo e filiais de escrita de quem já existe ----
// `aviso` = gravou o essencial mas não tudo (ver ConviteResult). O diálogo mostra em toast
// de alerta, e não de sucesso.
type UsuarioResult = { ok: true; aviso?: string } | { ok: false; erro: string }

export async function editarUsuario(input: {
  usuarioId: string
  papel: PapelUsuario
  filiais: number[]
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado. */
  empresaDoRender: string
}): Promise<UsuarioResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const empresa = aut.empresaId // F70: a escolhida, lida UMA vez pela guarda (destino S)

  const parsed = editarUsuarioSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId, papel, filiais } = parsed.data

  const ctx = await carregarAlvo(empresa, usuarioId)
  if ('erro' in ctx) return { ok: false, erro: ctx.erro }
  const { estado, adminsAtivosIds } = ctx

  const recusa = validarTrocaDePapel({
    autorId: aut.uid,
    autorPapel: aut.papel,
    alvo: { id: estado.id, papel: estado.papel, ativo: estado.ativo },
    novoPapel: papel,
    adminsAtivosIds,
  })
  if (recusa) return { ok: false, erro: recusa }

  const trocouPapel = papel !== estado.papel
  const trocouVinculos = !mesmasFiliais(filiais, estado.vinculos)
  if (!trocouPapel && !trocouVinculos) return { ok: true }

  const r = await aplicarCargoEVinculos(supabase, empresa, usuarioId, papel, filiais)

  // A trilha registra o que REALMENTE foi gravado — não o que foi pedido.
  const alvo = await alvoLegivel(empresa, estado)
  if (trocouPapel && r.papelGravado) {
    await registrarEventoAdmin({
      empresa, // F67C/F70: a MESMA da RPC de conta (a escolhida)
      acao: 'papel_alterado',
      autor: aut.uid,
      alvo,
      detalhe: { de: estado.papel, para: papel },
    })
  }
  if (r.vinculosGravados && trocouVinculos) {
    await registrarEventoAdmin({
      empresa, // F67C/F70: a MESMA da RPC de conta (a escolhida)
      acao: 'vinculos_alterados',
      autor: aut.uid,
      alvo,
      detalhe: { filiais, de: estado.vinculos },
    })
  }

  revalidatePath('/admin/usuarios')
  if (r.erro) {
    return r.papelGravado
      ? {
          ok: true,
          aviso: `O cargo foi alterado para ${PAPEL_ROTULO[papel]}, mas as filiais de escrita não: ${r.erro}`,
        }
      : { ok: false, erro: r.erro }
  }
  return { ok: true }
}

// ---- Desativar / reativar acesso ----
// F69 (01/12/2026) — desativar vale NESTA empresa (a membership); o bloqueio de login no Supabase Auth é da CONTA e
// entra só quando ela fica sem vínculo ativo em empresa nenhuma, e sai só quando ela não tinha nenhum (decisão 01/12-2
// do Johnny). Quem responde "tinha/tem" é o banco (`definir_situacao_na_empresa`, 0220), na mesma transação da troca e
// sob a trava por conta; o app só executa (`aplicarLoginNoAuth`, com a decisão de `conta-compartilhada.ts`).
export async function definirStatusUsuario(input: {
  usuarioId: string
  ativo: boolean
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado. */
  empresaDoRender: string
}): Promise<UsuarioResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const empresa = aut.empresaId // F70: a escolhida, lida UMA vez pela guarda (destino S)

  const parsed = definirStatusUsuarioSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId, ativo } = parsed.data

  const ctx = await carregarAlvo(empresa, usuarioId)
  if ('erro' in ctx) return { ok: false, erro: ctx.erro }
  const { estado, adminsAtivosIds } = ctx

  const recusa = validarStatusDeUsuario({
    autorId: aut.uid,
    autorPapel: aut.papel,
    alvo: { id: estado.id, papel: estado.papel, ativo: estado.ativo },
    novoAtivo: ativo,
    adminsAtivosIds,
  })
  if (recusa) return { ok: false, erro: recusa }
  if (ativo === estado.ativo) return { ok: true }

  // A membership PRIMEIRO, nos dois sentidos: é o lado que tem efeito no REQUEST SEGUINTE (o cargo nesta empresa
  // some e toda policy fecha). F22: pela RPC (client de SESSÃO) — a proteção do dev vale no banco. F69: a RPC devolve,
  // na mesma transação, se a conta tinha e se ainda tem vínculo ativo em ALGUMA empresa.
  const { data: situacao, error: erroStatus } = await chamarRpc(supabase, 'definir_situacao_na_empresa', {
    p_empresa: empresa,
    p_alvo: usuarioId,
    p_ativo: ativo,
  })
  if (erroStatus) {
    return { ok: false, erro: traduzErroDeGestao(erroStatus.message, erroStatus.code) }
  }
  const resposta: RespostaVinculos | null = respostaDeVinculos(Array.isArray(situacao) ? situacao[0] : null)

  // O bloqueio de login da CONTA, só com a resposta do banco (01/12-2).
  const decisaoLogin = decidirLoginNoAuth(ativo ? 'reativou' : 'desativou', resposta)
  const login = await aplicarLoginNoAuth(createAdminClient(), empresa, usuarioId, decisaoLogin, aut.uid)

  await registrarEventoAdmin({
    empresa, // F67C/F70: a empresa ALVO (a MESMA da RPC de conta; a escolhida)
    acao: ativo ? 'usuario_reativado' : 'usuario_desativado',
    autor: aut.uid,
    alvo: await alvoLegivel(empresa, estado),
    detalhe: { papel: estado.papel, login_no_auth: login },
  })

  revalidatePath('/admin/usuarios')

  // A metade que importa (a membership) já valeu; devolver `ok: false` faria o admin repetir a ação achando que nada
  // aconteceu. O texto diz exatamente o que ficou pendente.
  if (login === 'falhou') {
    return {
      ok: true,
      aviso: ativo
        ? 'O acesso foi reativado nesta empresa, mas o bloqueio de login da conta pode não ter sido removido — se a pessoa não conseguir entrar, desative e reative de novo para refazer o desbloqueio.'
        : 'O acesso foi desativado nesta empresa (efeito imediato: esta pessoa não lê nem escreve mais nada aqui), mas não foi possível bloquear o login da conta. Reative e desative de novo para reaplicar o bloqueio.',
    }
  }
  if (login === 'sem-resposta') {
    return {
      ok: true,
      aviso: ativo
        ? 'O acesso foi reativado nesta empresa, mas não foi possível confirmar o bloqueio de login da conta. Se a pessoa não conseguir entrar, desative e reative de novo para refazer o desbloqueio.'
        : 'O acesso foi desativado nesta empresa (efeito imediato), mas não foi possível confirmar se a conta ainda entra em outra empresa: o login dela não foi bloqueado. Reative e desative de novo para reaplicar o bloqueio.',
    }
  }
  if (login === 'sem-releitura' || login === 'nao-convergiu') {
    return { ok: true, aviso: avisoLoginSemConfirmacao(ativo ? 'reativou' : 'desativou') }
  }
  if (!ativo && login === 'mantido') {
    return {
      ok: true,
      aviso:
        'O acesso a esta empresa foi desativado: aqui esta pessoa não lê nem escreve mais nada. Ela ainda tem acesso a outra empresa do sistema, então o login da conta continua liberado.',
    }
  }
  return { ok: true }
}

// F70C — a reconciliação escreveu, mas não conseguiu CONFIRMAR o login no fim (a releitura não respondeu, ou o desejado
// mudou a cada releitura: outra ação na mesma conta, ao mesmo tempo). A ação no banco valeu; o par desativar+reativar refaz.
function avisoLoginSemConfirmacao(evento: 'desativou' | 'reativou' | 'tirou'): string {
  if (evento === 'reativou') {
    return 'O acesso foi reativado nesta empresa, mas não foi possível confirmar o desbloqueio de login da conta. Se a pessoa não conseguir entrar, desative e reative de novo para refazer o desbloqueio.'
  }
  if (evento === 'tirou') {
    return 'A pessoa foi tirada desta empresa (efeito imediato: ela não lê nem escreve mais nada aqui), mas não foi possível confirmar o bloqueio de login da conta. Avise o suporte do sistema para conferir.'
  }
  return 'O acesso foi desativado nesta empresa (efeito imediato), mas não foi possível confirmar o bloqueio de login da conta. Reative e desative de novo para reaplicar o bloqueio.'
}

// ---- F70C: "Tirar da empresa" (decisão 09/12-1 do Johnny; PLAN-F70C §2.1, D11) ----
// Diferente de "Desativar": a pessoa SAI desta empresa. A linha de `membros` FICA (encerrada e inativa — o nome segue no
// "Quem fez" de tudo o que ela fez aqui), as filiais de escrita desta empresa saem e ela some da lista de usuários. O login
// da CONTA segue a regra do desativar (bloqueia só se ela ficou sem vínculo ativo em empresa nenhuma), pela resposta do
// banco e reconciliado. Volta SÓ por um convite novo, que reabre a mesma linha com o cargo e as filiais do convite
// (`vincular_conta`, 0245); "Reativar" num encerrado é recusado pelo banco (22023, 0243). Quem decide tudo é o banco
// (`tirar_da_empresa`: o próprio acesso, o suporte do sistema, outra empresa, a patente, o último administrador ativo);
// a action dá a frase e faz o Auth DEPOIS do commit.
export async function tirarDaEmpresa(input: {
  usuarioId: string
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado. */
  empresaDoRender: string
}): Promise<UsuarioResult> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }

  const parsed = tirarDaEmpresaSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { usuarioId } = parsed.data

  const ctx = await carregarAlvo(aut.empresaId, usuarioId)
  if ('erro' in ctx) return { ok: false, erro: ctx.erro }
  const { estado } = ctx
  // o alvo legível ANTES: depois do encerramento a conta some das leituras desta empresa (`contas_da_empresa`, 0245)
  const alvo = await alvoLegivel(aut.empresaId, estado)

  const { data, error } = await chamarRpc(supabase, 'tirar_da_empresa', { p_empresa: aut.empresaId, p_alvo: usuarioId })
  if (error) return { ok: false, erro: traduzErroDeGestao(error.message, error.code) }

  // o login da CONTA pela regra do desativar, com a resposta do banco (tinha/tem, sob a trava por conta), reconciliado
  const decisaoLogin = decidirLoginNoAuth('desativou', respostaDeVinculos(Array.isArray(data) ? data[0] : null))
  const login = await aplicarLoginNoAuth(createAdminClient(), aut.empresaId, usuarioId, decisaoLogin, aut.uid)

  await registrarEventoAdmin({
    empresa: aut.empresaId, // a empresa ALVO (a escolhida da sessão, a MESMA da RPC)
    acao: 'usuario_tirado',
    autor: aut.uid,
    alvo,
    detalhe: { papel: estado.papel, filiais: estado.vinculos, login_no_auth: login },
  })
  revalidatePath('/admin/usuarios')

  if (loginPendente(login)) return { ok: true, aviso: avisoLoginSemConfirmacao('tirou') }
  if (login === 'mantido') {
    return {
      ok: true,
      aviso:
        'A pessoa foi tirada desta empresa e não aparece mais na lista. Ela ainda tem acesso a outra empresa do sistema, então o login da conta continua liberado.',
    }
  }
  return { ok: true }
}

// ---- F70C: os domínios de e-mail da empresa pela tela (decisão 09/12-2 do Johnny; PLAN-F70C §2.2, D5–D7) ----
// SÓ O SUPORTE DO SISTEMA acrescenta ou retira (`exigirDev` dá a frase; o banco recusa de novo, 42501). O administrador da
// empresa só VÊ a lista. A trilha (`dominio_acrescentado`/`dominio_retirado`) é gravada DENTRO da RPC, na mesma transação,
// na empresa ALVO — a action não grava trilha (seria duplicada). O banco normaliza (minúsculas, o '@'), confere a forma pelo
// CHECK da tabela, recusa o repetido e recusa retirar o ÚLTIMO domínio (a empresa ficaria sem ninguém novo entrando).
export async function acrescentarDominio(input: { dominio: string; empresaDoRender: string }): Promise<ActionResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const parsed = dominioSchema.safeParse(input.dominio)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Domínio inválido.' }

  const { error } = await chamarRpc(supabase, 'acrescentar_dominio_da_empresa', {
    p_empresa: aut.empresaId,
    p_dominio: parsed.data,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  revalidatePath('/admin/usuarios')
  return { ok: true }
}

export async function retirarDominio(input: { dominio: string; empresaDoRender: string }): Promise<ActionResult> {
  const supabase = await createClient()
  const aut = await exigirDev(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const parsed = dominioSchema.safeParse(input.dominio)
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Domínio inválido.' }

  const { error } = await chamarRpc(supabase, 'retirar_dominio_da_empresa', {
    p_empresa: aut.empresaId,
    p_dominio: parsed.data,
  })
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  revalidatePath('/admin/usuarios')
  return { ok: true }
}

// ---- Filiais ----
export async function criarFilial(input: {
  nome: string
  slug: string
  cidade?: string
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado: a filial nasce nela. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const client = await createClient()
  const aut = await exigirAdmin(client)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const parsed = filialSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }

  // F56 (Decisões 2/13 do PLAN) — o nome não pode colidir com o nome de outra
  // filial nem com um apelido de filial nenhuma. O banco (índice
  // `filiais_nome_chave_uidx` + o gatilho `vocabulario_unidades_guarda`,
  // migration 0139) é a garantia real; esta pré-checagem só nomeia a filial dona
  // sem esperar o SQLSTATE. `filialAlvoId: null` — filial em criação nunca
  // colide "consigo mesma".
  const vocabularioUnidades = await listarVocabularioDeUnidades(aut.empresaId) // F70: onde a filial nasce (a escolhida)
  const donoDoNome = encontrarDonoDoTermo(
    parsed.data.nome,
    vocabularioUnidades.filiais,
    vocabularioUnidades.apelidos,
  )
  const colisaoDeNome = mensagemColisaoNomeFilial(parsed.data.nome, null, donoDoNome)
  if (colisaoDeNome) return { ok: false, erro: colisaoDeNome }

  // F70: a filial nova nasce na empresa ESCOLHIDA (a que a guarda leu) — não há pai de onde tirar.
  const { error } = await client.from('filiais').insert({ ...parsed.data, empresa_id: aut.empresaId })
  if (error) {
    if (casaConstraint(error.message, 'filiais_slug_key')) {
      return { ok: false, erro: 'Já existe uma filial com esse slug.' }
    }
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }
  revalidatePath('/admin/filiais')
  return { ok: true }
}

export async function atualizarFilial(input: {
  id: number
  nome: string
  slug: string
  ativo: boolean
  cidade?: string
}): Promise<ActionResult> {
  const client = await createClient()
  const aut = await exigirAdmin(client)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const parsed = atualizarFilialSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { id, nome, slug, ativo, cidade } = parsed.data

  // F56 (Decisões 2/13 do PLAN) — mesma pré-checagem de criarFilial, agora com o
  // id da PRÓPRIA filial: renomear para o nome atual dela mesma (só caixa/acento
  // mudou, ou nem isso) não é colisão; renomear para um apelido dela mesma É
  // ("remova o apelido antes") — `mensagemColisaoNomeFilial` trata as duas
  // diferenças a partir do `filialAlvoId`.
  // F70 (#28, destino F): o vocabulário é o da empresa da PRÓPRIA filial editada (a mesma do banco), não o da escolhida.
  const empresaDaFilialEditada = await empresaDaFilial(client, id)
  if (empresaDaFilialEditada === null) return { ok: false, erro: 'Filial não encontrada.' }
  const vocabularioUnidades = await listarVocabularioDeUnidades(empresaDaFilialEditada)
  const donoDoNome = encontrarDonoDoTermo(nome, vocabularioUnidades.filiais, vocabularioUnidades.apelidos)
  const colisaoDeNome = mensagemColisaoNomeFilial(nome, id, donoDoNome)
  if (colisaoDeNome) return { ok: false, erro: colisaoDeNome }

  // Bloquear desativar filial com ativos (OS-F3 3.7.2) OU com saldo de itens por
  // quantidade (F12-W4-07). As DUAS checagens são independentes, e não uma só,
  // para a mensagem dizer qual delas barrou.
  //
  // Por que a segunda: `listarFiliais()` filtra `ativo = true`, então desativar
  // uma filial tira a coluna dela de /itens?visao=filiais e a opção do select do
  // lançamento — mas o Total vem do nível do total de `rel_saldo_itens_filiais`
  // chamada com a lista de TODAS as filiais (`filiaisDoConsolidado`, inclusive as
  // desativadas), e continua somando aquele estoque. Resultado: N mouses que ninguém consegue
  // movimentar, com uma linha cinza "inclui N de filial desativada" como única
  // pista. O guarda só contava `ativos`, então isso passava.
  //
  // A conta é sobre o SALDO (a mesma RPC da tela), não sobre a contagem de
  // lançamentos: uma filial com entrada 5 + saída 5 tem histórico e estoque
  // zero, e não há por que travar a desativação dela — lançamento não se apaga.
  if (!ativo) {
    const [{ count, error: eContagem }, saldos] = await Promise.all([
      client.from('ativos').select('*', { count: 'exact', head: true }).eq('filial_id', id),
      getSaldosItens([id], empresaDaFilialEditada), // F70: o catálogo da empresa da PRÓPRIA filial (destino F)
    ])
    // Sem isto o guarda falha ABERTO: em erro o PostgREST devolve `count: null`,
    // `(null ?? 0) > 0` é falso e a desativação passa como se a filial estivesse
    // vazia. A outra metade do mesmo Promise.all (`getSaldosItens`) já falha
    // fechado, por `throw` — aqui o canal de erro estava sendo descartado.
    if (eContagem) {
      return {
        ok: false,
        erro: traduzErroBanco(eContagem.message, eContagem.code),
      }
    }
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        erro: `Não é possível desativar: há ${count} ativo(s) nesta filial. Transfira-os antes.`,
      }
    }
    const comSaldo = saldos.filter((s) => s.estoque > 0)
    if (comSaldo.length > 0) {
      const unidades = comSaldo.reduce((acc, s) => acc + s.estoque, 0)
      return {
        ok: false,
        erro: `Não é possível desativar: há ${comSaldo.length} item(ns) com saldo nesta filial (${unidades} unidade(s) em estoque). Zere o estoque antes, em Itens por quantidade.`,
      }
    }
  }

  // ⚠ `cidade` só entra no UPDATE quando o caller a MANDOU. O tipo de entrada a
  // declara opcional, e um `update({ …, cidade: undefined→'' })` apagaria a cidade
  // de quem só quis renomear a filial ou desativá-la — perda silenciosa de dado
  // real, descoberta só na próxima geração de termo. `atualizarFilialSchema`
  // preserva o `undefined` justamente para este teste ser possível.
  const patch: { nome: string; slug: string; ativo: boolean; cidade?: string } = {
    nome,
    slug,
    ativo,
  }
  if (cidade !== undefined) patch.cidade = cidade

  const { error } = await client.from('filiais').update(patch).eq('id', id)
  if (error) {
    if (casaConstraint(error.message, 'filiais_slug_key')) {
      return { ok: false, erro: 'Já existe uma filial com esse slug.' }
    }
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }
  revalidatePath('/admin/filiais')
  // A lista de filiais é coluna em /itens?visao=filiais, opção do select de
  // lançamento e filtro das listas — sem isto a tela fica com a filial velha.
  revalidatePath('/itens')
  return { ok: true }
}

// ---- Motivos ----
export async function criarMotivo(input: {
  codigo: string
  rotulo: string
  aplica_a: string[]
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado: o motivo nasce nela. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const client = await createClient()
  const aut = await exigirAdmin(client)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const parsed = motivoSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }

  // F70: o motivo nasce na empresa ESCOLHIDA (a que a guarda leu).
  const { error } = await client.from('motivos').insert({ ...parsed.data, empresa_id: aut.empresaId })
  if (error) {
    if (casa(error.message, FRASES_DO_MOTOR.duplicata)) {
      return { ok: false, erro: 'Já existe um motivo com esse código.' }
    }
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }
  revalidatePath('/admin/motivos')
  return { ok: true }
}

// Motivo nunca é excluído (o histórico referencia) — só editado/desativado.
export async function atualizarMotivo(input: {
  codigo: string
  rotulo: string
  aplica_a: string[]
  ativo: boolean
  /** F70 (decisão 5) — a empresa com que o formulário foi desenhado. */
  empresaDoRender: string
}): Promise<ActionResult> {
  const client = await createClient()
  const aut = await exigirAdmin(client)
  if (!aut.ok) return { ok: false, erro: aut.erro }
  const recusaEmpresa = conferirEmpresaDoRender(aut, input.empresaDoRender)
  if (recusaEmpresa) return { ok: false, erro: recusaEmpresa }
  const parsed = atualizarMotivoSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const { codigo, rotulo, aplica_a, ativo } = parsed.data

  // F67C (leitor (b), PLAN-F67C §3): o `codigo` é único POR EMPRESA desde a F65 — sem o recorte, o UPDATE alcançaria o
  // motivo de mesmo código de TODAS as empresas. Recorta pela empresa ESCOLHIDA (F70: a da guarda) e CONTA
  // as linhas: 0 = o motivo não existe nela (a RLS também filtra em silêncio).
  const { data: alterados, error } = await client
    .from('motivos')
    .update({ rotulo, aplica_a, ativo })
    .eq('empresa_id', aut.empresaId)
    .eq('codigo', codigo)
    .select('id')
  if (error) return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  if (!alterados || alterados.length === 0) return { ok: false, erro: 'Motivo não encontrado.' }
  revalidatePath('/admin/motivos')
  return { ok: true }
}
