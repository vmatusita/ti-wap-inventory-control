import { z } from 'zod'
import { SLUGS_RESERVADOS as RESERVADOS_DAS_UNIDADES } from '@/lib/unidades/slugs'

// Validadores das FERRAMENTAS DA PLATAFORMA na Zona destrutiva (F73): nascer empresa, snapshot sob demanda, expurgo de
// retidos e remoção de empresa.
//
// ⚠ ESTA É A SEGUNDA LINHA, NUNCA A ÚNICA. Cada regra daqui está nas RPCs (0261–0264) e nos CHECKs de `empresas`
// (0152, 0237), `empresa_dominios` (0218) e `import_prefixos_patrimonio` (0139): a plataforma é conferida no Postgres
// (`e_plataforma()`, 42501), e a confirmação digitada de cada ferramenta de novo, sob a trava. O que este arquivo entrega
// é a MENSAGEM em pt-BR antes da ida ao banco e a regra como função pura, testável sem sessão.
//
// A régua de cada campo é a do CHECK REAL (conferida nas migrations), e não a da ordem de serviço — onde divergem, vale o
// banco (a ata da fase registra): o slug segue `^[a-z0-9]+(-[a-z0-9]+)*$` com 2 a 40 caracteres e uma lista de reservados;
// a sigla começa por letra; os dígitos do patrimônio vão de 1 a 12.

/** Os endereços que o banco reserva para rotas do sistema (CHECK `empresas_slug_reservado`, 0152). */
export const SLUGS_RESERVADOS: readonly string[] = [
  ...RESERVADOS_DAS_UNIDADES, // `geral` e `todas`: a fonte única das unidades
  'admin',
  'ajuda',
  'api',
  'app',
  'ativos',
  'auth',
  'dev',
  'itens',
  'login',
  'movimentacoes',
  'pendencias',
  'plataforma',
  'r',
  'relatorios',
  'versoes',
  'www',
]

const FORMA_DO_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'O endereço (slug) precisa de pelo menos 2 caracteres.')
  .max(40, 'O endereço (slug) aceita no máximo 40 caracteres.')
  .regex(FORMA_DO_SLUG, 'Use só letras minúsculas, números e hífen no endereço (slug), sem hífen no começo ou no fim.')

/** O slug da EMPRESA: a forma do banco mais a lista de reservados. */
export const slugDaEmpresaSchema = slugSchema.refine((s) => !SLUGS_RESERVADOS.includes(s), {
  message: 'Este endereço (slug) é reservado pelo sistema. Escolha outro.',
})

/** Sigla: 2 a 6 caracteres, maiúsculas e dígitos, começando por letra (CHECK `empresas_sigla_formato`, 0237). */
export const FORMA_DA_SIGLA = /^[A-Z][A-Z0-9]{1,5}$/

/** Cor de destaque: `#rrggbb` (CHECK `empresas_cor_acento_hex`, 0152). */
export const FORMA_DA_COR = /^#[0-9a-fA-F]{6}$/

/** Prefixo do patrimônio do import: 2 a 4 letras maiúsculas (CHECK `import_prefixos_patrimonio_formato`, 0139). */
export const FORMA_DO_PREFIXO = /^[A-Z]{2,4}$/

/** Domínio de e-mail como o banco guarda (CHECK `empresa_dominios_forma`, 0218): `@` + nome + ponto + nome. */
export const FORMA_DO_DOMINIO = /^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/

/** O domínio como a tela o recebe — com ou sem o `@` — e como o banco o quer: minúsculas, com `@` na frente. */
export function normalizarDominio(bruto: string): string {
  const d = bruto.trim().toLowerCase()
  return d.startsWith('@') ? d : `@${d}`
}

export const nascerEmpresaSchema = z
  .object({
    slug: slugDaEmpresaSchema,
    nome: z
      .string()
      .trim()
      .min(1, 'Informe o nome da empresa.')
      .max(80, 'O nome da empresa aceita no máximo 80 caracteres.'),
    sigla: z
      .string()
      .trim()
      .toUpperCase()
      .regex(FORMA_DA_SIGLA, 'A sigla tem de 2 a 6 caracteres: letras maiúsculas e números, começando por letra.'),
    cor: z
      .string()
      .trim()
      .refine((c) => c === '' || FORMA_DA_COR.test(c), 'A cor deve estar no formato #rrggbb (ou fique em branco).'),
    digitos: z
      .number({ message: 'Informe quantos dígitos tem o patrimônio.' })
      .int('Os dígitos do patrimônio são um número inteiro.')
      .min(1, 'O patrimônio tem de 1 a 12 dígitos.')
      .max(12, 'O patrimônio tem de 1 a 12 dígitos.'),
    dominio: z
      .string()
      .trim()
      .min(1, 'Informe o domínio de e-mail da empresa.')
      .max(100, 'O domínio aceita no máximo 100 caracteres.')
      .transform(normalizarDominio)
      .refine((d) => FORMA_DO_DOMINIO.test(d), 'Domínio inválido: use só letras minúsculas, números, hífen e ponto, como @empresa.com.br.'),
    prefixo: z
      .string()
      .trim()
      .toUpperCase()
      .refine((p) => p === '' || FORMA_DO_PREFIXO.test(p), 'O prefixo do patrimônio tem de 2 a 4 letras maiúsculas (ou fique em branco para usar a sigla).'),
    filialSlug: slugSchema,
    filialNome: z
      .string()
      .trim()
      .min(1, 'Informe o nome da primeira filial.')
      .max(80, 'O nome da filial aceita no máximo 80 caracteres.'),
    filialCidade: z.string().trim().max(120, 'A cidade aceita no máximo 120 caracteres.'),
    confirmacao: z.string().trim(),
  })
  // Prefixo em branco = a sigla (a RPC faz o coalesce); a sigla com dígito ou com 5-6 letras não é um prefixo válido.
  .refine((v) => v.prefixo !== '' || FORMA_DO_PREFIXO.test(v.sigla), {
    path: ['prefixo'],
    message: 'A sigla não serve de prefixo do patrimônio (só 2 a 4 letras): informe o prefixo.',
  })

export type NascerEmpresaEntrada = z.input<typeof nascerEmpresaSchema>

const uuidDaEmpresa = z.string().uuid('Empresa inválida.')

export const pedirSnapshotSchema = z.object({ empresaId: uuidDaEmpresa })

export const removerEmpresaSchema = z.object({
  empresaId: uuidDaEmpresa,
  confirmacao: z.string().trim(),
})

// ---------------------------------------------------------------------------
// O expurgo
// ---------------------------------------------------------------------------

/** As categorias de retenção (a lista fechada de `alvos_do_expurgo`, 0264), na ordem em que a tela as mostra. */
export const CATEGORIAS_DO_EXPURGO = [
  'import_correcoes',
  'eventos_detalhe',
  'relatorios_dados',
  'backups_import',
  'snapshots',
  'backups_migration',
] as const

export type CategoriaDoExpurgo = (typeof CATEGORIAS_DO_EXPURGO)[number]

/** O que cada categoria é, em linguagem de operador (a tela e o diálogo leem daqui). */
export const ROTULO_DA_CATEGORIA: Readonly<Record<CategoriaDoExpurgo, { rotulo: string; efeito: string }>> = {
  import_correcoes: {
    rotulo: 'Correções do import',
    efeito: 'Esvazia a lista de correções guardada em cada importação (podem trazer nome e patrimônio).',
  },
  eventos_detalhe: {
    rotulo: 'Detalhes da auditoria',
    efeito:
      'Apaga o detalhe de cada evento da auditoria e mantém quem fez, quando e o tipo. Os vínculos com os backups continuam.',
  },
  relatorios_dados: {
    rotulo: 'Relatórios gerados',
    efeito: 'Apaga o relatório congelado: a porta pública deixa de mostrá-lo.',
  },
  backups_import: {
    rotulo: 'Backups de importação',
    efeito: 'Remove os arquivos de backup da empresa no armazenamento. O registro do caminho continua, o arquivo some.',
  },
  snapshots: {
    rotulo: 'Snapshots da empresa',
    efeito: 'Apaga o registro e os arquivos dos snapshots até o corte, inclusive de empresa já removida. A restauração para aquela data deixa de existir.',
  },
  backups_migration: {
    rotulo: 'Backups das migrations (sistema)',
    efeito: 'Apaga os backups de dado que as migrations guardaram; é do sistema, sem empresa. Voltar uma fase antiga que os usa deixa de devolver o dado.',
  },
}

/** `backups_migration` é do sistema: sem empresa. */
export function categoriaDeSistema(c: CategoriaDoExpurgo): boolean {
  return c === 'backups_migration'
}

/** O expurgo por titular só vale nas categorias com linha (o conteúdo de um arquivo não se lê pelo banco). */
export function categoriaAceitaTitular(c: CategoriaDoExpurgo): boolean {
  return c !== 'backups_import' && c !== 'snapshots'
}

export const MIN_TITULAR = 3

const DATA_DE_CORTE = /^\d{4}-\d{2}-\d{2}$/

/** `yyyy-MM-dd` que existe no calendário. */
function dataExiste(s: string): boolean {
  if (!DATA_DE_CORTE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/**
 * O instante do corte: a data digitada é o PRIMEIRO instante do dia seguinte em São Paulo (UTC-3, sem horário de verão
 * desde 2019) — o expurgo é `< p_ate`, e "até 31/10" inclui o dia 31 inteiro.
 */
export function corteDaData(dia: string): string {
  const d = new Date(`${dia}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return `${d.toISOString().slice(0, 10)}T03:00:00.000Z`
}

const corpoDoExpurgo = z.object({
  categoria: z.enum(CATEGORIAS_DO_EXPURGO, { message: 'Escolha a categoria do expurgo.' }),
  /** `null` só em `backups_migration`. */
  empresaId: uuidDaEmpresa.nullable(),
  /** `yyyy-MM-dd` — o corte por data (vazio quando o corte é por titular). */
  ate: z.string().trim(),
  titular: z.string().trim(),
})

function conferirCorte(
  v: z.infer<typeof corpoDoExpurgo>,
  ctx: z.RefinementCtx,
): void {
  const temData = v.ate !== ''
  const temTitular = v.titular !== ''
  if (temData === temTitular) {
    ctx.addIssue({ code: 'custom', path: ['ate'], message: 'Informe a data de corte OU o nome do titular (um dos dois).' })
    return
  }
  if (temData && !dataExiste(v.ate)) {
    ctx.addIssue({ code: 'custom', path: ['ate'], message: 'Data de corte inválida.' })
  }
  if (temTitular && v.titular.length < MIN_TITULAR) {
    ctx.addIssue({ code: 'custom', path: ['titular'], message: `O nome do titular precisa de ao menos ${MIN_TITULAR} caracteres.` })
  }
  if (temTitular && !categoriaAceitaTitular(v.categoria)) {
    ctx.addIssue({
      code: 'custom',
      path: ['titular'],
      message: 'O expurgo por titular vale só para as categorias com linha: nos arquivos e snapshots, use a data de corte.',
    })
  }
  if (categoriaDeSistema(v.categoria) && v.empresaId !== null) {
    ctx.addIssue({ code: 'custom', path: ['empresaId'], message: 'Os backups das migrations são do sistema: expurgue sem empresa.' })
  }
  if (!categoriaDeSistema(v.categoria) && v.empresaId === null) {
    ctx.addIssue({ code: 'custom', path: ['empresaId'], message: 'Escolha a empresa.' })
  }
}

export const previaDoExpurgoSchema = corpoDoExpurgo.superRefine(conferirCorte)

export const expurgarRetidosSchema = corpoDoExpurgo
  .extend({ confirmacao: z.string().trim() })
  .superRefine(conferirCorte)

// ---------------------------------------------------------------------------
// Funções puras — as regras que a tela e a action compartilham
// ---------------------------------------------------------------------------

/** O texto que se digita para confirmar o expurgo: a contagem total da prévia (a RPC compara com o total de agora). */
export function fraseDoExpurgo(total: number): string {
  return String(total)
}

/**
 * A confirmação digitada confere com o esperado? Igualdade EXATA após `trim` (sem tolerar caixa): o banco compara o slug e
 * o total com `is distinct from`, e a tela que aceitasse "ALFA" para "alfa" mandaria ao banco um texto que ele recusa.
 */
export function confereDigitado(digitado: string, esperado: string): boolean {
  const a = digitado.trim()
  return a !== '' && a === esperado.trim()
}
