import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { traduzErroBanco } from './erros'
import { COMPRIMENTO_TRADUZIDO } from '@/lib/supabase/erros-do-banco'
import { constraintsDeTamanho } from '@/lib/validators/tetos-coluna'

// F7F (OS §2) — revisão adversarial do "erro genérico" do Substituir tudo. A
// `traduzErroBanco` é função pura testável, MAS com dois efeitos colaterais que os
// testes precisam domar: (1) chama `console.error` no fallback; (2) lê
// `process.env.NODE_ENV` para decidir se devolve a mensagem crua (dev) ou a
// genérica (prod). Silenciamos o console e restauramos o NODE_ENV a cada teste.
//
// Dados 100% fictícios — nenhuma mensagem aqui vem de um erro real de produção.

let spyErro: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  spyErro = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  spyErro.mockRestore()
  // `vi.stubEnv` (usado nos testes do fallback) é restaurado aqui — NODE_ENV é
  // read-only no tipo, então não se atribui direto: stub + unstub.
  vi.unstubAllEnvs()
})

describe('timeout de statement (SQLSTATE 57014)', () => {
  it('mapeia por CODE mesmo com mensagem irreconhecível', () => {
    expect(traduzErroBanco('mensagem qualquer que não casa nada', '57014')).toBe(
      'A importação demorou demais e foi cancelada — tente novamente ou avise o TI.',
    )
  })

  it('mapeia por SUBSTRING (canceling statement due to statement timeout) sem code', () => {
    expect(
      traduzErroBanco('ERROR: canceling statement due to statement timeout'),
    ).toBe('A importação demorou demais e foi cancelada — tente novamente ou avise o TI.')
  })

  it('não vaza a mensagem crua do Postgres e não cai no fallback (sem console.error)', () => {
    traduzErroBanco('canceling statement due to statement timeout', '57014')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

// F24 — os NOMES dos dois índices foram preservados pela migration 0091 justamente para
// estes ramos continuarem casando (nenhum teste ligava o nome no SQL ao nome aqui, então a
// renomeação teria matado a tradução em SILÊNCIO). O que mudou é o ALCANCE: desde a 0091 a
// identidade é por filial, então a colisão significa "já existe NESTA FILIAL" — e o texto
// tem de dizer isso, senão manda procurar duplicata onde não há.
describe('índice parcial do import (23505 — service tag sem patrimônio)', () => {
  it('mapeia pela constraint específica (ativos_service_tag_sem_patrimonio_uidx)', () => {
    const msg =
      'duplicate key value violates unique constraint "ativos_service_tag_sem_patrimonio_uidx"'
    const t = traduzErroBanco(msg, '23505')
    expect(t).toContain('sem patrimônio com essa service tag')
    expect(t).toContain('nesta filial')
  })

  it('não colide com o índice composto de patrimônio', () => {
    const msg =
      'duplicate key value violates unique constraint "ativos_patrimonio_service_tag_uidx"'
    expect(traduzErroBanco(msg, '23505')).toBe(
      'Já existe um ativo com esse patrimônio e service tag nesta filial.',
    )
  })
})

describe('raises P0001 da RPC importar_ativos_substituir', () => {
  // As substrings são as EXATAS que a RPC (migration 0034) levanta — se a RPC mudar
  // o texto, estes testes quebram e obrigam a reconciliar o mapa. Confirmadas em DEV.
  const casos: [string, string][] = [
    [
      'O estado da filial mudou desde o preview/backup (ativos 16/0, movs 23/0, anotações 0/0, termos 0/0). Gere o preview novamente antes de aplicar.',
      'O estado da filial mudou desde o preview. Gere o preview novamente antes de aplicar.',
    ],
    [
      'Plano de import vazio: ao menos 1 ativo é obrigatório.',
      'O plano de import está vazio. Gere o preview novamente.',
    ],
    [
      'Há termo(s) gerado(s) que misturam esta filial com outra — substituição bloqueada. Resolva os termos antes.',
      'Há termo(s) que misturam esta filial com outra. Resolva os termos antes de substituir.',
    ],
    [
      'Patrimônio inválido no plano: "12345" (esperado ^[A-Z]{2,4}\\d{7}$ ou nulo).',
      'Há um patrimônio fora do padrão no plano. Gere o preview novamente.',
    ],
    [
      'Categoria inválida "impressora" no ativo WAP0001234 (fora do enum categoria_ativo).',
      'Há um valor inválido no plano (categoria ou estado do ativo). Gere o preview novamente.',
    ],
    [
      'Estado-alvo inválido "sumido" no ativo (sem patrimônio) (fora do enum status_ativo).',
      'Há um valor inválido no plano (categoria ou estado do ativo). Gere o preview novamente.',
    ],
    [
      'Plano tem par (patrimônio, service tag) duplicado — cada ativo com patrimônio deve ser único.',
      'O plano tem ativos com identidade repetida (patrimônio + service tag). Corrija o CSV e gere o preview novamente.',
    ],
    [
      'Plano tem service tag repetida entre ativos sem patrimônio — a tag é a identidade quando não há patrimônio.',
      'O plano tem ativos com identidade repetida (patrimônio + service tag). Corrija o CSV e gere o preview novamente.',
    ],
    [
      'Divergência: 15 ativos criados para 16 no plano.',
      'A conferência do import não bateu e nada foi alterado — gere o preview novamente. Se persistir, avise o TI.',
    ],
    [
      'Divergência (agregada) nas linhas sem patrimônio e sem service tag: a contagem por estado × colaborador não bate entre plano e banco.',
      'A conferência do import não bateu e nada foi alterado — gere o preview novamente. Se persistir, avise o TI.',
    ],
  ]

  it.each(casos)('mapeia o raise para texto limpo e estável: %s', (raw, esperado) => {
    // A RPC não devolve SQLSTATE customizado para P0001 além do próprio 'P0001';
    // o mapa reconhece pela substring da mensagem (que é NOSSA, pt-BR).
    expect(traduzErroBanco(raw, 'P0001')).toBe(esperado)
  })

  it('nenhum P0001 conhecido cai no fallback (não loga)', () => {
    for (const [raw] of casos) traduzErroBanco(raw, 'P0001')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

describe('fallback — código desconhecido nunca vaza o texto cru do Postgres em produção', () => {
  const CRU = 'ERROR: something raw and internal from postgres 42P01 relation does not exist'

  it('em produção devolve a mensagem GENÉRICA (nunca o texto cru) e LOGA', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const out = traduzErroBanco(CRU, 'XX999')
    expect(out).toBe('Não foi possível concluir a operação. Tente novamente.')
    expect(out).not.toContain('postgres')
    expect(out).not.toContain('42P01')
    // F55 (10/09/2026) — o rastro mudou de FORMA, não de existência: o par
    // `{ code, mensagem }` que a F7F mandou registrar continua saindo inteiro, agora
    // nos campos nativos do funil (`erro.codigo` e `erro.mensagem`), numa LINHA
    // JSON só. O requisito medido aqui — "o texto cru nunca chega na tela, mas
    // chega no servidor" — é o mesmo; é o objeto que se mexeu, por desenho.
    expect(spyErro).toHaveBeenCalledOnce()
    const linha = JSON.parse(String(spyErro.mock.calls[0][0]))
    expect(linha.escopo).toBe('erros.nao-mapeado')
    expect(linha.erro.codigo).toBe('XX999')
    expect(linha.erro.mensagem).toBe(CRU)
  })

  it('fora de produção devolve a mensagem crua (debug) — e ainda LOGA o par {code, mensagem}', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const out = traduzErroBanco(CRU, 'XX999')
    expect(out).toBe(CRU)
    expect(spyErro).toHaveBeenCalledOnce()
  })

  it('mensagem null/undefined não quebra e loga com mensagem null', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(traduzErroBanco(null, null)).toBe('Não foi possível concluir a operação. Tente novamente.')
    expect(spyErro).toHaveBeenCalledOnce()
    const linha = JSON.parse(String(spyErro.mock.calls[0][0]))
    expect(linha.escopo).toBe('erros.nao-mapeado')
    expect(linha.erro.codigo).toBeNull()
    expect(linha.erro.mensagem).toBe('[sem mensagem]')
  })
})

// F56 (Frente E) — o vocabulário de unidades (nome de filial × apelido,
// migration 0139, Decisões 1/2/13 do PLAN-F56). Os dois índices únicos
// traduzem para uma frase ESPECÍFICA (a pré-checagem em `dono-do-termo.ts` já
// deu a mensagem precisa antes de escrever; estes ramos só cobrem a corrida
// rara de dois admins simultâneos). O P0001 do gatilho `vocabulario_unidades_
// guarda` — que JÁ nomeia o termo e a filial dona, em pt-BR — recebe de
// propósito uma frase GENÉRICA (a doutrina do arquivo: nunca extrair valor
// dinâmico de dentro da mensagem do banco).
describe('vocabulário de unidades (F56 · migration 0139)', () => {
  it('índice único do NOME da filial (filiais_nome_chave_uidx)', () => {
    const msg = 'duplicate key value violates unique constraint "filiais_nome_chave_uidx"'
    expect(traduzErroBanco(msg, '23505')).toBe(
      'Já existe uma filial com este nome (a comparação ignora acento, maiúscula e espaço a mais). Atualize a página e tente de novo.',
    )
  })

  it('índice único do APELIDO (unidades_apelidos_apelido_chave_uidx)', () => {
    const msg =
      'duplicate key value violates unique constraint "unidades_apelidos_apelido_chave_uidx"'
    expect(traduzErroBanco(msg, '23505')).toBe(
      'Este apelido já está cadastrado para alguma filial. Atualize a página e tente de novo.',
    )
  })

  it('nenhum dos dois cai no genérico de "duplicate key" (ramo específico ganha)', () => {
    const nome = traduzErroBanco(
      'duplicate key value violates unique constraint "filiais_nome_chave_uidx"',
      '23505',
    )
    const apelido = traduzErroBanco(
      'duplicate key value violates unique constraint "unidades_apelidos_apelido_chave_uidx"',
      '23505',
    )
    const generico = 'Já existe um registro com esses dados. Atualize a página e tente de novo.'
    expect(nome).not.toBe(generico)
    expect(apelido).not.toBe(generico)
  })

  it.each([
    // As quatro frases exatas do P0001 de `vocabulario_unidades_guarda` (migration
    // 0139) — nome × apelido, nos dois sentidos, e a própria filial.
    'Este termo já é o próprio nome da filial Serra.',
    'Este nome não pode repetir o nome de outra filial (Matriz).',
    'Este apelido já é apelido desta própria filial (Serra).',
    'Este apelido já é apelido de outra filial (Matriz).',
  ])('o P0001 do gatilho vira a frase GENÉRICA, sem repassar o texto do banco: %s', (raw) => {
    const t = traduzErroBanco(raw, 'P0001')
    expect(t).toBe(
      'Este nome ou apelido já está em uso (por outra filial, ou por esta mesma do outro lado). Atualize a página para ver qual, e tente de novo.',
    )
    // A doutrina do arquivo: nunca vazar o nome dinâmico que o Postgres interpolou.
    expect(t).not.toContain('Serra')
    expect(t).not.toContain('Matriz')
  })

  it('nenhum dos ramos de vocabulário cai no fallback (não loga)', () => {
    traduzErroBanco('duplicate key value violates unique constraint "filiais_nome_chave_uidx"', '23505')
    traduzErroBanco(
      'duplicate key value violates unique constraint "unidades_apelidos_apelido_chave_uidx"',
      '23505',
    )
    traduzErroBanco('Este termo já é o próprio nome da filial Serra.', 'P0001')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

describe('escritas atômicas "ativos + anotação" (reauditoria 18/09/2026, item U · 0149)', () => {
  const FRASE =
    'Este ativo não foi encontrado ou saiu do seu vínculo de filial enquanto você salvava. Nada foi gravado — atualize a página e tente de novo.'

  it('as quatro recusas singulares (P0002) viram a MESMA frase de operador, nunca o genérico', () => {
    for (const verbo of ['corrigido', 'definido', 'confirmado', 'desfeito']) {
      const m = `Ativo não encontrado, ou fora do seu vínculo de escrita — nada foi ${verbo}.`
      expect(traduzErroBanco(m, 'P0002')).toBe(FRASE)
    }
  })

  it('a grafia sem acento (o caminho RPC → PostgREST pode perdê-lo) casa igual', () => {
    expect(traduzErroBanco('Ativo nao encontrado, ou fora do seu vinculo de escrita — nada foi corrigido.', 'P0002')).toBe(FRASE)
  })

  // Revisão de código de 22/09/2026 (0151): a pré-condição das três singulares, reconferida no
  // banco — a segunda de duas escritas simultâneas recusa com frase própria, nunca o genérico.
  it('as três recusas de pré-condição da 0151 (P0001) viram frase de operador', () => {
    const casos: [string, RegExp][] = [
      ['A service tag deste ativo acabou de ser definida — nada foi gravado.', /^A service tag deste ativo acabou de ser definida, por outra pessoa/],
      ['Este termo acabou de ser confirmado como assinado — nada foi gravado de novo.', /^Este termo acabou de ser confirmado como assinado, por outra pessoa/],
      ['A confirmação deste termo acabou de ser desfeita — nada foi gravado de novo.', /^A confirmação deste termo acabou de ser desfeita, por outra pessoa/],
      ['A confirmacao deste termo acabou de ser desfeita — nada foi gravado de novo.', /^A confirmação deste termo acabou de ser desfeita, por outra pessoa/],
    ]
    for (const [m, esperado] of casos) expect(traduzErroBanco(m, 'P0001')).toMatch(esperado)
  })

  // Revisão de código de 22/09/2026: a quinta RPC (o lote) recusa com 42501 e caía no
  // genérico de permissão, que diz a quem tem o cargo certo que o cargo não permite.
  it('a recusa do LOTE (42501) tem frase própria, e não o genérico de permissão', () => {
    const LOTE =
      'O lote não foi confirmado: um ou mais termos saíram do seu vínculo de filial enquanto você confirmava. Nada foi confirmado — atualize a página e tente de novo.'
    const m =
      'Não foi possível confirmar o lote inteiro — um ou mais termos estão fora do seu vínculo de filial. Nada foi confirmado.'
    expect(traduzErroBanco(m, '42501')).toBe(LOTE)
    expect(traduzErroBanco(m.normalize('NFD').replace(/[̀-ͯ]/g, ''), '42501')).toBe(LOTE)
    expect(traduzErroBanco(m, '42501')).not.toMatch(/seu cargo/)
  })
})

describe('retrocompat — chamada com 1 argumento (sem code) segue funcionando', () => {
  it('mapeia por substring sem passar o SQLSTATE', () => {
    expect(traduzErroBanco('violates foreign key constraint')).toBe(
      'Um dos valores informados (motivo ou filial) não existe mais.',
    )
    expect(traduzErroBanco('new row violates row-level security policy')).toBe(
      'Sem permissão para esta operação: seu cargo ou suas filiais de escrita não permitem. Se seu acesso mudou agora, recarregue a página; se não, fale com um administrador.',
    )
  })

  // F21 — negativa por CARGO/VÍNCULO. O texto antigo ("Faça login novamente") mentia para
  // quem é `consulta` ou é operador sem a filial vinculada: relogar não muda nada.
  describe('permissão por cargo e filial (F21)', () => {
    it('reconhece a guarda de admin da RPC de import pela mensagem', () => {
      expect(
        traduzErroBanco('Apenas administradores podem executar o import de startup.'),
      ).toBe('Esta ação é restrita a administradores.')
    })

    it('reconhece a guarda de vínculo de criar_compra_lote (com e sem acento)', () => {
      const esperado = 'Você não tem permissão de escrita nesta filial. Fale com um administrador.'
      expect(traduzErroBanco('Sem permissao de escrita na filial 3 (cadastro de compra).')).toBe(
        esperado,
      )
      expect(traduzErroBanco('Sem permissão de escrita na filial 3 (cadastro de compra).')).toBe(
        esperado,
      )
    })

    it('traduz o SQLSTATE 42501 mesmo sem texto reconhecível na mensagem', () => {
      // É o caso do grant de coluna de `profiles` ("permission denied for column papel")
      // e de qualquer recusa de policy que venha só com o code.
      expect(traduzErroBanco('algo cru do postgres', '42501')).toBe(
        'Sem permissão para esta operação: seu cargo ou suas filiais de escrita não permitem. Se seu acesso mudou agora, recarregue a página; se não, fale com um administrador.',
      )
    })

    it('a guarda mais específica ganha da genérica de 42501', () => {
      // A RPC do import levanta 42501 COM a mensagem própria: tem de sair a mensagem de
      // admin, não a genérica de cargo/filial.
      expect(
        traduzErroBanco('Apenas administradores podem executar o import de startup.', '42501'),
      ).toBe('Esta ação é restrita a administradores.')
    })
  })
})

describe('o gatilho do kit (F64 · 0164): o motivo tem de existir na empresa do kit', () => {
  const FRASE = 'O motivo deste kit não existe na empresa do kit.'
  const ESPERADO = 'O motivo escolhido não está cadastrado para a empresa deste kit. Escolha outro motivo ou deixe o kit sem motivo.'

  it('a recusa do gatilho (23503, frase própria) vira a frase do kit — não a da FK genérica', () => {
    expect(traduzErroBanco(FRASE, '23503')).toBe(ESPERADO)
    expect(traduzErroBanco(FRASE, '23503')).not.toBe('Um dos valores informados (motivo ou filial) não existe mais.')
  })

  it('a grafia sem acento também (as mensagens viajam por caminhos diferentes)', () => {
    expect(traduzErroBanco('O motivo deste kit nao existe na empresa do kit.', '23503')).toBe(ESPERADO)
  })

  it('a FK de VERDADE continua no ramo genérico (o do kit não a engole)', () => {
    expect(
      traduzErroBanco('insert or update on table "movimentacoes" violates foreign key constraint "movimentacoes_motivo_fkey"', '23503'),
    ).toBe('Um dos valores informados (motivo ou filial) não existe mais.')
  })

  it('a recusa do kit não cai no fallback (não loga)', () => {
    traduzErroBanco(FRASE, '23503')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

describe('as guardas do tenant (F65 · 0173): frases próprias, antes dos ramos genéricos', () => {
  const EMPRESA = 'A empresa de um registro não muda (tabela ativos).'
  const EMPRESA_ESPERADO = 'A empresa de um registro não pode ser trocada. Nada foi gravado.'
  const TERMO = 'O termo cita movimentação ou ativo que não é da empresa do termo.'
  const TERMO_ESPERADO = 'Este termo cita uma movimentação ou um ativo de outra empresa. Nada foi gravado — atualize a página e gere o termo de novo.'

  it('a guarda_empresa (42501) vira a frase dela — não a do cargo/filial', () => {
    expect(traduzErroBanco(EMPRESA, '42501')).toBe(EMPRESA_ESPERADO)
    expect(traduzErroBanco('A empresa de um registro nao muda (tabela itens).', '42501')).toBe(EMPRESA_ESPERADO)
  })

  it('a integridade do termo (23503, sem "foreign key") vira a frase dela — não a da FK genérica', () => {
    expect(traduzErroBanco(TERMO, '23503')).toBe(TERMO_ESPERADO)
    expect(traduzErroBanco('O termo cita movimentacao ou ativo que nao e da empresa do termo.', '23503')).toBe(TERMO_ESPERADO)
  })

  it('o 42501 de RLS continua no ramo genérico (a guarda não o engole)', () => {
    expect(traduzErroBanco('new row violates row-level security policy for table "ativos"', '42501')).not.toBe(EMPRESA_ESPERADO)
  })

  it('nenhuma das duas cai no fallback (não loga)', () => {
    traduzErroBanco(EMPRESA, '42501')
    traduzErroBanco(TERMO, '23503')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

// F69B (04/12/2026) — as três recusas 42501 da plataforma (0228, 0230), com as frases REAIS dos `raise`. A do "não pode ser
// membro" contém "conta do suporte do sistema": o ramo dela vem antes (revisão adversarial app-2).
describe('a plataforma fora de membros (F69B · 0228/0230): três frases próprias, nenhuma engolida pela outra', () => {
  const GERIDA = 'Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.'
  const DEV = 'O cargo Desenvolvedor não se concede a usuários de uma empresa.'
  const MEMBRO = 'A conta do suporte do sistema não pode ser membro de uma empresa.'

  it('cada frase do banco vira a SUA frase (o 42501 genérico não as engole)', () => {
    expect(traduzErroBanco(GERIDA, '42501')).toBe(GERIDA)
    expect(traduzErroBanco(DEV, '42501')).toBe(DEV)
    expect(traduzErroBanco(MEMBRO, '42501')).toBe(MEMBRO)
  })

  it('as sem acento também casam', () => {
    expect(traduzErroBanco('O cargo Desenvolvedor nao se concede a usuarios de uma empresa.', '42501')).toBe(DEV)
    expect(traduzErroBanco('A conta do suporte do sistema nao pode ser membro de uma empresa.', '42501')).toBe(MEMBRO)
  })

  it('nenhuma cai no fallback (não loga)', () => {
    for (const m of [GERIDA, DEV, MEMBRO]) traduzErroBanco(m, '42501')
    expect(spyErro).not.toHaveBeenCalled()
  })
})

// F66B (12/11/2026) — o 23514 de um teto de comprimento do BANCO. A mensagem é a do Postgres, no formato medido no PG 17
// (`new row for relation "<t>" violates check constraint "<nome>"`, INSERT e UPDATE; o roteiro
// comprimento_comportamento.sql a captura de verdade, M1). Nenhum valor real: só nomes de esquema.
describe('teto de comprimento (23514, F66B)', () => {
  const msg = (t: string, nome: string) => `new row for relation "${t}" violates check constraint "${nome}"`

  it.each(constraintsDeTamanho().map((c) => [c.nome, c] as const))('%s vira a frase com o campo e o teto', (_n, c) => {
    const frase = traduzErroBanco(msg(c.tabela, c.nome), '23514')
    expect(frase).toBe(`O campo ${c.rotuloNaFrase} aceita no máximo ${c.tetoNaFrase} caracteres.`)
    expect(frase).toContain(String(c.tetoNaFrase))
    expect(spyErro).not.toHaveBeenCalled()
  })

  it('um derivado (a chave) cita a ORIGEM: o rótulo e o teto do campo que o operador digitou', () => {
    expect(traduzErroBanco(msg('colaboradores', 'colaboradores_nome_chave_tamanho'), '23514')).toBe(
      'O campo Nome do colaborador aceita no máximo 120 caracteres.',
    )
  })

  it('as de comprimento anteriores à F66B têm frase própria', () => {
    expect(traduzErroBanco(msg('anotacoes', 'anotacao_texto_len'), '23514')).toBe(COMPRIMENTO_TRADUZIDO.anotacao_texto_len.frase)
    expect(traduzErroBanco(msg('unidades_apelidos', 'unidades_apelidos_apelido_tamanho'), '23514')).toBe(
      'O apelido precisa ter entre 2 e 80 caracteres.',
    )
  })

  it('a frase vale sem o code (chamadores antigos passam só a mensagem) e com o code do import', () => {
    expect(traduzErroBanco(msg('ativos', 'ativos_marca_tamanho'))).toBe('O campo Marca aceita no máximo 60 caracteres.')
  })

  it('um CHECK que NÃO é de comprimento segue o ramo dele', () => {
    expect(traduzErroBanco(msg('lancamentos_item', 'lanc_item_chamado'), '23514')).not.toContain('aceita no máximo')
  })

  it('um CHECK desconhecido terminado em _tamanho não inventa frase: cai no genérico, e registra', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(traduzErroBanco(msg('ativos', 'ativos_coluna_inexistente_tamanho'), '23514')).toBe(
      'Não foi possível concluir a operação. Tente novamente.',
    )
    expect(spyErro).toHaveBeenCalled()
  })
})
