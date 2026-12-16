import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { corpoVigente, definicoesDeFuncao } from './corpo-vigente.mjs'
import { MUTACOES, QUARENTENA } from './mutacoes.mjs'

// A TRAVA DO CATÁLOGO — F47. RODA SEM BANCO, e é essa a razão de ela existir.
//
// A mesa do Johnny não tem Postgres (docs/RELATORIO-F46.md §2.1), então tudo que só o
// injetor descobriria custa um ciclo de push. O erro mais caro é o mais bobo: um rótulo
// digitado errado em `derruba`. Ele não quebra nada — ele faz a mutação parecer NÃO
// DETECTADA, que é o diagnóstico mais valioso da fase, gasto num erro de digitação. Esta
// suíte o pega em meio segundo.
//
// O que ela NÃO faz: provar que a mutação é detectada. Isso só o banco responde, e é o
// trabalho do `npm run db:test:mutations`.

const RAIZ = process.cwd()

/**
 * O corpo VIGENTE de cada função que uma mutação reescreve, resolvido UMA VEZ, no
 * import deste arquivo.
 *
 * POR QUE NÃO DENTRO DO `it`. `corpoVigente` varre as 137 migrations de trás
 * para frente a cada chamada — são 38 mutações que reescrevem função, e uma delas
 * (`catalogo-security-definer-nova-nao-classificada`) cria função que NÃO existe,
 * o que força a varredura COMPLETA. Medido: ~650 ms num processo sozinho e sem
 * disputa. Sob a suíte inteira — 178 arquivos disputando CPU e disco no Windows —
 * isso passou dos 5 s de teto por teste do Vitest, e o caso abaixo ficou vermelho
 * por TEMPO, não por asserção. Entrou na conta quando as quatro mutações da F55
 * acrescentaram mais um arquivo a cada varredura.
 *
 * ⚠ O QUE MUDA É O CUSTO, NÃO A ASSERÇÃO. E ele vai para o IMPORT de propósito:
 * o próprio `mutacoes.mjs` já chama `corpoVigente` uma vez por mutação ao ser
 * importado (é o que `mutarFuncao` faz), então esse é um custo que este arquivo
 * comprovadamente aguenta. A memoização fica AQUI, e não em `corpo-vigente.mjs`,
 * para não mudar o comportamento do injetor por causa de um teste.
 */
const VIGENTE_POR_MUTACAO: Map<string, string | null> = new Map(
  MUTACOES.map((m) => {
    const defs = definicoesDeFuncao(m.sql)
    if (defs.length !== 1) return [m.id, null] as const
    const d = defs[0]
    try {
      return [m.id, corpoVigente(`${d.esquema}.${d.nome}(${d.tipos.join(', ')})`, RAIZ).sql] as const
    } catch {
      // A mutação CRIA uma função que não existe nas migrations. `undefined`
      // distingue esse caso de `null` (não é definição única de função).
      return [m.id, undefined as unknown as string] as const
    }
  }),
)
const PASTA_ROTEIROS = join(RAIZ, 'supabase', 'tests')

/** Os seis roteiros que a ficha da F47 nomeia como alvo do lote. */
const ROTEIROS_DA_FICHA = [
  'papeis_rls.sql',
  'seguranca_catalogo.sql',
  'cargo_dev.sql',
  'dev_destrutivo.sql',
  'import_substituir.sql',
  'conflito_filiais.sql',
  // F62 (22/09/2026): o isolamento A↔B passou a existir e a ter mutação que o derruba — a
  // primeira vez que `isolamento_tenant.sql` é alvo do injetor (fato 17 da ordem F62).
  'isolamento_tenant.sql',
]

function fonteDoRoteiro(nome: string): string {
  return readFileSync(join(PASTA_ROTEIROS, nome), 'utf8')
}

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * O rótulo existe LITERALMENTE no fonte, como `✗ <rótulo>` seguido de delimitador.
 *
 * ⚠ O lookahead não é decoração: sem ele, `2c` casaria dentro de `✗ 2c-bis` e um rótulo
 * inexistente passaria por existir. A mesma armadilha de prefixo que o injetor evita em
 * tempo de execução comparando o TOKEN inteiro.
 *
 * `\s+` e não um espaço só: `conflito_filiais.sql` usa DOIS espaços depois do ✗ em todas
 * as 74 linhas dele, e os outros roteiros usam um.
 */
function rotuloExisteNoFonte(fonte: string, rotulo: string): boolean {
  if (new RegExp(`✗\\s+${escaparRegex(rotulo)}(?=[\\s:'])`).test(fonte)) return true
  // A SEGUNDA FORMA — F48. Os catálogos novos (`catalogo_policies.sql`,
  // `catalogo_secdef.sql`, `isolamento_tenant.sql`) emitem o ✗ pela FERRAMENTA:
  // `pg_temp.assert_zero_de(rotulo, ruins, universo)` monta `raise warning '✗ %: …'`
  // em tempo de execução, então o `✗ <rótulo>` literal não existe no fonte deles.
  //
  // ⚠ Recusar essa forma empurraria os roteiros novos de volta para o `if v_n = 0 then ✓`,
  // que é a tautologia que a F45 criou a ferramenta para matar — a trava de mesa não
  // pode ter opinião sobre COMO se conta, só sobre o rótulo existir de verdade.
  //
  // O rótulo é o começo do PRIMEIRO argumento da chamada, e a régua é a mesma: token
  // inteiro, nunca prefixo (o lookahead exige espaço ou aspas logo depois, então `1a`
  // não casa dentro de `1a-bis`).
  return new RegExp(
    `assert_zero_de\\(\\s*'${escaparRegex(rotulo)}(?=[\\s'])`,
  ).test(fonte)
}

describe('1. o lote tem a forma e o tamanho que a ficha pede', () => {
  it('tem entre 20 e 151 mutações ATIVAS', () => {
    // ⚠ E DE 258 PARA 270 NA F73 (11/12/2026), no número EXATO: doze mutações (F73_REDE em mutacoes.mjs), uma por recusa que separa
    // a ferramenta de empresa inteira de apagar o sistema por engano — a guarda da plataforma em nascer, pedir snapshot, expurgar e
    // remover; a origem e o membro de outra empresa na remoção; o pedido de uso único; a linha alheia e o snapshot do estado atual na
    // restauração; o EXECUTE da restauração e a policy do bucket; e o resumo por empresa (b1b/b1d de integridade_alarme.sql).
    // 258 + 12 = 270, sem folga. A quarentena segue em 2 (uma reapontada para o backlog): 2 de 272.
    // ⚠ E DE 257 PARA 258 NA F72B (10/12/2026, a revisão adversarial, inj-1): `f72b-e-admin-volta-funcao` recria a `e_admin()` como
    // definer sem pô-la em policy — a 1c (o nome) e a 1d (o número, 89 → 90) de catalogo_secdef.sql caem; a f72b-e-admin-volta só
    // provava o catálogo de policies, e o PLAN-F72B decisão 10 prometia também o de funções. 257 + 1 = 258, sem folga. Quarentena: 2 de 260.
    // ⚠ E DE 253 PARA 257 NA F72B (10/12/2026), no número EXATO: quatro mutações (PLAN-F72B decisão 10), uma por jeito de as 24 policies que
    // tinham o piso de cargo voltarem a errar depois da 0254–0258: o piso recriado e devolvido a uma policy de administrador (`f72b-e-admin-volta`,
    // a 6a e a 6a-quinquies de catalogo_policies.sql), o conjunto de ESCRITA numa policy de administrador (`f72b-admin-com-escrita`, o M2 da matriz
    // de comportamento cargo_por_conjunto.sql), o conjunto do MEMBRO na leitura da auditoria (`f72b-admin-com-membro`, M2 e M3 da mesma matriz)
    // e o "reabrir pendência" sem o par da filial (`f72b-reabre-sem-par`, a 6a-quinquies). As 38 mutações que citavam `e_admin()`, `pode_escrever()`
    // ou `papel_atual()` foram lidas uma a uma: 22 mudaram de TEXTO para continuar aplicando (as 15 P para o texto das policies de hoje, as 7 F
    // para a família por empresa — `papel_na_empresa`/`e_admin_na`, ou a função recriada quando o defeito é justamente "o piso voltou"), as 3 de
    // prova por substring (`like '%e_admin%'`, que casa dentro de `empresas_de_admin`) passaram a fronteira de palavra, e as 16 que só citavam
    // o nome (em comentário de corpo ou na descrição) ficam — uma delas, `catalogo-storage-decide-so-por-bucket`, com a prova corrigida (a de antes dava 't' com ou sem a mutação). Nenhuma apagada, nenhum `derruba` afrouxado (cada uma medida na mesa PGlite contra
    // a cadeia até a 0258: docs/f72b-evidencias/D-injetor/injetor-mesa.txt). 253 + 4 = 257, sem folga. Quarentena: 2 de 259.
    // ⚠ E DE 245 PARA 249 NA F72 (10/12/2026), no número EXATO: quatro mutações (PLAN-F72 decisão 9), uma por jeito de a leitura das 19
    // voltar a errar depois que o piso saiu dela (0249–0253): o piso de volta em conjunção com o recorte (6a, 6a-quater), o recorte
    // trocado por `true` em kits_modelos (5, 6a-quater, 16a) e a gêmea de comportamento em ativos (10a, 10c, 10e), e a classe da
    // leitura numa policy de escrita (16a). As 15 mutações que citavam papel_atual dentro de policy foram lidas uma a uma e nenhuma
    // deixou de aplicar: seis tiveram a sql reescrita para o recorte (ou `true`), oito o porque, duas o derruba (catalogo-policy-volta-a-ser-sempre-verdadeira e f69b-piso-sem-ramo
    // da-plataforma: P2d, P3c, P3d, P3e) — ver docs/f72-evidencias/D-injetor/. 245 + 4 = 249, sem folga. Quarentena: 2 de 251.
    // ⚠ E DE 150 PARA 151 NA REVISÃO ADVERSARIAL DA MESMA F66 (24/09/2026): o revisor achou que o 16c contava os pares sem
    // conferir o segundo membro; o conserto passou a conferi-lo, e a mutação `f66-par-com-segundo-membro-literal` (a forma
    // nova mantida, só o segundo membro trocado por um literal) é a que só o 16c vê.
    //
    // ⚠ O TETO SUBIU DE 143 PARA 150 NA F66 (24/09/2026), no número EXATO. A régua da F63–F65: mutação só onde
    // ela derruba uma trava DESTA fase por estado de banco. O termo sai da leitura (`10a` de
    // `isolamento_tenant.sql`, a bateria); o termo entra em OR com o piso e a policy de cargo usa a função do
    // membro (`16a` de `catalogo_policies.sql` — fora da conjunção, função errada); a escrita por unidade volta
    // a pode_escrever_filial (`16c`/`16d`/`11a`); uma policy volta a `to public` (`16f`); a escrita confere o
    // cargo e esquece a empresa (`10g`/`10g-bis`); a rel_* volta a juntar motivos só pelo código (`10i`).
    // 143 + 7 = 150. O lote estava NO teto (143/143). Três mutações antigas mudaram de TEXTO, não de trava: a
    // da catraca (`11b`) prova agora com a exceção permanente de `lancamentos_item` (a de `ativos` saiu da lista
    // na 0176), e as duas `*-sem-coluna` devolvem as policies da tabela ao texto sem a coluna antes do drop.
    //
    // ⚠ O TETO SUBIU DE 138 PARA 143 NA F65 (23/09/2026), no número EXATO. A decisão 8, a régua da
    // F63/F64: mutação só onde ela derruba uma trava DESTA fase que nenhum teste de mesa derruba — as
    // cinco são estado de banco. Uma FK composta volta a simples (`F1`/`F4` de
    // `forma_multiempresa.sql`, a sabotagem A); o índice do snapshot perde a empresa (`U1` de
    // `unicidade_por_empresa.sql`, a B); a guarda da empresa ganha a janela destrutiva que o Johnny
    // recusou (`I2`/`I4` de `imutabilidade_tenant.sql`, a C); a diagonal volta a global (`H1`/`H3`, a H)
    // e o termo esquece a empresa (`I1`, a I), as duas em `integridade_tenant.sql`. 138 + 5 = 143. O
    // lote estava NO teto (138/138). As duas `*-sem-coluna` da F63/F64 passaram a derrubar o gatilho
    // da guarda antes da coluna (a dependência que a 0173 criou) — mesmas travas, mesmo número.
    //
    // ⚠ O TETO SUBIU DE 131 PARA 138 NA F64 (23/09/2026), no número EXATO. A decisão 8 do
    // PLAN-F64, a régua da F63: mutação só onde ela derruba uma trava DESTA fase que nenhum teste
    // de mesa derruba — as sete são estado de banco. Quatro quebram a FORMA de `empresa_id` no lote
    // 2 (default literal em `motivos`, `drop not null` em `eventos_admin`, FK `not valid` em
    // `senhas_acesso`, a coluna ausente em `import_termos_estado`), e o `15e` de
    // `catalogo_policies.sql` tem de acusá-las pelo nome (a sabotagem A; a sem coluna derruba também
    // o `15f`, a pendência que passou a reprovar); três quebram o kit em `kit_motivo_da_empresa.sql`
    // (o gatilho some — C1/C2; o gatilho esquece a empresa — C2; a 13ª checagem esquece a empresa —
    // C6a). 131 + 7 = 138. O lote estava NO teto (131/131), sem folga — o número exato é a régua.
    // Quarentena: 2 de 140, longe de um terço.
    //
    // ⚠ O TETO SUBIU DE 125 PARA 131 NA F63 (23/09/2026), no número EXATO. A decisão 8 do
    // PLAN-F63: mutação só onde ela derruba uma trava DESTA fase que nenhum teste de mesa derruba
    // — as seis são estado de banco. Quatro quebram a FORMA de `empresa_id` no lote 1 (default
    // literal, `drop not null`, FK `not valid`, a coluna ausente), cada uma numa tabela diferente,
    // e o `15b` de `catalogo_policies.sql` tem de acusá-las pelo nome (a sabotagem C); duas abrem
    // `backups_migration` (a policy que o `4` acusa pela simetria de `k_sem_select`; o grant que
    // o `6a` de `empresa_no_acervo.sql` acusa). 125 + 6 = 131. O lote estava NO teto (125/125),
    // sem folga — o número exato é a régua. Quarentena: 2 de 133, longe de um terço.
    //
    // ⚠ E DE 124 PARA 125 NA REVISÃO ADVERSARIAL DA MESMA F62 (22/09/2026): a revisão achou a
    // corrida do apply — a RPC antiga em voo, bloqueada pela trava da recópia, retomava depois
    // do commit e gravava em silêncio a coluna congelada. A guarda de profiles passou a recusá-la
    // (55000), e a mutação `f62-guarda-de-profiles-aceita-a-escrita-antiga` a tira (cenário 8d).
    //
    // ⚠ O TETO SUBIU DE 105 PARA 124 NA F62 (22/09/2026), no número EXATO — é o que a ordem da
    // fase pede. A F62 criou ou reescreveu as funções de autorização do cargo (a ponte de
    // papel_atual, as quatro de conjunto, e_plataforma, a guarda do dev em membros, as RPCs de
    // conta) e a régua da F51/F59 vale igual: UMA mutação por função de autorização criada ou
    // reescrita, cada uma derrubada por cenário nomeado. Dezenove (`F62_CARGO`): as quatro de
    // conjunto, e_plataforma, a ponte em três eixos (arquivamento, desativação, empresa),
    // pode_escrever_filial, existe_outro_admin_ativo, exigir_gestao_de, a guarda do dev em
    // membros, o handle_new_user, as três escritoras voltando à coluna congelada,
    // profiles_guarda_dev esquecendo a membership, o `force` em membros e a FK composta do
    // vínculo. 105 + 19 = 124. Quarentena: 2 de 126, longe de um terço.
    //
    // ⚠ O TETO SUBIU DE 95 PARA 105 NA REAUDITORIA, PASSO 4 (21/09/2026, item AG). A `0150`
    // decompôs `aplicar_movimentacao` em SEIS auxiliares, e a leitura de cobertura da fase
    // achou quatro blocos do gatilho que roteiro nenhum exercitava (estorno sem `estorno_de`,
    // `estorno_de` de outro ativo, a guarda de identidade no estorno e em compra/troca). As duas
    // mutações que miravam o corpo antigo foram REAPONTADAS e não somam; entram DEZ novas
    // (`REAUDITORIA_PASSO4`): pelo menos uma por auxiliar — a régua da F51 — e uma por buraco
    // fechado, mais a de ACL das seis. 92 + 10 = 102.
    //
    // 105 e não 102, pela mesma régua escrita abaixo: teto colado no número de hoje reabre a
    // decisão no primeiro achado da revisão adversarial desta mesma fase, e é assim que um teto
    // vira ritual. A régua de DESENHO continua sendo a quarentena abaixo de um terço e o injetor
    // rodando INCONDICIONALMENTE no `banco-sem-docker`.
    //
    // ⚠ O TETO SUBIU DE 85 PARA 95 NA F60 (16/09/2026). A trava do recorte obrigatório das
    // `rel_*` pôs SETE asserções novas em `catalogo_secdef.sql` (bloco 7, rótulos 7a–7g) e a
    // fase escreveu DOIS cenários de comportamento que o catálogo não enxerga (o transferido
    // depois da data, `11a` de `asof_desempate.sql`; a filial desativada, `2a` de
    // `f60_recorte.sql`). Tudo nasceu VERDE contra a cadeia com a `0143`/`0145` — e a régua da
    // F59 vale igual: uma quebra por rótulo. OITO mutações novas (`F60_RECORTE`): uma por
    // rótulo do bloco 7, com 7a/7b numa só (a `rel_*` nova sem recorte cai pelos dois lados), e
    // uma por cenário. As duas da F53 que miravam `rel_estoque_asof` foram REANCORADAS na
    // assinatura nova e não somam — já estavam no lote. 82 + 8 = 90.
    //
    // 95 e não 91, e o motivo é escrito para não virar hábito. A conta do PLAN-F60 (§7.4) era
    // SETE novas, 89, teto 90 — e ela já furou UMA vez dentro da própria fase: a revisão
    // adversarial da trava achou a exceção por NOME (a `7g`) e trouxe a oitava mutação. A
    // revisão adversarial do lote 2 ainda roda, e o que ela achar no bloco 7 ou nos cenários
    // novos ganha quebra própria pela mesma régua. Teto colado no número de hoje reabriria esta
    // decisão no mesmo PR, que é como um teto vira ritual; cinco de folga cobre essa rodada sem
    // virar teto frouxo — a régua de DESENHO continua sendo a quarentena abaixo de um terço, e o
    // injetor rodando INCONDICIONALMENTE no `banco-sem-docker`.
    //
    // ⚠ O TETO SUBIU DE 75 PARA 85 NA F59 (16/09/2026). A doutrina do predicado pôs dez
    // asserções novas em `catalogo_policies.sql` (bloco 4, rótulos 10a–14), todas nascidas
    // VERDES — o censo mediu zero policy fora da régua. Asserção que nasce verde e nunca
    // ficou vermelha é documento, e a ordem da fase exige uma quebra por regra coberta:
    // OITO mutações novas (`F59_DOUTRINA`), uma por rótulo, com 10a/10b numa só (a policy
    // renomeada sai do universo pelos dois lados) e a 10d provada por dentro do próprio
    // roteiro (as árvores sintéticas). 74 + 8 = 82. 85 e não 82: a F60 acrescenta a trava
    // de parâmetro de recorte das `rel_*` e vai precisar de folga — a mesma conta da F52.
    //
    // ⚠ O TETO SUBIU DE 70 PARA 75 NA F56 · FRENTE F (11/09/2026). A `0140`
    // recria as três funções da cadeia do import para tratar os cinco caminhos
    // de FK do fato 27 (a bomba do "Substituir tudo"), e ganhou CINCO mutações
    // próprias:
    //   · a condição de revalidação (`import-revalidacao-nao-compara-o-vivo`)
    //     REAPONTADA — de duas linhas (0131) para oito (0140), uma por chave; o
    //     rótulo `5a` entrou ao lado do `0b` que já existia, porque desligar a
    //     condição inteira prova as oito de uma vez;
    //   · uma mutação NOVA e isolada (`import-revalidacao-ignora-pendencia-
    //     nova-do-acervo`) que remove SÓ a comparação de `pendencias_item`,
    //     deixando as outras sete intactas — sem ela, esquecer de comparar UMA
    //     chave nova ficaria escondido atrás das outras sete continuando certas;
    //   · quatro mutações "sem-X" em `import_apagar_acervo_filial`, uma por
    //     passo novo (desvincular o elo da pendência, desvincular o elo da
    //     movimentação, apagar as pendências, anular o ponteiro de substituto) —
    //     cada uma reabre um dos cinco caminhos de FK e o cenário 5 do roteiro
    //     (`import_substituir.sql`) acusa o mesmo `23503` não tratado.
    // 69 + 1 nova (a de pendências isolada) + 4 novas (fk-nao-tratada) = 74,
    // teto 75 (uma de folga — a mesma régua de toda fase anterior). A mutação
    // "reapontada" não soma: ela já existia no lote de 69.
    //
    // ⚠ O TETO SUBIU DE 68 PARA 70 NA F56 (11/09/2026). A fase escreveu o roteiro
    // `vocabulario_import.sql` (o vocabulário do import virando dado, migration
    // 0139) e ele nasceu com DUAS quebras próprias — as duas mecânicas que fecham a
    // ambiguidade da Decisão 2 do PLAN-F56.md:
    //   · o gatilho que barra apelido igual ao NOME de outra filial desaparece
    //     (a diagonal nome×apelido volta a aceitar calada);
    //   · o índice único de nome de filial desaparece (duas filiais passam a poder
    //     ter o mesmo nome normalizado, sem erro nenhum).
    // 67 + 2 = 69, teto 70 (uma de folga — a mesma régua de toda fase anterior:
    // teto colado no número de hoje força outra decisão na semana seguinte).
    //
    // ⚠ O TETO SUBIU DE 64 PARA 68 NA F55 (10/09/2026). A fase escreveu o roteiro
    // `integridade_alarme.sql`, que é o primeiro a exercitar as DOZE checagens de
    // integridade uma a uma, e ele nasceu com QUATRO quebras próprias — uma por
    // promessa que o alarme faz e que nada vigiava:
    //   · o núcleo para de contar uma checagem (ela responde ZERO, e o alarme fica
    //     verde sobre uma corrupção que existe — a falha mais silenciosa possível);
    //   · o resumo de integridade vira alcançável por `anon` (as contagens da
    //     empresa inteira pela chave pública, sem sessão);
    //   · o resumo passa a devolver a coluna `amostra` (patrimônio e nome de pessoa
    //     indo para dentro de um secret do GitHub e do corpo de uma issue);
    //   · o rótulo de ambiente vira alcançável por `authenticated`.
    // Nenhuma das quatro quebra `lint`, `build` ou `tsc`: só o roteiro as vê, que
    // é exatamente o que o injetor existe para provar.
    // 63 + 4 = 67, teto 68 (uma de folga — a mesma régua da F52, F53 e F54, porque
    // teto colado no número de hoje força outra decisão na semana seguinte, e é
    // assim que um teto vira ritual).
    // ⚠ O TETO SUBIU DE 59 PARA 64 NA F54 (09/09/2026). A fase escreveu o roteiro
    // `restauracao.sql`, que é o primeiro a exercitar a RESTAURAÇÃO, e ele nasceu com
    // QUATRO quebras próprias — uma por obstáculo que o restaurador enfrenta e que
    // ninguém vigiava:
    //   · a identidade `always` de `movimentacoes.ordem` virando `by default`;
    //   · o índice único da `ordem` sumindo;
    //   · `guarda_acervo` deixando passar `forcado = true` fora da janela;
    //   · `aplicar_movimentacao` parando de abrir pendência de item.
    // As duas primeiras não são hipóteses: descrevem o estado do banco ANTES da
    // `0133`, e a ata 1 da F53 as nomeia como "custo herdado pela F54". A quarta é a
    // que vigia a PREMISSA da Decisão 7 — é porque o trigger insere pendência que
    // restaurar com ele ligado duplica a linha do backup; se isso mudar, o desenho do
    // restaurador precisa ser reavaliado, e quem tem de descobrir é o injetor.
    // 58 + 4 novas + 1 PROMOVIDA da quarentena = 63, teto 64 (uma de folga — a mesma
    // régua da F52 e da F53, porque teto colado no número de hoje força outra decisão na
    // semana seguinte, que é como um teto vira ritual). A promovida é
    // , que a F52 reapontou para a F54
    // com o cenário escrito — e que esta fase adotou em vez de reapontar de novo.
    //
    // A régua de DESENHO continua sendo a de baixo (quarentena abaixo de um terço) e o
    // injetor rodando INCONDICIONALMENTE no `banco-sem-docker`.
    //
    // ⚠ O TETO SUBIU DE 56 PARA 59 NA F53 (09/09/2026). A fase acrescentou a coluna
    // `movimentacoes.ordem` e trocou o desempate em três objetos (0134); TRÊS das
    // travas novas ganharam mutação — uma por objeto tocado (`rel_estoque_asof`
    // duas vezes, com réguas DIFERENTES: volta ao `id` e vira `ordem` pura; e a
    // trava do estorno em `aplicar_movimentacao`). 55 + 3 = 58, teto 59 (uma de
    // folga, a mesma régua da F52). A QUARTA trava — `v_conflitos_filiais` perdendo
    // `, m2.ordem desc` — não entrou no lote: nenhum roteiro lê `ultima_mov_tipo`
    // sob empate hoje, então foi para a quarentena (`f53-view-de-conflitos-perde-
    // o-desempate`, fase F53B) em vez de inflar o lote com uma mutação que sairia
    // "não detectada" por conjunto vazio — o mesmo diagnóstico errado que a F47/F48
    // já haviam identificado e que esta fase não repete.
    //
    // ⚠ O TETO SUBIU DE 48 PARA 56 NA F52 (08/09/2026), e o motivo é este.
    //
    // A F52 acrescentou SETE guardas de escopo no-op e OITO mutações — uma por guarda,
    // mais uma segunda para `mesmo_escopo_de_gestao`. A segunda existe por uma razão que
    // vale escrever, porque ela é a lição da fase inteira: uma guarda que devolve `true`
    // é INDETECTÁVEL POR EFEITO. Remover a chamada não muda resultado nenhum. Então cada
    // guarda no-op precisa de DOIS eixos de mutação:
    //   · PRESENÇA — remover a chamada derruba a asserção que lê `pg_get_functiondef`;
    //   · EFEITO   — fazer a guarda devolver `false` derruba os cenários POSITIVOS, e é
    //     a única prova de que a condição está mesmo NO CAMINHO das cinco RPCs.
    // Sem o segundo eixo, a fase teria entregue uma condição que talvez nem executasse.
    // 47 + 8 = 55, e o teto vai a 56 (uma de folga, não oito: teto largo demais deixa de
    // ser decisão).
    //
    // ⚠ O TETO SUBIU DE 44 PARA 48 NA F51 (08/09/2026). A fase decompôs
    // `importar_ativos_substituir` (393 linhas) em oito auxiliares e escreveu UMA
    // MUTAÇÃO POR AUXILIAR — sem isso, sete das oito nasceriam sem ninguém provar
    // que os roteiros sabem ficar vermelhos quando elas quebram, que é a única
    // coisa que o injetor mede. Duas das oito são as do import REAPONTADAS (não
    // somam), então o lote foi de 39 para 45.
    //
    // 48 e não 45: a F52 acrescenta guardas de escopo e vai precisar de folga, e
    // um teto colado no número de hoje só força outra decisão daqui a uma semana —
    // que é como um teto vira ritual. A régua de desenho continua sendo a de baixo
    // (quarentena abaixo de um terço) e o injetor rodar INCONDICIONALMENTE no CI.
    // ⚠ O TETO SUBIU DE 30 PARA 44 NA F48 (07/09/2026), e o motivo é escrito para não
    // virar hábito. A F47 fechou com 28 ativas e 5 em quarentena. A F48 (a) fortaleceu os
    // quatro cenários que a quarentena nomeava e promoveu TRÊS entradas de volta ao lote,
    // e (b) escreveu OITO mutações novas — as sabotagens obrigatórias dos catálogos
    // novos, que a ordem exige provar e que, escritas aqui, deixam de ser um log de uma
    // tarde e passam a rodar a cada push. 28 + 3 + 8 = 39. O teto de 30 era a folga da
    // F47, não uma régua de desenho.
    //
    // A régua de desenho é a de baixo (a quarentena abaixo de um terço) e a do injetor
    // rodar INCONDICIONALMENTE no CI. O teto existe só para que um lote que cresça sem
    // ninguém perceber passe por uma decisão. Se a F51/F52 precisarem de mais, sobem o
    // número E escrevem por quê, como esta linha faz.
    // ⚠ O TETO SUBIU DE 151 PARA 156 NA v1.71.2 (19/10/2026). A entrega cria a regra do USO EFETIVO do colaborador
    // (`colaboradores_uso_efetivo()`, 0180) e escreveu UMA MUTAÇÃO POR PEDAÇO DA REGRA — a movimentação estornada, o
    // item estornado, o histórico em texto, o par de empresa da chave e o detentor —, cada uma derrubando o seu cenário
    // de `colaborador_uso_efetivo.sql`. Sem elas, o roteiro podia ficar verde com a regra afrouxada em qualquer um dos
    // cinco pontos. 151 + 5 = 156, sem folga: a próxima entrega que precisar de mais sobe o número e escreve por quê.
    expect(MUTACOES.length).toBeGreaterThanOrEqual(20)
    // ⚠ O TETO SUBIU DE 156 PARA 163 NA F66B (12/11/2026). A fase põe o teto de comprimento no BANCO (65 CHECK, 0181–0184)
    // e escreveu UMA MUTAÇÃO POR CLASSE DE TRAVA que só o banco revela: o CHECK some (C1), vira not valid (C3/C9), troca
    // char_length por octet_length (C2), o teto sobe sem a fonte (C4), uma coluna nova nasce sem teto (C1), a RPC do
    // import chamada por fora grava sem o CHECK (I1/I2) e a chave derivada fica com o teto da origem (K2). 156 + 7 = 163,
    // sem folga: a próxima entrega que precisar de mais sobe o número e escreve por quê.
    // ⚠ O TETO SUBIU DE 163 PARA 170 NA F67 (13/11/2026; PLAN-F67, decisão 16). A fase põe o cargo POR EMPRESA no corpo
    // das funções e escreveu UMA MUTAÇÃO POR CLASSE DE TRAVA que nenhum teste de mesa derruba: a ordem empresa-antes-de-
    // cargo invertida em pode_escrever_unidade (P4), o piso num corpo (Qa/P5), a recusa de registro de outra empresa
    // removida de apagar_ativo (10l), a partição da view da mesa removida (C1), a sentinela do "tudo" sem empresa (D4), o
    // gatilho do termo desligado (T1) e a trava do último administrador contando todas as empresas (10m). 163 + 7 = 170,
    // sem folga: a próxima entrega que precisar de mais sobe o número e escreve por quê.
    // ⚠ O TETO SUBIU DE 170 PARA 182 NA F67B (16/11/2026; PLAN-F67B, decisão 17), no número EXATO. A fase decide o
    // Storage pela linha e pela empresa do caminho, e escreveu UMA MUTAÇÃO POR TRAVA DE ESTADO desta fase, cada uma medida
    // DETECTADA na mesa PGlite antes do push (docs/f67b-evidencias/E-mutacoes/): a leitura de backup pela legada de novo
    // (B2/B3), a cláusula legada sem a lista fechada (B2/B6/L3), backup novo na forma antiga (B9), a empresa do caminho
    // sem a forma (B6/E1), o termo lido sem membership (T3/T6), o .docx sem linha gravável (T8), o degenerado de qualquer
    // admin (D2), a ferramenta de órfão sem a guarda da plataforma (O1) e sem a idade mínima (O3/O4), a 12ª reconhecendo
    // cópia sem trilha (F3), a gravação sem a empresa do caminho (B6) e a replica identity FULL na publication (9e).
    // 170 + 12 = 182, sem folga.
    // ⚠ E DE 182 PARA 184 NA REVISÃO ADVERSARIAL DA MESMA F67B (16/11/2026): o revisor achou que a 9c e a 9d da
    // publication do Realtime não tinham mutação (a ordem lista "uma tabela da publication sem o recorte"); entraram
    // `f67b-realtime-select-sem-recorte` (9d) e `f67b-realtime-tabela-sem-select` (9c), medidas DETECTADAS na mesa.
    // ⚠ O TETO SUBIU DE 184 PARA 188 NA F67C (16/11/2026; PLAN-F67C, decisão 17), no número EXATO. O fim do default
    // escreveu uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba, cada uma medida DETECTADA
    // na mesa PGlite antes do push (docs/f67c-evidencias/E-mutacoes/): o default de volta em filiais (15c/15l), o default
    // numa tabela FUTURA (15l), uma das funções do acervo sem a coluna (15m) e a empresa de quem chama no lugar da do pai
    // (E11 de escrita_por_empresa.sql). As duas `*-default-literal` da F63/F64 mudaram de SENTIDO (o default de volta,
    // agora reprovado por 15b/15e e 15l) e não contam. 184 + 4 = 188, sem folga.
    // ⚠ O TETO SUBIU DE 188 PARA 197 NA F68 (19/11/2026; PLAN-F68, decisão 19), no número EXATO. A porta pública
    // escreveu uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba, cada uma medida DETECTADA
    // na mesa PGlite antes do push (docs/f68-evidencias/E-mutacoes/): a porta executável por authenticated e a porta
    // revogada de anon (4b — o par), a diagonal tirada de dados (V5), uma chave de pessoa na lista branca (V8a), o
    // vencimento e a revogação ignorados (V6b, V6a), o teto por empresa removido (V9b), uma recusa com outra cara (V3) e a
    // guarda de admin da empresa removida da gestão (V10a). 188 + 9 = 197, sem folga.
    // ⚠ O TETO SUBIU DE 197 PARA 205 NA F68B (30/11/2026; PLAN-F68B, decisão 17), no número EXATO. O relatório ao vivo
    // pela porta escreveu uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba, cada uma medida
    // DETECTADA na mesa PGlite antes do push (docs/f68b-evidencias/E-mutacoes/): o filtro de empresa tirado de uma
    // auxiliar (V14), uma coluna de pessoa numa auxiliar (V16), a conferência da filial tirada (V13), a validação do
    // período tirada (V17), a senha revogada aceita só nas leituras (V15), a ordem de uma leitura trocada (E4 de
    // f68b_equivalencia.sql), uma auxiliar executável por anon (4c) e a contração desfeita (5c). 197 + 8 = 205, sem folga.
    // ⚠ O TETO SUBIU DE 205 PARA 212 NA F69 (01/12/2026; PLAN-F69, decisão 16), no número EXATO. Saiu UMA: a
    // `f62-handle-new-user-sem-membership` (tirar do gatilho o insert da membership) — a contração da F69 (0223) fez desse
    // o estado CERTO: o vínculo nasce do convite. Entraram OITO, uma por classe de trava da fase que nenhum teste de mesa
    // derruba, cada uma medida DETECTADA na mesa PGlite antes do push (docs/f69-evidencias/E-mutacoes/): a contração
    // desfeita (I24), o vínculo pela união dos domínios (I9), o casamento por like (D3), a busca sem a guarda de empresa
    // (I6), a busca devolvendo o cargo de outra empresa (I4), o "tem vínculo ativo" ignorando a situação (I17), a leitura
    // de perfis sem o recorte (I23) e a lista de contas sem a empresa (I2). 205 − 1 + 8 = 212, sem folga.
    // ⚠ E DE 212 PARA 217 NA REVISÃO ADVERSARIAL DA F69 (01/12/2026), no número EXATO: cinco asserções nasceram da revisão
    // e cada uma ganhou a mutação que a acorda, medida DETECTADA na mesa PGlite (a do cargo dev sem a guarda do vínculo NÃO
    // acorda o I12 — a segunda linha, exigir_gestao_de, recusa —, e ficou de fora): a conta da plataforma vinculada por um
    // administrador comum (I13b), o "tinha" do vínculo ignorando a situação
    // (I11b), o "é também de outra empresa" forjado na busca (I4), a "membership do gatilho" sem a regra do nascimento
    // (E4) e a leitura de perfis só de colegas ativos (I25). 212 + 5 = 217, sem folga.
    // ⚠ O TETO SUBIU DE 217 PARA 224 NA F69B (04/12/2026; PLAN-F69B, decisão 15), no número EXATO. A plataforma saiu de
    // `membros` (0224–0230) e o catálogo foi refeito: SAÍRAM QUATRO, por EQUIVALÊNCIA medida na mesa PGlite (o ramo que
    // enfraqueciam ficou inalcançável: sem membership dev, a guarda comum de gestão não tem "alvo dev" a proteger —
    // `dev-guarda-de-gestao-aceita-nivel-admin` e `f62-guarda-de-gestao-le-o-cargo-congelado` —; a coalesce(p_escopo, legada) da trava
    // do último administrador não existe mais — `f52-admin-ativo-volta-a-igualdade-crua` —; e a guarda do vínculo contra a conta
    // da plataforma é redundante com a rede final de `membros` — `f69-vinculo-aceita-conta-da-plataforma`). A `f67-apagar-ativo-sem-recusa-de-empresa` FICA no lote: o ator do 10l
    // (o dev da A) virou admin e é barrado antes pelo cargo, então o 10l ganhou as oito chamadas da PLATAFORMA informando a A com a
    // linha ou a filial da B (as recusas por linha e por filial das cinco destrutivas). ENTRARAM ONZE, uma por classe de trava da fase, cada uma medida DETECTADA na mesa
    // (docs/f69b-evidencias/): a plataforma presa à membership (P1a), o recorte de leitura e o piso sem o ramo da plataforma
    // (P3a, P2d), os perfis sem os da plataforma e de todos para o membro comum (P4d, P4e), o último administrador contando a
    // plataforma (P5a), a rede final de membros aceitando a conta da plataforma (P8a/P8b), o cargo dev aceito pelo vínculo e pela guarda
    // de gestão (P6a/P6b, P6d), a conta da plataforma como alvo de RPC (P7b) e a observabilidade chamando a empresa legada de novo
    // (4c). Outras foram REAPONTADAS ao corpo novo sem mudar de defeito (14 trocaram mutarFuncaoSemReplace por mutarFuncao, 3 tiveram a âncora reescrita), e uma (`f62-guarda-de-profiles-
    // esquece-a-membership`) mudou de fonte (a plataforma no lugar da membership dev). 217 − 4 + 11 = 224, sem folga. Quarentena: 2 de 226.
    // ⚠ E DE 224 PARA 225 NA REVISÃO ADVERSARIAL DA F69B (04/12/2026), no número EXATO: o P11d (o último administrador com a
    // membership dev da plataforma ainda em membros, o estado de expansão) ganhou a mutação que o acorda,
    // `f69b-ultimo-admin-conta-o-dev` (a trava contando `papel in ('admin','dev')`) — equivalente depois da contração, por isso só
    // o P11d a derruba. 217 − 4 + 12 = 225, sem folga. Quarentena: 2 de 227.
    // ⚠ E DE 225 PARA 229 NA F70 (07/12/2026), no número EXATO: quatro mutações, uma por classe de trava de estado de banco que nenhum teste
    // de mesa derruba (decisão 16 do PLAN-F70): o forjado, a plataforma, a ordem da primeira empresa (contexto_da_sessao.sql, aposentado na contração da F70B: hoje contexto_com_marca.sql) e a ordem do índice
    // de lista (planos_listas_f70.sql). 225 + 4 = 229, sem folga. Quarentena: 2 de 231.
    // ⚠ E DE 229 PARA 234 NA F70B (08/12/2026), no número EXATO: cinco mutações (decisão 20 do PLAN-F70B), uma por trava de estado de
    // banco que nenhum teste de mesa derruba: o forjado no contexto com a marca (F70B-a de isolamento_tenant.sql), a marca da escolhida
    // em toda linha (C9a/C9b) e o termo sempre ligado (C10a) em contexto_com_marca.sql, a porta respondendo com a WAP ao slug que não é
    // empresa (M3 de porta_marca.sql) e as views de colaboradores sem a partição (K1 de colaboradores_por_empresa.sql). Cada uma medida
    // morta na mesa PGlite (docs/f70b-evidencias/E-injetor/). 229 + 5 = 234, sem folga. Quarentena: 2 de 236.
    // ⚠ E DE 234 PARA 243 NA F70C (09/12/2026), no número EXATO: nove mutações (decisão 18 do PLAN-F70C), uma por classe de trava SQL
    // da governança na tela: o "Tirar da empresa" apagando a linha (T1) e sem a trava do último administrador (T5), o reconvite
    // recusando o encerrado e reabrindo sem o cargo do convite (R3, as duas), em tirar_e_reconvite.sql; a leitura de domínios sem a
    // guarda (D2) e a escrita de domínio aceitando o administrador da empresa (D5), em dominios_por_tela.sql; a lista da plataforma
    // sem a guarda (S2), o conjunto do rótulo para quem não é membro (S4) e a 14ª sempre zero (K1), em suporte_do_sistema.sql. Cada
    // uma medida morta na mesa PGlite (docs/f70c-evidencias/E-injetor/). 234 + 9 = 243, sem folga. Quarentena: 2 de 245.
    // ⚠ E DE 243 PARA 245 NA F71 (09/12/2026), no número EXATO: duas mutações (PLAN-F71 decisão 1), uma por classe de trava SQL
    // das versões por empresa (0248): a leitura sem a guarda (V4–V7) e a origem recebendo a própria data — o filtro pela data
    // crua (V1, V8–V10), em versoes_por_empresa.sql. Cada uma medida morta na mesa PGlite (docs/f71-evidencias/E-injetor/).
    // 243 + 2 = 245, sem folga. Quarentena: 2 de 247.
    // ⚠ E DE 249 PARA 253 NA REVISÃO ADVERSARIAL DA F72 (10/12/2026), no número EXATO: quatro mutações, uma por barreira que, sem
    // o piso, ficou SOZINHA na leitura das 19 e que nenhuma mutação nomeava, cada uma medida DETECTADA na mesa PGlite
    // (docs/f72-evidencias/D-injetor/injetor-mesa-revisao.txt): o excluido_em fora do ramo de membership de empresas_do_membro()
    // em papeis_rls.sql (4n-c, 4n-d — o perfil arquivado com membership ativa) e na grade de cargo_por_empresa.sql (P7), o m.ativo
    // fora da mesma função medido nas 19 (4l, 4m, que nenhuma nomeava, e 4d, 4e, 4g, 4h, 4i), e a auditoria do admin lida pelo
    // recorte (16a — a classe da leitura passou a valer só nas 19). A prova da `rls-piso-de-leitura-aberto-em-ativos` foi
    // corrigida (`qual = 'true'`, espera 't'; a de antes dava 'f' com ou sem a mutação) e três `porque` foram reescritos no
    // presente; nenhuma apagada, nenhum `derruba` afrouxado. 249 + 4 = 253, sem folga. Quarentena: 2 de 255.
    expect(MUTACOES.length).toBeLessThanOrEqual(270)
    expect(MUTACOES.length).toBe(270)
  })

  it('os `id` são únicos', () => {
    const ids = MUTACOES.map((m) => m.id)
    expect(new Set(ids).size, `ids repetidos: ${ids.filter((i, k) => ids.indexOf(i) !== k)}`).toBe(
      ids.length,
    )
  })

  it('os `id` da quarentena não colidem com os do lote ativo', () => {
    const ativos = new Set(MUTACOES.map((m) => m.id))
    for (const q of QUARENTENA) expect(ativos.has(q.id), `${q.id} está nos dois`).toBe(false)
  })

  it.each(MUTACOES.map((m) => [m.id, m] as const))('`%s` tem todos os campos obrigatórios', (_id, m) => {
    expect(m.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(m.roteiro).toMatch(/^[a-z0-9_]+\.sql$/)
    expect(m.classe, 'sem classe de defeito').toBeTruthy()
    expect(Array.isArray(m.derruba)).toBe(true)
    expect(m.derruba.length, 'mutação sem rótulo esperado não prova nada').toBeGreaterThan(0)
    expect(m.porque.length, 'o `porque` é uma frase, não uma etiqueta').toBeGreaterThan(40)
    expect(typeof m.sql).toBe('string')
    expect(m.sql.trim().length).toBeGreaterThan(10)
  })

  it('as seis famílias de roteiro da ficha estão cobertas', () => {
    const cobertos = new Set(MUTACOES.map((m) => m.roteiro))
    for (const r of ROTEIROS_DA_FICHA) {
      expect(cobertos.has(r), `nenhuma mutação mira ${r}`).toBe(true)
    }
  })

  it('há ao menos UMA do tipo "confere o papel e esquece o escopo"', () => {
    // É a quebra cross-tenant clássica e o ensaio geral da F66 — a ficha a exige
    // nominalmente. Sem ela o lote inteiro pode estar certo e ainda assim não responder
    // à pergunta que motivou a fase.
    const dela = MUTACOES.filter((m) => m.classe === 'papel-sem-escopo')
    expect(dela.length).toBeGreaterThanOrEqual(1)
    for (const m of dela) {
      // F72B: o "papel" é o conjunto de escrita da empresa (`empresas_de_escrita()`, que sobrou à `pode_escrever()` da 0258) e o "escopo"
      // esquecido é a filial: nem o par de `unidades_de_escrita()` nem a `pode_escrever_filial` podem estar na mutação.
      expect(m.sql).toContain('empresas_de_escrita()')
      expect(m.sql).not.toContain('unidades_de_escrita')
      expect(m.sql).not.toContain('pode_escrever_filial')
    }
  })
})

describe('2. todo rótulo em `derruba` existe DE VERDADE no roteiro', () => {
  // A asserção mais importante deste arquivo. Um rótulo com erro de digitação viraria
  // "mutação nunca detectada" — o achado mais valioso da fase, gasto num engano.
  const pares = MUTACOES.flatMap((m) => m.derruba.map((r) => [m.id, m.roteiro, r] as const))

  it('há pares para conferir (guarda do próprio teste)', () => {
    expect(pares.length).toBeGreaterThan(25)
  })

  it.each(pares)('%s → %s tem o cenário `%s`', (id, roteiro, rotulo) => {
    expect(existsSync(join(PASTA_ROTEIROS, roteiro)), `${roteiro} não existe`).toBe(true)
    expect(
      rotuloExisteNoFonte(fonteDoRoteiro(roteiro), rotulo),
      `${id}: o roteiro ${roteiro} não emite "✗ ${rotulo}" em lugar nenhum — rótulo errado ou renomeado`,
    ).toBe(true)
  })

  it('o casador de rótulo NÃO aceita prefixo (guarda do próprio teste)', () => {
    // Se ele aceitasse, a asserção acima passaria para rótulo inventado que fosse
    // prefixo de um real — e o teste estaria mentindo.
    const fonte = "raise warning '✗ 2c-bis operador MOVIMENTOU …'"
    expect(rotuloExisteNoFonte(fonte, '2c-bis')).toBe(true)
    expect(rotuloExisteNoFonte(fonte, '2c')).toBe(false)
    // E aceita os DOIS espaços de conflito_filiais.sql.
    expect(rotuloExisteNoFonte("raise warning '✗ 1a  esperava 4 grupos'", '1a')).toBe(true)
  })

  it('o casador reconhece a forma `assert_zero_de`, e ali também não aceita prefixo (F48)', () => {
    const viaFerramenta = "  if pg_temp.assert_zero_de(\n       '9a nenhuma tabela NOVA na publication' ||"
    expect(rotuloExisteNoFonte(viaFerramenta, '9a')).toBe(true)
    expect(rotuloExisteNoFonte(viaFerramenta, '9')).toBe(false)
    // Rótulo que não existe em forma nenhuma continua reprovando.
    expect(rotuloExisteNoFonte(viaFerramenta, '9b')).toBe(false)
  })
})

describe('3. as provas de que a mutação PEGOU', () => {
  const comProva = MUTACOES.filter((m) => m.prova)

  it('a maioria das mutações tem sonda de prova', () => {
    // Sem sonda, uma mutação que aplica mas não muda nada se disfarça de "não
    // detectada" — o diagnóstico errado, acusando de fraca uma asserção que está certa.
    expect(comProva.length / MUTACOES.length).toBeGreaterThanOrEqual(0.9)
  })

  it.each(comProva.map((m) => [m.id, m] as const))('`%s`: a sonda tem forma válida', (_id, m) => {
    expect(typeof m.prova!.sql).toBe('string')
    expect(m.prova!.sql.trim().toLowerCase().startsWith('select')).toBe(true)
    // Uma linha, uma coluna, comparada como texto: `t`/`f` do booleano do Postgres.
    expect(['t', 'f']).toContain(m.prova!.espera)
  })
})

describe('4. as policies citadas existem nas migrations', () => {
  const MIGRACOES = readdirSync(join(RAIZ, 'supabase', 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(RAIZ, 'supabase', 'migrations', f), 'utf8'))
    .join('\n')

  const citadas = MUTACOES.flatMap((m) =>
    (m.policies ?? []).map((p) => [m.id, p.nome, p.tabela] as const),
  )

  it('há policies citadas (guarda do próprio teste)', () => {
    expect(citadas.length).toBeGreaterThanOrEqual(5)
  })

  it.each(citadas)('%s: a policy "%s" em %s existe', (id, nome, tabela) => {
    // Um nome de policy errado faria a mutação morrer em "não aplicou" — diagnóstico
    // certo, mas um ciclo de CI gasto por um erro de digitação que se pega aqui.
    const re = new RegExp(
      `(create|alter) policy "${escaparRegex(nome)}"\\s+on\\s+${escaparRegex(tabela)}\\b`,
      'i',
    )
    expect(re.test(MIGRACOES), `${id}: nenhuma migration declara "${nome}" em ${tabela}`).toBe(true)
  })
})

describe('5. dados 100% sintéticos (regra 2 do CLAUDE.md)', () => {
  const TUDO = JSON.stringify([...MUTACOES, ...QUARENTENA])

  it('nenhuma mutação cita patrimônio fora da faixa fictícia', () => {
    // Os roteiros usam `WAP0009xxx` e o smoke usa `WAP0001234`. Qualquer OUTRO
    // patrimônio num catálogo que só mexe em estrutura é dado real vazando.
    const patrimonios = [...TUDO.matchAll(/WAP\d{7}/g)].map((m) => m[0])
    expect(patrimonios, 'o catálogo não deveria citar patrimônio nenhum').toEqual([])
  })

  /** As formas que EXECUTAM perda de dado. */
  const DESTRUTIVO = /\b(delete\s+from|truncate|drop\s+(database|schema|table))\b/gi

  it('nenhuma mutação executa perda de dado como comando de topo', () => {
    // ⚠ A REGRA É SOBRE O QUE EXECUTA, e a distinção não é frescura: `importar_ativos_
    // substituir` TEM `delete from public.ativos` no corpo — o import de startup apaga a
    // filial antes de gravar, é o desenho dele. Reescrever a função com `create or
    // replace` não apaga nada; APLICAR um `delete` solto, sim. Uma regra que só grepasse
    // o texto reprovaria a mutação certa e ensinaria a afrouxá-la.
    for (const m of MUTACOES) {
      const ehDefinicaoDeFuncao = definicoesDeFuncao(m.sql).length === 1
      if (ehDefinicaoDeFuncao) continue
      expect(
        m.sql.match(DESTRUTIVO),
        `${m.id} não é definição de função e mesmo assim executa perda de dado`,
      ).toBeNull()
    }
  })

  it('as mutações que reescrevem função NÃO acrescentam perda de dado nenhuma', () => {
    // A outra metade: reescrever a função é seguro, mas reescrevê-la ACRESCENTANDO um
    // `delete` não seria. Comparamos contra o corpo vigente — a mutação só pode TIRAR
    // guarda, nunca plantar destruição.
    let conferidas = 0
    for (const m of MUTACOES) {
      const defs = definicoesDeFuncao(m.sql)
      if (defs.length !== 1) continue
      const vigente = VIGENTE_POR_MUTACAO.get(m.id)
      if (vigente === undefined) {
        // F48 — a mutação CRIA uma função que não existe nas migrations (é o caso de
        // `catalogo-security-definer-nova-nao-classificada`, que sabota justamente o
        // "função nova entra sem ninguém decidir"). Não há corpo anterior para comparar,
        // e a regra que este bloco protege — "a mutação não ACRESCENTA destruição a uma
        // função existente" — não se aplica. A régua que se aplica é a do bloco de cima,
        // e ela é cobrada aqui explicitamente para a exceção não virar buraco.
        expect(
          m.sql.match(DESTRUTIVO),
          `${m.id} cria uma função nova E executa perda de dado`,
        ).toBeNull()
        continue
      }
      if (vigente === null) continue
      const antes = (vigente.match(DESTRUTIVO) ?? []).length
      const depois = (m.sql.match(DESTRUTIVO) ?? []).length
      expect(depois, `${m.id} acrescentou comando destrutivo ao corpo da função`).toBeLessThanOrEqual(
        antes,
      )
      conferidas++
    }
    expect(conferidas, 'nenhuma mutação de função foi conferida — o teste está cego').toBeGreaterThan(
      5,
    )
  })
})

describe('6. a quarentena é declarada, não é escape hatch', () => {
  it('nada da quarentena é executado pelo injetor', () => {
    // A garantia é estrutural: `MUTACOES` e `QUARENTENA` são arrays distintos e o motor
    // só percorre o primeiro. Esta asserção trava a separação.
    const ativos = new Set(MUTACOES.map((m) => m.id))
    for (const q of QUARENTENA) expect(ativos.has(q.id)).toBe(false)
  })

  it.each(QUARENTENA.map((q) => [q.id, q] as const))(
    '`%s` nomeia a fase que a adota e por que é indetectável hoje',
    (_id, q) => {
      expect(q.fase, 'entrada de quarentena sem fase adotante vira lixo permanente').toMatch(
        /^(F\d+[A-Z]?|backlog)$/,
      )
      if (q.fase === 'backlog') {
        // F73 (11/12/2026): o backlog não é "fase nenhuma" — é o backlog PATCH NOMEADO do plano. A entrada só pode apontar
        // para lá se o §9 do PLANO-MULTIEMPRESA a cita pelo id, para que alguém, em algum momento, seja obrigado a olhar.
        const plano = readFileSync(join(process.cwd(), 'docs', 'PLANO-MULTIEMPRESA.md'), 'utf8')
        const s9 = plano.slice(plano.indexOf('# § 9 —'), plano.indexOf('# § 10 —'))
        const backlog = s9.slice(s9.indexOf('**Backlog PATCH'), s9.indexOf('**Recusados por conflito'))
        expect(backlog, `${q.id} aponta para o backlog, mas o backlog PATCH do §9 não a cita`).toContain(`\`${q.id}\``)
      }
      expect(q.indetectavel.length, 'sem o motivo escrito, a quarentena é só uma desculpa').toBeGreaterThan(
        60,
      )
      expect(q.roteiro).toMatch(/^[a-z0-9_]+\.sql$/)
    },
  )

  it('a quarentena não passa de um TERÇO do lote', () => {
    // A régua da ordem: se passar, isso é a manchete do relatório, não nota de rodapé.
    // O teste existe para que a régua não dependa de alguém lembrar dela.
    const total = MUTACOES.length + QUARENTENA.length
    expect(
      QUARENTENA.length / total,
      `${QUARENTENA.length} de ${total} em quarentena — leia a régua da F47`,
    ).toBeLessThan(1 / 3)
  })
})
