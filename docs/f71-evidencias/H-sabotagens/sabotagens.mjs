// F71 — as sabotagens A, B, C, D, F, G e H da ordem (mais A4, C4 e J, das travas que a revisão adversarial fez nascer), com a saída REAL de cada trava.
//
// Cada sabotagem: lê o(s) arquivo(s) como estão, escreve a versão sabotada, roda SÓ o teste que deve acusar, grava a saída
// (o fim dela) em `docs/f71-evidencias/H-sabotagens/<id>.txt` e devolve os arquivos ao conteúdo original, byte a byte
// (`finally`). No fim, confere que a árvore voltou: o md5 de cada arquivo tocado é o de antes.
// As sabotagens E (a função sem a guarda, a origem com a data) e I (o rollback) são de banco: a saída real delas está em
// `E-injetor/` e `E-rollback/` (a mesa PGlite) e no CI (`banco-sem-docker`).
//
// Uso (na raiz do repositório): node docs/f71-evidencias/H-sabotagens/sabotagens.mjs
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SAIDA = join('docs', 'f71-evidencias', 'H-sabotagens')
const md5 = (t) => createHash('md5').update(t).digest('hex')
const ler = (f) => readFileSync(f, 'utf8')

function trocar(texto, de, para, rotulo) {
  if (texto.split(de).length !== 2) throw new Error(`âncora não é única: ${rotulo}`)
  return texto.replace(de, () => para)
}

function rodar(testes) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  try {
    const out = execFileSync(npx, ['vitest', 'run', ...testes], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: true })
    return { verde: true, out }
  } catch (e) {
    return { verde: false, out: `${e.stdout ?? ''}\n${e.stderr ?? ''}` }
  }
}

const limpar = (s) =>
  s
    .replace(/\x1b\[[0-9;]*m/g, '')
    .split('\n')
    .filter((l) => /×|✓|FAIL|Assertion|expected|Tests |Test Files|—|›|Error|acus|nomeia|página|\+|-\s/.test(l))
    .slice(0, 60)
    .join('\n')

const SABOTAGENS = [
  {
    id: 'A1-claude-md-todo-logado',
    descricao: '"Todo logado ATIVO lê tudo" reposta no CLAUDE.md da raiz',
    arquivos: ['CLAUDE.md'],
    aplicar: { 'CLAUDE.md': (t) => t + '\n**Todo logado ATIVO lê tudo.**\n' },
    teste: ['scripts/docs/docs-vivos.test.ts'],
  },
  {
    id: 'A2-spec-nenhum-codigo',
    descricao: '"nenhum código gerado ainda" reposto na spec',
    arquivos: ['docs/ESPECIFICACAO.md'],
    aplicar: { 'docs/ESPECIFICACAO.md': (t) => t + '\nStatus: nenhum código gerado ainda.\n' },
    teste: ['scripts/docs/docs-vivos.test.ts'],
  },
  {
    id: 'A3a-marcador-na-linha',
    descricao: 'a mesma frase com um marcador de "histórico" na linha, sem entrar na lista contada',
    arquivos: ['CLAUDE.md'],
    aplicar: { 'CLAUDE.md': (t) => t + '\n<!-- citação histórica --> Todo logado ATIVO lê tudo.\n' },
    teste: ['scripts/docs/docs-vivos.test.ts'],
  },
  {
    id: 'A3b-excecao-com-contagem-errada',
    descricao: 'a frase na raiz e uma exceção em CITACOES com o número errado (2 declaradas, 1 no arquivo)',
    arquivos: ['CLAUDE.md', 'scripts/docs/docs-vivos.test.ts'],
    aplicar: {
      'CLAUDE.md': (t) => t + '\nTodo logado ATIVO lê tudo.\n',
      'scripts/docs/docs-vivos.test.ts': (t) =>
        trocar(
          t,
          'export const CITACOES: readonly Citacao[] = [',
          "export const CITACOES: readonly Citacao[] = [\n  { arquivo: 'CLAUDE.md', frase: 'todo logado ativo le tudo', n: 2, motivo: 'sabotagem A3b' },",
          'CITACOES',
        ),
    },
    teste: ['scripts/docs/docs-vivos.test.ts'],
  },
  {
    id: 'B1-sem-montagem',
    descricao: 'src/lib/relatorios/montagem tirado da lista de aninhados',
    arquivos: ['CLAUDE.md'],
    aplicar: { 'CLAUDE.md': (t) => trocar(t, '`src/lib/relatorios/montagem`, ', '', 'montagem') },
    teste: ['scripts/docs/claude-md-mapa.test.ts'],
  },
  {
    id: 'B2-aninhado-novo',
    descricao: 'um CLAUDE.md aninhado novo numa pasta temporária (src/lib/sabotagem-f71/)',
    arquivos: [],
    criar: { 'src/lib/sabotagem-f71/CLAUDE.md': '# CLAUDE.md — sabotagem B2 (temporário)\n' },
    teste: ['scripts/docs/claude-md-mapa.test.ts'],
  },
  {
    id: 'B3-acima-do-teto',
    descricao: 'o CLAUDE.md da raiz 200 bytes acima do teto',
    arquivos: ['CLAUDE.md'],
    aplicar: { 'CLAUDE.md': (t) => t + '\n' + 'x'.repeat(200) + '\n' },
    teste: ['scripts/docs/claude-md-mapa.test.ts'],
  },
  {
    id: 'C1-sigla-na-1.83.0',
    descricao: 'a entrada 1.83.0 com "WAP"',
    arquivos: ['src/lib/versoes/registry.ts'],
    aplicar: {
      'src/lib/versoes/registry.ts': (t) =>
        trocar(t, "'Em Versões, cada empresa vê o que mudou", "'Na WAP e em Versões, cada empresa vê o que mudou", 'C1'),
    },
    teste: ['src/lib/versoes/registry.test.ts'],
  },
  {
    id: 'C2-filial-na-1.83.0',
    descricao: 'a entrada 1.83.0 com um nome de filial do censo ("Linhares")',
    arquivos: ['src/lib/versoes/registry.ts'],
    aplicar: {
      'src/lib/versoes/registry.ts': (t) =>
        trocar(t, "'Em Versões, cada empresa vê o que mudou", "'Em Versões (inclusive em Linhares), cada empresa vê o que mudou", 'C2'),
    },
    teste: ['src/lib/versoes/registry.test.ts'],
  },
  {
    id: 'C3-filial-na-1.82.0-nao-acusa',
    descricao: 'a mesma palavra ("Linhares") na 1.82.0: o histórico fica, a trava NÃO acusa (esperado verde)',
    esperadoVerde: true,
    arquivos: ['src/lib/versoes/registry.ts'],
    aplicar: {
      'src/lib/versoes/registry.ts': (t) =>
        trocar(t, "'A nova aba \"Domínios\", em Administração", "'Em Linhares e nas outras filiais, a nova aba \"Domínios\", em Administração", 'C3'),
    },
    teste: ['src/lib/versoes/registry.test.ts'],
  },
  {
    id: 'A4-vivo-sai-do-indice',
    descricao: 'a linha do ONBOARDING tirada da tabela "Documentos vivos" do índice (o documento sairia da varredura em silêncio)',
    arquivos: ['docs/README.md'],
    aplicar: {
      'docs/README.md': (t) => {
        const linhas = t.split('\n')
        const secao = linhas.findIndex((l) => l.trim() === '## Documentos vivos')
        const alvo = linhas.findIndex((l, i) => i > secao && l.startsWith('| [`ONBOARDING.md`](ONBOARDING.md) |'))
        if (secao < 0 || alvo < 0) throw new Error('A4: a linha do ONBOARDING na seção de vivos não foi achada')
        return linhas.filter((_l, i) => i !== alvo).join('\n')
      },
    },
    teste: ['scripts/docs/docs-vivos.test.ts'],
  },
  {
    id: 'C4-sigla-sem-caixa-na-1.83.0',
    descricao: 'a entrada 1.83.0 com "Wap" (sem caixa)',
    arquivos: ['src/lib/versoes/registry.ts'],
    aplicar: {
      'src/lib/versoes/registry.ts': (t) =>
        trocar(t, "'Em Versões, cada empresa vê o que mudou", "'Na Wap e em Versões, cada empresa vê o que mudou", 'C4'),
    },
    teste: ['src/lib/versoes/registry.test.ts'],
  },
  {
    id: 'D1-origem-pela-data-crua',
    descricao: 'o filtro pela created_at crua: a origem (data nula) filtrada a partir de 22/09/2026',
    arquivos: ['src/lib/versoes/visiveis.ts'],
    aplicar: {
      'src/lib/versoes/visiveis.ts': (t) =>
        trocar(
          t,
          '  if (ePlataforma || desde === null) return { entradas, desde: null }',
          "  if (ePlataforma) return { entradas, desde: null }\n  desde = desde ?? '2026-09-22'",
          'D1',
        ),
    },
    teste: ['src/lib/versoes/visiveis.test.ts'],
  },
  {
    id: 'D2-plataforma-filtrada',
    descricao: 'a plataforma filtrada pela data',
    arquivos: ['src/lib/versoes/visiveis.ts'],
    aplicar: {
      'src/lib/versoes/visiveis.ts': (t) =>
        trocar(t, '  if (ePlataforma || desde === null) return', '  if (desde === null) return', 'D2'),
    },
    teste: ['src/lib/versoes/visiveis.test.ts'],
  },
  {
    id: 'D3-nova-ve-o-anterior',
    descricao: 'a empresa nova vendo entrada anterior à data dela',
    arquivos: ['src/lib/versoes/visiveis.ts'],
    aplicar: {
      'src/lib/versoes/visiveis.ts': (t) => trocar(t, 'entradas.filter((v) => v.data >= desde)', 'entradas.filter(() => true)', 'D3'),
    },
    teste: ['src/lib/versoes/visiveis.test.ts'],
  },
  {
    id: 'F1-dominios-da-wap',
    descricao: 'a lista de domínios da WAP de volta numa página da ajuda',
    arquivos: ['src/lib/ajuda/conteudo/usuarios-e-senhas.ts'],
    aplicar: {
      'src/lib/ajuda/conteudo/usuarios-e-senhas.ts': (t) =>
        trocar(t, "texto: 'Tirar da empresa quem não volta',", "texto: 'Tirar da empresa quem não volta (aceitos: @wap.ind.br, @stefanini.com)',", 'F1'),
    },
    teste: ['src/lib/ajuda/sem-empresa.test.ts'],
  },
  {
    id: 'F2-posse-da-wap',
    descricao: '"posse da WAP" de volta',
    arquivos: ['src/lib/ajuda/conteudo/usuarios-e-senhas.ts'],
    aplicar: {
      'src/lib/ajuda/conteudo/usuarios-e-senhas.ts': (t) =>
        trocar(t, "texto: 'Tirar da empresa quem não volta',", "texto: 'Tirar da empresa quem não volta (o equipamento segue na posse da WAP)',", 'F2'),
    },
    teste: ['src/lib/ajuda/sem-empresa.test.ts'],
  },
  {
    id: 'F3-sem-a-prosa-de-tirar',
    descricao: 'a prosa de "Tirar da empresa" removida (a frase "sai da lista de usuários")',
    arquivos: ['src/lib/ajuda/conteudo/usuarios-e-senhas.ts'],
    aplicar: {
      // Sem caixa: a frase está na prosa ("a pessoa sai da lista…") E na tabela ("Sai da lista de usuários"), e a trava
      // compara o texto normalizado. A 1ª rodada trocou só a minúscula e saiu VERDE — defeito da sabotagem, não da trava
      // (a saída dela ficou em F3-sem-a-prosa-de-tirar.rodada1.txt).
      'src/lib/ajuda/conteudo/usuarios-e-senhas.ts': (t) => {
        const re = /sai da lista de usuários/gi
        const n = (t.match(re) ?? []).length
        if (n < 2) throw new Error(`F3: esperava a frase na prosa e na tabela, achei ${n}`)
        return t.replace(re, 'deixa a lista')
      },
    },
    teste: ['src/lib/ajuda/conteudo/gestao.test.ts'],
  },
  {
    id: 'G-literal-de-dominio',
    descricao: "'@wap.ind.br' como literal num arquivo de src/ fora da lista (src/lib/format.ts)",
    arquivos: ['src/lib/format.ts'],
    aplicar: { 'src/lib/format.ts': (t) => t + "\nexport const SABOTAGEM_G = '@wap.ind.br'\n" },
    teste: ['src/lib/identidade/sem-sigla.test.ts', 'src/lib/auth/espelho-dominios.test.ts'],
  },
  {
    id: 'H-indice-velho',
    descricao: 'uma entrada fictícia no fim de DECISOES.md sem regerar o índice',
    arquivos: ['docs/DECISOES.md'],
    aplicar: { 'docs/DECISOES.md': (t) => t + '\n## 2099-01-01 · F99 (v9.9.9) · sabotagem H\n\nFictícia.\n' },
    teste: ['scripts/docs/indice-decisoes.test.ts'],
  },
  {
    id: 'J-smoke-marcador-da-revisao',
    descricao: "o marcadorAusente de /versoes de volta a 'começou a usar o sistema' (o achado da revisão: está na entrada 1.83.0)",
    arquivos: ['scripts/smoke/smoke-prod.mjs'],
    aplicar: {
      'scripts/smoke/smoke-prod.mjs': (t) =>
        trocar(t, "marcadorAusente: 'esta empresa começou a usar o sistema',", "marcadorAusente: 'começou a usar o sistema',", 'J'),
    },
    teste: ['src/lib/versoes/smoke-versoes.test.ts'],
  },
]

mkdirSync(SAIDA, { recursive: true })
const resumo = []
for (const s of SABOTAGENS) {
  const originais = Object.fromEntries(s.arquivos.map((f) => [f, ler(f)]))
  const criados = Object.keys(s.criar ?? {})
  let r
  try {
    for (const [f, fn] of Object.entries(s.aplicar ?? {})) writeFileSync(f, fn(originais[f]))
    for (const [f, conteudo] of Object.entries(s.criar ?? {})) {
      mkdirSync(join(f, '..'), { recursive: true })
      writeFileSync(f, conteudo)
    }
    r = rodar(s.teste)
  } finally {
    for (const [f, t] of Object.entries(originais)) writeFileSync(f, t)
    for (const f of criados) rmSync(join(f, '..'), { recursive: true, force: true })
  }
  const esperado = s.esperadoVerde ? 'verde' : 'vermelho'
  const obtido = r.verde ? 'verde' : 'vermelho'
  const ok = esperado === obtido
  for (const [f, t] of Object.entries(originais)) if (md5(ler(f)) !== md5(t)) throw new Error(`${s.id}: ${f} não voltou`)
  for (const f of criados) if (existsSync(f)) throw new Error(`${s.id}: ${f} ficou`)
  writeFileSync(
    join(SAIDA, `${s.id}.txt`),
    `# ${s.id} — ${s.descricao}\n# teste: ${s.teste.join(' ')}\n# esperado: ${esperado} · obtido: ${obtido} · ${ok ? 'OK' : 'FALHOU'}\n\n${limpar(r.out)}\n`,
  )
  resumo.push(`${ok ? 'OK ' : 'XX '} ${s.id.padEnd(34)} esperado ${esperado.padEnd(8)} obtido ${obtido}`)
  console.log(resumo.at(-1))
}
writeFileSync(join(SAIDA, 'resumo.txt'), resumo.join('\n') + '\n')
if (resumo.some((l) => l.startsWith('XX'))) process.exit(1)
