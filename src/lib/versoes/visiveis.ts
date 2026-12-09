import type { EntradaVersao } from '@/lib/versoes/tipos'

// F71 (09/12/2026 · PLAN-F71 decisões 2 e 3; decisão 09/12-5 do Johnny) — QUEM VÊ CADA VERSÃO. Módulo PURO (sem banco, sem
// `server-only`): a página `/versoes` o usa com a data lida do banco, e a ajuda (`versoes-do-sistema`) cita as frases da tela
// por ELE — a ajuda não as redigita.
//
// · a plataforma (o suporte do sistema) vê a lista inteira — a página nem consulta a data para ela;
// · `desde` nulo (a empresa de ORIGEM, a primeira criada) vê a lista inteira;
// · senão, as versões de `data >= desde`, INCLUSIVE, na ordem do registry (a mais nova primeiro).
//
// A comparação é como TEXTO `AAAA-MM-DD`: o registry guarda a data assim e a RPC entrega a `date` do Postgres assim; texto
// ISO com zeros à esquerda compara na ordem do calendário, sem `new Date()` — que leria meia-noite UTC e deslocaria o dia em
// -03. Data fora do formato LANÇA (falha fechada: nunca "tudo" por engano).

const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/

/** O título do estado vazio — a empresa que entrou depois da última versão publicada. */
export const TITULO_SEM_VERSAO_NOVA = 'Ainda não há versão nova desde que esta empresa começou a usar o sistema'

/** A descrição do estado vazio; `{versao}` é a versão no ar. */
export const DESCRICAO_SEM_VERSAO_NOVA =
  'O sistema está na v{versao}. As próximas mudanças aparecem aqui assim que forem publicadas.'

/** A frase que o topo da página ganha quando a lista é filtrada; `{data}` é o dia, em dd/MM/yyyy. */
export const FRASE_LISTA_DESDE = 'A lista começa em {data}, quando esta empresa começou a usar o sistema.'

export type VersoesVisiveis = {
  readonly entradas: readonly EntradaVersao[]
  /** O dia a partir do qual a lista vale (`AAAA-MM-DD`), ou `null` quando é a lista inteira. */
  readonly desde: string | null
}

export function versoesVisiveis(
  entradas: readonly EntradaVersao[],
  desde: string | null,
  ePlataforma: boolean,
): VersoesVisiveis {
  if (ePlataforma || desde === null) return { entradas, desde: null }
  if (!FORMATO_DATA.test(desde)) throw new Error(`versoesVisiveis: data fora do formato AAAA-MM-DD (${JSON.stringify(desde)})`)
  return { entradas: entradas.filter((v) => v.data >= desde), desde }
}

/** Troca `{chave}` pelo valor — as frases acima, preenchidas na página. */
export function preencher(frase: string, valores: Readonly<Record<string, string>>): string {
  return frase.replace(/\{(\w+)\}/g, (_, chave: string) => valores[chave] ?? `{${chave}}`)
}
