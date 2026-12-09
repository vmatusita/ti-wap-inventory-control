import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect , vi } from 'vitest'

// F49 — um módulo de `@/lib/queries/**` (ou algo que ele alcança) passou a declarar
// `import 'server-only'`, que é a fronteira RSC: ele existe para QUEBRAR o build se um
// Client Component importar a query. No ambiente `node` do Vitest esse import lança
// sempre, então o stub vazio. Não afrouxa nada — quem prova a fronteira é o
// `npm run build` (ver `src/lib/queries/servidor-apenas.test.ts`).
vi.mock('server-only', () => ({}))
import { CATEGORIAS, PAGINAS, ancorasDaPagina, paginaPorSlug } from '@/lib/ajuda/registry'
import { textoDaPagina } from '@/lib/ajuda/indice'
import { normalizarBusca } from '@/lib/ajuda/busca'
import { STATUS_META } from '@/lib/dominio'
import { MAX_LOTE_MOVIMENTACAO } from '@/lib/validators/movimentacao'
import {
  PAPEIS,
  PAPEL_DESCRICAO,
  PAPEL_ROTULO,
  type PapelUsuario,
} from '@/lib/auth/papeis'
import type { Bloco, PaginaAjuda } from '@/lib/ajuda/tipos'

// Completude da categoria "Comece aqui" (F20 · frente C1). O que esta suite trava:
//  - as cinco paginas existem, na ordem do sitemap, e nenhuma perde o bloco de links;
//  - os ROTULOS citados sao os da tela de verdade (menu lateral, tiles do painel,
//    seletor de tema) — os arquivos reais sao lidos e comparados linha a linha;
//  - o que e DERIVADO continua derivado (status, teto do lote, dominios de e-mail);
//  - as frases que outras paginas e o manual antigo dependem continuam de pe.
// Teste so cresce: capacidade documentada aqui nao volta a sumir em silencio.

const RAIZ = process.cwd()

const SLUGS_C1 = [
  'comece-aqui',
  'conceito-movimentacao',
  'identidade-do-equipamento',
  'acesso-e-sessoes',
  'mapa-das-telas',
] as const

function pagina(slug: string): PaginaAjuda {
  const p = paginaPorSlug(slug)
  if (!p) throw new Error(`página não encontrada no registry: ${slug}`)
  return p
}

function texto(slug: string): string {
  return textoDaPagina(pagina(slug))
}

/** `expect(...).toContain` com a mesma normalização da busca (sem acento/caixa). */
function cita(slug: string, ...frases: string[]) {
  const t = texto(slug)
  for (const f of frases) {
    expect(t, `${slug} deveria citar "${f}"`).toContain(normalizarBusca(f))
  }
}

function blocos<T extends Bloco['tipo']>(
  slug: string,
  tipo: T,
): Extract<Bloco, { tipo: T }>[] {
  return pagina(slug).blocos.filter(
    (b): b is Extract<Bloco, { tipo: T }> => b.tipo === tipo,
  )
}

function fonte(...partes: string[]): string {
  return readFileSync(join(RAIZ, ...partes), 'utf8')
}

/** Rótulos de um array `const X = [...]` de um componente real, na ordem da tela. */
function rotulosDe(arquivo: string, constante: string): string[] {
  const src = fonte(...arquivo.split('/'))
  const bloco = src.match(new RegExp(`const ${constante}[\\s\\S]*?= \\[([\\s\\S]*?)\\n\\]`))
  if (!bloco) throw new Error(`${constante} não encontrado em ${arquivo}`)
  return [...bloco[1].matchAll(/rotulo: '([^']+)'/g)].map((m) => m[1])
}

// ---------------------------------------------------------------------------
// A categoria inteira
// ---------------------------------------------------------------------------

describe('categoria "Comece aqui" (frente C1)', () => {
  it('tem exatamente as cinco páginas do sitemap, nesta ordem', () => {
    const naCategoria = PAGINAS.filter((p) => p.categoria === 'comecar').map((p) => p.slug)
    expect(naCategoria).toEqual([...SLUGS_C1])
  })

  it('toda página termina com um bloco de links e todo destino existe', () => {
    for (const slug of SLUGS_C1) {
      const p = pagina(slug)
      const ultimo = p.blocos[p.blocos.length - 1]
      expect(ultimo.tipo, `${slug} não fecha com links`).toBe('links')
      if (ultimo.tipo !== 'links') continue
      expect(ultimo.itens.length).toBeGreaterThan(1)
      for (const r of ultimo.itens) {
        expect(paginaPorSlug(r.slug), `${slug} aponta para ${r.slug}`).toBeDefined()
      }
    }
  })

  it('as âncoras novas são prefixadas pelo radical da página (só as históricas escapam)', () => {
    const historicas = ['quatro-coisas', 'primeiro-dia', 'teclado']
    const radical: Record<string, string> = {
      'comece-aqui': 'comecar-',
      'conceito-movimentacao': 'conceito-',
      'identidade-do-equipamento': 'identidade-',
      'acesso-e-sessoes': 'acesso-',
      'mapa-das-telas': 'mapa-',
    }
    for (const slug of SLUGS_C1) {
      for (const a of ancorasDaPagina(pagina(slug))) {
        if (historicas.includes(a.id)) continue
        expect(a.id.startsWith(radical[slug]), `${slug}#${a.id} sem prefixo`).toBe(true)
      }
    }
  })

  it('toda âncora que OUTRA página cita nestas cinco continua existindo', () => {
    for (const p of PAGINAS) {
      for (const b of p.blocos) {
        if (b.tipo !== 'links') continue
        for (const r of b.itens) {
          if (!r.ancora || !SLUGS_C1.includes(r.slug as (typeof SLUGS_C1)[number])) continue
          const ids = ancorasDaPagina(pagina(r.slug)).map((a) => a.id)
          expect(ids, `${p.slug} -> ${r.slug}#${r.ancora}`).toContain(r.ancora)
        }
      }
    }
  })

  it('os exemplos de patrimônio continuam fictícios nas cinco páginas', () => {
    for (const slug of SLUGS_C1) {
      for (const m of texto(slug).matchAll(/wap\d{7}/g)) {
        expect(['wap0001234', 'wap0004491'], `patrimônio real em ${slug}`).toContain(m[0])
      }
    }
  })
})

// ---------------------------------------------------------------------------
// comece-aqui
// ---------------------------------------------------------------------------

describe('comece-aqui', () => {
  it('traz o vocabulário mínimo do sistema, uma linha por palavra', () => {
    const tabela = blocos('comece-aqui', 'tabela')[0]
    expect(tabela).toBeDefined()
    const palavras = tabela.linhas.map((l) => l[0])
    for (const p of [
      'Ativo',
      'Movimentação',
      'Lote',
      'Item por quantidade',
      'Lançamento',
      'Filial',
      'Termo',
      'Pendência',
      'Kit',
      'Relatório gerado',
    ]) {
      expect(palavras, `falta a palavra "${p}" no vocabulário`).toContain(p)
    }
    for (const linha of tabela.linhas) expect(linha[1].length).toBeGreaterThan(30)
  })

  it('o teto do lote vem da constante — nunca digitado à mão', () => {
    cita('comece-aqui', `até ${MAX_LOTE_MOVIMENTACAO} de uma vez`)
    const src = fonte('src', 'lib', 'ajuda', 'conteudo', 'comece-aqui.ts')
    expect(src).toContain('MAX_LOTE_MOVIMENTACAO')
    expect(src).not.toContain(`até ${MAX_LOTE_MOVIMENTACAO}`)
  })

  it('descreve Pendências como esteira de regularização, com o selo do menu', () => {
    cita(
      'comece-aqui',
      'esteira de regularização',
      'selo âmbar',
      'Nada disso trava a operação',
    )
  })

  it('o roteiro do primeiro dia passa pelas telas de operação', () => {
    const roteiro = blocos('comece-aqui', 'passos').find(
      (b) => b.titulo === 'Um roteiro de 10 minutos',
    )
    expect(roteiro).toBeDefined()
    const t = normalizarBusca(roteiro!.itens.join(' '))
    for (const tela of ['Ativos', 'Movimentações', 'Pendências', 'Itens', 'Relatórios']) {
      expect(t, `o roteiro não passa por ${tela}`).toContain(normalizarBusca(tela))
    }
    expect(t).toContain(normalizarBusca('Ctrl+K'))
    expect(t).toContain(normalizarBusca('Linha do tempo'))
  })

  it('ensina onde achar ajuda depois (o "?", a tecla e o manual)', () => {
    cita('comece-aqui', 'Manual completo (para imprimir)', 'Buscar na documentação')
  })

  it('aponta para as outras quatro páginas da categoria', () => {
    const links = blocos('comece-aqui', 'links')[0].itens.map((r) => r.slug)
    for (const slug of SLUGS_C1.filter((s) => s !== 'comece-aqui')) {
      expect(links).toContain(slug)
    }
  })
})

// ---------------------------------------------------------------------------
// conceito-movimentacao
// ---------------------------------------------------------------------------

describe('conceito-movimentacao', () => {
  it('mostra o que deriva de um registro só', () => {
    const tabela = blocos('conceito-movimentacao', 'tabela')[0]
    expect(tabela).toBeDefined()
    expect(tabela.colunas).toEqual(['Você registra', 'O sistema atualiza sozinho'])
    expect(tabela.linhas.length).toBeGreaterThanOrEqual(6)
    const registros = normalizarBusca(tabela.linhas.map((l) => l[0]).join(' '))
    for (const evento of ['compra', 'saída', 'devolução', 'transferência', 'manutenção', 'item']) {
      expect(registros, `a tabela não cobre "${evento}"`).toContain(normalizarBusca(evento))
    }
  })

  it('mantém o histórico imutável e as duas saídas do erro, com as mensagens reais', () => {
    cita(
      'conceito-movimentacao',
      'não se apagam nem se editam',
      'Só a última movimentação do ativo pode ser estornada',
      'Transição inválida: o ativo não aceita essa movimentação no estado atual.',
      'Ajuste',
      'justificativa',
    )
  })

  it('lista o que fica gravado em cada registro, inclusive o autor', () => {
    cita('conceito-movimentacao', 'Quem registrou', 'de → para')
  })

  it('separa o que é recalculado do que já foi congelado', () => {
    cita('conceito-movimentacao', 'relatório gerado e um termo emitido guardam o texto da época')
  })
})

// ---------------------------------------------------------------------------
// identidade-do-equipamento
// ---------------------------------------------------------------------------

describe('identidade-do-equipamento', () => {
  it('mantém a frase do botão de copiar (contrato do manual antigo)', () => {
    cita('identidade-do-equipamento', 'botão de copiar', 'Copiar patrimônio')
  })

  it('manda as ações de exceção para o menu ⋯ da ficha (F19-UX)', () => {
    cita(
      'identidade-do-equipamento',
      'Mais ações',
      'Corrigir patrimônio',
      'Definir patrimônio',
      'Definir service tag',
    )
  })

  it('diz que a service tag é obrigatória no cadastro manual e imutável depois', () => {
    cita(
      'identidade-do-equipamento',
      'OBRIGATÓRIA em todo cadastro manual',
      'Só o import de startup aceita linha sem ela',
      'Este ativo já tem service tag — ela é imutável (identidade do equipamento).',
    )
  })

  it('cobre o patrimônio ausente e o fora do padrão que existem no acervo', () => {
    cita(
      'identidade-do-equipamento',
      'sem patrimônio',
      'Sem patrimônio',
      'FORA do formato canônico',
      'Patrimônio original',
    )
  })

  it('cita os quatro lugares onde o patrimônio duplicado se resolve', () => {
    cita(
      'identidade-do-equipamento',
      'Patrimônio duplicado — confira a service tag antes de escolher.',
      'patrimônio duplicado: escolha qual',
      'Nada entra sem escolha.',
      // F28/ATV-06 — a coluna condicional "Service Tag" morreu: ela aparecia e
      // sumia conforme a PÁGINA e ainda por cima era `hidden lg:table-cell`,
      // sumindo no celular, que é onde desambiguar mais importa. Virou sublinha
      // da célula de patrimônio, só nas linhas repetidas. A trava acompanha.
      'a service tag em letra menor, logo abaixo do número',
    )
  })
})

// ---------------------------------------------------------------------------
// acesso-e-sessoes
// ---------------------------------------------------------------------------

describe('acesso-e-sessoes', () => {
  // F71 (09/12/2026 · PLAN-F71 decisão 12; decisão 09/12-6): a lista de domínios é DA EMPRESA e mora na aba "Domínios" —
  // a ajuda aponta para ela em vez de repetir uma lista fixa. Substitui "deriva a lista da constante" (o espelho TS saiu):
  // mais forte, porque prende também o rótulo da aba ao componente real e proíbe qualquer domínio de login na fonte.
  it('aponta a lista de domínios para a aba "Domínios" da tela, nunca a digita', () => {
    cita('acesso-e-sessoes', 'aba "Domínios"', 'Administração › Usuários')
    const src = fonte('src', 'lib', 'ajuda', 'conteudo', 'acesso-e-sessoes.ts')
    expect(src).not.toContain('dominios-email')
    expect(src).not.toMatch(/wap\.ind\.br|stefanini\.com/)
    expect(fonte('src', 'components', 'admin', 'usuarios', 'abas-usuarios.tsx')).toContain("rotulo: 'Domínios'")
  })

  // F21: o "nível único" (todo logado podia tudo) foi REVOGADO pela spec §3.1 e
  // pela ADR-002. Esta asserção substitui a antiga e é mais forte: antes cobrava
  // uma frase; agora cobra o vocabulário DERIVADO dos três cargos, a hierarquia
  // em prosa e a ausência das quatro afirmações que passaram a ser mentira.
  it('descreve as duas portas e os três cargos, com o rótulo derivado de cada um', () => {
    cita('acesso-e-sessoes', 'Não existe auto-cadastro')
    for (const p of PAPEIS) cita('acesso-e-sessoes', PAPEL_ROTULO[p])

    // O glossário de cargos vem de `papeis.ts` (via `verbetesCargo`) — rótulo E
    // descrição. Texto de cargo redigitado na página falha aqui.
    const g = blocos('acesso-e-sessoes', 'glossario').find((b) => b.badge === 'neutro')
    expect(g, 'o glossário de cargos sumiu').toBeDefined()
    expect(g!.itens.map((v) => v.chave)).toEqual([...PAPEIS])
    for (const v of g!.itens) {
      expect(v.rotulo).toBe(PAPEL_ROTULO[v.chave as PapelUsuario])
      expect(v.descricao).toBe(PAPEL_DESCRICAO[v.chave as PapelUsuario])
    }
    const src = fonte('src', 'lib', 'ajuda', 'conteudo', 'acesso-e-sessoes.ts')
    expect(src).toContain('verbetesCargo')
    expect(src, 'rótulo de cargo digitado à mão').not.toContain(`'${PAPEL_ROTULO.admin}'`)

    // As afirmações do modelo antigo não podem voltar por descuido.
    const t = texto('acesso-e-sessoes')
    for (const revogada of [
      'nivel unico',
      'nao ha papeis',
      'todo operador ve e faz as mesmas coisas',
      'usuario so de leitura',
    ]) {
      expect(t, `afirmação revogada pela F21: "${revogada}"`).not.toContain(revogada)
    }
  })

  it('separa o CARGO consulta do VISUALIZADOR por senha (nomes parecidos, portas diferentes)', () => {
    // Confundir os dois manda o operador entregar a porta errada: o cargo tem
    // login e vê o sistema inteiro; o visualizador não tem conta e só abre
    // /relatorios. A distinção é explícita na página, não subentendida.
    cita(
      'acesso-e-sessoes',
      `o cargo ${PAPEL_ROTULO.consulta} TEM login`,
      'O visualizador NÃO tem conta',
    )
  })

  it('descreve o vínculo de filiais como regra de ESCRITA, nunca de leitura', () => {
    cita(
      'acesso-e-sessoes',
      'Nas telas de registro, a lista de filiais oferece só aquelas em que você escreve',
      'filial de ORIGEM',
      'recusado INTEIRO',
    )
    expect(ancorasDaPagina(pagina('acesso-e-sessoes')).map((a) => a.id)).toContain(
      'acesso-cargos',
    )
  })

  it('diz que desativar e rebaixar valem no carregamento seguinte', () => {
    cita(
      'acesso-e-sessoes',
      'Seu acesso foi desativado. Fale com um administrador.',
      'Cargo rebaixado no meio do expediente',
      'próximo carregamento',
    )
  })

  it('descreve o shell reduzido do visualizador com os rótulos reais', () => {
    cita(
      'acesso-e-sessoes',
      'Estoque TI · Relatórios',
      'Ao vivo',
      'Gerados',
      'Visualização',
      'Sair',
      'Como ler este relatório',
    )
  })

  // F71 (PLAN-F71 desvio (d)): a ajuda citava "É operador da WAP? Entrar com sua conta", que a tela de senha não diz — e
  // o teste conferia a frase contra a PRÓPRIA ajuda (circular). Agora cada rótulo do rodapé tem de existir na tela real
  // (`acesso-form.tsx`) E na ajuda.
  it('cita a tela de senha com os rótulos REAIS dela', () => {
    const tela = fonte('src', 'components', 'relatorios', 'acesso-form.tsx')
    for (const rotulo of ['Senha de acesso', 'Tem conta no sistema?', 'Entrar com sua conta', 'Não tem a senha?']) {
      expect(tela, `a tela de senha tem "${rotulo}"`).toContain(rotulo)
      cita('acesso-e-sessoes', rotulo)
    }
  })

  it('registra que o visualizador NÃO tem controle de tema (CAP-95)', () => {
    cita('acesso-e-sessoes', 'Ele não tem controle de tema', 'Tema')
    // O controle mora no menu do usuário, que só o ramo do operador monta.
    expect(fonte('src', 'components', 'layout', 'viewer-header.tsx')).not.toContain('UserMenu')
  })

  it('mantém as 24 horas e o efeito imediato da revogação', () => {
    cita(
      'acesso-e-sessoes',
      'expiram em 24 horas',
      'próximo carregamento de tela',
      'Sua sessão expirou, entre novamente.',
      'Muitas tentativas. Aguarde um instante e tente de novo.',
    )
  })

  it('mantém a regra do que é congelado', () => {
    cita('acesso-e-sessoes', 'guardam o texto da época')
  })

  it('lista os TRÊS cortes do relatório de quem entra por senha', () => {
    cita(
      'acesso-e-sessoes',
      'três cortes',
      'a seção de pendências não aparece',
      'o patrimônio é texto puro',
      'os indicadores do topo não são clicáveis',
    )
    // Corte 1: o snapshot do viewer nasce sem pendências, e a seção é do operador.
    expect(fonte('src', 'components', 'relatorios', 'corpo-relatorio-v2.tsx')).toContain(
      '{ehOperador && s.pendencias.length > 0 && (',
    )
    // Corte 2: sem `ehOperador` a célula não vira <Link> (vale tabelas e manutenção).
    expect(fonte('src', 'components', 'relatorios', 'celulas.tsx')).toContain(
      'const linkavel = ehOperador && ativoId',
    )
    // Corte 3: sem `links` o tile continua sendo uma <div> (kpi-tiles.tsx). Desde a F68B a página do operador não tem
    // ramo de visitante (passa `links` sempre) e a da porta pública NUNCA os passa.
    expect(
      fonte('src', 'app', '(app)', 'relatorios', '[filial]', 'page.tsx'),
    ).toContain('const links = linksKpiAtivos(filialId)')
    const porta = fonte('src', 'app', 'r', '[empresa]', 'relatorios', '(sessao)', '[filial]', 'page.tsx')
    expect(porta).not.toContain('links={')
    expect(porta).toContain('semPessoas')
  })
})

// ---------------------------------------------------------------------------
// mapa-das-telas
// ---------------------------------------------------------------------------

describe('mapa-das-telas', () => {
  it('a tabela do menu cobre exatamente os itens do menu lateral real, na ordem', () => {
    const tabela = blocos('mapa-das-telas', 'tabela').find((b) => b.colunas[0] === 'Tela')
    expect(tabela, 'a tabela do menu sumiu').toBeDefined()
    expect(tabela!.linhas.map((l) => l[0])).toEqual(
      rotulosDe('src/components/layout/sidebar-nav.tsx', 'ITENS'),
    )
  })

  it('os tiles do painel inicial batem com os rótulos reais, na ordem da tela', () => {
    const tabela = blocos('mapa-das-telas', 'tabela').find((b) => b.colunas[0] === 'Tile')
    expect(tabela, 'a tabela dos tiles sumiu').toBeDefined()
    expect(tabela!.linhas.map((l) => l[0])).toEqual(
      rotulosDe('src/components/relatorios/kpi-tiles.tsx', 'TILES'),
    )
  })

  it('os nomes de status da tabela dos tiles vêm de STATUS_META', () => {
    const src = fonte('src', 'lib', 'ajuda', 'conteudo', 'mapa-das-telas.ts')
    expect(src).toContain('STATUS_META')
    for (const chave of ['em_uso', 'em_estoque', 'reservado', 'em_triagem', 'em_manutencao', 'defasado'] as const) {
      cita('mapa-das-telas', STATUS_META[chave].rotulo)
    }
    // O tile "Reserva técnica" é o único cujo rótulo NÃO é o do estado: se
    // alguém digitar "Defasado" à mão aqui, a doc para de acompanhar dominio.ts.
    expect(src, 'o nome do estado foi digitado à mão').not.toContain(
      `'${STATUS_META.defasado.rotulo}'`,
    )
    expect(src).toContain('STATUS_META.defasado.rotulo')
  })

  it('avisa que o total inclui os emprestados, que não têm tile no painel', () => {
    // "Total de ativos" soma SETE estados (kpisDeEstado só pula as duas baixas),
    // mas o painel só mostra seis deles: sem este aviso a conta não fecha para
    // quem confere tile a tile.
    expect(
      rotulosDe('src/components/relatorios/kpi-tiles.tsx', 'TILES'),
      'o painel ganhou um tile de emprestados — a legenda precisa mudar',
    ).not.toContain('Emprestados')
    expect(fonte('src', 'lib', 'relatorios', 'montagem', 'estoque.ts')).toContain(
      'k.emprestado++',
    )
    // …e o número deles existe: no grupo "Equipamentos principais" do relatório.
    expect(rotulosDe('src/components/relatorios/kpi-tiles.tsx', 'GRUPO_TILES')).toContain(
      'Emprestados',
    )
    cita('mapa-das-telas', STATUS_META.emprestado.rotulo, 'Equipamentos principais')
  })

  it('descreve os cards do painel inicial, inclusive a falha de leitura', () => {
    cita(
      'mapa-das-telas',
      'Itens para repor',
      'ver em Itens',
      'Últimas movimentações',
      'ver todas',
      'Não foi possível ler as pendências.',
      'Nova movimentação',
      'Novo equipamento',
    )
  })

  it('diz o alcance REAL do "?" e não promete todas as telas (CAP-48)', () => {
    cita(
      'mapa-das-telas',
      'Devolução ao fornecedor',
      'Relatórios gerados',
      'cabeçalho de Administração, que vale para as sete abas',
      'só aparece para quem entrou como operador',
    )
    const t = texto('mapa-das-telas')
    for (const promessa of ['ao lado do título de cada tela', 'em todas as telas']) {
      expect(t, `promessa exagerada: "${promessa}"`).not.toContain(normalizarBusca(promessa))
    }
  })

  it('as telas que a página diz NÃO ter "?" realmente não têm', () => {
    for (const arquivo of [
      'src/app/(app)/relatorios/gerados/[id]/page.tsx',
      'src/app/(app)/relatorios/acesso/page.tsx',
    ]) {
      expect(fonte(...arquivo.split('/')), `${arquivo} ganhou um "?"`).not.toContain(
        '<LinkAjuda',
      )
    }
    // …e o painel inicial, que a página descreve, aponta para cá.
    expect(fonte('src', 'app', '(app)', 'page.tsx')).toContain(
      '<LinkAjuda pagina="mapa-das-telas"',
    )
  })

  it('o "?" das telas de relatório existe só nas telas do operador, nunca na porta pública', () => {
    // Até a F67 as duas rotas de relatório também serviam o visualizador por senha e o "?" precisava de guarda de
    // operador (achado da revisão adversarial da F20). Desde a F68/F68B o visualizador vive em /r/** e as rotas de (app)
    // são só do operador: o "?" não tem mais guarda — e a porta NUNCA ganha um (o link o mandaria ao /login).
    for (const arquivo of [
      'src/app/(app)/relatorios/[filial]/page.tsx',
      'src/app/(app)/relatorios/gerados/page.tsx',
    ]) {
      const src = fonte(...arquivo.split('/'))
      const i = src.indexOf('<LinkAjuda')
      expect(i, `${arquivo} perdeu o "?" do operador`).toBeGreaterThan(-1)
      expect(src, `${arquivo}: voltou um ramo de visitante`).not.toMatch(/acesso\.modo|ehOperador\s*[?&]/)
    }
    for (const arquivo of [
      ['src', 'app', 'r', '[empresa]', 'relatorios', '(sessao)', '[filial]', 'page.tsx'],
      ['src', 'app', 'r', '[empresa]', 'relatorios', '(sessao)', 'gerados', 'page.tsx'],
      ['src', 'app', 'r', '[empresa]', 'relatorios', '(sessao)', 'gerados', '[id]', 'page.tsx'],
    ]) {
      const src = fonte(...arquivo)
      expect(src, `${arquivo.join('/')}: a porta ganhou o "?"`).not.toContain('<LinkAjuda')
      expect(src, `${arquivo.join('/')}: a porta ganhou o "?" pelo cabeçalho`).not.toMatch(/\bajuda=/)
    }
  })

  it('documenta a própria documentação: as quatro categorias, a busca e o manual (CAP-08)', () => {
    for (const c of CATEGORIAS) cita('mapa-das-telas', c.rotulo)
    cita(
      'mapa-das-telas',
      'Buscar na documentação',
      'Nenhum resultado para a busca.',
      'Nesta página',
      'Manual completo (para imprimir)',
      'grupo "Ajuda"',
      'Endereços antigos continuam valendo',
    )
  })

  it('mantém a âncora `teclado` e o guia de busca global exigido pelo manual antigo', () => {
    expect(ancorasDaPagina(pagina('mapa-das-telas')).map((a) => a.id)).toContain('teclado')
    expect(blocos('mapa-das-telas', 'passos').map((b) => b.titulo)).toContain(
      'Achar qualquer coisa pelo teclado (busca global e atalhos)',
    )
    cita(
      'mapa-das-telas',
      'Ctrl+K',
      'A barra "/" também abre',
      'N abre uma nova movimentação',
      // F29/UXG-10d — o `?` deixou de NAVEGAR para a ajuda e passou a abrir o quadro
      // de atalhos por cima da tela. A frase travada acompanha a realidade, e a
      // distinção entre o ÍCONE "?" (que leva à documentação) e a TECLA "?" (que
      // não tira ninguém da tela) virou asserção própria logo abaixo.
      '? abre o quadro de atalhos',
      'enquanto você digita num campo',
    )
    cita('mapa-das-telas', 'a TECLA ? é outra coisa')
  })

  it('descreve o modo escuro com os três rótulos reais e o padrão claro (CAP-93)', () => {
    const guia = blocos('mapa-das-telas', 'passos').find(
      (b) => b.titulo === 'Trocar o tema da interface',
    )
    expect(guia, 'o guia do tema sumiu').toBeDefined()
    const t = normalizarBusca(guia!.itens.join(' '))
    for (const rotulo of ['Tema', 'Claro', 'Escuro', 'Sistema', 'Abrir menu do usuário']) {
      expect(t, `o guia do tema não cita "${rotulo}"`).toContain(normalizarBusca(rotulo))
    }
    cita('mapa-das-telas', 'é o padrão do sistema', 'gravada NAQUELE navegador')
    // A afirmação "o padrão é claro" só vale enquanto o provider disser isso.
    expect(fonte('src', 'components', 'layout', 'theme-provider.tsx')).toContain(
      'defaultTheme="light"',
    )
    // …e as três opções são as do menu do usuário, não uma invenção da doc.
    const menu = fonte('src', 'components', 'layout', 'user-menu.tsx')
    for (const rotulo of ['Claro', 'Escuro', 'Sistema']) {
      expect(menu, `"${rotulo}" não existe mais no menu do usuário`).toContain(
        `rotulo: '${rotulo}'`,
      )
    }
  })

  it('descreve o carregamento e a tela de erro com o texto real (CAP-01)', () => {
    cita(
      'mapa-das-telas',
      'barra fina amarela',
      'esqueleto cinza',
      'Algo deu errado nesta tela',
      'Tentar de novo',
      'Ir para o início',
    )
    const erro = fonte('src', 'app', '(app)', 'error.tsx')
    for (const frase of ['Algo deu errado nesta tela', 'Tentar de novo', 'Ir para o início']) {
      expect(erro, `"${frase}" mudou na tela de erro`).toContain(frase)
    }
  })

  it('fala de teclado, leitor de tela e celular em voz de operador (CAP-53 · 102 · 64)', () => {
    cita(
      'mapa-das-telas',
      'operar tudo sem mouse',
      'anel visível',
      'o foco começa no "Cancelar"',
      'A cor nunca é o único sinal',
      'No celular nada rola para o lado',
      'reduzir animações',
    )
  })
})
