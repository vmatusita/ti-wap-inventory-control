#!/usr/bin/env node
// ---------------------------------------------------------------------------
// conta-a-conta.mjs — a prova de que NADA MUDA PARA A WAP, conta a conta (F66, decisão 2 do Johnny)
// ---------------------------------------------------------------------------
// A F66 escreve o recorte de empresa nas policies EM CONJUNÇÃO com o piso de hoje, e troca a regra de escrita por
// unidade (`pode_escrever_filial(filial_id)`) pela forma de PARES sobre `unidades_de_escrita()`. Com uma empresa só, a
// leitura é inerte por construção e a escrita é equivalente — e esta prova mostra isso no banco de verdade, para CADA
// membership ativa, sem que um id, um nome ou um cargo por pessoa atravesse o canal. Sai só contagem.
//
//   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio|producao --ref <ref> --fase emulada|real --dir <fora>
//   node scripts/perf/conta-a-conta.mjs gerar    --alvo ensaio --ref <ref> --fase emulada --sabotar --dir <fora>
//   node scripts/perf/conta-a-conta.mjs analisar --alvo … --ref … --fase … [--sabotar] --dir <mesma> --saida <json>
//   node scripts/perf/conta-a-conta.mjs embrulhar --arquivo <bloco.sql fora do repo> --instrumento medir-rls|conta|equivalencia
//        (grava <bloco>.canal.sql: o invólucro do canal MCP — ver `involucroDoCanal`; cada bloco passa pelo validador DO
//        instrumento que o gerou: o `validarComando` do medir-rls, o daqui, ou o `validarBloco` do equivalencia-rel)
//
// O BLOCO (um `do $f66$ … $f66$;` que termina SEMPRE em `raise exception` — nunca se confirma):
//   0. `transaction_read_only = on`; o banco confirma o alvo (`rotulo_de_ambiente()`: 'desenvolvimento' no ensaio,
//      NULL em produção); a sabotagem só roda no ensaio.
//   1. as TABELAS — lidas do catálogo, nunca de lista: toda tabela de `public` com `empresa_id` e policy de SELECT, com
//      a CLASSE da leitura (a policy de SELECT por `e_admin()` → `empresas_de_admin()`; a do piso `papel_atual()` →
//      `empresas_do_membro()` — a tabela-verdade do PLAN-F66, decisão 2); o total de cada uma, como o dono;
//   2. a ESCRITA — para cada membership ativa (a identidade escolhida DENTRO do banco; as claims dela na sessão; as
//      funções `security definer` leem `auth.uid()` das claims) e cada filial:
//        `pode_escrever_filial(f)` = `(empresa legada, f) ∈ unidades_de_escrita()`;
//      e, por membership, `pode_escrever()` = legada ∈ `empresas_de_escrita()` e `e_admin()` = legada ∈
//      `empresas_de_admin()`;
//   3. a LEITURA — como `authenticated`, com as claims de cada membership, em cada tabela:
//        fase `emulada` (ANTES do apply): a policy de HOJE × a policy de hoje ∧ o termo emulado, NO MESMO STATEMENT
//                                          (`count(*)` × `count(*) filter (where empresa_id = any (array (…)))`);
//        fase `real`    (DEPOIS de cada lote): a policy REAL × o universo que o piso de hoje daria à conta (o total
//                                          como o dono, se o piso passa; zero, se não passa);
//      e, nas duas fases, o visto × o piso (a policy de SELECT de hoje é o piso puro: tudo ou nada);
//   4. de volta ao dono, o total de cada tabela de novo: se mudou no meio do bloco (o app escrevendo), a comparação
//      daquela tabela é CORRIDA — contada à parte, e o bloco se roda de novo; não é divergência nem aprovação.
//
// A SABOTAGEM (só no ensaio, `--sabotar`): o bloco inverte de propósito UMA comparação de escrita (o par) e UMA de
// leitura (o termo), e TEM de devolver divergência > 0 — a prova de que ele sabe achar diferença (sabotagem G).
//
// FALHA FECHADA — o que este arquivo recusa ANTES de gravar qualquer comando: alvo/ref trocados (os refs vêm de
// `scripts/env-guard.ts`); sabotagem fora do ensaio; e todo comando que não seja, BYTE A BYTE, um que este script gera
// (`validarComando`), depois das conferências de vocabulário (palavra de escrita/DDL, GUC fora da lista, função fora da
// lista, `execute` fora do modelo) — o molde do `medir-rls.mjs` (F59).
//
// O QUE ESTA PROVA NÃO PROVA: que uma SEGUNDA empresa fica isolada (isso é `isolamento_tenant.sql`, no CI, com
// empresas fictícias); nem que a escrita pelas funções `security definer` recorta (elas atravessam a RLS — F67).
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { execSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { lexar } from '../db/predicado-policies.mjs'
import { validarAlvo, validarComando as validarMedicao } from './medir-rls.mjs'
import { validarBloco as validarEquivalencia } from './equivalencia-rel.mjs'

const RAIZ = process.cwd()

export const FASES = ['emulada', 'real']

export class Recusa extends Error {}

function recusar(msg) {
  throw new Recusa(`conta-a-conta: RECUSADO — ${msg}`)
}

// ---------------------------------------------------------------------------
// O comando — modelo FECHADO
// ---------------------------------------------------------------------------

/** O bloco da prova conta a conta. `sabotar` só no ensaio. */
export function comandoConta({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES.includes(fase)) recusar(`--fase "${fase}" não existe — só emulada|real.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  return `do $f66$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_rotulo   text;
  v_emp      uuid;
  v_uid      uuid;
  v_uids     uuid[] := '{}';
  v_fid      smallint;
  v_k        int;
  v_tabs     text[];
  v_fns      text[];
  v_pisos    text[];
  v_tot      bigint[];
  v_total    bigint;
  v_visto    bigint;
  v_termo    bigint;
  v_piso     boolean;
  v_esperado boolean;
  v_obtido   boolean;
  v_membros  int := 0;
  v_pares    int := 0;
  v_leituras int := 0;
  v_corrida  int := 0;
  v_div_fil  int := 0;
  v_div_esc  int := 0;
  v_div_adm  int := 0;
  v_div_lei  int := 0;
  v_div_piso int := 0;
  v_por_tab  jsonb := '{}';
  v_corridas jsonb := '[]';
-- 0. nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F66_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F66_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;
  v_emp := public.empresa_legada();

  -- 1. as TABELAS, do catálogo, com a classe da leitura; o total de cada uma, como o dono
  select array_agg(t.tabela order by t.tabela), array_agg(t.fn order by t.tabela), array_agg(t.piso order by t.tabela)
    into v_tabs, v_fns, v_pisos
    from (select p.tablename::text as tabela,
                 case when bool_or(p.qual ilike '%e_admin%') then 'empresas_de_admin' else 'empresas_do_membro' end as fn,
                 case when bool_or(p.qual ilike '%e_admin%') then 'e_admin' else 'papel_atual' end as piso
            from pg_policies p
           where p.schemaname = 'public' and p.cmd = 'SELECT'
             and exists (select 1 from pg_attribute a
                          where a.attrelid = ('public.' || quote_ident(p.tablename))::regclass
                            and a.attname = 'empresa_id' and not a.attisdropped)
           group by p.tablename) as t;
  v_tot := '{}';
  for v_k in 1 .. coalesce(array_length(v_tabs, 1), 0) loop
    execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;
    v_tot := v_tot || v_total;
  end loop;

  -- 2. a ESCRITA, membership a membership (as claims na sessão; as funções leem auth.uid() delas)
  for v_uid in select distinct m.profile_id from public.membros m where m.ativo order by m.profile_id loop
    v_membros := v_membros + 1;
    v_uids := v_uids || v_uid;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    for v_fid in select f.id from public.filiais f order by f.id loop
      v_pares := v_pares + 1;
      v_esperado := coalesce(public.pode_escrever_filial(v_fid), false);
      v_obtido := exists (select 1 from public.unidades_de_escrita() u where u.empresa_id = v_emp and u.filial_id = v_fid);
      if v_sabotar and v_pares = 1 then
        v_obtido := not v_obtido;
      end if;
      if v_esperado is distinct from v_obtido then
        v_div_fil := v_div_fil + 1;
      end if;
    end loop;
    if coalesce(public.pode_escrever(), false) is distinct from (v_emp in (select public.empresas_de_escrita())) then
      v_div_esc := v_div_esc + 1;
    end if;
    if coalesce(public.e_admin(), false) is distinct from (v_emp in (select public.empresas_de_admin())) then
      v_div_adm := v_div_adm + 1;
    end if;
  end loop;

  -- 3. a LEITURA, como authenticated, membership a membership — a lista veio do passo 2, lida como o DONO (sob
  --    authenticated a própria policy de membros filtraria as memberships que o bloco percorre)
  perform set_config('role', 'authenticated', true);
  foreach v_uid in array v_uids loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    for v_k in 1 .. coalesce(array_length(v_tabs, 1), 0) loop
      v_leituras := v_leituras + 1;
      v_piso := case v_pisos[v_k] when 'e_admin' then coalesce(public.e_admin(), false)
                                  else public.papel_atual() is not null end;
      if v_fase = 'emulada' then
        -- a policy de HOJE × a policy de hoje ∧ o termo emulado, no mesmo statement
        if v_fns[v_k] = 'empresas_de_admin' then
          execute format('select count(*), count(*) filter (where empresa_id = any (array (select public.empresas_de_admin()))) from public.%I', v_tabs[v_k]) into v_visto, v_termo;
        else
          execute format('select count(*), count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))) from public.%I', v_tabs[v_k]) into v_visto, v_termo;
        end if;
      else
        -- a policy REAL × o universo que o piso de hoje daria à conta
        execute format('select count(*) from public.%I', v_tabs[v_k]) into v_visto;
        v_termo := case when v_piso then v_tot[v_k] else 0 end;
      end if;
      if v_sabotar and v_leituras = 1 then
        v_termo := v_termo + 1;
      end if;
      if v_visto is distinct from v_termo then
        v_div_lei := v_div_lei + 1;
        v_por_tab := jsonb_set(v_por_tab, array[v_tabs[v_k]], to_jsonb(coalesce((v_por_tab ->> v_tabs[v_k])::int, 0) + 1));
      end if;
      -- a policy de SELECT de hoje é o piso puro (tudo ou nada): na fase emulada, o visto tem de ser o total ou zero
      if v_fase = 'emulada' and v_visto is distinct from (case when v_piso then v_tot[v_k] else 0 end) then
        v_div_piso := v_div_piso + 1;
      end if;
    end loop;
  end loop;

  -- 4. de volta ao dono: o total de novo — se mudou no meio do bloco, a tabela é CORRIDA, não divergência
  perform set_config('role', 'none', true);
  for v_k in 1 .. coalesce(array_length(v_tabs, 1), 0) loop
    execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;
    if v_total is distinct from v_tot[v_k] then
      v_corrida := v_corrida + 1;
      v_corridas := v_corridas || to_jsonb(v_tabs[v_k]);
    end if;
  end loop;

  raise exception 'F66_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'memberships', v_membros, 'tabelas', coalesce(array_length(v_tabs, 1), 0), 'pares', v_pares, 'leituras', v_leituras,
    'tabelas_lidas', to_jsonb(v_tabs),
    'classes', jsonb_build_object('empresas_de_admin', (select count(*) from unnest(v_fns) x where x = 'empresas_de_admin'),
                                  'empresas_do_membro', (select count(*) from unnest(v_fns) x where x = 'empresas_do_membro')),
    'divergencias', jsonb_build_object('escrita_filial', v_div_fil, 'escrita_empresa', v_div_esc,
                                       'administracao', v_div_adm, 'leitura', v_div_lei, 'leitura_x_piso', v_div_piso),
    'divergencias_de_leitura_por_tabela', v_por_tab,
    'corrida', v_corrida, 'tabelas_em_corrida', v_corridas);
end $f66$;`
}

// ---------------------------------------------------------------------------
// F67 (13/11/2026) — O CARGO POR EMPRESA, conta a conta (PLAN-F67, decisão 15)
// ---------------------------------------------------------------------------
// A F67 tira o cargo da PONTE (`papel_atual()` = a membership na legada) e o põe nas formas POR EMPRESA
// (`papel_na_empresa(p)` e as derivadas, `pode_escrever_unidade`), torna o piso "o cargo mais forte" e dá a empresa às
// guardas das RPCs de conta e da Zona. Com uma empresa e uma membership por pessoa, nada muda para a WAP — e este bloco
// prova isso no banco de verdade, para CADA membership ativa, contra um ORÁCULO da regra de antes escrito AQUI (o corpo
// da `0158`: a membership ATIVA na legada, a conta viva, o vínculo da membership na legada):
//   fase `f67-antes`  (ANTES do apply): as funções de HOJE × o oráculo — prova que o oráculo é a regra viva (0);
//   fase `f67-depois` (DEPOIS de cada lote): as formas por empresa com a WAP, o piso novo, `pode_escrever_filial(f)` e
//                     `pode_escrever_unidade(WAP, f)`, `exigir_gestao_de`/`exigir_dev_para_destruir` (aceita/recusa,
//                     a exceção capturada DENTRO do bloco) e `existe_outro_admin_ativo` × o MESMO oráculo.
// Transitivamente, novo = oráculo = antigo, sem que um cargo por pessoa saia do banco: só contagem.
// A SABOTAGEM I (só no ensaio, só no depois): o cargo POR EMPRESA perguntado com uma empresa que NÃO EXISTE — a classe
// `cargo` tem de divergir (> 0): a prova de que o bloco sabe achar diferença.
// O bloco não troca de papel (as funções comparadas são `security definer` e leem `auth.uid()` das claims) e não tem
// `execute`: o modelo é mais fechado que o da F66.

export const FASES_F67 = ['f67-antes', 'f67-depois']

/** O bloco da prova conta a conta da F67. `sabotar` só no ensaio e só no depois. */
export function comandoContaF67({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES_F67.includes(fase)) recusar(`--fase "${fase}" não existe — só f67-antes|f67-depois.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  if (sabotar && fase !== 'f67-depois') recusar('a sabotagem I pergunta a forma POR EMPRESA — só existe no depois.')
  return `do $f67$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_falsa    constant uuid    := '00000000-0000-4000-8000-0000000f67f0';
  v_rotulo   text;
  v_emp      uuid;
  v_emp_pap  uuid;
  v_uid      uuid;
  v_alvo_g   uuid;
  v_fid      smallint;
  v_oraculo  public.papel_usuario;
  v_pap_alvo public.papel_usuario;
  v_esp      boolean;
  v_obt      boolean;
  v_membros  int := 0;
  v_pares    int := 0;
  v_gestoes  int := 0;
  v_div_cargo    int := 0;
  v_div_deriv    int := 0;
  v_div_piso     int := 0;
  v_div_filial   int := 0;
  v_div_unidade  int := 0;
  v_div_gestao   int := 0;
  v_div_zona     int := 0;
  v_div_ultimo   int := 0;
-- nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F67_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F67_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;
  v_emp := public.empresa_legada();
  v_emp_pap := case when v_sabotar then v_falsa else v_emp end;

  for v_uid in select distinct m.profile_id from public.membros m where m.ativo order by m.profile_id loop
    v_membros := v_membros + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);

    -- o ORÁCULO: a regra de antes (a ponte da 0158) — a membership ATIVA na legada, com a conta viva
    v_oraculo := (select m.papel from public.membros m join public.profiles p on p.id = m.profile_id
                   where m.profile_id = v_uid and m.empresa_id = v_emp and m.ativo and p.excluido_em is null);

    -- o cargo e as derivadas
    if v_fase = 'f67-antes' then
      if public.papel_atual() is distinct from v_oraculo then
        v_div_cargo := v_div_cargo + 1;
      end if;
      if coalesce(public.e_admin(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin'), false)
         or coalesce(public.e_dev(), false) is distinct from coalesce(v_oraculo = 'dev', false)
         or coalesce(public.pode_escrever(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin', 'operador'), false) then
        v_div_deriv := v_div_deriv + 1;
      end if;
    else
      if public.papel_na_empresa(v_emp_pap) is distinct from v_oraculo then
        v_div_cargo := v_div_cargo + 1;
      end if;
      if coalesce(public.e_admin_na(v_emp), false) is distinct from coalesce(v_oraculo in ('dev', 'admin'), false)
         or coalesce(public.e_dev_na(v_emp), false) is distinct from coalesce(v_oraculo = 'dev', false)
         or coalesce(public.pode_escrever_na(v_emp), false) is distinct from coalesce(v_oraculo in ('dev', 'admin', 'operador'), false) then
        v_div_deriv := v_div_deriv + 1;
      end if;
      -- o piso novo (o cargo mais forte): com uma membership por pessoa, o mesmo de antes
      if public.papel_atual() is distinct from v_oraculo
         or coalesce(public.e_admin(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin'), false)
         or coalesce(public.pode_escrever(), false) is distinct from coalesce(v_oraculo in ('dev', 'admin', 'operador'), false) then
        v_div_piso := v_div_piso + 1;
      end if;
    end if;

    -- a escrita por filial (as filiais da legada): o oráculo é o corpo de antes de pode_escrever_filial
    for v_fid in select f.id from public.filiais f where f.empresa_id = v_emp order by f.id loop
      v_pares := v_pares + 1;
      v_esp := coalesce(v_oraculo in ('dev', 'admin'), false)
               or (v_oraculo = 'operador'
                   and exists (select 1 from public.operador_filiais vf
                                 join public.membros m on m.id = vf.membro_id and m.empresa_id = vf.empresa_id
                                where m.profile_id = v_uid and m.empresa_id = v_emp and vf.filial_id = v_fid));
      if coalesce(public.pode_escrever_filial(v_fid), false) is distinct from v_esp then
        v_div_filial := v_div_filial + 1;
      end if;
      -- ⚠ dois if, não um \`and\`: o plpgsql planeja a expressão INTEIRA, e no antes a função ainda não existe
      if v_fase = 'f67-depois' then
        if coalesce(public.pode_escrever_unidade(v_emp, v_fid), false) is distinct from v_esp then
          v_div_unidade := v_div_unidade + 1;
        end if;
      end if;
    end loop;

    -- a trava do último administrador. F69B: a assinatura perdeu o DEFAULT do escopo (0227) — a empresa vai explícita (a legada, v_emp)
    -- — e o oráculo conta SÓ o cargo admin da empresa, como a 0227 (a plataforma não é membro; 'dev' deixou de contar)
    v_esp := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                      where m.empresa_id = v_emp and m.papel = 'admin' and m.ativo
                        and p.excluido_em is null and m.profile_id <> v_uid);
    if public.existe_outro_admin_ativo(v_uid, v_emp) is distinct from v_esp then
      v_div_ultimo := v_div_ultimo + 1;
    end if;

    -- a gestão de contas: aceita/recusa sobre um alvo DEV e um alvo comum (os primeiros da legada, que não a própria conta)
    for v_alvo_g in
      select a.id from (
        (select m.profile_id as id from public.membros m
          where m.empresa_id = v_emp and m.papel = 'dev' and m.profile_id <> v_uid order by m.profile_id limit 1)
        union all
        (select m.profile_id as id from public.membros m
          where m.empresa_id = v_emp and m.papel <> 'dev' and m.profile_id <> v_uid order by m.profile_id limit 1)
      ) as a
    loop
      v_gestoes := v_gestoes + 1;
      v_pap_alvo := (select m.papel from public.membros m where m.profile_id = v_alvo_g and m.empresa_id = v_emp);
      v_esp := case when v_pap_alvo = 'dev' then coalesce(v_oraculo = 'dev', false)
                    else coalesce(v_oraculo in ('dev', 'admin'), false) end;
      begin
        if v_fase = 'f67-antes' then
          perform public.exigir_gestao_de(v_alvo_g, null::public.papel_usuario);
        else
          perform public.exigir_gestao_de(v_emp, v_alvo_g, null::public.papel_usuario);
        end if;
        v_obt := true;
      exception when others then
        v_obt := false;
      end;
      if v_obt is distinct from v_esp then
        v_div_gestao := v_div_gestao + 1;
      end if;
    end loop;

    -- a Zona destrutiva: a guarda aceita só o dev (com uma justificativa válida)
    v_esp := coalesce(v_oraculo = 'dev', false);
    begin
      if v_fase = 'f67-antes' then
        perform public.exigir_dev_para_destruir('conferencia da prova conta a conta');
      else
        perform public.exigir_dev_para_destruir(v_emp, 'conferencia da prova conta a conta');
      end if;
      v_obt := true;
    exception when others then
      v_obt := false;
    end;
    if v_obt is distinct from v_esp then
      v_div_zona := v_div_zona + 1;
    end if;
  end loop;

  raise exception 'F67_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'memberships', v_membros, 'pares', v_pares, 'gestoes', v_gestoes,
    'divergencias', jsonb_build_object('cargo', v_div_cargo, 'derivadas', v_div_deriv, 'piso', v_div_piso,
                                       'escrita_filial', v_div_filial, 'escrita_unidade', v_div_unidade,
                                       'gestao', v_div_gestao, 'zona', v_div_zona, 'ultimo_admin', v_div_ultimo));
end $f67$;`
}

/** As ÚNICAS funções que o bloco da F67 chama, pelo nome (o último, sem schema). */
const FUNCOES_PERMITIDAS_F67 = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'empresa_legada', 'json_build_object', 'jsonb_build_object',
  'coalesce', 'repeat',
  // o cargo de antes (a ponte) e o piso
  'papel_atual', 'e_admin', 'e_dev', 'pode_escrever',
  // o cargo POR EMPRESA e a unidade
  'papel_na_empresa', 'e_admin_na', 'e_dev_na', 'pode_escrever_na', 'pode_escrever_filial', 'pode_escrever_unidade',
  // as guardas (aceita/recusa) e a trava do último administrador
  'existe_outro_admin_ativo', 'exigir_gestao_de', 'exigir_dev_para_destruir',
])

/** Recusa o comando que não seja o bloco da prova da F67, só leitura. Devolve o comando se passar. */
export function validarComandoF67(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f67$') || !t.endsWith('end $f67$;')) recusar('comando fora do modelo (do $f67$ … end $f67$;).')
  if (t.split('$f67$').length !== 3) recusar('delimitador $f67$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f67$'.length, t.length - '$f67$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F67_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  for (const p of [...PROIBIDAS, 'execute']) {
    if (palavras.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS_F67.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!['transaction_read_only', 'request.jwt.claims'].includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if (palavras.filter((p) => p === 'set_config').length !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  // O FECHO: byte a byte o que este script gera para os parâmetros que o próprio comando declara.
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z0-9-]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    if (t !== comandoContaF67({ alvo, fase, sabotar }).trim()) recusar('o comando não é, byte a byte, um comando que este script gera.')
  } catch (err) {
    if (err instanceof Recusa) throw err
    recusar('o comando não é, byte a byte, um comando que este script gera.')
  }
  return sql
}

// ---------------------------------------------------------------------------
// F67B (16/11/2026) — o conta a conta dos OBJETOS: Storage por empresa (decisão 15 do PLAN-F67B)
// ---------------------------------------------------------------------------
// A F67B troca o DONO de cada objeto dos dois buckets: o `.docx` de `termos` passa a ser decidido pela LINHA de
// `termos_gerados` que o referencia, e o backup de `backups-import` pela EMPRESA DO CAMINHO (com a cláusula legada
// FECHADA, só de leitura, para os 29 antigos). Para a WAP, nada pode mudar — exceto o DECLARADO, e só depois da
// CONTRAÇÃO: os `.docx` sem linha (nem lidos nem escritos pela sessão) e a escrita nos backups de forma antiga.
//
// O ORÁCULO é a regra de ANTES da F67B (o estado da 0193), ESCRITA no bloco a partir das tabelas-base — nunca pelas
// funções que a fase recria:
//   · termos, leitura: membership ATIVA na legada (com a conta viva) → todo objeto do bucket;
//   · termos, escrita: escreve na legada (dev/admin/operador) E, para cada linha que referencia o objeto, o termo de
//     antes (o degenerado: dev/admin; senão, todo ativo existe e está numa filial em que ela escreve); objeto SEM linha
//     → verdadeiro (o `coalesce(…, true)` de antes);
//   · backups, leitura e escrita: dev/admin na legada → todo objeto do bucket;
//   · as linhas de `termos_gerados` (UPDATE/DELETE): escreve E a linha é da legada E o termo de antes.
// O LADO VIVO é a RLS DE VERDADE: a leitura como `authenticated` com as claims da membership; a escrita pelo predicado
// VIVO de cada policy de escrita, lido de `pg_policy` (`pg_get_expr`) e avaliado objeto a objeto com as mesmas claims
// (as permissivas do mesmo comando em OR — como o Postgres as combina). Nenhuma cópia de policy mora aqui.
// AS CLASSES DE OBJETO (termos com/sem linha; backups na forma antiga, nova ou fora de toda forma) são calculadas como o
// dono, DENTRO do bloco, por regex escrita aqui (independente das funções da fase) — nenhum nome sai do banco.
// O PAYLOAD: só contagens — memberships, objetos por classe, avaliações, divergências por classe e o ESPERADO das três
// classes declaradas (calculado pelo oráculo: os objetos sem linha × quem os lia/escrevia; os backups antigos × quem os
// escrevia). Fases: `f67b-antes` (antes do 1º apply) e `f67b-depois` (depois de cada lote de expansão) — TODA classe tem
// de dar zero; `f67b-contraida` (depois da contração) — as três declaradas têm de dar EXATAMENTE o esperado, e o resto
// zero. A SABOTAGEM I (só no ensaio): o oráculo da leitura inverte para a 1ª membership — a leitura TEM de divergir.
// ⚠ O validador lexa também o conteúdo dos LITERAIS (um literal pode virar `execute`) e recusa as palavras de escrita/DDL
// dentro deles — menos `import` e `reset`, que aqui são DADO: o nome do bucket `backups-import` e a família `reset/` das
// regexes (`PERMITIDAS_EM_LITERAL_F67B`). No CÓDIGO elas continuam proibidas (IMPORT FOREIGN SCHEMA, RESET); e os dois
// únicos `execute` são textos fixos (`EXECUTES_PERMITIDOS_F67B`), então nenhum literal com essas palavras é executado.

export const FASES_F67B = ['f67b-antes', 'f67b-depois', 'f67b-contraida']

/** As três classes que a CONTRAÇÃO muda de propósito (decisões 2 e 4–5 do PLAN-F67B) — e só ela. */
export const DECLARADAS_F67B = ['leitura_termo_sem_linha', 'escrita_termo_sem_linha', 'escrita_backup_forma_antiga']

// O oráculo da escrita de um `.docx` (a regra de antes): $1 escreve na legada · $2 é dev/admin · $3 as filiais dela.
const ORACULO_TERMO =
  '$1 and coalesce((select bool_and(case when coalesce(array_length(t.ativo_ids, 1), 0) = 0 then $2 ' +
  'else not exists (select 1 from unnest(t.ativo_ids) as x (aid) left join public.ativos a on a.id = x.aid ' +
  'where a.id is null or not (a.filial_id = any ($3))) end) ' +
  'from public.termos_gerados t where t.arquivo_path = objects.name), true)'
// O oráculo da escrita de uma LINHA de `termos_gerados` (a regra de antes): $7 a legada.
const ORACULO_LINHA =
  '$1 and empresa_id = $7 and case when coalesce(array_length(ativo_ids, 1), 0) = 0 then $2 ' +
  'else not exists (select 1 from unnest(ativo_ids) as x (aid) left join public.ativos a on a.id = x.aid ' +
  'where a.id is null or not (a.filial_id = any ($3))) end'

const EXECUTE_OBJETOS_F67B =
  "execute format('select count(*) filter (where bucket_id = ''termos'' and not (name = any ($4)) and coalesce((%1$s), false) is distinct from (" +
  ORACULO_TERMO.replace(/'/g, "''") +
  ")), count(*) filter (where bucket_id = ''termos'' and name = any ($4) and coalesce((%1$s), false) is distinct from (" +
  ORACULO_TERMO.replace(/'/g, "''") +
  ")), count(*) filter (where bucket_id = ''backups-import'' and name = any ($5) and coalesce((%1$s), false) is distinct from $2), " +
  "count(*) filter (where bucket_id = ''backups-import'' and name = any ($6) and coalesce((%1$s), false) is distinct from $2), " +
  "count(*) filter (where bucket_id = ''backups-import'' and not (name = any ($5)) and not (name = any ($6)) and coalesce((%1$s), false) is distinct from $2) " +
  "from storage.objects', v_expr) into v_a, v_b, v_c, v_d, v_e using v_escreve, v_admin, v_filiais, v_sem, v_antiga, v_nova;"
const EXECUTE_LINHAS_F67B =
  "execute format('select count(*) filter (where coalesce((%1$s), false) is distinct from (" +
  ORACULO_LINHA.replace(/'/g, "''") +
  ")) from public.termos_gerados', v_expr) into v_a using v_escreve, v_admin, v_filiais, v_sem, v_antiga, v_nova, v_emp;"

/** O bloco da prova conta a conta dos objetos (F67B). `sabotar` só no ensaio. */
export function comandoContaF67B({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES_F67B.includes(fase)) recusar(`--fase "${fase}" não existe — só ${FASES_F67B.join('|')}.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  const U = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
  return `do $f67b$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_cmds     constant "char"[] := array['a', 'w', 'd']::"char"[];
  v_rotulo   text;
  v_emp      uuid;
  v_uid      uuid;
  v_papel    public.papel_usuario;
  v_le       boolean;
  v_escreve  boolean;
  v_admin    boolean;
  v_filiais  smallint[];
  v_sem      text[];
  v_antiga   text[];
  v_nova     text[];
  v_cmd      "char";
  v_expr     text;
  v_a        bigint;
  v_b        bigint;
  v_c        bigint;
  v_d        bigint;
  v_e        bigint;
  v_n_termos bigint;
  v_n_bk     bigint;
  v_n_linhas bigint;
  v_membros  int := 0;
  v_aval     bigint := 0;
  v_lt_com   bigint := 0;
  v_lt_sem   bigint := 0;
  v_et_com   bigint := 0;
  v_et_sem   bigint := 0;
  v_lb_ant   bigint := 0;
  v_lb_nova  bigint := 0;
  v_lb_fora  bigint := 0;
  v_eb_ant   bigint := 0;
  v_eb_nova  bigint := 0;
  v_eb_fora  bigint := 0;
  v_linha    bigint := 0;
  v_esp_lt   bigint := 0;
  v_esp_et   bigint := 0;
  v_esp_eb   bigint := 0;
-- nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F67B_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F67B_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;
  v_emp := public.empresa_legada();

  -- AS CLASSES DE OBJETO, como o dono — as listas vivem só dentro do bloco; nenhum nome sai
  v_sem := array(select o.name from storage.objects o where o.bucket_id = 'termos'
                   and not exists (select 1 from public.termos_gerados t where t.arquivo_path = o.name));
  v_antiga := array(select o.name from storage.objects o where o.bucket_id = 'backups-import' and (
                   o.name ~ '^import/filial-[0-9]+/[^/]+(\\.json|/termos/[^/]+)$'
                or o.name ~ '^reset/(acervo|itens)/(global|filial-[0-9]+)/[^/]+(\\.json|/termos/[^/]+)$'
                or o.name ~ '^conflito/[0-9a-f]{32}/([^/]+\\.json|termos/[^/]+)$'
                or o.name ~ '^ativo/[0-9a-fA-F-]{36}/termos/[^/]+$'
                or (o.name ~ '^[a-z0-9][a-z0-9-]*/[^/]+\\.json$' and o.name !~ '^(import|reset|conflito|ativo|orfao)/')));
  v_nova := array(select o.name from storage.objects o where o.bucket_id = 'backups-import' and (
                   o.name ~ '^import/empresa-${U}/filial-[0-9]+/[^/]+(\\.json|/termos/[^/]+)$'
                or o.name ~ '^reset/empresa-${U}/(acervo|itens)/(tudo|filial-[0-9]+)/[^/]+(\\.json|/termos/[^/]+)$'
                or o.name ~ '^conflito/empresa-${U}/[0-9a-f]{32}/([^/]+\\.json|termos/[^/]+)$'
                or o.name ~ '^ativo/empresa-${U}/[0-9a-fA-F-]{36}/termos/[^/]+$'));
  v_n_termos := (select count(*) from storage.objects o where o.bucket_id = 'termos');
  v_n_bk := (select count(*) from storage.objects o where o.bucket_id = 'backups-import');
  v_n_linhas := (select count(*) from public.termos_gerados);

  for v_uid in select distinct m.profile_id from public.membros m where m.ativo order by m.profile_id loop
    v_membros := v_membros + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);

    -- o ORÁCULO: a regra de antes da F67B — a membership ATIVA na legada, a conta viva, o vínculo na legada
    v_papel := (select m.papel from public.membros m join public.profiles p on p.id = m.profile_id
                 where m.profile_id = v_uid and m.empresa_id = v_emp and m.ativo and p.excluido_em is null);
    v_le := v_papel is not null;
    v_escreve := coalesce(v_papel in ('dev', 'admin', 'operador'), false);
    v_admin := coalesce(v_papel in ('dev', 'admin'), false);
    if v_sabotar and v_membros = 1 then
      v_le := not v_le;
    end if;
    v_filiais := case
      when v_admin then array(select f.id from public.filiais f where f.empresa_id = v_emp)
      when v_escreve then array(select vf.filial_id from public.operador_filiais vf
                                  join public.membros m on m.id = vf.membro_id and m.empresa_id = vf.empresa_id
                                 where m.profile_id = v_uid and m.empresa_id = v_emp)
      else array[]::smallint[] end;

    -- 1. a LEITURA — a RLS de verdade, como authenticated, com as claims dela
    perform set_config('role', 'authenticated', true);
    select count(*) filter (where not (o.name = any (v_sem))), count(*) filter (where o.name = any (v_sem))
      into v_a, v_b from storage.objects o where o.bucket_id = 'termos';
    select count(*) filter (where o.name = any (v_antiga)), count(*) filter (where o.name = any (v_nova)),
           count(*) filter (where not (o.name = any (v_antiga)) and not (o.name = any (v_nova)))
      into v_c, v_d, v_e from storage.objects o where o.bucket_id = 'backups-import';
    perform set_config('role', 'none', true);
    v_lt_com := v_lt_com + abs(v_a - case when v_le then v_n_termos - cardinality(v_sem) else 0 end);
    v_lt_sem := v_lt_sem + abs(v_b - case when v_le then cardinality(v_sem) else 0 end);
    v_lb_ant := v_lb_ant + abs(v_c - case when v_admin then cardinality(v_antiga) else 0 end);
    v_lb_nova := v_lb_nova + abs(v_d - case when v_admin then cardinality(v_nova) else 0 end);
    v_lb_fora := v_lb_fora + abs(v_e - case when v_admin then v_n_bk - cardinality(v_antiga) - cardinality(v_nova) else 0 end);
    v_esp_lt := v_esp_lt + case when v_le then cardinality(v_sem) else 0 end;
    v_aval := v_aval + v_n_termos + v_n_bk;

    -- 2. a ESCRITA nos objetos — o predicado VIVO de cada comando (as permissivas em OR), objeto a objeto, × o oráculo
    foreach v_cmd in array v_cmds loop
      v_expr := (select coalesce(string_agg('(' || case p.polcmd
                     when 'a' then pg_get_expr(p.polwithcheck, p.polrelid)
                     when 'd' then pg_get_expr(p.polqual, p.polrelid)
                     else '(' || pg_get_expr(p.polqual, p.polrelid) || ') and (' || pg_get_expr(p.polwithcheck, p.polrelid) || ')'
                   end || ')', ' or ' order by p.polname), 'false')
                   from pg_policy p
                  where p.polrelid = 'storage.objects'::regclass and p.polcmd = v_cmd and p.polpermissive);
      ${EXECUTE_OBJETOS_F67B}
      v_et_com := v_et_com + v_a;
      v_et_sem := v_et_sem + v_b;
      v_eb_ant := v_eb_ant + v_c;
      v_eb_nova := v_eb_nova + v_d;
      v_eb_fora := v_eb_fora + v_e;
      v_esp_et := v_esp_et + case when v_escreve then cardinality(v_sem) else 0 end;
      v_esp_eb := v_esp_eb + case when v_admin then cardinality(v_antiga) else 0 end;
      v_aval := v_aval + v_n_termos + v_n_bk;
    end loop;

    -- 3. a ESCRITA nas LINHAS de termos_gerados (UPDATE e DELETE: o using vivo × o termo de antes)
    foreach v_cmd in array array['w', 'd']::"char"[] loop
      v_expr := (select coalesce(string_agg('(' || pg_get_expr(p.polqual, p.polrelid) || ')', ' or ' order by p.polname), 'false')
                   from pg_policy p
                  where p.polrelid = 'public.termos_gerados'::regclass and p.polcmd = v_cmd and p.polpermissive);
      ${EXECUTE_LINHAS_F67B}
      v_linha := v_linha + v_a;
      v_aval := v_aval + v_n_linhas;
    end loop;
  end loop;

  raise exception 'F67B_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'memberships', v_membros, 'avaliacoes', v_aval,
    'objetos', jsonb_build_object('termos', v_n_termos, 'termos_sem_linha', cardinality(v_sem),
                                  'backups', v_n_bk, 'backups_forma_antiga', cardinality(v_antiga),
                                  'backups_forma_nova', cardinality(v_nova), 'linhas_termos', v_n_linhas),
    'divergencias', jsonb_build_object('leitura_termo_com_linha', v_lt_com, 'leitura_termo_sem_linha', v_lt_sem,
                                       'escrita_termo_com_linha', v_et_com, 'escrita_termo_sem_linha', v_et_sem,
                                       'leitura_backup_forma_antiga', v_lb_ant, 'leitura_backup_forma_nova', v_lb_nova,
                                       'leitura_backup_fora_de_forma', v_lb_fora,
                                       'escrita_backup_forma_antiga', v_eb_ant, 'escrita_backup_forma_nova', v_eb_nova,
                                       'escrita_backup_fora_de_forma', v_eb_fora, 'escrita_linha_termo', v_linha),
    'declaradas_esperadas', jsonb_build_object('leitura_termo_sem_linha', v_esp_lt, 'escrita_termo_sem_linha', v_esp_et,
                                               'escrita_backup_forma_antiga', v_esp_eb));
end $f67b$;`
}

/** As ÚNICAS funções que o bloco da F67B chama, pelo nome (o último, sem schema) — no código e nos literais. */
const FUNCOES_PERMITIDAS_F67B = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'empresa_legada', 'json_build_object', 'jsonb_build_object',
  'coalesce', 'repeat', 'count', 'abs', 'cardinality', 'string_agg', 'pg_get_expr', 'format', 'array_length', 'bool_and',
  'unnest',
])
/** As palavras proibidas que, DENTRO de um literal do bloco da F67B, são dado (o bucket `backups-import`, a família `reset/`). */
const PERMITIDAS_EM_LITERAL_F67B = ['import', 'reset']
/** Os ÚNICOS `execute` do bloco da F67B — o texto exato, espaço normalizado (o %1$s é o predicado VIVO de pg_policy). */
const EXECUTES_PERMITIDOS_F67B = new Set([EXECUTE_OBJETOS_F67B, EXECUTE_LINHAS_F67B].map((s) => s.replace(/\s+/g, ' ')))

/** Recusa o comando que não seja o bloco da prova da F67B, só leitura. Devolve o comando se passar. */
export function validarComandoF67B(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f67b$') || !t.endsWith('end $f67b$;')) recusar('comando fora do modelo (do $f67b$ … end $f67b$;).')
  if (t.split('$f67b$').length !== 3) recusar('delimitador $f67b$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f67b$'.length, t.length - '$f67b$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F67B_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  // no CÓDIGO, toda palavra proibida; nos literais, todas menos as duas que aqui são dado (o bucket e a família reset/)
  const doCodigo = new Set(
    lexar(semComentario).tokens.filter((x) => x.tipo === 'ident' || x.tipo === 'qident').map((x) => x.v),
  )
  for (const p of PROIBIDAS) {
    if (doCodigo.has(p)) recusar(`palavra proibida no comando: "${p}".`)
    if (palavras.includes(p) && !PERMITIDAS_EM_LITERAL_F67B.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS_F67B.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!GUCS_PERMITIDOS.includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'role' && !["'authenticated'", "'none'"].includes(m[2].trim())) {
      recusar('troca de papel para outro que não authenticated (ou a volta ao dono).')
    }
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if ((porGuc.get('role') ?? 0) !== 2) recusar('o papel troca exatamente duas vezes (para authenticated e de volta).')
  if (palavras.filter((p) => p === 'set_config').length !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  const executes = [...semComentario.matchAll(/\bexecute\b[\s\S]*?;(?=\s*\n)/g)].map((m) => m[0].replace(/\s+/g, ' '))
  for (const e of executes) {
    if (!EXECUTES_PERMITIDOS_F67B.has(e)) recusar(`execute fora do modelo: "${e.slice(0, 120)}".`)
  }
  if (palavras.filter((p) => p === 'execute').length !== executes.length) recusar('execute fora do modelo.')
  // O FECHO: byte a byte o que este script gera para os parâmetros que o próprio comando declara.
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z0-9-]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    if (t !== comandoContaF67B({ alvo, fase, sabotar }).trim()) recusar('o comando não é, byte a byte, um comando que este script gera.')
  } catch (err) {
    if (err instanceof Recusa) throw err
    recusar('o comando não é, byte a byte, um comando que este script gera.')
  }
  return sql
}

/**
 * O veredito da F67B: antes e depois de cada lote de expansão, TODA classe tem de dar zero; depois da contração, as três
 * declaradas têm de dar EXATAMENTE o esperado que o oráculo calculou (nem um a mais, nem um a menos) e o resto zero.
 */
export function vereditoF67B(p) {
  const d = p.divergencias
  const esp = p.declaradas_esperadas ?? {}
  const contraida = p.fase === 'f67b-contraida'
  let total = 0
  const declaradas = {}
  for (const [classe, n] of Object.entries(d)) {
    if (contraida && DECLARADAS_F67B.includes(classe)) {
      declaradas[classe] = { medido: Number(n), esperado: Number(esp[classe] ?? 0) }
      total += Math.abs(Number(n) - Number(esp[classe] ?? 0))
    } else {
      total += Number(n)
    }
  }
  return { total, zero: total === 0, corrida: 0, declaradas }
}

// ---------------------------------------------------------------------------
// F69 (01/12/2026) — a LEITURA DE PERFIS, conta a conta (PLAN-F69, decisões 13 e 17)
// ---------------------------------------------------------------------------
// A F69 troca a policy "leitura operador" de `profiles` — de "membro ativo da legada lê TODOS os perfis"
// (`papel_na_empresa(empresa_legada()) is not null`, a 0187) para "membro ativo lê os COLEGAS" (os perfis com membership,
// de qualquer situação, numa empresa em que quem lê é membro ativo). Com uma empresa só, nada pode mudar, conta a conta.
// Para CADA conta (todo perfil com conta no Auth — a identidade escolhida DENTRO do banco; nenhum id sai), o bloco:
//   1. como o DONO, calcula os dois ORÁCULOS a partir das tabelas-base (nunca pelas funções que a fase cria):
//        velho = (a conta tem membership ATIVA na legada e o perfil vivo) ? total de perfis : 0   — o corpo da 0187;
//        novo  = quantos perfis têm membership numa empresa em que a conta é membro ativo (com o perfil vivo);
//   2. como `authenticated`, com as claims da conta, conta os perfis que a POLICY VIVA deixa ver;
//   3. compara: fase `f69-antes` (a policy de antes no ar) → o visto × o oráculo NOVO (prova que a regra nova = a de
//      hoje, conta a conta); fase `f69-depois` (a policy nova no ar) → o visto × o oráculo VELHO. Nas duas fases, os
//      dois oráculos entre si (a transitividade). Sai só contagem e o histograma "visto → quantas contas".
// A SABOTAGEM (só no ensaio): o visto da 1ª conta ganha +1 — a leitura TEM de divergir.
// O bloco não tem `execute`; troca de papel exatamente duas vezes (para authenticated e de volta ao dono).

export const FASES_F69 = ['f69-antes', 'f69-depois']

/** O bloco da prova conta a conta da F69 (a leitura de perfis). `sabotar` só no ensaio. */
export function comandoContaF69({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES_F69.includes(fase)) recusar(`--fase "${fase}" não existe — só ${FASES_F69.join('|')}.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  return `do $f69$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_rotulo   text;
  v_emp      uuid;
  v_uid      uuid;
  v_uids     uuid[];
  v_velho    bigint[] := '{}';
  v_novo     bigint[] := '{}';
  v_total    bigint;
  v_visto    bigint;
  v_esperado bigint;
  v_k        int := 0;
  v_div_lei  int := 0;
  v_div_ora  int := 0;
  v_hist     jsonb := '{}';
-- nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F69_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F69_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;
  v_emp := public.empresa_legada();

  -- 1. como o DONO: as contas (todo perfil com conta no Auth), o total e os dois ORÁCULOS de cada uma
  v_total := (select count(*) from public.profiles);
  v_uids := array(select p.id from public.profiles p join auth.users u on u.id = p.id order by p.id);
  foreach v_uid in array v_uids loop
    v_velho := v_velho || (case when exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                                               where m.profile_id = v_uid and m.empresa_id = v_emp and m.ativo
                                                 and p.excluido_em is null)
                                then v_total else 0 end);
    v_novo := v_novo || (select count(distinct c.profile_id) from public.membros c
                          where c.empresa_id in (select m.empresa_id from public.membros m
                                                   join public.profiles p on p.id = m.profile_id
                                                  where m.profile_id = v_uid and m.ativo and p.excluido_em is null));
  end loop;

  -- 2. como authenticated, com as claims de cada conta: o que a POLICY VIVA deixa ver
  perform set_config('role', 'authenticated', true);
  foreach v_uid in array v_uids loop
    v_k := v_k + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_visto := (select count(*) from public.profiles);
    if v_sabotar and v_k = 1 then
      v_visto := v_visto + 1;
    end if;
    v_esperado := case when v_fase = 'f69-antes' then v_novo[v_k] else v_velho[v_k] end;
    if v_visto is distinct from v_esperado then
      v_div_lei := v_div_lei + 1;
    end if;
    if v_novo[v_k] is distinct from v_velho[v_k] then
      v_div_ora := v_div_ora + 1;
    end if;
    v_hist := jsonb_set(v_hist, array[v_visto::text], to_jsonb(coalesce((v_hist ->> v_visto::text)::int, 0) + 1));
  end loop;
  perform set_config('role', 'none', true);

  raise exception 'F69_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'contas', coalesce(array_length(v_uids, 1), 0), 'perfis', v_total,
    'histograma_visto', v_hist,
    'divergencias', jsonb_build_object('leitura', v_div_lei, 'oraculos', v_div_ora));
end $f69$;`
}

/** As ÚNICAS funções que o bloco da F69 chama, pelo nome (o último, sem schema). */
const FUNCOES_PERMITIDAS_F69 = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'empresa_legada', 'json_build_object', 'jsonb_build_object',
  'jsonb_set', 'to_jsonb', 'coalesce', 'repeat', 'count', 'array_length',
])

/** Recusa o comando que não seja o bloco da prova da F69, só leitura. Devolve o comando se passar. */
export function validarComandoF69(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f69$') || !t.endsWith('end $f69$;')) recusar('comando fora do modelo (do $f69$ … end $f69$;).')
  if (t.split('$f69$').length !== 3) recusar('delimitador $f69$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f69$'.length, t.length - '$f69$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F69_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  for (const p of [...PROIBIDAS, 'execute']) {
    if (palavras.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS_F69.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!GUCS_PERMITIDOS.includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'role' && !["'authenticated'", "'none'"].includes(m[2].trim())) {
      recusar('troca de papel para outro que não authenticated (ou a volta ao dono).')
    }
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if ((porGuc.get('role') ?? 0) !== 2) recusar('o papel troca exatamente duas vezes (para authenticated e de volta).')
  if (palavras.filter((p) => p === 'set_config').length !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  // O FECHO: byte a byte o que este script gera para os parâmetros que o próprio comando declara.
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z0-9-]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    if (t !== comandoContaF69({ alvo, fase, sabotar }).trim()) recusar('o comando não é, byte a byte, um comando que este script gera.')
  } catch (err) {
    if (err instanceof Recusa) throw err
    recusar('o comando não é, byte a byte, um comando que este script gera.')
  }
  return sql
}

// ---------------------------------------------------------------------------
// F72 (10/12/2026) — a REVOGAÇÃO DO PISO DE LEITURA, conta a conta (PLAN-F72, decisão 8)
// ---------------------------------------------------------------------------
// A F72 apaga o piso `(select public.papel_atual()) is not null` das 19 policies de SELECT que o carregam em AND com o
// recorte `empresa_id = any (array (select public.empresas_do_membro()))`. A troca é inerte se, para TODA sessão, o
// recorte verdadeiro implica o piso não nulo (fato 5 da ordem). Este bloco prova isso no banco de verdade, para CADA
// conta (todo perfil com conta no Auth — ativa, desativada, tirada, arquivada, sem membership, plataforma) e para a
// sessão SEM conta (as claims sem `sub`), em CADA tabela de `public` com `empresa_id` e policy de SELECT que não é de
// cargo (lidas do catálogo SEM olhar o recorte — uma policy sabotada fica no universo; 19 antes e depois, e o veredito
// recusa outro número). Sai só contagem.
//   1. como o DONO (sem RLS), com as claims da conta: os dois ORÁCULOS de cada tabela, no MESMO statement —
//        recorte = count(*) filter (where o recorte)                  — a policy DEPOIS da F72;
//        piso   = count(*) filter (where o piso and o recorte)         — a policy ANTES da F72;
//      e, por conta, a IMPLICAÇÃO: o conjunto `empresas_do_membro()` não vazio com `papel_atual()` nulo é violação;
//   2. como `authenticated`, com as claims da conta: o que a POLICY VIVA deixa ver (`count(*)`);
//   3. compara, nas DUAS fases (o mesmo bloco serve antes e depois de cada lote — no meio da cadeia há policy com e sem
//      piso, e as duas comparações valem para as duas formas): o visto × o recorte (a forma nova EMULADA, enquanto a
//      policy ainda tem o piso), o visto × o piso (a forma velha, depois que ela saiu), os dois oráculos entre si, e a
//      conta sem piso que lê alguma linha (a sessão que não é membro ativo nem plataforma lê zero em toda tabela);
//   4. de volta ao dono, o total de cada tabela de novo: se mudou no meio do bloco (o app escrevendo), a tabela é
//      CORRIDA — contada à parte, e o bloco se roda de novo; não é divergência nem aprovação.
// `f72-antes` é o bloco rodado ANTES de um lote (o visto × o recorte é a prova emulada daquele lote); `f72-depois`,
// DEPOIS (o visto × o piso é a prova real). O bloco depois do lote N é também o antes do lote N+1.
// A SABOTAGEM (só no ensaio): o visto da 1ª leitura ganha +1 — as duas comparações de leitura TÊM de divergir.
// O bloco troca de papel exatamente duas vezes (para authenticated e de volta ao dono).

export const FASES_F72 = ['f72-antes', 'f72-depois']

/** O bloco da prova conta a conta da F72 (o piso de leitura). `sabotar` só no ensaio. */
export function comandoContaF72({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES_F72.includes(fase)) recusar(`--fase "${fase}" não existe — só ${FASES_F72.join('|')}.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  return `do $f72$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_rotulo   text;
  v_tabs     text[];
  v_com_piso int;
  v_tot      bigint[] := '{}';
  v_total    bigint;
  v_uid      uuid;
  v_uids     uuid[];
  v_recs     bigint[] := '{}';
  v_pisos    bigint[] := '{}';
  v_papeis   boolean[] := '{}';
  v_rec      bigint;
  v_pis      bigint;
  v_visto    bigint;
  v_n        int;
  v_a        int := 0;
  v_k        int;
  v_i        int;
  v_leituras int := 0;
  v_ativas   int := 0;
  v_plat     int := 0;
  v_desat    int := 0;
  v_tiradas  int := 0;
  v_arquiv   int := 0;
  v_sem_memb int := 0;
  v_sem_piso int := 0;
  v_div_rec  int := 0;
  v_div_pis  int := 0;
  v_div_ora  int := 0;
  v_div_imp  int := 0;
  v_div_sem  int := 0;
  v_corrida  int := 0;
  v_por_tab  jsonb := '{}';
  v_corridas jsonb := '[]';
-- nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F72_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F72_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;

  -- 1. as TABELAS, do catálogo: as de public com empresa_id e policy de SELECT que NÃO é de cargo (nenhuma cita e_admin/
  --    empresas_de_admin nem e_dev/e_dev_na) — escolhidas SEM olhar o recorte, para que uma policy sabotada (aberta, ou só
  --    com o piso) continue no universo e apareça como divergência; quantas citam o piso. O universo esperado é 19.
  select array_agg(t.tabela order by t.tabela), count(*) filter (where t.piso)
    into v_tabs, v_com_piso
    from (select p.tablename::text as tabela, bool_or(p.qual ilike '%papel_atual%') as piso
            from pg_policies p
           where p.schemaname = 'public' and p.cmd = 'SELECT'
             and exists (select 1 from pg_attribute a
                          where a.attrelid = ('public.' || quote_ident(p.tablename))::regclass
                            and a.attname = 'empresa_id' and not a.attisdropped)
           group by p.tablename
          having not bool_or(p.qual ilike '%e_admin%' or p.qual ilike '%e_dev%')) as t;
  v_n := coalesce(array_length(v_tabs, 1), 0);
  for v_k in 1 .. v_n loop
    execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;
    v_tot := v_tot || v_total;
  end loop;

  -- 2. as CONTAS (todo perfil com conta no Auth, mais a sessão sem conta), as classes de cada uma (das tabelas-base, como
  --    o dono) e, com as claims dela, a implicação e os dois ORÁCULOS de cada tabela
  v_uids := array(select p.id from public.profiles p join auth.users u on u.id = p.id order by p.id) || null::uuid;
  foreach v_uid in array v_uids loop
    v_a := v_a + 1;
    if v_uid is not null then
      if exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                  where m.profile_id = v_uid and m.ativo and p.excluido_em is null) then
        v_ativas := v_ativas + 1;
      end if;
      if exists (select 1 from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id
                  where pa.profile_id = v_uid and p.excluido_em is null) then
        v_plat := v_plat + 1;
      end if;
      if exists (select 1 from public.membros m where m.profile_id = v_uid and not m.ativo and m.encerrado_em is null) then
        v_desat := v_desat + 1;
      end if;
      if exists (select 1 from public.membros m where m.profile_id = v_uid and m.encerrado_em is not null) then
        v_tiradas := v_tiradas + 1;
      end if;
      if exists (select 1 from public.profiles p where p.id = v_uid and p.excluido_em is not null) then
        v_arquiv := v_arquiv + 1;
      end if;
      if not exists (select 1 from public.membros m where m.profile_id = v_uid) then
        v_sem_memb := v_sem_memb + 1;
      end if;
    end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_papeis := v_papeis || (public.papel_atual() is not null);
    if not v_papeis[v_a] then
      v_sem_piso := v_sem_piso + 1;
    end if;
    if coalesce(array_length(array(select public.empresas_do_membro()), 1), 0) > 0 and not v_papeis[v_a] then
      v_div_imp := v_div_imp + 1;
    end if;
    for v_k in 1 .. v_n loop
      execute format('select count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))), count(*) filter (where (select public.papel_atual()) is not null and empresa_id = any (array (select public.empresas_do_membro()))) from public.%I', v_tabs[v_k]) into v_rec, v_pis;
      v_recs := v_recs || v_rec;
      v_pisos := v_pisos || v_pis;
    end loop;
  end loop;

  -- 3. como authenticated, com as claims de cada conta: o que a POLICY VIVA deixa ver, contra os dois oráculos
  perform set_config('role', 'authenticated', true);
  v_a := 0;
  foreach v_uid in array v_uids loop
    v_a := v_a + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    for v_k in 1 .. v_n loop
      v_leituras := v_leituras + 1;
      v_i := (v_a - 1) * v_n + v_k;
      execute format('select count(*) from public.%I', v_tabs[v_k]) into v_visto;
      if v_sabotar and v_leituras = 1 then
        v_visto := v_visto + 1;
      end if;
      if v_visto is distinct from v_recs[v_i] then
        v_div_rec := v_div_rec + 1;
        v_por_tab := jsonb_set(v_por_tab, array[v_tabs[v_k]], to_jsonb(coalesce((v_por_tab ->> v_tabs[v_k])::int, 0) + 1));
      end if;
      if v_visto is distinct from v_pisos[v_i] then
        v_div_pis := v_div_pis + 1;
      end if;
      if v_recs[v_i] is distinct from v_pisos[v_i] then
        v_div_ora := v_div_ora + 1;
      end if;
      if not v_papeis[v_a] and v_visto <> 0 then
        v_div_sem := v_div_sem + 1;
      end if;
    end loop;
  end loop;

  -- 4. de volta ao dono: o total de novo — se mudou no meio do bloco, a tabela é CORRIDA, não divergência
  perform set_config('role', 'none', true);
  for v_k in 1 .. v_n loop
    execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;
    if v_total is distinct from v_tot[v_k] then
      v_corrida := v_corrida + 1;
      v_corridas := v_corridas || to_jsonb(v_tabs[v_k]);
    end if;
  end loop;

  raise exception 'F72_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'contas', coalesce(array_length(v_uids, 1), 0) - 1, 'sessao_sem_conta', 1,
    'classes', jsonb_build_object('ativas', v_ativas, 'plataforma', v_plat, 'desativadas', v_desat, 'tiradas', v_tiradas,
                                  'arquivadas', v_arquiv, 'sem_membership', v_sem_memb, 'sem_piso', v_sem_piso),
    'tabelas', v_n, 'tabelas_com_piso', v_com_piso, 'tabelas_lidas', to_jsonb(v_tabs), 'leituras', v_leituras,
    'divergencias', jsonb_build_object('leitura_x_recorte', v_div_rec, 'leitura_x_piso', v_div_pis, 'oraculos', v_div_ora,
                                       'implicacao', v_div_imp, 'sem_piso_le', v_div_sem),
    'divergencias_de_leitura_por_tabela', v_por_tab,
    'corrida', v_corrida, 'tabelas_em_corrida', v_corridas);
end $f72$;`
}

/** O universo da F72: as 19 policies de SELECT do piso de leitura (fato 3 da ordem). */
export const TABELAS_F72 = 19

/** O veredito da F72: a soma das divergências, e o universo tem de ser as 19 (uma tabela a menos é policy que mudou de classe). */
export function vereditoF72(p) {
  const v = veredito(p)
  const universo = p.tabelas === TABELAS_F72
  return { ...v, total: v.total + (universo ? 0 : 1), zero: v.zero && universo, universo }
}

/** As ÚNICAS funções que o bloco da F72 chama, pelo nome (o último, sem schema). */
const FUNCOES_PERMITIDAS_F72 = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'papel_atual', 'empresas_do_membro',
  'json_build_object', 'jsonb_build_object', 'jsonb_set', 'to_jsonb', 'array_agg', 'bool_or', 'coalesce',
  'array_length', 'format', 'count', 'quote_ident', 'repeat',
])
/** Os ÚNICOS `execute` do bloco da F72 — o texto exato, espaço normalizado. */
const EXECUTES_PERMITIDOS_F72 = new Set(
  [
    "execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;",
    "execute format('select count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))), count(*) filter (where (select public.papel_atual()) is not null and empresa_id = any (array (select public.empresas_do_membro()))) from public.%I', v_tabs[v_k]) into v_rec, v_pis;",
    "execute format('select count(*) from public.%I', v_tabs[v_k]) into v_visto;",
  ].map((s) => s.replace(/\s+/g, ' ')),
)

/** Recusa o comando que não seja o bloco da prova da F72, só leitura. Devolve o comando se passar. */
export function validarComandoF72(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f72$') || !t.endsWith('end $f72$;')) recusar('comando fora do modelo (do $f72$ … end $f72$;).')
  if (t.split('$f72$').length !== 3) recusar('delimitador $f72$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f72$'.length, t.length - '$f72$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F72_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  for (const p of PROIBIDAS) {
    if (palavras.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS_F72.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!GUCS_PERMITIDOS.includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'role' && !["'authenticated'", "'none'"].includes(m[2].trim())) {
      recusar('troca de papel para outro que não authenticated (ou a volta ao dono).')
    }
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if ((porGuc.get('role') ?? 0) !== 2) recusar('o papel troca exatamente duas vezes (para authenticated e de volta).')
  if (palavras.filter((p) => p === 'set_config').length !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  const executes = [...semComentario.matchAll(/\bexecute\b[\s\S]*?;/g)].map((m) => m[0].replace(/\s+/g, ' '))
  for (const e of executes) {
    if (!EXECUTES_PERMITIDOS_F72.has(e)) recusar(`execute fora do modelo: "${e.slice(0, 120)}".`)
  }
  if (palavras.filter((p) => p === 'execute').length !== executes.length) recusar('execute fora do modelo.')
  // O FECHO: byte a byte o que este script gera para os parâmetros que o próprio comando declara.
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z0-9-]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    if (t !== comandoContaF72({ alvo, fase, sabotar }).trim()) recusar('o comando não é, byte a byte, um comando que este script gera.')
  } catch (err) {
    if (err instanceof Recusa) throw err
    recusar('o comando não é, byte a byte, um comando que este script gera.')
  }
  return sql
}

// ---------------------------------------------------------------------------
// F72B (10/12/2026) — os PISOS DE CARGO que saem das 24 policies, conta a conta (PLAN-F72B, decisão 7)
// ---------------------------------------------------------------------------
// A F72B tira o piso `(select public.e_admin())` / `(select public.pode_escrever())` de 24 policies (20 de cargo admin, 4 de
// escrita), que ficam só com o conjunto `empresa_id = any (array (select public.empresas_de_admin()))` (ou
// `empresas_de_escrita()`). A troca é inerte se, para TODA sessão, o conjunto implica o piso (B ⇒ A, D ⇒ C — PLAN §3).
// Este bloco prova isso no banco de verdade, para CADA conta (todo perfil com conta no Auth — ativa, desativada, tirada,
// arquivada, sem membership, plataforma — mais a sessão SEM conta, as claims sem `sub`) e para CADA expressão das 24 (31: o
// USING em SELECT/UPDATE/DELETE, o WITH CHECK em INSERT/UPDATE), lidas de `pg_policy` POR NOME:
//   · a expressão VIVA (`pg_get_expr`, o texto do catálogo — nunca reescrito aqui);
//   · o oráculo COM piso e o oráculo SEM piso, os dois textos ESCRITOS no instrumento (a policy de antes e a de depois);
// avaliadas, com as claims da conta, para cada valor de chave: `empresa_id` ∈ (as empresas ∪ uma ausente); em `admin reabre`,
// também `filial_id` ∈ (as filiais ∪ uma ausente) e `status` ∈ {aberta, resolvida}. A avaliação é um `execute` de UM texto
// FIXO com a expressão concatenada sobre uma linha derivada; a expressão vem SÓ do catálogo ou das constantes do bloco.
// O bloco NÃO troca de papel: as funções comparadas são `security definer` e leem `auth.uid()` das claims; ele roda como o dono.
// Comparações (tudo tem de dar 0): viva × sem piso (a prova EMULADA, enquanto a policy ainda tem o piso), viva × com piso (a
// prova REAL, depois do lote), com × sem (os oráculos entre si) e `fora_das_formas` (o texto vivo, com os espaços colapsados,
// não é nem a forma com piso nem a sem piso do catálogo). O universo tem de ser 24 policies / 31 expressões (o veredito recusa).
// O MESMO bloco serve antes e depois de cada lote (no meio da cadeia há policy com e sem piso). ⚠ SÓ RODA ANTES DA 0258: o
// texto com piso chama `public.e_admin()`/`pode_escrever()`, que a 0258 derruba — depois dela o `execute` falha (alto, sem
// F72B_CONTA) e a prova passa a ser catálogo + smoke + conferidor + checagens.
// A SABOTAGEM D (só no ensaio): o valor vivo da 1ª avaliação invertido — viva × sem e viva × com TÊM de divergir (> 0).

export const FASES_F72B = ['f72b-antes', 'f72b-depois']

/** O universo da F72B: 24 policies, 31 expressões (SELECT/DELETE: 1; INSERT: 1; UPDATE: 2). */
export const UNIVERSO_F72B = { politicas: 24, expressoes: 31 }

/** As 24 policies POR NOME (PLAN-F72B §2; `docs/f72b-evidencias/A-censo/as-24.md`), na ordem da tabela; o conjunto diz o piso. */
export const POLITICAS_F72B = [
  { tabela: 'unidades_apelidos', policy: 'admin insere apelido', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'unidades_apelidos', policy: 'admin apaga apelido', cmd: 'DELETE', conjunto: 'admin' },
  { tabela: 'tipos_item', policy: 'admin insere tipo', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'tipos_item', policy: 'admin atualiza tipo', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'motivos', policy: 'admin insere', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'motivos', policy: 'admin atualiza', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'motivos', policy: 'admin apaga', cmd: 'DELETE', conjunto: 'admin' },
  { tabela: 'kits_modelos', policy: 'admin insere', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'kits_modelos', policy: 'admin atualiza', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'kits_modelos', policy: 'admin apaga', cmd: 'DELETE', conjunto: 'admin' },
  { tabela: 'filiais', policy: 'admin insere', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'filiais', policy: 'admin atualiza', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'filiais', policy: 'admin apaga', cmd: 'DELETE', conjunto: 'admin' },
  { tabela: 'relatorios_gerados', policy: 'operador gera', cmd: 'INSERT', conjunto: 'escrita' },
  { tabela: 'import_logs', policy: 'leitura operador', cmd: 'SELECT', conjunto: 'admin' },
  { tabela: 'import_logs', policy: 'operador insere', cmd: 'INSERT', conjunto: 'admin' },
  { tabela: 'eventos_admin', policy: 'admin le auditoria', cmd: 'SELECT', conjunto: 'admin' },
  { tabela: 'colaboradores', policy: 'escrita cria colaborador', cmd: 'INSERT', conjunto: 'escrita' },
  { tabela: 'colaboradores', policy: 'admin atualiza colaborador', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'itens', policy: 'escrita cria item', cmd: 'INSERT', conjunto: 'escrita' },
  { tabela: 'itens', policy: 'admin atualiza', cmd: 'UPDATE', conjunto: 'admin' },
  { tabela: 'itens', policy: 'admin apaga', cmd: 'DELETE', conjunto: 'admin' },
  { tabela: 'anotacoes', policy: 'operador anota', cmd: 'INSERT', conjunto: 'escrita' },
  { tabela: 'pendencias_item', policy: 'pendencias_item admin reabre', cmd: 'UPDATE', conjunto: 'admin', reabre: true },
]

// Os textos de ORÁCULO — os dois escritos AQUI, em SQL avaliável (a policy de antes e a de depois da F72B).
const PISO_ADMIN = '(select public.e_admin())'
const PISO_ESCRITA = '(select public.pode_escrever())'
const CONJUNTO_ADMIN = 'empresa_id = any (array (select public.empresas_de_admin()))'
const CONJUNTO_ESCRITA = 'empresa_id = any (array (select public.empresas_de_escrita()))'
const PAR_UNIDADE = '(empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)'
// As formas do CATÁLOGO (pg_get_expr, espaços colapsados) — a mesma regra, como o Postgres a imprime.
const N_PISO_ADMIN = '( SELECT e_admin() AS e_admin)'
const N_PISO_ESCRITA = '( SELECT pode_escrever() AS pode_escrever)'
const N_CONJUNTO_ADMIN = '(empresa_id = ANY (ARRAY( SELECT empresas_de_admin() AS empresas_de_admin)))'
const N_CONJUNTO_ESCRITA = '(empresa_id = ANY (ARRAY( SELECT empresas_de_escrita() AS empresas_de_escrita)))'
const N_PAR_UNIDADE =
  '((empresa_id, filial_id) IN ( SELECT u.empresa_id, u.filial_id FROM unidades_de_escrita() u(empresa_id, filial_id)))'

/** As quatro formas de expressão: a chave é a `forma` da linha. `com`/`sem` avaliáveis; `com_n`/`sem_n` do catálogo. */
export const FORMAS_F72B = {
  admin: {
    com: `${PISO_ADMIN} and ${CONJUNTO_ADMIN}`,
    sem: CONJUNTO_ADMIN,
    com_n: `(${N_PISO_ADMIN} AND ${N_CONJUNTO_ADMIN})`,
    sem_n: N_CONJUNTO_ADMIN,
  },
  escrita: {
    com: `${PISO_ESCRITA} and ${CONJUNTO_ESCRITA}`,
    sem: CONJUNTO_ESCRITA,
    com_n: `(${N_PISO_ESCRITA} AND ${N_CONJUNTO_ESCRITA})`,
    sem_n: N_CONJUNTO_ESCRITA,
  },
  reabre_q: {
    com: `${PISO_ADMIN} and ${CONJUNTO_ADMIN} and ${PAR_UNIDADE} and status = 'resolvida'`,
    sem: `${CONJUNTO_ADMIN} and ${PAR_UNIDADE} and status = 'resolvida'`,
    com_n: `(${N_PISO_ADMIN} AND ${N_CONJUNTO_ADMIN} AND ${N_PAR_UNIDADE} AND (status = 'resolvida'::text))`,
    sem_n: `(${N_CONJUNTO_ADMIN} AND ${N_PAR_UNIDADE} AND (status = 'resolvida'::text))`,
  },
  reabre_w: {
    com: `${PISO_ADMIN} and ${CONJUNTO_ADMIN} and ${PAR_UNIDADE} and status = 'aberta'`,
    sem: `${CONJUNTO_ADMIN} and ${PAR_UNIDADE} and status = 'aberta'`,
    com_n: `(${N_PISO_ADMIN} AND ${N_CONJUNTO_ADMIN} AND ${N_PAR_UNIDADE} AND (status = 'aberta'::text))`,
    sem_n: `(${N_CONJUNTO_ADMIN} AND ${N_PAR_UNIDADE} AND (status = 'aberta'::text))`,
  },
}

const CMD_POLCMD = { SELECT: 'r', INSERT: 'a', UPDATE: 'w', DELETE: 'd' }
const LADOS_DO_CMD = { SELECT: ['q'], DELETE: ['q'], INSERT: ['w'], UPDATE: ['q', 'w'] }

/** As 31 expressões, na ordem: (policy, lado q = USING | w = WITH CHECK, forma). */
export function expressoesF72B() {
  const out = []
  for (const p of POLITICAS_F72B) {
    for (const lado of LADOS_DO_CMD[p.cmd]) {
      out.push({ ...p, lado, forma: p.reabre ? `reabre_${lado}` : p.conjunto })
    }
  }
  return out
}

const sqlLit = (s) => s.replace(/'/g, "''")

/** O bloco da prova conta a conta da F72B (os pisos de cargo). `sabotar` só no ensaio. */
export function comandoContaF72B({ alvo, fase, sabotar = false }) {
  if (!['ensaio', 'producao'].includes(alvo)) recusar(`alvo ${alvo}`)
  if (!FASES_F72B.includes(fase)) recusar(`--fase "${fase}" não existe — só ${FASES_F72B.join('|')}.`)
  if (typeof sabotar !== 'boolean') recusar('sabotar tem de ser booleano.')
  if (sabotar && alvo !== 'ensaio') recusar('a sabotagem roda só no ensaio.')
  const linhas = expressoesF72B()
    .map((e, i) => `(${i + 1}, '${sqlLit(e.tabela)}', '${sqlLit(e.policy)}', '${CMD_POLCMD[e.cmd]}', '${e.lado}', '${e.forma}')`)
    .join(',\n           ')
  const formas = Object.entries(FORMAS_F72B)
    .map(([k, f]) => `('${k}', '${sqlLit(f.com)}', '${sqlLit(f.sem)}', '${sqlLit(f.com_n)}', '${sqlLit(f.sem_n)}')`)
    .join(',\n           ')
  return `do $f72b$
declare
  v_alvo     constant text    := '${alvo}';
  v_fase     constant text    := '${fase}';
  v_sabotar  constant boolean := ${sabotar};
  v_rotulo   text;
  v_tab      text[];
  v_pol      text[];
  v_cmd      text[];
  v_lado     text[];
  v_forma    text[];
  v_com      text[];
  v_sem      text[];
  v_com_n    text[];
  v_sem_n    text[];
  v_vivo     text[] := '{}';
  v_achadas  text[] := '{}';
  v_txt      text;
  v_norm     text;
  v_n        int;
  v_i        int;
  v_k        int;
  v_uid      uuid;
  v_uids     uuid[];
  v_emps     uuid[];
  v_fils     smallint[];
  v_fl       smallint[];
  v_st       text[];
  v_e        uuid;
  v_f        smallint;
  v_s        text;
  v_expr     text;
  v_r        boolean;
  v_rs       boolean[] := array[null, null, null]::boolean[];
  v_expressoes int := 0;
  v_com_piso int := 0;
  v_sem_piso int := 0;
  v_aval     bigint := 0;
  v_verd     bigint := 0;
  v_ativas   int := 0;
  v_plat     int := 0;
  v_desat    int := 0;
  v_tiradas  int := 0;
  v_arquiv   int := 0;
  v_sem_memb int := 0;
  v_div_sem  bigint := 0;
  v_div_com  bigint := 0;
  v_div_ora  bigint := 0;
  v_div_fora int := 0;
  v_por_tab  jsonb := '{}';
-- nada nesta transação grava; e ela nunca se confirma (termina em raise exception)
begin
  perform set_config('transaction_read_only', 'on', true);

  -- o BANCO confirma o alvo, antes de qualquer leitura
  v_rotulo := public.rotulo_de_ambiente();
  if (v_alvo = 'ensaio' and v_rotulo is distinct from 'desenvolvimento')
     or (v_alvo = 'producao' and v_rotulo is not null) then
    raise exception 'F72B_ALVO_RECUSADO alvo=% rotulo=%', v_alvo, coalesce(v_rotulo, '(null)');
  end if;
  if v_sabotar and v_alvo <> 'ensaio' then
    raise exception 'F72B_SABOTAGEM_FORA_DO_ENSAIO alvo=%', v_alvo;
  end if;

  -- 1. as 24 policies POR NOME (31 expressões: o lado do comando) e os textos de oráculo — tudo escrito neste bloco
  select array_agg(e.tabela order by e.n), array_agg(e.policy order by e.n), array_agg(e.cmd order by e.n),
         array_agg(e.lado order by e.n), array_agg(e.forma order by e.n),
         array_agg(f.com order by e.n), array_agg(f.sem order by e.n),
         array_agg(f.com_n order by e.n), array_agg(f.sem_n order by e.n)
    into v_tab, v_pol, v_cmd, v_lado, v_forma, v_com, v_sem, v_com_n, v_sem_n
    from (values ${linhas}) as e (n, tabela, policy, cmd, lado, forma),
         (values ${formas}) as f (forma, com, sem, com_n, sem_n)
   where f.forma = e.forma;
  v_n := coalesce(array_length(v_tab, 1), 0);

  -- 2. a expressão VIVA de cada uma, lida de pg_policy por nome (e conferida contra as duas formas do catálogo)
  for v_i in 1 .. v_n loop
    v_txt := null;
    select case v_lado[v_i] when 'q' then pg_get_expr(p.polqual, p.polrelid) else pg_get_expr(p.polwithcheck, p.polrelid) end
      into v_txt
      from pg_policy p
     where p.polrelid = ('public.' || quote_ident(v_tab[v_i]))::regclass
       and p.polname = v_pol[v_i] and p.polcmd::text = v_cmd[v_i];
    v_vivo := v_vivo || v_txt;
    if v_txt is not null then
      v_expressoes := v_expressoes + 1;
      v_achadas := v_achadas || (v_tab[v_i] || '/' || v_pol[v_i]);
      v_norm := trim(regexp_replace(v_txt, '\\s+', ' ', 'g'));
      if v_norm = v_com_n[v_i] then
        v_com_piso := v_com_piso + 1;
      elsif v_norm = v_sem_n[v_i] then
        v_sem_piso := v_sem_piso + 1;
      else
        v_div_fora := v_div_fora + 1;
      end if;
    end if;
  end loop;

  -- 3. as CHAVES: as empresas e as filiais que existem, mais um id AUSENTE de cada
  v_emps := array(select e.id from public.empresas e order by e.id) || '00000000-0000-0000-0000-0000000000f7'::uuid;
  v_fils := array(select f.id from public.filiais f order by f.id) || (-1)::smallint;

  -- 4. as CONTAS (todo perfil com conta no Auth, mais a sessão sem conta): as classes (das tabelas-base, como o dono) e, com
  --    as claims dela, as três avaliações de cada expressão para cada valor de chave
  v_uids := array(select p.id from public.profiles p join auth.users u on u.id = p.id order by p.id) || null::uuid;
  foreach v_uid in array v_uids loop
    if v_uid is not null then
      if exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                  where m.profile_id = v_uid and m.ativo and p.excluido_em is null) then
        v_ativas := v_ativas + 1;
      end if;
      if exists (select 1 from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id
                  where pa.profile_id = v_uid and p.excluido_em is null) then
        v_plat := v_plat + 1;
      end if;
      if exists (select 1 from public.membros m where m.profile_id = v_uid and not m.ativo and m.encerrado_em is null) then
        v_desat := v_desat + 1;
      end if;
      if exists (select 1 from public.membros m where m.profile_id = v_uid and m.encerrado_em is not null) then
        v_tiradas := v_tiradas + 1;
      end if;
      if exists (select 1 from public.profiles p where p.id = v_uid and p.excluido_em is not null) then
        v_arquiv := v_arquiv + 1;
      end if;
      if not exists (select 1 from public.membros m where m.profile_id = v_uid) then
        v_sem_memb := v_sem_memb + 1;
      end if;
    end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    for v_i in 1 .. v_n loop
      continue when v_vivo[v_i] is null;
      v_fl := case when v_forma[v_i] like 'reabre%' then v_fils else array[null]::smallint[] end;
      v_st := case when v_forma[v_i] like 'reabre%' then array['aberta', 'resolvida'] else array[null]::text[] end;
      foreach v_e in array v_emps loop
        foreach v_f in array v_fl loop
          foreach v_s in array v_st loop
            for v_k in 1 .. 3 loop
              v_expr := case v_k when 1 then v_vivo[v_i] when 2 then v_com[v_i] else v_sem[v_i] end;
              execute 'select (' || v_expr || ') from (select $1::uuid as empresa_id, $2::smallint as filial_id, $3::text as status) as t' into v_r using v_e, v_f, v_s;
              v_rs[v_k] := v_r;
            end loop;
            v_aval := v_aval + 1;
            if v_sabotar and v_aval = 1 then
              v_rs[1] := not v_rs[1];
            end if;
            if v_rs[1] then
              v_verd := v_verd + 1;
            end if;
            if v_rs[1] is distinct from v_rs[3] then
              v_div_sem := v_div_sem + 1;
              v_por_tab := jsonb_set(v_por_tab, array[v_tab[v_i]], to_jsonb(coalesce((v_por_tab ->> v_tab[v_i])::int, 0) + 1));
            end if;
            if v_rs[1] is distinct from v_rs[2] then
              v_div_com := v_div_com + 1;
            end if;
            if v_rs[2] is distinct from v_rs[3] then
              v_div_ora := v_div_ora + 1;
            end if;
          end loop;
        end loop;
      end loop;
    end loop;
  end loop;

  raise exception 'F72B_CONTA %', jsonb_build_object(
    '_canal', repeat('.', 120000),
    'alvo', v_alvo, 'fase', v_fase, 'sabotar', v_sabotar,
    'postgres', current_setting('server_version'),
    'contas', coalesce(array_length(v_uids, 1), 0) - 1, 'sessao_sem_conta', 1,
    'classes', jsonb_build_object('ativas', v_ativas, 'plataforma', v_plat, 'desativadas', v_desat, 'tiradas', v_tiradas,
                                  'arquivadas', v_arquiv, 'sem_membership', v_sem_memb),
    'politicas', (select count(distinct x) from unnest(v_achadas) x), 'expressoes', v_expressoes,
    'formas_vivas', jsonb_build_object('com_piso', v_com_piso, 'sem_piso', v_sem_piso),
    'chaves', jsonb_build_object('empresas', array_length(v_emps, 1), 'filiais', array_length(v_fils, 1)),
    'avaliacoes', v_aval, 'avaliacoes_vivas_verdadeiras', v_verd,
    'divergencias', jsonb_build_object('viva_x_sem_piso', v_div_sem, 'viva_x_com_piso', v_div_com,
                                       'com_x_sem_piso', v_div_ora, 'fora_das_formas', v_div_fora),
    'divergencias_viva_x_sem_por_tabela', v_por_tab);
end $f72b$;`
}

/** O veredito da F72B: a soma das divergências, e o universo tem de ser 24 policies / 31 expressões. */
export function vereditoF72B(p) {
  const v = veredito(p)
  const universo = p.politicas === UNIVERSO_F72B.politicas && p.expressoes === UNIVERSO_F72B.expressoes
  return { ...v, total: v.total + (universo ? 0 : 1), zero: v.zero && universo, universo }
}

/** As ÚNICAS funções que o bloco da F72B chama, pelo nome (o último, sem schema) — no código e nos literais. */
const FUNCOES_PERMITIDAS_F72B = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'json_build_object', 'jsonb_build_object', 'jsonb_set', 'to_jsonb',
  'array_agg', 'coalesce', 'array_length', 'count', 'quote_ident', 'repeat', 'pg_get_expr', 'regexp_replace', 'trim', 'unnest',
  // o que as expressões de oráculo e as formas do catálogo CITAM (dentro de literais; só o `execute` fixo as avalia)
  'e_admin', 'pode_escrever', 'empresas_de_admin', 'empresas_de_escrita', 'unidades_de_escrita',
  // o alias de colunas `u(empresa_id, filial_id)` que o catálogo imprime no `pendencias_item admin reabre` (não é função)
  'u',
])
/** Os GUCs do bloco da F72B: só o read-only e as claims — NENHUMA troca de papel. */
const GUCS_PERMITIDOS_F72B = ['transaction_read_only', 'request.jwt.claims']
/** O ÚNICO `execute` do bloco da F72B — o texto exato, espaço normalizado. */
const EXECUTES_PERMITIDOS_F72B = new Set(
  [
    "execute 'select (' || v_expr || ') from (select $1::uuid as empresa_id, $2::smallint as filial_id, $3::text as status) as t' into v_r using v_e, v_f, v_s;",
  ].map((s) => s.replace(/\s+/g, ' ')),
)

/** Recusa o comando que não seja o bloco da prova da F72B, só leitura. Devolve o comando se passar. */
export function validarComandoF72B(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f72b$') || !t.endsWith('end $f72b$;')) recusar('comando fora do modelo (do $f72b$ … end $f72b$;).')
  if (t.split('$f72b$').length !== 3) recusar('delimitador $f72b$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f72b$'.length, t.length - '$f72b$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F72B_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  for (const p of PROIBIDAS) {
    if (palavras.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS_F72B.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!GUCS_PERMITIDOS_F72B.includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if (palavras.filter((p) => p === 'set_config').length !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  const executes = [...semComentario.matchAll(/\bexecute\b[\s\S]*?;/g)].map((m) => m[0].replace(/\s+/g, ' '))
  for (const e of executes) {
    if (!EXECUTES_PERMITIDOS_F72B.has(e)) recusar(`execute fora do modelo: "${e.slice(0, 120)}".`)
  }
  if (palavras.filter((p) => p === 'execute').length !== executes.length) recusar('execute fora do modelo.')
  // O FECHO: byte a byte o que este script gera para os parâmetros que o próprio comando declara.
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z0-9-]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    if (t !== comandoContaF72B({ alvo, fase, sabotar }).trim()) recusar('o comando não é, byte a byte, um comando que este script gera.')
  } catch (err) {
    if (err instanceof Recusa) throw err
    recusar('o comando não é, byte a byte, um comando que este script gera.')
  }
  return sql
}

// ---------------------------------------------------------------------------
// A guarda — roda sobre TODO comando antes de ele sair do processo
// ---------------------------------------------------------------------------

const PROIBIDAS = [
  'insert', 'update', 'delete', 'merge', 'truncate', 'create', 'alter', 'drop', 'grant', 'revoke',
  'copy', 'call', 'vacuum', 'refresh', 'reindex', 'cluster', 'lock', 'comment', 'listen', 'notify',
  'commit', 'rollback', 'savepoint', 'prepare', 'deallocate', 'discard', 'load', 'import', 'security',
  'reassign', 'checkpoint', 'set', 'reset', 'analyse', 'analyze', 'do', 'explain',
]
const GUCS_PERMITIDOS = ['transaction_read_only', 'role', 'request.jwt.claims']
/** As ÚNICAS funções que o bloco chama, pelo nome (o último, sem schema). */
const FUNCOES_PERMITIDAS = new Set([
  'set_config', 'current_setting', 'rotulo_de_ambiente', 'empresa_legada',
  'pode_escrever_filial', 'unidades_de_escrita', 'pode_escrever', 'empresas_de_escrita', 'e_admin',
  'empresas_de_admin', 'papel_atual', 'empresas_do_membro',
  'json_build_object', 'jsonb_build_object', 'jsonb_set', 'to_jsonb', 'array_agg', 'bool_or',
  'coalesce', 'array_length', 'format', 'count', 'unnest', 'quote_ident',
  // o ENCHIMENTO do canal ('_canal' no payload): a resposta grande cai em arquivo e é EXTRAÍDA, nunca transcrita
  'repeat',
])
/** Os ÚNICOS `execute` do modelo — o texto exato, espaço normalizado. */
const EXECUTES_PERMITIDOS = new Set(
  [
    "execute format('select count(*) from public.%I', v_tabs[v_k]) into v_total;",
    "execute format('select count(*), count(*) filter (where empresa_id = any (array (select public.empresas_de_admin()))) from public.%I', v_tabs[v_k]) into v_visto, v_termo;",
    "execute format('select count(*), count(*) filter (where empresa_id = any (array (select public.empresas_do_membro()))) from public.%I', v_tabs[v_k]) into v_visto, v_termo;",
    "execute format('select count(*) from public.%I', v_tabs[v_k]) into v_visto;",
  ].map((s) => s.replace(/\s+/g, ' ')),
)
const PROIBIDAS_EM_LITERAL = ['into', 'for', 'share', 'nowait']
const ABREM_PARENTESE = new Set([
  'if', 'elsif', 'or', 'and', 'not', 'in', 'any', 'all', 'some', 'exists', 'array', 'values',
  'when', 'then', 'else', 'over', 'filter', 'using', 'into', 'select', 'from', 'where', 'on', 'is', 'case',
  'return', 'loop', 'begin', 'end', 'perform', 'raise', 'declare', 'with', 'lateral', 'exception', 'by',
])

function palavrasDeCodigo(sql, profundidade = 0) {
  let lexado
  try {
    lexado = lexar(sql)
  } catch (err) {
    recusar(`o comando não é SQL legível: ${err.message}`)
  }
  const palavras = []
  const chamadas = []
  const tk = lexado.tokens
  tk.forEach((t, i) => {
    if (t.tipo === 'ident' || t.tipo === 'qident') {
      palavras.push(t.v)
      if (profundidade > 0 && PROIBIDAS_EM_LITERAL.includes(t.v)) {
        recusar(`palavra "${t.v}" no SQL de dentro de um literal — o que o execute roda é só leitura, sem into/for.`)
      }
      const abre = tk[i + 1]?.tipo === 'punct' && tk[i + 1].v === '('
      const depoisDeAs = tk[i - 1]?.tipo === 'ident' && tk[i - 1].v === 'as'
      if (abre && !depoisDeAs && !(t.tipo === 'ident' && ABREM_PARENTESE.has(t.v))) chamadas.push(t.v)
    } else if (t.tipo === 'dollar') {
      recusar('bloco $…$ aninhado dentro do comando.')
    } else if (t.tipo === 'str' && profundidade < 2) {
      const dentro = palavrasDeCodigo(t.v, profundidade + 1)
      palavras.push(...dentro.palavras)
      chamadas.push(...dentro.chamadas)
    }
  })
  return { palavras, chamadas, comentarios: lexado.comentarios }
}

/** Recusa o comando que não seja um bloco da prova, só leitura. Devolve o comando se passar. */
export function validarComando(sql) {
  if (typeof sql !== 'string' || sql.length === 0) recusar('comando vazio.')
  const t = sql.trim()
  if (!t.startsWith('do $f66$') || !t.endsWith('end $f66$;')) recusar('comando fora do modelo (do $f66$ … end $f66$;).')
  if (t.split('$f66$').length !== 3) recusar('delimitador $f66$ repetido — um segundo bloco escondido.')
  const corpo = t.slice('do $f66$'.length, t.length - '$f66$;'.length)
  const { palavras, chamadas, comentarios } = palavrasDeCodigo(corpo)
  const codigo = corpo.split('')
  for (const [a, b] of comentarios) for (let k = a; k < b; k++) codigo[k] = ' '
  const semComentario = codigo.join('')

  if (!/\bbegin\s+perform set_config\('transaction_read_only', 'on', true\);/.test(semComentario)) {
    recusar('o bloco não liga transaction_read_only antes de tudo.')
  }
  if (!/raise exception 'F66_CONTA %', jsonb_build_object\([\s\S]*\);\s*end\s*$/.test(semComentario)) {
    recusar('o bloco não termina em raise exception — ele poderia se confirmar.')
  }
  for (const p of PROIBIDAS) {
    if (palavras.includes(p)) recusar(`palavra proibida no comando: "${p}".`)
  }
  for (const f of chamadas) {
    if (!FUNCOES_PERMITIDAS.has(f)) recusar(`chamada a função fora do modelo: "${f}(…)".`)
  }
  const porGuc = new Map()
  for (const m of semComentario.matchAll(/set_config\(\s*'([^']+)'\s*,\s*([^,]+),/g)) {
    if (!GUCS_PERMITIDOS.includes(m[1])) recusar(`set_config de "${m[1]}" fora da lista permitida.`)
    if (m[1] === 'role' && !["'authenticated'", "'none'"].includes(m[2].trim())) {
      recusar('troca de papel para outro que não authenticated (ou a volta ao dono).')
    }
    if (m[1] === 'transaction_read_only' && m[2].trim() !== "'on'") recusar('transaction_read_only com valor que não é on.')
    porGuc.set(m[1], (porGuc.get(m[1]) ?? 0) + 1)
  }
  if (porGuc.get('transaction_read_only') !== 1) recusar('transaction_read_only ligado mais de uma vez — ou nenhuma.')
  if ((porGuc.get('role') ?? 0) !== 2) recusar('o papel troca exatamente duas vezes (para authenticated e de volta).')
  const chamadasSetConfig = palavras.filter((p) => p === 'set_config').length
  if (chamadasSetConfig !== [...semComentario.matchAll(/set_config\(\s*'[^']+'\s*,/g)].length) {
    recusar('set_config com nome de parâmetro que não é literal.')
  }
  const executes = [...semComentario.matchAll(/\bexecute\b[\s\S]*?;/g)].map((m) => m[0].replace(/\s+/g, ' '))
  for (const e of executes) {
    if (!EXECUTES_PERMITIDOS.has(e)) recusar(`execute fora do modelo: "${e.slice(0, 120)}".`)
  }
  if (palavras.filter((p) => p === 'execute').length !== executes.length) recusar('execute fora do modelo.')

  // O FECHO: o comando tem de ser, byte a byte, o que este script gera para os parâmetros que ele declara.
  if (!ehComandoDoModelo(t)) recusar('o comando não é, byte a byte, um comando que este script gera.')
  return sql
}

function ehComandoDoModelo(t) {
  try {
    const alvo = /v_alvo\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const fase = /v_fase\s+constant text\s+:= '([a-z]+)';/.exec(t)?.[1]
    const sabotar = /v_sabotar\s+constant boolean := (true|false);/.exec(t)?.[1] === 'true'
    return t === comandoConta({ alvo, fase, sabotar }).trim()
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// O canal (o do medir-rls: comandos gravados FORA do repositório; a resposta ao lado)
// ---------------------------------------------------------------------------

function validarDirFora(dir) {
  if (!dir) recusar('--dir é obrigatório (fora do repositório).')
  const abs = resolve(dir)
  const rel = relative(RAIZ, abs)
  if (!rel.startsWith('..') && !isAbsolute(rel)) recusar('--dir dentro do repositório — comandos e respostas moram FORA dele.')
}

/** O payload `F66_CONTA {…}` dentro da resposta gravada do canal. */
export function lerPayload(texto) {
  let msg = texto
  // as camadas do canal: {"error":{"message"}} do MCP, {"result": "…"}, ou a lista [{"type":"text","text":"…"}]
  for (let k = 0; k < 4; k++) {
    try {
      const j = JSON.parse(msg)
      if (Array.isArray(j)) msg = j.map((x) => x?.text ?? '').join('')
      else if (typeof j?.error?.message === 'string') msg = j.error.message
      else if (typeof j?.result === 'string') msg = j.result
      else if (typeof j?.message === 'string') msg = j.message
      else break
    } catch {
      break
    }
  }
  const recusa = /F(?:6(?:6|7|7B|9)|72B?)_(ALVO_RECUSADO|SABOTAGEM_FORA_DO_ENSAIO)[^\n"]*/.exec(msg)
  if (recusa) return { recusa: recusa[0] }
  // F67: o bloco da F67 fala `F67_CONTA {…}`; o da F66, `F66_CONTA {…}`; o da F67B, `F67B_CONTA {…}` — o mesmo canal, o
  // mesmo leitor. ⚠ F67B: o início do JSON sai do comprimento do MARCADOR ACHADO — o `'F66_CONTA '.length` fixo de antes
  // cortaria um caractere a mais do `F67B_CONTA ` (11) e o JSON.parse falharia.
  // F72: o bloco da F72 fala `F72_CONTA {…}` — o mesmo leitor. F72B: `F72B_CONTA {…}` (o `B?` do regex; o início do JSON
  // sai do comprimento do marcador achado, como na F67B).
  const marcador = /F(?:6(?:6|7|7B|9)|72B?)_CONTA \{/.exec(msg)
  if (!marcador) recusar('resposta sem F66_CONTA/F67_CONTA/F67B_CONTA/F69_CONTA/F72_CONTA/F72B_CONTA — o bloco não chegou ao fim.')
  const inicio = marcador.index + marcador[0].length - 1
  let prof = 0
  for (let k = inicio; k < msg.length; k++) {
    if (msg[k] === '{') prof++
    else if (msg[k] === '}') {
      prof--
      if (prof === 0) {
        const p = JSON.parse(msg.slice(inicio, k + 1).replace(/\\"/g, '"'))
        delete p._canal
        return p
      }
    }
  }
  recusar('F66_CONTA truncado na resposta.')
}

/**
 * O INVÓLUCRO DO CANAL MCP (F66). O `execute_sql` do MCP devolve o ERRO inline e o trunca no meio quando ele é grande
 * — e o payload destes blocos sai justamente no erro (`raise exception`). O invólucro roda o bloco validado, BYTE A
 * BYTE, dentro de uma SUBTRANSAÇÃO (`execute` num `begin … exception`): a exceção dele desfaz tudo o que ele fez (o
 * papel, as claims, o `transaction_read_only`), a mensagem é guardada numa configuração LOCAL à transação, e o
 * `select` seguinte a devolve como RESULTADO — que o harness grava em arquivo quando é grande. Nada é gravado no
 * banco: o bloco nunca se confirma (a subtransação aborta), e o invólucro não escreve em tabela nenhuma.
 * Serve aos dois instrumentos (este e o `medir-rls.mjs`): quem valida o bloco é o validador DELE, antes daqui.
 */
export function involucroDoCanal(bloco, validar) {
  validar(bloco)
  if (bloco.includes('$canal$') || bloco.includes('$bloco$')) recusar('o bloco não pode conter os delimitadores do invólucro.')
  return `do $canal$
begin
  begin
    execute $bloco$${bloco.trim()}$bloco$;
  exception when others then
    perform set_config('medicao.resposta', sqlerrm, true);
  end;
end $canal$;
select current_setting('medicao.resposta', true) as resposta;`
}

/** O veredito: a soma das divergências (a corrida é contada à parte — não aprova nem reprova). */
export function veredito(p) {
  const d = p.divergencias
  // F67: o bloco da F67 tem outras classes (cargo, derivadas, piso, escrita, gestão, Zona, último admin) e não tem
  // corrida (não lê tabela de negócio inteira) — a soma é de TODA classe que o payload declara.
  const total = Object.values(d).reduce((s, n) => s + Number(n), 0)
  return { total, zero: total === 0, corrida: p.corrida ?? 0 }
}

function shaDoCodigo() {
  try {
    return execSync('git rev-parse HEAD', { cwd: RAIZ, encoding: 'utf8' }).trim()
  } catch {
    return null
  }
}

function args(argv) {
  const [modo, ...resto] = argv
  const o = { modo }
  for (let i = 0; i < resto.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(resto[i])
    if (!m) recusar(`argumento não reconhecido: ${resto[i]}`)
    if (m[1] === 'sabotar') {
      o.sabotar = true
      continue
    }
    o[m[1]] = m[2] ?? resto[++i]
  }
  return o
}

async function main() {
  const o = args(process.argv.slice(2))
  if (!['gerar', 'analisar', 'embrulhar'].includes(o.modo)) recusar('modo: gerar | analisar | embrulhar.')
  if (o.modo === 'embrulhar') {
    if (!o.arquivo) recusar('--arquivo é obrigatório.')
    validarDirFora(o.arquivo)
    const validar =
      o.instrumento === 'medir-rls'
        ? validarMedicao
        : o.instrumento === 'conta'
          ? validarComando
          : o.instrumento === 'conta-f67'
            ? validarComandoF67
            : o.instrumento === 'conta-f67b'
              ? validarComandoF67B
              : o.instrumento === 'conta-f69'
                ? validarComandoF69
              : o.instrumento === 'conta-f72'
                ? validarComandoF72
              : o.instrumento === 'conta-f72b'
                ? validarComandoF72B
              : o.instrumento === 'equivalencia'
                ? validarEquivalencia
                : null
    if (!validar) recusar('--instrumento medir-rls|conta|conta-f67|conta-f67b|conta-f69|conta-f72|conta-f72b|equivalencia.')
    const destino = o.arquivo.replace(/.sql$/, '.canal.sql')
    writeFileSync(destino, involucroDoCanal(readFileSync(o.arquivo, 'utf8'), validar))
    console.log(`gravado ${destino}`)
    return
  }
  const { alvo } = validarAlvo(o.alvo, o.ref)
  const fase = o.fase
  const sabotar = o.sabotar === true
  const nome = `${alvo}-conta-${fase}${sabotar ? '-sabotada' : ''}`
  validarDirFora(o.dir)
  // F67: as fases f67-antes|f67-depois usam o bloco da F67 (o oráculo da regra de antes), com o validador dele.
  // F67B: as fases f67b-* usam o bloco dos OBJETOS, com o validador e o veredito dele (as três classes declaradas).
  const daF67 = FASES_F67.includes(fase)
  const daF67B = FASES_F67B.includes(fase)
  // F69: as fases f69-antes|f69-depois usam o bloco da LEITURA DE PERFIS (os dois oráculos), com o validador dele.
  const daF69 = FASES_F69.includes(fase)
  // F72: as fases f72-antes|f72-depois usam o bloco do PISO DE LEITURA (os dois oráculos, a implicação), com o validador dele.
  const daF72 = FASES_F72.includes(fase)
  // F72B: as fases f72b-antes|f72b-depois usam o bloco dos PISOS DE CARGO (as 24 policies por nome), com o validador dele.
  const daF72B = FASES_F72B.includes(fase)
  const gerarBloco = daF72B ? comandoContaF72B : daF72 ? comandoContaF72 : daF69 ? comandoContaF69 : daF67B ? comandoContaF67B : daF67 ? comandoContaF67 : comandoConta
  const validarBloco = daF72B ? validarComandoF72B : daF72 ? validarComandoF72 : daF69 ? validarComandoF69 : daF67B ? validarComandoF67B : daF67 ? validarComandoF67 : validarComando
  if (o.modo === 'gerar') {
    const sql = validarBloco(gerarBloco({ alvo, fase, sabotar }))
    mkdirSync(o.dir, { recursive: true })
    writeFileSync(join(o.dir, `${nome}.sql`), sql)
    writeFileSync(join(o.dir, `${nome}.canal.sql`), involucroDoCanal(sql, validarBloco))
    console.log(JSON.stringify({ alvo, fase, sabotar, gravado: [`${nome}.sql`, `${nome}.canal.sql`] }, null, 2))
    return
  }
  if (!o.saida) recusar('--saida é obrigatório na análise.')
  const arq = join(o.dir, `${nome}.resposta.txt`)
  if (!existsSync(arq)) recusar(`sem resposta gravada do canal: ${nome}.resposta.txt (em ${readdirSync(o.dir).length} arquivos)`)
  const p = lerPayload(readFileSync(arq, 'utf8'))
  if (p.recusa) recusar(`o banco recusou: ${p.recusa}`)
  if (p.alvo !== alvo || p.fase !== fase || p.sabotar !== sabotar) recusar('a resposta não corresponde ao comando.')
  const v = daF72B ? vereditoF72B(p) : daF72 ? vereditoF72(p) : daF67B ? vereditoF67B(p) : veredito(p)
  const saida = {
    rotulo: `${daF72B ? 'f72b' : daF72 ? 'f72' : daF69 ? 'f69' : daF67B ? 'f67b' : daF67 ? 'f67' : 'f66'}-conta-a-conta-${nome}`,
    canal: 'MCP da Supabase (execute_sql), bloco do … raise exception',
    sha_codigo: shaDoCodigo(),
    gerado_em: new Date().toISOString(),
    metodo: daF72B
      ? 'para cada conta (todo perfil com conta no Auth, mais a sessão sem conta; identidade escolhida DENTRO do banco; nenhum ' +
        'id sai) e cada uma das 24 policies por NOME (31 expressões: USING/WITH CHECK do comando), a expressão VIVA de pg_policy ' +
        'e os dois oráculos escritos no bloco (com e sem o piso de cargo), avaliados com as claims da conta para cada empresa ' +
        '(as que existem e uma ausente) e, em admin reabre, cada filial e cada status. Compara viva × sem piso, viva × com ' +
        'piso, os oráculos entre si e a viva fora das duas formas do catálogo. transaction_read_only = on; sem troca de papel; ' +
        'o bloco termina em raise exception. Só roda antes da 0258.'
      : daF72
      ? 'para cada conta (todo perfil com conta no Auth, mais a sessão sem conta; identidade escolhida DENTRO do banco; nenhum ' +
        'id sai) e cada tabela de public com empresa_id e policy de SELECT que não é de cargo (do catálogo; 19): como o dono, ' +
        'com as claims dela, os dois ORÁCULOS no mesmo statement — o recorte sozinho (a policy depois da F72) e o piso ∧ o ' +
        'recorte (a policy antes) — e a implicação (empresas_do_membro() não vazio ⇒ papel_atual() não nulo); como ' +
        'authenticated, o count pela policy VIVA. Compara o visto × o recorte, o visto × o piso, os oráculos entre si e a conta ' +
        'sem piso que lê alguma linha. transaction_read_only = on; o bloco termina em raise exception.'
      : daF69
      ? 'para cada conta (todo perfil com conta no Auth; identidade escolhida DENTRO do banco; nenhum id sai): como o dono, ' +
        'os dois ORÁCULOS das tabelas-base — velho (a 0187: membership ativa na legada com perfil vivo → todos os perfis; ' +
        'senão 0) e novo (os perfis com membership numa empresa em que a conta é membro ativo); como authenticated, com as ' +
        'claims dela, o count de profiles pela policy VIVA. f69-antes: visto × oráculo novo; f69-depois: visto × oráculo ' +
        'velho; e os dois oráculos entre si. transaction_read_only = on; o bloco termina em raise exception.'
      : daF67B
      ? 'para cada membership ativa (identidade escolhida DENTRO do banco; nenhum id nem nome de objeto sai), a RLS de ' +
        'verdade × o ORÁCULO da regra de antes da F67B (o estado da 0193, escrito no bloco a partir das tabelas-base): a ' +
        'leitura de cada objeto dos dois buckets como authenticated; a escrita (INSERT/UPDATE/DELETE) pelo predicado VIVO ' +
        'de pg_policy avaliado objeto a objeto com as claims dela; as linhas de termos_gerados (UPDATE/DELETE). As classes ' +
        'de objeto (termos com/sem linha; backups na forma antiga, nova, fora) por regex escrita no bloco. ' +
        'transaction_read_only = on; o bloco termina em raise exception.'
      : daF67
      ? 'para cada membership ativa (identidade escolhida DENTRO do banco; nenhum id sai), as funções reais × o ORÁCULO da ' +
        'regra de antes (a membership ativa na legada, a conta viva, o vínculo na legada — o corpo da 0158): o cargo, as ' +
        'derivadas, o piso, pode_escrever_filial e pode_escrever_unidade em cada filial da legada, exigir_gestao_de sobre um ' +
        'alvo dev e um comum, exigir_dev_para_destruir e existe_outro_admin_ativo. transaction_read_only = on; o bloco ' +
        'termina em raise exception.'
      : 'para cada membership ativa (identidade escolhida DENTRO do banco; nenhum id sai): escrita — pode_escrever_filial(f) × ' +
      '(legada, f) ∈ unidades_de_escrita() em cada filial, pode_escrever() × empresas_de_escrita(), e_admin() × empresas_de_admin(); ' +
      'leitura — como authenticated, em cada tabela de public com empresa_id e policy de SELECT (do catálogo): emulada = a policy de ' +
      'hoje × a policy de hoje ∧ o termo, no mesmo statement; real = a policy real × o total do piso de hoje. transaction_read_only = on; ' +
      'o bloco termina em raise exception.',
    ...p,
    veredito: v,
  }
  writeFileSync(join(RAIZ, o.saida), JSON.stringify(saida, null, 2) + '\n')
  console.log(
    daF72B
      ? `gravado ${o.saida}: divergências ${v.total} · contas ${p.contas} (+1 sem conta) · políticas ${p.politicas} · expressões ${p.expressoes} · avaliações ${p.avaliacoes} · formas vivas ${JSON.stringify(p.formas_vivas)} · classes ${JSON.stringify(p.classes)}`
      : daF72
      ? `gravado ${o.saida}: divergências ${v.total} · corrida ${v.corrida} · contas ${p.contas} (+1 sem conta) · tabelas ${p.tabelas} (com piso ${p.tabelas_com_piso}) · leituras ${p.leituras} · classes ${JSON.stringify(p.classes)}`
      : daF69
      ? `gravado ${o.saida}: divergências ${v.total} · contas ${p.contas} · perfis ${p.perfis} · histograma ${JSON.stringify(p.histograma_visto)}`
      : daF67B
      ? `gravado ${o.saida}: divergências não declaradas ${v.total} · memberships ${p.memberships} · avaliações ${p.avaliacoes} · objetos ${JSON.stringify(p.objetos)}`
      : `gravado ${o.saida}: divergências ${v.total} · corrida ${v.corrida} · memberships ${p.memberships} · tabelas ${p.tabelas} · pares ${p.pares}`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err instanceof Recusa ? err.message : `conta-a-conta: ERRO — ${err.message}`)
    process.exit(1)
  })
}
