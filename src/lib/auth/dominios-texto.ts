// Os domínios de e-mail aceitos POR EMPRESA, em texto de tela (F70C, 09/12/2026 — PLAN-F70C §2.2, D8).
//
// Módulo PURO e isomórfico (sem `server-only`, sem Supabase): lido pelo diálogo de convite e pelo da troca de e-mail
// (`'use client'`), pelos schemas (`validators/admin.ts`), pelo `convite.ts` e pela ajuda (as frases com
// reticências no lugar da lista; o retrato TS da WAP saiu na F71). A LISTA nunca nasce aqui: vem do banco (`dominios_da_empresa`, migration 0244), lida para a
// empresa da sessão no Server Component (prop) e na Server Action (`aut.empresaId`). O banco continua a garantia
// (`vincular_conta`, `conta_por_email.dominio_aceito_aqui`, `conferir_troca_de_email`, o gatilho de conta nova); daqui sai
// só a frase em pt-BR e a conveniência de recusar antes de pedir.

/**
 * "@wap.ind.br, @stefanini.com ou @latam.stefanini.com" — o texto da UI, derivado da lista na ORDEM em que ela chegou
 * (a do banco: a ordem em que a plataforma acrescentou; no mesmo instante, o mais curto primeiro — D7). Lista vazia → ''.
 */
export function textoDosDominios(dominios: readonly string[]): string {
  const [ultimo, ...anteriores] = [...dominios].reverse()
  if (!ultimo) return ''
  if (anteriores.length === 0) return ultimo
  return `${anteriores.reverse().join(', ')} ou ${ultimo}`
}

/**
 * O MESMO casamento de `email_casa_dominio` (0218): sufixo exato COM o '@' — `@stefanini.com` não aceita
 * `alguem@fake-stefanini.com`, e um subdomínio (`@latam.stefanini.com`) só entra se estiver na lista. Sem caixa e sem
 * espaço nas pontas, como a normalização do schema.
 */
export function emailCasaDominios(email: string, dominios: readonly string[]): boolean {
  const e = email.trim().toLowerCase()
  return dominios.some((dominio) => e.endsWith(dominio.toLowerCase()))
}

/** A frase do convite recusado pelo domínio, com o texto da lista DA EMPRESA. */
export const msgDominioNaoAceito = (textoDominios: string) => `Só e-mails ${textoDominios} podem ser convidados.`

/** A frase dos campos de e-mail (convite, link de acesso, troca de e-mail), com o texto da lista DA EMPRESA. */
export const msgEmailForaDosDominios = (textoDominios: string) => `O e-mail precisa terminar com ${textoDominios}`

/**
 * A empresa sem domínio nenhum (a empresa nova da F73, antes de a plataforma acrescentar): todo e-mail é recusado com esta
 * frase — sem domínio ninguém novo entra pelo convite, e quem acrescenta é o suporte do sistema (decisão 09/12-2).
 */
export const MSG_EMPRESA_SEM_DOMINIO =
  'Esta empresa ainda não tem domínio de e-mail aceito. Peça ao suporte do sistema para acrescentar.'

/** O placeholder do campo de e-mail: `nome` + o PRIMEIRO domínio da lista (o principal); sem lista, o genérico. */
export const placeholderDoEmail = (dominios: readonly string[]) => (dominios[0] ? `nome${dominios[0]}` : 'nome@empresa.com.br')
