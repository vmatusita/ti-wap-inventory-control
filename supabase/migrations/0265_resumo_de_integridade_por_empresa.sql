-- =====================================================================================================================
-- 0265_resumo_de_integridade_por_empresa.sql — F73 (11/12/2026): o resumo de integridade POR EMPRESA, e o alarme da rede
-- =====================================================================================================================
-- classe: ADITIVA (três funções novas e uma recriada com a MESMA forma; nenhuma linha muda)
--
-- Até a F72B, `checagens_integridade_resumo()` devolvia o resumo do SISTEMA a qualquer membro ativo (a "Nota F73" do
-- comentário da 0229): com duas empresas, o membro da B leria as contagens da A. A F73 (PLAN-F73 D11, D13) separa:
--
--   · `checagens_integridade_por_empresa()` — INTERNA: as treze checagens com a EMPRESA de cada achado — `(empresa,
--     chave, total)`, só as combinações com achado. A atribuição: o ativo, o termo, a pendência, o kit e o lançamento
--     pela `empresa_id` da linha; a membership operadora pela dela; o conflito entre filiais pela partição da view; a
--     reserva aberta agrupada também pela empresa; o backup órfão pela empresa do CAMINHO (`empresa_do_caminho_backup`)
--     quando ela existe, a forma sem empresa (a história de antes da F67B, toda da empresa de ORIGEM) pela de origem, e o
--     caminho de uma empresa que não existe mais sem empresa. Três checagens são do SISTEMA e saem com a empresa nula:
--     `perfil_sem_conta`, `conta_sem_perfil` e `arquivo_termo_orfao` (o `.docx` sem linha não tem empresa). O mesmo SQL
--     da `0229`, com a empresa ao lado — o roteiro `f73_rede.sql` confere a soma por chave contra o núcleo.
--   · `checagens_integridade_resumo()` — a MESMA forma `(chave, total)`, as mesmas treze chaves, na ordem do núcleo: a
--     PLATAFORMA continua lendo o núcleo (o sistema inteiro); o MEMBRO lê a soma das SUAS empresas, mais as três do
--     sistema (números sem dado de empresa nenhuma). Com uma empresa só, o membro dela lê o mesmo que lia — a linha
--     travada da Parte B não muda.
--   · `idade_dos_snapshots()` — para o alarme: o último snapshot de CADA empresa (só a data; nem o id, nem o nome), para a
--     Parte B do saude.yml acusar a empresa sem snapshot há mais de 8 dias (a régua de 192 h, PLAN-F73 D13).
--   · `quantas_empresas()` — quantas empresas o sistema tem: o canário compara com o número de sessões dele (dormente
--     com uma empresa, vermelho se houver empresa sem sessão). Só o número.
--
-- As três de leitura do membro: guarda `e_plataforma()` ou membro ativo ANTES de qualquer leitura (42501), EXECUTE só
-- `authenticated`. A interna, sem EXECUTE para ninguém.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.checagens_integridade_por_empresa()
returns table (empresa uuid, chave text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_origem uuid;
begin
  select o.id into v_origem from public.empresas o order by o.created_at, o.id limit 1;

  return query
  with d as (
    select a.empresa_id as e
      from public.ativos a
      join public.filiais f on f.id = a.filial_id
     where a.patrimonio is not null
     group by a.empresa_id, a.filial_id, f.nome, a.patrimonio, a.service_tag
    having count(*) > 1
  )
  select d.e, 'patrimonio_duplicado'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select a.empresa_id as e from public.ativos a join public.filiais f on f.id = a.filial_id where not f.ativo
  )
  select d.e, 'ativo_filial_inativa'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select t.empresa_id as e from public.termos_gerados t
      left join storage.objects o on o.bucket_id = 'termos' and o.name = t.arquivo_path
     where o.id is null
  )
  select d.e, 'termo_sem_arquivo'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select p.id from public.profiles p left join auth.users u on u.id = p.id
     where u.id is null and p.excluido_em is null
  )
  select null::uuid, 'perfil_sem_conta'::text, count(*)::bigint from d having count(*) > 0;

  return query
  with d as (
    select u.id from auth.users u left join public.profiles p on p.id = u.id where p.id is null
  )
  select null::uuid, 'conta_sem_perfil'::text, count(*)::bigint from d having count(*) > 0;

  return query
  with d as (
    select pi.empresa_id as e from public.pendencias_item pi
      join public.movimentacoes m on m.id = pi.movimentacao_id
     where pi.resolvida_em is null
       and exists (select 1 from public.movimentacoes x where x.estorno_de = m.id)
  )
  select d.e, 'pendencia_de_estornada'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select m.empresa_id as e
      from public.membros m
      join public.profiles p on p.id = m.profile_id
     where m.papel = 'operador' and m.ativo and p.excluido_em is null
       and not exists (select 1 from public.operador_filiais v where v.membro_id = m.id)
  )
  select d.e, 'operador_sem_filial'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select o.name from storage.objects o
     where o.bucket_id = 'termos'
       and not exists (select 1 from public.termos_gerados t where t.arquivo_path = o.name)
  )
  select null::uuid, 'arquivo_termo_orfao'::text, count(*)::bigint from d having count(*) > 0;

  return query
  with d as (select g.empresa as e from public.v_conflitos_filiais_grupos g)
  select d.e, 'conflito_entre_filiais'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select a.empresa_id as e
      from public.ativos a
     where not public.status_tem_detentor(a.status)
       and (a.colaborador_atual is not null or a.setor_atual is not null)
  )
  select d.e, 'detentor_em_estado_sem_dono'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select l.empresa_id as e
      from public.lancamentos_item l
      join public.itens   i on i.id = l.item_id
      join public.filiais f on f.id = l.filial_id
     where l.chamado is not null
     group by l.empresa_id, i.nome, f.nome, l.chamado
    having sum(case l.tipo::text when 'reserva'   then l.quantidade
                                 when 'liberacao' then -l.quantidade
                                 else 0 end) > 0
  )
  select d.e, 'reserva_aberta'::text, count(*)::bigint from d group by d.e;

  -- o backup órfão: os MESMOS registrados e cópias da 0229, byte a byte; a empresa vem do caminho
  return query
  with registrados as (
    select l.backup_path as caminho
      from public.import_logs l
     where l.backup_path is not null
    union
    select e.detalhe->>'backup_path'
      from public.eventos_admin e
     where nullif(e.detalhe->>'backup_path', '') is not null
  ),
  copias as (
    select o.name
      from storage.objects o
     where o.bucket_id = 'backups-import'
       and o.name ~ '/termos/[^/]+$'
       and (
         exists (
           select 1 from registrados r
            where r.caminho = regexp_replace(o.name, '/termos/[^/]+$', '.json')
         )
         -- a forma ANTIGA do apagar ativo: ativo/<id>/termos/ (os antigos ficam para sempre — decisão 16/11-1)
         or exists (
           select 1 from public.eventos_admin ea
            where ea.acao = 'ativo_apagado'
              and 'ativo/' || (ea.detalhe->>'ativo_id') || '/'
                  = substring(o.name from '^(ativo/[0-9a-fA-F-]{36}/)termos/')
         )
         -- F67B: a forma NOVA do apagar ativo: ativo/empresa-<uuid>/<id>/termos/ — pelo id do ativo do evento (a empresa
         -- do caminho é a da policy de escrita, que só deixa o admin daquela empresa gravar sob ela)
         or exists (
           select 1 from public.eventos_admin ea
            where ea.acao = 'ativo_apagado'
              and (ea.detalhe->>'ativo_id')
                  = substring(o.name from '^ativo/empresa-[0-9a-f-]{36}/([0-9a-fA-F-]{36})/termos/')
         )
         -- a forma ANTIGA do conflito: conflito/<digest>/termos/ — o prefixo antigo CONGELADO como literal (a função
         -- antiga, sem empresa, sai na contração; a forma antiga não muda nunca mais)
         or exists (
           select 1 from public.eventos_admin ea
            where ea.acao = 'conflito_filiais_resolvido'
              and jsonb_typeof(ea.detalhe->'selecionados') = 'array'
              and 'conflito/'
                  || public.digest_selecao_conflito(
                       array(select (x->>'ativo_id')::uuid
                               from jsonb_array_elements(ea.detalhe->'selecionados') x)) || '/'
                  = substring(o.name from '^(conflito/[0-9a-f]{32}/)termos/')
         )
         -- F67B: a forma NOVA do conflito: conflito/empresa-<uuid>/<digest>/termos/ — pelo digest da seleção do evento
         or exists (
           select 1 from public.eventos_admin ea
            where ea.acao = 'conflito_filiais_resolvido'
              and jsonb_typeof(ea.detalhe->'selecionados') = 'array'
              and public.digest_selecao_conflito(
                    array(select (x->>'ativo_id')::uuid
                            from jsonb_array_elements(ea.detalhe->'selecionados') x))
                  = substring(o.name from '^conflito/empresa-[0-9a-f-]{36}/([0-9a-f]{32})/termos/')
         )
         -- F67B: a raiz da ferramenta de órfão (orfao/<carimbo>/termos/), reconhecida pela trilha que a RPC grava ANTES
         -- da cópia (registrar_limpeza_termos_sem_linha)
         or exists (
           select 1 from public.eventos_admin ea
            where ea.acao = 'termos_sem_linha_limpos'
              and (ea.detalhe->>'raiz') || '/' = substring(o.name from '^(orfao/[^/]+/)termos/')
         )
       )
  ),
  d as (
    select case
             when public.empresa_do_caminho_backup(o.name) is null then v_origem
             when exists (select 1 from public.empresas x where x.id = public.empresa_do_caminho_backup(o.name))
               then public.empresa_do_caminho_backup(o.name)
           end as e
      from storage.objects o
     where o.bucket_id = 'backups-import'
       and not exists (select 1 from registrados r where r.caminho = o.name)
       and not exists (select 1 from copias c where c.name = o.name)
  )
  select d.e, 'backup_orfao'::text, count(*)::bigint from d group by d.e;

  return query
  with d as (
    select k.empresa_id as e
      from public.kits_modelos k
     where btrim(coalesce(k.payload->>'motivo', '')) <> ''
       and not exists (
         select 1 from public.motivos m
          where m.codigo = k.payload->>'motivo'
            and m.empresa_id = k.empresa_id)
  )
  select d.e, 'kit_motivo_orfao'::text, count(*)::bigint from d group by d.e;
end;
$$;

comment on function public.checagens_integridade_por_empresa() is
  'F73 (0265): INTERNA — as treze checagens de integridade com a EMPRESA de cada achado, (empresa, chave, total), só as combinações com achado. O mesmo SQL de checagens_integridade_nucleo() (0229) com a empresa ao lado; perfil_sem_conta, conta_sem_perfil e arquivo_termo_orfao são do sistema (empresa nula); o backup órfão vai para a empresa do caminho, a forma sem empresa para a de origem e a de empresa que não existe mais para nula. A soma por chave é conferida contra o núcleo (supabase/tests/f73_rede.sql). Sem EXECUTE para ninguém.';
revoke all on function public.checagens_integridade_por_empresa() from public, anon, authenticated, service_role;

create or replace function public.checagens_integridade_resumo()
returns table(chave text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then
    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';
  end if;

  if public.e_plataforma() then
    return query
    select n.chave, n.total from public.checagens_integridade_nucleo() n;
    return;
  end if;

  return query
  with k (ordem, chave, sistema) as (
    values ( 1, 'patrimonio_duplicado',        false),
           ( 2, 'ativo_filial_inativa',        false),
           ( 3, 'termo_sem_arquivo',           false),
           ( 4, 'perfil_sem_conta',            true),
           ( 5, 'conta_sem_perfil',            true),
           ( 6, 'pendencia_de_estornada',      false),
           ( 7, 'operador_sem_filial',         false),
           ( 8, 'arquivo_termo_orfao',         true),
           ( 9, 'conflito_entre_filiais',      false),
           (10, 'detentor_em_estado_sem_dono', false),
           (11, 'reserva_aberta',              false),
           (12, 'backup_orfao',                false),
           (13, 'kit_motivo_orfao',            false)
  ),
  minhas as (select u.id from public.empresas_do_membro() as u (id)),
  p as (select q.empresa, q.chave, q.total from public.checagens_integridade_por_empresa() q)
  select k.chave,
         coalesce(sum(p.total) filter (where (k.sistema and p.empresa is null)
                                          or (not k.sistema and p.empresa in (select minhas.id from minhas))), 0)::bigint
    from k
    left join p on p.chave = k.chave
   group by k.ordem, k.chave
   order by k.ordem;
end;
$$;

comment on function public.checagens_integridade_resumo() is
  'F73 (0265, era F69B/0229): as contagens das treze checagens de integridade — (chave, total), sem amostra, as mesmas treze chaves na ordem do núcleo. A PLATAFORMA lê o sistema inteiro (checagens_integridade_nucleo); o MEMBRO ativo lê a soma das SUAS empresas (checagens_integridade_por_empresa) mais as três do sistema (perfil_sem_conta, conta_sem_perfil, arquivo_termo_orfao — números sem dado de empresa). Com uma empresa só, o membro dela lê o mesmo que lia. É o que o smoke agendado do .github/workflows/saude.yml lê com a conta de cargo consulta, e o canário lê com a sessão de cada empresa.';
revoke all on function public.checagens_integridade_resumo() from public, anon, authenticated, service_role;
grant execute on function public.checagens_integridade_resumo() to authenticated;

create function public.idade_dos_snapshots()
returns table (ultimo timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then
    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';
  end if;
  return query
  select max(s.criado_em)
    from public.empresas e
    left join public.snapshots_empresa s on s.empresa_ref = e.id
   group by e.id
   order by max(s.criado_em) nulls first;
end;
$$;

comment on function public.idade_dos_snapshots() is
  'F73 (0265): para o ALARME — a data do último snapshot de CADA empresa (nula se nenhum), sem id nem nome, da mais velha para a mais nova. A Parte B do saude.yml acusa a empresa sem snapshot há mais de 192 h (8 dias). Plataforma ou membro ativo; 42501 antes de qualquer leitura.';
revoke all on function public.idade_dos_snapshots() from public, anon, authenticated, service_role;
grant execute on function public.idade_dos_snapshots() to authenticated;

create function public.quantas_empresas()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.e_plataforma() or exists (select 1 from public.empresas_do_membro())) then
    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';
  end if;
  return (select count(*)::integer from public.empresas e);
end;
$$;

comment on function public.quantas_empresas() is
  'F73 (0265): quantas empresas o sistema tem — só o número. O canário da Parte B compara com o número de sessões dele: dormente com uma empresa, vermelho com empresa sem sessão. Plataforma ou membro ativo; 42501 antes de qualquer leitura.';
revoke all on function public.quantas_empresas() from public, anon, authenticated, service_role;
grant execute on function public.quantas_empresas() to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as quatro funções, definer, search_path = ''; EXECUTE: nenhum na interna, authenticated nas três de leitura;
--   md5(prosrc) = o do arquivo; com a conta do smoke (membro consulta da WAP), checagens_integridade_resumo() devolve as
--   MESMAS treze linhas (chave, total) que devolvia antes do apply (a linha travada da Parte B); a soma por chave de
--   checagens_integridade_por_empresa() = o total do núcleo (reserva_aberta ≥, se dois nomes de item/filial colidirem
--   entre empresas).
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0265 — o PRIMEIRO): checagens_integridade_resumo() de volta ao
-- corpo, ao comentário e ao EXECUTE da 0229 (o resumo do sistema); depois
--   drop function if exists public.quantas_empresas(); drop function if exists public.idade_dos_snapshots();
--   drop function if exists public.checagens_integridade_por_empresa();
