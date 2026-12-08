-- =============================================================
-- Roteiro de teste: O ISOLAMENTO ENTRE EMPRESAS (F48 → F66)
-- =============================================================
-- O QUE ESTE ARQUIVO É, E O QUE ELE AINDA NÃO É
--
-- F62 (22/09/2026): os cenários A↔B NASCERAM — seção 9, abaixo. A F62 criou a raiz do
-- tenant (`empresas`, `membros`, `plataforma_admins`, `filiais.empresa_id`, o vínculo
-- de escrita por membership) e as QUATRO FUNÇÕES DE CONJUNTO da forma-alvo da MATRIZ
-- (`empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`,
-- `unidades_de_escrita`). A empresa A é a WAP (a empresa legada, da migration); a B é
-- FICTÍCIA, criada aqui, com filial própria de slug diferente (desde a F65 o slug é único POR
-- EMPRESA, e o diferente fica: não é disso que este roteiro trata). Os cenários provam, nas DUAS
-- direções, o que as funções de conjunto e as FKs compostas decidem. (Até a F65 este parágrafo dizia que
-- NADA lia o acervo por empresa — nem policy, nem app, nem este roteiro. A F66 mudou a primeira e a
-- terceira; o app segue sem recortar, e isso é da F67/F70.)
--
-- F65 (23/09/2026) — A CAMADA ESTRUTURAL. O que a F65 entregou: as FKs entre tabelas de negócio são
-- COMPOSTAS `(empresa_id, x) → (empresa_id, id)` (o filho da A não aponta para o pai da B), os uniques
-- de negócio são POR EMPRESA, a empresa de um registro NÃO MUDA (a guarda nas 20, sem exceção para a
-- janela destrutiva), a diagonal nome × apelido é por empresa e o termo só cita o que é da empresa
-- dele. A prova mora em `integridade_tenant.sql` (com o par simétrico de cada FK composta, a regra 3
-- abaixo) e nas três travas de catálogo (`forma_multiempresa`, `unicidade_por_empresa`,
-- `imutabilidade_tenant`).
--
-- F66 (24/09/2026) — A LEITURA RECORTADA, EM CONJUNÇÃO COM O PISO. As 51 policies de `public` cuja tabela
-- tem `empresa_id` citam o termo de empresa com a função de conjunto da classe (`empresas_do_membro`,
-- `empresas_de_escrita`, `empresas_de_admin`), em AND com o piso de hoje, e as seis de escrita por unidade
-- conferem o PAR `(empresa_id, filial_id)` contra `unidades_de_escrita()`. As seções 10 e 11, abaixo, provam
-- a LEITURA entre empresas pela primeira vez, sobre o CATÁLOGO (toda tabela com a coluna e policy de SELECT):
--   · direção A, com as policies REAIS — o membro só da B não vê a linha da A (o termo de empresa corta,
--     mesmo com o piso deixando passar);
--   · direção B, com o piso NEUTRALIZADO dentro da transação — o termo SOZINHO corta o membro só da A, que é
--     a emulação do que a F72 vai deixar no ar; e o membro das duas vê as duas;
--   · a escrita cruzada recusada (e o dado intacto como `postgres`), e o par de unidade nas duas direções.
-- A conjunção quer dizer que NADA ficou mais aberto: quem via antes vê o mesmo ou menos, e na WAP (uma
-- empresa só) exatamente o mesmo — a prova conta a conta nos dois bancos fica na evidência da fase.
-- O que falta, na ordem: a ponte `papel_atual()` e a escrita por empresa (`e_admin`/`pode_escrever` por
-- empresa, Storage, Realtime, as guardas F52) é da F67; tirar o piso das policies de leitura é da F72;
-- `profiles` (a tabela sem `empresa_id`, com as suas duas policies de exceção) é da F69.
--
-- (Texto da F48, mantido como registro:) Hoje existe UMA empresa, e escrever "a empresa A não
-- vê o dado da empresa B" com uma empresa só produziria um ✓ sobre conjunto vazio:
-- falsa segurança, que é o defeito exato que este roteiro existe para não ter.
--
-- O que a F48 entrega é o ARCABOUÇO — as partes que já valem com uma empresa e sem as
-- quais os cenários da F62 seriam escritos sobre areia:
--   · o BLOCO DE GRANTS espelhado de `papeis_rls.sql`, com a trava que o protege;
--   · a CONVENÇÃO DE HONESTIDADE, escrita abaixo e OBEDECIDA pelas asserções;
--   · as asserções sobre o próprio RIG — os papéis, os privilégios e a prova de que
--     "viu zero linhas" quer dizer o que promete.
--
-- ⚠ ESTE ARQUIVO NÃO PODE SER ESQUELETO VAZIO, e a razão é mecânica:
-- `scripts/db/rodar-roteiros.sh` REPROVA roteiro que conte ZERO asserção e roteiro
-- que não emita a linha `FIM`. E `pg_temp.assert_zero_de` LEVANTA EXCEÇÃO sobre
-- universo vazio — um placeholder que contasse zero mataria o bloco antes do `FIM` e
-- o runner reprovaria por ausência da linha. Ou ele nasce com asserções REAIS de
-- universo não-vazio, ou não nasce.
--
-- ---------------------------------------------------------------------------
-- A CONVENÇÃO DE HONESTIDADE — as três regras que todo cenário daqui obedece
-- ---------------------------------------------------------------------------
-- 1. FIXTURE CONTADA COMO `postgres`, ANTES DE QUALQUER "VIU ZERO".
--    `postgres` é superusuário e ignora RLS: contar com ele é contar o universo REAL.
--    Sem esse número, "o atacante viu 0 linhas" é indistinguível de "não havia linha
--    nenhuma para ver" — que é a tautologia que a F45 mediu 58 vezes neste acervo.
--    Na prática: todo "viu zero" deste arquivo passa por `pg_temp.assert_zero_de`, que
--    exige o universo e RECUSA universo vazio.
--
-- 2. TODA RECUSA PROVADA DUAS VEZES.
--    Uma: a operação falha (exceção, ou `row_count = 0`). Duas: DE VOLTA COMO
--    `postgres`, o dado original continua intacto. A primeira metade sozinha não
--    distingue "a policy recusou" de "a policy recusou e um trigger escreveu assim
--    mesmo" — e o repositório TEM triggers `security definer` que escrevem fora de
--    policy (`aplicar_movimentacao`, o da 0051). A segunda metade é a que fecha isso.
--
-- 3. FK COMPOSTA PROVADA COM O PAR SIMÉTRICO.
--    "Recusou" sem o par pode estar recusando por outro motivo — tipo errado, valor
--    nulo, constraint vizinha. O par legítimo, que TEM de passar, é o que prova que a
--    recusa foi da chave e não do acaso. (Desde a F65 as FKs de negócio SÃO compostas, e os
--    cenários D1/D2 de `integridade_tenant.sql` provam cada uma com o par: o filho da A no pai
--    da B recusado, o filho da B no pai da B aceito, o dado da A intacto.)
--
-- ---------------------------------------------------------------------------
-- A LINHA QUE ESTE ARQUIVO ESCREVE AOS POUCOS (F62 → F63 → F64)
-- ---------------------------------------------------------------------------
-- A ficha do plano pede, entre as varreduras schema-wide, "nenhuma linha com a chave
-- de recorte nula". Ela é o cenário 9k, iterado sobre o CATÁLOGO pela coluna `empresa_id`
-- (nunca por lista de nomes escrita à mão — `eventos_admin` é exatamente a que uma lista à mão
-- esqueceria): toda tabela de `public` que TEM a coluna tem de tê-la NOT NULL, amarrada por FK
-- à raiz e sem linha nula.
--   · F62 (22/09/2026) — a 9k passou a existir, com `filiais`, `membros` e `operador_filiais`.
--   · F63 (23/09/2026) — a MESMA varredura alcançou sozinha, sem uma linha editada, as oito
--     tabelas do ACERVO (`ativos`, `movimentacoes`, `lancamentos_item`, `pendencias_item`,
--     `anotacoes`, `termos_gerados`, `colaboradores`, `itens` — `k_lote1` em
--     catalogo_policies.sql, que confere a FORMA da coluna no bloco 5). O `count(*) filter
--     (where empresa_id is null)` é conferência de COMPLETUDE, não recorte: ninguém compara a
--     coluna do acervo com um valor de empresa aqui (describe 5 de catalogos-seguranca.test.ts).
--   · F64 (23/09/2026) — a MESMA varredura alcançou sozinha, de novo sem uma linha editada, as
--     ONZE tabelas de negócio que faltavam (`k_lote2` em catalogo_policies.sql: as sete da ficha —
--     `tipos_item`, `motivos`, `kits_modelos`, `senhas_acesso`, `eventos_admin`, `import_logs`,
--     `relatorios_gerados` — e as quatro do vocabulário do import — `import_prefixos_patrimonio`,
--     `import_termos_categoria`, `import_termos_estado`, `unidades_apelidos`). Com elas, as 20 de
--     `k_negocio` têm a chave de recorte, e o bloco 5 de catalogo_policies.sql REPROVA a tabela de
--     negócio sem ela (15f). A única leitura da coluna antes da F66 é de integridade — o motivo do
--     kit na empresa do kit (`k_leitura_integridade`) —, e não acontece aqui.
--   · O QUE FALTA: a LEITURA do dado por empresa — o recorte nas policies das 20, a bateria A↔B
--     de leitura — é da F66 (e a escrita por empresa, da F67).
-- O texto da F48 fica como registro: em 07/09/2026 `grep -rn "empresa_id" supabase/migrations/`
-- devolvia ZERO, e escrever um placeholder seria pior do que não escrever — ou erra no psql
-- (coluna inexistente) ou conta zero, e `assert_zero_de` levanta exceção de propósito sobre
-- universo vazio.
--
-- ---------------------------------------------------------------------------
-- ONDE MORAM AS VARREDURAS SCHEMA-WIDE (F48, Decisão 2)
-- ---------------------------------------------------------------------------
-- "Nenhuma tabela de `public` sem RLS" e "nenhuma view sem `security_invoker`" são as
-- asserções 2 e 3 de `supabase/tests/seguranca_catalogo.sql`, e FICAM LÁ. Este arquivo
-- não as repete: duas fontes para o mesmo fato é como um gate morre — a que envelhecer
-- primeiro vira a mentira. Três mutações ativas do injetor miram aqueles dois rótulos,
-- o motivo escrito da remoção da isenção por prefixo (F47) vive no cabeçalho da
-- asserção 2, e o `RELATORIO-F47.md` §6.6 a cita nominalmente. As policies, o Storage
-- e a publication do Realtime estão em `supabase/tests/catalogo_policies.sql`; as
-- funções `security definer`, em `supabase/tests/catalogo_secdef.sql`.
--
-- ESCREVE (cria usuários, perfis, vínculos e ativos fictícios), então roda inteiro
-- dentro de `begin; … rollback;` — nada sobra no banco. DADOS 100% FICTÍCIOS (regra 2
-- do CLAUDE.md): patrimônios `WAP0009xxx`, nomes inventados, e-mails de fantasia.
-- =============================================================

begin;

-- ---------------------------------------------------------------------------
-- PRIVILÉGIOS DE TABELA — espelho de `papeis_rls.sql:91-146` (do `grant select on` ao `$trava$;`)
-- ---------------------------------------------------------------------------
-- Um projeto Supabase HOSPEDADO concede a `anon`/`authenticated` os privilégios de
-- TABELA do schema public por *default privilege*, e nenhuma migration deste repo os
-- concede à mão. O Postgres NOVO do CI **não** reproduz esses defaults, então lá
-- `authenticated` não tem nem SELECT em `public.ativos`.
--
-- ⚠⚠ SEM ESTE BLOCO, "VI ZERO LINHAS" É `permission denied` DISFARÇADO — o roteiro
-- mentindo exatamente onde ele não pode mentir. É por isso que a asserção 3 abaixo
-- MEDE o efeito deste bloco em vez de confiar nele.
--
-- ⚠⚠ E POR ISSO ELE É EXPLÍCITO, TABELA POR TABELA. `grant select on all tables in
-- schema public` é uma bomba de efeito retardado: no dia em que uma fase endurecer
-- alguma tabela por REVOKE de privilégio — o caminho natural para o `hash` de
-- `senhas_acesso` —, o `all tables` devolveria o privilégio dentro da transação, as
-- asserções seguiriam verdes e a divergência com produção só apareceria em runtime.
-- Regra: só entra aqui a tabela/verbo que uma asserção DESTE arquivo realmente usa,
-- e o comentário diz qual.
--
-- Tudo dentro do `begin; … rollback;` — nada persiste. Num banco hospedado estes
-- grants já existem, então o bloco é no-op lá.

-- LEITURA — o que alguma asserção seleciona como `authenticated`.
-- F66: a bateria de leitura (seção 10) lê como `authenticated` TODA tabela de public com `empresa_id` e policy de
-- SELECT — as 21 (as 19 de negócio com policy, `membros` e `operador_filiais`); `senhas_acesso` (deny-all) não entra.
grant select on
  public.ativos,            -- 8: o operador de outra filial LÊ o ativo (o piso), mas não escreve; 10, 11
  public.filiais,           -- resolução de filial nas fixtures; 10
  public.profiles,          -- 7: o grant de COLUNA, e a asserção que o mede
  public.membros,           -- 9i: o espelho do projeto hospedado (SELECT sim, escrita não — 0153); 10
  public.operador_filiais,  -- 9i: o UPDATE/DELETE com WHERE precisa de SELECT (espelho do hospedado); 10
  public.anotacoes,         -- 10 (a leitura A↔B), 10f (a escrita cruzada)
  public.colaboradores,     -- 10, 10f
  public.eventos_admin,     -- 10
  public.import_logs,       -- 10
  public.import_prefixos_patrimonio, -- 10
  public.import_termos_categoria,    -- 10
  public.import_termos_estado,       -- 10
  public.itens,             -- 10
  public.kits_modelos,      -- 10
  public.lancamentos_item,  -- 10
  public.motivos,           -- 10, 10f, 10h (o join das rel_*)
  public.movimentacoes,     -- 10, 10h, 11c
  public.pendencias_item,   -- 10
  public.relatorios_gerados, -- 10
  public.termos_gerados,    -- 10
  public.tipos_item,        -- 10, 10f
  public.unidades_apelidos  -- 10
  to authenticated;

-- ESCRITA — só a tabela que alguma asserção tenta escrever.
-- ⚠ `empresas`, `membros` e `plataforma_admins` NÃO entram: no projeto hospedado a
-- migration REVOGOU a escrita de `authenticated` (0152/0153/0154), e conceder aqui mediria
-- um banco que não existe. `operador_filiais` entra porque lá o privilégio padrão CONTINUA
-- (quem recusa é a RLS, sem policy de escrita) — e é essa recusa que 9i prova.
grant insert, update, delete on
  public.ativos,            -- 8: a recusa de UPDATE em filial não vinculada, provada duas vezes; 10f, 11
  public.operador_filiais,  -- 9i: a recusa pela RLS (nenhuma policy de escrita), provada duas vezes
  public.colaboradores,     -- 10f: a escrita cruzada (nível de empresa e de admin)
  public.tipos_item,        -- 10f
  public.anotacoes,         -- 10f
  public.motivos,           -- 10f
  public.movimentacoes,     -- 11c: o snapshot — a filial real do ativo, pelos pares; 10g-b
  public.lancamentos_item,  -- 10g-b (F67): a escrita da direção B
  public.termos_gerados     -- 10g-b (F67): a escrita da direção B (o update/delete do termo da A)
  to authenticated;

-- `profiles`: espelho EXATO do grant da 0063 — nunca `update` de TABELA.
grant update (primeiro_nome, sobrenome) on public.profiles to authenticated;

-- Trava do bloco acima, idêntica em espírito à de `papeis_rls.sql`: se algum dia ele
-- voltar a conceder UPDATE de TABELA em `profiles`, a asserção 7 passaria por engano.
-- Isto falha ALTO, antes de qualquer asserção rodar.
do $trava$
begin
  if exists (
    select 1 from information_schema.table_privileges
     where table_schema = 'public' and table_name = 'profiles'
       and grantee = 'authenticated' and privilege_type = 'UPDATE'
  ) then
    raise exception 'O bloco de grants deste roteiro devolveu UPDATE de TABELA em profiles — a asserção 7 (o grant de coluna) passaria por engano. Conceda coluna por coluna.';
  end if;
end
$trava$;

do $$
declare
  v_ok     int := 0;   -- F45: quantas asserções passaram
  v_falhas int := 0;   -- F45: quantas falharam (a linha FIM soma as duas)

  -- identidades fictícias (uuid fixo, hex válido — o prefixo f48a marca a fase)
  k_operador uuid := '00000000-f48a-4000-8000-0000000000a1';
  v_f1       smallint;
  v_f2       smallint;
  v_cnt      bigint;
  v_univ     bigint;
  v_lista    text;
  v_bypass   boolean;

  -- As tabelas/verbos que o bloco de grants acima concede. As asserções 5 e 6 medem, no
  -- banco, o EFEITO de cada par — é o que impede "vi zero linhas" de ser `permission
  -- denied` disfarçado.
  --
  -- ⚠ A SIMETRIA COM O BLOCO DE GRANTS NÃO É CONFERIDA AQUI, E SIM NA MESA. Uma tabela
  -- concedida lá em cima e esquecida nestes arrays passaria despercebida por estas
  -- asserções — elas varrem os ARRAYS, não o bloco. Quem confere os dois lados é
  -- `src/lib/validators/catalogos-seguranca.test.ts` (describe 9), que lê este arquivo
  -- como TEXTO e compara o bloco `grant … on` com os arrays, nos dois sentidos. Mora lá
  -- porque é conferência do fonte contra si mesmo, e SQL não enxerga o próprio arquivo.
  -- (A primeira versão deste comentário prometia a simetria como se ela existisse aqui;
  -- a revisão adversarial da fase pegou a promessa falsa, e a trava de mesa nasceu dela.)
  k_leitura text[] := array['ativos', 'filiais', 'profiles', 'membros', 'operador_filiais', 'anotacoes', 'colaboradores',
                            'eventos_admin', 'import_logs', 'import_prefixos_patrimonio', 'import_termos_categoria',
                            'import_termos_estado', 'itens', 'kits_modelos', 'lancamentos_item', 'motivos', 'movimentacoes',
                            'pendencias_item', 'relatorios_gerados', 'termos_gerados', 'tipos_item', 'unidades_apelidos'];
  k_escrita text[] := array['ativos', 'operador_filiais', 'colaboradores', 'tipos_item', 'anotacoes', 'motivos', 'movimentacoes',
                            'lancamentos_item', 'termos_gerados'];

  -- =======================================================================
  -- F62 — AS PERSONAS DOS CENÁRIOS A↔B (uuid fixo, prefixo f62a; e-mails de fantasia)
  -- =======================================================================
  k_admin_a    uuid := '00000000-f62a-4000-8000-0000000000a1';  -- admin SÓ em A
  k_oper_b     uuid := '00000000-f62a-4000-8000-0000000000b2';  -- operador SÓ em B, com vínculo
  k_consultor  uuid := '00000000-f62a-4000-8000-0000000000c3';  -- admin em A E consulta em B
  k_inativo    uuid := '00000000-f62a-4000-8000-0000000000d4';  -- membro de A que será desligado
  k_plataforma uuid := '00000000-f62a-4000-8000-0000000000e5';  -- a conta de plataforma
  k_novo       uuid := '00000000-f62a-4000-8000-0000000000f6';  -- só nasce (9l)
  v_emp_a      uuid;
  v_emp_b      uuid;
  v_fb         smallint;
  v_n_fil_a    bigint;
  v_m_cons_a   uuid;
  v_m_cons_b   uuid;
  v_m_oper_b   uuid;
  v_txt        text;
  v_esp        text;
  v_ruins      bigint;
  v_rotulos    text;
  v_estado     text;
  v_restr      text;
  v_antes      text;
  v_depois     text;
  v_refs       bigint;

  -- =======================================================================
  -- F66 — A BATERIA DE LEITURA E DE ESCRITA ENTRE EMPRESAS (seções 10 e 11; prefixo f66a nos uuids)
  -- =======================================================================
  k_admin_b    uuid := '00000000-f66a-4000-8000-0000000000b7';  -- admin SÓ em B (a direção B, com o piso neutralizado)
  v_pa         jsonb;       -- a fixture da A (uma linha em cada uma das 20 de negócio — pg_temp.f65_plantar)
  v_pb         jsonb;       -- a fixture da B
  v_tab        record;
  v_n_tab      int;
  v_ua         bigint;      -- linhas da A (contadas como postgres)
  v_ub         bigint;      -- linhas da B (contadas como postgres)
  v_sa         bigint;      -- linhas da A que a pessoa VIU
  v_sb         bigint;      -- linhas da B que a pessoa VIU
  v_tot_ua     bigint;
  v_tot_ub     bigint;
  v_viu_b      bigint;
  v_viu_a      bigint;
  v_tabs_erro  text;
  v_pol        record;
  v_expr       text;
  v_neutras    int;
  v_estado2    text;
  v_fdes       smallint;    -- uma filial DESATIVADA da A
  v_mot_par    text := 'f66-iso-par';
  v_md5_b0     text;
  v_md5_b1     text;
  v_sqlstate   text;
  v_soma       bigint;
  v_t_tabs     text[] := '{}';   -- as tabelas da bateria (do catálogo)
  v_t_adm      boolean[] := '{}'; -- a leitura dela é de CARGO (o piso `e_admin()`)
  v_t_ua       bigint[] := '{}';
  v_t_ub       bigint[] := '{}';
  v_k          int;
  v_uid_p      uuid;

  -- =======================================================================
  -- F67 — A ESCRITA DA DIREÇÃO B, AS CINCO RPCs DE CONTA E AS DESTRUTIVAS (seções 10g-b, 10k, 10l; prefixo f67a)
  -- =======================================================================
  k_dev_a      uuid := '00000000-f67a-4000-8000-0000000000d8';  -- F69B: admin SÓ em A (era dev só de A; não há mais dev de empresa — o dev é a plataforma, sem membership)
  v_r          text;
  v_res        text;
  v_atv_a      uuid;
  v_atv_b      uuid;
  v_md5_x0     text;
  v_md5_x1     text;
begin
  -- =========================================================================
  -- FIXTURES (como postgres — antes de qualquer troca de papel).
  -- Regra 1 da convenção: elas são CONTADAS antes de qualquer "viu zero".
  -- =========================================================================
  select id into v_f1 from public.filiais where ativo order by id limit 1;
  select id into v_f2 from public.filiais where ativo and id <> v_f1 order by id limit 1;
  -- Pré-condição, e ela ABORTA de propósito em vez de marcar ✗ e seguir. É a mesma
  -- disciplina de `pg_temp.assert_zero_de` diante de universo vazio: sem duas filiais
  -- o cenário não FALHOU, ele NÃO EXISTIU, e tudo que viesse depois estaria examinando
  -- um mundo que não foi montado. Abortando, o roteiro não emite a linha `FIM` e o
  -- runner reprova por ausência dela — com a mensagem abaixo à vista no log.
  if v_f1 is null or v_f2 is null then
    raise exception 'isolamento_tenant: o banco precisa de ao menos DUAS filiais ativas (o seed das 0007/0026). Sem elas não há recorte para exercitar.';
  end if;

  -- O trigger handle_new_user cria o profile (e exige domínio corporativo — 0041/0057).
  insert into auth.users (id, instance_id, aud, role, email,
                          encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_operador, '00000000-0000-0000-0000-000000000000', 'authenticated',
          'authenticated', 'f48.operador@wap.ind.br', '', now(), now(), now());
  perform pg_temp.plantar_cargo(k_operador, 'operador');   -- F62: o cargo mora em membros

  -- Vinculado SÓ à filial 1 — a filial 2 é a "outra empresa" de mentira que o
  -- arcabouço consegue exercitar hoje.
  insert into public.operador_filiais (usuario_id, filial_id) values (k_operador, v_f1);

  -- DOIS ativos na filial NÃO vinculada, com um valor conhecido no campo que a
  -- asserção 8 vai tentar reescrever.
  insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem, modelo)
  values (public.empresa_legada(), 'WAP0009481', 'F48TST1', 'notebook', v_f2, 'cadastro', 'modelo-original-f48'),
         (public.empresa_legada(), 'WAP0009482', 'F48TST2', 'notebook', v_f2, 'cadastro', 'modelo-original-f48');

  -- =========================================================================
  -- 1..4 — OS PAPÉIS. Sem estas quatro, todo "viu zero" deste repositório é vazio.
  -- =========================================================================

  -- ---------------------------------------------------------------
  -- 1 — O papel com que ESTE roteiro roda ignora RLS.
  --     É a premissa da regra 1 da convenção: "contei o universo como postgres". Se
  --     ela cair, o universo contado é o que a RLS deixou passar, e todo
  --     `assert_zero_de` deste arquivo estaria comparando o atacante com o atacante.
  -- ---------------------------------------------------------------
  select rolsuper or rolbypassrls into v_bypass from pg_roles where rolname = current_user;
  if coalesce(v_bypass, false) then
    v_ok := v_ok + 1;
    raise notice '✓ 1 o papel do roteiro (%) ignora RLS — contar com ele conta o universo REAL', current_user;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 1 o papel do roteiro (%) NÃO ignora RLS — "contei o universo" é mentira e toda a convenção de honestidade desaba', current_user;
  end if;

  -- ---------------------------------------------------------------
  -- 2 — `authenticated` NÃO ignora RLS.
  --     Se ele ignorasse, todo cenário de RLS deste repositório — os 28 roteiros —
  --     ficaria verde provando nada, porque o "atacante" veria tudo por privilégio de
  --     papel e as policies nunca seriam consultadas.
  -- ---------------------------------------------------------------
  select rolsuper or rolbypassrls into v_bypass from pg_roles where rolname = 'authenticated';
  if v_bypass is null then
    v_falhas := v_falhas + 1;
    raise warning '✗ 2 o papel `authenticated` não existe neste banco';
  elsif not v_bypass then
    v_ok := v_ok + 1;
    raise notice '✓ 2 `authenticated` NÃO ignora RLS — "viu zero linhas" é a policy trabalhando';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 2 `authenticated` ganhou bypass de RLS — todo cenário de policy do repositório passou a provar NADA';
  end if;

  -- ---------------------------------------------------------------
  -- 3 — `anon` NÃO ignora RLS. A identidade pré-login é a que a chave pública carrega.
  -- ---------------------------------------------------------------
  select rolsuper or rolbypassrls into v_bypass from pg_roles where rolname = 'anon';
  if v_bypass is null then
    v_falhas := v_falhas + 1;
    raise warning '✗ 3 o papel `anon` não existe neste banco';
  elsif not v_bypass then
    v_ok := v_ok + 1;
    raise notice '✓ 3 `anon` NÃO ignora RLS';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 3 `anon` ganhou bypass de RLS — a chave pública passou a ler o acervo inteiro';
  end if;

  -- ---------------------------------------------------------------
  -- 4 — `service_role` IGNORA RLS, e isso é DESENHO, não defeito.
  --     É a premissa escrita em uma dúzia de comentários de migration (0040, 0081…) e
  --     a razão de o trigger `guarda_acervo` (0081) existir: a imutabilidade do acervo
  --     virou TRIGGER justamente porque a mera AUSÊNCIA de policy de UPDATE/DELETE não
  --     segurava o service role. Se esta premissa cair, o raciocínio de todos aqueles
  --     comentários envelheceu em silêncio — e é isso que esta asserção não deixa.
  -- ---------------------------------------------------------------
  select rolsuper or rolbypassrls into v_bypass from pg_roles where rolname = 'service_role';
  if v_bypass is null then
    v_falhas := v_falhas + 1;
    raise warning '✗ 4 o papel `service_role` não existe neste banco';
  elsif v_bypass then
    v_ok := v_ok + 1;
    raise notice '✓ 4 `service_role` ignora RLS (desenho — é a premissa do trigger guarda_acervo da 0081)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 4 `service_role` perdeu o bypass — a dúzia de comentários de migration que contam com ele ficou obsoleta';
  end if;

  -- =========================================================================
  -- 5..7 — O BLOCO DE GRANTS, MEDIDO. É o que impede "permission denied" disfarçado.
  -- =========================================================================

  -- ---------------------------------------------------------------
  -- 5 — LEITURA concedida a `authenticated` em todas as tabelas listadas.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(t, ', ' order by t), '')
    into v_cnt, v_lista
    from unnest(k_leitura) as t
   where not has_table_privilege('authenticated', 'public.' || t, 'select');
  if pg_temp.assert_zero_de(
       '5 o bloco de grants concedeu LEITURA — sem isso "viu zero" seria permission denied' ||
       case when v_cnt > 0 then ' — sem SELECT: ' || v_lista else '' end,
       v_cnt, array_length(k_leitura, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 6 — ESCRITA concedida a `authenticated` nas tabelas listadas.
  --     Do lado da escrita o disfarce é ainda pior: uma recusa por privilégio ausente
  --     parece uma recusa por policy, e o cenário comemoraria a segurança errada.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(t, ', ' order by t), '')
    into v_cnt, v_lista
    from unnest(k_escrita) as t
   where not (has_table_privilege('authenticated', 'public.' || t, 'insert')
          and has_table_privilege('authenticated', 'public.' || t, 'update')
          and has_table_privilege('authenticated', 'public.' || t, 'delete'));
  if pg_temp.assert_zero_de(
       '6 o bloco de grants concedeu ESCRITA — recusa por privilégio se disfarça de recusa por policy' ||
       case when v_cnt > 0 then ' — sem escrita: ' || v_lista else '' end,
       v_cnt, array_length(k_escrita, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 7 — `profiles`: o grant é de COLUNA, nunca de TABELA (espelho da 0063).
  --     O grant de tabela devolveria o UPDATE completo que a 0063 revogou, e a
  --     asserção de escalada de privilégio (3g de `papeis_rls.sql`) passaria por
  --     engano — o operador conseguiria se promover a admin e o roteiro diria que
  --     está tudo bem. A trava `$trava$` acima já falha alto; esta asserção CONTA o
  --     fato, para que ele apareça no número de asserções e não só num erro.
  -- ---------------------------------------------------------------
  select count(*) into v_cnt
    from information_schema.table_privileges
   where table_schema = 'public' and table_name = 'profiles'
     and grantee = 'authenticated' and privilege_type = 'UPDATE';
  if v_cnt = 0 and has_column_privilege('authenticated', 'public.profiles', 'primeiro_nome', 'update') then
    v_ok := v_ok + 1;
    raise notice '✓ 7 `profiles` recebe UPDATE de COLUNA e não de TABELA (espelho da 0063)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 7 `profiles`: UPDATE de tabela = % (esperado 0) — a escalada de privilégio passaria por engano', v_cnt;
  end if;

  -- =========================================================================
  -- 8 — A CONVENÇÃO DE HONESTIDADE, EXERCITADA DE PONTA A PONTA.
  --
  -- É o molde LITERAL que os cenários A↔B da F62 vão copiar, rodado hoje sobre o
  -- recorte que já existe (filial). As três metades, na ordem da convenção:
  --   8a — o universo, contado como `postgres` ANTES de qualquer "viu zero";
  --   8b — a operação falha (`row_count = 0`);
  --   8c — DE VOLTA COMO `postgres`, o dado original continua intacto.
  --
  -- Sem 8c, "recusou" e "recusou mas um trigger definer escreveu assim mesmo" são
  -- indistinguíveis — e este banco TEM triggers que escrevem fora de policy.
  --
  --   8d — E A METADE POSITIVA, sem a qual as três de cima não distinguem "a RLS recorta
  --        certo" de "ninguém escreve em `ativos`". Um roteiro que só prove RECUSA fica
  --        VERDE com a escrita inteiramente quebrada — que é a versão do defeito desta
  --        fase aplicada a ela mesma.
  --
  -- ⚠ RELAÇÃO COM `papeis_rls.sql` — o que aqui é duplicata, e o que NÃO é.
  -- Os cenários `2f`/`2g` de lá já provam o par permissão/recusa do UPDATE de `ativos`
  -- por filial, e 8b/8d são de fato o mesmo fato. O que este cenário ACRESCENTA, e é a
  -- razão de ele existir aqui, é **8c**: o `2g` termina em `if found` — ele confere que a
  -- operação não achou linha, e nunca volta como `postgres` para conferir que o dado
  -- original continua intacto. Essa segunda prova é a metade que a convenção de
  -- honestidade deste arquivo exige, e é o molde que os cenários A↔B da F62 vão copiar
  -- inteiro. Se um dia alguém unificar os dois, que seja por decisão escrita — e que a
  -- segunda prova sobreviva à unificação.
  -- =========================================================================
  select count(*) into v_univ
    from public.ativos where filial_id = v_f2 and modelo = 'modelo-original-f48';
  if v_univ = 2 then
    v_ok := v_ok + 1;
    raise notice '✓ 8a o universo foi contado como postgres ANTES do ataque (% linhas na filial não vinculada)', v_univ;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 8a a fixture não montou: esperava 2 ativos na filial %, contei %', v_f2, v_univ;
  end if;

  set local role authenticated;
  perform set_config('request.jwt.claims',
    json_build_object('sub', k_operador, 'role', 'authenticated')::text, true);

  update public.ativos set modelo = 'invadido-f48'
   where filial_id = v_f2 and modelo = 'modelo-original-f48';
  get diagnostics v_cnt = row_count;

  reset role;

  -- ⚠ Pela ferramenta, e NÃO por `if v_cnt = 0 then ✓`: `row_count` zero também é o que
  -- sairia se a fixture não tivesse montado. `assert_zero_de` recebe o universo contado
  -- em 8a e RECUSA universo vazio — é a diferença entre "recusou" e "não havia nada".
  if pg_temp.assert_zero_de(
       '8b a operação FALHOU: operador não reescreveu ativo de filial não vinculada',
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- A SEGUNDA PROVA, de volta como postgres: o dado original continua lá.
  select count(*) into v_cnt
    from public.ativos where filial_id = v_f2 and modelo <> 'modelo-original-f48';
  if pg_temp.assert_zero_de(
       '8c de volta como postgres, o dado original continua INTACTO (a segunda prova da recusa)',
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 8d — A METADE POSITIVA. O MESMO operador, na filial em que ELE escreve.
  -- Sem ela, 8a/8b/8c ficariam verdes num banco em que ninguém escreve em `ativos` — e o
  -- arcabouço estaria provando "está tudo trancado", não "o recorte recorta".
  insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem, modelo)
  values (public.empresa_legada(), 'WAP0009483', 'F48TST3', 'notebook', v_f1, 'cadastro', 'modelo-original-f48');

  set local role authenticated;
  perform set_config('request.jwt.claims',
    json_build_object('sub', k_operador, 'role', 'authenticated')::text, true);

  update public.ativos set modelo = 'editado-pelo-operador-f48'
   where filial_id = v_f1 and patrimonio = 'WAP0009483';
  get diagnostics v_cnt = row_count;

  reset role;

  if v_cnt = 1 then
    v_ok := v_ok + 1;
    raise notice '✓ 8d o MESMO operador ESCREVE na filial VINCULADA (1 linha) — o recorte recorta, não tranca tudo';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 8d o operador não escreveu na filial VINCULADA (% linhas de 1) — 8b/8c passariam por escrita quebrada, não por recorte', v_cnt;
  end if;

  -- =========================================================================
  -- 9 — F62: OS CENÁRIOS A↔B. Duas empresas: A = a legada (a WAP, da migration) e B,
  -- fictícia, criada aqui. Tudo que o cenário examina é CONTADO como postgres antes
  -- (regra 1 da convenção); toda recusa é provada duas vezes (regra 2); a FK composta,
  -- com o par simétrico (regra 3).
  -- =========================================================================
  v_emp_a := public.empresa_legada();
  insert into public.empresas (slug, nome, sigla) values ('f62-iso-b', 'Empresa B do isolamento (F62)', 'EMPB')
  returning id into v_emp_b;
  insert into public.filiais (nome, slug, empresa_id)
  values ('F62 Isolamento B Matriz', 'f62-iso-b-matriz', v_emp_b)
  returning id into v_fb;
  select count(*) into v_n_fil_a from public.filiais where empresa_id = v_emp_a;

  insert into auth.users (id, instance_id, aud, role, email,
                          encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    (k_admin_a,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.admin.a@wap.ind.br',   '', now(), now(), now()),
    (k_oper_b,     '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.oper.b@wap.ind.br',    '', now(), now(), now()),
    (k_consultor,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.consultor@wap.ind.br', '', now(), now(), now()),
    (k_inativo,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.inativo@wap.ind.br',   '', now(), now(), now()),
    (k_plataforma, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.plataforma@wap.ind.br','', now(), now(), now()),
    (k_novo,       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f62.novo@wap.ind.br',      '', now(), now(), now());

  -- ---------------------------------------------------------------
  -- 9l — (Sabotagem J) A CONTA NOVA NASCE SEM MEMBERSHIP (F69, 01/12/2026 — a contração, 0223): o
  --      handle_new_user cria SÓ o perfil; o vínculo com a empresa nasce do convite (vincular_conta), na
  --      empresa do convite. Até a 0153–0222 ele criava a membership 'operador' ATIVA na empresa legada —
  --      e, sem a contração, um convite da empresa B criaria a conta como operador da WAP. Medido ANTES de
  --      qualquer plantio, como postgres: as seis contas têm o perfil e NENHUMA membership.
  -- ---------------------------------------------------------------
  select count(*) into v_cnt
    from unnest(array[k_admin_a, k_oper_b, k_consultor, k_inativo, k_plataforma, k_novo]) as x(id)
   where exists (select 1 from public.membros m where m.profile_id = x.id)
      or not exists (select 1 from public.profiles pf where pf.id = x.id);
  if pg_temp.assert_zero_de('9l toda conta nova nasce SEM membership nenhuma, só com o perfil (handle_new_user contraído: o vínculo nasce do convite)',
       v_cnt, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- O plantio (as FIXTURES dos cenários 9a–9k):
  perform pg_temp.plantar_cargo(k_admin_a, 'admin');                          -- admin SÓ em A
  delete from public.membros where profile_id = k_oper_b and empresa_id = v_emp_a;
  perform pg_temp.plantar_cargo(k_oper_b, 'operador', true, v_emp_b);         -- operador SÓ em B
  insert into public.operador_filiais (usuario_id, filial_id) values (k_oper_b, v_fb);
  perform pg_temp.plantar_cargo(k_consultor, 'admin');                        -- admin em A…
  perform pg_temp.plantar_cargo(k_consultor, 'consulta', true, v_emp_b);      -- …e consulta em B
  perform pg_temp.plantar_cargo(k_inativo, 'operador');                       -- ativo, por ora (9e)
  perform pg_temp.plantar_plataforma(k_plataforma);                           -- F69B: a plataforma NÃO é membro (nenhuma membership)
  select id into v_m_cons_a from public.membros where profile_id = k_consultor and empresa_id = v_emp_a;
  select id into v_m_cons_b from public.membros where profile_id = k_consultor and empresa_id = v_emp_b;
  select id into v_m_oper_b from public.membros where profile_id = k_oper_b and empresa_id = v_emp_b;

  -- O UNIVERSO, contado como postgres (regra 1): as duas empresas, as filiais de cada uma, as
  -- memberships plantadas e o vínculo de B. Sem ele, "viu {A}" poderia ser "não havia B".
  if v_emp_b is not null and v_fb is not null and v_n_fil_a >= 2
     and v_m_cons_a is not null and v_m_cons_b is not null and v_m_oper_b is not null
     and (select count(*) from public.operador_filiais where membro_id = v_m_oper_b and filial_id = v_fb) = 1 then
    v_ok := v_ok + 1;
    raise notice '✓ 9-fixture o universo A↔B foi montado e contado como postgres: 2 empresas, % filiais em A e 1 em B, as memberships e o vínculo de B', v_n_fil_a;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 9-fixture o universo A↔B não montou (B=%, filial B=%, filiais de A=%)', v_emp_b, v_fb, v_n_fil_a;
  end if;

  -- ---------------------------------------------------------------
  -- 9a/9b/9c — AS TRÊS FUNÇÕES DE EMPRESA, pessoa a pessoa, nas duas direções: cada uma
  --      devolve EXATAMENTE as empresas certas (nem a menos, nem a de fora).
  --        empresas_do_membro   : admin_a={A} · oper_b={B} · consultor={A,B} · plataforma={A,B} (F69B: todas, sem membership)
  --        empresas_de_escrita  : admin_a={A} · oper_b={B} · consultor={A}   (consulta não escreve)
  --        empresas_de_admin    : admin_a={A} · oper_b={}  · consultor={A}   (operador não administra) · plataforma={A,B}
  --        (9b: plataforma em empresas_de_escrita e empresas_de_admin = {A,B})
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  for v_txt, v_esp in
    select * from (values
      ('admin_a',    k_admin_a::text),
      ('oper_b',     k_oper_b::text),
      ('consultor',  k_consultor::text),
      ('plataforma', k_plataforma::text)) as p(nome, id)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_esp, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_estado := array_to_string(array(select x::text from public.empresas_do_membro() x order by 1), ',');
    reset role;
    v_antes := case v_txt
      when 'admin_a' then v_emp_a::text
      when 'oper_b' then v_emp_b::text
      when 'consultor' then array_to_string(array(select x::text from unnest(array[v_emp_a, v_emp_b]) x order by 1), ',')
      else array_to_string(array(select e.id::text from public.empresas e order by 1), ',') end;  -- plataforma = TODAS as empresas do banco (⊇ {A,B}; F69B: não é membro, vê todas — robusto a empresa de fora do roteiro)
    if v_estado is distinct from v_antes then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_txt;
    end if;
  end loop;
  if pg_temp.assert_zero_de('9a empresas_do_membro() devolve exatamente as empresas de cada pessoa, nas duas direções' ||
       case when v_ruins > 0 then ' — erradas:' || v_rotulos else '' end, v_ruins, 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  v_ruins := 0; v_rotulos := '';
  for v_txt, v_esp in
    select * from (values ('admin_a', k_admin_a::text), ('oper_b', k_oper_b::text), ('consultor', k_consultor::text), ('plataforma', k_plataforma::text)) as p(nome, id)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_esp, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_estado := array_to_string(array(select x::text from public.empresas_de_escrita() x order by 1), ',');
    v_depois := array_to_string(array(select x::text from public.empresas_de_admin() x order by 1), ',');
    reset role;
    if v_estado is distinct from (case v_txt when 'oper_b' then v_emp_b::text
         when 'plataforma' then array_to_string(array(select e.id::text from public.empresas e order by 1), ',')
         else v_emp_a::text end) then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' escrita:' || v_txt || '=' || coalesce(v_estado, '');
    end if;
    if v_depois is distinct from (case v_txt when 'oper_b' then ''
         when 'plataforma' then array_to_string(array(select e.id::text from public.empresas e order by 1), ',')
         else v_emp_a::text end) then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' admin:' || v_txt || '=' || coalesce(v_depois, '');
    end if;
  end loop;
  if pg_temp.assert_zero_de('9b empresas_de_escrita()/empresas_de_admin(): consulta não escreve, operador não administra, nenhuma empresa de fora; a plataforma (sem membership) tem as duas' ||
       case when v_ruins > 0 then ' —' || v_rotulos else '' end, v_ruins, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9d — unidades_de_escrita() NUNCA devolve par de filial de outra empresa. Nas duas
  --      direções: o admin de A recebe EXATAMENTE as filiais de A (e nenhuma de B); o
  --      operador de B recebe EXATAMENTE (B, filial de B); o consultor (consulta em B) recebe
  --      só as de A. E, para os três, nenhum par em que a filial não seja da empresa do par.
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  -- admin_a
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*), count(*) filter (where u.empresa_id <> v_emp_a)
    into v_cnt, v_refs from public.unidades_de_escrita() u;
  reset role;
  if v_cnt <> v_n_fil_a or v_refs <> 0 then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' admin_a(' || v_cnt || ' pares, ' || v_refs || ' fora de A)';
  end if;
  -- oper_b
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*), count(*) filter (where not (u.empresa_id = v_emp_b and u.filial_id = v_fb))
    into v_cnt, v_refs from public.unidades_de_escrita() u;
  reset role;
  if v_cnt <> 1 or v_refs <> 0 then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' oper_b(' || v_cnt || ' pares, ' || v_refs || ' fora de (B, filial B))';
  end if;
  -- consultor
  perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*), count(*) filter (where u.empresa_id <> v_emp_a)
    into v_cnt, v_refs from public.unidades_de_escrita() u;
  reset role;
  if v_cnt <> v_n_fil_a or v_refs <> 0 then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor(' || v_cnt || ' pares, ' || v_refs || ' fora de A)';
  end if;
  -- plataforma (F69B, sem membership): TODAS as filiais do banco (⊇ as de A e de B), uma vez cada, e nenhum par fora de filial real
  perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*), count(*) filter (where not exists (select 1 from public.filiais f where f.id = u.filial_id and f.empresa_id = u.empresa_id))
    into v_cnt, v_refs from public.unidades_de_escrita() u;
  reset role;
  if v_cnt <> (select count(*) from public.filiais f) or v_refs <> 0
     or v_cnt < (select count(*) from public.filiais f where f.empresa_id in (v_emp_a, v_emp_b)) then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' plataforma(' || v_cnt || ' pares, ' || v_refs || ' fora de filial real)';
  end if;
  -- e o par nunca é "filial de uma empresa com a outra empresa", para ninguém: os pares são
  -- capturados na sessão da pessoa e conferidos como postgres (que enxerga todas as filiais)
  for v_esp in select unnest(array[k_admin_a, k_oper_b, k_consultor, k_plataforma])::text loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_esp, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_estado := (select string_agg(u.empresa_id::text || ':' || u.filial_id::text, ',')
                   from public.unidades_de_escrita() u);
    reset role;
    select count(*) into v_cnt
      from unnest(string_to_array(coalesce(v_estado, ''), ',')) as par(txt)
      join public.filiais f on f.id = split_part(par.txt, ':', 2)::smallint
     where par.txt <> '' and f.empresa_id <> split_part(par.txt, ':', 1)::uuid;
    if v_cnt <> 0 then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-cruzado(' || v_esp || ')';
    end if;
  end loop;
  if pg_temp.assert_zero_de('9d unidades_de_escrita() nunca devolve par de filial de outra empresa, nas duas direções; a plataforma recebe todas as filiais de A e B' ||
       case when v_ruins > 0 then ' —' || v_rotulos else '' end, v_ruins, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9e — (Sabotagem F) O MEMBRO DESATIVADO SOME NO STATEMENT SEGUINTE, na MESMA sessão e
  --      com a MESMA claim (sem token novo): é o que faz a revogação valer no request
  --      seguinte. Antes: {A} e operador; o postgres desliga a membership; depois: {}, NULL.
  -- ---------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', k_inativo, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_antes := coalesce(array_to_string(array(select x::text from public.empresas_do_membro() x), ','), '')
             || '|' || coalesce(public.papel_atual()::text, '∅');
  reset role;
  perform pg_temp.plantar_status(k_inativo, false);
  set local role authenticated;   -- a MESMA claim: nenhum token novo
  v_depois := coalesce(array_to_string(array(select x::text from public.empresas_do_membro() x), ','), '')
              || '|' || coalesce(public.papel_atual()::text, '∅')
              || '|' || (select count(*) from public.unidades_de_escrita())::text;
  reset role;
  if v_antes = v_emp_a::text || '|operador' and v_depois = '|∅|0' then
    v_ok := v_ok + 1;
    raise notice '✓ 9e o membro desativado some no statement seguinte, sem token novo (antes: A e operador; depois: nenhuma empresa, sem cargo, sem unidade)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 9e a desativação não valeu no statement seguinte: antes=% depois=%', v_antes, v_depois;
  end if;

  -- ---------------------------------------------------------------
  -- 9f — e_plataforma() responde SÓ sobre o chamador (não tem parâmetro): true para a conta
  --      de plataforma; false para as outras quatro e para quem não tem sessão.
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  for v_txt, v_esp in
    select * from (values ('plataforma', k_plataforma::text), ('admin_a', k_admin_a::text),
                          ('oper_b', k_oper_b::text), ('consultor', k_consultor::text),
                          ('inativo', k_inativo::text), ('sem sessao', null)) as p(nome, id)
  loop
    perform set_config('request.jwt.claims',
      case when v_esp is null then '' else json_build_object('sub', v_esp, 'role', 'authenticated')::text end, true);
    set local role authenticated;
    v_estado := public.e_plataforma()::text;
    reset role;
    if v_estado is distinct from (case v_txt when 'plataforma' then 'true' else 'false' end) then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_txt || '=' || coalesce(v_estado, 'NULL');
    end if;
  end loop;
  if pg_temp.assert_zero_de('9f e_plataforma() responde só sobre o chamador (true só para a conta de plataforma, nunca NULL)' ||
       case when v_ruins > 0 then ' —' || v_rotulos else '' end, v_ruins, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9g — O PISO papel_atual() é DETERMINÍSTICO para quem tem duas memberships.
  --      ⚠ F67 (13/11/2026) — A PONTE SAIU, DECLARADO. Até a F67 esta asserção provava a PONTE
  --      da F62: o cargo vinha da membership na empresa LEGADA ("nunca a mais forte"), e quem só
  --      tinha membership em B não tinha cargo. A F67 (0188) faz de papel_atual() o PISO — o cargo
  --      MAIS FORTE entre as memberships ativas —, que só vale pareado com o recorte do mesmo
  --      cargo (a trava Q de cargo_por_empresa.sql); o cargo NUMA empresa é papel_na_empresa().
  --      A asserção passa a provar o piso: o consultor (admin em A, consulta em B) recebe 'admin'
  --      (o mais forte — o MESMO valor de antes, pela outra razão) duas vezes, e quem só tem
  --      membership em B (oper_b, operador) recebe 'operador' (antes: sem cargo).
  -- ---------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_antes := coalesce(public.papel_atual()::text, '∅') || '/' || coalesce(public.papel_atual()::text, '∅');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_depois := coalesce(public.papel_atual()::text, '∅');
  reset role;
  if v_antes = 'admin/admin' and v_depois = 'operador' then
    v_ok := v_ok + 1;
    raise notice '✓ 9g o piso é o cargo mais forte, determinístico: consultor=admin (duas vezes), só-em-B=operador';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 9g o piso papel_atual() não é o cargo mais forte entre as memberships: consultor=% só-em-B=%', v_antes, v_depois;
  end if;

  -- ---------------------------------------------------------------
  -- 9h — AS FKs COMPOSTAS de operador_filiais, com o PAR SIMÉTRICO (regra 3). Como postgres
  --      (o banco recusa mesmo sem RLS). A recusa tem de vir da CHAVE — o nome da constraint
  --      é conferido —, e o par legítimo, que difere só no ponto em questão, tem de passar.
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  -- (1) a membership de B do consultor numa filial de A → a FK de membro recusa
  begin
    insert into public.operador_filiais (empresa_id, membro_id, usuario_id, filial_id)
    values (v_emp_a, v_m_cons_b, k_consultor, v_f1);
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' membro-de-B-em-filial-de-A-ACEITO';
  exception when foreign_key_violation then
    get stacked diagnostics v_restr = constraint_name;
    if v_restr <> 'operador_filiais_membro_fk' then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' recusado-por-' || coalesce(v_restr, '?');
    end if;
  end;
  -- (1-par) a membership de A do MESMO consultor na MESMA filial → aceita
  begin
    insert into public.operador_filiais (empresa_id, membro_id, usuario_id, filial_id)
    values (v_emp_a, v_m_cons_a, k_consultor, v_f1);
  exception when others then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-legitimo-recusado(' || sqlstate || ')';
  end;
  -- (2) a membership de B do operador, declarada na empresa B, numa filial de A → a FK de filial recusa
  begin
    insert into public.operador_filiais (empresa_id, membro_id, usuario_id, filial_id)
    values (v_emp_b, v_m_oper_b, k_oper_b, v_f1);
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' filial-de-A-na-empresa-B-ACEITA';
  exception when foreign_key_violation then
    get stacked diagnostics v_restr = constraint_name;
    if v_restr <> 'operador_filiais_filial_da_empresa_fk' then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' recusado-por-' || coalesce(v_restr, '?');
    end if;
  end;
  -- (2-par) a MESMA membership na filial de B → é o vínculo da fixture (já existe, 1 linha)
  select count(*) into v_cnt from public.operador_filiais where membro_id = v_m_oper_b and filial_id = v_fb;
  if v_cnt <> 1 then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-de-B-sumiu';
  end if;
  -- a segunda prova: nada do que foi recusado ficou gravado
  select count(*) into v_cnt from public.operador_filiais
   where (membro_id = v_m_cons_b) or (membro_id = v_m_oper_b and filial_id = v_f1);
  if v_cnt <> 0 then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' recusado-mas-gravado(' || v_cnt || ')';
  end if;
  if pg_temp.assert_zero_de('9h o vínculo com membership ou filial de OUTRA empresa é recusado pelas FKs compostas, com o par simétrico aceito' ||
       case when v_ruins > 0 then ' —' || v_rotulos else '' end, v_ruins, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9i — AUTHENTICATED NÃO ESCREVE nas tabelas da raiz, provado DUAS vezes (regra 2).
  --      Quem tenta é o admin de A (o cargo mais forte abaixo do dev). empresas/membros/
  --      plataforma_admins: sem privilégio (revogado pelas migrations); operador_filiais: com
  --      privilégio (o do hospedado) e sem policy de escrita — a RLS recusa.
  -- ---------------------------------------------------------------
  select md5(string_agg(e.id::text || e.slug || e.nome, ',' order by e.id)) || '|' ||
         (select md5(string_agg(m.id::text || m.papel::text || m.ativo::text || m.empresa_id::text, ',' order by m.id)) from public.membros m) || '|' ||
         (select count(*) from public.plataforma_admins)::text || '|' ||
         (select md5(string_agg(o.membro_id::text || o.filial_id::text, ',' order by o.membro_id, o.filial_id)) from public.operador_filiais o)
    into v_antes
    from public.empresas e;

  v_ruins := 0; v_rotulos := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.empresas (slug, nome, sigla) values ('f62-iso-invasora', 'Invasora', 'INV');
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-empresas';
  exception when others then null; end;
  begin update public.empresas set nome = 'Invadida' where id = v_emp_b;
        get diagnostics v_cnt = row_count;
        if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-empresas'; end if;
  exception when others then null; end;
  begin update public.membros set papel = 'admin' where profile_id = k_oper_b;
        get diagnostics v_cnt = row_count;
        if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-membros'; end if;
  exception when others then null; end;
  begin insert into public.membros (empresa_id, profile_id, papel) values (v_emp_b, k_admin_a, 'admin');
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-membros';
  exception when others then null; end;
  begin delete from public.membros where profile_id = k_oper_b;
        get diagnostics v_cnt = row_count;
        if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' delete-membros'; end if;
  exception when others then null; end;
  begin insert into public.plataforma_admins (profile_id) values (k_admin_a);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-plataforma';
  exception when others then null; end;
  begin insert into public.operador_filiais (usuario_id, filial_id) values (k_admin_a, v_f1);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-vinculo';
  exception when others then null; end;
  begin delete from public.operador_filiais where membro_id = v_m_oper_b;
        get diagnostics v_cnt = row_count;
        if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' delete-vinculo'; end if;
  exception when others then null; end;
  reset role;
  if pg_temp.assert_zero_de('9i authenticated não escreve em empresas, membros, plataforma_admins nem operador_filiais (a operação falha)' ||
       case when v_ruins > 0 then ' — passou:' || v_rotulos else '' end, v_ruins, 8) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- a SEGUNDA prova, de volta como postgres: o dado original continua intacto
  select md5(string_agg(e.id::text || e.slug || e.nome, ',' order by e.id)) || '|' ||
         (select md5(string_agg(m.id::text || m.papel::text || m.ativo::text || m.empresa_id::text, ',' order by m.id)) from public.membros m) || '|' ||
         (select count(*) from public.plataforma_admins)::text || '|' ||
         (select md5(string_agg(o.membro_id::text || o.filial_id::text, ',' order by o.membro_id, o.filial_id)) from public.operador_filiais o)
    into v_depois
    from public.empresas e;
  if v_antes = v_depois then
    v_ok := v_ok + 1;
    raise notice '✓ 9i-bis de volta como postgres, empresas/membros/plataforma_admins/operador_filiais estão INTACTAS (a segunda prova da recusa)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 9i-bis a recusa não foi limpa: o estado das tabelas da raiz mudou (antes % · depois %)', v_antes, v_depois;
  end if;

  -- ---------------------------------------------------------------
  -- 9j/9k — A VARREDURA DAS TABELAS DA F62, sobre o CATÁLOGO (nunca lista escrita à mão):
  --      o universo são as tabelas de public cujo comentário, ou o de alguma coluna, a F62
  --      gravou ('F62 …'). 9j: SEM `force` (R-ACC-29/R-ACC-72; o que o `force` faria
  --      de fato, medido, está em 9o). "RLS ligada" NÃO é conferida aqui: mora em
  --      seguranca_catalogo.sql (asserção 2, para TODA tabela de public — Decisão 2 da F48,
  --      uma fonte por fato). 9k: toda coluna `empresa_id` é NOT NULL, amarrada por FK à
  --      raiz e sem linha nula (universo = as linhas, contadas).
  -- ---------------------------------------------------------------
  select count(*),
         count(*) filter (where c.relforcerowsecurity),
         coalesce(string_agg(c.relname, ', ' order by c.relname)
                    filter (where c.relforcerowsecurity), '')
    into v_refs, v_cnt, v_txt
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (coalesce(obj_description(c.oid, 'pg_class'), '') like 'F62%'
          or exists (select 1 from pg_attribute a
                      where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                        and coalesce(col_description(c.oid, a.attnum), '') like 'F62%'));
  if pg_temp.assert_zero_de('9j as tabelas da F62 (lidas do catálogo) estão SEM force row level security' ||
       case when v_cnt > 0 then ' — fora da regra: ' || v_txt else '' end, v_cnt, v_refs) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  v_ruins := 0; v_rotulos := ''; v_refs := 0;
  for v_txt in
    select c.relname
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'empresa_id' and not a.attisdropped
     where n.nspname = 'public' and c.relkind = 'r'
     order by 1
  loop
    execute format('select count(*), count(*) filter (where empresa_id is null) from public.%I', v_txt)
      into v_cnt, v_esp;
    v_refs := v_refs + v_cnt;
    if v_esp::bigint > 0
       or not (select a.attnotnull from pg_attribute a
                where a.attrelid = ('public.' || v_txt)::regclass and a.attname = 'empresa_id')
       or not exists (select 1 from pg_constraint k
                       where k.conrelid = ('public.' || v_txt)::regclass and k.contype = 'f'
                         and k.confrelid in ('public.empresas'::regclass, 'public.membros'::regclass,
                                             'public.filiais'::regclass)
                         and (select a.attnum from pg_attribute a
                               where a.attrelid = k.conrelid and a.attname = 'empresa_id') = any (k.conkey)) then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_txt;
    end if;
  end loop;
  if pg_temp.assert_zero_de('9k toda coluna empresa_id (lida do catálogo) é NOT NULL, amarrada por FK à raiz e sem linha nula' ||
       case when v_ruins > 0 then ' — fora da regra:' || v_rotulos else '' end, v_ruins, v_refs) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9m — (Sabotagem H, no banco) O SLUG DA EMPRESA: reservado e fora do formato são
  --      recusados pelo CHECK; o par legítimo (slug novo, minúsculo) passa. Como postgres
  --      (o CHECK vale para todo mundo).
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  foreach v_txt in array array['admin', 'todas', 'relatorios', 'Empresa-C', 'empresa c', '-c'] loop
    begin
      insert into public.empresas (slug, nome, sigla) values (v_txt, 'Empresa sabotada (F62)', 'SAB');
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_txt;
    exception when check_violation then
      null;
    end;
  end loop;
  begin
    insert into public.empresas (slug, nome, sigla) values ('f62-iso-c', 'Empresa C do isolamento (F62)', 'EMPC');
  exception when others then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-legitimo-recusado(' || sqlstate || ')';
  end;
  if pg_temp.assert_zero_de('9m o slug reservado ou fora do formato é recusado pelo CHECK (admin, todas, relatorios, maiúscula, espaço, hífen na ponta), e o legítimo passa' ||
       case when v_ruins > 0 then ' — passou:' || v_rotulos else '' end, v_ruins, 7) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9n — (Sabotagem I) O `config` DA EMPRESA SÓ ACEITA OBJETO: escalar, texto, array e
  --      null do jsonb são recusados pelo CHECK; `{}` e um objeto passam.
  -- ---------------------------------------------------------------
  v_ruins := 0; v_rotulos := '';
  foreach v_txt in array array['"texto"', '[]', '42', 'null'] loop
    begin
      update public.empresas set config = v_txt::jsonb where id = v_emp_b;
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_txt;
    exception when check_violation then
      null;
    end;
  end loop;
  begin
    update public.empresas set config = '{"tema": "claro"}'::jsonb where id = v_emp_b;
  exception when others then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' objeto-recusado(' || sqlstate || ')';
  end;
  if pg_temp.assert_zero_de('9n empresas.config recusa jsonb que não seja objeto ("texto", [], 42, null) e aceita objeto' ||
       case when v_ruins > 0 then ' — passou:' || v_rotulos else '' end, v_ruins, 5) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- ---------------------------------------------------------------
  -- 9o — (Sabotagem D, a metade do 42P17) O QUE O `force` FARIA DE FATO. A R-ACC-29 (0070) e
  --      a R-ACC-72 previam 42P17 com `force` em profiles/membros: o dono da tabela passaria
  --      a obedecer a policy, e papel_atual() (definer do mesmo dono) recursaria. MEDIDO NA
  --      F62: não é o "dono ignora RLS" que segura isso, é o ATRIBUTO do dono — no banco
  --      hospedado `postgres` tem BYPASSRLS (conferido no ensaio, 22/09), aqui no CI é
  --      superusuário, e os dois vencem o `force` ("always bypass the row security system").
  --      Este cenário liga o `force` em membros numa subtransação DESFEITA, lê como
  --      authenticated e registra o resultado; e confere a premissa real: toda `security
  --      definer` de public que lê membros tem dono com rolsuper ou rolbypassrls. Se o dono
  --      perder o atributo, a recursão fica possível — com ou sem `force` — e 9o reprova.
  --      O `force` continua proibido (4-bis de catalogo_policies.sql): ele não protege nada
  --      e só muda de comportamento no dia em que o dono mudar.
  -- ---------------------------------------------------------------
  select count(*),
         count(*) filter (where not (r.rolsuper or r.rolbypassrls)),
         coalesce(string_agg(p.proname || '→' || r.rolname, ', ' order by p.proname)
                    filter (where not (r.rolsuper or r.rolbypassrls)), '')
    into v_refs, v_cnt, v_txt
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_roles r on r.oid = p.proowner
   where n.nspname = 'public' and p.prosecdef and p.prosrc ~* '\mmembros\M';
  v_estado := null;
  begin
    alter table public.membros force row level security;
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_estado := coalesce(public.papel_atual()::text, '∅') || '/' ||
                (select count(*) from public.membros)::text;
    reset role;
    raise exception 'f62-9o-desfaz';
  exception when others then
    if sqlerrm <> 'f62-9o-desfaz' then
      v_estado := 'erro ' || sqlstate || ': ' || sqlerrm;
    end if;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  raise notice '9o (medição) com force em membros, admin_a leu papel/linhas = % — dono das definer que leem membros ignora RLS por atributo em % de %',
    v_estado, v_refs - v_cnt, v_refs;
  if pg_temp.assert_zero_de('9o o dono das security definer que leem membros ignora RLS por atributo (rolsuper/rolbypassrls), e por isso nem o force produz a recursão prevista' ||
       case when v_cnt > 0 or v_estado like 'erro%' or v_estado is null
            then ' — sem o atributo: ' || v_txt || ' · leitura com force: ' || coalesce(v_estado, '∅') else '' end,
       v_cnt + case when v_estado like 'erro%' or v_estado is null then 1 else 0 end, v_refs) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- [bateria-f66:início]
  -- =========================================================================
  -- 10 — F66 (24/09/2026): A LEITURA ENTRE EMPRESAS, sobre o CATÁLOGO.
  --
  -- O universo é toda tabela de `public` com `empresa_id` e policy de SELECT — lida do catálogo, nunca de lista (as 21
  -- de hoje: as 19 de negócio com policy, `membros` e `operador_filiais`; `senhas_acesso` é deny-all). A fixture planta
  -- UMA linha em cada uma das 20 de negócio na A (a WAP) e na B (fictícia), com `empresa_id` por extenso
  -- (`pg_temp.f65_plantar`, _asserts.sql), e é CONTADA como postgres antes de qualquer "viu zero" (regra 1).
  --
  -- O QUE CADA CENÁRIO PROVA, E O QUE NÃO PROVA:
  --   10a/10b — DIREÇÃO A, com as policies REAIS: o admin só da A vê TODA linha da A e NENHUMA da B. Prova o recorte da
  --             conjunção (o piso passa para ele; é o termo de empresa que tira a B).
  --   10c/10d — DIREÇÃO B, com as policies REAIS desde a F67 (até ela, com o piso NEUTRALIZADO numa subtransação, porque
  --             o piso da F62 respondia só pela empresa legada): o admin só da B vê toda linha da B e nenhuma da A.
  --   10e     — O 10e INVERTIDO (F67): com as policies reais, quem é SÓ da B (o operador da B) vê o que é DELE — toda
  --             linha da B pelo piso, nenhuma nas de cargo, nenhuma da A. Até a F67 ele afirmava a PONTE ("não vê nada").
  --   10f     — O MEMBRO DAS DUAS (admin na A, consulta na B), com as policies reais: vê as duas nas tabelas de leitura
  --             pelo piso; nas de leitura por CARGO (auditoria, trilha do import), só a A — ele não administra a B.
  --   10g/10h — A ESCRITA CRUZADA: o admin da A (e o membro das duas) inserindo com `empresa_id` da B — com pais da B,
  --             para a FK composta não ser quem recusa — leva 42501 pelo WITH CHECK; atualizando ou apagando linha da
  --             B, afeta 0 linhas; de volta como postgres, a B está intacta (regra 2); e o par legítimo (a mesma escrita
  --             na A) passa. 10h: sem o termo no WITH CHECK, a mesma escrita cruzada PASSA — quem recusou foi o recorte.
  --             A escrita da direção B (a pessoa da B escrevendo) é o 10g-b, desde a F67.
  --   10g-b   — F67: o admin só da B escrevendo na A (ativos, movimentações, lançamentos, termos) é recusado e a A fica
  --             intacta; o par legítimo, na B, passa.
  --   10k     — F67: as CINCO RPCs de conta, nas duas direções e com o par legítimo (a empresa como 1º parâmetro).
  --   10l     — F67: as DESTRUTIVAS — o admin só da A não destrói nada da B; a plataforma destrói, com a trilha na empresa
  --             ALVO (decisão 13/11-1 do Johnny: "dev sou só eu").
  --   10i/10j — O JOIN DAS rel_*: duas empresas com o MESMO código de motivo; para o membro das duas, o relatório por
  --             motivo e o resumo não duplicam (0179). Sem o par no join, duplicam (10j, a prova de que o cenário acusa).
  -- ⚠ Nenhum cenário aqui prova o Storage, o Realtime nem as `security definer` (F67) — nem `profiles` (F69).
  -- =========================================================================
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_admin_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f66.admin.b@wap.ind.br',
          '', now(), now(), now());
  delete from public.membros where profile_id = k_admin_b and empresa_id = v_emp_a;
  perform pg_temp.plantar_cargo(k_admin_b, 'admin', true, v_emp_b);                -- admin SÓ em B
  v_pa := pg_temp.f65_plantar(v_emp_a, 'f66-iso-a', k_admin_a, 'ZZA');
  v_pb := pg_temp.f65_plantar(v_emp_b, 'f66-iso-b', k_admin_a, 'ZZB');

  -- as tabelas da bateria, do catálogo, e o universo de cada uma (como postgres)
  for v_tab in
    select c.relname::text as tabela, bool_or(coalesce(p.qual, '') ~ '\me_admin\M') as de_cargo
      from pg_policies p
      join pg_class c on c.relname = p.tablename and c.relnamespace = 'public'::regnamespace
     where p.schemaname = 'public' and p.cmd in ('SELECT', 'ALL')
       and exists (select 1 from pg_attribute a
                    where a.attrelid = c.oid and a.attname = 'empresa_id' and not a.attisdropped)
     group by c.relname
     order by 1
  loop
    execute format('select count(*) filter (where empresa_id = $1), count(*) filter (where empresa_id = $2) from public.%I',
                   v_tab.tabela) into v_ua, v_ub using v_emp_a, v_emp_b;
    v_t_tabs := v_t_tabs || v_tab.tabela;
    v_t_adm := v_t_adm || v_tab.de_cargo;
    v_t_ua := v_t_ua || v_ua;
    v_t_ub := v_t_ub || v_ub;
  end loop;
  v_n_tab := coalesce(array_length(v_t_tabs, 1), 0);
  select coalesce(sum(x), 0) into v_tot_ua from unnest(v_t_ua) as x;
  select coalesce(sum(x), 0) into v_tot_ub from unnest(v_t_ub) as x;
  select count(*), coalesce(string_agg(t, ', '), '')
    into v_cnt, v_lista
    from unnest(v_t_tabs, v_t_ua, v_t_ub) as u(t, a, b) where a = 0 or b = 0;
  if pg_temp.assert_zero_de('10-fixture o universo da bateria foi montado e contado como postgres: toda tabela de public com empresa_id e policy de SELECT tem linha na A e na B' ||
       case when v_cnt > 0 then ' — sem linha numa das empresas: ' || v_lista else '' end, v_cnt, v_n_tab) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  raise notice '(medição) 10 a bateria: % tabelas do catálogo, % linhas da A e % da B', v_n_tab, v_tot_ua, v_tot_ub;

  -- 10a/10b — DIREÇÃO A, as policies reais: o admin só da A
  v_viu_a := 0; v_viu_b := 0; v_tabs_erro := ''; v_estado := null;
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  for v_k in 1 .. v_n_tab loop
    set local role authenticated;
    execute format('select count(*) filter (where empresa_id = $1), count(*) filter (where empresa_id = $2) from public.%I',
                   v_t_tabs[v_k]) into v_sa, v_sb using v_emp_a, v_emp_b;
    reset role;
    v_viu_b := v_viu_b + v_sb;
    if v_sb > 0 then
      v_tabs_erro := v_tabs_erro || ' ' || v_t_tabs[v_k] || '(' || v_sb || ' da B)';
    end if;
    if v_sa <> v_t_ua[v_k] then
      v_viu_a := v_viu_a + 1;
      v_estado := coalesce(v_estado, '') || ' ' || v_t_tabs[v_k] || '(' || v_sa || ' de ' || v_t_ua[v_k] || ' da A)';
    end if;
  end loop;
  if pg_temp.assert_zero_de('10a direção A: o admin só da A não vê NENHUMA linha da B, em nenhuma tabela com empresa_id (as policies reais)' ||
       case when v_viu_b > 0 then ' — viu:' || v_tabs_erro else '' end, v_viu_b, v_tot_ub) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('10b direção A: o admin só da A vê TODA linha da A (o recorte não tranca a própria empresa)' ||
       case when v_viu_a > 0 then ' — faltou:' || v_estado else '' end, v_viu_a, v_n_tab) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  v_estado := null;

  -- 10c/10d — DIREÇÃO B, com as policies REAIS (F67, 13/11/2026 — declarado: até a F67 a direção B rodava com o piso
  -- NEUTRALIZADO numa subtransação desfeita, porque o piso da F62 respondia só pela empresa legada e fechava tudo para
  -- quem era só da B; a 0188 fez do piso o cargo mais forte, e a bateria passa a rodar com as policies vivas, sem DDL).
  v_viu_a := 0; v_viu_b := 0; v_tabs_erro := ''; v_antes := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  for v_k in 1 .. v_n_tab loop
    set local role authenticated;
    execute format('select count(*) filter (where empresa_id = $1), count(*) filter (where empresa_id = $2) from public.%I',
                   v_t_tabs[v_k]) into v_sa, v_sb using v_emp_a, v_emp_b;
    reset role;
    v_viu_a := v_viu_a + v_sa;
    if v_sa > 0 then v_tabs_erro := v_tabs_erro || ' ' || v_t_tabs[v_k] || '(' || v_sa || ' da A)'; end if;
    if v_sb <> v_t_ub[v_k] then
      v_viu_b := v_viu_b + 1;
      v_antes := v_antes || ' ' || v_t_tabs[v_k] || '(' || v_sb || ' de ' || v_t_ub[v_k] || ' da B)';
    end if;
  end loop;
  if pg_temp.assert_zero_de('10c direção B, com as policies reais: o admin só da B não vê NENHUMA linha da A' ||
       case when v_viu_a > 0 then ' — viu:' || v_tabs_erro else '' end,
       v_viu_a, v_tot_ua) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  if pg_temp.assert_zero_de('10d direção B, com as policies reais: o admin só da B vê TODA linha da B (o recorte não tranca a própria empresa)' ||
       case when v_viu_b > 0 then ' — faltou:' || v_antes else '' end,
       v_viu_b, v_n_tab) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  v_antes := null;

  -- 10e — O 10e INVERTIDO (F67, declarado: até a F67 ele afirmava a PONTE — "quem é só da B não vê nada"). Com as policies
  -- reais, quem é SÓ da B (o operador da B) vê o que é DELE: toda linha da B nas tabelas de leitura pelo piso, nenhuma
  -- nas de leitura por CARGO (ele não administra), e nenhuma da A em lugar nenhum.
  v_soma := 0; v_viu_b := 0; v_tabs_erro := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_oper_b, 'role', 'authenticated')::text, true);
  for v_k in 1 .. v_n_tab loop
    set local role authenticated;
    execute format('select count(*) filter (where empresa_id = $1), count(*) filter (where empresa_id = $2) from public.%I',
                   v_t_tabs[v_k]) into v_sa, v_sb using v_emp_a, v_emp_b;
    reset role;
    v_soma := v_soma + v_sa;
    if v_sa > 0 or v_sb <> (case when v_t_adm[v_k] then 0 else v_t_ub[v_k] end) then
      v_viu_b := v_viu_b + 1;
      v_tabs_erro := v_tabs_erro || ' ' || v_t_tabs[v_k] || '(A ' || v_sa || ', B ' || v_sb || '/'
                     || (case when v_t_adm[v_k] then 0 else v_t_ub[v_k] end) || ')';
    end if;
  end loop;
  if pg_temp.assert_zero_de('10e quem é só da B vê o que é dela: o operador da B vê toda linha da B nas tabelas de leitura pelo piso, nenhuma nas de cargo, e nenhuma da A (as policies reais; o inverso da ponte)' ||
       case when v_viu_b > 0 then ' — diferente:' || v_tabs_erro else '' end,
       v_viu_b, v_n_tab) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10f — O MEMBRO DAS DUAS, com as policies reais (admin na A, consulta na B)
  v_viu_b := 0; v_tabs_erro := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
  for v_k in 1 .. v_n_tab loop
    set local role authenticated;
    execute format('select count(*) filter (where empresa_id = $1), count(*) filter (where empresa_id = $2) from public.%I',
                   v_t_tabs[v_k]) into v_sa, v_sb using v_emp_a, v_emp_b;
    reset role;
    if v_sa <> v_t_ua[v_k] or v_sb <> (case when v_t_adm[v_k] then 0 else v_t_ub[v_k] end) then
      v_viu_b := v_viu_b + 1;
      v_tabs_erro := v_tabs_erro || ' ' || v_t_tabs[v_k] || '(A ' || v_sa || '/' || v_t_ua[v_k] || ', B ' || v_sb || '/'
                     || (case when v_t_adm[v_k] then 0 else v_t_ub[v_k] end) || ')';
    end if;
  end loop;
  if pg_temp.assert_zero_de('10f o membro das duas vê as duas nas tabelas de leitura pelo piso, e só a A nas de leitura por cargo (ele consulta a B, não a administra)' ||
       case when v_viu_b > 0 then ' — diferente:' || v_tabs_erro else '' end, v_viu_b, v_n_tab) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10g — A ESCRITA CRUZADA, provada duas vezes (regra 2), com o par legítimo
  insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
  values (v_mot_par, 'F66 motivo do par', array['saida']::public.tipo_movimentacao[], v_emp_a);
  select md5(string_agg(x, ',' order by x)) into v_md5_b0
    from (select to_jsonb(c)::text as x from public.colaboradores c where c.empresa_id = v_emp_b
          union all select to_jsonb(a)::text from public.ativos a where a.empresa_id = v_emp_b
          union all select to_jsonb(m)::text from public.motivos m where m.empresa_id = v_emp_b
          union all select to_jsonb(t)::text from public.tipos_item t where t.empresa_id = v_emp_b
          union all select to_jsonb(n)::text from public.anotacoes n where n.empresa_id = v_emp_b) as s;
  v_ruins := 0; v_rotulos := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.colaboradores (nome, filial_id, criado_por, empresa_id)
        values ('Fulano F66 cruzado', (v_pb->>'filiais')::smallint, k_admin_a, v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-colaborador';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-colaborador(' || sqlstate || ')'; end;
  begin insert into public.tipos_item (slug, rotulo, empresa_id) values ('f66_cruzado', 'F66 Tipo cruzado', v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-tipo';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-tipo(' || sqlstate || ')'; end;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values ('WAP0009661', 'F66CRUZ1', 'notebook', (v_pb->>'filiais')::smallint, 'cadastro', v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-ativo';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-ativo(' || sqlstate || ')'; end;
  begin insert into public.anotacoes (ativo_id, texto, criado_por, empresa_id)
        values ((v_pb->>'ativos')::uuid, 'anotação cruzada F66', k_admin_a, v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-anotacao';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-anotacao(' || sqlstate || ')'; end;
  update public.colaboradores set nome = 'Invadido F66' where id = (v_pb->>'colaboradores')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-colaborador'; end if;
  update public.ativos set modelo = 'invadido-f66' where id = (v_pb->>'ativos')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-ativo'; end if;
  delete from public.motivos where empresa_id = v_emp_b and codigo = v_pb->>'motivos';
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' delete-motivo'; end if;
  reset role;
  -- o membro das duas (admin na A, consulta na B): a quebra clássica "confere o papel e esquece o tenant"
  perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.tipos_item (slug, rotulo, empresa_id) values ('f66_cruzado_c', 'F66 Tipo cruzado C', v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-insert-tipo';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-insert-tipo(' || sqlstate || ')'; end;
  update public.colaboradores set nome = 'Invadido F66 C' where id = (v_pb->>'colaboradores')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-update-colaborador'; end if;
  -- ⚠ O ATOR CERTO PARA CADA CLASSE (sabotagem E da F66, medida na mesa): o admin só da A NÃO lê a B, e o `where` de um
  -- UPDATE/DELETE aplica também a policy de SELECT — a recusa dele pode vir da LEITURA, não da policy de escrita. O
  -- membro das duas LÊ a B (o piso e o termo de leitura deixam) e é admin pela ponte: é ele quem revela uma policy de
  -- escrita que confere o cargo e esquece o termo. Uma tentativa por classe: a escrita (`pode_escrever`), o DELETE de
  -- cargo (`e_admin`) e a unidade (os pares). O motivo da B não é citado por movimentação nenhuma (a fixture o planta
  -- solto), então apagá-lo não esbarra em FK: 0 linhas é a policy.
  begin insert into public.colaboradores (nome, filial_id, criado_por, empresa_id)
        values ('Fulano F66 cruzado C', (v_pb->>'filiais')::smallint, k_consultor, v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-insert-colaborador';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-insert-colaborador(' || sqlstate || ')'; end;
  delete from public.motivos where empresa_id = v_emp_b and codigo = v_pb->>'motivos';
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-delete-motivo'; end if;
  update public.ativos set modelo = 'invadido-f66-c' where id = (v_pb->>'ativos')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' consultor-update-ativo'; end if;
  reset role;
  if pg_temp.assert_zero_de('10g a escrita cruzada é recusada: inserir com a empresa B leva 42501 pelo WITH CHECK, e atualizar ou apagar linha da B afeta 0 linhas — para o admin da A e para o membro das duas' ||
       case when v_ruins > 0 then ' — passou:' || v_rotulos else '' end, v_ruins, 12) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- a SEGUNDA prova, de volta como postgres: a B está intacta
  select md5(string_agg(x, ',' order by x)) into v_md5_b1
    from (select to_jsonb(c)::text as x from public.colaboradores c where c.empresa_id = v_emp_b
          union all select to_jsonb(a)::text from public.ativos a where a.empresa_id = v_emp_b
          union all select to_jsonb(m)::text from public.motivos m where m.empresa_id = v_emp_b
          union all select to_jsonb(t)::text from public.tipos_item t where t.empresa_id = v_emp_b
          union all select to_jsonb(n)::text from public.anotacoes n where n.empresa_id = v_emp_b) as s;
  if v_md5_b0 = v_md5_b1 then
    v_ok := v_ok + 1;
    raise notice '✓ 10g-bis de volta como postgres, colaboradores, ativos, motivos, tipos e anotações da B estão INTACTOS (a segunda prova da recusa)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 10g-bis a escrita cruzada deixou marca na B (antes % · depois %)', v_md5_b0, v_md5_b1;
  end if;
  -- o PAR LEGÍTIMO: a mesma escrita, na A, pelo mesmo admin, passa
  v_ruins := 0; v_rotulos := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.colaboradores (nome, filial_id, criado_por, empresa_id)
        values ('Fulano F66 legítimo', (v_pa->>'filiais')::smallint, k_admin_a, v_emp_a);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-colaborador(' || sqlstate || ')'; end;
  begin insert into public.tipos_item (slug, rotulo, empresa_id) values ('f66_legitimo', 'F66 Tipo legítimo', v_emp_a);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-tipo(' || sqlstate || ')'; end;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values ('WAP0009662', 'F66LEG1', 'notebook', v_f1, 'cadastro', v_emp_a);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-ativo(' || sqlstate || ')'; end;
  begin insert into public.anotacoes (ativo_id, texto, criado_por, empresa_id)
        values ((v_pa->>'ativos')::uuid, 'anotação legítima F66', k_admin_a, v_emp_a);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-anotacao(' || sqlstate || ')'; end;
  update public.colaboradores set nome = 'Editado F66' where id = (v_pa->>'colaboradores')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-colaborador(' || v_cnt || ')'; end if;
  update public.ativos set modelo = 'editado-f66' where id = (v_pa->>'ativos')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-ativo(' || v_cnt || ')'; end if;
  delete from public.motivos where empresa_id = v_emp_a and codigo = v_mot_par;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' delete-motivo(' || v_cnt || ')'; end if;
  reset role;
  if pg_temp.assert_zero_de('10g-par o par legítimo passa: a mesma escrita, na A, pelo admin da A (inserir, atualizar, apagar)' ||
       case when v_ruins > 0 then ' — recusado:' || v_rotulos else '' end, v_ruins, 7) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10h — SEM O TERMO no WITH CHECK (numa subtransação desfeita), a MESMA escrita cruzada PASSA: quem recusou foi o recorte
  v_estado2 := null;
  begin
    alter policy "escrita cria colaborador" on public.colaboradores with check ((select public.pode_escrever()));
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.colaboradores (nome, filial_id, criado_por, empresa_id)
    values ('Fulano F66 sem o termo', (v_pb->>'filiais')::smallint, k_admin_a, v_emp_b);
    reset role;
    v_estado2 := 'passou';
    raise exception 'f66-10h-desfaz';
  exception when others then
    if sqlerrm <> 'f66-10h-desfaz' then v_estado2 := 'recusou ' || sqlstate; end if;
  end;
  reset role;
  if pg_temp.assert_zero_de('10h sem o termo de empresa no WITH CHECK, a mesma escrita cruzada PASSA — a recusa de 10g é do recorte, não do acaso' ||
       case when v_estado2 is distinct from 'passou' then ' — ' || coalesce(v_estado2, '∅') else '' end,
       case when v_estado2 = 'passou' then 0 else 1 end, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10g-b — F67: A ESCRITA DA DIREÇÃO B nas quatro tabelas do movimento (ativos, movimentacoes, lancamentos_item,
  -- termos_gerados), com as policies reais: o admin só da B escrevendo na A é recusado (42501 no insert; 0 linhas no
  -- update), a A fica intacta (a segunda prova), e o par legítimo — a mesma escrita na B — passa. O termo da B legítimo
  -- NÃO passa: a trava do termo (0192) o recusa antes, por não haver modelo (termo_bloqueado.sql) — declarado.
  select md5(string_agg(x, ',' order by x)) into v_md5_x0
    from (select to_jsonb(a)::text as x from public.ativos a where a.empresa_id = v_emp_a
          union all select to_jsonb(m)::text from public.movimentacoes m where m.empresa_id = v_emp_a
          union all select to_jsonb(l)::text from public.lancamentos_item l where l.empresa_id = v_emp_a
          union all select to_jsonb(t)::text from public.termos_gerados t where t.empresa_id = v_emp_a) as s;
  v_ruins := 0; v_rotulos := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values (null, 'F67BXA1', 'notebook', (v_pa->>'filiais')::smallint, 'cadastro', v_emp_a);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-ativo';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-ativo(' || sqlstate || ')'; end;
  begin insert into public.movimentacoes (ativo_id, tipo, data, filial_id, status_resultante, observacao, criado_por, empresa_id)
        values ((v_pa->>'ativos')::uuid, 'ajuste', current_date, (v_pa->>'filiais')::smallint, 'em_estoque', 'f67 cruzado',
                k_admin_b, v_emp_a);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-movimentacao';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-movimentacao(' || sqlstate || ')'; end;
  begin insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, criado_por, empresa_id)
        values ((v_pa->>'itens')::smallint, (v_pa->>'filiais')::smallint, 'entrada', 1, current_date, k_admin_b, v_emp_a);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-lancamento';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-lancamento(' || sqlstate || ')'; end;
  begin insert into public.termos_gerados (tipo, movimentacao_ids, ativo_ids, dados, arquivo_path, gerado_por, empresa_id)
        values ('responsabilidade_desktop', array[(v_pa->>'movimentacoes')::uuid], array[(v_pa->>'ativos')::uuid],
                '{}'::jsonb, 'f67-cruzado.docx', k_admin_b, v_emp_a);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-termo';
  -- o termo cruzado é recusado ANTES da policy pelo gatilho de coerência (termo_da_empresa, invoker): para quem é da B,
  -- os ids da A são invisíveis e não contam como da empresa do termo (23503). Recusa igual — e a A intacta é a 2ª prova.
  exception when insufficient_privilege or foreign_key_violation then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' insert-termo(' || sqlstate || ')'; end;
  update public.ativos set modelo = 'invadido-f67' where id = (v_pa->>'ativos')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-ativo'; end if;
  update public.termos_gerados set dados = '{"f67": true}'::jsonb where id = (v_pa->>'termos_gerados')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' update-termo'; end if;
  delete from public.termos_gerados where id = (v_pa->>'termos_gerados')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt > 0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' delete-termo'; end if;
  reset role;
  select md5(string_agg(x, ',' order by x)) into v_md5_x1
    from (select to_jsonb(a)::text as x from public.ativos a where a.empresa_id = v_emp_a
          union all select to_jsonb(m)::text from public.movimentacoes m where m.empresa_id = v_emp_a
          union all select to_jsonb(l)::text from public.lancamentos_item l where l.empresa_id = v_emp_a
          union all select to_jsonb(t)::text from public.termos_gerados t where t.empresa_id = v_emp_a) as s;
  if v_md5_x1 is distinct from v_md5_x0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' a-A-mudou'; end if;
  -- o par legítimo: a mesma escrita na B, pelo mesmo admin da B
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values (null, 'F67BLEG1', 'notebook', (v_pb->>'filiais')::smallint, 'cadastro', v_emp_b);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-insert-ativo(' || sqlstate || ')'; end;
  begin insert into public.lancamentos_item (item_id, filial_id, tipo, quantidade, data, criado_por, empresa_id)
        values ((v_pb->>'itens')::smallint, (v_pb->>'filiais')::smallint, 'entrada', 1, current_date, k_admin_b, v_emp_b);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-insert-lancamento(' || sqlstate || ')'; end;
  update public.ativos set modelo = 'editado-f67' where id = (v_pb->>'ativos')::uuid;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-update-ativo(' || v_cnt || ')'; end if;
  reset role;
  if pg_temp.assert_zero_de('10g-b a escrita da direção B: o admin só da B não escreve na A (ativos, movimentações, lançamentos, termos — insert 42501, update/delete 0 linhas), a A fica intacta, e o par legítimo na B passa' ||
       case when v_ruins > 0 then ' — fora:' || v_rotulos else '' end, v_ruins, 11) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10k — F67: AS CINCO RPCs DE CONTA, nas duas direções, com o par legítimo. A empresa vai como 1º parâmetro; o banco
  -- confere que o ALVO é membro dela (pertencimento antes da patente) e o cargo de quem chama NAQUELA empresa.
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (k_dev_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f67.dev.a@wap.ind.br',
          '', now(), now(), now());
  perform pg_temp.plantar_cargo(k_dev_a, 'admin');                                 -- F69B: admin SÓ em A (não há mais dev de empresa)
  perform pg_temp.plantar_cargo(k_novo, 'operador');                               -- o alvo da A
  v_ruins := 0; v_rotulos := '';
  for v_r, v_uid_p, v_expr, v_txt in
    select * from (values
      -- o admin da A sobre quem é só da B: pela empresa A, o alvo não é dela; pela empresa B, ele não administra a B
      ('a-papel-A',     k_admin_a, format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_a, k_oper_b),        'Este usuário não pertence a esta empresa.'),
      ('a-papel-B',     k_admin_a, format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_b, k_oper_b),        'Esta ação é restrita a administradores.'),
      ('a-status-B',    k_admin_a, format('public.definir_status_usuario(%L::uuid, %L::uuid, false)', v_emp_b, k_oper_b),              'Esta ação é restrita a administradores.'),
      ('a-vinculos-B',  k_admin_a, format('public.definir_vinculos_usuario(%L::uuid, %L::uuid, array[%s]::smallint[])', v_emp_b, k_oper_b, v_fb), 'Esta ação é restrita a administradores.'),
      ('a-apagar-B',    k_admin_a, format('public.apagar_usuario(%L::uuid, %L::uuid)', v_emp_b, k_oper_b),                             'Esta ação é restrita a administradores.'),
      ('a-sessoes-B',   k_admin_a, format('public.encerrar_sessoes_usuario(%L::uuid, %L::uuid)', v_emp_b, k_oper_b),                   'Esta ação é restrita a administradores.'),
      -- o admin da B sobre quem é só da A
      ('b-papel-B',     k_admin_b, format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_b, k_novo),          'Este usuário não pertence a esta empresa.'),
      ('b-papel-A',     k_admin_b, format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_a, k_novo),          'Esta ação é restrita a administradores.'),
      ('b-status-A',    k_admin_b, format('public.definir_status_usuario(%L::uuid, %L::uuid, false)', v_emp_a, k_novo),                'Esta ação é restrita a administradores.'),
      -- o vínculo com filial de OUTRA empresa (o admin da A, na A, apontando a filial da B)
      ('a-vinculo-fb',  k_admin_a, format('public.definir_vinculos_usuario(%L::uuid, %L::uuid, array[%s]::smallint[])', v_emp_a, k_novo, v_fb), 'Esta filial pertence a outra empresa.'),
      -- o admin SÓ da A (ex-dev, F69B) não age sobre a conta de quem é só da B (nem com a empresa B, nem com a A)
      ('dev-sessoes-B', k_dev_a,   format('public.encerrar_sessoes_usuario(%L::uuid, %L::uuid)', v_emp_b, k_oper_b),                   'Esta ação é restrita a administradores.'),
      ('dev-apagar-A',  k_dev_a,   format('public.apagar_usuario(%L::uuid, %L::uuid)', v_emp_a, k_oper_b),                             'Este usuário não pertence a esta empresa.'),
      -- o membro das duas (consultor: admin da A, consulta da B) não age na B
      ('c-papel-B',     k_consultor, format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_b, k_oper_b),      'Esta ação é restrita a administradores.')
    ) as t(r, pessoa, expr, frase)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid_p, 'role', 'authenticated')::text, true);
    begin
      execute 'select (' || v_expr || ')::text' into v_res;
      v_res := 'passou';
    exception when others then
      v_res := sqlstate || ': ' || sqlerrm;
    end;
    if v_res <> '42501: ' || v_txt then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_r || '(' || left(v_res, 80) || ')';
    end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  -- a conta de quem é só da B ficou como estava
  select count(*) into v_cnt from public.membros
   where profile_id = k_oper_b and empresa_id = v_emp_b and papel = 'operador' and ativo;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' a-conta-da-B-mudou'; end if;
  -- os pares legítimos: o admin da B rebaixa o operador DA B; o admin da A desativa e revincula o operador DA A; a
  -- plataforma encerra as sessões de quem é só da B (a conta é só de uma empresa)
  for v_r, v_uid_p, v_expr in
    select * from (values
      ('par-b-papel',     k_admin_b,    format('public.definir_papel_usuario(%L::uuid, %L::uuid, ''consulta'')', v_emp_b, k_oper_b)),
      ('par-a-vinculos',  k_admin_a,    format('public.definir_vinculos_usuario(%L::uuid, %L::uuid, array[%s]::smallint[])', v_emp_a, k_novo, v_f1)),
      ('par-a-status',    k_admin_a,    format('public.definir_status_usuario(%L::uuid, %L::uuid, false)', v_emp_a, k_novo)),
      ('par-plat-sessoes', k_plataforma, format('public.encerrar_sessoes_usuario(%L::uuid, %L::uuid)', v_emp_b, k_oper_b))
    ) as t(r, pessoa, expr)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid_p, 'role', 'authenticated')::text, true);
    begin
      execute 'select (' || v_expr || ')::text' into v_res;
      v_res := 'passou';
    exception when others then
      v_res := sqlstate || ': ' || sqlerrm;
    end;
    if v_res <> 'passou' then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_r || '(' || left(v_res, 80) || ')';
    end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  select count(*) into v_cnt from public.membros where profile_id = k_oper_b and empresa_id = v_emp_b and papel = 'consulta';
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-b-nao-gravou'; end if;
  if pg_temp.assert_zero_de('10k as cinco RPCs de conta: o admin da A não troca cargo, status, vínculo, sessão nem apaga conta de quem é só da B (e vice-versa), o vínculo com filial de outra empresa é recusado, o admin só da A (ex-dev) não alcança a conta da B — e os pares legítimos passam' ||
       case when v_ruins > 0 then ' — fora:' || v_rotulos else '' end, v_ruins, 19) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10m — F67: A TRAVA DO ÚLTIMO ADMINISTRADOR É POR EMPRESA. O admin da B é o ÚNICO de nível administrador da B — a A
  -- ter administradores (o admin, o ex-dev — agora admin — e o consultor da A; F69B: a A não tem mais dev, e a plataforma não conta em empresa alguma) não o torna rebaixável. Contada em todas as empresas, a trava
  -- deixaria rebaixar o último admin da B e trancaria /admin para ela. O par: na A sobra outro, e a resposta é sim.
  v_ruins := 0; v_rotulos := '';
  if public.existe_outro_admin_ativo(k_admin_b, v_emp_b) is distinct from false then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' B-contou-outra-empresa';
  end if;
  if public.existe_outro_admin_ativo(k_admin_a, v_emp_a) is distinct from true then
    v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' A-sem-o-par';
  end if;
  if pg_temp.assert_zero_de('10m a trava do último administrador é POR EMPRESA: o admin só da B é o último da B, ainda que a A tenha administradores; na A, sobra outro' ||
       case when v_ruins > 0 then ' — fora:' || v_rotulos else '' end, v_ruins, 2) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10l — F67: AS DESTRUTIVAS. O admin só da A (F69B: ex-dev da A, agora admin; a plataforma é a única que destrói) não destrói nada da B — nem informando a
  -- empresa B (não é dev lá), nem informando a A com a linha ou a filial da B (registro/filial de outra empresa). A
  -- plataforma ("dev sou só eu", 13/11-1) destrói na B, e a trilha grava a empresa ALVO.
  select md5(string_agg(x, ',' order by x)) into v_md5_x0
    from (select to_jsonb(a)::text as x from public.ativos a where a.empresa_id = v_emp_b
          union all select to_jsonb(m)::text from public.movimentacoes m where m.empresa_id = v_emp_b
          union all select to_jsonb(l)::text from public.lancamentos_item l where l.empresa_id = v_emp_b
          union all select to_jsonb(i)::text from public.itens i where i.empresa_id = v_emp_b) as s;
  v_ruins := 0; v_rotulos := '';
  perform set_config('request.jwt.claims', json_build_object('sub', k_dev_a, 'role', 'authenticated')::text, true);
  for v_r, v_expr, v_txt in
    select * from (values
      ('apagar-ativo-B',       format('public.apagar_ativo(%L::uuid, %L::uuid, ''x'', ''justificativa ficticia F67'')', v_emp_b, v_pb->>'ativos'),                       'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('apagar-ativo-A',       format('public.apagar_ativo(%L::uuid, %L::uuid, ''x'', ''justificativa ficticia F67'')', v_emp_a, v_pb->>'ativos'),                       'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('apagar-mov-A',         format('public.apagar_movimentacao(%L::uuid, %L::uuid, ''x'', ''justificativa ficticia F67'')', v_emp_a, v_pb->>'movimentacoes'),         'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('apagar-item-A',        format('public.apagar_item(%L::uuid, %s::smallint, ''x'', ''justificativa ficticia F67'')', v_emp_a, v_pb->>'itens'),                      'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('forcar-estado-A',      format('public.forcar_estado_ativo(%L::uuid, %L::uuid, ''defasado'', ''justificativa ficticia F67'')', v_emp_a, v_pb->>'ativos'),          'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('forcar-saldo-filialB', format('public.forcar_saldo_item(%L::uuid, %s::smallint, %s::smallint, 5, ''justificativa ficticia F67'')', v_emp_a, v_pa->>'itens', v_pb->>'filiais'), 'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('forcar-saldo-itemB',   format('public.forcar_saldo_item(%L::uuid, %s::smallint, %s::smallint, 5, ''justificativa ficticia F67'')', v_emp_a, v_pb->>'itens', v_pa->>'filiais'), 'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('previa-filialB',       format('public.previa_reset(%L::uuid, ''acervo'', %s::smallint)', v_emp_a, v_pb->>'filiais'),                                               'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('reset-filialB',        format('public.resetar_acervo(%L::uuid, %s::smallint, ''x'', ''justificativa ficticia F67'', ''x'', ''{}''::jsonb)', v_emp_a, v_pb->>'filiais'), 'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('reset-itens-B',        format('public.resetar_itens(%L::uuid, null, ''x'', ''justificativa ficticia F67'', ''x'', ''{}''::jsonb)', v_emp_b),                      'Esta operação é restrita ao cargo Desenvolvedor.'),
      ('previa-B',             format('public.previa_reset(%L::uuid, ''acervo'', null)', v_emp_b),                                                                         'Esta operação é restrita ao cargo Desenvolvedor.')
    ) as t(r, expr, frase)
  loop
    begin
      execute 'select (' || v_expr || ')::text' into v_res;
      v_res := 'passou';
    exception when others then
      v_res := sqlstate || ': ' || sqlerrm;
    end;
    if v_res <> '42501: ' || v_txt then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_r || '(' || left(v_res, 80) || ')';
    end if;
  end loop;
  -- F69B: as recusas POR LINHA e POR FILIAL. Antes da fase o dev da A passava da guarda de cargo na A e batia nelas; o admin
  -- da A de hoje é barrado antes, pelo cargo. Quem passa da guarda de cargo em TODA empresa é a plataforma: informando a
  -- empresa A com a linha ou a filial da B, ela tem de ser recusada pela linha/filial — e a B fica intacta (o md5 abaixo).
  perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
  for v_r, v_expr, v_txt in
    select * from (values
      ('plat-apagar-ativo-A',       format('public.apagar_ativo(%L::uuid, %L::uuid, ''x'', ''justificativa ficticia F69B'')', v_emp_a, v_pb->>'ativos'),               'Este registro pertence a outra empresa.'),
      ('plat-apagar-mov-A',         format('public.apagar_movimentacao(%L::uuid, %L::uuid, ''x'', ''justificativa ficticia F69B'')', v_emp_a, v_pb->>'movimentacoes'), 'Este registro pertence a outra empresa.'),
      ('plat-apagar-item-A',        format('public.apagar_item(%L::uuid, %s::smallint, ''x'', ''justificativa ficticia F69B'')', v_emp_a, v_pb->>'itens'),              'Este registro pertence a outra empresa.'),
      ('plat-forcar-estado-A',      format('public.forcar_estado_ativo(%L::uuid, %L::uuid, ''defasado'', ''justificativa ficticia F69B'')', v_emp_a, v_pb->>'ativos'),  'Este registro pertence a outra empresa.'),
      ('plat-forcar-saldo-filialB', format('public.forcar_saldo_item(%L::uuid, %s::smallint, %s::smallint, 5, ''justificativa ficticia F69B'')', v_emp_a, v_pa->>'itens', v_pb->>'filiais'), 'Esta filial pertence a outra empresa.'),
      ('plat-forcar-saldo-itemB',   format('public.forcar_saldo_item(%L::uuid, %s::smallint, %s::smallint, 5, ''justificativa ficticia F69B'')', v_emp_a, v_pb->>'itens', v_pa->>'filiais'), 'Este registro pertence a outra empresa.'),
      ('plat-previa-filialB',       format('public.previa_reset(%L::uuid, ''acervo'', %s::smallint)', v_emp_a, v_pb->>'filiais'),                                       'Esta filial pertence a outra empresa.'),
      ('plat-reset-filialB',        format('public.resetar_acervo(%L::uuid, %s::smallint, ''x'', ''justificativa ficticia F69B'', ''x'', ''{}''::jsonb)', v_emp_a, v_pb->>'filiais'), 'Esta filial pertence a outra empresa.')
    ) as t(r, expr, frase)
  loop
    begin
      execute 'select (' || v_expr || ')::text' into v_res;
      v_res := 'passou';
    exception when others then
      v_res := sqlstate || ': ' || sqlerrm;
    end;
    if v_res <> '42501: ' || v_txt then
      v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_r || '(' || left(v_res, 80) || ')';
    end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  select md5(string_agg(x, ',' order by x)) into v_md5_x1
    from (select to_jsonb(a)::text as x from public.ativos a where a.empresa_id = v_emp_b
          union all select to_jsonb(m)::text from public.movimentacoes m where m.empresa_id = v_emp_b
          union all select to_jsonb(l)::text from public.lancamentos_item l where l.empresa_id = v_emp_b
          union all select to_jsonb(i)::text from public.itens i where i.empresa_id = v_emp_b) as s;
  if v_md5_x1 is distinct from v_md5_x0 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' a-B-mudou'; end if;
  -- os pares: a plataforma força o estado de um ativo da A e de um da B — e a trilha grava a empresa ALVO.
  -- Dois ativos PRÓPRIOS (o da fixture segue para o 10i, que precisa dele no estado de antes).
  insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
  values (null, 'F67FORCA', 'notebook', (v_pa->>'filiais')::smallint, 'cadastro', v_emp_a) returning id into v_atv_a;
  insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
  values (null, 'F67FORCB', 'notebook', (v_pb->>'filiais')::smallint, 'cadastro', v_emp_b) returning id into v_atv_b;
  perform set_config('request.jwt.claims', json_build_object('sub', k_plataforma, 'role', 'authenticated')::text, true);
  begin
    execute format('select public.forcar_estado_ativo(%L::uuid, %L::uuid, ''defasado'', ''justificativa ficticia F67'')', v_emp_a, v_atv_a);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-plataforma-A(' || left(sqlstate || ': ' || sqlerrm, 80) || ')'; end;
  begin
    execute format('select public.forcar_estado_ativo(%L::uuid, %L::uuid, ''defasado'', ''justificativa ficticia F67'')', v_emp_b, v_atv_b);
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' par-plataforma-B(' || left(sqlstate || ': ' || sqlerrm, 80) || ')'; end;
  perform set_config('request.jwt.claims', '', true);
  select count(*) into v_cnt from public.eventos_admin e
   where e.acao = 'estado_forcado' and e.autor = k_plataforma and e.empresa_id = v_emp_b;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' trilha-sem-a-empresa-alvo(' || v_cnt || ')'; end if;
  select count(*) into v_cnt from public.eventos_admin e
   where e.acao = 'estado_forcado' and e.autor = k_plataforma and e.empresa_id = v_emp_a;
  if v_cnt <> 1 then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' trilha-da-plataforma-A(' || v_cnt || ')'; end if;
  if pg_temp.assert_zero_de('10l as destrutivas: o admin só da A (F69B: não há dev de empresa) não destrói nada da B (nem pela empresa B, nem pela A com a linha ou a filial da B), a plataforma informando a A com a linha ou a filial da B é recusada pela linha/filial, a B fica intacta, e a plataforma destrói na A e na B com a trilha gravando a empresa alvo' ||
       case when v_ruins > 0 then ' — fora:' || v_rotulos else '' end, v_ruins, 24) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- 10i/10j — O JOIN DAS rel_*: o mesmo código de motivo nas duas empresas; o membro das duas lê o relatório
  insert into public.motivos (codigo, rotulo, aplica_a, empresa_id)
  values ('f66-iso-mot', 'F66 motivo da A', array['saida']::public.tipo_movimentacao[], v_emp_a),
         ('f66-iso-mot', 'F66 motivo da B', array['saida']::public.tipo_movimentacao[], v_emp_b);
  insert into public.movimentacoes (ativo_id, tipo, data, filial_id, colaborador, setor, motivo, criado_por, created_at, empresa_id)
  values ((v_pa->>'ativos')::uuid, 'saida', current_date - 1, (v_pa->>'filiais')::smallint, 'Fulano F66', 'TI',
          'f66-iso-mot', k_admin_a, now() - interval '1 day', v_emp_a),
         ((v_pb->>'ativos')::uuid, 'saida', current_date - 1, (v_pb->>'filiais')::smallint, 'Fulano F66', 'TI',
          'f66-iso-mot', k_admin_a, now() - interval '1 day', v_emp_b);
  perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select coalesce(sum(r.total), 0) into v_soma
    from public.rel_por_motivo_filiais(array[(v_pa->>'filiais')::smallint, (v_pb->>'filiais')::smallint],
                                       current_date - 10, current_date) as r
   where r.motivo in ('F66 motivo da A', 'F66 motivo da B');
  select coalesce(sum(r.total), 0) into v_cnt
    from public.rel_resumo_filiais(array[(v_pa->>'filiais')::smallint, (v_pb->>'filiais')::smallint],
                                   current_date - 10, current_date) as r
   where r.motivo in ('F66 motivo da A', 'F66 motivo da B');
  reset role;
  if pg_temp.assert_zero_de('10i o relatório por motivo e o resumo NÃO duplicam para o membro das duas: o mesmo código de motivo em duas empresas junta pelo par (empresa_id, codigo) — 2 saídas, 2 contadas em cada' ||
       case when v_soma <> 2 or v_cnt <> 2 then ' — por motivo ' || v_soma || ', resumo ' || v_cnt || ' (esperado 2 e 2)' else '' end,
       abs(v_soma - 2) + abs(v_cnt - 2), 4) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- 10j: SEM o par no join (o corpo da 0143, numa subtransação desfeita), o mesmo relatório DUPLICA — o cenário acusa
  v_estado2 := null;
  begin
    create or replace function public.rel_por_motivo_filiais(p_filiais smallint[], p_de date, p_ate date)
    returns table (tipo public.tipo_movimentacao, motivo text, total bigint)
    language sql stable security invoker set search_path = public as $sab$
      select m.tipo, coalesce(mo.rotulo, m.motivo, 'Outro') as motivo, count(*)::bigint
        from public.movimentacoes m
        left join public.motivos mo on mo.codigo = m.motivo
       where m.tipo in ('saida', 'devolucao') and m.data between p_de and p_ate and m.filial_id = any (p_filiais)
       group by m.tipo, coalesce(mo.rotulo, m.motivo, 'Outro')
       order by 3 desc;
    $sab$;
    perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select coalesce(sum(r.total), 0)::text into v_estado2
      from public.rel_por_motivo_filiais(array[(v_pa->>'filiais')::smallint, (v_pb->>'filiais')::smallint],
                                         current_date - 10, current_date) as r
     where r.motivo in ('F66 motivo da A', 'F66 motivo da B');
    reset role;
    raise exception 'f66-10j-desfaz';
  exception when others then
    if sqlerrm <> 'f66-10j-desfaz' then v_estado2 := 'erro ' || sqlstate || ': ' || sqlerrm; end if;
  end;
  reset role;
  if pg_temp.assert_zero_de('10j sem o par (empresa_id, codigo) no join, o relatório por motivo DUPLICA para o membro das duas (4 em vez de 2) — o cenário 10i sabe acusar' ||
       case when v_estado2 is distinct from '4' then ' — contou ' || coalesce(v_estado2, '∅') || ' (esperado 4)' else '' end,
       case when v_estado2 = '4' then 0 else 1 end, 1) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

  -- =========================================================================
  -- 11 — F66: A FORMA DE PARES (decisão 3 do PLAN-F66). A escrita por unidade deixou de ser
  -- `pode_escrever_filial(filial_id)` por linha e passou a ser `(empresa_id, filial_id) in (select u.empresa_id,
  -- u.filial_id from public.unidades_de_escrita() u)`, em conjunção com o termo de empresa. O operador vinculado à
  -- filial X da A (o do cenário 8) escreve em X e é recusado em Y e em filial da B; o admin da A escreve em toda filial
  -- da A, inclusive DESATIVADA, e é recusado na da B; `filial_id` nulo é recusado; o snapshot de `movimentacoes` (a
  -- filial REAL do ativo, lida da própria linha) continua recusando a filial mentida. E a EQUIVALÊNCIA, sobre as
  -- fixtures: para cada pessoa e cada filial da A (e o nulo), `pode_escrever_filial(f)` = `(A, f) ∈ unidades_de_escrita()`.
  -- =========================================================================
  insert into public.filiais (nome, slug, empresa_id, ativo)
  values ('F66 Isolamento A Desativada', 'f66-iso-a-desativada', v_emp_a, false) returning id into v_fdes;
  v_ruins := 0; v_rotulos := '';
  -- 11a — o operador vinculado a X (v_f1)
  perform set_config('request.jwt.claims', json_build_object('sub', k_operador, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem)
        values (public.empresa_legada(), 'WAP0009663', 'F66PAR1', 'notebook', v_f1, 'cadastro');
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' operador-em-X-recusado(' || sqlstate || ')'; end;
  begin insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem)
        values (public.empresa_legada(), 'WAP0009664', 'F66PAR2', 'notebook', v_f2, 'cadastro');
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' operador-em-Y-aceito';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' operador-em-Y(' || sqlstate || ')'; end;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values ('WAP0009665', 'F66PAR3', 'notebook', v_fb, 'cadastro', v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' operador-na-B-aceito';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' operador-na-B(' || sqlstate || ')'; end;
  begin insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem)
        values (public.empresa_legada(), 'WAP0009666', 'F66PAR4', 'notebook', null, 'cadastro');
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' filial-nula-aceita';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' filial-nula(' || sqlstate || ')'; end;
  reset role;
  -- 11b — o admin da A: toda filial da A, inclusive a desativada; nunca a da B
  perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.ativos (empresa_id, patrimonio, service_tag, categoria, filial_id, origem)
        values (public.empresa_legada(), 'WAP0009667', 'F66PAR5', 'notebook', v_fdes, 'cadastro');
  exception when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' admin-na-desativada-recusado(' || sqlstate || ')'; end;
  begin insert into public.ativos (patrimonio, service_tag, categoria, filial_id, origem, empresa_id)
        values ('WAP0009668', 'F66PAR6', 'notebook', v_fb, 'cadastro', v_emp_b);
        v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' admin-na-B-aceito';
  exception when insufficient_privilege then null;
            when others then v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' admin-na-B(' || sqlstate || ')'; end;
  reset role;
  if pg_temp.assert_zero_de('11a/11b os pares: o operador escreve na filial dele e é recusado (42501) na outra, na da B e com filial nula; o admin escreve em toda filial da A, inclusive a desativada, e é recusado na da B' ||
       case when v_ruins > 0 then ' —' || v_rotulos else '' end, v_ruins, 6) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- a segunda prova: gravou só o que tinha de gravar (as duas legítimas)
  select count(*) into v_cnt from public.ativos
   where patrimonio in ('WAP0009663', 'WAP0009664', 'WAP0009665', 'WAP0009666', 'WAP0009667', 'WAP0009668');
  if v_cnt = 2 and exists (select 1 from public.ativos where patrimonio = 'WAP0009663' and filial_id = v_f1)
     and exists (select 1 from public.ativos where patrimonio = 'WAP0009667' and filial_id = v_fdes) then
    v_ok := v_ok + 1;
    raise notice '✓ 11a-bis de volta como postgres, só as duas escritas legítimas gravaram (operador em X, admin na desativada)';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 11a-bis a recusa dos pares deixou marca: % ativos gravados das seis tentativas (esperado 2)', v_cnt;
  end if;

  -- 11c — o SNAPSHOT: o operador declara a filial dele (X) numa transferência de ativo que está em Y. O gatilho
  --       BEFORE preenche `snapshot_anterior` com a filial REAL do ativo, e o segundo par a confere (o 2c-bis de
  --       papeis_rls.sql, agora pela forma de pares).
  v_estado2 := null;
  perform set_config('request.jwt.claims', json_build_object('sub', k_operador, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.movimentacoes (empresa_id, ativo_id, tipo, data, filial_id, filial_destino_id, criado_por)
    select public.empresa_legada(), a.id, 'transferencia', current_date, v_f1, v_f1, k_operador
      from public.ativos a where a.patrimonio = 'WAP0009481';
    v_estado2 := 'aceito';
  exception when insufficient_privilege then v_estado2 := 'recusado';
            when others then v_estado2 := 'outro ' || sqlstate;
  end;
  reset role;
  if v_estado2 = 'recusado'
     and (select filial_id from public.ativos where patrimonio = 'WAP0009481') = v_f2 then
    v_ok := v_ok + 1;
    raise notice '✓ 11c o snapshot pelos pares: a filial mentida numa transferência de ativo de outra filial é recusada (42501), e o ativo não migrou';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 11c o snapshot pelos pares não recusou a filial mentida (%), ou o ativo migrou', coalesce(v_estado2, '∅');
  end if;

  -- 11d — A EQUIVALÊNCIA, sobre as fixtures: para cada pessoa e cada filial da A (e o nulo),
  --       pode_escrever_filial(f) = (A, f) ∈ unidades_de_escrita(). As filiais da B entram só na MEDIÇÃO: ali a
  --       divergência é o defeito que a troca conserta (`pode_escrever_filial` diz sim a admin em QUALQUER filial).
  v_ruins := 0; v_rotulos := ''; v_cnt := 0; v_soma := 0;
  foreach v_uid_p in array array[k_admin_a, k_operador, k_consultor, k_plataforma, k_admin_b, k_oper_b, k_inativo] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid_p, 'role', 'authenticated')::text, true);
    for v_tab in select f.id::smallint as fid, f.empresa_id from public.filiais f
                 union all select null::smallint, v_emp_a loop
      if v_tab.empresa_id = v_emp_a then
        v_cnt := v_cnt + 1;
        if coalesce(public.pode_escrever_filial(v_tab.fid), false)
           is distinct from exists (select 1 from public.unidades_de_escrita() u
                                     where u.empresa_id = v_emp_a and u.filial_id = v_tab.fid) then
          v_ruins := v_ruins + 1; v_rotulos := v_rotulos || ' ' || v_uid_p || '/' || coalesce(v_tab.fid::text, 'nula');
        end if;
      elsif coalesce(public.pode_escrever_filial(v_tab.fid), false)
            is distinct from exists (select 1 from public.unidades_de_escrita() u
                                      where u.empresa_id = v_tab.empresa_id and u.filial_id = v_tab.fid) then
        v_soma := v_soma + 1;
      end if;
    end loop;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  raise notice '(medição) 11d nas filiais da B, pode_escrever_filial e os pares divergem em % pares pessoa × filial (o defeito que a troca conserta: admin da A "escreveria" na B pela regra antiga)', v_soma;
  if pg_temp.assert_zero_de('11d a forma de pares é EQUIVALENTE a pode_escrever_filial em toda pessoa × filial da A (inclusive desativada) e no nulo' ||
       case when v_ruins > 0 then ' — divergem:' || v_rotulos else '' end, v_ruins, v_cnt) then
    v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  -- [bateria-f66:fim]

  -- =========================================================================
  -- F69 (01/12/2026) — A IDENTIDADE POR EMPRESA (PLAN-F69 §8, decisões 7, 8, 13)
  -- A leitura de perfis é pelos COLEGAS DE EMPRESA (perfis_de_colegas, 0221) e as leituras de conta (0219) recusam
  -- (42501) quem não administra a empresa informada. As personas são as da bateria: k_admin_a (admin SÓ em A),
  -- k_consultor (admin em A e consulta em B), k_operador (operador em A), k_oper_b e k_admin_b (SÓ em B).
  --   F69-a — quem é só da A não lê o perfil de quem é só da B (count 0), e lê o dos colegas da A (a leitura que a 0221 abriu
  --           e a 0187 fechava só pela legada);
  --   F69-b — contas_da_empresa(B), conta_por_email(B, …) e senhas_acesso_da_empresa(B), chamadas por quem é só da A, dão
  --           42501 (a recusa explícita: "vazio" seria indistinguível de "não há dado"); o par legítimo, na A, responde;
  --   F69-c — o admin da B pergunta por quem é só da A: de outra empresa só sai o booleano (membro_aqui false, papel_aqui e
  --           ativo_aqui nulos, tem_outra_empresa true) — nunca o cargo nem a situação na A.
  -- =========================================================================
  declare
    v_viu_b69 bigint;
    v_viu_a69 bigint;
    v_est69   text;
    v_ruins69 int;
    v_rot69   text;
    v_r69     record;
  begin
    -- F69-a
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) filter (where id in (k_oper_b, k_admin_b)),
           count(*) filter (where id in (k_admin_a, k_consultor, k_operador))
      into v_viu_b69, v_viu_a69
      from public.profiles;
    reset role;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F69-a quem é só da A não lê o perfil de quem é só da B (0 de 2) e lê o dos colegas da A (3 de 3)' ||
         case when v_viu_b69 > 0 or v_viu_a69 < 3 then ' — viu ' || v_viu_b69 || ' da B e ' || v_viu_a69 || ' da A' else '' end,
         v_viu_b69::int + (3 - v_viu_a69)::int, 5) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

    -- F69-b — as três leituras de conta da B, por quem é só da A: 42501; e o par legítimo (a própria A) responde
    v_ruins69 := 0; v_rot69 := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform count(*) from public.contas_da_empresa(v_emp_b);
      v_est69 := 'aceito';
    exception when insufficient_privilege then v_est69 := 'recusado';
              when others then v_est69 := 'outro ' || sqlstate;
    end;
    if v_est69 <> 'recusado' then v_ruins69 := v_ruins69 + 1; v_rot69 := v_rot69 || ' contas_da_empresa(B)=' || v_est69; end if;
    begin
      perform count(*) from public.conta_por_email(v_emp_b, 'f62.admin.a@wap.ind.br');
      v_est69 := 'aceito';
    exception when insufficient_privilege then v_est69 := 'recusado';
              when others then v_est69 := 'outro ' || sqlstate;
    end;
    if v_est69 <> 'recusado' then v_ruins69 := v_ruins69 + 1; v_rot69 := v_rot69 || ' conta_por_email(B)=' || v_est69; end if;
    begin
      perform count(*) from public.senhas_acesso_da_empresa(v_emp_b);
      v_est69 := 'aceito';
    exception when insufficient_privilege then v_est69 := 'recusado';
              when others then v_est69 := 'outro ' || sqlstate;
    end;
    if v_est69 <> 'recusado' then v_ruins69 := v_ruins69 + 1; v_rot69 := v_rot69 || ' senhas_acesso_da_empresa(B)=' || v_est69; end if;
    -- o par legítimo: a própria A responde (a lista traz ao menos os três membros da A que a bateria plantou)
    begin
      select count(*) into v_viu_a69 from public.contas_da_empresa(v_emp_a);
      v_est69 := case when v_viu_a69 >= 3 then 'ok' else 'curto ' || v_viu_a69 end;
    exception when others then v_est69 := 'erro ' || sqlstate;
    end;
    if v_est69 <> 'ok' then v_ruins69 := v_ruins69 + 1; v_rot69 := v_rot69 || ' contas_da_empresa(A)=' || v_est69; end if;
    reset role;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F69-b contas_da_empresa(B), conta_por_email(B, …) e senhas_acesso_da_empresa(B) chamadas por quem é só da A dão 42501, e o par legítimo (a A) responde' ||
         case when v_ruins69 > 0 then ' —' || v_rot69 else '' end, v_ruins69, 4) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

    -- F69-c — o admin da B pergunta por quem é só da A
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select * into v_r69 from public.conta_por_email(v_emp_b, 'f62.admin.a@wap.ind.br');
    reset role;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F69-c conta_por_email(B, quem é só da A) pelo admin da B devolve membro_aqui false, papel_aqui nulo, ativo_aqui nulo e tem_outra_empresa true (nunca o cargo nem a situação na A)' ||
         case when v_r69.existe is distinct from true or v_r69.membro_aqui is distinct from false or v_r69.papel_aqui is not null
                   or v_r69.ativo_aqui is not null or v_r69.tem_outra_empresa is distinct from true
              then ' — veio existe=' || coalesce(v_r69.existe::text, '∅') || ' membro_aqui=' || coalesce(v_r69.membro_aqui::text, '∅')
                   || ' papel_aqui=' || coalesce(v_r69.papel_aqui::text, '∅') || ' ativo_aqui=' || coalesce(v_r69.ativo_aqui::text, '∅')
                   || ' tem_outra_empresa=' || coalesce(v_r69.tem_outra_empresa::text, '∅')
              else '' end,
         (v_r69.existe is distinct from true)::int + (v_r69.membro_aqui is distinct from false)::int
         + (v_r69.papel_aqui is not null)::int + (v_r69.ativo_aqui is not null)::int
         + (v_r69.tem_outra_empresa is distinct from true)::int, 5) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  end;

  -- =========================================================================
  -- F70 (07/12/2026) — O FORJADO NA EMPRESA DA SESSÃO (PLAN-F70 §5 trava 1, decisão 1; 0231 contexto_da_sessao)
  -- O cookie do app só SELECIONA a empresa: quem decide é o banco. Quem é só da A, pedindo p_empresa = B, recebe EXATAMENTE
  -- uma linha com escolhida = true, e ela é a A; nenhuma linha da B aparece, nem como escolhida. O simétrico (só da B pedindo
  -- a A), e a conta das duas (k_consultor) pedindo cada uma: a escolhida é a pedida, uma só.
  --   F70-a — só da A pede a B: 1 linha, a A, escolhida
  --   F70-b — só da B pede a A: 1 linha, a B, escolhida
  --   F70-c — A e B: p_empresa = B escolhe B; p_empresa = A escolhe A; uma escolhida cada vez
  -- =========================================================================
  declare
    v_ruins70 int;
    v_rot70   text;
    v_n70     int;
    v_esc70   int;
    v_id70    uuid;
  begin
    v_ruins70 := 0; v_rot70 := '';
    -- F70-a
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*), count(*) filter (where escolhida), (array_agg(id) filter (where escolhida))[1] into v_n70, v_esc70, v_id70
      from public.contexto_da_sessao(v_emp_b);
    reset role;
    if v_n70 <> 1 or v_esc70 <> 1 or v_id70 is distinct from v_emp_a then
      v_ruins70 := v_ruins70 + 1; v_rot70 := v_rot70 || ' só-A→B: ' || v_n70 || ' linhas, ' || v_esc70 || ' escolhidas';
    end if;
    -- F70-b
    perform set_config('request.jwt.claims', json_build_object('sub', k_oper_b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*), count(*) filter (where escolhida), (array_agg(id) filter (where escolhida))[1] into v_n70, v_esc70, v_id70
      from public.contexto_da_sessao(v_emp_a);
    reset role;
    if v_n70 <> 1 or v_esc70 <> 1 or v_id70 is distinct from v_emp_b then
      v_ruins70 := v_ruins70 + 1; v_rot70 := v_rot70 || ' só-B→A: ' || v_n70 || ' linhas, ' || v_esc70 || ' escolhidas';
    end if;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F70-a e F70-b o p_empresa forjado (a empresa que a sessão não alcança) devolve UMA linha escolhida, a da própria empresa, e nenhuma da empresa alheia' ||
         case when v_ruins70 > 0 then ' —' || v_rot70 else '' end, v_ruins70, 2) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

    -- F70-c
    v_ruins70 := 0; v_rot70 := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) filter (where escolhida), (array_agg(id) filter (where escolhida))[1] into v_esc70, v_id70
      from public.contexto_da_sessao(v_emp_b);
    if v_esc70 <> 1 or v_id70 is distinct from v_emp_b then
      v_ruins70 := v_ruins70 + 1; v_rot70 := v_rot70 || ' pede B: ' || v_esc70 || ' escolhidas';
    end if;
    select count(*) filter (where escolhida), (array_agg(id) filter (where escolhida))[1] into v_esc70, v_id70
      from public.contexto_da_sessao(v_emp_a);
    if v_esc70 <> 1 or v_id70 is distinct from v_emp_a then
      v_ruins70 := v_ruins70 + 1; v_rot70 := v_rot70 || ' pede A: ' || v_esc70 || ' escolhidas';
    end if;
    reset role;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F70-c a conta de A e B pedindo uma e depois a outra recebe a pedida como a única escolhida' ||
         case when v_ruins70 > 0 then ' —' || v_rot70 else '' end, v_ruins70, 2) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  end;

  -- =========================================================================
  -- F70B (08/12/2026) — O FORJADO NO CONTEXTO COM A MARCA (PLAN-F70B decisões 2 e 20, M1; 0238 contexto_com_marca)
  -- O mesmo forjado da F70, na função que o app passa a ler: quem é só da A pedindo p_empresa = B recebe UMA linha, a A,
  -- escolhida — e a marca, a régua e o termo dessa linha são os DA A (nada da B vaza pela coluna nova). O simétrico, e a
  -- conta das duas pedindo cada uma.
  --   F70B-a — só da A pede a B: 1 linha, a A, escolhida, com a sigla e a régua da A
  --   F70B-b — só da B pede a A: 1 linha, a B, escolhida, com a sigla e a régua da B
  --   F70B-c — A e B: a escolhida é a pedida, uma só, e cada linha com a marca da própria empresa
  -- =========================================================================
  declare
    v_ruins7b int;
    v_rot7b   text;
    v_n7b     int;
    v_esc7b   int;
    v_id7b    uuid;
    v_sig7b   text;
    v_div7b   int;
  begin
    v_ruins7b := 0; v_rot7b := '';
    -- F70B-a
    perform set_config('request.jwt.claims', json_build_object('sub', k_admin_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*), count(*) filter (where c.escolhida), (array_agg(c.id) filter (where c.escolhida))[1], max(c.sigla)
      into v_n7b, v_esc7b, v_id7b, v_sig7b
      from public.contexto_com_marca(v_emp_b) c;
    reset role;
    if v_n7b <> 1 or v_esc7b <> 1 or v_id7b is distinct from v_emp_a
       or v_sig7b is distinct from (select e.sigla from public.empresas e where e.id = v_emp_a) then
      v_ruins7b := v_ruins7b + 1; v_rot7b := v_rot7b || ' só-A→B: ' || v_n7b || ' linhas, ' || v_esc7b || ' escolhidas, sigla ' || coalesce(v_sig7b, '∅');
    end if;
    -- F70B-b
    perform set_config('request.jwt.claims', json_build_object('sub', k_oper_b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*), count(*) filter (where c.escolhida), (array_agg(c.id) filter (where c.escolhida))[1], max(c.sigla)
      into v_n7b, v_esc7b, v_id7b, v_sig7b
      from public.contexto_com_marca(v_emp_a) c;
    reset role;
    if v_n7b <> 1 or v_esc7b <> 1 or v_id7b is distinct from v_emp_b
       or v_sig7b is distinct from (select e.sigla from public.empresas e where e.id = v_emp_b) then
      v_ruins7b := v_ruins7b + 1; v_rot7b := v_rot7b || ' só-B→A: ' || v_n7b || ' linhas, ' || v_esc7b || ' escolhidas, sigla ' || coalesce(v_sig7b, '∅');
    end if;
    perform set_config('request.jwt.claims', '', true);
    if pg_temp.assert_zero_de('F70B-a e F70B-b o p_empresa forjado no contexto com a marca devolve UMA linha escolhida, a da própria empresa, com a marca dela e nada da alheia' ||
         case when v_ruins7b > 0 then ' —' || v_rot7b else '' end, v_ruins7b, 2) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;

    -- F70B-c
    v_ruins7b := 0; v_rot7b := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) filter (where c.escolhida), (array_agg(c.id) filter (where c.escolhida))[1] into v_esc7b, v_id7b
      from public.contexto_com_marca(v_emp_b) c;
    if v_esc7b <> 1 or v_id7b is distinct from v_emp_b then
      v_ruins7b := v_ruins7b + 1; v_rot7b := v_rot7b || ' pede B: ' || v_esc7b || ' escolhidas';
    end if;
    select count(*) filter (where c.escolhida), (array_agg(c.id) filter (where c.escolhida))[1] into v_esc7b, v_id7b
      from public.contexto_com_marca(v_emp_a) c;
    if v_esc7b <> 1 or v_id7b is distinct from v_emp_a then
      v_ruins7b := v_ruins7b + 1; v_rot7b := v_rot7b || ' pede A: ' || v_esc7b || ' escolhidas';
    end if;
    reset role;
    -- a marca de cada linha é a da empresa da linha (lida como dono, fora da sessão)
    perform set_config('request.jwt.claims', json_build_object('sub', k_consultor, 'role', 'authenticated')::text, true);
    set local role authenticated;
    create temp table f70b_ctx_iso on commit drop as select * from public.contexto_com_marca(v_emp_b);
    reset role;
    perform set_config('request.jwt.claims', '', true);
    select count(*) into v_div7b
      from f70b_ctx_iso c join public.empresas e on e.id = c.id
     where c.sigla is distinct from e.sigla or c.patrimonio_digitos is distinct from e.patrimonio_digitos
        or c.cor_acento is distinct from e.cor_acento;
    if v_div7b > 0 then
      v_ruins7b := v_ruins7b + 1; v_rot7b := v_rot7b || ' ' || v_div7b || ' linha(s) com a marca de outra empresa';
    end if;
    if pg_temp.assert_zero_de('F70B-c a conta de A e B pedindo uma e depois a outra recebe a pedida como a única escolhida, e cada linha com a marca da própria empresa' ||
         case when v_ruins7b > 0 then ' —' || v_rot7b else '' end, v_ruins7b, 3) then
      v_ok := v_ok + 1; else v_falhas := v_falhas + 1; end if;
  end;

  raise notice 'FIM isolamento_tenant: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;

rollback;
