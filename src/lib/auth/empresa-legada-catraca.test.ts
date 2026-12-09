import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// =============================================================================
// A CATRACA DA EMPRESA DA SESSÃO NO APP (F70, 07/12/2026 — PLAN-F70 §2.3 e §5)
// =============================================================================
// Até a F70 esta trava contava a empresa LEGADA espalhada pelo app (`empresaDaOperacao()`, 66 usos em 24 arquivos, o ponto
// de injeção da F70). Desde a F70 a empresa de cada operação é a DA SESSÃO (a escolhida, que o banco confirma em
// `contexto_da_sessao`) ou a DA FILIAL, e a legada saiu do app:
//
//   · ZERO `empresaDaOperacao(` em `src/` (a função foi removida);
//   · ZERO `EMPRESA_LEGADA_ID` em `src/` fora de `empresa-legada.ts` (o espelho testado de `public.empresa_legada()`). A lista
//     permanente (`legada-permanente.ts`) e `porta-rotas.ts` não usam o literal em código (só o slug da porta, que é outro
//     assunto): se algum passar a usar, esta trava reprova e obriga a decidir;
//   · a empresa da SESSÃO é contada POR ARQUIVO, pela fonte: `aut.empresaId` (e os apelidos `cargo`/`guarda` que algumas
//     actions dão à autorização) vindo da GUARDA, ou `empresaDaSessao(` onde não há guarda (as páginas, o contexto, as
//     consultas do render). Cada entrada traz o DESTINO: S (a escolhida), F (a empresa da filial) ou S/F (o arquivo tem os
//     dois — o ternário que já existia: sem filial, a sessão; com filial, a dela), e o motivo.
//
// O número sai da implementação (PLAN §2.3, decisão 5: a action lê a empresa UMA vez, da guarda). Uma ocorrência nova, ou
// uma que some, reprova e obriga a decidir: é a empresa da sessão (conte aqui), é a da filial (`empresaDaFilial`), ou
// nenhuma das duas — e então a leitura é um BUG de empresa. É a catraca que impede a empresa errada de voltar calada.
// =============================================================================

const RAIZ = process.cwd()

type Destino = 'S' | 'F' | 'S/F' | 'contexto'

const CATRACA: Record<string, { sessao: number; guarda: number; destino: Destino; porque: string }> = {
  'src/app/(app)/admin/colaboradores/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/filiais/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/importar/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/itens/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/motivos/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/senhas/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/tipos-item/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/admin/usuarios/page.tsx': { sessao: 3, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida; F70C: a aba Domínios (a lista da escolhida)' },
  'src/app/(app)/ativos/novo/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/ativos/[id]/page.tsx': { sessao: 2, guarda: 0, destino: 'S', porque: 'a ficha: a consulta de detalhe leva a igualdade da escolhida e o `generateMetadata` repete a regra (§3)' },
  'src/app/(app)/dev/acoes-export.ts': { sessao: 0, guarda: 2, destino: 'S', porque: 'o export da auditoria da escolhida (#8)' },
  'src/app/(app)/dev/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/itens/conferencia/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/itens/historico/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/itens/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/movimentacoes/devolucao-fornecedor/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/movimentacoes/nova/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/pendencias/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/relatorios/gerados/[id]/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/app/(app)/relatorios/[filial]/page.tsx': { sessao: 1, guarda: 0, destino: 'S', porque: 'a página lê a empresa da sessão (admin/dev/itens/relatórios): lista, tempo real ou rótulo da escolhida' },
  'src/lib/actions/admin.ts': { sessao: 0, guarda: 18, destino: 'S/F', porque: 'a gestão de contas, a trilha, a filial e o motivo nascem na ESCOLHIDA (#15-27, 29, 30); `atualizarFilial` usa a empresa DA FILIAL (#28, `empresaDaFilial`); F70C: a lista de domínios do convite e do link (2), o "Tirar da empresa" (5: o alvo, o alvo legível, a RPC, a reconciliação do login, a trilha) e as duas escritas de domínio da plataforma (2)' },
  'src/lib/actions/ativos.ts': { sessao: 0, guarda: 1, destino: 'F', porque: 'a correção de patrimônio: a empresa da guarda é a da filial do ativo (`exigirEscrita`); só escolhe a régua dessa empresa (F70B)' },
  'src/lib/actions/colaboradores.ts': { sessao: 0, guarda: 7, destino: 'S/F', porque: 'o colaborador sem filial e a busca de saldo na escolhida (#31-33; a pessoa conferida na escolhida antes do saldo, revisão achado 3); com filial, a empresa dela; a consolidação relê os grupos pelas unidades da escolhida (F70B, decisão 16)' },
  'src/lib/actions/compras.ts': { sessao: 0, guarda: 2, destino: 'S', porque: 'as sugestões de marca/modelo/fornecedor da escolhida (§2.6); a régua do patrimônio do lote, a da empresa da guarda (F70B)' },
  'src/lib/actions/conflitos.ts': { sessao: 0, guarda: 2, destino: 'S', porque: 'a mesa da escolhida (#34; a RPC recusa id de outra empresa), e o resumo da exclusão lê os lados nela (revisão, achado 1)' },
  'src/lib/actions/dev-destrutivo.ts': { sessao: 0, guarda: 4, destino: 'S/F', porque: 'o "tudo", o item e a limpeza na escolhida (#35, 38-40); ativo, movimentação e forçar estado pela empresa DA FILIAL (#36, 37, 41)' },
  'src/lib/actions/dev.ts': { sessao: 0, guarda: 4, destino: 'S', porque: 'apagar conta, encerrar sessões, trocar e-mail e a trilha, na escolhida (#42-52); F70C: a lista de domínios da troca de e-mail' },
  'src/lib/actions/devolucao-fornecedor.ts': { sessao: 0, guarda: 2, destino: 'S', porque: 'o ativo da devolução é lido na escolhida (§3); a régua do patrimônio do substituto, a dela (F70B)' },
  'src/lib/actions/exportar.ts': { sessao: 0, guarda: 4, destino: 'S', porque: 'as exportações recortam pela escolhida (a guarda `barrado()` devolve a empresa)' },
  'src/lib/actions/importar.ts': { sessao: 0, guarda: 1, destino: 'S/F', porque: 'o import: a guarda de admin devolve a escolhida (empresa do render conferida); a filial escolhida decide a empresa da RPC' },
  'src/lib/actions/itens.ts': { sessao: 0, guarda: 3, destino: 'S/F', porque: 'o item de catálogo nasce na escolhida (#53, 54); o lançamento por filial usa a empresa DELA' },
  'src/lib/actions/kits.ts': { sessao: 0, guarda: 1, destino: 'S', porque: 'o kit nasce na escolhida (#55)' },
  'src/lib/actions/movimentacoes.ts': { sessao: 0, guarda: 9, destino: 'S/F', porque: 'o lote com filial usa a empresa DELA (`exigirEscritaEm`, #56); as buscas e sugestões, a escolhida (#57); a régua do lote colado, a da empresa da guarda (F70B)' },
  'src/lib/actions/relatorios.ts': { sessao: 0, guarda: 2, destino: 'S/F', porque: 'o slug do relatório e o Consolidado na escolhida (#58, 59); com filial, a empresa dela' },
  'src/lib/actions/senhas.ts': { sessao: 0, guarda: 3, destino: 'S', porque: 'as senhas de acesso da escolhida (#60-62)' },
  'src/lib/actions/tipos-item.ts': { sessao: 0, guarda: 1, destino: 'S', porque: 'o tipo de item nasce na escolhida (#63)' },
  'src/lib/auth/acesso.ts': { sessao: 0, guarda: 1, destino: 'contexto', porque: '`conferirEmpresaDoRender`: compara com a empresa que a guarda autorizou (decisão 5)' },
  'src/lib/empresa/contexto.ts': { sessao: 1, guarda: 0, destino: 'contexto', porque: '`unidadesDaEscolhida` lê a escolhida pelo contexto cacheado' },
  'src/lib/empresa/recorte.ts': { sessao: 1, guarda: 0, destino: 'contexto', porque: '`recorteDaSessao`: a escolhida do render' },
  'src/lib/queries/dev-destrutivo.ts': { sessao: 0, guarda: 1, destino: 'S', porque: 'a guarda da Zona devolve a escolhida às buscas e ao backup' },
  'src/lib/queries/dev.ts': { sessao: 0, guarda: 1, destino: 'S', porque: 'o diagnóstico da escolhida (a guarda devolve a empresa)' },
  'src/lib/queries/filiais.ts': { sessao: 1, guarda: 0, destino: 'S', porque: '`listarFiliais`: as ativas da escolhida' },
}

/** O código sem comentário (de linha e de bloco) e sem as linhas de import. */
function codigo(texto: string): string {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
    .replace(/^import[^\n]*\n/gm, '')
}

function arquivos(dir: string): string[] {
  const out: string[] = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...arquivos(p))
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(p)
  }
  return out
}

const FONTES = arquivos(join(RAIZ, 'src')).map((a) => relative(RAIZ, a).replaceAll('\\', '/'))
const LEGADA = 'src/lib/auth/empresa-legada.ts'

/** Os usos que identificam "a empresa da sessão" no código: a chamada do render e o campo da autorização da guarda. */
const SESSAO = /\bempresaDaSessao\(/g
const GUARDA = /\b(?:aut|cargo|guarda)\.empresaId\b/g

describe('a catraca da empresa da sessão no app (F70)', () => {
  it('nenhuma chamada de empresaDaOperacao() sobrou no app', () => {
    const achados = FONTES.filter((a) => a !== LEGADA && /\bempresaDaOperacao\(/.test(codigo(readFileSync(join(RAIZ, a), 'utf8'))))
    expect(achados, 'a legada explícita saiu na F70: a empresa é a da sessão (aut.empresaId / empresaDaSessao) ou a da filial').toEqual([])
  })

  it('a função empresaDaOperacao saiu de empresa-legada.ts (o coordenador a remove no fim da F70)', () => {
    const c = codigo(readFileSync(join(RAIZ, LEGADA), 'utf8'))
    expect(c).not.toMatch(/\bempresaDaOperacao\b/)
  })

  it('EMPRESA_LEGADA_ID não aparece no app fora de empresa-legada.ts (nem em legada-permanente.ts, nem em porta-rotas.ts)', () => {
    const achados = FONTES.filter((a) => a !== LEGADA && /\bEMPRESA_LEGADA_ID\b/.test(codigo(readFileSync(join(RAIZ, a), 'utf8'))))
    expect(achados, 'o literal da WAP voltou ao app: a empresa é a da sessão ou a da filial').toEqual([])
  })

  // F70 — a sabotagem F (variante) provou o furo: o UUID da WAP escrito À MÃO (sem o nome da constante) passava pela linha de
  // cima. O valor cru, em código (comentário não conta), só pode morar no espelho de `public.empresa_legada()`.
  it('o UUID da WAP escrito à mão também não aparece no app fora de empresa-legada.ts', () => {
    const UUID_DA_WAP = /00000000-0000-4000-a000-000000000001/i
    const achados = FONTES.filter((a) => a !== LEGADA && UUID_DA_WAP.test(codigo(readFileSync(join(RAIZ, a), 'utf8'))))
    expect(achados, 'o UUID da WAP voltou ao app à mão: a empresa é a da sessão ou a da filial').toEqual([])
    // a guarda do próprio teste: o espelho tem o valor (a régua não está cega)
    expect(UUID_DA_WAP.test(codigo(readFileSync(join(RAIZ, LEGADA), 'utf8')))).toBe(true)
  })

  it('a empresa da sessão aparece EXATAMENTE onde a catraca diz, e em nenhum outro arquivo', () => {
    const achado: Record<string, { sessao: number; guarda: number }> = {}
    for (const a of FONTES) {
      const c = codigo(readFileSync(join(RAIZ, a), 'utf8'))
      const sessao = (c.match(SESSAO) ?? []).length
      const guarda = (c.match(GUARDA) ?? []).length
      if (sessao || guarda) achado[a] = { sessao, guarda }
    }
    const esperado = Object.fromEntries(Object.entries(CATRACA).map(([a, { sessao, guarda }]) => [a, { sessao, guarda }]))
    expect(achado, 'a empresa da sessão apareceu, sumiu ou mudou de quantidade num arquivo — decida: S, F ou S/F, e atualize a catraca').toEqual(esperado)
  })

  it('toda entrada tem destino e motivo escritos', () => {
    for (const [a, { destino, porque }] of Object.entries(CATRACA)) {
      expect(['S', 'F', 'S/F', 'contexto'], a).toContain(destino)
      expect(porque.length, `${a}: o motivo está vazio`).toBeGreaterThan(10)
    }
  })

  it('o destino F e S/F sai de verdade da filial: o arquivo usa empresaDaFilial( ou uma guarda de escrita por filial', () => {
    for (const [a, { destino }] of Object.entries(CATRACA)) {
      if (destino !== 'F' && destino !== 'S/F') continue
      const c = codigo(readFileSync(join(RAIZ, a), 'utf8'))
      expect(c, `${a}: destino ${destino} sem empresaDaFilial( nem exigirEscrita*`).toMatch(/\bempresaDaFilial\(|\bexigirEscrita(Em)?\(/)
    }
  })

  it('o destino S puro NÃO decide empresa pela filial (ficaria com dois critérios)', () => {
    for (const [a, { destino }] of Object.entries(CATRACA)) {
      if (destino !== 'S') continue
      const c = codigo(readFileSync(join(RAIZ, a), 'utf8'))
      expect(c, `${a}: destino S, mas usa empresaDaFilial( — declare S/F`).not.toMatch(/\bempresaDaFilial\(/)
    }
  })

  it('TRAVA SINTÉTICA: um uso novo da empresa da sessão num arquivo fora da tabela seria visto (e uma guarda sem o campo, não)', () => {
    const fonteNova = 'export async function x(aut: { empresaId: string }) { return aut.empresaId }\nconst e = await empresaDaSessao()'
    expect((codigo(fonteNova).match(GUARDA) ?? []).length).toBe(1)
    expect((codigo(fonteNova).match(SESSAO) ?? []).length).toBe(1)
    // um comentário não conta
    expect((codigo('// aut.empresaId e empresaDaSessao()\n').match(GUARDA) ?? []).length).toBe(0)
    expect((codigo('// aut.empresaId e empresaDaSessao()\n').match(SESSAO) ?? []).length).toBe(0)
  })
})

// As RPCs que a F67 fez receber a empresa: TODA chamada pela porta tipada passa `p_empresa` (o tipo gerado já o exige —
// esta é a segunda linha, que não depende do database.ts estar em dia).
//
// F70: 22 → 21. Sai `papel_na_empresa` — o `it.each` exige ao menos uma chamada, e a última (acesso.ts, o cargo de
// navegação) sumiu: o cargo vem de `contexto_da_sessao`. A função do contexto FICA FORA da lista: ela não decide por cargo
// de OUTRA empresa, só devolve o conjunto que a sessão alcança (o `p_empresa` dela é o cookie, anulável: "a primeira").
// F70B: a função do contexto passou a ser `contexto_com_marca` (0238) — a mesma regra; a antiga não é mais chamada pelo app.
const RPCS_POR_EMPRESA = [
  'definir_papel_usuario',
  // F69: a desativação passou a `definir_situacao_na_empresa` (que chama `definir_status_usuario` dentro do banco), e
  // as leituras de conta e o vínculo nasceram por empresa
  'definir_situacao_na_empresa',
  'vincular_conta',
  'conta_por_email',
  'contas_da_empresa',
  'senhas_acesso_da_empresa',
  'conferir_troca_de_email',
  'definir_vinculos_usuario',
  'apagar_usuario',
  'encerrar_sessoes_usuario',
  'apagar_ativo',
  'apagar_item',
  'apagar_movimentacao',
  'forcar_estado_ativo',
  'forcar_saldo_item',
  'resetar_acervo',
  'resetar_itens',
  'previa_reset',
  'apagar_ativos_conflito_filiais',
  'importar_ativos_substituir',
  'registrar_limpeza_termos_sem_linha',
]

/** As chamadas `chamarRpc(cliente, <nome>, { … })` de um texto: o nome (literal ou variável) e o objeto de argumentos. */
function chamadas(texto: string): { nome: string; args: string }[] {
  const out: { nome: string; args: string }[] = []
  for (const m of texto.matchAll(/chamarRpc\(\s*[\w.]+\s*,\s*('([a-z_]+)'|[a-zA-Z_]\w*)\s*,\s*\{/g)) {
    let i = m.index! + m[0].length
    let prof = 1
    while (i < texto.length && prof > 0) {
      if (texto[i] === '{') prof++
      else if (texto[i] === '}') prof--
      i++
    }
    out.push({ nome: m[2] ?? m[1], args: texto.slice(m.index! + m[0].length, i - 1) })
  }
  return out
}

describe('as RPCs por empresa são chamadas COM a empresa (F67, 21 desde a F70)', () => {
  const todas = FONTES.flatMap((a) => chamadas(codigo(readFileSync(join(RAIZ, a), 'utf8'))).map((c) => ({ ...c, arquivo: a })))

  it('a lista tem 21 entradas (sem papel_na_empresa nem a função do contexto)', () => {
    expect(RPCS_POR_EMPRESA).toHaveLength(21)
    expect(RPCS_POR_EMPRESA).not.toContain('papel_na_empresa')
    expect(RPCS_POR_EMPRESA).not.toContain('contexto_da_sessao')
    expect(RPCS_POR_EMPRESA).not.toContain('contexto_com_marca')
  })

  it.each(RPCS_POR_EMPRESA)('%s: toda chamada pela porta passa p_empresa', (rpc) => {
    // o reset escolhe a RPC por variável (`rpc`, em dev-destrutivo.ts): conta para as duas
    const doRpc = todas.filter((c) => c.nome === rpc || (c.nome === 'rpc' && /^resetar_/.test(rpc) && c.arquivo === 'src/lib/actions/dev-destrutivo.ts'))
    expect(doRpc.length, `${rpc}: nenhuma chamada achada — o app deixou de chamar? (a lista desta catraca envelheceu)`).toBeGreaterThan(0)
    for (const c of doRpc) expect(c.args, `${c.arquivo}: ${rpc} sem p_empresa`).toMatch(/\bp_empresa\s*:/)
  })

  it('o cargo de navegação NÃO é mais papel_na_empresa nem papel_atual: vem do contexto da sessão', () => {
    expect(todas.filter((c) => c.nome === 'papel_atual' || c.nome === 'papel_na_empresa').map((c) => c.arquivo)).toEqual([])
  })

  it('contexto_com_marca é chamada só pelo módulo do contexto (a porta única a recebe, o cookie é o p_empresa)', () => {
    expect(todas.filter((c) => c.nome === 'contexto_com_marca').map((c) => c.arquivo)).toEqual(['src/lib/empresa/contexto.ts'])
  })

  it('F70B: a antiga (contexto_da_sessao) não é mais chamada pelo app — sai na contração (0241)', () => {
    expect(todas.filter((c) => c.nome === 'contexto_da_sessao').map((c) => c.arquivo)).toEqual([])
  })
})
