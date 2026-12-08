// O TERMO NA TELA DE UMA EMPRESA SEM MODELO (F70B, 08/12/2026 — PLAN-F70B decisão 11 e §2.4).
//
// Quem diz se uma empresa emite termo é o BANCO: `empresas_com_modelo_de_termo()` (0192) é a lista, e o contexto da sessão
// (`contexto_com_marca`, 0238) devolve `emite_termo` por empresa alcançável. O TypeScript NUNCA guarda lista de empresas:
// recebe um booleano por prop (o Server Component lê a escolhida) e, quando ele é falso, troca o botão "Gerar termo" por
// ESTA frase.
//
// Fonte única: a frase é, byte a byte, a que o gatilho `termo_exige_modelo_da_empresa` (0192) levanta se alguém forçar o
// INSERT — a tela e o banco dizem a mesma coisa. `disponibilidade.test.ts` confere contra o literal da migration, e
// `actions/erros.ts` (a tradução do erro do banco) importa daqui em vez de repetir.
//
// Puro (sem `server-only`): os Client Components do termo (o painel de sucesso, a ficha, a fila) o importam.

/** A frase no lugar do botão de gerar termo — e a tradução do erro do gatilho da 0192. */
export const MSG_TERMO_INDISPONIVEL = 'A emissão de termo ainda não está disponível para esta empresa.'
