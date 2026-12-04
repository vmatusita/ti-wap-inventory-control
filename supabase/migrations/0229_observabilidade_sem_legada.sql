-- =====================================================================================================================
-- 0229_observabilidade_sem_legada.sql — F69B (04/12/2026): a observabilidade lê o SISTEMA, não uma empresa
-- (EXPANSÃO, 6 de 6)
-- =====================================================================================================================
-- classe: ADITIVA (recriação de cinco funções por `create or replace`; nenhuma linha muda)
--
-- Cinco funções ainda decidiam pela empresa legada (fato 6 do PLAN-F69B; decisão 6):
--   · dev_checagens_integridade() e ultima_migracao_aplicada(): a guarda era e_dev_na(empresa_legada()) → passa a ser
--     e_plataforma() — o cargo dev é a plataforma. Mesma frase, mesmo SQLSTATE (42501).
--   · checagens_integridade_resumo() e ledger_de_migracoes(): a guarda era papel_na_empresa(empresa_legada()) is null →
--     passa a ser "a plataforma OU membro ativo de ALGUMA empresa". A conta do smoke (consulta ativa da WAP) continua
--     lendo (F55; a Parte B do saude.yml). O e_plataforma() explícito tira a dependência de ordem com a 0225.
--   · checagens_integridade_nucleo(): a peça 7 (operador_sem_filial) contava só a membership operadora da LEGADA → passa a
--     contar em TODA empresa. Com uma empresa, o mesmo número; as outras 12 peças ficam byte a byte.
-- Depois desta migration NENHUMA função de public CHAMA empresa_legada() (a catraca da F69B, a mesa e o catálogo); o
-- literal do uuid da WAP fica só em empresa_legada() e em empresas_com_modelo_de_termo() (permanente, decisão 7 do plano).
-- Nota para a F73: o resumo é do SISTEMA — com duas empresas, um membro de A veria os totais de B (só contagem, sem
-- amostra). Hoje, com uma empresa, é o mesmo número.
-- Quatro das cinco mudam de `search_path = public` para `''` (os corpos já são qualificados; o ledger já era '').
-- =====================================================================================================================

set lock_timeout = '2s';

create or replace function public.dev_checagens_integridade()
returns table(chave text, total bigint, amostra text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_plataforma() then
    raise exception 'Esta consulta é restrita ao cargo Desenvolvedor.' using errcode = '42501';
  end if;

  return query
  select n.chave, n.total, n.amostra from public.checagens_integridade_nucleo() n;
end;
$$;

comment on function public.dev_checagens_integridade() is
  'F69B (0229, era F22/0077 … F55/0138): as TREZE checagens de integridade só-leitura da área /dev, COM a amostra. O SQL mora em checagens_integridade_nucleo(); esta função é a guarda — só a PLATAFORMA (e_plataforma(); o cargo dev é a plataforma desde a F69B, sem a empresa legada). SECURITY DEFINER com a guarda na primeira linha do corpo.';
revoke all on function public.dev_checagens_integridade() from public, anon;
grant execute on function public.dev_checagens_integridade() to authenticated;

create or replace function public.ultima_migracao_aplicada()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  if not public.e_plataforma() then
    raise exception 'Esta consulta é restrita ao cargo Desenvolvedor.' using errcode = '42501';
  end if;
  select max(version) into v from supabase_migrations.schema_migrations;
  return v;
exception
  -- Banco onde a tabela de controle não existe (um Postgres cru do CI, por exemplo): a tela
  -- mostra "indisponível" em vez de quebrar.
  when undefined_table then return null;
end;
$$;

comment on function public.ultima_migracao_aplicada() is
  'F69B (0229, era F22/0077): a maior `version` de supabase_migrations.schema_migrations, para a tela /dev comparar o banco com a última migration do repositório. Só leitura, só a PLATAFORMA (e_plataforma(), sem a empresa legada). Devolve NULL se a tabela de controle não existir.';
revoke all on function public.ultima_migracao_aplicada() from public, anon;
grant execute on function public.ultima_migracao_aplicada() to authenticated;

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

  return query
  select n.chave, n.total from public.checagens_integridade_nucleo() n;
end;
$$;

comment on function public.checagens_integridade_resumo() is
  'F69B (0229, era F55/0138): as contagens das treze checagens de integridade — (chave, total), sem a coluna amostra — para a PLATAFORMA ou qualquer membro ATIVO de alguma empresa (sem a empresa legada). É o que o smoke agendado do .github/workflows/saude.yml lê uma vez por dia com uma conta de cargo consulta. Não devolve linha de dado nenhuma: a amostra fica só na função da /dev. Nota F73: é o resumo do SISTEMA — com duas empresas, ele junta as duas.';
revoke all on function public.checagens_integridade_resumo() from public, anon, authenticated, service_role;
grant execute on function public.checagens_integridade_resumo() to authenticated;

create or replace function public.ledger_de_migracoes()
returns table (versao text, nome text)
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
    select m.version, m.name
      from supabase_migrations.schema_migrations m
     order by m.version desc;
exception
  -- Espelha a 0077: banco sem a tabela de controle devolve ledger VAZIO, não erro.
  when undefined_table then
    return;
end;
$$;

comment on function public.ledger_de_migracoes() is
  'F69B (0229, era a reauditoria AE/0148): o ledger inteiro de supabase_migrations.schema_migrations (versao, nome), da versão mais nova para a mais antiga, para a PLATAFORMA ou qualquer membro ATIVO de alguma empresa (a mesma guarda de checagens_integridade_resumo(), sem a empresa legada). scripts/smoke/deriva-migrations.mjs compara com os arquivos de supabase/migrations/. Devolve zero linhas se a tabela de controle não existir.';
revoke all on function public.ledger_de_migracoes() from public, anon, authenticated, service_role;
grant execute on function public.ledger_de_migracoes() to authenticated;

create or replace function public.checagens_integridade_nucleo()
returns table(chave text, total bigint, amostra text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return query
  with d as (
    select a.patrimonio || ' / ' || coalesce(a.service_tag, '—') || ' (' || f.nome || ')' as item
      from public.ativos a
      join public.filiais f on f.id = a.filial_id
     where a.patrimonio is not null
     group by a.filial_id, f.nome, a.patrimonio, a.service_tag
    having count(*) > 1
  )
  select 'patrimonio_duplicado'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select a.patrimonio as item from public.ativos a join public.filiais f on f.id = a.filial_id where not f.ativo
  )
  select 'ativo_filial_inativa'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select t.arquivo_path as item from public.termos_gerados t
      left join storage.objects o on o.bucket_id = 'termos' and o.name = t.arquivo_path
     where o.id is null
  )
  select 'termo_sem_arquivo'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select p.id::text as item from public.profiles p left join auth.users u on u.id = p.id
     where u.id is null and p.excluido_em is null
  )
  select 'perfil_sem_conta'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select u.id::text as item from auth.users u left join public.profiles p on p.id = u.id where p.id is null
  )
  select 'conta_sem_perfil'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select pi.id::text as item from public.pendencias_item pi
      join public.movimentacoes m on m.id = pi.movimentacao_id
     where pi.resolvida_em is null
       and exists (select 1 from public.movimentacoes e where e.estorno_de = m.id)
  )
  select 'pendencia_de_estornada'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  -- F69B: o operador ATIVO sem filial é a MEMBERSHIP operadora, de QUALQUER empresa, sem vínculo (era: só a legada).
  return query
  with d as (
    select p.id::text as item
      from public.membros m
      join public.profiles p on p.id = m.profile_id
     where m.papel = 'operador' and m.ativo and p.excluido_em is null
       and not exists (select 1 from public.operador_filiais v where v.membro_id = m.id)
  )
  select 'operador_sem_filial'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select o.name as item from storage.objects o
     where o.bucket_id = 'termos'
       and not exists (select 1 from public.termos_gerados t where t.arquivo_path = o.name)
  )
  select 'arquivo_termo_orfao'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (select g.rotulo as item from public.v_conflitos_filiais_grupos g)
  select 'conflito_entre_filiais'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  return query
  with d as (
    select coalesce(nullif(btrim(a.patrimonio), ''), nullif(btrim(a.service_tag), ''), a.id::text)
           || ' (' || a.status::text || ')' as item
      from public.ativos a
     where not public.status_tem_detentor(a.status)
       and (a.colaborador_atual is not null or a.setor_atual is not null)
  )
  select 'detentor_em_estado_sem_dono'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  -- F41 (0127) — a 11ª. A reserva por chamado saiu da tela: só um `liberacao` com
  -- o MESMO chamado a fecha, e nenhuma tela emite isso. Uma reserva aberta aqui
  -- é uma unidade presa sem caminho de volta — a 0127 converteu as 5 que havia, e
  -- esta checagem existe para que não voltem em silêncio.
  return query
  with d as (
    select i.nome || ' · ' || f.nome || ' · chamado ' || l.chamado
           || ' (' || sum(case l.tipo::text when 'reserva'   then l.quantidade
                                            when 'liberacao' then -l.quantidade
                                            else 0 end)::text || ')' as item
      from public.lancamentos_item l
      join public.itens   i on i.id = l.item_id
      join public.filiais f on f.id = l.filial_id
     where l.chamado is not null
     group by i.nome, f.nome, l.chamado
    having sum(case l.tipo::text when 'reserva'   then l.quantidade
                                 when 'liberacao' then -l.quantidade
                                 else 0 end) > 0
  )
  select 'reserva_aberta'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  -- ---------------------------------------------------------------------------
  -- 12ª (F54) — BACKUP ÓRFÃO em `backups-import`
  -- ---------------------------------------------------------------------------
  -- Objeto no bucket dos backups que não corresponde a operação nenhuma. Duas
  -- populações caem aqui, e as duas merecem: o backup que subiu para uma operação
  -- que a RPC RECUSOU (a partir da F54 o import descarta o dele sozinho; o reset e
  -- o conflito abaixo do teto não descartam) e o resíduo histórico de antes de a
  -- trilha existir — medidos 10 em produção em 09/09/2026, todos de julho.
  --
  -- ⚠ O PREDICADO NÃO FILTRA POR PREFIXO, e isso é decisão, não descuido. Os 22
  -- objetos que existem hoje estão TODOS na forma histórica `<slug>/<carimbo>.json`;
  -- a forma atual (`import/filial-<id>/…`, F52) ainda não produziu nenhum. Um
  -- predicado que reconhecesse só a forma nova acusaria os 22 de uma vez, e um que
  -- listasse as duas nasceria desatualizado na terceira. A pergunta certa é "alguém
  -- registrou este caminho?", e ela é agnóstica de forma.
  --
  -- ⚠ AS CÓPIAS DE `.docx` (F54) NÃO SÃO ÓRFÃS, e reconhecê-las é a metade difícil.
  -- Elas moram em `<raiz>/termos/<arquivo>`, e a RAIZ é sempre um valor que a própria
  -- operação JÁ gravou, DENTRO da transação dela:
  --   · import, reset e conflito acima do teto → o `backup_path` sem o `.json`;
  --   · apagar ativo                           → `detalhe->>'ativo_id'` (RPC 0082);
  --   · conflito abaixo do teto                → o digest da seleção, recalculado a
  --     partir de `detalhe->'selecionados'` com as funções que a 0100 já criou.
  -- É por isso que a F54 não precisou de evento nem de manifesto novo: não há escrita
  -- posterior que possa falhar em silêncio e transformar cópia legítima em órfã.
  --
  -- ⚠ SÓ `bucket_id` e `name` de `storage.objects`. O `bootstrap-storage.sql` do CI é
  -- o recorte MÍNIMO e NÃO tem a coluna `metadata` — um predicado que a usasse passaria
  -- aqui e morreria no `banco-sem-docker`.
  --
  -- ⚠ `not exists`, nunca `not in`: um NULL no subselect faria o `not in` devolver NULL
  -- para toda linha, a contagem sairia ZERO, e a checagem estaria "verde" por não
  -- enxergar nada. É o modo de falha mais silencioso que uma checagem pode ter.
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
    select o.name as item
      from storage.objects o
     where o.bucket_id = 'backups-import'
       and not exists (select 1 from registrados r where r.caminho = o.name)
       and not exists (select 1 from copias c where c.name = o.name)
  )
  select 'backup_orfao'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;

  -- ---------------------------------------------------------------------------
  -- 13ª (F64, 0164) — KIT COM MOTIVO ÓRFÃO
  -- ---------------------------------------------------------------------------
  -- O motivo de um kit mora como TEXTO dentro do `payload` jsonb de `kits_modelos` (0043), fora
  -- do alcance de qualquer FK. O gatilho `kits_modelos_motivo_da_empresa` (esta migration) recusa
  -- o kit que ENTRA na orfandade; esta peça conta o que JÁ está nela: todo kit — ativo ou não, porque
  -- reativar um kit sem mexer no motivo não passa pelo gatilho — cujo motivo não existe em `motivos`
  -- NA EMPRESA DO KIT. "Tem motivo" é a régua do gatilho: `payload->>'motivo'` não nulo e não vazio
  -- depois de `btrim`; a comparação é pelo valor exato, que é o que o fluxo de aplicação compara.
  -- A amostra é o id do kit: nenhum código de motivo, nenhum nome.
  -- ⚠ Lê `kits_modelos.empresa_id` e `motivos.empresa_id` antes da F66 — leitura de INTEGRIDADE,
  -- não recorte: a exceção nominal de `k_leitura_integridade` (supabase/tests/catalogo_policies.sql).
  return query
  with d as (
    select k.id::text as item
      from public.kits_modelos k
     where btrim(coalesce(k.payload->>'motivo', '')) <> ''
       and not exists (
         select 1 from public.motivos m
          where m.codigo = k.payload->>'motivo'
            and m.empresa_id = k.empresa_id)
  )
  select 'kit_motivo_orfao'::text, count(*)::bigint,
         coalesce((array_agg(d.item order by d.item))[1:5], array[]::text[]) from d;
end;
$$;

comment on function public.checagens_integridade_nucleo() is
  'F69B (0229, era F64/0164 … F55/0138): o SQL das TREZE checagens de integridade, em UM lugar só. A F69B mudou SÓ a peça operador_sem_filial, que passa a contar a membership operadora ativa sem vínculo de QUALQUER empresa (era: só a legada); as outras doze, byte a byte. Não é alcançável de fora (revoke de public, anon, authenticated e service_role): quem a chama são as duas portas, dev_checagens_integridade() (a plataforma) e checagens_integridade_resumo() (a plataforma ou membro ativo). SQL FIXO por dentro.';
revoke all on function public.checagens_integridade_nucleo() from public, anon, authenticated, service_role;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   md5(prosrc) das cinco = o do arquivo; as 13 checagens (chave, total) iguais às de antes nos dois bancos; nenhuma função
--   de public chama empresa_legada() no código (o bloco da catraca em definer_sem_tenant.sql); a conta do smoke lê o resumo e
--   o ledger (a Parte B).
--
-- ROLLBACK (supabase/rollback/F69B-2-desfaz-expansao.sql, o bloco 0229 — o PRIMEIRO dela): os corpos, o `search_path` e os
-- comentários da 0186 (as quatro guardas), da 0196 (o núcleo) e os comentários da 0077/0138/0148/0164 de volta, por
-- `create or replace`; a ACL é preservada. Ordem: PLAN-F69B.md §8.
