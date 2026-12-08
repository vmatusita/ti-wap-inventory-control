import { z } from 'zod'
import { Constants } from '@/lib/types/database'
import { dataNaoFuturaSchema } from '@/lib/validators/data'
import {
  MAX_LOTE_COMPRA,
  exemploPatrimonio,
  patrimonioCanonicoRe,
  type FormatoPatrimonio,
} from '@/lib/patrimonio'

// Entrada de equipamento novo (tipo `compra` — spec §8 regra 8 / OS-F2 3.5.5).
// Cadastra o ativo (nasce em_estoque) + registra a movimentação `compra`.
//
// F70B (PLAN-F70B decisão 10) — o schema é uma FÁBRICA: `schemaCompra(formato)`. A régua do patrimônio é da empresa
// das filiais do lote, e a action a tira da GUARDA (`marcaDaEmpresaNaSessao(supabase, aut.empresaId)`); cada chamada
// devolve um schema novo (a régua de uma empresa não vaza para outra).

const opcional = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v),
  z.string().trim().optional(),
)

// F25 — mesma régua, com o teto de 60 dos campos de celular do termo.
const opcionalCurto = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v),
  z.string().trim().max(60, 'No máximo 60 caracteres').optional(),
)

function schemaItemCompra(f: FormatoPatrimonio) {
  return z.object({
  patrimonio: z
    .string()
    .regex(patrimonioCanonicoRe(f), `Patrimônio fora do formato canônico (ex.: ${exemploPatrimonio(f, 6026)})`),
  // F15/C1 — service tag OBRIGATÓRIA no cadastro manual (todas as categorias). O import
  // segue aceitando vazia (nasce com pendência 'sem service tag') — a regra vale só dentro
  // do sistema. Mensagem em pt-BR também no caso ausente (preprocess '' → undefined).
  service_tag: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.string({ message: 'Informe a service tag' }).trim().min(1, 'Informe a service tag'),
  ),
  })
}

/** O schema do lote de compra NA RÉGUA da empresa (o item é `.shape.itens.element`). */
export function schemaCompra(f: FormatoPatrimonio) {
  return z.object({
  itens: z
    .array(schemaItemCompra(f))
    .min(1, 'Adicione ao menos um patrimônio')
    .max(MAX_LOTE_COMPRA, `O lote aceita no máximo ${MAX_LOTE_COMPRA} itens`),
  // Dados cadastrais compartilhados do modelo comprado (OS-F2 3.3.1 / 3.5.5).
  categoria: z.enum(Constants.public.Enums.categoria_ativo, {
    message: 'Escolha a categoria',
  }),
  marca: z.string().trim().min(1, 'Informe a marca'),
  modelo: z.string().trim().min(1, 'Informe o modelo'),
  memoria: opcional,
  armazenamento: opcional,
  processador: opcional,
  fornecedor: opcional,
  // F25 — campos próprios do CELULAR (migration 0101). Opcionais e sem máscara:
  // o legado vem sujo e o resto da casa é texto livre. O `max(60)` espelha o
  // `camposTermoSchema`, que é para onde eles vão no termo.
  // ⚠ São por UNIDADE por natureza (dois aparelhos nunca têm o mesmo IMEI), e o
  // form só os oferece quando o lote tem UMA unidade — ver nova-compra-form.tsx.
  telefone: opcionalCurto,
  imei: opcionalCurto,
  pulsus: opcionalCurto,
  filial_id: z.number().int().positive('Escolha a filial que recebeu'),
  // Observação da compra (nº da nota fiscal etc.) — vai na movimentação `compra`.
  observacao: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.string().trim().max(500, 'Observação: no máximo 500 caracteres').optional(),
  ),
  data: dataNaoFuturaSchema,
})
  // F25 — a regra "telefone/IMEI/Pulsus são de CADA APARELHO" passa a valer no
  // SERVIDOR, e não só no formulário.
  //
  // ⚠ Sem isto, a regra existia apenas na UI (o form esconde os campos quando o
  // lote tem 2+ unidades e nem os manda). Mas `registrarCompra` grava os três com
  // um `.in('id', ids)` sobre TODOS os ativos criados: um request forjado — ou uma
  // mudança futura no formulário — escreveria o MESMO IMEI em vinte aparelhos, que
  // é exatamente a corrupção silenciosa que a decisão desta fase quis evitar. A
  // doutrina da casa é que a UI é a segunda linha, nunca a única.
  //
  // Recusa em vez de descartar em silêncio: nenhum caminho legítimo produz este
  // payload, então recebê-lo significa que algo está errado — e engolir seria
  // esconder o erro.
  .superRefine((v, ctx) => {
    const extras = [v.telefone, v.imei, v.pulsus].filter(Boolean)
    if (extras.length === 0) return
    if (v.categoria !== 'celular') {
      ctx.addIssue({
        code: 'custom',
        path: ['imei'],
        message: 'Nº do telefone, IMEI e Pulsus valem apenas para a categoria Celular.',
      })
      return
    }
    if (v.itens.length > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['imei'],
        message:
          'Nº do telefone, IMEI e Pulsus são de cada aparelho — preencha-os na ficha depois de cadastrar o lote.',
      })
    }
  })
}

export type CompraLoteInput = z.infer<ReturnType<typeof schemaCompra>>
