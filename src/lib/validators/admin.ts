import { z } from 'zod'
import { TETOS_COLUNA } from '@/lib/validators/tetos-coluna'
import { Constants } from '@/lib/types/database'
import {
  MSG_EMPRESA_SEM_DOMINIO,
  emailCasaDominios,
  msgEmailForaDosDominios,
  textoDosDominios,
} from '@/lib/auth/dominios-texto'
import { CARGOS_CONCEDIVEIS, eDev, validarVinculosDoPapel } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'
import { SLUGS_RESERVADOS } from '@/lib/unidades/slugs'

// Schemas de administração (convites, filiais, motivos) — antes definidos inline
// em actions/admin.ts. Espelham as regras de negócio da spec §3/§6.

// ---- Convite de operador (domínios da spec §3 — validação client E server) ----
// F70C (09/12/2026, PLAN-F70C §2.2, D8): os schemas que conferem o domínio do e-mail são FÁBRICAS da lista DA EMPRESA —
// não há mais schema fixo com a lista da WAP. A action lê a lista para `aut.empresaId` (`dominiosDaEmpresa`) e monta o
// schema com ela; o formulário recebe a mesma lista por prop. O banco continua a garantia (`vincular_conta`,
// `conta_por_email`, `conferir_troca_de_email`). Lista vazia (empresa sem domínio): todo e-mail recusado com a frase que
// manda pedir ao suporte do sistema.
export { MSG_EMPRESA_SEM_DOMINIO }

function emailDaEmpresaSchema(dominios: readonly string[]) {
  const lista = [...dominios]
  const mensagem = lista.length === 0 ? MSG_EMPRESA_SEM_DOMINIO : msgEmailForaDosDominios(textoDosDominios(lista))
  return z
    .string()
    .trim()
    .toLowerCase()
    .email('E-mail inválido')
    .refine((e) => lista.length > 0 && emailCasaDominios(e, lista), mensagem)
}

/** O "Gerar novo link de acesso" — só o e-mail, pela lista da empresa. */
export function criarConviteSchema(dominios: readonly string[]) {
  return z.object({ email: emailDaEmpresaSchema(dominios) })
}

// ---- F21: cargo + filiais de escrita (convite e edição de usuário) ----
// A REGRA (mínimo 1 filial para Operador; nenhuma para Admin/Consulta) não é
// redigitada aqui: vem de `validarVinculosDoPapel` em auth/papeis.ts, a fonte única que
// o formulário do cliente também usa. Assim o client e o server nunca divergem de texto
// nem de critério — o que divergiu no passado sempre foi a regra duplicada, não a chamada.
//
// F69B — o cargo `dev` NÃO se concede a usuário de empresa: o schema aceita só `CARGOS_CONCEDIVEIS`
// (admin, operador, consulta). A mesma recusa existe no banco (0228, `exigir_gestao_de`; 0230, CHECK).
export const MSG_DEV_NAO_SE_CONCEDE = 'O cargo Desenvolvedor não se concede a usuários de uma empresa.'
export const papelSchema = z.enum(CARGOS_CONCEDIVEIS, { error: MSG_DEV_NAO_SE_CONCEDE })

// Ordena e desduplica: o payload vem de checkboxes, e um id repetido estouraria a PK de
// `operador_filiais` no insert. O teto existe só para não aceitar array absurdo de um
// cliente forjado (são 5 filiais na vida real).
const filiaisEscritaSchema = z
  .array(z.number().int().positive())
  .max(100, 'Filiais demais.')
  .transform((ids) => [...new Set(ids)].sort((a, b) => a - b))

function checarVinculos(
  v: { papel: PapelUsuario; filiais: number[] },
  ctx: z.RefinementCtx,
): void {
  const erro = validarVinculosDoPapel(v.papel, v.filiais)
  if (erro) ctx.addIssue({ code: 'custom', path: ['filiais'], message: erro })
}

/** O convite (Administração › Usuários › Convidar usuário): e-mail pela lista da empresa + cargo + filiais. */
export function criarConvidarUsuarioSchema(dominios: readonly string[]) {
  return criarConviteSchema(dominios)
    .extend({ papel: papelSchema, filiais: filiaisEscritaSchema })
    .superRefine(checarVinculos)
}

export const editarUsuarioSchema = z
  .object({
    usuarioId: z.string().uuid('Usuário inválido'),
    papel: papelSchema,
    filiais: filiaisEscritaSchema,
  })
  .superRefine(checarVinculos)

export const definirStatusUsuarioSchema = z.object({
  usuarioId: z.string().uuid('Usuário inválido'),
  ativo: z.boolean(),
})

// F70C — "Tirar da empresa": só o alvo. As recusas (o próprio acesso, o suporte do sistema, o último administrador ativo, o
// já encerrado) são do banco (`tirar_da_empresa`, 0245), com a frase traduzida em `actions/erros.ts`.
export const tirarDaEmpresaSchema = z.object({
  usuarioId: z.string().uuid('Usuário inválido'),
})

// F70C — o domínio digitado pela plataforma (Administração › Usuários › Domínios). Só a FORMA mínima: a régua de verdade é o
// CHECK de `empresa_dominios` (0218), que a RPC traduz para a frase; o banco normaliza (minúsculas, o '@' na frente).
export const dominioSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Informe o domínio, como @empresa.com.br.')
  .max(100, 'Domínio longo demais (até 100 caracteres).')

// F29/ADM-02a — "aguardando primeiro acesso": convidado que nunca terminou de entrar.
//
// Duas evidências, e as duas importam. `ultimoAcesso === null` é a direta (o Auth
// nunca registrou um login). O nome vazio é a indireta: o perfil nasce sem nome e só
// ganha um quando a pessoa define a senha — cobre a conta cujo `last_sign_in_at` não
// pôde ser lido nesta requisição, e é o que a tela mostrava sozinho antes ("Sem nome").
//
// `authIndisponivel` evita a acusação falsa: com o Auth fora do ar, `ultimoAcesso` vem
// null para TODO MUNDO, e sem esta guarda a tela diria que a equipe inteira nunca
// entrou. Nesse caso só o nome vazio ainda vale como indício.
export function aguardandoPrimeiroAcesso(
  u: { ultimoAcesso: string | null; nome: string | null },
  authIndisponivel = false,
): boolean {
  const semNome = !u.nome || u.nome.trim() === ''
  if (authIndisponivel) return semNome
  return u.ultimoAcesso === null || semNome
}

// ---- F22: gestão avançada (privativa do cargo dev) ----
// O e-mail novo passa pela MESMA lista que o convite — a DA EMPRESA ESCOLHIDA (F70C). O trigger `handle_new_user` só cobre
// INSERT em auth.users — uma TROCA de e-mail não passa por ele; no banco a barreira é `conferir_troca_de_email` (F69).
export function criarAlterarEmailUsuarioSchema(dominios: readonly string[]) {
  return z.object({
    usuarioId: z.string().uuid('Usuário inválido'),
    email: emailDaEmpresaSchema(dominios),
  })
}

export const apagarUsuarioSchema = z.object({
  usuarioId: z.string().uuid('Usuário inválido'),
  // Confirmação digitada. Apagar é a única ação irreversível da tela de usuários, e o
  // diálogo pede o e-mail de volta — o mesmo idioma do "Substituir tudo" do import.
  confirmacao: z.string().trim(),
})

export const encerrarSessoesSchema = z.object({
  usuarioId: z.string().uuid('Usuário inválido'),
})

// ---- F21: AUTOPROTEÇÃO da gestão de usuários ----
// As duas travas que o critério de aceitação 4 da ordem F21 exige, escritas como funções
// PURAS para terem teste próprio: dentro da action elas dependeriam de sessão e de banco, e
// ninguém escreveria os nove casos de borda que `admin.test.ts` cobre.
//
// Por que elas existem: sem a primeira, um admin distraído se rebaixa e perde o acesso à
// própria tela que usaria para se promover de volta; sem a segunda, rebaixar/desativar o
// ÚLTIMO admin ativo tranca /admin/** para todo mundo e a única saída passa a ser SQL no
// painel do Supabase. Nenhuma das duas é conveniência de UI: são as que evitam um estado
// do qual o app não sai por si.
//
// ⚠ Ambas são checagens de TEMPO DE VERIFICAÇÃO: valem sobre a contagem lida do banco
// imediatamente antes da gravação. Numa corrida (dois admins se rebaixando no mesmo
// instante) o banco não impede — é aceito e registrado; a janela é de milissegundos numa
// equipe de dezenas de pessoas, e o remédio (promover alguém por SQL) existe.
//
// ⚠⚠ QUEM DE FATO PROTEGE A INVARIANTE "sempre sobra 1 admin ativo" É A PRIMEIRA TRAVA PARA O AUTOR ADMINISTRADOR; A
// SEGUNDA PASSOU A TER CASO REAL NA F69B. Quando quem age é um administrador DA EMPRESA, ele mesmo está na lista de
// admins ativos e o ramo do último admin só é avaliado com o alvo diferente do autor — então `existeOutroAdminAtivo`
// encontra sempre ao menos o autor. Mas a conta da PLATAFORMA (o suporte do sistema) age em qualquer empresa SEM ser
// membro dela e portanto NÃO está na lista (que conta só o cargo 'admin' ativo da empresa): para ela, rebaixar ou
// desativar o único Administrador da empresa zeraria a lista, e MSG_ULTIMO_ADMIN é ALCANÇÁVEL. É a camada 1 das três
// que contam o mesmo conjunto {admin} (esta, `idsDeAdminsAtivos` e `existe_outro_admin_ativo` no banco, 0227);
// `ultimo-admin-tres-camadas.test.ts` as mantém iguais.
//
// As duas leituras são de TEMPO DE VERIFICAÇÃO (a lista é lida na hora, nunca de cache nem do cliente).

export type AlvoUsuario = {
  id: string
  papel: PapelUsuario
  ativo: boolean
}

export const MSG_AUTO_REBAIXAMENTO =
  'Você não pode alterar o seu próprio cargo. Peça a outro administrador.'
export const MSG_AUTO_DESATIVACAO =
  'Você não pode desativar o seu próprio acesso. Peça a outro administrador.'
export const MSG_ULTIMO_ADMIN =
  'Este é o último administrador ativo do sistema. Promova outra pessoa a Administrador antes de rebaixar ou desativar este acesso.'

// F69B — a conta do SUPORTE DO SISTEMA (a plataforma) não é gerida por empresa nenhuma, nem pela própria plataforma: a
// mesma frase da guarda `exigir_gestao_de()` (0228). Substitui a negativa da F22 ("Só um Desenvolvedor pode conceder o
// cargo Desenvolvedor ou alterar quem já o tem", MSG_SO_DEV_GERE_DEV), que era do modelo em que o dev era membro e geria
// outro dev — revisão adversarial app-5, 04/12/2026. A trava de verdade continua no banco; esta é a frase em pt-BR.
export const MSG_CONTA_DA_PLATAFORMA = 'Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.'
export const MSG_SO_DEV_APAGA =
  'Só um Desenvolvedor pode apagar uma conta de usuário.'

// O par (cargo, status) que conta como "administrador ativo" — o mesmo predicado que
// `existe_outro_admin_ativo()` usa no banco (0227): SÓ o cargo 'admin', ativo.
//
// ⚠ F69B: voltou à igualdade. Na F22 era NÍVEL administrador (admin OU dev) porque o dev era membro e contava na trava;
// a plataforma saiu de `membros`, o dev não conta mais (e `papel === 'dev'` nem existe numa empresa). Decisão em
// docs/PLAN-F69B.md §7.
function eAdminAtivo(papel: PapelUsuario, ativo: boolean): boolean {
  return papel === 'admin' && ativo
}

// F69B — espelha a guarda `exigir_gestao_de()` da 0228, na MESMA ordem e para QUALQUER autor (o dev incluído):
// o alvo com o cargo dev numa empresa é a conta do suporte (só existe na janela antes da 0230) → não é gerida por empresa;
// o cargo pedido dev → não se concede. Devolve a frase que recusa, ou null.
function recusaDoCargoDev(alvoPapel: PapelUsuario, novoPapel: PapelUsuario | null): string | null {
  if (eDev(alvoPapel)) return MSG_CONTA_DA_PLATAFORMA
  if (novoPapel !== null && eDev(novoPapel)) return MSG_DEV_NAO_SE_CONCEDE
  return null
}

// Sobra algum OUTRO admin ativo além do alvo? A lista vem do banco (ids de perfis com
// `papel = 'admin' and ativo`), lida na hora — nunca de cache nem do cliente.
function existeOutroAdminAtivo(alvoId: string, adminsAtivosIds: readonly string[]): boolean {
  return adminsAtivosIds.some((id) => id !== alvoId)
}

/** Troca de cargo: devolve a mensagem que RECUSA, ou null se pode gravar. */
export function validarTrocaDePapel(args: {
  autorId: string
  /** F22 — cargo de QUEM está pedindo. Sem ele não há como recusar um admin que mexe em dev. */
  autorPapel: PapelUsuario
  alvo: AlvoUsuario
  novoPapel: PapelUsuario
  adminsAtivosIds: readonly string[]
}): string | null {
  const { autorId, alvo, novoPapel, adminsAtivosIds } = args
  // A recusa do cargo dev vem ANTES de tudo (F22; F69B: para qualquer autor): nem "cargo igual" escapa dela, porque
  // ninguém deve receber a confirmação silenciosa de uma gravação sobre a conta do suporte. O `autorPapel` segue no
  // contrato dos argumentos (a action o passa) — a regra da 0228 não depende dele.
  // A ordem é a da 0228: o PRÓPRIO acesso primeiro (nem o dev se autoedita), depois a conta do suporte, depois o cargo pedido.
  if (novoPapel !== alvo.papel && alvo.id === autorId) return MSG_AUTO_REBAIXAMENTO
  const recusaDev = recusaDoCargoDev(alvo.papel, novoPapel)
  if (recusaDev) return recusaDev
  // Cargo igual não é mudança: quem edita só as FILIAIS não deve tropeçar na trava de cargo.
  // (Para o alvo = o próprio autor isto vale apenas no papel: a lista de usuários desabilita o
  // botão "Editar" da própria linha, então o único efeito alcançável seria limpar os vínculos
  // mortos do backfill — e nem esse a UI oferece hoje.)
  if (novoPapel === alvo.papel) return null
  if (
    eAdminAtivo(alvo.papel, alvo.ativo) &&
    !eAdminAtivo(novoPapel, alvo.ativo) &&
    !existeOutroAdminAtivo(alvo.id, adminsAtivosIds)
  ) {
    return MSG_ULTIMO_ADMIN
  }
  return null
}

/** Desativar/reativar: devolve a mensagem que RECUSA, ou null se pode gravar. */
export function validarStatusDeUsuario(args: {
  autorId: string
  /** F22 — cargo de QUEM está pedindo (ver validarTrocaDePapel). */
  autorPapel: PapelUsuario
  alvo: AlvoUsuario
  novoAtivo: boolean
  adminsAtivosIds: readonly string[]
}): string | null {
  const { autorId, alvo, novoAtivo, adminsAtivosIds } = args
  // Desativar OU reativar a conta do suporte não é de empresa nenhuma (F69B, 0228 — antes, F22: privativo do dev). Vem
  // antes do "nada mudou", pelo mesmo motivo da troca de cargo.
  // A ordem é a da 0228: o PRÓPRIO acesso primeiro (desligar a si mesmo), depois a conta do suporte.
  if (!novoAtivo && alvo.ativo && alvo.id === autorId) return MSG_AUTO_DESATIVACAO
  const recusaDev = recusaDoCargoDev(alvo.papel, null)
  if (recusaDev) return recusaDev
  if (novoAtivo === alvo.ativo) return null
  // Reativar nunca é perigoso — só o caminho que DESLIGA passa pelas travas.
  if (novoAtivo) return null
  if (
    eAdminAtivo(alvo.papel, alvo.ativo) &&
    !existeOutroAdminAtivo(alvo.id, adminsAtivosIds)
  ) {
    return MSG_ULTIMO_ADMIN
  }
  return null
}

/**
 * F22 — APAGAR uma conta: devolve a mensagem que RECUSA, ou null se pode.
 *
 * Regras, na ordem em que a pessoa as encontraria: só dev apaga; ninguém apaga a si mesmo;
 * não se apaga a última conta de nível administrador; e a confirmação digitada tem de bater
 * com o e-mail do alvo. Espelha `apagar_usuario()` (0074) — a diferença é que lá a
 * confirmação não existe (ela é ergonomia de UI, não autorização).
 */
export function validarExclusaoDeUsuario(args: {
  autorId: string
  autorPapel: PapelUsuario
  alvo: AlvoUsuario
  /** E-mail do alvo, para conferir contra o que a pessoa digitou. */
  alvoEmail: string | null
  confirmacao: string
  adminsAtivosIds: readonly string[]
}): string | null {
  const { autorId, autorPapel, alvo, alvoEmail, confirmacao, adminsAtivosIds } = args
  if (!eDev(autorPapel)) return MSG_SO_DEV_APAGA
  if (alvo.id === autorId) {
    return 'Você não pode apagar o seu próprio acesso. Peça a outro Desenvolvedor.'
  }
  if (eAdminAtivo(alvo.papel, alvo.ativo) && !existeOutroAdminAtivo(alvo.id, adminsAtivosIds)) {
    return MSG_ULTIMO_ADMIN
  }
  // Sem e-mail conhecido (o Auth não respondeu) não dá para confirmar coisa nenhuma —
  // recusar é melhor que apagar às cegas a conta errada.
  if (!alvoEmail) {
    return 'Não foi possível confirmar o e-mail desta conta agora. Tente de novo em instantes.'
  }
  if (confirmacao.trim().toLowerCase() !== alvoEmail.trim().toLowerCase()) {
    return `Para apagar, digite exatamente o e-mail da conta: ${alvoEmail}`
  }
  return null
}

// ---- Filiais ----
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// F25 — SLUGS RESERVADOS: duas palavras não podem virar slug de filial porque já significam
// outra coisa nas URLs do sistema. A lista, e o motivo de cada palavra, moram em
// `unidades/slugs.ts` desde a F57 (fonte única — `SLUGS_RESERVADOS` importado acima).
//
// ⚠ HOMÔNIMO SEM RELAÇÃO: `SLUGS_RESERVADOS` de `src/lib/ajuda/registry.ts` são slugs de PÁGINA
// DE AJUDA (`manual`), não de filial. Mesmo nome, outro espaço de nomes — não os misture.

export const filialSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(SLUG_RE, 'Slug: só letras minúsculas, números e hífens')
    .refine(
      (s) => !(SLUGS_RESERVADOS as readonly string[]).includes(s),
      'Este slug é reservado pelo sistema. Escolha outro.',
    ),
  // F25 — a cidade que assina o TERMO (migration 0102). Opcional: filial nova
  // nasce sem, e quem avisa é a geração do termo. Não confundir com a cláusula
  // de foro, que é fixa.
  cidade: z.string().trim().max(120).default(''),
})

export const atualizarFilialSchema = filialSchema.extend({
  id: z.number().int().positive(),
  ativo: z.boolean(),
  // ⚠ SEM o `.default('')` de `filialSchema`: aqui `undefined` precisa continuar
  // `undefined`. No CADASTRO o default é certo (a filial nasce sem cidade); na
  // EDIÇÃO ele transformava "não mandei o campo" em "apague a cidade" — a action
  // grava o objeto inteiro, então Linhares perderia "Linhares" em silêncio. Com
  // `.optional()`, quem não manda o campo não o toca.
  cidade: z.string().trim().max(120).optional(),
})

// ---- Apelidos de unidade (F56 · Frente E · Decisão 13) ----
// O teto de 80 é o MESMO de `filialSchema.nome` — os 13 apelidos históricos do
// seed da 0139 vão até 18 caracteres ("matriz sao marcos", "filial - linhares"),
// e manter o mesmo número evita um caso especial sem necessidade (é o mesmo teto
// que `motivoSchema.rotulo` e `senhaSchema.rotulo` já usam para texto curto de
// vocabulário).
export const MAX_TAMANHO_APELIDO = TETOS_COLUNA.unidades_apelidos.apelido.teto

export const apelidoFilialSchema = z.object({
  filialId: z.number().int().positive(),
  apelido: z.string().trim().min(2, 'Informe o apelido').max(MAX_TAMANHO_APELIDO),
})

export const removerApelidoUnidadeSchema = z.object({
  apelidoId: z.number().int().positive(),
  // F56 · revisão adversarial final — a filial da TELA, que a action compara com a
  // filial dona do apelido antes de apagar.
  filialId: z.number().int().positive(),
})

// ---- Motivos ----
const tiposMov = Constants.public.Enums.tipo_movimentacao
export const motivoSchema = z.object({
  codigo: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]+$/, 'Código: só letras minúsculas, números e _')
    .max(TETOS_COLUNA.motivos.codigo.teto),
  rotulo: z.string().trim().min(2, 'Informe o rótulo').max(80),
  aplica_a: z.array(z.enum(tiposMov)).min(1, 'Escolha ao menos um tipo'),
})

export const atualizarMotivoSchema = z.object({
  // F66B (decisão 6): o mesmo teto da criação. A edição não grava o código (ele só localiza a linha), mas um código
  // acima do teto não existe no banco — recusar aqui é a mesma regra, dita antes.
  codigo: z.string().trim().min(1).max(TETOS_COLUNA.motivos.codigo.teto),
  rotulo: z.string().trim().min(2, 'Informe o rótulo').max(80),
  aplica_a: z.array(z.enum(tiposMov)).min(1, 'Escolha ao menos um tipo'),
  ativo: z.boolean(),
})
