// Gating de UI por CARGO (F21) — as três perguntas que as TELAS fazem e que
// `@/lib/auth/papeis` não responde sozinho, porque dependem do vínculo de
// filiais de quem está logado:
//
//   1. "mostro o CTA desta ficha?"  → `podeEscreverNoEscopo`
//   2. "que filiais o select de ESCRITA oferece?" → `filiaisParaEscrita`
//   3. "esta sessão lê alguma coisa?" → `podeLer` (F50)
//
// Módulo PURO de propósito (sem `server-only`, sem Supabase, sem JSX): é
// importado por Server Components (as páginas, que resolvem o operador) e por
// componentes `'use client'` que recebem a lista já recortada. A hierarquia, os
// rótulos e o predicado do vínculo continuam morando em `@/lib/auth/papeis` —
// aqui só se combinam com a lista de filiais da tela.
//
// ⚠ Isto é a SEGUNDA linha: a trava real são as policies (migrations 0063/0066)
// e as guardas das Server Actions (`exigirEscrita`/`exigirAdmin`). Esconder um
// botão é ergonomia, não segurança.

import { eAdmin, escopoDeEscrita, podeEscrever } from '@/lib/auth/papeis'
import type { PapelUsuario } from '@/lib/auth/papeis'

// Recorte estrutural de `Operador` (`@/lib/auth/acesso`): basta o cargo e as
// filiais de escrita, então um `Operador` inteiro serve como argumento e nenhuma
// tela precisa importar o módulo só-servidor para tipar uma prop.
//
// F70 (PLAN-F70 decisão 14): ganhou `empresaId` — a empresa ESCOLHIDA da sessão. Continua um subconjunto estrutural de
// `Operador` (que ganhou o mesmo campo), então `podeLer(operador)` segue valendo.
export type Permissoes = {
  papel: PapelUsuario
  escopoEscrita: readonly number[]
  empresaId: string
}

// Pode escrever NESTA filial? Espelha `pode_escrever_filial(fid)` do banco
// (migration 0062): admin sempre, operador só na vinculada, consulta nunca.
//
// O ramo do admin vem ANTES da lista: `escopoEscrita` de um admin é a lista das
// filiais ATIVAS, e um ativo pode estar numa filial desativada (import antigo,
// filial encerrada). Perguntar pela lista ali deixaria o admin sem nenhum botão
// justamente na ficha excepcional — enquanto o banco lhe dá permissão.
// Filial desconhecida (`null`) fecha para TODOS os cargos, admin incluído: é a
// mesma resposta que `exigirEscrita(supabase, null)` dá na action ("Filial não
// informada para esta operação") e liberar um CTA sem saber sobre o que ele age
// não ajuda ninguém.
export function podeEscreverNoEscopo(
  p: Permissoes | null | undefined,
  filialId: number | null | undefined,
): boolean {
  if (!p || filialId == null || !podeEscrever(p.papel)) return false
  if (eAdmin(p.papel)) return true
  return p.escopoEscrita.includes(filialId)
}

// Esta sessão LÊ alguma coisa?
//
// F70 (decisão 14): `p != null && p.empresaId != null && p.papel != null`. O piso de leitura continua o da ADR-002 (todo
// logado ATIVO lê), mas agora "logado ativo" tem de ter uma EMPRESA — a escolhida — e um cargo nela. O corpo não olha o
// cargo em si nem as filiais: quem lê, lê tudo DA EMPRESA ESCOLHIDA (a RLS faz o resto).
//
// ⚠ Não responde "pode ler O QUÊ" (recorte por filial é F57; por empresa, `recorteDaSessao()`). E esconder um item de
// menu é ergonomia, não segurança: quem impede a leitura é a RLS; quem impede a ação é a guarda da Server Action.
export function podeLer(p: Permissoes | null | undefined): boolean {
  return p != null && p.empresaId != null && p.papel != null
}

// As filiais que um select de ESCRITA pode oferecer, preservando a ORDEM e a
// forma da lista de leitura (`listarFiliais`) — os filtros de leitura continuam
// com a lista inteira; só o campo que grava é recortado.
//
// Delega o predicado a `escopoDeEscrita` (papeis.ts) para não existir uma
// segunda definição de "quais filiais este cargo escreve".
export function filiaisParaEscrita<T extends { id: number }>(
  p: Permissoes | null | undefined,
  filiais: readonly T[],
): T[] {
  if (!p) return []
  const permitidas = new Set(
    escopoDeEscrita(
      p.papel,
      p.escopoEscrita,
      filiais.map((f) => f.id),
    ),
  )
  return filiais.filter((f) => permitidas.has(f.id))
}
