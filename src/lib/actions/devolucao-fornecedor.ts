'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { MSG_FALHA_AO_CONFERIR, exigirEscritaEm, exigirPapel, marcaDaEmpresaNaSessao } from '@/lib/auth/acesso'
import { formatoPatrimonio } from '@/lib/patrimonio'
import { traduzErroBanco } from '@/lib/actions/erros'
import {
  schemaDevolucaoFornecedor,
  type DevolverFornecedorInput,
} from '@/lib/validators/devolucao-fornecedor'
import {
  alcanceDaRecusaManual,
  cadastrosComMesmaIdentidade,
  recusasDeIdentidadeNoAcervo,
} from '@/lib/ativos/identidade'
import { unidadesDaMesmaEmpresa } from '@/lib/escopo/empresa-da-filial'
import { buscarAtivoResumo } from '@/lib/queries/ativos'
import { ultimoEnvioManutencao } from '@/lib/queries/movimentacoes'
import { chamarRpc } from '@/lib/supabase/rpc'
import { linhasOuFalha } from '@/lib/supabase/linhas'
import { LEITURA_DEVOLVER_AO_FORNECEDOR } from '@/lib/queries/formas/devolucao-fornecedor'

export type DevolverFornecedorResult = {
  ok: boolean
  antigo?: { id: string; patrimonio: string | null }
  // undefined quando "sem substituto".
  substituto?: { id: string; patrimonio: string }
  erros?: string[]
  erroGeral?: string
}

// F14/MN3–MN4 — devolução ao fornecedor (+ substituto opcional) num submit só.
// Pré-checagens amigáveis + RPC atômica `devolver_ao_fornecedor` (uma transação,
// tudo-ou-nada). Os chamados herdados e o fornecedor do substituto são resolvidos
// no SERVIDOR (aqui e na RPC), nunca no payload do cliente.
export async function devolverAoFornecedor(
  input: DevolverFornecedorInput,
): Promise<DevolverFornecedorResult> {
  const supabase = await createClient()
  const cargo = await exigirPapel(supabase, 'operador')
  if (!cargo.ok) return { ok: false, erroGeral: cargo.erro }

  // F70B (PLAN-F70B decisão 10): a RÉGUA do patrimônio do substituto é a da empresa da guarda — a escolhida, a mesma em
  // que o ativo é lido logo abaixo (e o substituto não pode ser de outra: `exigirEscritaEm` recusa o lote de duas
  // empresas). O schema é montado com ela, depois da guarda; a régua nunca vem do payload.
  const marca = await marcaDaEmpresaNaSessao(supabase, cargo.empresaId)
  if (!marca) return { ok: false, erroGeral: MSG_FALHA_AO_CONFERIR }
  const parsed = schemaDevolucaoFornecedor(formatoPatrimonio(marca.patrimonioDigitos, marca.sigla)).safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      erros: [...new Set(parsed.error.issues.map((i) => i.message))],
    }
  }

  const dados = parsed.data

  // Pré-checagem amigável: o ativo existe e está em manutenção? (O trigger é o
  // juiz final — transição inválida faz rollback total.)
  // F70 (§3): o ativo é lido com a igualdade da empresa da sessão (`cargo.empresaId`, a escolhida — a tela da devolução só
  // abre o ativo dela). A escrita é conferida na empresa da FILIAL do ativo, logo abaixo, por `exigirEscritaEm`.
  const ativo = await buscarAtivoResumo(dados.ativo_id, cargo.empresaId)
  if (!ativo) return { ok: false, erroGeral: 'Ativo não encontrado.' }

  // DUAS filiais podem ser escritas num submit só: a do ativo devolvido (baixa) e a do
  // substituto que nasce (parâmetro do formulário — nada obriga que sejam a mesma).
  // A RPC é SECURITY INVOKER, então as policies da 0063 já exigem o vínculo nas duas;
  // aqui a recusa vem antes, com mensagem em pt-BR, e é do LOTE INTEIRO — meia
  // devolução (baixa sem substituto, ou vice-versa) seria pior que a recusa.
  const aut = await exigirEscritaEm(supabase, [ativo.filial_id, dados.substituto?.filial_id])
  if (!aut.ok) return { ok: false, erroGeral: aut.erro }

  if (ativo.status !== 'em_manutencao') {
    return {
      ok: false,
      erroGeral:
        'A devolução ao fornecedor só vale para um ativo em manutenção.',
    }
  }

  // Colisão do substituto no par (patrimônio + service tag) — §5. Erro amigável
  // ANTES da RPC; a atomicidade da RPC também garante o rollback total se algo
  // escapar (corrida).
  // F57 — a consulta é a mesma da compra (`ativos/identidade.ts`), com o alcance de TODAS as
  // unidades: o substituto nasce por cadastro, e cadastro nunca abre conflito entre filiais.
  const sub = dados.substituto
  if (sub) {
    // F67: as unidades da EMPRESA da filial do substituto — o par de outra empresa não o impede.
    const unidades = await unidadesDaMesmaEmpresa(supabase, sub.filial_id)
    if (unidades === null) return { ok: false, erroGeral: 'Filial não encontrada.' }
    const noAcervo = await cadastrosComMesmaIdentidade(
      supabase,
      [{ patrimonio: sub.patrimonio, serviceTag: sub.service_tag }],
      { alcance: alcanceDaRecusaManual(unidades) },
    )
    if (!noAcervo.ok) {
      return { ok: false, erroGeral: traduzErroBanco(noAcervo.erro.message, noAcervo.erro.code) }
    }
    const recusas = recusasDeIdentidadeNoAcervo([sub], noAcervo.porChave)
    if (recusas.length > 0) return { ok: false, erros: recusas }
  }

  // Chamados herdados do ÚLTIMO envio_manutencao (autoridade no servidor).
  const chamados = await ultimoEnvioManutencao(dados.ativo_id)

  const p_mov = {
    data: dados.data,
    chamado: chamados?.chamado ?? null,
    chamado_fornecedor: chamados?.chamado_fornecedor ?? null,
    observacao: dados.observacao ?? null,
  }

  const p_substituto = sub
    ? {
        patrimonio: sub.patrimonio,
        service_tag: sub.service_tag ?? '',
        categoria: sub.categoria,
        marca: sub.marca,
        modelo: sub.modelo,
        memoria: sub.memoria ?? '',
        armazenamento: sub.armazenamento ?? '',
        processador: sub.processador ?? '',
        hostname: sub.hostname ?? '',
        filial_id: sub.filial_id,
        observacoes: sub.observacoes ?? '',
        observacao: sub.observacao ?? '',
        data: sub.data,
      }
    : null

  const { data: res, error } = await chamarRpc(supabase, 'devolver_ao_fornecedor', {
    p_ativo_id: dados.ativo_id,
    p_mov,
    p_substituto,
    p_criado_por: aut.uid,
  })

  if (error) {
    return { ok: false, erroGeral: traduzErroBanco(error.message, error.code) }
  }

  // A escrita já aconteceu (a RPC não devolveu erro): forma errada degrada para "sem linha"
  // — o MESMO desfecho silencioso de antes, quando `res` vinha vazio ou malformado.
  const lidoRes = linhasOuFalha(res, LEITURA_DEVOLVER_AO_FORNECEDOR.forma, LEITURA_DEVOLVER_AO_FORNECEDOR.rotulo)
  const linha = lidoRes.ok ? lidoRes.linhas[0] : undefined

  revalidatePath('/ativos')
  revalidatePath(`/ativos/${dados.ativo_id}`)
  if (linha?.substituto_id) revalidatePath(`/ativos/${linha.substituto_id}`)
  // F15: a `troca` do substituto entra nas Entradas do relatório ao vivo (rotulada "Troca").
  revalidatePath('/relatorios', 'layout')

  return {
    ok: true,
    antigo: { id: ativo.id, patrimonio: ativo.patrimonio },
    substituto:
      sub && linha?.substituto_id
        ? { id: linha.substituto_id, patrimonio: sub.patrimonio }
        : undefined,
  }
}
