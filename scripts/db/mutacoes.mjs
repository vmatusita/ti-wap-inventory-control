// =============================================================================
// mutacoes.mjs — o CATÁLOGO de quebras deliberadas (F47)
// =============================================================================
// Cada entrada aqui é um defeito REAL, escrito de propósito, que um dos roteiros
// de `supabase/tests/` tem de saber acusar — e acusar PELO CENÁRIO CERTO. O motor
// (`scripts/db/run-mutation-tests.mjs`) aplica uma mutação por vez num banco
// descartável e exige que os rótulos de `derruba` fiquem `✗`.
//
// ⚠ CATÁLOGO E MOTOR SÃO ARQUIVOS SEPARADOS DE PROPÓSITO. A F51 e a F52 vão
// acrescentar mutações; elas mexem AQUI e não no motor.
//
// ⚠ DADOS 100% SINTÉTICOS (regra 2 do CLAUDE.md). Nenhuma mutação cita nome de
// colaborador, patrimônio ou linha de planilha da WAP — todas mexem em ESTRUTURA
// (policy, função, grant, flag de RLS), nunca em dado.
//
// -----------------------------------------------------------------------------
// OS CAMPOS
// -----------------------------------------------------------------------------
//   id       slug único, kebab-case. É o que aparece na tabela final do injetor.
//   roteiro  o arquivo de `supabase/tests/` que TEM de acusar.
//   classe   a família do defeito — agrupa o relatório e a leitura da F48.
//   derruba  os rótulos EXATOS que precisam ficar `✗`. O token é o que vem logo
//            depois do `✗ ` no `raise warning` do roteiro. `scripts/db/mutacoes.test.mts`
//            confere que cada um existe LITERALMENTE no fonte daquele roteiro —
//            um erro de digitação aqui viraria "mutação nunca detectada" e
//            queimaria um ciclo de push.
//   porque   uma frase: que classe de defeito real esta quebra imita.
//   sql      o SQL da mutação, aplicado com `ON_ERROR_STOP=1`.
//   prova    (opcional) `{ sql, espera }` — uma consulta de UMA linha e UMA coluna
//            que prova que a mutação PEGOU. Sem ela, mutação que não muda nada se
//            disfarçaria de "não detectada", que é o diagnóstico errado.
//   policies (opcional) as policies que o SQL referencia, para a trava de mesa
//            conferir que o nome existe nas migrations.
//
// -----------------------------------------------------------------------------
// POR QUE `corpoVigente` + `trocarNoCorpo`, E NÃO A FUNÇÃO COLADA
// -----------------------------------------------------------------------------
// Mutar uma função de 100 linhas colando a função inteira aqui cria uma cópia que
// envelhece em silêncio. `corpoVigente` resolve o corpo VIVO das migrations e
// `trocarNoCorpo` reprova ALTO se o trecho não existir mais — na mesa, sem banco.
// Ver o cabeçalho de `scripts/db/corpo-vigente.mjs`.
// =============================================================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { corpoVigente, fimDoComando, trocarNoCorpo } from './corpo-vigente.mjs'

/**
 * @typedef {object} Sonda
 * @property {string} sql consulta de UMA linha e UMA coluna
 * @property {'t'|'f'} espera o valor que prova que a mutação pegou
 */

/**
 * @typedef {object} Mutacao
 * @property {string} id
 * @property {string} roteiro
 * @property {string} classe
 * @property {string[]} derruba
 * @property {string} porque
 * @property {string} sql
 * @property {Sonda} [prova]
 * @property {{nome: string, tabela: string}[]} [policies]
 */

/**
 * @typedef {object} EmQuarentena
 * @property {string} id
 * @property {string} roteiro
 * @property {string} classe
 * @property {string[]} derruba
 * @property {string} porque
 * @property {string} sql
 * @property {string} indetectavel por que o rig de hoje não a acusa
 * @property {string} fase a fase que a adota (`F48`, `F52`…) ou `backlog` — esta, só com o id citado no backlog PATCH do `docs/PLANO-MULTIEMPRESA.md` §9 (F73)
 */

/** Reescreve uma função trocando UM trecho do corpo vigente. */
function mutarFuncao(assinatura, de, para, id) {
  return trocarNoCorpo(corpoVigente(assinatura).sql, de, para, id)
}

/**
 * `mutarFuncao` para a função cujo corpo vigente é `create function` PURO, sem `or replace`.
 *
 * ⚠ POR QUE EXISTE (F60). Função que nasce com NOME NOVO — as sete `rel_*_filiais` da `0143` —
 * não tem o que substituir, e a migration escreve `create function`. Reemitir esse texto contra
 * o banco em que ela já existe colide ("already exists with same argument types") e a mutação
 * sai "NÃO aplicou", o diagnóstico errado. A F52 resolveu o mesmo caso com um `.replace` solto
 * (`f52-admin-ativo-volta-a-igualdade-crua`); aqui a troca do cabeçalho passa também por
 * `trocarNoCorpo`, que reprova ALTO se ele não estiver lá exatamente uma vez — no dia em que uma
 * migration recriar a função com `create or replace`, o import deste catálogo quebra na mesa
 * pedindo `mutarFuncao`, em vez de a mutação virar um `create` que falha só no CI.
 *
 * `create or replace` preserva os grants — a mutação muda o CORPO e nada além dele.
 */
function mutarFuncaoSemReplace(assinatura, de, para, id) {
  const nome = assinatura.slice(0, assinatura.indexOf('(')).trim()
  return trocarNoCorpo(
    mutarFuncao(assinatura, de, para, id),
    `create function ${nome}(`,
    `create or replace function ${nome}(`,
    id,
  )
}

const CIFRAO = String.fromCharCode(36)

const MARCA = '-- MUTAÇÃO F47 (injetor): o trecho abaixo foi deliberadamente afrouxado.'

// F72B (10/12/2026): a 0258 derrubou `e_admin()`, `pode_escrever()` e `papel_atual()`. Uma mutação que modela "o piso voltou" tem
// de RECRIAR a função no mesmo comando — é o que faria quem quisesse o piso de volta —, senão o `alter policy` ou o corpo que a
// chama não aplica ("NÃO aplicou"). O corpo é o mais simples que responde "tem cargo": o conjunto da classe não vazio (a P7 da
// F72 e o §3 do PLAN-F72B provaram a equivalência). Mesmos grants da função de antes: fechada a PUBLIC e anon, aberta a authenticated.
const E_ADMIN_DE_VOLTA = `create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = ''
as $f72b$ select (select count(*) from public.empresas_de_admin()) > 0 $f72b$;
revoke all on function public.e_admin() from public, anon;
grant execute on function public.e_admin() to authenticated;`

const PAPEL_ATUAL_DE_VOLTA = `create or replace function public.papel_atual() returns public.papel_usuario
language sql stable security definer set search_path = ''
as $f72b$ select m.papel from public.membros m where m.profile_id = (select auth.uid()) and m.ativo limit 1 $f72b$;
revoke all on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;`

// =============================================================================
// papeis_rls.sql — cargos, vínculo de filial e RLS
// =============================================================================
// ⚠ DOIS PONTOS CEGOS DESTE ROTEIRO, medidos na exploração e respeitados aqui:
//   · ele NUNCA cria um perfil `papel = 'dev'`, então mutação que dependa de
//     distinguir dev de admin é invisível a ele (vai para `cargo_dev.sql`);
//   · ele roda inteiro como `authenticated`, nunca `set local role anon`, então
//     `grant … to anon` é invisível a ele (vai para `seguranca_catalogo.sql`).
// Mapear uma mutação dessas para cá seria escrever uma quarentena disfarçada.
/** @type {Mutacao[]} */
const PAPEIS_RLS = [
  {
    id: 'rls-movimentacao-confia-na-filial-declarada',
    roteiro: 'papeis_rls.sql',
    classe: 'escopo-de-filial',
    derruba: ['2c-bis', '2c-ter'],
    porque:
      'Reabre o furo do deputado confuso que a 0067 fechou: a policy volta a confiar só na filial DECLARADA pelo cliente e para de conferir a filial REAL do ativo, lida do snapshot que o trigger grava. O atacante mente o campo de escopo, não o de identidade.',
    // ⚠ Mutar SÓ a primeira conjunção seria INVISÍVEL: nos cenários testados a
    // segunda (a do snapshot real) decide sozinha o resultado certo. É a segunda
    // que tem de cair.
    sql: `alter policy "operador insere" on public.movimentacoes
  with check (
    public.pode_escrever_filial(filial_id)
  );`,
    prova: {
      sql: `select coalesce(with_check, '') like '%snapshot_anterior%'
              from pg_policies
             where schemaname = 'public' and tablename = 'movimentacoes'
               and policyname = 'operador insere'`,
      espera: 'f',
    },
    policies: [{ nome: 'operador insere', tabela: 'public.movimentacoes' }],
  },
  {
    id: 'rls-lancamento-de-item-confere-papel-e-esquece-filial',
    roteiro: 'papeis_rls.sql',
    classe: 'papel-sem-escopo',
    derruba: ['2e'],
    porque:
      'A GUARDA CONFERE O PAPEL E ESQUECE O ESCOPO — a quebra cross-tenant clássica, e o ensaio geral da F66. Tira o par de `unidades_de_escrita()` (a filial onde a pessoa escreve) da escrita de lançamentos e deixa só o cargo da empresa (`empresas_de_escrita()`): o operador vinculado a uma filial passa a lançar item em qualquer outra. (Até a F72B o cargo era o `pode_escrever()` sem empresa; sem ele, o defeito é o mesmo — cargo certo, filial ignorada.)',
    sql: `alter policy "operador lanca" on public.lancamentos_item
  with check (
    empresa_id = any (array (select public.empresas_de_escrita()))
    and public.estorno_item_coerente(estorna_id, filial_id, item_id)
  );`,
    prova: {
      sql: `select coalesce(with_check, '') like '%unidades_de_escrita%'
              from pg_policies
             where schemaname = 'public' and tablename = 'lancamentos_item'
               and policyname = 'operador lanca'`,
      espera: 'f',
    },
    policies: [{ nome: 'operador lanca', tabela: 'public.lancamentos_item' }],
  },
  {
    id: 'rls-edicao-de-ativo-confere-papel-e-esquece-filial',
    roteiro: 'papeis_rls.sql',
    classe: 'papel-sem-escopo',
    derruba: ['2g'],
    porque:
      'A MESMA classe da anterior, no UPDATE de `ativos`: cargo da empresa certo (`empresas_de_escrita()`), filial ignorada (o par de `unidades_de_escrita()` some). Duas instâncias de propósito — é a família de defeito que a virada multiempresa mais vai encostar.',
    sql: `alter policy "operador atualiza" on public.ativos
  using      (empresa_id = any (array (select public.empresas_de_escrita())))
  with check (empresa_id = any (array (select public.empresas_de_escrita())));`,
    prova: {
      sql: `select (coalesce(qual, '') || coalesce(with_check, '')) like '%unidades_de_escrita%'
              from pg_policies
             where schemaname = 'public' and tablename = 'ativos'
               and policyname = 'operador atualiza'`,
      espera: 'f',
    },
    policies: [{ nome: 'operador atualiza', tabela: 'public.ativos' }],
  },
  {
    id: 'rls-piso-de-leitura-aberto-em-ativos',
    roteiro: 'papeis_rls.sql',
    classe: 'piso-de-leitura',
    derruba: ['4d'],
    porque:
      'O recorte de leitura (`empresa_id = any (array (select public.empresas_do_membro()))`, o único termo da leitura desde a F72 — o piso da 0070 saiu) afrouxado para `true`: um perfil DESATIVADO, e quem é de OUTRA empresa, volta a ler o acervo inteiro enquanto o token não expira. É a revogação imediata deixando de valer para leitura, agora sem o piso para segurar.',
    sql: `alter policy "leitura operador" on public.ativos using (true);`,
    // F72, revisão adversarial (10/12/2026): a prova era `like '%papel_atual%'` com espera 'f' — depois da F72 isso dá 'f' com
    // ou sem a mutação (o piso já não está na policy) e não provava nada. Agora prova o `true` que a mutação escreve.
    prova: {
      sql: `select coalesce(qual, '') = 'true'
              from pg_policies
             where schemaname = 'public' and tablename = 'ativos'
               and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.ativos' }],
  },
  {
    id: 'rls-desligada-em-senhas-de-acesso',
    roteiro: 'papeis_rls.sql',
    classe: 'rls-desligada',
    derruba: ['3d', '5f'],
    porque:
      'RLS DESLIGADA NUMA TABELA. `senhas_acesso` é deny-all por AUSÊNCIA de policy desde a 0012 — não há policy para afrouxar, então o único jeito de reabrir é desligar a RLS. O hash da senha de visualização fica legível para qualquer logado.',
    sql: `alter table public.senhas_acesso disable row level security;`,
    prova: {
      sql: `select relrowsecurity from pg_class where oid = 'public.senhas_acesso'::regclass`,
      espera: 'f',
    },
  },
  {
    id: 'rls-auditoria-visivel-a-quem-escreve',
    roteiro: 'papeis_rls.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['3f'],
    porque:
      'Troca o conjunto do administrador (`empresas_de_admin()`) pelo de quem escreve (`empresas_de_escrita()`) na LEITURA da trilha de auditoria: o operador passa a ver quem promoveu e quem revogou quem. Classe sorrateira — AMPLIA acesso sem quebrar nenhum cenário "o admin consegue". (Até a F72B era `e_admin()` trocado por `pode_escrever()`; sem o piso, o cargo é só o conjunto.)',
    sql: `alter policy "admin le auditoria" on public.eventos_admin
  using (empresa_id = any (array (select public.empresas_de_escrita())));`,
    prova: {
      // Fronteira de palavra: `like '%e_admin%'` casa dentro de `empresas_de_admin` e daria 't' com ou sem a mutação.
      sql: `select coalesce(qual, '') ~ '\\mempresas_de_admin\\M'
              from pg_policies
             where schemaname = 'public' and tablename = 'eventos_admin'
               and policyname = 'admin le auditoria'`,
      espera: 'f',
    },
    policies: [{ nome: 'admin le auditoria', tabela: 'public.eventos_admin' }],
  },
  {
    id: 'rls-trilha-do-import-visivel-a-quem-escreve',
    roteiro: 'papeis_rls.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['3e'],
    porque:
      'A mesma classe em `import_logs`: o operador passa a ver o histórico do import destrutivo, inclusive o caminho do backup no bucket.',
    sql: `alter policy "leitura operador" on public.import_logs
  using (empresa_id = any (array (select public.empresas_de_escrita())));`,
    prova: {
      sql: `select coalesce(qual, '') ~ '\\mempresas_de_admin\\M'
              from pg_policies
             where schemaname = 'public' and tablename = 'import_logs'
               and policyname = 'leitura operador'`,
      espera: 'f',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.import_logs' }],
  },
  {
    id: 'rls-bucket-de-backup-visivel-a-quem-escreve',
    roteiro: 'papeis_rls.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['6e'],
    porque:
      'A mesma classe atravessando para o STORAGE: o operador passa a listar os backups de acervo do import destrutivo de qualquer filial. Prova que o padrão sintático "nível-admin vira nível-escreve" atravessa tabela E bucket.',
    sql: `alter policy "backups-import leitura operador" on storage.objects
  using (bucket_id = 'backups-import'
         and (empresa_do_caminho_backup(name) = any (array (select public.empresas_de_escrita()))
              or (caminho_backup_legado(name) and (select public.pode_escrever_na(public.empresa_legada())))));`,
    prova: {
      sql: `select coalesce(qual, '') ~ '\\m(empresas_de_admin|e_admin_na)\\M'
              from pg_policies
             where schemaname = 'storage' and tablename = 'objects'
               and policyname = 'backups-import leitura operador'`,
      espera: 'f',
    },
    policies: [{ nome: 'backups-import leitura operador', tabela: 'storage.objects' }],
  },
  {
    id: 'rls-termo-perde-as-invariantes-da-ancora',
    roteiro: 'papeis_rls.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2i-bis-3'],
    porque:
      'A 0069 parcialmente revertida: sobra o gate de FILIAL do termo e somem as duas invariantes que tornam `ativo_ids` não-forjável. O operador queima a vaga única citando movimentação de filial alheia e declarando ativo da própria — a filial vizinha nunca mais gera aquele termo.',
    // ⚠ AS DUAS CONJUNÇÕES SAEM JUNTAS, E ISSO É UM ACHADO, NÃO UMA ESCOLHA.
    // Medido no primeiro ciclo de CI (run 34074319187): neutralizar SÓ
    // `termo_ancora_coerente` NÃO derruba 2i-bis-3 — o INSERT do cenário usa
    // `arquivo_path = 'forjado.docx'` com um `id` sorteado, então a invariante
    // `arquivo_path = id::text || '.docx'` já o recusa sozinha. E remover só a
    // invariante do path também não derruba: a âncora barra. O cenário prova a
    // CONJUNÇÃO, não a âncora — apesar de a mensagem de ✓ dele dizer "a âncora está
    // no ar".
    //
    // ⚠ EMENDA F48 (07/09/2026): o cenário 2i-bis-3 foi FORTALECIDO — o INSERT passou a
    // usar `arquivo_path = <id>::text || '.docx'`, coerente, de modo que a âncora seja a
    // ÚNICA barreira restante. Com isso a mutação isolada saiu da quarentena e virou
    // `ancora-do-termo-sempre-coerente`, logo abaixo. Esta continua no lote por medir
    // outra coisa: a reversão PARCIAL da 0069, com as duas invariantes saindo juntas.
    // F67B: a assinatura vigente é `pode_escrever_termo(empresa_id, ativo_ids)` (0197; a de um argumento sai na 0198).
    sql: `alter policy "operador insere" on public.termos_gerados
  with check (
    coalesce(array_length(ativo_ids, 1), 0) > 0
    and public.pode_escrever_termo(empresa_id, ativo_ids)
  );`,
    prova: {
      sql: `select coalesce(with_check, '') like '%termo_ancora_coerente%'
              from pg_policies
             where schemaname = 'public' and tablename = 'termos_gerados'
               and policyname = 'operador insere'`,
      espera: 'f',
    },
    policies: [{ nome: 'operador insere', tabela: 'public.termos_gerados' }],
  },
  // ---------------------------------------------------------------------------
  // F48 (07/09/2026) — DUAS PROMOVIDAS DA QUARENTENA DA F47.
  //
  // As duas ficaram na quarentena da F47 com a fase F48 escrita ao lado, e o motivo era
  // o MESMO nos dois casos: o cenário que deveria acusá-las passava sobre conjunto
  // vazio. A F48 fortaleceu os cenários — que é conserto de ROTEIRO, não de policy — e
  // por isso elas voltam ao lote ativo. O que prova que a frente 6 funcionou não é o
  // diff: é o injetor, aqui, no CI.
  // ---------------------------------------------------------------------------
  {
    id: 'ancora-do-termo-sempre-coerente',
    roteiro: 'papeis_rls.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2i-bis-3'],
    porque:
      '`termo_ancora_coerente` passa a devolver sempre `true`: `ativo_ids` volta a ser forjável, e é sobre ele que a autorização por filial decide. O operador queima a vaga única do termo da filial vizinha citando as movimentações dela e declarando ativo da própria.',
    // ⚠ POR QUE ELA SÓ FUNCIONA AGORA. Medida INDETECTÁVEL na F47 (run 34074319187): a
    // mutação aplicou, a sonda confirmou que pegou, e o cenário continuou VERDE, porque
    // o INSERT usava `arquivo_path = 'forjado.docx'` e a QUARTA conjunção da policy
    // (`arquivo_path = id::text || '.docx'`) já o recusava antes de a âncora importar.
    // A F48 deu ao ataque um `arquivo_path` coerente; agora a âncora é a única barreira
    // restante, e neutralizá-la derruba o cenário de verdade.
    sql: `create or replace function public.termo_ancora_coerente(
  p_movimentacao_ids uuid[], p_ativo_ids uuid[]
) returns boolean language sql stable security definer set search_path = public
as $$ select true $$;`,
    prova: {
      sql: `select pg_get_functiondef('public.termo_ancora_coerente(uuid[], uuid[])'::regprocedure)
              like '%select true%'`,
      espera: 't',
    },
  },
  {
    id: 'leitura-de-colaboradores-sem-piso',
    roteiro: 'papeis_rls.sql',
    classe: 'rls-desligada',
    derruba: ['4i'],
    porque:
      'Desligar a RLS de `colaboradores` expõe o cadastro de PESSOAS a perfil desativado — o mesmo gate de leitura que a mutação de `ativos` exercita (a 0070 o pôs como piso; desde a F72, 0249–0253, ele é o recorte `empresas_do_membro()` sozinho, vazio para o desativado), sobre a tabela que guarda nome, setor e filial de quem recebe equipamento.',
    // ⚠ `derruba` é SÓ `4i`, e não `1j` — a distinção foi medida, não suposta. Com a RLS
    // desligada, o cargo `consulta` ATIVO continua vendo as duas linhas plantadas, então
    // `1j` (o lado POSITIVO do gate) não distingue e continua verde. Quem distingue é o
    // desativado: `4i`. Declarar `1j` aqui seria afirmar mais do que a mutação prova —
    // exatamente o defeito que a F47 encontrou no ✓ do 2i-bis-3.
    sql: `alter table public.colaboradores disable row level security;`,
    prova: {
      sql: `select relrowsecurity from pg_class where oid = 'public.colaboradores'::regclass`,
      espera: 'f',
    },
  },
]

// =============================================================================
// seguranca_catalogo.sql — RLS, security_invoker e grants, lidos do catálogo
// =============================================================================
// Este roteiro NÃO tem `begin; … rollback;` — é só leitura de pg_class/pg_proc/ACL.
// É o único lugar do rig que enxerga GRANT para `anon`.
/** @type {Mutacao[]} */
const SEGURANCA_CATALOGO = [
  {
    id: 'catalogo-rls-desligada-numa-tabela',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'rls-desligada',
    derruba: ['2'],
    porque:
      'Imita a migration que cria (ou altera) uma tabela em `public` e esquece o `enable row level security` — a falha de revisão de migration mais comum que existe.',
    sql: `alter table public.motivos disable row level security;`,
    prova: {
      sql: `select relrowsecurity from pg_class where oid = 'public.motivos'::regclass`,
      espera: 'f',
    },
  },
  {
    id: 'catalogo-tabela-de-backup-sem-rls',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'rls-desligada',
    derruba: ['2'],
    porque:
      'Uma tabela de rascunho/backup nasce com prefixo `_` e sem RLS — o padrão EXATO das quatro que já existiram (`_f8_backup_matriz_compras`, `_f7k_backup_modelo`, `_f18_backup_pendencia` e a `_bkp_relatorios_gerados_f6a`, que a 0128 adotou). É a prova viva de que a isenção por prefixo removida nesta fase fazia diferença: até a F47 esta mutação era INVISÍVEL para os 25 roteiros.',
    sql: `create table public._sabotagem_f47_sem_rls (x int);`,
    prova: {
      sql: `select relrowsecurity from pg_class
             where oid = 'public._sabotagem_f47_sem_rls'::regclass`,
      espera: 'f',
    },
  },
  {
    id: 'catalogo-view-sem-security-invoker',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'view-fura-rls',
    derruba: ['3'],
    porque:
      'Imita recriar uma view sem `with (security_invoker = true)`: ela volta a rodar com o privilégio do DONO e fura a RLS de todas as tabelas de base.',
    sql: `alter view public.v_estoque_atual set (security_invoker = false);`,
    prova: {
      sql: `select coalesce(array_to_string(reloptions, ','), '') like '%security_invoker=true%'
              from pg_class where oid = 'public.v_estoque_atual'::regclass`,
      espera: 'f',
    },
  },
  {
    id: 'catalogo-funcao-gatilho-executavel-por-authenticated',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'grant-devolvido',
    derruba: ['4'],
    porque:
      'Imita a 0038 sendo desfeita sem querer: uma função-gatilho SECURITY DEFINER volta a ser chamável como RPC por `/rest/v1/rpc/*` com a chave pública.',
    sql: `grant execute on function public.aplicar_movimentacao() to authenticated;`,
    prova: {
      sql: `select has_function_privilege('authenticated', 'public.aplicar_movimentacao()'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-gatilho-de-lancamento-vira-definer',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'guarda-neutralizada',
    derruba: ['4c'],
    porque:
      'Imita alguém marcar `valida_lancamento_item` como SECURITY DEFINER "por segurança", sem perceber que é justamente o `prosecdef = false` que torna inofensivo o EXECUTE que a 0038 deixou de propósito.',
    sql: `alter function public.valida_lancamento_item() security definer;`,
    prova: {
      sql: `select prosecdef from pg_proc where oid = 'public.valida_lancamento_item()'::regprocedure`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-rpc-de-escrita-executavel-por-anon',
    roteiro: 'seguranca_catalogo.sql',
    classe: 'grant-devolvido',
    derruba: ['1'],
    porque:
      'Imita o fix da 0055 sendo desfeito: uma RPC de ESCRITA volta a ser executável pela chave anônima, sem sessão nenhuma.',
    sql: `grant execute on function public.criar_compra_lote(jsonb, uuid) to anon;`,
    prova: {
      sql: `select has_function_privilege('anon', 'public.criar_compra_lote(jsonb, uuid)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
]

// =============================================================================
// cargo_dev.sql — a hierarquia dev ⊃ admin ⊃ operador ⊃ consulta
// =============================================================================
/** @type {Mutacao[]} */
const CARGO_DEV = [
  // RETIRADA na F69B (04/12/2026): 'dev-guarda-de-gestao-aceita-nivel-admin' (derrubava 2a, 2b, 2c, 2e de cargo_dev.sql). O ramo que ela
  // enfraquecia (`if not e_dev_na(p_empresa)` quando a ação "toca um dev") ficou INALCANÇÁVEL depois da contração 0230: não há mais
  // membership dev (CHECK membros_sem_cargo_dev), então `v_papel_alvo = 'dev'` nunca vale, e pedir o cargo dev é recusado ANTES
  // (`p_papel_pedido = 'dev'`, 42501) — a conta de plataforma, único "dev", é recusada ainda antes pela `plataforma_admins`. Medido na mesa:
  // com o `e_dev_na` trocado por `e_admin_na` nenhum rótulo fica vermelho — mutação EQUIVALENTE. A proteção do dev mora agora nas duas
  // recusas acima, cobertas por `f69b-gestao-aceita-o-cargo-dev` e `f69b-gestao-aceita-a-conta-da-plataforma`.
  {
    id: 'dev-apagar-conta-aceita-nivel-admin',
    roteiro: 'cargo_dev.sql',
    classe: 'e-dev-virou-e-admin',
    derruba: ['2f-bis'],
    porque:
      'A checagem PRÓPRIA de `apagar_usuario` — a que protege o caso em que o alvo NÃO é dev — passa a aceitar nível administrador. A guarda comum não cobre esse caso, e é exatamente por isso que a checagem própria existe.',
    // F67 (13/11/2026): a forma por empresa (0189).
    sql: mutarFuncaoSemReplace(
      'public.apagar_usuario(uuid, uuid)',
      `  if not public.e_dev_na(p_empresa) then
    raise exception 'Só um desenvolvedor pode apagar uma conta de usuário.'`,
      `  if not public.e_admin_na(p_empresa) then  ${MARCA}
    raise exception 'Só um desenvolvedor pode apagar uma conta de usuário.'`,
      'dev-apagar-conta-aceita-nivel-admin',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.apagar_usuario(uuid, uuid)'::regprocedure)
              like '%e_admin_na(p_empresa) then  --%'`,
      espera: 't',
    },
  },
  {
    id: 'dev-encerrar-sessoes-aceita-nivel-admin',
    roteiro: 'cargo_dev.sql',
    classe: 'e-dev-virou-e-admin',
    derruba: ['2f'],
    porque:
      'A mesma classe na ação mais barulhenta: derrubar as sessões de alguém passa a bastar nível administrador. Igual à anterior, o alvo comum é o caso que só a checagem própria protege.',
    // F67 (13/11/2026): a forma por empresa (0189).
    sql: mutarFuncaoSemReplace(
      'public.encerrar_sessoes_usuario(uuid, uuid)',
      `  if not public.e_dev_na(p_empresa) then
    raise exception 'Só um desenvolvedor pode encerrar as sessões de um usuário.'`,
      `  if not public.e_admin_na(p_empresa) then  ${MARCA}
    raise exception 'Só um desenvolvedor pode encerrar as sessões de um usuário.'`,
      'dev-encerrar-sessoes-aceita-nivel-admin',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.encerrar_sessoes_usuario(uuid, uuid)'::regprocedure)
              like '%e_admin_na(p_empresa) then  --%'`,
      espera: 't',
    },
  },
  {
    id: 'dev-trigger-deixa-conceder-cargo-por-update-direto',
    roteiro: 'cargo_dev.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2h'],
    porque:
      'Tira do trigger o ramo que barra PROMOVER alguém a desenvolvedor por UPDATE direto. É o caminho do service role, que a RLS não alcança — a trava tem de morar no trigger, e é essa metade que some.',
    sql: mutarFuncao(
      'public.profiles_guarda_dev()',
      `  if new.papel = 'dev' and old.papel is distinct from new.papel then
    raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
      using errcode = '42501';
  end if;`,
      `  ${MARCA}`,
      'dev-trigger-deixa-conceder-cargo-por-update-direto',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.profiles_guarda_dev()'::regprocedure)
              like '%old.papel is distinct from new.papel then%'`,
      espera: 'f',
    },
  },
  {
    id: 'dev-auxiliar-de-gestao-executavel-por-authenticated',
    roteiro: 'cargo_dev.sql',
    classe: 'grant-devolvido',
    derruba: ['5e'],
    porque:
      'Um GRANT distraído devolve a `authenticated` uma auxiliar interna que a 0078 tirou da API pública de propósito — ela é chamada só de DENTRO das RPCs de gestão.',
    // ⚠ F52: a assinatura passou a ser (uuid, uuid) — a de 1 argumento foi DROPADA na
    // 0132. Com a antiga, o `grant` era RECUSADO ("function does not exist") e a mutação
    // saía como "NÃO aplicou" em vez de exercitar o cenário.
    sql: `grant execute on function public.existe_outro_admin_ativo(uuid, uuid) to authenticated;`,
    prova: {
      sql: `select has_function_privilege('authenticated', 'public.existe_outro_admin_ativo(uuid, uuid)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  // ---------------------------------------------------------------------------
  // F48 (07/09/2026) — a TERCEIRA promovida da quarentena da F47.
  // ---------------------------------------------------------------------------
  {
    id: 'gestao-encerrar-sessoes-mira-o-alvo-errado',
    roteiro: 'cargo_dev.sql',
    classe: 'alvo-trocado',
    derruba: ['3d'],
    porque:
      'O `delete from auth.sessions` de `encerrar_sessoes_usuario` passa a mirar `auth.uid()` em vez de `p_alvo`: o dev que tenta derrubar a sessão de OUTRA pessoa derruba a própria, e a RPC devolve sucesso do mesmo jeito. É a classe de defeito mais silenciosa que existe — a autorização está certa, o alvo é que não.',
    // ⚠ POR QUE ELA SÓ FUNCIONA AGORA. Na F47 o cenário 3d aceitava "0 sessões removidas"
    // como sucesso: num banco novo `auth.sessions` nasce VAZIA, e ele só conferia que não
    // houve exceção. A F48 plantou o universo (2 sessões do alvo + 1 de uma testemunha) e
    // passou a exigir as DUAS metades — as do alvo somem, a da testemunha fica. Com o
    // alvo trocado, a RPC devolve 0, as 2 do alvo continuam lá e o cenário acusa.
    sql: mutarFuncaoSemReplace(
      'public.encerrar_sessoes_usuario(uuid, uuid)',
      '  delete from auth.sessions where user_id = p_alvo;',
      `  delete from auth.sessions where user_id = auth.uid();  ${MARCA}`,
      'gestao-encerrar-sessoes-mira-o-alvo-errado',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.encerrar_sessoes_usuario(uuid, uuid)'::regprocedure)
              like '%where user_id = auth.uid();  --%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// dev_destrutivo.sql — as ferramentas que apagam, e as guardas delas
// =============================================================================
// ⚠ Os cenários 2a..2h rodam como `authenticated` e são barrados pela AUSÊNCIA de
// policy ANTES de o trigger ser consultado. Quem exercita `guarda_acervo` de
// verdade é o DONO (2i..2p) — e o INSERT (2f/2n), o único verbo em que a guarda
// é a barreira nos dois papéis.
/** @type {Mutacao[]} */
const DEV_DESTRUTIVO = [
  {
    id: 'destrutivo-justificativa-sem-tamanho-minimo',
    roteiro: 'dev_destrutivo.sql',
    classe: 'guarda-neutralizada',
    derruba: ['12b', '12e'],
    porque:
      'Tira a régua de 10 caracteres da justificativa compartilhada por todas as ferramentas destrutivas: passa-se a apagar acervo sem explicar por quê, e a justificativa é o que sobra depois que o dado morre.',
    // F67 (13/11/2026): a forma por empresa (0190) — a régua é a mesma.
    sql: mutarFuncaoSemReplace(
      'public.exigir_dev_para_destruir(uuid, text)',
      `  -- A justificativa é o que sobra depois que o dado morre. Vazia, ela não é justificativa.
  if coalesce(length(btrim(p_justificativa)), 0) < 10 then
    raise exception 'A justificativa é obrigatória e precisa ter pelo menos 10 caracteres.'
      using errcode = '22023';
  end if;`,
      `  ${MARCA}`,
      'destrutivo-justificativa-sem-tamanho-minimo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.exigir_dev_para_destruir(uuid, text)'::regprocedure) like '%< 10 then%'`,
      espera: 'f',
    },
  },
  {
    id: 'destrutivo-guarda-do-acervo-aceita-update',
    roteiro: 'dev_destrutivo.sql',
    classe: 'imutabilidade-afrouxada',
    derruba: ['2i', '2k'],
    porque:
      'Afrouxa o ramo UPDATE do trigger de imutabilidade: o DONO (e o service role com ele) volta a editar movimentação e lançamento por escrita direta, que é exatamente o buraco que a 0081 fechou.',
    sql: mutarFuncao(
      'public.guarda_acervo()',
      `  if tg_op = 'UPDATE' then
    raise exception 'Registro histórico não se altera: % é imutável. Para desfazer um efeito, registre um estorno; correção técnica é pela área do desenvolvedor.', tg_table_name
      using errcode = '42501';
  end if;`,
      `  if tg_op = 'UPDATE' then
    return new;  ${MARCA}
  end if;`,
      'destrutivo-guarda-do-acervo-aceita-update',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.guarda_acervo()'::regprocedure) like '%é imutável%'`,
      espera: 'f',
    },
  },
  {
    id: 'destrutivo-guarda-do-acervo-aceita-delete',
    roteiro: 'dev_destrutivo.sql',
    classe: 'imutabilidade-afrouxada',
    derruba: ['2j', '2l', '2m', '13c'],
    porque:
      'Afrouxa o ramo DELETE do mesmo trigger — o cenário mais grave do desenho: o acervo some por fora de qualquer ferramenta, sem confirmação, sem justificativa e sem trilha.',
    sql: mutarFuncao(
      'public.guarda_acervo()',
      `  -- DELETE
  raise exception 'Registro histórico não se remove por este caminho (%). As ferramentas de exclusão da área do desenvolvedor são o único caminho, e elas exigem confirmação, justificativa e deixam trilha.', tg_table_name
    using errcode = '42501';`,
      `  -- DELETE  ${MARCA}
  return old;`,
      'destrutivo-guarda-do-acervo-aceita-delete',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.guarda_acervo()'::regprocedure) like '%não se remove por este caminho%'`,
      espera: 'f',
    },
  },
  {
    id: 'destrutivo-marca-de-forcado-gravavel-por-qualquer-caminho',
    roteiro: 'dev_destrutivo.sql',
    classe: 'imutabilidade-afrouxada',
    derruba: ['2f', '2n'],
    porque:
      'A marca de "forçado" deixa de ser exclusiva das ferramentas do desenvolvedor: um INSERT comum passa a se autorrotular correção técnica. É o único verbo em que o trigger é a barreira nos DOIS papéis.',
    sql: mutarFuncao(
      'public.guarda_acervo()',
      `    if coalesce((to_jsonb(new) ->> 'forcado')::boolean, false) then`,
      `    if false then  ${MARCA}`,
      'destrutivo-marca-de-forcado-gravavel-por-qualquer-caminho',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.guarda_acervo()'::regprocedure) like '%if false then  --%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// import_substituir.sql — o import de startup, que APAGA a filial antes de gravar
// =============================================================================
// ⚠ AS DUAS PRIMEIRAS FORAM REAPONTADAS NA F51 (08/09/2026), e o motivo é o que
// esta família toda existe para provar. Até a 0130, `importar_ativos_substituir`
// era uma função de 393 linhas com TODAS as guardas no próprio corpo. A 0131 a
// decompôs numa orquestradora sobre oito auxiliares, e os dois trechos que estas
// mutações afrouxam MUDARAM DE FUNÇÃO: a guarda de backup foi para
// `import_validar_plano` e a revalidação de contagens para
// `import_revalidar_contagens`.
//
// Reapontar não foi opcional nem adiável. `mutarFuncao()` chama `corpoVigente()`
// no CORPO DO MÓDULO — não é lazy. No instante em que a 0131 moveu os trechos,
// `trocarNoCorpo` passaria a lançar no `import` deste arquivo, derrubando o
// carregamento INTEIRO do catálogo: `mutacoes.test.mts` e
// `npm run db:test:mutations` parariam de rodar por completo, não só as duas do
// import. É o "falhar ALTO" que o cabeçalho de `corpo-vigente.mjs` promete, e o
// raio dele é o lote todo — por isso migration e reapontamento vão no MESMO
// commit.
//
// As SEIS seguintes são novas: uma por auxiliar cuja quebra derruba um rótulo.
// Três delas (conferir/contar/gravar) só têm o que derrubar por causa da SEÇÃO 0
// do roteiro — no caminho feliz do import essas três nunca lançam nem são lidas,
// e sem cenário próprio a mutação sairia "não detectada" por CONJUNTO VAZIO, que
// é o diagnóstico errado: acusaria de fraca uma asserção que nem existia.
/** @type {Mutacao[]} */
const IMPORT_SUBSTITUIR = [
  {
    id: 'import-sem-revalidacao-de-contagens',
    roteiro: 'import_substituir.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2'],
    porque:
      'Reabre o TOCTOU que a 0040 fechou: uma chamada forjada sem as contagens volta a pular por inteiro a revalidação do estado vivo — o acervo da filial é apagado sobre uma foto velha da tela.',
    // ⚠ ELA SAI PELA PORTA (`return`), não afrouxa a condição — e a diferença foi
    // MEDIDA no CI da F51 (run 34243304117), não deduzida. A forma antiga trocava
    // a condição por `if false then`, e isso funcionava enquanto a 0094 tinha,
    // logo abaixo do raise, o resíduo do item N (`if p_contagens is not null and
    // jsonb_typeof(…) = 'object' then`) envolvendo o bloco inteiro: com
    // `p_contagens` nulo, aquele segundo `if` também era falso e a revalidação
    // sumia por completo. A 0131 removeu o resíduo — ele era código MORTO, sempre
    // verdadeiro no ponto em que era avaliado —, e sem ele a mesma troca deixa o
    // corpo seguir com os sentinelas `-1` do `coalesce`, que NÃO batem com o vivo
    // e levantam a exceção de "estado mudou desde o preview". O roteiro via a RPC
    // recusar, marcava ✓, e a mutação saía "NÃO detectada" — a asserção estava
    // certa, a quebra é que não quebrava nada.
    sql: mutarFuncao(
      'public.import_revalidar_contagens(jsonb, smallint)',
      `    raise exception 'Revalidação de contagens obrigatória: gere o preview novamente antes de aplicar (p_contagens ausente ou inválido).';`,
      `    return;  ${MARCA}`,
      'import-sem-revalidacao-de-contagens',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_revalidar_contagens(jsonb, smallint)'::regprocedure)
              like '%2b. revalidação%return;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-revalidacao-nao-compara-o-vivo',
    roteiro: 'import_substituir.sql',
    classe: 'guarda-neutralizada',
    derruba: ['0b', '5a'],
    porque:
      'A OUTRA metade do TOCTOU: as contagens chegam, mas ninguém as compara com o estado real da filial. O preview pode ter sido gerado ontem, alguém pode ter cadastrado dez ativos desde então, e o import apaga tudo assim mesmo — a guarda vira ritual.',
    // A primeira mutação prova que a RECUSA existe; esta prova que a COMPARAÇÃO
    // existe. Separá-las é o que impede uma metade de passar de carona na outra.
    //
    // ⚠ REAPONTADA NA F56 (0140, Frente F): a condição de DUAS linhas da 0131
    // virou OITO — a 0140 acrescenta as quatro chaves da FK (fato 33). O texto
    // velho deixou de existir verbatim no corpo vigente assim que a 0140 nasceu;
    // `trocarNoCorpo` reprovaria no CARREGAMENTO do catálogo se este `de` não
    // fosse atualizado para o texto novo — é o "falhar ALTO" que o cabeçalho de
    // `corpo-vigente.mjs` promete. Desligar a condição INTEIRA (`if false`) prova
    // as OITO comparações de uma vez — inclusive as quatro velhas, por isso o
    // rótulo `0b` (que já existia) continua na lista ao lado do `5a` novo.
    sql: mutarFuncao(
      'public.import_revalidar_contagens(jsonb, smallint)',
      `  if v_conferidos <> v_esp_ativos
     or v_liv_movs <> v_esp_movs
     or v_liv_anot <> v_esp_anot
     or v_liv_termos <> v_esp_termos
     or v_liv_pend <> v_esp_pend
     or v_liv_lanc_mov <> v_esp_lanc_mov
     or v_liv_lanc_pend <> v_esp_lanc_pend
     or v_liv_subst <> v_esp_subst
  then`,
      `  if false then  ${MARCA}`,
      'import-revalidacao-nao-compara-o-vivo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_revalidar_contagens(jsonb, smallint)'::regprocedure)
              like '%if false then  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-revalidacao-ignora-pendencia-nova-do-acervo',
    roteiro: 'import_substituir.sql',
    classe: 'guarda-neutralizada',
    derruba: ['5a-bis'],
    porque:
      'A revalidação PARA DE COMPARAR só a chave nova `pendencias_item` — as outras sete continuam certas. É a regressão mais provável do conserto da FK: alguém adiciona uma chave nova e esquece dela no `if`, e a asserção agregada (5a, "se QUALQUER uma diverge") não pegaria essa falta isolada, porque as outras sete ainda recusariam por outro motivo. Precisa de um cenário que isole só esta chave.',
    // 0140 (F56): reescreve o corpo já mutado por `import-revalidacao-nao-
    // compara-o-vivo`? NÃO — cada mutação parte do CORPO VIGENTE original, uma
    // de cada vez (o injetor aplica uma mutação por banco descartável). Este
    // `de` mira só a LINHA de `pendencias_item`, comentando-a: o restante da
    // condição (as outras sete comparações) sobrevive intacto.
    sql: mutarFuncao(
      'public.import_revalidar_contagens(jsonb, smallint)',
      `
     or v_liv_pend <> v_esp_pend`,
      `
     ${MARCA}`,
      'import-revalidacao-ignora-pendencia-nova-do-acervo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_revalidar_contagens(jsonb, smallint)'::regprocedure)
              not like '%or v_liv_pend <> v_esp_pend%'`,
      espera: 't',
    },
  },
  {
    id: 'import-sem-exigencia-de-backup',
    roteiro: 'import_substituir.sql',
    classe: 'guarda-neutralizada',
    derruba: ['3'],
    porque:
      'O import destrutivo passa a aceitar chamada sem caminho de backup: o acervo da filial é apagado sem que nada tenha sido exportado antes. É a rede da operação mais perigosa do sistema saindo em silêncio.',
    sql: mutarFuncao(
      'public.import_validar_plano(jsonb, text, jsonb, smallint)',
      `  if coalesce(btrim(p_backup_path), '') = '' then`,
      `  if false then  ${MARCA}`,
      'import-sem-exigencia-de-backup',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_validar_plano(jsonb, text, jsonb, smallint)'::regprocedure)
              like '%1b. backup obrigatório%if false then  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-trilha-do-apagado-mente-nas-anotacoes',
    roteiro: 'import_substituir.sql',
    classe: 'contagem-mentida',
    derruba: ['0g'],
    porque:
      'A contagem de anotações destruídas volta zerada. O número que o operador vê ao fim do import, e o que fica gravado em import_logs como registro do que a operação apagou, param de descrever o que aconteceu de verdade — numa operação cujo único registro do estrago é esse.',
    // ⚠ ELA MENTE A CONTAGEM, não deixa de apagar — e o motivo foi MEDIDO no CI da
    // F51 (run 34243304117). A forma anterior neutralizava o próprio
    // `delete from public.anotacoes`, e o resultado não era "mutação detectada":
    // era o roteiro ABORTANDO. `anotacoes.ativo_id` tem FK para `ativos` (0017:8),
    // então deixar as anotações vivas faz o `delete from public.ativos` seguinte
    // estourar violação de chave estrangeira e derrubar o bloco inteiro antes da
    // linha FIM. O injetor reporta ABORTOU, que é diagnóstico diferente de
    // "detectada" — e mereceria ser, porque nesse caminho o roteiro não chegou a
    // afirmar nada. Mesma armadilha vale para movimentacoes: as três tabelas-filha
    // do acervo são apagadas ANTES de `ativos` justamente por causa dessas FKs.
    sql: mutarFuncao(
      'public.import_apagar_acervo_filial(smallint)',
      `  get diagnostics v_anot_apagadas = row_count;`,
      `  v_anot_apagadas := 0;  ${MARCA}`,
      'import-trilha-do-apagado-mente-nas-anotacoes',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_apagar_acervo_filial(smallint)'::regprocedure)
              like '%v_anot_apagadas := 0;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-ativo-nasce-sem-origem-importacao',
    roteiro: 'import_substituir.sql',
    classe: 'procedencia-perdida',
    derruba: ['4b'],
    porque:
      'O ativo trazido pela planilha de startup passa a nascer como se tivesse sido cadastrado à mão. A procedência é o que separa o acervo importado do que o operador digitou, e é por ela que se audita um go-live que deu errado.',
    sql: mutarFuncao(
      'public.import_criar_ativos(jsonb, smallint)',
      `    'importacao',`,
      `    'cadastro',  ${MARCA}`,
      'import-ativo-nasce-sem-origem-importacao',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_criar_ativos(jsonb, smallint)'::regprocedure)
              like '%''cadastro'',  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-compra-de-abertura-sem-marcador',
    roteiro: 'import_substituir.sql',
    classe: 'baseline-vira-movimento-real',
    derruba: ['1e', '0h'],
    porque:
      'A compra de abertura perde o marcador "import startup" e deixa de ser baseline: o acervo pré-existente inteiro passa a aparecer como ENTRADA no relatório do mês do go-live. É o defeito que a F8 reverteu à mão depois de a F7H o ter causado.',
    sql: mutarFuncao(
      'public.import_lancar_movimentacoes(uuid, jsonb, smallint, uuid, date, text)',
      `    p_filial, p_obs_marcador, p_uid`,
      `    p_filial, 'compra normal', p_uid  ${MARCA}`,
      'import-compra-de-abertura-sem-marcador',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_lancar_movimentacoes(uuid, jsonb, smallint, uuid, date, text)'::regprocedure)
              like '%''compra normal'', p_uid  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-conferencia-de-estado-cega',
    roteiro: 'import_substituir.sql',
    classe: 'conferencia-neutralizada',
    derruba: ['0f'],
    porque:
      'A conferência pós-insert para de comparar o estado gravado com o estado-alvo do plano. O import passa a jurar que deu certo mesmo quando um ativo ficou em estado diferente do que a planilha mandava — e a transação commita a divergência em vez de recusá-la.',
    sql: mutarFuncao(
      'public.import_conferir_resultado(jsonb, smallint, integer, integer)',
      `      and a.status <> (x->>'estadoAlvo')::public.status_ativo
  ) then`,
      `      and false  ${MARCA}
  ) then`,
      'import-conferencia-de-estado-cega',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_conferir_resultado(jsonb, smallint, integer, integer)'::regprocedure)
              like '%and false  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-contagem-de-conflitos-mentida',
    roteiro: 'import_substituir.sql',
    classe: 'numero-inventado',
    derruba: ['0c'],
    porque:
      'O número de conflitos entre filiais gravado no histórico do import deixa de vir de v_conflitos_filiais — a MESMA fonte que a mesa de /pendencias lê. O histórico e a tela passam a discordar sobre quantas pendências o go-live abriu, que é exatamente o que a F24 desenhou para não poder acontecer.',
    sql: mutarFuncao(
      'public.import_contar_conflitos(smallint)',
      `  select count(*) into v_conflitos
    from public.v_conflitos_filiais c
   where c.filial_id = p_filial;`,
      `  v_conflitos := 99;  ${MARCA}`,
      'import-contagem-de-conflitos-mentida',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_contar_conflitos(smallint)'::regprocedure)
              like '%v_conflitos := 99;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-auxiliar-destrutiva-vira-api',
    roteiro: 'import_substituir.sql',
    classe: 'superficie-de-rpc-aumentada',
    derruba: ['0e'],
    porque:
      'A auxiliar que APAGA o acervo de uma filial passa a ser chamável pela API: qualquer logado, com a anon key e o próprio JWT, alcança /rest/v1/rpc/import_apagar_acervo_filial e apaga uma filial inteira — sem passar pela guarda de admin, sem backup, sem revalidação de contagens e sem trilha, porque todas essas coisas moram na orquestradora.',
    // ⚠ ESTA É A MUTAÇÃO QUE PROVA QUE `0e` NÃO É TAUTOLOGIA. A asserção conta
    // concessões vivas e espera ZERO — e uma asserção que espera zero é
    // exatamente a que pode estar contando sobre conjunto vazio sem ninguém
    // notar. Aqui a concessão existe de verdade e a contagem tem de sair de zero.
    //
    // É também a quebra mais perigosa do lote: decompor uma `security definer`
    // REORGANIZA a superfície, não a reduz, e o que mantém as oito fora da API é
    // uma linha de `revoke` por função. Um `grant` esquecido numa migration futura
    // é indistinguível deste comando.
    sql: `grant execute on function public.import_apagar_acervo_filial(smallint) to authenticated;  ${MARCA}`,
    prova: {
      sql: `select has_function_privilege('authenticated',
              'public.import_apagar_acervo_filial(smallint)', 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'import-trilha-com-id-perdido',
    roteiro: 'import_substituir.sql',
    classe: 'trilha-ausente',
    derruba: ['0d'],
    porque:
      'O id da linha de import_logs deixa de voltar para quem chamou. O retorno da RPC leva log_id nulo, e a tela que abre o histórico daquele import — com o backup_path, o autor e a contagem do que foi destruído — perde o ponteiro para a trilha da operação mais perigosa do sistema.',
    sql: mutarFuncao(
      'public.import_gravar_trilha(jsonb, smallint, text, jsonb, uuid, integer, integer, integer, integer, integer)',
      `  returning id into v_log_id;`,
      `  returning id into v_log_id;
  v_log_id := null;  ${MARCA}`,
      'import-trilha-com-id-perdido',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_gravar_trilha(jsonb, smallint, text, jsonb, uuid, integer, integer, integer, integer, integer)'::regprocedure)
              like '%v_log_id := null;  --%'`,
      espera: 't',
    },
  },
  // ===========================================================================
  // F56 (0140, Frente F) — a bomba de FK (fatos 27-35). QUATRO mutações, uma por
  // metade do conserto de `import_apagar_acervo_filial`: cada uma remove UM dos
  // quatro passos novos e reabre EXATAMENTE o caminho de FK que ele fechava. As
  // quatro convergem no MESMO ponto de explosão — o `delete from
  // public.movimentacoes`/`pendencias_item`/`ativos` do bloco que já existia —
  // então o injetor vê o MESMO `23503` não tratado nas quatro: o cenário 5a do
  // roteiro captura a exceção (fato 35, "captura e emite ✗ do rótulo nomeado, em
  // vez de abortar o roteiro") e marca ✗ para todas. `derruba` é uma LISTA, não
  // precisa ser 1:1 — reaproveitar `['5a']` nas quatro é mais barato que quatro
  // fixtures isoladas e ainda prova a coisa certa: a explosão sob FK volta a
  // existir sempre que QUALQUER um dos quatro passos falte.
  // ===========================================================================
  {
    id: 'import-nao-desvincula-lancamento-da-pendencia',
    roteiro: 'import_substituir.sql',
    classe: 'fk-nao-tratada',
    derruba: ['5c'],
    porque:
      'O lançamento que RESOLVEU uma pendência do acervo (o elo pendencia_item_id) deixa de ser desvinculado antes do delete das pendências. A "Substituir tudo" volta a estourar 23503 em qualquer filial com uma pendência resolvida por lançamento — a bomba do fato 27, caminho 4.',
    sql: mutarFuncao(
      'public.import_apagar_acervo_filial(smallint)',
      `  update public.lancamentos_item li
     set pendencia_item_id = null
   where li.pendencia_item_id in (
     select pi.id from public.pendencias_item pi
      where pi.ativo_id in (select id from public.ativos where filial_id = p_filial)
   );
  get diagnostics v_lanc_pend_desvinc = row_count;`,
      `  v_lanc_pend_desvinc := 0;  ${MARCA}`,
      'import-nao-desvincula-lancamento-da-pendencia',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_apagar_acervo_filial(smallint)'::regprocedure)
              like '%v_lanc_pend_desvinc := 0;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-nao-desvincula-lancamento-da-movimentacao',
    roteiro: 'import_substituir.sql',
    classe: 'fk-nao-tratada',
    derruba: ['5c'],
    porque:
      'O lançamento de item preso a uma MOVIMENTAÇÃO do acervo (o elo movimentacao_id, "o que foi junto") deixa de ser desvinculado antes do delete das movimentações. A "Substituir tudo" volta a estourar 23503 em qualquer filial com item vinculado a uma entrega — a bomba do fato 27, caminho 3, medida em produção: 18 lançamentos presos na Matriz, 16 em Linhares, 12 na Filial de Teste.',
    sql: mutarFuncao(
      'public.import_apagar_acervo_filial(smallint)',
      `  update public.lancamentos_item li
     set movimentacao_id = null
   where li.movimentacao_id in (
     select m.id from public.movimentacoes m
      where m.ativo_id in (select id from public.ativos where filial_id = p_filial)
   );
  get diagnostics v_lanc_mov_desvinc = row_count;`,
      `  v_lanc_mov_desvinc := 0;  ${MARCA}`,
      'import-nao-desvincula-lancamento-da-movimentacao',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_apagar_acervo_filial(smallint)'::regprocedure)
              like '%v_lanc_mov_desvinc := 0;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-nao-apaga-pendencias-do-acervo',
    roteiro: 'import_substituir.sql',
    classe: 'fk-nao-tratada',
    derruba: ['5c'],
    porque:
      'As pendências de item do acervo substituído deixam de ser apagadas. Sem isso a "Substituir tudo" estoura 23503 no delete de ativos seguinte (pendencias_item.ativo_id é FK imediata) em qualquer filial com pendência aberta — e, se por algum motivo não estourasse, a pendência velha ficaria apontando para um ativo que não existe mais, visível na mesa de /pendencias.',
    sql: mutarFuncao(
      'public.import_apagar_acervo_filial(smallint)',
      `  delete from public.pendencias_item pi
   where pi.ativo_id in (select id from public.ativos where filial_id = p_filial);
  get diagnostics v_pend_apagadas = row_count;`,
      `  v_pend_apagadas := 0;  ${MARCA}`,
      'import-nao-apaga-pendencias-do-acervo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_apagar_acervo_filial(smallint)'::regprocedure)
              like '%v_pend_apagadas := 0;  --%'`,
      espera: 't',
    },
  },
  {
    id: 'import-nao-anula-ponteiro-de-substituto',
    roteiro: 'import_substituir.sql',
    classe: 'fk-nao-tratada',
    derruba: ['5c'],
    porque:
      'O substituto de OUTRA filial fica com substitui_ativo_id apontando para um ativo do acervo apagado — referência pendurada que o delete de ativos seguinte (ativos.substitui_ativo_id é FK imediata) faz estourar 23503 na hora, e que, se não estourasse, a ficha do ativo ou um join futuro poderia tentar seguir.',
    sql: mutarFuncao(
      'public.import_apagar_acervo_filial(smallint)',
      `  update public.ativos
     set substitui_ativo_id = null
   where substitui_ativo_id in (select id from public.ativos where filial_id = p_filial)
     and filial_id <> p_filial;
  get diagnostics v_subst_anulados = row_count;`,
      `  v_subst_anulados := 0;  ${MARCA}`,
      'import-nao-anula-ponteiro-de-substituto',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_apagar_acervo_filial(smallint)'::regprocedure)
              like '%v_subst_anulados := 0;  --%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// conflito_filiais.sql — a mesa de conflitos entre filiais
// =============================================================================
// A ÚNICA exclusão de ativo que o nível administrador alcança (F24 · 0093→0100).
// F67 (13/11/2026): a forma POR EMPRESA (0191) — a antiga sai na contração (0193). Nasce `create function`, por isso as
// mutações dela passavam por `mutarFuncaoSemReplace`. F67B (16/11/2026): a 0195 e a 0199 a RECRIAM com
// `create or replace` (a conferência do caminho do backup com a empresa), e o corpo vigente é o delas — `mutarFuncao`.
const RPC_CONFLITO = 'public.apagar_ativos_conflito_filiais(uuid, uuid[], text, text, text)'

/** @type {Mutacao[]} */
const CONFLITO_FILIAIS = [
  {
    id: 'conflito-justificativa-sem-tamanho-minimo',
    roteiro: 'conflito_filiais.sql',
    classe: 'guarda-neutralizada',
    derruba: ['5f'],
    porque:
      'A exclusão em massa de cadastros em conflito passa a aceitar justificativa de qualquer tamanho — a mesma classe da régua do destrutivo, na única exclusão de ativo que o nível administrador alcança.',
    sql: mutarFuncao(
      RPC_CONFLITO,
      `  if coalesce(length(btrim(p_justificativa)), 0) < 10 then`,
      `  if false then  ${MARCA}`,
      'conflito-justificativa-sem-tamanho-minimo',
    ),
    prova: {
      sql: `select pg_get_functiondef('${RPC_CONFLITO}'::regprocedure)
              like '%if false then  --%justificativa%'`,
      espera: 't',
    },
  },
  {
    id: 'conflito-confirmacao-com-numero-errado-aceita',
    roteiro: 'conflito_filiais.sql',
    classe: 'guarda-neutralizada',
    derruba: ['5d', '5e'],
    porque:
      'A confirmação digitada deixa de ser conferida: some a exigência de escrever `APAGAR <N>` com a quantidade certa. É a única exclusão de ativo que o nível administrador alcança, e a quantidade no texto é o que faz a pessoa ler o que vai apagar.',
    sql: mutarFuncao(
      RPC_CONFLITO,
      `  if upper(btrim(coalesce(p_confirmacao, ''))) <> upper(v_esperado) then`,
      `  if false then  ${MARCA}`,
      'conflito-confirmacao-com-numero-errado-aceita',
    ),
    prova: {
      sql: `select pg_get_functiondef('${RPC_CONFLITO}'::regprocedure)
              like '%if false then  --%confere%'`,
      espera: 't',
    },
  },
  {
    id: 'conflito-backup-em-arquivo-sem-prefixo-do-digest',
    roteiro: 'conflito_filiais.sql',
    classe: 'guarda-neutralizada',
    derruba: ['11e', '11f', '11g', '11h'],
    porque:
      'Afrouxa a conferencia do caminho do backup para olhar SO o prefixo de conflito, sem o digest da selecao. E exatamente o furo que a 0100 fechou: conferir so o prefixo aceita o backup de QUALQUER outra exclusao de conflito que por acaso esteja no bucket — inclusive o resto de uma tentativa recusada. Com o digest, o proprio nome do arquivo vira uma afirmacao verificavel sobre QUAIS ids ele cobre.',
    sql: mutarFuncao(
      RPC_CONFLITO,
      "    if not coalesce(btrim(p_backup_path) like public.prefixo_backup_conflito(p_empresa) || v_digest || '/%', false) then",
      `    if not coalesce(btrim(p_backup_path) like public.prefixo_backup_conflito(p_empresa) || '%', false) then  ${MARCA}`,
      'conflito-backup-em-arquivo-sem-prefixo-do-digest',
    ),
    prova: {
      sql: "select position('like public.prefixo_backup_conflito(p_empresa) || ''%'', false) then  --' in pg_get_functiondef('public.apagar_ativos_conflito_filiais(uuid,uuid[],text,text,text)'::regprocedure)) > 0",
      espera: 't',
    },
  },
]

/**
 * O LOTE ATIVO — as mutações que o injetor roda e que TÊM de ser detectadas.
 * Qualquer uma não detectada reprova `npm run db:test:mutations`.
 */
/** @type {Mutacao[]} */
// =============================================================================
// catalogo_policies.sql e catalogo_secdef.sql — as superfícies que a F48 enumerou
// =============================================================================
// ⚠ POR QUE ESTAS OITO SÃO MUTAÇÃO PERMANENTE, E NÃO UMA SABOTAGEM DE UMA VEZ SÓ.
//
// A ordem da F48 exige provar, com saída real, que cada catálogo novo sabe ficar
// vermelho: tabela sem RLS, policy `using (true)`, `security definer` não classificada,
// `search_path` solto, EXECUTE de `anon`, tabela nova na publication, policy de Storage
// que decide só por `bucket_id`. A mesa não tem Postgres, então a única forma honesta de
// provar isso é o injetor — e uma vez escritas AQUI, as provas deixam de ser um log de
// uma tarde e passam a rodar a cada push, incondicionalmente, como required check.
//
// É a mesma lógica que fez a F47 transformar a tabela `_` sem RLS numa mutação
// permanente (§6.6 do relatório dela) em vez de num print.
//
// ⚠ A EXECUÇÃO DE CONTROLE do injetor roda ANTES de qualquer mutação e exige os dois
// roteiros VERDES. Uma destas entradas "ser detectada" por um catálogo que já estivesse
// vermelho é estruturalmente impossível — o motor aborta antes de mutar.
/** @type {Mutacao[]} */
const CATALOGOS_F48 = [
  {
    id: 'catalogo-tabela-nova-nao-classificada',
    roteiro: 'catalogo_policies.sql',
    classe: 'catalogo-nao-enumerado',
    derruba: ['1a', '3'],
    porque:
      'Uma tabela nasce em `public` e ninguém decide se ela é de NEGÓCIO ou de INFRA. É o caminho por onde uma tabela entraria no sistema sem nunca passar pela pergunta "esta precisa da chave de recorte?" — a pergunta que a virada multiempresa inteira depende de alguém ter respondido.',
    // Derruba DUAS: `1a` (não classificada) e `3` (sem policy de SELECT e fora da lista
    // nominal de deny-all). As duas juntas são o desenho: classificar não basta, e ter
    // policy não basta — a tabela nova tem de passar pelas duas perguntas.
    sql: `create table public._sabotagem_f48_nao_classificada (x int);`,
    prova: {
      sql: `select to_regclass('public._sabotagem_f48_nao_classificada') is not null`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-policy-volta-a-ser-sempre-verdadeira',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-sempre-verdadeiro',
    derruba: ['5', '6a-quater', '16a'],
    porque:
      'Uma policy de leitura volta a `using (true)` — o modelo de nível único que as 0059→0107 desmontaram policy por policy. Com uma empresa isso já apagava o piso de perfil ATIVO da 0070 (F72, 10/12/2026: o piso saiu das 19 e a `6a` deixou de ficar vermelha aqui — a trava que acusa agora é a `6a-quater`, o texto exato do recorte, e a `16a`, que não acha o termo); com duas, é o vazamento entre inquilinos na forma mais direta que existe.',
    sql: `alter policy "leitura operador" on public.motivos using (true);`,
    prova: {
      sql: `select coalesce(qual, '') = 'true' from pg_policies
             where schemaname = 'public' and tablename = 'motivos'
               and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.motivos' }],
  },
  {
    id: 'catalogo-force-row-level-security-ligado',
    roteiro: 'catalogo_policies.sql',
    classe: 'guarda-neutralizada',
    derruba: ['4-bis'],
    porque:
      'R-ACC-29 desobedecida: `force row level security` faz a RLS valer também para o DONO, e o sistema conta com o contrário em dois lugares independentes — a recursão de `papel_atual()` em `profiles` (42P17 em toda leitura, para todo mundo) e as escritas fora de policy de `aplicar_movimentacao` e do gatilho da 0051. A regra existia desde a 0070 e NENHUMA asserção conferia se estava sendo cumprida.',
    sql: `alter table public.motivos force row level security;`,
    prova: {
      sql: `select relforcerowsecurity from pg_class where oid = 'public.motivos'::regclass`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-tabela-nova-na-publication-do-realtime',
    roteiro: 'catalogo_policies.sql',
    classe: 'superficie-nao-enumerada',
    derruba: ['9a'],
    porque:
      'Uma tabela entra na publication `supabase_realtime` e passa a empurrar cada linha alterada para quem estiver inscrito. Era a única superfície de LEITURA sem inventário nenhum no repositório — nem no tripwire do viewer, nem em papeis_rls.sql —, e na virada multiempresa é um canal direto entre inquilinos.',
    sql: `alter publication supabase_realtime add table public.ativos;`,
    prova: {
      sql: `select exists (select 1 from pg_publication_tables
                            where pubname = 'supabase_realtime'
                              and schemaname = 'public' and tablename = 'ativos')`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-storage-decide-so-por-bucket',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-sem-acesso',
    derruba: ['7'],
    porque:
      'A policy de leitura do bucket `termos` volta a decidir SÓ por `bucket_id`. Não é hipótese: é o predicado que a 0070 encontrou no ar e substituiu, e a reversão dele está escrita na própria migration (0070:137). O furo que ele deixava está em 0070:202-207 — quem foi DESATIVADO continuava conseguindo `createSignedUrl` de qualquer .docx enquanto o token vivia, e o .docx traz nome do colaborador, setor e patrimônios.',
    sql: `alter policy "termos leitura operador" on storage.objects
  using (bucket_id = 'termos');`,
    prova: {
      // F72B: a prova de antes (`not ilike '%papel_atual%'`) dava 't' com ou sem a mutação desde a F72 (o piso saiu da policy).
      // Agora prova o que a mutação tira: a decisão pelo registro do termo (`pode_ler_arquivo_termo`).
      sql: `select coalesce(qual, '') not like '%pode_ler_arquivo_termo%' from pg_policies
             where schemaname = 'storage' and tablename = 'objects'
               and policyname = 'termos leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'termos leitura operador', tabela: 'storage.objects' }],
  },
  {
    id: 'catalogo-security-definer-nova-nao-classificada',
    roteiro: 'catalogo_secdef.sql',
    classe: 'catalogo-nao-enumerado',
    derruba: ['1a'],
    porque:
      'Uma função `security definer` nasce e ninguém decide que ela deve existir. Cada uma delas roda com o privilégio do DONO e IGNORA a RLS das tabelas que lê e escreve: é a superfície mais concentrada de poder do banco, e até a F48 uma função nova entrava nela sem nada no repositório se mexer.',
    // O `revoke` faz parte da mutação DE PROPÓSITO: sem ele a função nasceria com o
    // EXECUTE default de PUBLIC e derrubaria também a asserção 4, misturando dois fatos.
    // Com ele, esta mutação isola exatamente um: "não classificada".
    sql: `create function public.sabotagem_f48_definer() returns int
language sql security definer set search_path = public as $sab$ select 1 $sab$;
revoke all on function public.sabotagem_f48_definer() from public, anon;`,
    prova: {
      sql: `select prosecdef from pg_proc
             where oid = 'public.sabotagem_f48_definer()'::regprocedure`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-security-definer-com-search-path-solto',
    roteiro: 'catalogo_secdef.sql',
    classe: 'guarda-neutralizada',
    derruba: ['3'],
    porque:
      'Uma `security definer` perde o `search_path` travado (R-ACC-13): quem controla o `search_path` da sessão planta um schema com uma função homônima, e a definer a executa com o privilégio do dono. `e_admin_na(uuid)` é o alvo certo para a demonstração — é ela que as RPCs de gestão e o cargo por empresa consultam (a `e_admin()` sem empresa saiu na 0258).',
    sql: `alter function public.e_admin_na(uuid) reset search_path;`,
    prova: {
      sql: `select proconfig is null from pg_proc
             where oid = 'public.e_admin_na(uuid)'::regprocedure`,
      espera: 't',
    },
  },
  {
    id: 'catalogo-security-definer-executavel-por-anon',
    roteiro: 'catalogo_secdef.sql',
    classe: 'grant-devolvido',
    derruba: ['4a'],
    porque:
      'Uma `security definer` volta a ser executável pela chave pública, sem sessão nenhuma, por `/rest/v1/rpc/*`. `papel_na_empresa(uuid)` é o alvo mais eloquente: ela lê `membros` como o DONO, então um `anon` com EXECUTE consulta o cargo de quem quiser em qualquer empresa. O default do Postgres é EXECUTE para PUBLIC — função nova nasce aberta, e é o revoke que a fecha; o que faltava não era revogar, era SER OBRIGADO a revogar.',
    sql: `grant execute on function public.papel_na_empresa(uuid) to anon;`,
    prova: {
      sql: `select has_function_privilege('anon', 'public.papel_na_empresa(uuid)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
]


// =============================================================================
// F52 — as guardas de escopo NO-OP (migration 0132)
// =============================================================================
// ⚠ A DIFICULDADE PRÓPRIA DESTA FAMÍLIA, e por que ela é escrita assim.
//
// Uma guarda que devolve `true` é INDETECTÁVEL POR EFEITO, por definição: remover a
// chamada a `mesmo_escopo_de_gestao` de dentro de `exigir_gestao_de` não muda resultado
// nenhum, porque a função só sabe dizer "sim". Um injetor ingênuo concluiria daí que o
// roteiro é fraco — e estaria errado: não há efeito a detectar.
//
// A saída é mutar nos DOIS eixos, e cada um cobre o que o outro não vê:
//   · PRESENÇA — remover a chamada. O que cai é a asserção que lê `pg_get_functiondef` e
//     exige que o corpo CITE a guarda. É a única coisa observável hoje, e é o que impede a
//     guarda de sumir numa recriação futura (o mecanismo causal que a F51 documentou).
//   · EFEITO   — fazer a guarda devolver `false`. Aí o no-op deixa de ser no-op e TUDO que
//     depende dela tem de ficar vermelho. É a prova de que a guarda está mesmo NO CAMINHO
//     das cinco RPCs, e não pendurada num ramo que ninguém percorre.
//
// Sem o segundo eixo, a fase teria entregue uma condição que talvez nem executasse.
/** @type {Mutacao[]} */
const F52_GUARDAS = [
  {
    id: 'f52-escopo-de-gestao-some-do-corpo',
    roteiro: 'cargo_dev.sql',
    classe: 'guarda-removida',
    derruba: ['7c'],
    porque:
      'Remove a chamada a `mesmo_escopo_de_gestao` de dentro de `exigir_gestao_de` — a guarda de pertencimento das CINCO RPCs de conta. É a forma REALISTA de o defeito nascer: a RPC é recriada em cadeia, e o método de mudá-la sempre foi copiar o corpo e editar o trecho novo. Uma condição de quatro linhas se perde numa recriação sem que roteiro nenhum de comportamento acuse, porque hoje ela não tem efeito.',
    // F67 (13/11/2026): a forma por empresa (0189) — a guarda deixou de ser no-op (o alvo é membro DESTA empresa).
    sql: mutarFuncao(
      'public.exigir_gestao_de(uuid, uuid, public.papel_usuario)',
      `  if not public.mesmo_escopo_de_gestao(p_empresa, p_alvo) then
    raise exception 'Este usuário não pertence a esta empresa.' using errcode = '42501';
  end if;`,
      `  ${MARCA}
  -- (a guarda de pertencimento foi removida daqui)`,
      'f52-escopo-de-gestao-some-do-corpo',
    ),
    // ⚠ A SONDA MIRA A CHAMADA, NÃO O NOME. `pg_get_functiondef` devolve o corpo COM os
    // comentários, e o comentário que a 0132 escreveu em volta da guarda CITA o nome —
    // uma sonda por nome cru diria que a mutação "não pegou" quando ela pegou.
    prova: {
      sql: `select pg_get_functiondef('public.exigir_gestao_de(uuid, uuid, public.papel_usuario)'::regprocedure)
              not like '%not public.mesmo_escopo_de_gestao(p_empresa, p_alvo)%'`,
      espera: 't',
    },
  },
  {
    id: 'f52-escopo-de-gestao-passa-a-recusar',
    roteiro: 'cargo_dev.sql',
    classe: 'no-op-deixou-de-ser-no-op',
    derruba: ['7a', '7j'],
    porque:
      'O eixo do EFEITO: faz `mesmo_escopo_de_gestao` devolver `false`. Se a guarda estiver mesmo no caminho das cinco RPCs, o cenário que ACEITA O LEGÍTIMO (7a) e o par positivo de `definir_vinculos_usuario` (7j) têm de ficar vermelhos. Se ficarem verdes, a condição foi escrita mas não é percorrida — que é o modo de falha silenciosa desta fase inteira.',
    // F67 (13/11/2026): a forma por empresa (0189): o pertencimento real — a mutação a faz responder "não" sempre.
    sql: mutarFuncaoSemReplace(
      'public.mesmo_escopo_de_gestao(uuid, uuid)',
      '  select p_empresa is not null\n',
      `  select false and p_empresa is not null  ${MARCA}\n`,
      'f52-escopo-de-gestao-passa-a-recusar',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.mesmo_escopo_de_gestao(uuid, uuid)'::regprocedure)
              like '%select false and p_empresa%'`,
      espera: 't',
    },
  },
  // RETIRADA na F69B (04/12/2026): 'f52-admin-ativo-volta-a-igualdade-crua' (derrubava 7f/7i de cargo_dev.sql). O defeito que ela
  // imitava — trocar `coalesce(p_escopo, empresa_legada())` por igualdade crua — deixou de existir: a 0227 tirou o default e a
  // legada, e o escopo NULL é `false` POR DESENHO (`p_escopo is not null and exists (…)`). Tirar a igualdade ou o `is not null`
  // não muda resultado nenhum (NULL = NULL é NULL, o exists dá false): a mutação seria EQUIVALENTE, e equivalente não entra no lote.
  {
    id: 'f52-import-perde-a-guarda-de-filial',
    roteiro: 'import_fora_da_unidade.sql',
    classe: 'guarda-removida',
    derruba: ['5a-ter'],
    porque:
      'Remove `pode_escrever_filial(v_filial)` da orquestradora do import. Ela é a única das RPCs destrutivas que ficou de fora da varredura da 0064, recebe a filial do PAYLOAD e faz `delete from public.ativos where filial_id = v_filial` sem teto, dentro da janela que desarma a `guarda_acervo`. Hoje a condição é inerte (nível administrador escreve em toda filial), e é justamente por ser inerte que alguém a "simplificaria" por parecer redundante.',
    // F67 (13/11/2026): a forma por empresa (0190): a guarda é `pode_escrever_unidade(p_empresa, v_filial)`.
    sql: mutarFuncaoSemReplace(
      'public.importar_ativos_substituir(uuid, jsonb, text, jsonb, jsonb)',
      `  if not public.pode_escrever_unidade(p_empresa, v_filial) then
    raise exception 'Você não tem permissão de escrita na filial % — o import foi recusado.', v_filial
      using errcode = '42501';
  end if;`,
      `  ${MARCA}
  -- (a guarda de filial foi removida daqui)`,
      'f52-import-perde-a-guarda-de-filial',
    ),
    // ⚠ Mesma armadilha da anterior: o comentário da 0132 cita `pode_escrever_filial`
    // três vezes, então a sonda tem de mirar a CHAMADA.
    prova: {
      sql: `select pg_get_functiondef('public.importar_ativos_substituir(uuid, jsonb, text, jsonb, jsonb)'::regprocedure)
              not like '%not public.pode_escrever_unidade(p_empresa, v_filial)%'`,
      espera: 't',
    },
  },
  {
    id: 'f52-backup-do-import-aceita-qualquer-prefixo',
    roteiro: 'import_fora_da_unidade.sql',
    classe: 'guarda-afrouxada',
    derruba: ['2a'],
    porque:
      'Afrouxa a conferência de PREFIXO do backup do import: volta ao ritual de string que existia antes da fase, em que qualquer caminho não-vazio passava — inclusive o backup de OUTRA filial. O backup é a única rede embaixo de um DELETE sem teto.',
    sql: mutarFuncao(
      'public.import_validar_plano(jsonb, text, jsonb, smallint)',
      // F67B: a conferência da 0199 (forma nova, com a empresa da filial no prefixo) — `coalesce(…, false)`.
      "  if not coalesce(btrim(p_backup_path) like v_prefixo || '%', false) then",
      `  if false and not coalesce(btrim(p_backup_path) like v_prefixo || '%', false) then  ${MARCA}`,
      'f52-backup-do-import-aceita-qualquer-prefixo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_validar_plano(jsonb, text, jsonb, smallint)'::regprocedure)
              like '%if false and not coalesce(btrim(p_backup_path)%'`,
      espera: 't',
    },
  },
  {
    id: 'f52-import-volta-a-nao-conferir-confirmacao',
    roteiro: 'import_fora_da_unidade.sql',
    classe: 'guarda-removida',
    derruba: ['3a'],
    porque:
      'Remove a conferência da confirmação digitada de DENTRO da RPC. Volta ao estado anterior à fase, em que a confirmação parava na Server Action e quem chamasse `/rest/v1/rpc/importar_ativos_substituir` direto, com a anon key e o próprio JWT, pulava o campo inteiro.',
    sql: mutarFuncao(
      'public.import_validar_plano(jsonb, text, jsonb, smallint)',
      "  if upper(btrim(coalesce(v_confirmacao, ''))) <> upper(btrim(coalesce(v_filial_nome, ''))) then",
      `  if false then  ${MARCA}`,
      'f52-import-volta-a-nao-conferir-confirmacao',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_validar_plano(jsonb, text, jsonb, smallint)'::regprocedure)
              not like '%upper(btrim(coalesce(v_confirmacao%'`,
      espera: 't',
    },
  },
  {
    id: 'f52-import-perde-a-janela-de-idempotencia',
    roteiro: 'import_fora_da_unidade.sql',
    classe: 'guarda-removida',
    derruba: ['4a'],
    porque:
      'Remove a janela de 24 h por `arquivo_hash`. Sem ela, dois applies do mesmo arquivo passam — e o SEGUNDO apaga tudo o que o primeiro criou, com uuids novos e os termos destruídos. A coluna existe desde a 0031 com o comentário "idempotência" e nunca foi lida até esta fase.',
    sql: mutarFuncao(
      'public.import_validar_plano(jsonb, text, jsonb, smallint)',
      "  if v_hash <> '' and exists (",
      `  if false and v_hash <> '' and exists (  ${MARCA}`,
      'f52-import-perde-a-janela-de-idempotencia',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.import_validar_plano(jsonb, text, jsonb, smallint)'::regprocedure)
              like '%if false and v_hash%'`,
      espera: 't',
    },
  },
  {
    id: 'f52-mesa-perde-a-guarda-de-pertencimento',
    roteiro: 'conflito_filiais.sql',
    classe: 'guarda-removida',
    derruba: ['10b'],
    porque:
      'Remove `exigir_ativos_da_empresa(v_ids)` de `apagar_ativos_conflito_filiais`. É a MESMA classe da primeira mutação desta família, e no lugar mais perigoso: a mesa é a ÚNICA exceção à exclusividade do dev sobre exclusão de ativo, e a RPC é recriada em cadeia (0093 → 0098 → 0100 → 0132). A guarda foi extraída como função própria exatamente para que a chamada seja UMA linha que o diff denuncia se sumir.',
    // F67 (13/11/2026): a forma por empresa (0191) — a guarda recebe a empresa e deixou de ser no-op.
    sql: mutarFuncao(
      RPC_CONFLITO,
      '  perform public.exigir_ativos_da_empresa(p_empresa, v_ids);',
      `  ${MARCA}
  -- (a guarda de pertencimento foi removida daqui)`,
      'f52-mesa-perde-a-guarda-de-pertencimento',
    ),
    prova: {
      sql: `select pg_get_functiondef('${RPC_CONFLITO}'::regprocedure)
              not like '%perform public.exigir_ativos_da_empresa(p_empresa, v_ids)%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F53 — a ORDEM TOTAL de `movimentacoes` (coluna `ordem`, migrations 0133/0134)
// =============================================================================
// ⚠ AS TRÊS TRAVAS NOVAS DA FASE, NA ORDEM DO PLANO (D3/D4/D7). Cada uma reverte a
// migration 0134 num objeto por vez, resolvida pelo corpo VIGENTE — nunca colada —
// porque `rel_estoque_asof` e `aplicar_movimentacao` já foram recriadas por essa
// migration e continuarão sendo recriadas por qualquer fase futura que as toque.
//
// As duas primeiras miram o roteiro `asof_desempate.sql`, que outro agente está
// estendendo EM PARALELO com os rótulos 3a/3b/3c/4a/4b/5a/6a/7a/10a/10b/10c — os
// rótulos usados aqui (`3a`, `4c`, `6a`) existem nele quando o injetor rodar.
//
// ⚠ REANCORADAS NA F60 (16/09/2026) — `3a` e `6a`, não a `4c`. A `0143` criou o as-of com
// NOME NOVO (`rel_estoque_asof_filiais(smallint[], date)`), reescrito por lateral ancorada em
// `ativos`, e a `0145` derruba o velho. Sem a reancoragem as duas continuariam passando NA MESA
// — `corpoVigente` não conhece `drop` e seguiria achando o corpo da `0134` — e no banco do CI
// virariam `create or replace` de uma função que ninguém mais chama: aplicariam, a sonda diria
// "pegou", e o roteiro, que agora só lê a função nova, ficaria verde. "NÃO detectada" para uma
// asserção que está certa. A régua trocada é a MESMA (`data desc, ordem desc` → a velha por
// `id`; → a pura por `ordem`), só que no `order by` da lateral `u`, onde ela mora agora; os
// rótulos que caem são os mesmos. A `4c` mira `aplicar_movimentacao`, que a F60 não tocou.
/** @type {Mutacao[]} */
const F53_ORDEM = [
  {
    id: 'f53-asof-volta-ao-desempate-por-id',
    roteiro: 'asof_desempate.sql',
    classe: 'desempate-de-ordem-vira-uuid',
    derruba: ['3a'],
    porque:
      'Reverte a lateral `u` de rel_estoque_asof_filiais (até a F60, o CTE `ult` de rel_estoque_asof) ao desempate antigo por `id` (uuid sorteado), tirando `ordem` da régua. É o mesmo cara-ou-coroa que a 0054 tentou consertar com `(tipo=\'ajuste\') desc` e que a F53 mediu errando o ajuste em 643 dos 1270 pares compra+ajuste empatados de produção.',
    // `created_at` entra na régua velha ANTES do `id`, como na 0054: em 3a a compra e o ajuste
    // nascem na MESMA transação (o mesmo `now()`), então o empate chega ao `id` — e o arranjo de
    // ids fixos do roteiro (alto na compra, baixo no ajuste) faz a régua velha errar SEMPRE.
    sql: mutarFuncaoSemReplace(
      'public.rel_estoque_asof_filiais(smallint[], date)',
      'order by m.data desc, m.ordem desc',
      'order by m.data desc, m.created_at desc, m.id desc',
      'f53-asof-volta-ao-desempate-por-id',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_estoque_asof_filiais(smallint[], date)'::regprocedure)
              like '%m.data desc, m.created_at desc, m.id desc%'`,
      espera: 't',
    },
  },
  {
    id: 'f53-trava-do-estorno-volta-ao-uuid',
    roteiro: 'asof_desempate.sql',
    classe: 'desempate-de-ordem-vira-uuid',
    // ⚠ `4c`, e NÃO `4a` — medido, não deduzido. A Sabotagem C desta fase aplicou esta
    // mutação contra o roteiro e `4a`/`4b` continuaram VERDES: eles montam a saída e a
    // devolução com `created_at` DISTINTOS (10:00 e 10:01), e sobre `created_at` distinto
    // as duas réguas concordam SEMPRE. `4a` prova que a trava funciona; ele não prova nada
    // sobre QUAL régua ela usa. `4c` (e o par positivo `4d`) foram escritos por causa
    // disto: eles montam o empate de `created_at` do import, com uuid ALTO na compra e
    // BAIXO no ajuste, que é o único arranjo em que as duas réguas dão respostas
    // diferentes. Apontar `4a` aqui teria feito o injetor reportar "não detectada" — o
    // diagnóstico errado, acusando de fraca uma asserção que está certa.
    derruba: ['4c'],
    // Reauditoria de 18/09, passo 4 (0150, item AG): o ramo de estorno saiu de
    // `aplicar_movimentacao` para `movimentacao_estornar`, e a trava foi junto, byte a byte.
    // A mutação foi REAPONTADA no mesmo commit da migration — `id`, roteiro e rótulo não
    // mudam, porque o comportamento que `4c` prova não mudou de lugar para quem o observa.
    porque:
      'A trava do estorno (hoje em movimentacao_estornar, o ramo de estorno de aplicar_movimentacao) volta a comparar `(created_at, id)`. Nos 643 ativos de produção em que `created_at` empata, o uuid aleatório decide de novo qual é "a última movimentação efetiva" — e nesses casos a régua velha aceita estornar a COMPRA de abertura de 2024 em vez do ajuste de 2026, o sorteio exato que a D4 do PLAN-F53 mediu (643 de 643 apontando o ajuste com `ordem`, 0 de 643 sem ela).',
    sql: mutarFuncao(
      'public.movimentacao_estornar(public.movimentacoes, public.ativos)',
      '(m.created_at, m.ordem) > (v_orig.created_at, v_orig.ordem)',
      '(m.created_at, m.id) > (v_orig.created_at, v_orig.id)',
      'f53-trava-do-estorno-volta-ao-uuid',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_estornar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%(m.created_at, m.id) > (v_orig.created_at, v_orig.id)%'`,
      espera: 't',
    },
  },
  {
    id: 'f53-asof-passa-a-ordenar-so-por-ordem',
    roteiro: 'asof_desempate.sql',
    classe: 'regua-as-of-perde-a-data',
    derruba: ['6a'],
    porque:
      'Tira `data desc` da frente do `order by` da lateral `u` de rel_estoque_asof_filiais (até a F60, o CTE `ult` de rel_estoque_asof) e deixa só `ordem desc` — a régua PURA que a D3 do PLAN-F53 recusou por escrito: uma movimentação retroativa lançada amanhã ganharia `ordem` maior e passaria a vencer o as-of de um período em que ela não era a verdade (63,7% do acervo de produção é retroativo).',
    // ⚠ SÓ 6a, DE PROPÓSITO — é a única asserção que distingue a régua mista
    // (`data desc, ordem desc`) da pura (`ordem desc`). Sobre o acervo de hoje as
    // duas concordam (o backfill tem `data` como primeira componente do rank), então
    // 3a/3b/3c continuam ✓ com esta mutação — não é lacuna, é a linha exata que o
    // PLAN-F53 traçou entre as duas réguas.
    //
    // A sonda procura `order by m.ordem desc`, que o corpo original NÃO contém (lá o `order
    // by` começa por `m.data`) e que só existe depois da troca — o `like` não casa por acaso.
    sql: mutarFuncaoSemReplace(
      'public.rel_estoque_asof_filiais(smallint[], date)',
      'order by m.data desc, m.ordem desc',
      'order by m.ordem desc',
      'f53-asof-passa-a-ordenar-so-por-ordem',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_estoque_asof_filiais(smallint[], date)'::regprocedure)
              like '%order by m.ordem desc%'`,
      espera: 't',
    },
  },
]

/**
 * F54 — A RESTAURAÇÃO. As quebras que `supabase/tests/restauracao.sql` tem de acusar.
 *
 * As três primeiras são as ARMADILHAS que a ata 1 da F53 deixou de herança e que a F54
 * pagou. Elas não são hipóteses: as duas primeiras descrevem o estado do banco ANTES da
 * `0133`, e voltar a ele em silêncio é exatamente o risco que o roteiro existe para
 * cobrir. A quarta vigia a PREMISSA da Decisão 7 — se o trigger deixar de inserir
 * `pendencias_item`, a razão de desligá-lo evapora, e quem descobre isso tem de ser o
 * injetor, não uma restauração de verdade num dia ruim.
 */
/** @type {Mutacao[]} */
const F54_RESTAURACAO = [
  {
    id: 'ordem-deixa-de-ser-generated-always',
    roteiro: 'restauracao.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2a'],
    porque:
      'Troca a identidade ALWAYS de movimentacoes.ordem por BY DEFAULT. Parece inofensivo — o INSERT do restaurador passa a funcionar sem o overriding system value —, e e por isso que e perigoso: some a recusa que hoje avisa alto e cedo que a coluna e derivada, e um caminho de escrita qualquer passa a poder escolher a propria posicao na ordem total do historico.',
    sql: 'alter table public.movimentacoes alter column ordem set generated by default;',
    prova: {
      sql: "select attidentity = 'd' from pg_attribute where attrelid = 'public.movimentacoes'::regclass and attname = 'ordem'",
      espera: 't',
    },
  },
  {
    id: 'indice-unico-da-ordem-sumiu',
    roteiro: 'restauracao.sql',
    classe: 'trava-removida',
    derruba: ['2c'],
    porque:
      'Derruba o indice unico da ordem. E ele que transforma "esqueci o setval" num erro na hora da PROXIMA movimentacao; sem ele, duas movimentacoes passam a poder ocupar a mesma posicao da ordem total, e o desempate que a F53 comprou volta a ser promessa em vez de garantia — sem nada ficar vermelho no caminho.',
    sql: 'drop index public.movimentacoes_ordem_uidx;',
    prova: {
      sql: "select count(*) = 0 from pg_class where relname = 'movimentacoes_ordem_uidx'",
      espera: 't',
    },
  },
  {
    id: 'guarda-acervo-aceita-forcado-fora-da-janela',
    roteiro: 'restauracao.sql',
    classe: 'guarda-neutralizada',
    derruba: ['5a'],
    porque:
      'Faz a guarda do acervo deixar passar forcado = true fora da janela do desenvolvedor. A marca de "correcao tecnica forcada" passa a ser gravavel por qualquer caminho de escrita — e ela e justamente o que distingue, na auditoria, o que o sistema derivou do que alguem impos a mao.',
    sql: mutarFuncao(
      'public.guarda_acervo()',
      "    if coalesce((to_jsonb(new) ->> 'forcado')::boolean, false) then",
      `    ${MARCA}
    if false and coalesce((to_jsonb(new) ->> 'forcado')::boolean, false) then`,
      'guarda-acervo-aceita-forcado-fora-da-janela',
    ),
    prova: {
      sql: "select pg_get_functiondef(p.oid) like '%if false and coalesce%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'guarda_acervo'",
      espera: 't',
    },
  },
  {
    id: 'trigger-para-de-abrir-pendencia-de-item',
    roteiro: 'restauracao.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['1b', '3c'],
    // Reauditoria de 18/09, passo 4 (0150, item AG): a abertura da pendência de item saiu de
    // `aplicar_movimentacao` para `movimentacao_abrir_pendencias_item`, com `new` renomeado
    // para `p_mov`. REAPONTADA no mesmo commit da migration — sem isto, o `trocarNoCorpo`
    // lançaria no carregamento deste módulo e derrubaria o catálogo inteiro. A premissa da
    // Decisão 7 da F54 continua valendo: é o GATILHO (por meio da auxiliar) que insere.
    porque:
      'Faz o gatilho de movimentacao parar de abrir pendencia de item na devolucao com itens faltantes (a porta de pendencia de item, movimentacao_abrir_pendencias_item). Some a pendencia que a mesa de /pendencias consome — e, para a F54, some a PREMISSA da Decisao 7: e porque o trigger insere pendencia que restaurar com ele ligado DUPLICA a linha que o backup ja traz. Se a premissa mudar, o desenho do restaurador precisa ser reavaliado.',
    sql: mutarFuncao(
      'public.movimentacao_abrir_pendencias_item(public.movimentacoes, public.ativos)',
      "  if p_mov.tipo = 'devolucao' and coalesce(cardinality(p_mov.itens_faltantes), 0) > 0 then",
      `  ${MARCA}
  if false and p_mov.tipo = 'devolucao' and coalesce(cardinality(p_mov.itens_faltantes), 0) > 0 then`,
      'trigger-para-de-abrir-pendencia-de-item',
    ),
    prova: {
      sql: "select pg_get_functiondef(p.oid) like '%if false and p_mov.tipo%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'movimentacao_abrir_pendencias_item'",
      espera: 't',
    },
  },
]

// =============================================================================
// integridade_alarme.sql — as doze checagens e as duas portas (F55, 0138)
// =============================================================================
// A F55 tirou o SQL das doze de dentro de `dev_checagens_integridade` e o pôs em
// `checagens_integridade_nucleo`, com DUAS portas por cima: a da /dev (guarda
// `e_dev`) e `checagens_integridade_resumo` (guarda `papel_atual() is not null`,
// e só `(chave, total)`). O alarme agendado lê a segunda todo dia com uma conta
// de cargo `consulta`, e o corpo da issue que ele abre nasce dela.
//
// As quatro quebras abaixo são as que transformariam o alarme numa decoração:
// uma checagem que some do núcleo, um resumo alcançável sem sessão, um resumo
// que devolve amostra, e o rótulo do ambiente alcançável por quem tem sessão.
// NENHUMA delas quebra `lint`, `build` ou `tsc` — só o roteiro as vê.
/** @type {Mutacao[]} */
const F55_INTEGRIDADE = [
  {
    id: 'nucleo-perde-uma-checagem',
    roteiro: 'integridade_alarme.sql',
    classe: 'checagem-cega',
    // ⚠ `11a`, e NÃO `11`/`estrutura` — o injetor corrigiu a primeira escrita.
    // O roteiro rotula os cenários com letra (`11a` mede o delta +1, `11b` a
    // volta), e `estrutura` conta os blocos `return query`, que esta mutação NÃO
    // muda: ela deixa o bloco no lugar e mata o predicado. É justamente a forma
    // silenciosa que interessa — a checagem responde, responde ZERO, e o alarme
    // fica verde sobre uma corrupção que existe.
    derruba: ['11a'],
    porque:
      'Faz o nucleo parar de contar reserva_aberta: o bloco continua la, mas o predicado nunca casa. E a falha mais silenciosa que uma checagem pode ter — ela responde, responde ZERO, e o alarme fica verde sobre uma corrupcao que existe. O roteiro planta uma reserva em aberto e exige o delta +1; sem o predicado, o delta e zero.',
    sql: mutarFuncao(
      'public.checagens_integridade_nucleo()',
      '     where l.chamado is not null\n     group by i.nome, f.nome, l.chamado',
      `     where l.chamado is not null and false ${MARCA}\n     group by i.nome, f.nome, l.chamado`,
      'nucleo-perde-uma-checagem',
    ),
    prova: {
      sql: "select pg_get_functiondef(p.oid) like '%l.chamado is not null and false%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'checagens_integridade_nucleo'",
      espera: 't',
    },
  },
  {
    id: 'resumo-de-integridade-alcancavel-por-anon',
    roteiro: 'integridade_alarme.sql',
    classe: 'superficie-publica',
    // ⚠ `b2c`, e NÃO `b2a` — o injetor corrigiu a primeira escrita, e o motivo é
    // o entregável. Com o grant de volta, `anon` AINDA leva 42501: só que da
    // guarda interna, não da falta de privilégio. Os dois caminhos dão o mesmo
    // sqlstate, e `b2a` continuava verde. A asserção `b2c` foi ACRESCENTADA ao
    // roteiro por causa desta mutação, e olha a SUPERFÍCIE (`has_function_privilege`),
    // que é o que muda.
    derruba: ['b2c'],
    porque:
      'Devolve a anon o EXECUTE do resumo de integridade. Com a chave publica, qualquer um passaria a ler as contagens das doze checagens por /rest/v1/rpc — quantos conflitos, quantos backups orfaos e quantos perfis sem conta a empresa tem, sem sessao nenhuma. E o mesmo furo que a assercao 4 do catalogo_secdef vigia no schema inteiro, aqui no objeto novo.',
    sql: 'grant execute on function public.checagens_integridade_resumo() to anon;',
    prova: {
      sql: "select has_function_privilege('anon', 'public.checagens_integridade_resumo()', 'execute')",
      espera: 't',
    },
  },
  {
    id: 'resumo-de-integridade-devolve-amostra',
    roteiro: 'integridade_alarme.sql',
    classe: 'vazamento-de-dado',
    derruba: ['b3'],
    porque:
      'Faz o resumo devolver TAMBEM a coluna amostra. E ela que carrega patrimonio, nome de pessoa e filial — e o resumo e justamente o que uma conta guardada num secret do GitHub le todo dia, e o que alimenta o corpo de uma issue do repositorio. A garantia "contagem, nunca linha de dado" vive nesta assinatura, e em nenhum outro lugar.',
    sql: [
      'drop function public.checagens_integridade_resumo();',
      'create or replace function public.checagens_integridade_resumo()',
      'returns table(chave text, total bigint, amostra text[])',
      'language plpgsql stable security definer set search_path = public',
      `as ${CIFRAO}mut${CIFRAO}`,
      'begin',
      '  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then',
      "    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';",
      '  end if;',
      '  return query select n.chave, n.total, n.amostra from public.checagens_integridade_nucleo() n;',
      'end;',
      `${CIFRAO}mut${CIFRAO};`,
      'revoke all on function public.checagens_integridade_resumo() from public, anon, service_role;',
      'grant execute on function public.checagens_integridade_resumo() to authenticated;',
    ].join('\n'),
    prova: {
      sql: "select pg_get_function_result(p.oid) ilike '%amostra%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'checagens_integridade_resumo'",
      espera: 't',
    },
  },
  {
    id: 'rotulo-de-ambiente-alcancavel-por-authenticated',
    roteiro: 'integridade_alarme.sql',
    classe: 'superficie-publica',
    // ⚠ `c4`, e NÃO `C` — mesma lição. `c1`..`c3` medem o VALOR devolvido, que
    // não muda com o grant; a asserção `c4` foi ACRESCENTADA ao roteiro por causa
    // desta mutação e mede QUEM ALCANÇA a função.
    derruba: ['c4'],
    porque:
      'Devolve a authenticated o EXECUTE do rotulo de ambiente. Ele existe para o env-guard confirmar, do lado do BANCO, que a base e a de desenvolvimento — e por isso e alcancavel so pela service_role, o mesmo privilegio de resetar_dados_ficticios. Aberto a qualquer logado, ele vira uma dica de infraestrutura que a API entrega a quem so deveria ler acervo.',
    sql: 'grant execute on function public.rotulo_de_ambiente() to authenticated;',
    prova: {
      sql: "select has_function_privilege('authenticated', 'public.rotulo_de_ambiente()', 'execute')",
      espera: 't',
    },
  },
]

// =============================================================================
// vocabulario_import.sql — o vocabulário do import vira dado (F56 · Frente D)
// =============================================================================
// As DUAS mecânicas que fecham a ambiguidade da Decisão 2 (PLAN-F56.md): o gatilho
// da diagonal nome×apelido, e o índice único nome×nome. As duas quebras imitam o
// mesmo defeito de fundo — "duas linhas do vocabulário passam a apontar para a
// mesma unidade, e nada no banco avisa" —, cada uma por um mecanismo diferente.
/** @type {Mutacao[]} */
const F56_VOCABULARIO = [
  {
    id: 'vocabulario-perde-a-guarda-de-ambiguidade',
    roteiro: 'vocabulario_import.sql',
    classe: 'guarda-removida',
    derruba: ['6a'],
    porque:
      'Derruba o gatilho que barra apelido igual ao NOME de outra filial. Sem ele, dois vocabularios validos e ambiguos coexistem: quem digita na coluna Site o nome de uma filial deixa de saber se a linha e dessa filial ou de OUTRA que cadastrou o mesmo texto como apelido — a identidade da unidade, que a Decisao 2 desta fase existe para tornar univoca, volta a ser ambigua, calada.',
    sql: 'drop trigger unidades_apelidos_vocabulario_guarda on public.unidades_apelidos;',
    prova: {
      sql: "select count(*) = 0 from pg_trigger where tgname = 'unidades_apelidos_vocabulario_guarda'",
      espera: 't',
    },
  },
  {
    id: 'vocabulario-perde-o-indice-de-nome-unico',
    roteiro: 'vocabulario_import.sql',
    classe: 'trava-removida',
    derruba: ['6e'],
    porque:
      'Derruba o indice unico que impede duas filiais com o mesmo nome normalizado. Sem ele, renomear uma filial para o nome (so com caixa ou acento diferentes) de outra ja existente passa limpo, e o import de startup fica sem saber para qual das duas uma linha do CSV pertence — a mesma ambiguidade nome×nome que a Decisao 2 fecha, agora sem a trava que a fecha.',
    sql: 'drop index public.filiais_nome_chave_uidx;',
    prova: {
      sql: "select count(*) = 0 from pg_class where relname = 'filiais_nome_chave_uidx'",
      espera: 't',
    },
  },
]

// =============================================================================
// F59 — A DOUTRINA DO PREDICADO (16/09/2026)
// =============================================================================
// Uma quebra por rótulo do bloco 4 de `catalogo_policies.sql`. Sem elas, as asserções
// 10a–14 seriam documento: nasceram verdes (o censo mediu zero policy fora da régua), e
// só uma mutação prova que cada uma sabe ficar VERMELHA no banco de verdade do CI.
//
// A classe de defeito de fundo é uma só — a virada multiempresa escreve o predicado de
// tenant na forma que roda POR LINHA e nada acusa —, e cada entrada imita um disfarce
// dela: a função recebendo a coluna (11a), a função sem argumento solta (12), a leitura
// de tabela ou a junta com a linha num sub-select (13a/13b), o `array (select …)` sobre
// função que não devolve conjunto (14), a policy nova que escapa do universo julgado
// (10a/10b), o nó que o analisador não sabe ler (10c) e a exceção que sobrevive ao
// conserto (11b).
//
// ⚠ Os `alter policy` partem do texto VIVO de cada policy (migrations 0063/0070) e só
// ACRESCENTAM o disfarce em conjunção — o recorte `empresa_id = any (array (select public.empresas_do_membro()))`
// fica (F72, 10/12/2026: era o piso `papel_atual()` até as 0249–0253 o tirarem das 19), para que a quebra
// derrube o rótulo da doutrina e não um rótulo vizinho por acidente.
/** @type {Mutacao[]} */
const F59_DOUTRINA = [
  {
    id: 'doutrina-policy-renomeada-escapa-do-universo',
    roteiro: 'catalogo_policies.sql',
    classe: 'universo-nao-julgado',
    derruba: ['10a', '10b'],
    porque:
      'Uma policy de public muda de nome (ou nasce) sem passar pelo universo congelado. A trava de mesa e o catálogo deixariam de julgar o mesmo conjunto — a mesa lê o replay das migrations, o banco lê pg_policies — e uma policy fora do universo seria julgada por um lado só, calada.',
    sql: `alter policy "admin apaga" on public.filiais rename to "admin apaga renomeada";`,
    prova: {
      sql: `select exists (select 1 from pg_policies
                       where schemaname = 'public' and tablename = 'filiais'
                         and policyname = 'admin apaga renomeada')`,
      espera: 't',
    },
    policies: [{ nome: 'admin apaga', tabela: 'public.filiais' }],
  },
  {
    id: 'doutrina-arvore-com-no-que-o-analisador-nao-le',
    roteiro: 'catalogo_policies.sql',
    classe: 'falha-fechada',
    derruba: ['10c'],
    porque:
      'O predicado ganha um agregado dentro de sub-select — um nó (AGGREF) que o analisador da árvore não sabe julgar. Sem a falha fechada, as regras R1–R3 simplesmente não o veriam, e o predicado passaria por não ser entendido, que é o pior jeito de passar.',
    sql: `alter policy "leitura operador" on public.motivos
  using (empresa_id = any (array (select public.empresas_do_membro())) and (select count(*) from generate_series(1, 1)) = 1);`,
    prova: {
      sql: `select coalesce(qual, '') ilike '%count(%' from pg_policies
             where schemaname = 'public' and tablename = 'motivos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.motivos' }],
  },
  {
    id: 'doutrina-leitura-passa-a-linha-para-funcao',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-por-linha',
    derruba: ['11a'],
    porque:
      'A policy de LEITURA de ativos ganha uma função security definer que recebe a coluna da linha — exatamente o e_membro(empresa_id) que a F66 poderia escrever. Roda uma vez por linha, em toda página de ativos, para todo usuário. É a quebra central que a doutrina existe para impedir.',
    sql: `alter policy "leitura operador" on public.ativos
  using (empresa_id = any (array (select public.empresas_do_membro())) and public.pode_escrever_filial(filial_id));`,
    prova: {
      sql: `select coalesce(qual, '') like '%pode_escrever_filial(filial_id)%' from pg_policies
             where schemaname = 'public' and tablename = 'ativos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.ativos' }],
  },
  {
    id: 'doutrina-excecao-sobrevive-ao-conserto',
    roteiro: 'catalogo_policies.sql',
    classe: 'lista-que-apodrece',
    derruba: ['11b'],
    porque:
      'A policy de lançamento de item deixa de passar a linha para a coerência do estorno, e a exceção dela continua na lista. É assim que uma lista de exceções apodrece: a catraca que devia só encolher passaria a guardar uma licença sem dono, pronta para cobrir a próxima policy que alguém escrever com o mesmo nome.',
    // F66 (24/09/2026): a exceção de exemplo era a de `ativos / operador insere` (pode_escrever_filial), que SAIU da
    // lista na 0176 (a forma de pares). A catraca se prova agora com uma exceção PERMANENTE — a coerência do estorno —,
    // mantendo o termo de empresa e os pares da F66 no lugar (só a exceção some).
    sql: `alter policy "operador lanca" on public.lancamentos_item
  with check (empresa_id = any (array (select public.empresas_de_escrita()))
              and (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u));`,
    prova: {
      sql: `select coalesce(with_check, '') not like '%estorno_item_coerente%' from pg_policies
             where schemaname = 'public' and tablename = 'lancamentos_item' and policyname = 'operador lanca'`,
      espera: 't',
    },
    policies: [{ nome: 'operador lanca', tabela: 'public.lancamentos_item' }],
  },
  {
    id: 'doutrina-funcao-sem-argumento-solta',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-por-linha',
    derruba: ['12'],
    porque:
      'A policy de filiais ganha uma função sem argumento SEM o (select …) em volta (`e_plataforma()`, no lugar do antigo `e_admin()` da 0103, que a 0258 derrubou). Sem argumento, a função não depende da linha, mas solta ela é avaliada POR LINHA — o caso da 0103 que a 0107 teve de consertar em produção, com −45% de custo medido.',
    sql: `alter policy "admin apaga" on public.filiais
  using (empresa_id = any (array (select public.empresas_de_admin())) and public.e_plataforma());`,
    prova: {
      // Solta: `AND e_plataforma()` no catálogo, sem o `( SELECT … )` em volta.
      sql: `select coalesce(qual, '') ~ 'AND e_plataforma\\(\\)' from pg_policies
             where schemaname = 'public' and tablename = 'filiais' and policyname = 'admin apaga'`,
      espera: 't',
    },
    policies: [{ nome: 'admin apaga', tabela: 'public.filiais' }],
  },
  {
    id: 'doutrina-subselect-le-tabela',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-por-linha',
    derruba: ['13a'],
    porque:
      'A policy de kits ganha um exists que lê operador_filiais direto. Mesmo sem olhar a linha, a leitura de tabela no predicado é a porta pela qual a junta com a linha entra no passo seguinte — a doutrina manda a leitura morar DENTRO da função de conjunto, avaliada uma vez.',
    sql: `alter policy "leitura operador" on public.kits_modelos
  using (empresa_id = any (array (select public.empresas_do_membro()))
         and exists (select 1 from public.operador_filiais o where o.usuario_id = (select auth.uid())));`,
    prova: {
      sql: `select coalesce(qual, '') ilike '%operador_filiais%' from pg_policies
             where schemaname = 'public' and tablename = 'kits_modelos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.kits_modelos' }],
  },
  {
    id: 'doutrina-subselect-olha-a-linha',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-por-linha',
    derruba: ['13b'],
    porque:
      'A policy de itens ganha um sub-select que referencia a coluna da própria linha — correlacionado, reexecutado por linha. É a forma "auth.uid() in (select … where … = tabela.col)" que a documentação da Supabase manda reescrever, sem função nenhuma que a R1 pudesse acusar.',
    sql: `alter policy "leitura operador" on public.itens
  using (empresa_id = any (array (select public.empresas_do_membro())) and (select itens.id) is not null);`,
    prova: {
      sql: `select coalesce(qual, '') ilike '%select itens.id%' from pg_policies
             where schemaname = 'public' and tablename = 'itens' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.itens' }],
  },
  {
    id: 'doutrina-array-sobre-funcao-que-nao-devolve-conjunto',
    roteiro: 'catalogo_policies.sql',
    classe: 'erro-de-execucao',
    derruba: ['14'],
    porque:
      'A policy de profiles consome em array (select …) uma função que não devolve conjunto. Com auth.uid() é inofensivo; com a forma-alvo que a ficha herdou (→ uuid[]), array (select …) monta um array de uma dimensão a mais e ERRA no conjunto vazio e no NULL — a leitura de todo membro sem empresa cairia com erro. Nenhum teste de texto pega erro de execução; só o proretset.',
    sql: `alter policy "leitura operador" on public.profiles
  using (id = any (array (select auth.uid())));`,
    prova: {
      // F72B: a de antes (`ilike '%array(%'`) dava 't' também com `perfis_de_colegas()`; agora prova o `auth.uid()` que a mutação põe.
      sql: `select coalesce(qual, '') like '%uid()%' from pg_policies
             where schemaname = 'public' and tablename = 'profiles' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.profiles' }],
  },
]

// =============================================================================
// F60 — O RECORTE OBRIGATÓRIO DAS `rel_*` (16/09/2026)
// =============================================================================
// Uma quebra por rótulo do bloco 7 de `catalogo_secdef.sql` (7a–7g) e uma por cenário de
// COMPORTAMENTO que a fase escreveu e que o catálogo não enxerga (o transferido depois da data
// em `asof_desempate.sql`, a filial desativada em `f60_recorte.sql`). O bloco 7 nasceu VERDE
// contra a cadeia com a `0143`/`0145` — e asserção que nasce verde e nunca ficou vermelha é
// documento (a régua da F59). Só a mutação prova, no banco de verdade do CI, que cada uma sabe
// acordar.
//
// A classe de defeito de fundo é uma só — o relatório volta a devolver MAIS do que o recorte
// pede, ou passa a devolver OUTRA coisa —, e cada entrada imita um caminho dela:
//   · o disfarce textual do nulo-é-tudo voltando ao corpo (7c);
//   · uma `rel_*` nova que nasce sem recorte nenhum (7a/7b);
//   · o atributo que a forma exige, perdido (7d) — e o grant do visualizador, perdido (7e);
//   · a lista de exceções que apodrece (7f) ou que passa a cobrir quem não foi avaliado (7g);
//   · e as duas que mudam o NÚMERO sem mudar a forma, e que por isso só um cenário pega: o
//     pré-filtro pela filial de HOJE no as-of (11a) e o consolidado só das filiais ativas (2a).
//
// ⚠ AS DE CORPO passam por `mutarFuncaoSemReplace` — as sete `rel_*_filiais` nasceram com
// `create function` puro (ver o helper no topo). Nenhuma copia corpo: se a `0143` for sucedida
// por uma migration que mude o trecho, `trocarNoCorpo` reprova na mesa.
//
// ⚠ AS DE ATRIBUTO E DE GRANT miram funções DIFERENTES de propósito (7c no `mov_por_mes`, 7d
// no `frescor`, 7e no as-of): o bloco 7 julga o CONJUNTO das `rel_*`, e espalhar as quebras
// prova que ele não olha só para a primeira da lista. A 7e fica no as-of porque é o relatório
// que o visualizador por senha abre primeiro — é onde a perda do grant dói.
//
// ⚠ 7d POR `strict`, E NÃO POR `security definer` (PLAN-F60 §7.4): uma definer nova derrubaria
// junto a tabela-verdade do bloco 1 (`1a`, "não classificada") e o diagnóstico sairia misturado.
// `strict` é, das quatro propriedades, a única que não tem outra asserção no arquivo.
//
// ⚠ AS QUE CRIAM FUNÇÃO trazem o `revoke … from public, anon` e o `grant … to authenticated,
// service_role` DENTRO da mutação, pelo mesmo motivo da `catalogo-security-definer-nova-nao-
// classificada` (F48): sem eles a função nasceria com o EXECUTE default de PUBLIC e derrubaria
// também a 6a (e sem o grant, a 7e) — dois fatos numa quebra só.
/** @type {Mutacao[]} */
const F60_RECORTE = [
  {
    id: 'f60-recorte-volta-a-is-null-or',
    roteiro: 'catalogo_secdef.sql',
    classe: 'nulo-volta-a-ser-tudo',
    derruba: ['7c'],
    porque:
      'Uma rel_*_filiais é recriada com o recorte embrulhado em `(p_filiais is null or … = any (p_filiais))` — a forma velha, só que sobre a lista. O nome do parâmetro, o tipo, a ligação `= any` e os grants continuam certos (7a, 7b, 7d e 7e ficam verdes), e um chamador que perca a lista no caminho volta a receber o acervo inteiro de todas as filiais, sem erro — o fail-open que a F60 existe para matar, com cara de conserto.',
    // ⚠ A LIGAÇÃO `= any` FICA NO CORPO de propósito: é o disfarce que passa pela 7b (prova
    // POSITIVA) e só cai na 7c (a NEGATIVA textual). Tirar a ligação derrubaria a 7b junto e
    // não provaria que a 7c existe por conta própria.
    sql: mutarFuncaoSemReplace(
      'public.rel_mov_por_mes_filiais(smallint[], date, date)',
      '    and m.filial_id = any (p_filiais)',
      '    and (p_filiais is null or m.filial_id = any (p_filiais))',
      'f60-recorte-volta-a-is-null-or',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_mov_por_mes_filiais(smallint[], date, date)'::regprocedure)
              like '%p_filiais is null or m.filial_id = any (p_filiais)%'`,
      espera: 't',
    },
  },
  {
    id: 'f60-rel-nova-sem-recorte',
    roteiro: 'catalogo_secdef.sql',
    classe: 'rel-sem-recorte',
    derruba: ['7a', '7b'],
    porque:
      'Uma rel_* NOVA nasce do jeito certo em tudo que não é o recorte — invoker, stable, search_path fixo, sem anon, com authenticated e service_role — e lê movimentacoes de todas as filiais, sem parâmetro de filial nenhum. É o caminho mais provável de a regra voltar a ser opcional: a próxima função de relatório escrita às pressas, que o visualizador por senha alcançaria pelo client administrativo.',
    sql: `create function public.rel_sabotagem_f60_sem_recorte(p_ate date)
returns table (total bigint)
language sql stable security invoker set search_path = public as $sab$
  select count(*)::bigint from public.movimentacoes m where m.data <= p_ate;
$sab$;
revoke all on function public.rel_sabotagem_f60_sem_recorte(date) from public, anon;
grant execute on function public.rel_sabotagem_f60_sem_recorte(date) to authenticated, service_role;`,
    // A sonda prova as DUAS coisas que isolam o diagnóstico: a função existe E o
    // `service_role` a executa (com o grant, a 7e não cai junto).
    prova: {
      sql: `select has_function_privilege('service_role', 'public.rel_sabotagem_f60_sem_recorte(date)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f60-rel-vira-strict',
    roteiro: 'catalogo_secdef.sql',
    classe: 'atributo-da-forma-perdido',
    derruba: ['7d'],
    porque:
      'Uma rel_*_filiais vira `strict`. O efeito imediato parece inofensivo — NULL já dava zero linhas —, mas é mais uma diferença de texto e de atributo entre as oito sem ganho de plano enquanto houver `set search_path` (Decisão 1 do PLAN-F60), e é o primeiro passo do atalho "o banco que recuse o nulo", que tira a prova do vazio do corpo e a põe num atributo que ninguém lê.',
    sql: `alter function public.rel_frescor_itens_filiais(smallint[], date) strict;`,
    prova: {
      sql: `select proisstrict from pg_proc
             where oid = 'public.rel_frescor_itens_filiais(smallint[], date)'::regprocedure`,
      espera: 't',
    },
  },
  {
    id: 'f60-rel-perde-execute-do-service-role',
    roteiro: 'catalogo_secdef.sql',
    classe: 'grant-perdido',
    derruba: ['7e'],
    porque:
      'O as-of perde o EXECUTE do service_role. Para quem tem sessão nada muda — e é por isso que ninguém perceberia —, mas o visualizador por senha lê os relatórios pelo client administrativo (`resolverAcessoRelatorio`), e o relatório que ele abre primeiro passaria a falhar. A 6a só vigia o anon; sem a 7e, uma rel_* recriada por drop+create com o `revoke … from public, anon` de sempre e sem o `grant` perderia o visualizador em silêncio.',
    sql: `revoke execute on function public.rel_estoque_asof_filiais(smallint[], date) from service_role;`,
    prova: {
      sql: `select not has_function_privilege('service_role', 'public.rel_estoque_asof_filiais(smallint[], date)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f60-excecao-apodrece',
    roteiro: 'catalogo_secdef.sql',
    classe: 'lista-que-apodrece',
    derruba: ['7f'],
    porque:
      'rel_saldo_colaborador(uuid) deixa de existir e `k_excecoes_recorte` continua citando o nome. É assim que uma lista de exceções apodrece: a licença fica sem dono, pronta para cobrir a próxima função que alguém criar com o mesmo nome — que nasceria isenta de 7a/7b sem ninguém ter decidido nada.',
    // ⚠ `drop function`, e não `drop table`: a regra do bloco 5 do `mutacoes.test.mts` é sobre
    // o que PERDE DADO, e derrubar uma função de leitura não apaga linha nenhuma. Nada no banco
    // depende dela (nenhuma view; as chamadas moram em roteiro e no app).
    sql: `drop function public.rel_saldo_colaborador(uuid);`,
    prova: {
      sql: `select to_regprocedure('public.rel_saldo_colaborador(uuid)') is null`,
      espera: 't',
    },
  },
  {
    id: 'f60-excecao-ganha-overload',
    roteiro: 'catalogo_secdef.sql',
    classe: 'excecao-herdada-por-overload',
    derruba: ['7g'],
    porque:
      'Nasce um SEGUNDO rel_saldo_colaborador, com outra assinatura, que lê lancamentos_item de todas as filiais sem recorte nenhum. A exceção é por NOME: sem a 7g, o overload herdaria a isenção inteira de 7a/7b/7c sem ter sido avaliado — o achado CRÍTICO da revisão adversarial da trava, e a forma exata de um furo passar pela porta que a exceção legítima abriu.',
    // Invoker, stable, `search_path` fixo e com os dois grants: a quebra muda UM fato (o nome
    // ganha outra assinatura), e 7d/7e/6a continuam verdes — o diagnóstico cai só na 7g.
    sql: `create function public.rel_saldo_colaborador(p_incluir_zerados boolean)
returns table (item_id smallint, com_a_pessoa bigint)
language sql stable security invoker set search_path = public as $sab$
  select l.item_id, sum(l.quantidade)::bigint
    from public.lancamentos_item l
   where p_incluir_zerados or l.quantidade <> 0
   group by l.item_id;
$sab$;
revoke all on function public.rel_saldo_colaborador(boolean) from public, anon;
grant execute on function public.rel_saldo_colaborador(boolean) to authenticated, service_role;`,
    prova: {
      sql: `select count(*) = 2 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.prokind = 'f' and p.proname = 'rel_saldo_colaborador'`,
      espera: 't',
    },
  },
  {
    id: 'f60-asof-pre-filtra-pela-filial-de-hoje',
    roteiro: 'asof_desempate.sql',
    classe: 'recorte-sobre-a-filial-errada',
    derruba: ['11a'],
    porque:
      'O as-of ganha o pré-filtro óbvio para "cortar scan": `a.filial_id = any (p_filiais)` sobre `ativos`, que é a filial de HOJE. O ativo que estava na filial A na data e foi transferido para B depois some do relatório de A naquela data — e não aparece no de B, porque na data ele era de A. Some do passado. Nenhum número de hoje muda, a forma continua passando na trava (é mais uma conjunção direta), e só o cenário do transferido depois da data vê.',
    // ⚠ SÓ 11a. 11b (a data DEPOIS da transferência) e 11c (o consolidado, cuja lista contém
    // as duas filiais) continuam verdes com o pré-filtro — é exatamente por isso que o cenário
    // tem três rótulos: o defeito só aparece no passado da filial de ORIGEM.
    sql: mutarFuncaoSemReplace(
      'public.rel_estoque_asof_filiais(smallint[], date)',
      "  where e.status not in ('descartado', 'devolvido_fornecedor')",
      "  where a.filial_id = any (p_filiais)\n    and e.status not in ('descartado', 'devolvido_fornecedor')",
      'f60-asof-pre-filtra-pela-filial-de-hoje',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_estoque_asof_filiais(smallint[], date)'::regprocedure)
              like '%where a.filial_id = any (p_filiais)%'`,
      espera: 't',
    },
  },
  {
    id: 'f60-saldo-consolidado-so-das-ativas',
    roteiro: 'f60_recorte.sql',
    classe: 'consolidado-perde-a-desativada',
    derruba: ['2a'],
    porque:
      'O nível do total de rel_saldo_itens_filiais passa a somar só as filiais ATIVAS — o atalho de montar o consolidado com a lista de filiais que o app mostra, que esconde as desativadas. Em /itens o consolidado perde o estoque guardado em filial desativada, `estoqueForaDasColunas` vira 0 e a tela mente com o teste da função pura verde: o fato 9 da ordem, dentro do banco.',
    // ⚠ A TROCA É SÓ NO NÍVEL DO TOTAL, e isso é o ponto. O `grouping sets` de `tot` vira as
    // linhas por filial (intactas) + um ramo de total que filtra `filiais.ativo`. As linhas por
    // filial não mudam — a desativada continua com a coluna dela —, então o cenário cai pela
    // EMENDA e não por uma linha sumida:
    //   · 2a (lista de TODAS) cai: total 5 em vez de 12, e o fora das colunas vira 0;
    //   · 2b (lista só das ATIVAS) fica verde: com as ativas o filtro não muda nada — é a
    //     variante que prova que a 2a mede a desativada;
    //   · 3a/4a/4b ficam verdes: as filiais do chamado cruzado são ativas.
    // `atrel` não é tocado: a desativada do cenário não tem reserva, e mexer nele só alargaria
    // a quebra sem derrubar rótulo nenhum a mais.
    sql: mutarFuncaoSemReplace(
      'public.rel_saldo_itens_filiais(smallint[], date)',
      'group by grouping sets ((item_id, filial_id), (item_id))',
      `group by item_id, filial_id
    union all
    select item_id, null::smallint,
           sum(case tipo when 'entrada' then quantidade
                         when 'ajuste'  then quantidade else 0 end),
           sum(case tipo when 'saida'   then quantidade
                         when 'retorno' then -quantidade else 0 end)
    from rows
    where filial_id in (select f.id from public.filiais f where f.ativo)
    group by item_id`,
      'f60-saldo-consolidado-so-das-ativas',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_saldo_itens_filiais(smallint[], date)'::regprocedure)
              like '%where filial_id in (select f.id from public.filiais f where f.ativo)%'`,
      espera: 't',
    },
  },
]

// Reauditoria de 18/09/2026, passo 2 (v1.66.3) — as funções NOVAS da 0148 e da 0149 entram
// no lote no mesmo dia em que nascem (a revisão final apontou: seis funções sem mutação nenhuma).
/** @type {Mutacao[]} */
const REAUDITORIA_PASSO2 = [
  {
    id: 'reaud-u-escrita-atomica-sem-guarda-de-zero-linhas',
    roteiro: 'escrita_atomica_ativos_anotacao.sql',
    classe: 'anotacao-sem-escrita',
    derruba: ['3', '4', '5'],
    porque:
      'A escrita atômica perde a recusa de UPDATE que não alcançou linha nenhuma. O PostgREST não dá erro em update de 0 linhas, então a anotação nasce SOZINHA: para um ativo de outra filial (a RLS filtrou o UPDATE em silêncio, e a policy de anotacoes é só por cargo), e a tela diz "patrimônio corrigido" de um patrimônio que não mudou — exatamente a anotação imutável e falsa que o item U existe para impedir.',
    sql: mutarFuncao(
      'public.corrigir_patrimonio_com_anotacao(uuid, text, text, boolean, text)',
      '  if v_n = 0 then',
      '  if false then',
      'reaud-u-escrita-atomica-sem-guarda-de-zero-linhas',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.corrigir_patrimonio_com_anotacao(uuid, text, text, boolean, text)'::regprocedure)
              like '%if false then%'`,
      espera: 't',
    },
  },
  // Revisão de código de 22/09/2026 (0151) — a pré-condição das três singulares entrou no WHERE
  // do UPDATE. Cada guarda nova ganha a sua quebra, e o roteiro a acusa pelo cenário do "segundo
  // clique" (13/14/15). Com elas o lote chega a 105, o teto de hoje.
  {
    id: 'u151-service-tag-sobrescreve-a-que-ja-existe',
    roteiro: 'escrita_atomica_ativos_anotacao.sql',
    classe: 'guarda-neutralizada',
    derruba: ['13'],
    porque:
      'Definir a service tag perde a pré-condição "só quando vazia" no banco. Dois cliques simultâneos (ou duas abas) passam os dois pela leitura da action, o segundo sobrescreve a tag que o primeiro acabou de gravar — a identidade do equipamento muda em silêncio — e a ficha ganha duas anotações imutáveis "Service tag definida", uma delas falsa.',
    sql: mutarFuncao(
      'public.definir_service_tag_com_anotacao(uuid, text, text, boolean, text)',
      `   where id = p_ativo_id
     and coalesce(btrim(service_tag), '') = '';`,
      `   ${MARCA}
   where id = p_ativo_id;`,
      'u151-service-tag-sobrescreve-a-que-ja-existe',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.definir_service_tag_com_anotacao(uuid, text, text, boolean, text)'::regprocedure)
              like '%btrim(service_tag)%'`,
      espera: 'f',
    },
  },
  {
    id: 'u151-confirmacao-em-dobro',
    roteiro: 'escrita_atomica_ativos_anotacao.sql',
    classe: 'guarda-neutralizada',
    derruba: ['14'],
    porque:
      'Confirmar a assinatura perde a pré-condição "ainda não é sim" no banco. O segundo de dois cliques regrava a data da assinatura por cima da que o primeiro gravou e deixa uma segunda anotação "Termo confirmado como assinado" na linha do tempo — duas confirmações de um documento assinado uma vez.',
    sql: mutarFuncao(
      'public.confirmar_assinatura_termo_com_anotacao(uuid, date, text)',
      `   where id = p_ativo_id
     and termo_assinado is distinct from 'sim';`,
      `   ${MARCA}
   where id = p_ativo_id;`,
      'u151-confirmacao-em-dobro',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.confirmar_assinatura_termo_com_anotacao(uuid, date, text)'::regprocedure)
              like '%is distinct from%'`,
      espera: 'f',
    },
  },
  {
    id: 'u151-desfazer-o-que-nao-esta-confirmado',
    roteiro: 'escrita_atomica_ativos_anotacao.sql',
    classe: 'guarda-neutralizada',
    derruba: ['15'],
    porque:
      'Desfazer a confirmação perde a pré-condição "ainda é sim" no banco. O segundo de dois cliques (ou um desfazer que chega depois de outra pessoa já ter desfeito) reescreve o status do termo com o destino que ELE calculou, apaga a data e anota um "desfeito" de algo que já não estava confirmado.',
    sql: mutarFuncao(
      'public.desfazer_confirmacao_termo_com_anotacao(uuid, public.termo_status, text)',
      `   where id = p_ativo_id
     and termo_assinado = 'sim';`,
      `   ${MARCA}
   where id = p_ativo_id;`,
      'u151-desfazer-o-que-nao-esta-confirmado',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.desfazer_confirmacao_termo_com_anotacao(uuid, public.termo_status, text)'::regprocedure)
              like '%and termo_assinado = ''sim''%'`,
      espera: 'f',
    },
  },
  {
    id: 'reaud-ae-ledger-sem-guarda-de-papel',
    roteiro: 'ledger_de_migracoes.sql',
    classe: 'definer-sem-guarda',
    derruba: ['2a'],
    porque:
      'A leitura do ledger é security definer e perde a guarda de papel: qualquer sessão com o grant de authenticated — inclusive um perfil DESATIVADO, que o piso de leitura da 0070/0073 manda recusar — passa a ler um schema que o PostgREST não expõe. O anon continua barrado pela falta de grant (2b fica verde), que é o disfarce: a guarda de dentro some sem que a de fora denuncie.',
    // F69B (04/12/2026): a guarda é a plataforma OU o membro ativo de alguma empresa (0229) — sem a empresa legada.
    sql: mutarFuncao(
      'public.ledger_de_migracoes()',
      '  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then',
      '  if false then',
      'reaud-ae-ledger-sem-guarda-de-papel',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.ledger_de_migracoes()'::regprocedure) like '%if false then%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// movimentacao_grade.sql — a decomposição de aplicar_movimentacao (reauditoria, passo 4)
// =============================================================================
// A 0150 (item AG) quebrou o gatilho de ~150 linhas numa orquestradora fina sobre SEIS
// auxiliares `movimentacao_*`. As duas mutações que miravam o corpo antigo foram
// REAPONTADAS (`f53-trava-do-estorno-volta-ao-uuid`, em F53_ORDEM, e
// `trigger-para-de-abrir-pendencia-de-item`, em F54_RESTAURACAO); estas são as NOVAS, com
// duas réguas, e as duas por escrito:
//
//   · TODA auxiliar tem pelo menos uma quebra que algum roteiro acusa pelo nome — a régua da
//     F51 ("uma por auxiliar sem cobertura"). `movimentacao_abrir_pendencias_item` já tinha a
//     reapontada e ganhou mais uma, a do colaborador da época, que nenhum roteiro vigiava.
//   · Cada BURACO de cobertura que a leitura desta fase achou — estorno sem `estorno_de`,
//     `estorno_de` de outro ativo, guarda de identidade no estorno, guarda de identidade em
//     compra/troca — ganhou cenário novo em `movimentacao_grade.sql` E uma quebra aqui. Um
//     cenário que nasce verde e nunca ficou vermelho é documento, não rede (F59).
//
// Os rótulos `1d`/`1f` são as PROPRIEDADES da grade (o detentor segue o estado; o estorno é
// o inverso completo); os demais são cenários nomeados. `4a` é a asserção de ACL das seis.
/** @type {Mutacao[]} */
const REAUDITORIA_PASSO4 = [
  {
    id: 'ag-estorno-sem-guarda-de-identidade',
    roteiro: 'movimentacao_grade.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2k'],
    porque:
      'O estorno perde a guarda de identidade no destino do desfazer (a da 0097). Desfazer uma transferência para a filial onde, depois dela, nasceu o gêmeo do ativo deixa de ser recusado com a frase que manda resolver o conflito em Pendências — e passa a estourar o 23505 cru do índice por filial, citando nome de índice para o operador.',
    sql: mutarFuncao(
      'public.movimentacao_estornar(public.movimentacoes, public.ativos)',
      `  perform public.exigir_identidade_livre_na_filial(
    p_mov.ativo_id, (v_orig.snapshot_anterior ->> 'filial_id')::smallint, 'desfazer esta movimentação');`,
      `  ${MARCA}
  perform 1;`,
      'ag-estorno-sem-guarda-de-identidade',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_estornar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%desfazer esta movimenta%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-estorno-sem-recusa-de-origem-ausente',
    roteiro: 'movimentacao_grade.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2b'],
    porque:
      'O estorno sem `estorno_de` perde a recusa própria. Ele ainda cai na seguinte ("precisa apontar para uma movimentação do MESMO ativo"), e é esse o disfarce: o operador lê que apontou para o ativo errado quando não apontou para nada, e a tradução do app manda procurar o problema no lugar errado. Nenhum roteiro exercitava esta recusa antes da grade.',
    sql: mutarFuncao(
      'public.movimentacao_estornar(public.movimentacoes, public.ativos)',
      '  if p_mov.estorno_de is null then',
      `  ${MARCA}
  if false then`,
      'ag-estorno-sem-recusa-de-origem-ausente',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_estornar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%if p_mov.estorno_de is null then%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-estorno-aceita-origem-de-outro-ativo',
    roteiro: 'movimentacao_grade.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2c'],
    porque:
      'O estorno deixa de conferir que a movimentação de origem é do MESMO ativo. Um `estorno_de` apontando para a saída de OUTRO equipamento passa a ser aceito, e o ativo do estorno recebe o estado de antes daquela outra movimentação — um equipamento "volta" ao estoque por causa do histórico de outro. Nenhum roteiro exercitava esta recusa antes da grade.',
    sql: mutarFuncao(
      'public.movimentacao_estornar(public.movimentacoes, public.ativos)',
      '  if v_orig.id is null or v_orig.ativo_id <> p_mov.ativo_id then',
      `  ${MARCA}
  if v_orig.id is null then`,
      'ag-estorno-aceita-origem-de-outro-ativo',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_estornar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%v_orig.ativo_id <> p_mov.ativo_id%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-pendencia-de-termo-ressuscita-itens-faltantes',
    roteiro: 'movimentacao_grade.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['1f', '2l'],
    porque:
      'A restauração da pendência de termo no estorno perde o filtro dos itens faltantes (0051). Estornar qualquer movimentação cujo snapshot guardou o texto antigo "itens faltantes: …" ressuscita esse trecho em ativos.pendencia — a mesma pendência passa a existir duas vezes, como texto e como linha de pendencias_item, e a mesa de /pendencias mostra o que já foi resolvido.',
    sql: mutarFuncao(
      'public.movimentacao_pendencia_de_termo_restaurada(jsonb, text)',
      `
                   and lower(trim(x.val)) not like 'itens faltantes%'), '')`,
      `
                   ${MARCA}
                   ), '')`,
      'ag-pendencia-de-termo-ressuscita-itens-faltantes',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_pendencia_de_termo_restaurada(jsonb, text)'::regprocedure)
              like '%itens faltantes%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-estorno-deixa-pendencias-de-item',
    roteiro: 'movimentacao_grade.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['1f', '2j'],
    porque:
      'Estornar a devolução deixa de apagar as pendências de item que ela abriu. O equipamento volta para a pessoa, e a mesa de /pendencias continua cobrando dela os itens de uma devolução que o sistema passou a dizer que nunca aconteceu — o inverso deixa de ser simétrico.',
    sql: mutarFuncao(
      'public.movimentacao_desfazer_pendencias_item(uuid)',
      '  delete from public.pendencias_item where movimentacao_id = p_movimentacao_estornada;',
      `  ${MARCA}
  delete from public.pendencias_item where false and movimentacao_id = p_movimentacao_estornada;`,
      'ag-estorno-deixa-pendencias-de-item',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_desfazer_pendencias_item(uuid)'::regprocedure)
              like '%where false and movimentacao_id%'`,
      espera: 't',
    },
  },
  {
    id: 'ag-destino-volta-a-cobrir-so-transferencia',
    roteiro: 'movimentacao_grade.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2y', '2z'],
    porque:
      'Reabre o buraco da 0097 que a 0099 fechou: a filial de destino deixa de considerar `compra` e `troca`, que também gravam filial. Uma compra ou uma troca que leve o ativo para a filial do gêmeo escapa da guarda de identidade e estoura o 23505 cru do índice por filial. Nenhum roteiro exercitava esses dois caminhos antes da grade — só a transferência.',
    sql: mutarFuncao(
      'public.movimentacao_transicionar(public.movimentacoes, public.ativos)',
      `  v_dest := case
    when p_mov.tipo in ('compra','troca') then p_mov.filial_id
`,
      `  ${MARCA}
  v_dest := case
`,
      'ag-destino-volta-a-cobrir-so-transferencia',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_transicionar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%v_dest := case' || chr(10) || '    when p_mov.tipo = ''transferencia''%'`,
      espera: 't',
    },
  },
  {
    id: 'ag-ajuste-sem-justificativa',
    roteiro: 'movimentacao_grade.sql',
    classe: 'guarda-neutralizada',
    derruba: ['2v'],
    porque:
      'O ajuste deixa de exigir justificativa. Ajuste é a única movimentação que impõe um estado à mão, fora da matriz de transições — sem a observação, a correção entra no histórico sem o porquê, e a auditoria passa a ver um equipamento mudar de estado sem motivo registrado.',
    sql: mutarFuncao(
      'public.movimentacao_transicionar(public.movimentacoes, public.ativos)',
      '    if p_mov.status_resultante is null or p_mov.observacao is null then',
      `    ${MARCA}
    if p_mov.status_resultante is null then`,
      'ag-ajuste-sem-justificativa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_transicionar(public.movimentacoes, public.ativos)'::regprocedure)
              like '%or p_mov.observacao is null%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-detentor-fantasma-sobrevive',
    roteiro: 'movimentacao_grade.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['1d', '2q'],
    porque:
      'A sincronização de detentor deixa de perguntar ao ESTADO resultante (0110) e passa a só olhar o tipo. O colaborador fantasma volta: um equipamento que vai para estoque, triagem, manutenção ou baixa por compra, ajuste, retorno ou descarte continua "com" a pessoa, e o relatório e o termo passam a nomear quem não está mais com ele — o defeito que a F36 existiu para fechar.',
    sql: mutarFuncao(
      'public.movimentacao_detentor_sincronizado(public.status_ativo, public.tipo_movimentacao, text, text)',
      `    when not public.status_tem_detentor(p_status) then null
`,
      `    ${MARCA}
`,
      'ag-detentor-fantasma-sobrevive',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_detentor_sincronizado(public.status_ativo, public.tipo_movimentacao, text, text)'::regprocedure)
              like '%status_tem_detentor%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-pendencia-de-item-sem-colaborador-da-epoca',
    roteiro: 'movimentacao_grade.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['3d', '3e'],
    porque:
      'A pendência de item da devolução perde o colaborador da ÉPOCA quando a devolução não o informa (ou informa vazio). Ela nasce sem dono, e a mesa de /pendencias e o bloco "Com esta pessoa" deixam de saber de quem cobrar o carregador que não voltou — e é exatamente a devolução feita às pressas, sem digitar o nome, que mais produz item faltante.',
    sql: mutarFuncao(
      'public.movimentacao_abrir_pendencias_item(public.movimentacoes, public.ativos)',
      "coalesce(nullif(p_mov.colaborador, ''), p_ativo.colaborador_atual)",
      'p_mov.colaborador',
      'ag-pendencia-de-item-sem-colaborador-da-epoca',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.movimentacao_abrir_pendencias_item(public.movimentacoes, public.ativos)'::regprocedure)
              like '%p_ativo.colaborador_atual%'`,
      espera: 'f',
    },
  },
  {
    id: 'ag-auxiliar-executavel-por-authenticated',
    roteiro: 'movimentacao_grade.sql',
    classe: 'grant-devolvido',
    derruba: ['4a'],
    porque:
      'A auxiliar que desfaz uma movimentação passa a ser chamável pela API: qualquer logado, com a anon key e o próprio JWT, alcança /rest/v1/rpc/movimentacao_estornar e reescreve o estado de um ativo a partir de um snapshot — sem gravar movimentação nenhuma, sem trilha e sem passar pela RLS de escrita por filial, porque tudo isso mora no gatilho que a chama. Decompor uma security definer REORGANIZA a superfície; o que mantém as seis fora da API é uma linha de revoke por função.',
    sql: `grant execute on function public.movimentacao_estornar(public.movimentacoes, public.ativos) to authenticated;  ${MARCA}`,
    prova: {
      sql: `select has_function_privilege('authenticated',
              'public.movimentacao_estornar(public.movimentacoes, public.ativos)', 'execute')`,
      espera: 't',
    },
  },
]

// =============================================================================
// F62 (22/09/2026) — a raiz do tenant e o cargo por empresa
// =============================================================================
// UMA mutação por função de autorização que a F62 criou ou reescreveu — as quatro de
// conjunto, `e_plataforma`, a ponte de `papel_atual` (três eixos: o arquivamento, a
// desativação, a empresa), `pode_escrever_filial`, `existe_outro_admin_ativo`,
// `exigir_gestao_de`, a guarda do dev em `membros`, o `handle_new_user` sem a membership,
// as três RPCs escritoras voltando à coluna congelada, `profiles_guarda_dev` esquecendo a
// membership — mais a estrutura: `force` em `membros` (a sabotagem D) e a FK composta de
// `operador_filiais` (a regra 3 da convenção de honestidade). Cada uma é derrubada por um
// cenário NOMEADO: a grade (`cargo_equivalencia.sql`), os A↔B (`isolamento_tenant.sql`), a
// hierarquia do dev (`cargo_dev.sql`) ou o catálogo (`catalogo_policies.sql`).
const provaMarca = (assinatura) => ({
  sql: `select pg_get_functiondef('${assinatura}'::regprocedure) like '%MUTAÇÃO F47 (injetor)%'`,
  espera: 't',
})

/** @type {Mutacao[]} */
const F62_CARGO = [
  {
    id: 'f62-empresas-do-membro-esquece-ativo',
    roteiro: 'isolamento_tenant.sql',
    classe: 'revogacao-perdida',
    derruba: ['9e'],
    porque:
      'O recorte de leitura por empresa esquece a membership DESATIVADA: quem foi desligado continua "membro" da empresa e, como a leitura das 19 é só o recorte desde a F72 (0249–0253, sem o piso), continua lendo o acervo dela, request após request. É a revogação no request seguinte deixando de valer justamente na função que a F66 pendurou em toda policy (sabotagem C).',
    sql: mutarFuncao(
      'public.empresas_do_membro()',
      '     and m.ativo\n',
      `     ${MARCA}\n`,
      'f62-empresas-do-membro-esquece-ativo',
    ),
    prova: provaMarca('public.empresas_do_membro()'),
  },
  {
    id: 'f62-empresas-de-escrita-aceita-consulta',
    roteiro: 'isolamento_tenant.sql',
    classe: 'papel-afrouxado',
    derruba: ['9b'],
    porque:
      'A escrita no nível de empresa passa a aceitar o cargo consulta: o consultor que é admin no cliente A e só consulta no cliente B ganha escrita no B pelo simples fato de ter membership lá — o cargo por empresa, que é a razão de existir de membros, deixa de valer.',
    sql: mutarFuncao(
      'public.empresas_de_escrita()',
      "     and m.papel in ('dev', 'admin', 'operador')",
      `     and m.papel in ('dev', 'admin', 'operador', 'consulta')  ${MARCA}`,
      'f62-empresas-de-escrita-aceita-consulta',
    ),
    prova: provaMarca('public.empresas_de_escrita()'),
  },
  {
    id: 'f62-empresas-de-admin-aceita-operador',
    roteiro: 'isolamento_tenant.sql',
    classe: 'papel-afrouxado',
    derruba: ['9b'],
    porque:
      'A capacidade administrativa por empresa passa a aceitar o operador: quem só lança movimentação no cliente B vira administrador do catálogo, dos usuários e do import do B — a escalada de privilégio clássica, agora por empresa.',
    sql: mutarFuncao(
      'public.empresas_de_admin()',
      "     and m.papel in ('dev', 'admin')",
      `     and m.papel in ('dev', 'admin', 'operador')  ${MARCA}`,
      'f62-empresas-de-admin-aceita-operador',
    ),
    prova: provaMarca('public.empresas_de_admin()'),
  },
  {
    id: 'f62-unidades-de-escrita-cruza-empresa',
    roteiro: 'isolamento_tenant.sql',
    classe: 'escopo-cruzado',
    derruba: ['9d'],
    porque:
      'O ramo do administrador em unidades_de_escrita perde a junção pela EMPRESA: o admin da empresa A passa a receber os pares de filial da empresa B — a quebra cross-tenant de escrita, na função que a F66 vai usar em toda policy de escrita por unidade (sabotagem C).',
    sql: mutarFuncao(
      'public.unidades_de_escrita()',
      '    join public.filiais f on f.empresa_id = m.empresa_id\n',
      `    join public.filiais f on true  ${MARCA}\n`,
      'f62-unidades-de-escrita-cruza-empresa',
    ),
    prova: provaMarca('public.unidades_de_escrita()'),
  },
  {
    id: 'f62-e-plataforma-responde-por-qualquer-um',
    roteiro: 'isolamento_tenant.sql',
    classe: 'identidade-ignorada',
    derruba: ['9f'],
    porque:
      'e_plataforma() deixa de perguntar QUEM chama: basta existir uma conta de plataforma no banco para todo logado ativo ser tratado como operador da plataforma. É o defeito que a ausência de parâmetro existe para impedir — e o que a F67 herdaria ao trocar e_dev() por ela.',
    sql: mutarFuncao(
      'public.e_plataforma()',
      '     where pa.profile_id = (select auth.uid())\n',
      `     where true  ${MARCA}\n`,
      'f62-e-plataforma-responde-por-qualquer-um',
    ),
    prova: provaMarca('public.e_plataforma()'),
  },
  {
    id: 'f62-ponte-esquece-arquivado',
    roteiro: 'cargo_equivalencia.sql',
    classe: 'revogacao-perdida',
    derruba: ['1', '2'],
    porque:
      'A função papel_na_empresa(uuid) (a fonte única do cargo numa empresa, de que e_admin_na/pode_escrever_na/e_dev_na dependem) esquece o arquivamento da CONTA (profiles.excluido_em): quem foi apagado e ficou com a membership ativa por um UPDATE manual volta a ter cargo. A grade compara o corpo antigo com o vivo e nomeia a célula arquivado×ativo (sabotagem B). F72B: a `papel_atual()` (o cargo mais forte, que as células 1 e 2 liam) saiu na 0258; a mesma esquecida mora agora na função por empresa, que é a que sobrou.',
    sql: mutarFuncaoSemReplace(
      'public.papel_na_empresa(uuid)',
      '                    and p.excluido_em is null)\n',
      `                    and true)  ${MARCA}\n`,
      'f62-ponte-esquece-arquivado',
    ),
    prova: provaMarca('public.papel_na_empresa(uuid)'),
  },
  {
    id: 'f62-ponte-esquece-inativo',
    roteiro: 'cargo_equivalencia.sql',
    classe: 'revogacao-perdida',
    derruba: ['1', '2'],
    porque:
      'A função papel_na_empresa(uuid) esquece o status da membership: quem foi DESATIVADO continua com cargo e escrita (a leitura das 19 não passa por ela — F72 —, só pelo recorte). É a desativação no request seguinte (0070) deixando de valer para todo mundo de uma vez — a grade nomeia cada célula inativa (sabotagem B). F72B: a `papel_atual()` saiu na 0258; a mesma esquecida mora agora na função por empresa, que é a que sobrou.',
    sql: mutarFuncaoSemReplace(
      'public.papel_na_empresa(uuid)',
      '                    and m.ativo\n',
      `                    and true  ${MARCA}\n`,
      'f62-ponte-esquece-inativo',
    ),
    prova: provaMarca('public.papel_na_empresa(uuid)'),
  },
  {
    id: 'f62-ponte-responde-pela-empresa-errada',
    roteiro: 'cargo_equivalencia.sql',
    classe: 'escopo-cruzado',
    derruba: ['1', '2', '5'],
    porque:
      'O cargo POR EMPRESA deixa de responder pela empresa PEDIDA: o consultor admin na WAP e consulta num cliente passa a valer pelo cargo do cliente — e, com uma empresa só, todo perfil perde o cargo. F67: a ponte de papel_atual() virou papel_na_empresa(p_empresa) (0185), a fonte única do cargo numa empresa; o id é o da F62, a classe e o efeito os mesmos.',
    sql: mutarFuncaoSemReplace(
      'public.papel_na_empresa(uuid)',
      '                and m.empresa_id = p_empresa\n',
      `                and m.empresa_id <> p_empresa  ${MARCA}\n`,
      'f62-ponte-responde-pela-empresa-errada',
    ),
    prova: provaMarca('public.papel_na_empresa(uuid)'),
  },
  {
    id: 'f62-vinculo-de-qualquer-membership',
    roteiro: 'cargo_equivalencia.sql',
    classe: 'vinculo-de-outra-pessoa',
    derruba: ['3'],
    porque:
      'A escrita por unidade deixa de exigir que o vínculo seja da membership de QUEM CHAMA: basta alguém estar vinculado à filial para todo operador escrever nela. É a escrita por filial virando escrita por cargo — o recorte de escrita inteiro caindo por uma condição a menos. F67: pode_escrever_filial delega a pode_escrever_unidade (0185/0186), onde o vínculo mora agora.',
    sql: mutarFuncaoSemReplace(
      'public.pode_escrever_unidade(uuid, smallint)',
      `       where m.profile_id = (select auth.uid())
         and m.empresa_id = p_empresa
         and vf.filial_id = p_filial`,
      `       where vf.filial_id = p_filial  ${MARCA}`,
      'f62-vinculo-de-qualquer-membership',
    ),
    prova: provaMarca('public.pode_escrever_unidade(uuid, smallint)'),
  },
  {
    id: 'f62-outro-admin-conta-inativo',
    roteiro: 'cargo_equivalencia.sql',
    classe: 'guarda-afrouxada',
    derruba: ['4b'],
    porque:
      'A trava do último administrador passa a contar memberships DESATIVADAS: com o único admin ativo e um desativado, ela responde que "sobra outro", e o sistema deixa rebaixar ou desativar a última conta de nível administrador — trancando /admin para todo mundo.',
    sql: mutarFuncao(
      'public.existe_outro_admin_ativo(uuid, uuid)',
      '       and m.ativo\n',
      `       ${MARCA}\n`,
      'f62-outro-admin-conta-inativo',
    ),
    prova: provaMarca('public.existe_outro_admin_ativo(uuid, uuid)'),
  },
  // RETIRADA na F69B (04/12/2026): 'f62-guarda-de-gestao-le-o-cargo-congelado' (derrubava 2c, 8b de cargo_dev.sql). A leitura do cargo do ALVO
  // (`v_papel_alvo`) só decidia o ramo "toca um dev"; sem membership dev (CHECK membros_sem_cargo_dev, 0230) esse ramo é inalcançável —
  // o pedido de dev e a conta de plataforma são recusados antes. Trocar a leitura de membros pela coluna congelada não muda resultado
  // nenhum (medido na mesa: nenhum rótulo vermelho) — mutação EQUIVALENTE.
  {
    id: 'f62-guarda-do-dev-em-membros-neutralizada',
    roteiro: 'cargo_dev.sql',
    classe: 'guarda-neutralizada',
    // F69B: só o 2h-membros — os ramos de dev abaixo do `v_oficial` ficaram inalcançáveis (o CHECK recusa o cargo dev) e a recusa da
    // plataforma vem ANTES dele (2i-membros e 2j-membros ficam verdes; medido na mesa; a recusa tem a `f69b-membros-aceita-a-conta-da-plataforma`).
    derruba: ['2h-membros'],
    porque:
      'A rede final do dev em membros deixa passar tudo: pelo caminho que ignora RLS (service role, SQL Editor) qualquer um concede o cargo dev, rebaixa, desativa ou apaga a membership de um desenvolvedor. Sem ela, a proteção do dev ficaria só na coluna congelada, que ninguém mais lê (sabotagem E).',
    sql: mutarFuncao(
      'public.membros_guarda_dev()',
      '  if v_oficial then\n',
      `  if true then  ${MARCA}\n`,
      'f62-guarda-do-dev-em-membros-neutralizada',
    ),
    prova: provaMarca('public.membros_guarda_dev()'),
  },
  {
    id: 'f62-definir-papel-grava-a-coluna-congelada',
    roteiro: 'cargo_dev.sql',
    classe: 'fonte-congelada',
    // F69B: só o 2g-bis — o 3a (conceder dev) passou a ser recusado na guarda comum, antes da gravação que a mutação desvia.
    derruba: ['2g-bis'],
    porque:
      'A troca de cargo volta a gravar a coluna CONGELADA de profiles: a tela diz "cargo alterado" e nada muda, porque tudo que decide acesso lê membros. É a dupla fonte que a decisão iii proíbe, virando uma promoção que não promove.',
    sql: mutarFuncaoSemReplace(
      'public.definir_papel_usuario(uuid, uuid, public.papel_usuario)',
      `  update public.membros set papel = p_papel
   where profile_id = p_alvo and empresa_id = p_empresa;`,
      `  update public.profiles set papel = p_papel where id = p_alvo;  ${MARCA}`,
      'f62-definir-papel-grava-a-coluna-congelada',
    ),
    prova: provaMarca('public.definir_papel_usuario(uuid, uuid, public.papel_usuario)'),
  },
  {
    id: 'f62-definir-status-grava-a-coluna-congelada',
    roteiro: 'cargo_dev.sql',
    classe: 'fonte-congelada',
    derruba: ['3c'],
    porque:
      'A desativação volta a gravar a coluna CONGELADA de profiles: a tela diz "acesso desativado" e a pessoa continua lendo e escrevendo, porque a membership continua ativa. É a revogação mais importante do sistema virando um aviso sem efeito.',
    sql: mutarFuncaoSemReplace(
      'public.definir_status_usuario(uuid, uuid, boolean)',
      `  update public.membros set ativo = p_ativo
   where profile_id = p_alvo and empresa_id = p_empresa;`,
      `  update public.profiles set ativo = p_ativo where id = p_alvo;  ${MARCA}`,
      'f62-definir-status-grava-a-coluna-congelada',
    ),
    prova: provaMarca('public.definir_status_usuario(uuid, uuid, boolean)'),
  },
  {
    id: 'f62-apagar-nao-desativa-memberships',
    roteiro: 'cargo_dev.sql',
    classe: 'efeito-colateral-perdido',
    derruba: ['6b'],
    porque:
      'Apagar a conta deixa de desligar as memberships: a conta arquivada continua "membro ativo" das empresas, e só o excluido_em a segura. Desde a F72 (0249–0253) a leitura das 19 não tem piso e as funções de conjunto são a única porta: o filtro do excluido_em dentro delas vira a última barreira (medida sozinha pelo 4n de papeis_rls.sql), e as duas defesas viram uma.',
    sql: mutarFuncaoSemReplace(
      'public.apagar_usuario(uuid, uuid)',
      `  update public.membros
     set ativo = false
   where profile_id = p_alvo;`,
      `  ${MARCA}`,
      'f62-apagar-nao-desativa-memberships',
    ),
    prova: provaMarca('public.apagar_usuario(uuid, uuid)'),
  },
  {
    id: 'f62-guarda-de-profiles-esquece-a-membership',
    roteiro: 'cargo_dev.sql',
    classe: 'fonte-congelada',
    // F69B (04/12/2026): REAPONTADA — o dev é a PLATAFORMA e não tem membership (0230). O defeito é o mesmo (a guarda esquece uma das
    // fontes de "é dev"), agora na fonte nova: sem o ramo `plataforma_admins` (0228) a conta de plataforma perde a proteção do
    // excluido_em e da coluna congelada. Só o 8c a vê: o 2i usa contas cuja coluna congelada também diz 'dev'.
    derruba: ['8c'],
    porque:
      'profiles_guarda_dev esquece a linha de plataforma_admins como fonte de "é dev": a conta da plataforma, sem membership e sem a coluna congelada em dev, perde a proteção do excluido_em e da coluna congelada — o service role arquiva a conta dela por fora, sem passar pela RPC.',
    sql: mutarFuncao(
      'public.profiles_guarda_dev()',
      `  v_era_dev := v_era_dev
               or exists (select 1 from public.plataforma_admins pa where pa.profile_id = old.id);`,
      `  v_era_dev := v_era_dev;  ${MARCA}`,
      'f62-guarda-de-profiles-esquece-a-membership',
    ),
    prova: provaMarca('public.profiles_guarda_dev()'),
  },
  {
    id: 'f62-guarda-de-profiles-aceita-a-escrita-antiga',
    roteiro: 'cargo_dev.sql',
    classe: 'guarda-neutralizada',
    derruba: ['8d'],
    porque:
      'A guarda de profiles volta a deixar a janela de gestão gravar a coluna CONGELADA: uma RPC antiga em voo no apply da 0158, bloqueada pela trava da recópia, retoma depois do commit e grava profiles.ativo — a desativação cai na coluna que ninguém lê, a pessoa continua ativa em membros, e a tela diz "feito".',
    sql: mutarFuncao(
      'public.profiles_guarda_dev()',
      `       and coalesce(current_setting('estoque.cargo_congelado', true), '') <> 'on' then`,
      `       and false then  ${MARCA}`,
      'f62-guarda-de-profiles-aceita-a-escrita-antiga',
    ),
    prova: provaMarca('public.profiles_guarda_dev()'),
  },
  {
    id: 'f62-membros-com-force-rls',
    roteiro: 'catalogo_policies.sql',
    classe: 'force-rls',
    derruba: ['4-bis'],
    porque:
      'force row level security em membros: a RLS passa a valer para o DONO, e a policy de membros chama empresas_do_membro() (desde a F72; até a 0251, papel_atual()), que lê membros como o dono — a recursão 42P17 que a 0070 provou para profiles volta, agora na tabela do cargo, derrubando toda leitura de todo mundo (R-ACC-72, sabotagem D).',
    sql: `alter table public.membros force row level security;  ${MARCA}`,
    prova: {
      sql: `select relforcerowsecurity from pg_class where oid = 'public.membros'::regclass`,
      espera: 't',
    },
  },
  {
    id: 'f62-vinculo-sem-fk-composta-de-membro',
    roteiro: 'isolamento_tenant.sql',
    classe: 'integridade-estrutural',
    derruba: ['9h'],
    porque:
      'Sem a FK composta (empresa_id, membro_id) → membros, o vínculo de escrita aceita a membership de OUTRA empresa numa filial da empresa A: a camada que devia sobreviver à falha da RLS some, e o consultor escreve em A pelo cargo que tem em B.',
    sql: `alter table public.operador_filiais drop constraint operador_filiais_membro_fk;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_constraint where conname = 'operador_filiais_membro_fk')`,
      espera: 't',
    },
  },
]

// =============================================================================
// F63 (23/09/2026) — `empresa_id` NO ACERVO e O PAR DE BACKUP DE MIGRAÇÃO
// =============================================================================
// A decisão 8 do PLAN-F63: mutação SÓ onde ela derruba uma trava desta fase que nenhum teste
// de MESA derruba — e as seis são estado de BANCO (a forma da coluna, a tabela fechada), que a
// mesa não vê. Quatro quebram a FORMA de `empresa_id` numa das oito tabelas de `k_lote1`, uma
// por defeito, cada uma numa tabela diferente (o bloco 5 de `catalogo_policies.sql` tem de
// acusar as quatro PELO NOME — a sabotagem C); duas abrem `backups_migration` (a policy que a
// simetria de `k_sem_select` acusa; o grant que o bloco 6 de `empresa_no_acervo.sql` acusa).
/** @type {Mutacao[]} */
const F63_ACERVO = [
  {
    id: 'f63-lote1-default-literal',
    roteiro: 'catalogo_policies.sql',
    classe: 'default-literal',
    // F67C (16/11/2026): MUDOU DE SENTIDO. Até a F67C a 15b EXIGIA o default `public.empresa_legada()` e esta mutação
    // provava que um default LITERAL (outra fonte) reprovava. Desde a contração (0205) a 15b exige a AUSÊNCIA de default
    // e a 15l (derivada) reprova qualquer `empresa_id` de `public` com default — o mesmo SQL agora é "o default de volta".
    derruba: ['15b', '15l'],
    porque:
      'O default de ativos.empresa_id VOLTA (aqui, o literal da WAP): a linha que um escritor criar sem dizer a empresa passaria a nascer da WAP por omissão, em silêncio — exatamente o defeito que a F67C tirou. A 15b (as oito sem default) e a 15l (nenhuma empresa_id de public com default) têm de acusar pelo nome.',
    sql: `alter table public.ativos alter column empresa_id set default '00000000-0000-4000-a000-000000000001'::uuid;  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum where d.adrelid = 'public.ativos'::regclass and a.attname = 'empresa_id')`,
      espera: 't',
    },
  },
  {
    id: 'f63-lote1-sem-not-null',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15b'],
    porque:
      'movimentacoes.empresa_id passa a aceitar null: um INSERT que mande empresa_id nulo (um escritor da F67 esquecendo a empresa) grava movimentação SEM dono — invisível para o recorte da F66 e fora da FK composta da F65.',
    sql: `alter table public.movimentacoes alter column empresa_id drop not null;  ${MARCA}`,
    prova: {
      sql: `select not attnotnull from pg_attribute where attrelid = 'public.movimentacoes'::regclass and attname = 'empresa_id'`,
      espera: 't',
    },
  },
  {
    id: 'f63-lote1-fk-not-valid',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15b'],
    porque:
      'A FK de itens.empresa_id recriada NOT VALID: as linhas que já existiam deixam de ser conferidas contra empresas — uma empresa apagada ou um valor forjado antes da recriação passa a morar no acervo sem que o banco tenha provado que o dono existe.',
    sql: `alter table public.itens drop constraint itens_empresa_id_fkey; alter table public.itens add constraint itens_empresa_id_fkey foreign key (empresa_id) references public.empresas (id) not valid;  ${MARCA}`,
    prova: {
      sql: `select not convalidated from pg_constraint where conname = 'itens_empresa_id_fkey'`,
      espera: 't',
    },
  },
  {
    id: 'f63-lote1-sem-coluna',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15b'],
    porque:
      'anotacoes perde empresa_id: uma das oito tabelas do acervo sai do lote 1 calada, e o recorte da F66 teria uma tabela de negócio sem a chave — a anotação de um ativo da empresa A legível por todas.',
    // F65: o gatilho `anotacoes_guarda_empresa` (BEFORE UPDATE OF empresa_id, 0173) depende da COLUNA — sem
    // derrubá-lo antes, o `drop column` é recusado e a mutação sairia "NÃO aplicou". A FK composta
    // `anotacoes_ativo_id_fkey` (0166) é constraint da própria tabela e cai junto com a coluna.
    // F66: idem para as duas policies da tabela, que citam a coluna desde a 0175 — saem do texto que cita a coluna.
    // F72: a leitura não tem mais o piso (0252) — a policy sem a coluna é `true`, que é o que a mutação precisa para soltar a coluna.
    // F72B: idem para a escrita (0257) — o `pode_escrever()` que ela tinha antes da coluna saiu na 0258, e o texto sem a coluna é `true`.
    sql: `alter policy "leitura operador" on public.anotacoes using (true);
alter policy "operador anota" on public.anotacoes with check (true);
drop trigger anotacoes_guarda_empresa on public.anotacoes; alter table public.anotacoes drop column empresa_id;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_attribute where attrelid = 'public.anotacoes'::regclass and attname = 'empresa_id' and not attisdropped)`,
      espera: 't',
    },
  },
  {
    id: 'f63-backups-ganha-policy',
    roteiro: 'catalogo_policies.sql',
    classe: 'policy-permissiva',
    derruba: ['4'],
    porque:
      'backups_migration ganha uma policy de SELECT para authenticated: com o grant do projeto hospedado, todo logado leria o valor ANTERIOR de cada célula que uma migration alterou — inclusive dado que a migration existiu para corrigir.',
    sql: `create policy f63_mutacao_le_backup on public.backups_migration for select to authenticated using (true);  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'backups_migration')`,
      espera: 't',
    },
  },
  {
    id: 'f63-backups-legivel',
    roteiro: 'empresa_no_acervo.sql',
    classe: 'grant-devolvido',
    derruba: ['6a'],
    porque:
      'O revoke de backups_migration some para authenticated (o grant que o default privilege do projeto hospedado dá a toda tabela nova): o par de backup deixa de ser do dono — a tabela fechada no molde de ambiente vira tabela de API.',
    sql: `grant select on public.backups_migration to authenticated;  ${MARCA}`,
    prova: {
      sql: `select has_table_privilege('authenticated', 'public.backups_migration', 'select')`,
      espera: 't',
    },
  },
]

// =============================================================================
// F64 (23/09/2026) — `empresa_id` NO LOTE 2, O KIT E A 13ª CHECAGEM
// =============================================================================
// A decisão 8 do PLAN-F64, a régua da F63: mutação SÓ onde ela derruba uma trava desta fase que
// nenhum teste de MESA derruba — as sete são estado de BANCO. Quatro quebram a FORMA de
// `empresa_id` numa das onze de `k_lote2`, uma por defeito e cada uma numa tabela diferente (o `15e`
// de `catalogo_policies.sql` tem de acusá-las PELO NOME — a sabotagem A; a sem coluna derruba também
// o `15f`, a pendência que virou reprovação). Três quebram o kit: o gatilho some; o gatilho confere
// o código e esquece a EMPRESA; a 13ª checagem confere o código e esquece a empresa (as três em
// `kit_motivo_da_empresa.sql`, a sabotagem C).
/** @type {Mutacao[]} */
const F64_LOTE2_E_KIT = [
  {
    id: 'f64-lote2-default-literal',
    roteiro: 'catalogo_policies.sql',
    classe: 'default-literal',
    // F67C (16/11/2026): MUDOU DE SENTIDO, como a f63-lote1-default-literal — a 15e passou a exigir a AUSÊNCIA de default.
    derruba: ['15e', '15l'],
    porque:
      'O default de motivos.empresa_id VOLTA (aqui, o literal da WAP): um motivo criado sem dizer a empresa nasceria da WAP sem erro nenhum — motivos não tem pai que o confira. A 15e (as onze sem default) e a 15l (nenhuma empresa_id de public com default) têm de acusar pelo nome.',
    sql: `alter table public.motivos alter column empresa_id set default '00000000-0000-4000-a000-000000000001'::uuid;  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum where d.adrelid = 'public.motivos'::regclass and a.attname = 'empresa_id')`,
      espera: 't',
    },
  },
  {
    id: 'f64-lote2-sem-not-null',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15e'],
    porque:
      'eventos_admin.empresa_id passa a aceitar null: um escritor da F67 que esqueça a empresa grava um evento da trilha de auditoria SEM dono — invisível para o recorte da F66, legível por ninguém ou por todos.',
    sql: `alter table public.eventos_admin alter column empresa_id drop not null;  ${MARCA}`,
    prova: {
      sql: `select not attnotnull from pg_attribute where attrelid = 'public.eventos_admin'::regclass and attname = 'empresa_id'`,
      espera: 't',
    },
  },
  {
    id: 'f64-lote2-fk-not-valid',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15e'],
    porque:
      'A FK de senhas_acesso.empresa_id recriada NOT VALID: as senhas que já existiam deixam de ser conferidas contra empresas — e é exatamente a coluna de que a porta pública por empresa (F68) vai derivar o tenant do visualizador.',
    sql: `alter table public.senhas_acesso drop constraint senhas_acesso_empresa_id_fkey; alter table public.senhas_acesso add constraint senhas_acesso_empresa_id_fkey foreign key (empresa_id) references public.empresas (id) not valid;  ${MARCA}`,
    prova: {
      sql: `select not convalidated from pg_constraint where conname = 'senhas_acesso_empresa_id_fkey'`,
      espera: 't',
    },
  },
  {
    id: 'f64-lote2-sem-coluna',
    roteiro: 'catalogo_policies.sql',
    classe: 'integridade-estrutural',
    derruba: ['15e', '15f'],
    porque:
      'import_termos_estado perde empresa_id: uma das onze sai do lote 2 calada — o De→Para de estado de uma empresa volta a ser global, e a pendência que o bloco 5 transformou em reprovação (15f) tem de acusar.',
    // F65: idem — o gatilho `import_termos_estado_guarda_empresa` (0173) depende da coluna; a PK
    // `(empresa_id, termo)` (0169) é da própria tabela e cai junto.
    // F66: e a policy de leitura, que cita a coluna desde a 0177 — sai do texto que cita a coluna.
    // F72: a leitura não tem mais o piso (0249) — a policy sem a coluna é `true`, que é o que a mutação precisa para soltar a coluna.
    sql: `alter policy "leitura operador" on public.import_termos_estado using (true);
drop trigger import_termos_estado_guarda_empresa on public.import_termos_estado; alter table public.import_termos_estado drop column empresa_id;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_attribute where attrelid = 'public.import_termos_estado'::regclass and attname = 'empresa_id' and not attisdropped)`,
      espera: 't',
    },
  },
  {
    id: 'f64-kit-sem-gatilho',
    roteiro: 'kit_motivo_da_empresa.sql',
    classe: 'guarda-removida',
    derruba: ['C1', 'C2'],
    porque:
      'O gatilho do kit some: o motivo volta a ser texto livre sem conferência nenhuma no banco — um kit com motivo inexistente, ou com o motivo homônimo de OUTRA empresa, é gravado em silêncio e sobrevive à virada apontando para nada.',
    sql: `drop trigger kits_modelos_motivo_da_empresa on public.kits_modelos;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_trigger where tgrelid = 'public.kits_modelos'::regclass and tgname = 'kits_modelos_motivo_da_empresa')`,
      espera: 't',
    },
  },
  {
    id: 'f64-kit-gatilho-sem-empresa',
    roteiro: 'kit_motivo_da_empresa.sql',
    classe: 'recorte-esquecido',
    derruba: ['C2'],
    porque:
      'O gatilho confere que o motivo EXISTE, mas esquece a EMPRESA: a quebra cross-tenant clássica — um kit da empresa A aceita o motivo da empresa B só porque o código coincide, e passa a aplicar um motivo que A nunca cadastrou.',
    sql: mutarFuncaoSemReplace(
      'public.kit_motivo_da_empresa()',
      `     where m.codigo = v_motivo
       and m.empresa_id = new.empresa_id
`,
      `     where m.codigo = v_motivo  ${MARCA}
`,
      'f64-kit-gatilho-sem-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.kit_motivo_da_empresa()'::regprocedure) not like '%m.empresa_id = new.empresa_id%'`,
      espera: 't',
    },
  },
  {
    id: 'f64-checagem-sem-empresa',
    roteiro: 'kit_motivo_da_empresa.sql',
    classe: 'recorte-esquecido',
    derruba: ['C6a'],
    porque:
      'A 13ª checagem confere o código do motivo e esquece a empresa do kit: o kit da empresa A com o motivo que só existe na empresa B deixa de ser contado — o órfão cross-tenant, o caso que a checagem existe para denunciar, some da Integridade e do alarme.',
    sql: mutarFuncao(
      'public.checagens_integridade_nucleo()',
      `          where m.codigo = k.payload->>'motivo'
            and m.empresa_id = k.empresa_id)`,
      `          where m.codigo = k.payload->>'motivo')  ${MARCA}`,
      'f64-checagem-sem-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.checagens_integridade_nucleo()'::regprocedure) not like '%m.empresa_id = k.empresa_id%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F65 (23/09/2026) — A INTEGRIDADE ESTRUTURAL DO TENANT
// =============================================================================
// A régua da F63/F64 (decisão 8): mutação SÓ onde ela derruba uma trava desta fase que nenhum teste
// de MESA derruba — as cinco são estado de banco. Uma volta uma FK composta à forma simples (a
// sabotagem A, `F1` de `forma_multiempresa.sql`); uma recria o índice do snapshot sem a empresa (a
// sabotagem B, `U1` de `unicidade_por_empresa.sql`); uma abre na guarda a exceção da janela
// destrutiva que o Johnny recusou (a sabotagem C, `I2`/`I4` de `imutabilidade_tenant.sql`); uma volta
// a diagonal a global (a sabotagem H) e uma tira a empresa da conferência do termo (a sabotagem I),
// as duas em `integridade_tenant.sql`.
/** @type {Mutacao[]} */
const F65_TENANT = [
  {
    id: 'f65-fk-simples',
    roteiro: 'forma_multiempresa.sql',
    classe: 'integridade-estrutural',
    derruba: ['F1', 'F4'],
    porque:
      'lancamentos_item_item_id_fkey volta a SIMPLES (item_id → itens.id): o lançamento de estoque da empresa A passa a aceitar o item da empresa B — o id global basta para a FK, e o recorte da F66 veria um saldo da A movido por item que a A nunca cadastrou.',
    sql: `alter table public.lancamentos_item drop constraint lancamentos_item_item_id_fkey, add constraint lancamentos_item_item_id_fkey foreign key (item_id) references public.itens (id);  ${MARCA}`,
    prova: {
      sql: `select cardinality(conkey) = 1 from pg_constraint where conname = 'lancamentos_item_item_id_fkey'`,
      espera: 't',
    },
  },
  {
    id: 'f65-snapshot-sem-empresa',
    roteiro: 'unicidade_por_empresa.sql',
    classe: 'recorte-esquecido',
    derruba: ['U1'],
    porque:
      'O índice do snapshot volta a (periodo_de, periodo_ate, coalesce(filial_id, -1), versao), sem a empresa: o Consolidado da empresa B do mesmo período e versão colide com o da A (23505), e a renumeração da F29 dá à B a "v2" de um relatório que ela nunca gerou.',
    sql: `drop index public.relatorios_gerados_periodo_filial_versao_uidx; create unique index relatorios_gerados_periodo_filial_versao_uidx on public.relatorios_gerados (periodo_de, periodo_ate, coalesce(filial_id, -1), versao);  ${MARCA}`,
    prova: {
      sql: `select pg_get_indexdef('public.relatorios_gerados_periodo_filial_versao_uidx'::regclass) not like '%empresa_id%'`,
      espera: 't',
    },
  },
  {
    id: 'f65-guarda-com-janela',
    roteiro: 'imutabilidade_tenant.sql',
    classe: 'guarda-afrouxada',
    derruba: ['I2', 'I4'],
    porque:
      'A guarda da empresa ganha a exceção da janela estoque.dev_destrutivo (a que o Johnny recusou na decisão 2): toda RPC que abre a janela — o reset, a mesa de conflitos, o import — passa a poder mover um registro de empresa, e um defeito nela vira vazamento entre tenants sem que nenhuma guarda recuse.',
    sql: mutarFuncaoSemReplace(
      'public.guarda_empresa()',
      `  if new.empresa_id is distinct from old.empresa_id then
`,
      `  if new.empresa_id is distinct from old.empresa_id and coalesce(current_setting('estoque.dev_destrutivo', true), '') <> 'on' then  ${MARCA}
`,
      'f65-guarda-com-janela',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.guarda_empresa()'::regprocedure) like '%dev_destrutivo%'`,
      espera: 't',
    },
  },
  {
    id: 'f65-diagonal-global',
    roteiro: 'integridade_tenant.sql',
    classe: 'recorte-esquecido',
    derruba: ['H1', 'H3'],
    porque:
      'A diagonal nome × apelido volta a procurar em TODAS as empresas: a empresa B não consegue nomear uma filial com o apelido de uma filial da A, e a mensagem de recusa cita o nome da filial da A para quem é da B — o vazamento pela frase de erro.',
    sql: mutarFuncao(
      'public.vocabulario_unidades_guarda()',
      `     where public.vocabulario_chave(f.nome) = v_chave and f.id <> new.filial_id
       and f.empresa_id = new.empresa_id
`,
      `     where public.vocabulario_chave(f.nome) = v_chave and f.id <> new.filial_id  ${MARCA}
`,
      'f65-diagonal-global',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.vocabulario_unidades_guarda()'::regprocedure) not like '%f.empresa_id = new.empresa_id%'`,
      espera: 't',
    },
  },
  {
    id: 'f65-termo-sem-empresa',
    roteiro: 'integridade_tenant.sql',
    classe: 'recorte-esquecido',
    derruba: ['I1'],
    porque:
      'O gatilho do termo confere que a movimentação EXISTE, mas esquece a empresa: o termo da empresa A passa a citar a movimentação da B — o documento que a pessoa assina reúne equipamento de outro tenant, e o "Termos: N" da mesa de conflitos conta o que não é dela.',
    sql: mutarFuncaoSemReplace(
      'public.termo_da_empresa()',
      `       where m.id = any (new.movimentacao_ids) and m.empresa_id = new.empresa_id)
`,
      `       where m.id = any (new.movimentacao_ids))  ${MARCA}
`,
      'f65-termo-sem-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.termo_da_empresa()'::regprocedure) not like '%m.empresa_id = new.empresa_id%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F66 (24/09/2026) — AS POLICIES GANHAM O RECORTE, EM CONJUNÇÃO
// =============================================================================
// A régua da F63–F65 (decisão 8): mutação SÓ onde ela derruba uma trava desta fase por ESTADO DE BANCO. As sete
// imitam o jeito real de o recorte se perder: o termo sai da leitura (a bateria, direção A — `10a`); o termo entra
// em OR com o piso (a forma, `16a` — fora da conjunção); a policy de cargo usa a função de conjunto do membro (`16a`
// — função errada: o admin de A que só consulta B passaria a administrar B); a escrita por unidade volta a
// `pode_escrever_filial` (os pares, `16c`/`16d`, e a doutrina, `11a`); uma policy volta a `to public` (`16f`); a
// escrita confere o cargo e esquece a empresa (a escrita cruzada, `10g`/`10g-bis`); e a `rel_*` volta a juntar
// `motivos` só pelo código (a duplicata do membro das duas, `10i`).
/** @type {Mutacao[]} */
const F66_RECORTE = [
  {
    id: 'f66-termo-sai-da-leitura',
    roteiro: 'isolamento_tenant.sql',
    classe: 'recorte-esquecido',
    derruba: ['10a'],
    porque:
      'A leitura de ativos volta a ser decidida só por "tem cargo em alguma empresa" (o conjunto do membro não vazio), sem o recorte da linha: quem é membro só da empresa B passa a ver o parque inteiro da A — o vazamento que a F66 existe para fechar, e que com uma empresa só ninguém notaria até a segunda chegar. É o piso de antes (`papel_atual() is not null`, que a 0258 derrubou) na forma que sobrou: a P7 da F72 provou o conjunto não vazio ⇔ cargo não nulo. O rótulo que prova o vazamento é o 10a.',
    sql: `alter policy "leitura operador" on public.ativos
  using ((select count(*) from public.empresas_do_membro()) > 0);  ${MARCA}`,
    prova: {
      // F72B: a de antes (`not like '%empresas_do_membro%'`) não serve — a forma de hoje ainda cita o conjunto; o que some é o `= ANY` do recorte.
      sql: `select coalesce(qual, '') not like '%ANY%' from pg_policies
             where schemaname = 'public' and tablename = 'ativos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.ativos' }],
  },
  {
    id: 'f66-termo-em-or',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-sempre-verdadeiro',
    derruba: ['16a'],
    porque:
      'O termo de empresa entra em OR com o "tem cargo em alguma empresa" (o conjunto do membro não vazio — o piso que a F72 tirou da leitura e a 0258 derrubou, na forma que sobrou) em vez de a policy ter só o recorte: a policy CITA empresa_id (a trava de "cita o termo" passaria), mas quem passa pelo outro lado lê tudo — o recorte vira enfeite, na forma que um grep pelo nome da função não distingue da certa.',
    sql: `alter policy "leitura operador" on public.motivos
  using ((select count(*) from public.empresas_do_membro()) > 0
         or empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') ilike '% OR %' from pg_policies
             where schemaname = 'public' and tablename = 'motivos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.motivos' }],
  },
  {
    id: 'f66-admin-com-empresas-do-membro',
    roteiro: 'catalogo_policies.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['16a'],
    porque:
      'A policy de administrador recorta pela função do MEMBRO em vez da de admin: quem administra a empresa A e só consulta a B passa a apagar motivo da B — o cargo vale para uma empresa, o recorte deixa agir nas duas. F72B: sem o piso `e_admin()` (0258) a policy é só o conjunto — com o conjunto errado o cargo some por inteiro: todo membro, inclusive o consulta, apaga motivo da própria empresa.',
    sql: `alter policy "admin apaga" on public.motivos
  using (empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') like '%empresas_do_membro%' from pg_policies
             where schemaname = 'public' and tablename = 'motivos' and policyname = 'admin apaga'`,
      espera: 't',
    },
    policies: [{ nome: 'admin apaga', tabela: 'public.motivos' }],
  },
  {
    id: 'f66-unidade-volta-a-pode-escrever-filial',
    roteiro: 'catalogo_policies.sql',
    classe: 'predicado-por-linha',
    derruba: ['16c', '16d', '11a'],
    porque:
      'A escrita por unidade volta a pode_escrever_filial(filial_id): a função recebe a linha (roda uma vez por linha) e confere a filial sem a empresa — com duas empresas de filial de mesmo id, o operador da unidade 3 da A escreveria na unidade 3 da B.',
    sql: `alter policy "operador atualiza" on public.ativos
  using (empresa_id = any (array (select public.empresas_de_escrita())) and public.pode_escrever_filial(filial_id))
  with check (empresa_id = any (array (select public.empresas_de_escrita())) and public.pode_escrever_filial(filial_id));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') like '%pode_escrever_filial(filial_id)%' from pg_policies
             where schemaname = 'public' and tablename = 'ativos' and policyname = 'operador atualiza'`,
      espera: 't',
    },
    policies: [{ nome: 'operador atualiza', tabela: 'public.ativos' }],
  },
  {
    // Revisão adversarial da F66: o 16c contava os pares sem conferir o segundo membro. Esta mutação mantém a FORMA nova
    // (o termo, o par sobre unidades_de_escrita()) e troca só o segundo membro por um literal — só o 16c a vê.
    id: 'f66-par-com-segundo-membro-literal',
    roteiro: 'catalogo_policies.sql',
    classe: 'escopo-de-filial',
    derruba: ['16c'],
    porque:
      'O par de unidade compara a unidade de escrita com um número fixo em vez da filial do próprio equipamento: quem escreve na filial 1 passa a atualizar equipamento de QUALQUER filial da empresa — com a policy ainda citando a empresa e a unidade, na forma que um olho rápido aprova.',
    sql: `alter policy "operador atualiza" on public.ativos
  using (empresa_id = any (array (select public.empresas_de_escrita()))
         and (empresa_id, 1::smallint) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u))
  with check (empresa_id = any (array (select public.empresas_de_escrita()))
              and (empresa_id, 1::smallint) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') like '%(empresa_id, (1)::smallint) IN%' from pg_policies
             where schemaname = 'public' and tablename = 'ativos' and policyname = 'operador atualiza'`,
      espera: 't',
    },
    policies: [{ nome: 'operador atualiza', tabela: 'public.ativos' }],
  },
  {
    id: 'f66-policy-to-public',
    roteiro: 'catalogo_policies.sql',
    classe: 'superficie-publica',
    derruba: ['16f'],
    porque:
      'Uma policy volta a valer para PUBLIC (anon incluído): hoje o piso a salva, mas é exatamente a policy que a F72 deixa só com o termo de empresa — e anon sem sessão não tem empresa, então o dia em que o termo falhar aberto a leitura vira pública.',
    sql: `alter policy "leitura operador" on public.tipos_item to public;  ${MARCA}`,
    prova: {
      sql: `select roles::text = '{public}' from pg_policies
             where schemaname = 'public' and tablename = 'tipos_item' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.tipos_item' }],
  },
  {
    id: 'f66-escrita-confere-papel-e-esquece-tenant',
    roteiro: 'isolamento_tenant.sql',
    classe: 'escopo-cruzado',
    derruba: ['10g', '10g-bis'],
    porque:
      'A criação de colaborador confere o cargo e esquece a empresa: quem escreve na A cadastra colaborador com a empresa B (o WITH CHECK aceita o que a linha declara) — a escrita cruzada que a leitura recortada não pega, porque quem escreve não precisa ler. F72B: o cargo sem empresa (`pode_escrever()`) saiu na 0258; o mesmo defeito é conferir só que a pessoa escreve em ALGUMA empresa (o conjunto de escrita não vazio) sem comparar com a empresa da linha.',
    sql: `alter policy "escrita cria colaborador" on public.colaboradores
  with check ((select count(*) from public.empresas_de_escrita()) > 0);  ${MARCA}`,
    prova: {
      // F72B: a de antes (`not like '%empresas_de_escrita%'`) não serve — a forma de hoje ainda cita o conjunto; o que some é o `= ANY` da linha.
      sql: `select coalesce(with_check, '') not like '%ANY%' from pg_policies
             where schemaname = 'public' and tablename = 'colaboradores' and policyname = 'escrita cria colaborador'`,
      espera: 't',
    },
    policies: [{ nome: 'escrita cria colaborador', tabela: 'public.colaboradores' }],
  },
  {
    id: 'f66-rel-join-sem-empresa',
    roteiro: 'isolamento_tenant.sql',
    classe: 'escopo-cruzado',
    derruba: ['10i'],
    porque:
      'O relatório por motivo volta a juntar motivos só pelo código: para quem lê as duas empresas, cada saída com um código que as duas usam conta duas vezes — o número do relatório dobra sem que nenhuma linha a mais tenha acontecido.',
    sql: mutarFuncao(
      'public.rel_por_motivo_filiais(smallint[], date, date)',
      `  left join public.motivos mo on mo.codigo = m.motivo and mo.empresa_id = m.empresa_id
`,
      `  left join public.motivos mo on mo.codigo = m.motivo  ${MARCA}
`,
      'f66-rel-join-sem-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.rel_por_motivo_filiais(smallint[], date, date)'::regprocedure) not like '%mo.empresa_id = m.empresa_id%'`,
      espera: 't',
    },
  },

  // ===========================================================================
  // colaborador_uso_efetivo.sql — v1.71.2: a regra do USO EFETIVO (0180), um pedaço por mutação
  // ===========================================================================
  // A função nasce com `create function` (sem `or replace`), daí `mutarFuncaoSemReplace`. Cada mutação afrouxa UM
  // pedaço da regra (docs/PLAN-v1.71.1-v1.71.2.md §2.2) e o cenário que só aquele pedaço segura fica vermelho.
  {
    id: 'v1712-uso-conta-a-movimentacao-estornada',
    roteiro: 'colaborador_uso_efetivo.sql',
    classe: 'regra-de-negocio',
    derruba: ['u1'],
    porque:
      'A movimentação estornada volta a contar como uso: quem só teve uma saída desfeita por estorno some do filtro "Sem uso", e o administrador deixa de achar justamente o cadastro que sobrou do estorno.',
    sql: mutarFuncaoSemReplace(
      'public.colaboradores_uso_efetivo()',
      `           (x.id is null) as vale
`,
      `           true as vale  ${MARCA}
`,
      'v1712-uso-conta-a-movimentacao-estornada',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.colaboradores_uso_efetivo()'::regprocedure) not like '%(x.id is null) as vale%'`,
      espera: 't',
    },
  },
  {
    id: 'v1712-uso-conta-o-item-estornado',
    roteiro: 'colaborador_uso_efetivo.sql',
    classe: 'regra-de-negocio',
    derruba: ['u5'],
    porque:
      'O lançamento de item desfeito (e o próprio inverso) volta a contar como uso: a pessoa a quem um acessório foi entregue e devolvido por estorno passa a parecer em uso para sempre.',
    sql: mutarFuncaoSemReplace(
      'public.colaboradores_uso_efetivo()',
      `           (l.estorna_id is null and y.id is null) as vale
`,
      `           true as vale  ${MARCA}
`,
      'v1712-uso-conta-o-item-estornado',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.colaboradores_uso_efetivo()'::regprocedure) not like '%(l.estorna_id is null and y.id is null) as vale%'`,
      espera: 't',
    },
  },
  {
    id: 'v1712-uso-esquece-o-historico-em-texto',
    roteiro: 'colaborador_uso_efetivo.sql',
    classe: 'regra-de-negocio',
    derruba: ['u4'],
    porque:
      'A regra passa a olhar só o vínculo por id: toda pessoa que a fila de consolidação transformou em cadastro — cujo histórico só existe como texto — ganha o selo "Sem uso" por engano, e o administrador desativaria gente que recebeu equipamento.',
    sql: mutarFuncaoSemReplace(
      'public.colaboradores_uso_efetivo()',
      `      left join por_chave pc on pc.empresa_id = c.empresa_id and pc.chave = c.nome_chave
`,
      `      left join por_chave pc on false  ${MARCA}
`,
      'v1712-uso-esquece-o-historico-em-texto',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.colaboradores_uso_efetivo()'::regprocedure) like '%left join por_chave pc on false%'`,
      espera: 't',
    },
  },
  {
    id: 'v1712-uso-casa-a-chave-de-outra-empresa',
    roteiro: 'colaborador_uso_efetivo.sql',
    classe: 'escopo-cruzado',
    derruba: ['u8'],
    porque:
      'O casamento pela chave do nome perde o par de empresa: um homônimo de OUTRA empresa com registro válido lá tira do selo "Sem uso" o cadastro daqui, que nunca foi usado.',
    sql: mutarFuncaoSemReplace(
      'public.colaboradores_uso_efetivo()',
      `      left join por_chave pc on pc.empresa_id = c.empresa_id and pc.chave = c.nome_chave
`,
      `      left join por_chave pc on pc.chave = c.nome_chave  ${MARCA}
`,
      'v1712-uso-casa-a-chave-de-outra-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.colaboradores_uso_efetivo()'::regprocedure) not like '%pc.empresa_id = c.empresa_id%'`,
      espera: 't',
    },
  },
  {
    id: 'v1712-uso-esquece-o-detentor',
    roteiro: 'colaborador_uso_efetivo.sql',
    classe: 'regra-de-negocio',
    derruba: ['u6'],
    porque:
      'A regra deixa de olhar quem está com o equipamento hoje: a pessoa que recebeu o notebook na carga do go-live, sem movimentação vinculada, ganha o selo "Sem uso" enquanto o equipamento está com ela.',
    sql: mutarFuncaoSemReplace(
      'public.colaboradores_uso_efetivo()',
      `      left join detentores d on d.empresa_id = c.empresa_id and d.chave = c.nome_chave
`,
      `      left join detentores d on false  ${MARCA}
`,
      'v1712-uso-esquece-o-detentor',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.colaboradores_uso_efetivo()'::regprocedure) like '%left join detentores d on false%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// comprimento_por_coluna.sql e comprimento_comportamento.sql — F66B (12/11/2026): o comprimento é regra do banco.
// Uma mutação por classe de trava da fase que nenhum teste de mesa derruba (o injetor muta o BANCO; a trava de mesa lê
// as migrations, e não vê um banco que divergiu delas). "A exceção nominal ganha uma coluna que tem CHECK" não entra:
// é edição do ROTEIRO, não do banco — provada pela auto-sabotagem S5 e pela evidência A6 (PLAN-F66B, decisão 13).
// =============================================================================
/** @type {Mutacao[]} */
const F66B_COMPRIMENTO = [
  {
    id: 'f66b-check-some',
    roteiro: 'comprimento_por_coluna.sql',
    classe: 'teto-de-comprimento',
    derruba: ['C1'],
    porque:
      'O CHECK de comprimento de uma coluna some do banco: a ficha volta a aceitar hostname de qualquer tamanho por fora da tela, e nada no catálogo nem no CI acusaria — a coluna simplesmente fica sem teto de novo.',
    sql: `alter table public.ativos drop constraint ativos_hostname_tamanho;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_constraint where conname = 'ativos_hostname_tamanho')`,
      espera: 't',
    },
  },
  {
    id: 'f66b-check-not-valid',
    roteiro: 'comprimento_por_coluna.sql',
    classe: 'teto-de-comprimento',
    derruba: ['C3', 'C9'],
    porque:
      'O CHECK de comprimento recriado NOT VALID: as linhas que já existiam deixam de ser conferidas — um texto acima do teto gravado antes da recriação mora na tabela com o banco dizendo que a regra vale.',
    sql: `alter table public.tipos_item drop constraint tipos_item_rotulo_tamanho; alter table public.tipos_item add constraint tipos_item_rotulo_tamanho check (char_length(rotulo) <= 60) not valid;  ${MARCA}`,
    prova: {
      sql: `select not convalidated from pg_constraint where conname = 'tipos_item_rotulo_tamanho'`,
      espera: 't',
    },
  },
  {
    id: 'f66b-check-octet-length',
    roteiro: 'comprimento_por_coluna.sql',
    classe: 'teto-de-comprimento',
    derruba: ['C2'],
    porque:
      'O CHECK troca char_length por octet_length com o MESMO nome: o teto passa a contar bytes, e um nome de kit com acento que a tela aceita (80 caracteres) leva 23514 — a forma errada que um grep pelo nome da constraint não distingue da certa.',
    sql: `alter table public.kits_modelos drop constraint kits_modelos_nome_tamanho; alter table public.kits_modelos add constraint kits_modelos_nome_tamanho check (octet_length(nome) <= 80);  ${MARCA}`,
    prova: {
      sql: `select pg_get_constraintdef(oid) like '%octet_length%' from pg_constraint where conname = 'kits_modelos_nome_tamanho'`,
      espera: 't',
    },
  },
  {
    id: 'f66b-teto-sobe-sem-a-fonte',
    roteiro: 'comprimento_por_coluna.sql',
    classe: 'teto-de-comprimento',
    derruba: ['C4'],
    porque:
      'O teto de uma coluna sobe no banco sem a fonte única: a observação do relatório passa a aceitar 5000 caracteres que nenhuma tela grava e nenhuma frase do 23514 cita — o banco e a fonte divergem em silêncio.',
    sql: `alter table public.relatorios_gerados drop constraint relatorios_gerados_observacao_tamanho; alter table public.relatorios_gerados add constraint relatorios_gerados_observacao_tamanho check (char_length(observacao) <= 5000);  ${MARCA}`,
    prova: {
      sql: `select pg_get_constraintdef(oid) like '%<= 5000%' from pg_constraint where conname = 'relatorios_gerados_observacao_tamanho'`,
      espera: 't',
    },
  },
  {
    id: 'f66b-coluna-nova-sem-teto',
    roteiro: 'comprimento_por_coluna.sql',
    classe: 'teto-de-comprimento',
    derruba: ['C1'],
    porque:
      'Uma coluna de texto NOVA numa tabela de negócio, sem CHECK: a próxima fase que acrescente um campo livre reabre a bomba de 500 MB — a trava tem de achá-la pelo catálogo, não por uma lista de 65 nomes.',
    sql: `alter table public.filiais add column apelido_curto text;  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'filiais' and column_name = 'apelido_curto')`,
      espera: 't',
    },
  },
  {
    id: 'f66b-import-por-fora-sem-teto',
    roteiro: 'comprimento_comportamento.sql',
    classe: 'teto-de-comprimento',
    derruba: ['I1', 'I2'],
    porque:
      'Sem o CHECK da marca, a RPC do import chamada por fora (JWT de administrador, jsonb cru, sem a conferência) grava a marca longa E substitui o acervo da filial — o desvio que a F66B fecha, de volta.',
    sql: `alter table public.ativos drop constraint ativos_marca_tamanho;  ${MARCA}`,
    prova: {
      sql: `select not exists (select 1 from pg_constraint where conname = 'ativos_marca_tamanho')`,
      espera: 't',
    },
  },
  {
    id: 'f66b-chave-com-o-teto-da-origem',
    roteiro: 'comprimento_comportamento.sql',
    classe: 'teto-de-comprimento',
    derruba: ['K2'],
    porque:
      'O teto da chave derivada igual ao da origem (120, e não 3×): um nome legítimo de 120 caracteres cuja normalização expande (U+FB2C vira três) passa a ser recusado com 23514 — o bug latente da chave que herda o teto da origem sem prova.',
    sql: `alter table public.colaboradores drop constraint colaboradores_nome_chave_tamanho; alter table public.colaboradores add constraint colaboradores_nome_chave_tamanho check (char_length(nome_chave) <= 120);  ${MARCA}`,
    prova: {
      sql: `select pg_get_constraintdef(oid) like '%<= 120%' from pg_constraint where conname = 'colaboradores_nome_chave_tamanho'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F67 — o cargo POR EMPRESA, a definer por empresa e as destrutivas (migrations 0185–0193)
// =============================================================================
// docs/PLAN-F67.md, decisão 16: UMA mutação por classe de trava que nenhum teste de mesa derruba — cada uma vira o
// defeito que a fase existe para impedir, e o roteiro da fase tem de ficar vermelho no rótulo dela.
/** A view da mesa como a 0191 a escreve (o texto inteiro, para recriá-la com UMA troca). */
function viewDaMesaF67() {
  const sql = readFileSync(join(process.cwd(), 'supabase', 'migrations', '0191_mesa_por_empresa.sql'), 'utf8').replace(/\r\n/g, '\n')
  const inicio = sql.indexOf('create or replace view public.v_conflitos_filiais\n')
  if (inicio === -1) throw new Error('viewDaMesaF67: a 0191 não tem mais a view v_conflitos_filiais')
  const fim = fimDoComando(sql, inicio)
  if (fim === -1) throw new Error('viewDaMesaF67: a view da 0191 não fecha')
  return sql.slice(inicio, fim)
}

/** @type {Mutacao[]} */
const F67_CARGO_POR_EMPRESA = [
  {
    id: 'f67-unidade-cargo-antes-da-empresa',
    roteiro: 'cargo_por_empresa.sql',
    classe: 'ordem-de-guarda-invertida',
    derruba: ['P4'],
    porque:
      'pode_escrever_unidade passa a olhar o CARGO antes da EMPRESA da filial: o admin da A que informa a filial da B é aprovado pelo ramo de cargo — ele é admin em algum lugar. É a ordem que a fase inteira existe para impor (a empresa antes do cargo), invertida por um movimento de bloco que um diff mal lido deixaria passar.',
    sql: mutarFuncaoSemReplace(
      'public.pode_escrever_unidade(uuid, smallint)',
      `  if not public.filial_da_empresa(p_empresa, p_filial) then
    return false;
  end if;

  v_papel := public.papel_na_empresa(p_empresa);

  -- dev/admin escrevem em toda filial DA EMPRESA, inclusive a desativada (sem \`where f.ativo\`, de propósito).
  if v_papel in ('dev', 'admin') then
    return true;
  end if;`,
      `  v_papel := public.papel_na_empresa(p_empresa);
  if v_papel in ('dev', 'admin') then  ${MARCA}
    return true;
  end if;
  if not public.filial_da_empresa(p_empresa, p_filial) then
    return false;
  end if;`,
      'f67-unidade-cargo-antes-da-empresa',
    ),
    prova: provaMarca('public.pode_escrever_unidade(uuid, smallint)'),
  },
  {
    id: 'f67-piso-num-corpo',
    roteiro: 'cargo_por_empresa.sql',
    classe: 'piso-sem-par',
    derruba: ['Qa', 'P5'],
    porque:
      'pode_escrever_filial volta a consultar o PISO (e_admin(), o cargo mais forte em QUALQUER empresa) antes da empresa da filial: o admin da A escreve na filial da B. É o consumidor sem par que a F67 converteu — o piso só vale pareado numa policy, nunca sozinho num corpo. F72B: a 0258 derrubou o piso; alguém que o queira de volta num corpo tem de RECRIAR `e_admin()` (a mutação o faz, no mesmo comando) — e a Qa acusa o corpo que chama o cargo sem empresa, a P5 o admin da A escrevendo na filial da B.',
    sql: `${E_ADMIN_DE_VOLTA}
${mutarFuncao(
      'public.pode_escrever_filial(smallint)',
      '  return public.pode_escrever_unidade(public.empresa_da_filial(fid), fid);',
      `  if public.e_admin() then  ${MARCA}
    return true;
  end if;
  return public.pode_escrever_unidade(public.empresa_da_filial(fid), fid);`,
      'f67-piso-num-corpo',
    )}`,
    prova: provaMarca('public.pode_escrever_filial(smallint)'),
  },
  {
    id: 'f67-apagar-ativo-sem-recusa-de-empresa',
    roteiro: 'isolamento_tenant.sql',
    classe: 'escopo-cruzado',
    derruba: ['10l'],
    // F69B (04/12/2026): o ator do 10l era o dev da A; sem dev de empresa, o admin da A é barrado antes, pelo cargo. O 10l ganhou as
    // oito chamadas da PLATAFORMA (dev em toda empresa) informando a A com a linha ou a filial da B — é ela quem chega à recusa por linha.
    porque:
      'apagar_ativo deixa de conferir que a LINHA é da empresa informada: a plataforma, dev em toda empresa, informando a A, apaga um ativo da B pelo id. A trava de cargo continua certa — é o registro que é de outra empresa, e só a recusa por linha o vê.',
    sql: mutarFuncaoSemReplace(
      'public.apagar_ativo(uuid, uuid, text, text)',
      `  if not exists (select 1 from public.ativos a where a.id = p_ativo and a.empresa_id = p_empresa) then
    raise exception 'Este registro pertence a outra empresa.' using errcode = '42501';
  end if;`,
      `  ${MARCA}
  -- (a recusa de registro de outra empresa foi removida daqui)`,
      'f67-apagar-ativo-sem-recusa-de-empresa',
    ),
    prova: provaMarca('public.apagar_ativo(uuid, uuid, text, text)'),
  },
  {
    id: 'f67-view-da-mesa-sem-particao',
    roteiro: 'conflito_entre_empresas.sql',
    classe: 'particao-perdida',
    derruba: ['C1'],
    porque:
      'O grupo de conflito da mesa volta a ser decidido pela CHAVE sozinha, atravessando empresas: o mesmo patrimônio numa filial da A e noutra da B vira "conflito" nas duas mesas, e o administrador de cada uma passa a ver (e a apagar) um cadastro que é legítimo do outro lado. A identidade do ativo é por empresa desde a F65.',
    sql: trocarNoCorpo(
      viewDaMesaF67(),
      `grupos as (
  select i.empresa, i.chave
    from ident i
   where i.chave is not null
   group by i.empresa, i.chave
  having count(distinct i.filial_id) > 1
)`,
      `grupos as (  ${MARCA}
  select i.empresa, i.chave
    from ident i
   where i.chave in (select i2.chave from ident i2 where i2.chave is not null
                      group by i2.chave having count(distinct i2.filial_id) > 1)
   group by i.empresa, i.chave
)`,
      'f67-view-da-mesa-sem-particao',
    ),
    prova: {
      sql: `select pg_get_viewdef('public.v_conflitos_filiais'::regclass) like '%i2.chave%'`,
      espera: 't',
    },
  },
  {
    id: 'f67-sentinela-do-tudo-sem-empresa',
    roteiro: 'cargo_por_empresa.sql',
    classe: 'chave-de-trava-cruzada',
    derruba: ['D4'],
    porque:
      'A sentinela de advisory do "tudo" do reset volta a ser -1, a mesma para TODA empresa: o reset da A e o import de uma filial da B passam a se esperar — e, pior, a chave deixa de dizer de quem é a trava. Com a empresa na chave, cada empresa serializa só consigo mesma.',
    // F67B: a 0195/0199 recriam `resetar_acervo` com `create or replace` — `mutarFuncao`.
    sql: mutarFuncao(
      'public.resetar_acervo(uuid, smallint, text, text, text, jsonb)',
      "    perform pg_advisory_xact_lock(hashtext('import_substituir'), hashtext(p_empresa::text));",
      `    perform pg_advisory_xact_lock(hashtext('import_substituir'), -1);  ${MARCA}`,
      'f67-sentinela-do-tudo-sem-empresa',
    ),
    prova: provaMarca('public.resetar_acervo(uuid, smallint, text, text, text, jsonb)'),
  },
  {
    id: 'f67-gatilho-do-termo-desligado',
    roteiro: 'termo_bloqueado.sql',
    classe: 'guarda-neutralizada',
    derruba: ['T1'],
    porque:
      'O gatilho que recusa o termo de empresa sem modelo próprio deixa de recusar: a empresa B passa a gerar termo com o modelo, a marca e os dizeres da WAP — um documento assinado em nome de outra empresa. O gatilho é a única barreira que não depende do caminho (service role, SQL Editor, RPC).',
    // ⚠ O CORPO, e não `disable trigger`: a fixture da F65 (`pg_temp.f65_plantar`, _asserts.sql) desliga e RELIGA o
    // gatilho para plantar o termo da B — um `disable` da mutação seria desfeito pelo próprio roteiro (medido na mesa:
    // "não detectada" sem nenhum ✗). Neutralizar a função é o defeito que a fixture não desfaz.
    sql: mutarFuncaoSemReplace(
      'public.termo_exige_modelo_da_empresa()',
      '  if not (new.empresa_id = any (public.empresas_com_modelo_de_termo())) then',
      `  if false then  ${MARCA}`,
      'f67-gatilho-do-termo-desligado',
    ),
    prova: provaMarca('public.termo_exige_modelo_da_empresa()'),
  },
  {
    id: 'f67-outro-admin-conta-todas-as-empresas',
    roteiro: 'isolamento_tenant.sql',
    classe: 'escopo-cruzado',
    derruba: ['10m'],
    porque:
      'A trava do último administrador passa a contar os administradores de TODAS as empresas: o último admin da B é rebaixado ou desativado porque a A tem administradores, e /admin fica trancado para a B. A trava protege uma empresa de ficar sem administração — e isso só se responde por empresa.',
    sql: mutarFuncao(
      'public.existe_outro_admin_ativo(uuid, uuid)',
      '     where m.empresa_id = p_escopo\n',
      `     where true  ${MARCA}\n`,
      'f67-outro-admin-conta-todas-as-empresas',
    ),
    prova: provaMarca('public.existe_outro_admin_ativo(uuid, uuid)'),
  },
]


// =============================================================================
// F67B (16/11/2026) — STORAGE E REALTIME POR EMPRESA: cada mutação derruba uma trava DESTA fase por estado de banco
// =============================================================================
// A régua da F63–F67: mutação só onde ela derruba um cenário NOMEADO desta fase. As do bucket `backups-import` voltam a
// policy ao que ela era (a legada para todos), abrem a cláusula legada, deixam gravar backup novo na forma antiga ou
// afrouxam a forma; as do bucket `termos` devolvem a leitura sem a membership, o `coalesce(…, true)` e o degenerado de
// qualquer admin; as da ferramenta de órfão tiram a guarda da plataforma e a idade mínima; a da 12ª reconhece cópia nova
// sem trilha; a do Realtime põe replica identity FULL. O roteiro é `storage_por_empresa.sql` (e o catálogo, na última).
const POLICY_BACKUP = (nome) => `select coalesce(qual, '') || coalesce(with_check, '') from pg_policies
             where schemaname = 'storage' and tablename = 'objects' and policyname = '${nome}'`

/** @type {Mutacao[]} */
const F67B_STORAGE = [
  {
    id: 'f67b-backup-lido-pela-legada-de-novo',
    roteiro: 'storage_por_empresa.sql',
    classe: 'escopo-cruzado',
    derruba: ['B2', 'B3'],
    porque:
      'A leitura do bucket de backups volta a ser a de antes da F67B: o admin da WAP lê o dump de QUALQUER empresa (o caminho deixa de decidir), e o admin da outra empresa não lê nem o próprio. É exatamente o vazamento que a fase fecha — o backup é o acervo inteiro de uma filial, com nome de colaborador e patrimônio.',
    sql: `alter policy "backups-import leitura operador" on storage.objects
  using (bucket_id = 'backups-import' and (select public.e_admin_na(public.empresa_legada())));`,
    prova: { sql: `select (${POLICY_BACKUP('backups-import leitura operador')}) not like '%empresa_do_caminho_backup%'`, espera: 't' },
    policies: [{ nome: 'backups-import leitura operador', tabela: 'storage.objects' }],
  },
  {
    id: 'f67b-clausula-legada-sem-lista-fechada',
    roteiro: 'storage_por_empresa.sql',
    classe: 'escopo-cruzado',
    derruba: ['B2', 'B6', 'L3'],
    porque:
      'A cláusula legada (decisão 16/11-1) perde a lista FECHADA das formas antigas: o admin da WAP passa a ler qualquer objeto do bucket — o backup da outra empresa na forma nova inclusive. A cláusula existe para os backups ANTIGOS, e só para eles; sem a lista, ela é a porta inteira.',
    sql: `alter policy "backups-import leitura operador" on storage.objects
  using (bucket_id = 'backups-import'
    and (public.empresa_do_caminho_backup(name) = any (array (select public.empresas_de_admin()))
         or (select public.e_admin_na(public.empresa_legada()))));`,
    prova: { sql: `select (${POLICY_BACKUP('backups-import leitura operador')}) not like '%caminho_backup_legado%'`, espera: 't' },
    policies: [{ nome: 'backups-import leitura operador', tabela: 'storage.objects' }],
  },
  {
    id: 'f67b-backup-novo-na-forma-antiga',
    roteiro: 'storage_por_empresa.sql',
    classe: 'escopo-cruzado',
    derruba: ['B9'],
    porque:
      'A gravação volta a aceitar a forma ANTIGA para o admin da WAP: um backup novo nasce sem a empresa no caminho — e a forma antiga é lida pela cláusula legada, que não sabe de que empresa ele é. A janela zero da contração existe para que nenhum objeto novo nasça assim.',
    sql: `alter policy "backups-import insere operador" on storage.objects
  with check (bucket_id = 'backups-import'
    and (public.empresa_do_caminho_backup(name) = any (array (select public.empresas_de_admin()))
         or (public.caminho_backup_legado(name) and (select public.e_admin_na(public.empresa_legada())))));`,
    prova: { sql: `select (${POLICY_BACKUP('backups-import insere operador')}) like '%caminho_backup_legado%'`, espera: 't' },
    policies: [{ nome: 'backups-import insere operador', tabela: 'storage.objects' }],
  },
  {
    id: 'f67b-empresa-do-caminho-sem-a-forma',
    roteiro: 'storage_por_empresa.sql',
    classe: 'guarda-afrouxada',
    derruba: ['B6', 'E1'],
    porque:
      'A empresa do caminho passa a ser lida de QUALQUER nome que tenha `/empresa-<uuid>/`, sem a forma ancorada da família: um caminho malformado com a empresa no meio vira alcançável pelo admin dela — e um nome fora de toda forma é material de replay que as RPCs não reconhecem.',
    sql: mutarFuncaoSemReplace(
      'public.empresa_do_caminho_backup(text)',
      `  select case
           when p_nome ~ '^import/empresa-`,
      `  select case  ${MARCA}
           when p_nome ~ '/empresa-[0-9a-f-]{36}/' then substring(p_nome from '/empresa-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/')::uuid
           when p_nome ~ '^import/empresa-`,
      'f67b-empresa-do-caminho-sem-a-forma',
    ),
    prova: provaMarca('public.empresa_do_caminho_backup(text)'),
  },
  {
    id: 'f67b-termo-lido-sem-membership',
    roteiro: 'storage_por_empresa.sql',
    classe: 'escopo-cruzado',
    derruba: ['T3', 'T6'],
    porque:
      'O `.docx` passa a ser lido por quem quer que exista uma LINHA que o referencie, sem ser membro da empresa dela: o termo de responsabilidade da outra empresa — nome, CPF de quem assinou — abre para qualquer sessão.',
    sql: mutarFuncao(
      'public.pode_ler_arquivo_termo(text)',
      '       and public.papel_na_empresa(t.empresa_id) is not null\n',
      `       and true  ${MARCA}\n`,
      'f67b-termo-lido-sem-membership',
    ),
    prova: provaMarca('public.pode_ler_arquivo_termo(text)'),
  },
  {
    id: 'f67b-termo-sem-linha-gravavel',
    roteiro: 'storage_por_empresa.sql',
    classe: 'guarda-afrouxada',
    derruba: ['T8'],
    porque:
      'O `coalesce(…, false)` volta a `true`: um `.docx` que nenhuma linha referencia volta a ser gravável por qualquer um que escreva — o arquivo que não pertence a empresa nenhuma, e que depois nenhuma tela alcança. É o estado de antes da contração, que a inversão do persistirTermo existe para encerrar.',
    sql: mutarFuncao(
      'public.pode_escrever_arquivo_termo(text)',
      '    false\n  )',
      `    true  ${MARCA}\n  )`,
      'f67b-termo-sem-linha-gravavel',
    ),
    prova: provaMarca('public.pode_escrever_arquivo_termo(text)'),
  },
  {
    id: 'f67b-degenerado-de-qualquer-admin',
    roteiro: 'storage_por_empresa.sql',
    classe: 'escopo-cruzado',
    derruba: ['D2'],
    porque:
      'O termo DEGENERADO (sem ativo) volta a ser apagável por qualquer admin, de qualquer empresa: o admin da B apaga a linha e o `.docx` de um termo da A. A não-imortalidade da 0069 é por empresa desde a F67B.',
    // F72B: `e_admin()` (admin em QUALQUER empresa) saiu na 0258; o mesmo "qualquer admin" é o conjunto de admin não vazio.
    sql: mutarFuncaoSemReplace(
      'public.pode_escrever_termo(uuid, uuid[])',
      'then public.e_admin_na(p_empresa)',
      `then (select count(*) from public.empresas_de_admin()) > 0  ${MARCA}\n`,
      'f67b-degenerado-de-qualquer-admin',
    ),
    prova: provaMarca('public.pode_escrever_termo(uuid, uuid[])'),
  },
  {
    id: 'f67b-orfao-sem-guarda-de-plataforma',
    // F67C (16/11/2026): a ferramenta ganhou a assinatura com a empresa (0204) e a antiga (text, text, text) saiu na 0206 —
    // as duas mutações dela miram a assinatura NOVA (o mesmo corpo, os mesmos trechos).
    roteiro: 'storage_por_empresa.sql',
    classe: 'guarda-removida',
    derruba: ['O1'],
    porque:
      'A ferramenta de órfão perde a guarda da plataforma: o admin de uma empresa recebe a lista dos `.docx` sem registro de TODAS — e a action copia e remove o que a RPC devolveu. Um `.docx` sem linha não é de empresa nenhuma; quem o limpa é a plataforma.',
    sql: mutarFuncaoSemReplace(
      'public.registrar_limpeza_termos_sem_linha(uuid, text, text, text)',
      '  if not public.e_plataforma() then',
      `  if false then  ${MARCA}`,
      'f67b-orfao-sem-guarda-de-plataforma',
    ),
    prova: provaMarca('public.registrar_limpeza_termos_sem_linha(uuid, text, text, text)'),
  },
  {
    id: 'f67b-orfao-lista-o-recem-nascido',
    roteiro: 'storage_por_empresa.sql',
    classe: 'guarda-removida',
    // O3 cai junto e por construção: a frase de confirmação do roteiro conta só os de mais de 1 hora, e a RPC mutada
    // conta também o recém-nascido — ela recusa, e a lista não volta.
    derruba: ['O3', 'O4'],
    porque:
      'A ferramenta de órfão perde a idade mínima: um `.docx` recém-subido pelo código anterior à F67B (o arquivo ANTES da linha) entra na lista e é copiado e removido segundos antes de a linha dele nascer — um termo assinado sem arquivo.',
    sql: mutarFuncaoSemReplace(
      'public.registrar_limpeza_termos_sem_linha(uuid, text, text, text)',
      "       and o.created_at < now() - interval '1 hour'\n",
      `       and true  ${MARCA}\n`,
      'f67b-orfao-lista-o-recem-nascido',
    ),
    prova: provaMarca('public.registrar_limpeza_termos_sem_linha(uuid, text, text, text)'),
  },
  {
    id: 'f67b-12a-copia-nova-sem-trilha',
    roteiro: 'storage_por_empresa.sql',
    classe: 'integridade-estrutural',
    derruba: ['F3'],
    porque:
      'A 12ª checagem passa a reconhecer como CÓPIA qualquer `.docx` sob a forma nova do apagar ativo, sem conferir a trilha: um objeto plantado sob `ativo/empresa-<uuid>/…` some da contagem de órfãos. A checagem existe para que nada fique no bucket sem uma operação que o explique.',
    sql: mutarFuncao(
      'public.checagens_integridade_nucleo()',
      `            where ea.acao = 'ativo_apagado'
              and (ea.detalhe->>'ativo_id')
                  = substring(o.name from '^ativo/empresa-[0-9a-f-]{36}/([0-9a-fA-F-]{36})/termos/')`,
      `            where (o.name ~ '^ativo/empresa-')  ${MARCA}`,
      'f67b-12a-copia-nova-sem-trilha',
    ),
    prova: provaMarca('public.checagens_integridade_nucleo()'),
  },
  {
    id: 'f67b-backup-sem-empresa-gravavel-pela-plataforma',
    roteiro: 'storage_por_empresa.sql',
    classe: 'guarda-afrouxada',
    derruba: ['B6'],
    porque:
      'A gravação deixa de exigir a empresa do caminho e passa a aceitar qualquer admin em qualquer nome: um objeto fora de toda forma (nem nova, nem antiga) nasce no bucket — invisível para a 12ª reconhecer e para a cláusula legada ler, mas material de replay sob um nome que a RPC não confere.',
    // F72B: o `(select public.e_admin())` (admin em qualquer empresa) saiu na 0258; o mesmo "qualquer admin em qualquer nome" é o conjunto de admin não vazio.
    sql: `alter policy "backups-import insere operador" on storage.objects
  with check (bucket_id = 'backups-import' and (select count(*) from public.empresas_de_admin()) > 0);`,
    prova: { sql: `select (${POLICY_BACKUP('backups-import insere operador')}) not like '%empresa_do_caminho_backup%'`, espera: 't' },
    policies: [{ nome: 'backups-import insere operador', tabela: 'storage.objects' }],
  },
  {
    id: 'f67b-realtime-replica-identity-full',
    roteiro: 'catalogo_policies.sql',
    classe: 'superficie-publica',
    derruba: ['9e'],
    porque:
      'Uma tabela da publication do Realtime passa a replica identity FULL. O DELETE não passa pela RLS no Realtime (o evento vai a todo assinante); com a RLS ligada a doc garante que o old leva só a chave primária, mas com FULL e a RLS desligada (a RLS ligada é de outro roteiro) iria a linha antiga inteira — o filtro de empresa do cliente não segura nada. A 9e trava a forma conservadora para que isso nunca entre em silêncio.',
    sql: 'alter table public.anotacoes replica identity full;',
    prova: { sql: "select relreplident = 'f' from pg_class where oid = 'public.anotacoes'::regclass", espera: 't' },
  },
  // As duas abaixo vieram da REVISÃO ADVERSARIAL da F67B (16/11/2026): a 9c e a 9d não tinham mutação, e a ordem lista
  // "uma tabela da publication sem o recorte" entre as candidatas.
  {
    id: 'f67b-realtime-select-sem-recorte',
    roteiro: 'catalogo_policies.sql',
    classe: 'recorte-esquecido',
    derruba: ['9d'],
    porque:
      'A policy de SELECT de uma tabela da publication do Realtime perde o recorte de empresa e volta ao texto de antes da F66, só o "tem cargo em alguma empresa" (o piso que a F72 tirou da leitura e a 0258 derrubou, na forma que sobrou: o conjunto do membro não vazio): todo logado de qualquer empresa passa a receber, pelo postgres_changes, o INSERT de anotações de todas — o filtro de empresa do cliente é ruído, e é esta policy que o Realtime confere por assinante.',
    sql: `alter policy "leitura operador" on public.anotacoes
  using ((select count(*) from public.empresas_do_membro()) > 0);`,
    prova: {
      // F72B: a forma de hoje ainda cita o conjunto; o que some é o `= ANY` do recorte.
      sql: `select coalesce(qual, '') not like '%ANY%'
              from pg_policies
             where schemaname = 'public' and tablename = 'anotacoes' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.anotacoes' }],
  },
  {
    id: 'f67b-realtime-tabela-sem-select',
    roteiro: 'catalogo_policies.sql',
    classe: 'recorte-esquecido',
    derruba: ['9c'],
    porque:
      'Uma tabela da publication do Realtime fica sem policy de SELECT: com a RLS ligada ninguém recebe nada (o selo "ao vivo" mente em silêncio), e com a RLS desligada todos recebem tudo. A 9c exige a policy em toda tabela publicada, para que a decisão por assinante exista.',
    sql: 'drop policy "leitura operador" on public.anotacoes;',
    prova: {
      sql: `select not exists (select 1 from pg_policies
                              where schemaname = 'public' and tablename = 'anotacoes' and policyname = 'leitura operador')`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.anotacoes' }],
  },
]

// =============================================================================
// F67C (16/11/2026) — o fim do default: toda escrita diz a empresa (docs/PLAN-F67C.md §4 e decisão 17)
// =============================================================================
// Uma mutação por classe de trava desta fase que nenhum teste de mesa já derruba. As duas da F63/F64 que EXIGIAM o
// default (`*-default-literal`) mudaram de sentido e cobrem "o default de volta" nos lotes 1 e 2; aqui, o de `filiais`,
// o de uma tabela FUTURA, a função que esquece a coluna e a que grava a empresa de quem chama em vez da do pai. O
// `update motivos` sem a empresa e o `restaurar.mjs` sem o preenchimento são TS/JS — o injetor muta o BANCO e não os
// alcança: as sabotagens E e F são de mesa (declarado na ata).
/** @type {Mutacao[]} */
const F67C_ESCRITA = [
  {
    id: 'f67c-default-de-volta-filiais',
    roteiro: 'catalogo_policies.sql',
    classe: 'default-de-volta',
    derruba: ['15c', '15l'],
    porque:
      'O default public.empresa_legada() volta em filiais.empresa_id: uma filial criada por um caminho que esqueça a empresa nasceria da WAP por omissão — e, com duas empresas, a filial da B nasceria da WAP sem erro nenhum. A 15c (a forma derivada do catálogo, que cobre filiais) e a 15l (nenhuma empresa_id de public com default) têm de acusar.',
    sql: `alter table public.filiais alter column empresa_id set default public.empresa_legada();  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum where d.adrelid = 'public.filiais'::regclass and a.attname = 'empresa_id')`,
      espera: 't',
    },
  },
  {
    id: 'f67c-default-em-tabela-nova',
    roteiro: 'catalogo_policies.sql',
    classe: 'default-de-volta',
    derruba: ['15l'],
    porque:
      'Uma tabela NOVA de public nasce com `empresa_id … default public.empresa_legada()` — o defeito que a F67C tirou das 20 voltando por uma porta que nenhuma lista nominal conhece. A 15l é derivada do CATÁLOGO justamente para pegar a tabela futura pelo nome.',
    sql: `create table public.f67c_sabotagem_default (id int primary key, empresa_id uuid not null default public.empresa_legada() references public.empresas (id));  ${MARCA}`,
    prova: { sql: `select to_regclass('public.f67c_sabotagem_default') is not null`, espera: 't' },
  },
  {
    id: 'f67c-funcao-sem-empresa',
    roteiro: 'catalogo_policies.sql',
    classe: 'escrita-sem-empresa',
    derruba: ['15m'],
    porque:
      'Uma das funções que gravam no acervo (lancar_itens_lote, o lançamento de acerto) volta a inserir SEM empresa_id na lista de colunas: com o default fora, o lançamento leva 23502 na cara do operador; com o default de volta, nasceria da WAP calado. A 15m (todo INSERT numa das 20 no corpo de uma função tem a coluna) tem de acusar pelo nome da função.',
    sql: mutarFuncao(
      'public.lancar_itens_lote(jsonb, uuid)',
      `          empresa_id, item_id, filial_id, tipo, quantidade, data,
          colaborador, colaborador_id, observacao, chamado, criado_por, regularizacao
        ) values (
          public.empresa_da_filial(v_filial),
`,
      `          item_id, filial_id, tipo, quantidade, data,
          colaborador, colaborador_id, observacao, chamado, criado_por, regularizacao
        ) values (  ${MARCA}
`,
      'f67c-funcao-sem-empresa',
    ),
    prova: {
      sql: `select (length(p.prosrc) - length(replace(p.prosrc, 'empresa_da_filial(v_filial)', ''))) / length('empresa_da_filial(v_filial)') = 1
              from pg_proc p where p.oid = 'public.lancar_itens_lote(jsonb,uuid)'::regprocedure`,
      espera: 't',
    },
  },
  {
    id: 'f67c-empresa-de-quem-chama',
    roteiro: 'escrita_por_empresa.sql',
    classe: 'empresa-errada',
    derruba: ['E11'],
    porque:
      'Uma das funções que gravam no acervo (lancar_itens_lote, o lançamento normal) passa a gravar a empresa LEGADA — a de "quem chama" no mundo de uma empresa só — em vez da empresa da FILIAL da linha: com duas empresas, o lançamento de um membro da B nasce da WAP (ou é recusado pela FK composta / pela policy, com a causa escondida). O roteiro da escrita por empresa (a bateria da B) tem de acusar pela função.',
    sql: mutarFuncao(
      'public.lancar_itens_lote(jsonb, uuid)',
      `          public.empresa_da_filial(v_filial),
          v_item_id::smallint, v_filial, v_tipo::public.tipo_lancamento, v_normal,`,
      `          public.empresa_legada(),  ${MARCA}
          v_item_id::smallint, v_filial, v_tipo::public.tipo_lancamento, v_normal,`,
      'f67c-empresa-de-quem-chama',
    ),
    prova: {
      sql: `select position('public.empresa_legada(),' in p.prosrc) > 0
              from pg_proc p where p.oid = 'public.lancar_itens_lote(jsonb,uuid)'::regprocedure`,
      espera: 't',
    },
  },
]

// =====================================================================================================================
// F68 (19/11/2026) — A PORTA PÚBLICA POR EMPRESA (docs/PLAN-F68.md, decisão 19). Uma mutação por classe de trava desta
// fase que nenhum teste de mesa já derruba (a mesa lê o DISCO; estas mudam o BANCO): o par nominal de anon
// (catalogo_secdef 4b, nas duas direções), a diagonal, a lista branca com uma chave de pessoa, o vencimento e a revogação
// da sessão ignorados, o teto por empresa removido, as cinco recusas com caras diferentes e a guarda de admin da empresa
// removida da gestão. Cada uma medida DETECTADA na mesa PGlite antes do push (docs/f68-evidencias/E-mutacoes/).
// Fora, com o motivo na ata: "a busca de candidatas sem a empresa" — o roteiro ABORTA pela FK composta da sessão (a
// segunda defesa), e o injetor leria "abortou", não "detectou" (a sabotagem B a prova à parte); e "scrypt abrindo" —
// sem o filtro `like '$2%'` a linha scrypt continua sem abrir (o crypt de um sal que não é bcrypt não casa o hash),
// então não há mutação de um ponto que a derrube.
// =====================================================================================================================
/** @type {Mutacao[]} */
const F68_PORTA_PUBLICA = [
  {
    id: 'f68-porta-executavel-por-authenticated',
    roteiro: 'catalogo_secdef.sql',
    classe: 'porta-de-anon-alargada',
    derruba: ['4b'],
    porque:
      'Uma das duas portas de anon passa a ser executável também por authenticated "só por enquanto". Um operador logado alcançaria a função que serve o relatório por SESSÃO DA PORTA — e o par do catálogo existe para que só anon a execute.',
    sql: `grant execute on function public.relatorio_publico_dados(text, text, text, jsonb) to authenticated;  ${MARCA}`,
    prova: {
      sql: `select has_function_privilege('authenticated', 'public.relatorio_publico_dados(text, text, text, jsonb)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f68-porta-revogada-de-anon',
    roteiro: 'catalogo_secdef.sql',
    classe: 'porta-de-anon-fechada-em-silencio',
    derruba: ['4b'],
    porque:
      'A porta de entrada deixa de ser executável por anon. A 4a (nenhuma além das duas) ficaria VERDE — é exatamente o caso que a segunda metade do par existe para pegar: sem ela, fechar a porta por engano passaria pelo catálogo.',
    sql: `revoke execute on function public.relatorio_publico_abrir(text, text, text) from anon;  ${MARCA}`,
    prova: {
      sql: `select not has_function_privilege('anon', 'public.relatorio_publico_abrir(text, text, text)'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f68-dados-sem-a-diagonal',
    roteiro: 'isolamento_viewer.sql',
    classe: 'diagonal-aberta',
    derruba: ['V5'],
    porque:
      'relatorio_publico_dados deixa de conferir o slug da rota contra a empresa da sessão. A sessão de A com o slug de B passaria — a página da empresa B mostraria o cabeçalho e os dados de A (a diagonal da ficha F68).',
    // F68B: o corpo vigente de dados passou a ser o `create or replace` da 0216 — mutarFuncao (preserva o cabeçalho)
    sql: mutarFuncao(
      'public.relatorio_publico_dados(text, text, text, jsonb)',
      `  if v_slug <> coalesce(p_slug, '') then`,
      `  if false then  ${MARCA}`,
      'f68-dados-sem-a-diagonal',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_dados(text, text, text, jsonb)'::regprocedure) like '%if false then  --%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-lista-branca-com-pessoa',
    roteiro: 'isolamento_viewer.sql',
    classe: 'nome-que-vaza',
    derruba: ['V8a'],
    porque:
      'Uma chave de pessoa (colaboradorSetor) entra na lista branca do SQL. Os gerados antigos que congelaram nomes passariam a devolvê-los pela porta pública — o que a decisão 19/11-2 do Johnny proíbe.',
    // F68B: o corpo vigente de dados passou a ser o `create or replace` da 0216 — mutarFuncao (preserva o cabeçalho)
    sql: mutarFuncao(
      'public.relatorio_publico_dados(text, text, text, jsonb)',
      `"motivo": true, "chamado": true, "termo": true, "obs": true, "estornada": true,`,
      `"motivo": true, "chamado": true, "termo": true, "obs": true, "colaboradorSetor": true, "estornada": true,`,
      'f68-lista-branca-com-pessoa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_dados(text, text, text, jsonb)'::regprocedure) like '%"colaboradorSetor": true%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-sessao-sem-vencimento',
    roteiro: 'isolamento_viewer.sql',
    classe: 'sessao-eterna',
    derruba: ['V6b'],
    porque:
      'relatorio_publico_dados deixa de conferir o vencimento da sessão. As 24 h voltariam a existir só no cookie do navegador — um cookie copiado viraria acesso sem prazo, que é o defeito que a sessão no banco existe para fechar.',
    // F68B: o corpo vigente de dados passou a ser o `create or replace` da 0216 — mutarFuncao (preserva o cabeçalho)
    sql: mutarFuncao(
      'public.relatorio_publico_dados(text, text, text, jsonb)',
      `     and s.vence_em > now();`,
      `     ;  ${MARCA}`,
      'f68-sessao-sem-vencimento',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_dados(text, text, text, jsonb)'::regprocedure) not like '%s.vence_em > now()%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-senha-revogada-aceita',
    roteiro: 'isolamento_viewer.sql',
    classe: 'sessao-eterna',
    derruba: ['V6a'],
    porque:
      'relatorio_publico_dados deixa de conferir que a senha da sessão continua ativa. Revogar uma senha na tela Senhas não mataria mais as sessões abertas com ela — o gestor desligado continuaria lendo por até 24 h.',
    // F68B: o corpo vigente de dados passou a ser o `create or replace` da 0216 — mutarFuncao (preserva o cabeçalho)
    sql: mutarFuncao(
      'public.relatorio_publico_dados(text, text, text, jsonb)',
      `   where sa.id = v_senha_id and sa.ativa and sa.hash like '${CIFRAO}2%';`,
      `   where sa.id = v_senha_id and sa.hash like '${CIFRAO}2%';  ${MARCA}`,
      'f68-senha-revogada-aceita',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_dados(text, text, text, jsonb)'::regprocedure) not like '%sa.ativa%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-sem-teto-por-empresa',
    roteiro: 'isolamento_viewer.sql',
    classe: 'forca-bruta-por-origem-forjada',
    derruba: ['V9b'],
    porque:
      'relatorio_publico_abrir perde o teto por EMPRESA e fica só com o por (empresa, origem). Quem chama a função direto pelo PostgREST forja a origem a cada tentativa — sem o teto, a força bruta só pagaria o bcrypt. A mutação leva a CONSTANTE às alturas: o teto é conferido em dois lugares (a pré-checagem sem trava e a conferência depois do incremento, que segura as chamadas concorrentes), e tirar só um deles é um mutante equivalente num roteiro sequencial.',
    sql: mutarFuncaoSemReplace(
      'public.relatorio_publico_abrir(text, text, text)',
      `  k_teto_empresa constant int := 20;`,
      `  k_teto_empresa constant int := 2000000000;  ${MARCA}`,
      'f68-sem-teto-por-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_abrir(text, text, text)'::regprocedure) not like '%k_teto_empresa constant int := 20;%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-recusa-com-outra-cara',
    roteiro: 'isolamento_viewer.sql',
    classe: 'cinco-caras',
    derruba: ['V3'],
    porque:
      'A recusa por senha que não confere ganha um motivo próprio. As cinco recusas deixariam de ter a mesma resposta — a diferença diz a quem tenta se a senha existe, foi revogada ou é de outra empresa.',
    sql: mutarFuncaoSemReplace(
      'public.relatorio_publico_abrir(text, text, text)',
      `    return jsonb_build_object('ok', false);`,
      `    return jsonb_build_object('ok', false, 'motivo', 'senha');  ${MARCA}`,
      'f68-recusa-com-outra-cara',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.relatorio_publico_abrir(text, text, text)'::regprocedure) like '%''motivo'', ''senha''%'`,
      espera: 't',
    },
  },
  {
    id: 'f68-gestao-sem-guarda-da-empresa',
    roteiro: 'isolamento_viewer.sql',
    classe: 'gestao-atravessando',
    derruba: ['V10a'],
    porque:
      'senha_acesso_criar perde a guarda de administrador DA EMPRESA informada. O admin de A criaria senhas de visualização em B — e quem tivesse essa senha abriria os relatórios de B pela porta.',
    sql: mutarFuncaoSemReplace(
      'public.senha_acesso_criar(uuid, text, text)',
      `  if not public.e_admin_na(p_empresa) then`,
      `  if false then  ${MARCA}`,
      'f68-gestao-sem-guarda-da-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.senha_acesso_criar(uuid, text, text)'::regprocedure) not like '%e_admin_na(p_empresa)%'`,
      espera: 't',
    },
  },
]

// =====================================================================================================================
// F68B (30/11/2026) — O RELATÓRIO AO VIVO PELA PORTA (docs/PLAN-F68B.md, decisão 17). Uma mutação por classe de trava
// desta fase que nenhum teste de mesa já derruba (a mesa lê o DISCO; estas mudam o BANCO): o filtro de empresa tirado de
// uma auxiliar (a diagonal POR LINHA), uma coluna de pessoa numa auxiliar, a conferência da filial tirada, a validação do
// período tirada, a sessão revogada aceita SÓ nos pedidos de leitura (a V6a, do pedido `sessao`, fica verde — a V15 é a
// única que a vê), a ordem de uma leitura trocada (a equivalência), uma auxiliar executável por anon e a contração
// desfeita. Cada uma medida DETECTADA na mesa PGlite antes do push (docs/f68b-evidencias/E-mutacoes/).
// As auxiliares nascem `create function` (0213–0215): mutarFuncaoSemReplace. `dados` é o `create or replace` da 0216:
// mutarFuncao.
// =====================================================================================================================
const AUX_ATIVOS = 'public.relatorio_publico_ler_ativos(text, uuid, smallint, smallint[], jsonb)'
const AUX_MOVIMENTACOES = 'public.relatorio_publico_ler_movimentacoes(text, uuid, smallint, smallint[], jsonb)'
const AUX_ITENS = 'public.relatorio_publico_ler_itens(text, uuid, smallint, smallint[], jsonb)'
const DADOS = 'public.relatorio_publico_dados(text, text, text, jsonb)'
/** @type {Mutacao[]} */
const F68B_AO_VIVO = [
  {
    id: 'f68b-auxiliar-sem-o-filtro-de-empresa',
    roteiro: 'isolamento_viewer.sql',
    classe: 'diagonal-por-linha-aberta',
    derruba: ['V14'],
    porque:
      'O lote de ativos pedido POR ID deixa de filtrar pela empresa da sessão. Um id de outra empresa (lido num cursor, num log, adivinhado) voltaria com patrimônio, marca e modelo — a diagonal por linha que a ficha F68B exige de toda leitura que recebe id.',
    sql: mutarFuncaoSemReplace(
      AUX_ATIVOS,
      `             where a.empresa_id = p_empresa
               and a.id = any (v_ids)`,
      `             where true  ${MARCA}
               and a.id = any (v_ids)`,
      'f68b-auxiliar-sem-o-filtro-de-empresa',
    ),
    prova: {
      sql: `select pg_get_functiondef('${AUX_ATIVOS}'::regprocedure) like '%where true  -- MUTAÇÃO%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-auxiliar-com-coluna-de-pessoa',
    roteiro: 'isolamento_viewer.sql',
    classe: 'pessoa-na-leitura',
    derruba: ['V16'],
    porque:
      'A leitura dos lançamentos de item passa a devolver o colaborador no lugar da observação — sob uma chave que a lista branca deixa sair. A projeção por chave não pega (a chave é permitida); só a varredura de VALOR com a fixture que tem pessoa pega o nome de quem retirou o item saindo pela chave pública.',
    sql: mutarFuncaoSemReplace(
      AUX_ITENS,
      `                     'observacao', l.observacao, 'estorna_id', l.estorna_id,`,
      `                     'observacao', l.colaborador, 'estorna_id', l.estorna_id,  ${MARCA}`,
      'f68b-auxiliar-com-coluna-de-pessoa',
    ),
    prova: {
      sql: `select pg_get_functiondef('${AUX_ITENS}'::regprocedure) like '%''observacao'', l.colaborador%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-dados-sem-conferir-a-filial',
    roteiro: 'isolamento_viewer.sql',
    classe: 'filial-atravessando',
    derruba: ['V13'],
    porque:
      'relatorio_publico_dados deixa de conferir que a filial pedida é da empresa da sessão. As rel_*_filiais recebem o recorte pelo id e não sabem de empresa — a sessão de A, com o id de uma filial de B, leria o resumo e as séries de B.',
    sql: mutarFuncao(
      DADOS,
      `      if not exists (select 1 from public.filiais f where f.empresa_id = v_empresa and f.id = v_filial) then`,
      `      if false then  ${MARCA}`,
      'f68b-dados-sem-conferir-a-filial',
    ),
    prova: {
      sql: `select pg_get_functiondef('${DADOS}'::regprocedure) not like '%f.empresa_id = v_empresa and f.id = v_filial%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-dados-sem-validar-o-periodo',
    roteiro: 'isolamento_viewer.sql',
    classe: 'argumento-sem-faixa',
    derruba: ['V17'],
    porque:
      'relatorio_publico_dados deixa de recusar o período invertido (de depois de ate). A leitura roda com o argumento fora da faixa em vez da recusa "argumentos" — a validação ANTES de qualquer leitura é o que mantém a porta de anon previsível (e barata) diante de chamada forjada.',
    sql: mutarFuncao(
      DADOS,
      `      if (v_args ->> 'de') > (v_args ->> 'ate') then`,
      `      if false then  ${MARCA}`,
      'f68b-dados-sem-validar-o-periodo',
    ),
    prova: {
      sql: `select pg_get_functiondef('${DADOS}'::regprocedure) not like '%(v_args ->> ''de'') > (v_args ->> ''ate'')%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-senha-revogada-aceita-nas-leituras',
    roteiro: 'isolamento_viewer.sql',
    classe: 'sessao-eterna',
    derruba: ['V15'],
    porque:
      'A conferência da senha ativa passa a valer só para os pedidos antigos: nos pedidos de leitura do ao vivo, a sessão de uma senha revogada continua lendo. A V6a (pelo pedido sessao) fica verde — o relatório ao vivo de quem perdeu o acesso seguiria atualizando a cada 60 s por até 24 h.',
    sql: mutarFuncao(
      DADOS,
      `   where sa.id = v_senha_id and sa.ativa and sa.hash like '${CIFRAO}2%';`,
      `   where sa.id = v_senha_id and (sa.ativa or left(p_pedido, 4) = 'ler_') and sa.hash like '${CIFRAO}2%';  ${MARCA}`,
      'f68b-senha-revogada-aceita-nas-leituras',
    ),
    prova: {
      sql: `select pg_get_functiondef('${DADOS}'::regprocedure) like '%sa.ativa or left(p_pedido, 4) = ''ler_''%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-leitura-com-a-ordem-trocada',
    roteiro: 'f68b_equivalencia.sql',
    classe: 'equivalencia-quebrada',
    derruba: ['E4'],
    porque:
      'A leitura das três tabelas do período devolve as linhas em data crescente. A montagem é a mesma, mas a tabela do visualizador sairia em outra ordem que a do operador (e o corte das 500 linhas pegaria outras) — o "mesmo relatório" deixaria de ser o mesmo sem nenhum teste de forma perceber.',
    sql: mutarFuncaoSemReplace(
      AUX_MOVIMENTACOES,
      `    select coalesce(jsonb_agg(x.l order by x.data desc, x.created_at desc, x.id desc), '[]'::jsonb), count(*)`,
      `    select coalesce(jsonb_agg(x.l order by x.data, x.created_at desc, x.id desc), '[]'::jsonb), count(*)  ${MARCA}`,
      'f68b-leitura-com-a-ordem-trocada',
    ),
    prova: {
      sql: `select pg_get_functiondef('${AUX_MOVIMENTACOES}'::regprocedure) like '%order by x.data, x.created_at desc%'`,
      espera: 't',
    },
  },
  {
    id: 'f68b-auxiliar-executavel-por-anon',
    roteiro: 'catalogo_secdef.sql',
    classe: 'porta-de-anon-alargada',
    derruba: ['4c'],
    porque:
      'Uma auxiliar de leitura ganha EXECUTE para anon "para testar". Ela é INVOKER e recebe a empresa por PARÂMETRO — chamada direto pelo PostgREST, sem passar pela sessão de dados, a empresa seria a que quem chama escrever. A 4a não a vê (só olha as DEFINER); a 4c existe para isso.',
    sql: `grant execute on function ${AUX_ATIVOS} to anon;  ${MARCA}`,
    prova: {
      sql: `select has_function_privilege('anon', '${AUX_ATIVOS}'::regprocedure, 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f68b-contracao-desfeita',
    roteiro: 'empresa_no_vocabulario.sql',
    classe: 'contracao-desfeita',
    derruba: ['5c'],
    porque:
      'O contador de tentativas por IP da porta antiga volta ao banco (uma migration que o recrie, um rollback parcial). Uma função service_role sem chamador e sem empresa reapareceria no catálogo — a contração da F68B existe para que ela não volte.',
    sql: `create function public.registrar_tentativa_senha(p_ip text, p_max integer, p_janela integer) returns boolean language sql as ${CIFRAO}${CIFRAO} select true ${CIFRAO}${CIFRAO};  ${MARCA}`,
    prova: {
      sql: `select to_regprocedure('public.registrar_tentativa_senha(text, integer, integer)') is not null`,
      espera: 't',
    },
  },
]

// =============================================================================
// F69 (01/12/2026) — a identidade e a governança de contas POR EMPRESA (PLAN-F69, decisão 16).
// Uma mutação por classe de trava desta fase que nenhum teste de mesa derruba: o banco é quem decide o domínio da
// empresa, a busca sem vazar, o "tem vínculo ativo" do ban, a leitura de perfis por colega e a contração do gatilho.
// Cada uma medida DETECTADA na mesa PGlite antes do push (docs/f69-evidencias/E-mutacoes/).
/** @type {Mutacao[]} */
const F69_IDENTIDADE = [
  {
    id: 'f69-contracao-desfeita',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'efeito-colateral-de-volta',
    derruba: ['I24'],
    porque:
      'O gatilho de conta nova volta a criar a membership na empresa legada (a contração desfeita, sabotagem D). Um convite da empresa B criaria a conta como operador da WAP, e um cadastro público com domínio aceito nasceria operador ativo da WAP, lendo o acervo.',
    sql: mutarFuncao(
      'public.handle_new_user()',
      `  -- o vínculo com a empresa (a membership) nasce do CONVITE — vincular_conta (0220) —, nunca daqui
  return new;`,
      // F69B: a membership só nasce para quem NÃO é conta de plataforma (e-mail `f69.plat…` do roteiro) — com a 0230, tornar do suporte
      // do sistema uma conta que já é membro é recusado, e o fixture do roteiro abortaria antes do I24. O defeito medido é o mesmo.
      `  insert into public.membros (empresa_id, profile_id)  ${MARCA}
  select public.empresa_legada(), new.id where new.email not like 'f69.plat%';
  return new;`,
      'f69-contracao-desfeita',
    ),
    prova: provaMarca('public.handle_new_user()'),
  },
  {
    id: 'f69-vinculo-pela-uniao-dos-dominios',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'escopo-de-empresa-perdido',
    derruba: ['I9'],
    porque:
      'O vínculo passa a conferir o domínio pela UNIÃO das empresas, e não pela empresa do convite (sabotagem C): um e-mail aceito só pela empresa A vira membro da empresa B pelo convite de B.',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      `where d.empresa_id = p_empresa and public.email_casa_dominio(v_email, d.dominio)) then
    raise exception 'O e-mail desta conta não é de um domínio aceito por esta empresa.'`,
      `where true and public.email_casa_dominio(v_email, d.dominio)) then  ${MARCA}
    raise exception 'O e-mail desta conta não é de um domínio aceito por esta empresa.'`,
      'f69-vinculo-pela-uniao-dos-dominios',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f69-casamento-por-like',
    roteiro: 'dominios_login.sql',
    classe: 'curinga-no-casamento',
    derruba: ['D3'],
    porque:
      'O casamento de domínio passa a ser um like com o domínio como padrão (sabotagem B): o _ e o % viram curinga, e um endereço passa a casar com um domínio que não é o dele.',
    sql: mutarFuncaoSemReplace(
      'public.email_casa_dominio(text, text)',
      `       and right(lower(btrim(p_email)), char_length(p_dominio)) = lower(p_dominio)`,
      `       and lower(btrim(p_email)) like '%' || lower(p_dominio)  ${MARCA}`,
      'f69-casamento-por-like',
    ),
    prova: provaMarca('public.email_casa_dominio(text, text)'),
  },
  {
    id: 'f69-busca-sem-guarda-de-empresa',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'guarda-de-empresa-perdida',
    derruba: ['I6'],
    porque:
      'A busca por e-mail deixa de exigir o administrador DA EMPRESA informada: o admin de B pergunta pela empresa A e descobre quem é membro de A, com o cargo e a situação de lá.',
    // F70C (0245): recriada por `create or replace` — a mutação passa a `mutarFuncao`.
    sql: mutarFuncao(
      'public.conta_por_email(uuid, text)',
      `  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  if v_email = ''`,
      `  if false then  ${MARCA}
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  if v_email = ''`,
      'f69-busca-sem-guarda-de-empresa',
    ),
    prova: provaMarca('public.conta_por_email(uuid, text)'),
  },
  {
    id: 'f69-busca-devolve-cargo-de-outra-empresa',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'divulgacao-alem-do-booleano',
    derruba: ['I4'],
    porque:
      'A busca por e-mail de B lê a membership da conta em QUALQUER empresa (sabotagem I): para quem é só de A, ela devolve o cargo e a situação de A ao admin de B — mais do que o booleano "tem vínculo em outra empresa".',
    sql: mutarFuncao(
      'public.conta_por_email(uuid, text)',
      `   where m.empresa_id = p_empresa and m.profile_id = v_id;`,
      `   where m.profile_id = v_id;  ${MARCA}`,
      'f69-busca-devolve-cargo-de-outra-empresa',
    ),
    prova: provaMarca('public.conta_por_email(uuid, text)'),
  },
  {
    id: 'f69-tem-vinculo-ignora-situacao',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'ban-sem-resposta-certa',
    derruba: ['I17'],
    porque:
      'O "ainda tem vínculo ativo" da desativação passa a contar a membership DESATIVADA: a conta que fica sem vínculo ativo em empresa nenhuma nunca é bloqueada no Auth, e quem saiu de todas as empresas continua logando.',
    sql: mutarFuncaoSemReplace(
      'public.definir_situacao_na_empresa(uuid, uuid, boolean)',
      `                    where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  return query select v_tinha, v_tem;`,
      `                    where m.profile_id = p_alvo and p.excluido_em is null);  ${MARCA}
  return query select v_tinha, v_tem;`,
      'f69-tem-vinculo-ignora-situacao',
    ),
    prova: provaMarca('public.definir_situacao_na_empresa(uuid, uuid, boolean)'),
  },
  {
    id: 'f69-perfis-sem-recorte',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'leitura-sem-recorte',
    derruba: ['I23'],
    porque:
      'O conjunto da leitura de perfis perde o recorte por colega (sabotagem H): quem é só da empresa B lê o nome de todo mundo da empresa A.',
    sql: mutarFuncao(
      'public.perfis_de_colegas()',
      `   where m.empresa_id in (select public.empresas_do_membro())`,
      `   where true  ${MARCA}`,
      'f69-perfis-sem-recorte',
    ),
    prova: provaMarca('public.perfis_de_colegas()'),
  },
  {
    id: 'f69-lista-de-contas-sem-empresa',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'escopo-de-empresa-perdido',
    derruba: ['I2'],
    porque:
      'A lista de contas da empresa perde o filtro de empresa: o admin de B passa a ver e-mail, último acesso e bloqueio de login de todo mundo de todas as empresas — a enumeração do Auth de volta, por dentro do banco.',
    // F70C (0245): recriada por `create or replace` — a mutação passa a `mutarFuncao`.
    sql: mutarFuncao(
      'public.contas_da_empresa(uuid)',
      `     where m.empresa_id = p_empresa
       and p.excluido_em is null;`,
      `     where true  ${MARCA}
       and p.excluido_em is null;`,
      'f69-lista-de-contas-sem-empresa',
    ),
    prova: provaMarca('public.contas_da_empresa(uuid)'),
  },
  // Revisão adversarial da F69 (01/12/2026): cinco mutações para asserções que nasceram da revisão — cada uma medida
  // DETECTADA na mesa PGlite antes do push (docs/f69-evidencias/E-mutacoes/). A sexta candidata — tirar a guarda do cargo
  // dev do vínculo — NÃO acorda o I12, medido: a segunda linha é definir_vinculos_usuario → exigir_gestao_de, que recusa
  // (42501) alvo dev a quem não é dev da empresa. Mutação equivalente não entra no lote.
  // RETIRADA na F69B (04/12/2026): 'f69-vinculo-aceita-conta-da-plataforma' (derrubava I13b de identidade_por_empresa.sql). A recusa da conta de
  // plataforma no vínculo ficou em DOIS lugares: a guarda de vincular_conta e a rede final `membros_guarda_dev` (0230), que recusa a membership
  // com o mesmo 42501 por QUALQUER caminho. Tirar SÓ a guarda do vínculo não muda o que o I13b observa (medido na mesa: nenhum rótulo vermelho)
  // — mutação EQUIVALENTE. A classe segue coberta por `f69b-membros-aceita-a-conta-da-plataforma` (P8a, P8b) e `f69b-gestao-aceita-a-conta-da-plataforma` (P7b).
  {
    id: 'f69-tinha-do-vinculo-ignora-situacao',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'ban-sem-resposta-certa',
    derruba: ['I11b'],
    porque:
      'O "tinha vínculo ativo" do vínculo passa a contar a membership DESATIVADA: a conta banida (sem vínculo ativo em lugar nenhum) que é vinculada em B nunca tem o ban tirado — a pessoa recebe o acesso e não consegue entrar (contra a 01/12-2).',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      `                      where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  v_outra`,
      `                      where m.profile_id = p_alvo and p.excluido_em is null);  ${MARCA}
  v_outra`,
      'f69-tinha-do-vinculo-ignora-situacao',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f69-tem-outra-empresa-forjado',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'conta-compartilhada-escondida',
    derruba: ['I4'],
    porque:
      'A busca por e-mail esconde que a conta é também de outra empresa (o lado de banco da sabotagem E): o convite em B de uma conta de A deixa de vincular sem link, e o link de recuperação de uma conta compartilhada passa a ser gerado.',
    sql: mutarFuncao(
      'public.conta_por_email(uuid, text)',
      `           exists (select 1 from public.membros o where o.profile_id = v_id and o.empresa_id <> p_empresa),`,
      `           false,  ${MARCA}`,
      'f69-tem-outra-empresa-forjado',
    ),
    prova: provaMarca('public.conta_por_email(uuid, text)'),
  },
  {
    id: 'f69-janela-sem-nascimento',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'excecao-de-janela-eterna',
    derruba: ['E4'],
    porque:
      'A "membership do gatilho" deixa de exigir que tenha nascido com o perfil: depois da contração, reconvidar em menos de 10 minutos uma conta convidada como operador sem filial reescreve o cargo — o caso da janela vira uma porta permanente.',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      `    if not (v_nasceu = v_perfil and v_papel = 'operador' and v_ativo and v_ultimo is null`,
      `    if not (true and v_papel = 'operador' and v_ativo and v_ultimo is null  ${MARCA}`,
      'f69-janela-sem-nascimento',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f69-perfis-so-de-ativos',
    roteiro: 'identidade_por_empresa.sql',
    classe: 'autor-ilegivel',
    derruba: ['I25'],
    porque:
      'A leitura de perfis passa a mostrar só os colegas ATIVOS: o nome do autor que saiu da empresa (desativado ou com a conta apagada) some das movimentações, dos termos e da trilha antigos (o critério 9).',
    sql: mutarFuncao(
      'public.perfis_de_colegas()',
      `   where m.empresa_id in (select public.empresas_do_membro())`,
      `   where m.empresa_id in (select public.empresas_do_membro()) and m.ativo  ${MARCA}`,
      'f69-perfis-so-de-ativos',
    ),
    prova: provaMarca('public.perfis_de_colegas()'),
  },
]

// =============================================================================
// F69B (04/12/2026) — A PLATAFORMA FORA DE MEMBERS: uma mutação por classe de trava da fase
// =============================================================================
// A plataforma (`plataforma_admins`) deixou de ser membro de empresa (0224–0230): o ramo `where public.e_plataforma()`
// nos conjuntos e no piso é o que a faz LER e ESCREVER em toda empresa; os perfis dela são legíveis aos membros; a trava do
// último administrador não a conta; o banco recusa membership para ela e o cargo dev por RPC; a observabilidade não lê a
// empresa legada. Roteiro: `plataforma_sem_membership.sql` (P0–P11) — salvo a `f69b-observabilidade-volta-a-legada`, que é
// da catraca do catálogo (`definer_sem_tenant.sql`, 4c). As letras (A–H) são as sabotagens do PLAN-F69B §11b.
/** @type {Mutacao[]} */
const F69B_PLATAFORMA = [
  {
    id: 'f69b-e-plataforma-presa-a-membership',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'plataforma-volta-a-membership',
    derruba: ['P1a'],
    porque:
      'e_plataforma() volta a exigir uma membership da conta (a forma anterior à contração 0230): a plataforma SEM membership deixa de ser plataforma e perde, de uma vez, o cargo dev em toda empresa e a leitura de todas (sabotagem A).',
    sql: mutarFuncao(
      'public.e_plataforma()',
      '      join public.profiles p on p.id = pa.profile_id\n',
      `      join public.profiles p on p.id = pa.profile_id
      join public.membros mm on mm.profile_id = pa.profile_id  ${MARCA}\n`,
      'f69b-e-plataforma-presa-a-membership',
    ),
    prova: provaMarca('public.e_plataforma()'),
  },
  {
    id: 'f69b-empresas-do-membro-sem-ramo-da-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'ramo-da-plataforma-perdido',
    derruba: ['P3a'],
    porque:
      'O recorte de leitura perde o ramo `where public.e_plataforma()` (0225): sem membership e sem o ramo, a plataforma não lê empresa nenhuma — toda tabela com policy por empresa devolve zero à conta de suporte (sabotagem B).',
    sql: mutarFuncao(
      'public.empresas_do_membro()',
      `  union
  select e.id
    from public.empresas e
   where public.e_plataforma()
`,
      `  ${MARCA}\n`,
      'f69b-empresas-do-membro-sem-ramo-da-plataforma',
    ),
    prova: provaMarca('public.empresas_do_membro()'),
  },
  {
    id: 'f69b-piso-sem-ramo-da-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'ramo-da-plataforma-perdido',
    derruba: ['P2d', 'P3c', 'P3d', 'P3e'],
    porque:
      'As funções do cargo perdem o ramo da plataforma: `papel_na_empresa(uuid)` deixa de dar `dev` em toda empresa que existe, e `empresas_de_admin()` e `empresas_de_escrita()` deixam de devolver todas as empresas à plataforma. Sem membership, a conta de suporte fica com cargo NULL e com o conjunto vazio: deixa de escrever, de inserir item em A e em B e de ler a trilha de cada empresa (sabotagem B, o cargo). F72B: a `papel_atual()`, onde esta mutação morava (e de que `e_admin()` e `pode_escrever()` dependiam), saiu na 0258; o ramo é o mesmo na função por empresa e nos dois conjuntos que as policies leem agora.',
    // F72B: os cenários P3c, P3d e P3e (a plataforma lê a trilha e insere item em A e em B) passaram a decidir pelos CONJUNTOS
    // (`empresas_de_admin()`, `empresas_de_escrita()`), não mais pelo cargo sem empresa — então perder o ramo da plataforma SÓ no
    // cargo (`papel_na_empresa`) derruba o P2d e nada mais. O defeito vizinho que ainda alcança os três é o mesmo ramo perdido nos
    // dois conjuntos; as três funções saem juntas, como sempre estiveram juntas na `papel_atual()` + as duas que a liam.
    sql: [
      mutarFuncaoSemReplace(
        'public.papel_na_empresa(uuid)',
        "           when public.e_plataforma()\n                and exists (select 1 from public.empresas e where e.id = p_empresa) then 'dev'::public.papel_usuario\n",
        `           when false then null::public.papel_usuario  ${MARCA}\n`,
        'f69b-piso-sem-ramo-da-plataforma',
      ),
      ...['public.empresas_de_admin()', 'public.empresas_de_escrita()'].map((assinatura) =>
        mutarFuncao(
          assinatura,
          `  union
  select e.id
    from public.empresas e
   where public.e_plataforma()
`,
          `  ${MARCA}\n`,
          'f69b-piso-sem-ramo-da-plataforma',
        ),
      ),
    ].join('\n'),
    prova: {
      sql: `select pg_get_functiondef('public.papel_na_empresa(uuid)'::regprocedure) like '%MUTAÇÃO F47 (injetor)%'
              and pg_get_functiondef('public.empresas_de_admin()'::regprocedure) like '%MUTAÇÃO F47 (injetor)%'
              and pg_get_functiondef('public.empresas_de_escrita()'::regprocedure) like '%MUTAÇÃO F47 (injetor)%'`,
      espera: 't',
    },
  },
  {
    id: 'f69b-perfis-sem-os-da-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'autor-ilegivel',
    derruba: ['P4d'],
    porque:
      'perfis_de_colegas() perde o ramo dos perfis de plataforma_admins: o membro de uma empresa deixa de ler o nome do suporte do sistema — que não é colega de ninguém (sem membership) — no histórico de movimentações, termos e trilha (sabotagem C).',
    sql: mutarFuncao(
      'public.perfis_de_colegas()',
      `  union
  select pa.profile_id
    from public.plataforma_admins pa
   where exists (select 1 from public.empresas_do_membro())
`,
      `  ${MARCA}\n`,
      'f69b-perfis-sem-os-da-plataforma',
    ),
    prova: provaMarca('public.perfis_de_colegas()'),
  },
  {
    id: 'f69b-perfis-de-todos-para-o-membro-comum',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'vazamento-de-dado',
    derruba: ['P4e'],
    porque:
      'O ramo `where public.e_plataforma()` de perfis_de_colegas() passa a valer também para qualquer membro ativo: o operador de A lê o perfil de TODOS — inclusive de quem é só da empresa B (sabotagem D). É o vazamento entre empresas pela tabela de perfis.',
    sql: mutarFuncao(
      'public.perfis_de_colegas()',
      `   where public.e_plataforma()
`,
      `   where public.e_plataforma() or exists (select 1 from public.empresas_do_membro())  ${MARCA}\n`,
      'f69b-perfis-de-todos-para-o-membro-comum',
    ),
    prova: provaMarca('public.perfis_de_colegas()'),
  },
  {
    id: 'f69b-ultimo-admin-conta-a-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'guarda-afrouxada',
    derruba: ['P5a'],
    porque:
      'A trava do último administrador passa a contar a plataforma como "outro administrador": a empresa A, com um único admin, pode rebaixá-lo ou desativá-lo porque o suporte do sistema "sobra" — e fica sem administração própria, contra a decisão 01/12-5 (sabotagem E).',
    sql: mutarFuncao(
      'public.existe_outro_admin_ativo(uuid, uuid)',
      `       and m.profile_id <> p_excluindo
  )
`,
      `       and m.profile_id <> p_excluindo
  ) or (p_escopo is not null and exists (select 1 from public.plataforma_admins pa where pa.profile_id <> p_excluindo))  ${MARCA}\n`,
      'f69b-ultimo-admin-conta-a-plataforma',
    ),
    prova: provaMarca('public.existe_outro_admin_ativo(uuid, uuid)'),
  },
  {
    id: 'f69b-ultimo-admin-conta-o-dev',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'guarda-afrouxada',
    derruba: ['P11d'],
    porque:
      'A trava do último administrador volta a contar o cargo dev em membros como "outro administrador" (m.papel in admin, dev): no estado de EXPANSÃO, com a membership dev da plataforma ainda em membros, a empresa com um único admin o rebaixa ou desativa e fica sem administração própria. Depois da contração (0230) esta mutação é equivalente — o dev não existe mais em membros —, por isso só o P11d, que roda no estado de expansão, a derruba (sabotagem E, o lado do estado de expansão).',
    sql: mutarFuncao(
      'public.existe_outro_admin_ativo(uuid, uuid)',
      "       and m.papel = 'admin'\n",
      `       and m.papel in ('admin', 'dev')  ${MARCA}\n`,
      'f69b-ultimo-admin-conta-o-dev',
    ),
    prova: provaMarca('public.existe_outro_admin_ativo(uuid, uuid)'),
  },
  {
    id: 'f69b-membros-aceita-a-conta-da-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'rede-final-perdida',
    derruba: ['P8a', 'P8b'],
    porque:
      'O gatilho de membros deixa de recusar membership para a conta do suporte do sistema: a plataforma volta a poder virar membro de empresa (pelo service role ou pelo caminho oficial), e a invariante da contração 0230 — plataforma fora de membros — passa a depender só das RPCs (sabotagem G).',
    sql: mutarFuncao(
      'public.membros_guarda_dev()',
      '    if exists (select 1 from public.plataforma_admins pa where pa.profile_id = new.profile_id) then',
      `    if false then  ${MARCA}`,
      'f69b-membros-aceita-a-conta-da-plataforma',
    ),
    prova: provaMarca('public.membros_guarda_dev()'),
  },
  {
    id: 'f69b-vinculo-aceita-o-cargo-dev',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'cargo-dev-por-rpc',
    derruba: ['P6a', 'P6b'],
    porque:
      'vincular_conta deixa de recusar o cargo Desenvolvedor: a RPC de convite aceita o pedido (e só o CHECK do banco o barra, com outro código de erro) — o cargo dev, que é só da plataforma e concedido por migration, passa a ser tentável por qualquer administrador de empresa (sabotagem F).',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      "  if p_papel = 'dev' then",
      `  if false then  ${MARCA}`,
      'f69b-vinculo-aceita-o-cargo-dev',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f69b-gestao-aceita-o-cargo-dev',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'cargo-dev-por-rpc',
    // ⚠ SÓ o P6d: o admin de A (P6c) continua recusado pelo 2º ramo da guarda (`e_dev_na` para quem toca dev) com o MESMO 42501 — a
    // mutação é equivalente para ele; quem a vê é a PLATAFORMA, que passa por e_dev_na (medido na mesa).
    derruba: ['P6d'],
    porque:
      'A guarda comum das RPCs de conta deixa de recusar o PEDIDO do cargo Desenvolvedor: definir_papel_usuario(dev) deixa de ser barrada na guarda, e a plataforma — que é dev em toda empresa — passa a poder gravá-lo (sabotagem F, a metade da troca de cargo).',
    sql: mutarFuncao(
      'public.exigir_gestao_de(uuid, uuid, public.papel_usuario)',
      "  if p_papel_pedido = 'dev' then",
      `  if false then  ${MARCA}`,
      'f69b-gestao-aceita-o-cargo-dev',
    ),
    prova: provaMarca('public.exigir_gestao_de(uuid, uuid, public.papel_usuario)'),
  },
  {
    id: 'f69b-gestao-aceita-a-conta-da-plataforma',
    roteiro: 'plataforma_sem_membership.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['P7b'],
    porque:
      'A guarda comum das RPCs de conta deixa de recusar a conta do SUPORTE DO SISTEMA como alvo: o administrador de uma empresa passa a tentar gerir a conta da plataforma (que não é membro de empresa nenhuma) — a recusa deixa de ser a "suporte do sistema" (42501) e vira um erro incidental de outro código. É o defeito que substitui, na F69B, o antigo "a guarda aceita nível administrador para tocar um dev": o dev é a plataforma, e a recusa dela mora aqui.',
    sql: mutarFuncao(
      'public.exigir_gestao_de(uuid, uuid, public.papel_usuario)',
      '  if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) then',
      `  if false then  ${MARCA}`,
      'f69b-gestao-aceita-a-conta-da-plataforma',
    ),
    prova: provaMarca('public.exigir_gestao_de(uuid, uuid, public.papel_usuario)'),
  },
  {
    id: 'f69b-observabilidade-volta-a-legada',
    roteiro: 'definer_sem_tenant.sql',
    classe: 'catraca-da-legada',
    derruba: ['4c'],
    porque:
      'A guarda do ledger de migrações volta a chamar empresa_legada() no código (aceita quem for membro da WAP): a WAP volta a ser a empresa-padrão de uma regra de observabilidade — o que a catraca do catálogo (4c, lista permanente VAZIA) existe para impedir (sabotagem H).',
    sql: mutarFuncao(
      'public.ledger_de_migracoes()',
      '  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then',
      '  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro()) or public.papel_na_empresa(public.empresa_legada()) is not null) then',
      'f69b-observabilidade-volta-a-legada',
    ),
    prova: {
      sql: `select pg_get_functiondef('public.ledger_de_migracoes()'::regprocedure) like '%empresa_legada()%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F70 (07/12/2026) — a empresa da sessão (0231 contexto_da_sessao, 0232 índices de lista). PLAN-F70 §6.16. REAPONTADAS na contração da F70B (0241):
// a função antiga saiu do banco, então as três mutações dela passaram a mutar a SUBSTITUTA (contexto_com_marca, o mesmo corpo) e a ser acusadas por
// contexto_com_marca.sql, que herdou os casos do roteiro aposentado (os rótulos C1a, C4a e C5a não mudaram). A do forjado tem o mesmo SQL de
// f70b-contexto-com-marca-aceita-forjado (M1), mas é acusada por OUTRO roteiro (C5a aqui, F70B-a em isolamento_tenant.sql): são duas linhas
// de defesa distintas, e o total (234) não muda.
// =============================================================================
// Quatro mutações, UMA POR CLASSE DE TRAVA que nenhum teste de mesa derruba (estado de banco). Cada uma mede-se MORTA na mesa
// PGlite (docs/f70-evidencias/B-travas/) e deixa o original passar.
/** @type {Mutacao[]} */
const F70_SESSAO = [
  {
    id: 'contexto-aceita-empresa-forjada',
    roteiro: 'contexto_com_marca.sql',
    classe: 'forjado-aceito',
    derruba: ['C5a'],
    porque:
      'A escolha usa o p_empresa CRU em vez de conferi-lo contra as empresas alcançáveis (o coalesce da escolha sem o filtro de validas): o cookie forjado (a empresa de outro) vira a escolhida. As linhas continuam vindo de validas, então a empresa alheia NÃO aparece: muda só a coluna escolhida, e o roteiro exige EXATAMENTE uma linha escolhida, a primeira.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      '(select v.eid from validas v where v.eid = p_empresa),',
      `p_empresa,  ${MARCA}`,
      'contexto-aceita-empresa-forjada',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'contexto-sem-ramo-plataforma',
    roteiro: 'contexto_com_marca.sql',
    classe: 'ramo-da-plataforma-perdido',
    derruba: ['C4a'],
    porque:
      'O conjunto de empresas deixa de vir de empresas_do_membro() (que tem o ramo da plataforma) e passa a vir só da membership ativa: a plataforma, que não tem membership, deixa de alcançar empresa alguma e fica sem contexto.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      'where e.id = any (array (select public.empresas_do_membro()))',
      `where e.id = any (array (select m.empresa_id from public.membros m where m.profile_id = auth.uid() and m.ativo))  ${MARCA}`,
      'contexto-sem-ramo-plataforma',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'contexto-primeira-sem-ordem',
    roteiro: 'contexto_com_marca.sql',
    classe: 'ordem-perdida',
    derruba: ['C1a'],
    porque:
      'A "primeira alcançável" perde o order by (o trecho mutado inclui o limit 1, porque o order by aparece duas vezes no corpo): quem não pediu empresa cai na primeira da varredura física, não na mais antiga. Só a fixture com a mais antiga inserida DEPOIS (e com o maior uuid) a acusa.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      '(select v.eid from validas v order by v.ecriada, v.eid limit 1)) as eid',
      `(select v.eid from validas v limit 1)) as eid  ${MARCA}`,
      'contexto-primeira-sem-ordem',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'indice-lista-ordem-trocada',
    roteiro: 'planos_listas_f70.sql',
    classe: 'indice-sem-a-ordem',
    derruba: ['L1'],
    porque:
      'O índice de movimentacoes lidera com a empresa mas troca a ordem da data (data asc): a lista, que pede data desc, deixa de ser servida por ele. Só "sem Sort" não a acusa — o índice antigo movimentacoes_data_ordem_idx também dá plano sem Sort —, por isso o roteiro assertado pelo NOME do índice novo.',
    sql: `drop index public.movimentacoes_empresa_data_ordem_idx; create index movimentacoes_empresa_data_ordem_idx on public.movimentacoes (empresa_id, data asc, ordem desc);  ${MARCA}`,
    prova: {
      sql: `select pg_get_indexdef('public.movimentacoes_empresa_data_ordem_idx'::regclass) like '%data, ordem DESC%'`,
      espera: 't',
    },
  },
]

// =============================================================================
// F70B (08/12/2026) — a cara da empresa (0238 contexto_com_marca, 0239 o pedido `marca`, 0240 as views de colaboradores).
// PLAN-F70B decisão 20: cinco mutações, uma por trava de ESTADO DE BANCO que nenhum teste de mesa derruba. Cada uma medida
// MORTA na mesa PGlite (cadeia até a 0240) e o original verde nos quatro roteiros (docs/f70b-evidencias/E-injetor/).
// =============================================================================
/** @type {Mutacao[]} */
const F70B_MARCA = [
  {
    id: 'f70b-contexto-com-marca-aceita-forjado',
    roteiro: 'isolamento_tenant.sql',
    classe: 'forjado-aceito',
    derruba: ['F70B-a'],
    porque:
      'A escolha da função nova usa o p_empresa CRU em vez de conferi-lo contra as empresas alcançáveis: quem é só da A e pede a B (o cookie forjado) recebe a linha da A sem escolhida nenhuma — o app perderia a empresa da sessão, e a marca/régua viriam de uma empresa que a sessão não escolheu. M1 do PLAN-F70B.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      '(select v.eid from validas v where v.eid = p_empresa),',
      `p_empresa,  ${MARCA}`,
      'f70b-contexto-com-marca-aceita-forjado',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'f70b-marca-da-escolhida-em-toda-linha',
    roteiro: 'contexto_com_marca.sql',
    classe: 'marca-de-outra-empresa',
    derruba: ['C9a', 'C9b'],
    porque:
      'A marca, a cor e a régua passam a vir da empresa ESCOLHIDA em todas as linhas, e não da empresa de cada linha: com duas empresas de réguas diferentes, o seletor e a máscara de uma empresa usariam a régua da outra. M2 do PLAN-F70B.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      '    join public.empresas m on m.id = v.eid',
      `    join public.empresas m on m.id = (select s.eid from escolha s)  ${MARCA}`,
      'f70b-marca-da-escolhida-em-toda-linha',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'f70b-porta-marca-cai-na-wap',
    roteiro: 'porta_marca.sql',
    classe: 'recusa-perdida',
    derruba: ['M3'],
    porque:
      'O pedido `marca` responde ao slug que não é empresa com a marca da WAP em vez da recusa: um endereço inventado na porta pública ganharia a cara da WAP (a empresa-padrão voltando por um atalho). M3 do PLAN-F70B.',
    sql: mutarFuncao(
      'public.relatorio_publico_dados(text, text, text, jsonb)',
      "v_sigla, v_cor\n      from public.empresas e where e.slug = coalesce(p_slug, '');",
      `v_sigla, v_cor\n      from public.empresas e where e.id = coalesce((select x.id from public.empresas x where x.slug = coalesce(p_slug, '')), public.empresa_legada());  ${MARCA}`,
      'f70b-porta-marca-cai-na-wap',
    ),
    prova: provaMarca('public.relatorio_publico_dados(text, text, text, jsonb)'),
  },
  {
    id: 'f70b-emite-termo-sempre',
    roteiro: 'contexto_com_marca.sql',
    classe: 'termo-sem-modelo',
    derruba: ['C10a'],
    porque:
      '`emite_termo` passa a ser verdadeiro para toda empresa, sem ler a lista do banco (empresas_com_modelo_de_termo): a empresa sem modelo veria "Gerar termo" e o botão levaria à recusa do banco. M4 do PLAN-F70B.',
    sql: mutarFuncaoSemReplace(
      'public.contexto_com_marca(uuid)',
      '         v.eid = any (public.empresas_com_modelo_de_termo())',
      `         true  ${MARCA}`,
      'f70b-emite-termo-sempre',
    ),
    prova: provaMarca('public.contexto_com_marca(uuid)'),
  },
  {
    id: 'f70b-textos-de-colaboradores-sem-particao',
    roteiro: 'colaboradores_por_empresa.sql',
    classe: 'particao-perdida',
    derruba: ['K1'],
    porque:
      'A função das views de colaboradores perde a partição por empresa (toda linha na MESMA chave de empresa): o mesmo nome digitado nas duas empresas vira UM grupo, a fila de uma mostra a pessoa da outra e o cadastro deixa de casar pela empresa — o limite que a F70 tinha declarado e a 0240 fechou. M5 do PLAN-F70B.',
    sql: mutarFuncaoSemReplace(
      'public.textos_de_colaboradores_por_empresa()',
      'select t.nome, t.filial_id, f.empresa_id as emp, count(*) as n',
      `select t.nome, t.filial_id, '00000000-0000-0000-0000-000000000000'::uuid as emp, count(*) as n  ${MARCA}`,
      'f70b-textos-de-colaboradores-sem-particao',
    ),
    prova: provaMarca('public.textos_de_colaboradores_por_empresa()'),
  },
]

// =============================================================================
// F70C (09/12/2026) — a governança na tela (0242–0247). PLAN-F70C decisão 18: NOVE mutações, uma por classe de trava SQL desta
// fase, cada uma derrubada por rótulo literal de tirar_e_reconvite.sql, dominios_por_tela.sql ou suporte_do_sistema.sql. Cada uma
// medida MORTA na mesa PGlite (cadeia até a 0247) e o original verde nos três roteiros (docs/f70c-evidencias/E-injetor/).
// =============================================================================
/** @type {Mutacao[]} */
const F70C_GOVERNANCA = [
  {
    id: 'f70c-tirar-sem-encerrar',
    roteiro: 'tirar_e_reconvite.sql',
    classe: 'encerramento-perdido',
    derruba: ['T1'],
    porque:
      '"Tirar da empresa" desativa a linha sem marcar o encerramento: a pessoa continua na lista como "Desativado", o "Reativar" a traz de volta sem convite e o convite novo cai no "use Editar" — o "tirar" vira o "desativar" de antes e a decisão 09/12-1 do Johnny (sai da lista, volta só por convite) se desfaz. M1 do PLAN-F70C na forma que o injetor admite: a mutação que APAGA a linha acrescentaria um comando destrutivo ao corpo, e o catálogo recusa mutação que planta perda de dado (mutacoes.test.mts, regra 2); o T1, que exige a MESMA linha encerrada, acusa as duas.',
    sql: mutarFuncaoSemReplace(
      'public.tirar_da_empresa(uuid, uuid)',
      'update public.membros m set ativo = false, encerrado_em = now()',
      `update public.membros m set ativo = false  ${MARCA}`,
      'f70c-tirar-sem-encerrar',
    ),
    prova: provaMarca('public.tirar_da_empresa(uuid, uuid)'),
  },
  {
    id: 'f70c-tirar-sem-ultimo-admin',
    roteiro: 'tirar_e_reconvite.sql',
    classe: 'ultimo-admin-perdido',
    derruba: ['T5'],
    porque:
      'O "Tirar da empresa" perde a trava do último administrador ativo: a empresa pode ficar sem ninguém que a administre (a plataforma não conta, decisão 01/12-5) — o mesmo buraco que a trava fecha no desativar e na troca de cargo. M2 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.tirar_da_empresa(uuid, uuid)',
      "  if v_papel = 'admin' and v_ativo and not public.existe_outro_admin_ativo(p_alvo, p_empresa) then",
      `  if false then  ${MARCA}`,
      'f70c-tirar-sem-ultimo-admin',
    ),
    prova: provaMarca('public.tirar_da_empresa(uuid, uuid)'),
  },
  {
    id: 'f70c-reconvite-recusa-o-encerrado',
    roteiro: 'tirar_e_reconvite.sql',
    classe: 'reabertura-perdida',
    derruba: ['R3'],
    porque:
      'O convite deixa de reabrir a linha ENCERRADA e cai no 23505 ("use Editar") da linha viva: quem foi tirado não volta por convite nem por "Editar" (a guarda recusa o encerrado) — a pessoa fica sem caminho de volta. M3 do PLAN-F70C.',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      '  if v_membro is not null and v_encerrado is not null then',
      `  if false then  ${MARCA}`,
      'f70c-reconvite-recusa-o-encerrado',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f70c-reconvite-sem-o-cargo-do-convite',
    roteiro: 'tirar_e_reconvite.sql',
    classe: 'cargo-do-convite-perdido',
    derruba: ['R3'],
    porque:
      'O convite reabre a linha encerrada com o cargo de ANTES, não com o do convite: quem saiu administrador volta administrador mesmo convidado como consulta — o convite deixa de decidir o acesso de quem volta. M4 do PLAN-F70C.',
    sql: mutarFuncao(
      'public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])',
      '    update public.membros m set papel = p_papel, ativo = true, encerrado_em = null where m.id = v_membro;',
      `    update public.membros m set ativo = true, encerrado_em = null where m.id = v_membro;  ${MARCA}`,
      'f70c-reconvite-sem-o-cargo-do-convite',
    ),
    prova: provaMarca('public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[])'),
  },
  {
    id: 'f70c-dominios-sem-guarda',
    roteiro: 'dominios_por_tela.sql',
    classe: 'guarda-de-empresa-perdida',
    derruba: ['D2'],
    porque:
      'A leitura dos domínios perde a guarda de administrador da empresa: o operador, o administrador de OUTRA empresa e até quem não tem sessão passam a ler os domínios aceitos de qualquer empresa (a lista é configuração de acesso: diz a quem perguntar por um convite). M5 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.dominios_da_empresa(uuid)',
      '  if not public.e_admin_na(p_empresa) then',
      `  if false then  ${MARCA}`,
      'f70c-dominios-sem-guarda',
    ),
    prova: provaMarca('public.dominios_da_empresa(uuid)'),
  },
  {
    id: 'f70c-escrita-de-dominio-aceita-o-admin',
    roteiro: 'dominios_por_tela.sql',
    classe: 'escrita-da-plataforma-aberta',
    derruba: ['D5'],
    porque:
      'O acréscimo de domínio passa a aceitar o administrador da EMPRESA além da plataforma: o administrador abre a porta do convite para qualquer domínio (o dele, o de um concorrente) sem o suporte do sistema — a decisão 09/12-2 do Johnny (só a plataforma escreve) desfeita. M6 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.acrescentar_dominio_da_empresa(uuid, text)',
      '  if not public.e_plataforma() then',
      `  if not (public.e_plataforma() or public.e_admin_na(p_empresa)) then  ${MARCA}`,
      'f70c-escrita-de-dominio-aceita-o-admin',
    ),
    prova: provaMarca('public.acrescentar_dominio_da_empresa(uuid, text)'),
  },
  {
    id: 'f70c-lista-da-plataforma-sem-guarda',
    roteiro: 'suporte_do_sistema.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['S2'],
    porque:
      'A lista das contas do suporte do sistema perde a guarda da plataforma: o administrador de qualquer empresa (e quem não tem sessão) passa a ler o nome, o e-mail e o último acesso das contas da plataforma. M7 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.contas_da_plataforma()',
      '  if not public.e_plataforma() then',
      `  if false then  ${MARCA}`,
      'f70c-lista-da-plataforma-sem-guarda',
    ),
    prova: provaMarca('public.contas_da_plataforma()'),
  },
  {
    id: 'f70c-rotulo-para-quem-nao-e-membro',
    roteiro: 'suporte_do_sistema.sql',
    classe: 'conjunto-sem-regua',
    derruba: ['S4'],
    porque:
      'O conjunto do rótulo "(suporte do sistema)" passa a sair para qualquer um — sem sessão, sem membership, só com vínculo inativo: a lista de quem é a plataforma vira pública dentro do projeto, fora da régua do 3º ramo de perfis_de_colegas. M8 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.ids_do_suporte_do_sistema()',
      '   where exists (select 1 from public.empresas_do_membro())',
      `   where true  ${MARCA}`,
      'f70c-rotulo-para-quem-nao-e-membro',
    ),
    prova: provaMarca('public.ids_do_suporte_do_sistema()'),
  },
  {
    id: 'f70c-14a-sempre-zero',
    roteiro: 'suporte_do_sistema.sql',
    classe: 'checagem-cega',
    derruba: ['K1'],
    porque:
      'A 14ª checagem (o login divergente do vínculo) passa a contar sempre zero: a conta bloqueada com vínculo ativo — ou liberada sem vínculo nenhum — deixa de aparecer no diagnóstico do /dev, que é a rede do resíduo da reconciliação com o Auth. M9 do PLAN-F70C.',
    sql: mutarFuncaoSemReplace(
      'public.dev_checagem_login_divergente()',
      '     where public.login_bloqueio_desejado(u.id) <> coalesce(u.banned_until > now(), false);',
      `     where false;  ${MARCA}`,
      'f70c-14a-sempre-zero',
    ),
    prova: provaMarca('public.dev_checagem_login_divergente()'),
  },
]

// F71 (09/12/2026) — as versões por empresa (0248, versoes_visiveis_desde). Duas mutações, uma por classe de trava SQL da fase
// (PLAN-F71 decisão 1): a leitura sem a guarda e a origem recebendo a própria data. Cada uma medida morta na mesa PGlite
// (docs/f71-evidencias/E-injetor/).
/** @type {Mutacao[]} */
const F71_VERSOES = [
  {
    id: 'f71-versoes-sem-guarda',
    roteiro: 'versoes_por_empresa.sql',
    classe: 'guarda-de-empresa-perdida',
    derruba: ['V4', 'V5', 'V6', 'V7'],
    porque:
      'A leitura de a partir de quando a empresa vê as versões perde a guarda: o membro de uma empresa, o administrador de OUTRA, o desativado e quem não tem sessão passam a ler a data de criação de qualquer empresa — e a empresa nula ou inexistente recebe "nada", não a recusa. M1 do PLAN-F71.',
    sql: mutarFuncaoSemReplace(
      'public.versoes_visiveis_desde(uuid)',
      '  if public.papel_na_empresa(p_empresa) is null then',
      `  if false then  ${MARCA}`,
      'f71-versoes-sem-guarda',
    ),
    prova: provaMarca('public.versoes_visiveis_desde(uuid)'),
  },
  {
    id: 'f71-origem-recebe-a-data',
    roteiro: 'versoes_por_empresa.sql',
    classe: 'origem-filtrada-pela-data-crua',
    derruba: ['V1', 'V8', 'V9', 'V10'],
    porque:
      'A empresa de origem passa a receber a própria data de criação: a WAP, criada em 22/09/2026 pela camada de empresa, deixa de ver as versões de julho a setembro que ela mesma usou — o filtro pela data crua que o PLAN-F71 (decisão 1) recusou. M2 do PLAN-F71.',
    sql: mutarFuncaoSemReplace(
      'public.versoes_visiveis_desde(uuid)',
      '  if v_origem = p_empresa then',
      `  if false then  ${MARCA}`,
      'f71-origem-recebe-a-data',
    ),
    prova: provaMarca('public.versoes_visiveis_desde(uuid)'),
  },
]

// F72 (10/12/2026) — a revogação do piso de leitura (0249–0253). Quatro mutações (PLAN-F72 decisão 9), uma por jeito real de a
// leitura das 19 voltar a errar depois que o `papel_atual() is not null` saiu dela: o piso volta (`6a`, `6a-quater`), o recorte
// vira `true` (a trava de catálogo e a bateria do isolamento), e a classe da leitura aparece numa policy de escrita (`16a`).
// Cada uma medida na mesa PGlite (docs/f72-evidencias/D-injetor/).
// E QUATRO da revisão adversarial (10/12/2026), uma por barreira que, sem o piso, ficou SOZINHA na leitura das 19 e que nenhuma
// mutação nomeava: o `excluido_em` do ramo de membership de `empresas_do_membro()` (o 4n de papeis_rls.sql e a P7 de
// cargo_por_empresa.sql), o `m.ativo` da mesma função medido nas 19 (as 4l/4m), e a classe da leitura restrita às 19 na 16a
// (a auditoria do admin lida pelo recorte). Medidas na mesa (docs/f72-evidencias/D-injetor/injetor-mesa-revisao.txt).
/** @type {Mutacao[]} */
const F72_PISO_REVOGADO = [
  {
    id: 'f72-piso-volta-em-tipos-item',
    roteiro: 'catalogo_policies.sql',
    classe: 'piso-de-leitura-de-volta',
    derruba: ['6a', '6a-quater'],
    porque:
      'Alguém "reforça" a leitura de uma das 19 devolvendo o piso em conjunção com o recorte (o texto das 0070–0248): o recorte continua valendo e nenhum teste de comportamento muda, mas a leitura volta a depender de uma segunda fonte de verdade para o "está ativo" — o par que a F72 desfez. Só o catálogo, que lê o texto da policy, vê. F72B: a 0258 derrubou `papel_atual()`; para devolvê-la a mutação a RECRIA no mesmo comando (como faria quem quisesse o piso de volta), e a 6a reprova a policy que a cita.',
    sql: `${PAPEL_ATUAL_DE_VOLTA}
alter policy "leitura operador" on public.tipos_item
  using ((select public.papel_atual()) is not null and empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') like '%papel_atual%' from pg_policies
             where schemaname = 'public' and tablename = 'tipos_item' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.tipos_item' }],
  },
  {
    id: 'f72-recorte-vira-true-em-kits',
    roteiro: 'catalogo_policies.sql',
    classe: 'recorte-esquecido',
    derruba: ['5', '6a-quater', '16a'],
    porque:
      'A leitura de uma das 19 perde o recorte e fica `true`: sem o piso para segurar (a F72 o tirou), quem tem sessão lê os kits de TODAS as empresas. Antes da F72 o piso ainda barrava o desativado e quem não tem cargo; agora o recorte é a única barreira, e a trava que exige o texto exato dele precisa ficar vermelha.',
    sql: `alter policy "leitura operador" on public.kits_modelos using (true);  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') = 'true' from pg_policies
             where schemaname = 'public' and tablename = 'kits_modelos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.kits_modelos' }],
  },
  {
    id: 'f72-recorte-vira-true-em-ativos-gemea',
    roteiro: 'isolamento_tenant.sql',
    classe: 'recorte-esquecido',
    derruba: ['10a', '10c', '10e'],
    porque:
      'A gêmea de comportamento da anterior, na tabela mais lida: a leitura de ativos fica `true` e o administrador só da empresa A passa a ver o parque da B. Sem o piso na conjunção, o isolamento entre empresas é o recorte e mais nada — a bateria com as policies reais é o que prova que ele ainda barra.',
    sql: `alter policy "leitura operador" on public.ativos using (true);  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') = 'true' from pg_policies
             where schemaname = 'public' and tablename = 'ativos' and policyname = 'leitura operador'`,
      espera: 't',
    },
    policies: [{ nome: 'leitura operador', tabela: 'public.ativos' }],
  },
  {
    id: 'f72-escrita-so-com-o-recorte-da-leitura',
    roteiro: 'catalogo_policies.sql',
    classe: 'classe-da-leitura-fora-do-select',
    derruba: ['16a'],
    porque:
      'Uma policy de ESCRITA nasce só com o recorte da leitura (`empresas_do_membro()`), copiada de uma das 19: agora que a leitura é só o recorte, a cópia é tentadora — e todo membro, inclusive o consulta, passa a inserir motivo na própria empresa, sem cargo nenhum conferido. Só a classe da escrita (o cargo) pode estar ali.',
    sql: `create policy f72_mutacao_escreve_so_com_o_recorte on public.motivos for insert to authenticated
  with check (empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_policies
                           where schemaname = 'public' and tablename = 'motivos'
                             and policyname = 'f72_mutacao_escreve_so_com_o_recorte')`,
      espera: 't',
    },
  },
  // --- revisão adversarial da F72 (10/12/2026) ---
  {
    id: 'f72-empresas-do-membro-esquece-arquivado',
    roteiro: 'papeis_rls.sql',
    classe: 'revogacao-perdida',
    // MEDIDO na mesa (base-0253): 4n-c (a conta arquivada lê as 19) e 4n-d (o recorte não vazio para ela). A 4n-e/4n-f
    // (a plataforma arquivada) ficam verdes: o ramo da plataforma filtra o excluido_em dentro de e_plataforma().
    derruba: ['4n-c', '4n-d'],
    porque:
      'O recorte de leitura esquece o PERFIL ARQUIVADO: o ramo de membership de `empresas_do_membro()` deixa de filtrar `p.excluido_em is null`, e a conta arquivada cuja membership ficou ativa volta a ler as 19 da empresa. Até a F72 o piso (`papel_atual()`, com o mesmo filtro) ainda a barrava; desde a 0249–0253 esse filtro é a única barreira, e nenhuma asserção o media sozinho.',
    sql: mutarFuncao(
      'public.empresas_do_membro()',
      '     and p.excluido_em is null\n',
      `     ${MARCA}\n`,
      'f72-empresas-do-membro-esquece-arquivado',
    ),
    prova: provaMarca('public.empresas_do_membro()'),
  },
  {
    id: 'f72-equivalencia-sem-arquivado-na-grade',
    roteiro: 'cargo_por_empresa.sql',
    classe: 'revogacao-perdida',
    // MEDIDO na mesa (base-0253): só a P7 — 2 das 16 células, as duas de k_arquivado (admin com membership ativa e perfil
    // arquivado: o recorte o reconhece, o piso não). As de k_plat_arq ficam certas: o ramo da plataforma filtra o excluido_em
    // dentro de e_plataforma().
    derruba: ['P7'],
    porque:
      'A mesma quebra da anterior (o `excluido_em` fora do ramo de membership de `empresas_do_membro()`), vista pela GRADE: a equivalência que tirou o piso — o recorte não vazio exatamente quando `papel_atual()` não é nulo — deixa de valer para o arquivado com membership ativa (o recorte o reconhece, o piso não), e a P7 mede isso conta a conta, sem depender de policy nenhuma.',
    sql: mutarFuncao(
      'public.empresas_do_membro()',
      '     and p.excluido_em is null\n',
      `     ${MARCA}\n`,
      'f72-equivalencia-sem-arquivado-na-grade',
    ),
    prova: provaMarca('public.empresas_do_membro()'),
  },
  {
    id: 'f72-desativado-le-pelo-recorte',
    roteiro: 'papeis_rls.sql',
    classe: 'revogacao-perdida',
    // MEDIDO na mesa (base-0253): as 4l (o desativado nas 19) e 4m (o tirado nas 19), que nenhuma mutação nomeava, e com
    // elas as superfícies do desativado da 0070 que hoje leem pelo recorte: 4d (ativos), 4e (profiles, pelos colegas), 4g (a
    // view), 4h (tipos_item), 4i (colaboradores). A 4f (o bucket de termos) fica verde — pode_ler_arquivo_termo lê membros
    // por conta própria, sem empresas_do_membro().
    derruba: ['4d', '4e', '4g', '4h', '4i', '4l', '4m'],
    porque:
      'O recorte de leitura esquece a membership DESATIVADA (`and m.ativo` fora de `empresas_do_membro()`), medido nas 19 de uma vez: o desativado e o tirado (0245) voltam a ler cada uma delas. Sem o piso desde a F72, a revogação imediata da leitura é esse filtro e mais nada — a gêmea, em papeis_rls.sql, da `f62-empresas-do-membro-esquece-ativo` (que o isolamento_tenant.sql vê pelo 9e).',
    sql: mutarFuncao(
      'public.empresas_do_membro()',
      '     and m.ativo\n',
      `     ${MARCA}\n`,
      'f72-desativado-le-pelo-recorte',
    ),
    prova: provaMarca('public.empresas_do_membro()'),
  },
  {
    id: 'f72-auditoria-lida-pelo-recorte',
    roteiro: 'catalogo_policies.sql',
    classe: 'classe-da-leitura-fora-das-19',
    // MEDIDO na mesa (base-0253): só a 16a, pela razão nova ("numa policy de SELECT de tabela fora de k_leitura_recorte").
    // Com a 16a de ANTES da revisão (a classe da leitura aceita em qualquer SELECT) o catalogo_policies.sql inteiro ficava
    // verde com esta mutação — 50 asserções, 0 falhas: era a lacuna.
    derruba: ['16a'],
    porque:
      'A leitura da auditoria do admin (`eventos_admin / admin le auditoria`, `empresas_de_admin()`; até a F72B com o piso `e_admin()` em conjunção) é "simplificada" para o recorte das 19, copiado de uma delas: todo membro da empresa, inclusive o consulta, passa a ler a trilha de quem mexeu em conta e cargo. A classe da leitura só vale nas 19; a 6b, que só procura o piso, não vê.',
    sql: `alter policy "admin le auditoria" on public.eventos_admin
  using (empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') = '(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))'
              from pg_policies
             where schemaname = 'public' and tablename = 'eventos_admin' and policyname = 'admin le auditoria'`,
      espera: 't',
    },
    policies: [{ nome: 'admin le auditoria', tabela: 'public.eventos_admin' }],
  },
]

// F72B (10/12/2026) — a revogação do piso de cargo das 24 (0254–0258). Quatro mutações (PLAN-F72B decisão 10), uma por jeito real de
// as 24 voltarem a errar depois que o `e_admin()`/`pode_escrever()` saiu delas e a 0258 derrubou as três funções: o piso volta
// (alguém recria a função e a põe numa policy — a 6a, que agora reprova a citação, e a 6a-quinquies, a forma exata), o conjunto
// de ESCRITA numa policy de ADMIN (o operador passa a administrar — a matriz de comportamento `cargo_por_conjunto.sql`), o
// conjunto do MEMBRO na leitura da auditoria (a consulta e o operador leem a trilha — a mesma matriz), e o "reabrir pendência"
// sem o par da filial (a 6a-quinquies). Cada uma medida na mesa PGlite (docs/f72b-evidencias/D-injetor/).
/** @type {Mutacao[]} */
const F72B_PISO_DE_CARGO = [
  {
    id: 'f72b-e-admin-volta',
    roteiro: 'catalogo_policies.sql',
    classe: 'piso-de-cargo-de-volta',
    derruba: ['6a', '6a-quinquies'],
    porque:
      'Alguém recria a `e_admin()` (a que a 0258 derrubou) e a devolve a uma policy de administrador, em conjunção com o conjunto (o texto das 0177–0178): o conjunto continua valendo e nenhum teste de comportamento muda, mas o cargo volta a ter uma segunda fonte de verdade que não olha a empresa — o par que a F72B desfez, e a função que a F67 já provou ser o "admin de alguma empresa" disfarçado de "admin desta". Só o catálogo, que lê o texto da policy, vê.',
    sql: `${E_ADMIN_DE_VOLTA}
alter policy "admin apaga" on public.motivos
  using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())));  ${MARCA}`,
    prova: {
      sql: `select to_regprocedure('public.e_admin()') is not null
                and coalesce(qual, '') ~ '\\me_admin\\(' from pg_policies
             where schemaname = 'public' and tablename = 'motivos' and policyname = 'admin apaga'`,
      espera: 't',
    },
    policies: [{ nome: 'admin apaga', tabela: 'public.motivos' }],
  },
  {
    id: 'f72b-admin-com-escrita',
    roteiro: 'cargo_por_conjunto.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['M2'],
    porque:
      'A policy de administrador de `filiais` (atualizar) usa o conjunto de quem ESCREVE (`empresas_de_escrita()`) em vez do de quem administra: sem o piso `e_admin()` para segurar (a 0258 o derrubou), o operador vinculado a uma filial passa a renomear, desativar e mudar a sigla das filiais da própria empresa — cargo de administrador sem ser administrador, na forma que um olho rápido aprova, porque a policy continua citando a empresa.',
    sql: `alter policy "admin atualiza" on public.filiais
  using (empresa_id = any (array (select public.empresas_de_escrita())))
  with check (empresa_id = any (array (select public.empresas_de_escrita())));  ${MARCA}`,
    prova: {
      sql: `select (coalesce(qual, '') || coalesce(with_check, '')) ~ '\\mempresas_de_escrita\\M'
                and (coalesce(qual, '') || coalesce(with_check, '')) !~ '\\mempresas_de_admin\\M'
              from pg_policies
             where schemaname = 'public' and tablename = 'filiais' and policyname = 'admin atualiza'`,
      espera: 't',
    },
    policies: [{ nome: 'admin atualiza', tabela: 'public.filiais' }],
  },
  {
    id: 'f72b-admin-com-membro',
    roteiro: 'cargo_por_conjunto.sql',
    classe: 'nivel-admin-afrouxado',
    derruba: ['M2', 'M3'],
    porque:
      'A leitura da auditoria (`eventos_admin / admin le auditoria`) é "simplificada" para o recorte de leitura, copiado de uma das 19: sem o piso `e_admin()` (0258), todo membro da empresa — o operador e o consulta — passa a ler a trilha de quem mexeu em conta e cargo. É a gêmea de COMPORTAMENTO da `f72-auditoria-lida-pelo-recorte` (que a 16a vê pelo texto): se a trava de catálogo afrouxar um dia, a matriz de cargos ainda acusa quem leu o que não devia.',
    sql: `alter policy "admin le auditoria" on public.eventos_admin
  using (empresa_id = any (array (select public.empresas_do_membro())));  ${MARCA}`,
    prova: {
      sql: `select coalesce(qual, '') ~ '\\mempresas_do_membro\\M' and coalesce(qual, '') !~ '\\mempresas_de_admin\\M'
              from pg_policies
             where schemaname = 'public' and tablename = 'eventos_admin' and policyname = 'admin le auditoria'`,
      espera: 't',
    },
    policies: [{ nome: 'admin le auditoria', tabela: 'public.eventos_admin' }],
  },
  {
    id: 'f72b-reabre-sem-par',
    roteiro: 'catalogo_policies.sql',
    classe: 'escopo-de-filial',
    derruba: ['6a-quinquies'],
    porque:
      'A policy de reabrir pendência (`pendencias_item admin reabre`) perde o par de `unidades_de_escrita()` e fica só com o conjunto de administrador e o `status`: o administrador que só está vinculado a uma filial passa a reabrir a pendência de item de qualquer filial da empresa. É a única das 24 com três termos — o par da unidade é o que a forma "só o conjunto" das outras 23 não tem, e o que alguém "simplificando" as 24 tiraria primeiro.',
    sql: `alter policy "pendencias_item admin reabre" on public.pendencias_item
  using (empresa_id = any (array (select public.empresas_de_admin())) and status = 'resolvida')
  with check (empresa_id = any (array (select public.empresas_de_admin())) and status = 'aberta');  ${MARCA}`,
    prova: {
      sql: `select (coalesce(qual, '') || coalesce(with_check, '')) not like '%unidades_de_escrita%'
              from pg_policies
             where schemaname = 'public' and tablename = 'pendencias_item' and policyname = 'pendencias_item admin reabre'`,
      espera: 't',
    },
    policies: [{ nome: 'pendencias_item admin reabre', tabela: 'public.pendencias_item' }],
  },
  {
    id: 'f72b-e-admin-volta-funcao',
    roteiro: 'catalogo_secdef.sql',
    classe: 'piso-de-cargo-de-volta',
    derruba: ['1c', '1d'],
    porque:
      'Alguém recria a `e_admin()` (a que a 0258 derrubou) como `security definer` executável por `authenticated`, sem pô-la em policy nenhuma: nenhuma policy muda e a 6a não vê, mas o cargo sem empresa volta a existir como função chamável — `rpc("e_admin")` responde "admin de ALGUMA empresa" a quem perguntar — e a próxima policy ou corpo escrito às pressas tem onde se apoiar. Só o catálogo de funções vê: a 1c pelo nome e a 1d pelo número (89 → 90). Acrescentada pela revisão adversarial da F72B (inj-1): a f72b-e-admin-volta só prova o catálogo de policies.',
    sql: `${E_ADMIN_DE_VOLTA}  ${MARCA}`,
    prova: {
      sql: `select to_regprocedure('public.e_admin()') is not null`,
      espera: 't',
    },
  },
]

// F73 (11/12/2026) — a rede do piloto (0259–0265). DOZE mutações, uma por recusa que o PLAN-F73 nomeia como o que separa
// "ferramenta de empresa inteira" de "apagar o sistema por engano": a guarda da plataforma em quem nasce, pede snapshot, remove e
// expurga; a origem e o membro de outra empresa na remoção; o pedido de uso único do snapshot; a linha de outra empresa e o
// snapshot do estado atual na restauração; o EXECUTE da restauração (só o servidor) e o bucket dos snapshots sem policy; e o
// resumo de integridade por empresa (o membro lendo o sistema inteiro). Os cenários que elas derrubam usam a SENTINELA
// (`raise exception 'f73_sentinela'` dentro do bloco): a chamada que passa sem a recusa é desfeita, o roteiro chega ao FIM e o
// rótulo cai pelo nome — sem ela, a remoção indevida apagaria a empresa de prova e o roteiro morreria antes de contar.
// Cada uma medida na mesa PGlite (docs/f73-evidencias/C-injetor/).
/** @type {Mutacao[]} */
const F73_REDE = [
  {
    id: 'f73-nascer-sem-plataforma',
    roteiro: 'f73_rede.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['N1'],
    porque:
      'A criação de empresa perde a guarda da plataforma: o administrador de QUALQUER empresa passa a criar empresas novas — com domínio de login, filial e vocabulário — e, com o domínio, a abrir a porta de cadastro para contas que nenhuma empresa convidou. É a ferramenta que a decisão 11/12-1 reservou ao suporte do sistema.',
    sql: mutarFuncaoSemReplace(
      'public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text)',
      `  if not public.e_plataforma() then raise exception 'Só a plataforma cria uma empresa.' using errcode = '42501'; end if;`,
      `  if false then raise exception 'Só a plataforma cria uma empresa.' using errcode = '42501'; end if;  ${MARCA}`,
      'f73-nascer-sem-plataforma',
    ),
    prova: provaMarca('public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text)'),
  },
  {
    id: 'f73-pedir-snapshot-sem-plataforma',
    roteiro: 'f73_rede.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['S2'],
    porque:
      'O pedido de snapshot perde a guarda da plataforma: o administrador de uma empresa passa a pedir o snapshot de QUALQUER empresa — e o pedido é o que autoriza o servidor a gravar no bucket o acervo inteiro dela (nomes de colaborador, patrimônios, termos). O snapshot é a cópia mais completa que existe de uma empresa.',
    sql: mutarFuncaoSemReplace(
      'public.pedir_snapshot(uuid, text)',
      `  if not public.e_plataforma() then raise exception 'Só a plataforma pede o snapshot de uma empresa.' using errcode = '42501'; end if;`,
      `  if false then raise exception 'Só a plataforma pede o snapshot de uma empresa.' using errcode = '42501'; end if;  ${MARCA}`,
      'f73-pedir-snapshot-sem-plataforma',
    ),
    prova: provaMarca('public.pedir_snapshot(uuid, text)'),
  },
  {
    id: 'f73-remover-sem-plataforma',
    roteiro: 'f73_rede.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['X1'],
    porque:
      'A remoção de empresa perde a guarda da plataforma: o administrador de uma empresa passa a remover OUTRA (bastam o slug dela e um snapshot recente). As outras recusas continuam lá, e é por isso que o X1 lê a MENSAGEM: sem ela, a recusa do snapshot ausente (também 42501) mascarava a falta da guarda.',
    sql: mutarFuncaoSemReplace(
      'public.remover_empresa(uuid, uuid, text)',
      `  if not public.e_plataforma() then raise exception 'Só a plataforma remove uma empresa.' using errcode = '42501'; end if;`,
      `  if false then raise exception 'Só a plataforma remove uma empresa.' using errcode = '42501'; end if;  ${MARCA}`,
      'f73-remover-sem-plataforma',
    ),
    prova: provaMarca('public.remover_empresa(uuid, uuid, text)'),
  },
  {
    id: 'f73-expurgo-sem-plataforma',
    roteiro: 'f73_rede.sql',
    classe: 'guarda-de-plataforma-perdida',
    derruba: ['E1'],
    porque:
      'O expurgo perde a guarda da plataforma: o administrador de uma empresa passa a apagar, sem cópia, as correções do import, o detalhe da auditoria e os relatórios gerados de QUALQUER empresa — inclusive a trilha de quem mexeu nele. O expurgo é a única ferramenta do sistema que apaga sem backup (decisão 11/12-4), e por isso é só do suporte. A prévia (só leitura) tem a sua guarda; esta é a do expurgo em si.',
    sql: mutarFuncaoSemReplace(
      'public.expurgar_retidos(uuid, text, timestamptz, text, text)',
      `  if not public.e_plataforma() then raise exception 'Só a plataforma expurga dados retidos.' using errcode = '42501'; end if;`,
      `  if false then raise exception 'Só a plataforma expurga dados retidos.' using errcode = '42501'; end if;  ${MARCA}`,
      'f73-expurgo-sem-plataforma',
    ),
    prova: provaMarca('public.expurgar_retidos(uuid, text, timestamptz, text, text)'),
  },
  {
    id: 'f73-remover-aceita-a-origem',
    roteiro: 'f73_rede.sql',
    classe: 'recusa-de-origem-perdida',
    derruba: ['X1'],
    porque:
      'A remoção deixa de recusar a empresa de ORIGEM (a primeira criada, a WAP em produção): com um snapshot recente dela, a plataforma apaga o acervo inteiro do único cliente em produção por um clique na empresa errada. A recusa é a única barreira que não depende de a pessoa ler o slug com atenção.',
    sql: mutarFuncaoSemReplace(
      'public.remover_empresa(uuid, uuid, text)',
      '  if v_origem = p_empresa then',
      `  if false then  ${MARCA}`,
      'f73-remover-aceita-a-origem',
    ),
    prova: provaMarca('public.remover_empresa(uuid, uuid, text)'),
  },
  {
    id: 'f73-remover-ignora-membro-de-outra',
    roteiro: 'f73_rede.sql',
    classe: 'recusa-de-vinculo-perdida',
    derruba: ['X2'],
    porque:
      'A remoção deixa de recusar a empresa que tem membro também de OUTRA empresa: essa pessoa perde só este vínculo, sem aviso, e a conta continua ativa na outra — a regra da F69 (bane só quem fica sem vínculo) passa a ser decidida pela ordem em que as empresas foram removidas, e não por alguém ter olhado.',
    sql: mutarFuncaoSemReplace(
      'public.remover_empresa(uuid, uuid, text)',
      '  if v_outras > 0 then',
      `  if false then  ${MARCA}`,
      'f73-remover-ignora-membro-de-outra',
    ),
    prova: provaMarca('public.remover_empresa(uuid, uuid, text)'),
  },
  {
    id: 'f73-pedido-de-snapshot-reusavel',
    roteiro: 'f73_rede.sql',
    classe: 'uso-unico-perdido',
    derruba: ['S3'],
    porque:
      'O registro do snapshot sob demanda deixa de conferir que o pedido não foi usado: um pedido da plataforma passa a autorizar quantos snapshots o servidor quiser gravar nos 15 minutos seguintes (a unicidade da coluna ainda recusa, mas com 23505 e a mensagem de chave duplicada, não a recusa do pedido). O S3 espera a recusa do pedido (42501).',
    sql: mutarFuncaoSemReplace(
      'public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid)',
      `       and ev.detalhe->>'motivo' = p_motivo and ev.quando > now() - interval '15 minutes'
       and not exists (select 1 from public.snapshots_empresa s where s.pedido = p_pedido);`,
      `       and ev.detalhe->>'motivo' = p_motivo and ev.quando > now() - interval '15 minutes';  ${MARCA}`,
      'f73-pedido-de-snapshot-reusavel',
    ),
    prova: provaMarca('public.registrar_snapshot(uuid, text, text, text, text, jsonb, bigint, integer, uuid)'),
  },
  {
    id: 'f73-restaurar-aceita-linha-alheia',
    roteiro: 'f73_rede.sql',
    classe: 'guarda-de-empresa-perdida',
    derruba: ['R1'],
    porque:
      'A restauração deixa de recusar o arquivo com linha de OUTRA empresa: um snapshot adulterado (ou montado à mão a partir de dois) passa a escrever no acervo de uma empresa que não é a que está sendo restaurada. A recusa da falta do snapshot do estado atual também é 42501 — o R1 lê a mensagem para não confundi-las.',
    sql: mutarFuncaoSemReplace(
      'public.restaurar_empresa(uuid, jsonb, jsonb, uuid)',
      `              where t.key <> 'empresas' and (r.value ->> 'empresa_id') is distinct from p_empresa::text) then`,
      `              where false and (r.value ->> 'empresa_id') is distinct from p_empresa::text) then  ${MARCA}`,
      'f73-restaurar-aceita-linha-alheia',
    ),
    prova: provaMarca('public.restaurar_empresa(uuid, jsonb, jsonb, uuid)'),
  },
  {
    id: 'f73-restaurar-sem-snapshot-atual',
    roteiro: 'f73_rede.sql',
    classe: 'backup-antes-perdido',
    derruba: ['R1'],
    porque:
      'A restauração de uma empresa que existe deixa de exigir o snapshot do estado ATUAL dela: o que estava lá antes da restauração é apagado sem cópia, e uma restauração com o arquivo errado vira perda definitiva. É a regra do backup antes do destrutivo (CLAUDE.md, autoproteção) dentro da própria função.',
    sql: mutarFuncaoSemReplace(
      'public.restaurar_empresa(uuid, jsonb, jsonb, uuid)',
      `    if not exists (select 1 from public.snapshots_empresa s
                    where s.id = p_snapshot_atual`,
      `    if false and not exists (select 1 from public.snapshots_empresa s  ${MARCA}
                    where s.id = p_snapshot_atual`,
      'f73-restaurar-sem-snapshot-atual',
    ),
    prova: provaMarca('public.restaurar_empresa(uuid, jsonb, jsonb, uuid)'),
  },
  {
    id: 'f73-restaurar-para-a-sessao',
    roteiro: 'f73_rede.sql',
    classe: 'execute-ampliado',
    derruba: ['G1'],
    porque:
      'A restauração ganha EXECUTE para authenticated: qualquer sessão logada passa a chamar pela API a função que apaga e reescreve o acervo de uma empresa inteira, sem a guarda de produção do script, sem o desbloqueio nomeado e sem passar pela plataforma — a função confia em quem a chama porque só o service role a alcançava.',
    sql: `grant execute on function public.restaurar_empresa(uuid, jsonb, jsonb, uuid) to authenticated;  ${MARCA}`,
    prova: {
      sql: `select has_function_privilege('authenticated', 'public.restaurar_empresa(uuid, jsonb, jsonb, uuid)', 'execute')`,
      espera: 't',
    },
  },
  {
    id: 'f73-bucket-snapshots-legivel',
    roteiro: 'f73_rede.sql',
    classe: 'policy-permissiva',
    derruba: ['G2'],
    porque:
      'O bucket dos snapshots ganha uma policy de leitura para authenticated: toda sessão logada passa a baixar o snapshot de qualquer empresa — o acervo inteiro, com nomes, patrimônios e os .docx dos termos. O bucket existe para ser alcançado só pelo servidor (service role) e pela plataforma, por URL assinada que o servidor gera.',
    sql: `create policy f73_mutacao_le_snapshots on storage.objects for select to authenticated using (bucket_id = 'snapshots');  ${MARCA}`,
    prova: {
      sql: `select exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'f73_mutacao_le_snapshots')`,
      espera: 't',
    },
  },
  {
    id: 'f73-resumo-membro-le-o-sistema',
    roteiro: 'integridade_alarme.sql',
    classe: 'recorte-de-empresa-perdido',
    derruba: ['b1b', 'b1d'],
    porque:
      'O resumo de integridade volta a dar a TODO membro os números do sistema inteiro: com duas empresas, o consulta de uma lê quantos conflitos, órfãos e operadores sem filial a OUTRA tem — o vazamento que a 0265 fecha e que o canário da Parte B mede em produção. Com uma empresa só, os números são os mesmos: só o roteiro de duas empresas vê.',
    sql: mutarFuncao(
      'public.checagens_integridade_resumo()',
      `  if public.e_plataforma() then
    return query
    select n.chave, n.total from public.checagens_integridade_nucleo() n;`,
      `  if true then  ${MARCA}
    return query
    select n.chave, n.total from public.checagens_integridade_nucleo() n;`,
      'f73-resumo-membro-le-o-sistema',
    ),
    prova: provaMarca('public.checagens_integridade_resumo()'),
  },
]

export const MUTACOES = [

  ...PAPEIS_RLS,
  ...SEGURANCA_CATALOGO,
  ...CARGO_DEV,
  ...DEV_DESTRUTIVO,
  ...IMPORT_SUBSTITUIR,
  ...CONFLITO_FILIAIS,
  ...CATALOGOS_F48,
  ...F52_GUARDAS,
  ...F53_ORDEM,
  ...F54_RESTAURACAO,
  ...F55_INTEGRIDADE,
  ...F56_VOCABULARIO,
  ...F59_DOUTRINA,
  ...F60_RECORTE,
  ...REAUDITORIA_PASSO2,
  ...REAUDITORIA_PASSO4,
  ...F62_CARGO,
  ...F63_ACERVO,
  ...F64_LOTE2_E_KIT,
  ...F65_TENANT,
  ...F66_RECORTE,
  ...F66B_COMPRIMENTO,
  ...F67_CARGO_POR_EMPRESA,
  ...F67B_STORAGE,
  ...F67C_ESCRITA,
  ...F68_PORTA_PUBLICA,
  ...F68B_AO_VIVO,
  ...F69_IDENTIDADE,
  ...F69B_PLATAFORMA,
  ...F70_SESSAO,
  ...F70B_MARCA,
  ...F70C_GOVERNANCA,
  ...F71_VERSOES,
  ...F72_PISO_REVOGADO,
  ...F72B_PISO_DE_CARGO,
  ...F73_REDE,
]

/**
 * A QUARENTENA — quebras REAIS que o rig de hoje não sabe acusar.
 *
 * ⚠ ELA NÃO É ESCAPE HATCH, e há teste afirmando isso: nada daqui é executado pelo
 * injetor, e toda entrada NOMEIA a fase que a adota. Uma mutação só desce para cá
 * depois de se provar indetectável **sem escrever catálogo novo** — e escrever
 * catálogo novo é matéria da F48, não desta fase (a ordem proíbe, com todas as
 * letras, converter ou fortalecer asserção existente aqui).
 *
 * Se um dia a quarentena passar de um terço do lote, isso é a manchete do
 * relatório da fase, não uma nota de rodapé.
 *
 * ⚠ EMENDA F48 (07/09/2026) — A QUARENTENA CAIU DE 5 PARA 2, E ISSO É O PONTO.
 * As três entradas que traziam `fase: 'F48'` eram todas da mesma classe: `asseracao-
 * fraca`, isto é, o cenário que deveria acusá-las passava sobre CONJUNTO VAZIO. A F48
 * fortaleceu os quatro cenários correspondentes (`2i-bis-3`, `1j`/`4i` de
 * `papeis_rls.sql` e `3d` de `cargo_dev.sql`) — conserto de ROTEIRO, não de policy — e
 * as três voltaram ao lote ATIVO. As duas que sobram são de outra classe: não são
 * asserção fraca, são CENÁRIO QUE NÃO EXISTE (concorrência de duas conexões; o ramo de
 * backup em arquivo acima de 25 ativos), e as duas nomeiam a F52.
 *
 * A leitura honesta: a quarentena esvaziou porque a fase seguinte a adotou, que é
 * exatamente o que o campo `fase` existe para fazer acontecer. Ela não é escape hatch
 * enquanto alguém, em algum momento, for obrigado a olhar para ela.
 */
/** @type {EmQuarentena[]} */
export const QUARENTENA = [
  {
    id: 'conflito-serializacao-por-advisory-lock',
    roteiro: 'conflito_filiais.sql',
    classe: 'concorrencia',
    // ⚠ REAPONTADA PELA F52 (08/09/2026), de F52 para F55, e o motivo é escrito porque
    // reapontar em silêncio é mover uma promessa. Esta entrada NÃO é uma asserção que
    // falta: ela exige uma CAPACIDADE que o rig não tem. Um roteiro é um `psql` só,
    // dentro de `begin; … rollback;`; detectar a perda do advisory lock exige DUAS
    // conexões travando as mesmas linhas em ordens opostas ao mesmo tempo. Isso é um
    // harness em Node com dois `psql` — construção nova, do tamanho de
    // `run-mutation-tests.mjs`, e escopo de outra fase.
    //
    // O que a F52 FEZ a respeito, e que não é nada: ela acrescentou uma guarda DENTRO
    // desta RPC e, junto, as asserções `10b`/`10c` de `conflito_filiais.sql`, que provam
    // por `position()` que a chamada nova está DEPOIS da etapa (3) do lock e ANTES da
    // janela `estoque.dev_destrutivo`. Isso não substitui o cenário concorrente — não
    // detecta a REMOÇÃO do advisory lock —, mas fecha o risco que a própria F52
    // introduziria: o de a guarda nova ter sido posta antes dos locks.
    derruba: ['(nenhum rótulo de hoje)'],
    porque:
      'A `pg_advisory_xact_lock` que a 0100 acrescentou serializa duas sessões que apagam grupos de conflito que se cruzam — sem ela, o lock em dois tempos deixa duas transações travarem as mesmas linhas em ordens opostas e uma delas morre em deadlock.',
    sql: 'remover a chamada a pg_advisory_xact_lock de apagar_ativos_conflito_filiais',
    indetectavel:
      'Nenhuma asserção do roteiro abre uma SEGUNDA conexão. Dentro de uma transação psql sozinha, remover a trava não muda resultado nenhum — o roteiro fica verde e a mutação se disfarçaria de "asserção fraca" quando o que falta é um cenário CONCORRENTE, que só existe escrevendo catálogo novo.',
    // ⚠ REAPONTADA PELA F55 (10/09/2026), de F55 para F73 — e, de novo, o motivo é
    // escrito, porque reapontar em silêncio é mover uma promessa.
    //
    // A F55 é a fase da observabilidade: funil de erro, sonda de saúde e alarme de
    // integridade. Ela leu esta entrada e MEDIU o que ela pede — um harness em Node
    // com DUAS conexões `psql` simultâneas travando as mesmas linhas em ordens
    // opostas. Isso não é um cenário a mais num roteiro; é construção nova, e
    // construí-la aqui seria a fase seguinte antecipada (regra 1 do CLAUDE.md, e a
    // regra 3 do §4 do PLANO-MULTIEMPRESA).
    //
    // O destino agora é a F73 porque é a única ficha do plano que JÁ EXIGE, por
    // conta própria, um provador com DUAS sessões simultâneas: o canário de
    // isolamento ("a Parte B roda com sessões de dois tenants reais e afirma que
    // cada um vê só o seu"). Quem construir aquele provador tem, no mesmo movimento,
    // a capacidade que falta aqui — e a F55 deixou a Parte B do smoke agendado
    // desenhada para receber a segunda sessão sem ser reescrita
    // (`scripts/smoke/integridade.mjs`, cabeçalho).
    //
    // ⚠ REAPONTADA PELA F73 (11/12/2026), de F73 para o BACKLOG — e o motivo, de novo,
    // escrito, porque reapontar em silêncio é mover uma promessa.
    //
    // O argumento da F55 era que o canário da F73 construiria um provador com DUAS
    // sessões simultâneas. Não constrói: o canário (`scripts/smoke/canario.mjs`) abre
    // uma sessão por empresa, EM SÉRIE, e afirma que cada uma lê só a sua — isolamento
    // de leitura, não concorrência. Nada nele trava linhas, e nada nele precisa de duas
    // conexões ao mesmo tempo. A capacidade que esta entrada exige (dois `psql` travando
    // as mesmas linhas em ordens opostas) continua sem dono, e nenhuma ficha do plano a
    // pede. Ela vai para o backlog PATCH do `docs/PLANO-MULTIEMPRESA.md` §9, nomeada
    // pelo id, como entrega avulsa (um harness em Node, do tamanho do
    // `run-mutation-tests.mjs`); `mutacoes.test.mts` exige que o §9 a cite enquanto a
    // `fase` for `backlog`. Ata: `docs/DECISOES.md`, 2026-12-11 · F73.
    fase: 'backlog',
  },
  {
    id: 'f53-view-de-conflitos-perde-o-desempate',
    roteiro: 'conflito_filiais.sql',
    classe: 'desempate-ausente',
    // ⚠ NASCE EM QUARENTENA, não no lote ativo — decidido lendo os dois roteiros que
    // poderiam acusá-la, não por suposição. `derruba` do PAR abaixo é o que ela
    // encostaria SE existisse cenário: nenhum dos dois hoje lê `ultima_mov_tipo`.
    derruba: ['(nenhum rótulo de hoje)'],
    porque:
      'Tira `, m2.ordem desc` do order by que resolve `ultima_mov_tipo` em v_conflitos_filiais — a ÚNICA régua de "última movimentação" da base inteira que a D7 do PLAN-F53 encontrou sem desempate nenhum, com 1448 ativos de produção em empate de created_at esperando por ela.',
    sql: 'remover `, m2.ordem desc` do order by da subconsulta `ultima_mov_tipo` em v_conflitos_filiais',
    indetectavel:
      'Nenhum roteiro lê o valor de `ultima_mov_tipo` sob um cenário de empate. `conflito_filiais.sql` confere contagens e grupos de v_conflitos_filiais, nunca esse campo; `asof_desempate.sql` — a extensão paralela da F53, rótulos 3a..10c — só exercita `rel_estoque_asof` e a trava do estorno de `aplicar_movimentacao`, nunca a view de conflitos. Detectar exige catálogo novo: um grupo de conflito entre filiais cujas movimentações empatam em (data, created_at), com a asserção lendo a coluna.',
    fase: 'F53B',
  },
]
