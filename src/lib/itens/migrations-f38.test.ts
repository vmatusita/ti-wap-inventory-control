import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// F63 (23/09/2026) — O LEITOR ÚNICO. Os dois leitores privados deste arquivo (`semComentarios`,
// que só tirava a linha que COMEÇA com `--`, e `semCorposDeFuncao`, que só tirava `$$ … $$` e
// APAGAVA o `do` executado junto) saíram: a guarda de topo e o classificador de migrations leem
// pelo MESMO léxico (`scripts/db/classificar-migration.mjs`, decisão 5 do PLAN-F63). Medido antes
// da troca, sobre as 157 migrations: as leituras de `create function`, de `drop function` e de
// enum devolvem EXATAMENTE o que devolviam; a guarda de topo passa a ver a `0133` (o `do` com a
// janela destrutiva) — e só ela, na faixa de `DA_F38`.
import { escritasExecutadas, semComentarios, textoExecutado, textoExecutadoMascarado, trocasDeTabela } from '../../../scripts/db/classificar-migration.mjs'
import { definicoesDeFuncao } from '../../../scripts/db/corpo-vigente.mjs'

// Guarda de ARQUIVO para a promessa central da F38 (critério 9 da ordem): as
// migrations da fase recriam UMA função existente, e só uma.
//
// POR QUE ESTE TESTE EXISTE, E POR QUE ELE NÃO É md5. O roteiro SQL da fase tinha
// um cenário que comparava `md5(pg_get_functiondef(...))` contra os hashes lidos de
// produção. Ele passou no ensaio e **falhou no job `banco`**, que monta um Postgres
// novo: `pg_get_functiondef` reconstrói o texto, e detalhes de formatação/versão do
// servidor mudam o hash sem que uma linha de corpo tenha mudado. md5 absoluto prova
// "é o mesmo BANCO", não "é a mesma FUNÇÃO".
//
// A pergunta certa é sobre o DIFF, e o diff está no disco: quais funções as
// migrations desta fase recriam? Isso é verificável em qualquer máquina, sem banco
// nenhum, e é o que este teste responde.
//
// (O md5 continua sendo a prova certa onde é comparável — produção antes × depois do
// apply, mesmo servidor. Está em `docs/RELATORIO-F38.md` §5.)

const DIR = join(process.cwd(), 'supabase', 'migrations')

/**
 * As migrations que a F38 acrescentou — INCLUSIVE as de correção posteriores
 * (0122, ordem dos inversos; 0123, ordem dos itens do lote).
 *
 * ⚠ ESTA LISTA É A COBERTURA DO TESTE, e não um registro histórico. Enquanto ela
 * parou em `0121`, a 0122 — que recria DUAS funções — passava inteira por fora de
 * todas as asserções abaixo: podia ter recriado uma intocável, acrescentado valor
 * de enum ou virado `security definer`, e o arquivo continuaria verde. Migration
 * nova da fase entra AQUI no mesmo commit em que nasce.
 *
 * Desde 30/08/2026 a lista passou a receber também migration de FORA da F38 (a
 * `0124`, do fuso do negócio): a asserção "nenhuma migration a partir da 0116 fica
 * de fora" cobra TODAS as posteriores, e essa cobrança é a parte que vale — a
 * migration nova cai sob as guardas de intocáveis, de enum e de DELETE em massa
 * mesmo sem ser da fase. Ler a lista como "o que já passou por estas guardas", e
 * não como o índice da F38.
 */
const DA_F38 = [
  '0116',
  '0117',
  '0118',
  '0119',
  '0120',
  '0121',
  '0122',
  '0123',
  '0124',
  // F41 (31/08/2026) — as três da partição da quantidade. Entram aqui pelo motivo
  // escrito acima: a lista é a COBERTURA, não o índice da F38. É por estar aqui que
  // a 0126 (que recria DUAS funções) passa pelas guardas de intocáveis, de enum, de
  // DELETE/UPDATE em massa e de `security invoker`.
  '0125',
  '0126',
  '0127',
  // F47 (06/09/2026) — a adoção de `_bkp_relatorios_gerados_f6a` no versionamento.
  // Entra aqui pelo mesmo motivo escrito acima: a lista é a COBERTURA, não o índice da
  // F38. Ela não recria função nenhuma, mas passa pelas guardas de DELETE/UPDATE em
  // massa e de `security invoker` como qualquer outra — que é o ponto.
  '0128',
  // F50 (08/09/2026) — `pode_ler_arquivo_termo` + a policy de SELECT do bucket
  // `termos` + os cinco `revoke` de `anon`. Mesmo motivo: a lista é COBERTURA. Ela
  // interessa em particular às guardas de `security invoker` e de intocáveis, porque
  // esta migration MENCIONA `status_apos_movimentacao` (para revogar o EXECUTE dela)
  // sem redefini-la — e é bom que uma varredura confira essa distinção.
  '0129',
  // F50 — o grant que faltava ao lado dos cinco revoke da 0129 (o CI provou a
  // divergencia: em producao o grant explicito ja existia, no banco do CI nao).
  '0130',
  // F51 (08/09/2026) — a decomposição da RPC de import em oito auxiliares. Mesmo
  // motivo de sempre: a lista é COBERTURA. Ela é a PRIMEIRA migration desta faixa
  // a recriar uma função que apaga acervo, e foi ela que expôs o exagero da
  // varredura de DELETE logo abaixo — ver a nota lá.
  '0131',
  // F52 (08/09/2026) — as guardas de escopo no-op. Mesmo motivo de sempre: a lista é
  // COBERTURA, não o índice da F38. Ela interessa em particular às guardas de intocáveis
  // e de DELETE/UPDATE em massa, porque recria DUAS funções cujo corpo contém
  // `delete from public.ativos` (`importar_ativos_substituir` e
  // `apagar_ativos_conflito_filiais`) — e é justamente a distinção "corpo de função que o
  // Postgres GUARDA" vs. "comando que a migration RODA" que a 0131 obrigou a escrever.
  '0132',
  // F53 (09/09/2026) — a ordem total das movimentações. Mesmo motivo de sempre: a lista é
  // COBERTURA. A `0133` é a PRIMEIRA migration desta faixa a fazer UPDATE em massa numa
  // tabela de acervo — ela abre a janela `estoque.dev_destrutivo` para o backfill de
  // `movimentacoes.ordem` e a fecha logo depois, inclusive no caminho de erro. É exatamente
  // o caso que as guardas de UPDATE/DELETE em massa aqui existem para vigiar, e o que a
  // torna aceitável é que o comando é `set ordem = <ranking>`, sem tocar nenhuma outra
  // coluna — provado por hash do par `(id, data, created_at, tipo)` antes e depois.
  '0133',
  // F53 — a `0134` recria `aplicar_movimentacao` (que está em INTOCAVEIS logo abaixo) e
  // `rel_estoque_asof`, trocando UMA linha em cada: o desempate deixa de terminar no uuid
  // de `id`. Nenhuma delas apaga acervo.
  '0134',
  // F53 — a `0135` é só um índice (`data desc, ordem desc`), o que a medição de plano pediu
  // depois que a `0134` trocou a régua da lista. Nenhuma função, nenhum dado.
  '0135',
  // F54 — a `0136` recria `dev_checagens_integridade` (só-leitura, área /dev) para
  // acrescentar a DÉCIMA SEGUNDA checagem: backup órfão em `backups-import`. O diff contra
  // o corpo vigente da `0127` é uma INSERÇÃO PURA de 81 linhas (`120a121,201`), zero
  // removidas — as onze anteriores continuam byte a byte. Nenhum dado tocado.
  '0136',
  // F54 — a `0137` e SO um `comment on column` (o verbo `import_falhou` no vocabulario
  // da trilha). Nao toca dado, nao muda estrutura, nao recria funcao.
  '0137',
  // F55 (10/09/2026) — a `0138` decompõe `dev_checagens_integridade` em um NÚCLEO
  // (o SQL das doze checagens, movido byte a byte) mais duas portas, e acrescenta
  // `checagens_integridade_resumo` e `rotulo_de_ambiente`. Entra aqui pelo motivo
  // escrito acima: a lista é COBERTURA, não o índice da F38. Ela interessa em
  // particular à guarda de intocáveis (recria UMA função existente e só uma) e à
  // de `security invoker` — as três novas são `security definer`, e as três estão
  // em `supabase/tests/catalogo_secdef.sql` no mesmo commit.
  '0138',
  // F56 · Frente D (11/09/2026) — a `0139` é o vocabulário do import virando dado:
  // uma função IMMUTABLE nova (`vocabulario_chave`), quatro tabelas, um índice de
  // expressão em `filiais` e uma função-gatilho nova (`vocabulario_unidades_guarda`,
  // `security invoker` — não entra na lista de `security definer` nenhuma). Não
  // recria função existente nenhuma (passa pela guarda de intocáveis sem exceção
  // nova), não mexe em enum, e não tem DELETE/UPDATE de topo (é inteiramente
  // aditiva — as quatro tabelas nascem vazias e são semeadas pelo próprio INSERT
  // dela, nunca por um UPDATE em `ativos`/`movimentacoes`/`lancamentos_item`).
  '0139',
  // F56 · Frente F (11/09/2026) — a `0140` recria as TRÊS funções da cadeia do
  // import (`import_apagar_acervo_filial`, `import_revalidar_contagens`,
  // `importar_ativos_substituir`) para tratar os cinco caminhos de FK do fato 27.
  // Nenhuma das três está em INTOCAVEIS — não precisa de exceção nominal. Os
  // quatro UPDATE/DELETE novos (dois UPDATE em `lancamentos_item`, um DELETE em
  // `pendencias_item`, um UPDATE em `ativos`) moram DENTRO do corpo `$$ … $$` de
  // `import_apagar_acervo_filial` — `semCorposDeFuncao` os remove antes da
  // varredura de DELETE/UPDATE em massa, e a guarda é sobre o que o APPLY
  // executa (um `create or replace function`), não sobre o que a função faz
  // quando chamada depois. `import_apagar_acervo_filial` continua a única com
  // `delete from public.ativos` — a trava da F51 (`import-uma-porta.test.ts`)
  // é quem prova isso, não esta lista.
  '0140',
  // F60 · Frente B (16/09/2026) — a `0141` cria UMA função nova de leitura,
  // `rel_contagem_status_filiais(smallint[])` (os KPIs do dashboard numa ida só), com
  // `revoke … from public, anon` e `grant … to authenticated, service_role`. Mesmo motivo de
  // sempre: a lista é COBERTURA. Não recria função existente (passa pela guarda de intocáveis
  // sem exceção), não mexe em enum, não tem DELETE/UPDATE de topo, e entra também na lista de
  // funções NOVAS `security invoker`, mais abaixo.
  '0141',
  // F60 · Frente B (16/09/2026) — a `0142` é só um índice parcial em `lancamentos_item`
  // (`lanc_item_criado_por_idx`, o "último lançamento" de /itens), o que a medição de plano no
  // ensaio pediu (R-REL-33). Mesmo motivo da `0135`: COBERTURA — não cria nem recria função, não
  // mexe em enum, não tem DELETE/UPDATE de topo.
  '0142',
  // F60 · Frente D (16/09/2026) — a `0143` CRIA as sete `rel_*_filiais` (o recorte como lista
  // obrigatória), com `revoke … from public, anon` e `grant … to authenticated, service_role` cada.
  // Três delas SUCEDEM intocáveis (`rel_saldo_itens`, `rel_mov_itens`, `rel_estoque_asof`) e herdam
  // a intocabilidade — por isso a criação passa pela exceção nominal `RECRIACOES_AUTORIZADAS`, e
  // as sete entram na lista de funções novas `security invoker`, mais abaixo.
  '0143',
  // F60 · Frente D — a `0144` é um `create or replace view` de `v_colaboradores_textos` (a chave por
  // nome distinto, mesmas colunas). Mesmo motivo de sempre: COBERTURA — não cria nem recria
  // função, não mexe em enum, não tem DELETE/UPDATE de topo.
  '0144',
  // F60 · Frente D — a `0145` DERRUBA as sete assinaturas velhas das `rel_*`, três delas
  // intocáveis. É a primeira migration desta faixa com `drop function`, e foi ela que mostrou que a
  // guarda de intocáveis só lia `create` (PLAN-F60 §1.2 (m)): um `drop` passaria calado. A guarda
  // agora lê os dois, e o drop mora numa exceção nominal própria, `REMOCOES_AUTORIZADAS`.
  '0145',
  // 18/09/2026 (revisão de código, avulsa) — a `0146` recria `aplicar_movimentacao` (intocável)
  // para RECUSAR o estorno de uma devolução cuja pendência de item já teve desfecho — antes o
  // DELETE da pendência estourava a FK NO ACTION de `lancamentos_item.pendencia_item_id` (23503).
  // Entra pela exceção nominal `RECRIACOES_AUTORIZADAS`, mais abaixo.
  '0146',
  // Reauditoria de 18/09/2026, passo 2 (v1.66.3) — as três migrations são COBERTURA: nenhuma
  // cria nem recria função intocável, nenhuma mexe em enum, nenhuma tem DELETE/UPDATE de topo.
  // A `0147` só derruba o índice `itens_nome_uidx`, redundante ao `itens_nome_chave_uidx` (F41a).
  '0147',
  // A `0148` cria `ledger_de_migracoes()`, a leitura do ledger que a sonda de deriva usa (AE).
  '0148',
  // A `0149` cria cinco funções NOVAS `security invoker` que juntam o update em `ativos` e a
  // anotação numa transação só (item U) — nenhuma recria função existente.
  '0149',
  // Reauditoria de 18/09, passo 4 (v1.66.5, item AG) — a `0150` decompõe `aplicar_movimentacao`
  // (intocável) numa orquestradora fina sobre seis auxiliares `movimentacao_*`, pela receita da
  // F51. Entra pela exceção nominal `RECRIACOES_AUTORIZADAS`, e as seis entram em INTOCAVEIS.
  '0150',
  // Revisão de código de 22/09/2026 (v1.66.7) — a `0151` recria QUATRO das cinco escritas
  // atômicas da `0149` (nenhuma é intocável) para reconferir a pré-condição no WHERE do UPDATE.
  // Sem enum, sem DELETE/UPDATE de topo.
  '0151',
  // F62 (22/09/2026) — a raiz do tenant e o cargo por empresa. `0152` cria `empresas` e
  // `empresa_legada()`; `0153`, `membros` (reusa o enum `papel_usuario` — NENHUM valor novo),
  // a guarda do dev e a membership no `handle_new_user`; `0154`, `plataforma_admins` e
  // `e_plataforma()`; `0155`, `filiais.empresa_id` com default constante (sem `update`);
  // `0156`, o vínculo por membership (o único `update` de topo é em `operador_filiais`, que
  // não é acervo); `0157`, as quatro funções de conjunto; `0158`, a troca das leitoras e
  // escritoras do cargo (nenhuma é intocável). Sem DELETE/UPDATE de topo em acervo.
  '0152',
  '0153',
  '0154',
  '0155',
  '0156',
  '0157',
  '0158',
  // F63 (23/09/2026) — `empresa_id` no acervo e a disciplina de backup de migração. A `0159` cria
  // `backups_migration` (tabela nova, vazia, fechada no molde de `ambiente`). Não cria nem recria
  // função, não mexe em enum, não escreve em tabela que já existia — e nasce sob o classificador
  // (`migrations-backfill.test.ts`), a primeira com o cabeçalho de classe OBRIGATÓRIO.
  '0159',
  // F63 — a `0160` (cadastros) e a `0161` (movimento) põem `empresa_id` nas oito tabelas do acervo
  // com default NÃO-VOLÁTIL (`public.empresa_legada()`) — SEM `update` de backfill: é a guarda de
  // topo logo abaixo que o proíbe, agora também dentro de `do`. Nenhuma cria nem recria função.
  '0160',
  '0161',
  // F64 (23/09/2026) — `empresa_id` no lote 2. A `0162` (o vocabulário) e a `0163` (os registros)
  // põem a coluna nas onze tabelas de negócio restantes com default NÃO-VOLÁTIL — SEM `update` de
  // backfill (aqui nenhum gatilho o barraria: a prova é o `xmin`). Nenhuma cria nem recria função.
  '0162',
  '0163',
  // F64 — a `0164` cria a função de gatilho `kit_motivo_da_empresa` (INVOKER, `search_path` fixo) e o
  // gatilho `kits_modelos_motivo_da_empresa`, e RECRIA `checagens_integridade_nucleo` com a 13ª peça
  // (as doze de antes byte a byte — a prova é o md5 de cada peça). Nenhuma das duas é intocável.
  '0164',
  // F65 (23/09/2026) — a integridade estrutural do tenant. Da `0165` à `0172` e a `0174`: só
  // constraint e índice (unique `(empresa_id, id)` nos pais, as FKs compostas com o MESMO nome e as
  // mesmas ações, a PK dos motivos por empresa, os uniques por empresa pelo provisório → drop →
  // rename). Nenhuma escreve linha nem cria função, e nenhuma reescreve tupla (a prova é o
  // relfilenode e o md5 de `(chave, xmin)`, no apply).
  '0165',
  '0166',
  '0167',
  '0168',
  '0169',
  '0170',
  '0171',
  '0172',
  // F65 — a `0173` cria `guarda_empresa` e `termo_da_empresa` (INVOKER, `search_path` fixo, sem
  // grant) e os gatilhos; RECRIA `vocabulario_unidades_guarda` com DUAS linhas a mais (a diagonal
  // por empresa) — o resto byte a byte da 0139, e a prova é o teste logo abaixo. Nenhuma é intocável.
  '0173',
  '0174',
  // F66 — a `0175`…`0178` só fazem `alter policy` (o termo de empresa em conjunção com o piso, e os pares de unidade
  // no lugar de `pode_escrever_filial`): nenhuma função criada ou recriada.
  '0175',
  '0176',
  '0177',
  '0178',
  // F66 — a `0179` RECRIA `rel_por_motivo_filiais` e `rel_resumo_filiais` (nenhuma intocável) com UMA condição a
  // mais no join de `motivos` (`and mo.empresa_id = m.empresa_id`, o par da FK composta); o resto byte a byte da 0143.
  // Entra pela exceção nominal `RECRIACOES_AUTORIZADAS`, para que a lista seja EXAUSTIVA, como a da 0143.
  '0179',
  // v1.71.2 — a `0180` CRIA `colaboradores_uso_efetivo()` (nova, `security invoker`, só leitura): o uso efetivo de cada
  // cadastro de colaborador. Nenhuma função recriada, nenhuma escrita no acervo.
  '0180',
  // F66B — a `0181`…`0184` só fazem `alter table … add constraint … check (char_length(<col>) <= <teto>)`, um lote por
  // família (os cadastros e o movimento do acervo, o vocabulário, os registros): nenhuma função criada ou recriada,
  // nenhuma escrita no acervo, nenhuma tupla reescrita.
  '0181',
  '0182',
  '0183',
  '0184',
  // F67 — o cargo POR EMPRESA (docs/PLAN-F67.md §6). A `0185` CRIA as sete funções de cargo por empresa e de unidade
  // (nome novo); a `0186` RECRIA os sete consumidores sem par (o cargo da empresa real, ou a legada EXPLÍCITA); a `0187`
  // só faz `alter policy`; a `0188` RECRIA `papel_atual` (o piso: o cargo mais forte); a `0189` cria as formas por
  // empresa da gestão de contas ao lado das antigas; a `0190`, as destrutivas, a prévia e o import (e RECRIA as duas
  // antigas de reset com a chave de advisory por empresa); a `0191`, a mesa (idem); a `0192` cria a trava do termo; a
  // `0193` (a contração) só derruba as 21 assinaturas antigas e `e_dev()`. Nenhuma é intocável; todas entram nas
  // exceções nominais abaixo para que as listas sejam EXAUSTIVAS, como a da 0143. Nenhuma escreve no acervo no apply.
  '0185',
  '0186',
  '0187',
  '0188',
  '0189',
  '0190',
  '0191',
  '0192',
  '0193',
  // F67B — Storage e Realtime por empresa (docs/PLAN-F67B.md §5). A `0194` CRIA as cinco primitivas do caminho de backup
  // (duas novas de nome; os três `prefixo_backup_*` com aridade nova, ao lado dos antigos); a `0195` RECRIA as quatro
  // funções que conferem o caminho do backup (só a cláusula do prefixo: a forma nova OU a antiga) e faz `alter policy`
  // nas 4 de backups-import; a `0196` RECRIA o núcleo das checagens (só a peça da 12ª) e cria a ferramenta de órfão; a
  // `0197` cria `pode_escrever_termo(uuid, uuid[])` ao lado da antiga, RECRIA `pode_escrever_arquivo_termo` e faz
  // `alter policy` nas 3 de termos_gerados; a `0198` (contração) RECRIA `pode_ler_arquivo_termo` (o join) e
  // `pode_escrever_arquivo_termo` (o false) e derruba `pode_escrever_termo(uuid[])`; a `0199` (contração) RECRIA as
  // quatro do caminho (só a forma nova) e derruba os três montadores antigos. Nenhuma é intocável; todas entram nas
  // exceções nominais abaixo para que as listas sejam EXAUSTIVAS. Nenhuma escreve no acervo no apply.
  '0194',
  '0195',
  '0196',
  '0197',
  '0198',
  '0199',
  // F67C (docs/PLAN-F67C.md §6) — o fim do default. A EXPANSÃO (0200–0204) RECRIA, com a MESMA assinatura, as 17 funções
  // que inseriam numa das 20 tabelas de negócio sem `empresa_id` (a coluna entra na lista, a empresa da filial da linha
  // pela ponte `empresa_da_filial`) — quatro delas INTOCÁVEIS (`criar_compra_lote`, `devolver_ao_fornecedor`,
  // `transferir_item`, `movimentacao_abrir_pendencias_item`), liberadas nominalmente abaixo; nenhum corpo novo ganha marca
  // da F38 — e cria a assinatura nova da ferramenta de órfão; a CONTRAÇÃO (0205–0207) tira o default das 20 e derruba a
  // assinatura antiga. Nenhuma escreve no acervo no apply.
  '0200',
  '0201',
  '0202',
  '0203',
  '0204',
  '0205',
  '0206',
  '0207',
  // F68 (19/11/2026) — a porta pública por empresa: a base (o conferidor do pgcrypto + a unique (empresa_id, id) de
  // senhas_acesso), as duas tabelas deny-all (a sessão do visualizador e o contador), as três funções de gestão das senhas
  // por empresa e as duas portas de anon + a projeção. Nenhuma recria função existente; nenhuma escreve no acervo.
  '0208',
  '0209',
  '0210',
  '0211',
  '0212',
  // F68B (30/11/2026) — o relatório ao vivo pela porta: as três auxiliares de leitura (invoker, sem EXECUTE para
  // ninguém) e a recriação de relatorio_publico_dados com os pedidos de leitura (exceção nominal em
  // RECRIACOES_AUTORIZADAS, abaixo). Nenhuma toca intocável; nenhuma escreve no acervo.
  '0213',
  '0214',
  '0215',
  '0216',
  // F68B — a CONTRAÇÃO da porta antiga: derruba registrar_tentativa_senha e senha_tentativas (0025), depois da janela.
  // Não toca intocável nem acervo (a tabela é infra — k_infra até a F68B).
  '0217',
  // F69 (01/12/2026) — identidade e governança de contas por empresa: os domínios de login como dado (a tabela deny-all e
  // o casamento, invoker), as leituras e o vínculo de conta por empresa (definer, com a guarda da empresa informada), a
  // leitura de perfis por colega (a única policy da fase) e o handle_new_user recriado em duas etapas (0222 expansão, 0223
  // contração). Nenhuma toca intocável (handle_new_user não está em INTOCAVEIS) nem escreve no acervo.
  '0218',
  '0219',
  '0220',
  '0221',
  '0222',
  '0223',
  // F69B (dezembro/2026) — a plataforma (as contas de `plataforma_admins`) sai de `membros`. A EXPANSÃO (0224–0229) recria
  // as funções do piso, dos conjuntos, da leitura de perfis, do último admin, da gestão de contas e da observabilidade para
  // que a plataforma valha por `plataforma_admins` e não por membership; a CONTRAÇÃO (0230, DESTRUTIVA) apaga as memberships
  // e os vínculos dela (com os pares em `backups_migration`), reescreve `membros_guarda_dev` e cria o gatilho novo. Todas
  // passam pelas guardas de intocáveis, de enum e de DELETE/UPDATE em massa; as recriações e o drop são nominais, abaixo.
  '0224',
  '0225',
  '0226',
  '0227',
  '0228',
  '0229',
  '0230',
  // F70 (dezembro/2026) — a empresa da sessão: a `0231` cria a função `contexto_da_sessao` (nova, não é recriação), a `0232` cinco
  // índices e a `0233`/`0234` recriam views com `filial_id` no fim (o mecanismo de RECRIACOES_AUTORIZADAS cobre só funções, então
  // as views não entram lá: PLAN-F70 §5). Nenhuma entrada nova em RECRIACOES_AUTORIZADAS.
  '0231',
  '0232',
  '0233',
  '0234',
  // v1.80.1 (08/12/2026, entrega avulsa de desempenho) — a `0235` recria `v_conflitos_filiais` com a empresa resolvida uma
  // vez por filial (uma CTE `materialized`) e a `0236` materializa também os grupos, sem tocar função, intocável ou acervo.
  '0235',
  '0236',
  // F70B (08/12/2026) — a cara da empresa: a `0237` acrescenta `empresas.sigla` (coluna de exibição, CHECK de forma, o
  // default literal só para a linha que existe e derrubado no mesmo arquivo); a `0238` cria `contexto_com_marca` (nova,
  // definer); a `0239` RECRIA `relatorio_publico_dados` com o pedido `marca` (exceção nominal, abaixo); a `0240` cria a
  // função invoker `textos_de_colaboradores_por_empresa` (lista das invoker, abaixo) e recria `v_colaboradores_textos`
  // sobre ela (view: fora de RECRIACOES_AUTORIZADAS, como as da F70). Nenhuma toca intocável, enum ou acervo.
  '0237',
  '0238',
  '0239',
  '0240',
  // F70B, contração (08/12/2026) — a `0241` derruba a `contexto_da_sessao` (a F70 a criou; a `contexto_com_marca` a substituiu e o app
  // só chama a nova). DESTRUTIVA só no sentido de apagar código do banco; nenhum intocável, enum ou acervo (REMOCOES_AUTORIZADAS, abaixo).
  '0241',
  // F70C (09/12/2026) — a governança na tela. A `0242` acrescenta a coluna nula `membros.encerrado_em` + CHECK (ADITIVA, sem
  // `update`); a `0243` recria a guarda comum `exigir_gestao_de` (a recusa do encerrado no fim); a `0244` cria as três funções
  // dos domínios por tela (a escrita só da plataforma, com a trilha na mesma transação) e reemite o comentário de
  // `eventos_admin.acao`; a `0245` cria `tirar_da_empresa` e recria `vincular_conta`, `conta_por_email` e `contas_da_empresa`
  // (o encerrado reaberto pelo convite, fora da busca e da lista); a `0246` cria o login desejado (a regra interna, a releitura e
  // a 14ª checagem fora do alarme) e a `0247` as duas do suporte do sistema na tela. Nenhuma toca intocável, enum ou acervo; as
  // recriações entram em RECRIACOES_AUTORIZADAS para que a lista seja EXAUSTIVA (como a 0228).
  '0242',
  '0243',
  '0244',
  '0245',
  '0246',
  '0247',
  // F71 (09/12/2026) — as versões por empresa. A `0248` cria `versoes_visiveis_desde` (security definer, `stable`, lê só
  // `empresas`, devolve só a data). ADITIVA; nenhum intocável, enum ou acervo; nenhuma recriação.
  '0248',
  // F72 (10/12/2026) — a revogação do piso de leitura, em cinco lotes. A `0249`–`0253` só fazem `alter policy … using` nas 19
  // policies "leitura operador" de SELECT (o piso `papel_atual()` sai; fica o recorte de empresa). ADITIVAS; nenhuma função
  // criada ou recriada, nenhum intocável, enum ou acervo; nenhuma linha muda.
  '0249',
  '0250',
  '0251',
  '0252',
  '0253',
  // F72B (10/12/2026) — os pisos de cargo saem, e o cargo sem empresa acaba. A `0254`–`0257` só fazem `alter policy` nas 24
  // policies de escrita e de /admin (o piso `e_admin()`/`pode_escrever()` sai; fica o conjunto do cargo). A `0258` (a contração)
  // derruba `e_admin()`, `pode_escrever()` e `papel_atual()` — nenhuma é intocável; ADITIVAS; nenhuma função criada ou
  // recriada, nenhum enum, nenhuma linha muda.
  '0254',
  '0255',
  '0256',
  '0257',
  '0258',
  // F73 (11/12/2026) — a rede do piloto. A `0259` cria o censo (três funções) e os dois registros deny-all da plataforma
  // (`eventos_plataforma`, `snapshots_empresa`); a `0260` o bucket `snapshots` sem policy; a `0261`–`0264` as ferramentas
  // nomeadas de snapshot, nascimento, restauração, remoção e expurgo (funções NOVAS); a `0265` a leitura por empresa do
  // resumo de integridade e RECRIA `checagens_integridade_resumo` (não é intocável). Nenhuma toca intocável, enum ou o corpo
  // de função do acervo; a restauração e a remoção escrevem no acervo só dentro da janela `estoque.dev_destrutivo`, pelo censo.
  '0259',
  '0260',
  '0261',
  '0262',
  '0263',
  '0264',
  '0265',
]

/**
 * As dez que a ordem da F38 nomeia como intocáveis — e, desde a F60, as SUCESSORAS das três
 * `rel_*` que a `0145` derruba.
 *
 * ⚠ Por que as sucessoras entram: a lista protege o que a função FAZ (o saldo, o movimento de
 * itens, o estado as-of), não uma grafia de nome. Depois do drop, `rel_saldo_itens` não existe
 * mais; se a sucessora ficasse de fora, uma migration futura poderia recriar
 * `rel_saldo_itens_filiais` com outro corpo e esta guarda — que provava "nenhuma migration mexe no
 * saldo sem exceção declarada" — passaria a provar nada. As velhas FICAM na lista: recriar o nome
 * antigo continua sendo um desvio a declarar.
 */
const INTOCAVEIS = [
  'aplicar_movimentacao',
  'guarda_acervo',
  'rel_saldo_itens',
  'rel_mov_itens',
  'rel_estoque_asof',
  'status_apos_movimentacao',
  'status_tem_detentor',
  'transferir_item',
  'criar_compra_lote',
  'devolver_ao_fornecedor',
  // F60 (0143) — as sucessoras, com o recorte como lista obrigatória.
  'rel_saldo_itens_filiais',
  'rel_mov_itens_filiais',
  'rel_estoque_asof_filiais',
  // Reauditoria de 18/09, passo 4 (0150, item AG) — as seis auxiliares de
  // `aplicar_movimentacao`. Pela MESMA régua das sucessoras acima: a lista protege o que a
  // função FAZ, e depois da decomposição o que a máquina de estados faz mora nelas. Sem elas,
  // uma migration futura poderia recriar `movimentacao_estornar` com outro corpo e esta guarda
  // — que provava "nenhuma migration mexe no estorno sem exceção declarada" — não diria nada.
  'movimentacao_estornar',
  'movimentacao_pendencia_de_termo_restaurada',
  'movimentacao_desfazer_pendencias_item',
  'movimentacao_abrir_pendencias_item',
  'movimentacao_transicionar',
  'movimentacao_detentor_sincronizado',
] as const

function arquivosDaFase(): { nome: string; sql: string }[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith('.sql') && DA_F38.includes(f.slice(0, 4)))
    .sort()
    .map((nome) => ({ nome, sql: readFileSync(join(DIR, nome), 'utf8') }))
}

// `semComentarios` e `textoExecutado` vêm do leitor único (import no topo). `textoExecutado` é o
// SQL que a migration EXECUTA ao ser aplicada: sem comentário (de linha, de fim de linha e de
// bloco), sem o CORPO de `create function|procedure` (`$$` ou `$rótulo$` — texto que o Postgres
// guarda, não comando que ele roda: a distinção que a F51 tornou necessária) e COM o corpo de todo
// `do` (que o Postgres RODA no apply — a distinção que a F63 tornou necessária).

/**
 * As tabelas do acervo que a guarda de topo vigia, e os verbos que apagam ou reescrevem
 * registro. `insert` fica de fora de propósito: acrescentar linha não apaga nem reescreve
 * nenhuma (a `0127` insere em `lancamentos_item` dentro de um `do`, e é legítimo).
 */
const TABELAS_GUARDADAS = ['movimentacoes', 'lancamentos_item', 'ativos'] as const
const VERBOS_QUE_APAGAM_OU_REESCREVEM = ['delete', 'update', 'upsert', 'merge', 'truncate']

// A regex de antes da F63 era `update\s+(public\.)?<t>\s+set` — CEGA A ALIAS: não casava
// `update public.movimentacoes m set …`, que é exatamente a forma da `0133`. Mesmo vendo o `do`,
// a guarda antiga não a pegaria. Estas aceitam `only`, esquema e nome citados e o alias.
const reApaga = (t: string) =>
  new RegExp(String.raw`\bdelete\s+from\s+(?:only\s+)?(?:"?public"?\s*\.\s*)?"?${t}"?\b`, 'i')
const reReescreve = (t: string) =>
  new RegExp(String.raw`\bupdate\s+(?:only\s+)?(?:"?public"?\s*\.\s*)?"?${t}"?(?:\s+(?:as\s+)?(?!set\b)[a-z_][a-z0-9_]*)?\s+set\b`, 'i')
// A TROCA da tabela inteira (2ª rodada da revisão adversarial da F63): `rename`/`set schema` da tabela guardada, outra
// tabela renomeada PARA o nome dela (ou devolvida ao `public` com o nome dela), e o `drop table`. Uma cópia
// transformada que assume o nome é o `update` que não aparece no texto.
const reTroca = (t: string) =>
  new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:"?public"?\s*\.\s*)?"?${t}"?\s+(rename\s+to|set\s+schema)\b`, 'i')
const reOcupaONome = (t: string) => new RegExp(String.raw`\balter\s+table\b[^;]*?\brename\s+to\s+"?${t}"?\s*(?:;|$)`, 'im')
const reVoltaAoPublic = (t: string) =>
  new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?"?[a-z_][a-z0-9_]*"?\s*\.\s*"?${t}"?\s+set\s+schema\s+"?public"?(?![\w$])`, 'i')
const reDerruba = (t: string) =>
  new RegExp(String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?(?:[^;]*,\s*)?(?:"?public"?\s*\.\s*)?"?${t}"?(?![\w$])`, 'i')

/**
 * O que a migration APAGA ou REESCREVE no acervo ao ser aplicada — de topo OU dentro de `do`.
 * Duas leituras sobre o MESMO léxico, somadas (basta uma acusar): as escritas e as TROCAS de
 * tabela que o classificador extrai comando a comando (alias, `only`, nome citado, `merge`,
 * `truncate`, o `do update` do upsert; `rename`/`set schema`/`drop table` da guardada ou para o
 * nome dela) e as regex sobre o texto executado. Devolve `'<verbo> public.<tabela>'`, sem
 * repetição, ordenado. O `rename column` e o `drop column` de uma guardada ficam com o
 * classificador (DESTRUTIVA, declarada): a guarda é da LINHA, e da tabela trocada inteira.
 *
 * ⚠ NÃO LÊ A CLASSE DECLARADA. A ficha F63 pedia "reprovar `update` … salvo classe DESTRUTIVA com
 * justificativa"; isso AFROUXARIA esta guarda, que desde a F51 não tem válvula nenhuma (fato 13).
 * Uma classe declarada não a destrava — a sabotagem B prova.
 */
function escritasDeTopoNoAcervo(sql: string): string[] {
  const achadas = new Set<string>()
  for (const e of escritasExecutadas(sql)) {
    const [esquema, tabela] = e.tabela.split('.')
    if (esquema === 'public' && (TABELAS_GUARDADAS as readonly string[]).includes(tabela) && VERBOS_QUE_APAGAM_OU_REESCREVEM.includes(e.verbo)) {
      achadas.add(`${e.verbo === 'upsert' ? 'update' : e.verbo} public.${tabela}`)
    }
  }
  for (const e of trocasDeTabela(sql)) {
    const [esquema, tabela] = e.tabela.split('.')
    if (esquema === 'public' && (TABELAS_GUARDADAS as readonly string[]).includes(tabela)) achadas.add(`${e.verbo} public.${tabela}`)
  }
  // As regex leem o texto executado MASCARADO (3ª rodada da revisão adversarial): a prosa de dentro de um `comment on
  // … is '…'` ou de um `raise notice '…'` não é comando — e a própria F63 pede comentário com data e motivo na coluna.
  const texto = textoExecutadoMascarado(sql)
  for (const t of TABELAS_GUARDADAS) {
    if (reApaga(t).test(texto)) achadas.add(`delete public.${t}`)
    if (reReescreve(t).test(texto)) achadas.add(`update public.${t}`)
    const troca = reTroca(t).exec(texto)
    if (troca) achadas.add(`${/^rename/i.test(troca[1]) ? 'rename' : 'set schema'} public.${t}`)
    if (reOcupaONome(t).test(texto)) achadas.add(`rename public.${t}`)
    if (reVoltaAoPublic(t).test(texto)) achadas.add(`set schema public.${t}`)
    if (reDerruba(t).test(texto)) achadas.add(`drop table public.${t}`)
  }
  return [...achadas].sort()
}

/**
 * A EXCEÇÃO NOMINAL E FECHADA da guarda de topo — as migrations ANTERIORES à 0159 que já fizeram,
 * no apply, o que a guarda proíbe. Aplicadas nos dois bancos, elas não se editam (regra 8 da §4
 * do plano); a lista existe para a guarda continuar LIGADA para todo o resto.
 *
 * ⚠ A LISTA NÃO CRESCE. A asserção logo abaixo reprova qualquer chave a partir da `0159`: a F63 é a
 * fase que criou a disciplina de backup, e depois dela um backfill legítimo no acervo não vira
 * exceção por conveniência. Um backfill de `ativos` que a operação precise de verdade entra por
 * exceção NOVA, com o motivo e a DECISÃO DO JOHNNY citados na linha — e mexer na asserção de "não
 * cresce" é, de propósito, o ponto de revisão (`docs/RUNBOOK-BANCO.md`, receita BACKFILL).
 */
const EXCECOES_TOPO_NO_ACERVO: Record<string, { escritas: readonly string[]; motivo: string }> = {
  '0133': {
    escritas: ['update public.movimentacoes'],
    motivo:
      'F53 (09/09/2026): o backfill de movimentacoes.ordem, UM update em todas as linhas, dentro de um do $$ com a janela estoque.dev_destrutivo aberta e fechada no mesmo bloco — provado por hash do par (id, data, created_at, tipo) antes e depois. Aplicada nos dois bancos; não se edita. A guarda só passou a vê-la na F63, quando o leitor único deixou de apagar o do e a regex passou a ler o alias.',
  },
}

/** As escritas da migration que a exceção nominal NÃO cobre — o veredito da guarda. */
function violacoesDaGuarda(nome: string, sql: string): string[] {
  const liberadas = EXCECOES_TOPO_NO_ACERVO[nome.slice(0, 4)]?.escritas ?? []
  return escritasDeTopoNoAcervo(sql).filter((e) => !liberadas.includes(e))
}

// ---------------------------------------------------------------------------------------------------
// A LEITURA DO NOME DE UMA ROTINA — um leitor só, para `create` e para `drop` (F60 · revisão do lote 2)
// ---------------------------------------------------------------------------------------------------
// Até a revisão do lote 2 as duas guardas liam o nome por regex, `(?:public\.)?([a-z_][a-z0-9_]*)`, e
// a regex só enxergava nome NU. Medido pelo revisor 3: `drop function public."rel_saldo_itens_filiais"(…)`
// devolvia `["public"]` (o esquema fazia as vezes de nome), `drop function "public"."rel_estoque_asof_filiais"(…)`
// devolvia `[]`, e `drop routine public.rel_mov_itens_filiais(…)` — que no Postgres derruba FUNÇÃO
// tanto quanto `drop function` — nem era lido. As três derrubariam uma intocável com "NENHUMA função
// intocável é derrubada" verde. `create function public."x"(…)` tinha a mesma cegueira desde a F38.
//
// O leitor abaixo lê o que o Postgres lê: `[esquema.]nome`, cada parte NUA (dobrada para minúsculas, como
// o parser faz) ou CITADA (exata, com `""` → `"` — `"Rel_Saldo_Itens"` é OUTRA função, e não pode virar
// `rel_saldo_itens` por excesso de zelo), espaço permitido em volta do ponto. E FALHA FECHADA: o que ele
// não sabe ler (aspa sem fecho, parêntese sem fecho, um `&` de `U&"…"` depois do nome) LANÇA com o
// trecho, em vez de devolver uma lista menor — uma guarda que pula o que não entendeu é a mesma cegueira
// com outra cara. Medido na revisão: sobre as 144 migrations da cadeia, as duas leituras novas devolvem
// EXATAMENTE o que as regex devolviam, e nenhuma lança.

/** O trecho em volta de `i`, numa linha, para a mensagem de falha. */
function ilegivel(sql: string, i: number, comando: string): Error {
  return new Error(`${comando} ilegível para a guarda perto de «${sql.slice(Math.max(0, i - 40), i + 60).replace(/\s+/g, ' ')}»`)
}

/**
 * O SQL sem comentário, pelo leitor único — e, se o LÉXICO não souber ler (aspa, dollar-quote
 * ou comentário de bloco sem fecho), o mesmo "ilegível para a guarda" de sempre: a falha
 * fechada continua sendo desta guarda, com o trecho, e não uma lista menor.
 */
function semComentariosDaGuarda(sql: string, comando: string): string {
  try {
    return semComentarios(sql)
  } catch (e) {
    throw new Error(`${comando} ilegível para a guarda — ${(e as Error).message}`)
  }
}

function pularEspacos(sql: string, i: number): number {
  while (i < sql.length && /\s/.test(sql[i])) i++
  return i
}

/** Onde termina o citado que abre em `i` (identificador `"…"` ou texto `'…'`, com a aspa dobrada), ou -1. */
function fimDoCitado(sql: string, i: number): number {
  const aspa = sql[i]
  for (let j = i + 1; j < sql.length; j++) {
    if (sql[j] !== aspa) continue
    if (sql[j + 1] === aspa) {
      j++
      continue
    }
    return j + 1
  }
  return -1
}

/** Um identificador em `i`: nu (minúsculas) ou citado (exato). */
function lerIdentificador(sql: string, i: number): { valor: string; fim: number } | null {
  if (sql[i] === '"') {
    const fim = fimDoCitado(sql, i)
    return fim < 0 ? null : { valor: sql.slice(i + 1, fim - 1).replaceAll('""', '"'), fim }
  }
  const nu = /^[A-Za-z_][A-Za-z0-9_$]*/.exec(sql.slice(i, i + 128))
  return nu ? { valor: nu[0].toLowerCase(), fim: i + nu[0].length } : null
}

/** `[esquema.]nome` a partir de `i`: o NOME (a última parte) e onde a leitura parou. */
function lerNomeDeRotina(sql: string, i: number): { nome: string; fim: number } | null {
  let atual = lerIdentificador(sql, pularEspacos(sql, i))
  if (!atual) return null
  for (;;) {
    const ponto = pularEspacos(sql, atual.fim)
    if (sql[ponto] !== '.') return { nome: atual.valor, fim: atual.fim }
    const proximo = lerIdentificador(sql, pularEspacos(sql, ponto + 1))
    if (!proximo) return null
    atual = proximo
  }
}

/** Onde termina o `( … )` que abre em `i`, atravessando citados (um tipo `"char"`, um nome com `)`), ou -1. */
function fimDosParenteses(sql: string, i: number): number {
  let profundidade = 0
  for (let j = i; j < sql.length; j++) {
    const c = sql[j]
    if (c === '"' || c === "'") {
      const fim = fimDoCitado(sql, j)
      if (fim < 0) return -1
      j = fim - 1
    } else if (c === '(') {
      profundidade++
    } else if (c === ')' && --profundidade === 0) {
      return j + 1
    }
  }
  return -1
}

/**
 * Os nomes de função que um SQL DEFINE — só `create [or replace] function`, e só
 * fora de comentário de linha. Comentário citando o nome de uma função (que as
 * migrations desta casa fazem o tempo todo) não conta como recriação. O nome é lido
 * por `lerNomeDeRotina` (nu ou citado, com ou sem esquema), e o que vem depois dele
 * tem de ser a lista de argumentos — senão a leitura LANÇA.
 */
function funcoesDefinidas(sql: string): string[] {
  const texto = semComentariosDaGuarda(sql, '`create function`')
  const nomes: string[] = []
  for (const m of texto.matchAll(/\bcreate\s+(?:or\s+replace\s+)?function\s+/gi)) {
    const lido = lerNomeDeRotina(texto, m.index + m[0].length)
    if (!lido || texto[pularEspacos(texto, lido.fim)] !== '(') throw ilegivel(texto, m.index, '`create function`')
    nomes.push(lido.nome)
  }
  return nomes
}

/**
 * Os nomes de função que um SQL DERRUBA — `drop function|routine [if exists] a[(…)][, b[(…)]…]
 * [cascade|restrict]`, fora de comentário de linha. (F60, PLAN §1.2 (m).)
 *
 * ⚠ POR QUE ELA EXISTE: até a F60 a guarda de intocáveis só lia `create`. A `0145` derruba três
 * intocáveis (`rel_saldo_itens`, `rel_mov_itens`, `rel_estoque_asof`) e passaria sem acusar nada —
 * "nenhuma migration toca uma intocável" continuaria verde com três delas fora do banco. Derrubar é
 * tocar, e mais do que recriar.
 *
 * ⚠ `drop routine` ENTRA, e `drop procedure` não: `routine` derruba função (e procedimento), então é
 * a mesma remoção com outra palavra; `procedure` só derruba procedimento — o Postgres RECUSA
 * `drop procedure` sobre uma função ("is not a procedure"), e as intocáveis são todas funções.
 *
 * A lista é lida por posição, não partida por vírgula: a vírgula ENTRE os tipos fica dentro dos
 * parênteses (atravessados por `fimDosParenteses`, que respeita citados), e a de ENTRE as rotinas é a
 * que sobra depois deles. Os parênteses são opcionais (`drop function x;` vale quando o nome é único).
 */
function funcoesDerrubadas(sql: string): string[] {
  const texto = semComentariosDaGuarda(sql, '`drop function`/`drop routine`')
  const nomes: string[] = []
  for (const m of texto.matchAll(/\bdrop\s+(?:function|routine)\s+(?:if\s+exists\s+)?/gi)) {
    let i = m.index + m[0].length
    for (;;) {
      const lido = lerNomeDeRotina(texto, i)
      if (!lido) throw ilegivel(texto, m.index, '`drop function`/`drop routine`')
      nomes.push(lido.nome)
      i = pularEspacos(texto, lido.fim)
      if (texto[i] === '(') {
        i = fimDosParenteses(texto, i)
        if (i < 0) throw ilegivel(texto, m.index, '`drop function`/`drop routine`')
        i = pularEspacos(texto, i)
      }
      if (texto[i] === ',') {
        i++
        continue
      }
      if (i >= texto.length || texto[i] === ';' || /^(?:cascade|restrict)\b/i.test(texto.slice(i, i + 9))) break
      throw ilegivel(texto, m.index, '`drop function`/`drop routine`')
    }
  }
  return nomes
}

describe('migrations da F38 — o critério 9, provado no disco', () => {
  it('toda migration listada como da fase existe no disco', () => {
    const achadas = arquivosDaFase().map((a) => a.nome.slice(0, 4))
    expect(achadas).toEqual(DA_F38)
  })

  // A guarda da guarda: sem ela, esquecer de acrescentar a migration nova em
  // `DA_F38` não quebra nada — só apaga a cobertura em silêncio, que foi
  // exatamente o que aconteceu com a 0122. A última da F37 é a 0115.
  it('nenhuma migration a partir da 0116 fica de fora da lista', () => {
    const posteriores = readdirSync(DIR)
      .filter((f) => f.endsWith('.sql') && /^\d{4}_/.test(f) && f.slice(0, 4) >= '0116')
      .map((f) => f.slice(0, 4))
      .sort()
    expect(posteriores, 'migration nova sem cobertura em DA_F38').toEqual(DA_F38)
  })

  // ⚠ EXCEÇÃO NOMINAL, com o motivo e a migration na MESMA linha (a doutrina dos catálogos
  // da F48, reafirmada pela F52). A régua NÃO foi afrouxada: ela continua reprovando
  // qualquer outra migration que toque uma intocável, e continua reprovando a `0134` se ela
  // recriar uma intocável DIFERENTE das nomeadas aqui. O que mudou é que a exceção passou a
  // ser declarada em vez de impossível — que é o mesmo movimento que a F51 fez uma asserção
  // abaixo, quando o grep cru de DELETE reprovava a `0131` por motivo legítimo.
  //
  // Precisa existir porque recriar `aplicar_movimentacao` NÃO é um efeito colateral da F53:
  // é a fase inteira. A trava do estorno vive dentro dela, desempatava por `id` (um
  // `gen_random_uuid()`) e, medido em produção, apontava a linha errada em 643 dos 1620
  // ativos. O que torna a exceção aceitável é o DIFF, provado por `scripts/db/gerar-0134.mjs`
  // (que deriva o corpo VIGENTE e troca UM trecho, em vez de colar uma cópia que envelhece):
  // 1 linha removida, 1 acrescentada.
  const RECRIACOES_AUTORIZADAS: Record<string, readonly string[]> = {
    // F53 — a `0134` troca o desempate. `aplicar_movimentacao` é intocável; `rel_estoque_asof`
    // não está em INTOCAVEIS, mas é nomeada aqui para que a exceção seja EXAUSTIVA.
    '0134': ['aplicar_movimentacao', 'rel_estoque_asof'],
    // F60 — a `0143` CRIA as sete `rel_*_filiais` (nome novo, não `create or replace`). Três são
    // intocáveis desde que nasceram (as sucessoras — ver INTOCAVEIS); as outras quatro são nomeadas
    // para que a exceção seja EXAUSTIVA, como na `0134`. O que a torna aceitável é o diff contra o
    // corpo vivo de cada velha, escrito no cabeçalho dela e provado pela equivalência velho × novo
    // (1.004 células iguais nos dois bancos, PLAN-F60 §8).
    '0143': [
      'rel_mov_por_mes_filiais',
      'rel_por_motivo_filiais',
      'rel_resumo_filiais',
      'rel_frescor_itens_filiais',
      'rel_mov_itens_filiais',
      'rel_saldo_itens_filiais',
      'rel_estoque_asof_filiais',
    ],
    // 18/09/2026 — a `0146` recria `aplicar_movimentacao` com o corpo vivo da `0134` mais UM
    // bloco `if exists (…) then raise …` no ramo do estorno. O que a torna aceitável é o DIFF:
    // inserção pura de 11 linhas (3 de comentário), zero removidas — conferido por `diff` contra a
    // `0134` e ensaiado no banco de ensaio em transação desfeita (antes: 23503; depois: a recusa
    // nova; pendência ABERTA continua sendo apagada pelo estorno).
    '0146': ['aplicar_movimentacao'],
    // 21/09/2026 — a `0150` (reauditoria, passo 4, item AG) decompõe `aplicar_movimentacao`
    // numa orquestradora fina sobre SEIS auxiliares que ela CRIA (nome novo) — e que nascem
    // intocáveis (ver INTOCAVEIS). A lista é EXAUSTIVA sobre tudo o que a migration define,
    // como a da `0143`. O que torna a exceção aceitável não é um diff pequeno — o corpo muda
    // inteiro —, é a equivalência provada: `supabase/tests/movimentacao_grade.sql` nasceu num
    // commit SEM a 0150 e deu o MESMO texto, passo a passo, contra a 0146 e contra a 0150 (369
    // passos, md5 idêntico, no CI e no ensaio), e o código foi movido, não reescrito.
    '0150': [
      'aplicar_movimentacao',
      'movimentacao_estornar',
      'movimentacao_pendencia_de_termo_restaurada',
      'movimentacao_desfazer_pendencias_item',
      'movimentacao_abrir_pendencias_item',
      'movimentacao_transicionar',
      'movimentacao_detentor_sincronizado',
    ],
    // 24/09/2026 — F66: a `0179` recria as duas `rel_*` que juntam `motivos`, com o par `(empresa_id, codigo)` no join
    // (PLAN-F66, decisão 9). O diff do `prosrc` contra a 0143 é UMA condição por função; a equivalência antes × depois
    // (0 célula) e o md5 do corpo nos dois bancos estão em docs/f66-evidencias/.
    '0179': ['rel_por_motivo_filiais', 'rel_resumo_filiais'],
    // 13/11/2026 — F67 (docs/PLAN-F67.md §6). Nenhuma intocável; as listas são EXAUSTIVAS sobre o que cada migration
    // define. Criadas (nome ou assinatura nova, ao lado da antiga) e recriadas (mesma assinatura, corpo novo) juntas:
    // a prova de cada corpo é o roteiro da fase (cargo_por_empresa, dev_destrutivo, conflito_entre_empresas,
    // termo_bloqueado) e a conta a conta antes × depois nos dois bancos (docs/f67-evidencias/).
    '0185': [
      'papel_na_empresa',
      'e_admin_na',
      'e_dev_na',
      'pode_escrever_na',
      'empresa_da_filial',
      'filial_da_empresa',
      'pode_escrever_unidade',
    ],
    '0186': [
      'pode_escrever_filial',
      'pode_escrever_termo',
      'pode_ler_arquivo_termo',
      'checagens_integridade_resumo',
      'ledger_de_migracoes',
      'dev_checagens_integridade',
      'ultima_migracao_aplicada',
    ],
    '0188': ['papel_atual'],
    '0189': [
      'mesmo_escopo_de_gestao',
      'existe_outro_admin_ativo',
      'exigir_gestao_de',
      'definir_papel_usuario',
      'definir_status_usuario',
      'definir_vinculos_usuario',
      'apagar_usuario',
      'encerrar_sessoes_usuario',
    ],
    // as duas de reset aparecem DUAS vezes: a forma nova (com `p_empresa`) e a antiga recriada só com a chave de
    // advisory por empresa (a legada) — as duas famílias não podem se cruzar durante a janela.
    '0190': [
      'exigir_dev_para_destruir',
      'rotulo_alcance_reset',
      'previa_reset',
      'resetar_acervo',
      'resetar_itens',
      'resetar_acervo',
      'resetar_itens',
      'apagar_ativo',
      'apagar_item',
      'apagar_movimentacao',
      'forcar_estado_ativo',
      'forcar_saldo_item',
      'importar_ativos_substituir',
    ],
    // a mesa: a forma nova e a antiga recriada só com a chave de advisory por empresa (pelo mesmo motivo da 0190)
    '0191': ['exigir_ativos_da_empresa', 'apagar_ativos_conflito_filiais', 'apagar_ativos_conflito_filiais'],
    '0192': ['empresas_com_modelo_de_termo', 'termo_exige_modelo_da_empresa'],
    // F67B (docs/PLAN-F67B.md §5) — a expansão (0194–0197) e a contração (0198–0199). As quatro do caminho do backup
    // aparecem em DUAS migrations (a 0195 aceita as duas formas; a 0199, só a nova): o diff de cada uma é só a cláusula
    // do prefixo, gerado do corpo vigente.
    '0194': [
      'empresa_do_caminho_backup',
      'caminho_backup_legado',
      'prefixo_backup_import',
      'prefixo_backup_reset',
      'prefixo_backup_conflito',
    ],
    '0195': ['import_validar_plano', 'resetar_acervo', 'resetar_itens', 'apagar_ativos_conflito_filiais'],
    '0196': ['checagens_integridade_nucleo', 'registrar_limpeza_termos_sem_linha'],
    '0197': ['pode_escrever_termo', 'pode_escrever_arquivo_termo'],
    '0198': ['pode_ler_arquivo_termo', 'pode_escrever_arquivo_termo'],
    '0199': ['import_validar_plano', 'resetar_acervo', 'resetar_itens', 'apagar_ativos_conflito_filiais'],
    // F67C (docs/PLAN-F67C.md §2.1) — a expansão: cada uma com o diff contra o corpo vigente no cabeçalho, gerado (só a
    // coluna, o valor e a ponte `empresa_da_filial`).
    '0200': [
      'corrigir_patrimonio_com_anotacao',
      'definir_service_tag_com_anotacao',
      'confirmar_assinatura_termo_com_anotacao',
      'desfazer_confirmacao_termo_com_anotacao',
      'confirmar_assinatura_lote_com_anotacoes',
    ],
    '0201': [
      'criar_compra_lote',
      'devolver_ao_fornecedor',
      'criar_movimentacao_com_itens',
      'estornar_movimentacao_com_itens',
      'movimentacao_abrir_pendencias_item',
    ],
    '0202': [
      'lancar_itens_lote',
      'reabrir_pendencias_item_com_estornos',
      'resolver_pendencias_item_com_lancamentos',
      'transferir_item',
    ],
    '0203': [
      'import_criar_ativos',
      'import_lancar_movimentacoes',
    ],
    '0204': [
      'import_gravar_trilha',
      'registrar_limpeza_termos_sem_linha',
    ],
    // F68B (docs/PLAN-F68B.md §7) — a 0216 RECRIA relatorio_publico_dados (0212) para acrescentar os 25 pedidos de leitura
    // do relatório ao vivo à lista fechada. O que a torna aceitável é o diff: os pedidos da F68 ficam BYTE A BYTE (o
    // corpo foi gerado do da 0212, e só a linha da lista fechada muda), e o bloco novo é um ramo próprio
    // (`if p_pedido = any (k_leituras)`); a equivalência dos pedidos de antes é a do isolamento_viewer.sql (V1–V12) e a
    // dos novos, a de f68b_equivalencia.sql. Não é intocável — está aqui para a exceção ser EXAUSTIVA, como a da 0134.
    '0216': ['relatorio_publico_dados'],
    // F69 (docs/PLAN-F69.md §5) — a 0222 RECRIA handle_new_user (o corpo da 0153) para ler o domínio de
    // `empresa_dominios` ("alguma empresa aceita") em vez dos três literais, com `search_path = ''` — e AINDA cria a
    // membership legada (a expansão: o app velho grava o cargo por cima). A 0223, a contração, recria a mesma função sem
    // a membership (o vínculo nasce do convite, em `vincular_conta`). Não é intocável — está aqui para a exceção ser
    // EXAUSTIVA: as duas migrations recriam SÓ o gatilho; a prova do corpo é `dominios_login.sql` (D0–D5) e o E1–E3 de
    // `identidade_por_empresa.sql`.
    '0222': ['handle_new_user'],
    '0223': ['handle_new_user'],
    // F69B (docs/PLAN-F69B.md §2–§5, decisões 4, 5, 9 e 14) — a EXPANSÃO e a CONTRAÇÃO da plataforma fora de membros. Nenhuma
    // é intocável; estão aqui para a exceção ser EXAUSTIVA, como a da 0134: cada migration define SÓ o que declara (os ramos
    // de membership ficam byte a byte e só se ACRESCENTA o ramo da plataforma). A prova dos corpos é a das tabelas-verdade do
    // PLAN, nos roteiros novos. Na 0230, `plataforma_admins_fora_de_membros` é função NOVA (`create function`, não recriação):
    // a leitura da guarda vê os dois `create`, então a exaustividade a lista ao lado da única recriação (`membros_guarda_dev`).
    '0224': ['e_plataforma'],
    '0225': ['papel_atual', 'empresas_do_membro', 'empresas_de_escrita', 'empresas_de_admin', 'unidades_de_escrita'],
    '0226': ['perfis_de_colegas'],
    '0227': ['existe_outro_admin_ativo'],
    '0228': ['exigir_gestao_de', 'vincular_conta', 'profiles_guarda_dev'],
    '0229': [
      'dev_checagens_integridade',
      'ultima_migracao_aplicada',
      'checagens_integridade_resumo',
      'ledger_de_migracoes',
      'checagens_integridade_nucleo',
    ],
    '0230': ['membros_guarda_dev', 'plataforma_admins_fora_de_membros'],
    // F70B (docs/PLAN-F70B.md decisão 8) — a 0239 RECRIA relatorio_publico_dados (0216) com o pedido novo `marca` (a marca
    // da empresa do endereço, sem sessão) e a seção `marca` da lista branca. O que a torna aceitável é o diff: o corpo da
    // 0216 BYTE A BYTE, mais três inserções (a seção de k_lista, duas variáveis e o ramo 0b); 'porta' e 'sessao' intactos.
    // A prova é porta_marca.sql (M1–M7) e o isolamento_viewer.sql de sempre. Não é intocável — está aqui para a exceção
    // ser EXAUSTIVA, como a da 0216.
    '0239': ['relatorio_publico_dados'],
    // F70C (docs/PLAN-F70C.md §2 e §5) — a governança na tela. Nenhuma é intocável; estão aqui para a exceção ser EXAUSTIVA,
    // como a da 0228. A 0243 recria SÓ a guarda comum (o corpo da 0228 byte a byte + a recusa do encerrado no fim, gerado por
    // trocarNoCorpo). A 0245 cria `tirar_da_empresa` (nova: a leitura da guarda vê o `create`, então ela entra ao lado das
    // recriações, como a da 0230) e recria as três que precisam saber do encerrado — `vincular_conta` (reabre a linha),
    // `conta_por_email` e `contas_da_empresa` (o encerrado fora da busca e da lista); os corpos são os vigentes (0228/0219) com
    // o trecho trocado. A prova é `tirar_e_reconvite.sql` (T1–T11, R1–R6) e o `f70c_rollback.sql` (o corpo de antes de volta).
    '0243': ['exigir_gestao_de'],
    '0245': ['tirar_da_empresa', 'vincular_conta', 'conta_por_email', 'contas_da_empresa'],
  }

  // A MESMA doutrina para o `drop` (F60): exceção NOMINAL, por migration, exaustiva. A `0145`
  // derruba as sete assinaturas velhas das `rel_*` — três delas intocáveis — porque as sucessoras já
  // existem (`0143`) e o app deixou de chamá-las (PLAN-F60 §9, a janela do drop).
  const REMOCOES_AUTORIZADAS: Record<string, readonly string[]> = {
    '0145': [
      'rel_estoque_asof',
      'rel_saldo_itens',
      'rel_mov_itens',
      'rel_frescor_itens',
      'rel_mov_por_mes',
      'rel_por_motivo',
      'rel_resumo',
    ],
    // F67 — a contração derruba as 21 assinaturas antigas que a expansão (0189–0191) deixou de pé e `e_dev()` (sem
    // consumidor desde a 0186/0187). Nenhuma intocável; a lista é EXAUSTIVA. Só depois do deploy e da janela com
    // Δ = 0 em pg_stat_statements (RUNBOOK, Anexo F67).
    '0193': [
      'apagar_usuario',
      'definir_papel_usuario',
      'definir_status_usuario',
      'definir_vinculos_usuario',
      'encerrar_sessoes_usuario',
      'exigir_gestao_de',
      'mesmo_escopo_de_gestao',
      'apagar_ativo',
      'apagar_item',
      'apagar_movimentacao',
      'forcar_estado_ativo',
      'forcar_saldo_item',
      'previa_reset',
      'resetar_acervo',
      'resetar_itens',
      'exigir_dev_para_destruir',
      'rotulo_alcance_reset',
      'apagar_ativos_conflito_filiais',
      'exigir_ativos_da_empresa',
      'importar_ativos_substituir',
      'e_dev',
    ],
    // F67B — a contração: a forma do termo pela legada (sem consumidor desde a 0197) e os três montadores de caminho
    // antigos, sem empresa (as RPCs da 0199 e a 12ª da 0196 não os citam mais). Só depois do deploy e da janela por
    // contagem de objetos (RUNBOOK, Anexo F67B).
    '0198': ['pode_escrever_termo'],
    '0199': ['prefixo_backup_import', 'prefixo_backup_reset', 'prefixo_backup_conflito'],
    // F67C — a contração do lote 2: a assinatura antiga da ferramenta de órfão (sem empresa), sem consumidor desde a
    // v1.75.0 (o app chama a nova, uuid primeiro). Só depois do deploy e da janela por forma (RUNBOOK, Anexo F67C).
    '0206': ['registrar_limpeza_termos_sem_linha'],
    // F68B — a contração da porta antiga: o contador de tentativas por IP da 0025 (com a tabela dele), sem consumidor
    // desde a v1.76.0. Só depois do deploy e da janela por `pg_stat_statements` (RUNBOOK, Anexo F68B). Achado da revisão
    // adversarial: sem esta linha, um `drop function` a mais na 0217 passaria em silêncio.
    '0217': ['registrar_tentativa_senha'],
    // F69B — a 0227 troca a assinatura de `existe_outro_admin_ativo` (sai o DEFAULT do escopo): derruba a de (uuid, uuid) e
    // cria a de mesmo tipo sem o default. Não é intocável; a lista é EXAUSTIVA.
    '0227': ['existe_outro_admin_ativo'],
    // F70B — a contração da função antiga da empresa da sessão (0231), sem consumidor desde a v1.81.0 (o app chama a
    // `contexto_com_marca`). Só depois do deploy e da janela por `pg_stat_statements` (RUNBOOK, Anexo F70B). Não é intocável.
    '0241': ['contexto_da_sessao'],
  }

  it('NENHUMA função intocável é recriada pelas migrations da fase', () => {
    for (const { nome, sql } of arquivosDaFase()) {
      const definidas = funcoesDefinidas(sql)
      const liberadas = RECRIACOES_AUTORIZADAS[nome.slice(0, 4)] ?? []
      for (const proibida of INTOCAVEIS) {
        if (liberadas.includes(proibida)) continue
        expect(definidas, `${nome} recria ${proibida}`).not.toContain(proibida)
      }
    }
  })

  // A guarda da exceção: sem ela, `RECRIACOES_AUTORIZADAS` seria um cheque em branco — bastaria
  // a `0134` recriar mais uma função para passar despercebida. Aqui a lista é EXAUSTIVA: a
  // migration nomeada recria EXATAMENTE o que a exceção declara, nem mais nem menos.
  it('a exceção nominal é exaustiva — a migration liberada não recria nada além do declarado', () => {
    for (const [num, liberadas] of Object.entries(RECRIACOES_AUTORIZADAS)) {
      const arquivo = arquivosDaFase().find((a) => a.nome.startsWith(num))
      expect(arquivo, `${num} está em RECRIACOES_AUTORIZADAS mas não existe no disco`).toBeDefined()
      const definidas = funcoesDefinidas(arquivo!.sql).sort()
      expect(definidas, `${num} recria função fora da exceção declarada`).toEqual(
        [...liberadas].sort(),
      )
    }
  })

  it('NENHUMA função intocável é derrubada pelas migrations da fase, fora da exceção nominal (F60)', () => {
    for (const { nome, sql } of arquivosDaFase()) {
      const derrubadas = funcoesDerrubadas(sql)
      const liberadas = REMOCOES_AUTORIZADAS[nome.slice(0, 4)] ?? []
      for (const proibida of INTOCAVEIS) {
        if (liberadas.includes(proibida)) continue
        expect(derrubadas, `${nome} derruba ${proibida}`).not.toContain(proibida)
      }
    }
  })

  it('a exceção de remoção é exaustiva — a migration liberada não derruba nada além do declarado', () => {
    for (const [num, liberadas] of Object.entries(REMOCOES_AUTORIZADAS)) {
      const arquivo = arquivosDaFase().find((a) => a.nome.startsWith(num))
      expect(arquivo, `${num} está em REMOCOES_AUTORIZADAS mas não existe no disco`).toBeDefined()
      expect(funcoesDerrubadas(arquivo!.sql).sort(), `${num} derruba função fora da exceção declarada`).toEqual(
        [...liberadas].sort(),
      )
    }
  })

  // O contrato passa adiante: uma intocável só sai do banco se a SUCESSORA dela (`<nome>_filiais`)
  // nasceu numa migration da fase ANTERIOR ao drop, e é ela mesma intocável. Sem isto, a exceção
  // de remoção deixaria a próxima fase derrubar o saldo de itens sem pôr nada no lugar.
  it('toda intocável derrubada tem a sucessora criada ANTES, e a sucessora é intocável (F60)', () => {
    const fase = arquivosDaFase()
    for (const [i, { nome, sql }] of fase.entries()) {
      for (const derrubada of funcoesDerrubadas(sql).filter((f) => (INTOCAVEIS as readonly string[]).includes(f))) {
        const sucessora = `${derrubada}_filiais`
        expect(INTOCAVEIS as readonly string[], `${nome}: a sucessora de ${derrubada} não é intocável`).toContain(sucessora)
        const criadaAntes = fase.slice(0, i).some((a) => funcoesDefinidas(a.sql).includes(sucessora))
        expect(criadaAntes, `${nome} derruba ${derrubada} sem ${sucessora} criada antes`).toBe(true)
      }
    }
  })

  it('a leitura de `drop function` acha o que o apply derruba, e só isso (guarda da guarda)', () => {
    // Sem esta asserção, uma `funcoesDerrubadas` que devolvesse sempre `[]` deixaria as três acima
    // verdes por vácuo — o mesmo defeito que a guarda tinha antes de ler `drop`.
    const sql = [
      '-- drop function public.status_tem_detentor(public.status_ativo);',
      'drop function public.rel_saldo_itens(smallint, date);',
      'drop function if exists public.guarda_acervo(), transferir_item(uuid, numeric(10, 2), text);',
      'create or replace function public.x() returns void language sql as $$ select 1 $$;',
    ].join('\n')
    expect(funcoesDerrubadas(sql)).toEqual(['rel_saldo_itens', 'guarda_acervo', 'transferir_item'])
    // e a 0145 real é vista inteira (sete), não só a primeira linha
    const real = arquivosDaFase().find((a) => a.nome.startsWith('0145'))
    expect(funcoesDerrubadas(real!.sql)).toHaveLength(7)
  })

  // F60 · revisão do lote 2 (revisor 3, achado 2): as três grafias que a regex de nome NU deixava passar
  // — e cada uma derruba uma intocável de verdade no Postgres. Os casos são os que o revisor rodou.
  it.each([
    ['o nome citado', 'drop function public."rel_saldo_itens_filiais"(smallint[], date);', ['rel_saldo_itens_filiais']],
    ['o esquema e o nome citados', 'drop function "public"."rel_estoque_asof_filiais"(smallint[], date);', ['rel_estoque_asof_filiais']],
    ['`drop routine`', 'drop routine public.rel_mov_itens_filiais(smallint[], date, date);', ['rel_mov_itens_filiais']],
    ['`DROP ROUTINE` em maiúsculas, nu, com `cascade`', 'DROP ROUTINE PUBLIC.TRANSFERIR_ITEM(uuid) CASCADE;', ['transferir_item']],
    ['sem a lista de argumentos', 'drop function public.status_tem_detentor;', ['status_tem_detentor']],
    ['espaço em volta do ponto e dos parênteses, com `restrict`', 'drop function if exists public . guarda_acervo ( ) restrict;', ['guarda_acervo']],
    [
      'vírgula e parêntese dentro de citado, tipo citado e tipo com precisão',
      'drop function public.a("char", character varying(10)), public."b,c)"(int), aplicar_movimentacao;',
      ['a', 'b,c)', 'aplicar_movimentacao'],
    ],
  ])('a leitura de `drop` enxerga %s (guarda da guarda)', (_nome, sql, esperado) => {
    expect(funcoesDerrubadas(sql)).toEqual(esperado)
  })

  it('um derrubado citado com OUTRA grafia não vira a intocável (o Postgres distingue, a guarda também)', () => {
    // `"Rel_Saldo_Itens"` é outra função: dobrar o citado para minúsculas acusaria uma remoção que não
    // aconteceu — e ensinaria a desligar a guarda.
    expect(funcoesDerrubadas('drop function "Rel_Saldo_Itens"(smallint, date);')).toEqual(['Rel_Saldo_Itens'])
  })

  it.each([
    ['um `&` depois do nome (o `U&"…"`)', 'drop function public.x & y;'],
    ['aspa sem fecho', 'drop function public."x(int);'],
    ['parêntese sem fecho', 'drop function public.x(int;'],
    ['nome que não é identificador', 'drop routine 42;'],
  ])('a leitura de `drop` LANÇA no que não sabe ler, em vez de devolver menos: %s', (_nome, sql) => {
    expect(() => funcoesDerrubadas(sql)).toThrow(/ilegível para a guarda/)
  })

  it('a leitura de `create function` enxerga o nome citado e LANÇA sem a lista de argumentos (guarda da guarda)', () => {
    expect(
      funcoesDefinidas('create or replace function public."aplicar_movimentacao"(p uuid) returns void language sql as $$ select 1 $$;'),
    ).toEqual(['aplicar_movimentacao'])
    expect(funcoesDefinidas('CREATE FUNCTION "public"."Guarda_Acervo"() returns trigger')).toEqual(['Guarda_Acervo'])
    expect(() => funcoesDefinidas('create function public.x returns void')).toThrow(/ilegível para a guarda/)
  })

  it('a ÚNICA função existente recriada é valida_lancamento_item, e só na 0118', () => {
    const porArquivo = new Map(
      arquivosDaFase().map((a) => [a.nome.slice(0, 4), funcoesDefinidas(a.sql)]),
    )
    expect(porArquivo.get('0118')).toContain('valida_lancamento_item')
    for (const num of DA_F38.filter((n) => n !== '0118')) {
      expect(porArquivo.get(num), `${num} recria valida_lancamento_item`).not.toContain(
        'valida_lancamento_item',
      )
    }
  })

  it('nenhum valor novo de enum entra na fase', () => {
    for (const { nome, sql } of arquivosDaFase()) {
      expect(semComentarios(sql), `${nome} acrescenta valor de enum`).not.toMatch(
        /alter\s+type\s+[^;]*add\s+value/i,
      )
    }
  })

  it('nenhuma migration da fase apaga registro do acervo AO SER APLICADA', () => {
    // ⚠ A REGRA É SOBRE O QUE EXECUTA NO APPLY, e a distinção passou a importar na
    // F51 (08/09/2026). Até a 0130, a varredura era um grep cru sobre o arquivo
    // inteiro, e funcionava porque nenhuma migration da faixa recriava função
    // destrutiva. A 0131 é a primeira: ela recria `importar_ativos_substituir` e
    // cria `import_apagar_acervo_filial`, cujo corpo TEM `delete from
    // public.ativos` — o import de startup apaga a filial antes de gravar, é o
    // desenho dele desde a 0032. Um `create or replace function` não apaga nada
    // ao ser aplicado; um `delete` de TOPO, sim.
    //
    // O grep cru reprovava a 0131 por motivo legítimo — e gate que nasce vermelho
    // por motivo legítimo é gate que alguém desliga (asserção da F48). A correção
    // não foi afrouxar a régua: foi apontá-la para o que ela sempre quis dizer.
    // Um `delete` de topo continua reprovando, e a asserção logo abaixo prova
    // isso em vez de confiar em quem leu.
    //
    // O mesmo raciocínio, com as mesmas palavras, já estava em
    // `scripts/db/mutacoes.test.mts` (describe 5).
    //
    // ⚠ F63 (23/09/2026): a regra passou a valer TAMBÉM dentro de `do` — um `do $$ … $$` é
    // EXECUTADO no apply, e o leitor antigo o apagava como se fosse corpo de função. A única
    // migration da faixa que isso alcança é a `0133`, que entra pela exceção nominal FECHADA
    // (`EXCECOES_TOPO_NO_ACERVO`), exaustiva: ela escreve EXATAMENTE o que a exceção diz.
    for (const { nome, sql } of arquivosDaFase()) {
      expect(violacoesDaGuarda(nome, sql), `${nome} apaga ou reescreve o acervo no apply`).toEqual([])
    }
  })

  it('a exceção nominal da guarda de topo é exaustiva — a migration liberada escreve exatamente o declarado', () => {
    for (const [num, { escritas }] of Object.entries(EXCECOES_TOPO_NO_ACERVO)) {
      const arquivo = arquivosDaFase().find((a) => a.nome.startsWith(num))
      expect(arquivo, `${num} está em EXCECOES_TOPO_NO_ACERVO mas não existe no disco (ou saiu de DA_F38)`).toBeDefined()
      expect(escritasDeTopoNoAcervo(arquivo!.sql), `${num} escreve fora da exceção declarada`).toEqual([...escritas].sort())
    }
  })

  it('a exceção nominal da guarda de topo é FECHADA: nenhuma chave a partir da 0159, e toda uma com motivo', () => {
    // A F63 criou a disciplina de backup; depois dela, a lista não cresce por conveniência. Mexer
    // aqui exige decisão do Johnny citada na exceção (RUNBOOK-BANCO.md, receita BACKFILL).
    for (const [num, { motivo }] of Object.entries(EXCECOES_TOPO_NO_ACERVO)) {
      expect(num < '0159', `${num}: exceção nova da guarda de topo a partir da 0159`).toBe(true)
      expect(motivo.length, `${num}: exceção sem motivo escrito`).toBeGreaterThan(80)
    }
    expect(Object.keys(EXCECOES_TOPO_NO_ACERVO)).toEqual(['0133'])
  })

  it('SEM a exceção, a 0133 real reprova — a guarda VÊ o `do` e o alias (sabotagem B)', () => {
    const real = arquivosDaFase().find((a) => a.nome.startsWith('0133'))!
    expect(escritasDeTopoNoAcervo(real.sql)).toEqual(['update public.movimentacoes'])
    // o MESMO texto com outro número não herda a exceção — ela é por migration, não por conteúdo
    expect(violacoesDaGuarda('0159_copia_da_0133.sql', real.sql)).toEqual(['update public.movimentacoes'])
  })

  it('a varredura de DELETE ainda reprova um comando de TOPO (guarda da guarda)', () => {
    // Sem esta asserção, a correção acima seria indistinguível de ter desligado a
    // anterior: os dois passam verde num repositório limpo. Aqui a diferença
    // aparece — o `delete` dentro do corpo é ignorado, o de topo não.
    const dentroDoCorpo = [
      'create or replace function public.f() returns void',
      'language plpgsql as $$',
      'begin',
      '  delete from public.ativos where filial_id = 1;',
      'end $$;',
    ].join('\n')
    const noTopo = `${dentroDoCorpo}\n\ndelete from public.ativos where filial_id = 1;\n`

    const re = /delete\s+from\s+(public\.)?ativos\b/i
    expect(textoExecutado(dentroDoCorpo), 'corpo de função deveria ser ignorado').not.toMatch(re)
    expect(textoExecutado(noTopo), 'delete de TOPO deveria continuar sendo pego').toMatch(re)
    // e pelas duas leituras da guarda, não só pela regex
    expect(escritasDeTopoNoAcervo(dentroDoCorpo)).toEqual([])
    expect(escritasDeTopoNoAcervo(noTopo)).toEqual(['delete public.ativos'])
  })

  // SABOTAGEM B (F63): a guarda NÃO afrouxou. Cada caso é uma migration sintética a partir da
  // 0159 — nenhuma herda exceção — e a guarda tem de acusar o que ela escreve no acervo, ou de
  // IGNORAR o que só está guardado num corpo de função.
  const DESTRUTIVA_JUSTIFICADA = [
    '-- classe: DESTRUTIVA (justificativa: reordenar o acervo inteiro, decisão fictícia)',
    'update public.movimentacoes set ordem = ordem where true;',
  ].join('\n')
  it.each([
    ['declarada DESTRUTIVA, com justificativa — a classe não destrava', DESTRUTIVA_JUSTIFICADA, ['update public.movimentacoes']],
    ['dentro de `do $$ … $$`', 'do $$ begin update public.movimentacoes set ordem = ordem where true; end $$;', ['update public.movimentacoes']],
    ['dentro de `do $rotulo$ … $rotulo$`, depois de um `$$` num comentário', '-- um $$ aqui não abre corpo\ndo $x$ begin delete from public.lancamentos_item where true; end $x$;', ['delete public.lancamentos_item']],
    ['com alias (a forma da 0133)', 'update public.movimentacoes m set ordem = 1 where m.id is null;', ['update public.movimentacoes']],
    ['com `only` e nome citado', 'update only "public"."ativos" set status = status where true;', ['update public.ativos']],
    ['num CTE (`with … update`)', 'with c as (select 1) update public.ativos a set status = a.status where true;', ['update public.ativos']],
    ['`merge into`', 'merge into public.ativos a using (select 1 as x) s on true when matched then update set status = a.status;', ['merge public.ativos']],
    ['`truncate`', 'truncate public.lancamentos_item;', ['truncate public.lancamentos_item']],
    ['`insert … on conflict do update`', "insert into public.ativos (id) values ('00000000-0000-4000-8000-000000000001') on conflict (id) do update set status = excluded.status;", ['update public.ativos']],
    ['dentro de `create function … $function$` — IGNORADO', 'create or replace function public.f() returns void language plpgsql as $function$ begin update public.movimentacoes set ordem = 1; end $function$;', []],
    ['num comentário de fim de linha — IGNORADO', 'select 1; -- update public.ativos set status = null', []],
    ['num comentário de bloco aninhado — IGNORADO', '/* /* aninhado */ delete from public.ativos */ select 1;', []],
    ['`revoke truncate on public.ativos` — não é truncate', 'revoke truncate on public.ativos from anon;', []],
    // Revisão adversarial da F63: o NOME da tabela muda dentro do arquivo — e a escrita continua sendo nela.
    // (Desde a 2ª rodada, o próprio `rename`/`set schema` da tabela guardada também é acusado.)
    [
      'por um nome renomeado de ida e volta',
      'alter table public.movimentacoes rename to movs_tmp;\nupdate movs_tmp set ordem = 1 where true;\nalter table movs_tmp rename to movimentacoes;',
      ['rename public.movimentacoes', 'update public.movimentacoes'],
    ],
    ['por um nome renomeado, com `delete`', 'alter table public.ativos rename to ativos_tmp;\ndelete from ativos_tmp where true;', ['delete public.ativos', 'rename public.ativos']],
    ['depois de `set schema`', 'alter table public.ativos set schema arquivo;\nupdate arquivo.ativos set status = status where true;', ['set schema public.ativos', 'update public.ativos']],
    ['por uma view criada no arquivo', 'create view public.v_tmp as select * from public.lancamentos_item;\ndelete from public.v_tmp where true;', ['delete public.lancamentos_item']],
    // 2ª rodada da revisão adversarial: a TROCA da tabela inteira, sem `update` nem `delete` no texto.
    [
      'a cópia transformada que assume o nome (rename duplo)',
      'create table public.ativos_copia (like public.ativos including all);\ninsert into public.ativos_copia select id, upper(patrimonio) from public.ativos;\nalter table public.ativos rename to ativos_velha;\nalter table public.ativos_copia rename to ativos;',
      ['rename public.ativos'],
    ],
    ['outra tabela que já existia renomeada para o nome (só DDL)', 'alter table public.movimentacoes rename to movs_v2;\nalter table public.movs_staging rename to movimentacoes;', ['rename public.movimentacoes']],
    ['só o destino: outra tabela renomeada PARA o nome', 'alter table public.lanc_staging rename to lancamentos_item;', ['rename public.lancamentos_item']],
    ['a volta ao `public` com o nome da guardada', 'alter table arquivo.ativos set schema public;', ['set schema public.ativos']],
    ['dentro de `do`', 'do $$ begin alter table public.ativos rename to ativos_velha; end $$;', ['rename public.ativos']],
    ['`drop table`, declarada DESTRUTIVA', '-- classe: DESTRUTIVA\ndrop table if exists public.lancamentos_item cascade;', ['drop table public.lancamentos_item']],
    ['`drop table` numa lista', 'drop table public._f99_backup, public.movimentacoes;', ['drop table public.movimentacoes']],
    ['o que NÃO é troca: `rename` de outra tabela, `drop table` de nome parecido, `rename constraint` — IGNORADO', 'alter table public.ativos_fixture rename to ativos_fixture2;\ndrop table public.ativos_velha;\nalter table public.ativos rename constraint a_fk to b_fk;', []],
    // 3ª rodada: a PROSA de dentro de um texto não é comando — a F63 pede comentário com data e motivo na coluna
    [
      'a prosa num `comment on column … is` — IGNORADA',
      "comment on column public.movimentacoes.empresa_id is 'não fazemos update public.movimentacoes set nada aqui; nem delete from public.ativos; nem drop table public.lancamentos_item';",
      [],
    ],
    ['a prosa num `raise notice` dentro de `do` — IGNORADA', "do $$ begin raise notice 'nunca: update public.ativos set status = x; alter table public.ativos rename to y'; end $$;", []],
    ['a prosa num CHECK — IGNORADA', "alter table public.x add constraint c check (nota !~ 'update public.movimentacoes set');", []],
    // e o nome CITADO continua visto (o identificador não é mascarado)
    ['com o nome citado, mesmo lendo o texto mascarado', 'update "ativos" set status = status where true;', ['update public.ativos']],
  ])('a guarda de topo acusa (ou ignora) %s', (_nome, sql, esperado) => {
    expect(violacoesDaGuarda('0170_sabotagem_b.sql', sql)).toEqual(esperado)
  })

  it('toda função NOVA da fase é declarada security invoker', () => {
    const novas = [
      'criar_movimentacao_com_itens',
      'rel_saldo_colaborador',
      'resolver_pendencias_item_com_lancamentos',
      'reabrir_pendencias_item_com_estornos',
      'estornar_movimentacao_com_itens',
      // F41 — o avulso transacional. Entra na lista para que a exigência valha
      // também para ele: RPC de acervo desta casa é `security invoker`, e a
      // permissão por filial é da policy, nunca de um `definer` que a contorne.
      'lancar_itens_lote',
      // F60 (0141) — os KPIs do dashboard. `rel_*` desta casa é `security invoker` (a RLS de
      // `ativos` vale como valia para o `select` que ela substitui), e a trava do recorte (bloco 7
      // de `catalogo_secdef.sql`) cobra o mesmo no catálogo; aqui a prova é no disco.
      'rel_contagem_status_filiais',
      // F60 (0143) — as sete substitutas das `rel_*` que recortavam por `p_filial`. Mesmo motivo:
      // `security invoker` (o as-of volta a escrever a palavra, que a `0109` perdeu), e o bloco 7
      // (7d) cobra o mesmo no catálogo.
      'rel_mov_por_mes_filiais',
      'rel_por_motivo_filiais',
      'rel_resumo_filiais',
      'rel_frescor_itens_filiais',
      'rel_mov_itens_filiais',
      'rel_saldo_itens_filiais',
      'rel_estoque_asof_filiais',
      // F68B (0213–0215) — as três auxiliares de leitura da porta: `security invoker` DE PROPÓSITO (um EXECUTE dado por
      // engano a anon faria a chamada correr como anon, e a RLS devolveria zero linha); a 4c de catalogo_secdef.sql cobra
      // o mesmo no catálogo, e mais: ninguém as executa.
      'relatorio_publico_ler_ativos',
      'relatorio_publico_ler_movimentacoes',
      'relatorio_publico_ler_itens',
      // F69 (0218) — o casamento de e-mail com domínio: `security invoker` DE PROPÓSITO, sem EXECUTE para ninguém (só as
      // funções do dono a chamam; a chamada por um papel da API não leria a tabela deny-all de qualquer forma).
      'email_casa_dominio',
      // F70B (0240) — a partição dos textos de colaborador por empresa: `security invoker` DE PROPÓSITO (a view que a lê é
      // `security_invoker`, e quem recorta o que cada um vê é a RLS das tabelas de origem).
      'textos_de_colaboradores_por_empresa',
    ]
    const tudo = arquivosDaFase()
      .map((a) => a.sql)
      .join('\n')
    for (const fn of novas) {
      // O bloco da função vai do `create … function <nome>` até o `$$;` que o fecha.
      const i = tudo.indexOf(`function public.${fn}(`)
      expect(i, `${fn} não foi encontrada nas migrations da fase`).toBeGreaterThan(-1)
      const bloco = tudo.slice(i, tudo.indexOf('$$;', i))
      expect(bloco, `${fn} não declara security invoker`).toMatch(/security\s+invoker/i)
      expect(bloco, `${fn} é security definer`).not.toMatch(/security\s+definer/i)
    }
  })
})

// F65 · Frente C — A DIAGONAL POR EMPRESA, NA MESA. A `0173` recria `vocabulario_unidades_guarda` (0139)
// com DUAS linhas a mais — a procura do nome de outra filial e a do apelido passam a olhar só a empresa da
// linha — e nada mais. A prova é o texto: o corpo da 0173 é o da 0139 com exatamente essas duas linhas
// inseridas, cada uma logo depois da sua âncora (o md5 do corpo vivo contra o da 0139 fica no roteiro
// `integridade_tenant.sql`, no banco do CI). Uma terceira linha mudada — um advisory tocado, uma frase
// reescrita — reprova aqui antes de reprovar lá.
describe('F65 — a diagonal por empresa é a da 0139 com duas linhas a mais', () => {
  const corpo = (arquivo: string) => {
    const defs = definicoesDeFuncao(readFileSync(join(DIR, arquivo), 'utf8').replace(/\r\n/g, '\n')).filter(
      (d: { nome: string }) => d.nome === 'vocabulario_unidades_guarda',
    )
    expect(defs, `${arquivo}: vocabulario_unidades_guarda definida uma vez`).toHaveLength(1)
    return (defs[0] as { texto: string }).texto.split('\n')
  }
  // Lidos DENTRO de cada caso: sem a 0173, só estes casos caem — o resto do arquivo segue de pé.
  const antes = () => corpo('0139_vocabulario_import.sql')
  const depois = () => corpo('0173_guarda_empresa.sql')
  const INSERIDAS = [
    { ancora: '     where public.vocabulario_chave(f.nome) = v_chave and f.id <> new.filial_id', linha: '       and f.empresa_id = new.empresa_id' },
    { ancora: '     where ua.apelido_chave = v_chave', linha: '       and ua.empresa_id = new.empresa_id' },
  ]

  it('o corpo da 0173 tem exatamente duas linhas a mais que o da 0139', () => {
    expect(depois().length - antes().length).toBe(2)
  })

  it('tirando as duas linhas da diagonal, o corpo é o da 0139 BYTE A BYTE', () => {
    const semDiagonal = depois().filter((l) => !INSERIDAS.some((i) => i.linha === l))
    expect(semDiagonal).toEqual(antes())
  })

  it('cada linha nova vem LOGO DEPOIS da sua âncora, uma vez só', () => {
    const d = depois()
    const a = antes()
    for (const { ancora, linha } of INSERIDAS) {
      expect(d.filter((l) => l === linha), linha).toHaveLength(1)
      const i = d.indexOf(linha)
      expect(d[i - 1], `a linha "${linha.trim()}" não segue a âncora`).toBe(ancora)
      expect(a.filter((l) => l === ancora), `a âncora "${ancora.trim()}" sumiu da 0139`).toHaveLength(1)
    }
  })
})
