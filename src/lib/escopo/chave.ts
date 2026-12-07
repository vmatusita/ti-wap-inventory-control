// A CHAVE DO ESCOPO — o prefixo único de tudo que é "por quem está olhando" (F50).
//
// F70 (§2.4, decisão 18) — o escopo é o SLUG da empresa escolhida na sessão, e chega como
// ARGUMENTO: o módulo continua puro (sem React, sem contexto do servidor). No navegador, quem
// chama lê o slug do provider `EscopoDoNavegador` (`components/layout/escopo-do-navegador.tsx`),
// que o Server Component do layout de `(app)` preenche por prop. A WAP tem o slug `wap`, então
// toda chave de hoje (`wap:compra:defaults`…) sai idêntica byte a byte e nenhum rascunho,
// preferência ou "visitado" gravado se perde.
//
// Com mais de uma empresa, nome de canal e chave de storage literais viram defeito — de
// naturezas diferentes, o que é justamente o motivo de a função ser UMA só:
//
//   · canal de realtime — o nome do canal é o que agrupa quem recebe o quê. Um nome
//     literal põe todo mundo no mesmo canal.
//   · chave de storage — `wap:compra:defaults` guarda uma FILIAL e vive em
//     `localStorage`: sobrevive a fechar a aba, ao navegador e ao dia. Num navegador
//     compartilhado (e o da TI é), a preferência de um escopo reapareceria em outro.
//
// ⚠ ESTA FUNÇÃO TEM DOIS CONSUMIDORES.
//   1. `components/relatorios/realtime-refresh.tsx` (F50) — o nome do canal.
//   2. as 7 chaves de storage `wap:*` (F61) — o prefixo delas.
// A assinatura foi escolhida para servir aos dois: uma string curta, estável dentro
// de uma sessão, segura como pedaço de nome de canal E como pedaço de chave de
// storage. Um `chaveDoEscopo()` que só servisse a canal obrigaria a F61 a criar um
// segundo — e aí existiriam dois lugares para mudar na virada, que é exatamente o
// problema que esta função existe para não ter.
//
// ⚠ E ela NÃO é segurança. Nome de canal e chave de storage são visíveis e editáveis
// pelo devtools de quem está na página. Quem impede um cliente de receber a linha de
// outro escopo é a policy de SELECT de cada tabela da publication `supabase_realtime`,
// que o Realtime confere por assinante (F67B: a trava de catálogo é o §9 de
// `supabase/tests/catalogo_policies.sql`; o `filter` de empresa das assinaturas é
// redução de ruído, não autorização). Trocar o nome do canal separa por CONVENÇÃO.

/**
 * A chave do escopo: o slug da empresa, validado. Slug vazio ou com `:`/espaço quebraria o
 * prefixo (`<slug>:<base>`) — recusa em vez de gravar numa chave ambígua.
 */
export function chaveDoEscopo(escopo: string): string {
  if (!/^[^\s:]+$/.test(escopo)) {
    throw new Error('chaveDoEscopo: o escopo (slug da empresa) é obrigatório e não pode ter ":" nem espaço')
  }
  return escopo
}

/**
 * O nome de um canal de tempo real, dentro do escopo dado.
 *
 * `nomeDoCanal('wap', 'relatorio-tempo-real')` → `'wap:relatorio-tempo-real'`.
 */
export function nomeDoCanal(escopo: string, base: string): string {
  return `${chaveDoEscopo(escopo)}:${base}`
}

/**
 * Uma chave de storage, dentro do escopo dado.
 *
 * `chaveDeStorage('wap', 'compra:defaults')` → `'wap:compra:defaults'`, a chave literal de
 * antes da F61. Não é coincidência: é o que deixa trocar os literais por chamadas SEM
 * invalidar o que já está gravado no navegador de ninguém. Um prefixo diferente para a WAP
 * faria todo rascunho e toda preferência salva sumirem no primeiro deploy, e "sumiu meu
 * rascunho" é o tipo de regressão que ninguém liga à refatoração que a causou. Empresa
 * nova começa com chaves próprias (`<slug>:…`).
 */
export function chaveDeStorage(escopo: string, base: string): string {
  return `${chaveDoEscopo(escopo)}:${base}`
}
