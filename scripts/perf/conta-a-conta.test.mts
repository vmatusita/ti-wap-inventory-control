import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  comandoConta,
  comandoContaF67,
  comandoContaF67B,
  comandoContaF72,
  comandoContaF72B,
  expressoesF72B,
  FASES_F72B,
  FORMAS_F72B,
  POLITICAS_F72B,
  UNIVERSO_F72B,
  validarComandoF72B,
  vereditoF72B,
  DECLARADAS_F67B,
  FASES,
  FASES_F67,
  FASES_F67B,
  FASES_F72,
  involucroDoCanal,
  lerPayload,
  TABELAS_F72,
  validarComando,
  validarComandoF67,
  validarComandoF67B,
  validarComandoF72,
  veredito,
  vereditoF67B,
  vereditoF72,
} from './conta-a-conta.mjs'
import { validarComando as validarMedicao } from './medir-rls.mjs'
import { blocoMesmoNome, lerCorposMesmoNome, validarBloco as validarEquivalencia } from './equivalencia-rel.mjs'

// A GUARDA DO `conta-a-conta.mjs` — F66. Sem banco.
//
// A prova conta a conta roda nos DOIS bancos vivos (decisão 2 do Johnny, 24/09/2026): o que a torna segura é a guarda —
// todo comando validado contra o modelo fechado, e byte a byte igual ao que o script gera, ANTES de sair do processo.
// Esta suíte prende essa guarda na mesa, no molde da do `medir-rls.mjs` (F59).

const EMULADA = comandoConta({ alvo: 'ensaio', fase: 'emulada' })
const REAL = comandoConta({ alvo: 'producao', fase: 'real' })

describe('1. os parâmetros do comando', () => {
  it('só emulada|real, só ensaio|producao, e a sabotagem só no ensaio', () => {
    expect(FASES).toEqual(['emulada', 'real'])
    expect(() => comandoConta({ alvo: 'ensaio', fase: 'depois' })).toThrow(/RECUSADO/)
    expect(() => comandoConta({ alvo: 'teste', fase: 'real' })).toThrow(/RECUSADO/)
    expect(() => comandoConta({ alvo: 'producao', fase: 'emulada', sabotar: true })).toThrow(/só no ensaio/)
    expect(comandoConta({ alvo: 'ensaio', fase: 'emulada', sabotar: true })).toContain('v_sabotar  constant boolean := true;')
  })

  it('o BANCO confere o alvo e recusa a sabotagem fora do ensaio (a segunda trava, dentro do bloco)', () => {
    expect(EMULADA).toContain("raise exception 'F66_ALVO_RECUSADO")
    expect(EMULADA).toContain("raise exception 'F66_SABOTAGEM_FORA_DO_ENSAIO")
  })

  it('as tabelas vêm do CATÁLOGO (policy de SELECT em public e a coluna empresa_id), nunca de lista escrita à mão', () => {
    expect(EMULADA).toMatch(/from pg_policies p\s+where p\.schemaname = 'public' and p\.cmd = 'SELECT'/)
    expect(EMULADA).toMatch(/a\.attname = 'empresa_id' and not a\.attisdropped/)
  })

  it('nenhum id, nome ou e-mail sai no payload — só contagens, nomes de tabela e a versão do servidor', () => {
    const payload = /jsonb_build_object\(\n    '_canal'[\s\S]*?\);\nend \$f66\$;$/.exec(EMULADA)?.[0] ?? ''
    expect(payload, 'não achei o payload').not.toBe('')
    expect(payload).not.toMatch(/v_uid|v_uids|v_emp\b|v_fid|email|nome|patrimonio/)
  })
})

describe('2. o comando, contra o modelo fechado', () => {
  it('os comandos do modelo passam (as duas fases, os dois alvos, e a sabotagem do ensaio)', () => {
    expect(validarComando(EMULADA)).toBe(EMULADA)
    expect(validarComando(REAL)).toBe(REAL)
    const sab = comandoConta({ alvo: 'ensaio', fase: 'real', sabotar: true })
    expect(validarComando(sab)).toBe(sab)
  })

  it.each([
    ['escrita solta', 'update public.ativos set status = null;'],
    ['update no corpo', EMULADA.replace('  -- 4. de volta ao dono', '  update public.ativos set status = null where false;\n  -- 4. de volta ao dono')],
    ['insert escondido num execute format', EMULADA.replace('  -- 4. de volta ao dono', "  execute format('insert into public.%I default values', 'ativos');\n  -- 4. de volta ao dono")],
    ['papel que não é authenticated', EMULADA.replace("set_config('role', 'authenticated', true)", "set_config('role', 'postgres', true)")],
    ['GUC fora da lista', EMULADA.replace("set_config('transaction_read_only', 'on', true);\n", "set_config('transaction_read_only', 'on', true);\n  perform set_config('session_replication_role', 'replica', true);\n")],
    ['sem transaction_read_only', EMULADA.replace("  perform set_config('transaction_read_only', 'on', true);\n", '')],
    ['transaction_read_only reaberto', EMULADA.replace('  -- 4. de volta ao dono', "  perform set_config('transaction_read_only', 'off', true);\n  -- 4. de volta ao dono")],
    ['bloco que se confirma', EMULADA.replace(/  raise exception 'F66_CONTA %'[\s\S]*?\);\nend \$f66\$;$/, '  perform 1;\nend $f66$;')],
    ['segundo bloco escondido', `${EMULADA}\ndo $f66$ begin null; end $f66$;`],
    ['grant', EMULADA.replace('  -- 4. de volta ao dono', '  grant select on public.ativos to anon;\n  -- 4. de volta ao dono')],
    ['função destrutiva pelo nome', EMULADA.replace('  -- 4. de volta ao dono', "  perform public.resetar_acervo('teste f66', true);\n  -- 4. de volta ao dono")],
    ['lock de sessão', EMULADA.replace('  -- 4. de volta ao dono', '  perform pg_advisory_lock(12345);\n  -- 4. de volta ao dono')],
    ['troca de papel a mais', EMULADA.replace('  -- 4. de volta ao dono', "  perform set_config('role', 'authenticated', true);\n  -- 4. de volta ao dono")],
    ['sem a volta ao dono', EMULADA.replace("  perform set_config('role', 'none', true);\n", '')],
    ['execute fora do modelo', EMULADA.replace("execute format('select count(*) from public.%I', v_tabs[v_k]) into v_visto;", "execute 'truncate public.ativos';")],
    ['select into no SQL de um execute', EMULADA.replace("'select count(*) from public.%I', v_tabs[v_k]) into v_total;", "'select * into sombra from public.%I', v_tabs[v_k]) into v_total;")],
    ['for share no SQL de um execute', EMULADA.replace("'select count(*) from public.%I', v_tabs[v_k]) into v_visto;", "'select count(*) from public.%I for share', v_tabs[v_k]) into v_visto;")],
    // o CONTEÚDO trocado sem mudar a forma: o fecho byte a byte é o que pega
    ['o termo emulado afrouxado', EMULADA.replace("filter (where empresa_id = any (array (select public.empresas_do_membro())))", 'filter (where true)')],
    ['as memberships afrouxadas (inativas também)', EMULADA.replace('from public.membros m where m.ativo order by', 'from public.membros m order by')],
    ['o veredito da fase real trocado', REAL.replace('v_termo := case when v_piso then v_tot[v_k] else 0 end;', 'v_termo := v_visto;')],
    ['sabotagem declarada fora do ensaio', REAL.replace('v_sabotar  constant boolean := false;', 'v_sabotar  constant boolean := true;')],
    ['payload que leva um id', EMULADA.replace("'alvo', v_alvo,", "'alvo', v_alvo, 'uid', v_uid,")],
  ])('%s → recusa', (_nome, sql) => {
    expect(() => validarComando(sql)).toThrow(/RECUSADO/)
  })
})

describe('3. o invólucro do canal', () => {
  it('embrulha o bloco validado, byte a byte, numa subtransação, e devolve a mensagem por select', () => {
    const c = involucroDoCanal(EMULADA, validarComando)
    expect(c).toContain(`execute $bloco$${EMULADA.trim()}$bloco$;`)
    expect(c).toMatch(/exception when others then\n    perform set_config\('medicao\.resposta', sqlerrm, true\);/)
    expect(c.trim().endsWith("select current_setting('medicao.resposta', true) as resposta;")).toBe(true)
  })

  it('valida ANTES de embrulhar — o comando fora do modelo nem chega ao invólucro', () => {
    expect(() => involucroDoCanal('update public.ativos set status = null;', validarComando)).toThrow(/RECUSADO/)
    expect(() => involucroDoCanal(EMULADA.replace('where m.ativo', 'where true'), validarComando)).toThrow(/RECUSADO/)
  })

  it('serve ao medir-rls com o validador DELE (e recusa o bloco de um instrumento no validador do outro)', () => {
    expect(() => involucroDoCanal(EMULADA, validarMedicao)).toThrow(/RECUSADO/)
  })

  it('serve à equivalência (o modo mesmo-nome da F66) com o validarBloco dela', () => {
    const bloco = blocoMesmoNome('rel_resumo_filiais', lerCorposMesmoNome(), 'producao', ['2026-09-16'], 'depois')
    const c = involucroDoCanal(bloco, validarEquivalencia)
    expect(c).toContain(`execute $bloco$${bloco.trim()}$bloco$;`)
    expect(() => involucroDoCanal(bloco, validarComando)).toThrow(/RECUSADO/)
    expect(() => involucroDoCanal(bloco.replace('  -- 4. as células', '  truncate public.motivos;\n  -- 4. as células'), validarEquivalencia)).toThrow(/RECUSADO/)
  })
})

describe('4. a leitura da resposta e o veredito', () => {
  const p = {
    _canal: '....',
    alvo: 'ensaio',
    fase: 'emulada',
    sabotar: false,
    divergencias: { escrita_filial: 0, escrita_empresa: 0, administracao: 0, leitura: 0, leitura_x_piso: 0 },
    corrida: 1,
  }

  it('lê o payload nas camadas do canal (lista de textos, result, erro do MCP) e descarta o enchimento', () => {
    const cru = `ERROR:  P0001: F66_CONTA ${JSON.stringify(p)}\nCONTEXT:  …`
    const embrulhado = JSON.stringify([{ type: 'text', text: JSON.stringify({ result: cru }) }])
    const lido = lerPayload(embrulhado)
    expect(lido._canal).toBeUndefined()
    expect(lido.divergencias.leitura).toBe(0)
    expect(lerPayload(JSON.stringify({ error: { message: cru } })).alvo).toBe('ensaio')
  })

  it('lê a recusa do banco e recusa resposta truncada ou sem payload', () => {
    expect(lerPayload('ERROR:  P0001: F66_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento\nCONTEXT')).toEqual({
      recusa: 'F66_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento',
    })
    expect(() => lerPayload('nada')).toThrow(/sem F66_CONTA/)
    expect(() => lerPayload('F66_CONTA {"alvo": "ensaio", "x": {')).toThrow(/truncado/)
  })

  it('a corrida não aprova nem reprova; qualquer divergência reprova', () => {
    expect(veredito(p)).toEqual({ total: 0, zero: true, corrida: 1 })
    expect(veredito({ ...p, divergencias: { ...p.divergencias, leitura_x_piso: 2 } })).toEqual({ total: 2, zero: false, corrida: 1 })
  })
})

// =============================================================================
// F67 (13/11/2026) — o bloco do CARGO POR EMPRESA (PLAN-F67, decisão 15): as funções reais × o oráculo da regra de antes
// =============================================================================
describe('5. o bloco da F67 (f67-antes | f67-depois), contra o modelo fechado', () => {
  const ANTES = comandoContaF67({ alvo: 'producao', fase: 'f67-antes' })
  const DEPOIS = comandoContaF67({ alvo: 'producao', fase: 'f67-depois' })
  const SABOTADO = comandoContaF67({ alvo: 'ensaio', fase: 'f67-depois', sabotar: true })

  it('só f67-antes|f67-depois, e a sabotagem I só no ensaio E no depois (a forma por empresa só existe depois)', () => {
    expect(FASES_F67).toEqual(['f67-antes', 'f67-depois'])
    expect(() => comandoContaF67({ alvo: 'ensaio', fase: 'emulada' })).toThrow(/não existe/)
    expect(() => comandoContaF67({ alvo: 'producao', fase: 'f67-depois', sabotar: true })).toThrow(/só no ensaio/)
    expect(() => comandoContaF67({ alvo: 'ensaio', fase: 'f67-antes', sabotar: true })).toThrow(/só existe no depois/)
  })

  it('os comandos do modelo passam (as duas fases, os dois alvos, e a sabotagem do ensaio)', () => {
    for (const c of [ANTES, DEPOIS, SABOTADO, comandoContaF67({ alvo: 'ensaio', fase: 'f67-antes' })]) {
      expect(validarComandoF67(c)).toBe(c)
    }
  })

  it('o BANCO confere o alvo, a sabotagem fora do ensaio e o fim em raise exception (nunca se confirma)', () => {
    expect(DEPOIS).toContain("raise exception 'F67_ALVO_RECUSADO")
    expect(DEPOIS).toContain("raise exception 'F67_SABOTAGEM_FORA_DO_ENSAIO")
    expect(DEPOIS.trim()).toMatch(/raise exception 'F67_CONTA %', jsonb_build_object\([\s\S]*\);\s*end \$f67\$;$/)
    expect(DEPOIS).toMatch(/begin\s+perform set_config\('transaction_read_only', 'on', true\);/)
  })

  it('o oráculo é a regra de ANTES (a membership ativa na legada, a conta viva, o vínculo na legada) — escrito no bloco', () => {
    expect(DEPOIS).toContain('m.profile_id = v_uid and m.empresa_id = v_emp and m.ativo and p.excluido_em is null')
    expect(DEPOIS).toContain('vf.filial_id = v_fid')
    // no antes, as funções de hoje; no depois, as formas por empresa com a WAP, o piso, a unidade e as guardas novas
    expect(ANTES).toContain('perform public.exigir_gestao_de(v_alvo_g, null::public.papel_usuario);')
    expect(DEPOIS).toContain('perform public.exigir_gestao_de(v_emp, v_alvo_g, null::public.papel_usuario);')
    expect(DEPOIS).toContain('public.pode_escrever_unidade(v_emp, v_fid)')
    // a sabotagem I: o cargo POR EMPRESA perguntado com uma empresa que não existe — só o alvo e a chave mudam
    const desfeita = SABOTADO.replace('v_sabotar  constant boolean := true;', 'v_sabotar  constant boolean := false;').replace(
      "v_alvo     constant text    := 'ensaio';",
      "v_alvo     constant text    := 'producao';",
    )
    expect(desfeita).toBe(DEPOIS)
  })

  it('nenhum id, nome ou e-mail sai no payload — só contagens, a fase e a versão do servidor', () => {
    const payload = /jsonb_build_object\(\s*'_canal'[\s\S]*\);\s*end \$f67\$;/.exec(DEPOIS)![0]
    expect(payload).not.toMatch(/v_uid|v_alvo_g|v_oraculo|v_pap_alvo|email|nome/)
  })

  it.each([
    ['um execute', (s: string) => s.replace('v_membros := v_membros + 1;', "v_membros := v_membros + 1; execute 'select 1';")],
    ['uma função fora da lista', (s: string) => s.replace('v_membros := v_membros + 1;', 'v_membros := v_membros + 1; perform public.apagar_usuario(v_emp, v_uid);')],
    ['troca de papel', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", "perform set_config('transaction_read_only', 'on', true);\n  perform set_config('role', 'service_role', true);")],
    ['sem o transaction_read_only', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", '')],
    ['um segundo bloco', (s: string) => `${s}\ndo $f67$ begin null; end $f67$;`],
    ['uma linha a mais que o modelo não gera', (s: string) => s.replace('v_pares := v_pares + 1;', 'v_pares := v_pares + 2;')],
  ])('recusa %s', (_nome, mexer) => {
    expect(() => validarComandoF67(mexer(DEPOIS))).toThrow(/RECUSADO/)
  })

  it('o invólucro do canal serve ao bloco da F67 com o validador DELE (e o da F66 o recusa)', () => {
    expect(involucroDoCanal(DEPOIS, validarComandoF67)).toContain(`execute $bloco$${DEPOIS.trim()}$bloco$;`)
    expect(() => involucroDoCanal(DEPOIS, validarComando)).toThrow(/RECUSADO/)
    expect(() => validarComandoF67(EMULADA)).toThrow(/RECUSADO/)
  })

  it('lê o payload F67_CONTA e soma TODA classe que ele declara (sem corrida)', () => {
    const p67 = {
      alvo: 'producao', fase: 'f67-depois', sabotar: false, memberships: 7, pares: 35, gestoes: 14,
      divergencias: { cargo: 0, derivadas: 0, piso: 0, escrita_filial: 0, escrita_unidade: 0, gestao: 0, zona: 0, ultimo_admin: 0 },
    }
    const lido = lerPayload(`ERROR:  P0001: F67_CONTA ${JSON.stringify({ _canal: '..', ...p67 })}\nCONTEXT:  …`)
    expect(lido._canal).toBeUndefined()
    expect(veredito(lido)).toEqual({ total: 0, zero: true, corrida: 0 })
    expect(veredito({ ...lido, divergencias: { ...lido.divergencias, cargo: 6 } })).toEqual({ total: 6, zero: false, corrida: 0 })
    expect(lerPayload('ERROR:  P0001: F67_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento\nCONTEXT')).toEqual({
      recusa: 'F67_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento',
    })
  })
})

describe('6. o bloco da F67B (f67b-antes | f67b-depois | f67b-contraida), contra o modelo fechado', () => {
  const ANTES = comandoContaF67B({ alvo: 'producao', fase: 'f67b-antes' })
  const CONTRAIDA = comandoContaF67B({ alvo: 'producao', fase: 'f67b-contraida' })
  const SABOTADO = comandoContaF67B({ alvo: 'ensaio', fase: 'f67b-depois', sabotar: true })

  it('só as três fases da F67B, e a sabotagem I só no ensaio', () => {
    expect(FASES_F67B).toEqual(['f67b-antes', 'f67b-depois', 'f67b-contraida'])
    expect(DECLARADAS_F67B).toEqual(['leitura_termo_sem_linha', 'escrita_termo_sem_linha', 'escrita_backup_forma_antiga'])
    expect(() => comandoContaF67B({ alvo: 'ensaio', fase: 'f67-depois' })).toThrow(/não existe/)
    expect(() => comandoContaF67B({ alvo: 'producao', fase: 'f67b-antes', sabotar: true })).toThrow(/só no ensaio/)
  })

  it('os comandos do modelo passam (as três fases, os dois alvos, e a sabotagem do ensaio)', () => {
    for (const fase of FASES_F67B) {
      for (const alvo of ['ensaio', 'producao']) {
        const c = comandoContaF67B({ alvo, fase })
        expect(validarComandoF67B(c)).toBe(c)
      }
    }
    expect(validarComandoF67B(SABOTADO)).toBe(SABOTADO)
  })

  it('o BANCO confere o alvo, a sabotagem fora do ensaio, o papel troca duas vezes e o fim é raise exception', () => {
    expect(ANTES).toContain("raise exception 'F67B_ALVO_RECUSADO")
    expect(ANTES).toContain("raise exception 'F67B_SABOTAGEM_FORA_DO_ENSAIO")
    expect(ANTES.trim()).toMatch(/raise exception 'F67B_CONTA %', jsonb_build_object\([\s\S]*\);\s*end \$f67b\$;$/)
    expect(ANTES).toMatch(/begin\s+perform set_config\('transaction_read_only', 'on', true\);/)
    expect(ANTES).toContain("perform set_config('role', 'authenticated', true);")
    expect(ANTES).toContain("perform set_config('role', 'none', true);")
  })

  it('o lado VIVO é a RLS de verdade (leitura como authenticated; escrita pelo predicado de pg_policy); o oráculo, as tabelas-base', () => {
    expect(ANTES).toContain('pg_get_expr(p.polwithcheck, p.polrelid)')
    expect(ANTES).toContain("p.polrelid = 'storage.objects'::regclass and p.polcmd = v_cmd and p.polpermissive")
    expect(ANTES).toContain("p.polrelid = 'public.termos_gerados'::regclass and p.polcmd = v_cmd and p.polpermissive")
    expect(ANTES).toContain('m.profile_id = v_uid and m.empresa_id = v_emp and m.ativo and p.excluido_em is null')
    // nenhuma função que a F67B recria entra no oráculo
    for (const fn of ['pode_ler_arquivo_termo', 'pode_escrever_arquivo_termo', 'pode_escrever_termo', 'empresa_do_caminho_backup', 'caminho_backup_legado', 'prefixo_backup_']) {
      expect(ANTES).not.toContain(fn)
    }
    // a sabotagem I: só o alvo e a chave mudam
    const desfeita = SABOTADO.replace('v_sabotar  constant boolean := true;', 'v_sabotar  constant boolean := false;').replace(
      "v_alvo     constant text    := 'ensaio';",
      "v_alvo     constant text    := 'producao';",
    )
    expect(desfeita).toBe(comandoContaF67B({ alvo: 'producao', fase: 'f67b-depois' }))
  })

  it('nenhum id, nome de objeto ou e-mail sai no payload — só contagens', () => {
    const payload = /jsonb_build_object\(\s*'_canal'[\s\S]*\);\s*end \$f67b\$;/.exec(CONTRAIDA)![0]
    // as listas de nomes só saem como TAMANHO (cardinality); fora disso, nenhuma referência a elas, a id ou a nome
    expect(payload).toContain('cardinality(v_sem)')
    const semTamanhos = payload.replace(/cardinality\(v_(sem|antiga|nova)\)/g, '')
    expect(semTamanhos).not.toMatch(/v_uid|v_papel|v_sem\b|v_antiga\b|v_nova\b|v_filiais|email|\bname\b/)
  })

  it.each([
    ['um execute fora dos dois do modelo', (s: string) => s.replace('v_membros := v_membros + 1;', "v_membros := v_membros + 1; execute 'select 1';")],
    ['uma função fora da lista', (s: string) => s.replace('v_membros := v_membros + 1;', 'v_membros := v_membros + 1; perform public.apagar_usuario(v_emp, v_uid);')],
    ['um delete num literal', (s: string) => s.replace("o.bucket_id = 'termos'", "o.bucket_id = 'delete from termos'")],
    ['o papel para service_role', (s: string) => s.replace("perform set_config('role', 'authenticated', true);", "perform set_config('role', 'service_role', true);")],
    ['sem o transaction_read_only', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", '')],
    ['um segundo bloco', (s: string) => `${s}\ndo $f67b$ begin null; end $f67b$;`],
    ['uma linha a mais que o modelo não gera', (s: string) => s.replace('v_membros := v_membros + 1;', 'v_membros := v_membros + 2;')],
  ])('recusa %s', (_nome, mexer) => {
    expect(() => validarComandoF67B(mexer(ANTES))).toThrow(/RECUSADO/)
  })

  it('o invólucro do canal serve ao bloco da F67B com o validador DELE (e os outros o recusam)', () => {
    expect(involucroDoCanal(ANTES, validarComandoF67B)).toContain(`execute $bloco$${ANTES.trim()}$bloco$;`)
    expect(() => involucroDoCanal(ANTES, validarComandoF67)).toThrow(/RECUSADO/)
    expect(() => validarComandoF67B(EMULADA)).toThrow(/RECUSADO/)
  })

  it('lê F67B_CONTA (marcador de 11 caracteres) e o veredito: antes/depois tudo zero; contraída, as declaradas = o esperado', () => {
    const div = {
      leitura_termo_com_linha: 0, leitura_termo_sem_linha: 42, escrita_termo_com_linha: 0, escrita_termo_sem_linha: 81,
      leitura_backup_forma_antiga: 0, leitura_backup_forma_nova: 0, leitura_backup_fora_de_forma: 0,
      escrita_backup_forma_antiga: 348, escrita_backup_forma_nova: 0, escrita_backup_fora_de_forma: 0, escrita_linha_termo: 0,
    }
    const esp = { leitura_termo_sem_linha: 42, escrita_termo_sem_linha: 81, escrita_backup_forma_antiga: 348 }
    const base = { alvo: 'producao', fase: 'f67b-contraida', sabotar: false, memberships: 14, divergencias: div, declaradas_esperadas: esp }
    const lido = lerPayload(`ERROR:  P0001: F67B_CONTA ${JSON.stringify({ _canal: '..', ...base })}\nCONTEXT:  …`)
    expect(lido._canal).toBeUndefined()
    expect(vereditoF67B(lido).total).toBe(0)
    // uma a mais numa declarada, ou qualquer uma fora delas, reprova
    expect(vereditoF67B({ ...lido, divergencias: { ...div, escrita_termo_sem_linha: 82 } }).total).toBe(1)
    expect(vereditoF67B({ ...lido, divergencias: { ...div, escrita_linha_termo: 2 } }).total).toBe(2)
    // antes da contração, as declaradas NÃO são permitidas
    expect(vereditoF67B({ ...lido, fase: 'f67b-depois' }).total).toBe(42 + 81 + 348)
    expect(lerPayload('ERROR:  P0001: F67B_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento\nCONTEXT')).toEqual({
      recusa: 'F67B_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento',
    })
  })
})

describe('7. o bloco da F72 (f72-antes | f72-depois — o piso de leitura), contra o modelo fechado', () => {
  const ANTES = comandoContaF72({ alvo: 'producao', fase: 'f72-antes' })
  const DEPOIS = comandoContaF72({ alvo: 'producao', fase: 'f72-depois' })
  const SABOTADO = comandoContaF72({ alvo: 'ensaio', fase: 'f72-depois', sabotar: true })

  it('só f72-antes|f72-depois, e a sabotagem só no ensaio', () => {
    expect(FASES_F72).toEqual(['f72-antes', 'f72-depois'])
    expect(() => comandoContaF72({ alvo: 'ensaio', fase: 'emulada' })).toThrow(/não existe/)
    expect(() => comandoContaF72({ alvo: 'producao', fase: 'f72-depois', sabotar: true })).toThrow(/só no ensaio/)
  })

  it('os comandos do modelo passam (as duas fases, os dois alvos, e a sabotagem do ensaio)', () => {
    for (const c of [ANTES, DEPOIS, SABOTADO, comandoContaF72({ alvo: 'ensaio', fase: 'f72-antes' })]) {
      expect(validarComandoF72(c)).toBe(c)
    }
  })

  it('o BANCO confere o alvo, a sabotagem fora do ensaio e o fim em raise exception; o papel troca duas vezes', () => {
    expect(DEPOIS).toContain("raise exception 'F72_ALVO_RECUSADO")
    expect(DEPOIS).toContain("raise exception 'F72_SABOTAGEM_FORA_DO_ENSAIO")
    expect(DEPOIS.trim()).toMatch(/raise exception 'F72_CONTA %', jsonb_build_object\([\s\S]*\);\s*end \$f72\$;$/)
    expect(DEPOIS).toMatch(/begin\s+perform set_config\('transaction_read_only', 'on', true\);/)
    expect(DEPOIS.match(/set_config\('role'/g)).toHaveLength(2)
  })

  it('os dois oráculos no MESMO statement (o recorte sozinho e o piso ∧ o recorte), e a implicação por conta', () => {
    expect(DEPOIS).toContain(
      "count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))), count(*) filter (where (select public.papel_atual()) is not null and empresa_id = any (array (select public.empresas_do_membro())))",
    )
    expect(DEPOIS).toContain('coalesce(array_length(array(select public.empresas_do_membro()), 1), 0) > 0 and not v_papeis[v_a]')
    // a sessão SEM conta entra no universo (as claims sem sub)
    expect(DEPOIS).toContain('order by p.id) || null::uuid;')
  })

  it('o universo vem do catálogo SEM olhar o recorte — uma policy sabotada (aberta, só o piso) fica nele; e o veredito exige as 19', () => {
    expect(DEPOIS).toContain("having not bool_or(p.qual ilike '%e_admin%' or p.qual ilike '%e_dev%')")
    expect(DEPOIS).not.toMatch(/p\.qual ilike '%empresas_do_membro%'/)
    expect(TABELAS_F72).toBe(19)
    const p = { tabelas: 19, corrida: 0, divergencias: { leitura_x_recorte: 0, leitura_x_piso: 0, oraculos: 0, implicacao: 0, sem_piso_le: 0 } }
    expect(vereditoF72(p)).toEqual({ total: 0, zero: true, corrida: 0, universo: true })
    expect(vereditoF72({ ...p, tabelas: 18 })).toEqual({ total: 1, zero: false, corrida: 0, universo: false })
    expect(vereditoF72({ ...p, divergencias: { ...p.divergencias, sem_piso_le: 2 } }).total).toBe(2)
  })

  it('a sabotagem só soma 1 à primeira leitura — o resto do bloco é o mesmo', () => {
    const desfeita = SABOTADO.replace('v_sabotar  constant boolean := true;', 'v_sabotar  constant boolean := false;').replace(
      "v_alvo     constant text    := 'ensaio';",
      "v_alvo     constant text    := 'producao';",
    )
    expect(desfeita).toBe(DEPOIS)
  })

  it('nenhum id, nome ou e-mail sai no payload — só contagens, nomes de tabela, a fase e a versão do servidor', () => {
    const payload = /jsonb_build_object\(\s*'_canal'[\s\S]*\);\s*end \$f72\$;/.exec(DEPOIS)![0]
    expect(payload).not.toMatch(/v_uid\b|v_uids\)|email|nome/)
  })

  it.each([
    ['uma escrita', (s: string) => s.replace('into v_visto;', 'into v_visto; update public.ativos set observacao = null;')],
    ['um execute fora do modelo', (s: string) => s.replace('v_leituras := v_leituras + 1;', "v_leituras := v_leituras + 1; execute 'select 1';")],
    ['uma função fora da lista', (s: string) => s.replace('v_a := v_a + 1;', 'v_a := v_a + 1; perform public.apagar_usuario(null, v_uid);')],
    ['troca de papel', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", "perform set_config('transaction_read_only', 'on', true);\n  perform set_config('role', 'service_role', true);")],
    ['sem o transaction_read_only', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", '')],
    ['um segundo bloco', (s: string) => `${s}\ndo $f72$ begin null; end $f72$;`],
    ['uma linha que o modelo não gera', (s: string) => s.replace('v_visto := v_visto + 1;', 'v_visto := v_visto + 2;')],
  ])('recusa %s', (_nome, mexer) => {
    expect(() => validarComandoF72(mexer(DEPOIS))).toThrow(/RECUSADO/)
  })

  it('o invólucro do canal serve ao bloco da F72 com o validador DELE (e os outros o recusam)', () => {
    expect(involucroDoCanal(DEPOIS, validarComandoF72)).toContain(`execute $bloco$${DEPOIS.trim()}$bloco$;`)
    expect(() => involucroDoCanal(DEPOIS, validarComando)).toThrow(/RECUSADO/)
    expect(() => validarComandoF72(EMULADA)).toThrow(/RECUSADO/)
  })

  it('lê o payload F72_CONTA e a recusa F72_ALVO_RECUSADO', () => {
    const p72 = {
      alvo: 'producao', fase: 'f72-depois', sabotar: false, contas: 9, tabelas: 19, tabelas_com_piso: 0, leituras: 190,
      divergencias: { leitura_x_recorte: 0, leitura_x_piso: 0, oraculos: 0, implicacao: 0, sem_piso_le: 0 }, corrida: 0,
    }
    const lido = lerPayload(`ERROR:  P0001: F72_CONTA ${JSON.stringify({ _canal: '..', ...p72 })}\nCONTEXT:  …`)
    expect(lido._canal).toBeUndefined()
    expect(vereditoF72(lido).zero).toBe(true)
    expect(lerPayload('ERROR:  P0001: F72_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento\nCONTEXT')).toEqual({
      recusa: 'F72_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento',
    })
  })
})

describe('8. o bloco da F72B (f72b-antes | f72b-depois — os pisos de cargo das 24 policies), contra o modelo fechado', () => {
  const ANTES = comandoContaF72B({ alvo: 'producao', fase: 'f72b-antes' })
  const DEPOIS = comandoContaF72B({ alvo: 'producao', fase: 'f72b-depois' })
  const SABOTADO = comandoContaF72B({ alvo: 'ensaio', fase: 'f72b-depois', sabotar: true })
  const arq = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8')
  const colapsa = (s: string) => s.replace(/\s+/g, ' ').trim()

  it('só f72b-antes|f72b-depois, só ensaio|producao, e a sabotagem só no ensaio', () => {
    expect(FASES_F72B).toEqual(['f72b-antes', 'f72b-depois'])
    expect(() => comandoContaF72B({ alvo: 'ensaio', fase: 'f72-antes' })).toThrow(/não existe/)
    expect(() => comandoContaF72B({ alvo: 'ensaio', fase: 'emulada' })).toThrow(/não existe/)
    expect(() => comandoContaF72B({ alvo: 'teste', fase: 'f72b-antes' })).toThrow(/RECUSADO/)
    expect(() => comandoContaF72B({ alvo: 'producao', fase: 'f72b-depois', sabotar: true })).toThrow(/só no ensaio/)
    expect(() => comandoContaF72B({ alvo: 'ensaio', fase: 'f72b-depois', sabotar: 'sim' as unknown as boolean })).toThrow(/booleano/)
  })

  it('os comandos do modelo passam (as duas fases, os dois alvos, e a sabotagem do ensaio nas duas fases)', () => {
    const todos = [
      ANTES,
      DEPOIS,
      SABOTADO,
      comandoContaF72B({ alvo: 'ensaio', fase: 'f72b-antes' }),
      comandoContaF72B({ alvo: 'ensaio', fase: 'f72b-depois' }),
      comandoContaF72B({ alvo: 'ensaio', fase: 'f72b-antes', sabotar: true }),
    ]
    expect(new Set(todos).size).toBe(todos.length)
    for (const c of todos) expect(validarComandoF72B(c)).toBe(c)
  })

  it('o BANCO confere o alvo, a sabotagem fora do ensaio e o fim em raise exception; NENHUMA troca de papel; só o dono lê', () => {
    expect(DEPOIS).toContain("raise exception 'F72B_ALVO_RECUSADO")
    expect(DEPOIS).toContain("raise exception 'F72B_SABOTAGEM_FORA_DO_ENSAIO")
    expect(DEPOIS.trim()).toMatch(/raise exception 'F72B_CONTA %', jsonb_build_object\([\s\S]*\);\s*end \$f72b\$;$/)
    expect(DEPOIS).toMatch(/begin\s+perform set_config\('transaction_read_only', 'on', true\);/)
    expect(DEPOIS.match(/set_config\('transaction_read_only'/g)).toHaveLength(1)
    expect(DEPOIS).not.toMatch(/set_config\('role'/)
    expect(DEPOIS.match(/\bexecute\b/g)).toHaveLength(1)
    expect(DEPOIS).toContain('regexp_replace(v_txt')
  })

  it('a sabotagem D só inverte o valor vivo da 1ª avaliação — o resto do bloco é o mesmo', () => {
    const desfeita = SABOTADO.replace('v_sabotar  constant boolean := true;', 'v_sabotar  constant boolean := false;').replace(
      "v_alvo     constant text    := 'ensaio';",
      "v_alvo     constant text    := 'producao';",
    )
    expect(desfeita).toBe(DEPOIS)
    expect(DEPOIS).toContain('v_rs[1] := not v_rs[1];')
    // as duas fases só diferem no parâmetro (o mesmo bloco serve antes e depois de cada lote)
    expect(ANTES.replace("'f72b-antes'", "'f72b-depois'")).toBe(DEPOIS)
  })

  it('as 24 do instrumento são EXATAMENTE as 24 de docs/f72b-evidencias/A-censo/as-24.md (tabela, policy, comando, conjunto, ordem)', () => {
    const md = arq('docs/f72b-evidencias/A-censo/as-24.md')
    const linhas = md
      .split('\n')
      .map((l) => /^\| (\d+) \| (\d{4}) \| (\w+) \| (.+?) \| (INSERT|UPDATE|DELETE|SELECT) \| (.*?) \| (.*?) \| (\d+) \|$/.exec(l))
      .filter((m): m is RegExpExecArray => m !== null)
    expect(linhas).toHaveLength(24)
    const doCenso = linhas.map((m) => ({
      tabela: m[3],
      policy: m[4],
      cmd: m[5],
      conjunto: m[6].includes('E+') || m[7].includes('E+') ? 'escrita' : 'admin',
      lados: [m[6], m[7]].filter((c) => c.trim() !== '—').length,
    }))
    expect(POLITICAS_F72B.map(({ tabela, policy, cmd, conjunto }) => ({ tabela, policy, cmd, conjunto }))).toEqual(
      doCenso.map((x) => ({ tabela: x.tabela, policy: x.policy, cmd: x.cmd, conjunto: x.conjunto })),
    )
    // 24 policies, 31 expressões (qual e with_check presentes), 20 de cargo admin e 4 de escrita
    expect(UNIVERSO_F72B).toEqual({ politicas: 24, expressoes: 31 })
    expect(doCenso.reduce((s, x) => s + x.lados, 0)).toBe(31)
    expect(expressoesF72B()).toHaveLength(31)
    expect(POLITICAS_F72B.filter((p) => p.conjunto === 'admin')).toHaveLength(20)
    expect(POLITICAS_F72B.filter((p) => p.conjunto === 'escrita')).toHaveLength(4)
    // o bloco as carrega TODAS, por nome, no texto
    for (const p of POLITICAS_F72B) {
      expect(DEPOIS).toContain(`'${p.tabela}', '${p.policy}'`)
    }
    // as formas do catálogo da ordem (A+ e E+, hoje; A e E, depois) são as do instrumento
    const forma = (rot: string) => new RegExp(`\\*\\*${rot}\\*\\*[^\`]*\`([^\`]+)\``).exec(md)![1]
    expect(FORMAS_F72B.admin.com_n).toBe(forma('A\\+'))
    expect(FORMAS_F72B.admin.sem_n).toBe(forma('A'))
    expect(FORMAS_F72B.escrita.com_n).toBe(forma('E\\+'))
    expect(FORMAS_F72B.escrita.sem_n).toBe(forma('E'))
  })

  it('os textos COM piso do instrumento são os de supabase/rollback/F72B-desfaz.sql (as 24 alter policy), policy a policy', () => {
    const sql = arq('supabase/rollback/F72B-desfaz.sql')
    const alteres = [...sql.matchAll(/alter policy "([^"]+)" on public\.(\w+)\s+([\s\S]*?);/g)]
    expect(alteres).toHaveLength(24)
    const doRollback = new Map<string, string>()
    for (const [, policy, tabela, corpo] of alteres) {
      const [usando, comCheck] = corpo.split(/\bwith check\b/)
      const tira = (s: string, kw: string) => colapsa(s).replace(new RegExp(`^${kw}\\s*\\(`), '').replace(/\)$/, '')
      if (usando.trim() !== '') doRollback.set(`${tabela}/${policy}/q`, tira(usando, 'using'))
      if (comCheck !== undefined) doRollback.set(`${tabela}/${policy}/w`, tira(comCheck, ''))
    }
    expect(doRollback.size).toBe(31)
    const doInstrumento = new Map(
      expressoesF72B().map((e) => [`${e.tabela}/${e.policy}/${e.lado}`, colapsa(FORMAS_F72B[e.forma as keyof typeof FORMAS_F72B].com)]),
    )
    expect(doInstrumento).toEqual(doRollback)
    // e o piso citado em cada uma é o do conjunto dela
    for (const e of expressoesF72B()) {
      const com = FORMAS_F72B[e.forma as keyof typeof FORMAS_F72B].com
      expect(com.startsWith(e.conjunto === 'escrita' ? '(select public.pode_escrever())' : '(select public.e_admin())')).toBe(true)
    }
  })

  it('os textos SEM piso (forma do catálogo) são os que a mesa mediu na cadeia até a 0257 (C-mesa/formas-0257.txt)', () => {
    const linhas = arq('docs/f72b-evidencias/C-mesa/formas-0257.txt').split('\n')
    const medido = new Map<string, string>()
    let chave = ''
    let lado = ''
    for (const l of linhas) {
      const h = /^(\w+) \/ (.+) \| (INSERT|UPDATE|DELETE|SELECT)$/.exec(l)
      if (h) {
        chave = `${h[1]}/${h[2]}`
        lado = ''
        continue
      }
      const q = /^ {2}([QC]): (.*)$/.exec(l)
      if (q) {
        lado = q[1] === 'Q' ? 'q' : 'w'
        if (q[2] !== '-') medido.set(`${chave}/${lado}`, q[2])
        continue
      }
      if (chave && lado && /^\s+\S/.test(l)) medido.set(`${chave}/${lado}`, `${medido.get(`${chave}/${lado}`)} ${l}`)
    }
    const nasPoliticas = new Map(
      expressoesF72B().map((e) => [`${e.tabela}/${e.policy}/${e.lado}`, FORMAS_F72B[e.forma as keyof typeof FORMAS_F72B].sem_n]),
    )
    // a lista medida tem 12 tabelas; o instrumento só quer as 24 (a `pendencias_item operador resolve` e outras ficam de fora)
    for (const [k, v] of nasPoliticas) expect(colapsa(medido.get(k) ?? '(ausente)'), k).toBe(v)
    expect(nasPoliticas.size).toBe(31)
  })

  it('o veredito recusa universo ≠ 24/31 e divergência > 0', () => {
    const p = {
      politicas: 24, expressoes: 31, corrida: 0,
      divergencias: { viva_x_sem_piso: 0, viva_x_com_piso: 0, com_x_sem_piso: 0, fora_das_formas: 0 },
    }
    expect(vereditoF72B(p)).toEqual({ total: 0, zero: true, corrida: 0, universo: true })
    expect(vereditoF72B({ ...p, politicas: 23 })).toEqual({ total: 1, zero: false, corrida: 0, universo: false })
    expect(vereditoF72B({ ...p, expressoes: 30 }).zero).toBe(false)
    expect(vereditoF72B({ ...p, expressoes: 32 }).zero).toBe(false)
    expect(vereditoF72B({ ...p, divergencias: { ...p.divergencias, viva_x_com_piso: 3 } })).toMatchObject({ total: 3, zero: false })
    expect(vereditoF72B({ ...p, divergencias: { ...p.divergencias, fora_das_formas: 1 } }).zero).toBe(false)
  })

  it('nenhum id, nome ou e-mail sai no payload — só contagens, nomes de tabela, a fase e a versão do servidor', () => {
    const payload = /jsonb_build_object\(\s*'_canal'[\s\S]*\);\s*end \$f72b\$;/.exec(DEPOIS)![0]
    expect(payload).not.toMatch(/v_uid\b|v_uids\)|email|nome/)
  })

  it.each([
    ['uma palavra de escrita', (s: string) => s.replace('v_aval := v_aval + 1;', 'v_aval := v_aval + 1; update public.ativos set observacao = null;')],
    ['um execute fora do modelo', (s: string) => s.replace('v_aval := v_aval + 1;', "v_aval := v_aval + 1; execute 'select 1';")],
    ['o execute com outro texto', (s: string) => s.replace("') from (select $1::uuid", "') from (select 1 from public.ativos, (select $1::uuid")],
    ['uma função fora da lista', (s: string) => s.replace('v_aval := v_aval + 1;', 'v_aval := v_aval + 1; perform public.apagar_usuario(null, v_uid);')],
    ['troca de papel', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", "perform set_config('transaction_read_only', 'on', true);\n  perform set_config('role', 'authenticated', true);")],
    ['sem o transaction_read_only', (s: string) => s.replace("perform set_config('transaction_read_only', 'on', true);", '')],
    ['transaction_read_only off', (s: string) => s.replace("set_config('transaction_read_only', 'on', true)", "set_config('transaction_read_only', 'off', true)")],
    ['o raise exception do fim removido', (s: string) => s.replace("raise exception 'F72B_CONTA %', jsonb_build_object(", 'perform jsonb_build_object(')],
    ['um segundo bloco', (s: string) => `${s}\ndo $f72b$ begin null; end $f72b$;`],
    ['um delimitador de outro bloco', (s: string) => s.replace('v_aval := v_aval + 1;', 'v_aval := v_aval + 1; -- $f72b$')],
    ['um byte trocado', (s: string) => s.replace('v_aval := v_aval + 1;', 'v_aval := v_aval + 2;')],
    ['uma policy trocada no oráculo', (s: string) => s.replace("'admin insere apelido'", "'admin insere apelidx'")],
    ['o bloco de outra fase', (s: string) => s.replace('do $f72b$', 'do $f72$').replace('end $f72b$;', 'end $f72$;')],
  ])('recusa %s', (_nome, mexer) => {
    expect(() => validarComandoF72B(mexer(DEPOIS))).toThrow(/RECUSADO/)
  })

  it('o invólucro do canal serve ao bloco da F72B com o validador DELE (e os outros o recusam)', () => {
    expect(involucroDoCanal(DEPOIS, validarComandoF72B)).toContain(`execute $bloco$${DEPOIS.trim()}$bloco$;`)
    expect(() => involucroDoCanal(DEPOIS, validarComando)).toThrow(/RECUSADO/)
    expect(() => involucroDoCanal(DEPOIS, validarComandoF72)).toThrow(/RECUSADO/)
    expect(() => validarComandoF72B(comandoContaF72({ alvo: 'producao', fase: 'f72-depois' }))).toThrow(/RECUSADO/)
    expect(() => validarComandoF72(DEPOIS)).toThrow(/RECUSADO/)
  })

  it('lê o payload F72B_CONTA (e o F72_CONTA continua lendo) e a recusa F72B_ALVO_RECUSADO', () => {
    const p = {
      alvo: 'producao', fase: 'f72b-antes', sabotar: false, contas: 9, politicas: 24, expressoes: 31, avaliacoes: 1000,
      divergencias: { viva_x_sem_piso: 0, viva_x_com_piso: 0, com_x_sem_piso: 0, fora_das_formas: 0 },
    }
    const lido = lerPayload(`ERROR:  P0001: F72B_CONTA ${JSON.stringify({ _canal: '..', ...p })}\nCONTEXT:  …`)
    expect(lido._canal).toBeUndefined()
    expect(lido.politicas).toBe(24)
    expect(vereditoF72B(lido).zero).toBe(true)
    expect(lerPayload(`ERROR:  P0001: F72_CONTA ${JSON.stringify({ x: 1 })}\nCONTEXT`)).toEqual({ x: 1 })
    expect(lerPayload('ERROR:  P0001: F72B_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento\nCONTEXT')).toEqual({
      recusa: 'F72B_ALVO_RECUSADO alvo=producao rotulo=desenvolvimento',
    })
    expect(lerPayload('ERROR:  P0001: F72B_SABOTAGEM_FORA_DO_ENSAIO alvo=producao\nCONTEXT')).toEqual({
      recusa: 'F72B_SABOTAGEM_FORA_DO_ENSAIO alvo=producao',
    })
  })
})
