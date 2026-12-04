// =============================================================================
// scripts/f69b/simulacao.mjs — GERA a simulação da 0230 (F69B, decisão 9 do PLAN-F69B)
// =============================================================================
// A simulação é a ÚNICA escrita autorizada em produção fora dos applies: o mesmo que a 0230 faz, num bloco que termina
// SEMPRE em `raise exception` (nada fica). Este script só GERA o texto — não conecta em banco nenhum, não lê `.env`. O
// texto sai num arquivo FORA do repositório (`--saida`); quem o roda (o conector, numa sessão própria) é outra etapa.
//
//   node scripts/f69b/simulacao.mjs --alvo ensaio|producao --saida <arquivo-fora-do-repo>
//
// O QUE O BLOCO ÚNICO (`do $f69b_sim$`) FAZ, nesta ordem
//   1. confere o alvo: `rotulo_de_ambiente()` ('desenvolvimento' = ensaio, NULL = produção); se não for o pedido, RECUSA
//      antes de tocar em qualquer coisa (F69B_ALVO_RECUSADO);
//   2. executa os comandos da `0230`, LIDOS DO ARQUIVO e na ordem dele: o `do` destrutivo vira bloco aninhado
//      (`declare … begin … end;`), e a guarda, a função e o gatilho novos seguem como estão;
//   3. mede, como o dono: as contagens (membros, operador_filiais, backups_migration), o invariante (0 membro de
//      plataforma_admins, 0 papel dev, dev fora da plataforma 0) e as 13 checagens (SÓ chave e total);
//   4. a VISÃO CONTA A CONTA (o bloco (7) de docs/f69b-evidencias/instrumentos.sql, lido do arquivo);
//   5. termina em `raise exception 'F69B_SIMULACAO %', <payload>` — um `select` depois do raise nunca roda.
//
// AS DUAS TROCAS DECLARADAS (tudo o mais da 0230 entra byte a byte; a mesa confere)
//   T1. um `select` no topo da 0230 vira `perform` (dentro de plpgsql um select sem destino é erro). A 0230 de hoje não tem
//       `select` de topo: a regra existe e é testada, e a troca vale zero vezes.
//   T2. `alter table public.membros add constraint membros_sem_cargo_dev check (P)` vira a CONFERÊNCIA do mesmo predicado
//       (`raise` se alguma linha o violar). O `add constraint` pega ACCESS EXCLUSIVE em `membros` e a trava ficaria presa
//       durante a visão inteira (toda leitura com RLS esperaria em produção); conferir o predicado prova o mesmo.
// E UMA ADAPTAÇÃO DO INSTRUMENTO (não da 0230): o bloco (7) abre com `transaction_read_only` e o alvo fixo; aqui a leitura
// somente sai (a simulação ESCREVE) e o alvo é o pedido.
// =============================================================================

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fimDoComando } from '../db/corpo-vigente.mjs'

export const MIGRATION_0230 = '0230_contracao_plataforma_fora_de_membros.sql'
export const TAG = 'f69b_sim'
const RAIZ_PADRAO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const lerTexto = (caminho) => readFileSync(caminho, 'utf8').replace(/\r\n/g, '\n')

// Pula espaço e comentário (de linha e de bloco) a partir de i.
function pularComentarios(sql, i) {
  for (;;) {
    while (i < sql.length && /\s/.test(sql[i])) i++
    if (sql.startsWith('--', i)) {
      const f = sql.indexOf('\n', i)
      i = f === -1 ? sql.length : f + 1
    } else if (sql.startsWith('/*', i)) {
      const f = sql.indexOf('*/', i)
      i = f === -1 ? sql.length : f + 2
    } else return i
  }
}

/**
 * Os comandos de topo de um SQL, na ordem, cada um como texto exato (do primeiro caractere ao `;`), sem os comentários que
 * ficam ENTRE comandos. Comentário DENTRO de um comando (corpo de função) fica no comando.
 * @param {string} sql
 * @returns {string[]}
 */
export function comandosDeTopo(sql) {
  const out = []
  let i = pularComentarios(sql, 0)
  while (i < sql.length) {
    const fim = fimDoComando(sql, i)
    if (fim === -1) throw new Error(`simulacao: comando que não fecha, a partir de «${sql.slice(i, i + 60)}»`)
    out.push(sql.slice(i, fim))
    i = pularComentarios(sql, fim)
  }
  return out
}

/**
 * Transforma UM comando da 0230 para dentro do bloco único.
 * @param {string} cmd
 * @returns {{ texto: string, troca: null | 'T1' | 'T2' | 'aninhado' }}
 */
export function transformarComando(cmd) {
  const doBloco = /^do\s+\$([A-Za-z0-9_]*)\$([\s\S]*)\$\1\$;$/i.exec(cmd)
  if (doBloco) {
    // o `do` destrutivo vira bloco aninhado: o corpo (`declare … begin … end`) sem o invólucro, byte a byte
    return { texto: `${doBloco[2].replace(/^\n+/, '').replace(/\n+$/, '')};`, troca: 'aninhado' }
  }
  const check = /^alter\s+table\s+public\.membros\s+add\s+constraint\s+membros_sem_cargo_dev\s+check\s*\(([\s\S]+)\);$/i.exec(cmd)
  if (check) {
    const p = check[1].trim()
    return {
      texto:
        `if exists (select 1 from public.membros where not (${p})) then\n` +
        `    raise exception 'F69B_SIMULACAO: o CHECK membros_sem_cargo_dev falharia — sobrou membership que viola (${p.replace(/'/g, "''")})';\n` +
        `  end if;`,
      troca: 'T2',
    }
  }
  if (/^select\b/i.test(cmd)) return { texto: cmd.replace(/^select\b/i, 'perform'), troca: 'T1' }
  return { texto: cmd, troca: null }
}

/** O bloco (7) do instrumento: a parte declarativa e o corpo. */
function blocoDoInstrumento(texto) {
  const m = /do \$f69b\$\n([\s\S]*?)\nend \$f69b\$;/.exec(texto)
  if (!m) throw new Error('simulacao: o bloco (7) («do $f69b$ … end $f69b$;») não está em instrumentos.sql')
  const miolo = m[1]
  const corte = miolo.indexOf('\nbegin\n')
  if (!miolo.startsWith('declare') || corte === -1) throw new Error('simulacao: o bloco (7) mudou de forma (declare/begin)')
  return { declare: miolo.slice('declare'.length, corte), corpo: miolo.slice(corte + '\nbegin\n'.length) }
}

function exigir(cond, msg) {
  if (!cond) throw new Error(`simulacao: ${msg}`)
}

/**
 * Gera o texto da simulação.
 * @param {{ alvo: 'ensaio' | 'producao', raiz?: string }} o
 * @returns {{ sql: string, comandos: string[], transformados: { texto: string, troca: string | null }[] }}
 */
export function gerarSimulacao({ alvo, raiz = RAIZ_PADRAO }) {
  exigir(alvo === 'ensaio' || alvo === 'producao', `--alvo tem de ser «ensaio» ou «producao» (veio «${alvo}»)`)
  const migration = lerTexto(join(raiz, 'supabase', 'migrations', MIGRATION_0230))
  const comandos = comandosDeTopo(migration)
  exigir(comandos.length > 0, 'a 0230 não tem comando algum')
  const transformados = comandos.map(transformarComando)

  const { declare, corpo } = blocoDoInstrumento(lerTexto(join(raiz, 'docs', 'f69b-evidencias', 'instrumentos.sql')))

  // adaptações do instrumento
  const declaracoes = declare.replace(/v_alvo(\s+)constant text := '[a-z]+';/, `v_alvo$1constant text := '${alvo}';`)
  exigir(declaracoes.includes(`constant text := '${alvo}';`), 'não achei o v_alvo do bloco (7)')

  const semLeitura = corpo.replace(/^[ \t]*perform set_config\('transaction_read_only', 'on', true\);\n/m, '')
  exigir(semLeitura !== corpo, 'não achei o `transaction_read_only` do bloco (7)')

  const iAlvo = semLeitura.indexOf('  v_rotulo := public.rotulo_de_ambiente();')
  const iWap = semLeitura.indexOf('  v_wap := public.empresa_legada();')
  exigir(iAlvo !== -1 && iWap > iAlvo, 'não achei a conferência do alvo do bloco (7)')
  const conferenciaDoAlvo = semLeitura.slice(iAlvo, iWap)
  exigir(conferenciaDoAlvo.includes('F69B_ALVO_RECUSADO'), 'a conferência do alvo do bloco (7) mudou')
  const restoDaVisao = semLeitura.slice(0, iAlvo) + semLeitura.slice(iWap)

  const aberturaDoRaise = "  raise exception 'F69B_VISAO %', jsonb_build_object(\n    'alvo', v_alvo,\n"
  exigir(restoDaVisao.includes(aberturaDoRaise), 'o `raise` final do bloco (7) mudou de forma')
  const visao = restoDaVisao.replace(
    aberturaDoRaise,
    "  raise exception 'F69B_SIMULACAO %', jsonb_build_object(\n    'alvo', v_alvo,\n" +
      "    'contagens', v_contagens,\n    'invariante', v_inv,\n    'checagens', v_checks,\n",
  )

  const m = `'${MIGRATION_0230}'`
  const medicao = [
    '  -- (3) a medição como o DONO, DEPOIS dos comandos da 0230 e ANTES de trocar de papel',
    '  select jsonb_build_object(',
    "    'membros', (select count(*) from public.membros),",
    "    'operador_filiais', (select count(*) from public.operador_filiais),",
    "    'backups_migration', (select count(*) from public.backups_migration),",
    `    'pares_da_0230', (select count(*) from public.backups_migration where migration = ${m}),`,
    `    'chaves_da_0230', (select count(distinct (b.tabela, b.chave)) from public.backups_migration b where b.migration = ${m}))`,
    '    into v_contagens;',
    '  select jsonb_build_object(',
    "    'membros_de_plataforma', (select count(*) from public.membros m where m.profile_id in (select pa.profile_id from public.plataforma_admins pa)),",
    "    'membros_papel_dev', (select count(*) from public.membros m where m.papel = 'dev'),",
    "    'dev_fora_da_plataforma', (select count(*) from public.membros m where m.papel = 'dev' and m.profile_id not in (select pa.profile_id from public.plataforma_admins pa)))",
    '    into v_inv;',
    "  select jsonb_build_object('n', count(*), 'por_chave', coalesce(jsonb_object_agg(c.chave, c.total), '{}'::jsonb))",
    '    into v_checks from public.checagens_integridade_nucleo() c;',
    '',
  ].join('\n')

  const cabecalho = [
    `-- F69B — SIMULAÇÃO da ${MIGRATION_0230} (alvo: ${alvo}). GERADA por scripts/f69b/simulacao.mjs — não editar à mão.`,
    '-- Um único bloco `do` que termina SEMPRE em `raise exception`: nada fica no banco. O payload do raise traz as contagens,',
    '-- o invariante, as 13 checagens (chave e total) e a visão conta a conta.',
    '-- As duas trocas declaradas: T1 um `select` de topo vira `perform` (a 0230 de hoje não tem); T2 o `add constraint',
    '-- membros_sem_cargo_dev` vira a conferência do mesmo predicado. O resto da 0230 entra byte a byte.',
  ].join('\n')

  // sem reindentar: cada comando entra com os MESMOS bytes do arquivo (a mesa confere)
  const comandosNoBloco = transformados.map((t) => t.texto).join('\n\n')

  const sql =
    `${cabecalho}\n` +
    `do $${TAG}$\n` +
    `declare${declaracoes}\n` +
    `  v_contagens jsonb;\n  v_inv       jsonb;\n  v_checks    jsonb;\n` +
    `begin\n` +
    `  -- (1) o alvo: o banco confirma, ou RECUSA antes de tocar em qualquer coisa\n` +
    `${conferenciaDoAlvo}\n` +
    `  -- (2) os comandos da ${MIGRATION_0230}, na ordem do arquivo\n` +
    `${comandosNoBloco}\n\n` +
    `${medicao}\n` +
    `  -- (4) a visão conta a conta (o bloco (7) do instrumento) e (5) o raise final com tudo no payload\n` +
    `${visao}\n` +
    `end $${TAG}$;\n`
  return { sql, comandos, transformados }
}

function main(argv) {
  const opt = (n) => {
    const i = argv.indexOf(`--${n}`)
    return i >= 0 ? argv[i + 1] : undefined
  }
  const alvo = opt('alvo')
  const saida = opt('saida')
  if (!alvo || !saida) {
    console.error('uso: node scripts/f69b/simulacao.mjs --alvo ensaio|producao --saida <arquivo fora do repositório>')
    process.exit(2)
  }
  const destino = resolve(saida)
  const rel = relative(RAIZ_PADRAO, destino)
  if (!rel.startsWith('..') && !isAbsolute(rel)) {
    console.error(`a saída tem de ficar FORA do repositório (veio ${destino})`)
    process.exit(2)
  }
  const { sql, comandos, transformados } = gerarSimulacao({ alvo })
  writeFileSync(destino, sql, 'utf8')
  const trocas = transformados.filter((t) => t.troca === 'T1' || t.troca === 'T2').map((t) => t.troca)
  console.log(`simulação (${alvo}) escrita em ${destino}: ${comandos.length} comandos da 0230, trocas: ${trocas.join(',') || 'nenhuma'}, ${sql.length} caracteres`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
