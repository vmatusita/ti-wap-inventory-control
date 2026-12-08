import { z } from 'zod'
import { TETOS_COLUNA } from '@/lib/validators/tetos-coluna'
import { Constants } from '@/lib/types/database'
import { dataOpcionalSchema, dataRealSchema } from '@/lib/validators/data'
import { canonicalizarPatrimonio, exemploPatrimonio, type FormatoPatrimonio } from '@/lib/patrimonio'

// Edicao de dados CADASTRAIS do ativo (OS-F2 3.2.4). SO campos NAO derivados:
// specs, hostname, observacoes e termo. Status/colaborador/filial NAO entram
// aqui — mudam apenas por movimentacao (a fonte da verdade).
const opcional = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v),
  z.string().trim().optional(),
)

// F25 — campos do celular: mesma régua, com o teto de 60 do `camposTermoSchema`.
const opcionalCurto = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v),
  z.string().trim().max(60, 'No máximo 60 caracteres').optional(),
)

export const editarAtivoSchema = z.object({
  id: z.string().uuid(),
  memoria: opcional,
  armazenamento: opcional,
  processador: opcional,
  hostname: opcional,
  // F25 — campos próprios do celular. Entram SEMPRE no schema (e no formulário),
  // mesmo para outras categorias: só o RENDER é condicional. A action reescreve
  // todas as colunas a cada save, então um campo ausente do payload viraria NULL
  // — é assim que se apagaria em silêncio o IMEI de um celular salvo por um
  // caminho que não populasse o campo.
  telefone: opcionalCurto,
  imei: opcionalCurto,
  pulsus: opcionalCurto,
  observacoes: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z
      .string()
      .trim()
      .max(TETOS_COLUNA.ativos.observacoes.teto, `Observações: no máximo ${TETOS_COLUNA.ativos.observacoes.teto} caracteres`)
      .optional(),
  ),
  // termo: '' (vazio) = "não informado" -> null no banco.
  termo_assinado: z.preprocess(
    (v) => (v === '' || v == null ? null : v),
    z.enum(Constants.public.Enums.termo_status).nullable(),
  ),
  // MESMA régua do `data` de `confirmarAssinaturaSchema` logo abaixo — os dois
  // caminhos gravam a MESMA coluna `ativos.termo_data`. Com regex puro, '2026-02-30'
  // e '0000-01-01' passavam e só o Postgres reclamava (22008), o que na tela vira
  // "Não foi possível concluir a operação" em vez de um erro no campo.
  // `dataRealSchema` = regex + round-trip por `dataISO`; SEM teto de futuro, de
  // propósito (decisão registrada: `termo_data` não tem teto).
  termo_data: z.preprocess(
    (v) => (v === '' || v == null ? null : v),
    dataRealSchema('Data inválida').nullable(),
  ),
})

export type EditarAtivoInput = z.infer<typeof editarAtivoSchema>

// Anotação na linha do tempo (F3B): nota avulsa, imutável, com autor + data.
export const anotacaoSchema = z.object({
  ativo_id: z.string().uuid('Ativo inválido'),
  texto: z
    .string()
    .trim()
    .min(1, 'Escreva a anotação')
    .max(TETOS_COLUNA.anotacoes.texto.teto, `Anotação: no máximo ${TETOS_COLUNA.anotacoes.texto.teto} caracteres`),
})

// ---------------------------------------------------------------------------
// B6 (F6B) — confirmar / desfazer assinatura do termo. Só `sim` encerra a
// pendência (spec §; enum termo_status). O autor+quando do ato ficam na
// `anotacoes` (imutável) — `ativos` não tem coluna de autor.
// ---------------------------------------------------------------------------
export const confirmarAssinaturaSchema = z.object({
  ativo_id: z.string().uuid('Ativo inválido'),
  // Data da assinatura (pura). Ausente = hoje (resolvido no servidor). `termo_data`
  // NÃO tem teto de futuro — decisão registrada, fixada por teste em
  // `data.test.ts`; o comentário anterior dizia "não-futura" e induzia a erro.
  // `dataOpcionalSchema` é exatamente esta régua (regex + data real, sem futuro).
  data: dataOpcionalSchema,
})

export const desfazerAssinaturaSchema = z.object({
  ativo_id: z.string().uuid('Ativo inválido'),
})

// ---------------------------------------------------------------------------
// B7 (F6B) — corrigir patrimônio. Service tag PREENCHIDA é IMUTÁVEL (identidade do
// equipamento) e nunca é editável; só o patrimônio é corrigível, sempre
// canonicalizado (spec §5, WAP0004491). F15/C1 abre UMA exceção: uma service tag
// VAZIA (ativo importado sem tag) pode ser DEFINIDA — ver definirServiceTagSchema.
// ---------------------------------------------------------------------------
export const corrigirPatrimonioSchema = z.object({
  ativo_id: z.string().uuid('Ativo inválido'),
  patrimonio_novo: z.string().trim().min(1, 'Informe o novo patrimônio'),
})

// ---------------------------------------------------------------------------
// F15/C1 — DEFINIR service tag. Espelho do corrigir-patrimônio, mas SÓ quando a ST
// está VAZIA (a action recusa se já houver ST — imutável). Transcrita LITERAL da
// etiqueta (spec §5): sem canonicalização, ao contrário do patrimônio. A colisão do
// par patrimônio + service tag (§5, índice único coalesce(service_tag,'')) é
// traduzida por erros.ts. Ao definir, remove-se só o trecho 'sem service tag' da
// pendência (preservando os demais).
// ---------------------------------------------------------------------------
export const definirServiceTagSchema = z.object({
  ativo_id: z.string().uuid('Ativo inválido'),
  service_tag: z
    .string()
    .trim()
    .min(1, 'Informe a service tag')
    .max(TETOS_COLUNA.ativos.service_tag.teto, 'Service tag longa demais'),
})

export type CorrecaoPatrimonio =
  | { ok: true; patrimonio: string; noop: boolean }
  | { ok: false; erro: string }

// Valida e canonicaliza o patrimônio novo contra o atual (correção — B7). PURA:
// serve tanto ao preview do dialog (cliente) quanto à Server Action. `noop` =
// o novo, canonicalizado, é igual ao atual (nada a corrigir). `atual` pode ser
// null (F7E — ativo importado SEM patrimônio; o "de" é vazio e nunca é no-op).
// F70B: `f` é a régua da empresa — na action, a da guarda; no dialog, a prop que a página passa (a escolhida).
export function validarCorrecaoPatrimonio(
  atual: string | null,
  patrimonioNovoRaw: string,
  f: FormatoPatrimonio,
): CorrecaoPatrimonio {
  const canon = canonicalizarPatrimonio(patrimonioNovoRaw, f)
  if (!canon) {
    return {
      ok: false,
      erro: `Patrimônio fora do formato (ex.: ${exemploPatrimonio(f, 1234)}).`,
    }
  }
  return { ok: true, patrimonio: canon, noop: canon === atual }
}
