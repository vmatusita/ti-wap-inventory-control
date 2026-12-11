// A IDENTIDADE EXIBIDA — a sigla, o nome do sistema e o crédito, num ponto só (F61).
//
// Antes desta fase a sigla `WAP` era texto no JSX da `Marca`, o nome do sistema
// estava escrito em seis lugares com DUAS grafias ("Estoque TI · WAP" no título
// padrão da aba, "Estoque TI WAP" no resto) e o crédito de autoria era uma
// constante privada de `credito-autor.tsx`. Três perguntas — "de quem é esta
// tela?", "como o sistema se chama?", "quem assina?" — respondidas à mão onde
// quer que alguém precisasse delas.
//
// Aqui elas têm UMA resposta, com os valores de HOJE, e quem consome chama a
// FUNÇÃO (`identidadeDoSistema()`), nunca uma constante copiada: o call-site não
// muda quando a resposta deixar de ser fixa — o mesmo desenho de
// `lib/escopo/chave.ts`.
//
// ============================================================================
// PRODUTO × EMPRESA (F70B, 08/12/2026 — PLAN-F70B decisões 3, 13 e 14)
// ============================================================================
// Desde a F70B a sigla é da EMPRESA (`empresas.sigla`, 0237): o `contextoDoApp()`
// a resolve POR REQUEST, no servidor, e ela desce por PROP (`(app)/layout.tsx` →
// `AppHeader` → `Marca`; na porta, a empresa do ENDEREÇO). `identidadeDaEmpresa`
// monta o que a tela mostra a partir da sigla; nenhum `'use client'` lê o contexto.
//
// O que é do PRODUTO não muda com a empresa: o nome do sistema ("Estoque TI") e o
// crédito de autoria (08/12-3) — iguais para todas.
//
// `identidadeDoSistema()` é o PADRÃO da instância (`SIGLA_PADRAO`, a WAP): o que
// mostram as telas SEM sessão (login, convite, definir senha, `not-found` e erros
// da raiz, o `not-found` da porta) até a F73B (08/12-4; 11/12-1), e o `metadata` raiz.
//
// ============================================================================
// O QUE ESTE MÓDULO NÃO É
// ============================================================================
// · NÃO é autorização. Quem pode ver o quê é a RLS e as guardas de
//   `lib/auth/acesso.ts`; trocar a sigla não muda o acesso de ninguém.
// · NÃO é escopo de dado. `ESCOPO_UNICO` (`lib/escopo/pertencimento.ts`) diz de
//   quem é o DADO e sai na F62; `chaveDoEscopo(escopo)` (`lib/escopo/chave.ts`, F70: o slug da empresa) é o
//   prefixo de canal e de storage. Isto é o que a TELA mostra.
// · NÃO lê variável de ambiente nem banco — e por isso é importável por Server e
//   por Client Component, inclusive pela superfície do visualizador por senha
//   (`confinamento-viewer.test.ts`), sem arrastar `server-only` para o navegador.
//
// ⚠ UMA GRAFIA SÓ. O nome completo é "Estoque TI WAP" — a grafia que 31 das 33
// rotas já mostravam na aba pelo `template`. As duas rotas sem título próprio
// (`/auth/confirm`, `/auth/definir-senha`) mostravam "Estoque TI · WAP" e passam
// a mostrar esta. Rótulo que é NOME + ÁREA (`Estoque TI · Relatórios`) monta com
// `nome`, e o ponto ali separa a área, não a sigla.

export type CreditoDeAutoria = {
  /** O nome exibido ("Desenvolvido por <autor>"). */
  autor: string
  /** O site aberto pelo link, em nova aba. */
  site: string
}

export type IdentidadeDoSistema = {
  /** A sigla do chip da marca. */
  sigla: string
  /** O nome do sistema, sem a sigla. */
  nome: string
  /** Nome + sigla — a grafia única de título de aba e de texto corrido. */
  nomeCompleto: string
  /** A descrição do metadata. */
  descricao: string
  /**
   * O crédito de autoria, ou `null` para DESLIGÁ-LO. Desligado, nenhum dos
   * consumidores (login, pé da sidebar, `/versoes`) renderiza link, separador ou
   * linha vazia. É do PRODUTO (08/12-3): o mesmo para todas as empresas.
   */
  credito: CreditoDeAutoria | null
}

/** A sigla padrão da instância — a das telas sem sessão (08/12-4). A de uma empresa vem do banco (`empresas.sigla`). */
export const SIGLA_PADRAO = 'WAP'
const NOME = 'Estoque TI'

/** A identidade exibida de UMA empresa, pela sigla dela. O nome do sistema e o crédito são do produto. */
export function identidadeDaEmpresa({ sigla }: { readonly sigla: string }): IdentidadeDoSistema {
  return {
    sigla,
    nome: NOME,
    nomeCompleto: `${NOME} ${sigla}`,
    descricao: `Controle de ativos de TI da ${sigla}`,
    credito: { autor: 'vmatusita', site: 'https://www.vmatusita.com.br' },
  }
}

/** A identidade padrão da instância (a WAP): a das telas sem sessão e do `metadata` raiz. */
export function identidadeDoSistema(): IdentidadeDoSistema {
  return identidadeDaEmpresa({ sigla: SIGLA_PADRAO })
}
