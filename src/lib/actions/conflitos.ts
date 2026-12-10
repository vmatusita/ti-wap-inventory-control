'use server'

import type { z } from 'zod'
import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  avisoDaLimpeza,
  copiarEntaoRemoverTermos,
  descartarBackupNaoUsado,
} from '@/lib/storage/copiar-antes-de-remover'
import { caminhoBackupConflito, carimboDeArquivo, prefixoDasCopias, raizDoConflito } from '@/lib/storage/caminho'
import { exigirAdmin } from '@/lib/auth/acesso'
import { registrarFalha } from '@/lib/observabilidade'
import { chamarRpc } from '@/lib/supabase/rpc'
import { traduzErroBanco } from '@/lib/actions/erros'
import { traduzirErroStorage } from '@/lib/supabase/erros-do-banco'
import { acervoDosAtivos, ladosDosAtivos } from '@/lib/queries/conflitos'
import { valorOuFalha } from '@/lib/supabase/linhas'
import { LEITURA_APAGAR_CONFLITO } from '@/lib/queries/formas/conflitos'
// `import type` é permitido num módulo 'use server' — a regra da F13 proíbe EXPORTAR o que
// não é função async, não importar. O que nunca pode aparecer aqui é um `export type`.
import type { LadoConflito } from '@/lib/pendencias/conflitos'
import { resumoDaExclusao } from '@/lib/pendencias/conflitos'
import {
  apagarConflitoSchema,
  exigeBackupEmArquivo,
  validarExclusaoDeConflito,
} from '@/lib/validators/conflitos'

// Server Actions da MESA DE CONFLITOS entre filiais (F24).
//
// ⚠ ARQUIVO 'use server': só pode EXPORTAR funções async. Nada de `export const`,
// `export type { X }` ou `export *` — o incidente F13 (um `export type {}` num módulo
// 'use server') matou TODA a escrita em produção por horas. O guarda
// `src/lib/use-server-exports.test.ts` derruba `npm test` se alguém esquecer.
//
// ⚠ `exigirAdmin` AQUI NÃO É A SEGURANÇA — é a MENSAGEM em pt-BR. A trava é a RPC
// `apagar_ativos_conflito_filiais` (migration 0093), que confere `e_admin_na(p_empresa)` por dentro (0199),
// revalida SOB LOCK que cada ativo está mesmo num grupo de conflito e recusa a operação
// inteira se um único id estiver fora. Um request forjado que pule esta action bate lá.
//
// ⚠ A TRILHA NÃO É ESCRITA AQUI. O evento `conflito_filiais_resolvido` é gravado DENTRO da
// RPC, na mesma transação da exclusão — mesma doutrina da F23 (cabeçalho da 0082): se a
// trilha falhar, nada é apagado. `registrarEventoAdmin` não serviria, porque engole o erro
// de propósito, e uma exclusão irreversível não pode ter trilha "melhor esforço".
//
// ⚠ NENHUM ATALHO FORA DA MESA (ordem §4.5): estas actions só são chamadas pela seção de
// conflitos de /pendencias. Nada na ficha do ativo, nas listas ou na paleta.

type ConflitoResult<T = undefined> =
  | { ok: true; aviso?: string; dados?: T }
  | { ok: false; erro: string }

// A exclusão mexe no acervo: as mesmas rotas que a Zona destrutiva revalida, mais a mesa.
const ROTAS = ['/', '/ativos', '/movimentacoes', '/pendencias', '/relatorios/geral']

function revalidar(): void {
  for (const r of ROTAS) revalidatePath(r)
}

/**
 * O DIGEST da seleção — é ele que amarra o arquivo de backup a ESTES cadastros.
 *
 * ⚠ Espelha `digest_selecao_conflito()` (migration 0100), e existe porque conferir só o
 * PREFIXO do caminho não é conferir o recorte: qualquer objeto sob `conflito/` passava,
 * inclusive o backup de uma exclusão anterior ou o resto de uma tentativa recusada. Com o
 * digest no caminho, o próprio nome do arquivo vira uma afirmação verificável sobre QUAIS
 * ids ele cobre — a doutrina da 0089, que a 0093 dizia herdar e não herdava.
 *
 * Os dois lados precisam montar a MESMA string: ids únicos, em minúsculas, ordenados,
 * unidos por vírgula. Em minúsculas porque o texto canônico de um `uuid` do Postgres é
 * minúsculo, e ordenados por texto porque a ordem de bytes do `uuid` (que o `order by x`
 * do SQL usa) coincide com a lexicográfica da forma canônica — os hífens ficam em posições
 * fixas e nunca desempatam.
 */
function digestDaSelecao(ativoIds: string[]): string {
  const ordenados = [...new Set(ativoIds.map((id) => id.toLowerCase()))].sort()
  return createHash('md5').update(ordenados.join(','), 'utf8').digest('hex')
}


/**
 * Remove os `.docx` do bucket `termos` DEPOIS do commit da RPC.
 *
 * Gêmeo de `limparArquivosDeTermo` (dev-destrutivo.ts), pelos MESMOS motivos, que valem
 * literalmente igual aqui:
 *
 * · Não é a RPC que faz isto porque `storage.objects` tem o trigger
 *   `protect_objects_delete` (BEFORE DELETE FOR EACH STATEMENT), que recusa toda exclusão
 *   de objeto por SQL. O caminho é a API de Storage, daqui.
 * · Usa o client ADMINISTRATIVO por conservadorismo: a RPC já apagou a linha, então o nome
 *   do arquivo não é mais referenciado por ninguém, e depender do fallback do predicado do
 *   bucket seria depender de um detalhe que existe por outro motivo.
 * · Falha aqui NÃO pode ser silenciosa: a linha já morreu e o arquivo vira órfão invisível.
 *   Volta como AVISO (não erro — não há o que reverter) e a 8ª checagem da /dev passa a
 *   contá-lo.
 * · O `data` de `remove()` é CONFERIDO, e não só o `error`: a API responde 200 com a lista
 *   do que realmente saiu, então uma remoção parcial não levanta erro nenhum.
 */
async function limparArquivosDeTermo(
  caminhos: string[],
  prefixoDestino: string,
): Promise<string | null> {
  if (caminhos.length === 0) return null

  // F54 — COPIA antes de remover, e NÃO remove o que não copiou. O gêmeo byte a byte que
  // vivia aqui e em `dev-destrutivo.ts` virou UMA porta em
  // `lib/storage/copiar-antes-de-remover.ts`. Os motivos escritos acima continuam valendo
  // inteiros — o que mudou é que agora existe cópia, e falhar a cópia IMPEDE a remoção.
  const admin = createAdminClient()
  const r = await copiarEntaoRemoverTermos(admin, { prefixoDestino, caminhos })
  return avisoDaLimpeza(r, caminhos.length)
}

// ---------------------------------------------------------------------------
// 1. Leitura sob demanda: o resumo REAL do que a exclusão vai levar
// ---------------------------------------------------------------------------

/**
 * Os lados selecionados, lidos NA HORA (ordem §4.3) — e não o que a tela tinha em memória
 * quando a página carregou. É deste retorno que o diálogo monta as contagens por filial, o
 * total de movimentações/termos que morrem junto e o aviso destacado de histórico real.
 *
 * Server Action de LEITURA porque a mesa é Client Component (checkbox, diálogo) e um Client
 * Component não importa módulo `server-only`. Repete `exigirAdmin` por defesa em
 * profundidade — as leituras da view já respeitam RLS, mas quem não pode APAGAR também não
 * precisa do resumo da exclusão.
 */
export async function resumoExclusaoConflito(input: {
  ativoIds: string[]
}): Promise<
  ConflitoResult<{
    lados: LadoConflito[]
    resumo: ReturnType<typeof resumoDaExclusao>
    faltando: number
  }>
> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const ids = [...new Set(input.ativoIds ?? [])]
  if (ids.length === 0) return { ok: false, erro: 'Selecione ao menos um cadastro.' }

  try {
    // F70 (revisão, achado 1): a empresa da guarda — os ids vêm do cliente, e a RLS mostra A+B a quem alcança as duas.
    const lados = await ladosDosAtivos(supabase, ids, aut.empresaId)
    return {
      ok: true,
      dados: {
        lados,
        resumo: resumoDaExclusao(lados),
        // Ids pedidos que NÃO voltaram da view = não estão (mais) em conflito. A tela
        // avisa; a RPC recusaria a operação inteira por causa deles.
        faltando: ids.length - lados.length,
      },
    }
  } catch (e) {
    return { ok: false, erro: (e as Error).message }
  }
}

// ---------------------------------------------------------------------------
// 2. A exclusão
// ---------------------------------------------------------------------------

/**
 * Apaga os cadastros selecionados — e só eles, e só se estiverem em conflito.
 *
 * O fluxo espelha o do import destrutivo: valida na action (mensagem amigável), grava o
 * backup em arquivo QUANDO o lote passa do cap, chama a RPC (que revalida tudo de novo, sob
 * lock, e é quem de fato autoriza) e só então limpa os `.docx` do bucket.
 *
 * O backup em arquivo é gravado ANTES da RPC de propósito: se o upload falhar, nada foi
 * apagado. Abaixo do cap não há upload nenhum — o backup vai em jsonb dentro do próprio
 * evento de auditoria, na mesma transação, que é estritamente mais seguro (não existe o
 * estado "apagou mas o backup não subiu").
 */
export async function apagarConflito(input: {
  ativoIds: string[]
  confirmacao: string
  justificativa: string
}): Promise<ConflitoResult<{ ativos: number; movimentacoes: number; termos: number }>> {
  const supabase = await createClient()
  const aut = await exigirAdmin(supabase)
  if (!aut.ok) return { ok: false, erro: aut.erro }

  const parsed = apagarConflitoSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }
  }
  const ativoIds = [...new Set(parsed.data.ativoIds)]

  // Régua compartilhada com a tela (confirmação + justificativa + teto). A RPC confere
  // tudo de novo — esta camada existe para a mensagem, não para a segurança.
  const recusa = validarExclusaoDeConflito({
    ativoIds,
    confirmacao: parsed.data.confirmacao,
    justificativa: parsed.data.justificativa,
  })
  if (recusa) return { ok: false, erro: recusa }

  // ---- backup em ARQUIVO só acima do cap ----
  // F67/F70: a empresa da mesa é a ESCOLHIDA (`aut.empresaId`, PLAN-F70 §2.3 #34): a mesa lista só os grupos dela
  // (coluna `empresa` da view) e o banco recusa id de outra empresa (42501, `exigir_ativos_da_empresa`).
  // F67B: ela entra também no CAMINHO do backup e das cópias (a policy de backups-import decide por ela).
  const empresaDaMesa = aut.empresaId
  let backupPath: string | null = null
  if (exigeBackupEmArquivo(ativoIds.length)) {
    try {
      // ⚠ O arquivo guarda as LINHAS, não o resumo da view. Abaixo do cap quem monta o
      // backup é a RPC, em jsonb, com ativo + movimentações + termos + anotações +
      // pendências de item; acima do cap a RPC pula esse trecho (o jsonb sairia do
      // razoável) e passa a exigir este arquivo — que portanto precisa conter o MESMO.
      // Guardar só o resumo daria um "backup" que descreve o que sumiu e não restaura
      // nada, que é a pior espécie: o defeito só aparece na hora de usar.
      const [acervo, lados] = await Promise.all([
        acervoDosAtivos(supabase, ativoIds, empresaDaMesa),
        ladosDosAtivos(supabase, ativoIds, empresaDaMesa),
      ])
      const corpo = new Blob(
        [
          JSON.stringify({
            versao: 1,
            exportadoEm: new Date().toISOString(),
            motivo: 'exclusão de conflito entre filiais',
            ativoIds,
            contagens: {
              ativos: acervo.ativos.length,
              movimentacoes: acervo.movimentacoes.length,
              anotacoes: acervo.anotacoes.length,
              pendencias_item: acervo.pendencias_item.length,
              termos_gerados: acervo.termos_gerados.length,
            },
            // F54 — LEVANTADO POR MEDIÇÃO: `apagar_ativos_conflito_filiais` (corpo vigente
            // da 0100) apaga `pendencias_item`, `termos_gerados`, `anotacoes`,
            // `movimentacoes` e `ativos`, e `acervoDosAtivos` lê as cinco. Para as
            // TABELAS a diferença é vazia, e os `.docx` deixaram de faltar nesta fase:
            // vão para `conflito/<digest>/termos/` antes de saírem do bucket.
            //
            // ⚠ MAS A RPC NÃO SÓ APAGA — ELA TAMBÉM MUTA LINHA QUE SOBREVIVE, e essa é a
            // linha abaixo. Achado da revisão adversarial da F54: o corpo vigente faz
            // `update public.ativos set substitui_ativo_id = null where
            // substitui_ativo_id = any(v_ids) and not (id = any(v_ids))` — o ponteiro do
            // SUBSTITUTO, que fica na filial dele e não entra no recorte. `acervoDosAtivos`
            // lê só as linhas dos ids selecionados, então esse ponteiro se perde **fora**
            // do backup, e a RPC guarda só a CONTAGEM (`ponteiros_anulados`).
            //
            // É a mesma classe que `montarBackupDoReset` já trata com o bloco
            // `ponteiros_perdidos` (F23). Aqui ela é DECLARADA e não capturada: capturar
            // exigiria uma leitura nova em `acervoDosAtivos`, e a régua desta fase é que
            // o `nao_incluido` diga a verdade — um `[]` errado é pior que uma linha
            // honesta. Vira backlog junto com o resto da família.
            nao_incluido: [
              'ativos.substitui_ativo_id de ativos FORA da seleção — a RPC anula o ponteiro do substituto (que fica na filial dele) e este backup lê só as linhas dos ids selecionados. A contagem sobrevive no evento (`ponteiros_anulados`); os ids, não.',
            ],
            // o retrato legível (o que a mesa mostrava) …
            lados,
            // … e as linhas de verdade, que é o que restaura.
            ...acervo,
          }),
        ],
        { type: 'application/json' },
      )
      // O caminho NÃO é decorativo: a RPC exige o prefixo E o digest da seleção (migration
      // 0100, precedente 0089). Conferir só que "existe um objeto sob conflito/" deixaria
      // passar o backup de qualquer outra exclusão que por acaso esteja no bucket; com o
      // digest, o caminho só é aceito para exatamente estes ids.
      // F67B (16/11/2026): com a EMPRESA no 2º segmento (conflito/empresa-<uuid>/<digest>/…), pela função única
      // (src/lib/storage/caminho.ts) — o bucket decide pela empresa do caminho, e a RPC confere a forma nova.
      backupPath = caminhoBackupConflito(empresaDaMesa, digestDaSelecao(ativoIds), carimboDeArquivo())
      const { error: upErr } = await supabase.storage
        .from('backups-import')
        .upload(backupPath, corpo, { contentType: 'application/json', upsert: false })
      if (upErr) {
        return {
          ok: false,
          erro: `${traduzirErroStorage(upErr, 'gravar')} Nada foi apagado.`,
        }
      }
    } catch (erro) {
      registrarFalha({ escopo: 'conflitos.backup-cadastros', erro })
      return { ok: false, erro: 'Falha ao gerar o backup dos cadastros. Nada foi apagado.' }
    }
  }

  // ---- a RPC (a trava de verdade) ----
  // `p_backup_path = null` é "sem arquivo" (abaixo do cap não há backup em arquivo — o
  // backup vai em jsonb no próprio evento) — a porta aceita null aqui pelo mapa da RPC
  // (src/lib/supabase/rpc.ts).
  const { data, error } = await chamarRpc(supabase, 'apagar_ativos_conflito_filiais', {
    p_empresa: empresaDaMesa,
    p_ativos: ativoIds,
    p_confirmacao: parsed.data.confirmacao,
    p_justificativa: parsed.data.justificativa,
    p_backup_path: backupPath,
  })
  if (error) {
    registrarFalha({
      escopo: 'conflitos.apagar-rpc',
      erro: error,
      ctx: { ativos: ativoIds.length },
      operador: aut.uid,
    })
    // A RPC recusou: nada foi apagado, então o backup que subiu antes dela não cobre
    // exclusão nenhuma e não pode ficar no bucket. Ver `descartarBackupNaoUsado`.
    if (backupPath) await descartarBackupNaoUsado(createAdminClient(), backupPath)
    return { ok: false, erro: traduzErroBanco(error.message, error.code) }
  }

  // A escrita já aconteceu (a RPC não devolveu erro): forma errada aqui degrada para "sem
  // números" (mesmo `?? default` que cada leitura de `ret` já faz abaixo) — nunca dizer que a
  // exclusão não aconteceu depois que ela aconteceu.
  const lidoRet = valorOuFalha(data, LEITURA_APAGAR_CONFLITO.forma, LEITURA_APAGAR_CONFLITO.rotulo)
  const ret: Partial<z.output<typeof LEITURA_APAGAR_CONFLITO.forma>> = lidoRet.ok ? lidoRet.valor : {}

  // ---- limpeza dos .docx, DEPOIS do commit ----
  // F54 — a raiz das cópias é `conflito/<digest>`, IGUAL acima e abaixo do teto de 25. F67B: com a empresa da mesa
  // no 2º segmento (`conflito/empresa-<uuid>/<digest>`).
  // Abaixo dele não existe backup em arquivo (o backup é jsonb inline no evento), e o
  // digest da seleção é a única âncora presente nos dois casos. Ele é o mesmo valor que a
  // RPC confere no prefixo (0100) e que `digest_selecao_conflito()` recalcula em SQL — por
  // isso a 12ª checagem reconhece estas cópias sem registro novo.
  const aviso = await limparArquivosDeTermo(
    ret.arquivos_termos ?? [],
    prefixoDasCopias(raizDoConflito(empresaDaMesa, digestDaSelecao(ativoIds))),
  )

  revalidar()

  return {
    ok: true,
    aviso: aviso ?? undefined,
    dados: {
      ativos: ret.ativos ?? ativoIds.length,
      movimentacoes: ret.movimentacoes ?? 0,
      termos: ret.termos ?? 0,
    },
  }
}
