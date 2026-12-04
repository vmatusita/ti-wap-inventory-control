-- =====================================================================================================================
-- F69B-2-desfaz-expansao.sql — o rollback da EXPANSÃO da F69B (0229 → 0224, nesta ordem).
-- =====================================================================================================================
-- Devolve o corpo, o search_path e o comentário VIGENTES ANTES DA 0224 de cada uma das 16 funções que a expansão recriou —
-- GERADO dos arquivos (o corpo vigente de cada função na cadeia até a 0223), nunca transcrito; rollback-f69b.test.ts
-- confere byte a byte. create or replace preserva a ACL; existe_outro_admin_ativo volta por DROP + CREATE com o DEFAULT
-- NULL e a ACL da 0132 (revoke dos quatro papéis).
--
-- A ORDEM (PLAN-F69B.md §8): DEPOIS do F69B-1-desfaz-contracao.sql e do revert do app, se a contração estava aplicada; só
-- com a expansão, depois do revert do app. ANTES do F69-desfaz.sql. IDEMPOTENTE: cada comando é create or replace (e o
-- DROP + CREATE da trava refaz o mesmo estado).
--
-- A GUARDA DO TOPO: a e_plataforma() da 0154 e o piso/os conjuntos da 0157/0188 exigem a MEMBERSHIP da plataforma. Se uma
-- conta de plataforma_admins com o perfil vivo estiver sem membership ativa na empresa legada (a parte 1 não rodou, ou os
-- pares sumiram), este arquivo RECUSA — devolver esses corpos trancaria a plataforma fora do sistema.
-- =====================================================================================================================

set lock_timeout = '2s';

do $f69b_desfaz2$
begin
  -- A ORDEM contra o F69-desfaz (revisão adversarial de 04/12, contracao-3): este arquivo devolve, entre outros, os corpos da
  -- F69 de perfis_de_colegas e vincular_conta; rodado DEPOIS do F69-desfaz.sql (que os derruba), ele os ressuscitaria órfãos
  -- (sem empresa_dominios), fora da impressão de antes da 0218. Sem perfis_de_colegas() no catálogo, o F69-desfaz já rodou.
  if to_regprocedure('public.perfis_de_colegas()') is null then
    raise exception 'F69B_DESFAZ_2: o F69-desfaz.sql já rodou neste banco — o F69B-2 vem ANTES dele, nunca depois. Nada foi desfeito.';
  end if;
  if exists (select 1
               from public.plataforma_admins pa
               join public.profiles p on p.id = pa.profile_id
              where p.excluido_em is null
                and not exists (select 1 from public.membros m
                                 where m.profile_id = pa.profile_id
                                   and m.empresa_id = public.empresa_legada()
                                   and m.ativo)) then
    raise exception 'F69B_DESFAZ_2: há conta da plataforma SEM membership ativa na empresa legada — rode antes o F69B-1-desfaz-contracao.sql (ele devolve as memberships de backups_migration). Nada foi desfeito.';
  end if;
end
$f69b_desfaz2$;

-- ---------- 0229 → a 0186 (as quatro guardas) e a 0196 (o núcleo)
create or replace function public.dev_checagens_integridade()
returns table(chave text, total bigint, amostra text[])
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.e_dev_na(public.empresa_legada()) then
    raise exception 'Esta consulta é restrita ao cargo Desenvolvedor.' using errcode = '42501';
  end if;

  return query
  select n.chave, n.total, n.amostra from public.checagens_integridade_nucleo() n;
end;
$$;

comment on function public.dev_checagens_integridade() is
  'F22 (0077), ampliada na 0085, 0095, 0098, 0110, 0127 e 0136, e DECOMPOSTA na 0138 (F55): as DOZE checagens de integridade só-leitura da área /dev. Desde a 0138 o SQL delas mora em checagens_integridade_nucleo(), e esta função é a guarda e_dev() sobre ele — mesma assinatura, mesmo resultado, as doze peças byte a byte. A decomposição existe porque o alarme agendado precisa das CONTAGENS sem ser dev, e um resumo que chamasse esta função por dentro recusaria: security definer troca o current_user, não o JWT que e_dev() lê. SECURITY DEFINER com a guarda na primeira linha do corpo, como sempre foi.';

create or replace function public.ultima_migracao_aplicada()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v text;
begin
  if not public.e_dev_na(public.empresa_legada()) then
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
  'F22 (/dev): a maior `version` de supabase_migrations.schema_migrations, para a tela comparar o banco com a última migration do repositório. Só leitura, restrita ao cargo dev. Devolve NULL se a tabela de controle não existir.';

create or replace function public.checagens_integridade_resumo()
returns table(chave text, total bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.papel_na_empresa(public.empresa_legada()) is null then
    raise exception 'Esta consulta exige uma conta ativa.' using errcode = '42501';
  end if;

  return query
  select n.chave, n.total from public.checagens_integridade_nucleo() n;
end;
$$;

comment on function public.checagens_integridade_resumo() is
  'F55 (0138): as contagens das doze checagens de integridade — (chave, total), sem a coluna amostra — para QUALQUER conta logada e ativa (papel_atual() is not null, o piso de leitura da 0070/0073). É o que o smoke agendado do .github/workflows/saude.yml lê uma vez por dia com uma conta de cargo consulta, para comparar com a linha de base versionada e abrir issue de alarme quando uma checagem passa dela. Não devolve linha de dado nenhuma: a amostra, que carrega patrimônio e nome, fica só na função da /dev. Divergência declarada da ficha do PLANO-MULTIEMPRESA, que previa e_admin() — decisão do Johnny de 10/09/2026.';

create or replace function public.ledger_de_migracoes()
returns table (versao text, nome text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.papel_na_empresa(public.empresa_legada()) is null then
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
  'Reauditoria 18/09/2026 (item AE, 0148): o ledger inteiro de supabase_migrations.schema_migrations (versao, nome), da versão mais nova para a mais antiga, para QUALQUER conta logada e ativa (papel_atual() is not null, o mesmo piso de checagens_integridade_resumo()). scripts/smoke/deriva-migrations.mjs compara com os arquivos de supabase/migrations/ pelo contrato de base fixa (da 0146 em diante, todo arquivo tem de estar no ledger pelo nome, e toda linha aplicada depois da 0146 tem de ter arquivo). Devolve zero linhas se a tabela de controle não existir.';

create or replace function public.checagens_integridade_nucleo()
returns table(chave text, total bigint, amostra text[])
language plpgsql
stable
security definer
set search_path = public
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

  -- F62: o operador ATIVO sem filial é a MEMBERSHIP operadora da empresa legada sem vínculo.
  return query
  with d as (
    select p.id::text as item
      from public.membros m
      join public.profiles p on p.id = m.profile_id
     where m.empresa_id = public.empresa_legada()
       and m.papel = 'operador' and m.ativo and p.excluido_em is null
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
  'F64 (0164, 23/09/2026 — era F62/0158, F55/0138): o SQL das TREZE checagens de integridade, em UM lugar só. A F64 acrescentou SÓ a 13ª, kit_motivo_orfao (o kit, ativo ou não, cujo motivo não existe em motivos na empresa do kit; amostra = o id do kit) — as doze de antes estão byte a byte como na 0158. Não é alcançável de fora (revoke de public, anon, authenticated e service_role): quem a chama são as duas portas, dev_checagens_integridade() (guarda e_dev) e checagens_integridade_resumo() (guarda papel_atual is not null). SQL FIXO por dentro.';

-- ---------- 0228 → a 0189 (exigir_gestao_de), a 0220 (vincular_conta) e a 0158 (profiles_guarda_dev)
create or replace function public.exigir_gestao_de(p_empresa uuid, p_alvo uuid, p_papel_pedido public.papel_usuario)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_papel_alvo public.papel_usuario;
  v_toca_dev   boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Operador não autenticado.' using errcode = '42501';
  end if;

  if p_empresa is null then
    raise exception 'Informe a empresa da operação.' using errcode = '42501';
  end if;

  -- Autoproteção: vale para TODOS os cargos, dev incluído.
  if p_alvo = (select auth.uid()) then
    raise exception 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.'
      using errcode = '42501';
  end if;

  -- O alvo existe? (alguma membership, em qualquer empresa)
  if not exists (select 1 from public.membros m where m.profile_id = p_alvo) then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  -- PERTENCIMENTO antes da patente: o alvo é desta empresa.
  if not public.mesmo_escopo_de_gestao(p_empresa, p_alvo) then
    raise exception 'Este usuário não pertence a esta empresa.' using errcode = '42501';
  end if;

  select m.papel into v_papel_alvo
    from public.membros m
   where m.profile_id = p_alvo
     and m.empresa_id = p_empresa;

  v_toca_dev := (v_papel_alvo = 'dev') or (p_papel_pedido = 'dev');

  if v_toca_dev then
    if not public.e_dev_na(p_empresa) then
      raise exception 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.'
        using errcode = '42501';
    end if;
  else
    if not public.e_admin_na(p_empresa) then
      raise exception 'Esta ação é restrita a administradores.'
        using errcode = '42501';
    end if;
  end if;
end;
$$;

comment on function public.exigir_gestao_de(uuid, uuid, public.papel_usuario) is
  'F67 (0189): guarda comum das RPCs de conta POR EMPRESA. 42501 sem sessão, sem empresa, sobre si mesmo, alvo de OUTRA empresa, alvo dev (ou cargo pedido dev) sem dev NAQUELA empresa, ou sem nível administrador NAQUELA empresa. P0002 se o alvo não tem conta. Fechada.';

create or replace function public.vincular_conta(p_empresa uuid, p_alvo uuid, p_papel public.papel_usuario, p_filiais smallint[])
returns table (tinha_vinculo_ativo boolean, tem_vinculo_ativo boolean, tem_outra_empresa boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_email   text;
  v_criada  timestamptz;
  v_ultimo  timestamptz;
  v_perfil  timestamptz;
  v_membro  uuid;
  v_papel   public.papel_usuario;
  v_ativo   boolean;
  v_nasceu  timestamptz;
  v_tinha   boolean;
  v_outra   boolean;
  v_janela  text := current_setting('estoque.gestao_usuarios', true);
begin
  -- 1) as guardas, ANTES de qualquer efeito
  if v_uid is null then
    raise exception 'Operador não autenticado.' using errcode = '42501';
  end if;
  if p_empresa is null or not exists (select 1 from public.empresas e where e.id = p_empresa) then
    raise exception 'Informe a empresa da operação.' using errcode = '42501';
  end if;
  if not public.e_admin_na(p_empresa) then
    raise exception 'Esta ação é restrita a administradores da empresa.' using errcode = '42501';
  end if;
  if p_alvo is null or p_alvo = v_uid then
    raise exception 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.' using errcode = '42501';
  end if;
  if p_papel is null then
    raise exception 'Informe o cargo.' using errcode = '22023';
  end if;
  if p_papel = 'dev' and not public.e_dev_na(p_empresa) then
    raise exception 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.' using errcode = '42501';
  end if;

  -- 2) a trava por CONTA (a mesma de definir_situacao_na_empresa): o "tinha" lido sem corrida
  perform pg_advisory_xact_lock(hashtext('conta_vinculos'), hashtext(p_alvo::text));

  -- 3) a conta e o perfil
  select u.email, u.created_at, u.last_sign_in_at into v_email, v_criada, v_ultimo
    from auth.users u where u.id = p_alvo;
  if not found then
    raise exception 'Conta não encontrada.' using errcode = 'P0002';
  end if;
  select p.created_at into v_perfil from public.profiles p where p.id = p_alvo and p.excluido_em is null;
  if not found then
    raise exception 'Usuário não encontrado (ou já apagado).' using errcode = 'P0002';
  end if;
  -- a conta da PLATAFORMA: só a plataforma a vincula (a regra do convite, no banco)
  if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) and not public.e_plataforma() then
    raise exception 'Esta conta é da plataforma: só a plataforma pode vinculá-la a uma empresa.' using errcode = '42501';
  end if;

  -- 4) o domínio DESTA empresa (nunca a união das empresas)
  if not exists (select 1 from public.empresa_dominios d
                  where d.empresa_id = p_empresa and public.email_casa_dominio(v_email, d.dominio)) then
    raise exception 'O e-mail desta conta não é de um domínio aceito por esta empresa.' using errcode = '22023';
  end if;

  -- 5) as filiais são desta empresa
  if exists (select 1 from unnest(coalesce(p_filiais, '{}'::smallint[])) as f (id)
              where not exists (select 1 from public.filiais x where x.id = f.id and x.empresa_id = p_empresa)) then
    raise exception 'Uma das filiais informadas não é desta empresa.' using errcode = '42501';
  end if;

  -- 6) o "tinha": algum vínculo ATIVO, em qualquer empresa, com o perfil vivo; e se a conta é também de OUTRA empresa
  v_tinha := exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id
                      where m.profile_id = p_alvo and m.ativo and p.excluido_em is null);
  v_outra := exists (select 1 from public.membros o where o.profile_id = p_alvo and o.empresa_id <> p_empresa);

  -- 7) a membership nesta empresa
  select m.id, m.papel, m.ativo, m.created_at into v_membro, v_papel, v_ativo, v_nasceu
    from public.membros m where m.empresa_id = p_empresa and m.profile_id = p_alvo;
  if v_membro is not null then
    -- só a "membership do gatilho" (a janela entre a expansão e a contração) recebe o cargo do convite: nasceu com o
    -- perfil (o mesmo now()), operador, ativa, sem vínculo de filial, de conta nova que nunca entrou
    if not (v_nasceu = v_perfil and v_papel = 'operador' and v_ativo and v_ultimo is null
            and v_criada > now() - interval '10 minutes'
            and not exists (select 1 from public.operador_filiais vf where vf.membro_id = v_membro)) then
      raise exception 'Esta pessoa já tem acesso a esta empresa. Para mudar o cargo ou as filiais, use "Editar" na lista de usuários.'
        using errcode = '23505';
    end if;
    perform public.definir_papel_usuario(p_empresa, p_alvo, p_papel);
  else
    perform set_config('estoque.gestao_usuarios', 'on', true);
    insert into public.membros (empresa_id, profile_id, papel, ativo) values (p_empresa, p_alvo, p_papel, true);
    perform set_config('estoque.gestao_usuarios', coalesce(v_janela, ''), true);
  end if;

  -- 8) os vínculos de filial, pela regra de hoje
  perform public.definir_vinculos_usuario(p_empresa, p_alvo, coalesce(p_filiais, '{}'::smallint[]));

  return query select v_tinha, true, v_outra;
end $$;

comment on function public.vincular_conta(uuid, uuid, public.papel_usuario, smallint[]) is
  'F69 (0220): cria a membership NA EMPRESA DO CONVITE (cargo + filiais), com a sessão de quem convida. Guarda: e_admin_na(p_empresa); dev só com e_dev_na; nunca o próprio; a conta da plataforma só pela plataforma (42501); o e-mail casa com um domínio DESTA empresa (22023); filiais desta empresa (42501). Membership já existente: só a do gatilho da janela (nascida com o perfil, operador, ativa, sem vínculo, conta nova que nunca entrou) recebe o cargo; qualquer outra → 23505. Devolve (tinha_vinculo_ativo, tem_vinculo_ativo, tem_outra_empresa) sob a trava por conta — o app só tira o ban do Auth quando não tinha, e não gera link quando a conta é também de outra empresa.';

create or replace function public.profiles_guarda_dev()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_oficial boolean := coalesce(current_setting('estoque.gestao_usuarios', true), '') = 'on';
  v_era_dev boolean;
begin
  if v_oficial then
    -- F62: a janela de gestão aberta é o caminho das RPCs — e as de HOJE gravam `membros`.
    -- Quem grava a coluna CONGELADA com ela aberta é uma RPC ANTIGA que estava em voo no
    -- apply da 0158 (bloqueada pela trava da recópia, ela retoma DEPOIS do commit). Sem esta
    -- recusa, a troca de cargo cairia na coluna que ninguém mais lê e a tela diria "feito".
    -- Escrever nela de propósito (o rollback, uma fixture de teste) pede a marca própria.
    if tg_op = 'UPDATE'
       and (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo)
       and coalesce(current_setting('estoque.cargo_congelado', true), '') <> 'on' then
      raise exception 'O cargo e o status moram em membros desde a F62: esta alteração chegou pela versão antiga do sistema e NÃO foi gravada. Atualize a página e refaça.'
        using errcode = '55000';
    end if;
    -- Caminho oficial (as RPCs de gestão, que já checaram e_dev()/e_admin() por dentro).
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'INSERT' then
    -- Nascer já `dev`. O trigger handle_new_user insere com o default 'operador', então este
    -- ramo só barra quem tenta plantar um dev direto na tabela.
    if new.papel = 'dev' then
      raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- F62: "é dev?" olha a coluna congelada E a membership (a fonte viva desde a 0158) —
  -- uma conta promovida a dev depois da F62 tem profiles.papel no cargo antigo.
  v_era_dev := old.papel = 'dev'
               or exists (select 1 from public.membros m
                           where m.profile_id = old.id and m.papel = 'dev');

  if tg_op = 'DELETE' then
    -- Apagar a LINHA de um dev. (O "apagar usuário" do produto NÃO faz isto: ele arquiva.)
    if v_era_dev then
      raise exception 'Só um desenvolvedor pode apagar o perfil de um desenvolvedor.'
        using errcode = '42501';
    end if;
    return old;
  end if;

  -- UPDATE. Qualquer outra edição passa (inclusive o próprio dev corrigindo primeiro_nome/
  -- sobrenome pela policy "atualiza proprio perfil").
  if v_era_dev
     and (new.papel       is distinct from old.papel
       or new.ativo       is distinct from old.ativo
       or new.excluido_em is distinct from old.excluido_em) then
    raise exception 'Este usuário é um desenvolvedor: só outro desenvolvedor pode alterar o cargo, desativar ou apagar esta conta.'
      using errcode = '42501';
  end if;

  if new.papel = 'dev' and old.papel is distinct from new.papel then
    raise exception 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.profiles_guarda_dev() is
  'F62 (era F22): REDE FINAL da proteção do cargo dev em profiles — a EXCEÇÃO NOMEADA da varredura do cargo congelado. Recusa, para QUALQUER caminho que não seja o oficial (inclusive o service role), (a) mudar papel/ativo (congelados) ou excluido_em de um dev, (b) conceder o cargo dev na coluna congelada e (c) apagar a linha de um dev. "É dev" = a coluna congelada OU uma membership dev (a fonte viva desde a 0158). E no caminho oficial (a janela de gestão aberta) recusa com 55000 mudar papel/ativo sem a marca estoque.cargo_congelado — a RPC antiga em voo no apply da F62 falha em vez de gravar em silêncio na coluna que ninguém lê. O espelho em membros é membros_guarda_dev (0153).';

-- ---------- 0227 → a 0189 (a trava com o DEFAULT NULL e a empresa legada)
drop function if exists public.existe_outro_admin_ativo(uuid, uuid);

create or replace function public.existe_outro_admin_ativo(p_excluindo uuid, p_escopo uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.membros m
      join public.profiles p on p.id = m.profile_id
     where m.empresa_id = coalesce(p_escopo, public.empresa_legada())
       and m.papel in ('dev', 'admin')
       and m.ativo
       and p.excluido_em is null
       and m.profile_id <> p_excluindo
  )
$$;

revoke all on function public.existe_outro_admin_ativo(uuid, uuid) from public, anon, authenticated, service_role;

comment on function public.existe_outro_admin_ativo(uuid, uuid) is
  'F67 (era F62/F52): sobra outra membership de nível administrador (dev ou admin) ativa, com conta não apagada, NA EMPRESA p_escopo, além da pessoa informada? dev conta. p_escopo NULL = a empresa legada (o chamador antigo, até a contração).';

-- ---------- 0226 → a 0221
create or replace function public.perfis_de_colegas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.profile_id
    from public.membros m
   where m.empresa_id in (select public.empresas_do_membro())
$$;

comment on function public.perfis_de_colegas() is
  'F69 (0221): os perfis que quem pede pode LER — os COLEGAS: quem tem membership (de qualquer situação) numa empresa em que quem pede é membro ativo (empresas_do_membro()). Vazio para quem não é membro ativo de nada. O conjunto da policy "leitura operador" de profiles, içado (F59).';

-- ---------- 0225 → a 0188 (o piso) e a 0157 (os quatro conjuntos)
create or replace function public.papel_atual()
returns public.papel_usuario
language sql
stable
security definer
set search_path = public
as $$
  select m.papel
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
   order by case m.papel
              when 'dev'      then 0
              when 'admin'    then 1
              when 'operador' then 2
              else 3
            end
   limit 1
$$;

comment on function public.papel_atual() is
  'F67 (era F62/F22/F21): o PISO — o cargo MAIS FORTE de quem chama entre as memberships ATIVAS (conta não arquivada), ou NULL sem sessão, sem membership ativa ou com a conta apagada. Só vale como piso de policy, em conjunção com o recorte do MESMO cargo (empresas_do_membro); o cargo NUMA empresa é papel_na_empresa(p_empresa). Desativação e exclusão valem no request seguinte.';

create or replace function public.empresas_do_membro()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
$$;

comment on function public.empresas_do_membro() is
  'F62 (0157): o recorte de LEITURA — as empresas em que o chamador é membro ATIVO (perfil não arquivado). Forma-alvo da MATRIZ (R-ACC-68): setof, sem parâmetro, definer, search_path vazio. Consumo içado: empresa_id = any (array (select public.empresas_do_membro())). Sem consumidor até a F66.';

create or replace function public.empresas_de_escrita()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
     and m.papel in ('dev', 'admin', 'operador')
$$;

comment on function public.empresas_de_escrita() is
  'F62 (0157): as empresas em que o chamador ESCREVE (dev, admin ou operador, ativo). Forma-alvo da MATRIZ. Sem consumidor até a F66.';

create or replace function public.empresas_de_admin()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
   where m.profile_id = (select auth.uid())
     and m.ativo
     and p.excluido_em is null
     and m.papel in ('dev', 'admin')
$$;

comment on function public.empresas_de_admin() is
  'F62 (0157): as empresas em que o chamador ADMINISTRA (dev ou admin, ativo). Forma-alvo da MATRIZ. Sem consumidor até a F66.';

create or replace function public.unidades_de_escrita()
returns table (empresa_id uuid, filial_id smallint)
language sql stable security definer
set search_path = ''
as $$
  select f.empresa_id, f.id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
    join public.filiais f on f.empresa_id = m.empresa_id
   where m.profile_id = (select auth.uid()) and m.ativo and p.excluido_em is null
     and m.papel in ('dev', 'admin')
  union
  select f.empresa_id, f.id
    from public.membros m
    join public.profiles p on p.id = m.profile_id
    join public.operador_filiais o on o.membro_id = m.id and o.empresa_id = m.empresa_id
    join public.filiais f on f.id = o.filial_id and f.empresa_id = m.empresa_id
   where m.profile_id = (select auth.uid()) and m.ativo and p.excluido_em is null
     and m.papel = 'operador'
$$;

comment on function public.unidades_de_escrita() is
  'F62 (0157): os PARES (empresa, filial) em que o chamador escreve — dev/admin em toda filial da própria empresa; operador nas vinculadas à SUA membership. Nunca par de filial de outra empresa. Consumo: (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u), em conjunção com empresas_de_escrita(). Sem consumidor até a F66.';

-- ---------- 0224 → a 0154
create or replace function public.e_plataforma()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.plataforma_admins pa
      join public.profiles p on p.id = pa.profile_id
      join public.membros m
        on m.profile_id = pa.profile_id
       and m.empresa_id = public.empresa_legada()
     where pa.profile_id = (select auth.uid())
       and p.excluido_em is null
       and m.ativo
  )
$$;

comment on function public.e_plataforma() is
  'F62 (0154): o chamador opera a PLATAFORMA? Sem parâmetro — responde só sobre o próprio chamador. true só com linha em plataforma_admins, perfil não arquivado e membership ativa na empresa legada; false nos mesmos quatro casos em que papel_atual() é NULL (sem sessão, sem perfil, desativado, arquivado). SEM CONSUMIDOR nesta fase (decisão ii): a F67 decide se e_dev() passa a ela.';

notify pgrst, 'reload schema';

reset lock_timeout;
