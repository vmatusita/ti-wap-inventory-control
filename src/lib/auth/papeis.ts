// Vocabulário dos CARGOS (F21; 4º cargo `dev` na F22) — fonte ÚNICA de rótulos, hierarquia
// e regras puras.
//
// Módulo ISOMÓRFICO de propósito (sem `server-only`, sem `node:crypto`, sem Supabase):
// é importado por Server Actions, por Server Components, por componentes `'use client'`
// (badges, selects, diálogos) e pelas páginas de ajuda. Mesmo desenho de
// `dominios-texto.ts` — a constante mora aqui e todo mundo deriva, ninguém redigita.
//
// ⚠ A TRAVA DE VERDADE ESTÁ NO BANCO, não aqui: enum `papel_usuario` + o cargo POR EMPRESA
// (`papel_na_empresa()` / `e_admin_na()` / `pode_escrever_na()` / `pode_escrever_filial()`, migrations 0185–0193) e os
// conjuntos que as policies leem (`empresas_do_membro()` / `empresas_de_escrita()` / `empresas_de_admin()`; só eles decidem as
// policies desde a F72B, 0254–0258, que derrubou `papel_atual()` / `e_admin()` / `pode_escrever()`), a rede `profiles_guarda_dev`
// (0073) e as RPCs de gestão (0074). Este arquivo é vocabulário e ergonomia — mexeu aqui,
// confira lá. Ver docs/ADR-002-papeis-e-permissoes.md (§ "Cargo dev — 30/07/2026").
//
// F69B (04/12/2026): o `dev` deixou de ser cargo de MEMBRO. Ele é o cargo de navegação da PLATAFORMA (as contas de
// `plataforma_admins`, sem membership — `papel_na_empresa()` o devolve a elas, em toda empresa que existe, pelo ramo
// `e_plataforma()`), e nenhuma empresa o concede (`CARGOS_CONCEDIVEIS`, abaixo; o CHECK `membros_sem_cargo_dev` no
// banco). A hierarquia abaixo continua valendo para NAVEGAR; a trava do último administrador conta só o admin da
// empresa (`eAdminAtivo` em validators/admin.ts; ADR-002 §23).

import type { Database } from '@/lib/types/database'
// Só tipo: `filtros/filial.ts` importa este módulo em runtime, e o ciclo de TIPO some na
// compilação.
import type { SelecaoDeUnidades } from '@/lib/filtros/filial'
import { SLUG_CONSOLIDADO } from '@/lib/unidades/slugs'

// Vem do enum do banco: se um papel novo entrar na migration, o TypeScript acusa aqui.
export type PapelUsuario = Database['public']['Enums']['papel_usuario']

// Ordem do MAIS forte para o mais fraco — a mesma dos labels do enum no Postgres (a 0071
// entrou com `add value 'dev' before 'admin'` justamente para manter essa correspondência).
//
// ⚠ ESTE ARRAY NÃO É CONFERIDO PELO COMPILADOR. Ele é `readonly PapelUsuario[]`, não um tipo
// exaustivo: esquecer um cargo aqui NÃO gera erro de tipo, e o efeito seria silencioso e
// grave — é `PAPEIS` que alimenta o <Select> de cargo de /admin/usuarios e o `ePapelValido`.
// Um cargo faltando existiria no banco e no Zod (que deriva de `Constants`, gerado) e seria
// INVISÍVEL no formulário. Quem tem cobertura de compilador são os três `Record` abaixo —
// use-os como checklist ao acrescentar um cargo, e acrescente aqui também.
export const PAPEIS: readonly PapelUsuario[] = ['dev', 'admin', 'operador', 'consulta'] as const

// F69B — os cargos que uma empresa PODE CONCEDER (a lista que se OFERECE no formulário e se ACEITA nos schemas). O `dev`
// continua em `PAPEIS` porque é o cargo de NAVEGAÇÃO da plataforma (`papel_na_empresa()` o devolve a ela), mas NÃO se concede a
// usuário de empresa: o banco recusa (migrations 0228/0230, CHECK `membros_sem_cargo_dev`). Fonte única — o seletor, o
// schema do convite, o da edição e a decisão do convite derivam desta constante.
export const CARGOS_CONCEDIVEIS = ['admin', 'operador', 'consulta'] as const

// Hierarquia como NÚMERO, e não pela ordem do enum, de propósito. No Postgres `dev` é o
// PRIMEIRO label e portanto o MENOR na comparação de enum (`papel <= 'operador'` = "operador
// ou mais forte"), o que inverte o sinal e é fonte clássica de bug. Aqui força maior = mais
// poder, que é o que se lê naturalmente.
const FORCA: Record<PapelUsuario, number> = {
  dev: 4,
  admin: 3,
  operador: 2,
  consulta: 1,
}

// Rótulos de UI. "Consulta" (e não "Visualizador") para não colidir com o VISUALIZADOR por
// senha dos relatórios, que é outra porta de acesso e continua existindo (spec §3).
export const PAPEL_ROTULO: Record<PapelUsuario, string> = {
  dev: 'Desenvolvedor',
  admin: 'Administrador',
  operador: 'Operador',
  consulta: 'Consulta',
}

// ⚠ Este texto é DOCUMENTAÇÃO: `verbetesCargo()` (src/lib/ajuda/derivacao.ts) o injeta nos
// glossários das páginas de ajuda, e ele passa pelos guardas de linguagem da F20 — nada de
// jargão de desenvolvedor, nada de promessa de futuro. Escreva na língua do operador.
export const PAPEL_DESCRICAO: Record<PapelUsuario, string> = {
  dev: 'Cargo do suporte do sistema. Não se concede a usuários da empresa.',
  admin: 'Faz tudo: administração (usuários, senhas, filiais, motivos, itens, kits), import de startup e escrita em todas as filiais.',
  operador: 'Registra movimentações, compras, itens, termos e pendências — apenas nas filiais vinculadas a ele.',
  consulta: 'Somente leitura: navega e consulta o sistema inteiro, mas não registra nada.',
}

// `dev ⊃ admin ⊃ operador ⊃ consulta`: true quando `papel` é o mínimo exigido OU mais forte.
// `null` (sem sessão, sem perfil, perfil desativado ou APAGADO) nunca atende a nada.
export function papelAtende(papel: PapelUsuario | null | undefined, minimo: PapelUsuario): boolean {
  if (!papel) return false
  return FORCA[papel] >= FORCA[minimo]
}

export function ePapelValido(valor: unknown): valor is PapelUsuario {
  return typeof valor === 'string' && (PAPEIS as readonly string[]).includes(valor)
}

// Quem escreve ALGO no acervo (nas filiais que lhe couberem). Espelha `pode_escrever_na()`
// do banco para a empresa da operação (operador ou mais forte; migrations 0185–0193). As policies de escrita
// decidem pelo conjunto `empresas_de_escrita()` (F72B, 0254–0258).
export function podeEscrever(papel: PapelUsuario | null | undefined): boolean {
  return papelAtende(papel, 'operador')
}

// NÍVEL ADMINISTRADOR — admin OU dev. Espelha `e_admin_na()` do banco para a empresa da
// operação (admin ou dev); as policies decidem pelo conjunto `empresas_de_admin()` (F72B, 0254–0258).
//
// ⚠ ERA `papel === 'admin'`. A comparação por igualdade é o que o cargo novo quebra em
// SILÊNCIO: o banco passaria a aceitar o dev em /admin e nas ~20 policies que então chamavam
// `e_admin()` (desde a F72B nenhuma: decidem pelo conjunto, e a 0258 derrubou a função), e este arquivo o recusaria antes — a action falharia com "restrita a
// administradores" sem nunca tocar o Postgres. Toda decisão de "nível admin" no app passa
// por aqui (admin/layout.tsx, sidebar, paleta de comandos, permissoes.ts).
export function eAdmin(papel: PapelUsuario | null | undefined): boolean {
  return papelAtende(papel, 'admin')
}

// EXATAMENTE o cargo dev. Espelha `e_dev_na()` (0185–0193; a `e_dev()` sem empresa saiu na F67). É o predicado do que só o dev faz:
// trocar e-mail, apagar conta, encerrar sessões e alcançar /dev. Aqui a igualdade É a intenção — não use
// `papelAtende`. F69B: só a plataforma é dev, e o cargo dev não se concede nem se revoga pelo app (a plataforma
// entra e sai por migration, em `plataforma_admins` — RUNBOOK-BANCO, Anexo F69B).
export function eDev(papel: PapelUsuario | null | undefined): boolean {
  return papel === 'dev'
}

// Só o OPERADOR precisa de vínculo: dev e admin escrevem em todas as filiais sem linha em
// `operador_filiais`, e consulta não escreve em lugar nenhum. É esta função que decide se a
// UI exige "no mínimo 1 filial" no convite/edição (validação espelhada no Zod).
export function exigeVinculoDeFilial(papel: PapelUsuario): boolean {
  return papel === 'operador'
}

// Regra de negócio do formulário de usuário, isolada para ter teste próprio: devolve a
// mensagem de erro em pt-BR, ou null se está válido.
//
// Sem isto, o caso "operador com zero filiais" passaria batido na UI e o usuário seria
// criado incapaz de escrever em qualquer lugar — funciona (falha segura no banco), mas é
// um usuário quebrado, e a pessoa descobriria só ao tentar registrar algo.
export function validarVinculosDoPapel(
  papel: PapelUsuario,
  filiaisIds: readonly number[],
): string | null {
  if (exigeVinculoDeFilial(papel)) {
    if (filiaisIds.length === 0) {
      return 'Escolha ao menos uma filial de escrita para o cargo Operador.'
    }
    return null
  }
  // Dev, admin e consulta não usam vínculo. Mandar filiais aqui é sinal de formulário
  // inconsistente (a UI esconde o campo) — recusa em vez de gravar lixo silenciosamente.
  // O motivo da frase depende do LADO da hierarquia, e não do cargo literal: por isso
  // `eAdmin` (nível), que já cobre o dev — com `papel === 'admin'` o dev receberia
  // "ele não escreve em nenhuma", o oposto da verdade.
  if (filiaisIds.length > 0) {
    return `O cargo ${PAPEL_ROTULO[papel]} não usa filiais de escrita: ${
      eAdmin(papel) ? 'ele escreve em todas' : 'ele não escreve em nenhuma'
    }.`
  }
  return null
}

// As filiais que o papel efetivamente pode escrever, dada a lista de vínculos e o universo
// de filiais ativas. Espelha `pode_escrever_filial()` do banco (0062, redefinida na 0072) e
// é o que alimenta os selects de filial das telas de ESCRITA.
//
// ⚠ O ramo de cima usa `eAdmin` (NÍVEL), e não `papel === 'admin'`: com a igualdade, um dev
// receberia `[]` aqui e o efeito seria devastador e mudo — `Operador.escopoEscrita` viria
// vazio em `getOperador()`, apagando todo select de filial e todo CTA de ficha, enquanto o
// banco lhe dá permissão em tudo.
export function escopoDeEscrita(
  papel: PapelUsuario | null | undefined,
  vinculos: readonly number[],
  filiaisAtivas: readonly number[],
): number[] {
  if (!papel) return []
  if (eAdmin(papel)) return [...filiaisAtivas]
  if (papel === 'operador') return filiaisAtivas.filter((id) => vinculos.includes(id))
  return []
}

// ---------------------------------------------------------------------------
// F25 — o PADRÃO do filtro de filial das listas (LEITURA, não escrita)
// ---------------------------------------------------------------------------
// ⚠ FILTRO DE LEITURA ≠ SELECT DE ESCRITA. `escopoDeEscrita` acima decide o que a
// pessoa PODE GRAVAR e é regra de permissão espelhada no Postgres. O que vem abaixo
// é só a marcação INICIAL de um filtro de lista: conveniência de tela, zero
// permissão. Todo cargo continua LENDO tudo (ADR-001/ADR-002), e um link explícito
// com `?filial=…` abre igual para qualquer um.
//
// Por que o operador entra recortado: ele opera 1..n filiais e via de regra só quer
// ver as dele. Decisão do Johnny (04/08/2026): entra com TODAS as vinculadas
// marcadas — não só a primeira —, então o operador de Serra+Linhares vê as duas
// juntas de saída.

/**
 * As filiais que o filtro já vem marcando quando a URL NÃO traz `filial`.
 *
 * F57 — devolve a SELEÇÃO, com o modo nomeado: `{ modo: 'todas' }` é o que dev, admin e
 * consulta recebem. Até a F57 esta função se chamava `filtroFilialPadrao` e devolvia `[]` para
 * "sem recorte" — o mesmo valor de uma lista que esvaziou, que é justamente a confusão que a
 * fase fecha (ver `auth/recorte-leitura.ts`).
 *
 * ⚠ A decisão olha o CARGO, nunca `escopoEscrita.length === 0`. Lista vazia tem
 * dois significados diferentes: `consulta` (que não escreve em lugar nenhum, e para
 * quem "todas" é o certo) e `operador` sem vínculo válido — um usuário quebrado,
 * que com o atalho errado veria uma lista SEMPRE VAZIA e nenhuma pista do porquê.
 * Os dois caem em "todas", mas por caminhos distintos e explícitos.
 */
export function unidadesMarcadasPorPadrao(
  papel: PapelUsuario | null | undefined,
  escopoEscrita: readonly number[],
  filiaisAtivas: readonly number[],
): SelecaoDeUnidades {
  if (papel !== 'operador') return { familia: 'id', modo: 'todas' }
  const vinculadas = filiaisAtivas.filter((id) => escopoEscrita.includes(id))
  // Operador sem vínculo ATIVO: cai em "todas" de propósito (ver o ⚠ acima).
  return vinculadas.length > 0
    ? { familia: 'id', modo: 'lista', ids: vinculadas }
    : { familia: 'id', modo: 'todas' }
}

/**
 * A aba em que `/relatorios` abre quando ninguém pediu nada.
 *
 * Derivada da regra de cima: operador → a PRIMEIRA filial vinculada em ordem
 * alfabética de nome; qualquer outro cargo → `'geral'` (o Consolidado).
 *
 * O relatório ao vivo é de UMA filial por vez (as abas são exclusivas), então aqui
 * não há multi: com Serra+Linhares o operador cai em Linhares.
 *
 * ⚠ `filiais` tem de vir ORDENADA POR NOME — é o que `listarFiliais()` já entrega
 * (`.order('nome')`). Ordenar aqui exigiria copiar o array; pior, ordenar
 * `escopoEscrita` no lugar seria escrever num array COMPARTILHADO por referência
 * entre o layout e a página do mesmo render (ver o `readonly` de `Operador`).
 */
// O valor mora em `unidades/slugs.ts` (F57 — fonte única); o NOME fica, porque aqui ele é a
// ABA em que o relatório abre.
export const ABA_RELATORIO_CONSOLIDADO = SLUG_CONSOLIDADO

export function abaRelatorioPadrao(
  papel: PapelUsuario | null | undefined,
  escopoEscrita: readonly number[],
  filiaisOrdenadasPorNome: readonly { id: number; slug: string }[],
): string {
  const padrao = unidadesMarcadasPorPadrao(
    papel,
    escopoEscrita,
    filiaisOrdenadasPorNome.map((f) => f.id),
  )
  if (padrao.modo === 'todas') return ABA_RELATORIO_CONSOLIDADO
  const primeira = filiaisOrdenadasPorNome.find((f) => padrao.ids.includes(f.id))
  return primeira?.slug ?? ABA_RELATORIO_CONSOLIDADO
}

// ---------------------------------------------------------------------------
// F28/MOV-03 — aviso ANTECIPADO de vínculo de filial (wizard de movimentação)
// ---------------------------------------------------------------------------
// ⚠ AVISO DE TELA, não permissão: a trava de verdade continua sendo
// `exigirEscritaEm` no servidor (`actions/movimentacoes.ts`), que não muda. Este
// predicado só decide se um item específico do lote GANHA o badge âmbar "Você
// não escreve em {filial}" — nada aqui bloqueia adicionar o ativo, avançar de
// passo ou registrar.
//
// Gateia por CARGO antes de olhar a lista, como `unidadesMarcadasPorPadrao` faz: nível
// administrador (`eAdmin` — admin OU dev) escreve em qualquer filial, sem
// vínculo nenhum; só o `operador` é recortado pela lista de vínculos. Qualquer
// outro cargo (ou `null`/`undefined`, sessão sem perfil) não escreve em
// filial nenhuma. `escopoEscrita`/`filialId` ausentes ou malformados nunca
// lançam — só resolvem para "não escreve".
export function escreveNaFilial(
  papel: PapelUsuario | null | undefined,
  escopoEscrita: readonly number[] | null | undefined,
  filialId: number | null | undefined,
): boolean {
  if (eAdmin(papel)) return true
  if (papel !== 'operador') return false
  if (filialId == null) return false
  return (escopoEscrita ?? []).includes(filialId)
}
