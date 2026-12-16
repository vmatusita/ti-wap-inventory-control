-- =====================================================================================================================
-- 0262_nascer_empresa.sql — F73 (11/12/2026): uma empresa NASCE por ferramenta nomeada da plataforma, não por migration
-- =====================================================================================================================
-- classe: ADITIVA (duas funções novas; nenhuma linha existente muda)
--
-- Até a F72B uma empresa nova nascia por MIGRATION (RUNBOOK-BANCO, Anexo F70B). A F73 (PLAN-F73 D8) a faz nascer pela
-- plataforma, numa transação só, com o padrão do PRODUTO — nunca uma cópia do vocabulário customizado da WAP:
--
--   · `nascer_empresa(...)` — a linha de `empresas` (o slug da porta, o nome, a sigla, a cor e a régua do patrimônio),
--     UM domínio de login, UMA filial, e o vocabulário que a compra, a movimentação e o import de startup exigem com
--     linha (PLAN-F73 §2.2): os 13 motivos do seed do produto (`0007`), os 7 tipos de item (`0114`), os 5 termos de
--     categoria e os 15 de estado do import (`0139`, sem os dois que nomeiam a WAP) e UM prefixo de patrimônio. Nenhum
--     apelido De→Para (customização da WAP), nenhum kit. A trilha `empresa_nascida` vai para `eventos_admin` DA EMPRESA
--     NOVA, na mesma transação. A confirmação digitada é o slug.
--     O PRIMEIRO ADMINISTRADOR é o caminho que já existe: a plataforma escolhe a empresa nova e convida em Administração ›
--     Usuários (o convite + `vincular_conta` com cargo `admin`). O cargo `dev` não se concede a ninguém dela
--     (`vincular_conta` o recusa desde a `0228`). O termo NÃO é emitido até uma migration com os modelos dela
--     (`empresas_com_modelo_de_termo()`, `0192`): é o comportamento desenhado.
--   · `empresas_da_plataforma()` — a lista que o painel "Empresas" da Zona destrutiva mostra: cada empresa com o
--     slug, a sigla, se é a de ORIGEM (a primeira criada), quantos administradores ATIVOS e quantos membros ativos ela
--     tem ("a empresa tem 1 admin ativo" é conferido aqui antes de qualquer operação — nota F69B da ficha), e o último
--     snapshot. Só números e nomes de empresa; nenhuma linha do acervo.
--
-- As duas: `security definer`, `search_path` vazio, a guarda da plataforma ANTES de qualquer leitura (42501), SQL fixo,
-- EXECUTE só para `authenticated`. A empresa nova não muda nada da WAP: nenhuma escrita fora das linhas dela.
-- =====================================================================================================================

set lock_timeout = '2s';

create function public.nascer_empresa(
  p_slug          text,
  p_nome          text,
  p_sigla         text,
  p_cor           text,
  p_digitos       smallint,
  p_dominio       text,
  p_prefixo       text,
  p_filial_slug   text,
  p_filial_nome   text,
  p_filial_cidade text,
  p_confirmacao   text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_emp    uuid;
  v_filial integer;
  v_mot    int;
  v_tipos  int;
  v_cat    int;
  v_est    int;
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma cria uma empresa.' using errcode = '42501'; end if;
  if p_slug is null or p_confirmacao is distinct from p_slug then
    raise exception 'A confirmação não confere: digite o endereço (slug) da empresa nova.' using errcode = '22023';
  end if;
  if exists (select 1 from public.empresas e where e.slug = p_slug) then
    raise exception 'Já existe uma empresa com este endereço.' using errcode = '23505';
  end if;

  insert into public.empresas (slug, nome, sigla, cor_acento, patrimonio_digitos)
  values (p_slug, btrim(p_nome), upper(btrim(p_sigla)), nullif(btrim(coalesce(p_cor, '')), ''), coalesce(p_digitos, 7))
  returning id into v_emp;

  insert into public.empresa_dominios (empresa_id, dominio) values (v_emp, lower(btrim(p_dominio)));

  insert into public.filiais (nome, slug, cidade, empresa_id)
  values (btrim(p_filial_nome), p_filial_slug, coalesce(btrim(p_filial_cidade), ''), v_emp)
  returning id into v_filial;

  -- os 13 motivos do seed do PRODUTO (0007)
  insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
  select m.codigo, m.rotulo, m.aplica_a::public.tipo_movimentacao[], v_emp
    from (values
      ('novo_colaborador',  'Novo colaborador',            '{saida,reserva,emprestimo}'),
      ('troca_upgrade',     'Troca / upgrade',             '{saida,devolucao}'),
      ('monitor_adicional', 'Monitor adicional',           '{saida}'),
      ('uso_compartilhado', 'Uso compartilhado / interno', '{saida,emprestimo}'),
      ('troca_titular',     'Troca de titular',            '{saida}'),
      ('reposicao',         'Reposição',                   '{saida,devolucao}'),
      ('assistencia',       'Assistência técnica',         '{saida,devolucao,envio_manutencao}'),
      ('desligamento',      'Desligamento',                '{devolucao}'),
      ('afastamento',       'Afastamento',                 '{devolucao}'),
      ('fim_emprestimo',    'Fim de empréstimo',           '{devolucao}'),
      ('manutencao',        'Manutenção',                  '{devolucao,envio_manutencao}'),
      ('garantia',          'Garantia',                    '{devolucao}'),
      ('outro',             'Outro (ver observação)',
       '{compra,saida,emprestimo,reserva,devolucao,triagem_ok,envio_manutencao,retorno_manutencao,marcar_defasado,descarte,transferencia,ajuste,estorno}')
    ) as m (codigo, rotulo, aplica_a);
  get diagnostics v_mot = row_count;

  -- os 7 tipos de item do seed do PRODUTO (0114)
  insert into public.tipos_item (slug, rotulo, ordem, empresa_id)
  select t.slug, t.rotulo, t.ordem, v_emp
    from (values
      ('carregador', 'Carregador',     10),
      ('mochila',    'Mochila',        20),
      ('mouse',      'Mouse',          30),
      ('teclado',    'Teclado',        40),
      ('mousepad',   'Mousepad',       50),
      ('fone',       'Fone de ouvido', 60),
      ('cabo',       'Cabo',           70)
    ) as t (slug, rotulo, ordem);
  get diagnostics v_tipos = row_count;

  -- os 5 termos de categoria do import (0139)
  insert into public.import_termos_categoria (termo, categoria, rotulo, empresa_id)
  select c.termo, c.categoria::public.categoria_ativo, c.rotulo, v_emp
    from (values
      ('notebook', 'notebook', 'Notebook'),
      ('desktop',  'desktop',  'Desktop'),
      ('monitor',  'monitor',  'Monitor'),
      ('celular',  'celular',  'Celular'),
      ('tablet',   'tablet',   'Tablet')
    ) as c (termo, categoria, rotulo);
  get diagnostics v_cat = row_count;

  -- os 15 termos de estado do import (0139), SEM os dois que nomeiam a WAP ('rt wap', 'posse wap')
  insert into public.import_termos_estado (termo, estado, rotulo, empresa_id)
  select s.termo, s.estado::public.status_ativo, s.rotulo, v_emp
    from (values
      ('saida',      'em_uso',        'Saída'),
      ('remanejo',   'em_uso',        null),
      ('guardada',   'em_estoque',    null),
      ('estoque',    'em_estoque',    'Estoque'),
      ('reservada',  'reservado',     null),
      ('reservado',  'reservado',     'Reservado'),
      ('emprestimo', 'emprestado',    'Empréstimo'),
      ('validar',    'em_triagem',    'Validar'),
      ('devolvido',  'em_triagem',    null),
      ('devolucao',  'em_triagem',    null),
      ('manutencao', 'em_manutencao', 'Manutenção'),
      ('defasada',   'defasado',      null),
      ('defasado',   'defasado',      'Defasado'),
      ('descarte',   'descartado',    null),
      ('descartado', 'descartado',    null)
    ) as s (termo, estado, rotulo);
  get diagnostics v_est = row_count;

  -- UM prefixo de patrimônio do import: o informado (o padrão é a sigla)
  insert into public.import_prefixos_patrimonio (prefixo, empresa_id)
  values (upper(btrim(coalesce(nullif(btrim(p_prefixo), ''), p_sigla))), v_emp);

  insert into public.eventos_admin (autor, acao, alvo, detalhe, empresa_id)
  values (auth.uid(), 'empresa_nascida', p_slug,
          jsonb_build_object('filial', v_filial, 'motivos', v_mot, 'tipos_item', v_tipos,
                             'termos_categoria', v_cat, 'termos_estado', v_est, 'dominios', 1, 'prefixos', 1),
          v_emp);
  return v_emp;
end;
$$;

comment on function public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text) is
  'F73 (0262): a PLATAFORMA cria uma empresa numa transação — a linha de empresas (slug da porta, nome, sigla, cor, régua), UM domínio, UMA filial e o vocabulário padrão do PRODUTO (13 motivos da 0007, 7 tipos de item da 0114, 5 + 15 termos do import da 0139 sem os da WAP, um prefixo); nenhum apelido De→Para, nenhum kit. A trilha empresa_nascida na empresa nova. Confirmação = o slug. O primeiro admin é o convite de sempre (vincular_conta, cargo admin); dev nunca. 42501 para quem não é a plataforma, antes de qualquer leitura.';
revoke all on function public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text) from public, anon, service_role;
grant execute on function public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text) to authenticated;

create function public.empresas_da_plataforma()
returns table (
  empresa_id      uuid,
  slug            text,
  nome            text,
  sigla           text,
  origem          boolean,
  admins_ativos   integer,
  membros_ativos  integer,
  ultimo_snapshot timestamptz,
  criada_em       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.e_plataforma() then raise exception 'Só a plataforma lista as empresas do sistema.' using errcode = '42501'; end if;
  return query
  with origem as (select o.id from public.empresas o order by o.created_at, o.id limit 1)
  select e.id, e.slug, e.nome, e.sigla,
         e.id = (select origem.id from origem),
         (select count(*) from public.membros m where m.empresa_id = e.id and m.ativo and m.papel = 'admin')::integer,
         (select count(*) from public.membros m where m.empresa_id = e.id and m.ativo)::integer,
         (select max(s.criado_em) from public.snapshots_empresa s where s.empresa_ref = e.id),
         e.created_at
    from public.empresas e
   order by e.created_at, e.id;
end;
$$;

comment on function public.empresas_da_plataforma() is
  'F73 (0262): as empresas do sistema para o painel da plataforma — slug, nome, sigla, se é a de ORIGEM (a primeira criada), administradores ativos, membros ativos e o último snapshot. Só números e nomes de empresa. 42501 para quem não é a plataforma, antes de qualquer leitura.';
revoke all on function public.empresas_da_plataforma() from public, anon, service_role;
grant execute on function public.empresas_da_plataforma() to authenticated;

reset lock_timeout;

-- ---------- VERIFICAÇÃO PÓS-APPLY (só catálogo e contagem) ----------
--   as duas funções existem, definer, search_path = '', EXECUTE só authenticated; md5(prosrc) = o do arquivo; nenhuma
--   empresa nova em produção (count(*) from empresas = 1).
--
-- ROLLBACK (supabase/rollback/F73-desfaz.sql, o bloco 0262):
--   drop function if exists public.empresas_da_plataforma();
--   drop function if exists public.nascer_empresa(text, text, text, text, smallint, text, text, text, text, text, text);
-- (Uma empresa NASCIDA pela ferramenta não sai pelo rollback — sai pela remoção, 0263, antes dele.)
