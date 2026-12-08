import { describe, it, expect } from 'vitest'
import { schemaDevolucaoFornecedor } from '@/lib/validators/devolucao-fornecedor'
import { formatoPatrimonio } from '@/lib/patrimonio'

// F70B (decisão 10): os schemas viraram fábricas e a régua virou argumento — só a CHAMADA mudou, nenhuma asserção.
const devolverFornecedorSchema = schemaDevolucaoFornecedor(formatoPatrimonio(7, 'WAP'))
const substitutoSchema = devolverFornecedorSchema.shape.substituto.unwrap()

// F15/C1 — o cadastro do SUBSTITUTO (devolução ao fornecedor) passou a EXIGIR service
// tag, espelho da compra. "Sem substituto" (null) segue válido. Data fixa no passado
// para nunca esbarrar na regra "não-futura" (dataNaoFuturaSchema).
const UUID = '11111111-2222-4333-8444-555555555555'
// Base SEM service tag (para os casos que a omitem) e a versão COM tag derivada dela —
// evita destructuring de descarte (`{ service_tag: _omit, ...rest }`, que o lint acusa).
const substitutoSemTag = {
  patrimonio: 'WAP0001234',
  categoria: 'notebook',
  marca: 'Dell',
  modelo: 'Latitude 5440',
  filial_id: 1,
  data: '2020-01-01',
}
const substitutoBase = { ...substitutoSemTag, service_tag: 'ST1' }

describe('substitutoSchema (F15/C1 — service tag obrigatória)', () => {
  it('aceita substituto com service tag', () => {
    expect(substitutoSchema.safeParse(substitutoBase).success).toBe(true)
  })

  it('recusa substituto sem service tag (ausente)', () => {
    const r = substitutoSchema.safeParse(substitutoSemTag)
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error.issues.some((i) => /service tag/i.test(i.message))).toBe(true)
    }
  })

  it('recusa service tag vazia ou só espaços', () => {
    expect(substitutoSchema.safeParse({ ...substitutoBase, service_tag: '' }).success).toBe(false)
    expect(substitutoSchema.safeParse({ ...substitutoBase, service_tag: '  ' }).success).toBe(false)
  })
})

describe('devolverFornecedorSchema', () => {
  it('aceita "sem substituto" (null)', () => {
    const r = devolverFornecedorSchema.safeParse({
      ativo_id: UUID,
      data: '2020-01-01',
      substituto: null,
    })
    expect(r.success).toBe(true)
  })

  it('exige service tag quando há substituto', () => {
    const r = devolverFornecedorSchema.safeParse({
      ativo_id: UUID,
      data: '2020-01-01',
      substituto: substitutoSemTag,
    })
    expect(r.success).toBe(false)
  })
})
